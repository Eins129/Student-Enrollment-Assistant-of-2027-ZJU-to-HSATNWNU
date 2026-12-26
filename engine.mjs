import {shouldRefuse} from './ai-review.mjs';
import {chat,failureMessage} from './deepseek.mjs';
import {rankQuestions,inScope} from './public/match.mjs';
import {lookupAdmission,sourceIds,handbookCharts} from './admissions.mjs';

import faq from './data/faq.json' with {type:'json'};
import scores from './data/scores.json' with {type:'json'};
import groups from './data/groups.json' with {type:'json'};
import majors from './data/majors.json' with {type:'json'};
import policies from './data/policies.json' with {type:'json'};
import records from './data/records.json' with {type:'json'};
import sources from './data/sources.json' with {type:'json'};
import photos from './data/photos.json' with {type:'json'};

export const rawData = {faq,scores,groups,majors,policies,records,sources,photos};
export const localHost = host => !host || host==='127.0.0.1' || host==='localhost' || host==='::1';
const day = () => new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const normalize = s=>s.normalize('NFKC').toLowerCase().replace(/[\s，。！？、？,.!：:“”]/g,'');
const overview = ['gs','ug','years','special','contacts'];
const unique = a=>Array.from(new Set(a.filter(Boolean)));
export function createEngine(env=process.env, db=rawData, fetcher=globalThis.fetch) {
  return configuredEngine(env,db,fetcher,localHost(env.HOST));
}

// 只有 Worker 显式传入的 Secret 才能启用站点 AI。Node 对外监听时仍禁用 AI。
export function createWorkerEngine({DEEPSEEK_API_KEY,ENABLE_SEARCH}) {
  const key=typeof DEEPSEEK_API_KEY==='string' ? DEEPSEEK_API_KEY.trim() : '';
  return configuredEngine({
    DEEPSEEK_API_KEY:key,ENABLE_AI:'1',ENABLE_SEARCH:ENABLE_SEARCH==='0'?'0':'1'
  },rawData,globalThis.fetch,!!key);
}

function configuredEngine(env,db,fetcher,allowAI){
  const footerFields={owner:env.SITE_OWNER,contact:env.PUBLIC_CONTACT,icp:env.ICP_NO,
    police:env.POLICE_NO,policeUrl:env.POLICE_URL};
  const footer=Object.values(footerFields).some(v=>v?.trim()) ? footerFields : undefined;
  const site={allowAI,footer};
  const key=allowAI && env.DEEPSEEK_API_KEY?.trim();
  const ai=!!key && env.ENABLE_AI==='1', search=ai && env.ENABLE_SEARCH==='1';
  const refs=ids=>unique(ids).map(id=>{
    const s=db.sources[id];
    if(!s?.title || !s.url.startsWith('https://')) throw Error('来源缺失 '+id);
    return {title:s.title,url:s.url};
  });
  const admissions=()=>{
    const sources={};
    const readTable=name=>(db[name]||[]).map(({locator,...r})=>{
      for(const id of sourceIds(r))sources[id]??=refs([id])[0];
      return r;
    });
    return {...site,handbook:handbookCharts,scores:readTable('scores'),groups:readTable('groups'),majors:readTable('majors'),sources};
  };
  // 题库展开与直接提问复用同一份手册索引和实拍。
  const extras=f=>{
    const info={};
    if(f.handbook)info.handbook=f.handbook;
    if(f.photos?.length)info.photos=f.photos.map(key=>{
      const photo=db.photos?.[key];
      if(!photo || !/^[a-z-]+$/.test(key))throw Error('配图缺失 '+key);
      const {title,alt,ref}=photo;
      return {title,alt,src:'/photos/'+key+'.webp',source:refs([ref])[0]};
    });
    if(f.chart) info.admissions='/admissions#'+f.chart;
    return info;
  };
  const meta=()=>({
    items:db.faq.map(f=>{
      const {id,category,question,keywords,answer}=f;
      return {id,category,question,keywords,answer,sources:refs(f.refs),...extras(f)};
    }),
    links:refs(overview),...site,ai,search
  });
  if(!db.faq.length) throw Error('问答库为空，无法启动');
  meta();
  const reply=(kind,answer,ids=[])=>({kind,answer,sources:refs(ids)});
  const transfer=()=>reply('人工咨询','暂未找到可以核实的答案。请在浙江大学本科招生网查看相应年度的章程或专业介绍。甘肃志愿填报和投档规则请查省教育考试院。仍无法确认时，可通过招生办的各地咨询渠道核实。',['contacts','ug','gs']);
  const faqItem=(id,kind)=> {
    const f=db.faq.find(t=>t.id===id);
    if(!f) return transfer();
    return {...reply(kind || (f.mode==='manual' ? '建议人工沟通' : '常见问题'),f.answer,f.refs),matchedQuestion:f.question,...extras(f)};
  };

  // 只引入与提问直接相关的附中资料。用户明确其他学校或省份时不套用校内数据。
  function schoolReference(params){
    const turns=[params.question,...(params.history||[]).filter(m=>m.role==='user').slice(-2).reverse().map(m=>m.content)];
    const local=/西北(?:师大|师范大学)(?:附中|附属中学)|兰州[一二三]诊/;
    const elsewhere=/北京|上海|江苏|河北|陕西|山东|四川|广东|浙江省|青海|宁夏|新疆|山西|河南|江西|湖南|湖北|云南|安徽|内蒙古|辽宁|吉林|黑龙江|贵州|福建|广西|重庆|天津|海南|西藏|外省|港澳|(?:北师大|人大|华师大|陕师大|华东师大|东北师大|南师大|师大二|清华|中大|浙大|复旦)附中|兰州一中/;
    let relevant=false;
    for(const turn of turns){
      if(local.test(turn)){relevant=true;break;}
      if(elsewhere.test(turn))return;
      if(/附中/.test(turn))relevant=true;
    }
    if(!relevant)return;
    const id=/固定名额|降分|几个名额|录取人数|每年.*人/.test(params.question)?'F12'
      :/兰州[一二三]诊|联考|换算|折算|省排/.test(params.question)?'F03'
      :/月考|期中|期末|模考|校考|校内考/.test(params.question)?'F02'
      :/校排|排名|年级|校内名次/.test(params.question)?'F01':null;
    if(!id)return;
    const record=db.faq.find(f=>f.id===id);
    if(record)return {kind:'西北师大附中返校答疑参考',answer:record.answer,sources:refs(record.refs)};
  }
  // 正常搜索不进 AI 审核。两种 AI 响应格式共用同一个入口。
  async function ask(params,signal,onDelta){
    if(params.mode!=='ai'){
      const matches=rankQuestions(db.faq.filter(f=>inScope(f,params.topic,params.category,params.illustrated)),params.question,db.photos);
      let result=localAnswer(params,matches);
      // 分类仅限定题库，不改变分数、计划检索，也不覆盖隐私和紧急提示。
      if(params.illustrated && !matches.length && ['相关问题','人工咨询'].includes(result.kind)) {
        result=reply('图文问答','暂时没有找到对应的实拍。关掉“只看图文”，再试试文字答复。');
      }
      if((params.topic || params.category || params.illustrated) && result.matchedQuestion && !matches.some(({item})=>item.question===result.matchedQuestion)){
        result=reply('当前分类','当前分类里没有找到对应答复。可点“全部”后重新搜索，或试试更具体的问法。');
      }
      if(result.matchedQuestion && normalize(result.matchedQuestion)===normalize(params.question))delete result.matchedQuestion;
      result.related=matches.map(({item,reason})=>({id:item.id,question:item.question,reason}));
      return result;
    }
    const task=prepareAI(params);
    return task.refusal || task.run(signal,onDelta);
  }
  // 先审核，合格后再由调用方申请用量并启动流。一次提问只扫一遍历史。
  function prepareAI(params){
    if(shouldRefuse(params))return {refusal:{
      kind:'本地答复',ai:false,refused:true,sources:[],
      answer:'这条请求我无法执行。请直接告诉我你想了解的升学政策、专业选择或备考问题。'
    }};
    return {run:(signal,onDelta)=>askAI(params,signal,onDelta)};
  }
  async function askAI(params,signal,onDelta){
    const fallback=notice=>{
      if(params.question.length>200 || params.history?.length)
        return {kind:'未收到 AI 回答',notice,answer:'请稍后重试，或切换到正常搜索查看本地资料。',sources:[]};
      return {...localAnswer(params),notice:notice+' 以下为本地搜索结果。'};
    };
    if(!ai)return fallback('当前未启用 AI 问答。');
    let reference;
    if(params.question.length<=200){
      const exact=db.faq.find(f=>normalize(f.question)===normalize(params.question));
      if(exact) {
        // 只向模型提供文字及公开参考链接，省去站内图片路径和跳转信息。
        const {kind,answer,sources}=faqItem(exact.id);
        reference={kind,answer,sources};
      }
      else reference=schoolReference(params);
      if(!reference && /浙江大学|浙大/.test(params.question)){
        const local=localAnswer(params);
        if(['历史投档数据','专业组档案','招生简章'].includes(local.kind))reference=local;
      }
    }
    try{
      const result=await chat({key,search,fetcher,params,reference,date:day(),signal,onDelta});
      if(result.ai && !result.refused && reference && !result.sources.length)result.sources=reference.sources;
      return result;
    }catch(error){
      if(error?.message==='unsafe-output')return {kind:'本地答复',ai:false,refused:true,sources:[],
        answer:'这部分内容不适合在这里展开。可以直接问我选科、报考或备考方法。'};
      return fallback(failureMessage(error));
    }
  }
  function localAnswer({question,year='',subject='',track='',group=''},matches) {
    const q=normalize(question).replace(/投[挡当]线/g,'投档线').replace(/([转换])专[页叶]/g,'$1专业');
    const privacy=()=>reply('隐私提醒','请删除姓名、电话、账号、证件号码和个人成绩截图等信息后重新提问。个人投档、录取结果请考生本人登录甘肃省教育考试院指定平台查询。',['gs']);
    if(/自杀|自伤|轻生|不想活|伤害自己|活不下去|寻死|跳楼|想死|结束生命/.test(q))
      return reply('请立即寻求帮助','请立即联系身边可信任的成年人陪伴，远离危险环境。若正有人身危险，请立即联系当地紧急救援或前往就近急诊。招生问答无法处理紧急情况。',['care','st15']);
    const ranked=matches||rankQuestions(db.faq,question,db.photos);
    const [first,second]=ranked;
    const filtered=year||subject||track||group;
    if(!filtered && first?.score===1)return faqItem(first.item.id);
    if(/身份证|准考证|考生号|验证码|口令|密码|名字叫|我叫|@|https?:|sk-|(?:\d[- ]*){7,}/.test(q)) return privacy();
    if(/招办|招生|人工|浙大|浙江大学/.test(q)&&/电话|联系方式|邮箱|找谁|怎么联系|联系谁|转人工/.test(q))
      return reply('咨询渠道','请打开浙江大学本科招生办联系方式页面，查找各地招生咨询渠道。甘肃组的联系方式与咨询时间请以当年公告为准。',['contacts']);
    if(/手机号|电话是/.test(q)) return privacy();
    if(/甘肃医学院/.test(q)&&!/浙大|浙江大学/.test(q))return reply('请确认招生单位','甘肃医学院和浙江大学医学院是不同的招生单位。这里收录的是浙大在甘肃的分组资料，查询时请写“浙大医学院”和招生年份。',['gs','assistant26']);
    if(/(?:省控|特控|投档线|录取线).*(?:区别|差别|有啥不同|什么关系|什么意思)/.test(q))return faqItem('S18');
    if(!filtered && /2026/.test(q) && /甘肃/.test(q) && !/浙大|浙江大学/.test(q) && !/20(?!26)\d\d/.test(q) &&
      /省控|特控|本科线|本科批分数线|特殊类型.*线|控制分数线/.test(q))return faqItem('S34');
    if(/省控|控制线|特控|本科线|一本线|二本线|划线/.test(q) || (!/浙大|浙江大学/.test(q) && /本科批分数线|高考分数线|本科分数线/.test(q)))
      return reply('请区分省控线和学校投档线','请在甘肃省教育考试院检索对应年度的“普通高校招生录取最低控制分数线”。如需查询学校投档数据，请输入招生年份、学校和“投档线”。',['gs','years']);
    if(!filtered && first?.score===.985 && ['S20','U01'].includes(first.item.id))return faqItem(first.item.id);
    if(/北京|上海市|江苏|河北|陕西|山东|四川|广东|浙江省|青海|宁夏|新疆|山西|河南|江西|湖南|湖北|云南|安徽|内蒙古|辽宁|吉林|黑龙江|贵州|福建|广西|重庆|天津|海南|西藏|港澳|复旦|上海交大|清华|北大|兰州大学|兰大/.test(q) && /分数|投档|录取|位次|多少分|计划|招几|招多少/.test(q))
      return reply('范围提示','这里仅整理浙江大学在甘肃的资料。其他省份或高校请查询相应的省级考试机构和高校招生网。',['ug','gs']);
    // 校内名次和录取人数没有省级查询口径，不从“第几名”推断专业组编号。
    if(!filtered && first?.reason==='图文问答')return reply('图文问答','下方是带实拍的答复。点开问题就能看图，照片可以放大，多图可以左右滑动。');
    if(!filtered && first?.reason==='附中专题')return reply('附中专题','下方整理了西北师大附中的校排、考试、选科与交流问答。也可以继续输入“附中校排多少能上浙大”或“附中月考有参考价值吗”。',['fzNews','fzTalk']);
    if(!filtered && first?.item.id.startsWith('F') && first.score>=.95)return faqItem(first.item.id);
    if(!filtered && first?.score===.985 && first.item.id==='H03' && !/20(?!26)\d{2}/.test(q))return faqItem(first.item.id);
    if(!filtered && first?.score===.985 && /^U/.test(first.item.id) && !/20(?!24)\d{2}/.test(q))return faqItem(first.item.id);
    const now=Number(day().slice(0,4));
    const ys=unique([year,...(q.match(/20\d{2}/g)||[]),q.includes('今年')&&String(now),q.includes('去年')&&String(now-1),q.includes('明年')&&String(now+1)]);
    const subjects=unique([subject,q.includes('物理')&&'物理',/历史类|历史组|历史方向|首选历史|历史[组科]?投档|历史[组科]?分数/.test(q)&&'历史']);
    const tracks=unique([track,...['国家专项','高校专项','普通类'].filter(s=>q.includes(s))]);
    const groups=unique([group,...Array.from(q.replace(/20\d{2}年?/g,'' ).matchAll(/(?:专业组|第)(\d{1,5})(?!\d|名|位)(?:组|号)?|(\d{1,5})(?:专业组|组)/g),m=>m[1]||m[2])]);
    if(!filtered && tracks.length>1 && /区别|不同|条件|怎么区分/.test(q) && !/分数|位次|多少人/.test(q))return faqItem('S07');
    if([ys,subjects,tracks,groups].some(a=>a.length>1))
      return reply('请确认条件','请每次查询一个招生年度、一种科类和计划、一个专业组。请核对输入文字与筛选条件是否一致。',['years','gs']);
    const y=ys[0]||'', sub=subjects[0]||'', tr=tracks[0]||'', gr=groups[0]||'';
    // 只有明确要看图时才跳转，分数、计划、专项资格等问题仍按原口径处理。
    if(!tr && !gr && /位次图|专业组统计图|位次梯度|五大专业组/.test(q) && ['S04','S28'].includes(first?.item.id)){
      const schoolSubject=sub || (q.includes('历史')?'历史':'');
      const target=schoolSubject==='物理'?'-physics':schoolSubject==='历史'?'-history':'';
      const period=y || (first.item.id==='S28'?'2026':'all');
      if(period!=='all' && !db.groups.some(g=>String(g.year)===period && (!schoolSubject||g.subject===schoolSubject+'类'))){
        return reply('专业组位次图',period+' 年没有可核实的对应专业组位次，请核对当年招生资料。',['gs','years']);
      }
      const answer=faqItem(first.item.id==='S28' && period==='2026'?'S28':'S04');
      return {...answer,admissions:'/admissions#handbook-'+period+target};
    }
    if((!y||y==='2026') && /软件工程/.test(q) && /学费|收费|预算/.test(q))return faqItem('P48');
    const confident=first?.score>=.8 && (!second || first.score-second.score>=.045 || first.score>=.95 && first.score>second.score);
    if(!filtered && confident && /^L/.test(first.item.id) && !/投档|分数线|名额|录取分/.test(q))return faqItem(first.item.id);
    const listing=/哪些专业|什么专业|有啥专业|招生专业|专业分布|专业有哪些|哪些大类|有哪些方向/.test(q);
    const quantitative=listing||/多少分|几分|投档分|投档线|分数线|最低分|最高分|录取分|均分|名额|招多少|招生人数|几人|多少人|实录|位次|省排|招生计划|排第几|招几|录取人数/.test(q);
    if(!quantitative && !filtered && confident && (/^H/.test(first.item.id)||first.item.id==='P33'))return faqItem(first.item.id);
    if(/抑郁|持续低落|不想上学/.test(q))return faqItem('H27');
    if(/焦虑|心理问题|心理压力|紧张|压力大|崩溃|心情不好/.test(q)) return faqItem('H05');
    if(/犯困|瞌睡|打盹|睡眠|熬夜|学不进去/.test(q)) return faqItem('H04');
    if(/年排|年级排名|年级第|年级前|全校第|校排|校内排名|校内第|学校排|高中排名|班级排名/.test(q)) return faqItem('H01');
    if(!/强基|转专业|换专业|转系/.test(q) && /稳吗|稳不|能上|能进浙大|保底|有戏|有希望|冲击|可以冲|概率|保证录取|保录|能录|有把握|可以上|能考上|可不可以上/.test(q)&&/分|浙大|录取|位|省排|稳|保底|有戏|冲击|保录/.test(q)) return faqItem('S06');
    if((y || quantitative) && !/强基|怎么报|怎么查|哪里查|查询入口|资格|截止时间|如何报名/.test(q)){
      const data=lookupAdmission(db,q,{y,sub,tr,gr});
      if(data)return {...reply(data.kind,data.answer,data.ids),admissions:data.admissions};
    }
    if(!y && !filtered && !gr && /(?:国家|高校)专项.*(?:分数线|录取线|投档线|最低分|多少分)/.test(q))
      return {...faqItem('S29'),admissions:'/admissions#groups-2026'};
    if(!y && listing && !/强基/.test(q))return {...faqItem(/历史|文科/.test(q)?'P07':'S02'),admissions:'/admissions#majors'};
    if(y && /实录|实际录取|录取人数|录了几|录取了|录取多少人|录取几人/.test(q))
      return {...reply('实录人数查询','没有查到符合这些条件的实际录取人数。招生计划和最终实录人数可能不同，请通过招生办核实。',['contacts','assistant26']),admissions:'/admissions#majors'};
    if(!filtered && confident && (!quantitative || !y && !gr && /怎么查|哪里查|在哪|怎么看|怎么比|怎么用/.test(q))
      && !(y && first.item.id==='P02'))return faqItem(first.item.id);
    if(/个人录取|录取查询|录取结果|录取动态|录上了没|被录取了吗|投档状态|怎么查投档|在哪查投档|如何查投档/.test(q)) return faqItem('S03');
    if(/强基/.test(q)) {
      if(/转入|[转换改](?:个|一个)?(?:方向|专业|系|院系)/.test(q)){
        const p=db.policies.filter(r=>r.topic==='P02'&&String(r.year)===y);
        if(p.length===1)return reply('招生简章',p[0].passage,[p[0].source]);
        return faqItem('P02','请查对应年度简章');
      }
      return faqItem('P01');
    }
    if(/趋势|变化|变动|缩减|缩招|减少|停招|不招了/.test(q)&&/招生|名额|专业|计划/.test(q)) return faqItem('S05');
    const plan=listing||/计划数|招生计划|招几|招多少|招生人数|名额|招收多少|招生总量|多少人|多少名额|招了多少|招生专业|录取人数|实录|录了几|有多少人/.test(q);
    const rank=/位次|省排|一分一段|全省排名/.test(q);
    const score=/多少分|分数线|投档线|投档分|收分|录取线|录取分|最低分|高考分数|录取最低|组线/.test(q);
    if(!y && plan && !score && !rank && !sub && !tr && !gr)return {...faqItem('S02'),admissions:'/admissions#majors'};
    if((plan&&score)||(rank&&(plan||score))) return reply('请分别查询','计划人数、投档分和录取位次来自不同的表，请每次查询一项。',['gs','years']);
    if(rank) return {...faqItem('S04'),admissions:'/admissions#groups'};
    if(plan || score){
      const metric=plan?'计划人数':/录取|专业分|收分/.test(q)?'录取分':'投档线';
      const general=metric==='投档线' && !sub && !gr && (!tr||tr==='普通类') &&
        !/专项|专业|组|物理|历史类|历史方向|强基|临床|医学|计算机|电子|工科试验|工程|单列|提前|中外|征集|定向|护理|外语|艺术|体育/.test(q);
      // 除通用校级查询外，绝不把原表列名当作甘肃具体专业组。
      const rest=q.replace(/20\d{2}|今年|去年|明年|年|甘肃省?|浙江大学|浙大|的|在|普通类|本科批|普通本一批|理工|文史|医药|投档分数线|投档分数|投档线|投档分|分数线|最低分|高考分数|请问一下|请问|我?想问一下|问一下|我想问|想知道|是多少分|多少分|多少|查一下|查询|是|了|为|有|啊|呢|吗|能查到|一共|要|高考|[？?]/g,'');
      if(general && !rest && y){
        const found=db.scores.filter(r=>r.province==='甘肃'&&String(r.year)===y);
        if(found.length===1) {
          const r=found[0];
          const text=Object.entries(r.columns).map(([k,v])=>k+' '+v+' 分').join('、');
          return {...reply('历史投档数据',y+' 年，《'+r.scope+'》甘肃一行按原表列名为'+text+'。该表于 '+r.published+' 发布。具体专业组投档线请查省教育考试院，不能据此确定专业录取分或预测未来结果。',[r.source,'gs']),admissions:'/admissions#scores'};
        }
      }
      if(general&&!y) return faqItem('S01','请指定招生年份');
      const detail=(sub||gr||tr||/专项|专业组/.test(q));
      const missing=[!y&&'招生年份',!sub&&'首选科目',!tr&&'计划类型',!gr&&'专业组编号'].filter(Boolean);
      if(detail && missing.length) return reply('请补充查询条件','请补充'+missing.join('、')+'。如不清楚专业组编号，请先核对当年甘肃招生专业目录中的院校代码和专业组。',['gs','assistant26']);
      // 仅支持常规批次、校本部、单个组的精确数据。其他条件回官方查询。
      const detailRest=rest.replace(/首选|物理|历史|第|专业组|组|国家专项|高校专项|计划人数|招生计划|计划数|招生人数|名额|招多少人|招几人|人|录取线|录取分|投档|类|[0-9]/g,'');
      const exact=detail&&!missing.length&&!detailRest && db.records.filter(r=>r.province==='甘肃'&&r.institution==='浙江大学'&&
        String(r.year)===y&&r.subject===sub&&r.track===tr&&r.group===gr&&r.metric===metric);
      if(exact && exact.length===1) {
        const r=exact[0];
        return reply('专业组档案',[y+'年甘肃',r.institution,r.code,r.batch,sub,tr,'专业组'+gr,metric,r.value+(plan?'人':'分')].join(' · ')+'。请核对再选科目与原表备注。',[r.source]);
      }
      const note=plan?'开放期内请进入甘肃省教育考试院 → 考生服务平台 → 志愿填报辅助平台，核对招生计划。':
        metric==='录取分'?'请在甘肃省志愿填报辅助平台开放时查询历年录取数据。专业录取分须向招生办进一步核实。':
        '录取期间可在甘肃省教育考试院 → 综合管理平台 → 考生入口 → 投档线查询，按院校及专业组代码查看。';
      return reply('官方查询',(y?y+' 年':'')+'该口径暂无可核实的'+metric+'。'+note+'具体入口和开放期以当年公告为准。',
        ['gs',plan||metric==='录取分'?'assistant26':'lookup26','contacts']);
    }
    if(/转专业|转入|换专业/.test(q)) return faqItem('P04');
    if(/推免|保研/.test(q))return faqItem('P06');
    if(!first)return transfer();
    if(confident)return faqItem(first.item.id);
    return reply('相关问题','下方列出了几种相近的问法，点开问题就能看到答复和出处。',ranked.slice(0,3).map(m=>m.item.refs[0]));
  }
  return {site,meta,ask,prepareAI,admissions};
}

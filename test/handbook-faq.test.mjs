import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createEngine,rawData} from '../engine.mjs';
import {buildServer} from '../server.mjs';
import {inScope,rankQuestions} from '../public/match.mjs';

const variants={
  F01: ['西北师大附中年级多少名能考浙大','西北师范大学附属中学排多少能进浙大','师大附中年级第10可以冲浙江大学吗','附中月考年级前20可以冲浙大吗','附中校内排名多少可以进入浙大','考上浙江大学在附中得排第几','附中一般年级前几能考上浙大','附中一般多少分能上浙大'],
  F02: ['校内考试参考价值怎么样','附中校内考试参考价值怎么样','师大附中月考准不准','附中月考名次有参考意义吗','校内考试有用吗','校内考试参考价值如何','月考排名怎么看','附中校考准吗'],
  F03: ['附中联考能折算省排吗','兰州一诊排名','附中一模二模差距大'],
  F04: ['西北师大附中历史类多少名去浙大法学'],
  F05: ['附中临床医学要排多少名','附中毕业了想去浙大读医'],
  F06: ['附中高一选科计算机要化学吗'],
  F07: ['浙大和西北师大附中有什么对接','浙大老师来附中讲过课吗','西北师大附中与浙大有合作吗','西北师大附中和浙大对接过吗','附中选科宣讲','浙大与附中有没有签约'],
  F08: ['附中竞赛拿省奖能走强基吗'],
  F09: ['学长学姐返校宣讲问什么','附中返校宣讲'],
  F10: ['附中读书县里户籍能走专项吗'],
  F11: ['附中数学卷要不要刷外省题','附中数学卷和高考很像吗'],
  F12: ['附中每年能有多少人考入浙大','附中有固定名额吗','浙大每年在西北师大附中录几个','附中录取人数','附中录取多少人','附中往年有几个进了浙大','附中每年有多少人去浙大'],
  H01: ['校内排名多少可以进入浙大','年级排名大致在什么区间可以冲击浙江大学','年排多少上浙大'],
  H03: ['附中考的卷子能代表高考趋势吗','附中考题难吗'],
  H07: ['学习资料刷哪些题比较好'],
  H08: ['学习方法思维断点本'],
  L02: ['甘肃去杭州要多久','兰州杭州高铁'],
  L05: ['寝室实拍','有没有宿舍图片','寝室有图吗','想看看浙大宿舍是什么样','能看看宿舍吗','浙大宿舍照片'],
  L13: ['想看看食堂饭菜照片','食堂照片','浙大食堂伙食怎么样','浙大食堂照片'],
  L25: ['紫金港校园风光'],
  L26: ['图书馆环境','图书馆研讨间怎么约','浙大图书馆环境怎么样'],
  L27: ['浙大星辰灯在哪里'],
  P01: ['强基可以低分捡漏吗'],
  P03: ['大类变小类能任选吗'],
  P06: ['浙大推免率','浙大保研率有多少'],
  P50: ['新农科实验班'],
  S20: ['浙大和复旦上交名额怎么比'],
  S28: ['专业组位次图'],
  U01: ['浙大和上交复旦的分数线差别说明什么','浙大为何值得选择','为什么选择浙江大学'],
  U07: ['本科深造率','浙大2024届本科深造率'],
  U11: ['专业整合要追风口吗','选专业一定要追风口吗'],
  U12: ['华五AI+X微专业'],
  U13: ['文科生就业前景','文科生报浙大有什么前景']
};

test('返校手册两篇的 17 个主题都有答复和可点开的参考链接',()=>{
  const items=createEngine({}).meta().items;
  const covered=new Set(items.map(x=>x.handbook));
  for (const [part,n] of [['一',5],['二',12]]) {
    for(let i=1;i<=n;i++)assert.ok(covered.has(part+'·Q'+i));
  }
  for(const item of items){
    assert.ok(item.sources.length>0,item.id);
    for(const ref of item.sources)assert.equal(new URL(ref.url).protocol,'https:',item.id);
  }
  assert.equal(new Set(items.map(x=>x.id)).size,items.length);
});

test('题库中每个标题直接提问时，答复、图片和统计链接都与展开题目一致',async()=>{
  const engine=createEngine({});
  for (const item of engine.meta().items){
    const result=await engine.ask({question:item.question});
    for(const field of ['answer','photos','admissions','handbook']){
      assert.deepEqual(result[field],item[field],item.id+' '+field);
    }
  }
});

test('正常搜索用简称、长问句或看图请求时，实时推荐与提交答复一致',async()=>{
  const engine=createEngine({});
  const {items}=engine.meta();
  for(const [id,questions] of Object.entries(variants)){
    for(const question of questions){
      const first=rankQuestions(items,question)[0]?.item;
      assert.equal(first?.id,id,question);
      const result=await engine.ask({question});
      assert.equal(result.related[0]?.id,id,question);
      assert.equal(result.answer,first.answer,question);
    }
  }
});

async function serve(t,env={},db=rawData){
  const server=buildServer(env,createEngine(env,db));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return (url,body)=>fetch('http://127.0.0.1:'+server.address().port+url,body && {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
}

test('附中专题内可以省略校名，子分类约束提交结果，AI 接口拒收正常搜索的分类条件',async t=>{
  const request=await serve(t);
  const {items}=await (await request('/api/faq')).json();
  for(const [question,id] of [['月考有参考价值吗','F02'],['排名多少能冲浙大','F01'],['文科报考','F04'],['选科','F06']]){
    const topic='F',category=items.find(x=>x.id===id).category;
    const choices=items.filter(x=>inScope(x,topic,category));
    assert.equal(rankQuestions(choices,question)[0].item.id,id);
    const answer=await (await request('/api/ask',{question,topic,category})).json();
    assert.equal(answer.answer,choices.find(x=>x.id===id).answer);
    assert.ok(answer.related.every(x=>choices.some(y=>y.id===x.id)));
  }
  for (const params of [{mode:'ai',topic:'F'},{topic:'FS'},{category:['选科与报考']}]){
    assert.equal((await request('/api/ask',{question:'选科',...params})).status,400);
  }
});

test('本机配图均有关联答复、说明、出处和 WebP 文件',async t=>{
  const request=await serve(t);
  const {items}=await (await request('/api/faq')).json();
  const photos=new Map(items.flatMap(f=>f.photos||[]).map(photo=>[photo.src,photo]));
  assert.equal(photos.size,Object.keys(rawData.photos).length);
  for (const [src,{title,alt,source}] of photos){
    assert.ok(title && alt && source.title);
    assert.equal(new URL(source.url).protocol,'https:');
    const res=await request(src);
    assert.equal(res.status,200,src);
    assert.equal(res.headers.get('content-type'),'image/webp');
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',8,12),'WEBP');
  }
  assert.equal((await request('/photos/other.webp')).status,404);
});

test('公开模式只展示获审内容，隐藏手册索引、配图及内部跳转',async t=>{
  const db=structuredClone(rawData);
  const approved={status:'approved',review:'test',validUntil:'2099-01-01'};
  for(const id of ['F01','L05'])Object.assign(db.faq.find(x=>x.id===id),approved);
  const request=await serve(t,{SITE_MODE:'public',SITE_OWNER:'测试',PUBLIC_CONTACT:'测试',ICP_NO:'测试'},db);
  const {items}=await (await request('/api/faq')).json();
  for(const item of items.filter(x=>['F01','L05'].includes(x.id))){
    const result=await (await request('/api/ask',{question:item.question})).json();
    assert.equal(result.answer,item.answer);
    for(const k of ['handbook','photos','admissions']){
      assert.ok(!Object.hasOwn(item,k) && !Object.hasOwn(result,k));
    }
  }
  assert.equal((await request('/photos/loft.webp')).status,404);
});

const scenes={
  F07: ['看看附中化学公益课','想看看浙大附中交流照片','兰州高中化学公益课堂','甘肃 兰州 公益课堂照片','师大附中招生宣讲活动'],
  L03: ['临湖餐厅照片'],
  L04: ['跨校区坐车','浙大班车怎么预约'],
  L05: ['紫金港寝室布局','宿舍一般几个人','浙大宿舍图','浙大卧室照片','能不能看看浙大的宿舍内部','寝室照片'],
  L06: ['师姐，宿舍有独卫么','浴室条件','学长，寝室有独卫吗'],
  L09: ['报名后怎么查床位'],
  L11: ['玉湖快递站在哪里','浙大有快递驿站吗','快递怎么拿','紫金港快递站实景','快递站怎么去'],
  L13: ['学校的餐厅照片','浙大食堂实拍','浙大食堂图','浙大饭堂照片'],
  L15: ['可以看看食堂一顿饭大概多少钱吗','学长，我想知道浙大食堂贵不贵'],
  L16: ['银泉餐厅外观'],
  L21: ['浙大图书馆自习区实拍','紫金港自习室照片'],
  L22: ['浙大南门实景'],
  L24: ['浙江大学社团照片','百团大战照片','浙大社团招新长啥样','浙大社团有什么活动','社团纳新照片','浙大的社团有什么活动','社团招新现场图片','有没有学长学姐说说社团招新'],
  L25: ['想看浙江大学的图文介绍'],
  L26: ['单人研习间照片','学校图书馆图片','浙大研讨间有图吗','求紫金港图书馆照片','图书馆单人间有照片没','图书馆研习间'],
  L28: ['报到那天怎么去寝室','看看紫金港迎新接驳车照片','想看浙大新生报到现场','接驳车'],
  L29: ['紫金港访客专线怎么坐','听说学校有观光车'],
  P07: ['模拟法庭实拍'],
  P14: ['看图灵班的照片'],
  P15: ['工院卓工班照片','看卓越工程师班班会','看看竺院卓工班','工科班会照片','竺可桢学院卓工班现场图'],
  P21: ['农业机器人照片','灵巧手比赛','浙大灵巧手实拍','机器人比赛照片'],
  P23: ['浙大医学班去过哪里参观'],
  P31: ['浙大海宁开放日','浙大海宁校区开放日照片'],
  S04: ['历史类的位次图','2026甘肃物理专业组位次图'],
  S22: ['学校的咨询渠道'],
  S36: ['录取通知书实拍','浙大录取通知书里有什么','浙大通知书什么样','浙大2025年录取通知书照片'],
  U03: ['有没有机器狗的照片','滨江研究院参观'],
  U05: ['浙大机器人实验室照片','操场机器人基地','机器人与智能装备学生创新实践基地','机器人项目的分工与调试','我想看学院实拍 机器人'],
  U09: ['招聘会改简历'],
  U10: ['玉门油田实践'],
  U13: ['文科生招聘会现场','浙大文科专场招聘会','浙大文科招聘会照片']
};

test('图文和返校口语检索同时验证输入推荐、接口答复和图片顺序',async()=>{
  const engine=createEngine({});
  const {items}=engine.meta();
  for(const [id,questions] of Object.entries(scenes)){
    for(const question of questions){
      const top=rankQuestions(items,question)[0]?.item;
      assert.equal(top?.id,id,question);
      const answer=await engine.ask({question});
      assert.equal(answer.answer,top.answer,question);
      assert.equal(answer.related[0]?.id,id,question);
      assert.deepEqual(answer.photos,top.photos,question);
    }
  }
});

test('只看图文与专题筛选叠加，读取图注，输入推荐和提交时的图集顺序一致',async t=>{
  const request=await serve(t);
  const {items}=await (await request('/api/faq')).json();
  for(const topic of ['', 'UL','F','P','S']){
    const params=topic?{topic}:{};
    const visible=items.filter(item=>inScope(item,topic,'',true));
    assert.ok(visible.length && visible.every(item=>item.photos.length>0));
    const result=await (await request('/api/ask',{...params,question:'只看图文',illustrated:true})).json();
    assert.deepEqual(result.related.map(x=>x.id),rankQuestions(visible,'图文问答').map(x=>x.item.id));
    assert.equal(result.related.length,visible.length);
  }
  const data=await (await request('/api/ask',{question:'浙大社团照片',illustrated:true,topic:'UL'})).json();
  assert.equal(data.photos.length,2);
  assert.equal(data.related[0].id,'L24');
  assert.ok(data.related.every(({id})=>items.find(item=>item.id===id).photos?.length));
  const noMatch=await (await request('/api/ask',{question:'克隆火星',illustrated:true})).json();
  assert.match(noMatch.answer,/只看图文/);
  for(const options of [{illustrated:'true'},{mode:'ai',illustrated:true}]){
    assert.equal((await request('/api/ask',{question:'照片',...options})).status,400);
  }
});

test('正常搜索能打开对应科类和年份的位次图，冲突条件和缺失年份不替换',async()=>{
  const engine=createEngine({});
  for(const [question,scope] of [
    ['2025年物理类位次图','2025-physics'],['甘肃历史类位次图','all-history'],
    ['历年专业组位次图','all'],['2024历史类专业组统计图','2024-history'],
    ['甘肃省2026年物理类位次图','2026-physics'],['附中想学医临床','all-physics']
  ])assert.equal((await engine.ask({question})).admissions,'/admissions#handbook-'+scope,question);
  const miss=await engine.ask({question:'2023年历史类位次图'});
  assert.equal(miss.admissions,undefined);
  assert.match(miss.answer,/2023/);
  assert.equal((await engine.ask({question:'2024年物理类位次图',subject:'历史'})).kind,'请确认条件');
  assert.equal((await engine.ask({question:'2025年物理类位次图',year:'2026'})).kind,'请确认条件');
});

test('公开模式的搜索不会按未公开的照片及图注匹配',async()=>{
  const db=structuredClone(rawData);
  Object.assign(db.faq.find(x=>x.id==='L24'),{status:'approved',review:'test',validUntil:'2099-01-01'});
  const engine=createEngine({SITE_MODE:'public',SITE_OWNER:'测试',PUBLIC_CONTACT:'测试',ICP_NO:'测试'},db);
  assert.deepEqual((await engine.ask({question:'图文问答'})).related,[]);
  assert.ok(!engine.meta().items.some(x=>x.photos));
});

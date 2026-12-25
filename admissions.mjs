// 返校手册图 1、图 2 的补充数据，仅供内部交流。浙大各组分数、位次取自现有分组表。
export const handbookCharts = {
  title:'《浙江大学赴西北师大附中返校宣讲答疑手册》',
  study:{
    year:2024,
    indicators:[
      {name:'境内外升学深造',base:'全体本科毕业生',rate:70.06},
      {name:'赴“双一流”A 类高校、中科院或社科院',base:'境内深造者',rate:95.21},
      {name:'赴世界排名前 100 高校',base:'出国（境）深造者',rate:90.05},
      {name:'赴世界排名前 50 高校',base:'出国（境）深造者',rate:76.14}
    ],
    links:[
      {title:'浙大本科招生网 · 答考生问',url:'https://zdzsc.zju.edu.cn/2024/0621/c87334a2937730/page.htm'},
      {title:'教育在线 · 2024 届毕业去向',url:'https://www.eol.cn/news/dongtai/202502/t20250226_2655959.shtml'}
    ]
  }
};

// 汇总表、专业组与专业明细使用不同口径。只用原表对应字段回答定量查询。
export const sourceIds = row => [...new Set(Object.entries(row)
  .filter(([key])=>key==='source'||key.endsWith('Source')).map(([,value])=>value))];
const majorText = text => text.normalize('NFKC').toLowerCase()
  .replace(/[\s，,、()]/g,'').replaceAll('实验班','试验班')
  .replaceAll('卓工','卓越工程师').replaceAll('竺院','竺可桢学院');
const label = r=>[r.school,r.subject,r.track,r.group && r.group+'组',r.major].filter(Boolean).join(' ');

// 新高考按组查录取。分组来源、分专业计划和实际专业分数分别处理。
function groupLookup(db,visible,q,{y,sub,tr,gr}){
  if(!y || /征集|补录|提前批|强基|艺术|体育|中外|定向|控制线|特控|省控|过线|几率|最高分|平均分|均分|实录|实际录取/.test(q))return;
  const cutoff=/分数线|录取分|投档[分线]|最低分|收分|组线|几分|多少分|录取线|最低位次|排名|位次/.test(q);
  const detail=/学制|学费|学几年|读几年|包含|包括|所含|有哪些方向|有哪些专业/.test(q);
  const size=/计划人数|招多少|招几|名额|招生人数|计划数/.test(q);
  if(!cutoff&&!detail&&!size)return;
  const medical=/医学院|医药/.test(q);
  const inScope=r=>visible(r)&&String(r.year)===y&&(!sub||r.subject===sub+'类')&&(!tr||r.track===tr)
    &&(!gr||r.group===gr)&&(!medical||r.school==='浙江大学医学院');
  const groups=db.groups.filter(inScope);
  if(!groups.length)return;
  const subjectOnly=majorText(q)
    .replace(/20\d{2}年?|今年|去年|明年|(?:专业组|第)\d{1,5}(?:组|号)?|\d{1,5}(?:专业组|组)/g,'')
    .replace(/浙江大学|浙大|甘肃省?|医学院|医药|普通类?|国家专项|高校专项|本科批c?段?|本科一批|首选|物理类?|历史类?|高校|本科/g,'')
    .replace(/院校|专业组|组线|分数线?|最低|投档|录取|收分|几分|多少|位次|排名|各组|组|线|分|名次|参考/g,'')
    .replace(/请问|帮我|想知道|查一下|查询|查查|所在|是多少|和|及|还有|有|在|的|分别|是|为|吗|呢|啊|了|\?/g,'');
  if(!subjectOnly && cutoff && !size && !detail && !/一分一段/.test(q)){
    // 已有校方年度表的年份，保留校级查询与精确专业组档案的优先级。
    if(y!=='2026')return;
    const lines=groups.map(g=>label(g)+'　最低 '+g.min+' 分，参考位次 '+g.rank);
    return {kind:'专业组最低分与位次',answer:y+' 年甘肃本科批，按招生单位和专业组列示（第三方汇总）。\n'+
      lines.join('。\n')+'。\n\n这里是专业组最低分。位次按同分段累计人数列示，不能据此判断某一具体专业的录取分数。',
      ids:[...groups.flatMap(g=>[g.source,g.alternateSource]),'lookup26'],admissions:'/admissions#groups-'+y};
  }
  if(y!=='2026'||!subjectOnly||/各专业|分专业|计划和|实录|录取人数/.test(q))return;
  const name=subjectOnly.replace(/学制|学费|学几年|读几年|包含|包括|所含|哪些方向|哪些专业|计划人数|招生人数|招收|招生|名额|计划数|招|几人|人$|专业|多少钱|钱|元|一年/g,'');
  if(name.length<2)return;
  const rows=db.majors.filter(r=>inScope(r)&&r.group&&(
    majorText(r.major).includes(name)||r.includes?.some(word=>majorText(word).includes(name))));
  if(!rows.length || rows.length>6 || rows.some(r=>Number.isFinite(r.min)))return;
  const ids=[],lines=[];
  for(const row of rows){
    const g=groups.find(g=>g.school===row.school&&g.group===row.group&&g.subject===row.subject&&g.track===row.track);
    if(!g)continue;
    ids.push(row.source,row.groupSource,row.includesSource,g.source,g.alternateSource);
    const info=[];
    if(row.plan)info.push((row.includes?.length?'大类':'')+'计划 '+row.plan+' 人');
    if(cutoff)info.push('所在组最低 '+g.min+' 分，参考位次 '+g.rank);
    if(detail && row.duration)info.push('计划学制 '+row.duration);
    if(detail && row.tuition)info.push('计划所列学费 '+row.tuition+' 元/年');
    if(row.includes?.length && (detail||!majorText(row.major).includes(name)))info.push('所含专业有'+row.includes.join('、'));
    lines.push(label(row)+'，'+info.join('，')+'。');
  }
  if(!lines.length)return;
  const note=cutoff?'组线只能用来了解所在专业组的情况，不能作为这个专业的最低录取分。':'大类中的培养方向共用该项计划。学费按计划所列标准展示，专业确认后不同年级的实际收费请核对当年章程。';
  return {kind:'专业计划与所在组',answer:y+' 年甘肃招生资料（第三方汇总）。\n'+lines.join('\n')+'\n\n'+note,
    ids,admissions:'/admissions#majors-'+y};
}

export function lookupAdmission(db,visible,q,{y,sub,tr,gr}) {
  q=q.replace(/到底|究竟|一共|能不能帮我查一下/g,'');
  const groupResult=groupLookup(db,visible,q,{y,sub,tr,gr});
  if(groupResult)return groupResult;
  q=q.replace(/招生总人数/g,'招生人数');
  if(/征集|补录|提前批|强基|艺术|体育|中外|定向|省控|控制线|一本线|投档线|投档分/.test(q))return;
  const listing=/哪些专业|什么专业|有啥专业|招生专业|专业分布|专业有哪些|哪些大类|有哪些方向|组的?专业$/.test(q);
  const plan=listing||/计划数|招生计划|计划.*(?:人|名额)|名额|招几|招(?:收|了)?多少|招生人数|招了几|多少人|几人|招生总量|招生情况|计划$/.test(q);
  const actual=/实录|实际录取|录了|录取人数|录取了|录取多少人|录取几人/.test(q);
  const score=/录取分|分数线|录取线|收分|多少分|几分|最低分|最高分|均分|平均分|专业分(?!布)/.test(q);
  const rank=/位次|省排|排名|排第几/.test(q);
  const byMajor=/各专业|分专业|每个专业|不同专业|各个专业|专业分数/.test(q);
  if(!plan&&!score&&!rank&&!actual)return;
  const medical=/医学院|医药/.test(q);
  const subject=sub?sub+'类':/理科(?![实试]验班)|(?<!未来)理工/.test(q)?'理科':/文科|文史/.test(q)?'文科':'';
  // 剩余专业词必须能在原专业名中定位，不能拿相似专业数据作答。
  const term=majorText(q)
    .replace(/20\d{2}年?|今年|明年|去年|(?:专业组|第)\d{1,5}(?:组|号)?|\d{1,5}(?:专业组|组)/g,'')
    .replace(/浙江大学|浙大|甘肃省?|医学院|医药|普通类?|国家专项|高校专项|本科批c?段?|首选|物理类?|历史类?|理科(?!试验班)|(?<!未来)理工类?|文科|文史类?/g,'')
    .replace(/能报考?|能选|可以填报|可以报考?|能填报?|可报考?|可选|有啥|什么专业|专业分布|(?:每个|各个|不同|分)专业|哪些大类|哪些方向|招生总量|招哪些/g,'')
    .replace(/实际录取|实录|录取|最低|最高|平均|均分|省排名?|位次|排名|排第几|招生|收分|招收|招了?|录了?|人数|名额|专业分|分数线?|专业组|组号|计划|专业|几个人|几人|几分|多少(?:个人|人|名)?|哪些|线|分/g,'')
    .replace(/请问|帮我|想知道|查一下|查询|查查|历年|往年|总共|一共|共有|情况|各|有|在|的|分别|是|为|吗|呢|啊|了|\?/g,'')
    .replace(/^[和与及]+|[和与及]+$/g,'');
  if(y && !term && !sub && !medical && !gr && !plan && !actual && !/专业|均分|平均|最高/.test(q)
    && /录取分|录取线|收分/.test(q)){
    const groups=db.groups.filter(r=>visible(r)&&String(r.year)===y&&(!tr||r.track===tr));
    if(groups.length){
      const lines=groups.map(r=>label(r)+' 最低 '+r.min+' 分');
      return {kind:'分组录取资料',answer:y+' 年甘肃各组最低分（第三方整理）。\n'+lines.join('。\n')+
        '。\n组内不同专业的分数有差异，组线不能代替具体专业录取分。请在甘肃省志愿填报辅助平台核对历年录取数据。',
        ids:[...groups.flatMap(sourceIds),'assistant26'],admissions:'/admissions#groups-'+y};
    }
  }
  if(term.length===1 || (!term && !medical && !gr && !plan && !actual && !byMajor))return;
  // 没有年份时只对明确的专业词展示历史记录，并逐条注明年份。
  if(!y){
    if(term.length<2 || gr || (!score&&!rank&&!actual&&!/招多少|招几|计划数|招生计划|几个名额/.test(q)))return;
    const results=[...new Set(db.majors.filter(visible).map(r=>r.year))].sort((a,b)=>b-a)
      .map(year=>lookupAdmission(db,visible,q,{y:String(year),sub,tr,gr})).filter(Boolean).slice(0,3);
    if(!results.length)return;
    return {kind:'历年专业资料',answer:results.map(r=>r.answer).join('\n'),ids:results.flatMap(r=>r.ids),admissions:results[0].admissions};
  }
  const matches=r=>visible(r)&&String(r.year)===y&&(!tr||r.track===tr)&&(!gr||r.group===gr)
    &&(!medical||r.school==='浙江大学医学院')&&(!subject||r.subject===subject);
  const stats=[];
  if(actual)stats.push(['admitted','实录','人']);
  if(plan && (!actual||/计划人数|计划数|计划和|计划与/.test(q)))stats.push(['plan','计划','人']);
  if(score){
    if(/均分|平均分/.test(q))stats.push(['avg','平均分','分']);
    if(/最高/.test(q))stats.push(['max','最高分','分']);
    if(/最低/.test(q)||!/最高|均分|平均/.test(q))stats.push(['min','最低分','分']);
  }
  if(rank)stats.push(['rank','最低位次','名']);
  if(!stats.length)return;
  const result=(kind,answer,records,anchor)=>({
    kind,answer,ids:records.flatMap(r=>[r.source,r.groupSource,r.majorSource,r.trackSource,...stats.map(([key])=>r[key+'Source'])]),
    admissions:'/admissions#'+anchor
  });
  const summary=!term && (medical||gr) && !plan && !actual && !byMajor && !/专业录取|专业分/.test(q);
  const records=(summary?db.groups:db.majors).filter(r=>matches(r)
    &&(!term || majorText(r.major).includes(term)) && stats.every(([key])=>Number.isFinite(r[key])))
    .sort((a,b)=>['普通类','国家专项','高校专项'].indexOf(a.track)-['普通类','国家专项','高校专项'].indexOf(b.track));
  if(!records.length)return;
  const title=y+' 年甘肃'+(summary?'专业组':'分专业')+'资料（第三方整理）';
  const anchor=summary?'groups-'+y:'majors-'+y;
  if(!listing && records.length>4 && stats.length===1 && ['plan','admitted'].includes(stats[0][0])){
    const [key,name]=stats[0];
    const totals=new Map();
    for(const r of records){
      const id=label({...r,major:'',group:''});
      totals.set(id,(totals.get(id)||0)+r[key]);
    }
    const lines=[...totals].map(([k,n])=>k+' '+name+' '+n+' 人');
    const sum=records.reduce((n,r)=>n+r[key],0);
    return result('专业人数汇总',title+'中，符合条件的 '+records.length+' 条记录'+name+'合计 '+sum+' 人。'+lines.join('，')+'。合计仅限表内所列专业。',records,anchor);
  }
  const lines=records.slice(0,5).map(r=>label(r)+'，'+stats.map(([k,name,unit])=>name+' '+r[k]+' '+unit).join('、'));
  const tail=records.length>5?'共 '+records.length+' 条，更多方向可打开历年招生表查看。':'请按年度和计划类型对照原表。';
  return result(summary?'专业组最低分与位次':'分专业招生资料',title+'。'+lines.join('。\n')+'。'+tail,records.slice(0,5),anchor);
}

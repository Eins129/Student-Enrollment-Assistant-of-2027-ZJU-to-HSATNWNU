import {applySite} from './campus.js';
import {renderPlanChart,renderScoreChart} from './record-charts.js';
import {recordRoute,majorAnchor,subjectCodes,sections,yearRange} from './record-routes.mjs';

const el = id => document.getElementById(id);
const unique = values => [...new Set(values)];
const sum = (rows, field) => {
  const values = rows.map(r=>r[field]).filter(Number.isFinite);
  return values.length ? values.reduce((a,b)=>a+b,0) : undefined;
};
const fields = {
  year:'年份', science:'理工 / 理科', arts:'文史 / 文科', medicine:'医药', scope:'学校原表', published:'发布日期',
  school:'招生单位', subject:'科类', track:'计划类型', batch:'批次', group:'专业组', requirements:'再选科目',
  major:'专业或招生大类', majorCode:'专业代码', count:'专业条目', plan:'计划人数', admitted:'实录人数', min:'最低分', avg:'平均分',
  max:'最高分', rank:'参考位次', duration:'学制', tuition:'学费（元/年）', includes:'所含专业', note:'备注',
  groupMin:'所在组最低分', groupRank:'所在组位次', source:'来源'
};
const numeric = new Set(['science','arts','medicine','count','plan','admitted','min','avg','max','rank','tuition','groupMin','groupRank']);
const keys = row => unique(Object.entries(row).filter(([k])=>k==='source'||k.endsWith('Source')).map(([,id])=>id));
const activeFields = (rows, columns) => columns.filter(c=>rows.some(r=>r[c]!=null && r[c]!==''));
const node = (tag,text='') => {
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
};
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s，,、()]/g,'')
  .replace(/实验班/g,'试验班').replace(/卓工/g,'卓越工程师').replace(/竺院/g,'竺可桢学院');
let sources,visit,groupView;
const modified=e=>e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button>0;
const animate=matchMedia('(prefers-reduced-motion:no-preference)');
const transitions=new WeakMap();
function reveal(panel,mode,delay=0){
  if(!panel || !panel.animate || !animate.matches)return;
  const previous=transitions.get(panel);
  if(previous)previous.cancel();
  const positions={
    index:'translateY(14px)',groups:'translateY(12px)',majors:'translateX(12px)',
    scores:'translateY(10px)', 'handbook-study':'translateY(8px) scale(.992)',
    heading:'translateX(-9px)',return:'translateX(-5px)',chart:'translateY(5px)'
  };
  // 长表只对首部做局部转场，避免把整张表建成动画图层。
  const frames=[{opacity:.25,transform:positions[mode]},{opacity:1,transform:'none'}];
  transitions.set(panel,panel.animate(frames,{duration:mode==='chart'?230:360,delay,
    easing:'cubic-bezier(.19,.78,.23,1)',fill:'backwards'}));
}
function replaceFilter(hash){
  const {indexFrom}=history.state||{};
  history.replaceState(indexFrom?{indexFrom:true}:null,'',hash);
}
const groupKey=r=>[r.year,r.school,r.track,r.subject,r.group].join('|');
function refLink(id,label){
  const ref=sources[id];
  const format=(ref.url.match(/\.(csv|xlsx)($|\?)/i)||[])[1];
  const a=node('a',label+(format?' '+format.toUpperCase()+' ↓':' ↗'));
  a.title=ref.title;
  a.setAttribute('aria-label',ref.title);
  a.href=ref.url;
  a.target='_blank';
  a.rel='noopener noreferrer';
  return a;
}

function majorCell(cell,r){
  const title=node('button',r.major);
  title.type='button';
  title.setAttribute('aria-expanded','false');
  cell.append(title);
  let panel;
  title.addEventListener('click',()=>{
    if(panel){
      panel.remove();
      panel=null;
      title.setAttribute('aria-expanded','false');
      cell.parentElement.classList.remove('expanded');
      return;
    }
    title.setAttribute('aria-expanded','true');
    cell.parentElement.classList.add('expanded');
    panel=node('tr');
    panel.className='expanded-row';
    const content=panel.insertCell();
    const parent=cell.parentElement;
    content.colSpan=parent.cells.length;
    content.append(programInfo(r));
    parent.after(panel);
  });
}

function programInfo(r){
  const info=node('div');
  info.className='program-info';
  const tags=[r.year+' 年',r.school,r.batch,r.subject,r.track,r.group&&r.group+' 组',r.majorCode&&'专业代码 '+r.majorCode];
  info.append(node('p',tags.filter(Boolean).join(' · ')));
  const extra=[r.duration&&'学制 '+r.duration,r.tuition&&'学费 '+r.tuition.toLocaleString('zh-CN')+' 元/年',r.requirements];
  if(extra.some(Boolean))info.append(node('p',extra.filter(Boolean).join(' · ')));
  if(r.includes && r.includes.length)info.append(node('p','所含专业　'+r.includes.join('、')));
  if(r.note)info.append(node('p',r.note));
  if(r.groupBasis)info.append(node('p','组号依据　'+r.groupBasis));
  if(r.groupMin)info.append(node('p','所在组最低 '+r.groupMin+' 分，参考位次 '+r.groupRank+'。专业录取分请单独核对。'));
  const notes=node('div'),links=node('div');
  notes.append(...info.childNodes);
  links.append(node('strong','资料来源'));
  for(const id of keys(r))links.append(refLink(id,sources[id].title));
  info.append(notes,links);
  return info;
}

// 分数卡和表格中的组号使用同一组精确筛选条件。
function planLink(row,cardLabel){
  const link=node('a',cardLabel || row.group+' →');
  link.href=majorAnchor(row);
  link.setAttribute('aria-label',cardLabel
    ? cardLabel+'，查看对应的专业计划'
    : row.year+' 年 '+row.school+' '+row.group+' 组专业计划');
  link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    // 保留原图表与触发位置。焦点移到标题，不唤起手机键盘。
    const entry=link.closest('#highlights')?'highlights':link.closest('#handbook')?'handbook':'group-table';
    history.replaceState({...history.state,trigger:link.hash,entry},'',groupView);
    history.pushState({from:groupView},'',link.href);
    visit();
  });
  return link;
}

function table(id, title, rows, columns, scale=0) {
  const host=el(id);
  host.textContent='';
  if(!rows.length)return;
  const fieldsInUse=activeFields(rows,columns);
  host.classList.toggle('with-admitted',fieldsInUse.includes('admitted'));
  host.tabIndex=0;
  host.setAttribute('role','region');
  host.setAttribute('aria-label',title);
  const grid=node('table');
  grid.setAttribute('aria-label',title);
  const header=grid.createTHead().insertRow();
  for(const field of fieldsInUse){
    const th=node('th',id==='major-table' && field==='min'?'专业最低分':fields[field]);
    th.scope='col';
    th.className=field+(numeric.has(field)?' num':'');
    header.append(th);
  }
  const body=grid.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    if(row.total)tr.className='total';
    fieldsInUse.forEach((key,i)=>{
      const cell=node(i?'td':'th');
      if(!i)cell.scope='row';
      cell.className=key+(numeric.has(key)?' num':'');
      if(numeric.has(key))cell.dataset.label=header.cells[i].textContent;
      if(key==='major'){
        majorCell(cell,row);
      }else if(key==='source'){
        cell.append(refLink(row.source,row.columns?'校方原表':'分数'));
      }else if(id==='group-table' && key==='group' && row.selectable){
        cell.classList.add('linked');
        cell.append(planLink(row));
      }else if(key==='track' && row.track){
        const badge=node('span',row.track);
        badge.className='track-tag';
        badge.dataset.track=row.track;
        cell.append(badge);
      } else {
        if(scale && key==='plan' && row.plan && !row.total){
          const bar=node('progress');
          bar.max=scale;
          bar.value=row.plan;
          bar.setAttribute('aria-hidden','true');
          cell.append(bar);
        }
        const text=String(row[key]==null?'':row[key]);
        cell.append(key==='requirements'?text.replace(/^首选(?:历史|物理)(?:，再选)?/,'')
          :key==='tuition'&&row.tuition?row.tuition.toLocaleString('zh-CN'):text);
      }
      tr.append(cell);
    });
  }
  host.append(grid);
}

function distribution(rows) {
  const buckets=new Map();
  for(const row of rows){
    const key=[row.year,row.school,row.subject,row.track].join('|');
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(row);
  }
  const stats = list=>({count:list.length,plan:sum(list,'plan'),admitted:sum(list,'admitted')});
  const parts=Array.from(buckets.values(),list=>{
    const {year,school,subject,track}=list[0];
    return {year,school,subject,track,...stats(list)};
  });
  const scale=Math.max(0,...parts.map(row=>row.plan||0));
  if(parts.length>1 && unique(rows.map(r=>r.year)).length===1)parts.push({year:'合计',total:true,...stats(rows)});
  table('distribution','所选专业分布',parts,['year','school','subject','track','count','plan','admitted'],scale);
}

const columns=['major','year','school','subject','track','group','majorCode','plan','admitted','min','avg','max','rank',
  'groupMin','groupRank','requirements','duration','tuition','batch','includes','note','source'];
function download(rows){
  const cols=activeFields(rows,columns.slice(0,-1));
  const csv=[[...cols.map(c=>fields[c]),fields.source],...rows.map(row=>[
    ...cols.map(c=>c==='group'&&row.group?"'"+row.group:row[c]),keys(row).map(key=>sources[key].url).join(' ')
  ])].map(line=>line.map(v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const link=node('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  link.download='浙大甘肃招生明细-'+(el('major-year').value||'历年')+'.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function setupMajors(rows){
  const filterIds=['major-year','subject','track','school'];
  const year=el('major-year');
  const searchText=new Map(rows.map(r=>[r,normalize([r.major,r.group,r.majorCode,r.batch,r.school,r.subject,
    r.track,r.requirements,...(r.includes||[])].join(' '))]));
  let selected,matched;
  const back=el('back-to-groups');
  back.onclick=event=>{
    if(!history.state || !history.state.from || event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    history.back();
  };
  function editFilter(event){
    if(selected){
      if(event.target!==el('term'))el('term').value='';
      selected=null;
      back.hidden=true;
      replaceFilter('#majors'+(year.value?'-'+year.value:'-all'));
    }
    render();
  }
  const years=unique(rows.map(r=>String(r.year)));
  for(const id of filterIds){
    const field=el(id);
    field.add(new Option('全部',''));
    const values=id==='major-year'?years:unique(rows.map(r=>r[id]));
    for(const val of values)field.add(new Option(val,val));
    field.addEventListener('change',event=>{
      if(id==='major-year'){
        for(const k of ['subject','track','school'])el(k).value='';
        if(!selected)replaceFilter('#majors'+(year.value?'-'+year.value:'-all'));
      }
      editFilter(event);
    });
  }
  function render(){
    const inYear=rows.filter(r=>!year.value||String(r.year)===year.value);
    for(const k of ['subject','track','school']){
      for(const option of el(k).options)option.hidden=Boolean(option.value&&!inYear.some(r=>r[k]===option.value));
    }
    const terms=term.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const filters=['subject','track','school'].map(k=>[k,el(k).value]).filter(([,value])=>value);
    const group=selected && groupKey(selected);
    matched=selected ? inYear.filter(r=>groupKey(r)===group) :
      inYear.filter(r=>filters.every(([key,value])=>r[key]===value)
      && terms.every(text=>searchText.get(r).includes(text)));
    renderPlanChart(el('plan-chart'),matched);
    distribution(matched);
    renderTable();
  }
  // 只变更排序时保留原有环图、分布表、图表焦点与分组选择。
  function renderTable(){
    const matches=matched.slice();
    const sort=el('sort');
    for(const option of sort.options)option.hidden=!!option.value&&!matches.some(r=>Number.isFinite(r[option.value]));
    if(sort.selectedOptions[0] && sort.selectedOptions[0].hidden)sort.value='';
    const key=sort.value;
    if(key)matches.sort((a,b)=>{
      if(a[key]==null||b[key]==null)return Number(a[key]==null)-Number(b[key]==null);
      return ['rank','tuition'].includes(key)?a[key]-b[key]:b[key]-a[key];
    });
    const view=['major',...(!year.value?['year']:[]),'subject','track','group','plan','admitted','min','avg','max','rank',
      'groupMin','requirements','duration','tuition','school'];
    table('major-table','分专业招生明细',matches,view);
    el('hits').textContent=matches.length?'专业明细 · '+matches.length+' 条':'没有匹配项，请调整筛选条件';
    el('export').hidden=!matches.length;
    el('export').onclick=()=>download(matches);
  }
  function reset(value=years[0],group){
    if(pending)cancelAnimationFrame(pending);
    pending=0;
    for(const id of filterIds)el(id).value='';
    year.value=value;
    el('sort').value='';
    selected=group;
    back.hidden=!group;
    if(group){
      const from=history.state && history.state.from;
      back.href=from || '#groups-'+group.year+'-'+subjectCodes[group.subject];
      back.textContent=from && from.startsWith('#handbook')?'← 返回位次图':'← 返回分组表';
    }
    el('term').value=group ? group.group : '';
    if(group)for(const k of ['school','subject','track'])el(k).value=group[k];
    render();
  }
  const term=el('term');
  let pending=0;
  function editTerm(event){
    if(event.isComposing || pending)return;
    pending=requestAnimationFrame(()=>{
      pending=0;
      if(!el('majors').hidden)editFilter(event);
    });
  }
  term.addEventListener('input',editTerm);
  term.addEventListener('compositionend',editTerm);
  el('sort').addEventListener('change',renderTable);
  el('reset-table').onclick=()=>{
    reset();
    replaceFilter('#majors');
  };
  return (value,group)=>reset(value==='all'?'':years.includes(value)?value:years[0],group);
}

function setupGroups(groups,majors,book){
  const years=unique(groups.map(r=>r.year)).sort((a,b)=>b-a);
  const host=el('group-years');
  const switcher=document.querySelector('#groups .chart-switch');
  switcher.hidden=!book || !years.length;
  switcher.parentElement.classList.toggle('with-charts',!switcher.hidden);
  const scales=new Map();
  for(const g of groups){
    const step=g.subject==='物理类'?250:50;
    if(g.rank)scales.set(g.subject,Math.max(scales.get(g.subject)||0,step*Math.ceil(g.rank/step)));
  }
  const subjects=el('group-subjects');
  const subjectSet=new Set(groups.map(g=>g.subject));
  subjects.hidden=subjectSet.size<2;
  let year=years[0],graph=false,subject='';
  function show(value,chart,filter=''){
    subject=subjectSet.has(filter)?filter:'';
    for(const button of subjects.children)button.setAttribute('aria-pressed',String(subject===button.value));
    year=value;
    graph=Boolean(chart && !switcher.hidden);
    el('group-grid').hidden=graph;
    el('handbook').hidden=!graph;
    for(const btn of switcher.children)btn.setAttribute('aria-pressed',String(!el(btn.getAttribute('aria-controls')).hidden));
    groupView=(graph?'#handbook-':'#groups-')+(year||'all')+(subject?'-'+subjectCodes[subject]:'');
    const rows=groups.filter(r=>(!value||r.year===value)&&(!subject||r.subject===subject));
    for(const btn of host.children)btn.setAttribute('aria-pressed',String(btn.value===String(value)));
    if(graph)rankChart(book,rows,majors,scales);
    else showTable(rows,value);
    const notes=el('group-notes');
    notes.textContent='';
    const refs=unique(rows.flatMap(keys));
    if(refs.length){
      const detail=node('details');
      detail.append(node('summary','分组依据与参考来源 · '+refs.length+' 份'));
      for(const id of refs)detail.append(refLink(id,sources[id].title));
      notes.append(detail);
    }
  }
  function showTable(rows,value){
    const highlights=el('highlights');
    highlights.textContent='';
    const ordinary=rows.filter(r=>r.year===(value||years[0])&&r.track==='普通类');
    for(const r of ordinary){
      const card=node('div');
      card.className='highlight';
      const name=r.school==='浙江大学'?'浙大':'浙大医学院';
      const title=node('p');
      const label=[r.year,name,r.subject,r.group+' 组'].join(' · ');
      title.append(majors.has(groupKey(r)) ? planLink(r,label) : label);
      card.append(title);
      const line=node('div');
      line.append(node('strong',r.min),node('span','分'),node('span','参考位次 '+r.rank));
      card.append(line);
      const prior=groups.find(p=>p.year===r.year-1&&p.school===r.school&&p.subject===r.subject&&p.track===r.track);
      if(prior){
        const diff=r.min-prior.min;
        card.append(node('small','上年普通类 '+prior.group+' 组 '+prior.min+' 分　'+(diff===0?'持平':(diff>0?'↑ ':'↓ ')+Math.abs(diff)+' 分')));
      }
      highlights.append(card);
    }
    const tableRows=rows.map(r=>({...r,selectable:majors.has(groupKey(r))}));
    table('group-table','甘肃各专业组分数与位次',tableRows,[...(!value?['year']:[]),'school','subject','track','group','min','rank','plan','requirements','source']);
  }
  function select(value,chart,filter=subject){
    show(value,chart,filter);
    replaceFilter(groupView);
    reveal(graph?el('handbook').firstElementChild:el('highlights'),'chart');
  }
  for(const button of subjects.children)button.onclick=()=>select(year,graph,button.value);
  for(const button of switcher.children)button.onclick=()=>select(year,button.getAttribute('aria-controls')==='handbook');
  for(const value of [...years,'']){
    const button=node('button',value||'全部');
    button.value=value;
    button.onclick=()=>select(value,graph);
    host.append(button);
  }
  return (y,chart,filter)=>show(y==='all'?'':years.includes(Number(y))?Number(y):years[0],chart,filter);
}

// 文字标签给出确切数值，条形长度只用作同一刻度内的比较。
function bar(list,label,value,end,scale,tone){
  const row=node('li'), line=node('span'), fill=node('span');
  row.className=tone;
  if(label.querySelector('a'))row.classList.add('linked');
  line.className='bar-track';
  line.setAttribute('aria-hidden','true');
  fill.style.width=100*end/scale+'%';
  line.append(fill);
  row.append(label,value,line);
  list.append(row);
}

function scaleLabels(list,max,units=''){
  const scale=node('div');
  scale.className='chart-axis';
  scale.setAttribute('aria-hidden','true');
  scale.append(...[0,max/2,max].map(n=>node('span',n+units)));
  list.after(scale);
}

function caption(chart,source,links){
  const credit=chart.querySelector('figcaption');
  credit.append(node('span',source));
  for(const {title,url} of links){
    const a=node('a',title+' ↗');
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    credit.append(a);
  }
}

// 手册图 1 直接读取当前分组表。两科分别排位，年份间按同一科类共用刻度。
function rankChart({title},rows,selectable,scales){
  const host=el('handbook');
  host.textContent='';
  const sorted=rows.filter(g=>Number.isFinite(g.rank)).sort((a,b)=>a.rank-b.rank);
  for(const year of unique(sorted.map(r=>r.year)).sort((a,b)=>b-a)){
    const fig=node('figure');
    fig.className='handbook-figure rank-chart';
    const groups=sorted.filter(g=>g.year===year);
    const single=unique(groups.map(g=>g.subject)).length===1;
    fig.classList.toggle('single-subject',single);
    for(const subject of ['物理类','历史类']){
      const lines=groups.filter(g=>g.subject===subject);
      if(!lines.length)continue;
      const panel=node('div'), list=node('ul');
      if(!single && subject==='历史类')panel.className='chart-note';
      list.className='chart-list';
      panel.append(node('h3',year+' 年甘肃'+subject+' · '+lines.length+' 个专业组'),list);
      for(const g of lines){
        const label=node('span'),value=node('span');
        const name=g.track==='普通类'?(g.school==='浙江大学'?'校本部普通类':'医学院普通类'):g.track;
        if(selectable.has(groupKey(g))){
          const link=planLink(g);
          link.textContent=g.group+' 组';
          label.append(link);
        }else label.append(g.group+' 组');
        label.append(' '+name);
        value.append(g.min+' 分',node('strong',g.rank+' 名'));
        bar(list,label,value,g.rank,scales.get(subject),g.track==='普通类'?'regular':'special');
      }
      scaleLabels(list,scales.get(subject),' 名');
      if(!single && subject==='历史类')panel.append(node('p','两科分开排位，横轴刻度不同。同科类历年使用相同刻度。位次看同分段累计人数，数字越小越靠前。'));
      fig.append(panel);
    }
    host.append(fig);
  }
  if(unique(sorted.map(g=>g.subject)).length===1){
    host.prepend(node('p','各年使用同一刻度。位次按同分段累计人数列示，数字越小越靠前。'));
  }
  host.append(node('p',title+' · 图 1 改绘。请先核对专项资格，点带箭头的组号查看专业。'));
}

function studyChart({title,study:{year,indicators,links}}){
  el('study-title').textContent='浙大 '+year+' 届本科深造';
  const list=el('study-chart').querySelector('ul');
  for(const {name,base,rate} of indicators){
    const label=node('span',name);
    label.append(node('small','按'+base+'计算'));
    bar(list,label,node('strong',rate.toFixed(2)+'%'),rate,100,base.startsWith('出国')?'special':'regular');
  }
  scaleLabels(list,100,'%');
  caption(el('study-chart'),title+' · 图 2 改绘。世界排名按校方披露的 2024—2025 年有关榜单统计。',links);
}

async function init(){
  const res=await fetch('/api/admissions',{headers:{'X-Enrollment-Request':'1'},credentials:'same-origin',cache:'no-store'});
  if(!res.ok)throw Error();
  const data=await res.json();
  sources=data.sources;
  applySite(data);
  const book=data.handbook;
  const rows=data.majors.sort((a,b)=>b.year-a.year||a.school.length-b.school.length||
    ['普通类','国家专项','高校专项'].indexOf(a.track)-['普通类','国家专项','高校专项'].indexOf(b.track)
    ||b.subject.localeCompare(a.subject,'zh-CN')||(b.plan||0)-(a.plan||0));
  const index=el('record-index');
  const heading=el('record-title');
  const homeTitle=heading.textContent;
  const summary=el('summary-text');
  const root=document.documentElement;
  const entries=new Map();
  const years=yearRange([...data.scores,...data.groups,...rows]);
  for(const id of sections){
    const button=index.querySelector('a[href="#'+id+'"]');
    const period=id==='handbook-study' ? (book?book.study.year+' 届':'') : yearRange(data[id]);
    if(!period)continue;
    el('years-'+id).textContent=period;
    button.hidden=false;
    entries.set(id,button);
    button.addEventListener('click',event=>{
      if(modified(event))return;
      event.preventDefault();
      history.replaceState({card:id,scroll:window.scrollY},'',location.href);
      history.pushState({indexFrom:true},'',button.href);
      navigate();
    });
  }
  // 首屏只建目录，进入对应场景时才生成表格。精确的组号链接在任意入口均可打开。
  const groupMap=new Map(data.groups.map(g=>[groupKey(g),g]));
  const links=new Map();
  for(const row of rows){
    const group=groupMap.get(groupKey(row));
    if(group && row.group){
      Object.assign(row,{groupMin:group.min,groupRank:group.rank,groupMinSource:group.source});
      links.set(majorAnchor(group),group);
    }
  }
  const selectable=new Set(Array.from(links.values(),groupKey));
  let showGroups, showMajors, current;
  function showPage(page,route){
    if(page==='groups'){
      if(!showGroups)showGroups=setupGroups(data.groups,selectable,book);
      showGroups(route.year,route.chart,route.subject);
    }else if(page==='majors'){
      if(!showMajors)showMajors=setupMajors(rows);
      showMajors(route.group ? String(route.group.year) : route.year,route.group);
    }else if(page==='scores' && !el('score-table').firstChild){
      renderScoreChart(el('score-chart'),data.scores);
      table('score-table','浙大校级历年分数',data.scores.slice().sort((a,b)=>b.year-a.year).map(r=>({
        ...r,science:r.columns.理工!=null?r.columns.理工:r.columns.理科,
        arts:r.columns.文史!=null?r.columns.文史:r.columns.文科,medicine:r.columns.医药,
        scope:r.scope.replace(/^浙江大学各省(?:份|市区)?/,'')
      })),['year','science','arts','medicine','scope','published','source']);
    }else if(page==='handbook-study' && !el('study-title').textContent)studyChart(book);
  }

  // 大屏使用浏览器的视口转场。触屏和低内存设备只合成标题、卡片等小区域。
  const compact=matchMedia('(max-width:800px), (pointer:coarse)');
  let turn,sequence=0;
  function navigate(){
    const ticket=++sequence;
    if(turn)turn.skipTransition();
    if(!document.startViewTransition || !window.CSS || !CSS.supports('view-transition-group:contain') ||
        !animate.matches || compact.matches ||
        navigator.deviceMemory<=4 || document.hidden || document.activeViewTransition){
      locate();
      return;
    }
    root.classList.add('record-turn');
    // 取消转场不会自动取消其 DOM 回调，连续点击时只应用最后一次导航。
    let next;
    try{
      next=document.startViewTransition(()=>{if(sequence===ticket)locate();});
    }catch{
      root.classList.remove('record-turn');
      locate();
      return;
    }
    turn=next;
    const finish=()=>{
      if(turn===next){
        turn=null;
        root.classList.remove('record-turn');
      }
    };
    next.finished.then(finish,finish);
  }
  function locate(initial=false){
    const route=recordRoute(location.hash,links);
    const page=entries.has(route.page)?route.page:'index';
    const directory=page==='index';
    const state=history.state||{};
    const old=current;
    current=page;
    root.dataset.record=page;
    heading.textContent=directory?homeTitle:el('title-'+page).textContent;
    document.title=(directory?'历年招生':heading.textContent+' · 历年招生')+' · 浙江大学甘肃招生智能辅助平台';
    el('index-back').hidden=directory;
    el('index-label').hidden=!directory;
    index.hidden=!directory;
    for(const id of sections)el(id).hidden=page!==id;
    summary.textContent=directory ? (entries.size ? (years?years+'　·　':'')+'甘肃省本科招生' : '暂无可展示的招生资料')
      : el('years-'+page).textContent+'　·　'+(page==='handbook-study'?'浙江大学全校本科生':'浙江大学 · 甘肃省');
    showPage(page,route);
    if(page==='groups' && state.trigger && ['highlights','handbook','group-table'].includes(state.entry)){
      const anchor=Array.from(el(state.entry).querySelectorAll('a')).find(a=>a.hash===state.trigger);
      if(anchor){
        anchor.focus({preventScroll:true});
        anchor.scrollIntoView({block:'center'});
        reveal(anchor,'return');
        return;
      }
    }
    if(!initial || location.hash){
      const card=directory && entries.get(state.card);
      const focus=card||heading;
      if(!initial)focus.focus({preventScroll:true});
      window.scrollTo(0,card?state.scroll||0:0);
    }
    if(old!==page && !root.classList.contains('record-turn')){
      if(directory){
        let i=0;
        for(const card of entries.values())reveal(card,'index',i++*42);
      }else {
        const panel=el(page);
        reveal(panel.firstElementChild,page);
        reveal(page==='groups' ? panel.querySelector('#group-grid:not([hidden]) #highlights,#handbook > figure') :
          panel.querySelector('.controls,.handbook-figure,#score-chart'),page,42);
      }
      if(old)reveal(heading,'heading');
    }
  }
  function toIndex(event){
    if(modified(event))return;
    if(current==='index')return;
    event.preventDefault();
    if(history.state && history.state.indexFrom)history.back();
    else{
      history.pushState(null,'','/admissions');
      navigate();
    }
  }
  el('index-back').addEventListener('click',toIndex);
  document.querySelector('#site-links a[href="/admissions"]').addEventListener('click',toIndex);
  visit=navigate;
  window.addEventListener('hashchange',navigate);
  locate(true);
}
init().catch(()=>{el('summary-text').textContent='资料加载失败，请刷新重试。';});

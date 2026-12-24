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
  .replaceAll('实验班','试验班').replaceAll('卓工','卓越工程师').replaceAll('竺院','竺可桢学院');
let sources,showMajors;
const groupKey=r=>[r.year,r.school,r.track,r.subject,r.group].join('|');
function refLink(id,label){
  const ref=sources[id];
  const format=ref.url.match(/\.(csv|xlsx)($|\?)/i)?.[1];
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
      return;
    }
    title.setAttribute('aria-expanded','true');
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
  if(r.includes?.length)info.append(node('p','所含专业　'+r.includes.join('、')));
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
  link.href='#majors-'+row.year;
  link.setAttribute('aria-label',cardLabel
    ? cardLabel+'，查看对应的专业计划'
    : row.year+' 年 '+row.school+' '+row.group+' 组专业计划');
  link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    history.pushState(null,'',link.href);
    showMajors(String(row.year),row);
    el('majors').scrollIntoView();
    el('term').focus({preventScroll:true});
  });
  return link;
}

function table(id, title, rows, columns, scale=0) {
  const host=el(id);
  host.replaceChildren();
  if(!rows.length)return;
  const fieldsInUse=activeFields(rows,columns);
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
      if(key==='major'){
        majorCell(cell,row);
      }else if(key==='source'){
        cell.append(refLink(row.source,row.columns?'校方原表':'分数'));
      }else if(id==='group-table' && key==='group' && row.selectable){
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
        const text=String(row[key]??'');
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
  ])].map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const link=node('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  link.download='浙大甘肃招生明细-'+(el('major-year').value||'历年')+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function setupMajors(rows){
  const filterIds=['major-year','subject','track','school'];
  const year=el('major-year');
  const years=unique(rows.map(r=>String(r.year)));
  for(const id of filterIds){
    const field=el(id);
    field.add(new Option('全部',''));
    const values=id==='major-year'?years:unique(rows.map(r=>r[id]));
    for(const val of values)field.add(new Option(val,val));
    field.addEventListener('change',()=>{
      if(id==='major-year'){
        for(const k of ['subject','track','school'])el(k).value='';
        history.replaceState(null,'','#majors'+(year.value?'-'+year.value:''));
      }
      render();
    });
  }
  function render(){
    const inYear=rows.filter(r=>!year.value||String(r.year)===year.value);
    for(const k of ['subject','track','school']){
      for(const option of el(k).options)option.hidden=Boolean(option.value&&!inYear.some(r=>r[k]===option.value));
    }
    const terms=el('term').value.trim().split(/\s+/).map(normalize);
    const matches=inYear.filter(r=>['subject','track','school'].every(key=>!el(key).value||r[key]===el(key).value)
      && terms.every(term=>normalize([r.major,r.group,r.majorCode,r.batch,r.school,r.subject,r.track,r.requirements,...(r.includes||[])].join(' ')).includes(term)));
    distribution(matches);
    const sort=el('sort');
    for(const option of sort.options)option.hidden=!!option.value&&!matches.some(r=>Number.isFinite(r[option.value]));
    if(sort.selectedOptions[0]?.hidden)sort.value='';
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
    for(const id of filterIds)el(id).value='';
    year.value=value;
    el('sort').value='';
    el('term').value=group?.group||'';
    if(group)for(const k of ['school','subject','track'])el(k).value=group[k];
    render();
  }
  el('term').addEventListener('input',render);
  el('sort').addEventListener('change',render);
  el('reset-table').onclick=()=>{
    reset();
    history.replaceState(null,'','#majors');
  };
  reset();
  return (value,group)=>{if(years.includes(value))reset(value,group);};
}

function setupGroups(groups,majors){
  const years=unique(groups.map(r=>r.year)).sort((a,b)=>b-a);
  const host=el('group-years');
  function show(value){
    const rows=groups.filter(r=>!value||r.year===value);
    for(const btn of host.children)btn.setAttribute('aria-pressed',String(btn.value===String(value)));
    const highlights=el('highlights');
    highlights.replaceChildren();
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
    const notes=el('group-notes');
    notes.replaceChildren();
    const refs=unique(rows.flatMap(keys));
    if(refs.length){
      const detail=node('details');
      detail.append(node('summary','分组依据与参考来源 · '+refs.length+' 份'));
      for(const id of refs)detail.append(refLink(id,sources[id].title));
      notes.append(detail);
    }
  }
  for(const value of [...years,'']){
    const button=node('button',value||'全部');
    button.value=value;
    button.onclick=()=>{
      show(value);
      history.replaceState(null,'','#groups'+(value?'-'+value:''));
    };
    host.append(button);
  }
  show(years[0]);
  return y=>{if(years.includes(Number(y)))show(Number(y));};
}

async function init(){
  const res=await fetch('/api/admissions');
  if(!res.ok)throw Error();
  const data=await res.json();
  sources=data.sources;
  el('demo').hidden=data.mode!=='demo';
  if(data.footer){
    const {owner,contact,icp,police,policeUrl}=data.footer;
    const footer=document.querySelector('footer');
    footer.append(node('p',[owner,contact].join(' · ')));
    const filing=node('a',icp);
    filing.href='https://beian.miit.gov.cn/';
    footer.append(filing,' ');
    if(police && /^https:\/\//.test(policeUrl||'')){
      const link=node('a',police);
      link.href=policeUrl;
      footer.append(link);
    }
  }
  for(const id of ['scores','groups','majors']){
    el(id).hidden=!data[id].length;
    document.querySelector('nav a[href="#'+id+'"]').hidden=!data[id].length;
  }
  const rows=data.majors.sort((a,b)=>b.year-a.year||a.school.length-b.school.length||
    ['普通类','国家专项','高校专项'].indexOf(a.track)-['普通类','国家专项','高校专项'].indexOf(b.track)
    ||b.subject.localeCompare(a.subject,'zh-CN')||(b.plan||0)-(a.plan||0));
  const years=[...data.scores,...data.groups,...rows].map(r=>r.year);
  el('summary-text').textContent=years.length?Math.min(...years)+'—'+Math.max(...years)+' 年  ·  甘肃省  ·  本科招生':'甘肃省  ·  本科招生';
  table('score-table','浙大校级历年分数',data.scores.sort((a,b)=>b.year-a.year).map(r=>({
    ...r,science:r.columns.理工??r.columns.理科,arts:r.columns.文史??r.columns.文科,medicine:r.columns.医药,
    scope:r.scope.replace(/^浙江大学各省(?:份|市区)?/,'')
  })),['year','science','arts','medicine','scope','published','source']);
  const groupMap=new Map(data.groups.map(g=>[groupKey(g),g]));
  for(const row of rows){
    const group=groupMap.get(groupKey(row));
    if(group&&row.group)Object.assign(row,{groupMin:group.min,groupRank:group.rank,groupMinSource:group.source});
  }
  showMajors=rows.length?setupMajors(rows):null;
  const showGroups=setupGroups(data.groups,new Set(rows.filter(r=>r.group).map(groupKey)));
  function locate(){
    const target=location.hash.match(/^#(majors|groups|scores)(?:-(20\d\d))?$/);
    if(!target)return;
    if(target[1]==='majors')showMajors?.(target[2]);
    if(target[1]==='groups')showGroups(target[2]);
    el(target[1]).scrollIntoView();
  }
  window.addEventListener('hashchange',locate);
  locate();
}
init().catch(()=>{el('summary-text').textContent='资料加载失败，请刷新重试。';});

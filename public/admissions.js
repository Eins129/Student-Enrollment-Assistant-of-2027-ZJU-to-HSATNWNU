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
  max:'最高分', rank:'最低位次', source:'来源'
};
const numeric = new Set(['science','arts','medicine','count','plan','admitted','min','avg','max','rank']);
const keys = row => unique(Object.entries(row).filter(([k])=>k==='source'||k.endsWith('Source')).map(([,id])=>id));
const activeFields = (rows, columns) => columns.filter(c=>rows.some(r=>r[c]!=null && r[c]!==''));
const node = (tag,text='') => {
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
};
function refLabel(key,r){
  if(r.columns)return '校方原表';
  if(key===r.planSource)return '计划';
  if(key===r.admittedSource)return '实录';
  if(key===r.avgSource||key===r.maxSource)return '分数';
  if(key===r.majorCodeSource||key===r.groupSource)return '代码';
  if(key===r.requirementsSource)return '选科';
  if(key===r.trackSource)return '类别';
  if(key===r.majorSource)return '专业';
  return r.major && r.min==null?'计划':'录取';
}
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s，,、()]/g,'')
  .replaceAll('实验班','试验班').replaceAll('卓工','卓越工程师').replaceAll('竺院','竺可桢学院');
let sources;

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
    const th=node('th',fields[field]);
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
      if(key==='source'){
        for(const id of keys(row)){
          const ref=sources[id];
          const format=ref.url.match(/\.(csv|xlsx)($|\?)/i)?.[1];
          const a=node('a',refLabel(id,row)+(format?' '+format.toUpperCase()+' ↓':' ↗'));
          a.title=ref.title;
          a.setAttribute('aria-label',ref.title);
          a.href=ref.url;
          a.target='_blank';
          a.rel='noopener noreferrer';
          cell.append(a);
        }
      } else {
        if(scale && key==='plan' && row.plan && !row.total){
          const bar=node('progress');
          bar.max=scale;
          bar.value=row.plan;
          bar.setAttribute('aria-hidden','true');
          cell.append(bar);
        }
        const text=String(row[key]??'');
        cell.append(key==='requirements'?text.replace(/^首选(?:历史|物理)(?:，再选)?/,''):text);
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

const columns=['major','year','subject','track','plan','admitted','min','avg','max','rank','group','majorCode','requirements','batch','school','source'];
function download(rows){
  const cols=activeFields(rows,columns.slice(0,-1));
  const csv=[[...cols.map(c=>fields[c]),fields.source],...rows.map(row=>[
    ...cols.map(c=>row[c]),keys(row).map(key=>sources[key].url).join(' ')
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
      && terms.every(term=>normalize([r.major,r.group,r.majorCode,r.batch,r.school,r.subject,r.track,r.requirements].join(' ')).includes(term)));
    distribution(matches);
    table('major-table','分专业招生明细',matches,columns);
    el('hits').textContent=matches.length?'专业明细 · '+matches.length+' 条':'没有匹配项，请调整筛选条件';
    el('export').hidden=!matches.length;
    el('export').onclick=()=>download(matches);
  }
  function reset(value=years[0]){
    for(const id of filterIds)el(id).value='';
    year.value=value;
    el('term').value='';
    render();
  }
  el('term').addEventListener('input',render);
  el('reset-table').onclick=()=>{
    reset();
    history.replaceState(null,'','#majors');
  };
  reset();
  return value=>{if(years.includes(value))reset(value);};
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
  table('group-table','甘肃各专业组分数与位次',data.groups,['year','school','subject','track','group','requirements','min','rank','batch','source']);
  const selectYear=rows.length?setupMajors(rows):null;
  function locate(){
    const target=location.hash.match(/^#(majors|groups|scores)(?:-(20\d\d))?$/);
    if(!target)return;
    if(target[1]==='majors')selectYear?.(target[2]);
    el(target[1]).scrollIntoView();
  }
  window.addEventListener('hashchange',locate);
  locate();
}
init().catch(()=>{el('summary-text').textContent='资料加载失败，请刷新重试。';});

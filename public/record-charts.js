// 所有图形都从当前表格的可见数据生成，精确数值用文本列出。
const dimensions = [
  ['track','计划类型',['普通类','国家专项','高校专项']],
  ['subject','科类',['物理类','历史类','理科','文科']],
  ['tuition','学费',[]]
];

export function planBreakdown(rows) {
  if (!rows.length || rows.some(r => r.year !== rows[0].year)) return null;
  const listed = rows.filter(r => Number.isFinite(r.plan) && r.plan >= 0);
  const total = listed.reduce((n,r) => n+r.plan,0);
  if (!total) return null;
  const options = [];
  for (const [key,label,order] of dimensions) {
    // 不把未列学费的计划剔除再算比例，否则切换维度时分母会改变。
    if (listed.some(r => key === 'tuition' ? !Number.isFinite(r[key]) : !r[key])) continue;
    const sums = new Map();
    for (const r of listed) sums.set(r[key],(sums.get(r[key]) || 0) + r.plan);
    const items = [...sums.entries()].filter(([,n]) => n > 0)
      .sort(([a],[b]) => order.length ? order.indexOf(a)-order.indexOf(b) : a-b)
      .map(([value,n]) => ({name:key === 'tuition' ? value.toLocaleString('zh-CN')+' 元' : value, n}));
    if (items.length > 1) options.push({key,label,items});
  }
  return options.length ? {year:rows[0].year,total,count:listed.length,options} : null;
}

export function filingScores(rows) {
  // 单取同名原表、同名字段，既不拼接录取分，也不把跨年空项记作零分。
  const records = rows.filter(r => r.scope === '浙江大学各省份普通本一批投档分数线')
    .sort((a,b) => a.year-b.year);
  const options = [];
  for (const label of ['理工','文史','医药']) {
    const items = records.filter(r => Number.isFinite(r.columns[label]))
      .map(r => ({year:r.year,score:r.columns[label]}));
    if (items.length > 1) options.push({key:label,label,items});
  }
  if (!options.length) return null;
  const scores = options.flatMap(opt => opt.items.map(r => r.score));
  const bottom = Math.floor(Math.min(...scores)/10)*10-10;
  const step = Math.ceil((Math.max(...scores)+20-bottom)/40)*10;
  return {options, ticks:[4,3,2,1,0].map(i => bottom+i*step)};
}

function node(tag,cls,text) {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (text != null) item.textContent = text;
  return item;
}

function chart(container,info,type,title,note,draw) {
  container.textContent = '';
  container.hidden = !info;
  if (!info) return;
  const figure = node('figure','rc-figure rc-'+type);
  const summary = node('figcaption','rc-summary');
  const panel = node('div','rc-panel');
  panel.setAttribute('aria-live','polite');
  panel.setAttribute('aria-atomic','true');
  const group = node('div','rc-options');
  group.setAttribute('role','group');
  group.setAttribute('aria-label',type === 'plans' ? '计划人数分组方式' : '查看原表分数列');
  function select(option) {
    for (const button of group.children) button.setAttribute('aria-pressed',String(button.value===option.key));
    panel.textContent = '';
    panel.append(draw(option,info));
  }
  for (const option of info.options) {
    const button = node('button','',option.label);
    button.type = 'button';
    button.value = option.key;
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      container.dataset.choice = option.key;
      select(option);
    };
    group.append(button);
  }
  const selected = info.options.find(o => o.key===container.dataset.choice) || info.options[0];
  if (type==='scores' && info.options.length===1) title += ' · '+selected.label;
  summary.append(node('h3','',title),node('span','rc-note',note));
  if (info.options.length>1) summary.append(group);
  figure.append(summary,panel);
  select(selected);
  container.append(figure);
}

function donut({items,key,label},{total}) {
  const block = node('div','rc-breakdown');
  const ring = node('div','rc-ring');
  const graphic = document.createElementNS('http://www.w3.org/2000/svg','svg');
  graphic.setAttribute('viewBox','0 0 100 100');
  graphic.setAttribute('aria-hidden','true');
  graphic.setAttribute('focusable','false');
  const radius = 43, circumference = 2*Math.PI*radius;
  const listed = node('ul','rc-legend');
  const what = key==='tuition'?'年学费':label;
  listed.setAttribute('aria-label','按'+what+'统计的计划人数与占比');
  let start = 0;
  for (const [i,{name,n}] of items.entries()) {
    const arc = document.createElementNS(graphic.namespaceURI,'circle');
    const length = n/total*circumference;
    const gap = Math.min(2,length/5);
    arc.setAttribute('class','rc-tone-'+(i%5));
    arc.setAttribute('cx','50');
    arc.setAttribute('cy','50');
    arc.setAttribute('r',String(radius));
    arc.setAttribute('stroke-dasharray',(length-gap)+' '+(circumference-length+gap));
    arc.setAttribute('stroke-dashoffset',String(-start-gap/2));
    arc.setAttribute('transform','rotate(-90 50 50)');
    graphic.append(arc);
    start += length;
    const row = node('li','rc-tone-'+(i%5));
    row.append(node('span','rc-name',name),node('b','',n+' 人'),node('span','rc-share',(n/total*100).toFixed(1)+'%'));
    listed.append(row);
  }
  ring.append(graphic,node('strong','',total+' 人'),node('span','',what));
  block.append(ring,listed);
  return block;
}

function points({items,label},{ticks}) {
  const block = node('div','rc-points');
  const axis = node('div','rc-scale');
  axis.setAttribute('aria-hidden','true');
  for (const tick of ticks) axis.append(node('span','',tick));
  const years = node('ol','rc-years');
  years.setAttribute('aria-label',label+'投档分数线，单位为分');
  for (const {year,score} of items) {
    const cell = node('li','');
    cell.setAttribute('aria-label',year+' 年，'+label+' '+score+' 分');
    const mark = node('div','rc-mark');
    mark.style.height = (score-ticks[4])/(ticks[0]-ticks[4])*100+'%';
    mark.append(node('strong','',score));
    cell.append(node('span','rc-year',year),mark);
    years.append(cell);
  }
  block.append(axis,years);
  return block;
}

export function renderPlanChart(container,rows) {
  const info = planBreakdown(rows);
  chart(container,info,'plans',info && info.year+' 年计划人数分布',
    info && '按筛选结果中的 '+info.count+' 条招生计划计算人数占比。',donut);
}

export function renderScoreChart(container,rows) {
  chart(container,filingScores(rows),'scores','普通本一批投档分数线',
    '单位为分，科类名称沿用原表。分数比上年高，位次未必更靠前。',points);
}

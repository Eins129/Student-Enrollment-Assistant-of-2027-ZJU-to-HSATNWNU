// 历年招生沿用问答页和已分享的地址。分组表、位次图共用一个页面。
export const sections=['groups','majors','scores','handbook-study'];
export const subjectCodes={'物理类':'physics','历史类':'history'};
export const majorAnchor=r=>['#majors',r.year,r.group,subjectCodes[r.subject],
  r.school==='浙江大学医学院'?'med':'zju',{'普通类':'regular','高校专项':'college','国家专项':'national'}[r.track]].join('-');

export function recordRoute(hash,links){
  if(links.has(hash))return {page:'majors',group:links.get(hash)};
  if(hash==='#handbook-study')return {page:'handbook-study'};
  const hit=hash.match(/^#(majors|groups|scores|handbook)(?:-(20\d\d|all))?(?:-(physics|history))?$/);
  if(!hit)return {page:'index'};
  const [,to,year,code]=hit;
  const chart=to==='handbook';
  const subject=Object.keys(subjectCodes).find(key=>subjectCodes[key]===code)||'';
  return {page:chart?'groups':to,year,chart,subject};
}

export function yearRange(rows){
  const years=rows.map(r=>r.year).filter(Number.isFinite);
  if(!years.length)return '';
  const first=Math.min(...years),last=Math.max(...years);
  return (first===last?String(last):first+'—'+last)+' 年';
}

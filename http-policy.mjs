export const securityHeaders={
  'Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff'
};

export const publicBodyLimit=4096;
export const aiBodyLimit=48*1024;

export function createLimiter(perIP=30,total=1200){
  const minute=new Map();
  let epoch=-1, count=0;
  return ip=>{
    const now=Math.floor(Date.now()/60000);
    if(now!==epoch){minute.clear();epoch=now;count=0;}
    const hits=minute.get(ip)||0;
    if(count>=total || hits>=perIP)return false;
    count++;
    minute.set(ip,hits+1);
    return true;
  };
}

export function checkRequest(site,type){
  if(site==='cross-site')return [403,'请从本站查询。'];
  if(!/^application\/json(?:\s*;|$)/i.test(type||''))return [415,'请使用 JSON 格式。'];
}

function validHistory(history){
  return Array.isArray(history) && history.length%2===0 && history.every((m,i)=>
    m && m.role===(i%2===0?'user':'assistant') && typeof m.content==='string' &&
    m.content.trim().length>0 && Object.keys(m).length===2);
}
function validBody(b){
  if(!b || typeof b.question!=='string' || !b.question.trim()) return false;
  const ai=b.mode==='ai';
  if(!ai && (b.question.length>200 || (b.mode!==undefined && b.mode!=='normal'))) return false;
  return Object.keys(b).every(k=>{
    if(k==='illustrated')return !ai && b[k]===true;
    if(k==='topic')return !ai && ['S','P','F','H','UL'].includes(b[k]);
    if(k==='category')return !ai && typeof b[k]==='string' && b[k].length>0 && b[k].length<=30;
    if(k==='history') return ai && validHistory(b[k]);
    if(k==='thinking') return ai && typeof b[k]==='boolean';
    return ['question','year','subject','track','group','mode'].includes(k) && typeof b[k]==='string';
  }) &&
    (!b.year||/^20\d{2}$/.test(b.year)) && (!b.subject||['物理','历史'].includes(b.subject)) &&
    (!b.track||['普通类','高校专项','国家专项'].includes(b.track)) && (!b.group||/^\d{1,5}$/.test(b.group));
}

export function checkBody(body,allowAI){
  if(body?.mode==='ai' && !allowAI)return [403,'此站点仅提供资料检索。'];
  if(body?.mode==='ai'){
    if(typeof body.question==='string' && body.question.length>1200)return [400,'请将问题控制在 1200 字以内。'];
    if(Array.isArray(body.history) && (body.history.length>24 ||
      body.history.some(m=>typeof m?.content==='string' && m.content.length>(m.role==='user'?1200:10000)))){
      return [413,'对话过长，请重置后再提问。'];
    }
  }
  if(!validBody(body))return [400,body?.mode==='ai'?'请检查提问内容和对话记录。':'请填写 1 至 200 字的问题，并检查搜索模式与筛选条件。'];
}

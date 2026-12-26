import {createWorkerEngine} from '../engine.mjs';
import {securityHeaders,checkRequest,checkBody,aiBodyLimit,publicBodyLimit} from '../http-policy.mjs';
import {browserRequest,minute,network,reserve,sessionHeaders,signingKey,verified,verifiedHistory,sealAnswer} from './access.mjs';
export {DailyUsage} from './quota.mjs';

const headers={...securityHeaders,'X-Robots-Tag':'noindex, nofollow','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers});
const error=(status,message)=>json(status,{error:message});

// 按 Worker 绑定缓存，密钥轮换或移除后使用新的环境。响应只含公开数据。
const sites=new WeakMap();
function siteFor(env){
  let site=sites.get(env);
  if(!site){
    const engine=createWorkerEngine(env);
    site={engine,faq:JSON.stringify(engine.meta()),admissions:JSON.stringify(engine.admissions())};
    sites.set(env,site);
  }
  return site;
}

function throttle(wait,daily=false){
  const message=daily?'今天的使用次数已用完，请在北京时间零点后再试。':'请求较多，请稍后再试。';
  return new Response(JSON.stringify({error:message,daily}),{status:429,headers:{...headers,'Retry-After':String(wait)}});
}

// 计数服务中断时保持基础资料可读，付费调用一律暂停。
async function allowance(env,key,ip,kind,body,reader){
  if(!key && kind!=='ai')return;
  try{
    const {wait,daily}=await reserve(env,key,ip,kind,body,reader);
    if(wait)return throttle(wait,daily);
  }catch{
    if(kind==='ai')return error(503,'AI 暂不可用，请稍后再试或使用正常搜索。');
  }
}

async function answer(request,task,body,key){
  const upstream=new AbortController();
  const stop=()=>upstream.abort();
  const timer=setTimeout(stop,120000);
  request.signal?.addEventListener('abort',stop,{once:true});
  async function ask(onDelta){
    try{return await sealAnswer(key,body,await task.run(upstream.signal,onDelta));}
    finally{
      clearTimeout(timer);
      request.signal?.removeEventListener('abort',stop);
    }
  }
  if(!request.headers.get('accept')?.includes('application/x-ndjson'))return json(200,await ask());

  const encoder=new TextEncoder();
  let cancelled=false;
  const stream=new ReadableStream({
    async start(controller){
      const send=frame=>{
        if(!cancelled)controller.enqueue(encoder.encode(JSON.stringify(frame)+'\n'));
      };
      try{
        const result=await ask(delta=>send({delta}));
        send({result});
      }catch{
        send({error:'回答中断，请重试。'});
      }finally{
        if(!cancelled)controller.close();
      }
    },
    cancel(){cancelled=true;stop();}
  });
  return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store, no-transform'}});
}

async function query(request,env,ip){
  const h=request.headers;
  const problem=checkRequest(h.get('sec-fetch-site'),h.get('content-type'));
  if(problem)return error(...problem);
  if(!request.body)return error(400,'请求格式有误。');
  const {engine}=siteFor(env);
  const limit=engine.site.allowAI?aiBodyLimit:publicBodyLimit;
  if(Number(h.get('content-length'))>limit)return error(413,'对话过长，请重置后再提问。');
  const bytes=new Uint8Array(limit);
  let length=0;
  for await(const chunk of request.body){
    if(length+chunk.length>bytes.length)return error(413,'对话过长，请重置后再提问。');
    bytes.set(chunk,length);
    length+=chunk.length;
  }
  let body;
  try{body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)));}
  catch{return error(400,'请求格式有误。');}
  const invalid=checkBody(body,engine.site.allowAI);
  if(invalid)return error(...invalid);
  const ai=body.mode==='ai';
  if(!ai && length>publicBodyLimit)return error(413,'请求过大。');
  const key=await signingKey(env).catch(()=>null);
  if(!key && ai)return error(503,'AI 暂不可用，请稍后再试或使用正常搜索。');
  const reader=key && await verified(key,request,ip);
  if(key && !reader){
    return json(403,{code:'SESSION_REQUIRED',error:'页面已过期，请刷新后再试。'});
  }
  if(ai && body.history?.length && !await verifiedHistory(key,request,body)){
    return json(403,{code:'CONTEXT_INVALID',error:'无法确认这段对话，请重置后重新提问。'});
  }
  // 被拒绝的内容不占用付费配额；短时请求保护仍适用于这些请求。
  const task=ai && engine.prepareAI(body);
  if(task?.refusal)return json(200,task.refusal);
  const kind=ai?'ai':'search';
  if(!await minute(env,ip,kind,reader))return throttle(60);
  const blocked=await allowance(env,key,ip,kind,body,reader);
  if(blocked)return blocked;
  if(ai)return await answer(request,task,body,key);
  return json(200,await engine.ask(body));
}

export default {
  async fetch(request,env){
    try{
      const url=new URL(request.url);
      const path=url.pathname;
      const read=request.method==='GET'||request.method==='HEAD';
      if(read && path==='/favicon.ico')return new Response(null,{status:204});
      if(read && path==='/api/health')return json(200,{ok:true});
      const ask=request.method==='POST' && path==='/api/ask';
      if(!ask && !(read && ['/api/site','/api/faq','/api/admissions'].includes(path))){
        return error(404,'未找到此接口。');
      }
      if(!browserRequest(request,url))return error(403,'请从本站页面访问。');
      const ip=network(request.headers);
      if(!await minute(env,ip,'burst'))return throttle(10);
      if(ask)return await query(request,env,ip);
      if(!await minute(env,ip,'data'))return throttle(60);
      const key=await signingKey(env).catch(()=>null);
      // 小型站点配置还用于恢复过期会话，不扣题库/图表读取次数。
      if(path!=='/api/site'){
        const blocked=await allowance(env,key,ip,'data');
        if(blocked)return blocked;
      }
      const {engine,faq,admissions}=siteFor(env);
      const content=path==='/api/site'?JSON.stringify(engine.site):path==='/api/faq'?faq:admissions;
      const session=key && path!=='/api/admissions' ? await sessionHeaders(key,request,ip) : {};
      return new Response(content,{headers:{...headers,...session}});
    }catch{
      return error(500,'服务暂不可用，请稍后重试。');
    }
  }
};

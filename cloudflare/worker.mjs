import {createWorkerEngine} from '../engine.mjs';
import {securityHeaders,checkRequest,checkBody,createLimiter,publicBodyLimit} from '../http-policy.mjs';

const permit=createLimiter();
const permitLocalAI=createLimiter(6,60);
const aiBodyLimit=48*1024;
const headers={...securityHeaders,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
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

async function permitAI(env,ip){
  if(!env.AI_IP_LIMITER || !env.AI_SITE_LIMITER)return permitLocalAI(ip);
  if(!(await env.AI_IP_LIMITER.limit({key:ip})).success)return false;
  return (await env.AI_SITE_LIMITER.limit({key:'all'})).success;
}

async function answer(request,engine,body){
  const upstream=new AbortController();
  const stop=()=>upstream.abort();
  const timer=setTimeout(stop,120000);
  request.signal?.addEventListener('abort',stop,{once:true});
  async function ask(onDelta){
    try{return await engine.ask(body,upstream.signal,onDelta);}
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

async function query(request,env,engine,url){
  const h=request.headers;
  const source=h.get('sec-fetch-site');
  const origin=h.get('origin');
  // no-referrer 页面在部分浏览器中会发送 Origin: null，此时要求浏览器确认同源。
  if((source && source!=='same-origin' && source!=='none') ||
      (origin && origin!==url.origin && !(origin==='null' && source==='same-origin'))){
    return error(403,'请从本站查询。');
  }
  const problem=checkRequest(source,h.get('content-type'));
  if(problem)return error(...problem);
  if(!request.body)return error(400,'请求格式有误。');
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
  const ip=h.get('CF-Connecting-IP')||'unknown';
  if(body.mode==='ai'){
    if(body.question.length>1200)return error(400,'请将问题控制在 1200 字以内。');
    if(body.history?.length>24 || body.history?.some(m=>m.content.length>(m.role==='user'?1200:10000))){
      return error(413,'对话过长，请重置后再提问。');
    }
    if(!await permitAI(env,ip))return error(429,'AI 问答较繁忙，请稍后再试。');
    return answer(request,engine,body);
  }
  if(length>publicBodyLimit)return error(413,'请求过大。');
  if(!permit(ip))return error(429,'查询频繁，请稍后再试。');
  return json(200,await engine.ask(body));
}

export default {
  async fetch(request,env={}){
    try{
      const url=new URL(request.url);
      const path=url.pathname;
      const {engine,faq,admissions}=siteFor(env);
      if(request.method==='GET' || request.method==='HEAD'){
        if(path==='/favicon.ico')return new Response(null,{status:204});
        if(path==='/api/health')return json(200,{ok:true});
        if(path==='/api/site')return json(200,engine.site);
        if(path==='/api/faq')return new Response(faq,{headers});
        if(path==='/api/admissions')return new Response(admissions,{headers});
      }
      if(request.method==='POST' && path==='/api/ask')return await query(request,env,engine,url);
      return error(404,'未找到此接口。');
    }catch{
      return error(500,'服务暂不可用，请稍后重试。');
    }
  }
};

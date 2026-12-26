import {createEngine} from '../engine.mjs';
import {securityHeaders,checkRequest,checkBody,createLimiter,publicBodyLimit} from '../http-policy.mjs';

// 公开站点不读取本机配置或运行环境中的个人密钥。
const engine=createEngine({HOST:'0.0.0.0'});
const permit=createLimiter();
const headers={...securityHeaders,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers});
const error=(status,message)=>json(status,{error:message});
const faq=JSON.stringify(engine.meta());
const admissions=JSON.stringify(engine.admissions());

async function query(request){
  const h=request.headers;
  const problem=checkRequest(h.get('sec-fetch-site'),h.get('content-type'));
  if(problem)return error(...problem);
  if(!permit(h.get('CF-Connecting-IP')))return error(429,'查询频繁，请稍后再试。');
  if(!request.body)return error(400,'请求格式有误。');
  if(Number(h.get('content-length'))>publicBodyLimit)return error(413,'请求过大。');
  const bytes=new Uint8Array(publicBodyLimit);
  let length=0;
  for await(const chunk of request.body){
    if(length+chunk.length>bytes.length)return error(413,'请求过大。');
    bytes.set(chunk,length);
    length+=chunk.length;
  }
  let body;
  try{body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)));}
  catch{return error(400,'请求格式有误。');}
  const invalid=checkBody(body,false);
  if(invalid)return error(...invalid);
  return json(200,await engine.ask(body));
}

export default {
  async fetch(request){
    try{
      const path=new URL(request.url).pathname;
      if(request.method==='GET' || request.method==='HEAD'){
        if(path==='/favicon.ico')return new Response(null,{status:204});
        if(path==='/api/health')return json(200,{ok:true});
        if(path==='/api/site')return json(200,engine.site);
        if(path==='/api/faq')return new Response(faq,{headers});
        if(path==='/api/admissions')return new Response(admissions,{headers});
      }
      if(request.method==='POST' && path==='/api/ask')return await query(request);
      return error(404,'未找到此接口。');
    }catch{
      return error(500,'服务暂不可用，请稍后重试。');
    }
  }
};

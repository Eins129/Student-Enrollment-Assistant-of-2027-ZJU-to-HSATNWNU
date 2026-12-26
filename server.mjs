import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {createEngine,localHost} from './engine.mjs';
import {files,photoPaths} from './web-assets.mjs';
import {securityHeaders,checkRequest,checkBody,createLimiter,aiBodyLimit,publicBodyLimit} from './http-policy.mjs';

export function buildServer(env=process.env,engine=createEngine(env)){
  const local=localHost(env.HOST);
  const photos=photoPaths(engine);
  const permit=createLimiter();
  const app=createServer(async(req,res)=>{
    const json=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(data));
    };
    const error=(status,reason)=>json(status,{error:reason});
    res.setHeader('Cache-Control','no-store');
    for(const [name,value] of Object.entries(securityHeaders))res.setHeader(name,value);
    if(local && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host||''))return error(403,'请从本机访问。');
    try{
      const path=req.url.split('?')[0];
      if(req.method==='GET' || req.method==='HEAD'){
        if(path==='/api/site')return json(200,engine.site);
        if(path==='/favicon.ico'){res.writeHead(204);return res.end();}
        if(path==='/api/health') return json(200,{ok:true});
        if(path==='/api/faq')return json(200,engine.meta());
        if(path==='/api/admissions')return json(200,engine.admissions());
        if(photos.has(path)){
          const content=await readFile(photos.get(path));
          res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, max-age=3600'});
          return res.end(content);
        }
        if(files.has(path)){
          const [content,type]=files.get(path);
          const binary=type.startsWith('image/')||type.startsWith('font/');
          if(binary)res.setHeader('Cache-Control','private, max-age=3600');
          res.writeHead(200,{'Content-Type':binary?type:type+'; charset=utf-8'});
          return res.end(content);
        }
      }
      if(path!=='/api/ask'||req.method!=='POST')return error(404,'未找到此接口。');
      const problem=checkRequest(req.headers['sec-fetch-site'],req.headers['content-type']);
      if(problem)return error(...problem);
      if(!local){
        const ip=req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress;
        if(!permit(ip))return error(429,'查询频繁，请稍后再试。');
      }
      let len=0;
      const parts=[];
      for await(const chunk of req){
        len+=chunk.length;
        if(len>(local?aiBodyLimit:publicBodyLimit))return error(413,'本次对话数据过大，请开启新对话。');
        parts.push(chunk);
      }
      let body;
      try{ body=JSON.parse(Buffer.concat(parts).toString('utf8')); }
      catch{return error(400,'请求格式有误。');}
      const invalid=checkBody(body,local);
      if(invalid)return error(...invalid);
      const controller=new AbortController();
      res.once('close',()=>{ if(!res.writableFinished) controller.abort(); });
      if(body.mode==='ai' && req.headers.accept?.includes('application/x-ndjson')){
        res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'});
        res.flushHeaders();
        const send=event=>{if(!res.destroyed) res.write(JSON.stringify(event)+'\n');};
        const result=await engine.ask(body,controller.signal,delta=>send({delta}));
        send({result});
        return res.end();
      }
      const data=await engine.ask(body,controller.signal);
      if(!res.destroyed) return json(200,data);
    }catch{
      if(res.destroyed) return;
      if(res.headersSent) return res.end(JSON.stringify({error:'回答中断，请重试。'})+'\n');
      return error(500,'服务暂不可用，请稍后重试。');
    }
  });
  app.requestTimeout=15000;
  app.headersTimeout=10000;
  return app;
}
// 只为本机启动读取这三个选项，不能由 .env 改写监听地址。
function startupEnv(){
  const env={...process.env};
  if(!localHost(env.HOST)) return env;
  try {
    const local=parseEnv(readFileSync(new URL('./.env',import.meta.url),'utf8'));
    for(const name of ['ENABLE_AI','ENABLE_SEARCH','DEEPSEEK_API_KEY']) env[name]??=local[name];
  } catch(error) {
    if(error.code!=='ENOENT') throw error;
  }
  return env;
}
if(import.meta.main){
  const port=Number(process.env.PORT||3000);
  const host=process.env.HOST||'127.0.0.1';
  buildServer(startupEnv()).listen(port,host,()=>console.log('服务已启动 http://'+host+':'+port));
}

import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {createEngine} from './engine.mjs';

const header=readFileSync(new URL('./public/header.html',import.meta.url),'utf8');
const files=new Map([
  ['/', ['index.html','text/html']],
  ['/ask', ['ask.html','text/html']],
  ['/dialog.js', ['dialog.js','text/javascript']],
  ['/campus.js', ['campus.js','text/javascript']],
  ['/campus.css', ['campus.css','text/css']],
  ['/lakeside.css', ['lakeside.css','text/css']],
  ['/sky.js', ['sky.js','text/javascript']],
  ['/lamps.js', ['lamps.js','text/javascript']],
  ['/architecture.js', ['architecture.js','text/javascript']],
  ['/shoreline.js', ['shoreline.js','text/javascript']],
  ['/water.js', ['water.js','text/javascript']],
  ['/lotus.js', ['lotus.js','text/javascript']],
  ['/art/ink-lake.svg', ['art/ink-lake.svg','image/svg+xml']],
  ['/art/ink-lotus.svg', ['art/ink-lotus.svg','image/svg+xml']],
  ['/art/ink-arches.svg', ['art/ink-arches.svg','image/svg+xml']],
  ['/art/ink-study.svg', ['art/ink-study.svg','image/svg+xml']],
  ['/art/ink-ginkgo.svg', ['art/ink-ginkgo.svg','image/svg+xml']],
  ['/lake-frame.js', ['lake-frame.js','text/javascript']],
  ['/lake-worker.js', ['lake-worker.js','text/javascript']],
  ['/lakeside.js', ['lakeside.js','text/javascript']],
  ['/theme.js', ['theme.js','text/javascript']],
  ['/interior.css', ['interior.css','text/css']],
  ['/paintings.js', ['paintings.js','text/javascript']],
  ['/scenery.js', ['scenery.js','text/javascript']],
  ['/art/shore.webp', ['art/shore.webp','image/webp']],
  ['/art/lotus.webp', ['art/lotus.webp','image/webp']],
  ['/art/library.webp', ['art/library.webp','image/webp']],
  ['/fonts/sans-sc.woff2', ['fonts/sans-sc.woff2','font/woff2']],
  ['/fonts/serif-sc.woff2', ['fonts/serif-sc.woff2','font/woff2']],
  ['/fonts/OFL-sans.txt', ['fonts/OFL-sans.txt','text/plain']],
  ['/fonts/OFL-serif.txt', ['fonts/OFL-serif.txt','text/plain']],
  ['/art/zju.svg', ['art/zju.svg','image/svg+xml']],
  ['/art/qizhen.png', ['art/qizhen.png','image/png']],
  ['/admissions', ['admissions.html','text/html']],
  ['/admissions.js', ['admissions.js','text/javascript']],
  ['/record-views.css', ['record-views.css','text/css']],
  ['/record-charts.js', ['record-charts.js','text/javascript']],
  ['/record-charts.css', ['record-charts.css','text/css']],
  ['/record-routes.mjs', ['record-routes.mjs','text/javascript']],
  ['/art/lagoon.webp', ['art/lagoon.webp','image/webp']],
  ['/art/grove.webp', ['art/grove.webp','image/webp']],
  ['/art/portal.webp', ['art/portal.webp','image/webp']],
  ['/art/lamplit.webp', ['art/lamplit.webp','image/webp']],
  ['/admissions.css', ['admissions.css','text/css']],
  ['/app.js', ['app.js','text/javascript']],
  ['/match.mjs', ['match.mjs','text/javascript']],
  ['/style.css', ['style.css','text/css']]
].map(([path,[name,type]])=>{
  const bytes=readFileSync(new URL('./public/'+name,import.meta.url));
  const content=type==='text/html'?bytes.toString('utf8').replace('<!--site-header-->',header):bytes;
  return [path,[content,type]];
}));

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
export function buildServer(env=process.env,engine=createEngine(env)){
  const demo=env.SITE_MODE!=='public';
  // 照片路径来自本地题库白名单，不将请求路径直接拼进文件名。
  const photos=new Map();
  if(demo) for(const item of engine.meta().items){
    for(const {src} of item.photos||[]) {
      if(!photos.has(src)) photos.set(src,new URL('./public'+src,import.meta.url));
    }
  }
  const minute=new Map();
  let epoch=-1, count=0;
  const app=createServer(async(req,res)=>{
    const json=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(data));
    };
    const error=(status,reason)=>json(status,{error:reason});
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(demo){
      res.setHeader('X-Robots-Tag','noindex, nofollow');
      if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))return error(403,'演示仅对本机开放。');
    }
    try{
      if(req.method==='GET'){
        if(req.url==='/favicon.ico'){res.writeHead(204);return res.end();}
        if(req.url==='/api/health') return json(200,{ok:true});
        if(req.url==='/api/faq')return json(200,engine.meta());
        if(req.url==='/api/admissions')return json(200,engine.admissions());
        if(photos.has(req.url)){
          const content=await readFile(photos.get(req.url));
          res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, max-age=3600'});
          return res.end(content);
        }
        if(files.has(req.url)){
          const [content,type]=files.get(req.url);
          const binary=type.startsWith('image/')||type.startsWith('font/');
          if(binary)res.setHeader('Cache-Control','private, max-age=3600');
          res.writeHead(200,{'Content-Type':binary?type:type+'; charset=utf-8'});
          return res.end(demo && type==='text/html'?content.replace('id="demo" hidden','id="demo"'):content);
        }
      }
      if(req.url!=='/api/ask'||req.method!=='POST')return error(404,'未找到此接口。');
      if(req.headers['sec-fetch-site']==='cross-site')return error(403,'请从本站查询。');
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return error(415,'请使用 JSON 格式。');
      if(!demo){
        const now=Math.floor(Date.now()/60000);
        if(now!==epoch){minute.clear();epoch=now;count=0;}
        const ip=req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress;
        if(++count>1200 || (minute.get(ip)||0)>=30)return error(429,'查询频繁，请稍后再试。');
        minute.set(ip,(minute.get(ip)||0)+1);
      }
      let len=0;
      const parts=[];
      for await(const chunk of req){
        len+=chunk.length;
        if(len>(demo?8*1024*1024:4096))return error(413,'本次对话数据过大，请开启新对话。');
        parts.push(chunk);
      }
      let body;
      try{ body=JSON.parse(Buffer.concat(parts).toString('utf8')); }
      catch{return error(400,'请求格式有误。');}
      if(!validBody(body))return error(400,body?.mode==='ai'?'请检查提问内容和对话记录。':'请填写 1 至 200 字的问题，并检查搜索模式与筛选条件。');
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
// 只为本机启动读取这三个选项，不能由 .env 改写监听地址或发布模式。
function startupEnv(){
  const env={...process.env};
  if(env.SITE_MODE==='public') return env;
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
  const host=process.env.SITE_MODE==='public'?(process.env.HOST||'127.0.0.1'):'127.0.0.1';
  buildServer(startupEnv()).listen(port,host,()=>console.log('服务已启动 http://'+host+':'+port));
}

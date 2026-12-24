import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {buildServer} from '../server.mjs';

test('首页、问答和历年招生使用统一导航与本地素材，保留演示提示',async t=>{
  const server=buildServer({});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const read=async(path,type)=>{
    const res=await fetch(base+path);
    assert.equal(res.status,200,path);
    assert.equal(res.headers.get('content-type').split(';')[0],type);
    return res;
  };
  for(const [path,marker] of [['/','class="day-switch"'],['/ask','id="chat-input"'],['/admissions','id="major-table"']]){
    const source=await (await read(path,'text/html')).text();
    assert.ok(source.includes(marker));
    for(const href of ['/','/ask','/ask#ai','/admissions','/campus.css'])assert.ok(source.includes('href="'+href+'"'),href);
    assert.match(source,/src="\/art\/zju\.svg"/);
    assert.match(source,/id="demo">内部演示/);
    assert.doesNotMatch(source,/<!--site-header-->|src="https?:/);
    if(path==='/')assert.ok(source.replace(/<[^>]+>/g,'').includes('浙江大学甘肃招生智能辅助平台'));
  }
  for (const file of ['campus','lakeside','theme','scenery']) await read('/'+file+'.js','text/javascript');
  for (const file of ['lakeside','interior']) await read('/'+file+'.css','text/css');
  const home=await (await read('/','text/html')).text();
  assert.equal(home.match(/<button /g).length,2,'移动端菜单和一个昼夜切换开关');
  assert.match(home,/class="day-switch" role="switch"/);
  assert.doesNotMatch(home,/lamp-control|id="frame"|id="light"/);
  for (const period of ['day','dusk']) {
    const path='/art/qizhen-'+period+'.png';
    assert.ok(home.includes(path));
    const img=Buffer.from(await (await read(path,'image/png')).arrayBuffer());
    assert.equal(img.subarray(1,4).toString(),'PNG');
  }
  for (const name of ['lotus','library','shore']) {
    const img=Buffer.from(await (await read('/art/'+name+'.webp','image/webp')).arrayBuffer());
    assert.equal(img.subarray(8,12).toString(),'WEBP');
  }
  for (const name of ['serif','sans']) {
    const font=Buffer.from(await (await read('/fonts/'+name+'-sc.woff2','font/woff2')).arrayBuffer());
    assert.equal(font.subarray(0,4).toString(),'wOF2');
    assert.match(await (await read('/fonts/OFL-'+name+'.txt','text/plain')).text(),/OPEN FONT LICENSE/i);
  }
  assert.match(await (await read('/campus.css','text/css')).text(),/prefers-reduced-motion/);
  const logo=await (await read('/art/zju.svg','image/svg+xml')).text();
  assert.match(logo,/<svg/);
  assert.doesNotMatch(logo,/<script|onload=|href=/i);
  const bytes=Buffer.from(await (await read('/art/qizhen.png','image/png')).arrayBuffer());
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  for(const file of ['/header.html','/public/index.html','/art/','/.env','/ai-policy.mjs']){
    assert.equal((await fetch(base+file)).status,404);
  }
});

test('北京时间早六点、晚六点自动切换，手动选择只覆盖当前时段',()=>{
  const source=readFileSync(new URL('../public/theme.js',import.meta.url),'utf8');
  const root={dataset:{},classList:{contains:s=>s==='landing'}};
  const events={};
  const bind=(name,cb)=>{events[name]=cb;};
  const toggle={addEventListener:bind,setAttribute(name,v){this[name]=v;}};
  const document={documentElement:root,addEventListener:bind,querySelector:s=>s==='.day-switch'?toggle:{}};
  const storage=new Map();
  let now=Date.parse('2026-12-24T05:59:59+08:00');
  let delay;
  function load(){
    runInNewContext(source,{
      document,window:{addEventListener:bind},Date:{now:()=>now},
      localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
      setTimeout(fn,ms){events.tick=fn;delay=ms;}
    });
    events.DOMContentLoaded();
  }
  load();
  assert.equal(root.dataset.scene,'night');
  assert.equal(delay,1000);
  now+=delay;
  events.tick();
  assert.equal(root.dataset.scene,'day');
  assert.equal(toggle['aria-checked'],'false');
  events.click();
  load();
  assert.equal(root.dataset.scene,'night');
  assert.equal(toggle['aria-checked'],'true');
  events.click();
  assert.equal(root.dataset.scene,'day');
  assert.equal(delay,12*60*60*1000);
  now+=delay;
  events.tick();
  assert.equal(root.dataset.scene,'night');
  now+=delay;
  events.visibilitychange();
  assert.equal(root.dataset.scene,'day');
});

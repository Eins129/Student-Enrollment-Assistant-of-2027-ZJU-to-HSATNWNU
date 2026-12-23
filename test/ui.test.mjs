import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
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
  for(const [path,marker] of [['/','灿若星辰灯'],['/ask','id="chat-input"'],['/admissions','id="major-table"']]){
    const source=await (await read(path,'text/html')).text();
    assert.ok(source.includes(marker));
    for(const href of ['/','/ask','/ask#ai','/admissions','/campus.css'])assert.ok(source.includes('href="'+href+'"'),href);
    assert.match(source,/src="\/art\/zju\.svg"/);
    assert.match(source,/id="demo">内部演示/);
    assert.doesNotMatch(source,/<!--site-header-->|src="https?:/);
    if(path==='/')assert.ok(source.replace(/<[^>]+>/g,'').includes('浙江大学甘肃招生智能辅助平台'));
  }
  await read('/campus.js','text/javascript');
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

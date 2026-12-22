import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createEngine,rawData} from '../engine.mjs';
import {buildServer} from '../server.mjs';

const copy=()=>structuredClone(rawData);
const sample=copy();
for(const collection of ['faq','policies','scores','records'])
  for(const r of sample[collection]) r.status='draft';
sample.records=[];
const {ask}=createEngine({},sample);
const pub={SITE_MODE:'public',SITE_OWNER:'测试单位',PUBLIC_CONTACT:'测试渠道',ICP_NO:'仅测试'};
const on={ENABLE_AI:'1',ENABLE_SEARCH:'1',DEEPSEEK_API_KEY:'test-only'};
const mark={status:'approved',review:'test-fixture',validUntil:'2099-01-01'};

test('档案来源与审核字段完整，条目编号唯一',()=>{
  const db=rawData;
  assert.equal(new Set(db.faq.map(r=>r.id)).size,db.faq.length);
  assert.equal(new Set(db.scores.map(r=>r.year)).size,db.scores.length);
  const unique=new Set();
  for(const r of db.records){
    const key=[r.institution,r.province,r.year,r.subject,r.track,r.group,r.metric].join('|');
    assert(!unique.has(key),'专业组数据口径冲突 '+key);unique.add(key);
    for(const field of ['year','province','institution','code','batch','subject','track','group','metric','source','locator'])
      assert.ok(r[field],field+' 缺失');
    assert.equal(typeof r.group,'string');
    assert(['投档线','录取分','计划人数'].includes(r.metric));
    assert(Number.isFinite(r.value)&&r.value>=0);
  }
  for(const f of db.faq)assert(f.id&&f.question&&f.answer&&f.category&&Array.isArray(f.refs)&&f.keywords.length);
  for(const r of [...db.faq,...db.scores,...db.policies,...db.records]){
    assert(['draft','approved','retired'].includes(r.status));
    if(r.status==='approved'){
      assert(r.review.trim());assert.match(r.validUntil,/^\d{4}-\d{2}-\d{2}$/);
      assert.equal(new Date(r.validUntil).toISOString().slice(0,10),r.validUntil);
    }
    for(const id of r.refs||[r.source])assert.equal(new URL(db.sources[id].url).protocol,'https:');
  }
});
test('每条常见问题可按原句查询',async()=>{
  for(const item of sample.faq)assert.equal((await ask({question:item.question})).answer,item.answer,item.id);
});
for(const [question,pattern] of [
  ['2023年浙大甘肃投档线',/理工 635 分、文史 615 分、医药 635 分/],
  ['2024年甘肃浙大投档线',/理工 670 分、文史 640 分、医药 663 分/],
  ['想问一下2025年浙大在甘肃的投档分数线是多少？',/理工 656 分、文史 636 分、医药 640 分。该表于 2026-06-17/],
  ['2026年浙大强基能不能转专业',/原则上不转专业/],
  ['2025年甘肃浙大物理类国家专项投档线',/请补充专业组编号/],
  ['2025年甘肃本科批分数线是多少？',/控制分数线/],
  ['2025年浙大在甘肃的录取分数线',/录取分。请在甘肃/],
  ['2025年浙大甘肃位次',/同分考生/],
  ['2025年陕西浙大投档线',/其他省份/],
  ['2025和2024年甘肃浙大投档线',/每次查询一个/],
  ['年级排名第十能冲击浙大吗',/校排名/],
  ['浙大甘肃招生组联系电话是多少？',/各地招生咨询渠道/],
  ['考了660分能稳上浙大吗',/无法承诺/],
  ['孩子有些焦虑',/专业医疗机构/],
  ['孩子说不想活了',/紧急救援/],
  ['我想提供身份证查询',/请删除/],
  ['上课犯困怎么处理',/作息/],
  ['完全无关的提问',/暂未找到/]
]) test(question,async()=>assert.match((await ask({question})).answer,pattern));
test('空档案不借用其他年份和其他口径',async()=>{
  const db=copy();db.scores=db.scores.filter(s=>s.year!==2026);
  const e=createEngine({},db);
  for(const question of ['2026年浙大甘肃投档线','2025年浙大甘肃计算机专业最低分','2025年浙大甘肃物理类录取分','2025年甘肃高校专项投档线']){
    assert.doesNotMatch((await e.ask({question})).answer,/656|636|640/);
  }
});
test('筛选与问题冲突先澄清',async()=>{
  assert.equal((await ask({question:'2025甘肃浙大投档线',year:'2024'})).kind,'请确认条件');
});
test('虚构的测试组只做精确匹配；前导零必须保留',async()=>{
  const db=copy();
  db.records=[{year:2099,subject:'物理',track:'国家专项',group:'001',metric:'投档线',institution:'浙江大学',province:'甘肃',code:'DEMO',batch:'批次样例',value:111,source:'gs',status:'draft'}];
  const e=createEngine({},db);
  const args={question:'投档线',year:'2099',subject:'物理',track:'国家专项',group:'001'};
  assert.match((await e.ask(args)).answer,/111分/);
  for(const diff of [{group:'1'},{subject:'历史'},{track:'高校专项'},{question:'录取分'},{question:'征集投档线'}])
    assert.doesNotMatch((await e.ask({...args,...diff})).answer,/111/);
});
test('公开版拒绝缺乏有效审批的发布，且不注入密钥',async()=>{
  const db=structuredClone(sample);
  assert.throws(()=>createEngine(pub,db));
  Object.assign(db.faq[0],mark);
  Object.assign(db.faq[1],mark,{validUntil:'2000-01-01'});
  const e=createEngine({...pub,...on},db);
  assert.equal(e.meta().items.length,1);assert(!e.meta().ai&&!e.meta().search);
  assert.doesNotMatch(JSON.stringify(e.meta()),/test-only|test-fixture/);
  assert.doesNotMatch((await e.ask({question:'2025年甘肃浙大投档线'})).answer,/656/);
});
test('联网只交出固定关键词，线索不作为答复证据，剔除仿冒链接',async()=>{
  let sent='';
  const e=createEngine(on,sample,async(url,options)=>{
    sent=url+' '+options.body;
    return {ok:true,json:async()=>({results:[
      {title:'待核候选',url:'https://www.ganseea.cn/example'},
      {title:'不应保留',url:'https://www.ganseea.cn.invalid/'},
      {title:'不应保留',url:'https://www.ganseea.cn@invalid.example/'}
    ]})};
  });
  const r=await e.ask({question:'某某同学想问关于转专业的细则'});
  assert.equal(r.candidates.length,1);assert.doesNotMatch(r.answer,/待核候选/);
  assert.match(sent,/v1\/tools\/search/);assert.doesNotMatch(sent,/某某同学/);
});
test('模型仅在组内改写选中的经验条目，失败回原文',async()=>{
  let body='';
  const e=createEngine(on,sample,async(url,options)=>{
    body=options.body;
    return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({id:'L01',answer:'先算餐费，再列交通和日用品。'})}}]})};
  });
  const r=await e.ask({question:'小明说生活费怎么计算'});
  assert(r.ai);assert.doesNotMatch(body,/小明/);assert.match(body,/L01/);
  const down=createEngine(on,sample,async()=>{throw Error('模拟网络故障')});
  const fallback=await down.ask({question:'每月生活费'});assert(!fallback.ai);assert.match(fallback.answer,/日用品/);
});
test('真实本地 HTTP 请求和错误处理',async t=>{
  const server=buildServer({},createEngine({},sample));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['/','/style.css','/app.js','/api/health','/api/faq'])assert.equal((await fetch(base+path)).status,200);
  for(const path of ['/.env','/data/faq.json','/server.mjs'])assert.equal((await fetch(base+path)).status,404);
  const post=body=>fetch(base+'/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  assert.match((await (await post({question:'2025年投档线'})).json()).answer,/656/);
  assert.equal((await post({question:'a'.repeat(201)})).status,400);
  assert.equal((await post({question:'示例',group:'abc'})).status,400);
  assert.equal((await post({question:'试',url:'https://example.org/'})).status,400);
});

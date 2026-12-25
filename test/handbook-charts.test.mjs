import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEngine,rawData} from '../engine.mjs';

test('宣讲图只补充已核对的深造数据，专业组位次继续由分组表提供',()=>{
  const {handbook,groups}=createEngine({}).admissions();
  assert.match(handbook.title,/西北师大附中/);
  assert.deepEqual(Object.keys(handbook).sort(),['study','title']);
  const {year,indicators,links}=handbook.study;
  assert.equal(year,2024);
  assert.deepEqual(indicators.map(({base,rate})=>[base,rate]),[
    ['全体本科毕业生',70.06],['境内深造者',95.21],['出国（境）深造者',90.05],['出国（境）深造者',76.14]
  ]);
  assert.ok(links.some(({url})=>new URL(url).hostname==='zdzsc.zju.edu.cn'));
  assert.ok(links.every(({url})=>new URL(url).protocol==='https:'));
  assert.ok(groups.every(g=>g.rank>0 && Number.isFinite(g.rank)));
});

test('公开模式即使有可见专业组也不下发手册内容，静态文件不内嵌统计值',()=>{
  const db=structuredClone(rawData);
  const approved={status:'approved',review:'test-only',validUntil:'2099-01-01'};
  Object.assign(db.faq[0],approved);
  Object.assign(db.groups[0],approved);
  const engine=createEngine({SITE_MODE:'public',SITE_OWNER:'测试',PUBLIC_CONTACT:'测试',ICP_NO:'测试'},db);
  const data=engine.admissions();
  assert.ok(data.groups.length>0);
  assert.ok(!Object.hasOwn(data,'handbook'));
  for(const file of ['admissions.js','admissions.html']){
    const body=readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
    assert.doesNotMatch(body,/70\.06|95\.21|90\.05|76\.14|43\.9|西北师大附中/);
  }
});

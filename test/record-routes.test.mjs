import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {recordRoute,majorAnchor,sections,yearRange} from '../public/record-routes.mjs';
import {createEngine} from '../engine.mjs';
import {buildServer} from '../server.mjs';

test('目录、分组表、位次图和本科深造的地址能独立打开',()=>{
  const go=hash=>recordRoute(hash,new Map());
  assert.equal(go('').page,'index');
  assert.equal(go('#unavailable').page,'index');
  for(const page of sections)assert.equal(go('#'+page).page,page);
  assert.deepEqual(go('#handbook-2026-physics'),{page:'groups',year:'2026',subject:'物理类',chart:true});
  assert.deepEqual(go('#groups-all-history'),{page:'groups',year:'all',subject:'历史类',chart:false});
  assert.equal(go('#majors-2025').year,'2025');
  assert.equal(go('#scores').page,'scores');
  assert.equal(go('#handbook-study').page,'handbook-study');
});

test('从分组表进入专业时保留科类、校本部或医学院和计划类型',()=>{
  const {groups,majors}=createEngine({}).admissions();
  const links=new Map(groups.map(row=>[majorAnchor(row),row]));
  assert.equal(links.size,groups.length);
  const hash='#majors-2026-005-physics-zju-regular';
  const {page,group}=recordRoute(hash,links);
  assert.equal(page,'majors');
  assert.equal(group.group,'005');
  assert.equal(group.school,'浙江大学');
  assert.equal(group.track,'普通类');
  assert.equal(majorAnchor(group),hash);
  assert.equal(recordRoute(hash,new Map()).page,'index');
  assert.equal(yearRange(majors),'2017—2026 年');
  assert.equal(yearRange([group]),'2026 年');
  assert.equal(yearRange([]),'');
});

test('历年招生目录为四个独立链接，图表模块与插画均可由本地服务提供',async t=>{
  const srv=buildServer({});
  srv.listen(0,'127.0.0.1');
  await once(srv,'listening');
  t.after(()=>srv.close());
  const base='http://127.0.0.1:'+srv.address().port;
  const html=await (await fetch(base+'/admissions')).text();
  const nav=html.match(/<nav id="record-index"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]),sections);
  assert.doesNotMatch(html,/aria-label="页内导航"/);
  const workflow=readFileSync(new URL('../.github/workflows/release.yml',import.meta.url),'utf8');
  for(const path of ['record-charts.js','record-routes.mjs','record-views.css','record-charts.css',
      'art/lagoon.webp','art/grove.webp','art/portal.webp','art/lamplit.webp','art/ink-arches.svg','art/ink-study.svg']){
    const file=await fetch(base+'/'+path);
    assert.equal(file.status,200,path);
    assert.ok((await file.arrayBuffer()).byteLength>500);
    assert.ok(workflow.includes('public/'+path),path);
  }
});

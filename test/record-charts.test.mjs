import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine} from '../engine.mjs';
import {planBreakdown,filingScores} from '../public/record-charts.js';

const {majors,scores}=createEngine({}).admissions();
const selected=majors.filter(r=>r.year===2026);

test('计划环图切换科类、计划类型与学费时共用筛选后计划总数',()=>{
  const data=planBreakdown(selected);
  assert.equal(data.total,70);
  assert.equal(data.count,27);
  const groups=Object.fromEntries(data.options.map(o=>[o.key,o.items.map(p=>p.n)]));
  assert.deepEqual(groups,{track:[30,32,8],subject:[66,4],tuition:[13,53,4]});
  const ordinary=planBreakdown(selected.filter(r=>r.track==='普通类'));
  assert.equal(ordinary.total,30);
  assert.ok(!ordinary.options.some(o=>o.key==='track'));
  for(const option of ordinary.options) assert.equal(option.items.reduce((sum,p)=>sum+p.n,0),30);
});

test('计划人数不跨年累加，实录不能替代计划，学费不齐时不单独缩小分母',()=>{
  assert.equal(planBreakdown(majors),null);
  assert.equal(planBreakdown([]),null);
  assert.equal(planBreakdown([{year:2024,admitted:15}]),null);
  const data=planBreakdown([
    {year:2024,track:'普通类',plan:2,tuition:6900},
    {year:2024,track:'国家专项',plan:3,tuition:5300},
    {year:2024,track:'高校专项',plan:1},
    {year:2024,track:'国家专项',admitted:3}
  ]);
  assert.equal(data.total,6);
  assert.equal(data.count,3);
  assert.deepEqual(data.options.map(o=>o.key),['track']);
});

test('校方原表点图只展示普通本一批投档线，缺失年份不补零，各科类共用刻度',()=>{
  const data=filingScores(scores.filter(r=>r.year<=2025).reverse());
  assert.deepEqual(data.options.map(o=>o.label),['理工','文史','医药']);
  assert.deepEqual(data.options[0].items.map(p=>p.year),[2022,2023,2024,2025]);
  assert.deepEqual(data.options[2].items.map(p=>p.score),[635,663,640]);
  for(const {items} of data.options) for(const {score} of items){
    assert.ok(score<data.ticks[0] && score>data.ticks.at(-1));
  }
  assert.equal(filingScores(scores.filter(r=>r.year<=2022)),null);
});

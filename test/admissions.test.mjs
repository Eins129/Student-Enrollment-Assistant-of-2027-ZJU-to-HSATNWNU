import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createEngine,rawData} from '../engine.mjs';
import {sourceIds} from '../admissions.mjs';
import {buildServer} from '../server.mjs';
import {rankQuestions} from '../public/match.mjs';

const engine=createEngine({});
const ask=(question,filters={})=>engine.ask({mode:'normal',question,...filters});

test('新题库的标准问题、链接和分类均可直接使用',async()=>{
  const {items}=engine.meta();
  assert(items.length>=155);
  assert(new Set(items.map(f=>f.category)).size>=23);
  assert.equal(new Set(items.map(f=>f.question)).size,items.length);
  for(const f of items){
    const r=await ask(f.question);
    assert.equal(r.answer,f.answer,f.id);
    assert.deepEqual(r.sources,f.sources);
    assert(f.sources.length && f.sources.every(s=>s.title && new URL(s.url).protocol==='https:'),f.id);
  }
});

test('口语化的细分问法在输入预览和提交后命中同一条',async()=>{
  for(const [q,id] of [
    ['高校专项还需要校测吗','S08'],['志愿可以报几个','S11'],['平行志愿的顺序','S12'],
    ['高校专项和国家专项有什么区别','S07'],['怎么报高校专项','S08'],['就业率以外是否有合适的产业生态支持','U03'],
    ['学习成绩不好要补课吗','H06'],['刷那些题','H07'],['强基能不能作为冲击名校的手段','P01'],
    ['可能调到别的专业组吗','S13'],['退档后会继续投吗','S14'],['物理类能报哪些专业','S02'],
    ['强基能填几所学校','P08'],['强基选历史可以吗','P09'],['强基校测考什么','P10'],
    ['强基影响普通批吗','P12'],['强基保研','P13'],['图灵班怎么样','P14'],
    ['大二可以转专业么','P27'],['保研只看绩点吗','P29'],['学费','P30'],['家里经济压力大','P33'],
    ['刷题没用怎么办','H02'],['一模没考好','H10'],['晚上回家不刷题','H11'],
    ['单词记不住','H18'],['物理公式怎么用','H21'],['家长压力大','H28'],['孩子上考场就紧张','H29']
  ]){
    assert.equal(rankQuestions(rawData.faq,q)[0]?.item.id,id,q);
    assert.equal((await ask(q)).answer,rawData.faq.find(f=>f.id===id).answer,q);
  }
});

test('历史表保留原科类和统计口径',async()=>{
  assert.match((await ask('2018年浙大甘肃投档线')).answer,/文史 609 分、理工 660 分/);
  const y20=await ask('2020年浙大甘肃分数线');
  assert.match(y20.answer,/录取情况.*理科 647 分、文科 648 分/);
  assert.doesNotMatch(y20.answer,/医药|本一批投档/);
  assert.match((await ask('2022年浙大投档线')).answer,/理工 630 分、文史 593 分/);
});

test('专业组、具体专业、计划和实录各自取值，同时提供出处和跳转',async()=>{
  for(const [q,re,anchor] of [
    ['2025年图灵班最低分及位次',/663 分.*77 名/,'majors-2025'],
    ['图灵班多少分',/2025 年甘肃.*图灵班.*最低分 663 分/,'majors-2025'],
    ['2025年浙大录取分数线',/普通类 006组 最低 656 分.*\n.*国家专项/,'groups-2025'],
    ['2025年人工智能最低分',/人工智能.*660 分/,'majors-2025'],
    ['2025年物理类006组最低分和位次',/656 分.*158 名/,'groups-2025'],
    ['2025年国家专项008组位次',/728 名/,'groups-2025'],
    ['2026年计算机招几人',/计算机.*计划 4 人/,'majors-2026'],
    ['2026年国家专项智慧能源招几人',/智慧能源.*计划 8 人/,'majors-2026'],
    ['2026年浙大在甘肃招多少人',/计划合计 70 人/,'majors-2026'],
    ['2026年物理类普通类能报哪些专业',/计算机/,'majors-2026'],
    ['2026年浙大在甘肃专业分布',/电子信息.*计划 4 人/,'majors-2026'],
    ['2025年浙大甘肃各专业录取分数线',/工科试验班.*最低分 656 分/,'majors-2025'],
    ['2024年普通类工科试验班信息录取人数',/实录 16 人/,'majors-2024'],
    ['2024年普通类工科试验班信息计划人数',/计划 7 人/,'majors-2024']
  ]){
    const reply=await ask(q);
    assert.match(reply.answer,re,q);
    assert.equal(reply.admissions,'/admissions#'+anchor);
    assert(reply.sources.length>0);
    assert.match(reply.answer,/第三方/);
  }
  const r=await ask('最低分',{year:'2025',subject:'物理',track:'国家专项',group:'008'});
  assert.match(r.answer,/635 分/);
  for(const q of ['2026年图灵班最低分','2025计算机专业最低分','2025年历史类006组最低分',
    '2025普通类6组最低分','2025浙江大学艺术类最低分','2025年甘肃浙大实际录取人数']){
    assert.doesNotMatch((await ask(q)).answer,/656|663|实录 \d+ 人|计划合计/,q);
  }
});

test('历年明细中的各字段有可追溯来源，缺项不填零或占位符',()=>{
  const {majors,groups,scores,sources}=engine.admissions();
  assert(majors.length>=161 && groups.length>=17 && scores.length>=8);
  const signatures=new Set();
  for(const r of [...majors,...groups,...scores]){
    assert(r.source);
    for(const key of sourceIds(r)){
      assert(sources[key].title);
      assert.equal(new URL(sources[key].url).protocol,'https:');
    }
    for(const k of ['min','max','avg','admitted','rank','plan']){
      if(k in r)assert(Number.isFinite(r[k]) && r[k]>0,k);
    }
    if(r.avg && r.min)assert(r.avg>=r.min);
    if(r.avg && r.max)assert(r.max>=r.avg);
    if(r.group)assert.match(r.group,/^\d{3}$/);
    if(r.major){
      const id=[r.year,r.school,r.subject,r.track,r.batch,r.group,r.major].join('|');
      assert(!signatures.has(id),id);
      signatures.add(id);
    }
  }
  assert(majors.filter(r=>r.year===2026).every(r=>r.plan && !('min' in r)));
  assert(!('医药' in scores.find(r=>r.year===2020).columns));
});

test('公开模式仅返回通过审核的数据及其引用',()=>{
  const approved={status:'approved',review:'test-review',validUntil:'2099-01-01'};
  const db=structuredClone(rawData);
  Object.assign(db.faq[0],approved);
  Object.assign(db.majors[0],approved);
  Object.assign(db.groups[0],approved,{validUntil:'2000-01-01'});
  const e=createEngine({SITE_MODE:'public',SITE_OWNER:'测试',PUBLIC_CONTACT:'测试',ICP_NO:'测试'},db);
  const data=e.admissions();
  assert.equal(data.majors.length,1);
  assert.equal(data.groups.length+data.scores.length,0);
  assert.deepEqual(Object.keys(data.sources).sort(),sourceIds(db.majors[0]).sort());
  assert.doesNotMatch(JSON.stringify(data),/review|validUntil|draft|test-review/);
});

test('新页面与数据接口可访问，原始档案及内部模块不对外提供',async t=>{
  const server=buildServer({});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const read=path=>fetch('http://127.0.0.1:'+server.address().port+path);
  for(const path of ['/admissions','/admissions.js','/admissions.css'])assert.equal((await read(path)).status,200);
  assert.deepEqual(await (await read('/api/admissions')).json(),JSON.parse(JSON.stringify(engine.admissions())));
  for(const path of ['/admissions.mjs','/data/majors.json','/data/groups.json','/.env'])assert.equal((await read(path)).status,404);
});

test('2026 专业组分数、位次和计划与分专业归属一致',()=>{
  const data=engine.admissions();
  const groups=data.groups.filter(r=>r.year===2026);
  const plans=data.majors.filter(r=>r.year===2026);
  const values={'001':[656,543,4],'003':[652,82,3],'004':[634,270,1],'005':[670,171,23],
    '006':[640,1320,7],'007':[648,889,2],'008':[636,1606,30]};
  assert.equal(groups.length,7);
  assert.equal(plans.length,27);
  for(const row of groups){
    assert.deepEqual([row.min,row.rank,row.plan],values[row.group]);
    assert(row.alternateSource && row.source!==row.alternateSource);
    const matched=plans.filter(r=>r.group===row.group && r.school===row.school &&
      r.track===row.track && r.subject===row.subject && r.requirements===row.requirements);
    assert.equal(matched.reduce((n,r)=>n+r.plan,0),row.plan);
    assert(matched.every(r=>r.duration && r.tuition>0 && !('admitted' in r) && !('min' in r)));
  }
  assert.equal(plans.reduce((n,r)=>n+r.plan,0),70);
  assert.equal(plans.find(r=>r.major==='口腔医学').plan,2);
  assert.equal(plans.filter(r=>r.includes?.includes('软件工程')).length,2);
});

test('2026 录取搜索区分专业组、专业、校名和省控线',async()=>{
  const broad=await ask('2026年浙大甘肃投档线');
  assert.equal(broad.admissions,'/admissions#groups-2026');
  for(const [question,pattern] of [
    ['2026年浙江大学在甘肃的录取分数线',/005组.*670 分.*171/],
    ['2026年历史类普通类录取分',/003组.*652 分.*82/],
    ['2026年浙江大学医学院最低分',/001组.*656 分.*543/],
    ['2026年甘肃省控线',/物理类 367 分、历史类 405 分/],
    ['2026年甘肃口腔医学招多少人',/计划 2 人/],
    ['2026年软件工程所在组多少分',/所在组最低 670 分/],
    ['2026年浙大计算机最低分',/不能作为这个专业的最低录取分/],
    ['2026年软件工程学费',/第三学年/],
    ['2026年浙大在甘肃到底招了多少人',/计划合计 70 人/],
    ['2026年浙大在甘肃实际录取人数',/没有查到符合这些条件的实际录取人数/]
  ]){
    const r=await ask(question);
    assert.match(r.answer,pattern,question);
    assert(r.sources.length>0);
  }
  const result=await ask('投档线',{year:'2026',subject:'物理',track:'高校专项',group:'006'});
  assert.match(result.answer,/640 分.*1320/);
  assert.doesNotMatch(result.answer,/670 分|652 分/);
  for(const question of ['2026年历史类005组最低分','2026年甘肃医学院最低分','2026年兰州大学录取分数线','2026年浙大甘肃计算机实际录取人数'])
    assert.doesNotMatch((await ask(question)).answer,/670 分|656 分|计划合计/);
});

test('生活与备考细分问法在实时预览和正常搜索中一致',async()=>{
  for(const [q,id] of [
    ['宿舍住几个人','L05'],['寝室是上床下桌吗','L05'],['宿舍有独卫吗','L06'],['住宿费一年多少','L07'],
    ['寝室有空调吗','L08'],['宿舍怎么分配','L09'],['被褥要自己带吗','L10'],['快递怎么取','L11'],
    ['室友太吵怎么办','L12'],['食堂饭菜怎么样','L13'],['甘肃人想吃面','L14'],
    ['食堂一顿饭多少钱','L15'],['学校吃饭贵吗','L15'],['教学楼附近去哪吃','L16'],
    ['晚上有夜宵吗','L17'],['学校有没有清真食堂','L18'],['送孩子报到家长能在食堂吃饭吗','L19'],
    ['校园卡丢了','L20'],['图书馆怎么抢座','L21'],['到学校坐地铁','L22'],['宿舍网络','L23'],
    ['怎么报社团','L24'],['语文阅读理解怎么提高','H34'],['考前一晚睡不着','H36'],['强基体测','P39']
  ]){
    assert.equal(rankQuestions(rawData.faq,q)[0]?.item.id,id,q);
    assert.equal((await ask(q)).answer,rawData.faq.find(f=>f.id===id).answer,q);
  }
});

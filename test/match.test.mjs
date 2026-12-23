import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rankQuestions} from '../public/match.mjs';

const items = JSON.parse(readFileSync(new URL('../data/faq.json', import.meta.url), 'utf8'));
const matches = query => rankQuestions(items,query);

test('原始条目保留对象和次序，标准问句及标点变体均精确命中', () => {
  const snapshot = structuredClone(items);
  assert.deepEqual(matches('   ').map(r=>r.item),items);
  for (const item of items) {
    const first = matches('  ' + item.question + '？！')[0];
    assert.equal(first.item,item);
    assert.equal(first.score,1);
    assert.equal(first.reason,'问题原文');
  }
  assert.deepEqual(items,snapshot);
});

test('近义表达、错别字和多意图组合按相关性排序', () => {
  for (const [query,id] of [
    ['平时一个月得花多少钱','L01'],['大学费用','L01'],['一个月多少钱','L01'],
    ['进校后能换个方向吗','P04'],['换专页','P04'],['要多少分才能进去','S01'],
    ['能不能改专业','P04'],['我考了680分有机会吗','S06'],['强基改专业','P02'],
    ['毕业能挣多少','U02'],['从兰州回来','L02'],['心里很慌','H05'],
    ['没精神老想睡','H04'],['强基 转系','P02'],['往年招了几个人','S02'],
    ['投挡线','S01'],['怎么提高数学成绩','H02'],['全省第几','S04']
  ]) {
    const results = matches(query);
    assert.equal(results[0]?.item.id,id,query);
    assert(results[0].score >= .8,query);
    assert(results.every(({reason,score},i)=>reason && score>0 && score<=(results[i-1]?.score??1)),query);
  }
});

test('零散汉字、单字和答案内文字也能定位资料，弱匹配不作确定答复', () => {
  const examples = [{question:'培养方案在哪里下载？',answer:'在教务门户查阅必修课表'}];
  for (const query of ['培方','养','必修课']) {
    const first = rankQuestions(examples,query)[0];
    assert.equal(first?.item,examples[0],query);
    assert(first.score < .8);
  }
  for (const query of ['浙大','浙江大学','甘肃','专业','高考备考']) {
    const list = matches(query);
    assert(list.length>1 && list[0].score<.8,query);
  }
  assert.deepEqual(matches('浙大'),matches('浙江大学'));
  assert.equal(matches('学费')[0].item.id,'P30');
  for (const q of ['大学生活','报考政策','读研要什么条件']) {
    assert(matches(q).length>0 && matches(q)[0].score<.8,q);
  }
  assert.deepEqual(matches('高考备考').map(r=>r.item),items.filter(item=>item.id.startsWith('H')));
});

test('无关问题与单独语气词不推荐；限定分类后只检索传入范围', () => {
  for (const q of ['完全无关的提问','火星天气','的','怎么','哪里']) assert.deepEqual(matches(q),[],q);
  assert.deepEqual(rankQuestions(items.filter(item=>item.id.startsWith('H')),'强基计划'),[]);
});

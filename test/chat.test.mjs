import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createEngine,rawData} from '../engine.mjs';
import {buildServer} from '../server.mjs';

const config={ENABLE_AI:'1',ENABLE_SEARCH:'1',DEEPSEEK_API_KEY:'test-local-only'};
function stream(events){
  const text=': ping\r\n\r\n'+events.map(event=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('')+'data: [DONE]\n\n';
  const bytes=new TextEncoder().encode(text);
  return new Response(new ReadableStream({
    start(controller){
      for(let i=0;i<bytes.length;i+=7)controller.enqueue(bytes.slice(i,i+7));
      controller.close();
    }
  }),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}});
}

test('AI 通过 HTTP 逐段输出，跨字节解码中文并保留可用引用，不回显推理和工具参数',async t=>{
  let payload;
  const engine=createEngine(config,rawData,async(_,options)=>{
    payload=JSON.parse(options.body);
    const annotation=url=>({type:'url_citation',url_citation:{title:'招生简章',url}});
    const source=annotation('https://www.moe.gov.cn/');
    return stream([
      {choices:[{delta:{reasoning_content:'内部过程'}}]},
      {choices:[{server_tool_event:{type:'call_started',call:{action:'内部请求'}},delta:{}}]},
      {choices:[{delta:{content:'政策'}}]},
      {choices:[{delta:{content:'解读 📚'}}]},
      {choices:[{finish_reason:'stop',delta:{annotations:[source,source,annotation('javascript:alert(1)'),annotation('https://example.com@invalid.example')]}}]}
    ]);
  });
  const app=buildServer(config,engine);
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.address().port;
  const module=await fetch(base+'/match.mjs');
  assert.match(module.headers.get('content-type'),/javascript/);
  assert.equal((await fetch(base+'/deepseek.mjs')).status,404);
  const response=await fetch(base+'/api/ask',{
    method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},
    body:JSON.stringify({mode:'ai',thinking:true,question:'能跨地区介绍强基计划吗？'})
  });
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type'),/application\/x-ndjson/);
  const bytes=await response.text();
  assert.doesNotMatch(bytes,/内部过程|内部请求|test-local-only|javascript:|invalid\.example/);
  const [a,b,{result}]=bytes.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(a.delta,'政策');
  assert.equal(b.delta,'解读 📚');
  assert.equal(result.answer,'政策解读 📚');
  assert.equal(payload.thinking.type,'enabled');
  assert.equal(payload.stream,true);
  assert.deepEqual(result.sources,[{title:'招生简章',url:'https://www.moe.gov.cn/'}]);
});

test('断流和上游失败不能标记为已完成的 AI 回答',async()=>{
  const first={choices:[{delta:{content:'尚未完成的内容'}}]};
  for(const events of [[first],[first,{error:{message:'test-local-only'}}]]){
    const e=createEngine(config,rawData,async()=>stream(events));
    const r=await e.ask({mode:'ai',question:'如何估计生活费？'},undefined,()=>{});
    assert(!r.ai && r.notice);
    assert.doesNotMatch(JSON.stringify(r),/test-local-only|尚未完成的内容/);
  }
});

test('模糊搜索返回相关问法，文字纠错不跨年份或专业组套用分数',async()=>{
  const e=createEngine({});
  const r=await e.ask({question:'平时一个月得花多少钱'});
  assert.equal(r.related[0].id,'L01');
  assert.equal(r.matchedQuestion,r.related[0].question);
  assert.match(r.answer,/日用品/);
  const corrected=await e.ask({question:'换专页'});
  assert.match(corrected.matchedQuestion,/转专业/);
  assert.equal(corrected.related[0].question,corrected.matchedQuestion);
  assert(!(await e.ask({question:corrected.matchedQuestion})).matchedQuestion);
  const related=await e.ask({question:'投档'});
  assert(related.related.length>1);
  assert.equal(related.kind,'相关问题');
  assert.match((await e.ask({question:'2025年浙大甘肃投挡线'})).answer,/656/);
  assert.match((await e.ask({question:'2026年强基可以改专业吗'})).answer,/原则上不转专业/);
  for(const query of ['2027年浙大甘肃投挡线','2025年甘肃浙大物理专业组投挡线']){
    assert.doesNotMatch((await e.ask({question:query})).answer,/656|636|640/);
  }
});

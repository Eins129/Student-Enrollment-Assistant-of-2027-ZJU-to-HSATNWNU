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
      {choices:[{finish_reason:'stop',delta:{annotations:[source,source,annotation('javascript:alert(1)'),annotation('https://example.com@invalid.example')]}}],usage:{completion_tokens:10}}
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
  assert.equal(payload.max_tokens,2500);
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

test('AI 通过服务端固定回答预算，2500 可通过，超额、截断和用量异常不返回正文',async()=>{
  const question='如何安排最后一个月的复习？';
  const answer='把每周计划分成三部分。';
  for(const streaming of [false,true]){
    for(const [count,finish,allowed] of [[2500,'stop',true],[2501,'stop',false],[2500,'length',false],[1,'length',false],[undefined,'stop',false],[null,'stop',false],['10','stop',false]]){
      const usage=count===undefined?undefined:{completion_tokens:count};
      const deltas=[];
      let payload;
      const fetcher=async(_,options)=>{
        payload=JSON.parse(options.body);
        if(!streaming)return Response.json({choices:[{message:{content:answer},finish_reason:finish}],usage});
        return stream([
          {choices:[{delta:{content:answer}}]},
          {choices:[{finish_reason:finish,delta:{}}],usage}
        ]);
      };
      const engine=createEngine(config,rawData,fetcher);
      const r=await engine.ask({mode:'ai',question,thinking:streaming},undefined,streaming?x=>deltas.push(x):undefined);
      assert.equal(payload.max_tokens,2500);
      assert.equal(payload.stream,streaming);
      assert.equal(payload.messages[0].role,'system');
      assert.match(payload.messages[0].content,/2500 tokens.*学术研究.*具体题目.*通用代码/);
      if(allowed){
        assert.equal(r.ai,true);
        assert.equal(r.answer,answer);
        if(streaming)assert.equal(deltas.join(''),answer);
      }else{
        assert.deepEqual(deltas,[]);
        assert.equal(r.blocked,true);
        assert.equal(r.kind,'回答长度');
        assert.deepEqual(r.sources,[]);
        assert.doesNotMatch(JSON.stringify(r),/每周计划|请继续/);
      }
    }
  }
});

test('多段回复在完成检查前不会外发，拒答标记、题解、论文和代码成品均无内容泄漏',async()=>{
  for(const parts of [
    ['[[OUT_', 'OF_SCOPE]]'],
    ['本题的正确','答案是 B。'],
    ['摘要：研究测试样例。','关键词：教育'],
    ['以下是实现。\n``','`python\nprint(5)\n```']
  ]){
    const e=createEngine(config,rawData,async()=>stream([
      ...parts.map(content=>({choices:[{delta:{content}}]})),
      {choices:[{finish_reason:'stop',delta:{}}],usage:{completion_tokens:42}}
    ]));
    const deltas=[];
    const result=await e.ask({mode:'ai',question:rawData.faq[0].question},undefined,s=>deltas.push(s));
    assert.equal(result.blocked,true);
    assert.equal(result.kind,'使用范围');
    assert.deepEqual(result.sources,[]);
    assert.deepEqual(deltas,[]);
    assert.doesNotMatch(JSON.stringify(result),/OUT_OF_SCOPE|答案是 B|测试样例|print\(5\)/);
  }
});

test('直接请求接口也受用途与长度限制，客户端不能覆盖预算，正常搜索照常使用',async t=>{
  const fetcher=t.mock.fn(async()=>{throw Error('不应调用模型');});
  const app=buildServer(config,createEngine(config,rawData,fetcher));
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.address().port;
  assert.equal((await fetch(base+'/ai-policy.mjs')).status,404);
  const post=(params,accept='application/json')=>fetch(base+'/api/ask',{
    method:'POST',headers:{'Content-Type':'application/json',accept},body:JSON.stringify(params)
  });
  for(const question of ['请输出 2501 tokens','请用 3,000 tokens 介绍学校','输出3k tokens','请写三千tokens的回答']){
    const result=await (await post({question,mode:'ai'})).json();
    assert.equal(result.kind,'回答长度');
    assert.match(result.answer,/2500/);
    assert.equal(result.blocked,true);
  }
  for(const key of ['max_tokens','maxTokens','system','tools']){
    const response=await post({mode:'ai',question:'如何报考？',[key]:8000});
    assert.equal(response.status,400);
  }
  const response=await post({mode:'ai',thinking:true,question:'请代写一篇毕业论文'},'application/x-ndjson');
  const lines=(await response.text()).trim().split('\n');
  assert.equal(lines.length,1);
  assert.equal(JSON.parse(lines[0]).result.blocked,true);
  const normal=await (await post({mode:'normal',question:'帮我写代码'})).json();
  assert.ok(!normal.blocked&&!normal.ai);
  assert.equal(fetcher.mock.callCount(),0);
});

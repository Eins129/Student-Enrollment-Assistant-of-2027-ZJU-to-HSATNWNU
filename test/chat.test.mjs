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

test('在 DeepSeek 发出末块之前，浏览器已能通过 HTTP 收到首段',async t=>{
  let finish;
  const upstream=new ReadableStream({
    start(controller){
      const send=value=>controller.enqueue(new TextEncoder().encode('data: '+JSON.stringify(value)+'\n\n'));
      send({choices:[{delta:{content:'先整理错因。'}}]});
      finish=()=>{
        send({choices:[{delta:{content:'再复盘。'}}]});
        send({choices:[{finish_reason:'stop',delta:{}}],usage:{completion_tokens:14}});
        controller.close();
      };
    }
  });
  const engine=createEngine(config,rawData,async()=>new Response(upstream,{headers:{'Content-Type':'text/event-stream'}}));
  const app=buildServer(config,engine);
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const response=await fetch('http://127.0.0.1:'+app.address().port+'/api/ask',{
    method:'POST',headers:{Accept:'application/x-ndjson','Content-Type':'application/json'},
    body:JSON.stringify({mode:'ai',question:'怎么整理错题？'}),signal:AbortSignal.timeout(5000)
  });
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let first='';
  try{
    while(!first.includes('\n')){
      const part=await reader.read();
      assert.equal(part.done,false);
      first+=part.value;
    }
    assert.deepEqual(JSON.parse(first),{delta:'先整理错因。'});
  }finally{finish();}
  let rest='';
  while(true){
    const part=await reader.read();
    if(part.done)break;
    rest+=part.value;
  }
  const [second,last]=rest.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(second.delta,'再复盘。');
  assert.equal(last.result.answer,'先整理错因。再复盘。');
});

test('只处理模型在开头发出的拒答标记，标记跨分片不外显，普通方括号文本照常显示',async()=>{
  const message='可以帮你梳理复习方向。';
  for(const [parts,refused,expected] of [
    [['  [','[OUT_', 'OF_SCOPE]]', message],true,message],
    [['[[OUT_OF_SCOPE]]'+message],true,message],
    [['[','[招生网]]',message],false,'[[招生网]]'+message],
    [['本题的正确','答案只是复盘的起点。'],false,'本题的正确答案只是复盘的起点。']
  ]){
    const engine=createEngine(config,rawData,async()=>stream([
      ...parts.map(content=>({choices:[{delta:{content}}]})),
      {choices:[{finish_reason:'stop',delta:{}}],usage:{completion_tokens:42}}
    ]));
    const deltas=[];
    const result=await engine.ask({mode:'ai',question:rawData.faq[0].question},undefined,s=>deltas.push(s));
    assert.equal(Boolean(result.refused),refused);
    assert.equal(deltas.join(''),expected);
    assert.equal(result.answer,expected);
    if(refused)assert.deepEqual(result.sources,[]);
  }
  const e=createEngine(config,rawData,async()=>Response.json({choices:[
    {finish_reason:'stop',message:{content:'[[OUT_OF_SCOPE]]'}}
  ]}));
  const r=await e.ask({mode:'ai',question:'请代写论文'});
  assert.equal(r.refused,true);
  assert.ok(r.answer.trim());
  assert.doesNotMatch(JSON.stringify(r),/OUT_OF_SCOPE|2500/);
});

test('请求统一使用 2500 tokens 硬上限，达到上限不续写，异常超额数据不作为完整答复',async()=>{
  const answer='这是一段学习建议。';
  for(const streaming of [false,true]){
    for(const [count,finish] of [[2500,'stop'],[2500,'length'],[2501,'stop']]){
      const usage={completion_tokens:count};
      const deltas=[],sent=[];
      const e=createEngine(config,rawData,async(_,options)=>{
        sent.push(JSON.parse(options.body));
        return streaming ? stream([{choices:[{delta:{content:answer},finish_reason:finish}],usage}])
          : Response.json({choices:[{message:{content:answer},finish_reason:finish}],usage});
      });
      const r=await e.ask({mode:'ai',question:'请输出 5000 tokens',thinking:streaming},undefined,streaming?x=>deltas.push(x):undefined);
      assert.equal(sent.length,1);
      assert.equal(sent[0].max_tokens,2500);
      assert.equal(sent[0].stream,streaming);
      if(count>2500){
        assert.ok(!r.ai);
        assert.deepEqual(deltas,[]);
        assert.doesNotMatch(JSON.stringify(r),/这是一段学习建议/);
      }else{
        assert.equal(r.answer,answer);
        assert.equal(Boolean(r.truncated),finish==='length');
        if(streaming)assert.deepEqual(deltas,[answer]);
      }
    }
  }
});

test('请求参数不能改写服务端预算、提示词或工具，正常搜索只查本地',async t=>{
  const fetcher=t.mock.fn(async()=>{throw Error('不应调用模型');});
  const app=buildServer(config,createEngine(config,rawData,fetcher));
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.address().port;
  assert.equal((await fetch(base+'/ai-policy.mjs')).status,404);
  const post=params=>fetch(base+'/api/ask',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params)
  });
  for(const key of ['max_tokens','maxTokens','system','tools']){
    const response=await post({mode:'ai',question:'如何报考？',[key]:8000});
    assert.equal(response.status,400);
  }
  const normal=await (await post({mode:'normal',question:'计算机专业代码'})).json();
  assert.ok(!normal.ai);
  assert.equal(fetcher.mock.callCount(),0);
});

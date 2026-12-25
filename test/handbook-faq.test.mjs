import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createEngine,rawData} from '../engine.mjs';
import {buildServer} from '../server.mjs';
import {inScope,rankQuestions} from '../public/match.mjs';

const variants={
  F01: ['西北师大附中年级多少名能考浙大','西北师范大学附属中学排多少能进浙大','师大附中年级第10可以冲浙江大学吗','附中月考年级前20可以冲浙大吗','附中校内排名多少可以进入浙大','考上浙江大学在附中得排第几','附中一般年级前几能考上浙大','附中一般多少分能上浙大'],
  F02: ['校内考试参考价值怎么样','附中校内考试参考价值怎么样','师大附中月考准不准','附中月考名次有参考意义吗','校内考试有用吗','校内考试参考价值如何','月考排名怎么看','附中校考准吗'],
  F03: ['附中联考能折算省排吗','兰州一诊排名','附中一模二模差距大'],
  F04: ['西北师大附中历史类多少名去浙大法学'],
  F05: ['附中临床医学要排多少名','附中毕业了想去浙大读医'],
  F06: ['附中高一选科计算机要化学吗'],
  F07: ['浙大和西北师大附中有什么对接','浙大老师来附中讲过课吗','西北师大附中与浙大有合作吗','西北师大附中和浙大对接过吗','附中选科宣讲','浙大与附中有没有签约'],
  F08: ['附中竞赛拿省奖能走强基吗'],
  F09: ['学长学姐返校宣讲问什么','附中返校宣讲'],
  F10: ['附中读书县里户籍能走专项吗'],
  F11: ['附中数学卷要不要刷外省题','附中数学卷和高考很像吗'],
  F12: ['附中每年能有多少人考入浙大','附中有固定名额吗','浙大每年在西北师大附中录几个','附中录取人数','附中录取多少人','附中往年有几个进了浙大','附中每年有多少人去浙大'],
  H01: ['校内排名多少可以进入浙大','年级排名大致在什么区间可以冲击浙江大学','年排多少上浙大'],
  H03: ['附中考的卷子能代表高考趋势吗','附中考题难吗'],
  H07: ['学习资料刷哪些题比较好'],
  H08: ['学习方法思维断点本'],
  L02: ['甘肃去杭州要多久','兰州杭州高铁'],
  L05: ['寝室实拍','有没有宿舍图片','寝室有图吗','想看看浙大宿舍是什么样','能看看宿舍吗','浙大宿舍照片'],
  L13: ['想看看食堂饭菜照片','食堂照片','浙大食堂伙食怎么样','浙大食堂照片'],
  L25: ['紫金港校园风光'],
  L26: ['图书馆环境','图书馆研讨间怎么约','浙大图书馆环境怎么样'],
  L27: ['浙大星辰灯在哪里'],
  P01: ['强基可以低分捡漏吗'],
  P03: ['大类变小类能任选吗'],
  P06: ['浙大推免率','浙大保研率有多少'],
  P50: ['新农科实验班'],
  S20: ['浙大和复旦上交名额怎么比'],
  S28: ['专业组位次图'],
  U01: ['浙大和上交复旦的分数线差别说明什么','浙大为何值得选择','为什么选择浙江大学'],
  U07: ['本科深造率','浙大2024届本科深造率'],
  U11: ['专业整合要追风口吗','选专业一定要追风口吗'],
  U12: ['华五AI+X微专业'],
  U13: ['文科生就业前景','文科生报浙大有什么前景']
};

test('返校手册两篇的 17 个主题都有答复和可点开的参考链接',()=>{
  const items=createEngine({}).meta().items;
  const covered=new Set(items.map(x=>x.handbook));
  for (const [part,n] of [['一',5],['二',12]]) {
    for(let i=1;i<=n;i++)assert.ok(covered.has(part+'·Q'+i));
  }
  for(const item of items){
    assert.ok(item.sources.length>0,item.id);
    for(const ref of item.sources)assert.equal(new URL(ref.url).protocol,'https:',item.id);
  }
  assert.equal(new Set(items.map(x=>x.id)).size,items.length);
});

test('题库中每个标题直接提问时，答复、图片和统计链接都与展开题目一致',async()=>{
  const engine=createEngine({});
  for (const item of engine.meta().items){
    const result=await engine.ask({question:item.question});
    for(const field of ['answer','photos','admissions','handbook']){
      assert.deepEqual(result[field],item[field],item.id+' '+field);
    }
  }
});

test('正常搜索用简称、长问句或看图请求时，实时推荐与提交答复一致',async()=>{
  const engine=createEngine({});
  const {items}=engine.meta();
  for(const [id,questions] of Object.entries(variants)){
    for(const question of questions){
      const first=rankQuestions(items,question)[0]?.item;
      assert.equal(first?.id,id,question);
      const result=await engine.ask({question});
      assert.equal(result.related[0]?.id,id,question);
      assert.equal(result.answer,first.answer,question);
    }
  }
});

async function serve(t,env={},db=rawData){
  const server=buildServer(env,createEngine(env,db));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return (url,body)=>fetch('http://127.0.0.1:'+server.address().port+url,body && {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
}

test('附中专题内可以省略校名，子分类约束提交结果，AI 接口拒收正常搜索的分类条件',async t=>{
  const request=await serve(t);
  const {items}=await (await request('/api/faq')).json();
  for(const [question,id] of [['月考有参考价值吗','F02'],['排名多少能冲浙大','F01'],['文科报考','F04'],['选科','F06']]){
    const topic='F',category=items.find(x=>x.id===id).category;
    const choices=items.filter(x=>inScope(x,topic,category));
    assert.equal(rankQuestions(choices,question)[0].item.id,id);
    const answer=await (await request('/api/ask',{question,topic,category})).json();
    assert.equal(answer.answer,choices.find(x=>x.id===id).answer);
    assert.ok(answer.related.every(x=>choices.some(y=>y.id===x.id)));
  }
  for (const params of [{mode:'ai',topic:'F'},{topic:'FS'},{category:['选科与报考']}]){
    assert.equal((await request('/api/ask',{question:'选科',...params})).status,400);
  }
});

test('本机配图均有关联答复、说明、出处和 WebP 文件',async t=>{
  const request=await serve(t);
  const {items}=await (await request('/api/faq')).json();
  const photos=new Map(items.flatMap(f=>f.photos||[]).map(photo=>[photo.src,photo]));
  assert.equal(photos.size,Object.keys(rawData.photos).length);
  for (const [src,{title,alt,source}] of photos){
    assert.ok(title && alt && source.title);
    assert.equal(new URL(source.url).protocol,'https:');
    const res=await request(src);
    assert.equal(res.status,200,src);
    assert.equal(res.headers.get('content-type'),'image/webp');
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',8,12),'WEBP');
  }
  assert.equal((await request('/photos/other.webp')).status,404);
});

test('公开模式只展示获审内容，隐藏手册索引、配图及内部跳转',async t=>{
  const db=structuredClone(rawData);
  const approved={status:'approved',review:'test',validUntil:'2099-01-01'};
  for(const id of ['F01','L05'])Object.assign(db.faq.find(x=>x.id===id),approved);
  const request=await serve(t,{SITE_MODE:'public',SITE_OWNER:'测试',PUBLIC_CONTACT:'测试',ICP_NO:'测试'},db);
  const {items}=await (await request('/api/faq')).json();
  for(const item of items.filter(x=>['F01','L05'].includes(x.id))){
    const result=await (await request('/api/ask',{question:item.question})).json();
    assert.equal(result.answer,item.answer);
    for(const k of ['handbook','photos','admissions']){
      assert.ok(!Object.hasOwn(item,k) && !Object.hasOwn(result,k));
    }
  }
  assert.equal((await request('/photos/loft.webp')).status,404);
});

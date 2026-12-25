import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {lightCampus} from '../public/architecture.js';
import {lamps,unlitShore} from '../public/lamps.js';
import {lighting} from '../public/sky.js';
import {paintScene} from '../public/paintings.js';
import {buildServer} from '../server.mjs';

test('首页、问答和历年招生使用统一导航与本地素材，保留演示提示',async t=>{
  const server=buildServer({});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const read=async(path,type)=>{
    const res=await fetch(base+path);
    assert.equal(res.status,200,path);
    assert.equal(res.headers.get('content-type').split(';')[0],type);
    return res;
  };
  for(const [path,marker] of [['/','class="day-switch"'],['/ask','id="chat-input"'],['/admissions','id="major-table"']]){
    const source=await (await read(path,'text/html')).text();
    assert.ok(source.includes(marker));
    for(const href of ['/','/ask','/ask#ai','/admissions','/campus.css'])assert.ok(source.includes('href="'+href+'"'),href);
    assert.match(source,/src="\/art\/zju\.svg"/);
    assert.match(source,/id="demo">内部演示/);
    assert.doesNotMatch(source,/<!--site-header-->|src="https?:/);
    if(path==='/')assert.ok(source.replace(/<[^>]+>/g,'').includes('浙江大学甘肃招生智能辅助平台'));
  }
  for (const file of ['campus','theme','scenery','paintings','dialog']) await read('/'+file+'.js','text/javascript');
  const home=await (await read('/','text/html')).text();
  assert.equal(home.match(/<button /g).length,2,'移动端菜单和一个昼夜切换开关');
  assert.match(home,/class="day-switch" role="switch"/);
  assert.match(home,/<canvas id="lake"/);
  assert.match(home,/src="\/lakeside\.js"/);
  assert.doesNotMatch(home,/lamp-control|id="(?:frame|light|breeze)"/);
  const lake=await (await read('/lakeside.js','text/javascript')).text();
  const css=await (await read('/lakeside.css','text/css')).text();
  assert.doesNotMatch(home+lake+css,/qizhen-(?:day|dusk)\.png/);
  const frame=await (await read('/lake-frame.js','text/javascript')).text();
  const shore=await (await read('/shoreline.js','text/javascript')).text();
  const worker=await (await read('/lake-worker.js','text/javascript')).text();
  assert.ok(lake.includes('/lake-worker.js') && lake.includes('./lake-frame.js'));
  assert.ok(worker.includes('./lake-frame.js'));
  for (const name of ['sky','shoreline','water','lotus','lamps','architecture']) {
    const path='/'+name+'.js';
    assert.ok((frame+shore).includes(path),'首页绘制模块导入 '+path);
    const served=await (await read(path,'text/javascript')).text();
    assert.equal(served,readFileSync(new URL('../public'+path,import.meta.url),'utf8'));
  }
  const interior=await (await read('/interior.css','text/css')).text();
  for (const name of ['lake','ginkgo','lotus']) {
    const path='/art/ink-'+name+'.svg';
    assert.ok(interior.includes(path+'#still'),'内页提供静止的 '+path);
    const svg=await (await read(path,'image/svg+xml')).text();
    assert.match(svg,/<svg\b[^>]*viewBox=/);
    assert.ok(svg.includes('id="still"') && svg.includes('#still:target'));
    assert.doesNotMatch(svg,/<script|\bonload\s*=|\bhref\s*=\s*["'](?!#)/i);
    for(const [,id] of svg.matchAll(/href="#([^"]+)"/g))assert.ok(svg.includes('id="'+id+'"'),path+' #'+id);
  }
  for (const name of ['lotus','library','shore']) {
    const img=Buffer.from(await (await read('/art/'+name+'.webp','image/webp')).arrayBuffer());
    assert.equal(img.subarray(8,12).toString(),'WEBP');
  }
  for (const name of ['serif','sans']) {
    const font=Buffer.from(await (await read('/fonts/'+name+'-sc.woff2','font/woff2')).arrayBuffer());
    assert.equal(font.subarray(0,4).toString(),'wOF2');
    assert.match(await (await read('/fonts/OFL-'+name+'.txt','text/plain')).text(),/OPEN FONT LICENSE/i);
  }
  assert.match(await (await read('/campus.css','text/css')).text(),/prefers-reduced-motion/);
  const logo=await (await read('/art/zju.svg','image/svg+xml')).text();
  assert.match(logo,/<svg/);
  assert.doesNotMatch(logo,/<script|onload=|href=/i);
  const bytes=Buffer.from(await (await read('/art/qizhen.png','image/png')).arrayBuffer());
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  for(const file of ['/art/qizhen-day.png','/art/qizhen-dusk.png','/header.html','/public/index.html','/art/','/.env','/ai-policy.mjs','/ai-review.mjs']){
    assert.equal((await fetch(base+file)).status,404);
  }
});

// 在独立页面环境运行实际的主题脚本。推进毫秒数代替真实等待，跨页只共享会话存储。
const theme=readFileSync(new URL('../public/theme.js',import.meta.url),'utf8');
function lakeClock({hour=10,reduced=false}={}){
  const storage=new Map();
  let now=Date.UTC(2026,11,24,hour-8);
  function load(){
    const root={dataset:{},classList:{contains:s=>s==='landing'}};
    const meta={};
    const events={};
    const bind=(name,cb)=>{events[name]=cb;};
    const toggle={
      'aria-checked':'false',
      addEventListener:bind,
      getAttribute(k){return this[k];},
      setAttribute(k,v){this[k]=v;}
    };
    const document={documentElement:root,addEventListener:bind,querySelector:s=>s==='.day-switch'?toggle:meta};
    const window=new EventTarget();
    const motion=Object.assign(new EventTarget(),{matches:reduced});
    runInNewContext(theme,{
      document,window,Event,Date:{now:()=>now},
      sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
      matchMedia:q=>{ assert.match(q,/prefers-reduced-motion:\s*reduce/); return motion; }
    });
    events.DOMContentLoaded();
    return {
      get scene(){return root.dataset.scene;},
      get checked(){return toggle['aria-checked'];},
      get color(){return meta.content;},
      click(){events.click();},
      reduce(value){
        reduced=motion.matches=value;
        motion.dispatchEvent(new Event('change'));
      },
      advance(ms=0){now+=ms;return window.campusTime.sample(now);},
      restore(){window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));},
      reload:load
    };
  }
  return load();
}

test('初次取北京时间，150 秒连续走过一昼夜，六点和十八点更新开关及主题色',()=>{
  const c=lakeClock({hour:5});
  const night=c.color;
  assert.equal(c.scene,'night');
  assert.equal(c.checked,'true');
  assert.equal(c.advance(),5);
  assert.equal(c.advance(6250),6);
  assert.equal(c.scene,'day');
  assert.equal(c.checked,'false');
  assert.notEqual(c.color,night);
  assert.equal(c.advance(75000),18);
  assert.equal(c.scene,'night');
  assert.equal(c.checked,'true');
  assert.equal(c.color,night);
  assert.equal(c.advance(68750),5);
});

test('手动切换立即响应，天色经过黄昏和次日清晨，到达目标后继续走时',()=>{
  const c=lakeClock();
  c.click();
  assert.equal(c.checked,'true');
  assert.equal(c.scene,'day');
  assert.equal(c.advance(),10);
  const sunset=c.advance(1800);
  assert.ok(sunset>17 && sunset<18);
  assert.equal(c.advance(1800),22);
  assert.equal(c.scene,'night');
  c.click();
  assert.equal(c.checked,'false');
  assert.equal(c.advance(),22);
  const sunrise=c.advance(1800);
  assert.ok(sunrise>5 && sunrise<6);
  assert.equal(c.scene,'night');
  assert.equal(c.advance(1800),10);
  assert.equal(c.scene,'day');
  assert.equal(c.advance(6250),11);
});

test('尚未入夜时连续反转，从当前光照继续，不跳时、不被上一次切换覆盖',()=>{
  const c=lakeClock();
  c.click();
  const before=c.advance(1200);
  assert.ok(before>10 && before<18);
  c.click();
  assert.equal(c.checked,'false');
  assert.equal(c.advance(),before);
  const back=c.advance(500);
  assert.ok(back>10 && back<before);
  c.click();
  assert.equal(c.checked,'true');
  assert.equal(c.advance(),back);
  assert.ok(c.advance(800)>back);
  assert.equal(c.advance(2800),22);
  assert.equal(c.scene,'night');
  assert.equal(c.advance(6250),23);
});

test('同一标签页重新进入和从浏览器缓存恢复时使用最近一次选择及经过的时间',()=>{
  const old=lakeClock();
  old.advance(12500);
  const current=old.reload();
  assert.equal(current.advance(),12);
  current.click();
  assert.equal(current.advance(3600),22);
  current.advance(6250);
  old.restore();
  assert.equal(old.scene,'night');
  assert.equal(old.checked,'true');
  assert.equal(old.advance(),23);
  assert.equal(old.reload().advance(),23);
});

test('系统减少动态时天色保持静止，手动切换立即完成并保留选择',()=>{
  const c=lakeClock({hour:12,reduced:true});
  assert.equal(c.advance(75000),12);
  assert.equal(c.scene,'day');
  c.click();
  assert.equal(c.checked,'true');
  assert.equal(c.scene,'night');
  assert.equal(c.advance(),22);
  assert.equal(c.advance(75000),22);
  assert.equal(c.reload().scene,'night');
  c.click();
  assert.equal(c.advance(),10);
  assert.equal(c.scene,'day');
});

test('运行时启用减动会停在当前时段，关闭后继续计时，手动切换途中也可减动',()=>{
  const c=lakeClock();
  c.advance(25000);
  c.reduce(true);
  assert.equal(c.advance(37500),14);
  c.reduce(false);
  assert.equal(c.advance(6250),15);
  c.click();
  c.advance(300);
  c.reduce(true);
  assert.equal(c.advance(),22);
  assert.equal(c.scene,'night');
  assert.equal(c.checked,'true');
  assert.equal(c.advance(75000),22);
});

test('天空、日月和岸灯使用同一时段，昼夜明暗互补，日落时灯光渐亮',()=>{
  for(const mobile of [false,true]){
    const at=phase=>{
      const env={phase,width:mobile?390:1440,horizon:560,mobile};
      lighting(env);
      return env;
    };
    const noon=at(12), dusk=at(18), night=at(0);
    assert.ok(noon.sun.y<noon.horizon && noon.moon.y>noon.horizon);
    assert.ok(night.moon.y<night.horizon && night.sun.y>night.horizon);
    assert.ok(noon.day>dusk.day && dusk.day>night.day);
    assert.ok(noon.lights<dusk.lights && dusk.lights<night.lights);
    assert.ok(dusk.warm>noon.warm && dusk.warm>night.warm);
  }
});

test('昼夜切换为日出、日落留出时间，跨过午夜仍然连续',()=>{
  for(const start of [0,5,6,10,12,17,18,22,23]){
    const clock=lakeClock({hour:start});
    let hour=clock.advance();
    clock.click();
    let twilight=0;
    for(let k=0;k<120;k++){
      const next=clock.advance(30);
      const step=(next-hour+24)%24;
      assert.ok(step>0 && step<.36,'手动切换每一帧向前平滑推进');
      if(Math.abs(next%12-6)<1.25)twilight+=30;
      hour=next;
    }
    if(start===10||start===22)assert.ok(twilight>820,'晨昏时段至少持续 820 毫秒');
    assert.equal(hour,start>=6&&start<18?22:10);
  }
});

test('星辰灯、暖霞与暮色分阶段出现，光照在午夜和正午都连续',()=>{
  const at=(phase,time=0)=>{
    const e={phase,time,width:1366,horizon:536,mobile:false};
    lighting(e);
    return e;
  };
  assert.equal(at(12).lampPower,0);
  assert.ok(at(18.2).lampPower>0 && at(18.2).lampPower<at(18.7).lampPower);
  assert.ok(at(19).blue>at(17.5).blue && at(17.5).ember>at(19).ember);
  assert.notEqual(at(23,0).lampPower,at(23,1).lampPower);
  for(let i=0;i<=2400;i++){
    const now=at(i/100%24),before=at((i+2399)%2400/100);
    assert.ok(now.lampPower>=0 && now.lampPower<=1);
    for(const field of ['zenith','middle','edge','shade']){
      assert.ok(now[field].every((v,k)=>Math.abs(v-before[field][k])<4));
    }
  }
});

test('四幅画的绘制可重现，时间推进后画面变化且画笔状态成对恢复',()=>{
  function trace(index,time,gallery){
    let depth=0;
    const commands=[];
    const pen={
      save(){ depth++; },
      restore(){ assert.ok(--depth>=0); },
      createRadialGradient(){ return {addColorStop(){}}; },
      createLinearGradient(){ return {addColorStop(){}}; }
    };
    for(const op of ['beginPath','moveTo','lineTo','closePath','clip','ellipse','fill','stroke',
      'quadraticCurveTo','bezierCurveTo','fillRect','translate','scale','rotate','transform']){
      pen[op]=(...args)=>{
        assert.ok(args.every(Number.isFinite));
        commands.push([op,...args]);
      };
    }
    paintScene(pen,{index,time,width:1280,height:720,gallery});
    assert.equal(depth,0);
    assert.ok(commands.length>8);
    return commands;
  }
  for(const index of [0,1,2,3]) for(const gallery of [true,false]){
    const start=trace(index,0,gallery);
    assert.deepEqual(trace(index,0,gallery),start);
    assert.notDeepEqual(trace(index,4,gallery),start);
  }
});

test('路灯日出时完全熄灭，日落后渐亮，深夜保持点亮',()=>{
  const power=phase=>{
    const e={phase,width:390,horizon:600,mobile:true};
    lighting(e);
    return e.streetPower;
  };
  for(let m=360;m<=1080;m++)assert.equal(power(m/60),0);
  assert.ok(power(18.2)>0 && power(18.2)<power(18.5));
  assert.ok(power(5.8)>0 && power(5.8)<power(5.5));
  for(const phase of [0,2,4,19,21,23])assert.equal(power(phase),1);
});

test('路灯熄灭时只修复暖色溢光，在浅色幕墙和树影上都不留下暗圈',()=>{
  for(const base of [[210,223,234,255],[39,92,68,255]]){
    // 在月牙楼最右侧灯罩外放一个偏黄的过曝点，检查校色贴图，玻璃灯罩另由画笔绘制。
    const [x,y,r]=lamps.at(-1);
    let w,k,pixels;
    const {x:x0,y:y0}=unlitShore({},(width,height)=>({getContext:()=>({
      drawImage(_image,left,top){
        w=width;
        k=4*((y-top)*w+x+Math.ceil(r)-left);
      },
      getImageData(){
        pixels=new Uint8ClampedArray(4*w*height);
        for(let i=0;i<pixels.length;i+=4)pixels.set(base,i);
        pixels.set([255,242,168,255],k);
        return {data:pixels};
      },
      createLinearGradient(){return {addColorStop(){}};},
      putImageData(){},beginPath(){},arc(){},fill(){},stroke(){},fillRect(){}
    })}));
    assert.ok(pixels[k+3]>0 && pixels[k]-pixels[k+2]<25,'暖色残光减弱');
    for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
      const pos=4*((y+j-y0)*w+x+i-x0);
      if(pos!==k)assert.equal(pixels[pos+3],0,'未受光区域没有额外遮罩');
    }
  }
});

test('桌面湖景后台绘制时只发送一帧，慢帧降采样不改变构图，减动时恢复清晰静帧',async()=>{
  const motion=new EventTarget(), win=new EventTarget(), doc=new EventTarget();
  const paint=[], requests=[];
  let queued,worker;
  class Worker {
    constructor(url){assert.equal(url,'/lake-worker.js');worker=this;}
    postMessage(frame){if(!frame.art)requests.push(frame);}
  }
  class OffscreenCanvas {transferToImageBitmap(){}}
  const canvas={
    getBoundingClientRect:()=>({width:1440,height:900}),
    getContext:()=>({drawImage:image=>paint.push(image)}),
    classList:{add(){},remove(){},contains(){return !!paint.length;}},
    parentElement:{style:{setProperty(){}}}
  };
  Object.assign(doc,{
    fonts:{ready:Promise.resolve()},
    querySelector:s=>s==='#lake'?canvas:{offsetTop:200,offsetHeight:60}
  });
  const createImageBitmap=async()=>({});
  Object.assign(win,{Worker,OffscreenCanvas,createImageBitmap,campusTime:{sample:()=>22}});
  runInNewContext(readFileSync(new URL('../public/lakeside.js',import.meta.url),'utf8'),{
    document:doc,window:win,Worker,OffscreenCanvas,createImageBitmap,devicePixelRatio:2,
    Image:class {async decode(){}},ResizeObserver:class {observe(){}},
    matchMedia:q=>q.includes('reduced-motion')?motion:new EventTarget(),
    setTimeout(){},clearTimeout(){},
    requestAnimationFrame(cb){assert.ok(!queued);queued=cb;return 1;},
    cancelAnimationFrame(){queued=null;}
  });
  await new Promise(resolve=>setImmediate(resolve));
  let tick=0;
  function next(){
    const draw=queued;
    queued=null;
    draw(tick+=50);
    assert.ok(!queued);
    return requests.at(-1);
  }
  function deliver(frame){
    const image={width:1440,height:900,close(){this.closed=true;}};
    worker.onmessage({data:{image,level:'0',cost:42,version:frame.version}});
    assert.ok(image.closed);
  }
  for(let i=0;i<40;i++)deliver(next());
  const pending=next();
  assert.ok(pending.dpr<requests[0].dpr);
  for(const key of ['width','height','scale','horizon'])assert.equal(pending[key],requests[0][key]);
  motion.matches=true;
  motion.dispatchEvent(new Event('change'));
  assert.ok(!queued,'旧帧尚未返回');
  deliver(pending);
  assert.equal(paint.length,40,'不显示过期帧');
  const still=next();
  assert.equal(still.dpr,requests[0].dpr);
  assert.equal(still.time,0);
  deliver(still);
  assert.equal(paint.length,41);
  assert.ok(!queued);
});

test('月牙楼和剧场在傍晚由窗到檐再到双塔分批亮灯，正午不发光',()=>{
  const layers={panes:{image:'panes'},contours:{image:'contours'},towers:{image:'towers'}};
  function exposure(phase,time=0){
    const env={phase,width:1440,horizon:570,time};
    lighting(env);
    const values={};
    let depth=0;
    const ctx={
      save(){depth++;},restore(){depth--;},
      drawImage(name){
        assert.equal(depth,1);
        assert.equal(this.globalCompositeOperation,'screen');
        assert.ok(this.globalAlpha>0 && this.globalAlpha<=1);
        values[name]=this.globalAlpha;
      }
    };
    lightCampus(ctx,env,layers);
    assert.equal(depth,0);
    return values;
  }
  assert.deepEqual(exposure(12),{});
  assert.deepEqual(Object.keys(exposure(17.7)),['panes']);
  assert.deepEqual(Object.keys(exposure(18)),['panes','contours']);
  assert.deepEqual(Object.keys(exposure(19)),['panes','contours','towers']);
  assert.ok(exposure(18.4).towers<exposure(19).towers);
  assert.ok(exposure(5.6).towers<exposure(5).towers);
  assert.notEqual(exposure(22).towers,exposure(22,3).towers);
  assert.ok(Math.abs(exposure(22).towers-exposure(22,3).towers)<.05);
});

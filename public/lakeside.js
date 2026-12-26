const canvas=document.querySelector('#lake');
const panorama=canvas.parentElement;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const narrow=matchMedia('(max-width:780px),(max-aspect-ratio:11/10)');
const landscape=matchMedia('(min-width:520px) and (min-aspect-ratio:5/4) and (max-height:560px)');
const touch=matchMedia('(pointer:coarse)');
// 仅按设备主动报告的节电、内存条件降载，不依赖浏览器或品牌名称。
const device=window.navigator||{};
const economy=(device.connection && device.connection.saveData) || device.deviceMemory<=2 || device.hardwareConcurrency<=2;
const art=new Image();
art.src='/art/shore.webp';
let frame,worker,render,ctx,timer;
let queued=0,version=0,busy=false,last=-Infinity,mist;

// 一次只允许一帧在途。旋转屏幕、点开关或浏览器退到后台时，丢弃旧画面。
function schedule(){
  if(!queued && !busy && !document.hidden && frame && (worker||render))
    queued=requestAnimationFrame(draw);
}
// 只计前台等待时间。后台冻结或 BFCache 恢复后，旧线程不再回帧时可退回主线程。
function watchWorker(){
  clearTimeout(timer);
  if(worker && busy && !document.hidden)timer=setTimeout(()=>{
    if(worker && busy && !document.hidden)fallback();
  },5000);
}
function redraw(){
  version++;
  watchWorker();
  last=-Infinity;
  cancelAnimationFrame(queued);
  queued=0;
  schedule();
}

// 缺少动态视口单位的浏览器用可见高度避开底部工具栏。
if(window.CSS && !CSS.supports('height:100dvh')){
  const fit=()=>document.documentElement.style.setProperty('--view-height',window.innerHeight+'px');
  fit();
  window.addEventListener('resize',fit);
}

function size(){
  const {width,height}=canvas.getBoundingClientRect();
  // 内置浏览器旋转时可短暂报告 0 或 1 像素。保留上一张完整画面。
  if(width<2 || height<2)return;
  const mobile=narrow.matches && !landscape.matches;
  const compact=mobile||touch.matches;
  const scale=mobile ? Math.min(width/1060,height/1430) : Math.min(width/1672,height/765);
  const buttons=document.querySelector('.welcome-links');
  const links=buttons.offsetTop+buttons.offsetHeight;
  const horizon=Math.round(mobile ? Math.min(height*.81,Math.max(height*.745,links+251*scale+10)) : height*.641);
  const skyline=Math.min(horizon*.86,links+.052*width+12);
  const budget=compact ? (economy?760000:1120000) : 2900000;
  const dpr=Math.min(devicePixelRatio||1,2,2048/width,1470/height,Math.sqrt(budget/(width*height)));
  if(frame && frame.width===width && frame.height===height && frame.dpr===dpr &&
    frame.horizon===horizon && frame.skyline===skyline && frame.mobile===mobile && frame.compact===compact)return;
  frame={width,height,mobile,compact,scale,horizon,skyline,dpr};
  resetBudget();
  redraw();
}

// 只在持续超出预算时降低内部采样分辨率。按钮、文字与构图不随之缩放。
let quality,frames,total,interval;
function resetBudget(){
  quality=!worker && frame && frame.compact ? .88 : 1;
  frames=total=0;
  interval=1000/(worker && frame && frame.compact && !economy ? 60 : 30);
}
function measure(cost){
  if(motion.matches)return;
  // 略过初始化和尺寸变更后的首帧。滞回区避免日落或设备偶尔忙碌时反复切换画质。
  if(++frames===1)return;
  total+=Math.min(cost,80);
  if(frames<17)return;
  const mean=total/16;
  const compact=frame.compact;
  if(mean>(compact?21:28) && quality>.76)quality=Math.max(.76,quality-.12);
  else if(mean<(compact?10:17) && quality<1)quality=Math.min(1,quality+.06);
  if(mean>15)interval=1000/30;
  else if(mean<12 && worker && compact && !economy)interval=1000/60;
  frames=total=0;
}
function present(level,cost){
  if(level!==mist){
    panorama.style.setProperty('--daylight',level);
    mist=level;
  }
  if(!canvas.classList.contains('ready'))canvas.classList.add('ready');
  measure(cost);
  if(!motion.matches)schedule();
}
function draw(now){
  queued=0;
  if(document.hidden || !frame)return;
  // 以计划帧时刻为准，避免在 90 / 144 Hz 屏上固定跳帧。慢帧不追赶。
  if(now-last<interval-.8)return schedule();
  last=Math.max(last+interval,now-interval*.45);
  const still=motion.matches;
  const sampling=still?1:quality;
  const state={...frame,version,still,time:still?0:now/1000,phase:window.campusTime.sample(Date.now()),
    quality:sampling,dpr:frame.dpr*sampling};
  if(worker){
    busy=true;
    try{worker.postMessage(state);watchWorker();}catch{fallback();}
  }else{
    const t=performance.now();
    try{
      const level=render(ctx,state);
      present(level,performance.now()-t);
    }catch{stillImage();}
  }
}
function receive({data:{image,level,cost,version:stamp}}){
  clearTimeout(timer);
  busy=false;
  if(stamp!==version || document.hidden || !worker){
    if(image.close)image.close();
    return schedule();
  }
  // 整帧到达再改变主画布尺寸，避免横竖屏切换期间闪黑。
  if(canvas.width!==image.width)canvas.width=image.width;
  if(canvas.height!==image.height)canvas.height=image.height;
  try{ctx.drawImage(image,0,0);}
  catch{return fallback();}
  finally{if(image.close)image.close();}
  present(level,cost);
}
// 旧 WebView 可能只有 MediaQueryList.addListener，或没有 ResizeObserver。
function observe(query,listener){
  if(query.addEventListener)query.addEventListener('change',listener);
  else if(query.addListener)query.addListener(listener);
}
function stillImage(){
  clearTimeout(timer);
  if(worker)worker.terminate();
  worker=null;
  busy=false;
  render=null;
  cancelAnimationFrame(queued);
  canvas.classList.remove('ready');
  panorama.classList.add('static');
  panorama.style.removeProperty('--daylight');
  document.documentElement.classList.add('still-campus');
  window.campusTime.sample(Date.now());
}
async function fallback(){
  clearTimeout(timer);
  if(worker)worker.terminate();
  worker=null;
  busy=false;
  try{
    const {createLake}=await import('./lake-frame.js');
    render=createLake(art);
    resetBudget();
    redraw();
  }catch{stillImage();}
}

async function start(){
  // 部分 WebView 里 decode() 可能失败，仍可等待原图的 load 事件。
  const loaded=()=>art.complete || new Promise((resolve,reject)=>{art.onload=resolve;art.onerror=reject;});
  if(art.decode) {
    try{await art.decode();}catch{await loaded();}
  }else await loaded();
  if(art.naturalWidth===0)return stillImage();
  // 桌面端同样把材质初始化和逐像素倒影移出主线程，翻页时不占用导航动画的时间。
  const background=window.Worker && window.createImageBitmap &&
    window.OffscreenCanvas && OffscreenCanvas.prototype.transferToImageBitmap;
  ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:!background});
  if(!ctx)return stillImage();
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(size);
    observer.observe(canvas);
    observer.observe(document.querySelector('.welcome-copy'));
  }else window.addEventListener('resize',size);
  observe(narrow,size);
  observe(landscape,size);
  observe(touch,size);
  observe(motion,()=>{resetBudget();redraw();});
  document.addEventListener('visibilitychange',redraw);
  window.addEventListener('lakechange',()=>{
    // 连续走时时，前一帧仍是切换起点。保留它以免点击瞬间漏掉一帧。
    if(motion.matches)return redraw();
    last=-Infinity;
    schedule();
  });
  window.addEventListener('pageshow',redraw);
  if(document.fonts && document.fonts.ready)document.fonts.ready.then(size);
  size();
  if(background){
    let bitmap;
    try{
      bitmap=await createImageBitmap(art);
      worker=new Worker('/lake-worker.js',{type:'module'});
      worker.onmessage=receive;
      worker.onerror=event=>{event.preventDefault();fallback();};
      worker.onmessageerror=fallback;
      worker.postMessage({art:bitmap},[bitmap]);
      resetBudget();
      return schedule();
    }catch{
      // 创建模块线程或传递位图失败时，先释放未交出的背景副本。
      if(bitmap && bitmap.close)bitmap.close();
    }
  }
  await fallback();
}
start().catch(stillImage);

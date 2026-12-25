const canvas=document.querySelector('#lake');
const panorama=canvas.parentElement;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const narrow=matchMedia('(max-width:780px),(max-aspect-ratio:11/10)');
const touch=matchMedia('(pointer:coarse)');
const art=new Image();
art.src='/art/shore.webp';
let frame,worker,render,ctx,timer;
let queued=0,version=0,busy=false,last=-Infinity,mist;

// 一次只允许一帧在途。旋转屏幕、点开关或浏览器退到后台时，丢弃旧画面。
function schedule(){
  if(!queued && !busy && !document.hidden && frame && (worker||render))
    queued=requestAnimationFrame(draw);
}
function redraw(){
  version++;
  last=-Infinity;
  cancelAnimationFrame(queued);
  queued=0;
  schedule();
}

function size(){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width || !height)return;
  const mobile=narrow.matches;
  const compact=mobile||touch.matches;
  const scale=mobile ? Math.min(width/1060,height/1430) : Math.min(width/1672,height/765);
  const buttons=document.querySelector('.welcome-links');
  const links=buttons.offsetTop+buttons.offsetHeight;
  const horizon=Math.round(mobile ? Math.min(height*.81,Math.max(height*.745,links+251*scale+10)) : height*.641);
  const skyline=Math.min(horizon*.86,links+.052*width+12);
  const dpr=Math.min(devicePixelRatio||1,2,2048/width,1470/height,
    Math.sqrt((compact ? 1120000 : 2900000)/(width*height)));
  if(frame && frame.width===width && frame.height===height && frame.dpr===dpr &&
    frame.horizon===horizon && frame.skyline===skyline && frame.mobile===mobile && frame.compact===compact)return;
  frame={width,height,mobile,compact,scale,horizon,skyline,dpr};
  resetBudget();
  redraw();
}

// 只在持续超出预算时降低内部采样分辨率。按钮、文字与构图不随之缩放。
let quality,frames,total,interval;
function resetBudget(){
  quality=1;frames=total=0;
  interval=worker && frame?.compact ? 15 : 31;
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
  if(mean>15)interval=31;
  else if(mean<12 && worker && compact)interval=15;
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
  if(now-last<interval)return schedule();
  last=now;
  const still=motion.matches;
  const sampling=still?1:quality;
  const state={...frame,version,still,time:still?0:now/1000,phase:window.campusTime.sample(Date.now()),
    quality:sampling,dpr:frame.dpr*sampling};
  if(worker){
    busy=true;
    worker.postMessage(state);
  }else{
    const t=performance.now();
    const level=render(ctx,state);
    present(level,performance.now()-t);
  }
}
function receive({data:{image,level,cost,version:stamp}}){
  clearTimeout(timer);
  busy=false;
  if(stamp!==version || document.hidden || !worker){
    image.close();
    return schedule();
  }
  // 整帧到达再改变主画布尺寸，避免横竖屏切换期间闪黑。
  if(canvas.width!==image.width)canvas.width=image.width;
  if(canvas.height!==image.height)canvas.height=image.height;
  ctx.drawImage(image,0,0);
  image.close();
  present(level,cost);
}
async function fallback(){
  clearTimeout(timer);
  worker?.terminate();
  worker=null;busy=false;
  const {createLake}=await import('./lake-frame.js');
  render=createLake(art);
  resetBudget();
  redraw();
}
async function start(){
  await art.decode();
  // 桌面端同样把材质初始化和逐像素倒影移出主线程，翻页时不占用导航动画的时间。
  const background=window.Worker && window.createImageBitmap &&
    window.OffscreenCanvas && OffscreenCanvas.prototype.transferToImageBitmap;
  ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:!background});
  if(!ctx)return panorama.classList.add('static');
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  observer.observe(document.querySelector('.welcome-copy'));
  narrow.addEventListener('change',size);
  touch.addEventListener('change',size);
  motion.addEventListener('change',()=>{resetBudget();redraw();});
  document.addEventListener('visibilitychange',redraw);
  window.addEventListener('lakechange',()=>{
    // 连续走时时，前一帧仍是切换起点。保留它以免点击瞬间漏掉一帧。
    if(motion.matches)return redraw();
    last=-Infinity;
    schedule();
  });
  window.addEventListener('pageshow',redraw);
  document.fonts.ready.then(size);
  size();
  if(background){
    try{
      const bitmap=await createImageBitmap(art);
      worker=new Worker('/lake-worker.js',{type:'module'});
      worker.onmessage=receive;
      worker.onerror=event=>{event.preventDefault();fallback();};
      worker.postMessage({art:bitmap},[bitmap]);
      timer=setTimeout(fallback,5000);
      resetBudget();
      return schedule();
    }catch{ /* 浏览器未提供完整的离屏或图片传输能力。 */ }
  }
  await fallback();
}
start().catch(()=>panorama.classList.add('static'));

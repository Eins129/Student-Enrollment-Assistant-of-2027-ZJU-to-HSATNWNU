import {setupDialog} from './dialog.js';
import {unlitShore} from './lamps.js';
import {paintScene} from './paintings.js';

// 横幅与画卷共用原图坐标。其他作品在首次打开画卷时才加载。
const views = [
  {
    name:'湖畔晴光', url:'/art/shore.webp',
    alt:'蓝天白云下，紫金港月牙楼、小剧场和灿若星辰灯沿湖岸铺开，岸边的棕榈树倒映在湖中。',
    source:'https://www.zju.edu.cn/english/2023/1120/c19948a2828659/page.htm'
  },
  {
    name:'荷风入画', url:'/art/lotus.webp',
    alt:'阳光掠过弧形屋顶，湖面盛开着粉荷，柳枝下的长桥通往对岸。',
    source:'https://www.zju.edu.cn/english/visiting/list.psp'
  },
  {
    name:'书香浙里', url:'/art/library.webp',
    alt:'紫金港图书馆的柱廊与玻璃塔楼迎着斜阳，草地上树影斑驳。',
    source:'https://www.zju.edu.cn/2018/0312/c32764a1513468/pagem.htm'
  },
  {
    name:'启真暮色', url:'/art/qizhen.png',
    alt:'旧版封面中的想象景色，落日余晖下的钟楼和湖畔骑车的同学。'
  }
];
document.querySelector('.skyline').innerHTML = `<svg class="ink-lines" viewBox="0 0 1000 200" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M-10 126Q134 43 363 116T960 31"/>
  <path d="M-10 136Q133 52 363 121T960 44" opacity=".85"/>
  <path d="M-10 146Q133 61 363 126T960 57" opacity=".7"/>
  <path d="M-10 156Q132 70 363 131T960 70" opacity=".5"/>
  <path d="M-10 166Q132 79 363 136T960 83" opacity=".3"/>
</svg>`;
const open = document.createElement('button');
open.type = 'button';
open.className = 'open-scenes';
open.setAttribute('aria-haspopup', 'dialog');
open.setAttribute('aria-label', '校园画卷');
open.innerHTML = `<svg class="pen" viewBox="0 0 24 24" aria-hidden="true">
  <rect x="2" y="4" width="20" height="16" rx="4"/>
  <circle cx="15" cy="9" r="1.8"/><path d="m3 17 5-6 6 6 4-4 4 4"/>
</svg><span>校园画卷</span>`;
document.querySelector('.section-name').append(open);

const gallery = setupDialog(document.createElement('dialog'));
gallery.className = 'gallery';
gallery.setAttribute('aria-label', '校园画卷');
gallery.innerHTML = `
  <button class="dismiss" type="button" aria-label="关闭画卷" autofocus>×</button>
  <img alt="">
  <canvas class="scene-fx" aria-hidden="true"></canvas>
  <div class="caption">
    <button type="button" aria-label="上一幅">←</button>
    <div aria-live="polite" aria-atomic="true">
      <strong></strong><small><span></span><a target="_blank" rel="noopener noreferrer">实景参考 ↗</a></small>
    </div>
    <button type="button" aria-label="下一幅">→</button>
  </div>
  <div class="thumbnails" role="group" aria-label="选择画作"></div>`;
document.body.append(gallery);
const image = gallery.querySelector('img');
const source = gallery.querySelector('a');
const thumbnails = gallery.querySelector('.thumbnails');
const [close, previous, next] = gallery.querySelectorAll('button');
let current;
function show(index) {
  current = (index + views.length) % views.length;
  const view = views[current];
  image.alt = view.alt;
  if (image.getAttribute('src') !== view.url) {
    image.src = view.url;
    refresh();
  }
  gallery.querySelector('strong').textContent = view.name;
  gallery.querySelector('small span').textContent = view.source ? '校园插画' : '旧版封面 · 艺术想象';
  source.hidden = !view.source;
  if (view.source) source.href = view.source;
  else source.removeAttribute('href');
  [...thumbnails.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
}
open.addEventListener('click', () => {
  if (!thumbnails.childElementCount) {
    views.forEach((view, i) => {
      const choice = document.createElement('button');
      const preview = document.createElement('img');
      preview.src = view.url;
      preview.alt = '';
      choice.type = 'button';
      choice.append(preview, view.source ? view.name : '旧版封面');
      choice.addEventListener('click', () => show(i));
      thumbnails.append(choice);
    });
  }
  show(document.querySelector('.records') ? 2 : location.hash === '#ai' ? 1 : 0);
  gallery.showModal();
});
close.addEventListener('click', () => gallery.close());
previous.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));
gallery.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  if (thumbnails.contains(event.target) || (event.target === source && source.hidden)) thumbnails.children[current].focus();
});
gallery.addEventListener('click', event => {
  if (event.target === gallery) gallery.close();
});

// 页头和大画卷只需一个时钟。保留静态底图及其替代文本，动效不接收指针事件。
const sky=document.querySelector('.skyline');
const banner=document.createElement('canvas');
banner.className='scene-fx';
sky.append(banner);
const detail=gallery.querySelector('canvas');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const context=new Map([banner,detail].map(c=>[c,c.getContext('2d',{willReadFrequently:reduce.matches})]));
const cover=new Image();
let daylight;
const touch=matchMedia('(pointer: coarse)');
const search=document.querySelector('#ask');
let waitingForPage, photoOpen=false;
let visible=false, bannerIndex=-1, frameId=0, last=0, elapsed=0, target=null, scrollingUntil=0;

function draw(now) {
  frameId=0;
  if(!target)target=prepare();
  if(!target)return;
  const {ctx,canvas,index,width,height,zoom,x,y}=target;
  const large=canvas===detail;
  // 手指滚动期间把更多时间留给滚动合成，停止后自动恢复正常帧率。
  const interval=large ? 39 : now<scrollingUntil ? 96 : 48;
  if(!last || now-last>=interval) {
    if(last)elapsed+=Math.min(.1,(now-last)/1000);
    last=now;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(zoom,zoom);
    ctx.beginPath();
    ctx.rect(0,0,width,height);
    ctx.clip();
    if(index===0){
      if(!daylight)daylight=unlitShore(large?image:cover,(width,height)=>
        Object.assign(document.createElement('canvas'),{width,height}));
      ctx.drawImage(daylight.strip,daylight.x,daylight.y);
    }
    if(!reduce.matches)paintScene(ctx,{index,time:elapsed,width,height,gallery:large});
    ctx.restore();
  }
  if(reduce.matches)return;
  // 保留第一帧与路灯校正。整页转场由浏览器合成，这期间横幅不必反复绘制。
  const page=document.activeViewTransition;
  if(page && !large){
    if(waitingForPage!==page) {
      waitingForPage=page;
      page.finished.then(()=>{
        waitingForPage=null;
        refresh();
      });
    }
    return;
  }
  frameId=requestAnimationFrame(draw);
}

function refresh() {
  // 模式切换、图片就绪和尺寸变化可能同时到达，合并到下一帧测量一次。
  target=null;
  last=0;
  if(document.hidden || photoOpen || (!gallery.open && !visible)) {
    cancelAnimationFrame(frameId);
    frameId=0;
    return;
  }
  if(!frameId)frameId=requestAnimationFrame(draw);
}

function prepare() {
  const large=gallery.open;
  const canvas=large ? detail : banner;
  const ctx=context.get(canvas);
  if(!ctx)return;
  const index=large ? current : bannerIndex;
  const img=large ? image : cover;
  const width=img.naturalWidth, height=img.naturalHeight;
  const {clientWidth,clientHeight}=canvas;
  if(!img.complete || !width || !height || !clientWidth || !clientHeight) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    return;
  }
  // 只降低手机横幅透明动效的采样密度。静态原画与展开的画卷保留细节。
  const ratio=Math.min(devicePixelRatio||1,touch.matches && !large ? 1.5 : 2,1720/clientWidth);
  const w=Math.round(clientWidth*ratio), h=Math.round(clientHeight*ratio);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const fit=large ? Math.min : Math.max;
  const zoom=fit(canvas.width/width,canvas.height/height);
  const align=large ? .5 : parseFloat(getComputedStyle(sky).getPropertyValue('--scene-y'))/100;
  return {canvas,ctx,width,height,index,zoom,x:(canvas.width-width*zoom)/2,y:(canvas.height-height*zoom)*align};
}

function updateCover(){
  // 从 AI 入口进入时，先等表单模式就绪，避免先绘一遍湖景再换成荷塘。
  if(search && !search.dataset.mode && location.hash==='#ai')return;
  const index=search ? Number(search.dataset.mode==='ai') : 2;
  if(bannerIndex===index)return;
  if(bannerIndex!==-1)document.documentElement.classList.add('switched');
  bannerIndex=index;
  cover.src=views[index].url;
  refresh();
}
if(search)new MutationObserver(updateCover).observe(search,{attributes:true,attributeFilter:['data-mode']});
if(window.ResizeObserver){
  const resize=new ResizeObserver(refresh);
  resize.observe(banner);
  resize.observe(detail);
}else window.addEventListener('resize',refresh);
if(window.IntersectionObserver){
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(!gallery.open)refresh();
  }).observe(sky);
}else visible=true;

// 部分内核仅在 details 上派发 toggle。始终按查看器的实际开关状态锁定背景与刷新动效。
function viewerState(){
  photoOpen=!!document.querySelector('.photo-viewer[open]');
  document.documentElement.classList.toggle('viewing',gallery.open || photoOpen);
  refresh();
}
new MutationObserver(viewerState).observe(gallery,{attributes:true,attributeFilter:['open']});
window.addEventListener('photochange',viewerState);
for(const img of [image,cover])img.addEventListener('load',refresh);
window.addEventListener('scroll',()=>{
  if(touch.matches && visible && !gallery.open)scrollingUntil=performance.now()+110;
},{passive:true});
document.addEventListener('toggle',event=>{
  if(event.target.matches('.photo-viewer'))viewerState();
},true);
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pageshow',refresh);
for(const query of [reduce,touch]){
  if(query.addEventListener)query.addEventListener('change',refresh);
  else query.addListener(refresh);
}
updateCover();

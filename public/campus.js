const $ = selector => document.querySelector(selector);
const menu = $('.menubtn');
const nav = $('#site-links');

const root=document.documentElement;
const compact=matchMedia('(max-width:780px)');
const motion=matchMedia('(prefers-reduced-motion:no-preference)');
function onPreference(query, listener) {
  if (query.addEventListener) query.addEventListener('change',listener);
  else if (query.addListener) query.addListener(listener);
}

// 让浏览器负责跨页快照和历史栈。只有确实发生转场时才省略各标题自己的入场。
function entered(transition) {
  const activation=window.navigation && window.navigation.activation;
  const back=activation && activation.from && activation.entry &&
    activation.navigationType==='traverse' && activation.from.index>activation.entry.index;
  root.classList.toggle('returning',Boolean(back));
  // 入场时只取一次目的模式，快速切换问答不会重启整页转场。
  root.classList.toggle('enter-ai',location.pathname==='/ask' && location.hash==='#ai');
  if(transition)root.classList.add('from-campus');
}
entered(document.activeViewTransition);
window.addEventListener('pagereveal', event => entered(event.viewTransition));

// 部分触屏浏览器在抬手时才触发 :active。只提供按下反馈，点击和滚动仍由浏览器处理。
let pressed;
function releasePress() {
  if(pressed)pressed.classList.remove('touch-pressed');
  pressed = null;
}
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.pointerType === 'mouse') return;
  releasePress();
  pressed = event.target.closest('button:enabled,a[href],summary,.modes label,.thinking');
  if(pressed)pressed.classList.add('touch-pressed');
}, {passive:true});
for (const event of ['pointerup','pointercancel','blur','pagehide']) {
  window.addEventListener(event, releasePress, {passive:true});
}

// 地址栏伸缩、横屏和键盘弹起都会改变可用高度，菜单只在展开期间跟踪视口。
const viewport=window.visualViewport || window;
let layoutFrame=0;
function fitMenu(){
  layoutFrame=0;
  const bottom=window.visualViewport ? viewport.height+viewport.offsetTop : window.innerHeight;
  if(!nav.offsetParent)return;
  const available=bottom-nav.offsetParent.getBoundingClientRect().bottom-14;
  nav.style.setProperty('--menu-height',Math.max(64,Math.floor(available))+'px');
}
function resized(){
  if(!layoutFrame)layoutFrame=requestAnimationFrame(fitMenu);
}
function menuOpen(open) {
  if (nav.classList.contains('open') === open) return;
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '收起导航' : '打开导航');
  nav.classList.toggle('open', open);
  if(open){
    fitMenu();
    viewport.addEventListener('resize',resized);
  }else{
    viewport.removeEventListener('resize',resized);
    cancelAnimationFrame(layoutFrame);
    layoutFrame=0;
    nav.style.removeProperty('--menu-height');
  }
}
function markPage() {
  const path = location.pathname === '/ask' && location.hash === '#ai' ? '/ask#ai' : location.pathname;
  for (const link of nav.querySelectorAll('a')) {
    if (link.getAttribute('href') === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
menu.addEventListener('click', () => menuOpen(!nav.classList.contains('open')));
onPreference(compact,()=>menuOpen(false));
window.addEventListener('pagehide',()=>menuOpen(false));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menuOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menuOpen(false);
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-head')) menuOpen(false);
});
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (location.pathname === '/ask' && link.pathname === '/ask' && $('#ask[data-mode]')) {
    // 站内切换两种咨询方式，保留本轮对话。
    event.preventDefault();
    const mode = link.hash === '#ai' ? 'ai' : 'normal';
    $('input[name="mode"][value="' + mode + '"]').click();
    window.scrollTo(0, 0);
    if (nav.classList.contains('open')) menu.focus();
  }
});
for (const event of ['hashchange', 'modechange', 'pageshow']) window.addEventListener(event, markPage);
markPage();

const up=$('.up-link');
if(up){
  if(window.IntersectionObserver){
    new IntersectionObserver(([entry])=>{up.hidden=entry.isIntersecting;}).observe($('.mast'));
  }else{
    const mast=$('.mast');
    const update=()=>{up.hidden=mast.getBoundingClientRect().bottom>0;};
    update();
    window.addEventListener('scroll',update,{passive:true});
  }
  up.addEventListener('click',()=>{
    $('.campus-logo').focus({preventScroll:true});
    window.scrollTo(0,0);
  });
}

// 内页沿用各自数据接口的站点信息，首页只请求导航和页脚所需的字段。
export function applySite({allowAI,footer}) {
  nav.querySelector('[href="/ask#ai"]').hidden=allowAI===false;
  if(allowAI && $('#intro-focus'))$('#intro-focus').textContent='提供 AI 升学和备考咨询。';
  if(!footer)return;
  const info=document.createElement('div');
  info.className='filing';
  const items=[footer.owner,footer.contact].filter(Boolean);
  for(const [url,name] of [['https://beian.miit.gov.cn/',footer.icp],[footer.policeUrl,footer.police]]){
    if(!name || !url || !url.startsWith('https://')) continue;
    const link=document.createElement('a');
    link.href=url;
    link.textContent=name;
    items.push(link);
  }
  for(const item of items){
    if(info.hasChildNodes())info.append(' · ');
    info.append(item);
  }
  if(info.hasChildNodes())$('footer').append(info);
}
if ($('.landing')) {
  fetch('/api/site',{headers:{'X-Enrollment-Request':'1'},credentials:'same-origin',cache:'no-store'}).then(r=>r.ok ? r.json() : null).then(site=>{if(site)applySite(site);}).catch(()=>{});
}

// 画卷等新图片到达再移动。背景图、描绘细节的画布和图说一起转场，控件保持原位。
if(root.classList.contains('inside') && Element.prototype.animate){
  let previous=-1;
  let slides=[];
  function stopSlides(){
    for(const slide of slides)slide.cancel();
    slides=[];
  }
  onPreference(motion,stopSlides);
  document.addEventListener('close',event=>{
    // 同一张图再次打开时不会触发 load，保留它的索引以便继续翻页。
    if(event.target.classList.contains('gallery'))stopSlides();
  },true);
  document.addEventListener('load',event=>{
    const image=event.target;
    if(!image.matches || !image.matches('.gallery[open] > img'))return;
    const gallery=image.parentElement;
    const tabs=Array.from(gallery.querySelectorAll('.thumbnails button'));
    const index=tabs.findIndex(tab=>tab.getAttribute('aria-pressed')==='true');
    const from=previous;
    previous=index;
    stopSlides();
    if(!motion.matches || from<0 || index===from)return;
    const step=(index-from+tabs.length)%tabs.length;
    const dx=step===tabs.length-1 || (step>1 && index<from) ? '-2%' : '2%';
    const frames=[{opacity:.52,transform:'translateX('+dx+') scale(1.04)'},{opacity:1,transform:'none'}];
    for(const layer of gallery.querySelectorAll('.gallery > img,.gallery > canvas')){
      slides.push(layer.animate(frames,{duration:300,easing:'cubic-bezier(.19,.75,.27,1)'}));
    }
    slides.push(gallery.querySelector('.caption > div').animate(
      [{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'}));
  },true);
}

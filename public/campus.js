const $ = selector => document.querySelector(selector);
const menu = $('.menubtn');
const nav = $('#site-links');

// 页面恢复和模块加载的先后顺序因浏览器而异。只对实际发生的跨页过渡省去重复入场。
function entered(transition) {
  if (transition) document.documentElement.classList.add('from-campus');
}
entered(document.activeViewTransition);
window.addEventListener('pagereveal', event => entered(event.viewTransition));

// 部分触屏浏览器在抬手时才触发 :active。只提供按下反馈，点击和滚动仍由浏览器处理。
let pressed;
function releasePress() {
  pressed?.classList.remove('touch-pressed');
  pressed = null;
}
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.pointerType === 'mouse') return;
  releasePress();
  pressed = event.target.closest('button:enabled,a[href],summary,.modes label,.thinking');
  pressed?.classList.add('touch-pressed');
}, {passive:true});
for (const event of ['pointerup','pointercancel','blur','pagehide']) {
  window.addEventListener(event, releasePress, {passive:true});
}

function menuOpen(open) {
  if (nav.classList.contains('open') === open) return;
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '收起导航' : '打开导航');
  nav.classList.toggle('open', open);
}
function markPage() {
  const path = location.pathname === '/ask' && location.hash === '#ai' ? '/ask#ai' : location.pathname;
  for (const link of nav.querySelectorAll('a')) {
    if (link.getAttribute('href') === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
menu.addEventListener('click', () => menuOpen(!nav.classList.contains('open')));
matchMedia('(max-width:780px)').addEventListener('change', () => menuOpen(false));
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
  if (location.pathname === '/ask' && link.pathname === '/ask') {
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
  new IntersectionObserver(([entry])=>{up.hidden=entry.isIntersecting;}).observe($('.mast'));
  up.addEventListener('click',()=>{
    $('.campus-logo').focus({preventScroll:true});
    window.scrollTo(0,0);
  });
}

if ($('.landing')) {
  // 公开模式沿用问答页的主办与备案信息。演示页无需读取整份题库。
  if ($('#demo').hidden) {
    fetch('/api/faq').then(r=>r.json()).then(({footer})=>{
      if (!footer) return;
      const info=document.createElement('div');
      info.className='filing';
      info.append(footer.owner+' · '+footer.contact+' · ');
      for(const [url,name] of [['https://beian.miit.gov.cn/',footer.icp],[footer.policeUrl,footer.police]]){
        if(!name || !url?.startsWith('https://')) continue;
        const a=document.createElement('a');
        a.href=url;
        a.textContent=name;
        info.append(a,' ');
      }
      $('.welcome-base').append(info);
    }).catch(()=>{});
  }
}

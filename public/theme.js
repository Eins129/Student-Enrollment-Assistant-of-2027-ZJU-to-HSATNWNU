// 首次绘制之前确定主题，避免先显示另一种天色。
(() => {
  const root = document.documentElement;
  // 所有页面在解析样式前同步确定主题，直接打开 AI 问答时也沿用荷塘色。
  if (!root.classList.contains('landing')) {
    if(root.classList.contains('home') && location.hash==='#ai')root.classList.add('enter-ai','ai-mode');
    function tint() {
      document.querySelector('meta[name=theme-color]').content =
        root.classList.contains('home') && location.hash === '#ai' ? '#063640' : '#04234e';
    }
    tint();
    window.addEventListener('hashchange',tint);
    window.addEventListener('modechange',tint);
    return;
  }
  const key = 'zju.lake.cycle.1';
  const period = 150000; // 一圈 150 秒，切换页面后仍在同一条时间线上。
  const duration = 3600;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = h => ((h % 24) + 24) % 24;
  const beijing = ms => wrap(ms / 3600000 + 8);
  const dark = h => h < 6 || h >= 18;
  let epoch = Date.now(), anchor = beijing(epoch);
  let transition = null;
  let control;

  function read() {
    try {
      const s = JSON.parse(sessionStorage.getItem(key));
      if (s && Number.isFinite(s.epoch) && Number.isFinite(s.anchor) && Date.now()-s.epoch < 3600000) {
        epoch = s.epoch;
        anchor = s.anchor;
      }
    } catch {}
  }
  function save() {
    try { sessionStorage.setItem(key,JSON.stringify({epoch,anchor})); } catch {}
  }
  // 只在手动切换时放慢晨昏。每个半天在日出或日落附近多分配一段时间，
  // 然后反求时刻。正向、途中反转及跨过午夜时沿用同一条连续曲线。
  function exposure(h) {
    const n=Math.floor(h/12);
    const k=Math.max(0,Math.min(1,(h-12*n-3.75)/4.5));
    return h+5.5*(n+k*k*(3-2*k));
  }
  function interpolate(from,to,u) {
    if(u<=0)return from;
    if(u>=1)return to;
    const aim=exposure(from)+(exposure(to)-exposure(from))*u*u*(3-2*u);
    let lo=Math.min(from,to),hi=Math.max(from,to);
    for(let i=0;i<27;i++) {
      const m=(lo+hi)*.5;
      if(exposure(m)<aim)lo=m;else hi=m;
    }
    return (lo+hi)*.5;
  }
  function phase(now,still=reduce.matches) {
    if (transition && now < epoch) {
      const u = Math.max(0, 1 - (epoch-now)/duration);
      return wrap(interpolate(transition.from,anchor,u));
    }
    transition = null;
    return wrap(anchor + (still ? 0 : Math.max(0,now-epoch)*24/period));
  }
  function sample(now) {
    const hour = phase(now);
    const night = dark(hour);
    const scene = night ? 'night' : 'day';
    if (scene !== root.dataset.scene) {
      root.dataset.scene = scene;
      document.querySelector('meta[name=theme-color]').content = night ? '#071b43' : '#d4f0ff';
    }
    const checked = transition ? dark(wrap(anchor)) : night;
    if (control && (!control.title || control.getAttribute('aria-checked') !== String(checked))) {
      control.setAttribute('aria-checked',String(checked));
      control.title = checked ? '切换至日景' : '切换至夜景';
    }
    return hour;
  }
  function toggle() {
    const now = Date.now();
    const from = phase(now);
    const target = control.getAttribute('aria-checked') === 'true' ? 10 : 22;
    // 正常点按顺着时钟经过日落或日出，途中反向点按则从当前光照平顺返回。
    anchor = transition ? target + 24*Math.round((from-target)/24) : target + (target < from ? 24 : 0);
    const immediate=reduce.matches || root.classList.contains('still-campus');
    epoch = now + (immediate ? 0 : duration);
    transition = immediate ? null : {from};
    save();
    sample(now);
    window.dispatchEvent(new Event('lakechange'));
  }
  read();
  save();
  sample(Date.now());
  window.campusTime = {sample};
  function motionChanged(){
    const now=Date.now();
    // 系统运行中切换减动时冻结当前光照。若正在手动切换，直接抵达所选时段。
    anchor=transition ? wrap(anchor) : phase(now,!reduce.matches);
    transition=null;
    epoch=now;
    save();
    sample(now);
  }
  if(reduce.addEventListener)reduce.addEventListener('change',motionChanged);
  else if(reduce.addListener)reduce.addListener(motionChanged);
  document.addEventListener('DOMContentLoaded', () => {
    control = document.querySelector('.day-switch');
    control.addEventListener('click',toggle);
    sample(Date.now());
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) { read(); transition = null; sample(Date.now()); }
  });
})();

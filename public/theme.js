// 首次绘制前确定日夜。北京时间 6 时和 18 时分别对应前一天 UTC 22 时和当天 UTC 10 时。
(() => {
  const root = document.documentElement;
  // 所有页面在解析样式前同步确定主题，直接打开 AI 问答时也沿用荷塘色。
  if (!root.classList.contains('landing')) {
    function tint() {
      document.querySelector('meta[name=theme-color]').content =
        root.classList.contains('home') && location.hash === '#ai' ? '#063640' : '#04234e';
    }
    tint();
    window.addEventListener('hashchange',tint);
    window.addEventListener('modechange',tint);
    return;
  }
  const key = 'zju.lake.override';
  const hour = 3600000;
  const halfDay = 12*hour;
  // 临时选择只在当前半天内有效。跨过下一个日夜分界就重新跟随校区时间。
  const interval = () => Math.floor((Date.now()+2*hour)/halfDay);
  let manual;
  function readChoice() {
    try { manual = JSON.parse(localStorage.getItem(key)); } catch {}
  }
  function update() {
    const slot = interval();
    const night = manual?.slot === slot ? manual.night === true : slot % 2 === 1;
    root.dataset.scene = night ? 'night' : 'day';
    document.querySelector('meta[name=theme-color]').content = night ? '#061e4d' : '#e4f3fc';
    const toggle = document.querySelector('.day-switch');
    if (toggle) {
      toggle.setAttribute('aria-checked',String(night));
      toggle.title = night ? '切换至日景' : '切换至夜景';
    }
  }
  readChoice();
  document.addEventListener('DOMContentLoaded', () => {
    update();
    document.querySelector('.day-switch').addEventListener('click', () => {
      manual = {slot:interval(), night:root.dataset.scene !== 'night'};
      try { localStorage.setItem(key,JSON.stringify(manual)); } catch {}
      update();
    });
  });
  function tick() {
    update();
    setTimeout(tick,halfDay - (Date.now()+2*hour) % halfDay);
  }
  tick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  window.addEventListener('pageshow', () => { readChoice(); update(); });
  window.addEventListener('storage', e => { if (e.key === key) { readChoice(); update(); } });
})();

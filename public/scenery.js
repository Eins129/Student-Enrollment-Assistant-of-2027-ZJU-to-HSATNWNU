// 横幅只裁切实景插画。打开画卷后才加载其他作品与旧版封面。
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

const gallery = document.createElement('dialog');
gallery.className = 'gallery';
gallery.setAttribute('aria-label', '校园画卷');
gallery.innerHTML = `
  <button class="dismiss" type="button" aria-label="关闭画卷" autofocus>×</button>
  <img alt="">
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
  image.src = view.url;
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

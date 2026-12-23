const $ = selector => document.querySelector(selector);
const menu = $('.menubtn');
const nav = $('#site-links');

function menuOpen(open) {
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

// 参照紫金港小剧场旁的星辰灯。将交错的球面网架投影到画布上，先画背面，
// 再画贯穿球体的锥形主杆、上下承圈和正面网架。两张画布共用同一组节点。
function drawLamp() {
  const {width, height} = $('#frame').getBoundingClientRect();
  if (!width || !height) return;
  const dpr=Math.min(devicePixelRatio || 1,3);
  const scale=Math.min(width/390,height/763);
  const top=276, end=height/scale-top;
  const cx=width/scale/2;
  function layer(id){
    const canvas=$(id);
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    const ctx=canvas.getContext('2d');
    ctx.scale(scale*dpr,scale*dpr);
    ctx.translate(cx,top);
    return ctx;
  }
  const frame=layer('#frame'), light=layer('#light');
  function dot(ctx,x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function halo(x,y,r,intensity) {
    const paint=light.createRadialGradient(x,y,0,x,y,r);
    paint.addColorStop(0,'rgba(255,255,248,'+intensity+')');
    paint.addColorStop(.28,'rgba(255,242,210,'+intensity*.6+')');
    paint.addColorStop(1,'rgba(218,241,255,0)');
    dot(light,x,y,r,paint);
  }
  function line(ctx,a,b,w,color){
    ctx.strokeStyle=color;
    ctx.lineWidth=w;
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.lineTo(b.x,b.y);
    ctx.stroke();
  }

  const nodes=[], edges=[];
  const counts=[9,14,19,23,25,25,23,19,14,9];
  // 略仰视的视角。相邻纬圈错开，将每个节点连接到下一圈最近的两个节点。
  let previous=[];
  counts.forEach((count,i)=>{
    const lat=(i-4.5)*.272;
    const row=[];
    for(let j=0;j<count;j++){
      const a=(j+(i%2)*.5)*2*Math.PI/count+.17;
      const radius=96*Math.cos(lat);
      const z=radius*Math.cos(a), y=96*Math.sin(lat);
      const p={x:radius*Math.sin(a),y:y*.952+z*.306,z:z*.952-y*.306};
      const bulb={x:p.x*1.065,y:p.y*1.065,z:p.z};
      nodes.push({p,bulb});
      row.push(p);
    }
    row.forEach((p,j)=>{
      edges.push([p,row[(j+1)%count]]);
      if(!previous.length)return;
      const distance=q=>(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2;
      const adjacent=previous.slice().sort((a,b)=>distance(a)-distance(b));
      edges.push([p,adjacent[0]],[p,adjacent[1]]);
    });
    previous=row;
  });
  function lattice(front){
    for(const [a,b] of edges){
      if((a.z+b.z>=0)!==front)continue;
      line(frame,a,b,front?1.52:1.1,front?'#8e9db1':'#506984');
      line(light,a,b,front?1.44:1.1,front?'#fffbeaeb':'#d7e7ff80');
    }
    for(const {p,bulb} of nodes){
      if((p.z>=0)!==front)continue;
      const {x,y,z}=bulb;
      const r=4.15+z*.006;
      line(frame,p,bulb,r*.98,'#516580');
      dot(frame,x,y,r+.55,'#314c65');
      dot(frame,x-.35,y-.55,r,'#b1becb');
      line(light,p,bulb,r*.85,'#e1e0d7');
      halo(x,y,front?13:10,front ? .8 : .39);
      dot(light,x,y,r+.25,front?'#fffef2':'#e6efff');
    }
  }
  function mast(ctx,lit){
    // 上方尖杆连续收分。灯光沿竖杆向上下衰减，熄灯后仍可见背光轮廓。
    const shaft=ctx.createLinearGradient(0,-272,0,end);
    const colors=lit?['#718db0','#f3f2e1','#b3bdc4','#fffff5','#9ea9b0','#495d76','#1a3150']
      :['#4b6894','#acbacc','#8b9db0','#72869b','#61798e','#475d73','#1a3150'];
    [0,164,264,373,481,606,end+272].forEach((y,i)=>shaft.addColorStop(y/(end+272),colors[i]));
    ctx.beginPath();
    ctx.moveTo(-.65,-272);ctx.lineTo(.65,-272);
    ctx.lineTo(9,-95);ctx.lineTo(15,90);ctx.lineTo(22,end);
    ctx.lineTo(-22,end);ctx.lineTo(-15,90);ctx.lineTo(-9,-95);
    ctx.closePath();
    ctx.fillStyle=shaft;
    ctx.fill();
    ctx.save();ctx.clip();
    const sheen=ctx.createLinearGradient(-22,0,25,0);
    sheen.addColorStop(0,'#0a1b3e6e');
    sheen.addColorStop(.42,'#ffffff12');
    sheen.addColorStop(.91,'#ffe6c136');
    sheen.addColorStop(1,'#fff2c7b0');
    ctx.fillStyle=sheen;
    ctx.fillRect(-26,-272,52,end+272);
    ctx.restore();
    for(const y of [-91,91]){
      for(const [offset,width,color] of [[0,28,'#405371'],[-3,28,lit?'#c8c8b8':'#939fb2'],[2,20,lit?'#666962':'#344761']]){
        ctx.fillStyle=color;ctx.beginPath();
        ctx.ellipse(0,y+offset,width,width*.24,0,0,Math.PI*2);
        ctx.fill();
      }
    }
  }
  halo(0,0,194,.28);
  lattice(false);
  mast(frame,false);
  mast(light,true);
  lattice(true);
  for(const i of [23,60,80,122,157]){
    const {x,y}=nodes[i].bulb;
    for(const [dx,dy] of [[0,13],[10,0]])line(light,{x:x-dx,y:y-dy},{x:x+dx,y:y+dy},1.45,'#fffff4ba');
    halo(x,y,20,.43);
  }
}

if ($('.landing')) {
  const toggle=$('.lamp-control');
  toggle.addEventListener('click',()=>{
    $('#light').getAnimations().forEach(effect=>effect.cancel());
    const lit = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed',String(lit));
    toggle.title=lit?'熄灭灿若星辰灯':'点亮灿若星辰灯';
    $('.lantern').classList.toggle('dark',!lit);
  });
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    $('#light').animate([{opacity:0},{opacity:1}],{delay:250,duration:820,easing:'ease-out',fill:'backwards'});
  }
  new ResizeObserver(drawLamp).observe($('.lantern'));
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

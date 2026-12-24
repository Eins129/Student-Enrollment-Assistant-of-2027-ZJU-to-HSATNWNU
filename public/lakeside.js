const $ = selector => document.querySelector(selector);
const root = document.documentElement;
// 光点和叶片在独立的透明层上绘制，不采样、拉伸或移动照片。
const canvas = $('#breeze');
const context = canvas.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let frame, previousTime, elapsed = 0;
let width, height, scene;

function measure() {
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  const scale = Math.min(1.5, devicePixelRatio, 1920 / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale,0,0,scale,0,0);
  const night = root.dataset.scene === 'night';
  const view = $(night ? '.evening' : '.morning').getBoundingClientRect();
  scene = {night, w:view.width, h:view.height, x:view.left-rect.left, y:view.top-rect.top};
}

const waves = Array.from({length:150}, () => ({
  x:Math.random(), y:Math.random(), phase:Math.random()*6.28, rate:.7+Math.random()*1.4
}));
const leaves = Array.from({length:11}, (_,i) => ({
  start:.54+Math.random()*.53, phase:i/11, time:10+Math.random()*10, size:5+Math.random()*7
}));

// 两个机位水线、荷叶覆盖的区域不同。波纹越近，弧度和间距越大。
function water(t) {
  const {night,x,y,w,h} = scene;
  const ctx = context;
  ctx.save();
  ctx.translate(x,y);
  ctx.lineCap = 'round';
  for (const a of waves) {
    const phase = a.phase+t*a.rate;
    const u = night ? .23+a.x*.68 : .06+a.x*.50;
    const shore = night ? .707 : .58;
    const depth = night ? .104 : Math.max(.033,.23-.36*u);
    const v = shore+depth*a.y;
    const cx = w*u+3*Math.cos(phase);
    const cy = h*v+Math.sin(phase);
    const length = Math.min(22,w*.016)*(.35+.65*a.y)*(.58+.36*Math.sin(phase));
    ctx.globalAlpha = (.26+.24*Math.cos(phase))*(night ? .88 : .76);
    ctx.lineWidth = .65+a.y*.75;
    ctx.strokeStyle = night ? (Math.abs(u-.345)<.024 ? '#ffe2a2' : '#c8ddff') : '#fffde3';
    ctx.beginPath();
    ctx.moveTo(cx-length,cy);
    ctx.quadraticCurveTo(cx,cy+1.7*Math.sin(phase),cx+length,cy);
    ctx.stroke();
  }
  ctx.restore();
}

// 涟漪以画面中的水线为基准，按透视方向压缩纵轴，避免延伸到荷叶和岸上。
function ripples(t) {
  const {night,x,y,w,h}=scene;
  const ctx=context;
  const patches = night ? [[.345,.756],[.615,.738],[.468,.798]] : [[.256,.692],[.456,.609],[.365,.633]];
  ctx.save();
  ctx.translate(x,y);
  ctx.lineWidth=.95;
  for (const [i,[u,v]] of patches.entries()) {
    const age=(t*.22+i*.36)%1;
    const radius=(night ? .049 : .032)*w;
    for (let n=0;n<3;n++) {
      const p=age-n*.135;
      if (p<=0) continue;
      ctx.globalAlpha=Math.sin(p*Math.PI)*.56*(1-n*.16);
      ctx.strokeStyle=night ? '#ffebc4' : '#f5fff8';
      ctx.beginPath();
      ctx.ellipse(u*w,v*h,radius*p,radius*p*.162,0,0,2*Math.PI);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// 湖岸步道上的行人随照片一起缩放。髋、膝、肩反相摆动，脚落地时保持水平。
function promenade(t) {
  const {night,x,y,w,h}=scene;
  const ctx=context;
  const [start,end,level]=night ? [.232,.454,.667] : [.513,.784,.543];
  for (const [i,offset] of [.17,.17,.74,.43].entries()) {
    const sign=i===2 ? -1 : 1;
    const size=h*(night ? .021 : .012)*(i===1 ? .94 : 1);
    const pace=i<2 ? .85 : i===2 ? .76 : .93;
    const p=(offset+t*pace*h*(night ? .020 : .012)/((end-start)*w))%1;
    const u=sign>0 ? start+(end-start)*p : end-(end-start)*p;
    const phase=t*pace*6.6+offset*7+i;
    const stride=Math.sin(phase);
    const hip=-.49+.035*Math.abs(stride);
    ctx.save();
    ctx.translate(x+u*w-(i===1 ? size*.83 : 0),y+level*h);
    ctx.scale(sign*size,size);
    ctx.globalAlpha=.92*Math.min(1,p*20,(1-p)*20);
    ctx.lineCap='round';
    function stroke(points,color,thickness) {
      ctx.strokeStyle=color;
      ctx.lineWidth=thickness;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
      ctx.stroke();
    }
    const ink=night ? '#101c30' : '#242f45';
    const coat=['#ffebbc','#bc6331','#e2eef1','#89afc4'][i];
    for (const side of [-1,1]) {
      const swing=side*stride, lift=.11*Math.max(0,side*Math.cos(phase));
      stroke([[0,hip],[.11*swing+lift*.6,-.245-lift*.56],[.224*swing,-.033-lift],[.224*swing+.05,-.033-lift]],ink,.083);
    }
    stroke([[.04,hip-.27],[0,hip]],coat,.21);
    stroke([[.02,hip-.265],[-.13*stride,hip-.12],[.07-.2*stride,hip+.015]],ink,.072);
    ctx.fillStyle=ink;
    ctx.beginPath();
    ctx.arc(.045,hip-.424,.096,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
}

function rays(t) {
  const ctx=context;
  ctx.save();
  ctx.translate(width*.89,0);
  ctx.rotate(.49+.045*Math.sin(t*.3));
  const range=height*.63;
  const fill=ctx.createLinearGradient(0,0,0,range);
  fill.addColorStop(0,'#fffcdc');
  fill.addColorStop(1,'#fffcdc00');
  ctx.fillStyle=fill;
  for (let i=0;i<4;i++) {
    ctx.rotate(.075);
    ctx.globalAlpha=.095+.06*Math.cos(t*.63+i);
    ctx.beginPath();
    ctx.moveTo(-6,0);
    ctx.lineTo(2,0);
    ctx.lineTo(13+i*7,range);
    ctx.lineTo(-18,range);
    ctx.fill();
  }
  ctx.restore();
}

function drift(t) {
  const ctx = context;
  if (!scene.night) rays(t);
  else {
    ctx.save();
    ctx.fillStyle='#fff4d5';
    const sky = Math.max(0,scene.y + scene.h*.31);
    for (let i=0;i<56;i++) {
      const point=waves[i];
      ctx.globalAlpha=.44+.34*Math.sin(t*point.rate+point.phase);
      const size=.55+1.35*(i%5)/4;
      ctx.beginPath();
      ctx.arc(point.x*width,sky*point.y,size/2,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const item of leaves) {
    const p = (item.phase+t/item.time)%1;
    const angle = item.phase*29+t*1.52;
    const x = width*(item.start-.17*p)+Math.sin(angle)*34;
    const y = height*(p*.99-.03)+Math.cos(angle*2)*5;
    const size = item.size*(width<600 ? .58 : .78);
    ctx.save();
    ctx.translate(x,y);
    ctx.globalAlpha=Math.min(1,p*10,(1-p)*7)*.78;
    if (scene.night) {
      const r=1.25+.5*Math.sin(angle*1.6);
      ctx.fillStyle='#ffeca7';
      ctx.shadowColor='#ffc35c';
      ctx.shadowBlur=9;
      ctx.beginPath();
      ctx.arc(0,0,r,0,Math.PI*2);
      ctx.fill();
    } else {
      ctx.rotate(angle+.4*Math.cos(angle));
      ctx.scale(size,size*(.63+.36*Math.sin(2*angle)));
      ctx.fillStyle=item.size>8 ? '#699649' : '#bfab47';
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.bezierCurveTo(-.45,-.65,.35,-.64,1,.08);
      ctx.quadraticCurveTo(.22,.86,-1,0);
      ctx.fill();
      ctx.strokeStyle='#ffedab';
      ctx.lineWidth=.075;
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.quadraticCurveTo(0,.14,.72,0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function animate(now) {
  frame = requestAnimationFrame(animate);
  if (now-previousTime < 1000/30) return;
  elapsed += Math.min(80,now-previousTime)/1000;
  previousTime = now;
  context.clearRect(0,0,width,height);
  water(elapsed);
  ripples(elapsed);
  promenade(elapsed);
  drift(elapsed);
}
function playback() {
  cancelAnimationFrame(frame);
  if (reduce.matches || document.hidden) {
    context.clearRect(0,0,width,height);
    return;
  }
  previousTime=performance.now();
  frame=requestAnimationFrame(animate);
}
reduce.addEventListener('change',playback);
new MutationObserver(measure).observe(root,{attributes:true,attributeFilter:['data-scene']});
const resize = new ResizeObserver(measure);
for (const layer of [canvas,$('.morning'),$('.evening')]) resize.observe(layer);
document.addEventListener('visibilitychange',playback);
measure();
playback();

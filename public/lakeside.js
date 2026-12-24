import {sky,lighting,egrets,glow,seed,smooth} from './sky.js';
import {materials,campus} from './shoreline.js';
import {reflect} from './water.js';
import {drawLotus} from './lotus.js';

const canvas = document.querySelector('#lake');
const ctx = canvas.getContext('2d',{alpha:false,willReadFrequently:true});
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width:780px),(max-aspect-ratio:11/10)');
const art = new Image();
art.src = '/art/shore.webp';
const random = seed(1937);
const motes = Array.from({length:38},()=>[random(),random(),random(),random()*6.28]);

// 岸边的萤火与随风翻转的叶片。不穿过标题和主按钮。
function nearBank(c,e) {
  const {width:w,height:h,horizon,time:t,wind,lights,day,mobile}=e;
  c.save();
  for(const [x,y,r,a] of motes) {
    if(lights>0) {
      const pulse=(.5+.5*Math.sin(a+t*(1.3+r)))**3;
      const u=w*(x>.34 ? .76+.24*y : x*.7)+Math.sin(t*.57+a)*14;
      const v=horizon+(h-horizon)*(.17+.63*r)+Math.cos(t*.88+y*14)*13;
      c.globalAlpha=lights*pulse*.92;
      glow(c,u,v,3+5*x,[[0,'#ffffa9'],[.2,'#faff8860'],[1,'#fff76800']]);
      c.fillStyle='#ffffbf';
      c.beginPath();c.arc(u,v,.62+.96*r,0,Math.PI*2);c.fill();
    }
    if(day<.05 || x>.26 || mobile && x>.15)continue;
    const p=(t*(.054+r*.036)+y)%1;
    const bend=Math.sin(a+t*1.25);
    const u=w*(.81+y*.42-.26*p)+22*bend*wind;
    const v=horizon*((mobile?.59:.05)+p*(mobile?.54:1.06))+Math.sin(a+t*2)*6;
    c.save();
    c.globalAlpha=day*Math.sin(p*Math.PI)*.9;
    c.translate(u,v);
    c.rotate(a+t*.93+bend*.77);
    const len=(mobile?4:7)*(r+.65);
    c.scale(len,(.18+.73*Math.cos(t*1.72+a))*len);
    c.fillStyle=r>.58?'#e7b33a':'#88a548';
    c.beginPath();c.moveTo(0,.48);c.quadraticCurveTo(.12,-.18,-1,-.58);
    c.bezierCurveTo(-.73,-1.02,-.32,-1.14,.02,-.83);
    c.bezierCurveTo(.26,-1,.72,-1.06,1,-.56);
    c.quadraticCurveTo(.09,-.08,0,.48);c.fill();
    c.strokeStyle='#68562c';c.lineWidth=.075;
    c.beginPath();c.moveTo(.1,1);c.quadraticCurveTo(0,.84,0,.35);c.stroke();
    c.restore();
  }
  c.restore();
}

async function start() {
  await art.decode();
  const scene=materials(art);
  let next=0,last=-Infinity,frame,mist;
  const panorama=canvas.parentElement;
  function size() {
    const {width,height}=canvas.getBoundingClientRect();
    if(!width || !height)return;
    const mobile=narrow.matches;
    const dpr=Math.min(devicePixelRatio||1,2,2048/width,1470/height);
    if(canvas.width!==Math.round(width*dpr))canvas.width=Math.round(width*dpr);
    if(canvas.height!==Math.round(height*dpr))canvas.height=Math.round(height*dpr);
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    const scale=mobile ? Math.min(width/1060,height/1430) : Math.min(width/1672,height/765);
    const buttons=document.querySelector('.welcome-links');
    const links=buttons.offsetTop+buttons.offsetHeight;
    const horizon=Math.round(mobile ? Math.min(height*.81,Math.max(height*.745,links+251*scale+10)) : height*.641);
    const skyline=Math.min(horizon*.86,links+.045*width+12);
    if(frame && width===frame.width && height===frame.height && skyline===frame.skyline &&
       dpr===frame.dpr && mobile===frame.mobile) return;
    frame={width,height,mobile,scale,horizon,skyline,dpr};
    redraw();
  }
  function draw(now) {
    next=0;
    if(document.hidden||!frame)return;
    const still=motion.matches;
    if(now-last>=31 || still) {
      last=now;
      const time=still ? 0 : now/1000;
      const e={...frame,still,time,phase:window.campusTime.sample(Date.now()),
        wind:.9+.17*Math.sin(time*.65)+.09*Math.sin(time*1.7)};
      lighting(e);
      // 文案背后的雾色与天光同相变化，快速反转也从当前亮度接续。
      const level=smooth(-.116,.116,e.altitude).toFixed(3);
      if(level!==mist) {
        panorama.style.setProperty('--daylight',level);
        mist=level;
      }
      sky(ctx,e);
      egrets(ctx,e);
      campus(ctx,e,scene);
      reflect(ctx,e);
      drawLotus(ctx,e);
      nearBank(ctx,e);
      canvas.classList.add('ready');
    }
    if(!still)next=requestAnimationFrame(draw);
  }
  function redraw() {
    cancelAnimationFrame(next);
    last=-Infinity;
    if(!document.hidden)next=requestAnimationFrame(draw);
  }
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  observer.observe(document.querySelector('.welcome-copy'));
  narrow.addEventListener('change',size);
  motion.addEventListener('change',redraw);
  document.addEventListener('visibilitychange',redraw);
  window.addEventListener('lakechange',redraw);
  window.addEventListener('pageshow',redraw);
  document.fonts.ready.then(size);
  size();
}
if(ctx) start().catch(()=>canvas.classList.remove('ready'));

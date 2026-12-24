import {sky,lighting,egrets,glow,seed,smooth} from './sky.js';
import {materials,campus} from './shoreline.js';
import {reflect} from './water.js';
import {drawLotus} from './lotus.js';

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

// 主线程与后台线程共用同一套绘图逻辑。所有图层在同一个时刻取样。
export function createLake(art){
  const scene=materials(art);
  return (ctx,e)=>{
    const {width,height,dpr,time}=e;
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(ctx.canvas.width!==w)ctx.canvas.width=w;
    if(ctx.canvas.height!==h)ctx.canvas.height=h;
    ctx.setTransform(w/width,0,0,h/height,0,0);
    e.wind=.9+.17*Math.sin(time*.65)+.09*Math.sin(time*1.7);
    lighting(e);
    sky(ctx,e);
    egrets(ctx,e);
    campus(ctx,e,scene);
    reflect(ctx,e);
    drawLotus(ctx,e);
    nearBank(ctx,e);
    return smooth(-.116,.116,e.altitude).toFixed(3);
  };
}

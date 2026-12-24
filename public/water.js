import {mix,smooth} from './sky.js';

// 水面只取当帧天空与校园的辐照颜色。各波列的相位、法线及深度随时间推进，
// 建筑、窗灯、行人与日月的反射都在同一块水面上实时计算。
const field=document.createElement('canvas'), lake=document.createElement('canvas');
const sample=field.getContext('2d',{willReadFrequently:true,alpha:false});
const output=lake.getContext('2d',{alpha:false});
const sin=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
const wave=v=>sin[(v*651.89865)&4095];
let buffer;
export function reflect(ctx,env) {
  const {width,height,horizon,time:t,day,warm,wind,sun,moon,scale,lights}=env;
  const depth=height-horizon;
  const w=Math.min(Math.ceil(width),920), h=Math.min(Math.ceil(depth),226);
  if (!buffer || w!==lake.width || h!==lake.height) {
    field.width=lake.width=w;
    field.height=lake.height=h;
    buffer=output.createImageData(w,h);
  }
  const camera=ctx.canvas;
  const a=camera.height/height;
  const extent=Math.min(depth*1.13,horizon);
  sample.drawImage(camera,0,(horizon-extent)*a,camera.width,extent*a,0,0,w,h);
  const source=sample.getImageData(0,0,w,h).data;
  const data=buffer.data;
  const distance=1/w;
  const tint=mix(mix([4,38,79],[32,155,176],day),[114,88,120],warm*.78);
  const lamp=(width-701*scale)/width;
  const sunX=sun.x/width, moonX=moon.x/width;
  const sunGlow=smooth(-.16,.07,env.altitude);
  const moonGlow=smooth(.08,-.26,env.altitude);
  const ripple=.79+wind*.4;
  // 对远处短波作透视压缩，近处宽波保留掠射光。
  for(let y=0,k=0;y<h;y++) {
    const d=(y+.5)/h;
    const z=1/(d+.33);
    const v=1-d;
    const fresnel=.91-.48*d;
    const amount=(1.4+17*d)*ripple*h/226;
    const phase=wave(z*52-t*1.9)+.38*wave(z*91+t*1.1);
    const b=z*135+t*2.3;
    const c=z*48-t*1.6;
    const diagonal=z*316-t*3.45;
    for(let x=0;x<w;x++,k+=4) {
      const u=x*distance;
      const cross=wave(u*87-z*77+t*2.04+wave(t*.88-u*52));
      const short=wave(diagonal+u*185+phase*3+wave(u*108+t)+cross);
      const long=wave(u*47+c+wave(u*22+phase));
      const chop=wave(u*102+b+long*1.8);
      const slope=.44*phase+.49*chop+.44*long+.38*short+.35*cross;
      const sx=Math.min(w-1,Math.max(0,x+amount*(.51*short+.34*long+.45*chop)))|0;
      const sy=Math.min(h-1,Math.max(0,h*v+amount*slope))|0;
      const from=(sy*w+sx)*4;
      const fx=u-sunX+short*.008;
      const mx=u-moonX+cross*.008;
      const star=u-lamp+(long+.8*chop)*.007;
      const spread=520-245*d;
      const lightPath=sunGlow/(1+fx*fx*spread)+moonGlow/(1+mx*mx*spread);
      const pool=lights/(1+star*star*(4900-2600*d));
      const glint=Math.max(0,slope-.69)*Math.max(0,.68+chop*.65+short*.95);
      const shine=glint*(11+day*27+(68+warm*142)*lightPath+pool*178);
      const lampLight=pool*(12+18*d+20*glint);
      const reflection=fresnel+.047*slope;
      const hit=shine+lampLight;
      data[k]=source[from]*reflection+tint[0]*(1-reflection)+hit;
      data[k+1]=source[from+1]*reflection+tint[1]*(1-reflection)+hit*(.98-.24*warm)-lampLight*.22;
      data[k+2]=source[from+2]*reflection+tint[2]*(1-reflection)+shine*(1-.58*warm)+lampLight*.42;
      data[k+3]=255;
    }
  }
  output.putImageData(buffer,0,0);
  ctx.drawImage(lake,0,horizon,width,depth);
  ctx.save();
  for(const [i,[u,v]] of [[.36,.49],[.64,.19],[.14,.28],[.535,.645]].entries()){
    const age=(t*.16+i*.347)%1.35;
    const radius=(.02+.036*v)*width;
    for(let n=0;n<3;n++){
      const p=age-n*.139;
      if(p<=0 || p>=1)continue;
      ctx.globalAlpha=Math.sin(p*Math.PI)*.37*(1-n*.19);
      ctx.strokeStyle=day>.55?'#ffffef':'#d1eafd';
      ctx.lineWidth=.55+.62*v;
      ctx.beginPath();
      ctx.ellipse(u*width,v*depth+horizon,radius*p,radius*p*(.1+v*.13),0,0,Math.PI*2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

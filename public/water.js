import {mix,smooth,clamp,surface} from './sky.js';

// 从当帧已经照亮的校园取色。镜面采样、透入水底的青色和波峰的碎光分开计算。
const field=surface(), lake=surface();
const sample=field.getContext('2d',{willReadFrequently:true,alpha:false});
const output=lake.getContext('2d',{alpha:false});
const sine=Float32Array.from({length:16384},(_,i)=>Math.sin(i*Math.PI/8192));
const wave=radians=>sine[(radians*2607.5946)&16383];
let buffer,disturbance;

// 偶尔有水滴落下。只在波包经过的狭小区域内改变水面斜率，环纹会折射沿途的灯影。
const drops=[[.38,.52,11.8,3.2],[.65,.25,14.7,8.1],[.471,.34,9.4,5.6],
  [.557,.68,16.1,1.7],[.775,.135,12.2,3.1],[.24,.62,18.7,13.4]];
function wakes(w,h,t) {
  disturbance.fill(0);
  for(const [u,v,period,delay] of drops) {
    const age=(t+delay)%period;
    if(age>3.4)continue;
    const life=age/3.4;
    const radius=(.034+.035*v)*w, height=radius*(.11+.12*v);
    const strength=smooth(0,.12,life)*(1-life)**1.4;
    const cx=w*u+life*w*.007,cy=v*h;
    const start=Math.max(0,Math.floor(cx-radius)),end=Math.min(w,Math.ceil(cx+radius));
    for(let y=Math.max(0,Math.floor(cy-height));y<Math.min(h,cy+height);y++) {
      const z=(y-cy)/height;
      for(let x=start;x<end;x++) {
        const a=(x-cx)/radius;
        const r=Math.sqrt(a*a+z*z);
        const delta=r-life;
        if(delta>.13||delta<-.48)continue;
        const fade=smooth(.13,0,delta)*smooth(-.48,0,delta);
        disturbance[y*w+x]+=1.43*strength*fade*wave(delta*42)*z/(r+.035);
      }
    }
  }
}

export function reflect(ctx,env) {
  const {width,height,horizon,time:t,day,warm,wind,sun,moon,scale,altitude}=env;
  const depth=height-horizon;
  // 大屏上限制逐像素折射的代价，灯位和波长仍按整幅画的坐标计算。
  const quality=env.quality??1;
  const w=Math.max(2,Math.min(ctx.canvas.width,Math.round((env.compact?574:1088)*quality)));
  const h=Math.max(2,Math.min(Math.ceil(depth*ctx.canvas.height/height),Math.round((env.compact?202:276)*quality)));
  if (!buffer || w!==lake.width || h!==lake.height) {
    field.width=lake.width=w;
    field.height=lake.height=h;
    buffer=output.createImageData(w,h);
    disturbance=new Float32Array(w*h);
  }
  const a=ctx.canvas.height/height;
  const extent=Math.min(depth*1.04,horizon);
  sample.drawImage(ctx.canvas,0,(horizon-extent)*a,ctx.canvas.width,extent*a,0,0,w,h);
  const src=sample.getImageData(0,0,w,h).data;
  const dst=buffer.data;
  wakes(w,h,t);
  const tint=mix(mix([3,36,71],[31,140,157],day),[129,97,121],warm*.65);
  const lamp=1-701*scale/width;
  const sunX=sun.x/width, moonX=moon.x/width;
  const sunGlow=smooth(-.12,.18,altitude),moonGlow=smooth(-.04,-.46,altitude);
  const energy=env.lampPower;
  const aspect=Math.min(1.35,Math.max(.46,width/depth*.219));
  const stride=w*4;

  // 由远及近。纵向取倒深度，压缩远岸波长，远处滤去小于采样间隔的细纹。
  for(let y=0,k=0;y<h;y++) {
    const d=(y+.5)/h, z=d/(.445+.555*d);
    const xScale=aspect*(1.23-.4*d);
    const fine=smooth(.08,.68,d);
    const fresnel=.88-.56*d+.075*(1-d)**4;
    const amount=(.002+.053*d**1.12)*(.55+wind*.46);
    const chopX=w*amount*.169, chopY=h*amount;
    const depthY=h-1-y;
    const bankShade=1-.19*(1-smooth(0,.042,d));
    const p0=z*80-t*1.13, p1=z*157+t*1.78, p2=z*248-t*2.34;
    const p3=z*327-t*2.67,p4=z*431+t*3.51,p5=z*602-t*4.13;
    const sway=wave(z*18-t*.64);
    for(let x=0;x<w;x++,k+=4) {
      const u=(x+.5)/w, s=(u-.5)*xScale;
      // 两支长涌承载迎风短波。不同方向的群速度产生细小的鞍部和消散的亮片。
      const swell=wave(p0+13*s+1.4*wave(34*s+z*17+t*.63));
      const cross=wave(p1-38*s+1.2*wave(18*s-z*25-t*.77));
      const lee=wave(p2+65*s+1.7*swell+.57*cross);
      const chop=wave(p3-116*s+1.46*cross+.83*wave(89*s+z*44+t));
      const cap=wave(p4+182*s+1.12*lee+1.24*chop);
      const silk=wave(p5-279*s+1.58*cap+.86*cross);
      const gust=.81+.19*wave(23*s-z*12+t*.76+sway);
      const drop=disturbance[y*w+x];
      const nx=.33*swell-.32*cross+.45*lee-.41*chop+.3*cap-.22*fine*silk;
      const ny=(.37*swell+.44*cross+.49*lee+.42*chop+(.2+.15*fine)*cap+.24*fine*silk)*gust+drop;

      // 四邻点线性插值，避免栏杆和灯杆的细线在相邻帧间逐格跳动。
      const sx=Math.max(0,Math.min(w-1.001,x+chopX*nx));
      const sy=Math.max(0,Math.min(h-1.001,depthY+chopY*ny));
      const ix=sx|0,iy=sy|0;
      const fx=sx-ix,fy=sy-iy;
      const src0=iy*stride+4*ix, src1=src0+stride;
      const tl=(1-fx)*(1-fy), tr=fx*(1-fy), bl=(1-fx)*fy, br=fx*fy;
      const r=src[src0]*tl+src[src0+4]*tr+src[src1]*bl+src[src1+4]*br;
      const g=src[src0+1]*tl+src[src0+5]*tr+src[src1+1]*bl+src[src1+5]*br;
      const b=src[src0+2]*tl+src[src0+6]*tr+src[src1+2]*bl+src[src1+6]*br;

      // 光路随波面法线偏移，并从远岸向前景逐渐铺宽。
      const lateral=u+nx*(.009+.018*d);
      const ds=lateral-sunX,dm=lateral-moonX,dl=lateral-lamp;
      const spread=1150-805*d;
      const solar=sunGlow/(1+ds*ds*spread);
      const lunar=moonGlow/(1+dm*dm*spread*1.62);
      const lantern=energy/(1+dl*dl*(11600-9250*d));
      const facet=clamp((ny-.29+.21*cap+.09*silk)*1.19);
      const sheen=facet*facet*(.55+.45*lee*lee);
      const skyLight=(solar*(95+warm*130)+lunar*88)*(.067+sheen);
      const gold=lantern*(.38+smooth(.03,.46,d))*(14+sheen*193);
      const glint=skyLight+sheen*(3+day*21)+Math.abs(drop)*34;
      const mirror=(fresnel+.064*ny)*bankShade;
      const deep=(1-mirror)*(.94+.075*ny);
      dst[k]=r*mirror+tint[0]*deep+glint+gold;
      dst[k+1]=g*mirror+tint[1]*deep+glint*(1-.18*warm)+gold*.759;
      dst[k+2]=b*mirror+tint[2]*deep+glint*(1.06-.5*warm)+gold*.351;
      dst[k+3]=255;
    }
  }
  output.putImageData(buffer,0,0);
  ctx.drawImage(lake,0,horizon,width,depth);
}

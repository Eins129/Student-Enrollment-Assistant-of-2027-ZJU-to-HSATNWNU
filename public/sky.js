// 启真湖的天空和远景。使用同一组天光参数照亮校园、湖面和近景。
const tau = Math.PI*2;
export const clamp = v => Math.max(0,Math.min(1,v));
export function smooth(a,b,v) {
  const p=clamp((v-a)/(b-a));
  return p*p*(3-2*p);
}
export function mix(a,b,t) {
  return a.map((v,i)=>v+(b[i]-v)*t);
}
export const rgb = c => 'rgb('+c.map(Math.round).join(',')+')';
export function glow(ctx,x,y,r,stops) {
  const radial=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [p,c] of stops) radial.addColorStop(p,c);
  ctx.fillStyle=radial;
  ctx.fillRect(x-r,y-r,r*2,r*2);
}
export function seed(n) {
  return () => {
    n = (Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
const random=seed(1897);
const stars=Array.from({length:260},()=>[random(),random(),random(),random()*tau]);
const noise=Float32Array.from({length:65536},()=>random());
function field(x,y) {
  const a=Math.floor(x), b=Math.floor(y), sx=x-a, sy=y-b;
  const u=sx*sx*(3-2*sx), v=sy*sy*(3-2*sy);
  const left=a&255,right=(a+1)&255,top=(b&255)*256,bottom=((b+1)&255)*256;
  return (noise[left+top]*(1-u)+noise[right+top]*u)*(1-v)
    + (noise[left+bottom]*(1-u)+noise[right+bottom]*u)*v;
}
function turbulence(x,y) {
  let value=0, weight=.52;
  for(let i=0;i<6;i++) {
    value+=weight*field(x,y);
    x=x*2.03+23.6; y=y*2.07+12;
    weight*=.5;
  }
  return value;
}

// 两层云各自随风平移，叠色来自当天的日照。只在首次进入首页时计算纹理。
function cloudLayer(high) {
  const layer=document.createElement('canvas');
  const w=layer.width=1280,h=layer.height=260;
  const ctx=layer.getContext('2d'), frame=ctx.createImageData(w,h);
  for(let j=0;j<h;j++) {
    const y=j/h;
    for(let i=0;i<w;i++) {
      const x=i/w, fx=x*(high ? 5 : 12), fy=y*(high ? 6 : 3) + (high? 4*x : 0);
      const f=turbulence(fx,fy+(high?0:21));
      const d=f-Math.abs(y-.55)**2*.88;
      const a=smooth(high?.50:.45,high?.7:.6,d)*smooth(0,.1,x)*smooth(1,.88,x)*smooth(0,.14,y)*smooth(1,.86,y);
      if(a===0)continue;
      const k=(j*w+i)*4;
      const sun=clamp((f-.45)*2+(1-y)*.55+.05*random());
      frame.data[k]=181+sun*74;
      frame.data[k+1]=208+sun*47;
      frame.data[k+2]=241+sun*14;
      frame.data[k+3]=a*245;
    }
  }
  ctx.putImageData(frame,0,0);
  return layer;
}
// 保留高低两层云的纹理，按天光分档缓存染色，不在每一帧重算噪声。
const clouds=[];
function cloudAt(i,shade) {
  const {base,canvas,ctx}=clouds[i];
  const tint=rgb(shade);
  if(clouds[i].tint!==tint) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=.79;
    ctx.fillStyle=tint;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    clouds[i].tint=tint;
  }
  return canvas;
}
export function lighting(env) {
  const {phase,width:w,horizon:h,mobile}=env;
  const a=(phase-6)*Math.PI/12;
  const altitude=Math.sin(a);
  const day=smooth(-.325,.36,altitude);
  const bright=smooth(-.03,.82,altitude);
  const sunset=phase>12;
  const ember=smooth(-.32,.037,altitude)*(1-smooth(.06,.58,altitude));
  const warm=smooth(-.4,-.018,altitude)*(1-smooth(.015,.63,altitude));
  const blue=smooth(-.59,-.25,altitude)*(1-smooth(-.23,.09,altitude));
  const twilight=sunset ? [255,163,91] : [255,201,151];
  const noon=smooth(.41,1,altitude);
  const highSky=mix([76,157,222],[44,140,219],noon);
  const lowSky=mix([11,33,73],[4,15,46],smooth(-.4,-1,altitude));
  const zenith=mix(mix(mix(lowSky,highSky,day),[51,75,147],warm*.51),[16,35,95],blue*.71);
  const daylight=mix([165,213,239],[128,209,253],noon);
  const middle=mix(mix(mix([11,48,99],daylight,day),sunset?[213,119,132]:[240,166,170],warm*.68),[81,87,158],blue*.79);
  const edge=mix(mix(mix([42,94,148],[255,250,216],day),[231,133,146],blue*.89),twilight,warm);
  const shade=mix(mix(mix([55,94,152],[253,254,255],day),[169,132,180],blue),[255,198,154],ember);
  const lampPower=(1-smooth(-.162,.066,altitude))*(.93+.048*Math.sin((env.time||0)*1.47)+.021*Math.cos((env.time||0)*3.07));
  const orb=(offset,elevation)=>{
    const span=mobile?.28:.168;
    return {
      x:w*((mobile?.55:.693)-Math.cos(a+offset)*span),
      y:h*(1-elevation*(mobile?Math.min(.34,1-(env.skyline||0)/h):.68)),
      r:Math.min(w,h)*(mobile?.038:.047)
    };
  };
  Object.assign(env,{day,warm,altitude,bright,zenith,middle,edge,blue,ember,shade,lampPower,
    lights:1-smooth(-.17,.09,altitude),
    sun:orb(0,altitude), moon:orb(Math.PI,-altitude)});
}

function mountains(ctx,e) {
  const {horizon:h,width:w,day,warm,edge}=e;
  for(let i=0;i<3;i++) {
    const color=mix([6+4*i,35+5*i,64+8*i],[68,128,155],day);
    ctx.fillStyle=rgb(mix(color,edge,.72-.24*i+warm*.06));
    ctx.beginPath();
    ctx.moveTo(0,h+2);
    for(let x=0;x<=w+3;x+=3) {
      const u=x/w;
      const d=turbulence(u*7,8*i+10);
      const range=(.11+.17*i/3)*(.9+.4*Math.cos(8*u-1.8));
      const y=h-h*((.065-i*.03)+Math.max(.01,d-.23)*range);
      ctx.lineTo(x,y);
    }
    ctx.lineTo(w+3,h+2);
    ctx.fill();
  }
}

export function sky(ctx,e) {
  const {width:w,horizon:h,day,warm,time,moon,sun,zenith,middle,edge,altitude,mobile}=e;
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,rgb(zenith));
  gradient.addColorStop(mobile?.59:.48,rgb(middle));
  gradient.addColorStop(1,rgb(edge));
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,w,h+2);
  ctx.save();
  if(e.ember>0 || e.blue>0){
    const east=e.phase>12?.86:.48;
    ctx.globalAlpha=e.ember*.81+e.blue*.18;
    glow(ctx,w*east,h*.94,h*.78,[[0,'#ffedb6ef'],[.19,'#ffbd75bd'],[.55,'#ff857238'],[1,'#ff787600']]);
    ctx.globalAlpha=1;
  }
  const dark=1-smooth(-.58,-.03,altitude);
  if(dark>0) {
    for(const [x,y,r,s] of stars) {
      const alpha=dark*(.51+.39*Math.cos(time*1.33+s))*(1-y*.87);
      const px=x*w,py=y*h, radius=r*r*1.18+.27;
      ctx.globalAlpha=alpha;
      ctx.fillStyle='#fff8e1';
      ctx.beginPath();
      ctx.arc(px,py,radius,0,tau);
      ctx.fill();
      if(r>.958) {
        ctx.fillRect(px-.45,py-3.8,.9,7.6);
        ctx.fillRect(px-3,py-.45,6,.9);
      }
    }
  }
  ctx.globalAlpha=1;
  if(altitude>-.22){
    const {x,y,r}=sun;
    ctx.globalAlpha=smooth(-.22,.08,altitude);
    glow(ctx,x,y,r*9,[[0,'#ffe3a8fb'],[.19,'#ffdb77a0'],[.44,'#ffdd8544'],[1,'#ffdc8200']]);
    glow(ctx,x,y,r*2.45,[[0,'#ffffff'],[.46,'#fff8bd8f'],[1,'#ffce6a00']]);
    ctx.fillStyle='#fffceb';
    ctx.beginPath(); ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  // 日落时在云隙间出现柔和的扇形光束，方向随太阳高度改变。
  if(altitude>.03 && !mobile) {
    const {x,y,r}=sun;
    ctx.save();
    ctx.translate(x,y);
    const shafts=ctx.createLinearGradient(0,0,0,h-y);
    shafts.addColorStop(0,'#ffe9bfff');
    shafts.addColorStop(.72,'#ffe9bf44');
    shafts.addColorStop(1,'#ffe9bf00');
    ctx.fillStyle=shafts;
    ctx.rotate(.27+.08*Math.sin(time*.21));
    for(let i=0;i<6;i++) {
      ctx.rotate(.125+.035*Math.cos(time*.28+2*i));
      ctx.globalAlpha=smooth(.03,.3,altitude)*(.046+warm*.11)*(.71+.29*Math.cos(time*.71+4*i));
      ctx.beginPath();ctx.moveTo(-r*.42,0);ctx.lineTo(r*.42,0);
      ctx.lineTo((h-y)*.082,h-y);ctx.lineTo(-(h-y)*.062,h-y);ctx.fill();
    }
    ctx.restore();
  }
  if(altitude<-.035){
    const {x,y,r}=moon;
    ctx.globalAlpha=smooth(-.035,-.39,altitude);
    glow(ctx,x,y,r*5,[[0,'#ffefcd98'],[.3,'#f3fcff42'],[1,'#8ddfff00']]);
    ctx.fillStyle='#fff8d7';
    ctx.beginPath();
    ctx.arc(x,y,r,.18*Math.PI,1.39*Math.PI);
    ctx.bezierCurveTo(x-r*.89,y+.13*r,x+.05*r,y+r*1.05,x+.845*r,y+.537*r);
    ctx.fill();
  }
  if(!clouds.length) {
    for(const high of [true,false]){
      const base=cloudLayer(high),canvas=document.createElement('canvas');
      canvas.width=base.width;canvas.height=base.height;
      clouds.push({base,canvas,ctx:canvas.getContext('2d')});
    }
  }
  const size=Math.max(w,h*1.8);
  clouds.forEach((_,i)=>{
    const layer=cloudAt(i,i ? mix(e.shade,[255,229,160],e.ember*.46) : e.shade);
    const dx=(time*(i?3.5:6.1))%size;
    ctx.globalAlpha=(i?.21:.14)+day*(i?.53:.28)+e.blue*.085+warm*(i?.17:.085);
    const cy=(mobile ? .51 : .06)*h+i*h*(mobile?.235:.415);
    const ch=h*(mobile ? .245 : .46);
    for(let j=-1;j<1;j++)ctx.drawImage(layer,dx+j*size,cy,size+1,ch);
  });
  ctx.globalAlpha=1;
  if(warm>0) {
    const veil=ctx.createLinearGradient(0,h*.27,0,h);
    veil.addColorStop(0,'#f89b7500');
    veil.addColorStop(1,'#ffb36c6c');
    ctx.globalAlpha=warm;
    ctx.fillStyle=veil;ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
  mountains(ctx,e);
}

// 白鹭沿湖岸滑翔，翅根和翅尖有约四分之一拍的相位差。
export function egrets(ctx,e) {
  const {time,width:w,horizon:h,day,mobile}=e;
  if(day<.04)return;
  ctx.save();
  for(let i=0;i<4;i++){
    const k=(time/49+.53)%1;
    const size=Math.min(13,w*.012)*(1-i*.095);
    const a=time*4+i*2;
    const sweep=Math.sin(a)*.39-.24;
    ctx.save();
    ctx.translate(w*(k*1.32-.07-i*.033),h*((mobile?.73:.54)+i*.023+.028*Math.sin(k*7+i*.47)));
    ctx.scale(size,size);
    ctx.fillStyle='#fffdfa';
    ctx.globalAlpha=.87*day;
    ctx.beginPath();
    ctx.moveTo(-.16,0);
    ctx.quadraticCurveTo(-.52,sweep,-1,sweep*.88+.2*Math.cos(a));
    ctx.quadraticCurveTo(-.56,sweep-.21,.02,-.12);
    ctx.quadraticCurveTo(.5,sweep-.22,1,sweep+.19*Math.cos(a));
    ctx.quadraticCurveTo(.3,sweep,0,.09);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

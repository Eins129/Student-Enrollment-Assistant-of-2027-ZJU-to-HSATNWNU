// 启真湖的天空和远景。使用同一组天光参数照亮校园、湖面和近景。
const tau = Math.PI*2;

// 后台绘制和浏览器主线程共用同一套材质。
export function surface(width=300,height=150) {
  if(typeof document==='undefined'){
    // 水面每帧读取像素。让纹理和湖面使用相同的存储方式，避免逐张从 GPU 回读。
    const canvas=new OffscreenCanvas(width,height);
    canvas.getContext('2d',{willReadFrequently:true});
    return canvas;
  }
  return Object.assign(document.createElement('canvas'),{width,height});
}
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
function cloudLayer(high,compact) {
  const w=compact?864:1280,h=compact?188:260;
  const layer=surface(w,h);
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
  const streetPower=smooth(0,-.125,altitude);
  const lampPower=smooth(.004,-.16,altitude)*(.93+.048*Math.sin((env.time||0)*1.47)+.021*Math.cos((env.time||0)*3.07));
  const orb=(offset,elevation)=>{
    const span=mobile?.28:.168;
    return {
      x:w*((mobile?.55:.693)-Math.cos(a+offset)*span),
      y:h*(1-elevation*(mobile?Math.min(.34,1-(env.skyline||0)/h):.68)),
      r:Math.min(w,h)*(mobile?.046:.05)
    };
  };
  Object.assign(env,{day,warm,altitude,bright,zenith,middle,edge,blue,ember,shade,lampPower,streetPower,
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

// 月面由球面朝向决定受光和明暗交界，暗部保留微弱的地照。只生成一次。
let lunarDisc;
function moonTexture(){
  const n=192,disc=surface(n,n);
  const c=disc.getContext('2d'),image=c.createImageData(n,n);
  const seas=[[-.49,-.24,.35],[-.26,-.46,.24],[-.62,.095,.18],[.24,-.23,.24],
    [.57,-.33,.14],[.45,.045,.19],[-.14,.16,.19],[-.42,.24,.12]];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,rr=x*x+y*y;
    if(rr>=1)continue;
    const z=Math.sqrt(1-rr);
    const light=-.76*x+.59*y-.315*z;
    const lit=smooth(-.024,.022,light);
    const grain=turbulence(11+x*7,3+y*7);
    let sea=0;
    for(const [a,b,r] of seas){
      sea=Math.max(sea,smooth(1.1,.5,Math.hypot(x-a,y-b)/r+(grain-.5)*1.84));
    }
    const edge=1-smooth(0,.22,z);
    const albedo=clamp(.85+.21*Math.sqrt(clamp(light))-.138*sea+.21*(grain-.43)+edge*.15);
    image.data[k]=(26+edge*58+grain*10)*(1-lit)+lit*268*albedo;
    image.data[k+1]=(57+edge*65+grain*16)*(1-lit)+lit*265*albedo;
    image.data[k+2]=(101+edge*75+grain*25)*(1-lit)+lit*238*albedo;
    image.data[k+3]=255*smooth(1,.977,rr)*(.25+.72*lit+.03*edge);
  }
  c.putImageData(image,0,0);
  return disc;
}
function moonlight(ctx,e) {
  const {x,y,r}=e.moon;
  const strength=smooth(-.04,-.42,e.altitude);
  if(!strength)return;
  ctx.save();
  ctx.globalAlpha=strength*(.94+.045*Math.sin(e.time*.64));
  glow(ctx,x,y,r*7.6,[[0,'#c6e9ff85'],[.25,'#a2ceff45'],[.56,'#7baff517'],[1,'#86bbff00']]);
  glow(ctx,x-r*.36,y+r*.32,r*2.82,[[0,'#fff9dc91'],[.29,'#ffe9c448'],[.61,'#fff4d113'],[1,'#fef9ed00']]);
  // 小范围暖边让月牙融入云层，保留朝向地球的暗面。
  ctx.globalAlpha=strength;
  lunarDisc??=moonTexture();
  ctx.drawImage(lunarDisc,x-r,y-r,2*r,2*r);
  ctx.restore();
}

function sunlight(ctx,e) {
  const {x,y,r}=e.sun;
  const strength=smooth(-.12,.1,e.altitude);
  if(!strength)return;
  const {time:t,warm}=e;
  ctx.save();
  ctx.globalAlpha=strength;
  const hue=rgb(mix([255,232,151],[255,150,63],warm));
  glow(ctx,x,y,r*10,[[0,'#fff4beed'],[.17,'#ffe49c88'],[.39,'#fff0b934'],[1,'#ffe79700']]);
  glow(ctx,x,y,r*3.1,[[0,'#fffce9f0'],[.35,'#fff7c7bc'],[.66,'#ffe19231'],[1,'#ffdf8100']]);
  // 薄云透出的光束随太阳高度偏转，各自缓慢明灭。
  const angle=.39+.34*Math.sin((e.phase-12)*Math.PI/12);
  ctx.translate(x,y);
  ctx.rotate(angle);
  const length=Math.min(r*10.5,Math.max(2*r,(e.horizon-y)*1.22));
  const rays=ctx.createLinearGradient(0,0,0,length);
  rays.addColorStop(0,'#fffce4');rays.addColorStop(.36,'#fff6cc84');rays.addColorStop(1,'#ffdf9700');
  ctx.fillStyle=rays;
  ctx.rotate(-.58);
  for(let i=0;i<11;i++){
    ctx.rotate(.123+.019*Math.sin(i*8+.14*t));
    ctx.globalAlpha=strength*(.071+.108*warm)*(.67+.33*Math.cos(.74*t+2.73*i));
    const fan=length*(.017+.04*(.5+.5*Math.cos(5*i)));
    ctx.beginPath();ctx.moveTo(-r*.21,0);ctx.lineTo(r*.21,0);
    ctx.lineTo(fan,length);ctx.lineTo(-fan,length);ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha=strength;
  const sun=ctx.createRadialGradient(x-.15*r,y-.23*r,0,x,y,r);
  sun.addColorStop(0,'#fffefa');
  sun.addColorStop(.64,rgb(mix([255,255,241],[255,241,185],warm)));
  sun.addColorStop(.95,hue);sun.addColorStop(1,'#fffee0');
  ctx.fillStyle=sun;
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  ctx.globalAlpha=strength*(.51+.06*Math.cos(t*.72));
  glow(ctx,x,y,r*1.48,[[0,'#fffce400'],[.59,'#fff9d422'],[.68,'#fffddd99'],[1,'#fff2ad00']]);
  ctx.restore();
}

export function sky(ctx,e) {
  const {width:w,horizon:h,day,warm,time,zenith,middle,edge,altitude,mobile}=e;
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
  sunlight(ctx,e);
  moonlight(ctx,e);
  if(!clouds.length) {
    for(const high of [true,false]){
      const base=cloudLayer(high,e.compact),canvas=surface();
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

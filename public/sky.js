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
  const w=compact?672:1008,h=compact?146:206;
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

// 山脊的轮廓只随构图变化，每帧只更新背光色。
let ridges;
function mountains(ctx,e) {
  const {horizon:h,width:w,day,warm,edge}=e;
  if(!ridges || ridges.w!==w || ridges.h!==h) {
    ridges={w,h,paths:[]};
    for(let i=0;i<3;i++) {
      const path=new Path2D();
      path.moveTo(0,h+2);
      for(let x=0;x<=w+3;x+=3) {
        const u=x/w;
        const d=turbulence(u*7,8*i+10);
        const range=(.11+.17*i/3)*(.9+.4*Math.cos(8*u-1.8));
        path.lineTo(x,h-h*((.065-i*.03)+Math.max(.01,d-.23)*range));
      }
      path.lineTo(w+3,h+2);
      ridges.paths.push(path);
    }
  }
  for(let i=0;i<3;i++) {
    const color=mix([6+4*i,35+5*i,64+8*i],[68,128,155],day);
    ctx.fillStyle=rgb(mix(color,edge,.72-.24*i+warm*.06));
    ctx.fill(ridges.paths[i]);
  }
}

// 光从月牙的亮面散入薄雾，月缘、明暗交界和地照分开衰减。
// 四周留出半个月半径，让亮部自然溢出月面。
let lunarDisc;
function moonTexture(){
  const n=156,disc=surface(n,n);
  const c=disc.getContext('2d'),image=c.createImageData(n,n);
  const seas=[[-.49,-.24,.35],[-.26,-.46,.24],[-.62,.095,.18],[.24,-.23,.24],
    [.57,-.33,.14],[.45,.045,.19],[-.14,.16,.19],[-.42,.24,.12]];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const x=(i+.5)*3/n-1.5,y=(j+.5)*3/n-1.5,rr=x*x+y*y;
    const radius=Math.sqrt(rr);
    if(radius>=1.5)continue;
    const z=Math.sqrt(Math.max(0,1-rr));
    const light=-.76*x+.59*y-.315*z;
    const edge=1-smooth(.9,1.108,radius);
    const lit=smooth(-.178,.152,light)*edge;
    const mist=smooth(-.4,.24,light)*smooth(1.49,.8,radius);
    const earth=smooth(1.25,.62,radius)*(1-lit);
    let detail=0;
    if(lit>0) {
      const grain=turbulence(11+x*7,3+y*7);
      let sea=0;
      for(let s=0;s<seas.length;s++){
        const a=seas[s],dx=x-a[0],dy=y-a[1];
        sea=Math.max(sea,smooth(1.18,.27,(dx*dx+dy*dy)/(a[2]*a[2])+(grain-.5)*1.84));
      }
      detail=(grain-.45)*41-sea*25+14*Math.sqrt(clamp(light));
    }
    const radiance=clamp(lit+.58*mist);
    image.data[k]=43+205*radiance+detail;
    image.data[k+1]=78+168*radiance+detail;
    image.data[k+2]=131+98*radiance+detail;
    image.data[k+3]=255*clamp(.94*lit+.31*mist+.28*earth);
  }
  c.putImageData(image,0,0);
  return disc;
}
function moonlight(ctx,e) {
  const {x,y,r}=e.moon;
  const strength=smooth(-.04,-.42,e.altitude);
  if(!strength)return;
  ctx.save();
  ctx.globalAlpha=strength*(.95+.042*Math.cos(e.time*.29));
  glow(ctx,x,y,r*8.7,[[0,'#c9eeff85'],[.22,'#a4d3ff52'],[.44,'#89b8ff27'],[.72,'#8ac1ff0a'],[1,'#86bbff00']]);
  glow(ctx,x-r*.5,y+r*.48,r*4.12,[[0,'#fff7ddbc'],[.19,'#fdf4d87e'],[.36,'#edf4ff46'],[.58,'#e3d5fd1d'],[1,'#fef9ed00']]);
  ctx.globalAlpha=strength;
  if(!lunarDisc)lunarDisc=moonTexture();
  ctx.drawImage(lunarDisc,x-r*1.5,y-r*1.5,3*r,3*r);
  ctx.restore();
}

// 云隙里的光束横向软化，靠近地平线时逐渐收短。
let shaft;
function shaftTexture(){
  const light=surface(64,128);
  const c=light.getContext('2d'),image=c.createImageData(64,128);
  for(let j=0,k=0;j<128;j++)for(let i=0;i<64;i++,k+=4){
    const y=j/128,dx=((i+.5)/32-1)/(.18+.82*y);
    image.data[k]=255;
    image.data[k+1]=249-19*y;
    image.data[k+2]=226-80*y;
    image.data[k+3]=255*smooth(1,0,Math.abs(dx))*smooth(1,.075,y);
  }
  c.putImageData(image,0,0);
  return light;
}
function sunlight(ctx,e) {
  const {x,y,r}=e.sun;
  const strength=smooth(-.12,.1,e.altitude);
  if(!strength)return;
  const {time:t,warm}=e;
  ctx.save();
  ctx.globalAlpha=strength;
  glow(ctx,x,y,r*10.2,[[0,'#fff7d8f5'],[.14,'#fff1c8bd'],[.27,'#fff0c875'],[.51,'#ffe0cd28'],[1,'#ffedf000']]);
  glow(ctx,x,y,r*4.42,[[0,'#fffcedff'],[.21,'#fff5ccdc'],[.39,'#ffe3ac7b'],[.68,'#ffdfa422'],[1,'#ffcf7300']]);
  const angle=.39+.34*Math.sin((e.phase-12)*Math.PI/12);
  ctx.translate(x,y);
  ctx.rotate(angle-.80);
  const length=Math.min(r*11.4,Math.max(2*r,(e.horizon-y)*1.22));
  if(!shaft)shaft=shaftTexture();
  for(let i=0;i<5;i++){
    ctx.rotate(.267+.05*Math.sin(i*8+.14*t));
    ctx.globalAlpha=strength*(.204+.154*warm)*(.69+.31*Math.cos(.45*t+2.73*i));
    const fan=length*(.04+.098*(.5+.5*Math.cos(5*i)));
    ctx.drawImage(shaft,-fan,0,2*fan,length*(.86+.14*Math.sin(i*2)));
  }
  ctx.restore();
  // 日轮由中心向外连续过渡，不再画实心描边。
  ctx.save();
  ctx.globalAlpha=strength;
  const sun=ctx.createRadialGradient(x-.04*r,y-.07*r,0,x,y,r*1.44);
  sun.addColorStop(0,'#ffffff');
  sun.addColorStop(.48,rgb(mix([255,255,249],[255,248,207],warm)));
  sun.addColorStop(.6,rgb(mix([255,254,231],[255,226,142],warm)));
  sun.addColorStop(.72,`rgba(255,${250-43*warm},${206-102*warm},.54)`);
  sun.addColorStop(.84,'#fff1b633');sun.addColorStop(1,'#ffed9a00');
  ctx.fillStyle=sun;
  ctx.fillRect(x-1.5*r,y-1.5*r,3*r,3*r);
  ctx.restore();
}

// 从高云里截取随风平移的薄雾，只有朝向光源的部分会亮起来。
let gauze;
function lightVeil(ctx,e) {
  const sun=e.altitude>=0;
  const {x,y,r}=sun?e.sun:e.moon;
  const strength=sun?smooth(.03,.37,e.altitude):smooth(-.07,-.43,e.altitude);
  if(!strength)return;
  if(!gauze) {
    const canvas=surface(196,64),c=canvas.getContext('2d');
    c.scale(98,32);
    const mask=c.createRadialGradient(1,1,0,1,1,1);
    mask.addColorStop(0,'#fff6');mask.addColorStop(.36,'#fffb');mask.addColorStop(1,'#fff0');
    gauze={canvas,c,mask};
  }
  const {canvas,c,mask}=gauze;
  const {base}=clouds[0];
  const shift=(x-e.time*6.1)/(42*r)-1/6;
  const offset=(shift-Math.floor(shift))*6;
  c.globalCompositeOperation='source-over';
  c.clearRect(0,0,2,2);
  c.drawImage(base,-offset,0,6,2);
  if(offset>4)c.drawImage(base,6-offset,0,6,2);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=mask;
  c.fillRect(0,0,2,2);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-.082);
  ctx.globalAlpha=strength*(sun?.68:.48);
  ctx.drawImage(canvas,-7*r,-2.45*r,14*r,4.9*r);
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
      let alpha=dark*(.51+.39*Math.cos(time*1.33+s))*(1-y*.87);
      const px=x*w,py=y*h, radius=r*r*1.18+.27;
      const dx=px-e.moon.x,dy=py-e.moon.y;
      alpha*=smooth(1,6,(dx*dx+dy*dy)/(e.moon.r*e.moon.r));
      if(!alpha)continue;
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
  lightVeil(ctx,e);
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

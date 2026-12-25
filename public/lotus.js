// 启真湖的近景。花瓣、叶缘和叶脉由曲线绘制，材质只烘焙一次。
// 三种光照共享同一片叶的轮廓，入夜或逆光时只需改变颜料的混合比例。
import {surface,clamp,seed} from './sky.js';

const {PI, sin, cos, min, max} = Math;
const TAU = 2 * PI;
const sprites = [];
const kinds = 15;

function paint(p, color, alpha=1, path) {
  p.globalAlpha=alpha;
  p.fillStyle=color;
  if(path)p.fill(path); else p.fill();
  p.globalAlpha=1;
}
function ink(p, color, width, alpha=1, path) {
  p.globalAlpha=alpha;
  p.lineWidth=width;
  p.strokeStyle=color;
  if(path)p.stroke(path); else p.stroke();
  p.globalAlpha=1;
}
function wash(gradient, ...colors) {
  colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c));
  return gradient;
}
function oval(p,x,y,rx,ry,color,alpha=1) {
  p.beginPath();
  p.ellipse(x,y,rx,ry,0,0,TAU);
  paint(p,color,alpha);
}

// 碗状叶片向内下凹。由中心沿着弯曲叶脉走到不规则的波浪边，远侧略向上卷。

function blade(k) {
  const tilt=[.21,.34,.47,.54,.42,.27,.5,.41][k];
  const roll=[.15,.21,.28,.36,.1,.27,.26,.4][k];
  const phi=k*2.61;
  function at(a,t=1) {
    const r=100*t*(1+.043*cos(3*a+phi)+.039*sin(5*a-phi)+.015*cos(13*a+phi));
    const x=r*cos(a);
    const waves=min(1,tilt/.41)*(.104*cos(3*a-phi)+.064*sin(5*a+phi)+.024*cos(11*a)+.012*sin(19*a+phi));
    return [x,r*(tilt*sin(a)-roll*t+.087*sin(2*a+phi)*t+waves*t*t)];
  }
  function contour(a,b,n,center=false) {
    const path=new Path2D();
    if(center)path.moveTo(0,0);
    for(let i=0;i<=n;i++)path.lineTo(...at(a+(b-a)*i/n));
    return path;
  }
  const body=contour(0,TAU,148);
  body.closePath();
  const rays=[];
  for(let i=0;i<18;i++) {
    const a=(i+.24)*TAU/18+phi, b=a+TAU/18;
    const vein=new Path2D(), lines=new Path2D();
    vein.moveTo(0,0);
    vein.quadraticCurveTo(...at(a-.028,.53),...at(a,.98));
    for(let j=0;j<4;j++){
      const t=.29+.155*j;
      lines.moveTo(...at(a-.012,t));
      lines.quadraticCurveTo(...at(a+.055,t+.14),...at(a+.16,t+.21));
    }
    rays.push({points:[...at(a),...at(b)],shade:contour(a,b,9,true),vein,lines});
  }
  const result={rays,body,back:contour(0,TAU,136),edge:contour(PI+.05,TAU+.34,88),shine:contour(4.52,5.65,32)};
  if(k===3 || k===7 || k===5) {
    result.lip=contour(.1,3.01,66);
    result.fold=new Path2D(result.lip);
    result.fold.quadraticCurveTo(-30,51,12,39);
    result.fold.quadraticCurveTo(73,26,...at(.1));
    result.ribs=[];
    for(let i=0;i<14;i++){
      const a=.29+.186*i;
      const line=new Path2D();
      line.moveTo(...at(a));
      line.quadraticCurveTo(56*cos(a),25,0,39);
      result.ribs.push(line);
    }
  }
  return result;
}

function leaf(p,c,k) {
  const colors=[
    ['184b53','327b6b','87b974'],['164957','3a8770','bad575'],
    ['134244','6b9b40','cad669'],['124156','357c6e','9dc885'],
    ['102f40','1e5d59','6ba570'],['245553','5c9956','c5d566'],
    ['123d50','327a75','83b4a2'],['164552','468a4e','bcd868']
  ][k].map(c);
  const edge=c('e7ee9a');
  const [shadow,green,light]=colors;
  const v=blade(k);
  // 翻卷边缘下方的青绿色背面。
  p.save();
  p.translate(0,3);
  paint(p,shadow,1,v.back);
  ink(p,c('0b3c41'),1.6,.7,v.back);
  p.restore();
  paint(p,wash(p.createLinearGradient(-22,36,29,-54),shadow,green,light),1,v.body);
  ink(p,shadow,1.3,1,v.body);
  p.save();
  p.clip(v.body);
  for(const ray of v.rays){
    paint(p,wash(p.createLinearGradient(...ray.points),light,green,shadow),.26,ray.shade);
    ink(p,edge,1.07,.44,ray.vein);
    ink(p,light,.69,.42,ray.lines);
  }
  oval(p,0,0,17,8,shadow,.23);
  oval(p,0,0,6,3.4,light,.83);
  p.restore();
  ink(p,edge,2.4,.75,v.edge);
  ink(p,c('ffffd4'),1.9,.85,v.shine);
  if (v.fold) {
    paint(p,wash(p.createLinearGradient(50,-22,26,39),green,shadow,c('102f3a')),1,v.fold);
    for (const line of v.ribs)ink(p,light,.95,.33,line);
    ink(p,light,2.1,1,v.lip);
  }
  if (k===2 || k===6) {
    for(const [x,y,r] of [[-14,-7,5.4],[-26,-6,2.3],[46,-18,3.2]]){
      oval(p,x,y+2,r+1,r*.75,shadow,.6);
      oval(p,x,y,r,r*.81,light,.92);
      oval(p,x+1,y-r*.25,r*.58,r*.34,c('fffde5'));
    }
  }
}

// 水平展开和竖直合拢的花瓣分别绘制。末端深红，中心透出乳白的底色。
function bloom(p,c,bud) {
  const rose=c('c63d70'), cherry=c('fa7991'), pink=c('ffc3c6'), silk=c('fff4da'), tip=c('fff4ef');
  function petal(x,y,w,outer=false) {
    const len=Math.hypot(x,y);
    const side=x<0?-1:1;
    const curl=(bud ? .7 : 2.1)*side;
    p.save();
    p.rotate(Math.atan2(y,x));
    p.beginPath();
    p.moveTo(0,0);
    p.bezierCurveTo(.15*len,-w,.55*len,-w,len,0);
    p.bezierCurveTo(.61*len,w*.88,.24*len,w,0,0);
    const grad=outer ?
      wash(p.createLinearGradient(0,-w*.7,len,w*.58),rose,cherry,pink,cherry,rose) :
      wash(p.createLinearGradient(0,0,len,0),c('dd6780'),pink,silk,pink,cherry);
    paint(p,grad);
    ink(p,rose,.9,.72);
    p.save();
    p.clip();
    for (let i=-4;i<5;i++) {
      p.beginPath();
      p.moveTo(0,0);
      p.bezierCurveTo(.3*len,w*i/5,.58*len,w*i/5+curl,len,0);
      ink(p,i%2 ? tip : rose,.8,.36);
    }
    p.restore();
    p.beginPath();
    p.moveTo(0,0);
    p.bezierCurveTo(.15*len,-w,.55*len,-w,len,0);
    ink(p,tip,1.7,.82);
    p.restore();
  }
  // 以花托作为风中转动的支点。
  p.translate(0,40);
  if (bud) {
    petal(-28,-117,42,true);
    petal(-12,-144,38);
    petal(15,-116,46);
    petal(-13,-130,50,true);
    petal(29,-88,29,true);
    petal(-38,-71,28,true);
    p.beginPath();
    p.moveTo(-5,1);p.quadraticCurveTo(-32,-12,-41,-55);
    p.quadraticCurveTo(-10,-36,0,-24);
    p.quadraticCurveTo(20,-37,36,-64);
    p.quadraticCurveTo(33,-21,4,1);
    paint(p,wash(p.createLinearGradient(0,-50,0,0),c('c5bf68'),c('427052'),c('184742')));
    return;
  }
  for (const [x,y,w] of [[-93,-73,31],[84,-103,35],[-49,-107,40],[21,-131,44],[-27,-115,38],[57,-97,36],[-73,-91,37],[2,-98,42]]) petal(x,y,w);
  for (const [x,y,w] of [[-69,-70,32],[62,-71,37],[-39,-81,31],[24,-86,32]]) petal(x,y,w);
  for (let i=0;i<34;i++) {
    const a=i*2.4;
    const x=27*cos(a), y=-56+sin(a)*9+cos(a*4)*5;
    p.beginPath();
    p.moveTo(0,-26);p.lineTo(x,y);
    ink(p,c('dc9232'),2.4);
    oval(p,x,y,2,3,c('ffe668'));
  }
  oval(p,0,-57,14,7,c('ffd445'));
  for (const [x,y,w] of [[-113,-59,38],[96,-64,37],[-79,-61,34],[53,-66,29],[-43,-50,25],[103,-33,35],[-96,-28,33],[53,-36,32],[-19,-45,26]]) petal(x,y,w,true);
  // 两片浅色护瓣托住花冠。
  p.beginPath();
  p.moveTo(3,2);
  p.bezierCurveTo(-34,5,-61,-16,-96,-22);
  p.bezierCurveTo(-62,13,-26,16,3,2);
  paint(p,wash(p.createLinearGradient(0,0,-63,-46),rose,pink,silk));
  p.beginPath();
  p.moveTo(-8,0);
  p.bezierCurveTo(23,-25,62,-14,87,-28);
  p.bezierCurveTo(59,8,12,13,-8,0);
  paint(p,wash(p.createLinearGradient(0,0,80,-12),rose,cherry,pink));
  for (let i=0;i<4;i++){
    p.beginPath();
    p.moveTo(-6,2);
    p.bezierCurveTo(19,2-i*5,52,-10-i,86,-27);
    ink(p,silk,1,.47);
  }
}

// 贴水浮叶总在同一小片水上聚拢，连同青色水影、边缘碎光一并缓存。
function pads(p,c,kind) {
  const k=kind-10;
  const pool=p.createRadialGradient(0,0,3,0,0,120);
  pool.addColorStop(0,'#002639c0');
  pool.addColorStop(.62,'#00344392');
  pool.addColorStop(1,'#00334400');
  p.save();
  p.scale(1,.32);
  p.fillStyle=pool;
  p.fillRect(-120,-120,240,240);
  p.restore();
  const raft=[
    [[13,-15,59,14],[-59,0,51,12],[58,3,49,11],[7,14,42,10]],
    [[44,-10,62,13],[-42,0,67,17],[61,15,39,10]],
    [[-71,-13,38,9],[0,0,74,15],[83,12,29,7],[-49,17,35,8]]
  ][k];
  for (const [i,[x,y,w,h]] of raft.entries()) {
    p.save();
    p.translate(x,y);
    const hue=(i+k)%3;
    const [dark,mid,bright]=[
      ['113941','215655','75a567'],['0c3f49','33705c','bdd766'],['114752','347f6f','84b69c']
    ][hue].map(c);
    const rim=new Path2D();
    for(let j=0;j<=54;j++){
      const a=TAU*j/54;
      const r=1+.048*cos(5*a+i)+.032*sin(9*a+k);
      rim.lineTo(w*r*cos(a),h*(r*sin(a)+.15*sin(4*a+k)+.12*cos(6*a-i)));
    }
    rim.closePath();
    p.translate(0,4);
    paint(p,dark,.92,rim);
    ink(p,c('0a2c3d'),2,.89,rim);
    p.translate(0,-4);
    paint(p,wash(p.createLinearGradient(4,-h,0,h),bright,mid,dark),1,rim);
    ink(p,bright,1.85,.78,rim);
    for (let j=0;j<12;j++){
      const a=j*TAU/12+i;
      p.beginPath();
      p.moveTo(-w*.1,1);p.quadraticCurveTo(w*.4*cos(a-.18),h*.42*sin(a),w*.94*cos(a),h*.9*sin(a));
      ink(p,c('c7da93'),1,.38);
    }
    oval(p,-w*.1,0,4,2,bright);
    p.beginPath();
    p.ellipse(0,3,w*.96,h*1.32,0,.29,1.56);
    ink(p,c('d2ebbe'),1.3,.65);
    p.restore();
  }
}

// 新抽的荷叶还卷着，背光透出一道金线。莲蓬的果实沿椭圆面排列。
function shoot(p,c,kind) {
  const dark=c('13504a'),rim=c('ecdd87'),bright=c('a4b94b');
  if(kind===13){
    p.beginPath();p.moveTo(0,0);
    p.bezierCurveTo(-19,-33,-16,-84,-2,-111);
    p.bezierCurveTo(4,-89,27,-43,0,0);
    paint(p,wash(p.createLinearGradient(-14,0,11,0),bright,c('557c42'),dark,bright));
    ink(p,dark,1.2);
    p.beginPath();p.moveTo(0,-7);p.bezierCurveTo(9,-42,-8,-37,-2,-111);
    ink(p,rim,2);
    return;
  }
  p.beginPath();p.moveTo(-53,-51);p.quadraticCurveTo(-38,-15,0,2);
  p.quadraticCurveTo(37,-8,53,-51);
  paint(p,wash(p.createLinearGradient(-37,-47,-7,-6),bright,c('638539'),dark));
  for(let i=-3;i<=3;i++){
    p.beginPath();p.moveTo(i*15,-50);p.quadraticCurveTo(i*12,-24,0,0);
    ink(p,rim,1.3,.52);
  }
  oval(p,0,-51,54,18,bright);
  oval(p,0,-52,52,16,rim);
  for(let i=0;i<13;i++){
    const r=Math.sqrt(i/12),x=43*cos(2.4*i)*r,y=12*sin(2.4*i)*r-52;
    oval(p,x,y,6,3,dark);
    oval(p,x+1,y+1,3.7,2,bright);
  }
}

// 使用紧贴各个轮廓的取样范围，避免在大块透明区域上重复插值。
function bounds(kind) {
  if(kind===0)return [-104,-48,216,66];
  if(kind===1 || kind===4 || kind===5)return [-112,-74,220,126];
  if(kind<8)return [-112,-104,224,156];
  if(kind===8)return [-117,-98,224,158];
  if(kind===9)return [-48,-110,90,156];
  if(kind<13)return [-122,-40,244,80];
  if(kind===13)return [-20,-115,41,121];
  return [-56,-72,112,79];
}

function sprite(kind,tint) {
  const key=kind+kinds*tint;
  if (sprites[key]) return sprites[key];
  if(tint===0){
    const [x,y,w,h]=bounds(kind);
    const tile=surface(w,h), p=tile.getContext('2d',{willReadFrequently:true});
    p.translate(-x,-y);
    const c=hex=>'#'+hex;
    if(kind<8)leaf(p,c,kind);
    else if(kind<10)bloom(p,c,kind===9);
    else if(kind<13)pads(p,c,kind);
    else shoot(p,c,kind);
    sprites[key]=tile;
    return tile;
  }
  // 只需对已上色的纹理作一次冷暖变换，日夜完全共用轮廓、阴影和细脉。
  const source=sprite(kind,0);
  const {width,height}=source;
  const tile=surface(width,height),p=tile.getContext('2d',{willReadFrequently:true});
  const pixels=source.getContext('2d').getImageData(0,0,width,height);
  const data=pixels.data;
  const glow=kind===8 || kind===9 ? .27 : .026;
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    if (tint===1) {
      data[i]=r*(.19+glow)+.038*g;
      data[i+1]=g*(.322+glow)+b*.085;
      data[i+2]=b*(.41+glow)+g*.265+13;
    } else {
      data[i]=r*1.06+g*.31;
      data[i+1]=g*.79+r*.15;
      data[i+2]=b*.68+.09*r;
    }
  }
  p.putImageData(pixels,0,0);
  sprites[key]=tile;
  return tile;
}

// 先将一种叶形的三种天色混合成一张小图，再供整丛荷叶共享。
const tiles=[];
function tinted(kind,light,amber) {
  let tile=tiles[kind];
  if(!tile){
    const {width,height}=sprite(kind,0);
    const factor=kind===8 ? .8 : kind<8 ? .625 : .5;
    const image=surface(Math.ceil(width*factor),Math.ceil(height*factor));
    const p=image.getContext('2d',{willReadFrequently:true});
    p.globalCompositeOperation='lighter';
    tile=tiles[kind]={image,p};
  }
  if(tile.light===light && tile.amber===amber)return tile.image;
  const {image,p}=tile;
  tile.light=light;tile.amber=amber;
  p.clearRect(0,0,image.width,image.height);
  for(let tint=0;tint<3;tint++) {
    const weight=tint===2 ? amber : (tint ? 1-light : light)*(1-amber);
    if(!weight)continue;
    p.globalAlpha=weight;
    p.drawImage(sprite(kind,tint),0,0,image.width,image.height);
  }
  return image;
}

// 用水深定位叶片中心，再根据窗口比例安排间距。左侧和岸灯下方留出连续的反光带。
function plants(width,depth,scale) {
  const items=[];
  // 每层从远到近排布，先铺一层紧贴水面的浮叶，再穿插高低不同的立叶。
  function bank(rows,floating) {
    for(const [left,center,radius] of rows) {
      // 屏幕变宽时只在每层末尾补叶子，不让整片荷塘突然换位。
      const random=seed(Math.round(center*100000)+1784);
      const r=radius*scale/width;
      const step=max(radius*.18,r*(floating ? 1.77 : 1.84));
      for(let x=left;x<1+r;x+=step){
        const u=x+r*(random()-.5)*.48;
        const y=center+radius*(.26*sin(24*x+center*5)+(random()-.5)*.45);
        const length=radius*(.85+.3*random());
        const kind=(floating ? 10 : 0)+Math.floor(random()*(floating ? 3 : 8));
        const lift=floating ? 0 : length*(.42+.5*random());
        const slant=(random()-.5)*(floating ? .08 : .58);
        items.push({x:u,y,r:length,kind,slant,lift});
      }
    }
  }
  bank([
    [.925,.19,.037],[.851,.254,.054],[.748,.329,.069],
    [.832,.415,.083],[.708,.496,.096],[.645,.575,.098],
    [.7,.67,.124],[.544,.761,.145],[.475,.87,.173]
  ],true);
  bank([
    [.926,.201,.043],[.821,.295,.06],[.879,.35,.069],
    [.782,.405,.074],[.875,.455,.09],[.71,.535,.09],
    [.67,.595,.115],[.717,.692,.14],[.555,.742,.159],
    [.484,.858,.187],[.426,.963,.239],[.375,1.13,.268]
  ],false);
  // 大花、尖苞、初展的新叶和莲蓬单独选位，使下方茎秆露出一小段。
  for(const [x,y,r,kind,slant,lift] of [
    [.952,.278,.079,8,.065,.198], [.903,.258,.06,13,-.19,.19],
    [.775,.36,.062,13,-.175,.21], [.713,.449,.09,9,-.115,.215],
    [.831,.384,.152,8,-.12,.324], [.956,.455,.091,14,.245,.202],
    [.909,.491,.116,9,.225,.249], [.746,.593,.11,14,-.24,.214],
    [.58,.699,.089,13,-.15,.19], [.635,.608,.104,8,.096,.251],
    [.51,.72,.085,12,.017,0], [.69,.411,.048,11,-.018,0],
    [.804,.736,.118,10,.015,0], [.952,.718,.09,11,-.016,0]
  ])items.push({x,y,r,kind,slant,lift});
  return items.sort((a,b)=>a.y+a.lift*scale/depth-b.y-b.lift*scale/depth);
}

let shadow;
function waterShadow() {
  if (shadow) return shadow;
  shadow=surface(128,48);
  const p=shadow.getContext('2d');
  p.scale(1,.375);
  const fill=p.createRadialGradient(64,64,2,64,64,64);
  fill.addColorStop(0,'#00273790');
  fill.addColorStop(.48,'#093c4954');
  fill.addColorStop(1,'#00293700');
  p.fillStyle=fill;
  p.fillRect(0,0,128,128);
  // 细茎入水处的两道碎波，方向与湖面一致，光线在四周逐渐散开。
  p.beginPath();
  p.ellipse(64,56,26,12,0,.15,2.33);
  p.moveTo(24,62);
  p.quadraticCurveTo(33,76,56,77);
  ink(p,'#acf0d1',2.3,.47);
  return shadow;
}

function stem(p,x,y,rootX,rootY,r,day,warm) {
  p.beginPath();
  p.moveTo(rootX,rootY);
  p.bezierCurveTo(rootX,y+(rootY-y)*.38,x,y+(rootY-y)*.35,x,y);
  ink(p,'#082a3c',r*.076);
  if(day)ink(p,'#174344',r*.076,day);
  ink(p,'#c6c375',r*.032,.14+.55*day+.15*warm);
}

// 画布缩放时才更新静态的坐标和花影裁剪范围。
let layout;
function arrange(width,height,horizon) {
  const depth=height-horizon, scale=min(depth,width*.39);
  const grove=plants(width,depth,scale);
  const items=[];
  for (let i=0;i<grove.length;i++) {
    const {x,y,kind,slant,r,lift}=grove[i];
    const flower=kind===8 || kind===9, floating=!lift;
    const radius=r*scale, a=x*width, base=horizon+y*depth, b=base+lift*scale;
    if (a-radius*1.3>width || base-radius*1.3>height)continue;
    const [x0,y0,w,h]=bounds(kind);
    const k=radius/100;
    const reflectedY=b+lift*scale*.25;
    items.push({i,a,b,kind,slant,flower,floating,radius,reflectedY,
      x:x0*k,y:y0*k,w:w*k,h:h*k,
      phase:-x*13-y*3.4, wave:-7*x+i*.42, base,
      bands:flower ? min(12, Math.ceil((height-reflectedY)/(radius*.074))) : 0});
  }
  return {width,height,horizon,items};
}

// 晨昏色最先用到。每帧只补一张，每种天色首次出现时仍保证整组画完。
const preheatOrder=[2,1];
let pending=0;
function preheat() {
  while (pending<kinds*preheatOrder.length) {
    const kind=pending%kinds, tint=preheatOrder[Math.floor(pending/kinds)];
    pending++;
    if (sprites[kind+kinds*tint])continue;
    sprite(kind,tint);
    break;
  }
}

export function drawLotus(ctx,env) {
  const {width,height,horizon,day=1,warm=0,time=0,wind=1}=env;
  if (!(height>horizon && width>0)) return;
  const t=env.still ? 0 : time;
  const light=clamp(day);
  const amber=clamp(warm)*(.52+.45*light);
  if(!layout || layout.width!==width || layout.height!==height || layout.horizon!==horizon) {
    layout=arrange(width,height,horizon);
  } else if(!env.still && pending<kinds*preheatOrder.length)preheat();
  const shadow=waterShadow();
  ctx.save();
  ctx.lineCap='round';
  for (const plant of layout.items) {
    const {i,a,b,kind,slant,flower,floating,radius,reflectedY}=plant;
    // 湖面经由浮叶向岸边传来小波；长茎随风倾斜，叶片再稍晚一点翻转。
    const phase=t*1.62+plant.phase;
    const swell=sin(t*1.28+plant.phase*1.4);
    const breeze=wind*(.71*sin(phase)+.32*sin(2.26*t+plant.wave));
    const offset=radius*(floating ? swell*.045 : breeze*(flower ? .14 : .1)+slant*.55);
    const cx=a+offset, cy=plant.base+radius*(.043*swell+.025*cos(phase+i*.27));
    const angle=slant+(floating ? .027*swell : breeze*(flower ? .065 : .103)-.047*cos(phase));
    const pitch=floating ? 1+.06*cos(phase) : kind<8 ? 1+.085*sin(2.3*t+plant.wave) : 1;
    if(!floating && b<height){
      const spread=radius*(1.18+.1*swell);
      ctx.drawImage(shadow,a-spread,b-radius*.28,spread*2,radius*.65);
    }
    if(flower && plant.bands>0){
      // 风中花影断成细小的水纹，色彩随天光衰减。
      const reflected=tinted(kind,light,amber);
      const step=reflected.height/12;
      ctx.globalAlpha=.12+.21*light;
      for(let band=0;band<plant.bands;band++){
        const shift=radius*.096*sin(phase+band*3.7);
        ctx.drawImage(reflected,0,(11-band)*step,reflected.width,step*.84,
          cx+plant.x+shift,reflectedY+band*radius*.074,plant.w,radius*.062);
      }
      ctx.globalAlpha=1;
    }
    const s=sin(angle), c=cos(angle);
    const foot=flower ? radius*.38 : 0;
    if (!floating)stem(ctx,cx-s*foot,cy+c*foot,a,b,radius,light,amber);
    ctx.save();
    ctx.transform(c,s,-s*pitch,c*pitch,cx,cy);
    const tile=tinted(kind,light,amber);
    ctx.drawImage(tile,plant.x,plant.y,plant.w,plant.h);
    if(kind===2 || kind===6){
      const flash=Math.pow(max(0,sin(phase*1.26+i*1.78)),12);
      if (flash)oval(ctx,-.136*radius,-.084*radius,max(.5,.052*radius),max(.5,.046*radius),'#fffadb',flash*(.33+light*.66));
    }
    ctx.restore();
  }
  ctx.restore();
}

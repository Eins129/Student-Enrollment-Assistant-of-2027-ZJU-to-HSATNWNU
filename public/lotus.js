// 启真湖的近景。花瓣、叶缘和叶脉由曲线绘制，材质只烘焙一次。
// 三种光照共享同一片叶的轮廓，入夜或逆光时只需改变颜料的混合比例。
const {PI, sin, cos, min, max} = Math;
const TAU = 2 * PI;
const sprites = [];
const size = 256;
const clamp = v => min(1, max(0, v));

function paint(p, color, alpha=1) {
  p.globalAlpha=alpha;
  p.fillStyle=color;
  p.fill();
  p.globalAlpha=1;
}
function ink(p, color, width, alpha=1) {
  p.globalAlpha=alpha;
  p.lineWidth=width;
  p.strokeStyle=color;
  p.stroke();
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
function leaf(p,c,k) {
  const tilt=[.21,.34,.47,.54,.42,.27,.5,.41][k];
  const roll=[.15,.21,.28,.36,.1,.27,.26,.4][k];
  const phi=k*2.61;
  const colors=[
    ['184b53','327b6b','87b974'],['164957','3a8770','bad575'],
    ['134244','6b9b40','cad669'],['124156','357c6e','9dc885'],
    ['102f40','1e5d59','6ba570'],['245553','5c9956','c5d566'],
    ['123d50','327a75','83b4a2'],['164552','468a4e','bcd868']
  ][k].map(c);
  const edge=c('e7ee9a');
  const [shadow,green,light]=colors;
  function at(a,t=1) {
    const r=100*t*(1+.043*cos(3*a+phi)+.039*sin(5*a-phi)+.015*cos(13*a+phi));
    const x=r*cos(a);
    const waves=min(1,tilt/.41)*(.104*cos(3*a-phi)+.064*sin(5*a+phi)+.024*cos(11*a)+.012*sin(19*a+phi));
    return [x,r*(tilt*sin(a)-roll*t+.087*sin(2*a+phi)*t+waves*t*t)];
  }
  function contour(a,b,n,t=1) {
    for(let i=0;i<=n;i++)p.lineTo(...at(a+(b-a)*i/n,t));
  }
  // 翻卷边缘下方的青绿色背面。
  p.save();
  p.translate(0,3);
  p.beginPath();
  contour(0,TAU,136);
  paint(p,shadow);
  ink(p,c('0b3c41'),1.6,.7);
  p.restore();
  p.beginPath();
  contour(0,TAU,148);
  p.closePath();
  paint(p,wash(p.createLinearGradient(-22,36,29,-54),shadow,green,light));
  ink(p,shadow,1.3);
  p.save();
  p.clip();
  const n=18;
  for(let i=0;i<n;i++) {
    const a=(i+.24)*TAU/n+phi;
    const b=a+TAU/n;
    const ridge=at(a);
    const shade=at(b);
    p.beginPath();
    p.moveTo(0,0);
    contour(a,b,9);
    paint(p,wash(p.createLinearGradient(...ridge,...shade),light,green,shadow),.26);
    p.beginPath();
    p.moveTo(0,0);
    p.quadraticCurveTo(...at(a-.028,.53),...at(a,.98));
    ink(p,edge,1.07,.44);
    for (let j=0;j<4;j++) {
      const t=.29+.155*j;
      p.beginPath();
      p.moveTo(...at(a-.012,t));
      p.quadraticCurveTo(...at(a+.055,t+.14),...at(a+.16,t+.21));
      ink(p,light,.69,.42);
    }
  }
  oval(p,0,0,17,8,shadow,.23);
  oval(p,0,0,6,3.4,light,.83);
  p.restore();
  p.beginPath();
  contour(PI+.05,TAU+.34,88);
  ink(p,edge,2.4,.75);
  p.beginPath();
  contour(4.52,5.65,32);
  ink(p,c('ffffd4'),1.9,.85);
  // 在卷起的一侧，可见部分较深的叶背及筋线。
  if (k===3 || k===7 || k===5) {
    p.beginPath();
    contour(.1,3.01,66);
    p.quadraticCurveTo(-30,51,12,39);
    p.quadraticCurveTo(73,26,...at(.1));
    paint(p,wash(p.createLinearGradient(50,-22,26,39),green,shadow,c('102f3a')));
    for(let i=0;i<14;i++) {
      const a=.29+.186*i;
      p.beginPath();
      p.moveTo(...at(a));
      p.quadraticCurveTo(56*cos(a),25,0,39);
      ink(p,light,.95,.33);
    }
    p.beginPath();
    contour(.1,3.01,66);
    ink(p,light,2.1);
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


// 傍晚微暖，夜晚保留青蓝色高光及花瓣的粉色，避免统一调低透明度。
function sprite(kind,tint) {
  const key=kind+10*tint;
  if (sprites[key]) return sprites[key];
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const p=tile.getContext('2d');
  p.translate(size/2,size/2);
  const palette=new Map();
  const c=hex=>{
    if (palette.has(hex)) return palette.get(hex);
    let [r,g,b]=hex.match(/../g).map(v=>parseInt(v,16));
    if (tint===1) {
      const glow=kind>=8 ? .27 : .026;
      [r,g,b]=[r*(.19+glow)+.038*g,g*.322+b*.085+g*glow,b*.41+g*.265+13+b*glow];
    }
    if (tint===2) [r,g,b]=[r*1.06+g*.31,g*.79+r*.15,b*.68+.09*r];
    const result='rgb('+[r,g,b].map(Math.round).join(',')+')';
    palette.set(hex,result);
    return result;
  };
  if(kind<8)leaf(p,c,kind);
  else bloom(p,c,kind===9);
  sprites[key]=tile;
  return tile;
}

// 在水带里布置疏密不同的叶丛，近大远小，左侧让出灯光的倒影。
function plants() {
  const items=[];
  const rows=[
    [.855,.245,.039,10],[.784,.338,.056,12],[.815,.472,.067,9],
    [.835, .28, .046, 9], [.78,.39,.081,9], [.737,.53,.10,9],
    [.668,.653,.113,10], [.59,.756,.145,9], [.546,.885,.186,9],
    [.43,1,.231,8], [.382,1.19,.29,7]
  ];
  for (const [left,distance,radius,n] of rows) {
    for (let i=0;i<n;i++) {
      const j=items.length;
      const x=left+(i+.32*cos(2.4*j))*(1.06-left)/(n-1);
      const y=distance+.044*sin(j*4.18)+.019*cos(i*2.52);
      const r=radius*(.97+.19*sin(j*1.21));
      const group=(j*3+Math.floor(j/7))%8;
      items.push({x,y,r,kind:group,slant:.22*sin(j*2.17),lift:r*(.46+.28*sin(2.39*j))});
    }
  }
  items.push(
    {x:.955,y:.426,r:.081,kind:8,slant:.12,lift:.175},
    {x:.712,y:.687,r:.091,kind:9,slant:-.12,lift:.18},
    {x:.822,y:.704,r:.153,kind:8,slant:-.104,lift:.273},
    {x:.9,y:.814,r:.146,kind:9,slant:.236,lift:.237},
    {x:.613,y:.918,r:.095,kind:8,slant:.153,lift:.18}
  );
  return items.sort((a,b)=>a.y-b.y);
}
const grove=plants();
let shadow;
function waterShadow() {
  if (shadow) return shadow;
  shadow=document.createElement('canvas');
  shadow.width=128;
  shadow.height=48;
  const p=shadow.getContext('2d');
  p.scale(1,.375);
  const fill=p.createRadialGradient(64,64,2,64,64,64);
  fill.addColorStop(0,'#002737bc');
  fill.addColorStop(.48,'#093c49a0');
  fill.addColorStop(1,'#00293700');
  p.fillStyle=fill;
  p.fillRect(0,0,128,128);
  return shadow;
}

function stem(p,x,y,rootX,rootY,r,day,warm) {
  p.beginPath();
  p.moveTo(rootX,rootY);
  p.bezierCurveTo(rootX,y+(rootY-y)*.38,x,y+(rootY-y)*.35,x,y);
  ink(p,'#082a3c',r*.076);
  ink(p,'#174344',r*.076,day);
  ink(p,'#c6c375',r*.032,.14+.55*day+.15*warm);
}

export function drawLotus(ctx,env) {
  const {width,height,horizon,day=1,warm=0,time=0,wind=1}=env;
  const depth=height-horizon;
  if (!(depth>0 && width>0)) return;
  const t=env.still ? 0 : time;
  const scale=min(depth,width*.29);
  const light=clamp(day);
  const amber=clamp(warm)*(.52+.45*light);
  ctx.save();
  ctx.lineCap='round';
  for (let i=0;i<grove.length;i++) {
    const plant=grove[i];
    const {x,y,kind,slant,r,lift}=plant;
    const flower=kind>=8;
    const radius=r*scale;
    const a=x*width, b=horizon+y*depth;
    if (a-radius*1.3>width || b-(lift+r)*scale>height) continue;
    // 同一阵风依次经过叶丛，叶间有小幅相位差。
    const phase=t*1.62-x*13-y*3.4;
    const breeze=wind*(.74*sin(phase)+.35*sin(2.26*t-7*x+i*.42));
    const offset=radius*(breeze*(flower ? .13 : .11)+slant*.55);
    const cx=a+offset, cy=b-lift*scale+radius*.043*cos(phase+i*.27);
    const angle=slant+breeze*(flower ? .074 : .113);
    const d=radius*size/100;
    // 浮叶下缘与细茎接触水面处会留下不规则的暗影。
    ctx.drawImage(waterShadow(),a-radius*1.22,b-radius*.26,radius*2.44,radius*.65);
    if (lift>.029) {
      ctx.beginPath();
      ctx.ellipse(a,b+1,.53*radius,.09*radius,0,.18,2.67);
      ink(ctx,'#c4e4bc',.8,.08+.18*light);
    }
    if(flower){
      // 风中花影断成细小的水纹，色彩随天光衰减。
      const reflected=sprite(kind,0);
      ctx.globalAlpha=.12+.21*light;
      for(let band=0;band<12;band++){
        const shift=radius*.096*sin(phase+band*3.7);
        ctx.drawImage(reflected,0,192-16*band,size,14,
          cx-d*.5+shift,b+lift*scale*.36+band*d*.029,d,d*.025);
      }
      ctx.globalAlpha=1;
    }
    const foot=flower ? radius*.38 : 0;
    if (lift>.007) stem(ctx,cx-sin(angle)*foot,cy+cos(angle)*foot,a,b,radius,light,amber);
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(angle);
    const draw=tint=>ctx.drawImage(sprite(kind,tint),-d*.5,-d*.5,d,d);
    draw(light===1 ? 0 : 1);
    if (light>0 && light<1) {
      ctx.globalAlpha=light;
      draw(0);
    }
    if (amber>0) {
      ctx.globalAlpha=amber;
      draw(2);
    }
    if(kind===2 || kind===6){
      const flash=Math.pow(max(0,sin(phase*1.26+i*1.78)),12);
      oval(ctx,-.136*radius,-.084*radius,max(.5,.052*radius),max(.5,.046*radius),'#fffadb',flash*(.33+light*.66));
    }
    ctx.restore();
  }
  ctx.restore();
}

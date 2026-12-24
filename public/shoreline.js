import {smooth,glow,seed,surface} from './sky.js';

// 尺度与所有地标都取自实景转绘的《湖畔晴光》（1672×941）。
// 保留屋顶、路缘、棕榈树及原有灯具，不在另一个背景上重新摆放建筑或灯。
import {lamps,unlitShore} from './lamps.js';
const bank=620, top=370, left=418, W=1672-left,H=bank-top;
const rim=new Path2D(`
 M425 618 L438 605 L427 565 L474 522 L529 523 L545 536 L545 504
 Q564 495 610 494 L612 486 L626 484 L632 481 L653 481 L653 475 L659 475 L660 479
 Q744 470 789 492 L789 486 L790 486 L791 493 Q812 500 814 506 L814 527 L830 535
 L854 536 L855 533 L860 533 L861 536 L871 537 L872 524 L885 525 L885 479
 L955 479 L955 443 L966 440 L972 374 L976 440 L989 444 L989 482 L1068 482 L1068 548
 C1106 513 1172 478 1261 462 L1258 414 Q1265 411 1288 424 L1290 457 L1318 453
 L1313 401 Q1321 396 1347 412 L1349 448 C1450 424 1576 439 1641 502
 L1641 489 L1672 480 L1672 622 L425 622 Z`);
const local=()=>surface(W,H);
const glassRoof=new Path2D(`M1077 545 C1136 496 1260 458 1372 444
 Q1550 416 1638 508 L1434 516 L1264 535 Z`);


// 只初始化一次材质。用画中明暗决定反光强度，区分室内暖光、玻璃与不透光的树冠。
export function materials(texture) {
  const day=local(), evening=local(), night=local(), lamp=local();
  const c=day.getContext('2d',{willReadFrequently:true});
  c.save();
  c.translate(-left,-top);
  c.clip(rim);
  c.drawImage(texture,0,0);
  const unlit=unlitShore(texture,surface);
  c.drawImage(unlit.strip,unlit.x,unlit.y);
  c.restore();
  const base=c.getImageData(0,0,W,H), amber=c.createImageData(W,H), blue=c.createImageData(W,H);
  const bulbs=c.createImageData(W,H);
  const random=seed(2026), points=[];
  for(let y=top;y<bank;y++)for(let x=left;x<1672;x++){
    const k=((y-top)*W+x-left)*4;
    const src=base.data;
    if(!src[k+3])continue;
    const r=src[k],g=src[k+1],b=src[k+2];
    const intensity=.25*r+.58*g+.17*b;
    const globe=Math.hypot(x-971,y-456);
    const mast=x>=964 && x<=977 && y>=377 && y<557;
    const palms=x>=885 && x<=1068 && y<=548;
    if (globe<15.7) {
      const bright=smooth(120,218,intensity);
      bulbs.data.set([255,162+bright*47,57+bright*67,bright*251],k);
      if(bright>.62 && x%2===0 && y%2===0) {
        points.push({x,y,r:globe,angle:Math.atan2(y-456,x-971),phase:random()*Math.PI*2});
      }
    } else if (mast && Math.abs(x-971)<.75+(y-376)*.019) {
      // 保留白色渐细主杆。
    } else if ((x<545 && y<603)||(x>1640&&y<505)||palms||y<475||(x>814&&x<833&&y<534)) {
      // 从棕榈叶与网架之间透出实时天空。
      if ((palms || x<545 || x>1640) && intensity<188 && g>r-14 && g>b+16) {
        // 叶缘反光
      } else if (palms || x<545 || x>1640 || x>=955 && x<989) {
        const feather=smooth(196,119,intensity);
        src[k+3]*=feather;
        if(palms && y<522 && b>g-14 && r>g-17) src[k+3]*=smooth(172,100,intensity);
        if(palms && y<490 && !mast)src[k+3]=0;
      }
    }
    if(!src[k+3])continue;
    const v=intensity/255;
    const windowLight=smooth(8,67,r-b)*smooth(150,237,g);
    const roof=(x>1068&&y>430&&y<548&&b>r);
    const glass=(roof ? .93:1);
    const glow=windowLight*(x<833||y>490 ? 1:.22);
    const shadow=blue.data, gold=amber.data;
    shadow[k]=4+.129*r*v+207*glow;
    shadow[k+1]=14+.31*g*v+119*glow;
    shadow[k+2]=36+.53*b*glass+24*glow;
    gold[k]=.85*r+45*v;
    gold[k+1]=.56*g+17+25*glow;
    gold[k+2]=.47*b+35;
    shadow[k+3]=gold[k+3]=src[k+3];
  }
  c.putImageData(base,0,0);
  evening.getContext('2d').putImageData(amber,0,0);
  night.getContext('2d').putImageData(blue,0,0);
  lamp.getContext('2d').putImageData(bulbs,0,0);
  return {day,evening,night,lamp,points};
}

function illuminate(ctx,e,m) {
  const {time,streetPower,altitude}=e;
  const dim=1-smooth(-.1,.18,altitude);
  if(e.bright>.005){
    // 弧形玻璃幕墙上的窄反光由日照方位决定。它会同屋顶一起投映到湖里。
    const x=1365-308*Math.cos((e.phase-6)*Math.PI/12);
    const glint=ctx.createLinearGradient(x-107,510,x+74,579);
    for(const [p,color] of [[0,'#ffea9700'],[.37,'#fff4ae72'],[.52,'#fffceded'],[.61,'#fffdf646'],[1,'#fcfdff00']]){
      glint.addColorStop(p,color);
    }
    ctx.save();
    ctx.clip(glassRoof);
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=e.bright*(.49+.04*Math.cos(time*.83));
    ctx.fillStyle=glint;
    ctx.fillRect(1068,428,572,128);
    ctx.restore();
  }
  if(!dim)return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=dim*.7;
  ctx.strokeStyle='#ffce83';ctx.lineWidth=1.3;
  ctx.stroke(new Path2D('M1068 548 C1116 502 1200 472 1262 462 M1262 462 Q1516 390 1656 526 M545 505 Q615 480 813 505 M438 613 Q787 613 1113 612'));
  ctx.fillStyle='#ffd28b';
  for (let i=0;i<23;i++) {
    const x=558+11*i;
    const light=1-smooth(-.115,.08,altitude+.046*Math.sin(3*i));
    ctx.globalAlpha=light*(.39+.29*Math.sin(7*i)+.05*Math.sin(time*.61+i));
    ctx.fillRect(x,515+Math.abs(12-i)*.36,8,10);
  }
  for(let i=0;i<10;i++){
    ctx.globalAlpha=dim*(.29+.18*Math.cos(time*.33+i*6.7));
    ctx.fillRect(872+4*i,555,2.5,7);
    ctx.fillRect(1327+6.5*i,489-1.1*i,5,5);
  }
  if(streetPower>0){
    ctx.globalAlpha=streetPower*.84;
    ctx.strokeStyle="#ffdd95";ctx.lineWidth=2.1;
    ctx.beginPath();ctx.moveTo(1505,547);ctx.lineTo(1672,535);ctx.stroke();
  }
  for(const [i,[x,y,r]] of lamps.entries()){
    if(!streetPower)break;
    const k=smooth(i*.014,.69+i*.017,streetPower)*(.91+.048*Math.sin(time*1.65+i*2.34));
    ctx.globalAlpha=k;
    glow(ctx,x,y,r*5.5,[[0,'#fff9c7'],[.16,'#ffd35bb5'],[.49,'#fb972c46'],[1,'#f7892000']]);
    ctx.fillStyle='#ffdf9b';
    ctx.beginPath();ctx.arc(x,y,r*.87,0,Math.PI*2);ctx.fill();
  }
  if (e.lampPower>0)starlight(ctx,e,m);
  ctx.restore();
}

// 细长的衍射光线从灯泡出发，越靠尖端越淡。
function beam(ctx,x,y,angle,length,spread,color) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const endX=x+dx*length,endY=y+dy*length;
  const falloff=ctx.createLinearGradient(x,y,endX,endY);
  falloff.addColorStop(0,color);
  falloff.addColorStop(.26,color+'82');
  falloff.addColorStop(1,color+'00');
  ctx.fillStyle=falloff;
  ctx.beginPath();
  ctx.moveTo(x-dy*spread,y+dx*spread);
  ctx.lineTo(endX,endY);
  ctx.lineTo(x+dy*spread,y-dx*spread);
  ctx.closePath();
  ctx.fill();
}

function starlight(ctx,e,m) {
  const {time:t,lampPower:power}=e;
  // 琥珀色近晕过渡到冷蓝色外晕，内圈留暗，保住实景网架的空隙。
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=power;
  glow(ctx,971,456,143,[[0,'#649aff0d'],[.33,'#76b5ff34'],[.62,'#7197fa12'],[1,'#6f97ff00']]);
  glow(ctx,971,456,76,[[0,'#ffd44a48'],[.18,'#ffbc4e5a'],[.26,'#ffac3a80'],[.53,'#ff953439'],[1,'#ff7c2000']]);
  glow(ctx,971,456,31,[[0,'#fff5a935'],[.46,'#ffdd753b'],[.52,'#ffd58459'],[1,'#ffdc4300']]);
  const shaft=ctx.createLinearGradient(0,389,0,562);
  shaft.addColorStop(0,'#b2bdff00');
  shaft.addColorStop(.4,'#fff4cba8');
  shaft.addColorStop(1,'#c1d5ff00');
  ctx.fillStyle=shaft;ctx.fillRect(970,389,1.6,173);
  // 水平衍射较长，斜向短光芒与灯罩边缘相接，避免整盏灯同时明灭。
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const pulse=.5+.5*Math.cos(t*1.43+i*2.5);
    const main=i%8===0;
    const len=main ? 110 : i%2 ? 17 : 39;
    ctx.globalAlpha=power*(main?.5:.27)*(.52+.48*pulse);
    beam(ctx,971+14*Math.cos(a),456+14*Math.sin(a),a,len*(.74+.34*pulse),main?1.72:1.34,i%3?'#ffdfa4':'#acf7ff');
  }
  // 只点亮原图中网架的高光像素。点亮顺序由中心到边沿，明暗沿经纬线流动。
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=power*.71;
  ctx.drawImage(m.lamp,955-left,440-top,32,32,955,440,32,32);
  ctx.globalCompositeOperation='source-over';
  for(const {x,y,r,angle,phase} of m.points) {
    const wave=.5+.5*Math.sin(2*angle-r*.22-t*1.82);
    const lift=smooth(.21*r/16,.65+.28*r/16,power);
    const spark=(.5+.5*Math.cos(t*2.55+phase))**4;
    ctx.globalAlpha=lift*(.51+.35*wave+.14*spark);
    ctx.fillStyle=spark>.76 ? '#fffcf5' : wave>.51 ? '#fffbd9' : '#ffd370';
    ctx.beginPath();
    ctx.arc(x,y,.55+.33*wave+.32*spark,0,Math.PI*2);ctx.fill();
  }
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=power*(.83+.13*Math.sin(t*1.92));
  glow(ctx,971,456,16,[[0,'#fffedc46'],[.57,'#ffe6b324'],[1,'#ffbc5100']]);
  for(const [i,[x,y]] of [[965,444],[981,450],[974,467],[958,456],[968,455],[982,462]].entries()){
    const flash=(.5+.5*Math.cos(t*1.92+i*2.39))**6;
    const lit=power*(.16+.84*flash);
    if(lit<.02)continue;
    ctx.globalAlpha=lit*.94;
    glow(ctx,x,y,5+5*flash,[[0,'#fffceade'],[.23,'#ffca66ae'],[1,'#ffa94400']]);
    for(let j=0;j<4;j++){
      const angle=j*Math.PI*.5+(i%2?.18:.74);
      beam(ctx,x,y,angle,(j%2?8:12)*(1+flash),.93,'#fff4cf');
    }
  }
}

function promenade(ctx,t,lights) {
  const start=547,end=1075;
  for (const [i,offset] of [.17,.17,.74,.43].entries()) {
    const sign=i===2 ? -1 : 1;
    const size=12.2*(i===1?.94:1);
    const pace=i<2 ? .85 : i===2 ? .76 : .93;
    const p=(offset+t*pace*10.5/(end-start))%1;
    const u=sign>0 ? start+(end-start)*p : end-(end-start)*p;
    const phase=t*pace*6.6+offset*7+i;
    const stride=Math.sin(phase);
    const hip=-.49+.035*Math.abs(stride);
    ctx.save();
    ctx.translate(u-(i===1 ? size*.83 : 0),609);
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
    const ink=lights>.5?'#09152b':'#203857';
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


// 灯罩与水汽相遇时的散射。横向柔化每束光的边缘，沿光程衰减，遮挡由下一个校园图层完成。
let cone;
function haze(ctx,e) {
  if(!e.lampPower)return;
  if(!cone){
    cone=surface(96,256);
    const c=cone.getContext('2d');
    const image=c.createImageData(96,256);
    for(let y=0,k=0;y<256;y++)for(let x=0;x<96;x++,k+=4){
      const d=y/255;
      const across=(x-47.5)/(5+d*43);
      const center=Math.exp(-across*across*4.6);
      const rays=.83+.13*Math.cos(across*18)+.04*Math.cos(across*34);
      image.data[k]=255-55*d;
      image.data[k+1]=222+14*d;
      image.data[k+2]=159+96*d;
      image.data[k+3]=255*center*rays*(1-d)**1.63*smooth(0,.13,d);
    }
    c.putImageData(image,0,0);
  }
  ctx.save();
  ctx.translate(971,456);
  ctx.globalCompositeOperation='screen';
  const t=e.time;
  for(const [i,[angle,length,width,alpha]] of [
    [.51,155,69,.55],[.86,214,45,.25],[-.68,236,73,.42],[-1.09,166,38,.32],
    [1.94,164,67,.26],[2.37,242,74,.4],[2.72,166,23,.35],
    [-2.09,208,102,.28],[-2.41,190,28,.36],[-2.87,229,53,.35]
  ].entries()) {
    ctx.save();
    ctx.rotate(angle+.023*Math.sin(.35*t+i*9));
    ctx.globalAlpha=e.lampPower*(.77+.2*Math.cos(.75*t+i*3.7))*alpha;
    ctx.drawImage(cone,-width*.5,3,width,length);
    ctx.restore();
  }
  ctx.fillStyle='#ffe8ae';
  for(let i=0;i<32;i++){
    const a=i*2.4+.056*t,r=24+(i*91%102)+7*Math.sin(t*.6+i);
    const v=(.5+.5*Math.cos(t*1.4+i*13))**3;
    ctx.globalAlpha=e.lampPower*v*(1-r/170)*.8;
    ctx.beginPath();ctx.arc(r*Math.sin(a),r*Math.cos(a),.72+.54*v,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

export function campus(ctx,e,m) {
  const s=e.scale;
  ctx.save();
  ctx.translate(e.width-1672*s,e.horizon-bank*s);
  ctx.scale(s,s);
  haze(ctx,e);
  ctx.drawImage(m.day,left,top);
  if(e.warm>.001){
    ctx.globalAlpha=e.warm*.94;
    ctx.drawImage(m.evening,left,top);
  }
  if(e.day<1){
    ctx.globalAlpha=1-e.day;
    ctx.drawImage(m.night,left,top);
  }
  ctx.globalAlpha=1;
  illuminate(ctx,e,m);
  promenade(ctx,e.time,e.lights);
  ctx.restore();
}

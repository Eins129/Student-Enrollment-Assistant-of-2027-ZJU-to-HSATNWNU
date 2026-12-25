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


// 以原画网架的中心、球径和主杆为准。按略微仰视的方向投影球面上的环箍、经线和灯座。
// 只有约三十像素的灯球用高倍率绘制，随后降采样。灯座按球面方位缓存，避免逐帧重画网格。
function crown(){
  const detail=4, radius=14.7, tilt=.108;
  const make=()=>{
    const c=surface(40*detail,40*detail).getContext('2d');
    c.scale(detail,detail);
    c.translate(20,20);
    return c;
  };
  const frame=make(), lit=make();
  const points=[], random=seed(1897);
  const point=(a,b)=>{
    const r=radius*Math.cos(b), z=r*Math.cos(a);
    return [r*Math.sin(a),radius*Math.sin(b)*Math.cos(tilt)+z*Math.sin(tilt)];
  };
  const metal=frame.createLinearGradient(-9,-12,9,12);
  for(const [offset,color] of [[0,'#435168'],[.24,'#9caaac'],[.45,'#455870'],[.75,'#233755'],[1,'#748691']])
    metal.addColorStop(offset,color);
  function rib(project,weight){
    frame.beginPath();
    for(let i=0;i<=32;i++)frame.lineTo(...project((i/32-.5)*Math.PI));
    frame.lineWidth=weight;
    frame.strokeStyle=metal;
    frame.stroke();
    frame.lineWidth=.18;
    frame.strokeStyle='#f2f7f984';
    frame.stroke();
  }
  for(let i=-6;i<=6;i++)rib(b=>point(i*Math.PI/12,b),i%3?.44:.72);
  for(let row=-5;row<=5;row++){
    const b=row*Math.PI/12;
    rib(a=>point(a,b),row%3?.55:.78);
    const count=Math.round(12*Math.cos(b));
    for(let i=0;i<=count;i++){
      const a=(i/count-.5)*Math.PI;
      const [x,y]=point(a,b);
      const depth=Math.cos(a)*Math.cos(b);
      const r=.64+depth*.47;
      const angle=Math.atan2(y,x);
      // 日景保留灯碗的暗沿，玻璃上仅有朝左上方的天光反射。
      frame.fillStyle='#263744e3';
      frame.beginPath();frame.arc(x,y,r+.27,0,Math.PI*2);frame.fill();
      frame.fillStyle='#c7d3d8';
      frame.beginPath();frame.arc(x-.1,y-.16,r*.83,0,Math.PI*2);frame.fill();
      frame.fillStyle='#fffef5';
      frame.beginPath();frame.arc(x-.28*r,y-.41*r,.42*r,0,Math.PI*2);frame.fill();
      const hue=random();
      glow(lit,x,y,r*1.97,[[0,'#fffcec'],[.25,hue>.7?'#fffbdb':'#ffe999'],[.52,hue>.7?'#ffcf78':'#ff992e'],[1,'#ff922600']]);
      points.push({x,y,r,depth,angle,phase:random()*Math.PI*2});
    }
  }
  // 为常用像素密度保留预滤过的纹理，缩到手机尺寸时灯珠仍有明暗层次。
  function reduce(c){
    const texture=surface(60,60);
    const brush=texture.getContext('2d');
    brush.imageSmoothingQuality='high';
    brush.drawImage(c.canvas,0,0,60,60);
    return [texture,c.canvas];
  }
  // 选择靠近六个方向的实际灯芯作为耀斑起点，星芒跟着灯座而非落在网孔中。
  const accents=[[-6,-12],[10,-6],[3,11],[-13,0],[-3,-1],[11,6]].map(([x,y])=>{
    const distance=p=>(p.x-x)**2+(p.y-y)**2;
    return points.reduce((best,p)=>distance(p)<distance(best)?p:best);
  });
  return {frame:reduce(frame),lit:reduce(lit),points,accents};
}

// 只初始化一次材质。用画中明暗决定反光强度，区分室内暖光、玻璃与不透光的树冠。
export function materials(texture) {
  const day=local(), evening=local(), night=local();
  const c=day.getContext('2d',{willReadFrequently:true});
  c.save();
  c.translate(-left,-top);
  c.clip(rim);
  c.drawImage(texture,0,0);
  const unlit=unlitShore(texture,surface);
  c.drawImage(unlit.strip,unlit.x,unlit.y);
  c.restore();
  const base=c.getImageData(0,0,W,H), amber=c.createImageData(W,H), blue=c.createImageData(W,H);
  for(let y=top;y<bank;y++)for(let x=left;x<1672;x++){
    const k=((y-top)*W+x-left)*4;
    const src=base.data;
    if(!src[k+3])continue;
    const r=src[k],g=src[k+1],b=src[k+2];
    const intensity=.25*r+.58*g+.17*b;
    const globe=Math.hypot(x-971,y-456);
    const mast=x>=964 && x<=977 && y>=377 && y<557;
    const palms=x>=885 && x<=1068 && y<=548;
    if (globe<15.7 || (mast && Math.abs(x-971)<.75+(y-376)*.019)) {
      // 保留原画的灯球、网架和渐细主杆。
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
  return {day,evening,night,crown:crown()};
}

function illuminate(ctx,e) {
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
  ctx.restore();
}

// 把光刺的纵向衰减和横向柔边预存在小纹理里。长光刺在末端逐渐变细、融入天空。
const streaks=new Map();
function beam(ctx,x,y,angle,length,spread,color) {
  let streak=streaks.get(color);
  if(!streak){
    streak=surface(96,24);
    const c=streak.getContext('2d');
    c.fillStyle=color;
    c.fillRect(0,0,96,24);
    const image=c.getImageData(0,0,96,24);
    for(let j=0;j<24;j++)for(let i=0;i<96;i++){
      const u=i/95,v=(j-11.5)/(9-5*u);
      image.data[4*(j*96+i)+3]=255*(1-u)**1.45*Math.exp(-v*v*2.6);
    }
    c.putImageData(image,0,0);
    streaks.set(color,streak);
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(streak,0,-2*spread,length,4*spread);
  ctx.restore();
}

// 灯杆与灯冠先受天光，入夜后才出现散射和星芒。整组效果参与当帧湖面反射。
function starlight(ctx,e,m) {
  const {time:t,lampPower:power,day}=e;
  const detail=e.scale*(e.dpr||1)>1.55?1:0;
  ctx.save();
  ctx.translate(971,456);
  ctx.globalCompositeOperation='source-over';
  // 贴着原画的锥形金属杆补两侧反光，主杆在棕榈树前终止。
  ctx.fillStyle='#c8e2f9';
  ctx.globalAlpha=.42+.26*day;
  ctx.beginPath();ctx.moveTo(.5,-77);ctx.lineTo(-1.7,-14);ctx.lineTo(-.9,-14);
  ctx.closePath();ctx.fill();
  ctx.fillRect(-2.4,14,.82,25);
  ctx.globalAlpha=1;
  for(const y of [-14.85,14.5]){
    ctx.fillStyle='#374759';ctx.fillRect(-3.35,y-.69,6.7,1.42);
    ctx.fillStyle='#cfdae3';ctx.fillRect(-3.2,y-.63,4.6,.5);
  }
  ctx.globalAlpha=.53+.39*day;
  ctx.drawImage(m.frame[detail],-20,-20,40,40);
  if(!power){ctx.restore();return;}
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=power;
  glow(ctx,0,0,148,[[0,'#74a1ff0b'],[.29,'#77c6ff39'],[.63,'#79b4ff13'],[1,'#6f97ff00']]);
  glow(ctx,0,0,89,[[0,'#ffcb5a15'],[.16,'#ffce7239'],[.23,'#ffae389a'],[.48,'#ff8d3457'],[1,'#ff842000']]);
  glow(ctx,0,0,37,[[0,'#ffd89a10'],[.3,'#ffca7a26'],[.43,'#ffdf916c'],[.65,'#ffb24919'],[1,'#ff9c3400']]);
  const shaft=ctx.createLinearGradient(0,-66,0,94);
  shaft.addColorStop(0,'#b2bdff00');shaft.addColorStop(.41,'#fff7e0bb');shaft.addColorStop(1,'#e2b27400');
  ctx.fillStyle=shaft;ctx.fillRect(-.93,-66,1.47,160);
  // 从灯罩边缘衍射，左右淡蓝长芒与细金芒分开起落。
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const pulse=.5+.5*Math.cos(t*1.24+i*2.5);
    const main=i%8===0;
    const len=main ? 126 : i%2 ? 19 : 46;
    ctx.globalAlpha=power*(main?.57:.4)*(.52+.48*pulse);
    const x=14*Math.cos(a),y=14*Math.sin(a);
    if(main)beam(ctx,x,y,a,len*1.2,2.7,'#649ec8');
    beam(ctx,x,y,a,len*(.74+.34*pulse),main?.91:1.12,i%3?'#ffe5aa':'#bcf5ff');
  }
  ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=power;
  ctx.drawImage(m.lit[detail],-20,-20,40,40);
  // 每颗灯珠随经度和朝向陆续点亮。只在局部叠加高光，保留暗部网架。
  ctx.globalCompositeOperation='lighter';
  for(const {x,y,r,depth,angle,phase} of m.points){
    const wave=.5+.5*Math.sin(angle*2+depth*3.7-t*1.63);
    const spark=(.5+.5*Math.cos(t*2.14+phase))**6;
    const lift=smooth(.25*(1-depth),.95-.28*depth,power);
    ctx.globalAlpha=lift*(.14+.39*wave+.29*spark);
    ctx.fillStyle=wave>.57?'#fffcd9':'#ffb453';
    ctx.beginPath();ctx.arc(x,y,r*(.61+.37*wave+.25*spark),0,Math.PI*2);ctx.fill();
    if(spark<.7 || depth>.66)continue;
    ctx.globalAlpha=lift*(spark-.7)*1.27;
    glow(ctx,x,y,4.8,[[0,'#fff4ad'],[.47,'#ffbc514a'],[1,'#ffa93700']]);
  }
  for(const [i,{x,y}] of m.accents.entries()){
    const flash=(.5+.5*Math.cos(t*1.68+i*2.39))**8;
    const lit=power*(.07+.93*flash);
    if(lit<.02)continue;
    ctx.globalAlpha=lit*.87;
    glow(ctx,x,y,4+5*flash,[[0,'#fffceacb'],[.18,'#ffd07495'],[1,'#ffa94400']]);
    for(let j=0;j<4;j++){
      const angle=j*Math.PI*.5+(i%2?.18:.74);
      beam(ctx,x,y,angle,(j%2?7:12)*(1+flash),.78,'#fff4cf');
    }
  }
  ctx.restore();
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
      const rays=.76+.16*Math.cos(across*18)+.08*Math.cos(across*41);
      image.data[k]=255-83*d;
      image.data[k+1]=212+28*d;
      image.data[k+2]=134+121*d;
      image.data[k+3]=255*center*rays*(1-d)**1.92*smooth(.025,.14,d);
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
    ctx.globalAlpha=e.lampPower*(.87+.16*Math.cos(.75*t+i*3.7))*alpha;
    ctx.drawImage(cone,-width*.5,4,width,length);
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
  illuminate(ctx,e);
  starlight(ctx,e,m.crown);
  promenade(ctx,e.time,e.lights);
  ctx.restore();
}

import {clamp,smooth,glow,seed} from './sky.js';

// 尺度与所有地标都取自实景转绘的《湖畔晴光》（1672×941）。
// 保留屋顶、路缘、棕榈树及原有灯具，不在另一个背景上重新摆放建筑或灯。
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
const local=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
const glassRoof=new Path2D(`M1077 545 C1136 496 1260 458 1372 444
 Q1550 416 1638 508 L1434 516 L1264 535 Z`);
const points=[];
const random=seed(2026);

// 只初始化一次材质。用画中明暗决定反光强度，区分室内暖光、玻璃与不透光的树冠。
export function materials(texture) {
  const day=local(), evening=local(), night=local(), lamp=local();
  const c=day.getContext('2d',{willReadFrequently:true});
  c.save();
  c.translate(-left,-top);
  c.clip(rim);
  c.drawImage(texture,0,0);
  c.restore();
  const base=c.getImageData(0,0,W,H), amber=c.createImageData(W,H), blue=c.createImageData(W,H);
  const bulbs=c.createImageData(W,H);
  points.length=0;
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
      bulbs.data.set([255,222,132,bright*211],k);
      if(bright>.7 && x%2===0 && y%2===0)points.push([x,y,random()*6.28]);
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
    // 白天压低原画中路灯的橙色，傍晚再由发光层接管。
    if(y>=503 && y<596)for(const [lx,ly] of lamps) {
      if(Math.abs(lx-x)>19||Math.abs(ly-y)>19)continue;
      const dim=smooth(19,2,Math.hypot(lx-x,ly-y))*smooth(0,44,r-b+26);
      src[k]-=63*dim;
      src[k+1]-=45*dim;
      src[k+2]-=8*dim;
    }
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
  return {day,evening,night,lamp};
}

const lamps=[[548,577],[576,574],[654,574],[744,574],[785,574],[834,575],[876,576],
  [989,574],[1031,574],[1080,570],[1111,567],[1158,564],[1178,557],[1252,551],[1318,541],[1494,522]];
function illuminate(ctx,e,m) {
  const {time,lights,altitude}=e;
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
    ctx.globalAlpha=dim*(.39+.29*Math.sin(7*i)+.05*Math.sin(time*.61+i));
    ctx.fillRect(x,515+Math.abs(12-i)*.36,8,10);
  }
  for(let i=0;i<10;i++){
    ctx.globalAlpha=dim*(.29+.18*Math.cos(time*.33+i*6.7));
    ctx.fillRect(872+4*i,555,2.5,7);
    ctx.fillRect(1327+6.5*i,489-1.1*i,5,5);
  }
  for(const [i,[x,y]] of lamps.entries()){
    const k=(1-smooth(-.12,.13,altitude+i*.002))*(.83+.11*Math.sin(time*1.65+i*2.34));
    ctx.globalAlpha=k;
    glow(ctx,x,y,i<9?16:22,[[0,'#fff9c7'],[.16,'#ffd35bb5'],[.49,'#fb972c46'],[1,'#f7892000']]);
    ctx.fillStyle='#ffde99';ctx.fillRect(x-1.6,y-1.7,3.2,3.6);
  }
  // 灯泡来自原画网格的高光采样。以球心为起点分批亮起，保留灯泡之间的暗隙。
  const lit=1-smooth(-.146,.077,altitude);
  if(lit>0) {
    ctx.globalAlpha=lit*(.89+.08*Math.sin(time*1.8));
    glow(ctx,971,456,99,[[0,'#ffca5a22'],[.17,'#ffde8252'],[.39,'#ffcc6628'],[1,'#ffa43800']]);
    glow(ctx,971,456,36,[[0,'#ffe97b14'],[.35,'#ffce5018'],[.48,'#ffdb7d38'],[1,'#fbb24f00']]);
    ctx.drawImage(m.lamp,955-left,440-top,32,32,955,440,32,32);
    ctx.fillStyle='#fff4c2';
    for (const [x,y,offset] of points) {
      const amount=clamp(lit*3-Math.hypot(x-971,y-456)/8);
      const twinkle=.56+.44*Math.sin(time*2.25+offset);
      ctx.globalAlpha=amount*(.42+.55*twinkle);
      ctx.beginPath();ctx.arc(x,y,.49+.41*twinkle,0,Math.PI*2);ctx.fill();
    }
    for(const [i,[x,y]] of [[967,445],[982,460],[966,465],[976,451],[960,454]].entries()){
      ctx.globalAlpha=lit*Math.pow(.5+.5*Math.sin(time*1.9+1.35*i),5);
      ctx.fillRect(x-.55,y-6,1.1,12);ctx.fillRect(x-5,y-.55,10,1.1);
    }
    ctx.globalAlpha=lit*.31;
    const shaft=ctx.createLinearGradient(0,408,0,546);
    shaft.addColorStop(0,'#b2bdff00');shaft.addColorStop(.4,'#fff4cb');shaft.addColorStop(1,'#c1d5ff00');
    ctx.fillStyle=shaft;ctx.fillRect(970,408,2,138);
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


export function campus(ctx,e,m) {
  const s=e.scale;
  ctx.save();
  ctx.translate(e.width-1672*s,e.horizon-bank*s);
  ctx.scale(s,s);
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

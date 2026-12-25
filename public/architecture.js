import {glow,smooth,surface} from './sky.js';

// 《湖畔晴光》的原画坐标。三个灯光回路分别控制室内、檐口和双塔。
// 在材质初始化时绘制，狭长的贴图只覆盖各自所在的局部区域。
function layer(x,y,w,h,paint) {
  const image=surface(w,h);
  const c=image.getContext('2d');
  c.translate(-x,-y);
  paint(c);
  return {image,x,y};
}

function fade(c,x1,y1,x2,y2,colors){
  const ramp=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((color,i)=>ramp.addColorStop(i/(colors.length-1),color));
  return ramp;
}

function line(c,path,ink,width){
  c.lineWidth=width;
  c.strokeStyle=ink;
  c.stroke(path);
}

// 芯线与宽度不同的漫射层共用同一路径。按建筑分段，避免亮线横穿塔体和树梢。
function strip(c,path,core,halo,size=1){
  const p=new Path2D(path);
  c.lineCap='round';
  line(c,p,halo+'10',size*10);
  line(c,p,halo+'29',size*4.5);
  line(c,p,halo+'65',size*2);
  line(c,p,core,size);
}

function tower(c,x,y,scale) {
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  const shell=new Path2D('M0 0 Q8 -3 32 12 L34 45 L4 54 Z');
  // 弧形铝板左侧承接自下向上的暖光，背光面只留窄窄的蓝光。
  c.save();
  c.clip(shell);
  c.fillStyle=fade(c,0,31,33,28,['#ffcc7ca6','#ffd68630','#e6b5770b','#8dccff24','#9adfff98']);
  c.fillRect(-1,-4,37,60);
  glow(c,10,54,36,[[0,'#fff2cfeb'],[.26,'#ffbd609b'],[.66,'#ee9d373a'],[1,'#ffc26900']]);
  c.restore();
  strip(c,'M3 49 L0 0 Q8 -3 32 12','#ffefc6','#ffa342',1.2);
  line(c,new Path2D('M32 12 L34 45'),'#ace3ffbf',1.2);
  // 四层百叶按透视分别收口，背面留暗缝。
  for(let i=0;i<4;i++){
    const v=20+i*5.35;
    c.save();c.translate(i*.5,v);
    strip(c,'M2 1.2 Q10 -.8 20 0','#ffedba','#ff983b',1.25);
    line(c,new Path2D('M20 0 L31 3'),'#94d3ff7a',.85);
    c.restore();
  }
  glow(c,0,1,13,[[0,'#fffbeae8'],[.16,'#ffe4a986'],[1,'#ffa34300']]);
  c.restore();
}

// 沿窗带两端设定坡度和窗高。每一格分开照明，玻璃下沿留暗，避免平涂窗格。
function windows(c,x,y,x2,y2,h,n,phase){
  c.save();
  c.transform(1,(y2-y)/(x2-x),0,1,x,y);
  const step=(x2-x)/n;
  for(let i=0;i<n;i++){
    const mix=.5+.5*Math.sin(i*2.47+phase);
    const warm=Math.cos(i*.94+phase) > -.7;
    const fill=warm?['#ffe3a5','#ffbf60','#d875301f']:['#ccf4ff','#87d2ea','#57adfd13'];
    c.globalAlpha=.32+mix*.64;
    c.fillStyle=fade(c,0,0,0,h,fill);
    c.fillRect(i*step+1,1,step-1.7,h-1);
    c.fillStyle=warm?'#fff2c8':'#cffaff';
    c.fillRect(i*step+1.7,1.65,step-3,1.1);
    if(mix>.4)c.fillRect((i+.65)*step,2.5,.72,h-3);
  }
  c.restore();
}

// 根据原画的枝叶颜色遮挡室内灯光。明亮窗格能从枝干之间透出。
function interior(base,left,top) {
  const x=532,y=459,w=884,h=145;
  const pane=layer(x,y,w,h,c=>{
    windows(c,578,514,677,515,13,12,.1);
    windows(c,677,515,794,520,13,14,1.5);
    windows(c,829,553,870,554,9,6,3.8);
    windows(c,1069,545,1162,539,5.8,14,1.7);
    windows(c,1139,518,1200,509,8,9,2.2);
    windows(c,1283,490,1405,472,13,14,.4);
    windows(c,1258,529,1317,515,8,9,1.9);
    windows(c,1259,539,1309,532,6,8,.6);
    windows(c,568,575,744,572,18,19,.25);
    windows(c,744,572,820,571,15,9,.88);
  });
  const c=pane.image.getContext('2d');
  const pixels=c.getImageData(0,0,w,h);
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    if(!pixels.data[k+3])continue;
    const p=4*((y+j-top)*base.width+x+i-left);
    const a=base.data,r=a[p],g=a[p+1],b=a[p+2];
    const foliage=smooth(2,30,g-b)*smooth(-10,14,g-r);
    const glass=smooth(38,135,(r+2*g+b)*.25);
    pixels.data[k+3]*=glass*(1-foliage)*a[p+3]/255;
  }
  c.putImageData(pixels,0,0);
  return pane;
}

function edges(c){
  // 小剧场的檐下灯和门厅透光。
  strip(c,'M546 505 C583 486 707 489 813 505','#ffdeb0','#f29a44',1.25);
  strip(c,'M595 493 C645 470 769 474 810 503','#aedaff','#7cb4f9',.84);
  for(const x of [586,628,687,741,790]){
    glow(c,x,583,29,[[0,'#ffdb828c'],[.55,'#ffac4025'],[1,'#ff9c2700']]);
  }
  // 月牙楼沿弧顶布光。双塔的基座打断上缘灯带。
  strip(c,'M1065 548 Q1123 500 1260 463 M1292 456 L1314 452 M1351 445 C1480 424 1592 446 1645 529',
    '#d9f4ff','#72d5ff',1.45);
  strip(c,'M1141 517 L1204 508 M1276 490 L1406 471','#fff4ce','#ffb154',1.12);
  strip(c,'M1244 528 C1276 508 1322 497 1322 517 C1322 527 1309 538 1277 553','#fff0c1','#ffa442',1.05);
  line(c,new Path2D('M1165 535 L1262 461 M1345 536 L1436 443'),'#a5e8ffad',1.27);
  // 幕墙上的照明随窗格方向拉开，墙板保留原来的分隔。
  c.save();
  c.clip(new Path2D('M1367 533 L1442 442 Q1579 438 1633 512 Z'));
  for(let i=0;i<8;i++){
    const x=1376+33*i,y=533-.077*(x-1376);
    c.save();
    c.translate(x,y);c.transform(1,0,-.66+.13*i,1,0,0);
    c.scale(.48,1.48);
    glow(c,0,0,42,[[0,'#ffdb9dbf'],[.35,'#fdbc747c'],[.74,'#ffb0512c'],[1,'#ffae4b00']]);
    c.restore();
  }
  c.restore();
  // 桥面和岸边铺装，入水的光由水面逐帧取样。
  strip(c,'M1506 547 L1671 535','#ffe3ac','#ffb445',1.44);
  line(c,new Path2D('M1510 561 L1672 550 M439 614 Q765 613 1108 612'),'#ffd491a6',1.25);
  for(let i=0;i<5;i++){
    const x=1537+i*34;
    glow(c,x,545-(x-1537)*.068,13,[[0,'#fff2c9d4'],[.2,'#ffd3837d'],[1,'#eda23900']]);
  }
}

export function facade(base,left,top) {
  return {
    panes:interior(base,left,top),
    contours:layer(430,421,1242,199,edges),
    towers:layer(1238,380,138,102,c=>{
      tower(c,1259,413,.91);
      tower(c,1314,400,1);
    })
  };
}

export function lightCampus(ctx,e,art){
  const {altitude:a,time:t}=e;
  if(a>=.12)return;
  const show=(part,weight)=>{
    if(weight<=0)return;
    ctx.globalAlpha=weight;
    ctx.drawImage(part.image,part.x,part.y);
  };
  ctx.save();
  ctx.globalCompositeOperation='screen';
  show(art.panes,smooth(.12,-.11,a)*(.91+.03*Math.cos(t*.46)));
  show(art.contours,smooth(.045,-.145,a)*.94);
  show(art.towers,smooth(-.017,-.19,a)*(.955+.03*Math.sin(t*.49)));
  ctx.restore();
}

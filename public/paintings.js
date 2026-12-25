// 校园插画的透明动景层。坐标来自各张原稿，横幅和画卷共用同一套定位。
// 仅由外层传入的秒数确定画面，不读取、不重采样底图，也不在这里调度帧。
const tau = 2 * Math.PI;
const {sin,cos} = Math;
const size = [[1672,941],[1774,887],[1942,809],[1672,941],
  [1923,818],[1921,819],[1921,819],[1921,819]];
const fraction = n => n - Math.floor(n);
const clamp = x => Math.max(0,Math.min(1,x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

function oval(c,x,y,rx,ry,color,alpha,angle=0) {
  c.globalAlpha=alpha;
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,rx,ry,angle,0,tau);
  c.fill();
}

function halo(c,x,y,r,alpha,tint='#ffda78') {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffde2');
  g.addColorStop(.24,tint+'a8');
  g.addColorStop(1,tint+'00');
  c.globalAlpha=alpha;
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

function clip(c,points) {
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.clip();
}

// 水线随岸边远近和前景植物变化。叶片间没有留足水隙的地方也绕过。
const shores=[
  [0,613,417,613,590,626,1120,625,1672,619,1672,732,1620,737,1620,700,1582,700,1577,745,1440,744,1406,790,1270,808,1258,767,1000,729,850,768,577,742,560,801,819,801,1008,848,1050,920,1050,941,0,941],
  [0,485,746,485,1530,495,1774,484,1774,703,1690,694,1661,642,1522,581,1350,584,1298,614,1236,604,1190,650,1024,620,850,673,638,635,588,637,468,729,318,774,0,865],
  null,
  [0,757,650,758,1200,767,1672,772,1672,818,1457,849,1330,915,1312,941,458,941,318,839,118,830,62,794,0,794],
  [0,506,351,492,1090,481,1614,479,1614,514,1384,548,1179,579,1000,609,836,650,642,684,633,726,437,738,261,789,247,818,0,818]
];
const reflections=[
  [528,551,575,598,623,669,705,744,778,969,1080,1123,1184,1258,1326,1435,1517,1632],
  [970,1000,1027,1045,1064,1081],
  null,
  [60,178,279,374,444,527,641,800,884,922,967,1008,1034,1060,1104,1136,1175,1198,1238,1271,1300,1396,1426,1487,1578,1623],
  [170,194,376,607,754,909,940,1197,1378,1431]
];

// 透视压扁的环形波列，每一圈从同一点依次传开。
function rings(c,x,y,age,r) {
  for(let k=0;k<3;k++){
    const u=age-k*.14;
    if(u<=0||u>=1)continue;
    const w=r*(1-(1-u)**1.65);
    c.globalAlpha=.63*Math.sin(Math.PI*u)*(1-k*.21);
    c.lineWidth=1.55-u*.7;
    for(let i=0;i<2;i++){
      c.strokeStyle=i?'#fffdeb':'#245c717d';
      // 背光面、迎光面间断出现，让水圈随远近散开。
      for(let j=0;j<3;j++){
        const a=j*tau/3+.42*k+.3*u;
        c.beginPath();
        c.ellipse(x+u*2,y+1.7*(1-i),w,w*(.153+.01*sin(a)),.012*sin(k),a,a+1.93-.49*u);
        c.stroke();
      }
    }
  }
}

const windowLight=(t,x)=>.55+.3*sin(.73*t+x*.018)+.14*sin(1.3*t+x*.08);

function water(c,id,t,detail) {
  const [w,h]=size[id], start=shores[id][1];
  const warm=id===3?'#ffc766':id===0?'#dff8ff':'#fff2b3';
  const cool=id===3?'#94d8ff':'#eeffff';
  c.save();
  clip(c,shores[id]);
  // 两组斜交的细浪，让近景的反光片更宽、更疏。
  for(let i=0;i<(detail?490:270);i++){
    const d=fraction(.75487767*i)**1.52;
    const x=w*fraction(i*.5698403);
    const y=start+(h-start)*d;
    const a=.039*x+.13*y-t*1.84;
    const b=.012*x-.16*y+t*1.39;
    const crest=sin(a+sin(b))*.55+cos(b)*.45;
    const len=(3+d*13)*(1+fraction(i*.419));
    oval(c,x+8*sin(b),y+2.5*sin(a),len*(.76+.24*cos(a)),.52+d*1.13,
      crest<0?'#123f60':cool,Math.abs(crest)*(detail ? .33 : .44),.032*sin(b));
  }
  const columns=reflections[id];
  for(let j=0;j<columns.length;j++){
    const brightness=id===3 ? .57+.5*windowLight(t,columns[j]) : 1;
    for(let n=0;n<(detail?16:11);n++){
      const d=fraction(n*.618+j*.273);
      const x=columns[j]+(6+23*d)*sin(n*5.29+j*12.8+t*.95);
      const y=start+8+(h-start)*d*(id===0 ? .65 : 1);
      const pulse=.5+.5*sin(t*3.12+x*.13+y*.26+cos(n+t));
      oval(c,x,y+1.6*sin(n+t*2),2+d*13+pulse*5,.65+d*1.15,
        n%3?warm:'#fffde7',brightness*(.12+.76*pulse**3)*(1-d*.53));
    }
  }
  if(id===0) {
    rings(c,480,819,(t*.25+.17)%1.8,110);
    rings(c,925,693,(t*.33+.78)%1.66,65);
    rings(c,1308,724,(t*.27+.11)%1.45,80);
  } else if(id===1) {
    rings(c,481,587,(t*.25+.19)%1.62,76);
    rings(c,1495,546,(t*.34+.49)%1.45,62);
    rings(c,1130,572,((t+8)%12)/3,75);
  } else if(id===4) {
    rings(c,402,678,(t*.27+.32)%1.8,100);
    rings(c,875,572,(t*.3+.94)%1.55,67);
    rings(c,1230,519,(t*.35+.18)%1.9,41);
  } else {
    rings(c,534,851,(t*.23+.36)%1.5,116);
    rings(c,1350,809,(t*.29+.91)%1.6,80);
  }
  c.restore();
}

// 雁列在略有起伏的航线上交替振翅和滑翔。远处的鸟翼展较小、节奏稍快。
function flock(c,t,dusk,lagoon=false) {
  const p=fraction(t/(dusk?31:24)+(lagoon ? .57 : .36));
  const color=dusk?'#142b51':'#fffdf0';
  const wing=13;
  for(let i=0;i<5;i++){
    const side=i%2?1:-1;
    const s=.73+.26*cos(i*4.3);
    const beat=sin(12*t/s+i*1.94)*smooth(.75+sin(1.36*t+i));
    const x=p*(lagoon?2350:2130)-130-i*47;
    const y=(dusk?375:lagoon?186:306)+34*cos(6*p)+side*(i*11)+5*sin(t*1.8+i);
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    c.rotate(.1*sin(t+i));
    c.globalAlpha=.87;
    c.fillStyle=color;
    for(let wingSide=0;wingSide<2;wingSide++){
      c.scale(-1,1);
      const tipY=-4+beat*11;
      c.beginPath();
      c.moveTo(-2,1);
      c.quadraticCurveTo(4,-8+beat*5,wing,tipY);
      c.quadraticCurveTo(6,-5+beat*6,1,3);
      c.closePath();
      c.fill();
    }
    oval(c,0,1.4,3.6,1.5,color,.94);
    c.restore();
  }
}

// 蜻蜓在花间悬停，再掠水折返。第 4 秒触水，和上方的涟漪共用落点。
const flight=[
  [0,1330,582],[1.7,1251,487],[3.25,1116,514],[4,1130,566],[4.72,1174,515],
  [6.8,1481,443],[8.45,1552,621],[10.3,1378,539],[12,1330,582]
];
function dragonfly(c,t,detail) {
  const u=fraction(t/12)*12;
  const i=flight.findIndex(p=>p[0]>u);
  const a=flight[i-1],b=flight[i],f=smooth((u-a[0])/(b[0]-a[0]));
  const x=a[1]+f*(b[1]-a[1])+4*sin(tau*(u-4)/1.5);
  const y=a[2]+f*(b[2]-a[2])+3*sin(tau*u);
  const dip=Math.exp(-((u-4)**2)*13);
  const direction=2*(smooth((u-3.05)*3)-smooth((u-8.13)*3))-1;
  const size=detail ? 1 : 1.42;
  if(dip>.025)oval(c,x,572,21*dip,2,'#285344',.4*dip);
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  c.rotate((-.12+.12*sin(tau*u/2)-.17*dip)*direction);
  // 轻薄的两对翅膀，前后翅略有相位差。
  for(let k=0;k<4;k++){
    c.save();
    const side=k%2?1:-1;
    const beat=.6+.29*sin(45*t+k*.45);
    c.rotate(side*beat+(k>1?-.15:.24));
    c.scale(side,1);
    c.globalAlpha=.75;
    c.fillStyle='#fff9dccc';
    c.strokeStyle='#3d5c62';
    c.lineWidth=.72;
    c.beginPath();
    c.moveTo(-1,0);
    c.bezierCurveTo(9,-1,21,-8,21,-3);
    c.quadraticCurveTo(20,1,-1,0);
    c.fill();c.stroke();
    c.lineWidth=.36;
    c.beginPath();
    c.moveTo(1,0);c.lineTo(18,-3);
    c.stroke();
    c.restore();
  }
  c.strokeStyle='#803a25';
  c.lineWidth=2;
  c.beginPath();
  c.moveTo(1,0);
  c.quadraticCurveTo(-13*direction,1,-22*direction,-1);
  c.stroke();
  for(let n=0;n<6;n++)oval(c,(-5-2.6*n)*direction,0,1,.78,'#f5b044',1);
  oval(c,0,0,4.2,2.7,'#993f22',1);
  oval(c,direction*3,-.8,1.9,2.1,'#183f40',1);
  oval(c,1,-1,.84,.55,'#fff2b2',1);
  c.restore();
}

// 由日轮中心沿原有光束方向伸缩亮度，不移动画上的太阳。
function sun(c,x,y,t,ends) {
  const light=.59+.25*sin(t*1.71)+.13*cos(t*.72);
  halo(c,x,y,144+40*light,.36*light,'#ffc240');
  for(let i=0;i<ends.length;i+=2){
    const dx=ends[i]-x,dy=ends[i+1]-y;
    const r=.77+.35*light+.09*sin(i+2*t);
    const ray=c.createLinearGradient(x,y,x+r*dx,y+r*dy);
    ray.addColorStop(0,'#fffde4');
    ray.addColorStop(1,'#ffe06600');
    c.fillStyle=ray;
    c.globalAlpha=(.3+.44*light);
    c.beginPath();
    c.moveTo(x-4,y);
    c.lineTo(x+r*dx,y+r*dy);
    c.lineTo(x+4,y);
    c.fill();
  }
  halo(c,x,y,20+26*light,.88);
}

function breeze(c,t) {
  // 探出柳梢的几片嫩叶，叶柄固定，叶尖随气流摆动。
  const stems=[[1375,199],[1461,223],[1510,284],[1561,303],[1640,332],[1685,210],[1746,169]];
  for(let j=0;j<stems.length;j++){
    const [x,y]=stems[j];
    const wind=sin(2.1*t+x*.02)+.6*sin(t*3+y*.05);
    c.save();
    c.translate(x,y);
    c.rotate(.35+wind*.2);
    c.fillStyle=j%2?'#345e43':'#6b8c50';
    c.globalAlpha=.78;
    c.beginPath();
    c.moveTo(0,0);
    c.quadraticCurveTo(-6+wind*3,12,wind*5,32);
    c.quadraticCurveTo(6+wind*4,9,0,0);
    c.fill();
    c.restore();
  }
}

// 银杏叶的两瓣、扇脉和叶柄在叶片自身坐标中绘制。
function fan(c,shade) {
  c.fillStyle=shade?'#be7529':'#f4be45';
  c.strokeStyle=shade?'#f4b548':'#9a5f1a';
  c.lineWidth=.78;
  c.beginPath();
  c.moveTo(0,10);
  c.quadraticCurveTo(-2,3,-1,0);
  c.stroke();
  c.beginPath();
  c.moveTo(-1,1);
  c.bezierCurveTo(-7,-6,-17,-5,-14,-11);
  c.lineTo(-11,-11);c.lineTo(-11,-14);
  c.quadraticCurveTo(-5,-19,-2,-17);
  c.lineTo(0,-8);c.lineTo(1,-17);
  c.quadraticCurveTo(10,-18,13,-12);
  c.lineTo(12,-10);c.lineTo(15,-11);
  c.quadraticCurveTo(17,-7,9,-6);
  c.quadraticCurveTo(2,-3,-1,1);
  c.fill();c.stroke();
  c.globalAlpha*=.68;
  c.lineWidth=.65;
  c.beginPath();
  for(let i=-3;i<=3;i++){
    if(!i)continue;
    c.moveTo(-1,0);
    c.quadraticCurveTo(i*1.45,-6,i*3.48,-16+i*i*.61);
  }
  c.stroke();
}

function ginkgo(c,t,detail) {
  for(let i=0;i<(detail?10:7);i++){
    const nearby=i%3!==1;
    const p=fraction(t/(10+i*.62)+.181+i*.38197);
    const roll=p*tau*(3+i*.125)+i;
    const wind=sin(roll)+.44*sin(roll*1.7);
    const x=nearby ? 1896-260*(i%4)*.25-p*(405+67*i)+66*wind : 739+37*cos(i)-p*194+22*wind;
    const floor=nearby?691+105*fraction(i*.618):645+15*sin(i);
    const y=(nearby?-35:487)+(floor-(nearby?-35:487))*p+10*sin(roll*2);
    const k=(nearby?1.23+.25*cos(i):.46)*(detail?1:1.11);
    if(p>.76)oval(c,x,floor+8,14*k,2*k,'#482c17',smooth((p-.76)*4)*smooth((1-p)*10)*.32);
    c.save();
    c.translate(x,y);
    c.rotate(roll*.55+.55*wind);
    const turn=cos(roll*1.6);
    c.transform(k,0,.17*k*wind,k*turn,0,0);
    c.globalAlpha=smooth(p*12)*smooth((1-p)*10);
    fan(c,turn<0);
    c.restore();
  }
}

function library(c,t,detail) {
  sun(c,1353,568,t,[1170,701,1294,696,1346,765,1419,676,1516,696]);
  // 玻璃塔楼内窄窄的一道斜光，以下缘和屋檐为界。
  c.save();
  clip(c,[1102,379,1127,369,1175,368,1203,377,1203,511,1102,493]);
  const x=1154+113*sin(.46*t-.42);
  const shine=c.createLinearGradient(x-42,420,x+42,443);
  shine.addColorStop(0,'#fff7df00');
  shine.addColorStop(.49,'#eafcff55');
  shine.addColorStop(.56,'#fff4d765');
  shine.addColorStop(1,'#d4fbff00');
  c.fillStyle=shine;
  c.globalAlpha=.79;
  for(let j=0;j<9;j++)c.fillRect(1103+j*11.7,366,10.6,155);
  c.restore();
  ginkgo(c,t,detail);
}

const stars=[[58,73],[142,45],[178,112],[251,180],[292,310],[355,137],[381,21],[448,95],[501,226],[665,88],[741,145],[835,213],[918,129],[1024,79],[1226,115]];
const windows=[[184,734],[382,708],[622,733],[746,675],[895,651],[972,653],[999,651],[1035,641],[1098,602],[1098,636],[1098,668],[1136,718],[1175,718],[1248,718],[1304,716],[1399,622],[1420,622],[1534,552],[1576,546],[1594,542],[1650,539]];
function dusk(c,t) {
  for(let i=0;i<stars.length;i++){
    const [x,y]=stars[i];
    const bright=.51+.44*sin(i*3+t*(1+i*.15));
    oval(c,x,y,1.35,1.35,'#fffef5',bright);
    halo(c,x,y,9,.36*bright**2,'#becfff');
  }
  for(let i=0;i<windows.length;i++){
    const [x,y]=windows[i];
    const lit=windowLight(t,x);
    halo(c,x,y,12+lit*15,lit*.53,'#ffbc41');
    c.fillStyle='#fff09d';
    c.globalAlpha=.37*lit;
    c.fillRect(x-1.7,y-4,3.4,8);
  }
  halo(c,1099,522,40,.39+.1*sin(t*.85),'#ffb946');
  flock(c,t,true);
}

// 林荫道上的斑驳光影沿画中已有的亮处移动，避开单车、路灯和路缘。
const pools=[[984,682],[1149,736],[1268,707],[1344,780],[1410,684],[1516,743],[1668,794]];
function grove(c,t) {
  for(const [x,y] of pools){
    const wind=sin(.012*x-1.52*t)+.35*cos(.024*y-2.26*t);
    for(let i=-3;i<=3;i++){
      const flicker=.5+.5*sin(1.72*t+i*7.3+x*.014);
      oval(c,x+16*i+wind*9,y+10*sin(i*2.5+y)+wind*2,
        13+8*flicker,3+3*flicker,'#fffac4',.09+.25*flicker,.12+wind*.1);
    }
  }
  for(let i=0;i<4;i++){
    halo(c,509+i*270,297+70*cos(i*5),114,.13+.1*cos(t*1.41+i),'#effd8e');
  }
}

// 银杏随风穿过拱门前的暖光。林荫道的樟叶小些，沿两侧先后飘落。
function leafDrift(c,t,autumn,detail) {
  for(let i=0;i<(detail?12:8);i++){
    const p=fraction(t/(10+4*fraction(i*.61))+.195+i*.382);
    const phase=tau*p*(2+.27*i)+i, turn=cos(phase*1.5);
    const x0=autumn ? 730+1110*fraction(.53+i*.654) : 310+1450*fraction(i*.715);
    const wind=sin(phase)+.39*cos(phase*1.76);
    const x=x0+wind*51-p*(autumn?315:145);
    const start=autumn?-25:87+99*sin(i*3.7);
    const floor=638+146*fraction(i*.625);
    const y=start+(floor-start)*p+9*cos(phase*2);
    const k=(.53+.57*fraction(i*.48))*(detail?1:1.13);
    const alpha=smooth(p*9)*smooth((1-p)*9);
    if(p>.8)oval(c,x,floor,15*k,2*k,'#462f13',.28*alpha*smooth((p-.8)*5));
    c.save();
    c.translate(x,y);
    c.rotate(.41*phase+.63*wind);
    c.transform(k,0,.18*wind*k,turn*k,0,0);
    c.globalAlpha=alpha;
    if(autumn)fan(c,turn<0);
    else {
      c.fillStyle=turn>0?'#c1cc4a':'#5d8d38';
      c.beginPath();
      c.moveTo(-15,1);
      c.quadraticCurveTo(-3,-13,14,-2);
      c.quadraticCurveTo(4,11,-15,1);
      c.fill();
      c.strokeStyle='#eef186';
      c.lineWidth=1.1;
      c.beginPath();
      c.moveTo(-17,2);
      c.quadraticCurveTo(-9,-2,10,-2);
      c.stroke();
    }
    c.restore();
  }
}

// 窗外的小灯与书桌上的光分开处理。微尘只在两盏台灯下显形。
const gardenLights=[[951,373],[1052,390],[1086,415],[1234,434],[1433,424],[1610,421],[1658,440],[1898,411]];
function reading(c,t,detail) {
  for(const [x,y] of gardenLights){
    const light=windowLight(t,x);
    halo(c,x,y,17+27*light,.16+.53*light,'#ffc278');
  }
  c.save();
  c.translate(1420,378);
  c.scale(1,.125);
  halo(c,0,0,355,.21+.065*cos(.85*t),'#ffb051');
  c.restore();
  for(let i=0;i<(detail?46:30);i++){
    const far=i%4===0;
    const age=fraction(t/(9+i%7)+i*.38197);
    const x=(far?674:1167)+fraction(i*.71828)*(far?129:540)+13*sin(t*.81+i);
    const y=(far?489:577)-(far?61:189)*age+6*cos(t+i);
    const a=sin(Math.PI*age)**2*(.6+.29*cos(t*1.69+i));
    const r=(far?1:1.95)+.8*sin(i);
    oval(c,x,y,r,r,'#fff9be',a);
    if(i%3===0)halo(c,x,y,5*r,a*.56,'#ffcd6e');
  }
}

// 外层负责适配画框、裁切、清屏和暂停。所有状态均在单帧内还原。
export function paintScene(ctx,{index,time,width,height,gallery}) {
  if(!size[index] || !width || !height)return;
  ctx.save();
  try {
    const [w,h]=size[index];
    ctx.scale(width/w,height/h);
    if(shores[index])water(ctx,index,time,gallery);
    switch(index){
      case 0:
        flock(ctx,time,false);
        break;
      case 1:
        sun(ctx,1042,379,time,[963,490,1032,473,1055,505,1113,489]);
        breeze(ctx,time);
        dragonfly(ctx,time,gallery);
        break;
      case 2:
        library(ctx,time,gallery);
        break;
      case 3:
        dusk(ctx,time);
        break;
      case 4:
        halo(ctx,178,300,105+13*sin(time),.23+.1*cos(time*.8));
        flock(ctx,time,false,true);
        break;
      case 5:
        grove(ctx,time);
        leafDrift(ctx,time,false,gallery);
        break;
      case 6:
        sun(ctx,936,397,time,[822,601,897,623,946,624,1039,612,1082,589]);
        leafDrift(ctx,time,true,gallery);
        break;
      case 7:
        reading(ctx,time,gallery);
        break;
    }
  } finally {
    ctx.restore();
  }
}

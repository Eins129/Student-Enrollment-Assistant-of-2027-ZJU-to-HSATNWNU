// 画作《湖畔晴光》的灯位，坐标以 1672 × 941 原画为准。日景和夜景使用同一组灯具。
export const lamps=[
  [548,575,2.5],[577,575,2.3],[598,574,2.5],[706,574,2.8],[743,573,3],[780,573,3.6],
  [816,577,1.8],[987,576,2.7],[1025,575,2.5],[1080,569,3.2],[1119,565,3.1],
  [1159,565,2.7],[1178,557,4],[1252,553,4.5],[1318,541,4.6],[1494,521,5.5]
];

// 先把原画中的灯光还原成冷灰玻璃、金属灯带和树荫。初始化一次，随后由天光决定何时点灯。
export function unlitShore(texture,makeSurface) {
  const x0=450,y0=496,w=1672-x0,h=297;
  const strip=makeSurface(w,h);
  const c=strip.getContext('2d',{willReadFrequently:true});
  c.drawImage(texture,x0,y0,w,h,0,0,w,h);
  const raw=c.getImageData(0,0,w,h),data=raw.data;
  const bank=data.slice(0,(600-y0)*w*4);
  function tone(k,weight,tint) {
    if(weight<=0)return;
    data[k+3]=Math.max(data[k+3],weight*1020);
    const n=.21*data[k]+.72*data[k+1]+.07*data[k+2];
    for(let j=0;j<3;j++)data[k+j]+=(n*tint[j]-data[k+j])*weight;
  }
  // 熄灭栏杆灯和树后的暖光。保留沿岸建筑和水面的明暗纹理。
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4) {
    // 只覆盖有灯光的像素，避免在带渐变遮罩的页头重复叠加原图。
    data[k+3]=0;
    const px=x+x0,py=y+y0;
    const amber=Math.max(0,Math.min(1,(data[k]-data[k+2]+8)/58));
    if(px>1498 && Math.abs(py-(547-.067*(px-1498)))<11){
      tone(k,amber*.86,[.74,.84,.96]);
    }else if(px<813 && py>=565 && py<=600){
      tone(k,amber,[.67,.82,.81]);
    }else if(px<812 && py>508 && py<534 && data[k]>185){
      tone(k,amber*.76,[.7,.86,.92]);
    }else if(py>621 && data[k]>data[k+2]){
      tone(k,Math.min(1,x/62,(py-621)/10,(793-py)/28)*amber,[.52,.71,.81]);
    }
  }
  for(const [x,y,r] of lamps){
    if(x<813)continue;
    // 沿幕墙和树梢的走向，从灯罩两侧取样，只还原偏黄或过曝的溢光。
    // 灯罩外的冷色与阴影保留原值。对整圈压暗会在浅色屋顶上留下黑斑。
    const spread=Math.ceil(2.7*r);
    for(let j=-spread;j<spread;j++)for(let i=-spread;i<spread;i++){
      const d=Math.hypot(i+.5,j+.5)/r;
      if(d>2.6)continue;
      const k=((y+j-y0)*w+x+i-x0)*4;
      const p=(spread+i)/(2*spread);
      const rise=x>1060 ? .067 : 0;
      const a=k+4*(w*Math.round((spread+i)*rise)-spread-i);
      const b=k-4*(w*Math.round((spread-i)*rise)-spread+i);
      const light=bank[k+1]-bank[a+1]*(1-p)-bank[b+1]*p;
      const amber=Math.min((bank[k]-bank[k+2]-10)/39,(bank[k]-bank[k+1]+6)/18);
      const u=Math.min(1,(2.6-d)/1.5);
      const mix=Math.min(1,Math.max(amber,(light-16)/72))*u*u*(3-2*u);
      if(mix<=0)continue;
      for(let ch=0;ch<3;ch++){
        const base=bank[a+ch]*(1-p)+bank[b+ch]*p;
        data[k+ch]+=(base-data[k+ch])*mix*.86;
      }
      data[k+3]=Math.max(data[k+3],mix*1020);
    }
  }
  c.putImageData(raw,0,0);
  for(const [x,y,r] of lamps) {
    const cx=x-x0,cy=y-y0;
    if(x>1060){
      c.fillStyle='#586571';c.fillRect(cx-.18*r,cy+r*.82,.42*r,1.85*r);
      c.fillStyle='#c3cfd3';c.fillRect(cx-.19*r,cy+r,.13*r,1.67*r);
    }
    const glass=c.createLinearGradient(cx-.4*r,cy-r,cx+.4*r,cy+r);
    glass.addColorStop(0,'#a1bbc8');glass.addColorStop(.32,'#dce7e8');
    glass.addColorStop(.62,'#bcced3');glass.addColorStop(1,'#6e8490');
    c.fillStyle=glass;c.strokeStyle='#576d79';c.lineWidth=.68;
    c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#4a5c68';c.fillRect(cx-r*.64,cy+r*.82,r*1.28,1.39);
  }
  return {strip,x:x0,y:y0};
}

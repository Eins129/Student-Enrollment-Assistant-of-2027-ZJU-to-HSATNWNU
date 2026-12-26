import {readFileSync} from 'node:fs';

// Node 服务和 Cloudflare 构建使用同一份公开文件清单。
const header=readFileSync(new URL('./public/header.html',import.meta.url),'utf8');
export const files=new Map([
  ['/', ['index.html','text/html']],
  ['/ask', ['ask.html','text/html']],
  ['/dialog.js', ['dialog.js','text/javascript']],
  ['/campus.js', ['campus.js','text/javascript']],
  ['/campus.css', ['campus.css','text/css']],
  ['/lakeside.css', ['lakeside.css','text/css']],
  ['/sky.js', ['sky.js','text/javascript']],
  ['/lamps.js', ['lamps.js','text/javascript']],
  ['/architecture.js', ['architecture.js','text/javascript']],
  ['/shoreline.js', ['shoreline.js','text/javascript']],
  ['/water.js', ['water.js','text/javascript']],
  ['/lotus.js', ['lotus.js','text/javascript']],
  ['/art/ink-lake.svg', ['art/ink-lake.svg','image/svg+xml']],
  ['/art/ink-lotus.svg', ['art/ink-lotus.svg','image/svg+xml']],
  ['/art/ink-arches.svg', ['art/ink-arches.svg','image/svg+xml']],
  ['/art/ink-study.svg', ['art/ink-study.svg','image/svg+xml']],
  ['/art/ink-ginkgo.svg', ['art/ink-ginkgo.svg','image/svg+xml']],
  ['/lake-frame.js', ['lake-frame.js','text/javascript']],
  ['/lake-worker.js', ['lake-worker.js','text/javascript']],
  ['/lakeside.js', ['lakeside.js','text/javascript']],
  ['/theme.js', ['theme.js','text/javascript']],
  ['/interior.css', ['interior.css','text/css']],
  ['/paintings.js', ['paintings.js','text/javascript']],
  ['/scenery.js', ['scenery.js','text/javascript']],
  ['/art/shore.webp', ['art/shore.webp','image/webp']],
  ['/art/lotus.webp', ['art/lotus.webp','image/webp']],
  ['/art/library.webp', ['art/library.webp','image/webp']],
  ['/fonts/sans-sc.woff2', ['fonts/sans-sc.woff2','font/woff2']],
  ['/fonts/serif-sc.woff2', ['fonts/serif-sc.woff2','font/woff2']],
  ['/fonts/OFL-sans.txt', ['fonts/OFL-sans.txt','text/plain']],
  ['/fonts/OFL-serif.txt', ['fonts/OFL-serif.txt','text/plain']],
  ['/art/zju.svg', ['art/zju.svg','image/svg+xml']],
  ['/art/qizhen.png', ['art/qizhen.png','image/png']],
  ['/admissions', ['admissions.html','text/html']],
  ['/admissions.js', ['admissions.js','text/javascript']],
  ['/record-views.css', ['record-views.css','text/css']],
  ['/record-charts.js', ['record-charts.js','text/javascript']],
  ['/record-charts.css', ['record-charts.css','text/css']],
  ['/record-routes.mjs', ['record-routes.mjs','text/javascript']],
  ['/art/lagoon.webp', ['art/lagoon.webp','image/webp']],
  ['/art/grove.webp', ['art/grove.webp','image/webp']],
  ['/art/portal.webp', ['art/portal.webp','image/webp']],
  ['/art/lamplit.webp', ['art/lamplit.webp','image/webp']],
  ['/admissions.css', ['admissions.css','text/css']],
  ['/app.js', ['app.js','text/javascript']],
  ['/question-guard.mjs', ['question-guard.mjs','text/javascript']],
  ['/robots.txt', ['robots.txt','text/plain']],
  ['/match.mjs', ['match.mjs','text/javascript']],
  ['/style.css', ['style.css','text/css']]
].map(([path,[name,type]])=>{
  const bytes=readFileSync(new URL('./public/'+name,import.meta.url));
  const content=type==='text/html'?bytes.toString('utf8').replace('<!--site-header-->',header):bytes;
  return [path,[content,type]];
}));

export function photoPaths(engine){
  const photos=new Map();
  for(const item of engine.meta().items){
    for(const {src} of item.photos||[]){
      if(!photos.has(src)) photos.set(src,new URL('./public'+src,import.meta.url));
    }
  }
  return photos;
}

import {createLake} from './lake-frame.js';

const canvas=new OffscreenCanvas(1,1);
const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
let render;
self.onmessage=({data})=>{
  if(data.art){
    render=createLake(data.art);
    data.art.close();
    return;
  }
  const start=performance.now();
  const level=render(ctx,data);
  const image=canvas.transferToImageBitmap();
  self.postMessage({image,level,version:data.version,cost:performance.now()-start},[image]);
};

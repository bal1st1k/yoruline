'use strict';
// Rebuild the transparent, right-facing VAZ sprites from the supplied JPEGs.
const fs=require('node:fs');
const path=require('node:path');
const {createCanvas,loadImage}=require(process.env.ND_CANVAS_PACKAGE||'@napi-rs/canvas');
const {vazModels}=require('../js/catalog.js');
const root=path.resolve(__dirname,'..');
const source=path.join(root,'for promt','Тольяттинский цех');
const sourceOrder=[
  ['2101','6_37',0],['2103','6_38',210],['2106','6_39',350],['2121','6_50',44,true],
  ['2105','6_52',0,true],['2107','6_53',215],['2108','6_54',0,true],['2109','6_55',350],
  ['2110','6_56',145],['2114','6_58',345,true],['2113','7_00',0]
];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
async function prepare([index,stamp,hue,vertical]) {
  const file=fs.readdirSync(source).find(name=>name.endsWith(stamp+'PM.jpg'));
  if(!file)throw Error('Missing source for '+index);
  const image=await loadImage(path.join(source,file));
  const scale=Math.min(1,1500/Math.max(image.width,image.height));
  const w=Math.round(image.width*scale),h=Math.round(image.height*scale);
  const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
  let head=0,tail=0;
  function enqueue(p) {
    if(seen[p])return;seen[p]=1;
    const i=p*4,lo=Math.min(data[i],data[i+1],data[i+2]),hi=Math.max(data[i],data[i+1],data[i+2]);
    if(lo>=222&&hi-lo<26)queue[tail++]=p;
  }
  for(let x=0;x<w;x++){enqueue(x);enqueue((h-1)*w+x);}
  for(let y=0;y<h;y++){enqueue(y*w);enqueue(y*w+w-1);}
  while(head<tail){
    const p=queue[head++],x=p%w;data[p*4+3]=0;
    if(x>0)enqueue(p-1);if(x+1<w)enqueue(p+1);
    if(p>=w)enqueue(p-w);if(p+w<w*h)enqueue(p+w);
  }
  let x0=w,x1=0,y0=h,y1=0;
  const mask=[];
  for(let p=0;p<w*h;p++){
    const i=p*4;if(!data[i+3])continue;
    const x=p%w,y=Math.floor(p/w);
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    const [r,g,b]=[data[i],data[i+1],data[i+2]],hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    if(d<16||hi<32)continue;
    const angle=(60*(hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)+360)%360;
    const delta=Math.min(Math.abs(hue-angle),360-Math.abs(hue-angle));
    const weight=clamp((44-delta)/18,0,1)*clamp((d/hi-.22)/.28,0,1);
    if(weight>.05)mask.push([i,hi,weight]);
  }
  if(tail<100||mask.length<500)throw Error('Invalid mask for '+index);
  const reference=mask.map(item=>item[1]).sort((a,b)=>a-b)[Math.floor(mask.length*.55)];
  const base=new Uint8ClampedArray(data);
  const cw=x1-x0+1,ch=y1-y0+1,length=640,width=Math.round(length*(vertical?cw/ch:ch/cw));
  const out=createCanvas(length+16,width+16),draw=out.getContext('2d');
  draw.translate(out.width/2,out.height/2);
  draw.rotate(vertical?Math.PI/2:Math.PI);
  for(const [code,[,hex]] of Object.entries(vazModels['vaz-'+index].palette)){
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16));
    for(const [i,hi,weight] of mask){
      const shade=hi/reference;
      for(let c=0;c<3;c++){
        const painted=shade>1?rgb[c]+(255-rgb[c])*Math.min(.36,(shade-1)*.55):rgb[c]*shade;
        data[i+c]=base[i+c]+(painted-base[i+c])*weight;
      }
    }
    ctx.putImageData(pixels,0,0);
    const dw=vertical?width:length,dh=vertical?length:width;
    draw.clearRect(-700,-700,1400,1400);
    draw.drawImage(canvas,x0,y0,cw,ch,-dw/2,-dh/2,dw,dh);
    fs.writeFileSync(path.join(root,'assets','cars','vaz-'+index+'-'+code+'.png'),out.toBuffer('image/png'));
  }
}
(async()=>{for(const row of sourceOrder)await prepare(row);console.log('Prepared 66 VAZ sprites.');})().catch(error=>{console.error(error);process.exitCode=1;});

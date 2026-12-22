// Worker of tools/itch-pack.mjs, in a Chrome without a window and without the graphics card. It turns one picture set of the game into
// small WebP files and says how far each is from the original.
// WebP keeps colour at half the resolution. Good for photographs, not for data: every channel that is a number (slope, roughness, height,
// leaf masks) becomes a grey picture of its own, side by side in one file.
const plain={colorSpaceConversion:'none',premultiplyAlpha:'none'}
const lin=Float32Array.from({length:256},(_,i)=>{const c=i/255;return c<.04045?c/12.92:((c+.055)/1.055)**2.4})
const enc=Uint8Array.from({length:8193},(_,i)=>{const x=i/8192;return Math.round(255*(x<.0031308?x*12.92:1.055*x**(1/2.4)-.055))})
const context=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
// RGBA bytes of a picture at w pixels across; the game's own way of making it smaller (sviluppo-bagni.js).
async function pixels(url,w){
  const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status)
  const blob=await r.blob(),head=new Uint8Array(await blob.slice(0,32).arrayBuffer()),png=head[0]===0x89,webp=head[0]===0x52
  // Where transparent texels still carry data a canvas would lose it: read those with the decoder itself.
  if(png&&head[25]===6||webp){
    const d=new ImageDecoder({data:await blob.arrayBuffer(),type:png?'image/png':'image/webp',premultiplyAlpha:'none',colorSpaceConversion:'none'}),{image:f}=await d.decode()
    const W=f.displayWidth,H=f.displayHeight,data=new Uint8ClampedArray(W*H*4)
    await f.copyTo(data,{format:'RGBA',colorSpace:'srgb'});f.close();d.close()
    return {w:W,h:H,data}
  }
  let b=await createImageBitmap(blob,plain)
  if(w&&w<b.width){const h=Math.round(b.height*w/b.width);b.close();b=await createImageBitmap(blob,{...plain,resizeWidth:w,resizeHeight:h,resizeQuality:'high'})}
  const g=context(b.width,b.height);g.drawImage(b,0,0);const o={w:b.width,h:b.height,data:g.getImageData(0,0,b.width,b.height).data};b.close();return o
}
// The mip level that the card would make: the small version must look like the big one from further away, or the change shows.
function halve(p,srgb){
  const {w,h,data:d}=p,W=w>>1,H=h>>1,o=new Uint8ClampedArray(W*H*4)
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
    const a=4*(2*y*w+2*x),b=a+4*w
    for(let c=0;c<4;c++)o[i+c]=srgb&&c<3?enc[(lin[d[a+c]]+lin[d[a+4+c]]+lin[d[b+c]]+lin[d[b+4+c]])*2048+.5|0]:(d[a+c]+d[a+4+c]+d[b+c]+d[b+4+c]+2)>>2
  }
  return {w:W,h:H,data:o}
}
const shrink=(p,to,srgb)=>{while(p.w>to)p=halve(p,srgb);return p}
const db=(sum,n)=>+(10*Math.log10(65025/(sum/n+1e-6))).toFixed(1)
// Colour in one picture, or n numbers as grey pictures in a row.
function draw(p,planes){
  const {w,h,data:d}=p
  if(!planes){const g=context(w,h),m=new ImageData(new Uint8ClampedArray(d),w,h);for(let i=3;i<m.data.length;i+=4)m.data[i]=255;g.putImageData(m,0,0);return g}
  const g=context(w*planes.length,h)
  planes.forEach((c,k)=>{const m=new ImageData(w,h);for(let i=0;i<m.data.length;i+=4){m.data[i]=m.data[i+1]=m.data[i+2]=d[i+c];m.data[i+3]=255}g.putImageData(m,k*w,0)})
  return g
}
async function off(blob,p,planes){
  const b=await createImageBitmap(blob,plain),{w,h,data:d}=p,g=context(w,h),out=[]
  for(let k=0;k<(planes?.length??1);k++){
    g.drawImage(b,-k*w,0);const m=g.getImageData(0,0,w,h).data
    if(planes){let s=0;for(let i=0;i<m.length;i+=4){const e=m[i]-d[i+planes[k]];s+=e*e}out.push(db(s,w*h))}
    else{let s=0;for(let i=0;i<m.length;i+=4){const e=.3*(m[i]-d[i])+.59*(m[i+1]-d[i+1])+.11*(m[i+2]-d[i+2]);s+=e*e}out.push(db(s,w*h))}
  }
  b.close();return out
}
// The lowest quality that comes within `goal` dB of the original, between lo and hi.
async function press(p,{planes,goal=37,lo=.6,hi=.94,q}){
  const g=draw(p,planes)
  if(q!=null){const blob=await g.canvas.convertToBlob({type:'image/webp',quality:q});return {blob,q,far:await off(blob,p,planes)}}
  let best=null,a=lo,b=hi
  for(let k=0;k<5;k++){
    const at=k?+((a+b)/2).toFixed(3):lo,blob=await g.canvas.convertToBlob({type:'image/webp',quality:at}),far=await off(blob,p,planes),ok=Math.min(...far)>=goal
    if(ok){if(!best||at<best.q||best.miss)best={blob,q:at,far};b=at;if(!k)break}else{if(!best||best.miss)best={blob,q:at,far,miss:true};a=at}
  }
  return best
}
// Several pictures of one set become one with chosen channels: [[source, channel], ...] -> R, G, B, A.
const gather=(all,pick)=>{const first=all[pick[0][0]],{w,h}=first,o=new Uint8ClampedArray(w*h*4);pick.forEach(([s,c],k)=>{const d=all[s].data;for(let i=0;i<o.length;i+=4)o[i+k]=d[i+c]});return {w,h,data:o}}
// The top course of the slate scan is half as bright again as the others (real-casa.js pareggia): levelled here, once.
function level(p,channels){
  const n=p.w,d=p.data
  for(const c of channels){
    const row=y=>{let v=0;for(let x=0;x<n;x++)v+=d[(y*n+x)*4+c];return v/n},usual=Array.from({length:n*.85|0},(_,y)=>row(n-1-y)).sort((a,b)=>a-b)[n*.42|0]
    for(let y=0;y<n-(n*.9|0);y++){const k=usual/Math.max(1,row(y));if(Math.abs(k-1)>.05)for(let x=0,o=y*n*4+c;x<n;x++,o+=4)d[o]=Math.min(255,d[o]*k)}
  }
}
onmessage=async({data:job})=>{
  const {id,src,files}=job,t0=performance.now()
  try{
    const all={},out=[]
    for(const [k,url] of Object.entries(src))all[k]=await pixels(url,job.width)
    if(job.level){level(all.diff,[0,1,2]);if(all.arm)level(all.arm,[0,1])}
    let range={}
    for(const f of files){
      let p=f.pick?gather(all,f.pick):all[f.from]
      if(f.size&&f.size<p.w)p=shrink(p,f.size,f.srgb)
      const {blob,q,far,miss}=await press(p,f)
      const r=await fetch('/out/'+f.out,{method:'POST',body:blob});if(!r.ok)throw Error('not stored '+f.out)
      out.push({out:f.out,w:p.w,h:p.h,bytes:blob.size,q,far,miss})
    }
    if(job.peek){const d=all[job.peek[0]].data,c=job.peek[1];let m=0;for(let i=c;i<d.length;i+=4)m+=d[i];range.mean=m/(d.length/4)/255}
    postMessage({id,out,range,ms:performance.now()-t0|0})
  }catch(e){postMessage({id,error:String(e?.stack||e)})}
}

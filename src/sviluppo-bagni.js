// The darkroom's baths: read a scan, decode, flip, resize and pack it. Runs in the
// workers of sviluppo.js and, where there are none, on the main thread. Every
// function returns plain RGBA bytes, first row at the bottom as the GPU wants it.
import {frei} from './frei.js'
const plain={colorSpaceConversion:'none',premultiplyAlpha:'none'}
let canvas=null,g=null
const bench=(w,h)=>{
  if(canvas?.width!==w||canvas.height!==h){canvas=new OffscreenCanvas(w,h);g=canvas.getContext('2d',{willReadFrequently:true})}
  return g
}
const bitmap=async(url,options)=>{
  const r=await fetch(url)
  if(!r.ok)throw Error(`scan ${url}: ${r.status}`)
  return createImageBitmap(await r.blob(),options)
}
// How much of a picture w by h is wanted: at most `max` pixels a side, or up to 1 a share of what it has (leggero.js).
const part=(max,w,h)=>max<=1?max:Math.min(1,max/Math.max(w,h))
const read=(b,w=b.width,h=b.height)=>{
  const c=bench(w,h)
  if(w===b.width&&h===b.height)c.drawImage(b,0,0);else{c.imageSmoothingQuality='high';c.drawImage(b,0,0,w,h)}
  b.close()
  return c.getImageData(0,0,w,h).data
}
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
// The itch.io edition (tools/itch-pack.mjs) keeps a set in other files: colour as a picture, every number (slopes, occlusion,
// roughness, height, cut-out) as a grey picture beside the others, since WebP keeps colour at half the resolution. A source is a
// Blob out of a pack or the address of a file; a line that breaks is tried again.
const nap=ms=>new Promise(r=>setTimeout(r,ms))
const open=async(src,flip)=>{
  for(let k=0;typeof src==='string';k++)try{
    const r=await fetch(src);if(!r.ok)throw Error(src+' '+r.status)
    src=await r.blob()
  }catch(e){if(k>4)throw e;await nap(700*2**k)}
  return createImageBitmap(src,{...plain,imageOrientation:flip?'flipY':'none'})
}
// Channel c of `to` from grey picture k of the n in this one, brought to w by h.
const grey=(b,k,n,w,h,to,c)=>{
  const g=bench(w,h),W=b.width/n
  g.imageSmoothingQuality='high'
  if(W===w)g.drawImage(b,-k*W,0);else g.drawImage(b,k*W,0,W,b.height,0,0,w,h)
  const d=g.getImageData(0,0,w,h).data
  for(let i=0;i<d.length;i+=4)to[i+c]=d[i+1]
  frei(d)
}
const tall=new Float32Array(65026).map((_,i)=>Math.sqrt(Math.max(0,1-i/16256.25))) // third part of a normal from the square of the other two
// {c,n,a,o,d: sources, p: grey pictures in each}: the maps that were asked for, as RGBA bytes like the original files.
// full: side of the big version, which is what `size` counts from. exact: just this side, whatever the picture has (layers of an array).
async function unfold({c,n,a,o,d,h:alone,p,full},want,flip,size=0,exact=false){
  const need={c:want.includes('diff'),n:want.includes('nor'),a:want.includes('arm')||want.includes('disp'),o:want.includes('alpha'),d:want.includes('all'),h:want.includes('disp')&&!a}
  const src={c,n,a,o,d,h:alone},open1=async k=>need[k]&&src[k]?await open(src[k],flip):null,[C,N,A,O,D,E]=await Promise.all(['c','n','a','o','d','h'].map(open1)),out={}
  const any=C??N??A??O??D??E;if(!any)throw Error('nothing in the set')
  const own=(b,k)=>[b.width/(p[k]||1),b.height],[W,H]=own(any,C?'c':N?'n':A?'a':O?'o':D?'d':'h'),R=(full??Math.max(W,H))/Math.max(W,H),s=!size?1:exact?size/Math.max(W,H):Math.min(1,part(size,W*R,H*R)*R),w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s)),make=()=>{const x=new Uint8Array(w*h*4);for(let i=3;i<x.length;i+=4)x[i]=255;return x}
  if(C&&p.c===3){ // brightness and two hues at half their contrast, each a grey picture (tools/itch-bagno.js, middle)
    const x=out.diff=make(),q=new Uint8ClampedArray(x.buffer);for(let k=0;k<3;k++)grey(C,k,3,w,h,x,k)
    for(let i=0;i<x.length;i+=4){const Y=x[i],b=2*x[i+1]-256,r=2*x[i+2]-256;q[i]=Y+1.402*r;q[i+1]=Y-.344136*b-.714136*r;q[i+2]=Y+1.772*b}
  }else if(C){const g=bench(w,h);g.imageSmoothingQuality='high';g.drawImage(C,0,0,w,h);out.diff=bytes(g.getImageData(0,0,w,h).data)}
  if(N){
    const x=out.nor=make();grey(N,0,2,w,h,x,0);grey(N,1,2,w,h,x,1)
    for(let i=0;i<x.length;i+=4){const u=x[i]-127.5,v=x[i+1]-127.5;x[i+2]=127.5+127.5*tall[Math.min(65025,u*u+v*v|0)]}
  }
  if(A&&want.includes('arm')){const x=out.arm=make();grey(A,0,p.a,w,h,x,0);grey(A,1,p.a,w,h,x,1);for(let i=2;i<x.length;i+=4)x[i]=0}
  if(want.includes('disp')&&(E||A&&p.a>2)){const x=out.disp=make();if(E)grey(E,0,1,w,h,x,0);else grey(A,2,p.a,w,h,x,0);for(let i=0;i<x.length;i+=4)x[i+1]=x[i+2]=x[i]}
  if(O){const x=out.alpha=make();grey(O,0,1,w,h,x,0);for(let i=0;i<x.length;i+=4)x[i+1]=x[i+2]=x[i]}
  if(D){const x=out.all=make();for(let k=0;k<p.d;k++)grey(D,k,p.d,w,h,x,k)}
  for(const b of [C,N,A,O,D,E])b?.close()
  return {...out,width:w,height:h}
}
// The decoders work side by side, the one canvas is read in turn.
const scans=(base,files,options)=>Promise.all(files.map(f=>bitmap(base+f+'.jpg',options)))

export const baths={
  // One picture as it is, or smaller: at most `max` pixels a side (leggero.js). map: which of a set (unfold).
  async image({url,flip,max=8192,sheet,map}){
    if(sheet){const s=await unfold(sheet,[map],flip,max);return {width:s.width,height:s.height,data:s[map]}}
    const b=await bitmap(url,{...plain,imageOrientation:flip?'flipY':'none'}),k=part(max,b.width,b.height),width=Math.max(1,Math.round(b.width*k)),height=Math.max(1,Math.round(b.height*k))
    return {width,height,data:bytes(read(b,width,height))}
  },
  // One layer of scanLayers: colour, normal, and AO, roughness, height. The
  // height rides along in the colour's alpha too: one fetch blends.
  async layer({base,size,sheet}){
    const maps=['diff','nor','arm','disp'],set=sheet&&await unfold(sheet,maps,true,size,true)
    const all=set?null:await scans(base,maps,{...plain,imageOrientation:'flipY',resizeWidth:size,resizeHeight:size,resizeQuality:'high'})
    const [diff,nor,arm,h]=set?maps.map(m=>set[m]):all.map(b=>bytes(read(b)))
    // (affina.js asks for some of the three only)
    if(diff&&h)for(let j=0;j<diff.length;j+=4)diff[j+3]=h[j]
    if(arm)for(let j=0;j<arm.length;j+=4){arm[j+2]=h[j];arm[j+3]=255}
    frei(h);return {diff,nor,arm}
  },
  // Road scans, two maps to a texture (pave.js).
  async pave({base,max=8192,sheet}){
    if(sheet){
      const {diff:colour,disp:h,nor:detail,arm,width,height}=await unfold(sheet,['diff','disp','nor','arm'],true,max)
      if(colour)for(let i=0;i<colour.length;i+=4)colour[i+3]=h[i]
      if(detail)for(let i=0;i<detail.length;i+=4){detail[i+2]=arm[i+1];detail[i+3]=arm[i]}
      frei(h,arm);return {width,height,colour,detail}
    }
    const all=await scans(base,['diff','disp','nor','arm'],{...plain,imageOrientation:'flipY'}),k=part(max,all[0].width,all[0].height),width=Math.round(all[0].width*k),height=Math.round(all[0].height*k)
    const [colour,h,detail,arm]=all.map(b=>bytes(read(b,width,height)))
    for(let i=0;i<colour.length;i+=4){colour[i+3]=h[i];detail[i+2]=arm[i+1];detail[i+3]=arm[i]}
    return {width,height,colour,detail}
  },
  // One species of bark, brought to its measured mean albedo (vegetation.js).
  async bark({base,size,mean,sheet}){
    const maps=['diff','arm','nor','disp'],set=sheet&&await unfold(sheet,maps,false,size,true),all=set?null:await scans(base,maps),lin=new Float32Array(256).map((_,i)=>{const c=i/255;return c<.04045?c/12.92:((c+.055)/1.055)**2.4})
    const enc=x=>{x=Math.min(1,Math.max(0,x));return Math.round(255*(x<.0031308?x*12.92:1.055*x**(1/2.4)-.055))}
    const [colour,a,normal,h]=set?maps.map(m=>set[m]):all.map(b=>bytes(read(b,size,size)))
    if(normal)for(let i=0;i<normal.length;i+=4)normal[i+3]=h[i]
    if(!colour)return {normal}
    let sum=0
    for(let i=0;i<colour.length;i+=4)sum+=.3*lin[colour[i]]+.59*lin[colour[i+1]]+.11*lin[colour[i+2]]
    // 256 values in, so 256 powers are enough.
    const k=mean/Math.max(1e-4,sum/(size*size)),tone=Uint8Array.from(lin,v=>enc(v*k))
    for(let i=0;i<colour.length;i+=4){
      colour[i]=tone[colour[i]];colour[i+1]=tone[colour[i+1]];colour[i+2]=tone[colour[i+2]];colour[i+3]=a[i]
    }
    frei(a,h);return {colour,normal}
  }
}

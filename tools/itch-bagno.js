// Worker of tools/itch-pack.mjs, in a Chrome without a window and without the graphics card. It turns one picture set of the game into
// small WebP files and says how far each is from the original.
// WebP keeps colour at half the resolution. Good for photographs, not for data: every channel that is a number (slope, roughness, height,
// leaf masks) becomes a grey picture of its own, side by side in one file.
const plain={colorSpaceConversion:'none',premultiplyAlpha:'none'}
const lin=Float32Array.from({length:256},(_,i)=>{const c=i/255;return c<.04045?c/12.92:((c+.055)/1.055)**2.4})
const enc=Uint8Array.from({length:8193},(_,i)=>{const x=i/8192;return Math.round(255*(x<.0031308?x*12.92:1.055*x**(1/2.4)-.055))})
const context=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
// The atlases keep numbers in transparent texels too: the colour around every leaf, the pattern of the puddles. A canvas and ImageDecoder both give those back as black (up to
// version 11.1 the package had them so: hardly a puddle on any road, leaves that went dark toward their edges and with distance). So a PNG with alpha is read here byte by byte,
async function bytewise(blob){
  const b=new Uint8Array(await blob.arrayBuffer()),v=new DataView(b.buffer),w=v.getUint32(16),h=v.getUint32(20),parts=[];if(b[24]!==8||b[28])throw Error('a PNG of another kind')
  for(let i=8;i<b.length;){const n=v.getUint32(i);if(String.fromCharCode(...b.subarray(i+4,i+8))==='IDAT')parts.push(b.subarray(i+8,i+8+n));i+=12+n}
  const r=new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),s=w*4,o=new Uint8ClampedArray(s*h),q=new Uint8Array(o.buffer)
  for(let y=0,p=0,i=0;y<h;y++){
    const f=r[p++]
    for(let x=0;x<s;x++,p++,i++){
      const a=x>3?q[i-4]:0,u=y?q[i-s]:0
      if(f===0)q[i]=r[p];else if(f===1)q[i]=r[p]+a;else if(f===2)q[i]=r[p]+u;else if(f===3)q[i]=r[p]+(a+u>>1)
      else{const c=x>3&&y?q[i-s-4]:0,e=a+u-c,A=Math.abs(e-a),B=Math.abs(e-u),C=Math.abs(e-c);q[i]=r[p]+(A<=B&&A<=C?a:B<=C?u:c)}
    }
  }
  return {w,h,data:o}
}
// and a WebP with alpha goes over a texture, which keeps them.
let gl=null
async function texture(blob){
  const b=await createImageBitmap(blob,plain),w=b.width,h=b.height;gl??=new OffscreenCanvas(1,1).getContext('webgl2');if(!gl)throw Error('no WebGL 2 for a WebP with alpha')
  const x=gl.createTexture(),f=gl.createFramebuffer(),q=new Uint8Array(w*h*4);gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,b);b.close()
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,q);const bad=gl.getError();gl.deleteFramebuffer(f);gl.deleteTexture(x)
  if(bad)throw Error('WebGL '+bad);return {w,h,data:new Uint8ClampedArray(q.buffer)}
}
// RGBA bytes of a picture at w pixels across; the game's own way of making it smaller (sviluppo-bagni.js).
async function pixels(url,w){
  const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status)
  const blob=await r.blob(),head=new Uint8Array(await blob.slice(0,32).arrayBuffer()),png=head[0]===0x89,webp=head[0]===0x52
  if(png&&head[25]===6)return bytewise(blob)
  if(webp)return texture(blob)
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
// The size that the strong Mac shows. Its pages take the big file and make it smaller (sviluppo-bagni.js: canvas, 'high'); this file is to give them the same
// picture. R, the original brought to that size by the same filter, is the measure: no number of the file may be further from R than what the page has made of
// the big file so far (or than 1.4 of 255), nor may its finest detail (each point against its four neighbours) be less like that of R. The lowest quality
// that holds both.
// Colour: WebP halves the resolution of the hues, and the page so far had them whole, from a picture twice as large. So it is brightness and two hues as three
// grey pictures, the hues with half their contrast (they may be twice as rough); or one coloured picture where that is good enough, and smaller.
const smaller=(b,x,W,H,w,h)=>{const g=context(w,h);g.imageSmoothingQuality='high';if(W===w)g.drawImage(b,-x,0);else g.drawImage(b,x,0,W,H,0,0,w,h);return g.getImageData(0,0,w,h).data}
const hues=(d,n)=>{const Y=new Float32Array(n),B=new Float32Array(n),R=new Float32Array(n);for(let i=0,k=0;k<n;i+=4,k++){const r=d[i],g=d[i+1],b=d[i+2];Y[k]=.299*r+.587*g+.114*b;B[k]=128-.168736*r-.331264*g+.5*b;R[k]=128+.5*r-.418688*g-.081312*b}return [Y,B,R]}
const single=(d,n)=>{const P=new Float32Array(n);for(let k=0;k<n;k++)P[k]=d[4*k];return P}
const edge=(a,w,h)=>{const o=new Float32Array((w-2)*(h-2));let k=0;for(let y=1;y<h-1;y++)for(let x=1,i=y*w+1;x<w-1;x++,i++)o[k++]=a[i]-.25*(a[i-1]+a[i+1]+a[i-w]+a[i+w]);return o}
const alike=(a,b)=>{let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i]}return ab/Math.sqrt(aa*bb+1e-9)}
const away=(a,b)=>{let s=0;for(let i=0;i<a.length;i++){const e=a[i]-b[i];s+=e*e}return db(s,a.length)}
const greys=(planes,w,h)=>{const g=context(w*planes.length,h);planes.forEach((P,k)=>{const m=new ImageData(w,h);for(let i=0;i<P.length;i++){m.data[4*i]=m.data[4*i+1]=m.data[4*i+2]=P[i];m.data[4*i+3]=255}g.putImageData(m,k*w,0)});return g}
async function middle(p,{planes,size:w,today,of:row=planes?.length??1}){ // (row: how many pictures lie in the big file; one alone is the last of them)
  const lo=.55,hi=.985
  const h=Math.round(p.h*w/p.w),n=w*h,opaque=c=>{const m=new ImageData(p.w,p.h),d=p.data;for(let i=0;i<d.length;i+=4){m.data[i]=d[i+(c??0)];m.data[i+1]=d[i+(c??1)];m.data[i+2]=d[i+(c??2)];m.data[i+3]=255}const g=context(p.w,p.h);g.putImageData(m,0,0);return g.canvas}
  const small=planes?null:smaller(opaque(),0,p.w,p.h,w,h),R=planes?planes.map(c=>single(smaller(opaque(c),0,p.w,p.h,w,h),n)):hues(small,n),E=R.map(P=>edge(P,w,h))
  const r=await fetch(today);if(!r.ok)throw Error('the big file is not there '+today)
  const file=await r.blob(),b=await createImageBitmap(file,plain),W=b.width/row,rate=P=>P.map((a,i)=>[away(a,R[i]),+alike(edge(a,w,h),E[i]).toFixed(4)])
  const T=rate(planes?planes.map((_,k)=>single(smaller(b,(row-planes.length+k)*W,W,b.height,w,h),n)):hues(smaller(b,0,W,b.height,w,h),n));b.close()
  // (better than anybody sees need not get better still: a file four times as large as shown comes out at 50 dB. Hues are looked at less closely than brightness)
  const good=M=>M.every(([d,s],i)=>{const hue=!planes&&i;return d>=Math.min(T[i][0]-.1,hue?40:45)&&(d>=44||s>=(hue?Math.min(T[i][1]-.03,.7):Math.min(T[i][1]-.004,.99)))})
  let best=null
  for(const how of planes?['grey']:['colour','hues']){
    const g=how==='colour'?(()=>{const g=context(w,h);g.putImageData(new ImageData(new Uint8ClampedArray(small),w,h),0,0);return g})():greys(how==='hues'?R.map((P,k)=>k?P.map(v=>128+(v-128)/2):P):R,w,h)
    const see=async q=>{const blob=await g.canvas.convertToBlob({type:'image/webp',quality:q}),b=await createImageBitmap(blob,plain),M=rate(how==='colour'?hues(smaller(b,0,w,h,w,h),n):R.map((_,k)=>{const P=single(smaller(b,k*w,w,h,w,h),n);return k&&how==='hues'?P.map(v=>128+(v-128)*2):P}));b.close();return {blob,q,far:M.map(m=>m[0]),fine:M.map(m=>m[1]),how,ok:good(M)}}
    let a=lo,z=hi,top=await see(hi);if(!top.ok)continue
    for(let k=0;k<6;k++){const at=+((a+z)/2).toFixed(4),t=await see(at);if(t.ok){top=t;z=at}else a=at}
    if(!best||top.blob.size<best.blob.size)best=top
  }
  // (an empty file: the big one is as good and hardly larger)
  const was={today:file.size,was:T.map(t=>t[0]),fineWas:T.map(t=>t[1])}
  return best&&best.blob.size<.85*file.size?{...best,...was}:{blob:new Blob([]),q:0,far:[],...was}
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
      if(f.today){
        const {blob,...m}=await middle(p,f),r=await fetch('/out/'+f.out,{method:'POST',body:blob});if(!r.ok)throw Error('not stored '+f.out)
        delete m.ok;out.push({out:f.out,w:f.size,h:Math.round(p.h*f.size/p.w),bytes:blob.size,...m});continue
      }
      if(f.size&&f.size<p.w)p=shrink(p,f.size,f.srgb)
      const {blob,q,far,miss}=await press(p,f)
      const r=await fetch('/out/'+f.out,{method:'POST',body:blob});if(!r.ok)throw Error('not stored '+f.out)
      out.push({out:f.out,w:p.w,h:p.h,bytes:blob.size,q,far,miss})
    }
    if(job.peek){const d=all[job.peek[0]].data,c=job.peek[1];let m=0;for(let i=c;i<d.length;i+=4)m+=d[i];range.mean=m/(d.length/4)/255}
    postMessage({id,out,range,ms:performance.now()-t0|0})
  }catch(e){postMessage({id,error:String(e?.stack||e)})}
}

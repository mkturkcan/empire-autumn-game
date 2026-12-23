// Does anything pop or flicker while driving? Stills never show that.
// Usage: node tools/motion.mjs <outDir> <route>[@d,d,...] [<route>...]
//   Env: SKY=afternoon WEATHER=3 SPEED=25 SECONDS=4 WIDTH=3840 HEIGHT=2160 QUALITY=<profile index, default last>
//        QS=lite=1 more for the address; SCALE=.65 the inner picture that the adaptive path is held at (default: the preset's own)
//        DYNAMIC=0 without the adaptive path. A player has it on, and with it the joined road strips and the coarse
//        guard rails (road-bands.js); the scale of the picture is held, so nothing depends on how fast this machine is.
// What changes with distance alone, however slowly: tools/pops.mjs (the picture stands still, the car drives on).
// Drives in fixed 60 Hz steps from each place and looks at every frame in
// 24 px blocks (160 x 90). A pop is a group of blocks that jumps from one
// frame to the next while the frames before and after hardly change.
// Writes <route>.json and, for the worst pops, before|after pictures.
// "grain" is the mean change of single pixels against the average of the
// frame before and after (0..255), in 40 full-resolution windows across the
// picture. At SPEED=.1 the picture nearly stands still, so what is left is
// shimmer: the places with the strongest grain are saved as pictures too.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
// The scans at half their side, so that nine such runs fit side by side; FULL=1 for the real size (tools/chrome.mjs).
if(!process.env.FULL)process.env.LEAN??='1'
const [out,...roads]=process.argv.slice(2)
if(!out||!roads.length){console.error('usage: node tools/motion.mjs <outDir> <route>[@d,d,...] ...');process.exit(2)}
fs.mkdirSync(out,{recursive:true})
const env=(k,v)=>process.env[k]??v,opt={style:env('SKY','afternoon'),weather:+env('WEATHER',3),v:+env('SPEED',25),seconds:+env('SECONDS',4),q:+env('QUALITY',-1),adaptive:env('DYNAMIC','1')!=='0',size:+env('SCALE',0)}

// Runs in the page.
const watch=async({d,style,weather,v,seconds,q,adaptive,size})=>{
  const {app,game}=window,s=app.state,wait=ms=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(requestAnimationFrame)
  const profiles=(await import('/src/fidelity.js')).profiles
  app.prefs.quality=q<0?profiles.length-1:q
  app.prefs.dynamic=adaptive;app.plan=null;app.quality();game.rig.weather=weather
  if(adaptive){app.autoScale=size||profiles[app.prefs.quality].scale||1;app.quality()}
  s.trafficEnabled=false // nobody steers here: other cars would drive through the camera
  for(let i=0;i<30;i++){window.show(d,style,0,null,1.38);await wait(120)}
  for(const t of s.traffic)t.active=false;s.traffic.length=0
  const W=160,H=90,R=6,gl=game.r.domElement,canvas=(w,h)=>{const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:false});x.imageSmoothingQuality='high';return {c,x}}
  const small=canvas(W,H),ring=Array.from({length:R},()=>canvas(1920,1080)),GX=8,GY=5,gw=96,gh=54,full=canvas(gl.width,gl.height),fine=canvas(GX*gw,GY*gh),cells=new Float64Array(GX*GY)
  const step=()=>{s.d+=v/60;s.time=(s.time||0)+1/60;s.vel=v;game.draw(s,s.time)}
  for(let i=0;i<60;i++){step();await raf()}
  const N=Math.round(seconds*60),F=[],G=[],pops=[],x0=Math.round(W*.14),x1=Math.round(W*.86),y0=4,y1=Math.round(H*.6)
  let grains=0
  // Something that moves through the picture jumps in every frame along its way.
  // A pop happens once: nothing like it nearby in the two frames around it.
  const best=[],single=p=>!pops.some(q=>q!==p&&q.frame!==p.frame&&Math.abs(q.frame-p.frame)<3&&Math.hypot(q.x-p.x,q.y-p.y)<170&&q.score>p.score*.2)
  const diff=(a,b,i)=>(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
  for(let k=0;k<N;k++){
    step()
    // One copy on the card; everything else is taken from it, so only small pictures are read back.
    full.x.drawImage(gl,0,0);const r=ring[k%R];r.x.drawImage(full.c,0,0,1920,1080)
    small.x.drawImage(r.c,0,0,W,H);F.push(small.x.getImageData(0,0,W,H).data)
    for(let j=0;j<GY;j++)for(let i=0;i<GX;i++)fine.x.drawImage(full.c,Math.round(gl.width*(i+.5)/GX-gw/2),Math.round(gl.height*(.06+.88*(j+.5)/GY)-gh/2),gw,gh,i*gw,j*gh,gw,gh)
    G.push(fine.x.getImageData(0,0,GX*gw,GY*gh).data)
    if(k>1){
      const a=G[k-2],b=G[k-1],c=G[k]
      for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){
        let e=0,n=0
        for(let y=0;y<gh;y+=2)for(let x=0;x<gw;x+=2){const q=((j*gh+y)*GX*gw+i*gw+x)*4+1;e+=Math.abs(b[q]-(a[q]+c[q])/2);n++}
        cells[j*GX+i]+=e/n
      }
      grains++;G[k-2]=null
    }
    if(k>=5){
      // Frame t against its neighbours: t-3..t-1 before, t+1..t+2 after.
      const t=k-2,flag=new Float32Array(W*H)
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        if(y>H*.44&&Math.abs(x-W/2)<W*.21)continue // the car: sun and shade really do jump on it
        const i=(y*W+x)*4,now=diff(F[t],F[t-1],i)
        const around=Math.max(diff(F[t-1],F[t-2],i),diff(F[t-2],F[t-3],i),diff(F[t+1],F[t],i),diff(F[t+2],F[t+1],i))
        const e=now-1.6*around;if(e>2.2)flag[y*W+x]=e
      }
      const seen=new Uint8Array(W*H)
      for(let p=0;p<flag.length;p++)if(flag[p]&&!seen[p]){
        const todo=[p];seen[p]=1;let n=0,sum=0,sx=0,sy=0
        while(todo.length){
          const q=todo.pop(),x=q%W,y=q/W|0;n++;sum+=flag[q];sx+=x;sy+=y
          for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const o=(y+j)*W+x+i;if(flag[o]&&!seen[o]){seen[o]=1;todo.push(o)}}
        }
        if(n>=3){
          pops.push({frame:t,d:+(s.d-2*v/60).toFixed(1),blocks:n,score:+sum.toFixed(1),x:Math.round(sx/n/W*1920),y:Math.round(sy/n/H*1080)})
        }
      }
      // Two frames later it is known which of them happened only once; the
      // strongest five get a picture, the frame before beside the frame itself.
      const f=t-2
      for(const p of pops)if(p.frame===f&&single(p)){
        const X=Math.max(0,Math.min(1440,p.x-240)),Y=Math.max(0,Math.min(780,p.y-150)),pic=canvas(960,300)
        pic.x.drawImage(ring[(f-1)%R].c,X,Y,480,300,0,0,480,300);pic.x.drawImage(ring[f%R].c,X,Y,480,300,480,0,480,300);p.blob=pic.c
        best.push(p);best.sort((a,b)=>b.score-a.score);for(const q of best.splice(5))delete q.blob
      }
      F[t-3]=null
    }
    await raf()
  }
  const once=pops.filter(single).sort((a,b)=>b.score-a.score)
  for(const p of pops)if(p.blob){
    const u=new Uint8Array(await (await p.blob.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer());let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));p.jpg=btoa(t);delete p.blob
  }
  // Where it shimmers most, with a picture of the place at full resolution.
  const map=Array.from(cells,(e,k)=>({grain:e/grains,x:Math.round(1920*(k%GX+.5)/GX),y:Math.round(1080*(.06+.88*((k/GX|0)+.5)/GY))})).sort((a,b)=>b.grain-a.grain),grainy=map.slice(0,3)
  for(const g of grainy){
    const f=gl.width/1920,pic=canvas(480,300);pic.x.drawImage(full.c,Math.max(0,Math.min(gl.width-480,g.x*f-240)),Math.max(0,Math.min(gl.height-300,g.y*f-150)),480,300,0,0,480,300)
    const u=new Uint8Array(await (await pic.c.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer());let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));g.jpg=btoa(t)
  }
  return {pops:once,passing:pops.length-once.length,grain:map.reduce((a,g)=>a+g.grain,0)/map.length,grainy,width:gl.width}
}

// One turn on the graphics card per road, so that others get theirs in between.
for(const road of roads){
  const free=await gpu('shared'),PORT=await port()
  const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try{
    const [id,at]=road.split('@'),t0=Date.now(),page=await browser.newPage({viewport:{width:+env('WIDTH',3840),height:+env('HEIGHT',2160)},deviceScaleFactor:1}),errors=[]
    page.on('pageerror',e=>errors.push(String(e).slice(0,200)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
    if(process.env.PATCH)await (await import('file:///'+path.resolve(process.env.PATCH).replaceAll('\\','/'))).default(page) // edits for this page only, as in pops.mjs
    await page.goto(`http://localhost:${PORT}/?test=1&samples=1&route=${id}${process.env.QS?'&'+process.env.QS:''}`)
    await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
    const length=await page.evaluate(async()=>(await import('/src/route.js')).LENGTH),places=at?at.split(',').map(Number):[.05,.27,.5,.72,.93].map(f=>Math.round(f*length/10)*10),all=[]
    for(const d of places){
      const r=await page.evaluate(watch,{d,...opt})
      r.pops.forEach((p,i)=>{if(p.jpg){p.file=`${id}-d${Math.round(p.d)}-${i}.jpg`;fs.writeFileSync(path.join(out,p.file),Buffer.from(p.jpg,'base64'));delete p.jpg}})
      r.grainy.forEach((g,i)=>{g.file=`${id}-d${d}-grain${i}.jpg`;fs.writeFileSync(path.join(out,g.file),Buffer.from(g.jpg,'base64'));delete g.jpg})
      all.push({d,...r})
      console.log(`${id} d${d} w${opt.weather}  pops ${String(r.pops.length).padStart(3)}  strongest ${r.pops.slice(0,3).map(p=>`${p.score} at d${p.d} (${p.blocks} blocks)`).join(', ')||'-'}  grain ${r.grain.toFixed(2)}, most ${r.grainy.map(g=>`${g.grain.toFixed(1)} at ${g.x},${g.y}`).join(', ')}`)
    }
    fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(all,null,1))
    if(errors.length)console.log(id,'ERRORS',[...new Set(errors)].join(' | '))
    console.log(`${id} done in ${Math.round((Date.now()-t0)/1000)} s`)
  }catch(e){console.log(road,'FAILED',String(e).slice(0,300));process.exitCode=1}
  finally{await browser.close();free()}
}

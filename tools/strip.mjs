// The whole road at one glance: a small picture every STEP metres, 64 to a sheet.
// Finds what single stills miss: slabs over the lane, holes, bare or odd places.
// Usage: node tools/strip.mjs <outDir> [<route>[@from-to] ...]     default: all six real roads
//   Env: QS=lite=1 QUALITY=1 (the light game; default: the full one at its best)
//   Env: STEP=100 SKY=afternoon WEATHER=3 (1 after rain, 2 rain, 3 dry, 4 snow) VIEW=0
//   LOOKS=all: one sheet per road instead, eight places side by side in eight lights and weathers,
//   or your own list, LOOKS=sunset:2,journey:4 (sky:weather); PLACES=3000,6010 for other places
// Writes <route>-<n>.jpg (8 x 8 pictures of 480 x 270, numbered in metres) or <route>-looks.jpg. About 25 s per kilometre.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
// The scans at half their side, so that nine such runs fit side by side; FULL=1 for the real size (tools/chrome.mjs).
if(!process.env.FULL)process.env.LEAN??='1'
const [out,...args]=process.argv.slice(2)
if(!out){console.error('usage: node tools/strip.mjs <outDir> [<route>[@from-to] ...]');process.exit(2)}
fs.mkdirSync(out,{recursive:true})
const env=(k,v)=>process.env[k]??v,opt={step:+env('STEP',100),style:env('SKY','afternoon'),weather:+env('WEATHER',3),view:+env('VIEW',0)}
const roads=args.length?args:['ny23a','whiteface','ny86','ny9n','ny73','ny218']
const looks=process.env.LOOKS&&(process.env.LOOKS==='all'?'journey:3,journey:2,journey:4,afternoon:1,afternoon:4,sunset:1,sunset:2,sunset:4':process.env.LOOKS).split(',').map(l=>l.split(':'))
const skies={journey:'morning',afternoon:'afternoon',sunset:'low sun'},weathers=['changing','after rain','rain','dry','snow']

// Runs in the page: one sheet of the given pictures, returned as JPEG.
const sheet=async({shots,view,q})=>{
  const {app,game}=window,s=app.state,wait=ms=>new Promise(r=>setTimeout(r,ms)),C=8,w=480,h=270
  const n=shots.length,c=new OffscreenCanvas(C*w,Math.ceil(n/C)*h),x=c.getContext('2d');x.imageSmoothingQuality='high';x.font='bold 22px sans-serif'
  app.prefs.quality=q??(await import('/src/fidelity.js')).profiles.length-1;app.prefs.dynamic=false;app.plan=null;app.quality()
  s.trafficEnabled=false
  // Place by place, so that a place loads once for all its looks.
  const order=shots.map((q,i)=>({...q,i})).sort((a,b)=>a.d-b.d||a.i-b.i);let last={}
  for(const {d,style,weather,text,i} of order){
    game.rig.weather=weather
    // The first place of a sheet has everything to load; from there on most of it is there already. Another
    // light or weather needs a few pictures more: clouds, sky and reflections are renewed in parts.
    const first=last.d===undefined,far=!first&&Math.abs(d-last.d)>400,look=last.style!==style||last.weather!==weather
    for(let k=0;k<(first?26:far?20:look?14:7);k++){window.show(d,style,view,null,1);await wait(first||far?120:look?90:55)}
    last={d,style,weather}
    // The canvas is empty again once the browser has shown it: draw and read in one go.
    window.show(d,style,view,null,1)
    const X=i%C*w,Y=(i/C|0)*h
    x.drawImage(game.r.domElement,X,Y,w,h);x.fillStyle='#000a';x.fillRect(X,Y,x.measureText(text).width+14,26);x.fillStyle='#fff';x.fillText(text,X+6,Y+20)
  }
  const u=new Uint8Array(await (await c.convertToBlob({type:'image/jpeg',quality:.88})).arrayBuffer());let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return {jpg:btoa(t),n}
}

// One turn on the graphics card per sheet, about a minute, so that others get theirs in between.
for(const road of roads){
  const [id,range]=road.split('@'),t0=Date.now(),errors=[]
  let length=0,from=20,to=0,k=0
  if(range)[from,to]=range.split('-').map(Number)
  for(let d0=from;!k||!looks&&d0<=to;d0+=64*opt.step){
    const free=await gpu('shared'),PORT=await port()
    const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
    try{
      const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
      page.on('pageerror',e=>errors.push(String(e).slice(0,200)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
      await page.goto(`http://localhost:${PORT}/?test=1&samples=1&route=${id}${process.env.QS?'&'+process.env.QS:''}`)
      await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
      if(!to){length=await page.evaluate(async()=>(await import('/src/route.js')).LENGTH);to=length-10}
      const places=process.env.PLACES?process.env.PLACES.split(',').map(Number):Array.from({length:8},(_,i)=>Math.round((from+(to-from)*(i+.5)/8)/10)*10)
      const shots=looks?looks.flatMap(([style,weather])=>places.map(d=>({d,style,weather:+weather,text:`${d} ${skies[style]}, ${weathers[weather]}`}))):Array.from({length:Math.min(64,Math.floor((to-d0)/opt.step)+1)},(_,i)=>({d:d0+i*opt.step,style:opt.style,weather:opt.weather,text:String(d0+i*opt.step)}))
      const r=await page.evaluate(sheet,{shots,view:opt.view,q:process.env.QUALITY!=null?+process.env.QUALITY:null}),file=path.join(out,`${id}-${looks?'looks':k}.jpg`)
      fs.writeFileSync(file,Buffer.from(r.jpg,'base64'));console.log(file,r.n,looks?'pictures':`pictures from ${d0} m`)
    }catch(e){console.log(road,'FAILED',String(e).slice(0,300));if(!to)to=-1}
    finally{await browser.close();free()}
    k++
  }
  console.log(`${road} done in ${Math.round((Date.now()-t0)/1000)} s${errors.length?', errors: '+[...new Set(errors)].slice(0,3).join(' | '):''}`)
}

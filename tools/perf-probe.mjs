// Quick frame-cost probe on one road: about a minute, for checks between full stress runs.
// Usage: node tools/perf-probe.mjs <road> [d:weather[:style] ...]
//   weather: 3 dry, 1 after rain, 2 rain, 4 snow   style: journey|afternoon|sunset
// Env: PORT (5174), WIDTH/HEIGHT (3840x2160), SECONDS sampled per spot (5), SETTLE (3), QS extra URL parameters.
// Every spot drives on cruise control. Cinematic normally floats between 1.41x and 1.1x of the
// native resolution; here it is pinned at SCALE (1.1, the lowest the game may ever go) so runs are
// comparable, and each frame is finished on the GPU before the next one starts.
// GPU ms over ~11.5 here means the game has no headroom left at that spot.
// LIMIT=45 starts no further spot that would keep the GPU longer than that many seconds.
// It takes the GPU alone (tools/gpu.mjs) and reports how busy it was BEFORE it started: above ~10 %
// something outside these tools was using it and the result is not clean.
import {execFileSync} from 'node:child_process'
import {gpu,port,chrome} from './gpu.mjs'
const [route='ny23a',...rest]=process.argv.slice(2)
const defaults={ny23a:['700:3','3000:3','3000:2','8310:3','3000:4'],ny218:['300:3','2729:3','2729:2','4460:3','2729:4'],whiteface:['3000:3','6500:3','6500:2','7400:3','6500:4'],
  ny9n:['3600:3','4800:3','4800:2','4850:3','4800:4'],ny73:['800:3','2113:3','2113:2','3250:3','2113:4'],ny86:['500:3','3690:3','5750:3','5750:2','5750:4']}
const spots=(rest.length?rest:defaults[route]||['3000:3']).map(s=>{const [d,w='3',style='afternoon']=s.split(':');return {d:+d,w:+w,style}})
const W=+(process.env.WIDTH||3840),H=+(process.env.HEIGHT||2160),secs=+(process.env.SECONDS||5),settle=+(process.env.SETTLE||3)
const smi=()=>execFileSync('nvidia-smi',['--query-gpu=utilization.gpu,memory.used','--format=csv,noheader,nounits']).toString().trim().split(',').map(Number)
const free=await gpu('alone'),PORT=await port(),before=smi(),t0=Date.now(),limit=+(process.env.LIMIT||Infinity)
const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit',`--window-size=${W},${H}`]})
const names={1:'after rain',2:'rain',3:'dry',4:'snow'},rows=[],errors=[]
try{
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e).slice(0,200)))
  let loads=0;page.on('framenavigated',f=>{if(f===page.mainFrame())loads++})
  await page.goto(`http://localhost:${PORT}/?route=${route}${process.env.QS?'&'+process.env.QS:''}`)
  await page.waitForFunction('window.app&&window.app.ready',null,{timeout:420000})
  await page.evaluate(async scale=>{
    window.__scale=scale
    const {app,game}=window,{profiles}=await import('/src/fidelity.js')
    app.prefs.quality=profiles.length-1;app.prefs.frameLimit=2;app.prefs.dynamic=true;app.plan=null;app.quality()
    const pin=()=>{app.plan.floor=app.plan.maxScale=app.plan.initial=app.autoScale=window.__scale;app.quality()};pin()
    const S=window.__p={f:[],g:[],last:0,on:false},gl=game.r.getContext(),px=new Uint8Array(4),draw=game.draw.bind(game)
    game.draw=(...a)=>{const r=draw(...a);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return r}
    const wt=app.workTimer,cost=wt.cost.bind(wt)
    wt.cost=()=>{if(S.on&&wt.samples)S.g.push(...wt.samples);return cost()}
    const tick=()=>{if(app.lastDraw!==S.last){if(S.on&&S.last)S.f.push(app.lastDraw-S.last);S.last=app.lastDraw}requestAnimationFrame(tick)}
    requestAnimationFrame(tick)},+(process.env.SCALE||1.1))
  await page.mouse.click(W/2,H/2)
  for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(500)}
  await page.keyboard.down('KeyW')
  for(const s of spots){
    if((Date.now()-t0)/1000+settle+secs>limit){console.log(`${route} d${s.d} ${names[s.w]||s.w}: not measured, ${limit} s are over`);continue}
    await page.evaluate(s=>{const {app,game}=window;app.restart(s.d,'drive');game.rig.weather=s.w;if(s.style&&'style' in app.prefs)app.prefs.style=s.style;if(!app.state.autopilot)app.state.toggleCruise?.();window.__p.on=false},s)
    await page.waitForTimeout(settle*1000)
    await page.evaluate(()=>{const S=window.__p;S.f=[];S.g=[];S.last=0;S.on=true})
    await page.waitForTimeout(secs*1000)
    const r=await page.evaluate(()=>{const S=window.__p,q=(v,p)=>v.length?v[Math.min(v.length-1,Math.floor(v.length*p))]:NaN,f=S.f.slice().sort((a,b)=>a-b),g=S.g.slice().sort((a,b)=>a-b);S.on=false
      const i=window.game.r.info;return {n:f.length,med:q(f,.5),p99:q(f,.99),max:f.at(-1),gpu:q(g,.5),gpu95:q(g,.95),gn:g.length,scale:window.app.autoScale,d:Math.round(window.app.state.d),tris:i.render.triangles,calls:i.render.calls}})
    rows.push({...s,...r})
    console.log(`${route} d${String(s.d).padStart(5)} ${(names[s.w]||s.w).padEnd(10)} ${String(Math.round(1000/r.med)).padStart(4)} fps median  ${String(Math.round(1000/r.p99)).padStart(4)} fps 1% low  max ${r.max?.toFixed(0)} ms  GPU ${r.gpu?.toFixed(2)} / p95 ${r.gpu95?.toFixed(2)} ms  frames ${r.n}  scale ${r.scale??1}  ended d${r.d}`)
  }
  await page.keyboard.up('KeyW')
  const after=smi()
  console.log(`VRAM ${after[1]} MiB  GPU busy before start ${before[0]} %  reloads ${loads-1}  errors ${errors.length}${errors.length?' '+errors[0]:''}`)
}finally{await browser.close();free()}

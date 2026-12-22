// What stalls the main thread while driving? Records a CPU profile for a few seconds and lists,
// for every frame that took too long, the functions that were running in it.
// Usage: node tools/cpu-hitches.mjs <road> [d[:weather]]   Env: SECONDS (8), LIMIT ms that counts as a hitch (20), PORT
import {gpu,port,chrome} from './gpu.mjs'
const [route='ny23a',spot='3000:2']=process.argv.slice(2),[d,w='3']=spot.split(':').map(Number),secs=+(process.env.SECONDS||8),LIMIT=+(process.env.LIMIT||20)
const free=await gpu('alone'),PORT=await port(),W=3840,H=2160
const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit',`--window-size=${W},${H}`]})
try{
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
  await page.goto(`http://localhost:${PORT}/?route=${route}`)
  await page.waitForFunction('window.app&&window.app.ready',null,{timeout:420000})
  await page.evaluate(async()=>{const {app}=window,{profiles}=await import('/src/fidelity.js')
    app.prefs.quality=profiles.length-1;app.prefs.frameLimit=2;app.prefs.dynamic=true;app.plan=null;app.quality();app.plan.floor=app.plan.maxScale=app.plan.initial=app.autoScale=1.1;app.quality()
    // Finish each frame before the next: otherwise Chrome queues frames far ahead of the GPU and the
    // wait lands on whichever GL call comes next. Time spent in gpuWait is the graphics card, not a stall.
    const {game}=window,gl=game.r.getContext(),px=new Uint8Array(4),draw=game.draw.bind(game)
    game.draw=(...a)=>{const r=draw(...a);(function gpuWait(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)})();return r}})
  await page.mouse.click(W/2,H/2);for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(400)}
  await page.keyboard.down('KeyW')
  await page.evaluate(([d,w])=>{const {app,game}=window;app.restart(d,'drive');game.rig.weather=w||3;if(!app.state.autopilot)app.state.toggleCruise?.()
    const F=window.__f=[],tick=()=>{const t=performance.now(),dt=t-(window.__t||t);window.__t=t;F.push([t,dt]);requestAnimationFrame(tick)};requestAnimationFrame(tick)},[d,w])
  await page.waitForTimeout(3000)
  const cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:250})
  const now=()=>page.evaluate(()=>performance.now())
  const a=await now();await cdp.send('Profiler.start');const b=await now()
  await page.waitForTimeout(secs*1000)
  const {profile}=await cdp.send('Profiler.stop'),frames=await page.evaluate(t=>window.__f.filter(f=>f[0]>t),b)
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of profile.nodes)for(const c of n.children||[])parent.set(c,n.id)
  const label=n=>{const c=n.callFrame;return `${c.functionName||'(anonymous)'} ${c.url.split('/').pop().split('?')[0]}:${c.lineNumber+1}`}
  // Name the innermost function of our own source under which each sample ran, plus the leaf.
  const own=id=>{let k=id;while(k){const n=nodes.get(k);if(n.callFrame.functionName==='gpuWait')return 'gpuWait';if(/\/src\//.test(n.callFrame.url))return label(n);k=parent.get(k)}return label(nodes.get(id))}
  const root=id=>{let k=id,last='';while(k){const n=nodes.get(k);if(/\/src\//.test(n.callFrame.url))last+=' < '+label(n);k=parent.get(k)}return last.split(' < ').slice(1,6).join(' < ')}
  let t=profile.startTime;const offset=(a+b)/2-profile.startTime/1000,samples=profile.samples.map((s,i)=>{t+=profile.timeDeltas[i];return [t/1000+offset,s,profile.timeDeltas[i]/1000]})
  const dt=frames.map(f=>f[1]).sort((x,y)=>x-y),q=p=>dt[Math.floor(dt.length*p)]
  console.log(`${route} d${d} weather ${w||3}: ${frames.length} frames, median ${q(.5).toFixed(1)} ms, p99 ${q(.99).toFixed(1)} ms, worst ${dt.at(-1).toFixed(1)} ms, over ${LIMIT} ms: ${dt.filter(x=>x>LIMIT).length}`)
  const slow=frames.filter(f=>f[1]>LIMIT).sort((x,y)=>y[1]-x[1])
  const total=new Map()
  for(const [end,len] of slow){const m=new Map();for(const [ts,id,ms] of samples)if(ts>end-len&&ts<=end){const k=own(id);m.set(k,(m.get(k)||0)+ms);total.set(k,(total.get(k)||0)+ms)}
    if(slow.indexOf(slow.find(s=>s[0]===end))<6)console.log(`  ${len.toFixed(1).padStart(5)} ms: `+[...m].sort((x,y)=>y[1]-x[1]).slice(0,5).map(([k,v])=>`${k} ${v.toFixed(1)}`).join(' | '))}
  console.log('ALL SLOW FRAMES TOGETHER');for(const [k,v] of [...total].sort((x,y)=>y[1]-x[1]).slice(0,16))console.log(`${v.toFixed(1).padStart(7)} ms  ${k}`)
  const heavy=new Map();for(const [,id,ms] of samples){const k=root(id);if(k)heavy.set(k,(heavy.get(k)||0)+ms)}
  console.log('BUSIEST CALL PATHS (ms per frame)');for(const [k,v] of [...heavy].sort((x,y)=>y[1]-x[1]).slice(0,12))console.log(`${(v/frames.length).toFixed(3).padStart(7)}  ${k}`)
}finally{await browser.close();free()}

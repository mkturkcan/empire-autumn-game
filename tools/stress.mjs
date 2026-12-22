// Repeatable GPU stress / soak run for the top quality preset.
// Usage: node tools/stress.mjs [minutes=10]
// Env: PORT (default: the still server on 5180 if it runs, else 5174), WIDTH/HEIGHT (default 3840x2160), QUALITY (profile
// index, default last = Cinematic), HEADED=1 to watch it, UNCAPPED=0 to keep
// the in-game 60 fps limiter. ROUTE=<id> runs on a real road (ny23a,
// whiteface, ny86, ny9n, ny73, ny218): its regions are that road's sprints.
// Default ROUTE=strada, the fictional road (six 4 km regions).
// Drives on cruise control through all six regions in every weather type,
// and logs frame-time percentiles, hitches > 50 ms, WebGL context losses,
// nvidia-smi temperature/power/fan/VRAM/clock samples and Windows System
// log errors (nvlddmkm, Display, WHEA, DWM) to temp/stress/<timestamp>.json
// plus a short human-readable summary next to it.
import {chromium} from 'playwright'
import {execFile} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {gpu as gpuTurn,port as serverPort} from './gpu.mjs'

const minutes=Number(process.argv[2]||10)
const W=Number(process.env.WIDTH||3840),H=Number(process.env.HEIGHT||2160)
const free=await gpuTurn('alone'),port=await serverPort()
const started=new Date()
const stamp=started.toISOString().replace(/[:.]/g,'-')
const outDir=path.resolve('temp/stress')
await mkdir(outDir,{recursive:true})
const run=(cmd,args)=>new Promise(r=>execFile(cmd,args,{windowsHide:true,timeout:20000},(e,o)=>r(e?'':String(o))))
const fields='timestamp,utilization.gpu,temperature.gpu,power.draw,power.limit,fan.speed,memory.used,clocks.gr,clocks.mem,pstate,clocks_throttle_reasons.active'
const smi=[]
const sampleGPU=async t=>{
  const line=(await run('nvidia-smi',[`--query-gpu=${fields}`,'--format=csv,noheader,nounits'])).trim().split('\n')[0]
  if(!line)return
  const v=line.split(',').map(s=>s.trim())
  smi.push({t,util:+v[1],temp:+v[2],power:+v[3],limit:+v[4],fan:+v[5],vram:+v[6],clock:+v[7],memClock:+v[8],pstate:v[9],throttle:v[10]})
}
const browser=await chromium.launch({channel:'chrome',headless:process.env.HEADED!=='1',
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit',`--window-size=${W},${H}`]})
const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
const errors=[];let reloads=0
page.on('pageerror',e=>errors.push(String(e).slice(0,300)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
page.on('framenavigated',f=>{if(f===page.mainFrame())reloads++})
await page.goto(`http://localhost:${port}/?route=${process.env.ROUTE||'strada'}`)
await page.waitForFunction('window.app&&window.app.ready',null,{timeout:240000})
const info=await page.evaluate(async([q,uncapped,sync])=>{
  const {app,game}=window
  const {profiles}=await import('/src/fidelity.js')
  const {weatherNames}=await import('/src/climate.js')
  app.prefs.quality=Number.isFinite(q)?Math.min(q,profiles.length-1):profiles.length-1
  if(uncapped)app.prefs.frameLimit=2
  app.plan=null;app.quality()
  const c=game.r.domElement
  window.__stress={lost:0,restored:0,frames:[],hitches:[],last:0,lastDraw:app.lastDraw,gpu:[]}
  c.addEventListener('webglcontextlost',()=>{window.__stress.lost++})
  c.addEventListener('webglcontextrestored',()=>{window.__stress.restored++})
  const S=window.__stress
  const tick=t=>{
    if(app.lastDraw!==S.lastDraw){
      const dt=app.lastDraw-S.lastDraw
      // Hitch forensics: what changed in the renderer across the slow frame.
      const ri=game.r.info,snap=[ri.programs?.length||0,ri.memory.geometries,ri.memory.textures,app.autoScale,performance.memory?.usedJSHeapSize||0]
      if(S.lastDraw&&dt<2000){if(performance.now()-(S.segAt||0)>3000)S.frames.push(dt);if(dt>50)S.hitches.push({ms:Math.round(dt),d:Math.round(app.state.d),at:Math.round(performance.now()),settled:performance.now()-(S.segAt||0)>3000,
        programs:snap[0]-(S.snap?.[0]??snap[0]),geometries:snap[1]-(S.snap?.[1]??snap[1]),textures:snap[2]-(S.snap?.[2]??snap[2]),scale:[S.snap?.[3],snap[3]],heapMB:Math.round((snap[4]-(S.snap?.[4]??snap[4]))/1e6),weather:game.rig.weather})}
      S.snap=snap
      S.lastDraw=app.lastDraw
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  // Headless Chrome without vsync queues frames far ahead of the GPU, which
  // makes CPU-side intervals meaningless. Finish each frame on the GPU so
  // the interval is the real frame time (SYNC=0 to disable).
  if(sync){const gl=game.r.getContext(),px1=new Uint8Array(4),draw=game.draw.bind(game);game.draw=(...a)=>{const r=draw(...a);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px1);return r}}
  S.t0=performance.now()
  const wt=app.workTimer,cost=wt?.cost?.bind(wt)
  if(cost)wt.cost=()=>{if(wt.samples)S.gpu.push(...wt.samples);return cost()}
  const {real,sprints,LENGTH,routeName}=await import('/src/route.js')
  // Regions: the real road's sprints, or the fictional road's six 4 km stages.
  const regions=real?sprints.map(c=>({start:c.start,length:c.finish-c.start,name:c.name})):[0,1,2,3,4,5].map(i=>({start:i*4000,length:4000,name:'region '+(i+1)}))
  return {profile:profiles[app.prefs.quality].label,weathers:weatherNames,gpu:game.gpuName?.(),stages:regions.length,regions,length:LENGTH,route:routeName}
},[process.env.QUALITY!=null?Number(process.env.QUALITY):NaN,process.env.UNCAPPED!=='0',process.env.SYNC!=='0'])
console.log(`stress: ${minutes} min at ${W}x${H}, ${info.profile}, ${info.gpu}, road ${info.route} (${info.stages} regions)`)
await page.mouse.click(W/2,H/2)
for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(700)}

// Every region in every weather, in equal slices of the run.
const plan=[]
for(let stage=0;stage<info.stages;stage++)for(let w=0;w<info.weathers.length;w++)plan.push({stage,w})
const slice=minutes*60000/plan.length
const segments=[]
const t0=Date.now()
let next=t0
const gpuTimer=setInterval(()=>sampleGPU(Date.now()-t0),2000)
await page.keyboard.down('KeyW')
for(const seg of plan){
  const reg=info.regions[seg.stage]
  const at=reg.start+Math.min(260,reg.length*.1)+Math.round(Math.random()*Math.min(400,reg.length*.15))
  await page.evaluate(([at,w])=>{
    const {app,game}=window
    app.restart(at,'drive')
    game.rig.weather=w
    const s=app.state
    if(!s.autopilot)s.toggleCruise?.()
    window.__stress.mark=window.__stress.frames.length
    window.__stress.hmark=window.__stress.hitches.length
    window.__stress.segAt=performance.now()
  },[at,seg.w]).catch(e=>errors.push('segment: '+String(e).slice(0,200)))
  next+=slice
  await page.waitForTimeout(Math.max(1000,next-Date.now()))
  const r=await page.evaluate(()=>{
    const S=window.__stress,a=S.frames.slice(S.mark).sort((x,y)=>x-y),n=a.length
    return {n,median:a[n>>1],p95:a[Math.floor(n*.95)],p99:a[Math.floor(n*.99)],hitches:S.hitches.slice(S.hmark).filter(h=>h.settled).length,d:Math.round(window.app.state.d),kmh:Math.round(window.app.state.kmh||0),autopilot:!!window.app.state.autopilot,lost:S.lost}
  }).catch(e=>({error:String(e).slice(0,200)}))
  const fps=r.median?Math.round(1000/r.median):0
  segments.push({...seg,weather:info.weathers[seg.w],start:at,...r,fps})
  console.log(`region ${seg.stage+1} ${info.weathers[seg.w].padEnd(10)} d=${String(r.d).padStart(5)} fps~${fps} p95=${r.p95?.toFixed?.(1)}ms hitches=${r.hitches}`)
}
await page.keyboard.up('KeyW')
clearInterval(gpuTimer)
const totals=await page.evaluate(()=>{
  const S=window.__stress,a=S.frames.slice(30).sort((x,y)=>x-y),n=a.length,g=S.gpu.slice().sort((x,y)=>x-y)
  const q=(v,p)=>v[Math.min(v.length-1,Math.floor(v.length*p))]
  return {frames:n,meanFps:+(1000*n/a.reduce((x,y)=>x+y,0)).toFixed(1),median:q(a,.5),p95:q(a,.95),p99:q(a,.99),max:a[n-1],hitches:S.hitches,lost:S.lost,restored:S.restored,
    gpuMs:g.length?{n:g.length,median:q(g,.5),p95:q(g,.95),max:g[g.length-1]}:null,
    contextLost:window.game.r.getContext().isContextLost()}
}).catch(e=>({error:String(e).slice(0,300)}))
await browser.close();free()

// Windows System log: display driver resets (nvlddmkm 153/14), WHEA, DWM.
const since=started.toISOString()
const ps=`$s=[datetime]'${since}'; Get-WinEvent -FilterHashtable @{LogName='System';Level=1,2,3;StartTime=$s} -ErrorAction SilentlyContinue | Where-Object {$_.ProviderName -match 'nvlddmkm|Display|WHEA|dwm|Kernel-Power'} | Select-Object TimeCreated,ProviderName,Id,LevelDisplayName,@{n='Message';e={($_.Message -split "\\r?\\n")[0]}} | ConvertTo-Json -Compress`
const evRaw=(await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps])).trim()
let events=[];try{events=evRaw?[].concat(JSON.parse(evRaw)):[]}catch{events=[{raw:evRaw.slice(0,500)}]}

const pick=k=>smi.map(s=>s[k]).filter(Number.isFinite)
const stat=v=>v.length?{min:Math.min(...v),max:Math.max(...v),mean:+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1)}:null
const loaded=smi.filter(s=>s.util>=80)
const report={started:since,minutes,resolution:[W,H],profile:info.profile,gpu:info.gpu,port,route:info.route,regions:info.regions,
  totals,fps:totals.median?{median:+(1000/totals.median).toFixed(1),p95:+(1000/totals.p95).toFixed(1),p99:+(1000/totals.p99).toFixed(1)}:null,
  segments,nvidia:{samples:smi.length,temp:stat(pick('temp')),power:stat(pick('power')),fan:stat(pick('fan')),vram:stat(pick('vram')),clock:stat(pick('clock')),util:stat(pick('util')),
    fanZeroUnderLoad:loaded.filter(s=>s.fan===0).length,throttleReasons:[...new Set(smi.map(s=>s.throttle))]},
  smi,events,errors:[...new Set(errors)],reloads:Math.max(0,reloads-1)}
const json=path.join(outDir,`${stamp}.json`)
await writeFile(json,JSON.stringify(report,null,1))
const n=report.nvidia,f=report.fps||{}
const worst=segments.filter(s=>s.fps).sort((a,b)=>a.fps-b.fps).slice(0,3).map(s=>`R${s.stage+1}/${s.weather} ${s.fps}fps`).join(', ')
const summary=[
  `Stress run ${since}  ${minutes} min  ${W}x${H}  ${info.profile}  ${info.gpu}  road ${info.route}`,
  `Frames ${totals.frames}: mean ${totals.meanFps} fps, median ${f.median} fps, 1% low (p99) ${f.p99} fps, p95 frame ${totals.p95?.toFixed?.(1)} ms, max ${totals.max?.toFixed?.(0)} ms`,
  `GPU time/frame: median ${totals.gpuMs?.median?.toFixed?.(2)} ms, p95 ${totals.gpuMs?.p95?.toFixed?.(2)} ms`,
  `Hitches > 50 ms: ${totals.hitches?.filter(h=>h.settled).length??'?'} while driving (+${totals.hitches?.filter(h=>!h.settled).length??'?'} in the 3 s after each region/weather jump)  Context losses: ${totals.lost??'?'}  Page reloads: ${report.reloads}`,
  `Slowest segments: ${worst}`,
  `GPU temp ${n.temp?.min}-${n.temp?.max} C, power ${n.power?.mean} W avg / ${n.power?.max} W peak, fan ${n.fan?.min}-${n.fan?.max} %, VRAM peak ${n.vram?.max} MiB, clock ${n.clock?.min}-${n.clock?.max} MHz`,
  `Fan 0% under load: ${n.fanZeroUnderLoad} samples   Throttle reasons: ${n.throttleReasons.join(' ')}`,
  `System log (nvlddmkm/Display/WHEA/DWM): ${events.length?events.map(e=>`${e.ProviderName} ${e.Id}`).join(', '):'none'}`,
  `Page errors: ${report.errors.length}`,
  `JSON: ${json}`].join('\n')
await writeFile(json.replace(/\.json$/,'.txt'),summary+'\n')
console.log('\n'+summary)

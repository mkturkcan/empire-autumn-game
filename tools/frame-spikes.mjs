// Which frames are slow, and what ran in them? Drives, times every pass of every frame on the GPU,
// notes what else happened (shadow refreshes, forest repopulation, ground captures, new road chunks,
// shader compiles, texture and buffer uploads, garbage collection) and prints the slowest frames.
// Usage: node tools/frame-spikes.mjs <road> [d:weather[:style] ...]     (weather 3 dry, 1 after rain, 2 rain, 4 snow)
// Env: SECONDS recorded per spot (5, about 350 frames), SETTLE (2.5), SCALE (1.1), WORST frames listed (10), QS extra URL parameters, VERBOSE=1 every pass.
// KIND=shared: which passes ran, draw counts and upload sizes only, next to other tools (its times are not clean).
// The page opens next to other tools and then stands still until the GPU is free (when main memory allows, a page holds about 8 GB):
// only the driving takes the GPU alone, and that is cut off after LIMIT seconds (45), because everybody else waits. One spot per run.
// One timer query per pass, not per draw, so the frame times stay true (within ~3 %).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {gpu,port,chrome} from './gpu.mjs'
export const W=+(process.env.WIDTH||3840),H=+(process.env.HEIGHT||2160)
export const names={1:'after rain',2:'rain',3:'dry',4:'snow'}
export const KIND=process.env.KIND==='shared'?'shared':'alone',LIMIT=Math.min(45,+(process.env.LIMIT||45))
// A run that waited longer than its patience starts beside ours (gpu.mjs). Who else holds the GPU right now?
// (A page that has a slot and waits for its own turn alone stands still: it does not count.)
export const others=()=>{try{const all=fs.readdirSync(path.resolve(import.meta.dirname,'../temp/gpu'));return all.filter(f=>/^(alone|shared)-\d+$/.test(f)&&!f.endsWith('-'+process.pid)&&!(f.startsWith('shared')&&all.includes(f.replace('shared','want'))))}catch{return []}}
export async function open(route,{scale=1.1,qs=process.env.QS||'',kind=KIND,spot=null,hold=true}={}){
  const early=hold&&kind==='alone'&&os.freemem()>26*2**30
  let free=await gpu(early?'shared':kind,15*60e3),guard=0
  const PORT=await port()
  // Hard stop: the lock is given back even when a run hangs or was planned too long.
  const arm=()=>{guard=setTimeout(async()=>{console.log(`stopped: ${LIMIT} s with the GPU alone are over`);await browser?.close().catch(()=>{});free();process.exit(3)},LIMIT*1000)}
  let browser,from=Date.now()
  if(kind==='alone'&&!early)arm()
  browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit','--enable-precise-memory-info','--js-flags=--expose-gc',`--window-size=${W},${H}`]})
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
  // Somebody saved half a change: a page that cannot link its modules never gets ready, so the GPU goes back at once.
  let ready=false
  page.on('pageerror',async e=>{console.log('page error',String(e).slice(0,300));if(!ready&&/SyntaxError|does not provide|Failed to (fetch|resolve)/.test(String(e))){console.log('the page does not load, nothing measured');clearTimeout(guard);await browser.close().catch(()=>{});free();process.exit(4)}})
  page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,300))})
  const t0=Date.now()
  await page.goto(`http://localhost:${PORT}/?route=${route}${qs?'&'+qs:''}`)
  await page.waitForFunction('window.app&&window.app.ready',null,{timeout:420000})
  const loaded=Date.now()-t0;ready=true
  await page.evaluate(install,scale)
  await page.mouse.click(W/2,H/2);for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(400)}
  await page.keyboard.down('KeyW')
  // Drive at the spot once, so that its chunks and buffers are there, then hold the frame loop (no draws at all) and queue for the GPU.
  if(early){
    if(spot){await page.evaluate(([d,w,s])=>window.__s.go(d,w,s),[spot.d,spot.w||3,spot.style]);await page.waitForTimeout(2500)}
    await page.evaluate(()=>{const raf=window.requestAnimationFrame,held=[];window.requestAnimationFrame=f=>{held.push(f);return 0};window.__resume=()=>{window.requestAnimationFrame=raf;for(const f of held.splice(0))raf.call(window,f)}})
    free();free=await gpu('alone',15*60e3);arm();from=Date.now()
    await page.evaluate(()=>window.__resume())
  }
  return {page,loaded,left:()=>LIMIT-(Date.now()-from)/1000,close:async()=>{clearTimeout(guard);await browser.close();free()}}
}
// Runs in the page.
export async function install(scale){
  const {app,game}=window,{profiles}=await import('/src/fidelity.js'),r=game.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  app.prefs.quality=profiles.length-1;app.prefs.frameLimit=2;app.prefs.dynamic=true;app.plan=null;app.quality()
  const pin=s=>{app.plan.floor=app.plan.maxScale=app.plan.initial=app.autoScale=s;app.quality()};pin(scale)
  app.workTimer.begin=()=>false
  const S=window.__s={on:false,frames:[],cur:null,open:[],pin,scale}
  let labels=new Map()
  const relabel=()=>{const m=new Map(),add=(v,n)=>{if(v?.isRenderTarget&&!m.has(v))m.set(v,n)}
    for(const [k,v] of Object.entries(game)){add(v,k);if(v&&typeof v==='object'&&!v.isObject3D&&!v.isTexture)for(const [k2,o] of Object.entries(v)){add(o,k+'.'+k2)
      if(Array.isArray(o))o.forEach((q,i)=>add(q,k+'.'+k2+i));else if(o&&typeof o==='object'&&!o.isObject3D&&!o.isTexture)for(const [k3,o3] of Object.entries(o))add(o3,k+'.'+k2+'.'+k3)}}
    labels=m}
  // One TIME_ELAPSED query per stretch of draws into the same target.
  let q=null,seg=''
  const cut=name=>{if(!S.cur||name===seg&&q)return;if(q)gl.endQuery(ext.TIME_ELAPSED_EXT);q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);S.open.push([q,S.cur,name]);seg=name}
  S.cut=name=>cut(name)
  const stop=()=>{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);q=null;seg=''}}
  const srt=r.setRenderTarget.bind(r)
  let pass=''
  r.setRenderTarget=(t,...a)=>{if(S.cur)cut((pass?pass+' ':'')+(t?labels.get(t)||`rt ${t.width}x${t.height}`:'screen'));return srt(t,...a)}
  const ev=(n,v)=>{if(S.cur)S.cur.ev.push(v===undefined?n:n+' '+v)}
  const wrap=(o,k,fn)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];o[k]=function(...a){return fn.call(this,()=>f.apply(this,a),a)}}
  const cpu=(n,run)=>{const t=performance.now(),x=run();if(S.cur)S.cur.cpu[n]=(S.cur.cpu[n]||0)+performance.now()-t;return x}
  for(const k of ['farShadow','shadow','reflections','mirror'])wrap(game,k,function(run){const was=pass;pass=k;ev(k);const x=cpu(k,run);pass=was;return x})
  wrap(game,'stream',function(run){const i=this.index,x=cpu('stream',run);if(this.index!==i)ev('stream');return x})
  wrap(game.nature,'populate',function(run){const l=this.last,x=cpu('populate',run);if(this.last!==l)ev('populate');return x})
  wrap(game.nature.groveView,'update',function(run){const x=this.eye.x,z=this.eye.z,o=cpu('grove',run);if(this.eye.x!==x||this.eye.z!==z)ev('grove');return o})
  if(game.erba){wrap(game.erba,'capture',function(run,a){ev('capture',a[1].size);return cpu('capture',run)});wrap(game.erba,'update',function(run){return cpu('erba',run)})}
  for(const k of ['understory','riva','soil','ivy','sprigs','basin','precipitation','pioggia','leaves','trails','crinale','realBuildings'])wrap(game[k],'update',function(run){return cpu(k,run)})
  wrap(game.basin,'update',function(run){const f=this.frame,m=this.bedMark,x=run();if(this.frame!==f)ev('basin');if(this.bedMark!==m)ev('survey');return x})
  for(const [k,size] of [['bufferData',a=>typeof a[1]==='number'?a[1]:a[1]?.byteLength||0],['bufferSubData',a=>a[4]?a[4]*a[2].BYTES_PER_ELEMENT:a[2]?.byteLength||0]]){
    const f=gl[k].bind(gl);gl[k]=(...a)=>{if(S.cur){S.cur[k]+=size(a);S.cur.nbuf++}return f(...a)}}
  for(const k of ['texImage2D','texSubImage2D','texImage3D','texSubImage3D','compressedTexSubImage2D','compressedTexSubImage3D','texStorage2D','texStorage3D','renderbufferStorage','linkProgram','compileShader']){
    const f=gl[k].bind(gl);gl[k]=(...a)=>{if(S.cur)S.cur.gl[k]=(S.cur.gl[k]||0)+1;return f(...a)}}
  const px=new Uint8Array(4),draw=game.draw.bind(game)
  let heap=0,lastStart=0
  game.draw=(...a)=>{
    // free: no read-back, so the CPU prepares the next frame while the GPU draws, as in the game
    if(!S.on){const x=draw(...a);if(!S.free)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return x}
    const h=performance.memory?.usedJSHeapSize||0,t0=performance.now()
    const f=S.cur={n:S.frames.length,t:t0,d:app.state.d,dt:lastStart?t0-lastStart:0,ev:[],cpu:{},gl:{},bufferData:0,bufferSubData:0,nbuf:0,seg:{}}
    lastStart=t0
    if(heap-h>3e6)f.ev.push('GC '+Math.round((heap-h)/1e6)+' MB')
    f.draws=0
    cut('start')
    const x=draw(...a);stop()
    f.sub=performance.now()-t0
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    f.done=performance.now()-t0
    heap=performance.memory?.usedJSHeapSize||0
    f.calls=r.info.render.calls;f.tris=r.info.render.triangles
    for(const [k,v] of Object.entries(f.gl))f.ev.push(k+(v>1?'×'+v:''))
    S.cur=null;S.frames.push(f)
    return x
  }
  S.start=()=>{relabel();S.frames=[];S.open=[];lastStart=0;S.on=true}
  S.stop=async()=>{S.on=false;gl.finish();await new Promise(z=>setTimeout(z,250))
    for(const [q,f,n] of S.open){if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))f.seg[n]=(f.seg[n]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q)}
    S.open=[];const out=S.frames;S.frames=[]
    // A frame's length is the distance to the NEXT start.
    for(let i=0;i<out.length-1;i++)out[i].len=out[i+1].dt
    out.pop()
    for(const f of out)f.gpu=Object.values(f.seg).reduce((a,b)=>a+b,0)
    return out}
  S.go=(d,w,style)=>{app.restart(d,'drive');game.rig.weather=w;if(style&&'style' in app.prefs)app.prefs.style=style;if(!app.state.autopilot)app.state.toggleCruise?.()}
}
export async function record(page,{d,w=3,style='afternoon',settle=+(process.env.SETTLE||2.5),secs=+(process.env.SECONDS||5)}){
  await page.evaluate(([d,w,s])=>window.__s.go(d,w,s),[d,w,style])
  await page.waitForTimeout(settle*1000)
  await page.evaluate(()=>window.__s.start())
  await page.waitForTimeout(secs*1000)
  return page.evaluate(()=>window.__s.stop())
}
export const q=(v,p)=>{const s=v.slice().sort((a,b)=>a-b);return s.length?s[Math.min(s.length-1,Math.floor(s.length*p))]:NaN}
export function summary(label,F){
  const len=F.map(f=>f.len),gpu=F.map(f=>f.gpu),sub=F.map(f=>f.sub)
  const f2=(v,p)=>q(v,p).toFixed(1)
  return `${label}  ${F.length} frames  fps median ${Math.round(1000/q(len,.5))}, 1% low ${Math.round(1000/q(len,.99))}  | frame ms p50 ${f2(len,.5)} p95 ${f2(len,.95)} p99 ${f2(len,.99)} max ${f2(len,1)}  | GPU p50 ${f2(gpu,.5)} p95 ${f2(gpu,.95)} p99 ${f2(gpu,.99)} max ${f2(gpu,1)}  | CPU submit p50 ${f2(sub,.5)} p99 ${f2(sub,.99)} max ${f2(sub,1)}`
}
export function report(label,F,{worst=+(process.env.WORST||10),verbose=!!process.env.VERBOSE}={}){
  console.log('\n=== '+summary(label,F))
  const per=new Map();for(const f of F)for(const [k,v] of Object.entries(f.seg)){const p=per.get(k)||[];p.push(v);per.set(k,p)}
  console.log('passes (ms when run × share of frames): '+[...per].map(([k,v])=>[k,v.reduce((a,b)=>a+b,0)/F.length,q(v,.5),v.length/F.length,q(v,1)]).sort((a,b)=>b[1]-a[1]).slice(0,verbose?60:18).map(([k,m,md,sh,mx])=>`${k} ${md.toFixed(2)}${sh<.995?`×${(sh*100).toFixed(0)}%`:''}${mx>md*1.6&&mx>.5?` max ${mx.toFixed(1)}`:''}`).join(' | '))
  // Extra time of the frames in which something happened, against the frames in which nothing did.
  const quiet=F.filter(f=>!f.ev.some(e=>/farShadow|shadow|populate|capture|stream|basin|survey|link|tex|GC/.test(e))),base=q((quiet.length>8?quiet:F).map(f=>f.gpu),.5),blen=q((quiet.length>8?quiet:F).map(f=>f.len),.5)
  const by=new Map();for(const f of F)for(const e of new Set(f.ev.map(e=>e.replace(/ .*|×.*/,'')))){const b=by.get(e)||[];b.push(f);by.set(e,b)}
  console.log(`quiet frames: ${quiet.length}, GPU ${base?.toFixed(1)}, length ${blen?.toFixed(1)}. Events (count, extra GPU ms, extra frame ms): `+[...by].filter(([,v])=>v.length<F.length*.9).sort((a,b)=>b[1].length-a[1].length).map(([k,v])=>`${k} ${v.length}: +${(q(v.map(f=>f.gpu),.5)-base).toFixed(1)}/+${(q(v.map(f=>f.len),.5)-blen).toFixed(1)}`).join(' | '))
  const med=new Map([...per].map(([k,v])=>[k,q(v,.5)*(v.length/F.length>.5?1:0)]))
  for(const f of F.slice().sort((a,b)=>b.len-a.len).slice(0,worst)){
    const over=Object.entries(f.seg).map(([k,v])=>[k,v-(med.get(k)||0),v]).sort((a,b)=>b[1]-a[1]).slice(0,4).filter(x=>x[1]>.25).map(([k,o,v])=>`${k} ${v.toFixed(1)}(+${o.toFixed(1)})`).join(', ')
    const c=Object.entries(f.cpu).filter(([,v])=>v>.6).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>`${k} ${v.toFixed(1)}`).join(', ')
    console.log(`  #${String(f.n).padStart(4)} d${f.d.toFixed(0)} ${f.len.toFixed(1)} ms: GPU ${f.gpu.toFixed(1)}, submit ${f.sub.toFixed(1)}, done ${f.done.toFixed(1)}, outside draw ${(f.len-f.done).toFixed(1)} | ${f.ev.filter(e=>!/^(reflections|mirror)$/.test(e)).join(', ')||'-'} | GPU over: ${over||'-'} | CPU: ${c||'-'} | buffers ${((f.bufferData+f.bufferSubData)/1e6).toFixed(1)} MB in ${f.nbuf}`)
  }
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [route='ny23a',...rest]=process.argv.slice(2),spots=(rest.length?rest:['3000:3']).map(s=>{const [d,w='3',style='afternoon']=s.split(':');return {d:+d,w:+w,style}})
  const lab=await open(route,{scale:+(process.env.SCALE||1.1),spot:spots[0]})
  try{console.log(`loaded in ${(lab.loaded/1000).toFixed(1)} s`);for(const s of spots)report(`${route} d${s.d} ${names[s.w]}`,await record(lab.page,s))}
  finally{await lab.close()}
}

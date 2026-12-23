// The game on a weak computer. Chrome on the graphics built into the processor (AMD, 2 compute units: about an old office chip), on request with a
// slowed processor, a small screen, a phone. Not on the big card, so it has a line of its own: one job at a time, never started beside a timing.
//   import {weak} from './weak.mjs'
//   const lab=await weak({size:'1366x768',dpr:1,cpu:4,touch:false,card:'amd'|'rtx',qs:'',road:'ny23a',store:{quality:1}})
//   lab.page, lab.loaded (ms until it can be driven), await lab.look(d,weather,style,secs) → frame times, await lab.passes(frames), await lab.memory(), await lab.close()
// Usage: node tools/weak.mjs <road> [d:weather[:style] ...]
// Env: SIZE (1366x768), DPR (1), CPU (1; 4 = four times slower), TOUCH=1, CARD=rtx, Q=<preset> (without it the game chooses), SECS (6), PASSES=1, SHOT=<folder>, QS, COLD=1
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {gpu,port,chrome,roomy} from './gpu.mjs'
const dir=path.resolve(import.meta.dirname,'../temp/gpu'),alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}},sleep=ms=>new Promise(r=>setTimeout(r,ms))
// (quiet minutes for one measurement, see gpu.mjs: nobody new starts here either)
const calm=()=>{if(process.env.CALM)return false;try{return +fs.readFileSync(path.join(dir,'quiet'),'utf8')>Date.now()}catch{return false}}
// The number of an adapter changes with every start of Windows: ask the registry.
export function adapter(re=/AMD|Intel/i){
  const out=execFileSync('powershell',['-NoProfile','-Command',`Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\DirectX' | % { $p=Get-ItemProperty $_.PSPath; if($p.Description){ "$($p.AdapterLuid) $($p.Description)" } }`],{windowsHide:true}).toString()
  for(const l of out.split(/\r?\n/)){const m=l.match(/^(\d+) (.*)$/);if(m&&re.test(m[2])){const v=BigInt(m[1]);return {luid:`${v>>32n},${v&0xffffffffn}`,name:m[2]}}}
  return null
}
export async function turn(){
  fs.mkdirSync(dir,{recursive:true})
  const own=path.join(dir,'weak-'+process.pid),t0=Date.now()
  for(;;){
    if(calm()){await sleep(900);continue}
    const files=fs.readdirSync(dir),held=k=>files.some(f=>{const m=f.match(/^(\w+)-(\d+)$/);if(!m||m[1]!==k||+m[2]===process.pid||!alive(+m[2]))return false;try{return Date.now()-fs.statSync(path.join(dir,f)).mtimeMs<25*60e3}catch{return false}}) // (numbers of processes are used again)
    if(!held('weak')&&(!held('alone')||Date.now()-t0>9e4)&&os.freemem()>7.5*2**30)break
    await sleep(700)
  }
  fs.writeFileSync(own,'')
  const free=()=>fs.rmSync(own,{force:true})
  process.once('exit',free)
  if(Date.now()-t0>5000)console.log(`weak: waited ${Math.round((Date.now()-t0)/1000)} s`)
  return free
}
// Two pages at a time for the small chip: one is measured, the next one loads meanwhile. Whoever comes later waits without a page, in the order of coming
// (on Dec 22 six loaded pages stood in line with 4.5 GB each, and there was no room left for anybody else).
export async function porta(){
  const mine=k=>path.join(dir,k+'-'+process.pid),mark=mine('amdline'),t0=Date.now();if(fs.existsSync(mine('amd')))return ()=>{} // (a second page of the same tool)
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(mark,'')
  const drop=()=>{for(const k of ['amd','amdline'])fs.rmSync(mine(k),{force:true})};process.once('exit',drop)
  const all=k=>fs.readdirSync(dir).flatMap(f=>{const m=f.match(/^(\w+)-(\d+)$/);if(!m||m[1]!==k)return [];if(!alive(+m[2])){fs.rmSync(path.join(dir,f),{force:true});return []}try{return [[+m[2],fs.statSync(path.join(dir,f)).mtimeMs]]}catch{return []}})
  for(;;){
    if(calm()){await sleep(900);continue}
    // (in the order of coming, whatever the name; only FIRST=main may go ahead. A list of names stood here until Dec 23, and the garages, who were not on it, waited half an hour.)
    const first=all('amdline').sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0]
    if((roomy()||!all('amd').length&&Date.now()-t0>12e4)&&(process.env.FIRST==='main'||first?.[0]===process.pid)&&all('amd').length<3){fs.writeFileSync(mine('amd'),'');fs.rmSync(mark,{force:true});break}
    await sleep(600+Math.random()*200)
  }
  if(Date.now()-t0>5000)console.log(`weak: waited ${Math.round((Date.now()-t0)/1000)} s before loading`)
  return drop
}
export async function weak({size='1366x768',dpr=1,cpu=1,touch=false,card='amd',qs='',road='ny23a',store=null,vsync=false,args=[],ready=true,agent,before,prep,profile=false}={}){
  const [width,height]=size.split('x').map(Number),own=card==='amd'?adapter():null
  if(card==='alone')process.env.SPEED??='1'
  // The small chip is for one at a time, but only while it is measured: the page loads beside the others and then stands still until its turn (hold).
  if(/\blite=1\b/.test(qs)||card==='amd')process.env.LITE??='1'
  const gate=card==='amd'?await porta():()=>{}
  let free=card==='amd'?()=>{}:await gpu(card==='alone'?'alone':'shared')
  const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-gpu-watchdog','--mute-audio','--enable-precise-memory-info','--js-flags=--expose-gc',...vsync?[]:['--disable-gpu-vsync','--disable-frame-rate-limit'],...own?['--use-adapter-luid='+own.luid]:[],...args]})
  const lab={errors:[],width,height}
  try{
    const page=lab.page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch,...agent?{userAgent:agent}:{}})
    page.on('pageerror',e=>lab.errors.push(String(e).slice(0,400)))
    page.on('console',m=>{const t=m.text();if(m.type()==='error'||/INVALID_|GL_OUT|context lost|Shader Error|not renderable/i.test(t))lab.errors.push(t.slice(0,500))})
    const cdp=lab.cdp=await page.context().newCDPSession(page)
    if(cpu>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu})
    lab.store=s=>page.addInitScript(s=>{try{localStorage.setItem('empire-autumn-1',JSON.stringify({...JSON.parse(localStorage.getItem('empire-autumn-1')||'{}'),...s}))}catch{}},s)
    if(store)await lab.store(store)
    if(before)await page.addInitScript(before)
    if(prep)await prep(page) // (routes for example)
    // (a processor full of other work needs many minutes for the long programs)
    if(profile){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start')}
    lab.open=async road=>{const at=Date.now()
    await page.goto(`http://localhost:${await port()}/?route=${road}${qs?'&'+qs:''}`)
    if(ready){await page.waitForFunction(()=>window.app&&window.app.ready||document.getElementById('load')?.className==='error',null,{timeout:900000});
      if(!await page.evaluate(()=>!!window.app?.ready))throw new Error('the game did not start: '+await page.evaluate(()=>document.getElementById('loadMessage')?.textContent)+'\n'+lab.errors.slice(0,3).join('\n'));lab.loaded=Date.now()-at;await page.evaluate(install)}}
    await lab.open(road)
    if(card==='amd'&&ready){
      await page.evaluate(()=>{const g=window.game,d=g.draw;window.__hold=true;g.draw=function(...a){if(!window.__hold)return d.apply(g,a)}})
      free=await turn();await page.evaluate(()=>{window.__hold=false})
    }
    lab.look=async(d,w=3,style='afternoon',secs=6,settle=1.5)=>{
      await page.evaluate(([d,w,s])=>window.__w.go(d,w,s),[d,w,style]);await page.waitForTimeout(settle*1000)
      await page.evaluate(()=>window.__w.start());await page.waitForTimeout(secs*1000);return page.evaluate(()=>window.__w.stop())}
    lab.passes=n=>page.evaluate(n=>window.__w.passes(n),n??16)
    lab.memory=async()=>{
      await page.evaluate(()=>{for(let i=0;i<3;i++)globalThis.gc?.()}).catch(()=>{});await page.waitForTimeout(800)
      const all=browser.processes(),ids=all.map(p=>p.id),kind=new Map(all.map(p=>[p.id,p.type])),m={all:0,GPU:0,renderer:0,browser:0,video:0,shared:0}
      const out=execFileSync('powershell',['-NoProfile','-Command',`Get-Process -Id ${ids.join()} -ErrorAction SilentlyContinue | % { "$($_.Id) $($_.PrivateMemorySize64)" }; try{(Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage','\\GPU Process Memory(*)\\Shared Usage' -ErrorAction Stop).CounterSamples | ? {$_.CookedValue -gt 1e6} | % { "gpu $($_.Path) $($_.CookedValue)" }}catch{};exit 0`],{windowsHide:true}).toString()
      for(const l of out.split(/\r?\n/)){let x=l.match(/^(\d+) (\d+)$/);if(x){const v=+x[2]/2**30,k=kind.get(+x[1]);m.all+=v;if(k in m)m[k]+=v}
        x=l.match(/pid_(\d+)_.*(dedicated|shared) usage (\d+)/i);if(x&&ids.includes(+x[1]))m[x[2].toLowerCase()==='shared'?'shared':'video']+=+x[3]/2**30}
      return m}
    // Seconds of processor work so far by kind of process: comparable even on a machine full of other work.
    lab.work=async()=>{const all=browser.processes(),m={};const out=execFileSync('powershell',['-NoProfile','-Command',`Get-Process -Id ${all.map(p=>p.id).join()} -ErrorAction SilentlyContinue | % { "$($_.Id) $($_.CPU)" }`],{windowsHide:true}).toString()
      for(const l of out.split(/\r?\n/)){const x=l.match(/^(\d+) ([\d.,]+)$/);if(x){const k=all.find(p=>p.id===+x[1])?.type||'?';m[k]=(m[k]||0)+parseFloat(x[2].replace(',','.'))}}
      return m}
    // Loaded side by side with others, measured alone: await lab.alone() … lab.done()
    lab.alone=async()=>{free();process.env.SPEED??='1';free=await gpu('alone')};lab.done=()=>{free();free=()=>{}}
    lab.close=async()=>{await browser.close();free();gate()}
    return lab
  }catch(e){await browser.close().catch(()=>{});free();gate();e.lab=lab;throw e}
}
// Runs in the page: frame times without read-back, the card's time per frame by pass, and per draw by module.
export function install(){
  const {app,game}=window,r=game.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),W=window.__w={on:false,F:[]}
  const pct=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.min(b.length-1,Math.floor(b.length*p))]:0}
  const labels=()=>{const m=new Map(),add=(v,n)=>{if(v?.isRenderTarget&&!m.has(v))m.set(v,n)}
    for(const [k,v] of Object.entries(game)){add(v,k);if(v&&typeof v==='object'&&!v.isObject3D&&!v.isTexture)for(const [k2,o] of Object.entries(v)){add(o,k+'.'+k2)
      if(Array.isArray(o))o.forEach((q,i)=>add(q,k+'.'+k2+i));else if(o&&typeof o==='object'&&!o.isObject3D&&!o.isTexture)for(const [k3,o3] of Object.entries(o))add(o3,k+'.'+k2+'.'+k3)}}
    return m}
  let names=new Map(),q=null,seg='',cur=null,open=[]
  const stop=()=>{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);q=null;seg=''}},cut=n=>{if(!cur||n===seg&&q)return;stop();q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);open.push([q,cur,n]);seg=n}
  const srt=r.setRenderTarget
  r.setRenderTarget=function(t,...a){if(cur)cut(t?names.get(t)||`rt ${t.width}x${t.height}`:'screen');return srt.call(r,t,...a)}
  const draw=game.draw
  game.draw=function(...a){
    if(!W.on)return draw.apply(game,a)
    const t0=performance.now(),f=cur={t:t0,seg:{}};if(ext&&W.F.length%3===0)cut('start');else cur=null
    const x=draw.apply(game,a);stop();cur=null
    f.cpu=performance.now()-t0;f.calls=r.info.render.calls;f.tris=r.info.render.triangles;f.w=game.optics.u.px.value.x?Math.round(1/game.optics.u.px.value.x):0;f.h=game.sceneHeight;W.F.push(f);return x}
  // The card has one clock, and the game's own timer uses it: that one rests while this one measures, and with it the change of the resolution.
  const rest=()=>{const t=app.workTimer;if(t&&!t.kept){t.kept=t.begin;t.begin=()=>false;app.measure=()=>{}}},wake=()=>{const t=app.workTimer;if(t?.kept){delete t.begin;t.kept=null;delete app.measure}}
  W.rest=rest;W.wake=wake
  W.start=()=>{names=labels();W.F=[];open=[];W.long=0;rest();setTimeout(()=>{W.on=true},60)}
  W.stop=async()=>{W.on=false;gl.finish();wake();await new Promise(z=>setTimeout(z,300))
    for(const [q,f,n] of open){if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))f.seg[n]=(f.seg[n]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q)}
    const F=W.F,len=[];for(let i=0;i<F.length-1;i++)len.push(F[i+1].t-F[i].t)
    const timed=F.filter(f=>Object.keys(f.seg).length),per={};for(const f of timed)for(const [k,v] of Object.entries(f.seg))per[k]=(per[k]||0)+v/timed.length
    const g=timed.map(f=>Object.values(f.seg).reduce((a,b)=>a+b,0)),l=F.at(-1)||{}
    let car=-1;try{car=W.car()}catch{}
    return {car,frames:F.length,ms:pct(len,.5),p95:pct(len,.95),low:pct(len,.99),max:pct(len,1),gpu:pct(g,.5),quiet:pct(g,.25),cpu:pct(F.map(f=>f.cpu),.5),calls:l.calls,tris:l.tris,w:l.w,h:l.h,out:game.canvas.width+'x'+game.canvas.height,scale:app.autoScale,preset:game.view.label,passes:Object.entries(per).sort((a,b)=>b[1]-a[1]).slice(0,22)}}
  W.go=(d,w,style)=>{app.menu.page&&app.menu.close?.();app.restart(d,'drive');game.rig.weather=w;app.state.weather=w;if(style)game.rig.style=style;if(!app.state.autopilot)app.state.toggleCruise?.();game.force=true}
  // How much of the picture does the player's car cover? Drawn alone with its own programs, 160 x 90 points: 0 is a fault (a program that does not link draws nothing).
  W.car=()=>{
    const car=game.car,rt=new game.mainTarget.constructor(160,90),sc=new game.scene.constructor(),back=r.getRenderTarget(),px=new Uint8Array(160*90*4),c=r.getClearColor(new car.params.paintRGB.value.constructor()),a=r.getClearAlpha()
    const seen=car.visible;car.visible=true;sc.matrixWorldAutoUpdate=false;sc.children=[car];r.setRenderTarget(rt);r.setClearColor(0,0);r.clear();r.render(sc,game.camera);r.readRenderTargetPixels(rt,0,0,160,90,px);r.setRenderTarget(back);r.setClearColor(c,a);car.visible=seen;sc.children=[];rt.dispose()
    let n=0;for(let i=0;i<px.length;i+=4)if(px[i]|px[i+1]|px[i+2]|px[i+3])n++
    return +(n/144).toFixed(2)}
  const ownership=()=>{const owner=new Map(),mark=(o,k)=>o?.traverse?.(m=>{if(!owner.has(m))owner.set(m,k)})
    for(const [k,v] of Object.entries(game)){if(!v||typeof v!=='object'||k==='scene')continue
      for(const o of [v,v.root,v.group,v.mesh,...(Array.isArray(v)?v:[])])if(o?.isObject3D&&o!==game.scene&&!o.isCamera&&!o.isScene)mark(o,k)
      if(!v.isObject3D&&!Array.isArray(v)&&!v.isTexture)for(const [k2,o] of Object.entries(v))for(const q of Array.isArray(o)?o:[o])if(q?.isObject3D&&q!==game.scene&&!q.isScene&&!q.isCamera&&q.parent)mark(q,k+'.'+k2)}
    return owner}
  // What does a part of the picture really cost? Its draws are left out in every other frame and the whole frame is timed: with it minus without it, of both the quiet
  // quarter. (Timers on single draws overlap: a cheap draw gets the end of the dear one before it.) parts: [[name, regular expression on 'target · module · object'], ...]
  W.ab=async(parts,n=48)=>{
    rest();await new Promise(z=>setTimeout(z,120));names=labels();const owner=ownership(),rb=r.renderBufferDirect,fr=game.draw,T=parts.map(()=>[[],[]]),key=new Map(),all=[]
    const list=parts.map(([k,s])=>[k,new RegExp(s,'i')])
    const which=(o,m,t)=>{const id=(o.uuid||'')+(m.id||0)+'|'+(t?.uuid||t?.texture?.uuid||'');let v=key.get(id);if(v===undefined){const pass=t?names.get(t)||`rt ${t.width}x${t.height}`:'screen',s=pass+' · '+(owner.get(o)||'?')+' · '+(o.name||m.name||m.type||'');v=list.findIndex(([,re])=>re.test(s));key.set(id,v)}return v}
    for(let p=-1;p<parts.length;p++)await new Promise(done=>{let f=0
      game.draw=function(...a){
        const off=p>=0&&(f&3)%3!==0,q=gl.createQuery();let hid=0
        r.renderBufferDirect=function(c,s,g,m,o,gr){if(off&&which(o,m,r.getRenderTarget())===p){hid++;return}rb.call(r,c,s,g,m,o,gr)}
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);let x;try{x=draw.apply(game,a)}finally{gl.endQuery(ext.TIME_ELAPSED_EXT);r.renderBufferDirect=rb}
        if(p<0)all.push(q);else T[p][off?1:0].push([q,hid]);if(++f>=n){game.draw=fr;done()}return x}})
    wake();const L=[...all,...T.flat(2).map(e=>e[0]).filter(q=>q instanceof WebGLQuery)];for(let i=0;i<80&&L.some(q=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(z=>setTimeout(z,100))
    const ms=q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6,out={frame:pct(all.map(ms),.25),parts:T.map(([on,off],i)=>[parts[i][0],pct(on.map(e=>ms(e[0])),.25)-pct(off.map(e=>ms(e[0])),.25),pct(off.map(e=>e[1]),.5)])}
    for(const q of L)gl.deleteQuery(q);return out}
  // Every draw of n frames on the card, by pass and module. Draws overlap on a real card: for shares, not for the sum.
  W.passes=async(n=16)=>{
    rest();await new Promise(z=>setTimeout(z,120));names=labels();const owner=new Map(),mark=(o,k)=>o?.traverse?.(m=>{if(!owner.has(m))owner.set(m,k)})
    for(const [k,v] of Object.entries(game)){if(!v||typeof v!=='object'||k==='scene')continue
      for(const o of [v,v.root,v.group,v.mesh,...(Array.isArray(v)?v:[])])if(o?.isObject3D&&o!==game.scene&&!o.isCamera&&!o.isScene)mark(o,k)
      if(!v.isObject3D&&!Array.isArray(v)&&!v.isTexture)for(const [k2,o] of Object.entries(v))for(const q of Array.isArray(o)?o:[o])if(q?.isObject3D&&q!==game.scene&&!q.isScene&&!q.isCamera&&q.parent)mark(q,k+'.'+k2)}
    const rb=r.renderBufferDirect,rows=[];let f=0
    await new Promise(done=>{const fr=game.draw;game.draw=function(...a){
      r.renderBufferDirect=function(c,s,g,m,o,gr){const t=r.getRenderTarget(),pass=t?names.get(t)||`rt ${t.width}x${t.height}`:'screen',tri=r.info.render.triangles,q=gl.createQuery()
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);rb.call(r,c,s,g,m,o,gr);gl.endQuery(ext.TIME_ELAPSED_EXT);rows.push([q,pass,owner.get(o)||'?',(o.name||m.name||m.type||'').replace(/\d+(\.\d+)?/g,'#'),r.info.render.triangles-tri,f])}
      const x=draw.apply(game,a);r.renderBufferDirect=rb;gl.finish();if(++f>=n){game.draw=fr;done()}return x}})
    wake();for(let i=0;i<80&&rows.some(e=>!gl.getQueryParameter(e[0],gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(z=>setTimeout(z,100))
    // A processor full of other work disturbs single draws: of each object the quiet fifth of the frames counts.
    const by={},frames={},add=(k,v,t,at)=>{const e=by[k]??=[0,0,0],m=frames[k]??=new Map();m.set(at,(m.get(at)||0)+v);e[1]+=1/n;e[2]+=t/n/1e6}
    for(const [q,p,o,name,t,at] of rows){const v=gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)?gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6:0;gl.deleteQuery(q);add(p+' · '+o+' · '+name,v,t,at)}
    for(const [k,m] of Object.entries(frames)){const a=[...m.values()].sort((x,y)=>x-y);by[k][0]=a[Math.floor(a.length*.22)]*a.length/n}
    return Object.entries(by).sort((a,b)=>b[1][0]-a[1][0])}
}
export const line=r=>`${r.car===0?'FAULT: the car is invisible | ':''}${r.preset} ${r.w}x${r.h}→${r.out} ×${r.scale.toFixed(3)} | ${r.frames} frames, median ${r.ms.toFixed(1)} ms ${(1000/r.ms).toFixed(0)} fps, 95 % ${r.p95.toFixed(1)}, slowest 1 % ${r.low.toFixed(1)}, longest ${r.max.toFixed(0)} | car ${r.car} % of the picture | card ${r.gpu.toFixed(1)} | draw() ${r.cpu.toFixed(1)} | ${r.calls} draws ${(r.tris/1e6).toFixed(2)} M tris`
export const passText=r=>'    '+r.passes.map(([k,v])=>`${k} ${v.toFixed(1)}`).join(' | ')
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const e=process.env,[road='ny23a',...rest]=process.argv.slice(2),spots=(rest.length?rest:['3000:3']).map(s=>{const [d,w='3',style='afternoon']=s.split(':');return [+d,+w,style]})
  const lab=await weak({size:e.SIZE,dpr:+(e.DPR||1),cpu:+(e.CPU||1),touch:!!e.TOUCH,card:e.CARD||'amd',qs:e.QS||'',road,store:e.Q!=null?{quality:+e.Q}:null})
  try{
    console.log(await lab.page.evaluate(()=>window.game.gpuName()),`loaded in ${(lab.loaded/1000).toFixed(1)} s`)
    if(e.SHOT)fs.mkdirSync(e.SHOT,{recursive:true})
    for(const [d,w,s] of spots){
      const r=await lab.look(d,w,s,+(e.SECS||6));console.log(`${road} d${d} w${w}: `+line(r)+'\n'+passText(r))
      if(e.SHOT)await lab.page.screenshot({path:path.join(e.SHOT,`${road}-d${d}-w${w}.png`)})
      if(e.PASSES)for(const [k,[v,n,t]] of (await lab.passes(12)).slice(0,+(e.TOP||34)))console.log(`   ${v.toFixed(2).padStart(6)} ms ×${n.toFixed(1).padStart(5)} ${t.toFixed(2)} M  ${k}`)
    }
    const m=await lab.memory();console.log(`memory: RAM ${m.all.toFixed(2)} GB (page ${m.renderer.toFixed(2)}, GPU process ${m.GPU.toFixed(2)}), on the card ${m.video.toFixed(2)} + shared ${m.shared.toFixed(2)}`)
    if(lab.errors.length)console.log('errors:\n'+[...new Set(lab.errors)].join('\n'))
  }finally{await lab.close();process.exit(0)}
}

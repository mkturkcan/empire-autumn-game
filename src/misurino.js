// Misurino (measuring cup): the speed test, ?bench=1 behind the address of the game. For computers that nobody here has, Macs above all. It drives by
// itself for about a minute, measures, looks for faults in the picture and shows a report to copy. Loaded only when it is asked for (main.js).
//   drive     the game as a player has it: pace of the pictures, late ones, the main thread's and the card's part of each
//   standing  the same moment over and over, waited for until it is finished: what the picture costs at three sizes, and without each of its parts
//   faults    points that no program has painted (the colour the picture is cleared with shows through) and numbers that are none, and whose they are
import {machine,lite} from './leggero.js'
import * as leggero from './leggero.js'
import {rifiuti} from './guardia.js'
const nap=ms=>new Promise(r=>setTimeout(r,ms)),pct=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.min(b.length-1,Math.floor(b.length*p))]:NaN},f1=x=>Number.isFinite(x)?x.toFixed(1):'-'

export async function misurino(app){
  const game=app.game,r=game.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),lines=[],say=t=>lines.push(t)
  const box=document.createElement('div');box.style.cssText='position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:99999;font:15px/1.5 system-ui,sans-serif;color:#fff;background:rgba(12,14,18,.86);padding:14px 20px;border-radius:12px;max-width:min(900px,92vw);text-align:center'
  document.body.append(box);const tell=t=>{box.textContent=t}
  const kept={...app.prefs},errors=[],seen=e=>errors.push(String(e.message||e.reason||e).slice(0,160));addEventListener('error',seen);addEventListener('unhandledrejection',seen)
  const go=(d,w,style)=>{app.menu.page&&app.menu.close?.();app.restart(d,'drive');app.state.weather=game.rig.weather=w;game.rig.style=style||'afternoon';if(!app.state.autopilot)app.state.toggleCruise?.();game.force=true}
  const size=()=>`${game.mainTarget.viewport.z}x${game.mainTarget.viewport.w} on ${game.canvas.width}x${game.canvas.height}`
  const draw=game.draw,faulty=[],mark=n=>{for(let e,k=0;(e=gl.getError())&&k<5;k++)faulty.push(n+' '+e)}
  try{
    mark('before')
    const u=navigator.userAgent,browser=(u.match(/(Edg|OPR|Firefox)\/[\d.]+/)||u.match(/Chrome\/[\d.]+/)||u.match(/Version\/[\d.]+ Safari/)||['?'])[0]
    say(`EMPIRE AUTUMN speed test 2 · ${game.gpuName()}`)
    // (which upload: the name of its script; how long until it could be driven; programs so far)
    say(`version ${(document.querySelector('script[src*="assets/"]')?.src||import.meta.url).split('/').pop().split('?')[0]} · ready after ${f1(performance.now()/1000)} s · ${r.info.programs.length} programs`)
    say(`${browser} · ${navigator.platform} · power ${machine.power}${machine.learned?' (measured)':''} · light ${+lite} · rich ${+!!leggero.rich} · metal ${+machine.metal} · preset ${game.view.label} · window ${innerWidth}x${innerHeight} @${devicePixelRatio} · cores ${machine.cores} · card timer ${+!!ext}`)
    // How a player has it.
    let F=[],T=[],on=false
    game.draw=function(...a){
      if(!on)return draw.apply(game,a)
      const timed=ext&&!(F.length%3),q=timed&&gl.createQuery(),t=performance.now();if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      const x=draw.apply(game,a);if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);T.push(q)}
      F.push([t,performance.now()-t,r.info.programs.length,r.info.memory.textures,r.info.memory.geometries]);return x}
    const read=async list=>{const out=[];for(const q of list){let k=0;while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&k++<150)await nap(4);if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))out.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}return out}
    // (the game's own timer and this one cannot run at the same time)
    const timer=app.workTimer,own=timer?.begin;if(timer)timer.begin=()=>on?false:own.call(timer)
    const drive=async(name,d,w,style,limit,secs,settle=3.5)=>{
      app.prefs.frameLimit=limit;go(d,w,style);tell(`Speed test: ${name}. Please leave this window in front.`)
      await nap(settle*1000);F=[];T=[];on=true;await nap(secs*1000);on=false
      const step=[],slow=[];for(let i=1;i<F.length;i++){const [a,b]=[F[i-1],F[i]],ms=b[0]-a[0];step.push(ms);if(ms>34)slow.push([ms,`${ms.toFixed(0)} at ${((b[0]-F[0][0])/1000).toFixed(1)} s, own ${a[1].toFixed(0)}`+(a[2]-(F[i-2]?.[2]??a[2])?` +${a[2]-F[i-2][2]} programs`:'')+(a[3]-(F[i-2]?.[3]??a[3])>0?` +${a[3]-F[i-2][3]} pictures`:'')+(a[4]-(F[i-2]?.[4]??a[4])>0?` +${a[4]-F[i-2][4]} meshes`:'')])}
      mark(name);const card=await read(T),cpu=F.map(f=>f[1]),mid=pct(step,.5)
      say(`${name}: ${f1(1000*step.length/step.reduce((a,b)=>a+b,0))} fps · pace ${f1(mid)}/${f1(pct(step,.95))}/${f1(pct(step,.99))}/${f1(pct(step,1))} ms · late ${step.filter(x=>x>mid*1.5).length} over 50 ms ${step.filter(x=>x>50).length} of ${step.length} · main thread ${f1(pct(cpu,.5))}/${f1(pct(cpu,.95))} · card ${f1(pct(card,.5))}/${f1(pct(card,.95))} · ${size()} · ${r.info.render.calls} draws ${(r.info.render.triangles/1e6).toFixed(2)}M`)
      if(slow.length)say('  slowest: '+slow.sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1]).join(' | '))}
    await drive('first seconds, dry',2600,3,'afternoon',0,6,.6)
    await drive('dry, 60',3000,3,'afternoon',0,8)
    say(`screen ${Math.round(app.pacer?.hz||0)} Hz`)
    await drive('dry, no limit',3300,3,'afternoon',2,6)
    await drive('rain, 60',2000,2,'afternoon',0,7)
    // Standing: the game's own loop draws nothing meanwhile.
    go(3000,3);await nap(2500);tell('Speed test: measuring the parts of the picture')
    const s0=app.state,s=Object.assign(Object.create(Object.getPrototypeOf(s0)),s0),time=s.time,still=()=>draw.call(game,s,time,null,false),px=new Uint8Array(4)
    game.draw=()=>{}
    const set=k=>{try{app.prefs.dynamic=true;app.plan=null;app.quality();app.plan.floor=app.plan.maxScale=app.plan.initial=k;app.autoScale=k;app.quality()}catch{}}
    const cost=async(n=8)=>{for(let i=0;i<3;i++)still();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
      const q=ext&&gl.createQuery(),t=performance.now();if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      for(let i=0;i<n;i++)still();const cpu=(performance.now()-t)/n;if(q)gl.endQuery(ext.TIME_ELAPSED_EXT)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const all=(performance.now()-t)/n
      const [card]=q?await read([q]):[];await nap(20);return {all,cpu,card:card/n}}
    const twice=async()=>{const a=await cost(),b=await cost();return {all:Math.min(a.all,b.all),cpu:Math.min(a.cpu,b.cpu),card:Math.min(a.card,b.card)}},show=c=>`${f1(c.all)}/${f1(c.card)}/${f1(c.cpu)}`
    const sizes=[];for(const k of [1,.7,.45]){set(k);await cost(2);sizes.push(`${size()}: ${show(await twice())}`)}
    mark('standing');say('standing, ms whole/card/main thread · '+sizes.join(' · '))
    set(.7);const base=await twice(),parts=[]
    const hide=(list,on)=>{for(const o of list){if(on){o.__was=o.visible;Object.defineProperty(o,'visible',{configurable:true,enumerable:true,get:()=>false,set(v){o.__was=v}})}else{const v=o.__was;delete o.visible;o.visible=v;delete o.__was}}}
    const groups={trees:[game.nature?.root],grass:[game.erba?.root],litter:[game.understory?.root,game.radici?.root,game.riva?.root],'land and road':[game.stage],'rock faces':[game.balze?.root],skyline:[game.crinale?.root,...(game.basin?.shores||[]).filter(o=>o!==game.stage)],houses:[game.realBuildings,game.luoghi],water:[game.acqua?.root],car:[game.car]}
    for(const [name,list] of Object.entries(groups)){const l=[...new Set(list)].filter(o=>o?.isObject3D);if(!l.length)continue
      hide(l,true);let c;try{c=await twice()}finally{hide(l,false)}parts.push(`${name} ${f1(base.all-c.all)}/${f1(base.card-c.card)}/${f1(base.cpu-c.cpu)}`)}
    mark('parts');say(`parts at ${size()} (all ${show(base)}) · `+parts.join(' · '))
    // Trees lay down their depth first and paint then. A chip that sorts out hidden points by itself may not need that: both ways, the same picture.
    {const n=game.nature,list=[n?.treeColor,...Object.values(n?.treeParts??{}),n?.carte?.color].filter(Boolean),pre=[n?.treePrepass,n?.carte?.pre].filter(m=>m?.visible),was=list.map(m=>[m.defines.EQUAL,m.depthFunc,m.depthWrite])
      if(list.length&&!pre.length)say('trees in one go already (toppa.js)') // (the pair has been given up: leave it so)
      if(list.length&&pre.length){const two=await twice();for(const m of list){delete m.defines.EQUAL;m.depthFunc=3;m.depthWrite=true;m.needsUpdate=true}for(const m of pre)m.visible=false
        let one;try{await cost(2);await nap(300);one=await twice()}finally{list.forEach((m,i)=>{if(was[i][0]!==undefined)m.defines.EQUAL=was[i][0];m.depthFunc=was[i][1];m.depthWrite=was[i][2];m.needsUpdate=true});for(const m of pre)m.visible=true}
        say(`trees, depth first ${show(two)} · in one go ${show(one)}`)}}
    mark('trees')
    // Faults in the picture: a small one is enough.
    tell('Speed test: looking for faults in the picture')
    say(await faults(game,gl,still,set))
    mark('faults');say(`errors ${faulty.join(', ')||'none'} · refused programs ${rifiuti.length?rifiuti.join(', '):'none'}${errors.length?' · '+[...new Set(errors)].slice(0,3).join(' | '):''}`)
    if(timer)delete timer.begin
  }catch(e){say('stopped: '+String(e?.stack||e).slice(0,400))}
  finally{
    game.draw=draw;removeEventListener('error',seen);removeEventListener('unhandledrejection',seen)
    Object.assign(app.prefs,{frameLimit:kept.frameLimit,dynamic:kept.dynamic});app.plan=null;app.quality()
  }
  const text=lines.join('\n');console.log(text);globalThis.__report=text
  app.menu.show?.('pause')
  box.style.textAlign='left';box.innerHTML='<p style="margin:0 0 8px">Finished. Please copy this report and paste it into the chat.</p><textarea readonly style="width:100%;height:44vh;font:12px/1.45 ui-monospace,Menlo,monospace;background:#0b0d10;color:#dfe6ee;border:1px solid #3a4250;border-radius:8px;padding:10px"></textarea><p style="margin:10px 0 0;text-align:right"><button style="font:600 15px system-ui;padding:9px 18px;border:0;border-radius:8px;background:#f0a030;color:#1a1208;cursor:pointer">Copy report</button></p>'
  const area=box.querySelector('textarea'),b=box.querySelector('button');area.value=text
  b.onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText(text);ok=true}catch{area.focus();area.select();ok=document.execCommand('copy')}b.textContent=ok?'Copied':'Please press Cmd+C'}
}

// Reads the picture before it is finished (half floats) and counts, dry and in snow. If there is anything, the meshes are left out one program after the
// other: when the fault goes, it was that one's.
async function faults(game,gl,still,set){
  const r=game.r,was=game.rig.weather,out=[],lack=new Set();set(.45)
  // (a loud colour for what no program paints: the game clears with the shade of the hour, and many a leaf is as dark as that)
  game.vuoto=true;r.setClearColor(0xff00ff);still()
  const t=game.mainTarget,w=t.viewport.z,h=t.viewport.w,px=new Float32Array(w*h*4),own=r.renderBufferDirect;let by=null,skip=null
  const look=()=>{still();const back=r.getRenderTarget();r.setRenderTarget(t);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,px);r.setRenderTarget(back)
    let hole=0,none=0,vast=0,bright=0
    for(let i=0;i<px.length;i+=4){const a=px[i],b=px[i+1],c=px[i+2];if(a!==a||b!==b||c!==c)none++;else if(Math.max(a,b,c)>1e3)vast++;else if(Math.max(a,b,c)>8)bright++;else if(b<2e-3&&Math.abs(a-1)<2e-3&&Math.abs(c-1)<2e-3)hole++}
    return {hole,none,vast,bright}}
  r.renderBufferDirect=function(c,s,g,m,o,gr){
    if(r.getRenderTarget()===t){const k=(m.name||'')+' · '+(o.name||o.parent?.name||'');if(skip===k)return
      if(by&&!by.has(k)){by.add(k);for(const n in m.uniforms){const v=m.uniforms[n]?.value;if(v?.isTexture&&!v.isRenderTargetTexture&&v.version>0&&!r.properties.get(v).__webglTexture)lack.add(n+' of '+k)}}}
    return own.call(r,c,s,g,m,o,gr)}
  try{for(const [name,weather] of [['dry',3],['snow',4]]){
    game.rig.weather=weather;still();by=new Set()
    const all=look(),names=[...by],bad=c=>c.hole+c.none+c.vast,list=[];by=null
    out.push(`${name} ${w}x${h}: unpainted ${all.hole}, no number ${all.none}, above 1000 ${all.vast}, above 8 ${all.bright}`)
    if(bad(all)<=w*h*2e-5)continue
    for(const k of names.slice(0,90)){skip=k;const c=look();skip=null;const d=bad(all)-bad(c);if(d>bad(all)*.08)list.push([k,d]);await nap(0)}
    out.push('whose: '+(list.sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,d])=>`${k} (${d})`).join(', ')||'nobody alone'))
  }}finally{r.renderBufferDirect=own;game.vuoto=false;game.rig.weather=was}
  if(lack.size)out.push('pictures not there: '+[...lack].slice(0,8).join(', '))
  return out.join(' · ')
}

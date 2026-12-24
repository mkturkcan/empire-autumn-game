// What does one page hold in memory, and who allocated it? Opens a road at 4K on the top preset, drives a few seconds, collects garbage and lists
//   - the processes (private bytes, video memory), JavaScript heap and array buffers,
//   - every array of 128 KB and more that is still alive, by the line of src/ that made it,
//   - decoded images that are still held, by the same,
//   - textures, render targets and buffers on the GPU, by name.
// Usage: node tools/memory.mjs <road> [d:weather]      Env: TOP rows per list (28), SCALE (1.4125, the largest), SECS driven (6), WIDTH, HEIGHT, DPR, QS.
// A phone: TOUCH=1 WIDTH=844 HEIGHT=390 DPR=3 SCALE=.7 QS="lite=1&metal=1&power=.3"
// AUTOPSY=1 deletes textures, targets, buffers kind by kind at the end and shows what each really occupied.
// MIN=4096 counts smaller arrays too (131072); FILES=1 sums them up by file of src/ as well; WORKERS=1 what each worker holds.
// USED=1 drives all four weathers and both views as well and lists textures that no draw ever bound (SPOTS=d,d,...).
// One page beside other tools (shared lock), about a minute. Its times mean nothing.
import {execFileSync} from 'node:child_process'
import {gpu,port,chrome} from './gpu.mjs'
const [route='ny23a',spot='3000:3']=process.argv.slice(2),[D,WX=3]=spot.split(':').map(Number),W=+(process.env.WIDTH||3840),H=+(process.env.HEIGHT||2160),TOP=+(process.env.TOP||28),SCALE=+(process.env.SCALE||1.4125)
const free=await gpu('shared',30*60e3),PORT=await port()
const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--enable-precise-memory-info','--js-flags=--expose-gc',`--window-size=${W},${H}`]})
const kill=setTimeout(async()=>{console.log('stopped after 4 minutes');await browser.close().catch(()=>{});free();process.exit(3)},240e3)
const mb=n=>(n/1048576).toFixed(0)
async function processes(label){
  const processInfo=browser.processes()
  const ids=processInfo.map(p=>p.id),out=execFileSync('powershell',['-NoProfile','-Command',`Get-Process -Id ${ids.join()} -ErrorAction SilentlyContinue | % { "$($_.Id) $($_.PrivateMemorySize64) $($_.WorkingSet64)" }; try{(Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage','\\GPU Process Memory(*)\\Shared Usage' -ErrorAction Stop).CounterSamples | ? {$_.CookedValue -gt 1e6} | % { "gpu $($_.Path) $($_.CookedValue)" }}catch{};exit 0`],{windowsHide:true}).toString()
  const size=new Map(),video=new Map();for(const l of out.split(/\r?\n/)){let m=l.match(/^(\d+) (\d+) (\d+)/);if(m)size.set(+m[1],[+m[2],+m[3]]);m=l.match(/pid_(\d+)_.*\\(dedicated|shared) usage (\d+)/i);if(m&&ids.includes(+m[1]))video.set(m[2].toLowerCase(),(video.get(m[2].toLowerCase())||0)+ +m[3])}
  let sum=0;const by=new Map();for(const p of processInfo){const v=size.get(p.id)?.[0]||0;sum+=v;by.set(p.type,(by.get(p.type)||0)+v)}
  console.log(`${label}: private memory ${mb(sum)} MB = `+[...by].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${mb(v)}`).join(' + ')+`; video memory ${mb(video.get('dedicated')||0)} MB, shared ${mb(video.get('shared')||0)} MB`)
}
try{
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:+(process.env.DPR||1),...process.env.TOUCH?{isMobile:true,hasTouch:true,screen:{width:W,height:H}}:{}}),cdp=await page.context().newCDPSession(page)
  page.on('pageerror',e=>console.log('page error',String(e).slice(0,300)))
  if(process.env.MIN)await page.addInitScript(n=>{window.__min=n},+process.env.MIN)
  await page.addInitScript(()=>{
    const M=window.__mem={arrays:[],images:[],tex:new Map(),buf:new Map(),rb:new Map()}
    Error.stackTraceLimit=30
    const where=()=>{const l=new Error().stack.split('\n').slice(3).map(s=>s.match(/at (?:async )?(?:new )?(\S+) .*\/src\/([\w-]+\.js)[^:]*:(\d+)/)||s.match(/at ().*\/src\/([\w-]+\.js)[^:]*:(\d+)/)).filter(Boolean).map(m=>`${m[2]}:${m[3]} ${m[1].replace(/.*\./,'')}`);return l.slice(0,3).join(' < ')||'?'}
    const note=o=>{const b=o.buffer??o;if(b.byteLength>=(window.__min??131072))M.arrays.push([new WeakRef(b),b.byteLength,where()]);return o}
    for(const n of ['Float32Array','Uint8Array','Uint16Array','Uint32Array','Int16Array','Int32Array','Int8Array','Uint8ClampedArray','Float64Array']){
      const C=window[n],P=new Proxy(C,{construct(t,a,nt){const o=Reflect.construct(t,a,nt===P?t:nt);return a[0] instanceof ArrayBuffer?o:note(o)}})
      window[n]=P;Object.defineProperty(C.prototype,'constructor',{value:P,configurable:true,writable:true})}
    const ab=Response.prototype.arrayBuffer;Response.prototype.arrayBuffer=async function(){const s=where(),b=await ab.call(this);if(b.byteLength>=(window.__min??131072))M.arrays.push([new WeakRef(b),b.byteLength,s+' fetch '+this.url.split('/').slice(-2).join('/')]);return b}
    for(const C of [window.CanvasRenderingContext2D,window.OffscreenCanvasRenderingContext2D]){if(!C)continue;const f=C.prototype.getImageData;C.prototype.getImageData=function(...a){const o=f.apply(this,a);M.arrays.push([new WeakRef(o.data.buffer),o.data.byteLength,where()+' getImageData']);return o}}
    const seen=o=>{if(!o||typeof o!=='object')return;if(ArrayBuffer.isView(o)){if(o.byteLength>=(window.__min??131072))M.arrays.push([new WeakRef(o.buffer),o.buffer.byteLength,'from the worker']);return}for(const v of Array.isArray(o)?o:Object.values(o))seen(v)}
    const Wk=window.Worker;window.Worker=class extends Wk{constructor(...a){super(...a);this.addEventListener('message',e=>{try{seen(e.data)}catch{}})}}
    const img=(o,w)=>{M.images.push([new WeakRef(o),w]);return o}
    const cib=window.createImageBitmap;window.createImageBitmap=async function(...a){const s=where();return img(await cib.apply(this,a),s+' bitmap')}
    const OC=window.OffscreenCanvas;window.OffscreenCanvas=new Proxy(OC,{construct(t,a){return img(Reflect.construct(t,a),where()+' canvas')}})
    const ce=document.createElement;document.createElement=function(n,...a){const o=ce.call(this,n,...a);if(/^(canvas|img)$/i.test(n))img(o,where()+' '+n);return o}
    const I=window.Image;window.Image=new Proxy(I,{construct(t,a){return img(Reflect.construct(t,a),where()+' img')}})
    // GPU allocations as the page asks for them.
    const G=WebGL2RenderingContext.prototype,bind={3553:32873,34067:34068,35866:35869,32879:32874},texel={32856:4,35907:4,34842:8,35898:4,34843:6,33327:4,33321:1,33323:2,33325:2,33326:4,33328:8,34836:16,33190:4,33189:2,35056:4,36012:4,36013:8,6408:4,6407:3,6403:1,6402:4,35901:4,32857:4,33334:4,33332:2,33338:4}
    const put=(gl,target,fmt,w,h,d,levels)=>{const t=gl.getParameter(bind[target>=34069&&target<=34074?34067:target]);if(!t)return;const cube=target===34067?6:1,bpp=texel[fmt]??(fmt>=33776&&fmt<=33779?(fmt===33776||fmt===33777?.5:1):fmt===36492||fmt===36493?1:4);let n=0;for(let l=0;l<levels;l++)n+=Math.max(1,w>>l)*Math.max(1,h>>l)*(target===32879?Math.max(1,d>>l):d);M.tex.set(t,{n:n*bpp*cube,w,h,d,levels,fmt})}
    const wrap=(k,f)=>{const o=G[k];G[k]=function(...a){f(this,a);return o.apply(this,a)}}
    wrap('texStorage2D',(gl,[t,l,f,w,h])=>put(gl,t,f,w,h,1,l));wrap('texStorage3D',(gl,[t,l,f,w,h,d])=>put(gl,t,f,w,h,d,l))
    wrap('texImage2D',(gl,a)=>{if(a.length>=9&&a[1]===0&&!(a[0]>34069&&a[0]<=34074))put(gl,a[0],a[2],a[3],a[4],a[0]===34069?6:1,1)})
    wrap('texImage3D',(gl,a)=>{if(a[1]===0)put(gl,a[0],a[2],a[3],a[4],a[5],1)})
    wrap('deleteTexture',(gl,[t])=>M.tex.delete(t))
    wrap('renderbufferStorage',(gl,[,f,w,h])=>M.rb.set(gl.getParameter(36007),{n:w*h*(texel[f]??4),w,h}));wrap('renderbufferStorageMultisample',(gl,[,s,f,w,h])=>M.rb.set(gl.getParameter(36007),{n:s*w*h*(texel[f]??4),w,h,s}));wrap('deleteRenderbuffer',(gl,[b])=>M.rb.delete(b))
    wrap('bufferData',(gl,[t,v])=>M.buf.set(gl.getParameter(t===34963?34965:t===34962?34964:t===35345?35368:35055),{n:typeof v==='number'?v:v?.byteLength||0}));wrap('deleteBuffer',(gl,[b])=>M.buf.delete(b))
  })
  await page.goto(`http://localhost:${PORT}/?route=${route}${process.env.QS?'&'+process.env.QS:''}`)
  await page.waitForFunction('window.app&&window.app.ready',null,{timeout:420000})
  await processes('ready')
  await page.evaluate(async([d,w,scale])=>{const {app,game}=window,{profiles}=await import('/src/fidelity.js')
    app.prefs.quality=profiles.length-1;app.prefs.dynamic=true;app.plan=null;app.quality();app.plan.floor=app.plan.maxScale=app.plan.initial=app.autoScale=scale;app.quality();app.workTimer.begin=()=>false
    app.restart(d,'drive');game.rig.weather=w;if(!app.state.autopilot)app.state.toggleCruise?.()},[D,WX,SCALE])
  await page.waitForTimeout(1000*+(process.env.SECS||6))
  await processes('after driving')
  let idle=null
  if(process.env.USED){
    // Forget what is bound: from now on every texture that a program samples has to be bound again.
    await page.evaluate(()=>{const {game}=window,gl=game.r.getContext(),M=window.__mem,b=gl.bindTexture.bind(gl);M.used=new Set();gl.bindTexture=(t,x)=>{if(x)M.used.add(x);return b(t,x)};game.r.state.reset()})
    for(const d of (process.env.SPOTS||[D,D+900,D+2600].join()).split(',').map(Number))for(const w of [3,1,2,4])for(const view of [0,1]){
      await page.evaluate(([d,w,v])=>{const {app,game}=window;app.restart(d,'drive');game.rig.weather=w;if('camera' in app.prefs)app.prefs.camera=v;game.camIndex=v;if(!app.state.autopilot)app.state.toggleCruise?.()},[d,w,view]);await page.waitForTimeout(1100)}
    idle=true
  }
  await page.evaluate(()=>{for(let i=0;i<3;i++)gc()});await page.waitForTimeout(1500)
  await processes('after collecting garbage')
  const heap=await cdp.send('Runtime.getHeapUsage')
  // each worker has a world of its own: scripts, arrays, garbage
  if(process.env.WORKERS){
    const found=[],answers=new Map();cdp.on('Target.attachedToTarget',e=>found.push(e));cdp.on('Target.receivedMessageFromTarget',e=>{const m=JSON.parse(e.message);answers.get(e.sessionId+m.id)?.(m.result??m.error)})
    await cdp.send('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:false});await page.waitForTimeout(800);let id=0
    const ask=(s,method,params={})=>new Promise(ok=>{const n=++id;answers.set(s+n,ok);cdp.send('Target.sendMessageToTarget',{sessionId:s,message:JSON.stringify({id:n,method,params})}).catch(()=>ok(null));setTimeout(()=>ok(null),9000)})
    for(const {sessionId:s,targetInfo:t} of found){const a=await ask(s,'Runtime.getHeapUsage');await ask(s,'HeapProfiler.collectGarbage');const z=await ask(s,'Runtime.getHeapUsage');const name=(await ask(s,'Runtime.evaluate',{expression:'self.name'}))?.result?.value
      console.log(`worker ${name||t.title||t.url.slice(0,60)}: objects ${mb(a?.usedSize||0)} MB, after collecting ${mb(z?.usedSize||0)} of ${mb(z?.totalSize||0)} reserved, arrays ${mb(a?.backingStorageSize||0)}, after collecting ${mb(z?.backingStorageSize||0)}`)}
  }
  console.log(`JavaScript objects ${mb(heap.usedSize)} MB of ${mb(heap.totalSize)} reserved, array buffers ${mb(heap.backingStorageSize||0)} MB, DOM ${mb(heap.embedderHeapUsedSize||0)} MB`)
  const got=await page.evaluate(()=>{
    const {game,app}=window,M=window.__mem,r=game.r,rows=(list,size)=>{const by=new Map();for(const [k,n] of list){const e=by.get(k)||[0,0];e[0]+=n;e[1]++;by.set(k,e)}return [...by].sort((a,b)=>b[1][0]-a[1][0]).map(([k,[n,c]])=>[k,n,c])}
    const done=new Set(),live=[];for(const [ref,n,w] of M.arrays){const b=ref.deref();if(!b||done.has(b)||b.byteLength===0)continue;done.add(b);live.push([w,b.byteLength])}
    const once=new Set(),images=[];for(const [ref,w] of M.images){const o=ref.deref();if(!o||once.has(o))continue;once.add(o);const a=o.naturalWidth||o.width||0,b=o.naturalHeight||o.height||0;if(a*b>16384)images.push([`${w} ${a}x${b}`,a*b*4])}
    // Everything reachable from the game: which texture and which mesh a GPU object belongs to.
    const seen=new Set(),names=new Map(),buffers=new Map(),held=new Map(),stack=[[game,'game',''],[app,'app','']]
    const clean=s=>String(s||'').replace(/[\d.]+/g,'#').slice(0,60)
    while(stack.length){
      const [o,top,label]=stack.pop();if(!o||typeof o!=='object'||seen.has(o))continue;seen.add(o)
      if(ArrayBuffer.isView(o)){if(!held.has(o.buffer))held.set(o.buffer,label||top);continue}
      if(o instanceof Node||o instanceof ArrayBuffer||o instanceof WebGL2RenderingContext)continue
      if(o===r)continue
      let l=label
      if(o.isObject3D)l=`${top} • ${clean(o.name||o.type)}`
      if(o.isTexture){const g=r.properties.get(o).__webglTexture;if(g&&!names.has(g))names.set(g,`${label||top} ${o.name||''} ${o.isRenderTargetTexture?'(target)':''}`)}
      if(o.isBufferAttribute||o.isInterleavedBuffer)l=label||top
      if(o instanceof Map){for(const [k,v] of o){stack.push([v,top,l]);if(typeof k==='object')stack.push([k,top,l])}continue}
      if(o instanceof Set){for(const v of o)stack.push([v,top,l]);continue}
      if(Array.isArray(o)){if(o.length&&typeof o[0]!=='object')continue;for(const v of o)stack.push([v,top,l]);continue}
      for(const k of Object.keys(o)){let v;try{v=o[k]}catch{continue}if(v&&typeof v==='object')stack.push([v,o===game?k:top,o===game?'':v.isTexture||v.value?.isTexture?`${top}.${k}`:l])}
    }
    const big=[];for(const [b,l] of held)if(b.byteLength)big.push([l,b.byteLength])
    const tex=[];for(const [t,v] of M.tex)tex.push([`${(names.get(t)||'not reachable').trim()} ${v.w}x${v.h}${v.d>1?'x'+v.d:''} f${v.fmt}`,v.n])
    const sum=l=>l.reduce((a,x)=>a+x[1],0),bufs=[...M.buf.values()]
    const unused=M.used?[...M.tex].filter(([t])=>!M.used.has(t)).map(([t,v])=>[`${(names.get(t)||'not reachable').trim()} ${v.w}x${v.h}${v.d>1?'x'+v.d:''} f${v.fmt}`,v.n]):[]
    return {unused:rows(unused),unusedSum:sum(unused),live:rows(live),liveSum:sum(live),images:rows(images),imageSum:sum(images),held:rows(big),heldSum:sum(big),tex:rows(tex),texSum:sum(tex),texCount:tex.length,buf:bufs.reduce((a,b)=>a+b.n,0),bufCount:bufs.length,rb:[...M.rb.values()].reduce((a,b)=>a+b.n,0),info:{...r.info.memory}}
  })
  // What does each kind really occupy? Delete one kind after the other and read the counters (the page is lost afterwards).
  if(process.env.AUTOPSY){
    const kinds=await page.evaluate(()=>{const {game}=window,M=window.__mem;window.requestAnimationFrame=()=>0;game.draw=()=>{}
      const names=new Map(),depth=new Set([33190,33189,35056,36012,36013]),K=window.__kinds=new Map(),put=(k,t,n)=>{const e=K.get(k)||[[],0];e[0].push(t);e[1]+=n;K.set(k,e)},rt=new Set()
      const seen=new Set(),stack=[game];while(stack.length){const o=stack.pop();if(!o||typeof o!=='object'||seen.has(o)||ArrayBuffer.isView(o)||o instanceof Node||o===game.r)continue;seen.add(o);if(o.isTexture&&(o.isRenderTargetTexture||o.isDepthTexture)){const g=game.r.properties.get(o).__webglTexture;if(g)rt.add(g)}for(const v of o instanceof Map||o instanceof Set?o.values():Object.values(o))if(v&&typeof v==='object')stack.push(v)}
      for(const [t,v] of M.tex)put(depth.has(v.fmt)?'depth textures':rt.has(t)?'colour targets':v.d>1?'layer arrays':v.w*v.h>=4096*4096?'pictures of 4096²':v.w*v.h>=2048*2048?'pictures of 2048² and more':'small pictures',t,v.n)
      for(const [b,v] of M.buf)put('buffers',b,v.n)
      return [...K].map(([k,v])=>[k,v[0].length,v[1]])})
    await page.waitForTimeout(1500);await processes('\nstanding still')
    for(const [k,n,bytes] of kinds){await page.evaluate(k=>{const gl=window.game.r.getContext();for(const t of window.__kinds.get(k)[0])k==='buffers'?gl.deleteBuffer(t):gl.deleteTexture(t);gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))},k);await page.waitForTimeout(2500);await processes(`without ${n} ${k} (${mb(bytes)} MB by our count)`)}
    await page.evaluate(()=>{const r=window.game.r,gl=r.getContext();for(const p of r.info.programs)gl.deleteProgram(p.program);gl.finish()});await page.waitForTimeout(2000);await processes('without the programs')
    await page.evaluate(()=>window.game.r.getContext().getExtension('WEBGL_lose_context').loseContext());await page.waitForTimeout(2500);await processes('without the context')
  }
  const show=(title,rows)=>console.log(`\n${title}\n`+rows.slice(0,TOP).map(([k,n,c])=>`  ${mb(n).padStart(6)} MB  × ${String(c).padEnd(4)} ${k}`).join('\n'))
  console.log(`GPU: textures ${mb(got.texSum)} MB in ${got.texCount}, buffers ${mb(got.buf)} MB in ${got.bufCount}, renderbuffers ${mb(got.rb)} MB; three.js counts ${JSON.stringify(got.info)}`)
  show(`ARRAYS STILL ALIVE, ${mb(got.liveSum)} MB in pieces of ${(+process.env.MIN||131072)/1024} KB and more, by the line that made them`,got.live)
  if(process.env.FILES){const by=new Map();for(const [k,n,c] of got.live){const f=k.split(' ')[0].split(':')[0]||'?',e=by.get(f)??[0,0];e[0]+=n;e[1]+=c;by.set(f,e)}show('THE SAME BY FILE',[...by].sort((a,b)=>b[1][0]-a[1][0]).map(([k,[n,c]])=>[k,n,c]))}
  show(`IMAGES STILL HELD, ${mb(got.imageSum)} MB decoded`,got.images)
  show(`ARRAYS REACHABLE FROM THE GAME, ${mb(got.heldSum)} MB, by owner`,got.held)
  if(idle)show(`ON THE GPU, BUT BOUND BY NO DRAW in the drives above, ${mb(got.unusedSum)} MB`,got.unused)
  show(`TEXTURES AND TARGETS ON THE GPU, ${mb(got.texSum)} MB`,got.tex)
}finally{clearTimeout(kill);await browser.close().catch(()=>{});free()}

// Peso (weight): what the phone's page holds in memory from the first line to the drive, moment by moment. An iPhone throws a page out whose memory passes about 2 GB, on some
// models 1.5 GB, and there everything counts together: scripts, arrays, sound, and what lies on the graphics card too. What counts is the highest point of the curve.
//   node tools/peso.mjs [road]          the way of a visitor: film, front page, one of the cards or a road, then some seconds of driving
//   URL=http://127.0.0.1:<port>/html/…/index.html    the finished package (tools/itch-test.mjs --serve), as it is played; without it the dev server
//   CARD=0…3 press that card of the front page (without a road)   DIRECT=1 the road at once, without film and front page   SECS=12 driven   SIZE=926x428 DPR=3 POWER=.3
//   LATE=1 the visitor chooses only when the road behind the front page is complete: with another road two pages follow each other, the first one full
//   SHOT=<file> a picture at the end   ROWS=1 every half second as a line   GPU=1 on this computer's card (quicker; pictures in blocks are not counted as on a phone)
//   METAL=0 as Safari says it: "Apple GPU", without the word that Chrome on a Mac adds (leggero.js, machine.metal)
//   LIST=<file> every picture and every mesh that lies on the card at the end, largest first
//   DIRECT=1 DRIVE=oro … ny218   the place, the car and the sky of a card (invito.js) at once, as if no page had been there before
//   DUMP="Planting,ready" what the page process consists of (Chrome's own list) when these stages begin, end: after the drive   GC=1 after the garbage has been cleared away
// The iPhone here is Chrome with its own software renderer, which reads pictures in blocks as a phone's chip does. "process": private memory of the whole page process of that
// Chrome, workers and garbage included. The other columns the page counts itself: what it has asked for and not given back.
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {gpu,port,chrome} from './gpu.mjs'
const E=process.env,road=process.argv[2]||'',[W,H]=(E.SIZE||'926x428').split('x').map(Number),SECS=+(E.SECS||12)
const agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
// (the inspector would keep a copy of everything that comes over the line, some 55 MB for each road: not on a phone)
const text=JSON.stringify;JSON.stringify=(v,...rest)=>text(v?.method==='Network.enable'?{...v,params:{...v.params,maxTotalBufferSize:1024,maxResourceBufferSize:1024}}:v,...rest)
const free=await gpu('shared'),PORT=E.URL?0:await port(),b=await chrome({args:[...E.GPU?['--enable-gpu','--use-angle=d3d11']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],'--mute-audio','--ignore-gpu-blocklist','--enable-precise-memory-info','--autoplay-policy=no-user-gesture-required','--disable-site-isolation-trials','--disable-features=IsolateOrigins,site-per-process']})
const mb=n=>Math.round(n/1048576),lines=[],bad=[];let meter=null,ids='',T0=Date.now()
// one PowerShell that reads the private bytes of the page process about ten times a second
const measure=()=>{const list=b.processes().filter(p=>p.type==='renderer'),s=list.map(p=>p.id).join();if(!s||s===ids)return;ids=s;meter?.kill()
  meter=spawn('powershell',['-NoProfile','-Command',`while($true){$m=0;foreach($p in Get-Process -Id ${s} -ErrorAction SilentlyContinue){if($p.PrivateMemorySize64 -gt $m){$m=$p.PrivateMemorySize64}};"$m";Start-Sleep -Milliseconds 60}`]);let rest=''
  meter.stdout.on('data',d=>{rest+=d;const l=rest.split(/\r?\n/);rest=l.pop();for(const q of l)if(+q)lines.push([Date.now(),+q])})}
const spy=([direct,phone])=>{
  Object.defineProperty(navigator,'platform',{get:()=>'iPhone'});Object.defineProperty(navigator,'deviceMemory',{get:()=>undefined});Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});if(!direct)Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false})
  const M=window.__peso={rows:[],stage:'',tex:new Map(),buf:new Map(),rb:new Map(),audio:new Set(),maps:new Set(),canvases:new Set(),workers:0,programs:0},G=WebGL2RenderingContext.prototype,bind={3553:32873,34067:34068,35866:35869,32879:32874}
  const bytes={32856:4,35907:4,34842:8,35898:4,34843:6,33327:4,33321:1,33323:2,33325:2,33326:4,33328:8,34836:16,36208:16,33190:4,33189:2,35056:4,36012:4,36013:8,37808:1,37840:1,36492:1,36493:1,36283:.5,36285:1}
  const put=(gl,target,f,w,h,d,l)=>{const t=gl.getParameter(bind[target>=34069&&target<=34074?34067:target]);if(!t)return;let n=w*h*d*(target===34067?6:1)*(bytes[f]??4);if(l>1)n*=4/3;M.tex.set(t,{n,w,h,d,f,full:l>1})}
  const wrap=(k,f)=>{const o=G[k];G[k]=function(...a){f(this,a);return o.apply(this,a)}}
  wrap('texStorage2D',(gl,[t,l,f,w,h])=>put(gl,t,f,w,h,1,l));wrap('texStorage3D',(gl,[t,l,f,w,h,d])=>put(gl,t,f,w,h,d,l))
  wrap('texImage2D',(gl,a)=>{if(a.length>=9&&a[1]===0&&!(a[0]>34069&&a[0]<=34074))put(gl,a[0],a[2],a[3],a[4],1,1)})
  wrap('generateMipmap',(gl,[t])=>{const o=M.tex.get(gl.getParameter(bind[t]));if(o&&!o.full){o.n*=4/3;o.full=true}})
  wrap('deleteTexture',(gl,[t])=>M.tex.delete(t));wrap('deleteBuffer',(gl,[x])=>M.buf.delete(x));wrap('linkProgram',()=>M.programs++)
  wrap('bufferData',(gl,[t,v])=>M.buf.set(gl.getParameter({34963:34965,34962:34964,35345:35368,35051:35053}[t]??35055),typeof v==='number'?v:v?.byteLength||0))
  wrap('renderbufferStorage',(gl,[,f,w,h])=>M.rb.set(gl.getParameter(36007),w*h*(bytes[f]??4)));wrap('renderbufferStorageMultisample',(gl,[,s,f,w,h])=>M.rb.set(gl.getParameter(36007),Math.max(1,s)*w*h*(bytes[f]??4)));wrap('deleteRenderbuffer',(gl,[x])=>M.rb.delete(x))
  const hold=(set,o,n)=>{if(o)set.add([new WeakRef(o),n]);return o}
  const A=(window.BaseAudioContext||window.AudioContext).prototype,cb=A.createBuffer,da=A.decodeAudioData;A.createBuffer=function(c,l,r){return hold(M.audio,cb.call(this,c,l,r),c*l*4)};A.decodeAudioData=async function(...a){const o=await da.apply(this,a);return hold(M.audio,o,o.numberOfChannels*o.length*4)}
  const pic=o=>hold(M.maps,o,o.width*o.height*4),cib=window.createImageBitmap;window.createImageBitmap=async function(...a){return pic(await cib.apply(this,a))}
  const Wk=window.Worker;window.Worker=class extends Wk{constructor(...a){super(...a);M.workers++;const seen=o=>{if(!o||typeof o!=='object')return;if(o instanceof ImageBitmap)return void pic(o);if(ArrayBuffer.isView(o)||o instanceof ArrayBuffer)return;for(const v of Array.isArray(o)?o.slice(0,50):Object.values(o))seen(v)};this.addEventListener('message',e=>{try{seen(e.data)}catch{}})}terminate(){if(!this.gone){this.gone=1;M.workers--}super.terminate()}}
  const ce=Document.prototype.createElement;Document.prototype.createElement=function(n,...a){const o=ce.call(this,n,...a);if(/^canvas$/i.test(n))M.canvases.add([new WeakRef(o)]);return o}
  const OC=window.OffscreenCanvas;window.OffscreenCanvas=new Proxy(OC,{construct(t,a){const o=Reflect.construct(t,a);M.canvases.add([new WeakRef(o)]);return o}})
  const sum=(set,size)=>{let n=0;for(const e of set){const o=e[0].deref();if(!o){set.delete(e);continue}n+=size?size(o,e[1]):e[1]}return n}
  setInterval(()=>{let tex=0,buf=0,rb=0;for(const o of M.tex.values())tex+=o.n;for(const n of M.buf.values())buf+=n;for(const n of M.rb.values())rb+=n
    M.rows.push([Date.now(),M.stage,performance.memory?.usedJSHeapSize??0,tex,buf,rb,sum(M.audio),sum(M.maps,(o,n)=>o.width?n:0),sum(M.canvases,o=>o.width*o.height*4),M.workers,M.programs])},80)
}
const kill=setTimeout(async()=>{console.log('stopped after 6 minutes');await b.close().catch(()=>{});free();process.exit(3)},360e3)
try{
  const p=await b.newPage({viewport:{width:W,height:H},screen:{width:Math.min(W,H),height:Math.max(W,H)},deviceScaleFactor:+(E.DPR||3),isMobile:true,hasTouch:true,userAgent:agent})
  p.on('pageerror',e=>bad.push(String(e).slice(0,300)));p.on('console',m=>{const t=m.text();if(/INVALID_|context lost|Shader Error|Uncaught|out of memory/i.test(t))bad.push(t.slice(0,240))})
  measure();await p.waitForTimeout(700);const empty=lines.at(-1)?.[1]??0 // (a page with nothing in it)
  await p.addInitScript(spy,[!!E.DIRECT&&!E.DRIVE,true]);if(E.DIRECT)await p.addInitScript(()=>{try{localStorage.setItem('empire-autumn-prologo','1')}catch{}})
  await p.goto((E.URL||`http://localhost:${PORT}/`)+'?'+(road&&E.DIRECT?'route='+road+'&'+(E.DRIVE?'drive='+E.DRIVE+'&':''):'')+`lite=1${E.METAL==='0'?'':'&metal=1'}&power=${E.POWER||.3}${E.QS?'&'+E.QS:''}`,{waitUntil:'domcontentloaded'});measure()
  let G=null,stage='';const find=async()=>{for(const f of p.frames())if(await f.evaluate(()=>!!document.getElementById('load')).catch(()=>false))return f;return null}
  // Chrome's own list of what a process holds, by allocator
  const cdp=await p.context().newCDPSession(p),wishes=(E.DUMP||'').split(',').filter(Boolean),dumps=[]
  const dump=async name=>{if(E.GC)for(let i=0;i<2;i++)await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});const ev=[],on=e=>ev.push(...e.value);cdp.on('Tracing.dataCollected',on);const over=new Promise(ok=>cdp.once('Tracing.tracingComplete',ok))
    await cdp.send('Tracing.start',{traceConfig:{includedCategories:['disabled-by-default-memory-infra'],excludedCategories:['*'],memoryDumpConfig:{triggers:[]}},transferMode:'ReportEvents'});const t=Date.now();await cdp.send('Tracing.requestMemoryDump',{levelOfDetail:'detailed'}).catch(e=>bad.push('dump: '+String(e).slice(0,200)));await cdp.send('Tracing.end');await over;cdp.off('Tracing.dataCollected',on)
    const by=new Map();for(const e of ev)if(e.ph==='v'&&e.args?.dumps?.allocators){const o=by.get(e.pid)??{};Object.assign(o,e.args.dumps.allocators);by.set(e.pid,o)}
    let best=null;for(const [pid,all] of by){const size=k=>parseInt(all[k]?.attrs?.size?.value??'0',16),rows=Object.keys(all).map(k=>[k,size(k)]).filter(r=>r[1]>1048576);if(!all['v8/main']&&!rows.some(r=>r[0].startsWith('v8/')))continue;const sum=rows.filter(r=>!r[0].includes('/')).reduce((s,r)=>s+r[1],0);if(!best||sum>best[1])best=[pid,sum,rows]}
    dumps.push([name,best,Date.now()-t])}
  const say=async s=>{const next=wishes.find(w=>s.includes(w)&&s!==stage);if(next){wishes.splice(wishes.indexOf(next),1);await dump(s)}
    stage=s;await G.evaluate(s=>{window.__peso.stage=s},s).catch(()=>{})}
  const watch=async(until,most=200)=>{for(const t=Date.now();Date.now()-t<most*1e3;){G=await find();const s=await G?.evaluate(()=>{const a=window.app??window.__itch?.app,l=document.getElementById('load');return {ready:!!a?.ready,bad:l?.className==='error',text:l&&!l.hidden?document.getElementById('loadMessage')?.textContent??'':'',film:!!document.querySelector('#prologo video'),card:!!document.querySelector('.iv-card.iv-big .iv-go'),d:a?.state?.d,v:a?.state?.vel,page:a?.menu?.page||''}}).catch(()=>null)
      if(s){const k=(s.film?'film, ':'')+(s.ready?'ready '+(s.page?'('+s.page+')':'(road)'):s.text||(s.card?'front page':'…'));await say(k.replace(/\d+ ?%.*/,''));if(s.bad)throw Error('the page says: '+s.text);if(until(s))return s}await p.waitForTimeout(50)}throw Error('waited '+most+' s at: '+stage)}
  if(E.DIRECT)await watch(s=>s.ready)
  else{
    await watch(s=>s.film||s.card);const t=Date.now();await watch(()=>Date.now()-t>6000)
    await G.evaluate(()=>[...document.querySelectorAll('#prologo button')].at(-1)?.click()).catch(()=>{});await watch(s=>s.card&&!s.film)
    await p.waitForTimeout(1500);if(E.LATE)await watch(s=>s.ready);await say('press DRIVE')
    if(road)await G.evaluate(r=>{const u=new URL(location.href);u.searchParams.set('route',r);location.href=u.href},road)
    else{await G.locator('.iv-card.iv-big .iv-go').first().waitFor({timeout:9e3});/* (a small card drives off at the first touch) */if(!await G.evaluate(k=>{const e=document.querySelectorAll('.iv-card')[k];if(!e||e.classList.contains('iv-big'))return false;e.click();return true},+(E.CARD||0))){await p.waitForTimeout(700);await G.locator('.iv-card.iv-big .iv-go').nth(+(E.CARD||0)).tap()}}
    await p.waitForTimeout(500);await watch(s=>s.ready&&s.page!=='title')
  }
  measure();await say('driving')
  for(const t=Date.now();Date.now()-t<SECS*1e3;){await p.waitForTimeout(500);if(!E.DIRECT)continue;await G.evaluate(()=>{const a=window.app??window.__itch.app;if(a.scuola?.on)a.scuola.end(true);if(a.menu.page)a.menu.close?.();if(!a.state.autopilot&&!(a.state.vel>3))a.state.toggleCruise?.()}).catch(()=>{})}
  if(wishes.includes('end'))await dump('the end')
  const rows=[];for(const f of p.frames())if(f===G||!E.DIRECT)rows.push(...await f.evaluate(()=>document.getElementById('load')?window.__peso.rows:[]).catch(()=>[]));rows.sort((a,b)=>a[0]-b[0])
  const what=await G.evaluate(()=>{const a=window.app??window.__itch?.app;return a?`${a.game.r.domElement.width}x${a.game.r.domElement.height} canvas, scene ${a.game.view?.width??''} scale ${(+a.game.scale||0).toFixed(2)}, d ${Math.round(a.state.d)}, ${a.game.r.info.programs.length} programs`:''}).catch(()=>'')
  if(E.SHOT)await p.screenshot({path:E.SHOT})
  if(E.LIST){const r=await G.evaluate(()=>{const app=window.app??window.__itch.app,game=window.game??app.game,M=window.__peso,P=game.r.properties,seen=new Map(),note=(t,k)=>{if(!t?.isTexture)return;const x=P.get(t).__webglTexture;if(x&&!seen.get(x)?.trim())seen.set(x,((t.name||'')+' '+(k??'')).trim())}
      const walked=new Set(),walk=(o,top,deep)=>{if(!o||typeof o!=='object'||walked.has(o)||deep>9||ArrayBuffer.isView(o)||o instanceof Node||o===game.r)return;walked.add(o);if(o.isTexture)return note(o,top);if(o.isWebGLRenderTarget){for(const t of o.textures??[o.texture])note(t,top+' target');note(o.depthTexture,top+' depth');const q=P.get(o);for(const rb of [q.__webglDepthbuffer,q.__webglColorRenderbuffer].flat())if(rb&&!seen.has(rb))seen.set(rb,top+' renderbuffer');return}
        if(o instanceof Map||o instanceof Set){for(const v of o.values())walk(v,top,deep+1);return}for(const k of Object.keys(o)){let v;try{v=o[k]}catch{continue}if(v&&typeof v==='object')walk(v,deep<3?top+'.'+k:top,deep+1)}}
      for(const [k,u] of Object.entries(game.u??{}))note(u?.value,k);game.scene?.traverse?.(o=>{for(const m of [o.material].flat())if(m){for(const [k,v] of Object.entries(m.uniforms??{}))note(v?.value,k);note(m.map,'map')}});walk(game,'game',0)
      const by=new Map(),had=new Set(),count=(a,k)=>{const c=a?.isInterleavedBufferAttribute?a.data:a;if(!c||had.has(c))return;had.add(c);const g=P.get(c),n=(c.count??0)*(c.itemSize??c.stride??1)*(c.array?.BYTES_PER_ELEMENT||4);const e=by.get(k)??[0,0,0];e[0]+=n;e[1]++;e[2]+=c.array?.byteLength||0;by.set(k,e)}
      game.scene?.traverse?.(o=>{const g=o.geometry;if(!g?.attributes)return;let q=o;while(q&&!q.name)q=q.parent;const k=(q?.name||'no name').replace(/\d+/g,'#');for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor])count(a,k)})
      return {tex:[...M.tex].map(([x,o])=>[o.n,o.w+'x'+o.h+(o.d>1?'x'+o.d:''),o.f,seen.get(x)??'(nobody holds it by name)']).sort((a,b)=>b[0]-a[0]),rb:[...M.rb].map(([x,n])=>[n,seen.get(x)??'?']).sort((a,b)=>b[0]-a[0]),mesh:[...by].sort((a,b)=>b[1][0]-a[1][0]),buf:[...M.buf.values()].reduce((s,n)=>s+n,0),bufs:M.buf.size}})
    const names={32856:'rgba8',35907:'srgb8',34842:'half4',35898:'r11g11b10',33321:'r8',33323:'rg8',33327:'rg16f',33325:'r16f',33326:'r32f',33328:'rg32f',34836:'float4',33190:'depth24',33189:'depth16',36012:'depth32f',35056:'depth24s8',37808:'blocks',37840:'blocks srgb',36208:'uint4'},f=n=>(n/1048576).toFixed(2).padStart(8)
    const kinds=new Map();for(const [n,,k] of r.tex){const e=kinds.get(k)??[0,0];e[0]+=n;e[1]++;kinds.set(k,e)}
    fs.writeFileSync(E.LIST,'PICTURES by format, MB\n'+[...kinds].sort((a,b)=>b[1][0]-a[1][0]).map(([k,[n,c]])=>f(n)+'  '+String(c).padStart(4)+'  '+(names[k]??k)).join('\n')+'\n\nPICTURES '+r.tex.length+', MB '+mb(r.tex.reduce((s,t)=>s+t[0],0))+'\n'+r.tex.map(([n,s,k,w])=>f(n)+'  '+s.padEnd(16)+(names[k]??String(k)).padEnd(12)+w).join('\n')+'\n\nRENDERBUFFERS\n'+r.rb.map(([n,w])=>f(n)+'  '+w).join('\n')+'\n\nMESHES in the scene, MB (corners, how many lists, still held by the page too); all buffers '+mb(r.buf)+' MB in '+r.bufs+'\n'+r.mesh.map(([k,[n,c,h]])=>f(n)+String(c).padStart(6)+f(h)+'  '+k).join('\n')+'\n')}
  // ---- the report ----
  const near=t=>{let k=null;for(const l of lines)if(l[0]<=t)k=l;else break;return k?.[1]??0},t0=rows[0]?.[0]??T0,at=new Map(),col=r=>[near(r[0]),r[2],r[3],r[4]+0,r[5],r[6],r[7],r[8]],heads=['process','heap+arrays','pictures','corners','buffers','sound','decoded','canvases']
  const all=r=>near(r[0])+r[3]+r[4]+r[5],head='      s  '+'stage'.padEnd(36)+heads.map(h=>h.padStart(12)).join('')+'  workers  programs     TOGETHER',line=r=>((r[0]-t0)/1e3).toFixed(1).padStart(7)+'  '+r[1].slice(0,35).padEnd(36)+col(r).map(n=>String(mb(n)).padStart(12)).join('')+String(r[9]).padStart(9)+String(r[10]).padStart(10)+String(mb(all(r))).padStart(13)
  for(const r of rows){const o=at.get(r[1]);if(!o||all(r)>all(o))at.set(r[1],r)}
  console.log(`${E.URL?'package':'dev server'} ${road||'card '+(E.CARD||0)}: ${what}; an empty page takes ${mb(empty)} MB\n\nThe highest moment of each stage, in MB (TOGETHER = process + pictures + corners + buffers, as an iPhone counts)\n`+head);for(const r of [...at.values()].sort((a,b)=>a[0]-b[0]))console.log(line(r))
  if(E.ROWS){console.log('\nEvery half second\n'+head);let t=0;for(const r of rows)if(r[0]-t>=500){t=r[0];console.log(line(r))}}
  for(const [name,best,ms] of dumps){console.log('\nWhat the page process holds at "'+name+'" (MB, '+ms+' ms)');if(best){const r=best[2].map(([k,n])=>[k.split('/').length>5?null:k,n]).filter(r=>r[0]&&r[1]>4*1048576).sort((a,b)=>a[0]<b[0]?-1:1);for(const [k,n] of r)console.log(String(mb(n)).padStart(7)+'  '+'  '.repeat(k.split('/').length-1)+k)}else console.log('  nothing')}
  const top=rows.reduce((m,r)=>all(r)>all(m)?r:m,rows[0]);console.log('\nHIGHEST: '+mb(all(top))+' MB together at '+((top[0]-t0)/1e3).toFixed(1)+' s ('+top[1]+'), without the empty page '+mb(all(top)-empty)+' MB;  last: '+mb(all(rows.at(-1)))+' MB')
}catch(e){console.log('FAILED',String(e.stack||e).slice(0,600))}
clearTimeout(kill);meter?.kill();if(bad.length)console.log('ERRORS\n'+[...new Set(bad)].slice(0,8).join('\n'));await b.close().catch(()=>{});free();process.exit()

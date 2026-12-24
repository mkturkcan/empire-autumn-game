// Bilancio (balance sheet): does everything still fit into every kind of machine? Opens a road as a PC, as a Mac and as an iPhone, drives it for a few seconds and
// compares what lies on the graphics card and in the page with `budget` in src/apparecchi.js. After new cars, trees, houses, pictures or programs: run it, and
// where a line says TOO MUCH the list below it says what is largest.
//   node tools/bilancio.mjs [phone] [mac] [pc] [road …|all]      all three on ny73 without words; about a minute and a half, side by side
//   URL=http://127.0.0.1:<port>/html/…/index.html                the finished package instead of the dev server (tools/itch-test.mjs --serve); its pictures are smaller
//   TOP=8 lines of the largest things     SHOT=<folder> a picture of each     D=<metres> W=<weather> where and in what
//   TEXT=<folder> the longest programs as the driver reads them, with the length of each of their functions
//   POWER=.9 another chip of that kind (mac: .65 an M1, .9 to 1.7 the later small ones, 2.4 an M5 Pro)
// The iPhone is Chrome's own software renderer: it reads pictures in blocks as a phone's chip does, which no card in a PC can. It draws a picture a second, so this
// tool says nothing about speed (tools/weak.mjs does), and what Safari itself needs comes on top. Ends with 1 if something is too much.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
import {APPARECCHI} from '../src/apparecchi.js'
const ROADS={ny73:[4400,2],whiteface:[5300,4],ny218:[4480,3],ny23a:[5560,1],ny86:[3000,3],ny9n:[3000,3]},E=process.env,TOP=+(E.TOP||6),args=process.argv.slice(2)
const kinds=args.filter(a=>APPARECCHI[a]),roads=args.includes('all')?Object.keys(ROADS):args.filter(a=>ROADS[a]),wrong=args.filter(a=>a!=='all'&&!APPARECCHI[a]&&!ROADS[a])
if(wrong.length){console.error('unknown: '+wrong.join(', ')+'. Machines: '+Object.keys(APPARECCHI).join(', ')+'. Roads: '+Object.keys(ROADS).join(', '));process.exit(2)}
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
const machines={
  phone:{query:'lite=1&metal=1&power=.3',flags:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],page:{viewport:{width:844,height:390},screen:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:iphone},patience:240,drive:12},
  mac:{query:'lite=1&metal=1&power=2.4',flags:['--enable-gpu','--use-angle=d3d11'],page:{viewport:{width:1728,height:1117},deviceScaleFactor:2},patience:100,drive:8},
  pc:{query:'lite=0&power=1',flags:['--enable-gpu','--use-angle=d3d11'],page:{viewport:{width:1920,height:1080}},patience:240,drive:8} // (tools get the long programs from the start: a visitor waits a quarter of that, staffetta.js)
}
if(E.POWER)for(const m of Object.values(machines))m.query=m.query.replace(/power=[\d.]+/,'power='+E.POWER)
const names={pictures:'pictures on the card',corners:'corners on the card',arrays:'arrays in the page',loading:'page while loading',letters:'longest program',programs:'programs'}

// Runs in the page before everything else: counts what goes to the card.
const spy=phone=>{
  if(phone){Object.defineProperty(navigator,'platform',{get:()=>'iPhone'});Object.defineProperty(navigator,'deviceMemory',{get:()=>undefined})}
  localStorage.setItem('empire-autumn-prologo','1')
  const M=window.__b={tex:new Map(),buf:new Map(),high:0,programs:0},G=WebGL2RenderingContext.prototype,bind={3553:32873,34067:34068,35866:35869,32879:32874}
  const bytes={32856:4,35907:4,34842:8,35898:4,34843:6,33327:4,33321:1,33323:2,33325:2,33326:4,33328:8,34836:16,33190:4,33189:2,35056:4,36012:4,36013:8,37808:1,37840:1,36492:1,36493:1,36283:.5,36285:1}
  const label=t=>{const w=new Error().stack.split('\n').map(s=>/\/src\/([\w-]+\.js)/.exec(s)?.[1]).filter(Boolean);return w[0]??''}
  const put=(gl,target,f,w,h,d,l)=>{const t=gl.getParameter(bind[target>=34069&&target<=34074?34067:target]);if(!t)return;let n=w*h*d*(target===34067?6:1)*(bytes[f]??4);if(l>1)n*=4/3;M.tex.set(t,{n,w,h,d,f,full:l>1,by:label()})}
  const wrap=(k,f)=>{const o=G[k];G[k]=function(...a){f(this,a);return o.apply(this,a)}}
  wrap('texStorage2D',(gl,[t,l,f,w,h])=>put(gl,t,f,w,h,1,l));wrap('texStorage3D',(gl,[t,l,f,w,h,d])=>put(gl,t,f,w,h,d,l))
  wrap('texImage2D',(gl,a)=>{if(a.length>=9&&a[1]===0&&!(a[0]>34069&&a[0]<=34074))put(gl,a[0],a[2],a[3],a[4],1,1)})
  wrap('generateMipmap',(gl,[t])=>{const o=M.tex.get(gl.getParameter(bind[t]));if(o&&!o.full){o.n*=4/3;o.full=true}})
  wrap('deleteTexture',(gl,[t])=>M.tex.delete(t));wrap('bufferData',(gl,[t,v])=>M.buf.set(gl.getParameter({34963:34965,34962:34964,35345:35368}[t]??35055),typeof v==='number'?v:v?.byteLength||0));wrap('deleteBuffer',(gl,[x])=>M.buf.delete(x))
  wrap('linkProgram',()=>M.programs++)
  setInterval(()=>{M.high=Math.max(M.high,performance.memory?.usedJSHeapSize??0)},60)
}
// A program as the graphics driver gets to read it, comments gone and every name written out: the browser translates it first (here for Direct3D; the text for a Mac is
// about as long). One small page on the processor does it for all three.
let reader=null
async function translated(list){
  reader??=(async()=>{const b=await chrome({args:['--use-angle=d3d11-warp','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--enable-privileged-webgl-extension']});return [b,await b.newPage()]})()
  const [,page]=await reader;return page.evaluate(list=>{const g=window.g??=document.createElement('canvas').getContext('webgl2'),x=g.getExtension('WEBGL_debug_shaders');if(!x)return null
    return list.map(s=>{const o=g.createShader(35632);g.shaderSource(o,s);g.compileShader(o);const t=x.getTranslatedShaderSource(o)||'';g.deleteShader(o);return t})},list)
}
const mb=n=>n/1048576
async function weigh(kind,road,PORT){
  const m=machines[kind],[d,w]=ROADS[road],b=await chrome({args:[...m.flags,'--mute-audio','--ignore-gpu-blocklist','--enable-precise-memory-info','--js-flags=--expose-gc']})
  try{
    const page=await b.newPage(m.page),lines=[];page.on('pageerror',e=>lines.push('page error '+String(e).slice(0,200)))
    await page.addInitScript(spy,kind==='phone')
    await page.goto((E.URL||`http://localhost:${PORT}/`)+`?route=${road}&${m.query}`)
    let frame=null;for(let t=Date.now();!frame;){for(const f of page.frames())if(await f.evaluate(()=>!!(window.app??window.__itch?.app)?.ready).catch(()=>false))frame=f;if(!frame){if(Date.now()-t>m.patience*1e3)throw Error('never ready '+lines.join(' '));await page.waitForTimeout(250)}}
    await frame.evaluate(([d,w])=>{const app=window.app??window.__itch.app,game=window.game??app.game;if(app.scuola?.on)app.scuola.end(true);app.restart(d,'drive');game.rig.weather=w;if(!app.state.autopilot)app.state.toggleCruise?.()},[+(E.D||d),+(E.W||w)])
    await page.waitForTimeout(1500);await frame.evaluate(()=>{const app=window.app??window.__itch.app;if(app.scuola?.on)app.scuola.end(true)});await page.waitForTimeout(m.drive*1e3)
    if(E.SHOT){fs.mkdirSync(E.SHOT,{recursive:true});await page.screenshot({path:path.join(E.SHOT,`${kind}-${road}.png`)})}
    const cdp=await page.context().newCDPSession(page);await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});const heap=await cdp.send('Runtime.getHeapUsage')
    const r=await frame.evaluate(()=>{const app=window.app??window.__itch.app,game=window.game??app.game,M=window.__b,P=game.r.properties,seen=new Map(),note=(t,k)=>{if(!t?.isTexture)return;const x=P.get(t).__webglTexture;if(x&&!seen.get(x)?.trim())seen.set(x,((t.name||'')+' '+(k??'')).trim())}
      for(const [k,u] of Object.entries(game.u??{}))note(u?.value,k);game.scene?.traverse?.(o=>{for(const m of [o.material].flat())if(m){for(const [k,v] of Object.entries(m.uniforms??{}))note(v?.value,k);note(m.map,'map')}})
      const sum=a=>a.reduce((s,x)=>s+x.n,0),tex=[...M.tex].map(([x,o])=>({...o,name:seen.get(x)||o.by})),by=new Map(),had=new Set()
      // whose corners they are: the name of the mesh, or of what it hangs in
      const count=(a,k)=>{const c=a?.isInterleavedBufferAttribute?a.data:a;if(!c||had.has(c))return;had.add(c);by.set(k,(by.get(k)??0)+(c.count??0)*(c.itemSize??c.stride??1)*(c.array?.BYTES_PER_ELEMENT||4))}
      game.scene?.traverse?.(o=>{const g=o.geometry;if(!g?.attributes)return;let q=o;while(q&&!q.name)q=q.parent;const k=(q?.name||'no name').replace(/\d+/g,'#');for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor])count(a,k)})
      const A=globalThis.__arrivi,gl=game.r.getContext(),bare=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'').replace(/\s+/g,' ').length
      const texts=[...new Map(game.r.info.programs.map(p=>[gl.getShaderSource(p.fragmentShader)||'',p.name]))].sort((a,b)=>bare(b[0])-bare(a[0])).slice(0,24)
      return {pictures:sum(tex),corners:[...M.buf.values()].reduce((s,n)=>s+n,0),loading:M.high,texts,programs:M.programs,big:tex.sort((a,b)=>b.n-a.n).slice(0,24).map(o=>[o.n,o.w+'x'+o.h+(o.d>1?'x'+o.d:''),o.name]),
        files:[...by].sort((a,b)=>b[1]-a[1]).slice(0,24),left:A?.press?.left??[],bad:A?.press?.bad??'',
        // (the light game sows the far slopes itself, semina.js: none at all means that it could not read what it needs)
        bare:(()=>{const l=game.nature?.lontano;return !!l?.sow&&!!l.sown&&!l.root.count})(),wood:game.nature?.lontano?.root?.count??0,cliffs:game.nature?.lontano?.rupi?.reduce?.((s,t)=>s+t.n,0)??0}})
    const driver=await translated(r.texts.map(t=>t[0])),longest=(driver??[{length:NaN}]).map((t,i)=>[t.length,r.texts[i]?.[1]||'without a name',t]).sort((a,b)=>b[0]-a[0])
    if(E.TEXT&&driver){
      fs.mkdirSync(E.TEXT,{recursive:true})
      for(const [,k,t] of longest.slice(0,TOP)){
        const parts=[]
        for(const f of t.matchAll(/^[\w ]*\b(\w+)\([^;{}]*\)[^;{}]*\{/gm)){let i=f.index+f[0].length,deep=1;while(deep&&i<t.length){const c=t[i++];deep+=c==='{'?1:c==='}'?-1:0}parts.push([i-f.index,f[1]])}
        parts.sort((a,b)=>b[0]-a[0])
        fs.writeFileSync(path.join(E.TEXT,`${kind}-${road}-${k.replace(/\W+/g,'-')}.txt`),parts.map(([n,f])=>`${String(n).padStart(7)} ${f}`).join('\n')+'\n\n'+t)
      }
    }
    const has={pictures:mb(r.pictures),corners:mb(r.corners),arrays:mb(heap.backingStorageSize??0),loading:mb(r.loading),letters:longest[0][0],programs:r.programs},budget=APPARECCHI[kind].budget
    const over=[...Object.keys(names).filter(k=>has[k]>budget[k]),...r.bare?['wood']:[]];let text=`\n${kind} on ${road}${over.length?'':'   fits'}\n`
    for(const [k,n] of Object.entries(names))text+=`  ${n.padEnd(22)}${Math.round(has[k]).toString().padStart(8)} of ${String(budget[k]).padEnd(8)}${k==='letters'?'letters':k==='programs'?'':'MB'}${over.includes(k)?'   TOO MUCH':has[k]>budget[k]*.92?'   nearly full':''}\n`
    if(over.includes('pictures')||E.TOP)text+='  largest pictures (MB): '+r.big.slice(0,TOP).map(([n,s,k])=>`${mb(n).toFixed(1)} ${k} ${s}`).join(', ')+'\n'
    if(over.includes('corners')||E.TOP)text+='  most corners (MB): '+r.files.slice(0,TOP).map(([k,n])=>`${mb(n).toFixed(1)} ${k}`).join(', ')+'\n'
    if(over.includes('letters')||E.TOP)text+='  longest programs (letters): '+longest.slice(0,TOP).map(([n,k])=>n+' '+k).join(', ')+'\n'
    if(kind!=='pc')text+=`  trees on the far slopes ${r.wood}, ready for the rock faces ${r.cliffs}${r.bare?'   NONE AT ALL: semina.js could not read its picture':''}\n`
    if(r.left.length)text+='  not in blocks (what came out of the press was too far from the picture): '+r.left.join(', ')+'\n'
    if(r.bad){text+='  THE PRESS IS OUT OF ORDER: '+r.bad+'\n';over.push('press')}
    for(const l of lines){text+='  '+l+'\n';over.push('error')}
    console.log(text.trimEnd());return over.length
  }finally{await b.close().catch(()=>{})}
}
const free=await gpu('shared'),PORT=E.URL?0:await port(),jobs=(roads.length?roads:['ny73']).flatMap(r=>(kinds.length?kinds:Object.keys(machines)).map(k=>[k,r]));let bad=0
const work=async()=>{for(let j;j=jobs.shift();){const n=await weigh(...j,PORT).catch(e=>{console.log(`\n${j.join(' on ')}: FAILED ${String(e).slice(0,300)}`);return 1});if(n)bad++}} // (not bad+=await: three at a time forgot each other's)
await Promise.all([work(),work(),work()]);free();await (await reader)?.[0].close().catch(()=>{});console.log(bad?`\n${bad} of them do not fit.`:'\nEverything fits.');process.exit(bad?1:0)

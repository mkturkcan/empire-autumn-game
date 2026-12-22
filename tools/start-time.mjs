// How long does a player wait? From opening the page to the first frame of the title and to the car that answers the throttle, with the production build:
// once with an empty Chrome profile (no shader cache) and once more with the same profile.
// Usage: node tools/start-time.mjs [road ...]      (ny23a and whiteface without names; builds the game first if a source has changed, like the start file)
// Env: PLAIN=1 a browser as it comes, without the switches of the start file; STARTS=2; KEEP=<dir> goes on with this profile; KIND=alone (else beside other tools: its times are then longer than on a quiet machine), WIDTH/HEIGHT, SHOTS=<dir> pictures of the loading screen.
// Prints when each stage ended, what the time went into and how long the loading picture ever stood still.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {gpu} from './gpu.mjs'
const roads=process.argv.slice(2).length?process.argv.slice(2):['ny23a','whiteface'],PORT=4190,W=+(process.env.WIDTH||3840),H=+(process.env.HEIGHT||2160),SHOTS=process.env.SHOTS
const s=ms=>(ms/1000).toFixed(1),now=()=>new Date().toTimeString().slice(0,8)
// Length of the union of intervals: how long at least one of them was open.
const union=l=>{let sum=0,end=-1;for(const [a,b] of l.slice().sort((x,y)=>x[0]-y[0])){if(b<=end)continue;sum+=b-Math.max(a,end);end=b}return sum}
const times=()=>{let idle=0,all=0;for(const c of os.cpus())for(const [k,v] of Object.entries(c.times)){all+=v;if(k==='idle')idle+=v}return [idle,all]}
const init=()=>{
  const T=window.__t={marks:[],bar:[],gaps:[],late:[],workers:[],bitmaps:[],gl:{},links:0,ready:0,first:0}
  window.__stradaBootTrace=(k,...a)=>T.marks.push([performance.now(),k,...a.map(String)])
  let ready=false;Object.defineProperty(window,'ready',{get:()=>ready,set:v=>{ready=v;T.ready=performance.now()},configurable:true})
  // The picture stands still while the main thread is held: gaps between frames.
  let last=0;const raf=window.requestAnimationFrame.bind(window),beat=()=>{const t=performance.now();if(last&&!T.first&&t-last>120)T.gaps.push([last,t]);if(last&&T.first&&t-last>40)T.late.push([last,t]);last=t;raf(beat)};raf(beat)
  window.requestAnimationFrame=f=>raf(t=>{const r=f(t);if(T.ready&&!T.first)raf(()=>{T.first=performance.now()});return r})
  const watch=()=>{const l=document.getElementById('load'),m=document.getElementById('loadMessage');if(!l||!m)return setTimeout(watch,5)
    const note=()=>{const v=+l.style.getPropertyValue('--loaded')||0,x=m.textContent,b=T.bar.at(-1);if(!b||b[1]!==v||b[2]!==x)T.bar.push([performance.now(),v,x])};note();new MutationObserver(note).observe(l,{attributes:true,subtree:true,childList:true,characterData:true})};watch()
  const Wk=window.Worker;let nth=0;window.Worker=class extends Wk{constructor(u,...a){super(u,...a);const id=++nth,name=String(u).split('/').pop().split('?')[0].replace(/-[\w-]{8}\.js$/,'')+' '+id;let open=[];
    this.addEventListener('message',()=>{const t=open.shift();T.workers.push([name,t??performance.now(),performance.now()])});const p=this.postMessage.bind(this);this.postMessage=(...m)=>{open.push(performance.now());return p(...m)}}}
  const cib=window.createImageBitmap;window.createImageBitmap=async function(...a){const t=performance.now(),r=await cib.apply(this,a);T.bitmaps.push([t,performance.now()]);return r}
  const P=WebGL2RenderingContext.prototype
  for(const [k,kind] of Object.entries({texSubImage2D:'textures',texSubImage3D:'textures',texImage2D:'textures',compressedTexSubImage2D:'textures',compressedTexSubImage3D:'textures',generateMipmap:'textures',copyTexSubImage2D:'textures',copyTexSubImage3D:'textures',bufferData:'geometry',bufferSubData:'geometry',
    linkProgram:'programs',compileShader:'programs',shaderSource:'programs',getProgramParameter:'programs',getActiveUniform:'programs',getProgramInfoLog:'programs',getShaderInfoLog:'programs',getUniformLocation:'programs',readPixels:'read-back'})){const f=P[k];P[k]=function(...a){const t=performance.now(),x=f.apply(this,a);T.gl[kind]=(T.gl[kind]||0)+performance.now()-t;if(k==='linkProgram')T.links++;return x}}
}
async function run(road,dir,label){
  const t0=times(),ctx=await chromium.launchPersistentContext(dir,{channel:'chrome',headless:true,viewport:{width:W,height:H},deviceScaleFactor:1,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio',`--window-size=${W},${H}`,...process.env.PLAIN?[]:['--enable-features=ANGLEPerContextBlobCache,CDPScreenshotNewSurface,SkipListAccountsWithoutGaiaCookies','--gpu-program-cache-size-kb=131072','--gpu-disk-cache-size-kb=131072']]})
  try{
    const page=ctx.pages()[0]||await ctx.newPage(),errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)))
    await page.addInitScript(init)
    if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});const t=Date.now();(async()=>{for(const at of [.7,2,4,7,11,16,22,30]){await new Promise(r=>setTimeout(r,Math.max(0,at*1000-(Date.now()-t))));try{if(await page.evaluate('window.__t.first'))break;await page.screenshot({path:`${SHOTS}/${road}-${label}-${String(at).padStart(4,'0')}s.png`,timeout:4000})}catch{}}})()}
    // title=1: the opening titles as a visitor gets them; diagnostics: the page hands out its state.
    await page.goto(`http://127.0.0.1:${PORT}/?route=${road}&title=1&diagnostics`,{waitUntil:'commit'})
    await page.waitForFunction('window.__t&&window.__t.first',null,{timeout:420000,polling:100})
    await page.waitForTimeout(700)
    // Title, sprints, sprint page: Enter each time. Then the lights, and the throttle: when does the car move, and do the first seconds stutter?
    const key=await page.evaluate(()=>performance.now()),state=()=>page.evaluate(()=>({page:window.app.menu.page,count:window.app.state.countdown,v:window.app.state.vel}))
    for(let i=0;i<4&&(await state()).page;i++){await page.keyboard.press('Enter');await page.waitForTimeout(450)}
    const lights=await page.waitForFunction(()=>!window.app.menu.page&&!(window.app.state.countdown>0)&&performance.now(),null,{timeout:15000,polling:'raf'}).then(h=>h.jsonValue()).catch(()=>0)
    let moves=0;if(lights){await page.keyboard.down('KeyW');moves=await page.waitForFunction(()=>window.app.state.vel>.3&&performance.now(),null,{timeout:5000,polling:'raf'}).then(h=>h.jsonValue()).catch(()=>0);await page.waitForTimeout(4000);await page.keyboard.up('KeyW')}
    const end=await state()
    const r=await page.evaluate(()=>{const T=window.__t;return {...T,files:performance.getEntriesByType('resource').map(r=>[r.name.split('/').slice(3).join('/').split('?')[0],r.startTime,r.responseEnd,r.transferSize,r.encodedBodySize,r.initiatorType]),paint:performance.getEntriesByType('paint').map(p=>[p.name,p.startTime])}})
    const [i0,a0]=t0,[i1,a1]=times(),load=100*(1-(i1-i0)/(a1-a0)),m=k=>r.marks.find(x=>x[1]===k)?.[0],stage=x=>r.bar.find(b=>b[2]===x)?.[0]
    const links=new Map(),li=[];for(const [t,k,n] of r.marks){if(k==='queued')links.set(n,t);else if(k==='linked'&&links.has(n)){li.push([links.get(n),t,n]);links.delete(n)}}
    const up=r.marks.filter(x=>x[1]==='uploaded'),bytes=r.files.reduce((a,f)=>a+f[4],0),light=stage('Preparing the light')
    let still=0,at=0;for(let i=1;i<r.bar.length;i++){const d=r.bar[i][0]-r.bar[i-1][0];if(d>still){still=d;at=r.bar[i-1][0]}}
    const gap=r.gaps.map(([a,b])=>[b-a,a]).sort((a,b)=>b[0]-a[0])
    const at1=t=>{let v=0;for(const b of r.bar)if(b[0]<=t)v=b[1];return Math.round(v*100)}
    console.log(`\n=== ${now()} ${road}, ${label}: first frame of the title after ${s(r.first)} s (loading picture after ${s(r.paint[0]?.[1]??0)} s), the car moves ${moves?s(moves-lights)+' s after the lights ('+s(moves-key)+' s after the first Enter)':'NOT (page "'+end.page+'", countdown '+end.count+', speed '+end.v+')'}; processor ${load.toFixed(0)} % busy${errs.length?', page errors: '+errs.slice(0,3).join(' | '):''}`)
    console.log(`  stages: ${r.bar.filter((b,i)=>!i||r.bar[i-1][2]!==b[2]).map(b=>`${s(b[0])} s ${b[2]}`).join(' | ')} | ${s(m('ready to link')??0)} s programs start | ${s(li.length?Math.max(...li.map(l=>l[1])):0)} s last program | ${s(up.at(-1)?.[0]??0)} s last texture | ${s(m('warmed')??0)} s warmed | ${s(r.ready)} s ready`)
    console.log(`  files: ${r.files.length}, ${(bytes/1e6).toFixed(0)} MB, some file on its way during ${s(union(r.files.map(f=>[f[1],f[2]])))} s, last one in at ${s(Math.max(...r.files.map(f=>f[2]).filter(t=>t<r.first)))} s; slowest: ${r.files.filter(f=>f[1]<r.first).sort((a,b)=>(b[2]-b[1])-(a[2]-a[1])).slice(0,4).map(f=>`${f[0]} ${s(f[2]-f[1])} s ${(f[4]/1e6).toFixed(1)} MB`).join(', ')}`)
    const kinds=new Map();for(const [n,a,b] of r.workers){const k=n.replace(/ \d+$/,''),e=kinds.get(k)||[];e.push([a,b]);kinds.set(k,e)}
    console.log(`  workers: ${[...kinds].map(([k,l])=>`${k} ${l.length} jobs, busy ${s(union(l))} s, last at ${s(Math.max(...l.map(x=>x[1])))} s`).join('; ')}; pictures decoded beside the page ${r.bitmaps.length}, ${s(union(r.bitmaps))} s`)
    console.log(`  programs: ${li.length} (${r.links} links), some of them in the driver during ${s(union(li.map(l=>[l[0],l[1]])))} s, sum ${s(li.reduce((a,l)=>a+l[1]-l[0],0))} s; slowest: ${li.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])).slice(0,8).map(l=>`${l[2]} ${s(l[1]-l[0])} (${s(l[0])}-${s(l[1])})`).join(', ')}`)
    console.log(`  main thread in WebGL calls: ${Object.entries(r.gl).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${s(v)} s`).join(', ')}`)
    console.log(`  title and first seconds of the drive: ${r.late.length} frames above 40 ms, longest ${r.late.map(([a,b])=>[b-a,a]).sort((a,b)=>b[0]-a[0]).slice(0,6).map(([d,a])=>`${d.toFixed(0)} ms at +${s(a-r.first)}`).join(', ')||'-'}; after the first frame: ${r.marks.filter(x=>x[0]>r.first&&x[1]==='linked').length} programs, ${r.workers.filter(w=>w[2]>r.first).length} pictures from the workers`)
    console.log(`  loading picture: number stands still for at most ${s(still)} s (from ${s(at)} s); frames missing: ${gap.length} gaps over .12 s, sum ${s(gap.reduce((a,g)=>a+g[0],0))} s, longest ${gap.slice(0,5).map(g=>`${s(g[0])} s at ${s(g[1])}`).join(', ')||'-'}\n  percent by second: ${Array.from({length:Math.ceil(r.first/1000)},(_,i)=>at1(i*1000)).join(' ')}`)
    return {road,label,first:r.first,moves:moves?moves-key:NaN,load}
  }finally{await ctx.close().catch(()=>{})}
}
const up=async()=>{try{return (await fetch(`http://127.0.0.1:${PORT}/`,{signal:AbortSignal.timeout(1500)})).ok}catch{return false}}
let server=null
if(!await up()){server=spawn(process.execPath,['tools/start.mjs'],{stdio:'ignore',windowsHide:true,env:{...process.env,PORT:String(PORT),OPEN:'0',CHECK:''}});for(let i=0;i<240&&!await up();i++)await new Promise(r=>setTimeout(r,250))}
process.on('exit',()=>server?.kill())
const table=[]
for(const road of roads){
  const free=await gpu(process.env.KIND==='alone'?'alone':'shared',25*60e3,+(process.env.FROM||Date.now())),dir=process.env.KEEP||fs.mkdtempSync(path.join(os.tmpdir(),'empire-start-'))
  const guard=setTimeout(()=>{console.log(road+': stopped after 170 s');process.exit(3)},170e3)
  try{for(const label of [process.env.KEEP?'kept profile':'empty profile','second start','third start'].slice(0,+(process.env.STARTS||2)))table.push(await run(road,dir,label))}catch(e){console.log(`${now()} ${road}: ${String(e).slice(0,300)}`)}
  clearTimeout(guard);free();if(!process.env.KEEP)fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300})
}
console.log('\n| road | profile | first frame of the title | car answers after | processor busy |\n|---|---|---|---|---|\n'+table.map(r=>`| ${r.road} | ${r.label} | ${s(r.first)} s | +${s(r.moves)} s | ${r.load.toFixed(0)} % |`).join('\n'))
process.exit(0)

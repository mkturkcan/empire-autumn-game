// What does the player see? The page as a browser on a 60 Hz screen runs it: frames paced by the screen, no read-back, no timer queries. Every other timing tool
// lets the frames run free, so its queue on the card is always full and calls that wait for the card look worse there than in play.
// Usage: node tools/drive-60.mjs <road[@metres]> [weather[,weather]] ...        (weather 3 dry, 1 after rain, 2 rain, 4 snow)
// Env: KIND=shared measures beside other tools, without waiting for a turn alone (then compare ways, not milliseconds). SECS (12) per weather, SCALE (1), FREE=1 without the 60 Hz (as in the timing tools), TRY=no|first|late compares ways to fetch the grass counts.
//      SWAP=src/prato.js=temp/x/prato.js,src/… puts trial files (their imports written as '/src/…') in place of the live ones; TRY=no fetches nothing.
// Printed: frames shown on time, late frames (one or more refreshes missed), the longest, and every call that held up the main thread for more than .25 ms, by source line.
import {install,names,q,W,H} from './frame-spikes.mjs'
import {gpu,port,chrome} from './gpu.mjs'
import {pace} from './frame-costs.mjs'
const [place='ny23a@3000',wx='2,4']=process.argv.slice(2),[road,metres]=place.split('@'),spots={ny23a:3000,whiteface:6500,ny86:5750,ny9n:4800,ny73:2113,ny218:2729},d=+(metres||spots[road]),SECS=+(process.env.SECS||12),WX=wx.split(',').map(Number),TRY=(process.env.TRY||'').split(',')
let free=await gpu('shared',25*60e3,+(process.env.FROM||Date.now())) // FROM: the place in the line of a job of mine that this one replaces
const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio',...(process.env.FREE?['--disable-gpu-vsync','--disable-frame-rate-limit']:[]),`--window-size=${W},${H}`]})
let guard
const end=async c=>{clearTimeout(guard);await browser.close().catch(()=>{});free();process.exit(c)}
try{
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1}),errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))})
  const PORT=await port()
  for(const s of (process.env.SWAP||'').split(',').filter(Boolean)){const [a,b]=s.split('=');await page.route(u=>u.pathname==='/'+a,async r=>r.fulfill({contentType:'text/javascript',body:await (await fetch(`http://localhost:${PORT}/${b}`)).text()}))}
  const t=Date.now();await page.goto(`http://localhost:${PORT}/?route=${road}`);await page.waitForFunction('window.app&&window.app.ready',null,{timeout:90000})
  console.log(`${road} d${d}, loaded in ${((Date.now()-t)/1000).toFixed(1)} s${errs.length?', errors: '+[...new Set(errs)].slice(0,3).join(' | '):', no page errors'}`)
  await page.evaluate(install,+(process.env.SCALE||1));await page.evaluate(()=>{window.__s.free=true})
  await page.mouse.click(W/2,H/2);for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(300)}
  for(const w of WX){await page.evaluate(([d,w])=>window.__s.go(d,w,'afternoon'),[d,w]);await page.waitForTimeout(1200)}
  await page.evaluate(()=>{const raf=window.requestAnimationFrame,held=[];window.requestAnimationFrame=f=>{held.push(f);return 0};window.__resume=()=>{window.requestAnimationFrame=raf;for(const f of held.splice(0))raf.call(window,f)}})
  if(process.env.KIND!=='shared'){const slot=free;free=await gpu('alone',30*60e3);slot()}guard=setTimeout(()=>{console.log('stopped: the time is up');end(3)},process.env.KIND==='shared'?100e3:45e3)
  await page.evaluate(()=>window.__resume())
  for(const w of WX)for(const way of TRY){
    await page.evaluate(([d,w,way])=>{
      // no: nothing is fetched, the last counts stay. first: as the very first call of a frame. late: first, and three frames after the card has reported.
      const e=window.game.erba,S=e&&Object.getPrototypeOf(e.near);if(e&&way){S.__hear??=S.hear;e.__hear??=e.hear
        if(way==='no'){e.hear=()=>{};e.early=false;S.hear=S.__hear}
        else{e.hear=e.__hear??function(gl){this.near.hear(gl);this.far.hear(gl);this.early=true};S.hear=way==='late'?function(gl){if(!this.fence){this.w=0;return}if(this.w||gl.clientWaitSync(this.fence,0,0)!==gl.TIMEOUT_EXPIRED){if((this.w=(this.w||0)+1)>3){this.w=0;S.__hear.call(this,gl)}}}:S.__hear}}
      window.__s.go(d,w,'afternoon')},[d,w,way]);await page.waitForTimeout(1500)
    const r=await page.evaluate(()=>1).then(()=>pace(page,SECS*1000)),miss=r.dts?.filter(x=>x>25)??[]
    const f1=x=>x.toFixed(1),reads=r.waits.filter(([k])=>/getBufferSubData/.test(k))
    console.log(`${road} d${d} ${names[w]}${way?' ('+way+')':''}: ${r.frames} frames, median ${f1(r.ms)} ms, slowest 1 % ${f1(r.low)}, longest ${f1(r.longest)}, draw() ${f1(r.draw)}${r.dts?`, ${miss.length} frames late (${(100*miss.length/r.frames).toFixed(1)} %)`:''}
    read-backs: ${reads.map(([k,[s,n,m]])=>`${k} ${f1(s)} ms in ${n} (longest ${f1(m)})`).join(', ')||'none above .25 ms'}
    other waits: ${r.waits.filter(([k])=>!/getBufferSubData/.test(k)).slice(0,8).map(([k,[s,n,m]])=>`${k} ${f1(s)} ms in ${n} (longest ${f1(m)})`).join(', ')||'none'}
    longest frames: ${r.slow.map(f=>`${f1(f.dt)}=draw ${f1(f.draw)} [${f.ev.join(' ')||'-'}]${f.waits.length?' waits '+f.waits.sort((a,b)=>b[1]-a[1]).slice(0,2).map(([n,e,o])=>`${o} ${n} ${f1(e)}`).join(' + '):''}`).join(', ')}`)
  }
}catch(e){console.log(String(e).slice(0,300));await end(1)}
await end(0)

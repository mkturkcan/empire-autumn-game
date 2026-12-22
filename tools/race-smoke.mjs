// Loads the real game (no ?test=1) and reports what goes wrong there: load
// failures, console errors, a race that does not end. One page at a time,
// 640x360 on the Low profile, and a GPU turn of its own for every road.
//   node tools/race-smoke.mjs [road...]     LOAD=1 only loads and drives off
//   BROWSER=1 node tools/race-check.mjs     as part of the full pass
import {chromium} from 'playwright'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {gpu,port} from './gpu.mjs'
const noise=/X3595|X3577|X4122|X4000|GPU stall|ReadPixels|GL Driver Message|favicon/
export async function smoke(roads,{race=!process.env.LOAD,log=()=>{}}={}){
  const PORT=await port(),bad=[]
  const open=()=>chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const one=async road=>{
    const free=await gpu('shared'),browser=await open()
    const ctx=await browser.newContext({viewport:{width:640,height:360}}),page=await ctx.newPage(),seen=new Set(),t0=Date.now()
    const issue=t=>{t=t.replace(/\s+/g,' ').slice(0,260);if(!noise.test(t)&&!seen.has(t)){seen.add(t);bad.push(road+': '+t)}}
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/THREE|WebGL|GL_|shader/i.test(m.text()))issue(m.text())})
    page.on('pageerror',e=>issue('page error: '+(e.stack||e)))
    page.on('response',r=>{if(r.status()>=400&&!/public\/scan|\/scan\//.test(r.url()))issue('HTTP '+r.status()+' '+r.url())})
    // Low profile from the first frame on.
    await page.addInitScript(()=>{try{localStorage.setItem('empire-autumn-1',JSON.stringify({quality:1,muted:true}))}catch{}})
    try{
      await page.goto(`http://localhost:${PORT}/?diagnostics=1&route=${road}`,{waitUntil:'commit'})
      await page.waitForFunction(()=>window.ready||document.getElementById('load')?.className==='error',null,{timeout:420000,polling:200})
      const failed=await page.evaluate(()=>window.ready?'':document.getElementById('loadMessage').textContent)
      if(failed)throw Error('does not load: '+failed)
      log(road,'ready after',((Date.now()-t0)/1000).toFixed(1)+' s')
      if(race){
        const r=await page.evaluate(async()=>{
          const {racer,racerFor}=await import('/tools/racer.js'),a=window.app,d=racer({polite:true,...racerFor('Dry')})
          a.startCourse(0,'race')
          a.robot=s=>s.countdown>0?{throttle:.6,brake:0,turn:0,hand:0}:d.controls(s,1/120);a.warp=8
          const t0=performance.now()
          while(a.menu.page!=='finish'&&performance.now()-t0<45000)await new Promise(r=>setTimeout(r,60))
          a.robot=null;a.warp=1
          return {page:a.menu.page,time:a.state.timing,place:a.state.race?.place,d:a.state.d,gates:a.state.gateTimes}
        })
        if(r.page!=='finish')issue('race did not end, car at '+Math.round(r.d)+' m')
        log(road,'race',r.time.toFixed(1)+' s, place '+r.place+', gates '+r.gates.map(t=>t.toFixed(1)).join(' '))
      }
      await page.waitForTimeout(400)
    }catch(e){issue(String(e.message||e))}
    finally{await browser.close().catch(()=>{});free()}
  }
  // One page at a time: each holds some gigabytes.
  for(const road of roads)await one(road)
  return bad
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const names=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],roads=process.argv.slice(2).length?process.argv.slice(2):names,t0=Date.now()
  const bad=await smoke(roads,{log:console.log})
  console.log(bad.length?'ISSUES\n  '+bad.join('\n  '):'no console errors on '+roads.join(', '),((Date.now()-t0)/1000).toFixed(0)+' s')
}

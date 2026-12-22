// End-to-end sprint check in real Chrome with the GPU: opens the game,
// starts each sprint from the menu code path, lets tools/racer.js drive
// through the real frame loop (countdown, physics, AI, HUD, finish) and
// prints the finishing time, place and medal.
// Usage: node tools/autodrive.mjs [courses=0,3,8,11] [modes=race,trial] [weathers=3,2,4]
// It starts its own Vite server without HMR or file watching (first free port from 5190),
// so edits by other tools cannot reload the page mid-run. PORT=<n> uses an
// already running server instead.
// Env: ROUTE=<id> drives a real road (default strada, the fictional road) (course -1 is the whole road), DIFF=0|1 (Club/Pro, default 0), WIDTH/HEIGHT (1280x720), SHOTS (dir for a mid-run and a
// results still per run), CAR=<lineup id> drives that car, REPEAT=1 runs each trial twice to check PB ghost playback.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {createServer} from 'vite'

const list=(v,d)=>(v??d).split(',').filter(Boolean)
const courses=list(process.argv[2],'0,3,8,11').map(Number)
const modes=list(process.argv[3],'race,trial')
const weathers=list(process.argv[4],'3,2,4').map(Number)
const shots=process.env.SHOTS
if(shots)await mkdir(shots,{recursive:true})
let server=null
let port=process.env.PORT
if(!process.env.PORT){
  server=await createServer({root:new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),
    logLevel:'error',server:{port:5190,strictPort:false,host:'127.0.0.1',hmr:false,watch:null}})
  await server.listen()
  port=server.httpServer.address().port
}
const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']})
let page
async function open(){
  page=await browser.newPage({viewport:{width:Number(process.env.WIDTH||1280),height:Number(process.env.HEIGHT||720)}})
  page.on('pageerror',e=>console.log('  page error:',String(e).slice(0,200)))
  await page.goto(`http://127.0.0.1:${port}/`+'?route='+(process.env.ROUTE||'strada'))
  await page.waitForFunction(()=>window.app?.ready,null,{timeout:420000})
  await page.evaluate(async()=>{
    const {racer}=await import('/tools/racer.js')
    const {weatherNames}=await import('/src/climate.js')
    const {roadPoint}=await import('/src/route.js')
    window.autodrive={racer,weatherNames}
    // Anomaly monitor: frame hitches, NaN, car height off the road, rivals
    // stalled after the start, contacts in the first seconds.
    const A=window.autodrive
    A.resetMonitor=()=>{A.mon={maxDt:0,hitches:0,nan:0,high:0,low:0,stalled:{},early:0,earlyList:[],impacts:0,last:performance.now()}}
    A.resetMonitor()
    const s0=window.app.state,emit=s0.event
    s0.event=(k,d)=>{if(k==='impact'||k==='crash'||k==='contact'){A.mon.impacts++;if(s0.started&&s0.runTime<6){A.mon.early++;A.mon.earlyList.push((d?.traffic?'car':'rail')+' '+(d?.deltaV??0).toFixed(1)+'m/s@'+s0.runTime.toFixed(1)+'s')}}return emit.call(s0,k,d)}
    const p=new (window.game.car.position.constructor)()
    const tick=now=>{
      const m=A.mon,s=window.app.state,dt=now-m.last;m.last=now
      if(s.started&&!s.finished&&!window.app.menu.page){
        m.maxDt=Math.max(m.maxDt,dt);if(dt>1000)m.hitches++
        const bad=[s.d,s.l,s.kmh].some(v=>!Number.isFinite(v))||s.traffic.some(t=>![t.d,t.l,t.speed].every(Number.isFinite))
        if(bad)m.nan++
        const car=window.game.car
        if(car){car.getWorldPosition(p);const y=roadPoint(s.d,s.l).y,h=p.y-y;if(h>3)m.high=Math.max(m.high,h);if(h<-2)m.low=Math.min(m.low,h)}
        if(s.race&&s.runTime>4)for(const t of s.traffic)if(t.grid!=null||s.race.order.some(o=>o.car===t)){
          const k=t.name??t.id;if(t.speed<2&&!(t.finished||s.race.order.find(o=>o.car===t)?.finishTime!=null))m.stalled[k]=(m.stalled[k]||0)+dt/1000
        }
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    const input=window.app.input,read=input.read.bind(input)
    input.read=()=>{
      const v=read(),d=window.autodrive.driver,s=window.app.state
      if(d&&!s.finished&&!window.app.menu.page){
        if(s.countdown>0)v.throttle=.6
        else Object.assign(v,d.controls(s,1/60))
      }
      return v
    }
  })
}
async function run(course,mode,weather,label){
  await page.evaluate(async({course,mode,weather,car,diff})=>{
    const {app}=window,name=window.autodrive.weatherNames[weather]
    if(car!=null&&app.state.carId!==car)await app.select(car)
    app.prefs.weather=weather
    app.prefs.difficulty=diff
    app.applyPrefs()
    window.autodrive.resetMonitor()
    const snow=name==='Snow',wet=name==='Rain'
    window.autodrive.driver=window.autodrive.racer(snow?{grip:5.5,decel:4}:wet?{grip:8.6,decel:7.5}:{})
    app.startCourse(course,mode)
  },{course,mode,weather,diff:Number(process.env.DIFF||0),car:process.env.CAR!=null?Number(process.env.CAR):null})
  const t0=Date.now()
  if(shots){
    await page.waitForTimeout(25000)
    await page.screenshot({path:`${shots}/${label}-mid.png`})
  }
  await page.waitForFunction(()=>window.app.state.finished&&window.app.menu.page==='finish',null,{timeout:400000,polling:250})
  await page.waitForTimeout(600)
  if(shots)await page.screenshot({path:`${shots}/${label}-result.png`})
  return page.evaluate(()=>{
    const {app}=window,s=app.state,r=app.result
    return {time:s.timing,penalty:s.penalty,place:s.race?.place,medal:r?.medal,targets:r?.targets,
      field:s.race?.order.map(o=>(o.player?'YOU':o.car.name)+' '+(o.finishTime!=null?o.finishTime.toFixed(1):Math.round(s.finishLine-o.d)+'m')),
      wrecks:s.traffic.filter(t=>t.repairs>0||t.wrecked).length,rival:s.rival?.label??null,
      ghostSeen:window.autodrive.ghostSeen,mon:window.autodrive.mon}
  }).then(x=>({...x,wall:(Date.now()-t0)/1000}))
}
await open()
const names=await page.evaluate(async()=>{const {sprints}=await import('/src/route.js');return sprints.map(c=>c.name)})
const medals=['-','Bronze','Silver','Gold']
for(const weather of weathers)for(const course of courses)for(const mode of modes){
  const tag=`${course+1}-${mode}-w${weather}`
  for(let attempt=0;attempt<3;attempt++){
    try{
      const r=await run(course,mode,weather,tag)
      console.log(`${(names[course]??"Whole road").padEnd(17)} ${mode.padEnd(5)} w${weather}  ${r.time.toFixed(2)} s  +${r.penalty}  `+
        (r.place?`P${r.place}/6 `:'')+`${medals[r.medal||0]}  targets ${r.targets?.join('/')}`+(r.field?'\n    '+r.field.join(' | ')+`  (rivals repaired: ${r.wrecks})`:'')+
        `\n    monitor: maxDt ${r.mon.maxDt.toFixed(0)} ms, hitches>1s ${r.mon.hitches}, NaN ${r.mon.nan}, high ${r.mon.high.toFixed(1)} m, low ${r.mon.low.toFixed(1)} m, impacts ${r.mon.impacts} (early ${r.mon.early}${r.mon.earlyList.length?': '+r.mon.earlyList.join(', '):''}), stalled ${Object.entries(r.mon.stalled).filter(([,v])=>v>3).map(([k,v])=>k+' '+v.toFixed(0)+'s').join(', ')||'none'}`)
      if(mode==='trial'&&process.env.REPEAT){
        await page.evaluate(()=>{window.autodrive.ghostSeen=null;const t=setInterval(()=>{const s=window.app.state;if(s.started&&s.rival){window.autodrive.ghostSeen=s.rival.label;clearInterval(t)}},200)})
        const again=await run(course,mode,weather,tag+'-again')
        console.log(`    second run ${again.time.toFixed(2)} s, rival shown: ${again.ghostSeen}`)
      }
      break
    }catch(e){
      console.log('  retry',tag,String(e).split('\n')[0])
      await page.close().catch(()=>{})
      await open()
    }
  }
}
await browser.close()
await server?.close()

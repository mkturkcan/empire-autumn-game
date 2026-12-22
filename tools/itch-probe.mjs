// What does each road really load? Drives the running game through every weather, hour, car, view, menu page and
// along the whole road, and writes down which files of public/ it asks for, and in which stage first.
//   node tools/itch-probe.mjs [road ...]            -> temp/itch/requests.json (one entry per road and preset)
//   PRESETS=1,6  (indices of src/fidelity.js: 1 Low, 6 Cinematic)
//   QUICK=1      only start, cars and menu: weathers, hours, views and the way along the road have never asked for another file so far
// tools/itch-pack.mjs takes this list to decide what goes into the package, so a file that somebody starts to use
// is in it as soon as this has run again.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
const all=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],roads=process.argv.slice(2).length?process.argv.slice(2):all
const presets=(process.env.PRESETS||'6,1').split(',').map(Number),dir=path.resolve(import.meta.dirname,'../temp/itch'),file=path.join(dir,'requests.json')
fs.mkdirSync(dir,{recursive:true})
const root=path.resolve(import.meta.dirname,'../public')
const free=await gpu('shared'),PORT=await port()
const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
const quick=process.env.QUICK==='1';let failed=0
try{
  for(const road of roads)for(const preset of presets)for(let again=0;again<2;again++)try{
    const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1}),seen={},missing=[],errors=[]
    let stage='start'
    page.on('response',r=>{
      const u=new URL(r.url());if(u.protocol==='blob:'||u.protocol==='data:')return
      const name=decodeURIComponent(u.pathname).replace(/^\//,''),there=path.join(root,name)
      if(!name||/^(src|node_modules|@)/.test(name))return
      if(r.status()>=400||!fs.existsSync(there)){missing.push(name+' '+r.status()+' '+stage);return}
      seen[name]??=[stage,fs.statSync(there).size]
    })
    page.on('pageerror',e=>errors.push(String(e).slice(0,300)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    await page.addInitScript(q=>{window.__sviluppato=[];if(!localStorage.getItem('empire-autumn-1'))localStorage.setItem('empire-autumn-1',JSON.stringify({quality:q,muted:true}))},preset)
    const t0=Date.now()
    await page.goto(`http://localhost:${PORT}/?route=${road}&diagnostics=1&title=1`)
    await page.waitForFunction('window.app?.ready===true',null,{timeout:420000})
    const loaded=(Date.now()-t0)/1e3
    const step=async(name,code,wait=900)=>{stage=name;await page.evaluate(code).catch(e=>errors.push(name+': '+String(e).slice(0,200)));await page.waitForTimeout(wait)}
    await step('title','0',1500)
    await step('drive','app.sigla.end?.();app.menu.close();app.restart(0,"free")',1200)
    if(!quick)for(let w=0;w<5;w++)await step('weather '+w,`app.prefs.weather=${w};app.applyPrefs()`)
    if(!quick)for(let s=0;s<3;s++)await step('sky '+s,`app.prefs.sky=${s};app.applyPrefs()`,500)
    if(!quick)for(let c=0;c<5;c++)await step('camera '+c,`app.prefs.camera=${c};app.applyPrefs()`,500)
    for(let c=1;c<6;c++)await step('car '+c,`app.select(${c})`,900)
    await step('car 0','app.select(0)',500)
    const {length,LENGTH}=JSON.parse(fs.readFileSync(path.join(root,'real',road+'.json'),'utf8')),metres=LENGTH??length??12000
    for(let d=0;d<(quick?1:metres);d+=700)await step('road',`app.state.reset(${d});app.game.force=true;app.invalidate()`,260)
    for(const p of ['pause','settings','garage','photo','trial','race','road','title','help','credits'])await step('menu '+p,`app.menu.show('${p}')`,350)
    const uses=[...new Set(await page.evaluate('window.__sviluppato.map(x=>x[0]+" "+new URL(x[1]).pathname.slice(1)+" "+x[2])').catch(()=>[]))].sort()
    const have=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
    have[road+'@'+preset]={when:new Date().toISOString(),loaded,seen,uses,missing,errors:[...new Set(errors)]}
    fs.writeFileSync(file,JSON.stringify(have,null,1))
    const list=Object.values(seen),mb=f=>(list.filter(f).reduce((a,x)=>a+x[1],0)/1e6).toFixed(1)
    console.log(road,'preset',preset,'ready after',loaded.toFixed(1),'s ·',list.length,'files',mb(()=>true),'MB, of it at start',mb(x=>x[0]==='start'),'MB · missing',missing.length,'· errors',errors.length)
    if(missing.length)console.log('  missing:',[...new Set(missing)].slice(0,12).join(' | '))
    if(errors.length)console.log('  errors:',[...new Set(errors)].slice(0,5).join(' | '))
    await page.close()
    await free.yield()
    break
  }catch(e){
    // Somebody may be in the middle of a change: once more, then the next road.
    console.log(road,'preset',preset,'FAILED',String(e).split('\n')[0]);if(again)failed++
    for(const c of browser.contexts())for(const p of c.pages())await p.close().catch(()=>{})
    await free.yield()
  }
}finally{await browser.close();free()}
if(failed)process.exitCode=1

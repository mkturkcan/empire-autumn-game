// The table everybody is measured by: six roads, four weathers, native 4K on the best preset. Median frame, slowest 1 % of frames, GPU time, memory, loading time.
// Usage: node tools/road-table.mjs <label> [road[@metres] ...]        (all six without names, and the rock walls at ny218 d3040)
// Env: SCALE (1, native), SECS recorded per weather (5), D=<metres> another spot, WX=2,4,3,1, KIND=shared (draws and memory only, its times are not clean),
// COSTS=2,4 weathers for the list of what costs most (tools/frame-costs.mjs), taken inside the same turn while there is time left; WANT=<regex> meshes to list by name.
// One page at a time. It opens beside other tools, stands still until the GPU is free, then drives with the GPU alone for about 30 s (stopped after 45).
// FINAL=1 is the table of the README: everything in one turn of about five minutes, for a break in which no other tool runs. SECS, WX and roads as above.
// Rows are added to temp/speed/table-<label>.log, and as numbers to table-<label>.json. Every frame ends with a read-back, so its length is CPU + GPU:
// in play the two overlap and frames are shorter than here.
import fs from 'node:fs'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
import {install,record,names,others,q,W,H} from './frame-spikes.mjs'
import {gpu,port,chrome} from './gpu.mjs'
import {card,processor,pace,cardText,processorText,paceText} from './frame-costs.mjs'
const FINAL=!!process.env.FINAL,titles={ny23a:'NY-23A Kaaterskill Clove',whiteface:'Whiteface Memorial Highway',ny86:'NY-86 Wilmington Notch',ny9n:'NY-9N Lake Shore Drive',ny73:'NY-73 Cascade Lakes',ny218:'NY-218 Storm King Highway'}
const [label=FINAL?'final':'now',...list]=process.argv.slice(2),spots={ny23a:3000,whiteface:6500,ny86:5750,ny9n:4800,ny73:2113,ny218:2729},roads=list.length?list:[...Object.keys(spots),...FINAL?[]:['ny218@3040']]
const SCALE=+(process.env.SCALE||1),SECS=+(process.env.SECS||5),WX=(process.env.WX||'2,4,3,1').split(',').map(Number),LIMIT=45,shared=process.env.KIND==='shared'
fs.mkdirSync('temp/speed',{recursive:true})
const COSTS=(process.env.COSTS??(FINAL?'':'2,4')).split(',').filter(Boolean).map(Number),WANT=new RegExp(process.env.WANT||'Tree line|Lontano|(Oak|Maple|Birch|Beech|Aspen|Fir|Hemlock|Spruce|Pine)','i')
const log=`temp/speed/table-${label}.log`,json=`temp/speed/table-${label}.json`,say=s=>{console.log(s);fs.appendFileSync(log,s+'\n')},now=()=>new Date().toTimeString().slice(0,8)
const hot=/farShadow|shadow|populate|grove|capture|stream|basin|survey|link|tex|GC/
// What a refresh adds to its frame against the median frame without one: count, GPU ms, frame ms.
const events=F=>{const calm=F.filter(f=>!f.ev.some(e=>hot.test(e))),b=calm.length>8?calm:F,g=q(b.map(f=>f.gpu),.5),l=q(b.map(f=>f.len),.5),by=new Map()
  for(const f of F)for(const e of new Set(f.ev.map(e=>e.replace(/ .*|×.*/,'')))){const a=by.get(e)||[];a.push(f);by.set(e,a)}
  return [...by].filter(([,v])=>v.length<F.length*.8).sort((a,b)=>b[1].length-a[1].length).slice(0,10).map(([k,v])=>`${k} ${v.length}: ${(q(v.map(f=>f.gpu),.5)-g).toFixed(1)}/${(q(v.map(f=>f.len),.5)-l).toFixed(1)}`).join(', ')}
// Private memory of all processes of this browser, and its video memory, in GB.
async function memory(browser){
  const own=browser.processes(),ids=own.map(p=>p.id),kind=new Map(own.map(p=>[p.id,p.type])),m={all:0,GPU:0,renderer:0,browser:0,video:0}
  const out=execFileSync('powershell',['-NoProfile','-Command',`Get-Process -Id ${ids.join()} -ErrorAction SilentlyContinue | % { "$($_.Id) $($_.PrivateMemorySize64)" }; try{(Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage' -ErrorAction Stop).CounterSamples | ? {$_.CookedValue -gt 1e6} | % { "gpu $($_.Path) $($_.CookedValue)" }}catch{};exit 0`],{windowsHide:true}).toString()
  for(const l of out.split(/\r?\n/)){let x=l.match(/^(\d+) (\d+)$/);if(x){const v=+x[2]/2**30,k=kind.get(+x[1]);m.all+=v;if(k in m)m[k]+=v}
    x=l.match(/pid_(\d+)_.* (\d+)/i);if(x&&ids.includes(+x[1]))m.video+=+x[2]/2**30}
  return m
}
// How busy is the processor, in %? Our own page needs about 10 to 15 of its 32 threads' time; other programs take the rest,
// and then our slow frames are theirs (17:17: rain 38 instead of 65 fps). Such a row is driven once more, the quieter one counts.
const times=()=>{let idle=0,all=0;for(const c of os.cpus())for(const [k,v] of Object.entries(c.times)){all+=v;if(k==='idle')idle+=v}return [idle,all]}
const busy=a=>{const b=times();return 100*(1-(b[0]-a[0])/Math.max(1,b[1]-a[1]))}
const table=[]
// The slot is kept from one road to the next; only for the timing it is exchanged for a turn alone. While a page waits for that turn it draws nothing.
// The table starts in the line of the timings: a first turn of no length, exchanged at once for the slot in which the first page loads.
let free=shared?await gpu('shared',25*60e3,+(process.env.FROM||Date.now())):await gpu('alone',FINAL?60*60e3:30*60e3)
const began=Date.now()
if(!shared&&!FINAL)await free.share()
for(const place of roads){
  const [road,metres]=place.split('@')
  let browser,guard,cdp=null
  const errs=[],d=+(process.env.D||metres||spots[road]),end=async()=>{clearTimeout(guard);await browser?.close().catch(()=>{})}
  try{
    browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit','--enable-precise-memory-info','--js-flags=--expose-gc',`--window-size=${W},${H}`]})
    const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
    let broken=null
    // Before the page is ready any error of its own usually means that it never will be (a file was just being edited).
    page.on('pageerror',e=>{errs.push(String(e).slice(0,160));broken?.(Error('the page does not load: '+errs.at(-1)))})
    page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))})
    const t=Date.now(),at=now()
    await page.goto(`http://localhost:${await port()}/?route=${road}`)
    await Promise.race([page.waitForFunction('window.app&&window.app.ready',null,{timeout:90000}),new Promise((_,no)=>{broken=no})]);broken=null
    const loaded=(Date.now()-t)/1000
    await page.evaluate(install,SCALE)
    await page.mouse.click(W/2,H/2);for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(300)}
    // Drive there once in every weather, so that nothing is seen for the first time while it is timed.
    for(const w of WX){await page.evaluate(([d,w])=>window.__s.go(d,w,'afternoon'),[d,w]);await page.waitForTimeout(900)}
    if(FINAL)guard=setTimeout(async()=>{say(`${road}: stopped after 100 s`);await end()},100e3)
    else if(!shared){
      await page.evaluate(()=>{const raf=window.requestAnimationFrame,held=[];window.requestAnimationFrame=f=>{held.push(f);return 0};window.__resume=()=>{window.requestAnimationFrame=raf;for(const f of held.splice(0))raf.call(window,f)}})
      free=await gpu('alone',30*60e3)
      guard=setTimeout(async()=>{say(`${road}: stopped, ${LIMIT} s with the GPU alone are over`);await end();await free.share()},LIMIT*1000)
      await page.evaluate(()=>window.__resume())
    }
    say(`\n# ${now()} ${road} d${d} ×${SCALE}, page loaded at ${at} in ${loaded.toFixed(1)} s${errs.length?', errors: '+[...new Set(errs)].slice(0,3).join(' | '):', no page errors'}`)
    const since=Date.now()
    for(const w of WX){
      const was=others();let t=times(),F=await record(page,{d,w,settle:1.2,secs:SECS}),load=busy(t)
      const left=()=>LIMIT-4-(Date.now()-since)/1000-(WX.length-1-WX.indexOf(w))*(SECS+1.6)
      if(load>30&&!shared&&(Date.now()-since)/1000+(WX.length-WX.indexOf(w))*(SECS+1.4)<LIMIT-4){
        t=times();const again=await record(page,{d,w,settle:.6,secs:SECS}),l=busy(t)
        say(`    (processor ${load.toFixed(0)} % busy, slowest 1 % ${q(F.map(f=>f.len),.99).toFixed(1)} ms; driven again at ${l.toFixed(0)} %)`)
        if(l<load){F=again;load=l}
      }
      const per=new Map(),dirty=shared||was.length||others().length
      for(const f of F)for(const [k,v] of Object.entries(f.seg)){const p=per.get(k)||[];p.push(v);per.set(k,p)}
      const len=F.map(f=>f.len),g=F.map(f=>f.gpu),cpu=F.map(f=>f.sub),pass=[...per].map(([k,v])=>[k,v.reduce((a,b)=>a+b,0)/F.length]).sort((a,b)=>b[1]-a[1]),slow=F.slice().sort((a,b)=>b.len-a.len).slice(0,6)
      const row={road,d,weather:names[w],clean:!dirty,load:Math.round(load),frames:F.length,ms:q(len,.5),low:q(len,.99),gpu:q(g,.5),gpu99:q(g,.99),cpu:q(cpu,.5),cpu99:q(cpu,.99),draws:F.at(-1)?.calls,at:now(),loaded}
      table.push(row)
      say(`${road} ${names[w].padEnd(10)}${dirty?' NOT CLEAN':''} ${F.length} frames | median ${row.ms.toFixed(1)} ms ${(1000/row.ms).toFixed(0)} fps | slowest 1 % ${row.low.toFixed(1)} ms ${(1000/row.low).toFixed(0)} fps, worst ${q(len,1).toFixed(1)} | GPU ${row.gpu.toFixed(1)} / ${row.gpu99.toFixed(1)} | CPU ${row.cpu.toFixed(1)} / ${row.cpu99.toFixed(1)} | machine ${row.load} % busy | ${row.draws} draws, ${(F.at(-1).tris/1e6).toFixed(1)} M triangles`+
        '\n    '+pass.slice(0,11).map(([k,m])=>`${k} ${m.toFixed(2)}`).join(', ')+'\n    added by '+events(F)+
        '\n    slowest '+slow.map(f=>`${f.len.toFixed(1)}=GPU ${f.gpu.toFixed(1)}+CPU ${f.sub.toFixed(1)} [${f.ev.filter(e=>!/^(reflections|mirror)$/.test(e)).join(' ')||'-'}]`).join(', '))
      // The car drives on in this weather: what costs most, as long as the other weathers still fit in.
      if(COSTS.includes(w)){
        if(left()>2)say(cardText(await card(page,24),{want:WANT}))
        if(left()>3)say(paceText(await pace(page,2200)))
        if(left()>3)say(processorText(await processor(page,cdp??=await page.context().newCDPSession(page),1800)))
      }
    }
    clearTimeout(guard);if(!shared&&!FINAL)await free.share()
    // Memory as a driver has it after some minutes: garbage collected, all four weathers seen.
    await page.evaluate(()=>{window.__s.on=false;for(let i=0;i<3;i++)gc()}).catch(()=>{});await page.waitForTimeout(1500)
    const m=await memory(browser);for(const r of table)if(r.road===road&&r.d===d)r.memory=m
    say(`    memory ${m.all.toFixed(1)} GB = GPU process ${m.GPU.toFixed(1)} + page ${m.renderer.toFixed(1)} + browser ${m.browser.toFixed(1)}; on the card ${m.video.toFixed(1)}`)
  }catch(e){say(`# ${now()} ${road}: ${String(e).slice(0,200)}${errs.length?', page errors: '+[...new Set(errs)].slice(0,4).join(' | '):', no page errors'}`);if(!shared&&!FINAL)await free.share()}
  await end()
}
say(`\n| road | weather | median | slowest 1 % | GPU ms (slowest 1 %) | memory | loading |\n|---|---|---|---|---|---|---|\n`+table.map(r=>`| ${r.road} d${r.d} | ${r.weather}${r.clean?'':' (not clean)'} | ${(1000/r.ms).toFixed(0)} | ${(1000/r.low).toFixed(0)} | ${r.gpu.toFixed(1)} (${r.gpu99.toFixed(1)}) | ${r.memory?r.memory.all.toFixed(1)+' GB':'-'} | ${r.loaded.toFixed(0)} s |`).join('\n'))
if(FINAL){
  const fps=x=>(1000/x).toFixed(0),cell=(road,w)=>{const r=table.find(r=>r.road===road&&r.weather===names[w]);return r?`${fps(r.ms)} / ${fps(r.low)}`:'–'}
  say(`\n${((Date.now()-began)/1000).toFixed(0)} s in all. For README.md:\n\n| Road | Dry | Rain | After rain | Snow |\n| --- | --- | --- | --- | --- |\n`+[...new Set(roads.map(p=>p.split('@')[0]))].map(r=>`| ${titles[r]??r} | ${[3,2,1,4].map(w=>cell(r,w)).join(' | ')} |`).join('\n'))
}
const rows=fs.existsSync(json)?JSON.parse(fs.readFileSync(json)):[];fs.writeFileSync(json,JSON.stringify([...rows,...table],null,1));free();process.exit(0)

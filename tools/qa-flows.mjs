// Menu and flow QA in real Chrome (GPU), fresh profile, no ?test=1.
// Sections (argv, default all): sprints garage settings photo travel duo
//   cameras places damage grandtour
// sprints: every car x every sprint x race/trial: start from the menu path,
//   check countdown, grid and start state, jump to 25 m before the line,
//   check finish + results page + Retry/Next/Back actions.
// Screenshots and a log go to temp/qa/flows/.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

const want=new Set(process.argv.slice(2).length?process.argv.slice(2):['sprints','garage','settings','photo','travel','duo','cameras','places','damage','grandtour'])
const out='temp/qa/flows'
await mkdir(out,{recursive:true})
const server=await createServer({root:new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),
  logLevel:'error',server:{port:5181,strictPort:false,host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const url=`http://127.0.0.1:${server.httpServer.address().port}/?route=${process.env.ROUTE||'strada'}`
const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']})
const lines=[]
const log=(...a)=>{const l=a.join(' ');lines.push(l);console.log(l)}
const ctx=await browser.newContext({viewport:{width:1920,height:1080},acceptDownloads:true})
const page=await ctx.newPage()
const errors=[]
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&!/X3595|X3577|GPU stall|ReadPixels/.test(m.text()))errors.push(m.type()+': '+m.text().slice(0,240))})
page.on('pageerror',e=>errors.push('pageerror: '+String(e).slice(0,240)))
page.on('response',r=>{if(r.status()>=400)errors.push(`HTTP ${r.status()} ${r.url()}`)})
const flush=label=>{if(errors.length){log(`  [${label}] ${errors.length} console issue(s):`);for(const e of [...new Set(errors)].slice(0,8))log('    '+e);errors.length=0}}
await page.goto(url)
await page.waitForFunction(()=>window.app?.ready,null,{timeout:300000})
await page.mouse.click(960,540)
const ev=(f,a)=>page.evaluate(f,a)
const wait=ms=>page.waitForTimeout(ms)
const act=async(name,step)=>{await ev(([n,s])=>window.app.menu.act(n,s),[name,step]);await wait(120)}
const shot=name=>page.screenshot({path:`${out}/${name}.png`})
const frames=async n=>ev(n=>new Promise(r=>{let k=0;const f=()=>++k>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n)
await ev(async()=>{
  const {sprints,roadPoint}=await import('/src/route.js')
  const {lineup}=await import('/src/motor.js')
  window.qa={sprints,lineup,roadPoint}
})
const N=await ev(()=>({cars:window.qa.lineup.length,sprints:window.qa.sprints.length}))

if(want.has('sprints')){
  log('\n== sprints: start/finish for every car, sprint and mode ==')
  const bad=[]
  for(let car=0;car<N.cars;car++){
    await ev(c=>window.app.select(c),car);await wait(300)
    for(let c=0;c<N.sprints;c++)for(const mode of ['race','trial']){
      // Same path as the menu: Race routes -> sprint -> Race/Time trial.
      await ev(()=>window.app.menu.show('pause'))
      await act('routes');await act('course-'+c);await act(mode==='race'?'courseRace':'courseTrial')
      await frames(20)
      const st=await ev(()=>{const s=window.app.state;return {course:s.course,mode:s.mode,count:s.countdown,started:s.started,d:s.d,start:s.start,finish:s.finishLine,
        field:s.race?.order.length??0,page:window.app.menu.page,car:s.carId,
        grid:s.race?s.traffic.map(t=>+(t.d-s.d).toFixed(1)):[]}})
      let problem=[]
      if(st.course!==c||st.mode!==mode)problem.push(`wrong event ${st.course}/${st.mode}`)
      if(!(st.count>0)&&!st.started)problem.push('no countdown')
      if(Math.abs(st.d-st.start)>12)problem.push(`start at ${st.d.toFixed(1)} vs ${st.start}`)
      if(mode==='race'&&st.field!==6)problem.push(`field ${st.field}`)
      if(st.page)problem.push('menu open: '+st.page)
      if(st.car!==car)problem.push('car '+st.car)
      // Countdown -> green.
      await page.keyboard.down('KeyW')
      await ev(()=>new Promise(r=>{const t=setInterval(()=>{if(window.app.state.started){clearInterval(t);r()}},50);setTimeout(()=>{clearInterval(t);r()},9000)}))
      await wait(1500)
      const run=await ev(()=>{const s=window.app.state;return {started:s.started,kmh:s.kmh,d:s.d}})
      if(!run.started)problem.push('never started')
      if(!(run.kmh>10))problem.push(`not moving after green (${run.kmh?.toFixed(0)} km/h)`)
      // Jump to just before the line and let the frame loop cross it.
      await ev(()=>{const s=window.app.state;s.d=s.finishLine-25;s.l=1.6;s.yaw=0})
      const done=await ev(()=>new Promise(r=>{const t0=performance.now(),t=setInterval(()=>{const s=window.app.state;if(s.finished&&window.app.menu.page==='finish'||performance.now()-t0>12000){clearInterval(t);r({fin:s.finished,page:window.app.menu.page,place:s.race?.place,time:s.timing})}},100)}))
      await page.keyboard.up('KeyW')
      if(!done.fin||done.page!=='finish')problem.push(`finish not triggered (finished ${done.fin}, page ${done.page})`)
      else{
        const txt=await ev(()=>document.getElementById('overlay').innerText)
        for(const k of ['Retry','Next sprint','Back to routes'])if(!txt.includes(k))problem.push('results missing '+k)
        if(car===0&&c===0)await shot(`result-${mode}`)
      }
      if(problem.length)bad.push(`car ${car} sprint ${c+1} ${mode}: ${problem.join('; ')}`)
      flush(`car ${car} sprint ${c+1} ${mode}`)
    }
    log(`  car ${car} done`)
  }
  // Results actions: Retry / Next / Back.
  await act('retryCourse');await frames(10)
  const retry=await ev(()=>({c:window.app.state.course,count:window.app.state.countdown,page:window.app.menu.page}))
  await ev(()=>{const s=window.app.state;s.d=s.finishLine-5});await wait(3000)
  await act('nextCourse');await frames(10)
  const next=await ev(()=>({c:window.app.state.course,page:window.app.menu.page}))
  await ev(()=>{const s=window.app.state;s.d=s.finishLine-5});await wait(3000)
  await act('routes')
  const back=await ev(()=>window.app.menu.page)
  log(`  results actions: retry -> course ${retry.c} countdown ${retry.count?.toFixed(1)} menu "${retry.page}"; next -> course ${next.c}; back -> page ${back}`)
  log(bad.length?`  PROBLEMS (${bad.length}):\n    `+bad.join('\n    '):'  all sprint starts/finishes OK')
  await ev(()=>window.app.select(0));await act('back')
}

if(want.has('grandtour')){
  log('\n== Grand Tour race and trial ==')
  for(const mode of ['raceNow','trialNow']){
    await ev(()=>window.app.menu.show('pause'));await act('routes');await act(mode);await frames(20)
    const st=await ev(()=>{const s=window.app.state;return {mode:s.mode,course:s.course,d:s.d,finish:s.finishLine,field:s.race?.order.length??0,count:s.countdown}})
    await page.keyboard.down('KeyW')
    await ev(()=>new Promise(r=>{const t=setInterval(()=>{if(window.app.state.started){clearInterval(t);r()}},50);setTimeout(()=>{clearInterval(t);r()},9000)}))
    await wait(2000)
    await ev(()=>{const s=window.app.state;s.d=s.finishLine-25;s.l=1.6})
    const done=await ev(()=>new Promise(r=>{const t0=performance.now(),t=setInterval(()=>{const s=window.app.state;if(s.finished&&window.app.menu.page==='finish'||performance.now()-t0>15000){clearInterval(t);r({fin:s.finished,page:window.app.menu.page,place:s.race?.place,len:s.finishLine})}},100)}))
    await page.keyboard.up('KeyW')
    const txt=await ev(()=>document.getElementById('overlay').innerText.replace(/\s+/g,' ').slice(0,200))
    log(`  ${mode}: mode ${st.mode} course ${st.course} length ${(st.finish/1000).toFixed(1)} km field ${st.field} countdown ${st.count?.toFixed(1)} -> finished ${done.fin} page ${done.page} place ${done.place}; "${txt}"`)
    await shot('grandtour-'+mode)
    flush('grand tour '+mode)
    await act('freeNow')
  }
}

if(want.has('garage')){
  log('\n== garage + workshop for every car ==')
  for(let car=0;car<N.cars;car++){
    await ev(()=>window.app.menu.show('pause'));await act('garage');await act('car-'+car);await wait(800)
    await act('workshop');await wait(300)
    const before=await ev(()=>document.getElementById('overlay').innerText.replace(/\s+/g,' '))
    const rows=await ev(()=>[...document.querySelectorAll('#overlay button.row')].map(b=>b.dataset.action))
    // Step every adjustable row once and back.
    for(const r of rows.filter(r=>r==='repaint'||r.startsWith('order-'))){await act(r,1);await wait(250)}
    await shot(`workshop-car${car}`)
    const after=await ev(()=>document.getElementById('overlay').innerText.replace(/\s+/g,' '))
    await act('factory');await wait(250)
    log(`  car ${car}: rows ${rows.join(',')}; changed ${before!==after}; ${after.slice(0,140)}`)
    flush('garage car '+car)
    await act('back');await act('back')
  }
  await ev(()=>window.app.select(0))
}

if(want.has('settings')){
  log('\n== settings: every option, every value ==')
  await ev(()=>window.app.menu.show('pause'));await act('settings')
  const groups=await ev(async()=>(await import('/src/settings.js')).groups.length)
  const seen=[]
  for(let gi=0;gi<groups;gi++){
    await act('tab-'+gi)
    const rows=await ev(()=>[...document.querySelectorAll('#overlay button.row')].map((b,i)=>({i,action:b.dataset.action,label:b.innerText.replace(/\s+/g,' ').trim()})))
    for(const r of rows){
      const vals=[]
      for(let k=0;k<8;k++){
        await ev(i=>{const m=window.app.menu;m.highlight(i,false);return m.act('select',1)},r.i);await wait(150)
        const v=await ev(i=>document.querySelectorAll('#overlay button.row')[i]?.innerText.replace(/\s+/g,' ').trim(),r.i)
        if(vals.includes(v))break
        vals.push(v)
      }
      seen.push(`${r.label.split(' ')[0]}: ${vals.length} states`)
      if(/^(Weather|Lighting|Graphics)/.test(r.label)){
        // Screenshot each value of the world-changing options.
        for(let k=0;k<vals.length;k++){
          await ev(i=>{const m=window.app.menu;m.highlight(i,false);return m.act('select',1)},r.i)
          await wait(900)
          const v=await ev(i=>document.querySelectorAll('#overlay button.row')[i]?.innerText.replace(/\s+/g,' ').trim(),r.i)
          await shot(`settings-${v.replace(/[^\w]+/g,'_')}`)
        }
      }
    }
    flush('settings tab '+gi)
  }
  log('  '+seen.join(' | '))
  // Restore defaults for the following sections.
  await ev(()=>{const a=window.app;Object.assign(a.prefs,{weather:3,sky:1,quality:6,imperial:true,frameLimit:0,camera:0});a.applyPrefs()})
  await act('back')
}

if(want.has('photo')){
  log('\n== photo mode ==')
  await ev(()=>window.app.menu.show('pause'));await act('photo');await wait(600)
  const views=[]
  for(let k=0;k<8;k++){
    const t=await ev(()=>document.getElementById('overlay').innerText.split('\n')[0])
    views.push(t.split('·')[0].trim())
    await page.keyboard.press('KeyC');await wait(700)
  }
  for(const k of ['KeyF','KeyF','KeyG'])await page.keyboard.press(k)
  await wait(1500)
  await shot('photo-dof')
  const dl=page.waitForEvent('download',{timeout:60000}).catch(e=>null)
  await act('download')
  const d=await dl
  log(`  cameras: ${views.join(' > ')}; DOF label: ${await ev(()=>document.getElementById('overlay').innerText.split('\n').slice(0,3).join(' / '))}`)
  log(`  save: ${d?d.suggestedFilename():'NO DOWNLOAD'}`)
  flush('photo')
  await act('back')
}

if(want.has('travel')){
  log('\n== route travel ==')
  for(let i=0;i<6;i++){
    await ev(()=>window.app.menu.show('pause'));await act('route');await act('sector-'+i);await wait(200)
    const txt=await ev(()=>document.getElementById('overlay').innerText.replace(/\s+/g,' ').slice(0,120))
    await act('travelNow');await frames(30);await wait(800)
    const st=await ev(()=>({d:window.app.state.d,page:window.app.menu.page,hud:document.getElementById('hud').innerText.split('\n').slice(0,3).join(' ')}))
    log(`  sector ${i}: ${txt} -> d ${st.d.toFixed(0)} page "${st.page}" HUD ${st.hud}`)
    flush('travel '+i)
  }
  await ev(()=>window.app.menu.show('pause'));await act('route');await act('lookouts')
  const n=await ev(async()=>(await import('/src/lookouts.js')).lookouts.length)
  for(let i=0;i<n;i++){
    await ev(()=>window.app.menu.show('pause'));await act('route');await act('lookouts');await act('site-'+i);await act('siteNow');await frames(30);await wait(1200)
    await shot(`lookout-${i+1}`)
    flush('lookout '+i)
  }
  log(`  ${n} scenic starts visited`)
}

if(want.has('duo')){
  log('\n== private drive offline ==')
  await ctx.setOffline(true)
  await ev(()=>window.app.menu.show('pause'))
  const hasRow=await ev(()=>!!document.querySelector('#overlay [data-action=lobby]'))
  if(hasRow){await act('lobby');await wait(3000)}
  const txt=await ev(()=>document.getElementById('overlay').innerText.replace(/\s+/g,' ').slice(0,300))
  await shot('duo-offline')
  log(`  row shown ${hasRow}; page "${await ev(()=>window.app.menu.page)}": ${txt}`)
  flush('duo offline')
  await ctx.setOffline(false)
  await ev(()=>window.app.menu.show('pause'));await act('resume')
}

if(want.has('cameras')){
  log('\n== cameras x weather x car (screenshots) ==')
  const weathers=[[3,'dry'],[2,'rain'],[4,'snow']]
  for(let car=0;car<N.cars;car++){
    await ev(c=>window.app.select(c),car)
    for(const [w,wn] of weathers){
      await ev(w=>{const a=window.app;a.prefs.weather=w;a.applyPrefs();a.restart(1200,'drive')},w)
      await page.keyboard.down('KeyW');await wait(2500);await page.keyboard.up('KeyW')
      for(let cam=0;cam<5;cam++){
        await ev(c=>{const a=window.app;a.prefs.camera=c;a.applyPrefs()},cam)
        await wait(cam===4?1500:500)
        if(cam===4||car===0)await shot(`cam-car${car}-${wn}-c${cam}`)
      }
      const wiper=await ev(()=>{const g=window.game;let w=null;g.scene.traverse(o=>{if(!w&&/wiper/i.test(o.name)&&o.visible)w=o.name});return w})
      log(`  car ${car} ${wn}: wiper object ${wiper??'none found'}`)
      flush(`cameras car ${car} ${wn}`)
    }
  }
  await ev(()=>{const a=window.app;a.prefs.camera=0;a.prefs.weather=3;a.applyPrefs();return a.select(0)})
}

if(want.has('places')){
  log('\n== tunnels, bridges, villages ==')
  const spots=await ev(async()=>{const r=await import('/src/route.js');return {tunnels:r.tunnels.map(t=>t[0]),bridges:r.bridges.map(b=>b[0]),towns:r.towns.map(t=>t[0])}})
  for(const [kind,list] of Object.entries(spots))for(const [i,d] of list.slice(0,4).entries()){
    await ev(d=>window.app.restart(Math.max(0,d-60),'drive'),d)
    await page.keyboard.down('KeyW');await wait(4500);await page.keyboard.up('KeyW')
    await shot(`${kind}-${i}`)
    const st=await ev(()=>({d:window.app.state.d,kmh:window.app.state.kmh,traffic:window.app.state.traffic.length,damage:window.app.state.damage}))
    log(`  ${kind} ${i} at ${d.toFixed?.(0)??d}: d ${st.d.toFixed(0)} ${st.kmh.toFixed(0)} km/h traffic ${st.traffic} damage ${st.damage?.toFixed?.(2)}`)
    flush(kind+' '+i)
  }
}

if(want.has('damage')){
  log('\n== damage, recover, handbrake, reverse per car ==')
  for(let car=0;car<N.cars;car++){
    await ev(c=>window.app.select(c),car)
    await ev(()=>window.app.restart(2000,'drive'))
    await page.keyboard.down('KeyW');await wait(3500)
    await page.keyboard.down('KeyD');await wait(2500)
    await page.keyboard.up('KeyD');await page.keyboard.up('KeyW')
    await wait(600)
    const hit=await ev(()=>{const s=window.app.state;return {damage:s.damage,wear:s.bodyWear,tyres:s.tyreDamage.map(v=>+v.toFixed(2)),wrecked:s.wrecked,kmh:s.kmh}})
    await shot(`damage-car${car}`)
    await page.keyboard.press('KeyR');await wait(1500)
    const rec=await ev(()=>{const s=window.app.state;return {damage:s.damage,l:s.l,wrecked:s.wrecked}})
    // Handbrake at speed, then reverse.
    await page.keyboard.down('KeyW');await wait(2500);await page.keyboard.up('KeyW')
    const yaw0=await ev(()=>window.app.state.kmh)
    await page.keyboard.down('Space');await wait(900);await page.keyboard.up('Space')
    const hb=await ev(()=>window.app.state.kmh)
    await page.keyboard.down('KeyS');await wait(5000)
    const rev=await ev(()=>({kmh:window.app.state.kmh,gear:window.app.state.gear}))
    await page.keyboard.up('KeyS')
    log(`  car ${car}: impact damage ${hit.damage?.toFixed(2)} wear ${hit.wear?.toFixed(2)} tyres ${hit.tyres} wrecked ${hit.wrecked}; after R damage ${rec.damage?.toFixed(2)} l ${rec.l.toFixed(1)}; handbrake ${yaw0.toFixed(0)}->${hb.toFixed(0)} km/h; reverse ${rev.kmh.toFixed(1)} km/h gear ${rev.gear}`)
    flush('damage car '+car)
  }
  await ev(()=>window.app.select(0))
}
await writeFile(`${out}/log.txt`,lines.join('\n'))
await browser.close()
await server.close()

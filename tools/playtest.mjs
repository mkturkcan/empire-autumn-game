// End-to-end first-run playtest in real Chrome (GPU), as a new player sees
// the game: fresh profile, no ?test=1. Records console errors/warnings,
// failed requests, load time, defaults, HUD, every menu page's text (scanned
// for leftover Italian/Strada wording) and screenshots.
// Usage: node tools/playtest.mjs [WxH,...]   (default 1920x1080)
// Env: URL (http://localhost:5174/), OUT (temp/playtest)
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

const sizes=(process.argv[2]||'1920x1080').split(',').map(s=>s.split('x').map(Number))
// Own Vite server without HMR so edits made meanwhile cannot reload the page
// mid-run; URL=http://localhost:5174/ tests the shared dev server instead.
let server=null,url=process.env.URL
if(!url){
  server=await createServer({root:new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),
    logLevel:'error',server:{port:5180,strictPort:false,host:'127.0.0.1',hmr:false,watch:null}})
  await server.listen()
  url=`http://127.0.0.1:${server.httpServer.address().port}/?route=${process.env.ROUTE||'strada'}`
}
const out=process.env.OUT||'temp/playtest'
await mkdir(out,{recursive:true})
// Words that should no longer reach the player.
const banned=/\b(strada|verona|passo|galleri[ae]|lago|valle|monte|borgo|ponte|rifugio|belvedere|tornante|partenza|arrivo|giro|curva|stelvio|dolomit\w*)\b/i
const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
const report=[]
const log=(...a)=>{const l=a.join(' ');report.push(l);console.log(l)}
for(const [W,H] of sizes){
  const tag=`${W}x${H}`
  log(`\n=== ${tag} ===`)
  const ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:1})
  const page=await ctx.newPage()
  const issues=[]
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/X3595|X3577|GPU stall|ReadPixels/.test(m.text()))issues.push(`console.${m.type()}: ${m.text().slice(0,300)}`)})
  page.on('pageerror',e=>issues.push('pageerror: '+String(e).slice(0,300)))
  page.on('response',r=>{if(r.status()>=400)issues.push(`HTTP ${r.status()} ${r.url()}`)})
  page.on('requestfailed',r=>issues.push(`request failed ${r.url()} ${r.failure()?.errorText}`))
  const t0=Date.now()
  await page.goto(url)
  await page.waitForTimeout(1500)
  await page.screenshot({path:`${out}/${tag}-1-loader.png`})
  const loaderText=await page.evaluate(()=>document.getElementById('load')?.innerText)
  await page.waitForFunction(()=>window.app?.ready,null,{timeout:300000,polling:200})
  const ready=(Date.now()-t0)/1000
  await page.waitForTimeout(2500)
  await page.screenshot({path:`${out}/${tag}-2-first-frame.png`})
  const info=await page.evaluate(async()=>{
    // /src is only served by the dev server; production falls back to page state.
    let lineup=null,qualityNames=null
    try{lineup=(await import('/src/motor.js')).lineup;qualityNames=(await import('/src/fidelity.js')).qualityNames}catch{}
    const a=window.app,g=a.game
    return {title:document.title,car:lineup?lineup[a.state.carId]?.name:document.getElementById('plateName')?.innerText+' (id '+a.state.carId+')',
      quality:qualityNames?qualityNames[a.prefs.quality]:'index '+a.prefs.quality,
      gpu:g.gpuName?.(),imperial:a.prefs.imperial,weather:a.prefs.weather,sky:a.prefs.sky,camera:a.prefs.camera,
      menu:a.menu.page,audio:(a.audio.ac??a.audio.engine?.ac??a.audio.sonic?.ac)?.state??null,
      canvas:[g.r.domElement.width,g.r.domElement.height]}
  })
  log(`ready in ${ready.toFixed(1)} s; title "${info.title}"; loader: ${JSON.stringify(loaderText?.slice(0,120))}`)
  log(`defaults: car ${info.car}, quality ${info.quality} (GPU ${info.gpu}), imperial ${info.imperial}, weather ${info.weather}, sky ${info.sky}, camera ${info.camera}, page "${info.menu}", canvas ${info.canvas}, audio before input ${info.audio}`)
  // Drive: first input starts audio.
  await page.mouse.click(W/2,H/2)
  await page.keyboard.down('KeyW')
  const frames=await page.evaluate(()=>new Promise(res=>{
    const t=[];let last=performance.now()
    const f=now=>{t.push(now-last);last=now;if(t.length<600)requestAnimationFrame(f);else res(t)}
    requestAnimationFrame(f)
  }))
  await page.keyboard.up('KeyW')
  const sorted=[...frames].sort((a,b)=>a-b)
  const drive=await page.evaluate(()=>{const a=window.app,s=a.state
    return {speed:s.kmh/3.6,d:s.d,audio:(a.audio.ac??a.audio.engine?.ac??a.audio.sonic?.ac)?.state??null,hud:document.getElementById('hud').innerText.replace(/\s+/g,' ').slice(0,400)}})
  log(`drive 600 frames: median ${sorted[300].toFixed(1)} ms, p99 ${sorted[594].toFixed(1)} ms, max ${sorted[599].toFixed(1)} ms; hitches>100ms ${frames.filter(v=>v>100).length}; speed ${drive.speed.toFixed(1)} m/s at d=${drive.d.toFixed(0)}; audio ${drive.audio}`)
  log(`HUD: ${drive.hud}`)
  await page.screenshot({path:`${out}/${tag}-3-driving.png`})
  // Menus.
  const texts={}
  const grab=async name=>{
    await page.waitForTimeout(250)
    texts[name]=await page.evaluate(()=>document.getElementById('overlay').innerText.replace(/\s+\n/g,'\n'))
    await page.screenshot({path:`${out}/${tag}-menu-${name}.png`})
  }
  await page.keyboard.press('Escape')
  await grab('pause')
  const pages=['routes','garage','route','settings','controls','photo']
  for(const p of pages){
    await page.evaluate(p=>window.app.menu.act(p),p)
    await grab(p)
    if(p==='settings'){
      const n=await page.evaluate(()=>document.querySelectorAll('#overlay [data-action^="tab-"]').length)
      for(let i=1;i<n;i++){await page.evaluate(i=>window.app.menu.act('tab-'+i),i);await grab('settings-'+i)}
    }
    if(p==='routes'){
      await page.evaluate(()=>window.app.menu.act('course-0'));await grab('course-0')
      await page.evaluate(()=>window.app.menu.act('back'))
    }
    if(p==='garage'){
      await page.evaluate(()=>window.app.menu.act('workshop'));await grab('workshop')
      await page.evaluate(()=>window.app.menu.act('back'))
    }
    if(p==='route'){
      await page.evaluate(()=>window.app.menu.act('lookouts'));await grab('lookouts')
      await page.evaluate(()=>window.app.menu.act('back'))
    }
    await page.evaluate(()=>window.app.menu.act('back'))
  }
  for(const [k,v] of Object.entries(texts)){
    const m=v.match(new RegExp(banned.source,'gi'))
    if(m)log(`  banned words on ${k}: ${[...new Set(m)].join(', ')}`)
  }
  await writeFile(`${out}/${tag}-menus.txt`,Object.entries(texts).map(([k,v])=>`--- ${k}\n${v}`).join('\n\n'))
  log(`menu pages captured: ${Object.keys(texts).join(', ')}`)
  log(`issues (${issues.length}):`)
  for(const i of [...new Set(issues)].slice(0,40))log('  '+i)
  await ctx.close()
}
await writeFile(`${out}/report.txt`,report.join('\n'))
await browser.close()
await server?.close()

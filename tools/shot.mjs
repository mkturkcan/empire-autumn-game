// Scripted stills for visual review (Empire Autumn adaptation).
// Usage: node tools/shot.mjs <outDir> <spec> [<spec>...]
//   spec = d[:style[:view[:weather[:lateral]]]]   e.g. 5200:afternoon:0:3
//   style: journey|afternoon|sunset   view: camera index (0 chase,1 wide,2 hood,3 bumper,4 driver)
//   weather: index into weatherNames (src/climate.js)
// Env: PORT (default: the still server on 5180 if it runs, else 5174), WIDTH/HEIGHT (default 1920x1080), QUALITY (profile index, default last), SAMPLES (default 8)
//   CROP=x,y,w,h also saves that part of every still at 100 % as <name>-crop.png (use with WIDTH=3840 HEIGHT=2160)
// While the photo studio runs (tools/studio.mjs), it takes these pictures: one loaded page per road for everybody. OWN=1, FULL=1 or PORT: a page
// of its own, which shares the GPU with other tools and waits while a timing run has it (tools/gpu.mjs).
import {mkdir} from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'
import {gpu as gpuTurn,port,chrome} from './gpu.mjs'
// The scans at half their side, so that nine such runs fit side by side; FULL=1 for the real size (tools/chrome.mjs).
if(!process.env.FULL)process.env.LEAN??='1'
if(!process.env.BROWSER)process.env.ANGLE??='vulkan' // (ANGLE=d3d11: the way most players' Chrome takes on Windows, a third slower here because of its compiler)
const [outArg,...specs]=process.argv.slice(2)
if(!outArg||!specs.length){console.error('usage: node tools/shot.mjs <outDir> <d[:style[:view[:weather[:l]]]]>...');process.exit(2)}
const out=path.resolve(outArg)
await mkdir(out,{recursive:true})
const viewport={width:Number(process.env.WIDTH||1920),height:Number(process.env.HEIGHT||1080)}
{
  const home=path.join(import.meta.dirname,'../temp/studio'),fresh=()=>{try{return Date.now()-fs.statSync(path.join(home,'alive')).mtimeMs<25e3}catch{return false}},E=process.env
  if(fresh()&&!E.OWN&&!E.FULL&&!E.PORT&&!E.COLD&&!E.BROWSER){
    const name=`${Date.now()}-${process.pid}.json`,[box,desk,back]=['in','work','out'].map(d=>path.join(home,d,name)),t0=Date.now()
    const items=specs.map(spec=>{const [d='0',style='afternoon',view='0',weather='3',l='1.38',yaw='0']=spec.split(':');return {d:+d,style,view:+view,weather:+weather,l:+l,yaw:+yaw,file:path.join(out,`d${d}-${style}-v${view}-w${weather}${+yaw?'-y'+yaw:''}.png`),...E.CROP?{crop:E.CROP.split(',').map(Number)}:{},...E.BURST?{burst:+E.BURST,speed:+(E.SPEED||25)}:{}}})
    fs.writeFileSync(back+'.new',JSON.stringify({road:E.ROUTE||'ny23a',qs:E.QS||'',hud:!!E.HUD,...viewport,quality:E.QUALITY!=null?+E.QUALITY:null,items}));fs.renameSync(back+'.new',box)
    for(;;){
      await new Promise(r=>setTimeout(r,400))
      if(fs.existsSync(back)){const a=JSON.parse(fs.readFileSync(back,'utf8'));fs.rmSync(back,{force:true});console.log(a.lines.join('\n')+`\n(photo studio: ${((Date.now()-t0)/1000).toFixed(0)} s from order to picture)`);if(a.errors.length)console.log('ERRORS:\n'+a.errors.join('\n'));process.exit(a.ok?0:1)}
      if(!fresh()&&!fs.existsSync(desk)){fs.rmSync(box,{force:true});break} // the studio has closed
    }
  }
}
const free=await gpuTurn('shared'),PORT=await port(),crop=process.env.CROP?.split(',').map(Number)
const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
const errors=[]
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
  page.on('pageerror',m=>errors.push(String(m).slice(0,600)))
  await page.goto(`http://localhost:${PORT}/?test=1&samples=${process.env.SAMPLES||8}`+(process.env.HUD?'&hud=1':'')+(process.env.ROUTE?'&route='+process.env.ROUTE:'')+(process.env.QS?'&'+process.env.QS:''))
  await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
  await page.addScriptTag({path:path.join(import.meta.dirname,'still.js')})
  const gpu=await page.evaluate(()=>{const g=window.game.r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})
  console.log('GPU:',gpu)
  for(const spec of specs){
    const [d='0',style='afternoon',view='0',weather='3',l='1.38']=spec.split(':')
    const t0=Date.now()
    await page.evaluate(async({d,style,view,weather,l,q})=>{
      const {app,game}=window
      if(q!=null){app.prefs.quality=q}else app.prefs.quality=99
      app.prefs.quality=Math.min(app.prefs.quality,(await import('/src/fidelity.js')).profiles.length-1)
      app.prefs.dynamic=false;app.plan=null;app.quality()
      game.rig.weather=weather
      // let streamed landscape arrive, then take the refined still (tools/still.js)
      await window.still(d,style,view,null,l)
    },{d:Number(d),style,view:Number(view),weather:Number(weather),l:Number(l),q:process.env.QUALITY!=null?Number(process.env.QUALITY):null})
    const file=path.join(out,`d${d}-${style}-v${view}-w${weather}.png`)
    await page.screenshot({path:file})
    if(crop)await page.screenshot({path:file.replace(/\.png$/,'-crop.png'),clip:{x:crop[0],y:crop[1],width:crop[2],height:crop[3]}})
    console.log(file,(Date.now()-t0)+'ms')
    // BURST=n: then drive on at SPEED m/s (default 25) and capture n
    // consecutive 60 Hz frames (TAA ghosting, shimmer, cloud noise crawl).
    for(let k=0,n=Number(process.env.BURST||0);k<n;k++){
      await page.evaluate(({k,v})=>{const {app,game}=window,s=app.state
        if(k===0){for(let i=0;i<30;i++){s.d+=v/60;s.time=(s.time||0)+1/60;s.vel=v;game.draw(s,s.time)}}
        s.d+=v/60;s.time+=1/60;s.vel=v;game.draw(s,s.time)},{k,v:Number(process.env.SPEED||25)})
      await page.screenshot({path:file.replace(/\.png$/,`-b${k}.png`)})
    }
  }
}finally{await browser.close();free()}
if(errors.length){console.log('ERRORS:\n'+[...new Set(errors)].join('\n'));process.exitCode=1}

// Orbit stills of single vehicle models for visual review of tools/garage.mjs.
// Usage: node tools/garage-view.mjs <outDir> <spec> [<spec>...]
//   spec = model[:lite[:azimuth[:style[:d[:tint[:radius[:pitch]]]]]]]
//   model: fleet index (see src/fleet.js) or a file stem such as "pickup"
//   lite: 1 loads <stem>-lite.car, 0 the full model    azimuth in radians (0 = behind)
// Env: PORT (default 5174), WIDTH/HEIGHT (default 1280x720), SAMPLES (default 4), WEATHER (index), ROUTE, PRE (page script run on each shot with game, app),
//      ZEBRA=1 (black paint under a striped environment, to read highlight flow on the body)
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import path from 'node:path'
const [outArg,...specs]=process.argv.slice(2)
if(!outArg||!specs.length){console.error('usage: node tools/garage-view.mjs <outDir> <model[:lite[:azimuth[:style[:d[:tint]]]]]>...');process.exit(2)}
const out=path.resolve(outArg)
await mkdir(out,{recursive:true})
const viewport={width:Number(process.env.WIDTH||1280),height:Number(process.env.HEIGHT||720)}
const {gpu:gpuTurn,port}=await import('./gpu.mjs'),free=await gpuTurn('shared'),PORT=await port()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
const errors=[]
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
  page.on('pageerror',m=>errors.push(String(m).slice(0,600)))
  await page.goto(`http://localhost:${PORT}/?test=1&samples=${process.env.SAMPLES||4}`+(process.env.ROUTE?'&route='+process.env.ROUTE:''))
  await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
  let n=0
  for(let attempt=0,i=0;i<specs.length;){
    const spec=specs[i]
    try{
    const [model='0',lite='1',azimuth='.759',style='afternoon',d='5200',tint='',radius='7.4',pitch='.16']=spec.split(':')
    const t0=Date.now()
    const key='view'+(n++)
    await page.evaluate(async({model,lite,azimuth,style,d,tint,key,radius,pitch,weather,pre,zebra})=>{
      const {app,game}=window
      const motor=await import('/src/motor.js')
      const fleet=await import('/src/fleet.js')
      const index=/^\d+$/.test(model)?Number(model):fleet.models.findIndex(m=>m.file===model)
      // A lite packet is shown through the full paint program.
      const data={...await motor.vehicleData(index,lite),lite:false}
      game.data[key]=data
      game.trafficData[key]=game.trafficData[index]??data
      const paint=tint===''?(fleet.models[index]?.tint??0):/^\d+$/.test(tint)?Number(tint):tint
      await game.changeCar(key,paint)
      app.prefs.dynamic=false;app.plan=null;app.quality()
      if(weather!=null)game.rig.weather=weather
      if(pre)(new Function('game','app',pre))(game,app)
      if(zebra){
        // Latitude stripes in a cube map, from the page's own three build.
        const url=performance.getEntriesByType('resource').map(e=>e.name).find(n=>/\/deps\/three\.js/.test(n))
        const T=await import(url),N=256,faces=[]
        const dirs=[(a,b)=>[1,-b,-a],(a,b)=>[-1,-b,a],(a,b)=>[a,1,b],(a,b)=>[a,-1,-b],(a,b)=>[a,-b,1],(a,b)=>[-a,-b,-1]]
        for(const f of dirs){
          const c=document.createElement('canvas');c.width=c.height=N
          const g=c.getContext('2d'),im=g.createImageData(N,N)
          for(let j=0;j<N;j++)for(let i=0;i<N;i++){
            const [x,y,z]=f((i+.5)/N*2-1,(j+.5)/N*2-1),el=Math.atan2(y,Math.hypot(x,z))
            const v=Math.sin(el*22)>0?235:10,k=(j*N+i)*4
            im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255
          }
          g.putImageData(im,0,0);faces.push(c)
        }
        const cube=new T.CubeTexture(faces);cube.generateMipmaps=true;cube.needsUpdate=true
        game.car.params.probe={value:cube};game.car.params.paintRGB.value.setRGB(.01,.01,.01)
      }
      const orb={azimuth,pitch,radius,height:.66,fov:34,finish:true,aperture:0,focus:0}
      app.prefs.quality=(await import("/src/fidelity.js")).profiles.length-1;app.plan=null;app.quality()
      for(let i=0;i<(window.warmed?24:70);i++){window.show(d,style,0,orb,1.38);await new Promise(r=>setTimeout(r,140))}
      window.warmed=true
    },{model,lite:lite==='1',azimuth:Number(azimuth),style,d:Number(d),tint,key,radius:Number(radius),pitch:Number(pitch),weather:process.env.WEATHER!=null?Number(process.env.WEATHER):null,pre:process.env.PRE??'',zebra:!!process.env.ZEBRA})
    const file=path.join(out,`${model}${lite==='1'?'-lite':''}-${azimuth}-${style}${process.env.WEATHER??''}${process.env.ZEBRA?'-zebra':''}.png`)
    await page.screenshot({path:file})
    console.log(file,(Date.now()-t0)+'ms')
    i++
    }catch(e){
      // Another editor's hot reload can replace the page mid-shot.
      if(++attempt>4)throw e
      console.log('retry',spec,String(e).slice(0,120))
      await new Promise(r=>setTimeout(r,4000))
      await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
    }
  }
}finally{await browser.close();free()}
if(errors.length){console.log('ERRORS:\n'+[...new Set(errors)].join('\n'));process.exitCode=1}

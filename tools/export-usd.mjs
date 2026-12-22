// Export the world for NVIDIA Isaac Sim (USDA + baked textures) and glTF.
//
//   node tools/export-usd.mjs 0                 sprint 1 (Lake Shore Drive), all seasons
//   node tools/export-usd.mjs 8000-10000        any range in metres
//   node tools/export-usd.mjs --all             every sprint
//   node tools/export-usd.mjs vehicles          only the car models
//   options:
//     --weather 3,2,4   seasons to export: 3 Fall (dry), 2 Rain, 4 Snow (default all three)
//     --sky afternoon|sunset|journey   sky style (default afternoon)
//     --no-vehicles  --no-shot  --no-glb
//
// Output: export/<sprint-slug>/<fall|rain|snow>/ and export/vehicles/. The
// world part runs the game in Chrome (its own Vite server, no HMR, ?test=1
// so nothing animates) and calls src/export.js; vehicles are parsed straight
// from public/models/*.car in Node, enumerated from src/fleet.js.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile,appendFile,readFile,readdir,stat} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {sprints,LENGTH,tunnels} from '../src/route.js'
import {gpu} from './gpu.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const args=process.argv.slice(2)
const option=(name,fallback)=>{const i=args.indexOf(name);return i>=0&&args[i+1]&&!args[i+1].startsWith('--')?args[i+1]:fallback}
const flags=new Set(args.filter(a=>a.startsWith('--')))
// Real routes (public/real/<id>.json): node tools/export-usd.mjs --route ny23a
// [--sprint n] [--season fall|rain|snow] [--chunk 160] [--no-shot], or --all-real.
if(flags.has('--route')||flags.has('--all-real')||flags.has('--sections')){
  const {exportRealRoutes}=await import('./export-usd-real.mjs')
  await exportRealRoutes({root,args,option,flags})
  if(!flags.has('--vehicles'))process.exit(process.exitCode??0)
}
const valued=new Set(['--weather','--sky'])
const what=flags.has('--all')?'all':flags.has('--vehicles')?'vehicles':args.find((a,i)=>!a.startsWith('--')&&!valued.has(args[i-1]))??'0'
const weathers=option('--weather','3,2,4').split(',').map(Number)
const sky=option('--sky','afternoon')
const seasonKey={3:'fall',2:'rain',4:'snow'}
const slugOf=s=>s.normalize('NFKD').replace(/[’']/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase()

let jobs=[]
if(what==='all')jobs=sprints.map(c=>({d0:c.start,d1:c.finish,slug:slugOf(c.name),title:c.name}))
else if(/^\d+$/.test(what)&&sprints[+what]){const c=sprints[+what];jobs=[{d0:c.start,d1:c.finish,slug:slugOf(c.name),title:c.name}]}
else if(/^\d+-\d+$/.test(what)){const [a,b]=what.split('-').map(Number);jobs=[{d0:Math.max(0,a),d1:Math.min(LENGTH,b),slug:`range-${a}-${b}`,title:`Route ${a}-${b} m`}]}
else if(what!=='vehicles'){console.error('usage: node tools/export-usd.mjs <sprint index | d0-d1 | --all | vehicles> [--weather 3,2,4] [--sky afternoon|sunset] [--no-vehicles] [--no-shot] [--no-glb]');process.exit(2)}

async function du(dir){let n=0;for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);n+=e.isDirectory()?await du(p):(await stat(p)).size}return n}

if(jobs.length){
  const server=await createServer({root,logLevel:'error',server:{port:5197,host:'127.0.0.1',hmr:false,watch:null}})
  await server.listen()
  const port=server.httpServer.address().port
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']})
  const tAll=Date.now()
  try{
    for(const job of jobs)for(const weather of weathers){
      const free=await gpu('shared') // one turn a stage, beside the other tools
      const season=seasonKey[weather]??'w'+weather
      const dir=path.join(root,'export',job.slug,season)
      for(const sub of ['textures','chunks','structures'])await mkdir(path.join(dir,sub),{recursive:true})
      const page=await browser.newPage({viewport:{width:1600,height:900}})
      page.on('pageerror',e=>console.log('  page error:',String(e).slice(0,300)))
      await page.exposeFunction('__emit',async(name,data,binary,append)=>{
        const file=path.join(dir,name)
        const body=binary?Buffer.from(data,'base64'):data
        if(append)await appendFile(file,body);else await writeFile(file,body)
      })
      await page.exposeFunction('__log',m=>console.log(m))
      await page.goto(`http://127.0.0.1:${port}/?test=1&samples=1`)
      await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
      console.log(`${job.title} [${season}, ${sky}]: ${job.d0}-${job.d1} m -> export/${job.slug}/${season}`)
      const t0=Date.now()
      const result=await page.evaluate(async({job,weather,sky,glb})=>{
        const {exportRange}=await import('/src/export.js')
        const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)}
        const emit=async(name,data)=>{
          if(typeof data==='string'){
            const n=4<<20
            for(let i=0;i<data.length||i===0;i+=n)await window.__emit(name,data.slice(i,i+n),false,i>0)
          }else{
            const n=6<<20
            for(let i=0;i<data.length||i===0;i+=n)await window.__emit(name,b64(data.subarray(i,i+n)),true,i>0)
          }
        }
        return exportRange(window.app,{...job,weather,sky,glb,emit,log:m=>window.__log(m)})
      },{job,weather,sky,glb:!flags.has('--no-glb')})
      const size=await du(dir)
      console.log(`  done in ${((Date.now()-t0)/1000).toFixed(0)} s, ${(size/1048576).toFixed(0)} MB: ${result.chunks} road chunks, ${result.statics} structures`)
      console.log('  instances: '+result.species.map(([n,c])=>n+' '+c).join(', '))
      // In-game reference frame (chase camera) for the side-by-side check.
      let d=Math.round(job.d0+(job.d1-job.d0)*.3)
      // Compare in daylight: step past a tunnel (no lamps in the export).
      for(const [a,b] of tunnels)if(d>a-60&&d<b+30)d=b+80
      const shots=path.join(root,'temp/shots/export3');await mkdir(shots,{recursive:true})
      let viewPose=null
      if(!flags.has('--no-shot')){
        viewPose=await page.evaluate(async a=>(await import('/src/export.js')).referenceView(window.app,a),{d,sky,weather,origin:result.origin})
        await page.screenshot({path:path.join(shots,`${job.slug}-${season}-ingame.png`)})
      }
      await page.close()
      if(!flags.has('--no-shot')&&!flags.has('--no-glb')){
        const view=await browser.newPage({viewport:{width:1600,height:900}})
        view.on('pageerror',e=>console.log('  viewer error:',String(e).slice(0,300)))
        const base=`/export/${job.slug}/${season}`
        await view.goto(`http://127.0.0.1:${port}/tools/view-glb.html?file=${base}/${job.slug}.glb&route=${base}/route.json&sky=${base}/textures/sky.hdr`)
        await view.waitForFunction(()=>window.done,null,{timeout:300000})
        await view.evaluate(p=>window.pose(p),viewPose)
        await view.screenshot({path:path.join(shots,`${job.slug}-${season}-glb.png`)})
        const pair=await view.evaluate(src=>window.sideBySide(src),'data:image/png;base64,'+(await readFile(path.join(shots,`${job.slug}-${season}-ingame.png`))).toString('base64'))
        await writeFile(path.join(shots,`${job.slug}-${season}-compare.jpg`),Buffer.from(pair.split(',')[1],'base64'))
        for(const shot of ['chase','aerial','side']){
          await view.evaluate(v=>window.view(v),shot)
          await view.screenshot({path:path.join(shots,`${job.slug}-${season}-${shot}.png`)})
        }
        await view.close()
      }
      free()
    }
  }finally{
    await browser.close()
    await server.close()
  }
  console.log(`world export finished in ${((Date.now()-tAll)/60000).toFixed(1)} min, ${(await du(path.join(root,'export'))/1073741824).toFixed(2)} GB in export/`)
}

// ------------------------------------------------------------------ vehicles
if(what==='vehicles'||!flags.has('--no-vehicles')){
  const U=await import('../src/usd-writer.js')
  const {parseVehicle,colours}=await import('../src/motor.js')
  const {models}=await import('../src/fleet.js')
  const dir=path.join(root,'export','vehicles')
  await mkdir(dir,{recursive:true})
  // Material ids written by the vehicle packer (see finishColor in motor.js).
  const finishes={
    0:['Paint',{roughness:.32,metallic:.45,clearcoat:1}],1:['TintedGlass',{diffuse:[.025,.038,.049],roughness:.05,opacity:.45}],
    2:['BlackTrim',{diffuse:[.032,.035,.042],roughness:.5}],3:['Satin',{diffuse:[.021,.022,.026],roughness:.6}],
    4:['Aluminium',{diffuse:[.38,.395,.427],roughness:.3,metallic:1}],5:['Chrome',{diffuse:[.58,.584,.589],roughness:.12,metallic:1}],
    6:['Rubber',{diffuse:[.072,.071,.074],roughness:.92}],7:['TailLamp',{diffuse:[.39,.009,.023],roughness:.2,emissive:[.2,0,0]}],
    8:['BrakeLamp',{diffuse:[.54,.014,.028],roughness:.2,emissive:[.25,0,0]}],9:['BrakeLamp2',{diffuse:[.54,.014,.028],roughness:.2}],
    10:['Glass',{diffuse:[.74,.81,.94],roughness:.03,opacity:.3}],11:['PlateWhite',{diffuse:[.91,.891,.813],roughness:.4}],
    12:['PlateBlue',{diffuse:[.02,.197,.54],roughness:.4}],13:['AmberLamp',{diffuse:[.95,.634,.038],roughness:.2,emissive:[.2,.12,0]}],
    14:['Carbon',{diffuse:[.053,.056,.064],roughness:.35}],15:['Rim',{diffuse:[.126,.14,.164],roughness:.3,metallic:.9}],
    16:['Caliper',{diffuse:[.74,.053,.015],roughness:.35}],17:['Interior',{diffuse:[.23,.22,.21],roughness:.8}],
    18:['Leather',{diffuse:[.092,.091,.088],roughness:.6}],19:['Tread',{diffuse:[.018,.021,.023],roughness:.95}],
    20:['Tan',{diffuse:[.39,.357,.293],roughness:.7}]
  }
  const srgbToLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
  const hex=h=>[1,3,5].map(i=>srgbToLinear(parseInt(h.slice(i,i+2),16)/255))
  for(const [index,model] of models.entries()){
    // Traffic bodies ship only as lite packets; use those when there is no full one.
    let buf,lite=false
    try{buf=await readFile(path.join(root,'public/models',model.file+'.car'))}
    catch{try{buf=await readFile(path.join(root,'public/models',model.file+'-lite.car'));lite=true}catch{console.log('  vehicle file missing:',model.file);continue}}
    const ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)
    let data
    try{data=parseVehicle(ab,index,lite)}catch(e){console.log('  cannot parse',model.name,e.message);continue}
    const name=U.ident(model.name)
    const paintHex=typeof model.paints?.[0]==='string'?model.paints[0]:colours[model.tint??0][1]
    const looks=`/${name}/Looks`
    const groupMesh=(geo,meshName,depth)=>{
      const pos=U.toZup(geo.attributes.position.array)
      const nrm=geo.attributes.normal?(()=>{const a=geo.attributes.normal,o=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){o[i*3]=a.getX(i);o[i*3+1]=a.getY(i);o[i*3+2]=a.getZ(i)}return U.toZup(o)})():null
      const idx=geo.index.array,f=geo.attributes.finish.array
      const byId=new Map()
      for(let t=0;t<idx.length/3;t++){const m=f[idx[t*3]*2];if(!byId.has(m))byId.set(m,[]);byId.get(m).push(t)}
      const subsets=[...byId].map(([m,faces])=>({name:(finishes[m]?.[0]??'Finish'+m),faces,material:`${looks}/${finishes[m]?.[0]??'Generic'}`}))
      return U.mesh(meshName,{points:pos,normals:nrm,indices:idx,subsets,semantic:'vehicle'},depth)
    }
    // Articulation-ready layout: Body (visual Shell + invisible box collider)
    // and four Wheel_* Xforms whose origin IS the hub centre (translate
    // only, so a revolute joint about local X can be put there); the
    // mirrored/scaled visual sits in a child Visual xform, the collider is
    // a Cylinder along X of the real radius and tyre width.
    const shell=groupMesh(data.body,'Shell',3)
    const bp=U.toZup(data.body.attributes.position.array),bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
    for(let i=0;i<bp.length;i++){const j=i%3;bb[j]=Math.min(bb[j],bp[i]);bb[j+3]=Math.max(bb[j+3],bp[i])}
    const wp=data.wheel.attributes.position.array;let wx0=1e9,wx1=-1e9;for(let i=0;i<wp.length;i+=3){wx0=Math.min(wx0,wp[i]);wx1=Math.max(wx1,wp[i])}
    const tyre=Math.max(.12,Math.min(.4,wx1-wx0))
    const f3=v=>+v.toFixed(4)
    const box=`        def Cube "Collision" (\n            prepend apiSchemas = ["PhysicsCollisionAPI"]\n        )\n        {\n            double size = 1\n            token visibility = "invisible"\n            uniform token purpose = "guide"\n`+
      `            double3 xformOp:translate = (${f3((bb[0]+bb[3])/2)}, ${f3((bb[1]+bb[4])/2)}, ${f3((bb[2]+bb[5])/2+.04)})\n            float3 xformOp:scale = (${f3(bb[3]-bb[0])}, ${f3(bb[4]-bb[1])}, ${f3(Math.max(.2,bb[5]-bb[2]-.08))})\n            uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]\n        }\n`
    let body=`    def Xform "Body" (\n        prepend apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI"]\n    )\n    {\n        float physics:mass = ${data.mass??1300}\n        def Xform "Visual"\n        {\n${shell}        }\n${box}    }\n`
    const wheelNames={'-1,rear':'Wheel_RL','1,rear':'Wheel_RR','-1,front':'Wheel_FL','1,front':'Wheel_FR'}
    for(const [z,axle] of [[data.rear,'rear'],[data.front,'front']])for(const s of [-1,1]){
      const r=z>0?data.radius:data.frontRadius
      // Hub centre and mirror/scale exactly as Motor places them (game axes).
      const t=[s*data.offset,-z,r],sc=[s,s*r/data.radius,r/data.radius]
      const coll=`            def Cylinder "Collision" (\n                prepend apiSchemas = ["PhysicsCollisionAPI"]\n            )\n            {\n                uniform token axis = "X"\n                double radius = ${f3(r)}\n                double height = ${f3(tyre)}\n                token visibility = "invisible"\n                uniform token purpose = "guide"\n            }\n`
      body+=U.xform(wheelNames[s+','+axle],`        def Xform "Visual" (\n        )\n        {\n            float3 xformOp:scale = (${sc.map(f3).join(', ')})\n            uniform token[] xformOpOrder = ["xformOp:scale"]\n${groupMesh(data.wheel,'Wheel',3)}        }\n`.replace(/^        def Xform "Visual" \(\n        \)\n/,'        def Xform "Visual"\n').replace(/^/,'')+coll.replace(/^ {4}/gm,''),1,{translate:t})
        .replace(/def Xform "(Wheel_\w+)"\n/,`def Xform "$1" (\n        prepend apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI"]\n${U.customData({axle,side:s<0?'left':'right',radius:f3(r),width:f3(tyre),spinAxis:'X'},2)}    )\n`)
        .replace(/(double3 xformOp:translate[^\n]*\n)/,`$1        float physics:mass = 20\n`)
    }
    const info={wheelRadiusRear:f3(data.radius),wheelRadiusFront:f3(data.frontRadius??data.radius),trackWidth:f3(2*data.offset),wheelbase:f3(Math.abs(data.front-data.rear)),
      rearAxleY:f3(-data.rear),frontAxleY:f3(-data.front),forwardAxis:'+Y',upAxis:'Z',bodyLength:f3(bb[4]-bb[1]),bodyWidth:f3(bb[3]-bb[0]),bodyHeight:f3(bb[5]-bb[2]),
      note:'Wheel_* origins are hub centres; add revolute joints (axis X) Body->Wheel_* and steering on the front pair. Masses are placeholders.'}
    let mats=''
    const used=new Set(Object.values(finishes).map(x=>x[0]))
    for(const [id,[n,o]] of Object.entries(finishes)){
      const opt={...o}
      if(+id===0)opt.diffuse=hex(paintHex)
      mats+=U.material(looks,n,opt,2)
    }
    mats+=U.material(looks,'Generic',{diffuse:[.11,.11,.11]},2)
    void used
    const usda=U.header({defaultPrim:name,doc:`${model.name} (${model.file}.car) from EMPIRE AUTUMN. Forward is +Y (front axle at +Y), Z up; wheels are separate Xforms at the hub centres for rigging.`})+
      `def Xform "${name}" (\n    kind = "component"\n    prepend apiSchemas = [${U.semSchemas([['class','vehicle']]).join(', ')}]\n${U.customData(info,1)})\n{\n${U.semAttrs([['class','vehicle']],1)}`+body+U.scope('Looks',mats,1)+'}\n'
    await writeFile(path.join(dir,model.file+'.usda'),usda)
    console.log(`  vehicle ${model.name.padEnd(22)} export/vehicles/${model.file}.usda${lite?' (lite)':''}  ${(usda.length/1048576).toFixed(1)} MB`)
  }
}

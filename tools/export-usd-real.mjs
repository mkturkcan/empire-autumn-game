// Real-route half of tools/export-usd.mjs (see docs/ISAAC_SIM.md).
//   node tools/export-usd.mjs --route ny23a [--sprint 1] [--season fall|rain|snow]
//        [--chunk 160] [--step 100] [--no-shot] [--view 9500,10900[:sunset]]
//   ... --only-view     draw the stage that is there against the stored pictures of the game
//   node tools/export-usd.mjs --all-real        every route in src/route.js roadList; the station to compare
//        on each: --view ny23a@10900,ny86@450
//   ... --route ny23a --fresh, then --route ny218 and so on: the same road by road. --fresh starts the shared
//        library anew; --latest 21:24 gives up if the turn on the card comes later than that
//   node tools/export-usd.mjs --sections ny9n:2@4900,ny86:0@450+800    sections of several roads, with the
//        stations to compare; --one-turn keeps the GPU lock from the first to the last (a few minutes at most)
// The game runs in headless Chrome (own Vite server, ?test=1&route=<id>) and
// src/export-real.js reads the live scene; this side copies the scanned
// textures the stage references (once, into export/textures, shared by all
// routes), keeps the shared material library export/materials/scans.usda,
// and renders the check frames (game vs the re-imported USD). It waits for the
// shared GPU lock (tools/gpu.mjs) once per route.
import {createServer} from 'vite'
import {mkdir,writeFile,appendFile,readFile,readdir,stat,copyFile,rm,utimes} from 'node:fs/promises'
import path from 'node:path'
import {gpu,chrome} from './gpu.mjs'

async function du(dir){let n=0,f=0;for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory()){const r=await du(p);n+=r.n;f+=r.f}else{n+=(await stat(p)).size;f++}}return {n,f}}
async function exists(p){try{return (await stat(p)).size}catch{return -1}}
async function list(dir){try{return (await readdir(dir,{recursive:true})).map(f=>f.replace(/\\/g,'/'))}catch{return []}}

export async function exportRealRoutes({root,args,option,flags}){
  const routeList=JSON.parse(await readFile(path.join(root,'public/real/index.json'),'utf8').catch(()=>'null'))??['ny23a','whiteface','ny86','ny9n','ny73','ny218']
  const ids=flags.has('--all-real')?routeList:[option('--route','ny23a')]
  const season={fall:'fall_dry',dry:'fall_dry',fall_dry:'fall_dry',rain:'rain',snow:'snow'}[option('--season','fall')]??'fall_dry'
  const sprint0=option('--sprint',null),chunk=+option('--chunk',160),step=+option('--step',100)
  const jobs=option('--sections')?option('--sections').split(',').map(s=>{const m=s.match(/^(\w+):(\d+)(?:@(.+))?$/);if(!m)throw Error('--sections: '+s);return {id:m[1],sprint:+m[2],view:m[3]?.replace(/\+/g,',')}}):ids.map(id=>({id,sprint:sprint0,view:/@/.test(option('--view')??'')?option('--view').split(',').filter(v=>v.startsWith(id+'@')).map(v=>v.split('@')[1]).join(',')||undefined:option('--view')}))
  const out=path.join(root,'export')
  await mkdir(path.join(out,'materials'),{recursive:true})
  // scanned model texture listings, for material lookup in the page
  const models={}
  for(const id of await readdir(path.join(root,'public/scan/model')).catch(()=>[]))models[id]=(await list(path.join(root,'public/scan/model',id,'textures')))
  const server=await createServer({root,logLevel:'error',server:{port:5197,host:'127.0.0.1',hmr:false,watch:null}})
  await server.listen()
  const port=server.httpServer.address().port
  let browser=null
  const launch=()=>chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']})
  const registryFile=path.join(out,'materials/registry.json')
  // a run over all roads starts the shared library afresh
  const fresh=flags.has('--all-real')||flags.has('--fresh'),latest=option('--latest'),registry=fresh?{}:JSON.parse(await readFile(registryFile,'utf8').catch(()=>'{}'))
  // baked textures are kept as long as nothing they come from has changed
  const age=async f=>(await stat(path.join(root,f)).catch(()=>({mtimeMs:0}))).mtimeMs
  const surfaces=(await readdir(path.join(root,'public/surface'))).filter(n=>/^(foglie|chiome|botany)/.test(n)).map(n=>'public/surface/'+n)
  const sources=Math.max(...await Promise.all(['src/export-real.js','src/export-alberi.js','src/export-casa.js','src/real-casa.js','src/fogliame.js',...surfaces].map(age)))
  const baked=async()=>{const l=[];for(const f of await list(path.join(out,'textures/gen')))if(flags.has('--keep-textures')||(await stat(path.join(out,'textures/gen',f))).mtimeMs>sources)l.push('textures/gen/'+f);return l}
  const summary=[],shots=path.join(root,'temp/shots/export-real')
  // the exported stage from the camera of a stored picture of the game
  const draw=async(slug,name)=>{
    const {pose,d,d0,style}=JSON.parse(await readFile(path.join(shots,name+'-pose.json'),'utf8')),t=Date.now()
    const view=await browser.newPage({viewport:{width:1600,height:900}})
    view.on('pageerror',e=>console.log('  viewer error:',String(e).slice(0,300)))
    view.on('console',m=>{if(m.type()==='error'||/usda/.test(m.text()))console.log('  viewer:',m.text().slice(0,400))})
    await view.goto(`http://127.0.0.1:${port}/tools/view-usda.html?stage=/export/real/${slug}/route_${slug}.usda&near=${d}&d0=${d0}&reach=1200&sky=${style}`)
    await view.waitForFunction(()=>window.done,null,{timeout:600000})
    const stats=await view.evaluate(()=>window.stats)
    const game='data:image/png;base64,'+(await readFile(path.join(shots,name+'-ingame.png'))).toString('base64')
    await view.evaluate(p=>window.pose(p),pose)
    const exposure=await view.evaluate(src=>window.meter(src),game)
    await view.screenshot({path:path.join(shots,name+'-usd.png')})
    const pair=await view.evaluate(src=>window.sideBySide(src),game)
    await writeFile(path.join(shots,name+'-compare.jpg'),Buffer.from(pair.split(',')[1],'base64'))
    for(const v of ['aerial','side']){await view.evaluate(x=>window.view(x),v);await view.screenshot({path:path.join(shots,`${name}-${v}.png`)})}
    await view.close()
    console.log(`  ${name}: re-import ${stats.layers} layers, ${stats.meshes} meshes, ${(stats.triangles/1e6).toFixed(2)} M triangles, ${stats.instances} instances, ${stats.textures} textures (${stats.missing} missing), ${stats.errors.length} errors, exposure ${exposure.toFixed(2)}, ${((Date.now()-t)/1000).toFixed(0)} s`)
  }
  const tAll=Date.now()
  let waited=0,free=()=>{},turn=false
  // Between two roads of one turn a timing that has waited long enough goes
  // first, and the lock counts from now on again (it runs out after 15 minutes).
  const done=async()=>{
    if(!flags.has('--one-turn')){free();turn=false;return}
    const tw=Date.now();await free.yield();waited+=Date.now()-tw;const now=new Date();await utimes(path.join(root,'temp/gpu/shared-'+process.pid),now,now).catch(()=>{})
  }
  try{
    for(const {id,sprint,view} of jobs){
      if(!turn){const tw=Date.now();free=await gpu('shared');waited+=Date.now()-tw;turn=true}
      if(latest&&new Date().toTimeString().slice(0,5)>=latest){console.log(`  ${id} not started: the turn came after ${latest}`);process.exitCode=3;break}
      const t0=Date.now()
      try{
      browser=await launch()
      if(flags.has('--only-view')){
        const slug=sprint!=null?`${id}_s${sprint}`:id
        for(const v of (view??'').split(',')){const [at,style='afternoon']=v.split(':');await draw(slug,at?`${slug}-${+at}${style==='afternoon'?'':'-'+style}`:slug)}
        await browser.close();browser=null;await done();continue
      }
      const meta=JSON.parse(await readFile(path.join(root,'public/real',id+'.json'),'utf8'))
      let d0=0,d1=meta.LENGTH,slug=id
      if(sprint!=null){const s=meta.sprints[+sprint];if(!s)throw Error(`route ${id} has no sprint ${sprint}`);d0=s.start;d1=s.finish;slug=`${id}_s${sprint}`}
      const dir=path.join(out,'real',slug)
      for(const sub of ['chunks','textures'])await mkdir(path.join(dir,sub),{recursive:true})
      const page=await browser.newPage({viewport:{width:800,height:450}})   // small: the walk along the road only needs the scene, not the picture
      page.on('pageerror',e=>console.log('  page error:',String(e).slice(0,300)))
      await page.exposeFunction('__emit',async(name,data,binary,append)=>{
        const file=name.startsWith('@root/')?path.join(out,name.slice(6)):path.join(dir,name)
        await mkdir(path.dirname(file),{recursive:true})
        const body=binary?Buffer.from(data,'base64'):data
        if(append)await appendFile(file,body);else await writeFile(file,body)
      })
      await page.exposeFunction('__log',m=>console.log(`${m}  [${((Date.now()-t0)/1000).toFixed(0)} s]`))
      await page.goto(`http://127.0.0.1:${port}/?test=1&samples=1&route=${id}`)
      await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:300000})
      console.log(`${meta.title} [${id}] ${d0}-${d1} m -> export/real/${slug} (default weather ${season})`)
      const have=await baked()
      const result=await page.evaluate(async o=>{
        const {exportReal}=await import('/src/export-real.js')
        const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)}
        const emit=async(name,data)=>{
          if(typeof data==='string'){const n=4<<20;for(let i=0;i<data.length||i===0;i+=n)await window.__emit(name,data.slice(i,i+n),false,i>0)}
          else{const n=6<<20;for(let i=0;i<data.length||i===0;i+=n)await window.__emit(name,b64(data.subarray(i,i+n)),true,i>0)}
        }
        return exportReal(window.app,{...o,emit,log:m=>window.__log(m)})
      },{d0,d1,slug,season,have,models,chunk,step})
      // shared material library + texture copies
      // (another run may have added its own since this one began)
      Object.assign(registry,fresh?{}:JSON.parse(await readFile(registryFile,'utf8').catch(()=>'{}')),result.materials)
      let copied=0,missing=[]
      for(const [dst,src] of Object.entries(result.copies)){
        const from=path.join(root,'public',src),to=path.join(out,dst),a=await exists(from)
        if(a<0){missing.push(src);continue}
        if(await exists(to)!==a){await mkdir(path.dirname(to),{recursive:true});await copyFile(from,to);copied++}
      }
      await writeLibrary(out,registry)
      await writeParked(out,result.route.parked.kinds,fresh&&id===ids[0])
      await writeFile(registryFile,JSON.stringify(registry,null,1))
      if(missing.length)console.log(`  ${missing.length} scan texture(s) missing in public/ (stage paths stay, files absent): ${missing.slice(0,6).join(', ')}${missing.length>6?' ...':''}`)
      const spots=[]
      if(!flags.has('--no-shot')){
        // the game at 30 % of the range or at --view, then the USD re-imported
        await mkdir(shots,{recursive:true});await page.setViewportSize({width:1600,height:900})
        for(const v of (view??String(Math.round(d0+(d1-d0)*.3))).split(',')){
          const [at,style='afternoon']=v.split(':'),d=+at,name=view?`${slug}-${d}${style==='afternoon'?'':'-'+style}`:slug
          const pose=await page.evaluate(async a=>(await import('/src/export-real.js')).referenceViewReal(window.app,a),{d,style,origin:result.origin})
          await page.screenshot({path:path.join(shots,`${name}-ingame.png`)})
          await writeFile(path.join(shots,`${name}-pose.json`),JSON.stringify({pose,d,d0,style}));spots.push(name)
        }
      }
      await page.close()
      for(const name of spots)await draw(slug,name)
      await browser.close();browser=null;await done()
      const size=await du(dir)
      const r=result.route
      const line={route:slug,seconds:Math.round((Date.now()-t0)/1000),MB:+(size.n/1048576).toFixed(1),files:size.f,chunks:r.counts.chunks,triangles:r.counts.triangles,instances:r.counts.instances,prototypes:r.counts.prototypes,materials:r.counts.materials,copied}
      summary.push(line)
      const cov=r.coverage.notExported
      console.log(cov.length?`  NOT EXPORTED (${cov.length}): ${cov.slice(0,30).join(' | ')}`:'  every object family of the scene is exported or left out for a stated reason')
      console.log(`  done: ${line.seconds} s, ${line.MB} MB in ${line.files} files; ${line.chunks} chunks, ${line.triangles} triangles, ${line.instances} instances, ${line.prototypes} prototypes; ${copied} textures copied`)
      }catch(e){
        // one road that fails must not cost the others
        console.log(`  FAILED ${id}${sprint!=null?' section '+sprint:''}: ${String(e.stack??e).slice(0,1500)}`);process.exitCode=1
        await browser?.close().catch(()=>{});browser=null;await done()
      }
    }
  }finally{
    await browser?.close();free()
    await server.close()
  }
  // textures an earlier version of this tool baked and nothing uses any more
  if(flags.has('--all-real')&&summary.length===jobs.length){
    const used=new Set(Object.values(registry).flatMap(m=>Object.values(m).filter(v=>typeof v==='string'&&v.startsWith('textures/'))));let n=0
    for(const sub of ['gen','route'])for(const f of await list(path.join(out,'textures',sub)))if(/\.(jpg|png)$/.test(f)&&!used.has(`textures/${sub}/${f}`)){await rm(path.join(out,'textures',sub,f));n++}
    if(n)console.log(`${n} unused baked textures removed`)
  }
  const tex=await du(path.join(out,'textures')).catch(()=>({n:0,f:0}))
  console.log(`real-route export finished in ${((Date.now()-tAll)/60000).toFixed(1)} min (${(waited/60000).toFixed(1)} of them waiting for the GPU); shared textures ${(tex.n/1048576).toFixed(0)} MB in ${tex.f} files`)
  const file=path.join(out,'real/summary.json'),before=fresh?[]:JSON.parse(await readFile(file,'utf8').catch(()=>'{}')).summary??[]
  if(summary.length)await writeFile(file,JSON.stringify({when:new Date().toISOString(),summary:[...before.filter(l=>!summary.some(n=>n.route===l.route)),...summary],texturesMB:+(tex.n/1048576).toFixed(1)},null,1))
}

// export/materials/scans.usda: every material any route uses, keyed by name.
async function writeLibrary(out,registry){
  const U=await import('../src/usd-writer.js')
  const rel=p=>p?'../'+p:p
  let body=''
  for(const [key,sp] of Object.entries(registry).sort((a,b)=>a[0]<b[0]?-1:1)){
    const s={...sp};for(const k of ['diffuse','normal','orm','rough','opacity','disp'])s[k]=rel(sp[k])
    body+=U.pbr('/Looks',key,s,1)
  }
  await writeFile(path.join(out,'materials/scans.usda'),U.header({defaultPrim:'Looks',doc:'EMPIRE AUTUMN shared material library: Poly Haven CC0 scans referenced in place (../textures), UsdPreviewSurface + MDL OmniPBR per material.'})+
    `def Scope "Looks"\n{\n${body}}\n`)
}

// export/vehicles/parked.usda: the vehicles that stand along the roads, one
// prim per model and paint. They reference the full vehicle stages, lose the
// rigid bodies (a parked car is a static obstacle) and get their colour.
async function writeParked(out,kinds,fresh){
  const file=path.join(out,'vehicles/parked.usda'),U=await import('../src/usd-writer.js'),all=new Set(kinds)
  if(!fresh)for(const m of (await readFile(file,'utf8').catch(()=>'')).matchAll(/def Xform "(\w+_[0-9a-f]{6})"/g))all.add(m[1])
  const lin=v=>{v/=255;return +(v<=.04045?v/12.92:((v+.055)/1.055)**2.4).toFixed(4)}
  let body='',missing=new Set()
  for(const id of [...all].sort()){
    const [,src,hex]=id.match(/^_?(\w+?)_([0-9a-f]{6})$/)
    if(await exists(path.join(out,'vehicles',src+'.usda'))<0)missing.add(src)
    const still=['Body','Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'].map(p=>`        over "${p}" (\n            delete apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI"]\n        )\n        {\n        }\n`).join('')
    body+=`    def Xform "${id}" (\n        prepend references = @./${src}.usda@\n    )\n    {\n${still}        over "Looks"\n        {\n            over "Paint"\n            {\n                over "Surface"\n                {\n                    color3f inputs:diffuseColor = (${[0,2,4].map(i=>lin(parseInt(hex.slice(i,i+2),16))).join(', ')})\n                }\n            }\n        }\n    }\n`
  }
  if(missing.size)console.log(`  vehicle stages missing: ${[...missing].join(', ')} (run node tools/export-usd.mjs --vehicles)`)
  await writeFile(file,U.header({defaultPrim:'Parked',doc:'Parked cars of the real roads: vehicles of this folder without rigid bodies, one prim per model and paint. The chunks of the roads reference them as instances.'})+`def Scope "Parked"\n{\n${body}}\n`)
}

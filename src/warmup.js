import * as T from 'three'
import {quando} from './primo.js'
import {impactPrograms} from './damage.js'
import {warmRealBuildings} from './real-buildings.js'
import {peso,respiro} from './sgombero.js'
import {arrivi} from './arrivi.js'
import {darkroom} from './sviluppo.js'
import {modelsLeft} from './scan.js'
import {inViaggio} from './vegetation.js'
import {inCava} from './sassi.js'
import {ombra} from './impronta.js'
import {piota} from './piota.js'
import {lite,snello} from './leggero.js'
import {relay,isShort,rinuncia,rincorsa,anzi} from './staffetta.js'
import {anticipo,pronto,attendi,resto,parte} from './anticipo.js'
import {dividi,poi} from './poi.js'
import {machine} from './leggero.js'
import {prova} from './guardia.js'
import {livree} from './vernice.js'
import {generale,modi} from './generale.js'
import {real} from './route.js'

// WebGL separates the variants for linear offscreen targets and the final
// sRGB presentation.
// Wrapping the meshes for compilation avoids reparenting the live scene.
export function gatherPrograms(roots,seen=new Set()){
  const items=[]
  const visit=o=>{
    if(!o?.isMesh&&!o?.isPoints&&!o?.isLine)return
    const list=Array.isArray(o.material)?o.material:[o.material]
    for(const material of list){
      if(!material?.isMaterial)continue
      const key=material.id+'/'+Number(!!o.isInstancedMesh)+'/'+Number(!!o.instanceColor)
      if(seen.has(key))continue
      seen.add(key)
      const proxy=Object.create(o)
      proxy.material=material
      proxy.children=[]
      items.push(proxy)
    }
  }
  for(const root of roots)root?.traverse(visit)
  return items
}
// Short programs of the light game read the sun map once (light.js, coverageAt); the long ones keep the loops, see there.
export function ease(items){
  if(lite)for(const {material:m} of items)if(m.isShaderMaterial&&m.fragmentShader.length<62e3&&m.fragmentShader.includes('float coverageAt')&&!m.defines?.LIEVE)m.defines={...m.defines,LIEVE:1}
  return items
}
const nap=ms=>new Promise(resolve=>setTimeout(resolve,ms)),clock=()=>performance.now()/1e3
// A message instead of a timer: in a tab that nobody looks at, a browser lets a timer ring once a second, and there are three hundred of these.
let bell=null
const turns=[],tick=()=>{
  if(typeof MessageChannel==='undefined'||typeof document==='undefined')return nap(0)
  if(!bell){bell=new MessageChannel();bell.port1.onmessage=()=>turns.shift()?.()}
  return new Promise(resolve=>{turns.push(resolve);bell.port2.postMessage(0)})
}

// How long a program keeps the driver busy, a small one being 1 (.45 s with 24 side by side on a quiet machine): first start of ny23a on
// Dec 21, 104 programs in 10.8 s, 1 and 2 of them as long as all of that. So the dearest go first. LITE: the same paint for reflections and far cars.
const effort=([o])=>{
  const m=o.material,n=o.name||m.name||'',f=m.fragmentShader?.length??0
  const wreck=/coachwork/.test(n)
  if(relay&&isShort(m))return 4
  if(wreck||f>9e4)return m.defines?.LITE!=null?wreck?17:11:wreck?24:22
  return m.defines?.LONTANO!=null||n==='road'?19:n==='hill'?17:f<6e4?f>35e3?2.5:1:/^(Real|Drives|detail)/.test(n)?18:f>7e4?9:3
}

// What is being made ready, by the name of the program that will still take longest.
const words=[[/road|lane|curb|gravel/i,'Paving the road'],[/hill|Skyline|Rock|Massi|ledge|Falesia|Crosta|ground/i,'Raising the mountains'],[/water|lake|Acqua|Torrente|Cascate|Salto|stream/i,'Filling the rivers'],
  [/Real|Drives|house|village/i,'Building the towns'],[/coachwork|car|lens|glass|tyre/i,'Polishing the cars'],[/Foglie|Flora|Prato|Lettiera|Macchia|Radici|Legna|tree|leaf|leaves|twig/i,'Planting the forest'],[/snow|rain|cloud|sky|film|resolve/i,'Setting the weather']]
const word=label=>words.find(([re])=>re.test(label))?.[1]

// Texture upload and program linking are the two steps that can otherwise
// stall the very first drive. No animation or frame is drawn in this stage.
const LONG=8e3 // ms, trial draws on a Mac
export async function warmDevice(g,progress,interior=false,idle=[]){
  const r=g.r,trace=globalThis.__stradaBootTrace
  if(!r.compileAsync)return
  const scene=g.scene
  const [resolve,isolate,scatter,film,air]=g.optics.passes
  const seen=new Set()
  const main=[g.car,g.reflector,g.stage,g.sky,g.nature.root,g.basin.root,g.sprigs?.root,g.ivy?.root,
    g.trails?.mesh,g.leaves?.mesh,g.precipitation?.near?null:g.precipitation?.mesh,...(g.precipitation?.snow?.layers.map(l=>l.mesh)??[])]
  // What only comes with a race: the paint of cars that wear a livery (the light game, vernice.js), all five opponents in the first picture of the start,
  // the plain one of the traffic when the player's car wears one, and the ghost of a time trial.
  if(globalThis.__scan!=='half'||/[?&]wreck=1/.test(globalThis.location?.search??'')){
    const m=g.reflector?.material,d=m?.defines
    if(lite&&d?.LITE){const {LIVREA,...plain}=d,skin=new T.ShaderMaterial({name:LIVREA?'Traffic paint':'Time trial livery',vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,uniforms:m.uniforms,side:m.side,defines:LIVREA?plain:{...d,LIVREA:1}})
      g.livery=new T.Mesh(g.reflector.shell.geometry,skin);main.push(g.livery)
      // (a Mac: nobody but a race wants the livery, so it comes behind the title, poi.js; until then, or if it is refused, plain paint)
      if(!LIVREA)Object.assign(skin.userData,{late(){livree.ready=false},ready(){livree.open()},ways:()=>modi(g,skin,g.livery),refused(){livree.off()}})}
    if(real&&g.rival&&!g.rival.car&&g.car?.data)try{g.rival.create(g.car.data.id);g.rival.car.visible=false}catch(e){console.warn('rival',String(e))}
  }
  if(g.crashes){
    g.crashes.prepareBodies?.([g.car.data,...(g.trafficData??[])].filter(Boolean))
    g.impactPrograms??=impactPrograms([g.car,g.reflector,...g.livery?[{shell:g.livery}]:[]],g.crashes) // (an opponent gets dents as well)
    // The pages of the tools (LEAN) show whole cars: crumpled sheet, the two dearest programs of all, links there on the first blow. (?wreck=1 as in the game)
    const dents=globalThis.__scan==='half'&&!/[?&]wreck=1/.test(globalThis.location?.search??'')?[]:g.impactPrograms
    main.splice(2,0,...dents,g.crashes.root,...g.crashes.stay?[g.crashes.stay]:[])
  }
  // Link the complete driver view early. A late cabin batch otherwise
  // leaves one heavy program running on its own at the end of startup.
  if(interior||g.cockpit?.root)main.splice(main.indexOf(g.stage),0,g.cockpit?.root)
  // Only a few of the tunnels, timing gates, waterfalls and houses are
  // visible at the first corner. Include their hidden meshes nevertheless.
  main.push(scene,g.cockpit?.sunMap?.scene)
  snello(g.acqua?.streams?.falls?.root);for(const m of g.realBuildings?.userData.meshes??[])if(!/^(near|detail|Real far)/.test(m.name))snello(m) // (the far shells cast the long shadows, rullo.js measures them at every new sun)
  // Materials whose meshes are only built on demand while driving. (All of surface.js: on ny23a the first rock wall came into
  // view 1.6 s after the start and its program held the picture up.)
  for(const m of [g.villages?.material,g.basin?.bedMaterial,...Object.values(g.materials??{})])if(m?.isMaterial)main.push(new T.Mesh(g.sky.geometry,m))
  // The dark under a parked car comes with the first one beside the road.
  if(g.car?.aria&&g.car.data?.pianta){const stand={data:g.car.data,aria:g.car.aria,material:g.car.material,add(){}};ombra(stand);main.push(stand.ombra)}
  // The rows of far trees are built on the way (filare.js) and wear one part of the tree paint, which the near trees never do.
  const row=g.nature.filare
  if(row?.depth?.color){const m=new T.InstancedMesh(row.host.geometry,row.depth.color,1);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3);m.name=row.host.name;main.push(m)}
  // Passes that draw into a module's own target (lamp and grass maps, the wet
  // lens, the light meter) hang in no scene. The first frame linked them one
  // after another and waited for each; here they join the parallel batches.
  g.erba?.fit?.(g.view?.label)
  const loose=(o,deep=1)=>Object.values(o??{}).flatMap(v=>!v||typeof v!=='object'?[]:
    v.isMaterial?[new T.Mesh(g.sky.geometry,v)]:v.isMesh||v.isScene?v.parent?[]:[v]:
    deep&&(Array.isArray(v)||v.constructor===Object)?loose(v,deep-1):[])
  if(g.optics.meterPass)main.push(g.optics.meterPass)
  if(g.optics.plate)main.push(g.optics.plate.pass) // (the light game: its film as a table, lastra.js)
  for(const m of [g.pioggia,g.precipitation?.near?.lands,lite?null:g.precipitation?.near,lite?null:g.pioggia?.plume,g.lumi,g.erba,g.erba?.near,g.erba?.far,g.erba?.caduta,g.erba?.orme,g.acqua?.bed,g.acqua?.onde,g.acqua?.streams,g.acqua?.riva,g.sagoma])main.push(...loose(m))
  // Five more that only the first picture asked for: the turf from above (prato.js), the share of the sun, a face of the mirror, shadows of shrubs and logs.
  if(g.erba&&!lite)main.push(new T.Mesh(g.sky.geometry,piota().material))
  if(g.graffio?.rig.sunTrace.value)main.push(g.graffio.forma(g.optics))
  if(!lite)main.push(...loose(g.specchio),...g.optics.extra?.()??[])
  if(g.erba?.tappeto?.macchia)main.push(g.erba.tappeto.macchia.casters)
  // (the light game: what the first picture does not show is linked after the start, poi.js. Weather 2 rain, 4 snow, 5 storm, 0 changing)
  const sky=g.rig?.weather??0,part=items=>dividi(g,ease(items),interior,sky===2||sky===5||!sky,sky===4||!sky)
  const programs=ease(part(gatherPrograms([...main,resolve,isolate,scatter,air],seen)))
  // Override materials for the two shadow passes.
  const rock=g.nature.sets[5]
  if(rock){
    const instance=Object.create(rock)
    instance.material=g.nature.depth;instance.children=[]
    programs.push(instance)
  }
  programs.push(new T.Mesh(g.sky.geometry,g.shadowDepth))
  if(g.convoglio){ // cars seen from afar (sosta.js), and the same with a colour of their own
    const far=new T.InstancedMesh(g.sky.geometry,g.shadowDepth,1),dyed=new T.InstancedMesh(g.sky.geometry,g.shadowDepth,1)
    if(!lite)dyed.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3)
    programs.push(far,...lite?[]:[dyed])
  }
  // One program to a job, the dearest first: a few of them take the
  // driver seconds. In batches of five everything waited for the slowest of its
  // batch, and 99 programs took 17 s with most of the processor idle.
  const jobs=[],bulk=([o])=>(o.material.fragmentShader?.length??0)+(o.material.vertexShader?.length??0)
  const enlist=(items,target)=>{
    for(const item of items)jobs.push([item,target])
    jobs.sort((a,b)=>effort(b)-effort(a)||bulk(b)-bulk(a))
  }
  enlist(programs,g.mainTarget)
  // (the near rain of the light game falls on the finished picture, sopra.js: programs for the canvas, like the film)
  const canvas=[film,...g.optics.wetFilm?[g.optics.wetFilm]:[],...lite&&g.precipitation?.near?.meshes||[]]
  enlist(canvas,null)
  const textures=new Set()
  if(g.crashes?.wear?.image)textures.add(g.crashes.wear)
  for(const name of g.preloadMaps??[]){
    const t=g.u[name]?.value
    if(t?.isTexture&&t.image&&!t.isRenderTargetTexture)textures.add(t)
  }
  for(const item of programs){
    for(const entry of Object.values(item.material.uniforms??{})){
      const t=entry?.value
      if(t?.isTexture&&t.version>0&&t.image&&!t.isRenderTargetTexture&&!t.isDepthTexture&&!t.isCubeTexture)
        textures.add(t)
    }
  }
  // The bar goes by time, what has passed against what the longest job still needs. Counted by programs it stood at 95 % for up to 37 s.
  const began=clock(),busy=new Map(),pictures=darkroom().did
  let text='Preparing the light',next='',said=-9
  const share=machine.metal?.5:1
  // (most went up as soon as they were decoded, arrivi.js)
  const oben=t=>r.properties?.get(t)?.__version===t.version
  let files=0,unit=.45,known=4,reached=0,toSend=[...textures].filter(t=>!oben(t)).length,trouble=null,ring=()=>{}
  const tell=end=>{
    if(!progress)return
    const t=clock()-began,{left,did}=darkroom()
    let rest=0,queue=0,last=0
    for(const [job,[at,w]] of busy){
      // One that takes longer than expected comes closer more and more slowly instead of standing still.
      const all=w*unit,gone=clock()-at
      rest=Math.max(rest,gone<.75*all?all-gone:.25*all*Math.exp(1.5-2*gone/all))
      const name=word(job[0].name||job[0].material.name||'')
      if(name&&w-gone*.01>last&&t-said>1.6){last=w-gone*.01;next=name}
    }
    for(const job of jobs)queue+=effort(job)
    if(!pronto(0)){rest=Math.max(rest,resto());next=word(anticipo.name)??next}
    rest=Math.max(rest,queue*unit/lanes,left*Math.min(1,t/Math.max(1,did-pictures)))+toSend*.02
    // What only comes over the line (bodies, scans, stones): as long as the others took, so that the bar goes on while nothing else is left to do.
    const way=modelsLeft()+inViaggio()+inCava();files=Math.max(files,way)
    if(way)rest=Math.max(rest,way*Math.min(1.5,t/Math.max(1,files-way)))
    reached=end?1:Math.max(reached,Math.min(.985,t/(t+rest+.15)))
    if(next&&next!==text&&t-said>1.6){text=next;said=t}
    const v=end?1:reached*share // (on a Mac the second half belongs to the first draws)
    progress(v,v>.9?'Preparing the light':text,jobs.length?v+(share-v)*.6:share)
  }
  trace?.('ready to link',programs.length,textures.size)
  // While the page waits for the driver it does what will be wanted next (main.js) and sorts the bodies for a crash. Nobody waits for any of it.
  ;(async()=>{while(idle.length){await quando();idle.shift()?.()}await g.crashes?.anticipa?.(g)})().catch(e=>console.warn('idle',String(e)))
  // Drivers that report completion asynchronously compile on their own
  // threads: keep about as many programs in flight as the processor has.
  // Each submission restores the render target before yielding.
  // Three tracks the current program by material, so a shared material
  // must be fully queried before compiling its next instance variant.
  const owner=new Set()
  const overlap=!!r.extensions?.has?.('KHR_parallel_shader_compile')
  // (a Mac: three while Apple's compiler works. What it still knows from the last visit is back at once, and then three at a time only waited for the
  // clock, 190 programs with 10 ms and more each: eight, until one takes its time again)
  // (?metal=1 on a PC links like a PC: Windows' compiler under this rule took 29 of the 44 s of a first start here, and no Mac has it)
  let quick=0
  const mela=machine.metal&&/\bmetal\b|apple/i.test(machine.name)
  let lanes=!overlap?1:mela?3:Math.max(2,Math.min(24,(globalThis.navigator?.hardwareConcurrency??4)*3>>2))
  trace?.('pipeline',lanes)
  const hand=job=>{
    const [item,target]=job,material=item.material,label=item.name||material.name||'material '+material.id,at=clock(),w=effort(job)
    owner.add(material);busy.set(job,[at,w])
    const group=new T.Group()
    group.children=[item]
    const back=r.getRenderTarget()
    let task
    try{
      r.setRenderTarget(target)
      task=r.compileAsync(group,g.camera,scene)
    }finally{r.setRenderTarget(back)}
    trace?.('queued',label)
    task.then(()=>{
      trace?.('linked',label)
      const took=clock()-at
      if(mela&&overlap){quick=took<(lanes>3?.12:.045)?quick+1:0;lanes=quick>5?8:3}
      if(w>2||took>.3)unit+=(took/w-unit)*w/(known+=w)
      // The graphics driver has linked these, but reflection on the first
      // drawn object can still force a synchronous program log query.
      // Complete it outside the simulation, especially for crash effects.
      const program=r.properties?.get(material)?.currentProgram
      program?.getUniforms()
      program?.getAttributes()
      if(relay&&program&&isShort(material)&&!r.getContext().getProgramParameter(program.program,r.getContext().LINK_STATUS)&&rinuncia(material))jobs.push(job)
      trace?.('queried',label)
    }).catch(e=>{trouble??=e}).then(()=>{owner.delete(material);busy.delete(job);tell();ring()})
  }
  // One hand gives them out, the next as soon as one is done. Scanned stones and plants arrive meanwhile and join at
  // once, or theirs link in the middle of the first drive. With programs from the browser's cache all is linked before the
  // pictures are there: then it waits for those, 15 s at most.
  let linking=true
  const link=async()=>{
    let looked=clock(),slice=looked,until=0,quiet=0,still=1/0,end=0
    try{
      // The itch.io edition has been compiling these very programs since the page opened (anticipo.js). Once it is through, they are at hand.
      if(!pronto(0)){await attendi(0);trace?.('head start',anticipo.n[0],anticipo.why)}
      for(;;){
        if(trouble)throw trouble
        if(relay)anzi(g,!jobs.length)
        // (none is begun any more once somebody has chosen another road: the next page opens only when every program that was begun is finished, anticipo.js)
        const j=busy.size<lanes&&!parte()?jobs.findIndex(([o])=>!owner.has(o.material)):-1
        if(j>=0){
          hand(jobs.splice(j,1)[0])
          // Each costs the page some milliseconds: let it draw in between.
          if(clock()-slice>.012){await tick();slice=clock()}
          continue
        }
        const idle=!busy.size&&!jobs.length
        if(idle||clock()-looked>.4){
          const late=ease(part(gatherPrograms(main,seen)))
          looked=clock()
          if(late.length){programs.push(...late);enlist(late,g.mainTarget);quiet=0;continue}
        }
        if(idle){
          const coming=darkroom().left+modelsLeft()+inViaggio()+inCava() // (a Mac finishes the programs of the stones at their first draw, and that must not be in the drive; anywhere else a page quicker than the quarry showed the walls of whiteface as bare mortar)
          until||=clock()+15
          // (a Mac: as long as things keep arriving, a minute more at most. What came later would finish its program in the middle of the drive)
          if(machine.metal){end||=clock()+75;if(coming<still)until=Math.min(end,clock()+15);still=coming}
          if(coming)quiet=0
          if(coming?clock()>until:quiet++)break
        }
        await Promise.race([new Promise(resolve=>{ring=resolve}),nap(idle?100:400)])
        slice=clock()
      }
    }finally{linking=false}
  }
  const linked=link()
  const sent=new Map()
  let load=0
  const send=async list=>{
    for(const texture of list){
      if(oben(texture)){sent.set(texture,texture.version);continue}
      await tick()
      if(r.getContext().isContextLost())throw Error('WebGL context unavailable')
      sent.set(texture,texture.version)
      // The driver keeps a copy of all pixels in flight: let it catch up now and then.
      load+=peso(texture)
      r.initTexture(texture)
      if(load>128e6){load=0;await respiro(r.getContext())}
      trace?.('uploaded',texture.name||texture.id)
      toSend=Math.max(0,toSend-1)
    }
  }
  // Pixels go on arriving as well (bark and stone arrays, scans). Those that have
  // settled go up while the programs link, the rest at the end: the first frame
  // used to send them all, 100 MB and more.
  const upload=async()=>{
    await send(textures)
    for(let before=new Map();;){
      const last=!linking,now=new Map()
      for(const item of programs)for(const entry of Object.values(item.material.uniforms??{})){
        const t=entry?.value
        if(t?.isTexture&&t.version>0&&t.image&&!t.isRenderTargetTexture&&!t.isDepthTexture&&!t.isCubeTexture&&
          sent.get(t)!==t.version)now.set(t,t.version)
      }
      const list=[...now.keys()].filter(t=>last||before.get(t)===now.get(t))
      toSend=list.length
      await send(list)
      if(last)break
      before=now
      await Promise.race([linked,new Promise(resolve=>setTimeout(resolve,150))])
    }
  }
  const beat=progress&&setInterval(tell,250)
  beat?.unref?.()
  try{await Promise.all([linked,upload()])}finally{clearInterval(beat)}
  // Real routes: the building scan arrays and every village's buffers. No
  // shadow map exists yet: lend the empty far one, or the driver refuses
  // every one of these draws and the first real one pays for them.
  const u=g.u,far=g.farMap?.depthTexture,lent=far?['shadeDepth','shadeLast'].filter(k=>u?.[k]&&!u[k].value):[]
  for(const k of lent)u[k].value=far
  // (all of them, in every way the drive will use them: generale.js)
  let rest=[]
  if(machine.metal){const began=performance.now();let all=programs;try{all=generale(g,[...programs,...canvas],main,interior)}catch(e){console.warn('generale',String(e))}
    // (at most LONG for what rain, cockpit, race and crash need; the tools want all of it)
    rest=await prova(g,all,(v,odd)=>progress?.(.5+.5*v,odd?'Adapting to your graphics card':v<.5?'Preparing the light':'Lighting the road',1),globalThis.__scan==='half'?Infinity:LONG);trace?.('first draws',all.length-rest.length,Math.round(performance.now()-began),'later '+rest.length)}
  await warmRealBuildings(g.realBuildings,r,g.camera)
  for(const k of lent)if(u[k].value===far)u[k].value=null
  await arrivi.chiudi()
  r.getContext?.().scalo?.close()
  poi(g,()=>g.quiet?.()??true,rest).catch(e=>console.warn('poi',String(e)))
  if(relay)await rincorsa(g)
  tell(true)
  trace?.('warmed')
}

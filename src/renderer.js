import * as T from 'three'
import {boscoData} from './bosco.js'
import {SurfaceImages} from './surface-images.js'
import {prepareCoachView,beginCoachView} from './coach-lod.js'
import {riflesso,lacquer} from './vernice.js'
import {Specchio} from './specchio.js'
import {premi} from './impronta.js'
import {apri} from './neve.js'
import {Sagoma,sagomaUniforms} from './sagoma.js'
import {collectLamps} from './lamp-field.js'
import {PhotoLens} from './lens.js'
import {orbitCamera,flipped} from './orbit.js'
import {impactView} from './incident.js'
import {varco} from './varco.js'
import {colpo} from './colpo.js'
import {BarrierMeshes} from './rail-repair.js'
import {Lumi} from './lumi.js'
import {lampeggia} from './servizio.js'
import {LightRig,makeSky,common,surfaceFiles,fetchMaps,snapShadow,castDirection,rulla} from './light.js'
import {Rullo} from './rullo.js'
import {loadCockpit} from './cockpit.js'
import {Strapuntino,HOOD,SEAT} from './strapuntino.js'
import {Prua} from './prua.js'
import {habitatData,Nature} from './nature.js'
import {loadCrinale} from './crinale.js'
import {loadRealWater} from './real-water.js'
import {loadAcqua} from './acqua.js'
import {erigiCase} from './real-buildings.js'
import {erigiLuoghi} from './real-luoghi.js'
import {Sipario} from './sipario.js'
import {erigiLontano,orizzonte} from './real-far.js'
import {built as inland} from './vicinanza.js'
import {loadMonti,chiama} from './monti.js'
import {loadBalze} from './strapiombo.js'
import {loadLampGlass} from './lamp-glass.js'
import {ondaData} from './onda.js'
import {Riva} from './riva.js'
import {readRiva} from './riva-records.js'
import {profiles,renderPixelCap,screenScale,effectPlan,reflectionSchedule} from './fidelity.js'
import {reflectionBand} from './reflection-band.js'
import {signage} from './signage.js'
import {surfaceMaterials} from './surface.js'
import {terraLieve} from './lieve.js'
import {lite as leggera,rich,lavish,ricche,machine,apparecchio,filtro,contorni} from './leggero.js'
import {Contorni} from './contorni.js'
import {dettaglio} from './dettaglio.js'
import {largo} from './largo.js'
import {Landscape} from './landscape.js'
import {corridor} from './road.js'
import {RoadBands} from './road-bands.js'
import {vehicleData,Motor,lineup} from './motor.js'
import {vesti} from './allestimento.js'
import {ContactTrails} from './contact-trails.js'
import {Leaves} from './leaves.js'
import {Rainfall} from './weather.js'
import {Pioggia} from './pioggia.js'
import {Riflessi} from './riflessi.js'
import {specchietto,giro} from './specchietto.js'
import {CrashFX} from './crash-fx.js'
import {loadVillages} from './villages.js'
import {SunCache,shadowTarget,bareShadow} from './sun-cache.js'
import {scalo} from './sgombero.js'
import {arrivi} from './arrivi.js'
import {parco,fermo} from './parco.js'
import {intero,scarta,liste} from './risparmio.js'
import {intere,torna} from './pieno.js'
import {capofila} from './capofila.js'
import {Optics} from './optics.js'
import {Graffio} from './graffio.js'
import {Veli} from './velo.js'
import {outputExtent} from './reconstruct.js'
import {loadTunnels} from './tunnels.js'
import {Rival} from './rival.js'
import {loadForte} from './forte.js'
import {loadPorto} from './porto.js'
import {fleetKey,fetchFleet,fitView,models,mano} from './fleet.js'
import {loadCascata} from './cascata.js'
import {loadObservatory} from './osservatorio.js'
import {loadTiming} from './cronometro.js'
import {loadSprigs} from './sprigs.js'
import {loadIvy} from './ivy.js'
import {falesiaData} from './falesia.js'
import {pietraData} from './pietra.js'
import {argineData} from './argine.js'
import {SoilView} from './soil-view.js'
import {loadSottobosco} from './sottobosco.js'
import {loadErba} from './erba.js'
import {radici} from './radici.js'
import {loadWings} from './wings.js'
import {loadOche} from './oche.js'
import {setCoat} from './patina.js'
import {nevica,coltre} from './climate.js'
import {Glance} from './glance.js'
import {ripresa} from './ripresa.js'
import {loadStella} from './stella.js'
import {loadFunivia} from './funivia.js'
import {loadBridges} from './bridges.js'
import {loadBasin} from './basin.js'
import {parkedCars} from './parked.js'
import {realParked} from './real-parked.js'
import {misura,trapasso,lasciate} from './cambio.js'
import {Convoglio,cerchi,fondi} from './sosta.js'
import {respiro,fette} from './primo.js'
import {apriScarico} from './scarico.js'
import {CHUNK,farHeight,roadPoint,heading,curve,grade,bank,clamp,smooth,blendAll,forests,mix,real} from './route.js'
// Real routes have none of the fictional road's landmarks: the lake basin,
// village blocks, named bridges, tunnels, gondola, lighthouse, fort, harbour,
// observatory, waterfall. Each is replaced by an empty, inert stand-in.
const absent=()=>{const root=new T.Group();root.name='absent';const verb=/^(update|show|hide|set|dispose|tick|step|place|frame|render|prepare|reset|apply|attach|bind|follow|move|sync|clear|light|warm|weather|season|draw|stream|near|at|load|add|remove|use|enable|toggle|refresh|grow|build|start|stop)/
return new Proxy({root},{get:(t,k)=>k in t?t[k]:typeof k==='string'&&verb.test(k)?()=>{}:undefined})}
const fictional=(load,...args)=>real?absent():load(...args)

const V=T.Vector3, M=T.Matrix4,shadeAt=new T.Vector3()
// Which part of a sun map counts, round the road at d (light.js atHome()).
// Texels across the far map of the full game: 9 cm to 17 cm each.
const beyond=(view,r)=>Math.min(r.capabilities.maxTextureSize,view.cascade?10240:view.shadow>3000?8192:view.shadow>2000?6144:5120)
function homeOf(out,vp,d,h,wide,high){const p=roadPoint(d,0,h,shadeAt).applyMatrix4(vp.value);out.value.set(p.x*.5+.5,p.y*.5+.5,1/wide,1/high)}
const defaultViews=[
  {z:5.39,y:2.067,tilt:.147,fov:49.4},
  {z:7.8,y:3.34,tilt:.204,fov:54},
  {z:-.68,y:1.137,tilt:.039,fov:64},
  {z:-2.34,y:.76,tilt:.038,fov:65},
  {z:.18,y:1.105,tilt:.054,fov:64}
]
// Scene radiance is kept in half float: sun glints, sky and backlit leaves
// may exceed 1 and are rolled off by the film curve in optics.js.
function target(width,height,depth=false,mips=false,samples=0){
  return new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType,
    generateMipmaps:mips,
    minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,
    depthBuffer:true,
    depthTexture:depth?new T.DepthTexture(width,height,T.UnsignedIntType):null,
    samples
  })
}
function release(g){
  g.removeFromParent()
  g.traverse(o=>{if(o.userData.own)o.geometry.dispose()})
}
export class Renderer {
  constructor(canvas,report){
    this.canvas=canvas
    this.report=report
    this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false})
    capofila(this.r.getContext()) // (flat values come from the first corner: before anything is drawn)
    largo(this.r.getContext()) // (Display P3 where the screen has it)
    // Until the warm-up is through: pictures reach their textures by a copy on the card.
    // (it is Windows' Direct3D that keeps a second copy without this; a phone makes blocks of them, torchio.js)
    if(!apparecchio.blocks||/direct3d/i.test(machine.name))scalo(this.r.getContext())
    arrivi.apri(this.r);apriScarico(this.r)
    parco(this.r) // (fewer questions and calls per draw)
    liste(this.r.getContext()) // (a Mac: a list of corners that changes stops nobody, risparmio.js)
    if(rich)this.finezza=dettaglio(this.r.getContext()) // (textures as fine as the finished picture, not as the scene below it)
    this.r.info.autoReset=false
    this.r.setClearColor(0x89949e) // (until the first picture: draw() sets the shade of the hour)
    this.scene=new T.Scene()
    // Transform dynamic objects once, then reuse the results for every
    // shadow, paint, glass and asphalt pass in the same frame.
    this.scene.matrixWorldAutoUpdate=false
    // (real roads look out past 100 km from Whiteface; near sets the precision)
    this.camera=new T.PerspectiveCamera(51,1.77,.222,real?130000:6600)
    this.camera.layers.enable(1)
    this.camera.layers.enable(2)
    this.camera.layers.enable(3)
    this.camera.layers.enable(4)
    this.camera.layers.enable(5)
    this.camera.layers.enable(6)
    this.camera.layers.enable(7)
    this.camera.layers.enable(9) // Opaque foreground depth, main camera only
    this.stage=new T.Group()
    this.scene.add(this.stage)
    this.chunks=new Map()
    this.bands=new RoadBands(this.stage)
    this.barriers=new BarrierMeshes()
    this.scale=1
    this.adaptive=false
    this.mirrorScale=.712
    this.fine=true // Cinematic at its full size (main.js quality: only photo mode, stills and films)
    this.frame=0
    this.roadFrame=this.paintFrame=-5
    this.probeMark=-Infinity
    this.nextFace=0
    this.lightMark=-Infinity
    this.camIndex=0
    this.look=new Glance()
    this.view=profiles[0]
    this.data={}
    this.garage=new Map()
    this.partners=new Map()
    this.models=new Map()
    this.position=0
    this.lens=new PhotoLens()
  }
  gpuName(){
    try{
      const g=this.r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info')
      return String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)||'')
    }catch{return ''}
  }
  async prepare(index=0,redraw){
    const images=this.images=new SurfaceImages(apparecchio.halves,index,this.r.capabilities.maxTextureSize,redraw)
    // The scenery of the first picture (main.js sets where: this.from), for the preset it is drawn with. The worker makes it while this
    // thread sets up everything else; built here, in the first draw, it held the loading picture for two seconds more.
    const plan=profiles[index]??this.view,from=this.from||0
    this.landscape=new Landscape()
    this.landscape.configure(plan)
    this.landscape.lanes=Infinity;this.landscape.pair()
    this.landscape.warm(Math.floor(from/CHUNK))
    if(this.first)this.model(this.first).catch(()=>{}) // (on its way with the other files)
    let count=0
    const notify=()=>this.report?.(++count/(surfaceFiles.length+26))
    const [maps,data,habitat,lite,loam,windTable]=await Promise.all([
      // Two old sky panoramas that no shader reads any more: 96 MB on the card.
      fetchMaps([...surfaceFiles,'botany.webp'].filter(f=>!real||!/^(luce|tramonto)\./.test(f)),notify,images),
      vehicleData(0).then(v=>{notify();return v}),habitatData(),
      fetchFleet(vehicleData),boscoData().then(t=>{notify();return t}),ondaData().then(t=>{notify();return t})
    ])
    await respiro('files')
    maps.bosco={value:loam}
    maps.onda={value:windTable}
    this.trafficData=lite
    this.rival=new Rival(this.scene,lite)
    this.trafficPool=new Map()
    this.localCars=[]
    this.standby=Array.from(lite,()=>[])
    this.trafficLookup=t=>this.trafficPool.get(t)
    maps.signs={value:signage()}
    // Ground, bark and leaf atlases are seen at grazing angles along the
    // whole road. Desktop GPUs filter them at the hardware maximum.
    if(apparecchio.sharp){
      const top=this.r.capabilities.getMaxAnisotropy()
      for(const [key,{value:t}] of Object.entries(maps))
        if(t?.isTexture&&!['luce','tramonto','aretes'].includes(key))t.anisotropy=filtro(Math.max(t.anisotropy,top),key==='signs'?'lettere':/^(bark|schist|slate)$/.test(key)?'corteccia':'rumore')
    }
    this.preloadMaps=Object.keys(maps)
    this.rig=new LightRig(maps)
    this.u=this.rig.u
    this.u.trapasso=trapasso // (cambio.js: the dots of everything that dissolves move on with every frame)
    const cielo=this.rig.nubi?.prepare(this.r) // cloud noise, sky tables, programs
    // The big rock faces, 40 m to 3 km from the road. In the light game they are painted while the houses are built, after the sky; behind everything
    // else the start stood still for them, one to two seconds on a road that is new to the browser. (The full game paints for longer, with pauses
    // in which nobody else may draw.)
    chiama()
    let pronti;const resto=new Promise(k=>{pronti=k}),balze=this.balze=loadBalze(this.u),facce=leggera&&balze?Promise.resolve(cielo).then(()=>balze.prepare(this.r,plan,resto)):null
    facce?.catch(()=>{}) // (it is waited for below)
    await respiro('light')
    this.soil=new SoilView(this.u)
    this.sky=makeSky(this.u)
    this.scene.add(this.sky)
    this.trails=new ContactTrails(this.scene,this.u)
    this.leaves=new Leaves(this.scene,this.u)
    this.precipitation=new Rainfall(this.scene,this.u)
    this.pioggia=new Pioggia(this.u,this.scene) // shared wet/puddle/rainRate uniforms, lens drops
    this.crashes=new CrashFX(this.scene,this.u);this.crashes.world=this
    this.u.crashLight={value:this.crashes.heat}
    await respiro('air')
    const [villages,bridges,basin,cockpit,tunnels,funivia,stella,forte,wings,porto,ivy,sprigs,cascade,observatory,timing,understory,relief,strata,bankBeds,crinale,lampGlass,coast]=await Promise.all([
      fictional(loadVillages,this.u,this.r,images),fictional(loadBridges,this.u,images),real?.water!=null?loadBasin(this.u,true):fictional(loadBasin,this.u),apparecchio.cabin?loadCockpit(this.u):new Strapuntino(this.u,loadCockpit),
      fictional(loadTunnels,this.u,images),fictional(loadFunivia,this.u),fictional(loadStella,this.u,images),fictional(loadForte,this.u,images),real?loadOche(this.u):loadWings(this.u),fictional(loadPorto,this.u),loadIvy(this.u),fictional(loadSprigs,this.u,habitat),fictional(loadCascata,this.u),fictional(loadObservatory,this.u),loadTiming(this.u),loadSottobosco(this.u),falesiaData(),pietraData(),argineData(),loadCrinale(this.u),loadLampGlass(this.u),real?[0,1,2].map(()=>new Float32Array(0)):readRiva()
    ].map(pending=>Promise.resolve(pending).then(result=>{notify();return result})))
    this.crinale=crinale
    this.lampGlass=lampGlass
    this.scene.add(crinale.root,lampGlass.root)
    await respiro('scenery')
    // Real routes: lakes at their own levels, the Hudson, streams and falls.
    // (what takes long is built in slices, primo.js: behind the front page a pointer and a key are answered at once)
    const acqua=loadAcqua(this.u,true);if(acqua)await fette(acqua.passi);this.acqua=acqua;await respiro('lakes')
    const realWater=loadRealWater(this.u);await respiro('brooks')
    if(acqua)this.scene.add(acqua.root)
    if(realWater)this.scene.add(realWater)
    basin.idle=!!acqua
    const realBuildings=await fette(erigiCase(this.u))
    if(realBuildings)this.scene.add(realBuildings)
    this.realBuildings=realBuildings
    await respiro('houses')
    // shops, civic places, street furniture, masonry parapets
    const luoghi=this.luoghi=await fette(erigiLuoghi(this.u,realBuildings))
    if(luoghi)this.scene.add(luoghi)
    await respiro('places')
    if(realBuildings||luoghi)this.sipario=new Sipario(this.scene,[realBuildings,luoghi])
    await respiro('far houses')
    // Parked cars and the traffic, melted for the distance while the rest loads.
    if(realBuildings)this.realParked=realParked(this.scene,lite,this.u,common,realBuildings)
    await respiro('parked cars')
    if(real)this.convoglio=new Convoglio(this.scene,lite,this.u,common,models.flatMap((m,i)=>m.traffic&&lite[i]?[i]:[]))
    await respiro('traffic')
    const realFar=await fette(erigiLontano(this.u))
    if(realFar)this.scene.add(realFar)
    if(leggera)(orizzonte()??{}).camera=this.camera // (what the land hides: looked at anew as this one moves)
    await respiro('far land')
    const monti=loadMonti(this.u,leggera?orizzonte():null) // the mountains beyond it, Lake Placid, and the map of what grows there
    if(monti)this.scene.add(monti.root)
    await respiro('mountains')
    if(balze)this.scene.add(balze.root)
    await respiro('rock faces')
    this.forte=forte
    this.wings=wings
    this.porto=porto
    this.understory=understory
    this.ivy=ivy
    this.sprigs=sprigs
    this.cascade=cascade
    this.observatory=observatory
    this.timing=timing
    this.scene.add(observatory.root,timing.root)
    basin.root.add(forte.root,wings.root,porto.root)
    if(real)this.scene.add(wings.root) // (the geese of the real roads need no lake)
    this.stella=stella
    this.funivia=funivia
    this.villages=villages
    this.bridges=bridges
    this.tunnels=tunnels
    this.basin=basin
    basin.crossings=bridges.root
    // The real skyline (far grids) stands in the river mirror too: the
    // Hudson must reflect its far shore, not only the sky.
    basin.shores=[this.stage,crinale.root,...(realFar?[realFar]:[]),...(balze?[balze.root]:[])]
    this.cockpit=cockpit
    this.scene.add(villages.root,bridges.root,basin.root,cockpit.root,tunnels.root,funivia.root,stella.root)
    this.materials=surfaceMaterials(this.u)
    // While the game runs the ground wears the short words of the light game in the wet road (mirror): nobody tells the two apart there, and the
    // long ones took .5 ms of it at 4K, .35 at 1440p. The mesh is only for the list of programs (warmup.js), no camera sees its layer.
    if(real&&!leggera){
      const h=this.materials.hill,terra=this.terra=new T.ShaderMaterial({vertexShader:h.vertexShader,fragmentShader:common+terraLieve,uniforms:h.uniforms,side:h.side})
      const tri=new T.BufferGeometry();tri.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
      const m=new T.Mesh(tri,terra);m.name=terra.name='Ground in the wet road';m.layers.set(30);m.frustumCulled=false;this.scene.add(m)
    }
    await respiro('ground')
    this.nature=new Nature(habitat,this.u,this.landscape,relief,strata,bankBeds)
    await respiro('plants')
    this.nature.view=this.view
    this.nature.density=this.view.density
    this.u.sight.value=this.view.sight
    this.landscape.configure(plan)
    basin.nature=this.nature
    basin.sky=this.sky
    basin.scene=this.scene
    this.riva=new Riva(habitat,this.u,coast)
    this.scene.add(this.riva.root,this.nature.root,ivy.root,sprigs.root,cascade.root,understory.root)
    await respiro('shore')
    // Real routes: GPU grass (src/erba.js) replaces the scatter and flora tufts.
    this.erba=loadErba(this.u,this.nature,understory,acqua?.masks,realBuildings)
    if(this.erba)this.scene.add(this.erba.root)
    await respiro('grass')
    // Root flares and roots of the near trees, laid on the ground map of the grass.
    this.radici=radici(this.u,this.erba)
    if(this.radici)this.scene.add(this.radici.root)
    fermo(acqua?.root,this.nature.root,understory.root)
    await respiro('roots')
    this.shadowCamera=new T.OrthographicCamera(-55,55,33,-33,1,300)
    this.sunCache=new SunCache()
    this.lumi=real&&new Lumi(this.u);this.lumiAt=new V() // lamp pools and the car's shadow (light)
    // Far cascade: 760 m across the light, ~1 km along the ground at
    // this elevation. Snapped to its own texels and refreshed every 60 m.
    this.farCamera=new T.OrthographicCamera(-380,380,238,-238,1,1900)
    this.farMap=shadowTarget()
    this.farSpare=shadowTarget();this.farVP=new T.Matrix4();this.farPart=0
    this.farMark=-Infinity
    // Give the comparison texture storage (cleared to "lit") before any
    // program samples it, including presets that never use the cascade.
    this.r.setRenderTarget(this.farMap);this.r.clear();this.r.setRenderTarget(null)
    this.u.shadeFar.value=this.farMap.depthTexture
    // The light game on real roads: three maps that roll along with the car. Contact, main, wide: texels across.
    this.rullo=rulla?new Rullo(this.r,this.u,apparecchio.shadows(machine.power,rich).map(n=>Math.min(n,this.r.capabilities.maxTextureSize))):null
    if(this.rullo)this.shadowTex=this.rullo.levels[1].map
    // The full game keeps the fine map near the car, and beyond it one that rolls: 900 m across, on every preset.
    this.lunga=real&&!rulla?new Rullo(this.r,this.u,beyond(this.view,this.r)):null
    this.shadowDepth=new T.MeshDepthMaterial({side:T.DoubleSide})
    this.shadowDepth.colorWrite=false
    this.mirrorTex=target(720,405,false,true)
    this.mirrorTex.texture.anisotropy=8 // pioggia: streaked lamps in the wet road
    this.mirrorCamera=new T.PerspectiveCamera()
    this.mirrorCamera.layers.enable(3)
    this.mirrorCamera.layers.enable(4)
    this.mirrorCamera.layers.enable(5)
    this.mirrorCamera.layers.enable(8)
    this.riflessi=new Riflessi(this.u)
    this.riflessi.attach(this.scene,this.mirrorCamera)
    this.riflessi.enabled=real
    // The hill silhouettes baked into the sky are sufficient in shallow puddles.
    this.u.mirrorMap.value=this.mirrorTex.texture
    // Real roads keep the cube in half float: a strip of October sky in the
    // paint must stay several times brighter than the trees beside it.
    this.cubeTarget=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
      type:real?T.HalfFloatType:T.UnsignedByteType})
    // Where each face was taken, and the road's normal under the car, for the
    // parallax of the reflections (mondo() in src/vernice.js).
    Object.assign(this.u,riflesso)
    if(lacquer){Object.assign(this.u,sagomaUniforms());this.sagoma=new Sagoma(this.u,this.r)}
    this.cubeCam=new T.CubeCamera(.11,1300,this.cubeTarget)
    this.u.probe.value=this.cubeTarget.texture
    this.cubeCam.layers.enable(1)
    this.cubeCam.layers.enable(3)
    if(lacquer)this.cubeCam.layers.enable(5) // passing cars show in the doors
    this.specchio=new Specchio()
    this.specchietto=specchietto() // (the light game: a dozen things in the mirrors instead of the whole roadside)
    this.giro=giro() // (the full one: the same for the paint and for the driver's mirrors)
    this.data[0]=data
    await respiro('cameras')
    await Promise.all([cielo,monti?.ready])
    await respiro('sky');pronti();await(facce??balze?.prepare(this.r,plan));if(balze?.bosco&&this.nature.lontano)this.nature.lontano.rupi=balze.bosco;await respiro('faces')
    await this.changeCar(this.first||0) // (main.js: the car of the player at once, not the Verona first and that one after it)
    await respiro('car')
    this.setupPost()
    this.resize()
    this.watchGrid();await respiro('passes')
    await Promise.race([this.landscape.settled(),new Promise(done=>setTimeout(done,8000))])
    this.landscape.single();await respiro('ground')
    this.stream(from,true,plan)
    notify()
  }
  model(id){
    if(this.data[id])return Promise.resolve(this.data[id])
    if(!this.models.has(id))this.models.set(id,vehicleData(id).then(model=>this.data[id]=model)
      .finally(()=>this.models.delete(id)))
    return this.models.get(id)
  }
  // The light body of a car that does not come with the start (fleet.js, tardi). Asked for once; whoever needs it now goes without.
  lieve(id){
    if(this.trafficData[id])return Promise.resolve(this.trafficData[id])
    const way=this.attese??=new Map()
    if(!way.has(id))way.set(id,vehicleData(id,true).then(d=>this.convoglio?fondi(d):d).then(d=>this.trafficData[id]=d).finally(()=>way.delete(id)))
    return way.get(id)
  }
  async changeCar(id,tint=lineup[id].tint){
    if(!this.data[id]||!this.trafficData[id])await Promise.all([this.model(id),this.lieve(id)])
    prepareCoachView(this.data[id])
    this.crashes?.reset()
    this.cockpit?.repair?.()
    if(this.car){
      this.crashes?.prepareBodies?.([this.data[id]])
      this.car.removeFromParent()
      this.reflector.removeFromParent()
    }
    // Keep at most one pair per model. Disposing the last owner of the
    // full paint program used to make the driver relink the whole glass
    // and wheel shader during the first frame of every garage change.
    // CrashFX still owns and detaches the per-run deformed shell.
    let pair=this.garage.get(id)
    if(!pair){
      const car=new Motor(this.data[id],this.u,common,tint,this.data[0])
      car.traverse(o=>o.layers.set(2))
      car.renderOrder=-40
      // Match the exact shell projection, but run no paint, light or
      // cabin shader behind the outer skin. The bias accommodates independent
      // depth rounding in the colour program. Dented cars bypass this pass.
      const z=new T.Mesh(car.shell.geometry,new T.ShaderMaterial({
        side:T.DoubleSide,colorWrite:false,uniforms:car.params,defines:{...car.material.defines}, // (LITE decides which names its vertex text brings along)
        polygonOffset:true,polygonOffsetFactor:.23,polygonOffsetUnits:8,
        vertexShader:car.material.vertexShader,
        fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
      }))
      z.layers.set(9);z.visible=false;z.renderOrder=-35
      z.name='Shell depth'
      car.shell.add(z)
      car.cover=z
      // The puddle pass only needs a lighter silhouette.
      const reflector=new Motor(this.trafficData[id],this.u,common,tint)
      reflector.traverse(o=>o.layers.set(8))
      reflector.renderOrder=-38
      pair={car,reflector}
      this.garage.set(id,pair)
    }
    this.car=pair.car
    this.reflector=pair.reflector
    this.car.setPaint(tint)
    this.reflector.setPaint(tint)
    this.scene.add(this.car,this.reflector)
    this.trails.reset()
    this.force=true
  }
  setFidelity(view,scale,mirrorScale,adaptive=false){
    if(view!==this.view){
      this.view=view
      this.nature.view=view
      this.nature.density=view.density
      misura(view)
      this.u.sight.value=view.sight
      this.landscape.configure(view)
      this.balze?.thin(view.plants)
      this.index=undefined
      this.force=true
    }
    if(!adaptive&&this.adaptive&&this.sunCache.resolution!==view.shadow)this.force=true
    this.adaptive=adaptive
    const {paint,atlas}=effectPlan(view,scale,adaptive),size=lavish?Math.max(384,paint):paint // (a door is 700 points long at 4K, and shows a quarter of a face)
    this.sunCache.resolution=atlas
    this.sunCache.parts=view.locked?4:2
    this.specchio?.enable(lacquer&&(view.probe>=320||lavish&&!!this.specchietto)) // (rich: the light game on a strong Mac)
    if(this.cubeTarget.width!==size){
      this.cubeTarget.setSize(size,size)
      this.probeMark=-Infinity
    }
    this.scale=scale
    this.mirrorScale=mirrorScale
    // (Low and Medium keep the maps alone: they draw fewer pixels than such a shadow is wide)
    // (a strong Mac has it for its leaves: it is what makes them lie on each other, fronda-ricca.js)
    this.graffio?.set(ricche?8:view.air>1.3?12:view.air>=1?8:0,ricche||view.air>=1?1:0)
    this.resize()
  }
  resize(exportPixels=0){
    this.width=Math.max(2,this.canvas.clientWidth);this.height=Math.max(2,this.canvas.clientHeight)
    const ratio=this.width/this.height
    const fit=scale=>screenScale(this.width,this.height,devicePixelRatio,scale,renderPixelCap(this.view,this.fine))
    const factor=exportPixels?Math.min(4096/Math.max(this.width,this.height),Math.sqrt(exportPixels/(this.width*this.height))):fit(this.interi?this.view.scale||1:this.scale)
    const w=Math.max(2,Math.round(this.width*factor)),h=Math.max(2,Math.round(this.height*factor))
    this.camera.aspect=ratio
    this.camera.updateProjectionMatrix()
    // Canvas and history stand on the display's own pixels, whatever the scene is drawn
    // with (reconstruct.js): parked or driving, no step of the resolution touches them.
    const [dispW,dispH]=this.grid()
    const [outW,outH]=exportPixels||this.reconstruct===false?[w,h]:outputExtent(w,h,dispW,dispH,this.view)
    const canvasMoved=this.canvas.width!==outW||this.canvas.height!==outH
    if(canvasMoved){this.r.setSize(outW,outH,false);this.waiting=false;this.blank=true}
    // Dynamic resolution: the scene target is allocated once at the top scale of the
    // preset and only the viewport moves, so a step costs nothing and keeps the history.
    let W=w,H=h
    if(!exportPixels){
      const top=fit(this.view.scale||1)
      W=Math.max(w,Math.round(this.width*top));H=Math.max(h,Math.round(this.height*top))
    }
    const t=this.mainTarget
    const reallocated=canvasMoved||t.width!==W||t.height!==H
    if(t.width!==W||t.height!==H)t.setSize(W,H)
    t.viewport.set(0,0,w,h);t.scissor.set(0,0,w,h);t.scissorTest=W!==w||H!==h
    this.sceneHeight=h
    ;(this.u.righe??={value:h}).value=h // (twigs of a pixel, vegetation.js)
    const {detail:density}=effectPlan(this.view,this.scale,this.adaptive,exportPixels)
    this.optics.resize(w,h,density,outW,outH,W,H)
    // Resolve subpixel rails and wires while stopped. During a drive the
    // temporal resolve and the dynamic resolution budget share this work.
    let ms=exportPixels?Math.max(.748,this.mirrorScale):this.mirrorScale
    // Cinematic driving: size the wet-road mirror on the display grid, not
    // the supersampled scene target. Its rough, rippled lookup cannot show
    // more than display pixels, and at 4K it was larger than the screen.
    // [pioggia] On real roads one texel for every pixel of the display: a pool is a mirror.
    // .6 of that while the game runs (the lamps have columns of their own, riflessi.js): it cost 14 ms at 4K. At half, a pole in a pool had teeth.
    if(this.view.locked&&this.adaptive&&!exportPixels)ms=(real?this.mirrorShare??.6:ms)*Math.min(1,dispW/W)
    const [bw,bh]=(this.view.locked||this.view.lite)&&this.adaptive?[W,H]:[w,h]
    if(real)ms=Math.max(ms,(this.view.lite?apparecchio.mirror:400)/bh) // fewer lines stand as blocks in the puddles
    const mw=Math.max(144,Math.round(ms*bw)),mh=Math.max(108,Math.round(ms*bh))
    const anew=this.mirrorTex.width!==mw||this.mirrorTex.height!==mh
    if(anew)this.mirrorTex.setSize(mw,mh)
    this.riflessi.fine=this.view.density>=1.5
    // A resolution change needs a fresh road mirror. It leaves the actual
    // positions of the sun, probe and vehicle unchanged. Preserve those
    // maps rather than rebuilding the entire cube on the first throttle.
    // (In the light game the mirror keeps its size, and a step comes when the card is late already: no extra work then.)
    if(anew||!this.view.lite||exportPixels)this.mirrorMark=-Infinity
    if(reallocated||exportPixels)this.optics.valid=false
  }
  // The canvas in pixels of the screen. On a scaled desktop the rounded size in CSS
  // pixels is now and then one off, and the browser would resample the whole picture.
  grid(){
    const w=this.width*devicePixelRatio,h=this.height*devicePixelRatio,d=this.device
    return d&&Math.abs(d[0]-w)<2&&Math.abs(d[1]-h)<2?d:[Math.round(w),Math.round(h)]
  }
  watchGrid(){
    try{
      new ResizeObserver(([e])=>{
        const b=e.devicePixelContentBoxSize?.[0],was=this.grid()
        if(!b||this.lost)return
        this.device=[b.inlineSize,b.blockSize]
        const now=this.grid()
        if(was[0]!==now[0]||was[1]!==now[1])this.resize()
      }).observe(this.canvas,{box:'device-pixel-content-box'})
    }catch{}
  }
  // True when this frame had to build road chunks. (view: before the first picture that of the preset it will be drawn with. With the one from the constructor
  // a phone laid out two pieces of road too many, threw them away and had to work them out again on this thread as soon as the car moved)
  stream(d,jump=false,view=this.view){
    const c=Math.floor(d/CHUNK)
    if(this.index===c&&!jump)return false
    let built=false
    this.index=c
    this.landscape.warm(c)
    const {road,rear}=view
    for(const [k,g] of this.chunks)if(k<c-rear||k>c+road){
      this.chunks.delete(k);release(g)
    }
    // (inland: no road through the air past a summit, vicinanza.js)
    for(let i=Math.max(c-rear,inland[0]);i<=Math.min(c+road,inland[1]);i++)if(!this.chunks.has(i)){
      const g=corridor(i*CHUNK,this.materials,this.landscape.take(i))
      this.chunks.set(i,g);built=true
      this.stage.add(g)
      g.updateMatrixWorld(true)
      g.traverse(node=>{node.matrixAutoUpdate=false;node.matrixWorldAutoUpdate=false})
    }
    this.bands.sync(this.chunks,c,road,!jump)
    return built
  }
  visible(d,back,ahead){
    for(const [i,g] of this.chunks){
      const offset=i*CHUNK-d
      g.visible=offset<ahead&&offset+CHUNK> -back
      const {panel,farCount,works,worksCount,bankDepth}=g.userData
      if(bankDepth)bankDepth.visible=g.visible&&offset>=-223&&offset<203
      const far=offset>(lavish?165:71)*this.view.verge||offset< -153*this.view.verge
      if(g.visible&&panel)panel.drawRange.count=far?farCount:Infinity
      if(g.visible&&works){
        const {contour,worksFull}=g.userData
        const distant=contour&&this.adaptive&&this.longRails!==false&&Math.abs(offset)>230&&
          works.boundingSphere.distanceToPoint(this.camera.position)>Math.max(156,(this.sceneHeight||this.mainTarget.height)*.225)
        works.drawRange.start=distant?worksFull:0
        works.drawRange.count=distant?contour:far?worksCount:worksFull
      }
    }
  }
  setupPost(){
    this.mainTarget=target(1,1,true,false,contorni)
    this.contorni=new Contorni(this)
    this.optics=new Optics(this.mainTarget,this.u)
    this.precipitation.near?.join(this.optics,this.pioggia.plume) // (before anything is drawn: sopra.js)
    this.graffio=new Graffio(this.u);this.graffio.velo=new Veli(this.camera) // (crash-fx.js brings its own with the first blow, the mist of the wheels is there before)
    this.optics.cars=this.localCars // the resolve follows each of them (optics.js follow)
    this.motion=true
  }
  updateCar(s,shutter=false){
    const {d,l,vel}=s
    const a=heading(d)+(s.yaw||0)
    this.car.position.copy(roadPoint(d,l,-.00117*l*l+.009))
    riflesso.scia.value=.07*(vel||0)
    this.car.rotation.set(Math.atan(grade(d)),-a,Math.atan(bank(d)),'YXZ')
    if(s.volo){this.car.position.copy(s.volo.o);this.car.quaternion.copy(s.volo.q)} // off the road: ruzzola.js has it
    const brake=s.brakeLight??s.brake??0,light=Math.max(this.u.under.value,s.lamps||0,this.u.dusk.value*.62,this.u.rainCloud.value*.895)
    this.car.pose(s.rearWheel??s.wheel??0,s.steer||0,s.pitch||0,s.roll||0,s.heave||0,brake,light,s.reverseLight,s.frontWheel,s.ride,shutter?s:null)
    setCoat(this.car.params,s)
    this.car.updateAero?.(s)
    // The driver has swept his car. While it stands in falling snow a new cover grows, driving off the wind takes it (climate.js). A new drive begins swept.
    if(this.u.snowCover?.value>.01&&this.u.playerPos)apri(this.u.playerPos.value.x,this.u.playerPos.value.z)
    if(this.car.params.rest){const t=s.time??0,dt=t-(this.posata??t);this.posata=t;this.manto=dt<0?0:nevica(this.manto??0,Math.min(.1,dt),vel??0,this.u.snowfall?.value??0);this.car.params.rest.value=coltre(this.manto)}
    // A minute under October trees leaves a leaf or two on the roof and deck.
    premi(0,this.car.data,this.crashes?.player?.scocca,s.volo)
    if(this.car.params.leaves)this.car.params.leaves.value=Math.min(.075,(s.time??0)*.0011)*(1-(this.u.snowCover?.value??0))
    this.car.updateMatrixWorld()
    this.u.roadUp.value.set(0,1,0).applyQuaternion(this.car.quaternion)
    const buddy=this.reflector
    buddy.position.copy(this.car.position)
    buddy.quaternion.copy(this.car.quaternion)
    buddy.params.paintRGB.value.copy(this.car.params.paintRGB.value)
    buddy.params.coachFinish.value.copy(this.car.params.coachFinish.value)
    buddy.pose(s.rearWheel??s.wheel??0,s.steer||0,s.pitch||0,s.roll||0,s.heave||0,brake,light,s.reverseLight,s.frontWheel,s.ride,shutter?s:null)
    buddy.updateMatrixWorld()
    const u=this.u
    u.playerPos.value.copy(this.car.position);u.playerDir.value.set(Math.sin(a),0,-Math.cos(a))
    u.brakePower.value=brake;u.lampsOn.value=light
    u.forest.value=blendAll(d,forests,76)
  }
  // A second driver has the same bodywork and deformation mesh as the
  // local car. Both can select the same model: their paint, wheel frames,
  // glass and damage must still be independent. Reuse prepared geometry.
  partner(t){
    const id=t.id
    if(!this.data[id]){
      if(!t.requested){
        t.requested=true
        this.model(id).catch(()=>{}) // retain the small model on a failed transfer
      }
      return null
    }
    if(!this.partners.has(id)){
      const own={...this.u,playerPos:{value:new V()},playerDir:{value:new V(0,0,-1)},odometer:{value:t.d}}
      const car=new Motor(this.data[id],own,common,t.tint,this.data[0])
      car.params.surfaceTag.value=.78
      this.partners.set(id,car)
    }
    return this.partners.get(id)
  }
  // An opponent has his own car (order: officina.js). It is built once, while a
  // menu is open (allestimento.js, allena), and waits for the next race.
  racer(t){
    if(!t.order||this.stable===null)return null
    // (by driver and car: in snow somebody takes another one, race.js. A body that comes late is asked for, until then he is not drawn.)
    const id=fleetKey(t),key=t.name+id
    if(!this.trafficData[id]){this.lieve(id).catch(()=>{});return null}
    let car=(this.stable??=new Map()).get(key)
    if(!car){
      car=new Motor(this.trafficData[id],this.u,common,t.tint)
      if(!car.material.fragmentShader.includes('disegno[')){this.stable=null;return null} // a paint program that knows no orders
      vesti(car,t.order,t.id);this.stable.set(key,car)
    }
    return car
  }
  updateTraffic(s,orbit,shutter=false){
    const cars=this.trafficPool,lights=this.u.cars.value,axes=this.u.axes.value
    const list=s.nearby??[]
    const back=this.look.enabled||this.incident?278:this.camIndex===4?146:26
    // Real roads: a whole car only near by, its melted form as far as it is seen (sosta.js).
    // What drives toward you no longer comes out of nothing at 278 m.
    const lines=this.sceneHeight||this.mainTarget.height,fila=real&&!s.film&&!s.competing&&this.convoglio
    if(this.convoglio)this.convoglio.root.visible=!!fila
    const reach=cerchi(lines,this.view.plants,this.view.plants<.3?45:70),far=fila?fila.survey(s,orbit?1e4:back):null
    if(fila)fila.radii(reach)
    const visible=t=>t.active&&Math.abs(t.d-s.d)<278&&(t.d>s.d-back||orbit)&&(!far||t.remote||!t.via||t.via.r<reach[0]*(cars.has(t)?1.2:1.1))
    for(const [t,car] of cars)if(!visible(t)||!list.includes(t)){
      if(car.data.lite&&!car.ordine)this.standby[car.data.variant??t.id].push(car)
      car.removeFromParent()
      cars.delete(t)
    }
    let count=0
    for(const t of list){
      if(!visible(t))continue
      let car=cars.get(t)
      const partner=t.remote?this.partner(t):null
      if(partner&&car?.data.lite&&!car.panelDamage){
        car.removeFromParent()
        this.standby[t.id].push(car)
        car=null
      }
      if(!car){
        const index=fleetKey(t)
        if(!partner&&!this.trafficData[index]){this.lieve(index).catch(()=>{});continue}
        car=partner||this.racer(t)||this.standby[index].pop()||new Motor(this.trafficData[index],this.u,common,t.tint)
        if(!car.ordine)car.setPaint(t.tint,mano(index,t.tint))
        car.traverse(o=>o.layers.set(5))
        this.scene.add(car)
        cars.set(t,car)
      }
      const a=heading(t.d)+(t.sign<0?Math.PI:0)+t.yaw
      // (a tyre stands flat on the road, a few millimetres in it, not on it)
      roadPoint(t.d,t.l,-.00117*t.l*t.l+(real?-.003:.009),car.position)
      car.rotation.set(Math.atan(grade(t.d))*t.sign,-a,Math.atan(bank(t.d))*t.sign,'YXZ')
      if(!car.data.lite){
        car.params.playerPos.value.copy(car.position)
        car.params.playerDir.value.set(Math.sin(a),0,-Math.cos(a))
        car.params.odometer.value=t.d
        setCoat(car.params,s)
        car.updateAero?.({time:t.time,vel:t.speed,brake:t.brake,ride:t.visualRide})
      }
      car.poseTraffic(t,t.flash?1:this.u.lampsOn.value,shutter)
      car.updateMatrixWorld()
      if(count<lights.length&&(!far||t.remote)){
        this.localCars[count]=car
        lights[count].set(car.position.x,car.position.y,car.position.z,car.params.brake.value)
        axes[count].set(Math.sin(a),0,-Math.cos(a))
        premi(count+1,car.data,this.crashes?.traffic?.get(t)?.panels.scocca)
        count++
      }
    }
    // The road shades the six nearest, whole or melted.
    if(far){
      const from=count
      for(const t of far){
        if(count>=lights.length||t.via.r>300)break
        const {pos,a}=t.via,car=cars.get(t)
        this.localCars[count]=car??t.via
        if(car)fila.scie.set(t,car)
        lights[count].set(pos.x,pos.y,pos.z,car?car.params.brake.value:t.brakeLight??t.brake??0)
        axes[count].set(Math.sin(a),0,-Math.cos(a))
        premi(count+1,this.trafficData[fleetKey(t)])
        count++
      }
      const lit=far.slice(0,count-from)
      fila.fill(s,Math.min(900,this.view.sight),t=>cars.has(t),t=>lit.includes(t))
    }
    this.localCars.length=count
    while(count<lights.length)lights[count++].set(1e4,0,1e4,0)
    // Static parked cars along the village kerbs (src/parked.js).
    if(this.trafficData)(this.parked??=parkedCars(this.scene,this.trafficData,this.u,common)).update(s)
    // Real routes: drives, lots, pull-offs (src/real-parked.js).
    if(this.realParked){this.realParked.sosta.root.visible=!this.noParked;if(!this.noParked)this.realParked.update(s,lines,this.view.plants,this.rullo&&this.specchietto?this.camera:null)}
  }
  // The picture looks away from the road ahead (a spin seen from the seat, the camera of a tool): the wood is
  // needed on all sides, or half dissolved cards stand there without the meshes that belong to them.
  turned(d){
    const e=this.camera.matrixWorld.elements,a=heading(d),c=(e[10]*Math.cos(a)-e[8]*Math.sin(a))/(Math.hypot(e[8],e[10])||1)
    return this.away=c<(this.away?.8:.6)
  }
  // The cars under way with a body, whole or melted (sosta.js).
  get underway(){return this.convoglio?.root.visible?this.convoglio.scie:this.trafficPool}
  positionCamera(s,orbit){
    const cam=this.camera,aspect=cam.aspect
    const v=fitView(this.car?.data?.model,this.camIndex,defaultViews[this.camIndex])
    const glance=this.look.enabled&&!orbit
    const cutaway=!orbit&&!glance&&varco(this,s,impactView(s)) // (a place from where one sees the car, whatever grows there)
    this.incident=!!cutaway
    if(cutaway)orbit=cutaway
    const seated=orbit?.seat?orbit:null
    const driving=!!seated||this.camIndex===4&&!orbit&&!this.look.rear
    cam.near=driving?.077:.222
    const relAspect=clamp(1.57/aspect,1,2.4)
    if(cam.view?.enabled)cam.clearViewOffset()
    ripresa.step(s,this.camIndex,this.force||!!orbit)
    if(orbit&&!seated){
      orbitCamera(cam,s,this.car.position,orbit)
    }else if(glance&&!driving){
      this.look.position(cam,s,this.car.position,this.camIndex)
    }else if(this.camIndex>=2)ripresa.mount(cam,s,this.car.position,v,relAspect)
    else ripresa.place(cam,s,this.car.position,v,relAspect,this.camIndex)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    this.u.eyePos.value.copy(cam.position)
    this.car.visible=!driving&&(!!orbit||glance||this.camIndex<3)
    this.cockpit.root.visible=driving
    ;(this.prua??=new Prua(this.scene)).update(this.car,driving) // (a car that came after the first six shows its own bonnet through the screen)
    if(driving){
      this.cockpit.update(s,cam,this.car,seated,glance?this.look.angle:0)
      // (the dials go to the card now: at their first use, in the middle of the scene, a Mac has to put away the whole picture and fetch it back)
      for(const t of this.cockpit.screens??[])if(t.version!==t.userData.sent){t.userData.sent=t.version;this.r.initTexture(t)}
    }
    if((!orbit||cutaway)&&colpo.camera(cam,this.camIndex)){cam.updateProjectionMatrix();cam.updateMatrixWorld();this.u.eyePos.value.copy(cam.position)}
  }
  shadow(plan){
    const u=this.u,c=this.shadowCamera
    this.shadowTex=plan.target
    if(plan.first){
      const center=roadPoint(plan.anchor+39,0,3.8) // (12 m more than homeOf() below: the car goes on 23 m with each map)
      const dir=castDirection(u) // the true sun on real roads
      c.position.copy(center).addScaledVector(dir,142)
      c.lookAt(center);c.updateMatrixWorld()
      snapShadow(c,this.shadowTex.width,this.shadowTex.height)
      plan.vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    }
    const old=this.scene.overrideMaterial,now=u.clock.value
    this.scene.overrideMaterial=this.shadowDepth
    this.sky.visible=false
    u.clock.value=plan.phase
    this.r.setRenderTarget(bareShadow(this.r,this.shadowTex))
    this.visible(plan.anchor+11,77,162)
    c.layers.set(0)
    this.r.render(this.scene,c)
    c.layers.set(3)
    this.nature.selectPass(3,c,plan)
    this.scene.overrideMaterial=this.nature.depth
    this.r.autoClear=false
    this.r.render(this.scene,c)
    this.erba?.cast?.(this.r,c,plan.anchor) // shrubs and logs (tappeto.js)
    this.r.autoClear=true
    u.clock.value=now
    this.scene.overrideMaterial=old
    this.sky.visible=true
    if(plan.complete(u))this.lightMark=plan.anchor
  }
  // One refresh of the far cascade: terrain, road furniture and every
  // tree in the population (not only the near casters). Uses the same light
  // direction as the near map so the two agree where they overlap. Whole after
  // a cut; on the road in two halves, a calm frame each (2.5 ms at once made a
  // 1 % low). They go to a spare map that no sampler sees until it is complete.
  farShadow(d,size,whole=true){
    const u=this.u,c=this.farCamera,map=this.farSpare,second=!whole&&this.farPart===1
    if(!second){
      if(map.width!==size)map.setSize(size,size*5/8)
      const center=roadPoint(d+170,0,0)
      const dir=castDirection(u)
      c.position.copy(center).addScaledVector(dir.normalize(),900)
      c.lookAt(center);c.updateMatrixWorld()
      snapShadow(c,map.width,map.height)
      this.farVP.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
      this.farAt=d
    }
    this.farPart=whole||second?0:1
    map.scissorTest=!whole
    map.scissor.set(second?size/2:0,0,whole?size:size/2,map.height)
    const old=this.scene.overrideMaterial
    this.scene.overrideMaterial=this.shadowDepth
    this.sky.visible=false
    this.r.setRenderTarget(bareShadow(this.r,map))
    this.visible(this.farAt,420,960)
    c.layers.set(0)
    this.r.render(this.scene,c)
    c.layers.set(3)
    this.nature.selectPass(3)
    const sets=this.nature.sets
    if(!real)for(let i=18;i<23;i++){const o=sets[i];o.count=o.total||0;o.visible=o.count>0}
    this.nature.filare.select(3,true)
    this.scene.overrideMaterial=this.nature.depth
    this.r.autoClear=false
    this.r.render(this.scene,c)
    this.r.autoClear=true
    this.scene.overrideMaterial=old
    this.sky.visible=true
    if(this.farPart)return
    this.farSpare=this.farMap;this.farMap=map
    u.shadeFar.value=map.depthTexture
    u.shadeFarVP.value.copy(this.farVP)
    u.shadeFarPixel.value=1/map.width
    this.farMark=this.farAt
  }
  reflections(d){
    this.u.passId.value=2
    this.visible(d,106,144)
    const cube=this.cubeCam
    cube.position.copy(this.car.position);cube.position.y+=1.224
    this.nature.selectPass(2)
    // The lacquer draws the sun's own image, round and sharp: a disc of a few
    // cube texels would only smear over whole panels in the coarse octaves.
    const taken=this.u.probeAt.value
    if(real)this.u.skyNoDisc.value=1
    // Parked cars must not sample the cube they are drawn into: the driver
    // refused those draws, so they were missing from the paint's reflections.
    const own=this.u.probe.value
    this.u.probe.value=this.noProbe??=new T.WebGLCubeRenderTarget(4).texture
    const few=this.specchietto??(this.specchio.on?this.giro:null),draw=run=>few?few.paint(this,cube.position,run):run(this.scene)
    if(this.force||Math.abs(this.probeMark-d)>10){
      draw(scene=>this.specchio.all(this.r,scene,cube)) // colour and distance (specchio.js)
      for(const p of taken)p.copy(cube.position)
      this.nextFace=0
    }else if(this.glides){
      // The strong machine of the light game: in every picture every side that the paint shows, as it is now. (One in turn, eight pictures for a round: however
      // well its things glide along, a rail or a trunk close by jumped with each new one, and one saw that the car mirrors slower than the road runs.)
      // From the seat it is only the bonnet, and there the sky above and what comes; the others one after another, as all do while nothing moves.
      cube.updateMatrixWorld()
      const n=this.nextFace++,a=-Math.sin(heading(d)),b=Math.cos(heading(d)),seat=this.camIndex>1&&!this.look.enabled&&!this.incident,faces=[]
      for(const [k,x,z] of [[2,0,0],[0,1,0],[1,-1,0],[4,0,1],[5,0,-1]])if(this.probeMark!==d&&(k===2||!seat||x*a+z*b<-.38))faces.push(k)
      const turn=seat||!faces.length?[2,0,4,1,5,3][n%6]:n%4?-1:3
      if(turn>=0&&!faces.includes(turn))faces.push(turn)
      if(faces.length)draw(scene=>this.specchio.sheet(this.r,scene,cube,faces))
      for(const k of faces)taken[k].copy(cube.position)
      this.nextFace%=120
    }else{
      // Roof and rear window show the face above (2) all the time, in the middle of the picture: refreshed every sixth frame, its crowns
      // jumped. So it comes every second frame with the locked (Cinematic) preset and three times in eight below it, the others in turn.
      // Three faces per frame cost ~1.8 ms at 4K with the forested slopes.
      cube.updateMatrixWorld()
      const n=this.nextFace,both=this.view.locked&&n%2===0
      for(let i=both?0:1;i<2;i++){
        const k=!i?2:this.view.locked?[4,0,5,1,3][n%5]:[2,4,0,2,5,1,2,3][n%8]
        draw(scene=>this.specchio.face(this.r,scene,cube,k,i===1))
        taken[k].copy(cube.position)
      }
      this.nextFace=(n+1)%120
    }
    this.probeMark=d
    if(real)this.u.skyNoDisc.value=0
    this.u.probe.value=own
    this.u.passId.value=0
  }
  mirror(d,cut=true){
    const u=this.u,cam=this.camera,c=this.mirrorCamera
    const [dir,lateral,normal,plane,look]=this.mirrorV??=[new V(),new V(),new V(),new V(),new V()]
    dir.set(Math.sin(heading(d)),0,-Math.cos(heading(d)))
    lateral.set(-dir.z,0,dir.x)
    normal.set(0,1,0).addScaledVector(dir,-grade(d)).addScaledVector(lateral,-bank(d)).normalize()
    roadPoint(d,0,0,plane)
    const h=look.copy(cam.position).sub(plane).dot(normal)
    c.position.copy(cam.position).addScaledVector(normal,-2*h)
    c.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal)
    c.lookAt(cam.getWorldDirection(look).reflect(normal).add(c.position))
    // What stands farther off is on screen anyway, where riflessi.js finds it.
    c.fov=cam.fov+4;c.aspect=cam.aspect;c.near=cam.near;c.far=real&&!cut?Math.min(260,cam.far):cam.far
    c.view=flipped(cam.view)
    c.updateProjectionMatrix();c.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    this.riflessi.prime(this.optics,cam,c,normal,h,cut,this.frame);this.riflessi.limit(this,cam,u.mirrorVP.value)
    u.mirrorPlane?.value.set(normal.x,normal.y,normal.z,normal.dot(plane)||1e-6)
    u.passId.value=1
    this.visible(d,this.look.enabled||this.incident?267:this.cockpit.root.visible?155:79,267)
    this.nature.selectPass(1,c)
    const target=this.mirrorTex
    const rows=this.adaptive&&this.reflectionCrop!==false&&!this.look.enabled&&!this.incident?
      reflectionBand(this.chunks,u.mirrorVP.value,target.height):target.height
    target.scissor.set(0,0,target.width,rows)
    target.scissorTest=rows!==target.height
    this.r.setRenderTarget(target)
    // Houses read this map too (wet lots, real-casa.js): not while it is drawn.
    u.mirrorMap.value=null
    const auto=this.r.autoClear;if(intero(this.r,target))this.r.autoClear=false // (a Mac: risparmio.js)
    if(this.specchietto&&this.riflessi.mesh.material.visible){ // (until its program is there: the whole roadside, poi.js)
      this.specchietto.road(this,c);scarta(this.r)
      this.r.autoClear=auto
      u.mirrorMap.value=target.texture
      u.passId.value=0
      return
    }
    const terra=this.fine?null:this.terra,{hill}=this.materials
    if(terra)for(const g of this.chunks.values())if(g.visible)for(const o of g.children)if(o.material===hill)o.material=terra
    try{this.r.render(this.scene,c);scarta(this.r)}
    finally{this.r.autoClear=auto;if(terra)for(const g of this.chunks.values())for(const o of g.children)if(o.material===terra)o.material=hill}
    u.mirrorMap.value=target.texture
    u.passId.value=0
  }
  // Reuse the same simulation instant, shadow map, mirrors and world
  // transforms for subsequent samples at rest or in Photo.
  refine(s,sample){
    this.r.info.reset()
    this.lens.sample(this.camera,sample)
    this.u.shadeSpin.value=sample*.618034%1
    if(this.cockpit.root.visible&&this.lens.radius)this.cockpit.moveEye(this.camera)
    this.u.eyePos.value.copy(this.camera.position)
    this.optics.expose(this.camera,this.car,s.time,false,true,false,sample,this.lens)
    this.contorni.begin(true)
    this.r.setRenderTarget(this.mainTarget)
    intere(this) // (a Mac: ground and rock that stand whole)
    try{this.r.render(this.scene,this.camera)}finally{torna();this.contorni.end()}
    this.graffio.draw(this.r,this.optics,this.mainTarget)
    this.optics.finish(this.r)
  }
  // A picture that was drawn ahead (draw with hold) goes to the screen.
  show(){
    if(!this.waiting)return false
    this.waiting=false;this.optics.show(this.r);scarta(this.r)
    return true
  }
  draw(s,time,orbit,still=false,hold=false){
    // (a phone: the cockpit comes when somebody wants to sit in it, until then the road over the bonnet)
    if(this.cockpit.folded&&(this.camIndex===SEAT||orbit?.seat)){
      const was=this.camIndex;this.cockpit.open(this,s);if(was===SEAT)this.camIndex=HOOD
      try{return this.draw(s,time,orbit?.seat?null:orbit,still,hold)}finally{this.camIndex=was}
    }
    this.waiting=false
    if(arrivi.on&&(arrivi.raw||arrivi.waiting))arrivi.giro() // (one picture that came on the way goes up, on a phone into blocks)
    lasciate(6,s.vel>.5) // (a phone: houses the car has left behind, and those it comes to)
    this.finezza?.(this.sceneHeight/this.canvas.height,still?-1:0) // (at rest many samples come together in each point)
    this.r.info.reset()
    const d=s.d
    // A jump of the car, whoever caused it, is a cut: all of the scenery is made anew in this very frame, nothing comes in by instalments.
    if(Math.abs(d-this.drawnAt)>30)this.force=true
    this.drawnAt=d
    // One heavy refresh per driving frame: a new road chunk, a joined strip, the
    // tree survey, half a shadow map, the far cascade or a cube face. The others
    // wait a frame or two; each has a limit past which it runs regardless. Two of
    // them in one frame were the 1 % lows. New periodic work belongs in this queue:
    // skip it while game.busy is set, and set game.busy=game.calm when it ran.
    const calm=this.calm=!this.force&&!still&&!orbit
    this.busy=(this.stream(d)||this.bands.step())&&calm
    this.barriers.apply(s.rails,this.chunks,this.index,s.time)
    this.rig.update(d,time)
    // What no program has painted shows the colour that the picture is cleared with. In a sound picture that is nothing, the sky fills the rest. A pale
    // grey stood here: whatever a driver left out, trees above all, stood there white. Now it is the shade inside a wood at that hour.
    const b=this.u.bounce.value
    if(!this.vuoto)this.r.setClearColor((this.fondo??=new T.Color()).setRGB(b.x*.17,b.y*.17,b.z*.11)) // (vuoto: a colour of its own for the fault finder, misurino.js)
    this.u.shadeSpin.value=0
    this.u.timedRun.value=Number(!!(s.racing||s.competing))
    this.forte.update(d,time)
    this.cascade.update(d,this.nature.density)
    this.observatory.update(d,time)
    this.timing.update(s)
    this.porto.update(d,time)
    this.wings.update(d,time)
    this.villages.update(d)
    this.funivia.update(d,time)
    this.stella.update(d,time)
    // Title and replay (sigla.js, moviola.js) are film: frame follows frame, so they get the averaging
    // over time and the open shutter of driving. Every other orbit is a photograph on its own.
    const film=!!orbit?.film&&!still,shutter=this.motion&&!still&&(!orbit||film)
    this.updateCar(s,shutter)
    this.cockpit.depthEnabled=this.cabinDepth!==false&&this.adaptive&&!still&&!orbit
    this.positionCamera(s,orbit)
    this.lens.set(this.camera,this.car,orbit,this.cockpit)
    this.updateTraffic(s,orbit,shutter)
    this.rival.update(s,orbit,this.look.rear)
    this.precipitation.update(s,this.camera,this.sceneHeight||this.mainTarget.height,this.view)
    this.u.puddle.value=this.rig.local.puddle??0;s.storm=this.rig.local.storm??0
    this.pioggia.update(s,time,this.camera,orbit?-1:this.camIndex,this.camera.aspect,this.cockpit.root.visible,this.car)
    this.pioggia.render(this.r,this.optics.previous.width,this.optics.previous.height,this.optics.previous.texture,this.precipitation.own&&this.precipitation,this.camera,this.mainTarget.viewport,this)
    this.leaves.update(s,this.camera.position)
    this.trails.update(s,this.car,this.underway)
    this.crashes.update(s,this.car,this.trafficLookup)
    this.sagoma?.update(this.r,this.car)
    this.lampGlass.update(this.car,s,!this.cockpit.root.visible&&!this.crashes.player?.damaged)
    collectLamps(this.u.lampOutput.value,this.car,this.localCars,this.reflector)
    this.scene.updateMatrixWorld()
    if(this.lumi){
      const at=this.u.playerPos.value,sunny=(1-this.u.rainCloud.value)*(1-this.u.under.value)
      this.optics.lumi=this.lumi
      this.lumi.update(this.r,this.rig.baked,at,this.u.playerDir.value,farHeight)
      this.lumi.beams(this.car,.55*this.u.lampsOn.value)
      this.lumi.car(this.r,this.reflector,this.lumiAt.set(at.x,at.y+.6,at.z),this.u.sun.value,sunny)
      lampeggia(this,s,orbit?0:Math.min(.1,Math.max(0,time-(this.lampedAt??time))));this.lampedAt=time
    }
    const around=!!orbit||this.look.enabled||this.incident||this.turned(d)
    this.crinale.update(d,this.view,around)
    this.bridges.update(d,this.view,around)
    this.tunnels.update(d,this.view,around)
    const surveyed=this.nature.last
    this.nature.grace=this.busy?2:0
    this.nature.populate(d,this.force,around,this.cockpit.root.visible,this.camera)
    const survey=this.nature.last!==surveyed
    if(survey)this.busy=calm
    this.soil.update(this.landscape,d)
    this.ivy.update(this.nature,d,around)
    // Twigs, ferns and banks follow the trees one frame later. All of them in the
    // frame of the survey were 120 buffer updates and up to 5 ms of the main thread.
    if(!survey||!calm){
      if(this.trailing!==this.nature.last){this.trailing=this.nature.last;this.busy=calm}
      this.sprigs.update(this.nature,around,this.force)
      this.understory.update(this.nature,around,this.force,this.camera)
      this.riva.update(this.nature,around,this.force,this.camera)
    }
    // Behind the closed blades of a cut (taglio.js) nobody sees the picture: the scenery of a new place is made in one frame,
    // its grass in the next, all that only draws it in the third (measured in one: 45 to 95 ms).
    if(this.force&&this.veiled===2&&!still){this.veiled=1;this.force=false;this.late=1;return}
    if(this.late===1){this.late=0;this.force=true}
    this.erba?.update(this,s,around)
    this.radici?.update(this,around)
    if(this.force&&this.veiled&&!still){this.veiled=0;this.force=false;this.late=2;return}
    if(this.late===2){this.late=0;this.force=true}
    const request=this.rullo?this.rullo.update(this,d,this.force||still||!!orbit,this.busy):this.sunCache.begin(d,this.lightMark,this.scale,this.u.clock.value,this.force,still||!!orbit,this.busy)
    if(this.rullo){if(request){this.lightMark=d;this.busy=calm}}
    else{
    this.sunCache.advance(this.u,d,this.u.clock.value,!!request)
    if(request){this.shadow(request);this.busy=calm}
    const cascade=!this.lunga&&this.view.cascade&&Math.min(this.view.cascade,this.r.capabilities.maxTextureSize)
    const lag=Math.abs(d-this.farMark)
    if(this.lunga){this.lunga.fit(this.r,beyond(this.view,this.r));if(this.lunga.update(this,d,this.force||still||!!orbit,this.busy)>2)this.busy=calm}
    else if(!cascade)this.u.shadeFarPixel.value=0
    else if(!calm&&lag>60||this.farMap.width!==cascade||lag>120||this.force){this.farShadow(d,cascade);this.busy=calm}
    else if((this.farPart||lag>60)&&(!this.busy||lag>90)){this.farShadow(d,cascade,false);this.busy=calm}
    homeOf(this.u.shadeHome,this.u.shadeVP,d+27,3.8,42/110,(31.5-12*this.u.sun.value.y)/66)
    if(cascade)homeOf(this.u.shadeFarHome,this.u.shadeFarVP,d+135,0,340/760,220/476)
    }
    // After the surveys and shadow maps: a cloud strip skips the frames they fill.
    // (Looking back drew a whole sky in one frame, a tenth of a second and more on a light machine: there it stays coarse for two seconds instead.)
    this.rig.nubi?.update(this.r,this.camera,time,this.force||!!orbit||!leggera&&(this.prevView!==this.camIndex||this.look.cut),this.rig.weather,this.view,this.busy)
    this.basin.update(this.r,this.camera,this.force||this.prevView!==this.camIndex,!!orbit,this.view)
    // Puddles keep their world-space projection between refreshes.
    // Always refresh on cuts and every time the viewpoint changes abruptly.
    const reframe=this.force||this.prevView!==this.camIndex||!!orbit!==this.hadOrbit||
      this.look.cut||this.incident!==this.wasIncident||this.camIndex>=2&&this.look.enabled!==this.wasLooking
    const skip=this.scale<.932&&!reframe&&!orbit&&time>0
    const moving=this.adaptive&&skip&&this.scale<.842&&this.interleave!==false
    // (the light game on a strong machine: all of them in every picture; the full one from High up as long as it draws every point of the screen)
    const glides=this.glides=!!(this.specchio.on&&(lavish?this.specchietto:this.giro&&!skip))
    const schedule=reflectionSchedule(this.frame,skip&&!glides,moving&&!glides,!!request,
      Math.abs(this.mirrorMark-d),Math.abs(s.yaw-this.mirrorYaw),Math.abs(this.probeMark-d),
      this.frame-this.roadFrame,this.frame-this.paintFrame)
    // Cinematic draws a cube face per frame, but not on top of another refresh.
    if(this.force||glides||(this.view.locked?!this.busy||this.frame-this.paintFrame>2:schedule&2)){
      this.reflections(d)
      this.paintFrame=this.frame
    }
    // Snow keeps a damp road but no water to mirror anything (surface.js).
    if(reframe||(schedule&1)&&this.u.damp.value>.001&&!(real&&this.u.snowCover.value>.5)){
      this.roadFrame=this.frame
      this.mirror(d,this.force)
      this.mirrorMark=d
      this.mirrorYaw=s.yaw
    }
    this.hadOrbit=!!orbit
    this.wasLooking=this.look.enabled
    this.wasIncident=this.incident
    if(this.cockpit.root.visible){
      const few=this.specchietto??this.giro
      this.visible(d,few?this.view.back:165,102) // (the short list takes what it wants of them)
      this.nature.selectPass(1)
      this.cockpit.reflect(this.r,few?cam=>few.rear(this,cam):this.scene,s,this.car,reframe,lavish||!!this.giro);few?.back()
      // Auto's zero is a request for the adaptive atlas, not unlit trim.
      const sunWidth=this.view.shadow||this.shadowTex?.width||0
      this.cockpit.sunMap.update(this.r,moving&&!this.view.locked?Math.min(2048,sunWidth):sunWidth,!!orbit,reframe,moving)
    }
    this.nature.selectPass(0)
    this.acqua?.update(this)
    // A cut leaves the picture without a past, and two thirds of the points alone are soft. So a strong Mac draws the first one after it (another seat, a look back) with
    // every point of the screen, and two after a jump of the car (put back on the road, a start: they are made behind closed blades). One longer picture where everything changes at once.
    const interi=lavish&&this.adaptive&&!still&&!orbit&&this.scale<.93?reframe?this.force?2:1:Math.max(0,(this.interi||0)-1):0,other=!interi===!!this.interi
    this.interi=interi
    if(other){this.resize();this.finezza?.(this.sceneHeight/this.canvas.height,still?-1:0)}
    this.optics.posto=this.cockpit
    this.optics.expose(this.camera,this.car,time,reframe,still||!!orbit&&!film||time===0,this.motion,0,this.lens)
    this.prevView=this.camIndex
    this.force=false
    this.visible(d,around?this.view.back:74,this.view.ahead)
    this.contorni.begin(still||!!orbit)
    this.r.setRenderTarget(this.mainTarget)
    const restore=beginCoachView(this.car,this.camera,!around&&this.camIndex<2&&!still,this.crashes.player)
    const cover=this.car.cover
    if(cover){
      cover.geometry=this.car.shell.geometry
      cover.visible=!!(this.bodyDepth!==false&&restore)
    }
    const combined=this.mergeStrips!==false&&this.adaptive&&!around&&!still
    if(combined)this.bands.begin(this.camera)
    const whole=intero(this.r,this.mainTarget) // (a Mac: risparmio.js)
    try{
      if(whole)this.r.autoClear=false
      intere(this) // (pieno.js)
      this.r.render(this.scene,this.camera)
    }finally{
      torna()
      if(whole)this.r.autoClear=true
      this.contorni.end()
      if(combined)this.bands.end()
      restore?.()
      if(cover)cover.visible=false
    }
    this.graffio.draw(this.r,this.optics,this.mainTarget)
    this.optics.finish(this.r,hold)
    if(hold){this.waiting=true;this.r.getContext().flush()} // the card begins at once, not with the next refresh
    else{this.blank=false;scarta(this.r)}
    this.riflessi.remember(this.camera)
    this.frame++
  }
}

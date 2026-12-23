// Generale (dress rehearsal). On a Mac a program is finished by its first draw, and finished once more for every new way of using it: Metal wants to
// know beforehand how the numbers of a corner lie in memory, what kind of picture they go into (colours, depth or not) and how it blends with
// what is there. So a program that was tried behind the loading screen on the picture of the scene was compiled again in the middle of the drive when
// it first drew into a shadow map, the rain's own layer or a mirror (Dec 22, 2026). For the trial draws (prova,
// guardia.js) this says
//   film   what kind of picture a thing is really drawn into (none: that of the scene, null: the canvas)
//   more   the same materials on every other kind of geometry the world has, and as they are drawn into the shadow maps
import * as T from 'three'
import {bareShadow,shadowTarget} from './sun-cache.js'
import {lite} from './leggero.js'

const OMBRA={ombra:1} // a shadow map: depth and nothing else
const kind=(type,format=T.RGBAFormat,more={})=>({type,format,depthBuffer:false,...more}),HALF=kind(T.HalfFloatType),BYTES=kind(T.UnsignedByteType)
// Material: the picture. Written down here because no scene tells; whoever adds a pass with a picture of its own adds a line (late.mjs shows what is missing).
function films(g){
  const by=new Map(),{optics:o,pioggia:p,erba:e,acqua:q,cockpit:c}=g
  const a=(film,...list)=>{if(film!==undefined)for(const x of list){const m=x?.isMaterial?x:x?.material;if(m?.isMaterial)by.set(m,film)}}
  if(o?.passes){
    const [resolve,isolate,scatter,film,air]=o.passes
    a(o.current,resolve);a(o.light,isolate);a(o.scatter,scatter);a(o.localAir,air);a(o.meters?.[0],o.meterPass);a(o.plate?.target,o.plate?.pass);a(null,film,o.wetFilm)
  }
  if(p?.target){
    a(p.target,p.mesh);a(p.copy,p.copyMesh)
    a(p.near,p.schizzi?.mesh,...Object.values(p.plume??{}))
    a(lite?null:p.near,g.precipitation?.own&&g.precipitation.mesh) // (the light game lets the near drops fall on the finished picture, scroscio.js)
    a(p.schizzi?.maps?.[0],p.schizzi?.placer)
  }
  a(g.mirrorTex,g.materials?.['hill mirror'])
  const l=g.lumi;if(l)a(l.target??HALF,l.mesh,l.copia,l.auto,...l.standing?.children??[])
  if(e?.near?.cap){
    a(e.near.cap,e.hillMat,e.roadMat);a(e.near.mask,e.houseMat,e.waterMat,e.brookMat,e.paveMat)
    for(const s of [e.near,e.far]){a(s.bake,s.habitat);a(s.lit,s.light)}
    a(e.near.leaf,e.caduta?.mesh);a(e.near.edge,e.caduta?.edgeMat);a(e.orme?.map,e.orme?.mesh)
    a(OMBRA,e.tappeto?.macchia?.casters)
  }
  a(q?.bed?.target,q?.bed?.material);a(q?.riva?.target,q?.riva?.mesh)
  const w=q?.onde;if(w)a(HALF,w.moto,w.righe,w.tela,w.vie)
  const t=q?.streams;if(t?.wakeScene)a(BYTES,...t.wakeScene.children)
  a(g.sagoma?.map,g.sagoma?.material);a(g.graffio?.target,g.graffio?.pass);a(c?.sunMap?.target,...c?.sunMap?.scene?.children??[])
  a(OMBRA,g.shadowDepth,g.nature?.depth)
  return by
}
// A picture of 4 x 4 points of the same kind.
const small=new Map(),sorta=film=>film===null?'canvas':film.ombra?'ombra':(film.textures??[film.texture??film]).map(t=>[t.format,t.type,t.internalFormat,t.colorSpace].join()).join('+')+'/'+(film.depthBuffer?film.depthTexture?'texture':'buffer':'')
export function piccolo(r,film){
  if(film===null)return null
  const list=film.textures??[film.texture??film],key=sorta(film)
  let t=small.get(key);if(t)return t
  if(film.ombra){t=shadowTarget();t.setSize(4,4);bareShadow(r,t)}
  else if(film.isRenderTarget&&!film.isWebGLCubeRenderTarget&&!film.isWebGLArrayRenderTarget&&!film.isWebGL3DRenderTarget){t=film.clone();t.scissorTest=false;t.setSize(4,4);t.viewport.set(0,0,4,4);t.scissor.set(0,0,4,4)}
  else{const {type,format,internalFormat=null}=list[0];t=new T.WebGLRenderTarget(4,4,{type,format,internalFormat,depthBuffer:!!film.depthBuffer,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})}
  for(const x of t.textures){x.generateMipmaps=false;x.minFilter=x.magFilter=T.NearestFilter}
  small.set(key,t);return t
}
// A part of a picture that is wiped (half a shadow map, the lines of the mirror that are in use) is a draw as well on such a chip, with a program of the
// browser's own for every kind of picture. Those too now.
export function pulisci(r,...more){
  const back=r.getRenderTarget()
  for(const t of [...small.values(),...more])if(t){t.scissor.set(0,0,2,2);t.scissorTest=true;r.setRenderTarget(t);r.clear();if(t.depthBuffer)r.clearDepth();t.scissorTest=false} // (depth alone, too: a lake's bed under its shore, acqua.js)
  r.setRenderTarget(back)
}
// How the numbers lie: of the attributes that the program reads, their kind, how many, how far apart, one for each corner or for each object.
function posa(r,o,m){
  const p=r.properties.get(m).currentProgram,A=o.geometry?.attributes;if(!A)return ''
  const names=p?Object.keys(p.getAttributes()).filter(n=>!n.startsWith('gl_')&&!n.startsWith('instance')):Object.keys(A)
  let t=(o.isInstancedMesh?'n':'')+(o.instanceColor?'c':'')
  for(const n of names){const a=A[n],q=a?.data??a;t+='|'+n+(a?a.itemSize+(q.array?.constructor.name??'')+(a.normalized?'n':'')+(a.data?q.stride:'')+'/'+(q.meshPerAttribute??''):'-')}
  return t
}
// How it blends with what is there, and which colours it writes.
const misto=m=>[m.transparent,m.blending,m.blendSrc,m.blendDst,m.blendEquation,m.blendSrcAlpha,m.blendDstAlpha,m.blendEquationAlpha,m.premultipliedAlpha,m.colorWrite].join()
// Crumpled sheet has five kinds of numbers more than a whole car (damage.js); what stands for it before the first crash has none of them.
let dented=null
export function vera(o){
  if(!/^Crumpled coachwork/.test(o.material.name)||o.geometry.attributes.crease)return o
  if(!dented){dented=new T.BufferGeometry();for(const [n,K,k,part] of [['position',Float32Array,3],['normal',Int16Array,3,true],['finish',Uint8Array,2],['faro',Int8Array,4,true],['restPoint',Float32Array,3],['restNormal',Int16Array,3],['paneId',Uint8Array,1],['crease',Float32Array,4]])dented.setAttribute(n,new T.BufferAttribute(new K(3*k),k,part))}
  const x=Object.create(o);x.geometry=dented;return x
}
// How soon is it wanted? 0 in the first minutes of a drive, 1 only when it rains, 2 only when somebody sits in the cockpit, races, crashes, or in snow. Should the
// compiler be slow, the loading screen waits for the first kind; the others follow behind the title and in the menu (prova, poi.js).
function rango(g,interior){
  const later=new Map(),p=g.pioggia,sky=g.rig?.weather,mark=(n,...roots)=>{for(const x of roots.flat())if(x?.isMaterial)later.set(x,n);else x?.traverse?.(o=>{for(const m of [o.material].flat())if(m?.isMaterial)later.set(m,n)})}
  if(sky!==2&&sky!==5)mark(1,p?.mesh,p?.copyMesh,p?.schizzi?.mesh,p?.schizzi?.placer,Object.values(p?.plume??{}),g.optics?.wetFilm,g.precipitation?.own?g.precipitation.mesh:null)
  if(sky!==4)mark(2,(g.precipitation?.snow?.layers??[]).map(l=>l.mesh))
  mark(2,interior?null:g.cockpit?.root,interior?null:g.cockpit?.sunMap?.scene,g.impactPrograms??[],g.crashes?.root,g.crashes?.stay,g.timing?.root,g.rival?.car,/livery/.test(g.livery?.material.name)?g.livery:null)
  // (a crash comes sooner than any of those: the crumpled sheet of the player's own car, poi.js)
  const veste=!!g.car?.material?.defines?.LIVREA||g.car?.params?.vestito?.value>0
  mark(1,(g.impactPrograms??[]).filter(o=>!!o.material.defines?.LIVREA===veste||g.car?.vele&&!o.material.defines?.LIVREA))
  return m=>later.get(m)??0
}
// The calipers of the player's car wear its paint, and their numbers lie in a way of their own (calipers.js): with a livery and without, he may change cars.
// If it has none, the next one he takes may have some: then these three corners stand for them.
const pinze=g=>{const list=[],one=(K,k,part)=>new T.BufferAttribute(new K(3*k),k,part);g.car?.traverse?.(o=>{if(/calipers/.test(o.name)&&o.geometry?.index)list.push(o.geometry)})
  if(!list.length)list.push(new T.BufferGeometry().setAttribute('position',one(Float32Array,3)).setAttribute('normal',one(Int16Array,4,true)).setAttribute('finish',one(Uint8Array,2)).setIndex([0,1,2]))
  return list}
// A paint that is linked after the loading screen (poi.js) wants the same: once for every other way the numbers of a car lie.
export function modi(g,m,first){
  const seen=new Set([posa(g.r,first,m)]),list=[]
  for(const b of [...(g.trafficData??[]).flatMap(d=>[d?.body,d?.wheel]),...pinze(g)])if(b?.attributes?.position&&b.index){const o=new T.Mesh(b,m),k=posa(g.r,o,m);if(!seen.has(k)){seen.add(k);list.push(o)}}
  return list
}
// The same once more, for the picture that has one sample (prova, guardia.js).
export const liscia=x=>Object.assign(Object.create(x),{liscio:true})
// items: what is linked and will be tried. roots: all that may come into view. Returns the list for prova: every item with its film, then the other ways;
// what is wanted first comes first.
export function generale(g,items,roots,interior=false){
  const r=g.r,by=films(g),seen=new Set(),list=[]
  // (many materials share one program, thirty plants for example: once is enough)
  const text=m=>r.properties.get(m).currentProgram?.id??'m'+m.id,main=sorta(g.mainTarget)
  const way=(o,m,film)=>{const k=[text(m),film===undefined?main:sorta(film),misto(m),posa(r,o,m)].join('/');if(seen.has(k))return false;seen.add(k);return true}
  const add=(o,m,film)=>{
    const g=o.geometry,p=g?.attributes.position;if(!g||g.index&&g.index.count<3||p&&!p.isInstancedBufferAttribute&&p.count<3||o.isInstancedMesh&&!o.instanceMatrix.count)return
    if(!p&&r.properties.get(m).currentProgram?.getAttributes().position)return // (a mesh that is still empty: the picture from above of the car)
    if(!way(o,m,film))return
    const x=Object.create(o);x.material=m;x.children=[];x.film=film;list.push(x)
  }
  const chunk=n=>{for(const c of g.chunks?.values()??[])for(const o of c.children)if(o.name===n)return o;return null}
  // Ground that comes with the road: a kind that is not there yet borrows the numbers of one that has all it reads; rock knows how to make itself.
  const ground=new Set(Object.values(g.materials??{})),stone=m=>{const a=(K,n)=>new K(3*n);try{return m.userData.mesh({position:a(Float32Array,3),normal:a(Int8Array,4),uv:a(Float32Array,2),pelle:a(Uint8Array,4),segno:a(Uint8Array,4),index:new Uint32Array([0,1,2]),center:[0,0,0],radius:1,lod:[0,3,0,3,0,3]})}catch{return null}}
  const lend=m=>{const p=r.properties.get(m).currentProgram;if(!p)return null;const names=Object.keys(p.getAttributes()).filter(n=>!n.startsWith('gl_'));let best=null,most=0
    for(const c of g.chunks?.values()??[])for(const o of c.children){const A=o.geometry?.attributes,k=A?names.filter(n=>A[n]).length:0;if(k>most){most=k;best=o}}return best}
  // What has a mesh of its own somewhere needs nobody to stand in for it with the numbers of the sky: that would be a way of its own, finished for nothing.
  const stand=o=>o.geometry===g.sky.geometry&&o.material!==g.sky.material,worn=new Set(),spare=[],filmOf=m=>by.get(m)??(by.has(m)?null:m.allowOverride===false?OMBRA:undefined)
  for(const root of roots)root?.traverse?.(o=>{if((o.isMesh||o.isPoints||o.isLine)&&!stand(o))for(const m of [o.material].flat())worn.add(m)})
  for(const o of items){
    if(stand(o)&&worn.has(o.material)&&!ground.has(o.material)){spare.push(o);continue}
    const m=o.material,film=by.get(m)??(by.has(m)?null:m.allowOverride===false?OMBRA:undefined)
    // (stand-ins wear the sky's geometry: ground and road from above are drawn with their own, and all that has a mesh of its own comes below)
    const real=m===g.erba?.hillMat?chunk('hill'):m===g.erba?.roadMat?chunk('road'):!ground.has(m)?null:m.userData.mesh?stone(m):lend(m)
    add(real?Object.assign(Object.create(real),{material:m}):o,m,film)
  }
  // Every kind of car of the traffic. Its numbers lie in steps of six and two bytes, which Metal does not take: at the first draw they are put in order by
  // a job of their own, and the picture that is being drawn has to wait outside for it. Now, not when the car comes round the bend.
  const paint=g.reflector?.material
  if(paint&&r.properties.get(paint).currentProgram)for(const d of g.trafficData??[])for(const b of [d?.body,d?.wheel])if(b?.attributes?.position&&b.index)list.push(new T.Mesh(b,paint))
  const other=g.livery?.material // (and the paint with a livery, or without: once for every way the numbers lie)
  if(other&&r.properties.get(other).currentProgram)for(const d of g.trafficData??[])for(const b of [d?.body,d?.wheel])if(b?.attributes?.position&&b.index)add(new T.Mesh(b),other)
  for(const m of [paint,other])if(m&&r.properties.get(m).currentProgram)for(const b of pinze(g))add(new T.Mesh(b),m)
  const glass=g.reflector?.vele?.[0]() // (glass and lamps of a strong Mac, veli.js)
  if(glass&&r.properties.get(glass).currentProgram)for(const d of g.trafficData??[])if(d?.body?.attributes?.position&&d.body.index)add(new T.Mesh(d.body),glass)
  const near=new T.Layers();near.set(0)
  const inside=o=>{for(let p=o;p;p=p.parent)if(p===g.scene)return true;return false}
  for(const root of roots)root?.traverse?.(o=>{
    if(!o.isMesh&&!o.isPoints&&!o.isLine||stand(o))return
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m?.isMaterial||!r.properties.get(m).currentProgram)continue // (not linked: it comes later, poi.js)
      add(o,m,by.has(m)?by.get(m):m.allowOverride===false?OMBRA:undefined)
    }
    // the shadow maps draw everything with two materials (renderer.js, shadow() and farShadow()); that of the trees reads a colour of each tree,
    // and a mesh without one makes a program that does not compile (what is drawn on every layer, the sky and the spray, is no tree)
    if(!o.isMesh||o.material?.allowOverride===false||!inside(o))return
    const tree=o.layers.mask&8&&o.isInstancedMesh&&o.instanceColor,m=tree?g.nature?.depth:o.layers.test(near)?g.shadowDepth:null
    if(m&&r.properties.get(m).currentProgram)add(o,m,OMBRA)
  })
  const have=new Set(list.map(x=>text(x.material)));for(const o of spare)if(!have.has(text(o.material)))add(o,o.material,filmOf(o.material))
  const soon=rango(g,interior);for(const x of list)x.rango=soon(x.material)
  // With several samples for each outline (contorni.js) all that goes into the scene is finished twice. First with them, for the drive. Then without them: at once for
  // what a mirror may show, later for a picture at rest (the title, a menu, poi.js); until all of those have been tried the scene keeps its samples at rest too (g.liscio).
  if(g.contorni?.n>0){
    const glass=[g.mirrorCamera,g.cubeCam].filter(Boolean),plain=list.filter(x=>x.film===undefined).map(x=>Object.assign(liscia(x),{rango:glass.some(c=>x.layers.test(c.layers))?x.rango:Math.max(1,x.rango),voluto:x.rango}))
    g.liscio=!plain.length;list.push(...plain)
  }
  // (without samples first: Metal's layer keeps 96 of the finished ones, and what the first picture on the road needs shall be the last that was made)
  return list.sort((a,b)=>a.rango-b.rango||!!b.liscio-!!a.liscio)
}

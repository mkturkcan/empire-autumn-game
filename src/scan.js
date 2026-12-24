// Poly Haven CC0 photogrammetry (public/scan, fetched by tools/scan-fetch.mjs,
// listed in public/scan/manifest.json). Two calls, shared caches:
//   scanTexture(id) -> {map,normalMap,armMap,dispMap,ready}
//     Textures exist at once (1x1 neutral placeholder) and fill in when the
//     JPEG has decoded off the main thread. diff is sRGB, the rest linear;
//     repeat wrap, mipmaps, anisotropy 16. nor is OpenGL (+Y), arm = AO,
//     roughness, metal. Each map is fetched when first read; ready asks for all
//     four and resolves when they can be uploaded.
//   scanModel(id) -> Promise<{geometry,material}>
//     Every mesh of the glTF merged in its node frame into one geometry
//     (position, normal, uv), with the scan's own PBR material. A compact
//     decimated copy in public/scan/lod/<id>.bin is used when present.
// Safe to import without a DOM or GPU: nothing loads until called.
import * as T from 'three'
import {sgombera,stampa} from './sgombero.js'
import {develop,canDevelop,address,ancora} from './sviluppo.js'
import {lite,small,filtro} from './leggero.js'
import {pacco,foglio,bytes,holds,lato} from './deposito.js'
import {finer} from './affina.js'
import {pila} from './arrivi.js'
import {frei} from './frei.js'

const BASE='./scan/'
const textures=new Map(),models=new Map()
const neutral={diff:[118,104,88,255],nor:[128,128,255,255],arm:[255,210,0,255],disp:[128,128,128,255]}

// In the itch.io edition the maps of a set lie in other files (deposito.js): the letter of the file that holds each.
const letter={diff:'c',nor:'n',arm:'a',disp:'a'}
function texture(id,file,srgb){
  const t=new T.DataTexture(new Uint8Array(neutral[file]),1,1)
  t.name=`scan:${id}/${file}`
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=filtro(16,srgb?'terra':'rilievo')
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  if(!canDevelop)return [t,Promise.resolve(t)]
  const set='scan/tex/'+id,job={flip:true,max:small(8192),map:file}
  const done=(pacco?foglio(set,letter[file]).then(sheet=>develop('image',{...job,sheet})):develop('image',{...job,url:address(`${BASE}tex/${id}/${file}.jpg`)}))
    // The GPU storage has the size of the first upload: if a frame already
    // drew the 1x1 placeholder, let go of it or the scan never shows.
    .then(picture=>{t.dispose();t.image=picture;t.needsUpdate=true;finer(set,letter[file],'image',job,[t]);return sgombera(file==='nor'?t:stampa(t))})
    .catch(e=>{console.warn(String(e));return t})
  return [t,done]
}

export function scanTexture(id){
  let set=textures.get(id)
  if(set)return set
  // A map loads when somebody first asks for it. Most shaders use one or two of
  // the four, and every unused one was read, decoded and kept (16 MB, 64 MB at 4096).
  const got={},wait=[],ask=(file,srgb)=>{
    if(!got[file]){const [t,done]=texture(id,file,srgb);got[file]=t;wait.push(done)}
    return got[file]
  }
  set={get map(){return ask('diff',true)},get normalMap(){return ask('nor',false)},
    get armMap(){return ask('arm',false)},get dispMap(){return ask('disp',false)},
    get ready(){void [set.map,set.normalMap,set.armMap,set.dispMap];return Promise.all(wait).then(()=>set)}}
  textures.set(id,set)
  return set
}

// Compact LOD archive written by tools/scan-lod.mjs: 'SLD1', vertex count,
// index count, then position f32x3, normal i8x3+pad, uv f32x2 (unit-pad), u32
// index. The material still comes from the glTF (its textures only).
function parseLod(buf,plant=false){
  const v=new DataView(buf)
  if(v.getUint32(0,false)!==0x534c4431)throw Error('bad scan lod')
  const n=v.getUint32(4,true),m=v.getUint32(8,true)
  let o=12
  const position=new Float32Array(buf,o,n*3);o+=n*12
  const normal=new Int8Array(buf,o,n*4);o+=n*4
  const uv=new Float32Array(buf,o,n*2);o+=n*8
  const index=new Uint32Array(buf,o,m)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setAttribute('normal',plant?new T.BufferAttribute(Float32Array.from({length:n*3},(_,i)=>normal[(i/3|0)*4+i%3]/127),3):new T.InterleavedBufferAttribute(new T.InterleavedBuffer(normal,4),3,0,true))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(index,1))
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

async function alphaMap(id){
  try{
    const r=await ancora(()=>fetch(`${BASE}model/${id}/textures/${id}_alpha.png`),4)
    if(!r.ok||!/image/.test(r.headers.get('content-type')||''))return null
    const t=new T.Texture(await createImageBitmap(await r.blob(),{imageOrientation:'none',colorSpaceConversion:'none',premultiplyAlpha:'none'}))
    t.name=`scan:${id}/alpha`
    t.flipY=false;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
    t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true
    return sgombera(stampa(t))
  }catch{return null}
}

// The photographs of a model go through the workers as well.
let room=null
function darkroom(){
  if(room)return room
  room=new T.LoadingManager()
  if(canDevelop)room.addHandler(/\.jpe?g$/i,{load:(url,ok,_,fail)=>develop('image',{url:address(url),flip:false,max:small(8192)}).then(({data,width,height})=>{
    const t=new T.DataTexture(data,width,height)
    t.needsUpdate=true
    ok(t)
  }).catch(fail)})
  return room
}

// The itch.io edition brings the finished mesh (plants too, merged by tools/itch-pack.mjs) and knows the few numbers of the material.
async function packedModel(id){
  const name='scan/model/'+id,[rough,metal,scale,plant]=pacco.models[id],job={flip:false,max:small(8192)}
  const map=async(letter,map,srgb)=>{
    const {data,width,height}=await develop('image',{...job,map,sheet:await foglio(name,letter)}),t=new T.DataTexture(data,width,height)
    t.name=`scan:${id}/${map}`;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=filtro(16,srgb?'terra':'rilievo');t.needsUpdate=true
    finer(name,letter,'image',{...job,map},[t])
    return sgombera(map==='nor'?t:stampa(t))
  }
  const [mesh,diff,nor,arm,alpha]=await Promise.all([bytes(`scan/lod/${id}.bin`),map('c','diff',true),map('n','nor'),map('a','arm'),plant?map('o','alpha'):null])
  const material=new T.MeshStandardMaterial({map:diff,normalMap:nor,roughnessMap:arm,metalnessMap:arm,roughness:rough,metalness:metal,side:T.DoubleSide,normalScale:new T.Vector2(scale,scale)})
  material.name=id
  if(alpha){material.alphaMap=alpha;material.alphaTest=.5;material.alphaToCoverage=true}
  const geometry=parseLod(mesh.slice().buffer,!!plant)
  geometry.name=`scan:${id}`
  return {geometry,material}
}

async function loadModel(id){
  if(pacco?.models[id])return packedModel(id)
  const [{GLTFLoader},{mergeGeometries}]=await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/utils/BufferGeometryUtils.js')])
  const gltf=await new GLTFLoader(darkroom()).loadAsync(`${BASE}model/${id}/${id}.gltf`)
  gltf.scene.updateMatrixWorld(true)
  const parts=[]
  let material=null
  gltf.scene.traverse(o=>{
    if(!o.isMesh)return
    material??=o.material
    const g=new T.BufferGeometry()
    const src=o.geometry
    g.setAttribute('position',src.attributes.position.clone())
    if(src.attributes.normal)g.setAttribute('normal',src.attributes.normal.clone())
    if(src.attributes.uv)g.setAttribute('uv',src.attributes.uv.clone())
    else g.setAttribute('uv',new T.BufferAttribute(new Float32Array(src.attributes.position.count*2),2))
    g.setIndex(src.index?src.index.clone():null)
    g.applyMatrix4(o.matrixWorld)
    parts.push(g.index?g:g.toNonIndexed())
  })
  if(!parts.length)throw Error(`scan model ${id}: no meshes`)
  const indexed=parts.every(g=>g.index)
  let geometry=mergeGeometries(indexed?parts:parts.map(g=>g.index?g.toNonIndexed():g))
  for(const g of parts)g.dispose()
  if(!geometry.attributes.normal)geometry.computeVertexNormals()
  // Cut-out plants: the opacity map ships beside the glTF (not referenced
  // by it). Vertex clustering averages UVs across a merge and would smear
  // the cut-out, so those keep the source mesh (callers split it per plant).
  const alpha=await alphaMap(id)
  if(!alpha)try{
    const r=await fetch(`${BASE}lod/${id}.bin`)
    if(r.ok){geometry.dispose();geometry=parseLod(await r.arrayBuffer())}
  }catch{}
  if(alpha){material.alphaMap=alpha;material.alphaTest=.5;material.alphaToCoverage=true}
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  geometry.name=`scan:${id}`
  for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap'])
    if(material[k])sgombera(k==='normalMap'?material[k]:stampa(material[k])).anisotropy=filtro(16,k==='map'?'terra':'rilievo')
  return {geometry,material}
}

let loading=0
export function scanModel(id){
  let p=models.get(id)
  if(!p){
    loading++;p=loadModel(id);models.set(id,p)
    const done=()=>{loading--};p.then(done,done)
  }
  return p
}
// Models that are not complete yet: the loading stage waits for them (src/warmup.js).
export const modelsLeft=()=>loading

// Several ground scans as three texture arrays (any number of layers in
// three samplers): map (sRGB diff), normalMap, armMap with disp in B (metal
// is unused on soil). Resized to size x size off the main thread. Until all
// layers have decoded the arrays are 1x1 neutral; ready resolves with the
// full set (swap the uniform values then). Each layer keeps the buffer its
// worker sent (`strati`), instead of 200 MB in one piece per array.
const layered=new Map()
function neutralArray(n,rgba,srgb){
  const data=new Uint8Array(4*n)
  for(let i=0;i<n;i++)data.set(rgba,i*4)
  return arrayTexture(data,1,n,srgb)
}
function arrayTexture(data,size,n,srgb){
  const t=new T.DataArrayTexture(data,size,size,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=filtro(8,srgb?'terra':'rilievo')
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  t.minFilter=size>1?T.LinearMipmapLinearFilter:T.LinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=size>1
  t.needsUpdate=true
  return t
}
// Looks like one long array to three.js, which asks for it layer by layer.
// how: 'plain' keeps every byte (normal maps), 'slope' where only x and y are read.
export function strati(t,layers,how){
  const {width,height}=t.image,one=width*height*4
  t.image.data={BYTES_PER_ELEMENT:1,byteLength:one*layers.length,subarray:from=>layers[from/one],layers}
  layers.forEach((_,i)=>t.addLayerUpdate(i))
  if(how==='slope')t.userData.due=true // (torchio.js)
  return sgombera(how==='plain'?t:stampa(t,how==='slope'))
}
// height: whether a program reads the height in the alpha of the colour (that of the houses does not). before(id,layer,size): what is to be put right in a layer.
export function scanLayers(ids,size=2048,slopes=false,height=true,before=null){
  // (itch.io edition: first in the size that the small pictures have, the full size later, affina.js)
  const names=ids.map(id=>'scan/tex/'+id),full=small(size),what=size>1024?'ground':'buildings' // (by what is asked for: the light game shows both with 1024)
  size=pacco?Math.min(full,...names.map(lato)):full
  const key=ids.join(',')+'@'+full
  let set=layered.get(key)
  if(set)return set
  const n=ids.length
  set={map:neutralArray(n,neutral.diff,true),normalMap:neutralArray(n,neutral.nor,false),
    armMap:neutralArray(n,[255,210,128,255],false),ids,ready:null}
  layered.set(key,set)
  if(!canDevelop){set.ready=Promise.resolve(set);return set}
  set.ready=(async()=>{
    // (one that never came is a layer of plain earth: the others are as good as before)
    let lost=0,why,su=await pila(size,size,n,[{srgb:true},{slopes:slopes?2:1},{}]) // (every layer goes up as it comes)
    const all=await Promise.all(ids.map(async(id,i)=>{
      try{const l=await develop('layer',pacco?{size,sheet:await foglio(names[i],'cna')}:{base:address(`${BASE}tex/${id}/`),size});before?.(id,l,size);if(su&&!su.strato(i,[l.diff,l.nor,l.arm]))su=null;if(su)frei(l.diff,l.nor,l.arm);return su?1:l}catch(e){console.warn(String(why=e));lost++;return null}
    }))
    if(lost===n)throw why
    if(lost){const plain=rgba=>new Uint8Array(new Uint32Array(size*size).fill(new Uint32Array(Uint8Array.from(rgba).buffer)[0]).buffer),earth={diff:plain([118,104,88,128]),nor:plain(neutral.nor),arm:plain([255,210,128,255])};all.forEach((l,i)=>{if(!l){all[i]=earth;if(su&&!su.strato(i,[earth.diff,earth.nor,earth.arm]))su=null}})}
    if(su){const [map,normalMap,armMap]=[true,false,false].map(c=>arrayTexture(null,size,n,c));if(slopes)normalMap.userData.due=true;su.fine([map,normalMap,armMap]);Object.assign(set,{map,normalMap,armMap})}
    else{
      if(all.includes(1))throw Error('the layers did not go up') // (some lie on the card, and the card has stopped taking them)
      set.map=strati(arrayTexture(null,size,n,true),all.map(l=>l.diff))
      set.normalMap=strati(arrayTexture(null,size,n,false),all.map(l=>l.nor),slopes?'slope':'plain')
      set.armMap=strati(arrayTexture(null,size,n,false),all.map(l=>l.arm))
    }
    if(size<full)finer(names,'cna','layer',{size:full},[set.map,set.normalMap,set.armMap],what,height?undefined:['c','n','a'])
    return set
  })().catch(e=>{console.warn(String(e));return set})
  return set
}

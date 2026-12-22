// Road scans packed two maps to a texture, so the road shader stays inside
// 16 samplers (public/scan/tex/<id>, Poly Haven CC0):
//   colour  rgb albedo (sRGB), a displacement (alpha stays linear)
//   detail  rg normal x,y (OpenGL, z rebuilt), b roughness, a ambient occlusion
// Textures exist at once as neutral 1x1 texels and fill in when the JPEGs
// have decoded and been merged off the critical path. Safe without a DOM.
import * as T from 'three'
import {sgombera,stampa} from './sgombero.js'
import {develop,canDevelop,address} from './sviluppo.js'
import {small,filtro} from './leggero.js'
import {pacco,foglio} from './deposito.js'
import {finer} from './affina.js'

const cache=new Map()

function make(srgb,texel){
  const t=new T.DataTexture(new Uint8Array(texel),1,1)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  t.needsUpdate=true
  return t
}
function fill(t,w,h,data){
  t.dispose() // storage of the 1x1 placeholder, if a frame drew it already
  t.image={data,width:w,height:h}
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.anisotropy=filtro(16,t.colorSpace===T.SRGBColorSpace?'strada':'grana')
  t.needsUpdate=true
}
export function paveTexture(id,most=8192){
  let set=cache.get(id)
  if(set)return set
  set={colour:make(true,[118,112,104,102]),detail:make(false,[128,128,220,245])}
  cache.set(id,set)
  const name='scan/tex/'+id,job={max:Math.min(most,small(8192,1024))}
  if(canDevelop)set.ready=(pacco?foglio(name,'cna').then(sheet=>develop('pave',{...job,sheet})):develop('pave',{...job,base:address(`./scan/tex/${id}/`)})).then(({width,height,colour,detail})=>{
    finer(name,'cna','pave',job,[set.colour,set.detail])
    fill(sgombera(set.colour),width,height,colour);fill(sgombera(set.detail),width,height,detail)
    stampa(set.colour) // the detail keeps its bytes: four channels that have nothing in common
    return set
  }).catch(e=>{console.warn(String(e));return set})
  return set
}

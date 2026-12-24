// Valle • what covers the land far from the road. The land cover beside it (route.js landCover, cells of 10 m) ends after 1.5 km; past that
// a noise said where spruce stands and where a field lies. Here the map itself goes on, 5 to 17 km each way: hardwoods and spruce, hayfields
// and bogs, ponds, villages, and the fine lines that roads cut into the woods. public/real/<id>.valle.bin (tools/real-valle.mjs, NLCD 2021, cells
// of 30 m, north at the top). Where the map ends, or without the file, everything is as the noise has it.
//
//   valleUniforms(u);loadValle(u)     → a promise, never rejected
//   valleGLSL: guarda(p) once at the start of main() (it asks for derivatives), then gValle and gNoto
import * as T from 'three'
import {real} from './route.js'
import {sgombera} from './sgombero.js'
import {binary} from './asset.js'
import {frei,nur} from './frei.js'

// kind of a cell → conifers among its trees, wood, water, houses and roads. Two numbers for wood: without shade of crowns and with all of it.
// 0 is not on the map: water and houses in one place.
const KIND=[[128,[0,0],255,255],[12,[255,255],0,0],[118,[255,255],0,0],[250,[255,255],0,0],[175,[110,250],0,0],[80,[45,200],0,0],[90,[8,8],0,0],[130,[20,20],0,0],[150,[0,0],255,0],
  [95,[0,190],0,105],[90,[0,175],0,180],[90,[0,150],0,255],[128,[0,0],0,0]]

export const valleGLSL=/*glsl*/`
uniform sampler2D valle;
uniform vec4 valleU,valleV; // world → picture; valleU.w: 1 once it is there
// x conifers in the wood, y wood, z water, w houses and roads; gNoto: how well the map knows this point
vec4 gValle=vec4(.5,1.,0.,0.);
float gNoto=0.;
void guarda(vec3 p){
  vec2 t=vec2(dot(p.xz,valleU.xy)+valleU.z,dot(p.xz,valleV.xy)+valleV.z),e=min(t,1.-t);
  gValle=texture2D(valle,t);
  gNoto=valleU.w*smoothstep(0.,.015,min(e.x,e.y))*(1.-smoothstep(.1,.4,min(gValle.z,gValle.w)));
}
`
export function valleUniforms(u){
  if(u.valle)return u
  const t=new T.DataTexture(new Uint8Array([128,255,0,0]),1,1);t.needsUpdate=true
  u.valle={value:t};u.valleU={value:new T.Vector4()};u.valleV={value:new T.Vector4()}
  return u
}
let file=null
// On its way while other things are built (renderer.js).
export function chiamaValle(){
  if(!real||typeof document==='undefined'||/[?&]valle=0/.test(location.search))return null
  if(!file){
    file=(async()=>{const got=await binary(`./real/${real.id}.valle.bin`);if(!got.ok)throw Error('HTTP '+got.status);return new Response((await got.blob()).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()})()
    file.catch(()=>{}) // (loadValle says so)
  }
  return file
}
export async function loadValle(u){
  valleUniforms(u)
  try{
    const raw=await chiamaValle();if(!raw)return
    const n=new DataView(raw).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n))),v=new Uint8Array(raw,4+n),{w,h}=head,px=new Uint8Array(4*w*h)
    // every value of a byte once, then the picture four bytes at a time
    const look=new Uint32Array(256),four=new Uint8Array(look.buffer);for(let b=0;b<256;b++){const [pine,[a,z],water,town]=KIND[b&15]??KIND[0];four.set([pine,Math.round(a+(z-a)*(b>>4)/15),water,town],4*b)}
    const all=new Uint32Array(px.buffer);for(let k=0;k<w*h;k++)all[k]=look[v[k]]
    file=null;frei(raw);nur(px)
    const t=new T.DataTexture(px,w,h);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.name='Valle • land cover';t.needsUpdate=true;sgombera(t)
    u.valle.value.dispose();u.valle.value=t;u.valleU.value.set(...head.u,1);u.valleV.value.set(...head.v,0)
  }catch(e){console.warn('Wide land cover missing:',e.message??e)}
}

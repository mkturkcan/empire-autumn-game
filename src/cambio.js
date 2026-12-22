// Cambio • one level of detail turns into the next without a jump.
// T.LOD asks how far the middle of a cell is and exchanges all of it from one
// frame to the next. Here every point has its own distance to the car: over a
// band of it both levels are drawn, and each pixel belongs to one of them only,
// by the same dots as the crowns of the trees (vegetation.js). The dots move on
// with every driving frame, so the averaging over frames blends the two.
// The band travels as one constant attribute of the geometry: no uniform to
// upload per draw, no second program. Geometry without it is no level at all.
import * as T from 'three'
import {lite,rich} from './leggero.js'
import {pieno} from './pieno.js'

export const trapasso={value:0} // phase of all such dots: a golden step per driving frame (nature.js wind)
export const portata={value:1} // reach of the bands, by preset (misura)
// true: only the coarse level, at every distance (a wide shadow map asks for boxes with roofs, renderer.js)
export const solo={value:false}
// a tree turns from its near mesh into the middle one over these shares of view.limbs (vegetation.js, grove-view.js)
// (Whiteface is a wall of spruce and fir, 40000 triangles each: there it is done after four fifths of the way.
// The near end stays: closer than that a whole bough is 50 pixels wide, and it changes from one frame to the next)
const parete=(globalThis.__route??new URLSearchParams(globalThis.location?.search??'').get('route'))==='whiteface'?.8:1
export const VICINO=[.28,.76*parete]
// The light game on a strong Mac: needle trees keep their single shoots nearly twice as far. A whole bough of theirs is one picture on one ribbon, and beside the
// road, at eight to twenty metres, that was a green sheet with a jagged edge. Beyond META half of the shoots, each wider (aghi.js), are enough.
export const OLTRE=rich?+(new URLSearchParams(globalThis.location?.search??'').get('oltre')??1.25):1
export const META=[8.5,12.5]
// A bough of a needle tree consists of a dozen small sprays (conifere.js fronda) before one ribbon has it alone. To where, that goes by the size of the tree in the
// picture, metres divided by its scale, and by how many stand there: the DIECI largest of each kind in the picture have them, up to 30 m, and in a dense wood the
// border comes nearer, slowly (grove-view.js). x hemlock and pine, y fir and spruce: here the first bough changes, 13 farther on the last.
// z, w the same for their single shoots: how much of the way of view.limbs the SEI nearest have them (OLTRE at most, less in a dense wood).
export const fronde={value:{x:30,y:30,z:OLTRE,w:OLTRE}},FRONDE=30,DIECI=10,SEI=6
// (young needle trees, below .6 of the full size: no longer way for their shoots, and only half of them)
export const GRANDE=[.5,.7]
export const misura=view=>{portata.value=.6+.4*(view.plants??1)}

// Vertex shader: behind its uniforms, it needs playerPos. In main: vCambio=cambia(world position);
export const cambioVertex=/*glsl*/`
attribute vec3 cambio; // from, to (metres), 1 the finer level, -1 the coarser one
uniform float passId,portata;
varying float vCambio;
float cambia(vec3 p){
  if(cambio.z==0.||passId>1.5)return 3.; // (the car's reflection takes the coarse level at any distance)
  float finer=1.-smoothstep(cambio.x*portata,cambio.y*portata,length(p.xz-playerPos.xz));
  return cambio.z>0.?finer:-1.-finer;
}`
// Fragment shader. First in main: cambia();
export const cambioFragment=/*glsl*/`
varying float vCambio;
uniform float trapasso;
uniform vec2 canopySample;
void cambia(){
  if(vCambio>2.)return;
  float dot_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);
  if(vCambio>=0.?dot_>=vCambio:dot_< -1.-vCambio)discard;
}`

// The light game has one program and one vertex layout for every part of a house (quartiere.js says why). There the band is no attribute but a number in
// the spare byte of the normal: its place in this list, counted from 1. 0 is no level. (8 more: the corner counts from the middle of the road)
export const FASCE=[[118,165,1],[118,165,-1],[62,95,1],[125,170,1],[125,170,-1],[52,75,1]]
export const cambioCasa=/*glsl*/`
uniform float passId,portata;
varying float vCambio;
float cambia(vec3 p){
  int k=int(nrm.w*127.+.5)&7;
  if(k==0||passId>.5)return 3.; // (all mirrors of the light game get the coarse level alone, specchietto.js)
  vec2 b=${FASCE.slice(0,-1).map((f,i)=>`k==${i+1}?vec2(${f[0]}.,${f[1]}.):`).join('')}vec2(${FASCE.at(-1)[0]}.,${FASCE.at(-1)[1]}.);
  float finer=1.-smoothstep(b.x*portata,b.y*portata,length(p.xz-playerPos.xz));
  return ${FASCE.flatMap((f,i)=>f[2]<0?['k=='+(i+1)]:[]).join('||')}?-1.-finer:finer;
}`

// The band for every geometry under an object. No geometry may belong to two levels.
export function segna(object,from,to,side){
  object?.traverse(o=>{
    if(!o.geometry)return
    const n=lite&&o.geometry.attributes.nrm,k=n?FASCE.findIndex(f=>f[0]===from&&f[1]===to&&f[2]===side)+1:0
    if(k)for(let i=3,a=n.array;i<a.length;i+=4)a[i]=a[i]&8|k
    else o.geometry.setAttribute('cambio',new T.InstancedBufferAttribute(new Float32Array([from,to,side]),3,false,1<<20))
  })
}
// In place of T.LOD. fine is drawn up to `to` metres from the car, coarse from `from` on (null: nothing comes after).
export class Passaggio extends T.LOD{
  constructor(u){super();this.car=u.playerPos;this.r=0}
  pair(fine,coarse,from,to){
    fine??=new T.Object3D();coarse??=new T.Object3D()
    this.from=from;this.to=to
    this.addLevel(fine,0);this.addLevel(coarse,to)
    segna(fine,from,to,1);segna(coarse,from,to,-1)
    for(const l of [fine,coarse])l.traverse(o=>{
      if(!o.geometry)return
      o.geometry.boundingBox||o.geometry.computeBoundingBox()
      const {min,max}=o.geometry.boundingBox
      this.r=Math.max(this.r,Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z)))
      const m=o.material,w=pieno(m);if(w!==m)(this.wear??=[]).push([o,w,m]) // (a Mac: a cell in which nothing dissolves, pieno.js)
    })
    return this
  }
  update(camera){
    const [fine,coarse]=this.levels,cube=solo.value||camera.parent?.type==='CubeCamera'
    const m=this.matrixWorld.elements,p=this.car.value,d=Math.hypot(m[12]-p.x,m[14]-p.z),k=portata.value
    fine.object.visible=!cube&&d-this.r<this.to*k
    coarse.object.visible=cube||d+this.r>this.from*k
    if(this.wear){const both=!cube&&d-this.r<this.to*k&&d+this.r>this.from*k;if(both!==this.both){this.both=both;for(const [o,w,m] of this.wear)o.material=both?m:w}}
  }
}

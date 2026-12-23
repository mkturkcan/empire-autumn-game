// Cambio • one level of detail turns into the next without a jump.
// T.LOD asks how far the middle of a cell is and exchanges all of it from one
// frame to the next. Here every point has its own distance to the car: over a
// band of it both levels are drawn, and each pixel belongs to one of them only,
// by the same dots as the crowns of the trees (vegetation.js). The dots move on
// with every driving frame, so the averaging over frames blends the two.
// The band travels as one constant attribute of the geometry: no uniform to
// upload per draw, no second program. Geometry without it is no level at all.
import * as T from 'three'
import {lite,rich,apparecchio} from './leggero.js'
import {SPESA,spesa} from './borsa.js'
import {pieno} from './pieno.js'

export const trapasso={value:0} // phase of all such dots: a golden step per driving frame (nature.js wind)
export const portata={value:1} // reach of the bands, by preset (misura)
export const LARGO=rich?1.25:lite?.7:1 // and the most it ever is: what stands farther from the road than a band times this is never seen on the finer level
// true: only the coarse level, at every distance (a wide shadow map asks for boxes with roofs, renderer.js)
export const solo={value:false}
// a tree turns from its near mesh into the middle one over these shares of view.limbs (vegetation.js, grove-view.js)
// (Whiteface is a wall of spruce and fir, 40000 triangles each: there it is done after four fifths of the way.
// The near end stays: closer than that a whole bough is 50 pixels wide, and it changes from one frame to the next)
const parete=(globalThis.__route??new URLSearchParams(globalThis.location?.search??'').get('route'))==='whiteface'?.8:1
export const VICINO=[.28,.76*parete]
// The light game on a strong Mac: needle trees keep their single shoots nearly twice as far. A whole bough of theirs is one picture on one ribbon, and beside the
// road, at eight to twenty metres, that was a green sheet with a jagged edge. Beyond META half of the shoots, each wider (aghi.js), are enough.
export const META=[5,15]
// And its leaves and needles stay much farther than its wood. A crown that turned from single leaves into painted boughs at five to fourteen metres, and a fir at three
// to ten, was where nearly all of what one saw changing on the way lay (tools/pops.mjs: 85 of 100 parts within thirty metres of the car). The dear part of a near tree is
// its hidden wood, 14 to 30 thousand triangles, not its foliage, 5 to 10 thousand. So three ways, each from and to in metres:
// FRONDA the leaves of a leaf tree, AGHI the shoots of a needle tree with its limbs and bole, LEGNA the wood of a leaf tree. A small leaf tree is as much sooner there as
// it is smaller (reachLod), a small needle tree is not: it has fewer shoots, each as long as those of a grown one, and its boughs change by more.
// The way is long on purpose. A bough that went over within five metres was a small jump each time, and a wood was full of them (NY-218 at 4200 m: 239 thousand sudden
// changes per 100 m, tools/pops.mjs); now single leaves go, a few of a hundred per metre, and no two pictures five frames apart can be told from each other (19 thousand).
export const FRONDA=[12,46],AGHI=[8,34],LEGNA=[10,27]
// The side twigs of a needle tree are gone here (metres, for trees of .6 of the full size and more), inside the needles where nobody sees them go.
export const RAMETTI=12.5
export const presto=mis=>Math.min(1,Math.max(.4,mis/.6))
// How many of its shoots a small tree draws: it has fewer, not smaller ones (aghi.js).
export const quanti=mis=>{const g=Math.min(2.6,Math.max(1,.6/mis));return mis<.6?Math.min(.5,.65/(g*g)):1}
// A bough of a needle tree consists of a dozen small sprays (conifere.js fronda) before one ribbon has it alone. To where, that goes by the size of the tree in the
// picture, metres divided by its scale, and by how many stand there: the DIECI largest of each kind in the picture have them, up to 30 m, and in a dense wood the
// border comes nearer, slowly (grove-view.js). x hemlock and pine, y fir and spruce: here the first bough changes, 13 farther on the last.
// (Now for the DIECI largest, up to 45: from 45 metres on a spray is five points of the picture wide.) z and w: how much of its way AGHI the shoots of both have
// (folla below).
export const FRONDE=45,DIECI=70,fronde={value:{x:FRONDE,y:FRONDE,z:1,w:1}}
// A leaf tree of the light game on a strong Mac hands over to its middle form in this order (shares of the way between the two of VICINO): the wood of the middle
// form is there and the near one goes (LEGNO), then twig after twig and bough after bough of the leaves (FOGLIE: begins, how much later the last bough, how long each).
// What is gone is not sent any more: from RESTO on there are only leaves, of fewer and fewer twigs (resta below), and beyond PIEGA metres a tree has half of its
// triangles (chioma-base.js snella; on the way there each spray opens its fold). Most trees beside a road stand just there, at 10 to 15 m from the car: every one of them
// was sent with 37000 triangles, twice, for its last few leaves (NY-23A at 5560 m: 1.8 of 6.6 million).
export const LEGNO=[.33,.76],FOGLIE=[.435,.3,.25],RESTO=.76,PIEGA=[6,8.5]
// The bole: near ones turn flat and then change places with the middle one, leaf trees where the last of their near wood goes, needle trees here
export const TRONCO=.9
// How far does all this reach? As far as the machine can carry it, and that is one number: spesa, the triangles that all trees of a picture may take in one of their two
// passes (three millions, twice, with an M5 Pro; a whole picture has eight to nine and a half then). That was reckoned from
// what an RTX 5090 needs, never measured on a Mac: so a drive measures it, and borsa.js gives and takes. Where few trees stand the ways above are longer than they say, up to AMPIA times; in the thick of a wood they are shorter, down to stretta(), the same share for all trees. grove-view.js counts and follows, slowly.
// folla: x for the wood of a leaf tree, y for its leaves; fronde z and w: for the shoots of the two kinds of needle trees. ampio: how much farther than view.crown
// trees of boughs and leaves stand before their painted cards take over, never nearer (64 to 96 m; nature.js).
export const folla={value:{x:1,y:1}},ampio={value:1},AMPIA=1.5
export const stretta=()=>.36+.24*Math.min(1,Math.max(0,(spesa.value-SPESA[0])/(SPESA[1]-SPESA[0])))
// The shrubs of the wood's edge (cespo.js) have no card. 220 triangles each: they stand as far as one is ten points high, and go leaf by leaf over the last hundred
// metres. (At the border of the trees, 64 m, whole hedges beside the road grew out of nothing.)
export const CESPI=[150,250]
// What of a near crown is still there after a share cu (0 to 1) of its way, by the numbers of its twigs, the same on every tree: the lists end there.
// A twig loses its leaves one by one within a quarter of the way, the ones with the highest numbers first; of the shoots of a needle tree each gets thinner within .4 of it.
// (Keep in step with vegetation.js cede and aghi.js.)
export const resta=(cu,leaf)=>{const c=leaf?cu*Math.sqrt(cu):cu,k=1-(c-.33*c*(1-c));return leaf?(k<.1667?Math.sqrt(.375*k):k<.8333?.75*k+.125:1-Math.sqrt(.375*(1-k)))/.75:Math.min(1,1.4*k)}
// Near the summit of Whiteface spruce and fir lie on the ground as mats, 700 of them in one picture. Beyond so many metres by its size (metres divided by the scale of
// the tree: about 150 rows of the picture) such a mat is every second bough, one piece each and wider (chioma-base.js stuoia).
export const STUOIA=125
// Every tree became its card at 51 to 64 m, whatever its size: a grown fir was 330 rows of the picture tall by then, one of five metres 95, still with a thousand
// triangles, and Whiteface has seven hundred of those in one picture. On a strong Mac the way counts by the size of the tree: x times its size (1 grown), y at least.
// (Needle trees only, code 0: a leafy crown is as wide as it is high, and what of it stands before the tree beside it is lost on a flat card.
// Not the low mats near a summit, below .3: the wind has bent those out of the form that is painted on the card. And not in snow, where a card is paler than a
// tree with snow on every bough: nature.js wood sets y to 1.) ?piccoli=1: as before.
export const POCO=+(new URLSearchParams(globalThis.location?.search??'').get('piccoli')??.55),piccoli={value:rich&&!/[?&]carte=1/.test(globalThis.location?.search??'')?{x:1.35,y:POCO}:{x:0,y:1}}
export const anzitempo=(mis,code)=>code>.0004||mis<.3&&code>-.0002?1:Math.min(1,Math.max(piccoli.value.y,piccoli.value.x*mis))
// (a strong Mac: the close things of a house and of a wall ended at 18 to 30 m with .76, right before the car)
export const misura=view=>{portata.value=Math.min(LARGO,view.rich?1.25:.6+.4*(view.plants??1))}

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
export const FASCE=[[118,165,1],[118,165,-1],[62,95,1],[125,170,1],[125,170,-1],[52,75,1],[24,38,1]] // (the last: minuta in real-buildings.js. No eighth: three bits)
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
    if(k)for(let i=3,a=n.array;i<a.length;i+=4)a[i]=a[i]&120|k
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
  // Metres from the car to where the finer level begins; below 0 it is drawn.
  oltre(){const m=this.matrixWorld.elements,p=this.car.value;return Math.hypot(m[12]-p.x,m[14]-p.z)-this.r-this.to*portata.value}
  // Is it near enough to have its corners on the card? (a phone: Storm King Highway has 467 houses, and the fine parts of all of them were 150 MB)
  presso(){const near=!(this.oltre()>apparecchio.leave);if(near)this.su=true;return near}
  update(camera){
    const [fine,coarse]=this.levels,cube=solo.value||camera.parent?.type==='CubeCamera'
    const m=this.matrixWorld.elements,p=this.car.value,d=Math.hypot(m[12]-p.x,m[14]-p.z),k=portata.value
    if(fine.object.visible)this.su=true
    else if(this.su&&d-this.r-this.to*k>apparecchio.leave){this.su=false;fine.object.traverse(o=>{if(o.geometry?.index?.array.length)o.geometry.dispose()})} // (hedges stay: the page has let go of its copy, snello in leggero.js)
    fine.object.visible=!cube&&d-this.r<this.to*k
    coarse.object.visible=cube||d+this.r>this.from*k
    if(this.wear){const both=!cube&&d-this.r<this.to*k&&d+this.r>this.from*k;if(both!==this.both){this.both=both;for(const [o,w,m] of this.wear)o.material=both?m:w}}
  }
}

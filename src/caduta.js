// Caduta (the fall). A maple standing on a lawn lies there a second time, as a
// carpet in its own colour: closed round the trunk, loose leaves a crown radius
// farther out, all drawn a little to the lee. What the wind takes along stops
// at the first hedge, fence or wall. With every survey of prato.js the crowns
// round about are painted into a small map, colour times cover in rgb, cover in
// a, and whatever stands on the ground into another. Blades, loose leaves
// (lettiera.js) and the distant sward read the same maps, so a carpet is the
// same from ten metres and from two hundred.
import * as T from 'three'
import {landCover} from './route.js'
import {STRIDE} from './scatter.js'
import {fallHueGLSL} from './bosco.js'

const CAP=9000,SNAG=.4213
// Crowns in closed woods lie over litter anyway (lettiera.js).
const wood=(x,z)=>(landCover(x,z)&15)===0,deep=(x,z)=>wood(x,z)&&wood(x+12,z)&&wood(x-12,z)&&wood(x,z+12)&&wood(x,z-12)
const crownVertex=fallHueGLSL+/*glsl*/`
attribute vec4 crown; // x, z, radius, autumn code (scatter.js fallCode)
uniform vec4 frame;
varying vec2 q;
varying vec3 ink;
void main(){
  q=position.xy*1.75;
  // The code as autumnLeaf() reads it (vegetation.js), duller by a few days.
  float c=crown.w*17.7778,brown=floor(c)/7.,h=clamp(fract(c)*1.0204,0.,1.);
  ink=mix(autumnHue(h),mix(vec3(.52,.3,.11),vec3(.43,.19,.08),h),brown)*vec3(.66,.6,.6);
  vec2 xz=crown.xy+(q+vec2(.24,.12))*crown.z;
  gl_Position=vec4(vec2(xz.x-frame.x,frame.y-xz.y)*frame.z*2.,0.,1.);
}`
const crownFragment=/*glsl*/`
varying vec2 q;
varying vec3 ink;
void main(){
  float a=1.-smoothstep(.2,1.7,length(q));a*=a*.97;
  gl_FragColor=vec4(ink*a,a);
}`
const edgeVertex=/*glsl*/`
varying float high;
void main(){vec4 w=modelMatrix*vec4(position,1.);high=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`
// Whatever stops a leaf: from a hand's breadth up, but no wire or porch roof.
const edgeFragment=/*glsl*/`
varying float high;
uniform sampler2D capM;
uniform float size;
void main(){
  float up=high-textureLod(capM,gl_FragCoord.xy/size,0.).r;
  if(up<.1||up>1.9)discard;
  gl_FragColor=vec4(1.);
}`

export class Caduta{
  constructor(nature){
    this.nature=nature;this.lists=new Map();this.sig=''
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3));g.setIndex([0,1,2,1,3,2])
    this.crowns=new T.InstancedBufferAttribute(new Float32Array(4*CAP),4);this.crowns.setUsage(T.DynamicDrawUsage)
    g.setAttribute('crown',this.crowns);g.instanceCount=0
    this.mat=new T.ShaderMaterial({name:'Leaf carpets',uniforms:{frame:{value:new T.Vector4()}},vertexShader:crownVertex,fragmentShader:crownFragment,depthTest:false,depthWrite:false,side:T.DoubleSide,transparent:true,premultipliedAlpha:true})
    this.mesh=new T.Mesh(g,this.mat);this.mesh.frustumCulled=false
    this.scene=new T.Scene();this.scene.add(this.mesh);this.scene.matrixWorldAutoUpdate=false
    this.edgeMat=new T.ShaderMaterial({name:'Leaf stops',uniforms:{capM:{value:null},size:{value:512}},vertexShader:edgeVertex,fragmentShader:edgeFragment,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.NoBlending})
  }
  // Every broadleaf tree has one crown card (type 17): its width, place, colour.
  of(i){
    const items=this.nature?.landscape?.grove?.get(i);if(!items)return null
    let l=this.lists.get(i)
    if(l?.items!==items){
      const v=[]
      for(let j=0;j<items.length;j+=STRIDE){
        if(items[j+19]!==17)continue
        const c=items[j+11]-(items[j+11]>.6?1:0) // cards beyond the full trees add one
        if(c>.0004&&Math.abs(c-SNAG)>1e-4&&!deep(items[j+12],items[j+14]))v.push(items[j+12],items[j+14],items[j]*.5,c)
      }
      this.lists.set(i,l={items,v})
    }
    return l.v
  }
  // Collects the crowns of these chunks; true if that is a new set, for
  // instance because a grove has arrived since.
  gather(chunks){
    const got=chunks.filter(i=>this.of(i)),sig=got.join()
    if(sig===this.sig)return false
    this.sig=sig;let n=0
    for(const i of got){const v=this.of(i),m=Math.min(v.length,4*(CAP-n));this.crowns.array.set(m<v.length?v.slice(0,m):v,4*n);n+=m/4}
    for(const i of this.lists.keys())if(!got.includes(i))this.lists.delete(i)
    this.crowns.clearUpdateRanges();this.crowns.addUpdateRange(0,4*n);this.crowns.needsUpdate=true
    this.mesh.geometry.instanceCount=n
    return true
  }
  paint(r,target,frame,cam){
    this.mat.uniforms.frame.value.copy(frame)
    r.setClearColor(0x000000,0);r.setRenderTarget(target);r.clear();r.render(this.scene,cam)
  }
}

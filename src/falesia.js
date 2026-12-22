// Passo • Falesia
// A per-instance exchange of the existing boulders for their sculpted
// shape keys. The mesh is already at its exact rest position at the switch.
// The same coarse mesh still carries the roots, contact survey and shadows.
import * as T from 'three'
import {binary} from './asset.js'
import {stoneBounds,streamRange,uploadStone} from './stone-view.js'

export function parseFalesia(buf){
  const read=new DataView(buf)
  if(read.getUint32(0)!==0x46414c31)throw Error('Incorrect cliff relief format')
  let start=4
  const list=[]
  for(let id=0;id<6;id++){
    const n=read.getUint32(start,true),count=read.getUint32(start+4,true)
    if(!n||n>65535||!count||count%3)throw Error('Missing outcrop patches')
    const vertices=new Float32Array(buf,start+8,n*16)
    const index=new Uint16Array(buf,start+8+n*64,count)
    const group=new T.BufferGeometry()
    const block=new T.InterleavedBuffer(vertices,16)
    for(const [name,size,offset] of [
      ['position',3,0],['normal',3,3],['uv',2,6],
      ['erosion',3,8],['reliefNormal',3,11],['quartz',2,14]
    ])group.setAttribute(name,new T.InterleavedBufferAttribute(block,size,offset))
    group.setIndex(new T.BufferAttribute(index,1))
    group.computeBoundingSphere()
    group.boundingSphere.radius+=.18
    list.push(group)
    start+=8+n*64+count*2
  }
  if(start!==buf.byteLength)throw Error('Incomplete alpine archive')
  return list
}
export async function falesiaData(){
  const resource=await binary('./models/falesia.bin')
  if(!resource.ok)throw Error('Missing Falesia geometry')
  return parseFalesia(await resource.arrayBuffer())
}

// The coarse, far and mirror passes share the existing boulders. Keep
// their original survey order. An unused slot in a 3x4 transform marks
// each close replacement for the main camera only.
// One midpoint split of every face. The strata displacement (strataGLSL)
// needs about ten centimetres between vertices to cut a ledge.
export function subdivide(geo){
  const src=geo.attributes.position.data.array,stride=16,index=geo.index.array
  const edges=new Map(),out=[...src],tris=[]
  const mid=(a,b)=>{
    const key=a<b?a*65536+b:b*65536+a
    let m=edges.get(key)
    if(m===undefined){
      m=out.length/stride
      for(let k=0;k<stride;k++)out.push(.5*(src[a*stride+k]+src[b*stride+k]))
      edges.set(key,m)
    }
    return m
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
    tris.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)
  }
  if(out.length/stride>65535)return geo
  const g=new T.BufferGeometry()
  const block=new T.InterleavedBuffer(new Float32Array(out),stride)
  for(const [name,size,offset] of [
    ['position',3,0],['normal',3,3],['uv',2,6],
    ['erosion',3,8],['reliefNormal',3,11],['quartz',2,14]
  ])g.setAttribute(name,new T.InterleavedBufferAttribute(block,size,offset))
  g.setIndex(new T.BufferAttribute(new Uint16Array(tris),1))
  g.boundingSphere=geo.boundingSphere.clone()
  return g
}

export class Falesia{
  constructor(geos,material,depth){
    this.occluders=[]
    this.hulls=geos.map(stoneBounds)
    this.updates=geos.map(streamRange)
    geos=geos.map((geo,id)=>id<4?subdivide(geo):geo)
    this.dirtyMask=0
    this.root=new T.Group()
    this.root.name='Falesia • near outcrops'
    this.layers=geos.map((geo,id)=>{
      const mesh=new T.InstancedMesh(geo,material,id<4?47:168)
      mesh.name='Falesia • '+['Naso','Gola','Corno','Muro','Ciottolo','Macigno'][id]
      mesh.frustumCulled=false
      mesh.layers.set(3)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,new T.Color())
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.count=0
      this.root.add(mesh)
      if(depth){
        // Reuse the same matrices, erosion weights and position shader.
        // Overlapping blocks must agree down to the last depth bit.
        const z=new T.InstancedMesh(geo,depth,1)
        z.name='Crag depth'
        z.layers.set(9);z.renderOrder=-4
        z.instanceMatrix=mesh.instanceMatrix;z.instanceColor=mesh.instanceColor
        z.frustumCulled=false;z.visible=false
        z.count=0
        this.occluders[id]=z
        this.root.add(z)
      }
      return mesh
    })
  }
  populate(nature,eye,fx,fz,aperture,around,cut=null){
    // Use the stone centre rather than a vertex distance. Otherwise a
    // large slab can change topology across its silhouette.
    const density=nature.density
    const refresh=!cut||cut.changed!==false
    this.dirtyMask=0
    for(let id=0;id<6;id++){
      const host=nature.sets[id+5],mesh=this.layers[id]
      const src=host.instanceMatrix.array,dst=mesh.instanceMatrix.array
      const colors=host.instanceColor.array
      const small=id>=4
      const range=(small?11.2:19.2)*density
      const r2=(range+(cut?cut.pad:7.13))**2
      // Nature puts all guides inside the much larger mirror range
      // first. The remaining guides cannot reach the replacement band.
      const total=small?host.count:host.short??host.count
      let drawn=0,dirty=refresh
      for(let j=0;j<total;j++){
        const i=j*16
        const dx=src[i+12]-eye.x,dz=src[i+14]-eye.z
        let include=dx*dx+dz*dz<=r2&&drawn<mesh.instanceMatrix.count
        if(include&&cut)include=cut.visible(src,i,this.hulls[id])
        else if(include&&!around){
          const ahead=dx*fx+dz*fz
          include=ahead>=(small?-10:-15)&&Math.abs(dx*fz-dz*fx)<=Math.max(0,ahead)*aperture+(small?13:18)
        }
        // Until the full survey changes, an identical replacement prefix
        // is already resident on the GPU. Only a changed flag can move it.
        const mark=include?1:0
        if(src[i+7]!==mark){
          src[i+7]=mark
          dirty=true
          this.dirtyMask|=1<<id
        }
        if(!include)continue
        if(dirty){
          const k=drawn*16
          for(let l=0;l<16;l++)dst[k+l]=src[i+l]
          for(let l=0;l<3;l++)mesh.instanceColor.array[drawn*3+l]=colors[j*3+l]
          dst[k+7]=range
        }
        drawn++
      }
      mesh.visible=drawn>0
      mesh.count=drawn
      const z=this.occluders[id]
      if(z){z.visible=drawn>0;z.count=drawn}
      if(drawn&&dirty)uploadStone(mesh,this.updates[id])
    }
  }
}

// The geological belt mirrors regionalRock() in light.js (world z). Keep
// the two in step if the route is re-projected.
export const strataGLSL=/*glsl*/`
float rockHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float catskillBelt(vec3 p){return smoothstep(3700.,4300.,-p.z)*(1.-smoothstep(7700.,8300.,-p.z));}
const vec2 strike=vec2(.893,-.45);
// Relief (m) of a bedded, jointed face along its horizontal normal.
// cell = (fraction up the bed, fraction across the joint block, bed id,
// block hash). warp is a slow 0..1 field that rolls the beds gently.
float strata(vec3 p,float cat,float warp,out vec4 cell){
  float T=mix(1.85,.56,cat);
  float y=p.y+(warp-.5)*mix(1.1,.45,cat)+.035*dot(p.xz,vec2(.31,.2))*(1.-cat);
  float k=y/T,id=floor(k),f=k-id;
  // Uneven beds: move each parting a little up or down.
  float shift=(rockHash(vec2(id,7.3))-.5)*.36;
  f=f<.5+shift?f*.5/(.5+shift):.5+(f-.5-shift)*.5/(.5-shift);
  float S=mix(2.3,1.35,cat)*(.75+.5*rockHash(vec2(id,1.9)));
  float s=dot(p.xz,strike)/S+rockHash(vec2(id,3.1))*.67;
  float jid=floor(s),j=s-jid;
  float b=rockHash(vec2(id,jid));
  cell=vec4(f,j,id,b);
  float z=f*T;
  // Each block stands proud or sits back of its neighbours.
  float h=(b-.5)*mix(.13,.1,cat);
  // A recessed shale parting under every bed: the overhang above it.
  h-=mix(.06,.12,cat)*(1.-smoothstep(.0,mix(.14,.07,cat),z));
  // Hard top edge, slightly broken back.
  h-=.03*smoothstep(T-.045,T,z);
  // Open vertical joints.
  float jd=min(j,1.-j)*S;
  h-=mix(.075,.055,cat)*(1.-smoothstep(.0,mix(.07,.045,cat),jd));
  // Glacial polish rounds the massive blocks.
  h-=(1.-cat)*(.07*sq(2.*f-1.)+.05*sq(2.*j-1.));
  return h;
}
`
export const cragVertex=/*glsl*/`
  invariant gl_Position;
  uniform vec3 playerPos;
  uniform sampler2D fields;
  attribute vec3 erosion,reliefNormal;
  attribute vec2 quartz;
  varying vec3 P,N,Vcolor;
  varying vec2 coord;
  varying vec4 vMode;
  varying float keep,bedrock;
  float sq(float x){return x*x;}
  `+strataGLSL+/*glsl*/`
  void main(){
    mat3 m=mat3(instanceMatrix);
    vec3 anchor=instanceMatrix[3].xyz;
    float reach=instanceMatrix[1].w;
    float range=length(playerPos.xz-anchor.xz);
    float t=1.-smoothstep(reach*.56,reach,range);
    vec3 local=position+erosion*t;
    vec3 scale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    vec3 a=m*(normal/scale);
    vec3 b=m*(reliefNormal/scale);
    N=normalize(mix(a,b,t));
    vMode=vec4(3.,mix(uv,quartz,t),.5+.5*local.y);
    coord=vec2(0.);
    keep=t;
    Vcolor=instanceColor;
    // Loose blocks: knock off corners and edges along a few random
    // fracture planes, flat with a sharp arris (glacial erratics keep
    // their rounded form). Plain unit-box local space, never downward.
    bedrock=smoothstep(1.8,3.,length(m[1]));
    float loose=(1.-bedrock)*t*(1.-.8*step(.62,rockHash(instanceColor.gb*71.)));
    if(loose>.01){
      vec3 cut=vec3(0.);
      for(int k=0;k<7;k++){
        vec2 s=anchor.xz*.731+float(k)*vec2(3.17,7.91);
        float az=rockHash(s)*6.2832,el=mix(-.1,.95,rockHash(s+1.3));
        vec3 dir=vec3(cos(az)*sqrt(1.-el*el),el,sin(az)*sqrt(1.-el*el));
        float d=k<4?mix(.52,.72,rockHash(s+2.9)):mix(.74,.86,rockHash(s+4.1));
        float over=dot(local,dir)-d;
        if(over>0.){local-=dir*over*loose;cut=dir;}
      }
      if(dot(cut,cut)>0.)N=normalize(mix(N,normalize(m*(cut/scale)),loose));
      keep=max(keep,loose);
    }
    P=m*local+anchor;
    // Cut the beds, partings and joints into the face as the sculpted
    // replacement fades in. Walls move out or in along their horizontal
    // normal; gentle tops step down bed by bed.
    float cat=catskillBelt(P);
    vec4 cell;
    float h=strata(P,cat,textureLod(fields,P.xz*.019+.31,0.).r,cell);
    float T=mix(1.85,.56,cat);
    // Tall stones weather into stairs: within each bed the face stands
    // plumb, and the bed above steps back (or out, under an overhang).
    float wall=length(N.xz);
    vec2 nh=N.xz/max(wall,.001);
    // Bedrock cuts and crags only; boulders keep their own rounded form.
    float big=bedrock*t*smoothstep(.22,.5,wall);
    float slope=clamp(N.y/max(wall,.2),-1.3,1.3);
    float z=cell.x*T;
    float stair=clamp(slope*(slope>0.?z:z-T),-.42,.42)*big*mix(.8,1.,cat);
    P.xz+=nh*(stair+h*t*bedrock);
    keep=max(keep*(1.-bedrock),big);
    N=normalize(mix(N,vec3(nh.x,N.y*.15,nh.y),big*min(1.,abs(slope)*1.5)*.85));
    P.y+=smoothstep(.6,.92,N.y)*cat*t*.3*T*(smoothstep(.62,1.,cell.x)-cell.x+.3);
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
  }
`

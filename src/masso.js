// Passo • Massi: scanned boulders and talus (Poly Haven CC0 photogrammetry).
// The loose rocks of the habitat survey (ids 5..8 below bedrock size, scree
// 9..10) are drawn as real scanned stones instead of the procedural shards.
// The multi-rock sets are split into single stones; each stone gets a near
// mesh (the scan LOD) and a far one clustered from it. A survey record keeps
// its site, size and brightness; the stone takes a random yaw, a mild
// stretch toward the record's proportions, leans part way onto the slope and
// is sunk 10-25% into the ground (deeper on a slope, so no downhill edge
// floats). Moss, leaf litter and snow settle on its upward faces by world
// up; a damp dark band and fines sit where it meets the soil.
// Without the scan files on disk nothing is diverted and the procedural
// rocks stay. Safe to import without a DOM or GPU.
import * as T from 'three'
import {common} from './light.js'
import {soilGLSL} from './soil-view.js'
import {alpineSurface} from './alpine.js'
import {altiGLSL} from './terreno.js'
import {scanModel,scanTexture} from './scan.js'
import {plants} from './flora.js'
import {groundUniforms,ledgeAt,vn} from './terreno.js'
import {real,routeName} from './route.js'
import {nearBuilding} from './scatter.js'
import {Sassi} from './sassi.js'

// id, albedo gain (scans are dark and differ), keep colour (moss sets keep
// their own green), weight in the draw.
const SCANS=[
  ['boulder_01',2.6,.25,2],
  ['namaqualand_boulder_02',2.4,.1,2],
  ['rock_07',2.5,.2,2],
  ['rock_09',2.4,.2,2],
  ['rock_moss_set_01',2.2,.75,1],
  ['rock_moss_set_02',2.2,.75,1]
]
const NEAR=45,CAP=real?1100:360,TAU=Math.PI*2
// The country rock each road's loose stones are broken from (pendio.js has
// the same rock in place), as a tint on the greyed scans.
const TONE=({ny23a:'1.,.97,.93',ny218:'1.22,1.08,.98',whiteface:'1.62,1.62,1.57',ny86:'.95,.97,.97',ny73:'.84,.87,.89',ny9n:'1.12,1.07,1.'})[routeName]??'1.,1.,1.'

// Vertex clustering on a grid in unit rock space, keyed with a coarse UV
// cell so texture seams survive: the far mesh. Both sides of a seam share one
// place per cell of space, or the seam would open into a crack.
export function cluster(src,cells){
  const pos=src.attributes.position,nor=src.attributes.normal,uv=src.attributes.uv,ix=src.index.array
  const box=new T.Box3().setFromBufferAttribute(pos),size=box.getSize(new T.Vector3())
  const cell=Math.max(size.x,size.y,size.z)/cells
  const map=new Map(),rep=new Int32Array(pos.count),acc=[],room=new Map()
  for(let i=0;i<pos.count;i++){
    const where=`${Math.floor((pos.getX(i)-box.min.x)/cell)},${Math.floor((pos.getY(i)-box.min.y)/cell)},${Math.floor((pos.getZ(i)-box.min.z)/cell)}`,k=`${where},${Math.floor(uv.getX(i)*12)},${Math.floor(uv.getY(i)*12)}`
    let c=map.get(k),m=room.get(where)
    if(!m)room.set(where,m=[0,0,0,0])
    if(c===undefined){c=acc.length;map.set(k,c);acc.push([m,0,0,0,0,0,0,0,0])}
    const a=acc[c]
    m[0]+=pos.getX(i);m[1]+=pos.getY(i);m[2]+=pos.getZ(i);m[3]++
    a[3]+=nor.getX(i);a[4]+=nor.getY(i);a[5]+=nor.getZ(i)
    a[6]+=uv.getX(i);a[7]+=uv.getY(i);a[8]++
    rep[i]=c
  }
  const p=new Float32Array(acc.length*3),n=new Float32Array(acc.length*3),t=new Float32Array(acc.length*2)
  acc.forEach((a,c)=>{
    const w=1/a[8],l=Math.hypot(a[3],a[4],a[5])||1,m=a[0]
    p.set([m[0]/m[3],m[1]/m[3],m[2]/m[3]],c*3);n.set([a[3]/l,a[4]/l,a[5]/l],c*3);t.set([a[6]*w,a[7]*w],c*2)
  })
  const out=[]
  for(let i=0;i<ix.length;i+=3){
    const a=rep[ix[i]],b=rep[ix[i+1]],c=rep[ix[i+2]]
    if(a!==b&&b!==c&&a!==c)out.push(a,b,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('normal',new T.BufferAttribute(n,3))
  g.setAttribute('uv',new T.BufferAttribute(t,2))
  g.setIndex(out)
  return g
}

// Unit stone: footprint centred, base on y=0, largest horizontal half extent 1.
function unit(g){
  g.computeBoundingBox()
  const b=g.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3())
  const r=.5*Math.max(s.x,s.z)
  g.translate(-c.x,-b.min.y,-c.z)
  g.scale(1/r,1/r,1/r)
  g.computeBoundingSphere()
  // The shadow pass draws rocks with the habitat depth material (rock mode).
  const info=new Float32Array(g.attributes.position.count*4)
  for(let i=0;i<info.length;i+=4){info[i]=3;info[i+1]=1;info[i+2]=1}
  g.setAttribute('info',new T.BufferAttribute(info,4))
  return s.y/r
}

const vertex=/*glsl*/`
attribute vec4 seat;
uniform float massiEdge;
uniform vec3 playerPos;
varying vec3 P,N,Vtint;
varying vec2 vUv;
varying vec4 vSeat;
varying float vUp;
void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 q=instanceMatrix[3].xyz;
  // Sink a stone into the slope over the last metres of its range.
  // Cobbles go long before the blocks do: their own edge comes in the seat.
  float edge=seat.y>2.?min(seat.y,massiEdge):massiEdge;
  float bury=smoothstep(.78*edge,edge,length(playerPos.xz-q.xz));
  if(bury>.999){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 local=m*(position*(1.-bury));
  P=q+local;
  vec3 sc=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  N=normalize(m*(normal/sc));
  vUv=uv;
  vSeat=vec4(seat.xy,sqrt(sc.y),seat.w);
  vUp=position.y;
  Vtint=instanceColor;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`

const fragment=soilGLSL+alpineSurface+/*glsl*/`
uniform sampler2D rockMap,rockNormal,rockArm,mossMap,mossNormal;
uniform highp sampler2DArray groundMap;
uniform float groundReady,rockGain,rockKeep,rockAo,damp;
varying vec3 P,N,Vtint;
varying vec2 vUv;
varying vec4 vSeat;
varying float vUp;
float mh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 n=safeNorm(N);
  if(!gl_FrontFacing)n=-n;
  vec3 raw=texture2D(rockMap,vUv).rgb;
  float lum0=dot(raw,vec3(.3,.59,.11));
  // Grey the scans toward Upstate sandstone and gneiss; the moss sets keep
  // their own green, nothing keeps the desert red.
  float green=sat((raw.g-max(raw.r,raw.b))*12.);
  vec3 albedo=mix(vec3(lum0)*vec3(.97,.99,1.03),raw,mix(rockKeep,.9,green*rockKeep))*rockGain;
  albedo*=dot(Vtint,vec3(.333))*(.88+.24*vSeat.w);
  ${real?`albedo*=vec3(${TONE});`:''}
  albedo=min(albedo,vec3(.8));
  float alpine=highPass(P);
  ${real?.treeline?`// Above the trees lichen covers what moss does below.
  float alti=${altiGLSL('P.y')};
  // (and the blocks are of the same pale stone as the slabs they fell from)
  float pale=dot(albedo,vec3(.3,.59,.11));
  albedo=mix(albedo,vec3(.97,1.,1.01)*clamp(.33+.9*(pale-.2),.15,.5)*(.82+.36*texture2D(fields,P.xz*.31+P.y*vec2(.17,.23)).b),alti);`:''}
  if(passId>.5){
    float up=smoothstep(.55,.9,n.y)*forest;
    vec3 c=mix(albedo,vec3(.09,.1,.05),up*.5);
    c*=ambientLight(n,P)+keyLight*(sat(dot(n,sun))+.07)*surfaceLight(P,n);
    gl_FragColor=vec4(aerial(c,P),1.);
    return;
  }
  vec3 view=safeNorm(cameraPosition-P);
  float dist=length(cameraPosition-P);
  // Tangent frame from screen derivatives (the scans carry no tangents).
  vec3 dp1=dFdx(P),dp2=dFdy(P);
  vec2 du1=dFdx(vUv),du2=dFdy(vUv);
  vec3 t=dp1*du2.y-dp2*du1.y,b=dp2*du1.x-dp1*du2.x;
  float inv=inversesqrt(max(1e-12,max(dot(t,t),dot(b,b))));
  vec3 nt=texture2D(rockNormal,vUv).xyz*2.-1.;
  vec3 nr=safeNorm(t*inv*nt.x+b*inv*nt.y+n*max(.2,nt.z));
  vec3 arm=texture2D(rockArm,vUv).rgb;
  float ao=rockAo>.5?arm.r:1.;
  float rough=rockAo>.5?arm.g:arm.r;
  // Cavities read darker than the scan's AO alone: a crevice term from
  // the scan's own luminance (deep joints are the darkest texels).
  float crevice=smoothstep(.02,.1,lum0*rockGain*.4+.03);
  ao*=mix(.55,1.,crevice);

  // World up: moss in the shade and the woods, leaf litter on flat tops,
  // both broken by a slow clump field.
  float clump=texture2D(fields,P.xz*.37+P.y*vec2(.21,-.13)).a;
  float up=smoothstep(.35,.85,n.y);
  float shade=1.-sat(dot(n,sun)+.25);
  float m0=up*(.45+.55*forest)+.3*shade*forest*smoothstep(-.2,.4,n.y);
  m0*=(1.-.85*alpine)*(1.-.6*snowCover)${real?.treeline?'*(1.-.9*alti)':''};
  float moss=smoothstep(.0,.2,m0+.6*(clump-.5)-.45-lum0*.8+.15);
  if(moss>.003){
    vec2 mq=P.xz*.28+vec2(P.y*.2,0.);
    vec3 cm=texture2D(mossMap,mq).rgb;
    cm=mix(vec3(dot(cm,vec3(.3,.59,.11))),cm,.7)*vec3(1.7,1.9,1.3);
    ${real?`if(groundReady>.5){
      // The moss floor scan: cushions, twigs and needles, not paint.
      vec4 mf=texture(groundMap,vec3(P.xz*.62+P.y*vec2(.3,-.21),3.));
      float ml=dot(mf.rgb,vec3(.3,.59,.11));
      cm=mix(vec3(.075,.095,.022),vec3(.2,.235,.06),smoothstep(.08,.34,ml))*(.55+.9*mf.a);
      moss=smoothstep(.12,.55,moss*(.55+.9*mf.a));
    }`:''}
    albedo=mix(albedo,cm,moss);
    vec3 mn=texture2D(mossNormal,mq).xyz*2.-1.;
    nr=safeNorm(mix(nr,safeNorm(n+vec3(mn.x,0.,mn.y)*.6),moss));
    rough=mix(rough,.85,moss);
  }
  float litter=0.;
  if(groundReady>.5){
    float lw=pow(sat((n.y-.55)/.4),2.)*forest*(1.-snowCover);
    lw*=.75*smoothstep(.5,.75,clump+.25*mh(floor(P.xz*3.)));
    if(lw>.003){
      vec4 lc=texture(groundMap,vec3(P.xz*.5,0.));
      litter=lw*smoothstep(.04,.1,dot(lc.rgb,vec3(.33)));
      albedo=mix(albedo,lc.rgb*1.3,litter);
      nr=safeNorm(mix(nr,n,litter*.6));
      rough=mix(rough,.8,litter);
    }
  }
  // Where it meets the soil: damp, dark fines and an occlusion skirt.
  // (in step with the size of the stone, or a cobble is all skirt and black)
  float h=(P.y-vSeat.x)*max(1.,.7/max(vSeat.z,.06));
  float skirt=1.-smoothstep(0.,.32,h);
  albedo=mix(albedo,albedo*vec3(.55,.5,.45),skirt*.6);
  vec4 bed=groundContact(P);
  ao*=mix(.45,1.,smoothstep(-.05,.35,h));
  ao*=mix(.75,1.,smoothstep(.0,.6,vUp));

  float snow=max(snowField(P,n,alpine,lum0+.4,.054,.6*clump+.4*lum0),snowCover*smoothstep(.15,.5,n.y+.3*(clump-.5)));
  vec3 col=mix(albedo*(1.-.263*snow)*mix(1.,.6,damp),firn(lum0,surfaceLight(P,n)),snow);
  nr=safeNorm(mix(nr,n,snow*.7));
  float wet=sat(damp*(.6+.4*(1.-rough))+.4*skirt);
  float bias=.02+.04*(1.-dot(n,sun));
  float sh=surfaceLight(P+n*bias,n);
  float diff=sat(dot(nr,sun))*smoothstep(-.216,.056,dot(n,sun));
  float r=mix(rough,.25,wet*.8);
  float spec=pow(sat(dot(nr,safeNorm(sun+view))),mix(60.,8.,r));
  col*=(ambientLight(nr,P)*ao+keyLight*(diff+.05*ao)*sh);
  col+=keyLight*spec*sh*(.04+.5*wet)*(1.-r*.8)*(1.-.844*snow);
  gl_FragColor=vec4(aerial(col,P),1.);
}`

function hash(x,z,k){
  const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453
  return v-Math.floor(v)
}

// The real roads break their own stones (sassi.js); the scans serve the old one.
class Scans{
  constructor(shared){
    this.root=new T.Group()
    this.root.name='Massi • scanned boulders'
    this.ready=false
    this.kinds=[]
    this.meshes=[]
    this.edge={value:120}
    if(typeof fetch!=='function'||typeof document==='undefined')return
    groundUniforms(shared)
    const moss=scanTexture('mossy_rock')
    Promise.all(SCANS.map(([id,gain,keep,weight])=>scanModel(id).then(({geometry,material})=>{
      const arm=material.aoMap||material.metalnessMap
      const parts=plants(geometry).filter(g=>g.index.count>=600)
      return parts.map(g=>{
        const H=unit(g)
        const far=cluster(g,13)
        unit(far)
        const mat=new T.ShaderMaterial({
          uniforms:{...shared,massiEdge:this.edge,rockMap:{value:material.map},rockNormal:{value:material.normalMap},
            rockArm:{value:arm||material.roughnessMap},rockAo:{value:arm?1:0},rockGain:{value:gain},rockKeep:{value:keep},
            mossMap:{value:moss.map},mossNormal:{value:moss.normalMap}},
          vertexShader:vertex,fragmentShader:common+fragment})
        mat.name='Massi '+id
        const lods=[g,far].map((geo,lod)=>{
          const m=new T.InstancedMesh(geo,mat,CAP)
          m.name=`Massi • ${id} ${lod?'far':'near'}`
          m.instanceMatrix.setUsage(T.DynamicDrawUsage)
          m.setColorAt(0,new T.Color(1,1,1))
          m.instanceColor.setUsage(T.DynamicDrawUsage)
          const seat=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4)
          seat.setUsage(T.DynamicDrawUsage)
          geo.setAttribute('seat',seat)
          m.count=0;m.frustumCulled=false
          m.layers.set(3)
          m.renderOrder=0
          this.root.add(m)
          this.meshes.push(m)
          return m
        })
        return {H,lods,weight:weight/parts.length}
      })
    }).catch(e=>{console.warn('massi',id,String(e));return []}))).then(all=>{
      this.kinds=all.flat()
      let total=0
      for(const k of this.kinds)total+=k.weight
      let run=0
      for(const k of this.kinds){run+=k.weight/total;k.cdf=run}
      this.ready=this.kinds.length>0
      if(this.ready)this.onReady?.()
    })
  }
  begin(edge){
    this.edge.value=edge
    for(const m of this.meshes)m.count=0
  }
  // A stone of detriti.js: its place, size and seat are final, so the
  // matrix is worked out once and kept in the record (row 3: 16+kind, size,
  // ground, hash). Only the blocks reach the end of the belt, a cobble is
  // gone after 25 m.
  place(items,j,id,range){
    if(items[j+3]<60)this.bake(items,j,id)
    const s=items[j+7],reach=15+100*s
    if(range>reach+6)return
    const mesh=this.kinds[items[j+3]-64].lods[range<8+26*s?0:1]
    if(mesh.count>=CAP)return
    const e=mesh.instanceMatrix.array,o=mesh.count*16
    for(let k=0;k<15;k++)e[o+k]=items[j+k]
    e[o+3]=e[o+7]=e[o+11]=0;e[o+15]=1
    const c=mesh.instanceColor.array,k=mesh.count*3
    c[k]=items[j+16];c[k+1]=items[j+17];c[k+2]=items[j+18]
    const st=mesh.geometry.attributes.seat.array,q=mesh.count*4
    st[q]=items[j+11];st[q+1]=Math.max(3,reach);st[q+2]=0;st[q+3]=items[j+15]
    mesh.count++
  }
  bake(items,j,id){
    const s=Math.hypot(items[j],items[j+1],items[j+2])
    const x=items[j+12],z=items[j+14],ground=items[j+11],nx=(items[j+3]-6)%4-2,nz=items[j+7]
    const r=hash(x,z,1)
    let at=this.kinds.length-1
    for(let k=0;k<this.kinds.length;k++)if(r<=this.kinds[k].cdf){at=k;break}
    const kind=this.kinds[at]
    const ny=Math.sqrt(Math.max(.05,1-nx*nx-nz*nz))
    // Erratics sit deep in the duff, fallen blocks lie on the slope.
    const sink=(id<7||id===10?.3+.3*hash(x,z,3):.1+.2*hash(x,z,3)),lean=.55+.4*hash(x,z,11)
    const upV=_up.set(nx*lean+.24*(hash(x,z,12)-.5),ny,nz*lean+.24*(hash(x,z,13)-.5)).normalize()
    const yaw=hash(x,z,4)*TAU,sy=Math.hypot(items[j+4],items[j+5],items[j+6])/s/kind.H*(.9+.2*hash(x,z,8))*1.25
    _a.set(Math.cos(yaw),0,Math.sin(yaw))
    _a.addScaledVector(upV,-_a.dot(upV)).normalize()
    _c.crossVectors(_a,upV)
    const dip=sink*kind.H*s*sy+.12*s*Math.hypot(nx,nz),w=s*(.72+.28*hash(x,z,2))
    const e=items,o=j
    e[o]=_a.x*s;e[o+1]=_a.y*s;e[o+2]=_a.z*s;e[o+3]=64+at
    e[o+4]=upV.x*s*sy;e[o+5]=upV.y*s*sy;e[o+6]=upV.z*s*sy;e[o+7]=s
    e[o+8]=_c.x*w;e[o+9]=_c.y*w;e[o+10]=_c.z*w;e[o+11]=ground
    e[o+12]=x-upV.x*dip;e[o+13]=ground-upV.y*dip;e[o+14]=z-upV.z*dip;e[o+15]=hash(x,z,5)
  }
  // A survey record (ids 5..10) at items[j]; false leaves it procedural.
  take(items,j,id,range){
    if(!this.ready)return false
    if(id<=10&&items[j+3]>6){this.place(items,j,id,range);return true}
    const h=Math.hypot(items[j+4],items[j+5],items[j+6])
    const w=Math.hypot(items[j],items[j+1],items[j+2]),dd=Math.hypot(items[j+8],items[j+9],items[j+10])
    const x=items[j+12],y=items[j+13],z=items[j+14]
    // Real routes: none on yards and village lots (scatter.js nearBuilding).
    // Shore and river stones (torrente.js) lie there all the same.
    if(!this.everywhere&&nearBuilding(x,z))return true
    let ground,nx=0,nz=0
    if(id<=10&&items[j+3]>2){ground=items[j+11];nx=items[j+3]-4;nz=items[j+7]}
    else if(id>=27){
      // Pietra and Argine pieces live in a terrain frame: their y axis is
      // the slope normal and the core is buried below the face.
      let ux=items[j+4]/h,uy=items[j+5]/h,uz=items[j+6]/h
      if(uy<0){ux=-ux;uy=-uy;uz=-uz}
      if(uy>.25){nx=ux;nz=uz}
      ground=y+.3*h*Math.max(.25,uy)
    }else ground=y+.45*h
    // Faces steeper than ~38 deg are the terrain's own rock (surface.js
    // cliff): nothing is stuck onto them. Consumed, so no fallback either.
    if(nx*nx+nz*nz>.38)return true
    // Real routes: loose rock gathers by geology instead of a sprinkle.
    // Talus under the ledge risers (terreno.js ledgeAt, the same bands the
    // hill shader draws), a few boulder fields, wide bare gaps between.
    // Sizes run from cobbles to house-sized blocks, most of them small.
    let grade=1
    if(real&&(id<=10||id>=27)){
      const sl=Math.hypot(nx,nz),steep=Math.min(1,Math.max(0,(sl-.31)/.2))*(sl<.89?1:0)
      const [riser,below]=ledgeAt(x,ground,z)
      const talus=Math.max(below,id>=27?riser:0)*steep,field=Math.max(0,(vn(x*.021+3.7,z*.021-1.3)-.5)/.3)
      const want=Math.max(talus*.95,field*1.3,id>=27?.06:.12)
      if(hash(x,z,9)>want)return true
      const k=hash(x,z,7)
      grade=(talus>.25?.45+1.6*k*k:field>.3?.35+1.3*k*k*k:.25+.6*k)
    }
    const r=hash(x,z,1)
    let kind=this.kinds[this.kinds.length-1]
    for(const k of this.kinds)if(r<=k.cdf){kind=k;break}
    const mesh=kind.lods[range<NEAR?0:1]
    if(mesh.count>=CAP)return false
    let s=Math.min(2.3+.6*hash(x,z,6),Math.sqrt(w*dd)*(.8+.25*hash(x,z,2)))
    if(grade!==1)s=Math.min(2.1,Math.max(.1,s*grade))
    // Half buried in duff on the real routes: only the crown shows.
    const sink=real&&id<=10?.3+.3*hash(x,z,3):.1+.15*hash(x,z,3)
    const top=Math.max(.08,y+h-ground)
    const sy=real&&id<=10?.8+.35*hash(x,z,8):Math.min(1.6,Math.max(.7,top/((1-sink)*kind.H*s)))
    const ny=Math.sqrt(Math.max(.05,1-nx*nx-nz*nz)),slope=Math.hypot(nx,nz)/ny
    // Lean onto the slope: half way on gentle ground, nearly flush on a cut.
    const lean=.5+.4*Math.min(1,Math.max(0,(slope-.4)/.6))
    const lx=nx*lean,lz=nz*lean,ly=Math.sqrt(Math.max(.2,1-lx*lx-lz*lz))
    const upV=_up.set(lx,ly,lz).normalize()
    const yaw=hash(x,z,4)*TAU
    _a.set(Math.cos(yaw),0,Math.sin(yaw))
    _a.addScaledVector(upV,-_a.dot(upV)).normalize()
    _c.crossVectors(_a,upV)
    const dip=sink*kind.H*s*sy,extra=Math.min(.6,slope*s*.35)
    const e=mesh.instanceMatrix.array,o=mesh.count*16
    e[o]=_a.x*s;e[o+1]=_a.y*s;e[o+2]=_a.z*s;e[o+3]=0
    e[o+4]=upV.x*s*sy;e[o+5]=upV.y*s*sy;e[o+6]=upV.z*s*sy;e[o+7]=0
    e[o+8]=_c.x*s;e[o+9]=_c.y*s;e[o+10]=_c.z*s;e[o+11]=0
    e[o+12]=x-upV.x*dip;e[o+13]=ground-upV.y*dip-extra;e[o+14]=z-upV.z*dip;e[o+15]=1
    const c=mesh.instanceColor.array,k=mesh.count*3
    c[k]=items[j+16];c[k+1]=items[j+17];c[k+2]=items[j+18]
    const st=mesh.geometry.attributes.seat.array,q=mesh.count*4
    st[q]=ground;st[q+1]=nx;st[q+2]=nz;st[q+3]=hash(x,z,5)
    mesh.count++
    return true
  }
  end(){
    for(const m of this.meshes){
      m.total=m.count
      if(!m.count)continue
      for(const a of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.seat]){
        a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true
      }
    }
  }
  // Main view, mirror and the sun's depth; never the probe cube.
  select(pass){
    for(const m of this.meshes){
      m.count=m.total||0
      m.visible=m.count>0&&pass!==2
    }
  }
}
const _up=new T.Vector3(),_a=new T.Vector3(),_c=new T.Vector3()
// (?sassi=0 shows the scans on a real road, for comparisons)
export const Massi=real&&!/[?&]sassi=0/.test(globalThis.location?.search||'')?Sassi:Scans

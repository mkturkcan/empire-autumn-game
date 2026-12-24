import * as T from 'three'
import {common} from './light.js'
import {SPAN,bank,grade,heading,real,roadPoint,smooth} from './route.js'
import {bladeMap,bladeWidths,foldedBlade} from './leaf-blade.js'
import {sagome,aria,LARGHE} from './foglie.js'
import {LeafStream,stride,airLimit,litterLimit,airPool,litterPool,fillAir,fillLitter,strew,wide,lift} from './leaf-drift.js'
import {lite,lavish} from './leggero.js'

const {sin,cos,abs,floor}=Math
const nAir=16,nLitter=11,capacity=nAir*airLimit+nLitter*litterLimit
// Fresh October fall: sugar maple orange and scarlet, red maple, birch and
// aspen gold, beech amber, oak russet and a share of older brown leaves.
const colors=[0x9e1a0c,0xb0300e,0xc0520f,0xbf7a14,0xb39a1c,0x8f8a22,0x7c3216,0x6a401c,0x8c6a2c]
  .map(rgb=>new T.Color(rgb).convertLinearToSRGB())

// Real roads: outlines and colours of foglie.js, which also strews what lies on the
// ground. Here only what is in the air: falling, or whirled up behind the car.
// (A quad is as wide as its leaf. Before, the picture on it was drawn twice too wide: a leaf squeezed to half its width between two slices of its neighbours.)
const shapes=[0,1,2,5],large=real?shapes.map(k=>LARGHE[k]):bladeWidths,tones=[[[.5,.2,.035],[.53,.33,.055],[.4,.09,.03]],[[.31,.04,.025],[.4,.09,.03],[.46,.22,.05]],[[.48,.34,.07],[.43,.28,.06],[.36,.27,.1]],[[.48,.36,.075],[.42,.3,.065],[.36,.25,.075]]]
  .map(k=>Array.from({length:9},(_,i)=>{const c=k[i%3],w=i>5?.75:i>3?.3:0;return new T.Color(c[0]*(1-w)+.21*w,c[1]*(1-w)+.12*w,c[2]*(1-w)+.06*w)}))
// The light game on a real road: leaves at rest lie on the asphalt in a list of their own, which is written where the car comes into a new stretch and where
// one is whirled up, not in every picture. Program and vertex layout are those of the leaves in the air: one draw more, nothing new to compile.
const calm=real&&lite?{cells:lavish?17:9,many:lavish?64:36}:null
const vertex=/*glsl*/`
  attribute vec4 pigment;
  uniform float damp;
  varying vec3 P,C,N;
  varying vec3 blade;
  ${calm?'uniform vec3 sun,playerPos,playerDir;uniform float rainCloud;varying vec2 ombra;':''}
  ${real?`const float W[4]=float[4](${shapes.map(k=>LARGHE[k].toFixed(3)).join()}),SHAPE[4]=float[4](${shapes.map(k=>k.toFixed(1)).join()});`:''}
  void main(){
    float kind=floor(pigment.w);
    float still=2.*(pigment.w-kind);
    blade=vec3(${real?`((uv.x-.5)*W[int(kind)]*.7143+SHAPE[int(kind)]+.5)/8.,(uv.y+.3)/1.4`:`.5*(uv+vec2(mod(kind,2.),floor(.5*kind)))`},still);
    C=pigment.rgb;
    vec3 local=position;
    float flatten=1.-.42*still*damp;
    local.y*=flatten;
    ${calm?`// (a stretch comes in whole, 64 m ahead: its leaves grow out of nothing before that)
    if(still>.99)local*=1.-smoothstep(46.,62.,distance(instanceMatrix[3].xz,cameraPosition.xz));`:''}
    P=(instanceMatrix*vec4(local,1.)).xyz;
    // The width varies by species. Transform normals by the cofactors
    // so a slender willow keeps its curved tip and raised midrib.
    vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz*flatten,c=instanceMatrix[2].xyz;
    N=normalize(cross(b,c)*normal.x+cross(c,a)*normal.y+cross(a,b)*normal.z);
    ${calm?'float lit=1.;':''}
    ${calm?`// At rest: where the leaf's own shadow falls (nine millimetres under it), and what the car takes from its light. With the light of the
    // open road they shone in the black behind the bumper.
    ombra=vec2(0.);
    if(still>.99){
      vec2 s=sun.xz/max(.3,sun.y),f=normalize(playerDir.xz+1.e-4),r=vec2(-f.y,f.x),to=instanceMatrix[3].xz-playerPos.xz,q=vec2(dot(to,r),dot(to,f));
      float L=length(c);
      ombra=.009*vec2(dot(a.xz,s)/length(a)*.125,dot(c.xz,s)/L)/(1.4*L);
      if(dot(q,q)<36.){
        float dark=0.;
        for(int i=0;i<3;i++){float h=.3+.4*float(i);vec2 k=abs(q+vec2(dot(s,r),dot(s,f))*h)-vec2(.92-.13*float(i),2.2-.5*float(i));dark=max(dark,1.-smoothstep(-.1,.1,max(k.x,k.y)));}
        // (it takes the sun from it, not the sky: with a third of its own colour a leaf there was a black hole in the road. N's length carries it over)
        lit=1.-dark*(1.-rainCloud);C*=mix(1.,.12,1.-smoothstep(-.35,.25,max(abs(q.x)-.93,abs(q.y)-2.2)));
      }
    }
    N*=1.+lit;`:''}
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const fragment=/*glsl*/common+`
  uniform sampler2D cuticle;
  uniform vec4 lampOutput[7];
  uniform float lampsOn,brakePower;
  uniform vec2 canopySample;
  uniform float damp;
  varying vec3 P,C,N;
  varying vec3 blade;
  void main(){
    // A ground leaf can be 14 pixels long but only a pixel deep.
    // Filter by footprint area instead of losing the entire silhouette.
    vec2 dx=dFdx(blade.xy)*256.,dy=dFdy(blade.xy)*256.;
    float area=abs(dx.x*dy.y-dx.y*dy.x);
    vec4 leaf=textureLod(cuticle,blade.xy,min(3.21,.5*log2(max(1.,.61*area))));
    if(leaf.a<.424+canopySample.y*.72)discard;

    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 eye=safeNorm(cameraPosition-P);
    float key=surfaceLight(P,vec3(0.,1.,0.));
    float settled=blade.z;
    float wet=damp*mix(.36,1.,settled);
    float back=max(0.,dot(-n,sun))*(1.-settled);
    // The thin lamina transmits warm light. Opaque ribs brighten in
    // reflection and go dark against the low sun as the blade tumbles.
    float leafLight=.29+.55*max(0.,dot(n,sun));
    float ambient=mix(.89,1.017,settled)*(.91+.14*n.y);
    vec3 transmitted=vec3(.468,.58,.673)*back*(1.-.874*leaf.g);
    vec3 direct=keyLight*(vec3(leafLight)+transmitted)*key;
    direct.r*=1.-.106*dusk*back;
    float fold=2.*fract(blade.x*2.)-1.;
    vec3 vein=vec3(.189,.172,.095)*leaf.g*(1.-1.14*back);
    vec3 lamina=C*(.49+.93*leaf.r)*(.997-.069*abs(fold)+.038*fold)+vein;
    lamina*=vec3(1.,.818+.33*leaf.r,.872+.226*leaf.r);
    lamina*=1.-.106*wet;
    // (it lies in the same shade as the road under it)
    vec3 c=lamina*((terrainLightRect.w>.5?ambientLight(n,P)*1.12:bounce*ambient)+direct);
    float bead=smoothstep(.33,.9,leaf.b);
    float fres=sq(1.-sat(dot(n,eye)));
    float gleam=pow(sat(dot(n,safeNorm(eye+sun))),51.);
    c+=wet*(bounce*(.022+.077*fres+.118*bead)+keyLight*key*(.091*gleam+.14*bead));
    // Keep settled litter in the same footprint and lamp pools as the
    // adjacent road. A lifted blade leaves this contact shade.
    vec2 delta=P.xz-playerPos.xz;
    if(settled>.01&&dot(delta,delta)<256.){
      vec2 side=vec2(-playerDir.z,playerDir.x);
      vec2 q=vec2(dot(delta,side),dot(delta,playerDir.xz));
      vec2 edge=max(abs(q)-vec2(.17,1.21),vec2(0.));
      float contact=1.-smoothstep(.54,1.31,length(edge));
      vec2 projected=abs(q+1.66*vec2(dot(sun.xz,side),dot(sun.xz,playerDir.xz)));
      float body=(1.-smoothstep(.73,1.28,projected.x))*(1.-smoothstep(1.37,2.38,projected.y));
      float r=sq(abs(q.x)-.724);
      vec4 lamps=lampOutput[0];
      vec2 power=mix(lamps.xz,lamps.yw,smoothstep(-.55,.55,q.x));
      float rear=exp(-abs(q.y+2.25)*1.46-r*4.)*(.187+.591*brakePower)*power.y;
      if(terrainLightRect.w>.5)rear*=max(under,.18*dusk*dusk); // as tailGlow() in surface.js
      float head=smoothstep(1.1,3.8,q.y)*(1.-smoothstep(6.,16.,q.y))*exp(-r/(.27+sq(q.y)*.037))*power.x;
      c+=settled*lamina*(vec3(.94,.081,.033)*rear+vec3(1.,.94,.79)*head*(.088+.56*lampsOn));
      c*=mix(1.,(1.-.927*contact)*(1.-.488*body*(1.-rainCloud)),settled);
    }
    // The optics pass treats alpha one as a stationary world surface.
    // Shorten history on tumbling leaves to prevent bright ghost trails.
    gl_FragColor=vec4(aerial(c,P),settled>.998?1.:.62);
  }
`

// A leaf at rest: four triangles, its edges a little raised, and room round it for the shadow.
function lying(capacity){
  const pos=[],uv=[],m=.58
  for(const z of [-m,m])for(const x of [-m,0,m]){pos.push(x,x?.11:z>0?.05:.012,z);uv.push(x+.5,z+.5)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage))
  g.setIndex([0,3,4,0,4,1,1,4,5,1,5,2])
  g.computeVertexNormals()
  return g
}
// A single instanced draw contains airborne leaves, the resting drift and
// those same blades in the transient wake. Cells roll through fixed pools.
export class Leaves{
  constructor(scene,u){
    this.u=u
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:real?common+aria:fragment,
      uniforms:{...u,...(real?{sagome:{value:sagome()}}:{cuticle:{value:bladeMap()}})},side:T.DoubleSide})
    // tappeto.js: leaves at rest are somebody else's
    this.loose=false
    const mesh=this.mesh=new T.InstancedMesh(foldedBlade(capacity),mat,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.pigment=mesh.geometry.attributes.pigment
    this.matrixRange={start:0,count:0}
    this.colorRange={start:0,count:0}
    mesh.name='Under the canopy | leaves'
    mesh.frustumCulled=false
    mesh.layers.set(7)
    mesh.renderOrder=12
    mesh.count=0
    mesh.visible=false
    scene.add(mesh)
    this.m=new T.Matrix4()
    this.slope=new T.Matrix4()
    this.p=new T.Vector3()
    this.spin=new T.Euler()
    this.scale=new T.Vector3()
    this.stream=new LeafStream()
    this.air=Array.from({length:nAir},airPool)
    this.litter=Array.from({length:Math.max(nLitter,calm?.cells??0)},litterPool) // (where foglie.js lays them, the loop of the loose ones below goes round all nLitter)
    if(real)wide(large)
    if(calm){
      const n=calm.cells*calm.many,at=this.calm=new T.InstancedMesh(lying(n),mat,n)
      at.instanceMatrix.array.fill(0);at.instanceMatrix.setUsage(T.DynamicDrawUsage)
      at.name='Leaves on the road';at.frustumCulled=false;at.layers.set(7);at.renderOrder=11;at.visible=false
      scene.add(at)
    }
    this.reset()
  }
  reset(){
    this.last=NaN
    this.time=NaN
    this.lateral=0
    for(const cell of this.litter)cell.id=Infinity
  }
  place(q,m,rest){
    const i=this.mesh.count++,c=real?tones[q.kind][q.tone]:colors[q.tone],shade=q.shade
    this.mesh.setMatrixAt(i,m)
    this.pigment.setXYZW(i,c.r*shade,c.g*shade,c.b*shade,q.kind+.5*rest)
  }
  fall(q,t,strength,cam){
    const cycle=t*q.rate+q.start
    const life=cycle-floor(cycle),a=q.p+t*q.swirl
    const flutter=sin(a)*.394+.28*cos(a*.535)
    const b=q.p+t*1.72
    const h=q.h*(1-life)+.17*flutter
    const l=q.l+1.14*cos(b)+flutter*.527
    const d=q.d+.737*sin(b)+.633*cos(a*.571)
    const p=roadPoint(d,l*SPAN,h-.00117*l*l,this.p) // l in nominal strip units
    // Real roads: the wind of the crowns and the grass (u.windGust) carries
    // them across the road, and a gust shakes more of them loose.
    const w=real&&this.u.windGust?.value
    if(w){
      const slant=.23*w.z*(life-.55)/q.rate
      p.x+=w.x*slant;p.z+=w.y*slant
      strength*=smooth(-.12,.12,.42+.7*w.w-q.p*7.3%1)
    }
    const size=strength*q.size*smooth(0,.15,life)*smooth(.08,.526,h)*(real?.72*smooth(20,60,cam.distanceToSquared(p)):smooth(1.69,5.64,cam.distanceToSquared(p)))
    if(size<.007)return
    const m=this.m.makeRotationFromEuler(this.spin.set(flutter,2.4*b,1.43*sin(a*.69),'XYZ'))
    m.scale(this.scale.set(size*large[q.kind],size,size)).setPosition(p)
    this.place(q,m,0)
  }
  flutter(q,phase,scale){
    const f=phase*(2-phase),lifted=4*phase*(1-phase)
    const d=q.d0+(q.d-q.d0)*f,l=q.l0+(q.l-q.l0)*f
    const h=q.height*lifted*(.908+.092*sin(phase*13.8+q.turn))
    const p=roadPoint(d,l*SPAN,h-.00117*l*l+.002,this.p)
    const yaw=q.p-(1-f)*q.turn
    const spread=smooth(.001,.069,h)
    const m=this.slope.makeRotationFromEuler(this.spin.set(Math.atan(grade(d)),-heading(d),Math.atan(bank(d)-.00234*l),'YXZ'))
    m.multiply(this.m.makeRotationFromEuler(this.spin.set(1.15*sin(phase*13.8)*spread,yaw,spread*cos(phase*9.67),'YXZ')))
    // (over a strewn road they come up out of the others and go down among them)
    const size=scale*q.size*(this.loose?Math.min(1,5*phase,5*(1-phase)):1)*(real&&!calm?.8:1)
    m.scale(this.scale.set(size*large[q.kind],size*(q.curl+(1-q.curl)*spread),size)).setPosition(p)
    this.place(q,m,1-spread)
  }
  // Place i in the list of those at rest: this leaf, or none.
  lay(i,q){
    const {instanceMatrix:m,geometry}=this.calm,c=geometry.attributes.pigment
    if(q){const k=tones[q.kind][q.tone],s=q.shade;q.matrix.toArray(m.array,16*i);c.setXYZW(i,k.r*s,k.g*s,k.b*s,q.kind+.5)}
    else m.array.fill(0,16*i,16*i+16)
  }
  settle(s,station,strength){
    const {calm:mesh,litter,last}=this,{cells,many}=calm,t=s.time,d=s.d,at=floor(station/stride),half=cells>>1
    mesh.visible=!s.snow
    if(s.snow)return
    let left=4,wrote=false
    const wrote_=(i,n)=>{mesh.instanceMatrix.addUpdateRange(16*i,16*n);mesh.geometry.attributes.pigment.addUpdateRange(4*i,4*n);wrote=true}
    for(let j=at-half;j<=at+half;j++){
      const k=(j%cells+cells)%cells,list=litter[k]
      if(list.id!==j){
        if(left<=0)continue // (a few stretches in a picture: after a jump all of them at once would be felt)
        left--
        strew(list,j,this.stream,many)
        for(let i=0;i<many;i++)this.lay(k*many+i,i<list.count?list.items[i]:null)
        wrote_(k*many,many)
      }
      if((j+1)*stride<d-70||j*stride>d+3)continue
      for(let i=0;i<list.count;i++){
        const q=list.items[i]
        if(strength&&q.start===Infinity&&q.d>last+2.18&&q.d<=d+2.18){
          lift(q,s,last,this.lateral,this.time,strength)
          if(q.start<Infinity){this.lay(k*many+i,null);wrote_(k*many+i,1)}
        }
        if(q.start===Infinity||q.down)continue
        const f=(t-q.start)/q.duration
        if(f<1){if(f>=0)this.flutter(q,f,1)}
        else{q.down=true;this.lay(k*many+i,q);wrote_(k*many+i,1)}
      }
    }
    if(wrote)mesh.instanceMatrix.needsUpdate=mesh.geometry.attributes.pigment.needsUpdate=true
  }
  update(s,cam){
    const mesh=this.mesh,t=s.time,d=s.d
    if(t<this.time||abs(this.last-d)>13)this.reset()
    mesh.count=0
    // A trackside lens can stay planted by the stream as the car passes
    // through an entire bend. Centre the rolling litter pool on its eye
    // and keep the air column between the camera and the moving car.
    let station=d
    for(let i=0;i<2;i++){
      const anchor=roadPoint(station,0,0,this.p),a=heading(station)
      const along=(cam.x-anchor.x)*sin(a)-(cam.z-anchor.z)*cos(a)
      station+=along
      if(abs(along)<8)break
    }
    // Snow: only a few marcescent oak and beech leaves still blow about,
    // and the road litter is buried or ploughed away.
    const dry=1-smooth(.16,.88,s.rain)
    if(dry>.01&&!this.volo){ // (real roads: volo.js throws them off the trees, in the gust)
      const base=Math.min(station,d),cell=floor(base/stride)
      for(let j=cell-3;j<=cell+12;j++){
        const list=this.air[j&(nAir-1)]
        if(list.id!==j)fillAir(list,j,this.stream)
        for(let i=0;i<list.count;i++){
          const q=list.items[i],z=q.d-base
          if(s.snow&&(q.d*7.137)%1>.12)continue
          const att=dry*smooth(-19,-8,z)*(1-smooth(62,95,z))
          if(att>.05)this.fall(q,t,att,cam)
        }
      }
    }
    const strength=d>this.last&&t>this.time&&!s.wrecked?
      smooth(8,31,s.vel)*(1-.59*s.wetness)*(1-smooth(.075,.43,s.rain))*(1+.9*(s.drift||0)):0 // sideways it sweeps them up
    const own=calm&&!this.loose;if(own)this.settle(s,station,strength);else if(calm)this.calm.visible=false
    const cell=floor(station/stride),span=s.snow||own?-6:5
    for(let j=cell-5;j<=cell+span;j++){
      const list=this.litter[(j%nLitter+nLitter)%nLitter]
      if(list.id!==j)fillLitter(list,j,this.stream)
      for(let i=0;i<list.count;i++){
        const q=list.items[i]
        if(strength&&q.start===Infinity&&q.d>this.last+2.18&&q.d<=d+2.18){
          lift(q,s,this.last,this.lateral,this.time,strength)
        }
        if(this.loose&&!(t>=q.start&&t-q.start<q.duration))continue
        const e=q.matrix.elements
        const range=(e[12]-cam.x)**2+(e[13]-cam.y)**2+(e[14]-cam.z)**2
        if(range>=729)continue
        const scale=1-smooth(256,729,range)
        if(scale<.077)continue
        if(t-q.start>=0&&t-q.start<q.duration){
          this.flutter(q,(t-q.start)/q.duration,scale)
        }else if(scale===1)this.place(q,q.matrix,1)
        else this.place(q,this.m.copy(q.matrix).scale(this.scale.setScalar(scale)),1)
      }
    }
    this.last=d
    this.lateral=s.l
    this.time=t
    mesh.visible=mesh.count>0
    if(!mesh.visible)return
    this.matrixRange.count=mesh.count*16
    this.colorRange.count=mesh.count*4
    mesh.instanceMatrix.updateRanges[0]=this.matrixRange
    this.pigment.updateRanges[0]=this.colorRange
    mesh.instanceMatrix.needsUpdate=this.pigment.needsUpdate=true
  }
}

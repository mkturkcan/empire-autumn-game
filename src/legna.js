// Legna • dead wood on the floor of the real woods: fallen trunks and stumps.
//
//  The photographed trunk and stump (Poly Haven, CC0) were laid by the graphics
//  card on a coarse map of the relief (lettiera.js): one end in the air, the
//  other under the leaves. Here they ask the ground as it is drawn: a trunk is
//  stiff, comes to rest on the highest points under it, across the slope, and has
//  sunk in by a third over the years. Where it would bridge a hollow none lies.
//  Moss covers the upper side of the old ones, leaves and dirt climb their foot.
import * as T from 'three'
import {common} from './light.js'
import {CHUNK,LENGTH,PAVE,real,random,noise,ranges,bridges,sidePoint,offRoad,landCover} from './route.js'
import {signPocket} from './sign-sites.js'
import {rasato} from './stima.js'
import {scanModel} from './scan.js'

const {abs,hypot,max,floor,PI}=Math,FAR=112
// n per 80 m of road; size: length of a trunk, radius of a stump (m); reach: metres of each mesh
const TIPI=[
  {id:'dead_tree_trunk',log:true,n:34,size:[2.6,8.5],reach:[17,44,FAR]},
  {id:'tree_stump_01',log:false,n:11,size:[.55,1.05],reach:[17,44,FAR]}
]

// Vertices that share a cell of the grid become one point; both sides of a seam
// of the texture move to the same place, so no crack opens. n: cells along the longest side.
function thin(src,n){
  if(!n)return src
  src.computeBoundingBox()
  const P=src.attributes.position,N=src.attributes.normal,U=src.attributes.uv,I=src.index,lo=src.boundingBox.min,s=src.boundingBox.getSize(new T.Vector3()),c=max(s.x,s.y,s.z)/n
  const cells=new Map(),points=new Map(),of=new Uint32Array(P.count),pos=[],nor=[],uv=[],w=[]
  for(let i=0;i<P.count;i++){
    const k=floor((P.getX(i)-lo.x)/c)+1024*(floor((P.getY(i)-lo.y)/c)+1024*floor((P.getZ(i)-lo.z)/c))
    let q=cells.get(k);if(!q)cells.set(k,q=[0,0,0,0]);q[0]+=P.getX(i);q[1]+=P.getY(i);q[2]+=P.getZ(i);q[3]++
    const u=k+'|'+floor(U.getX(i)*n*.7)+'|'+floor(U.getY(i)*n*.7);let j=points.get(u)
    if(j===undefined){j=w.length;points.set(u,j);w.push({q,n:0});nor.push(0,0,0);uv.push(0,0)}
    const v=w[j];v.n++;nor[3*j]+=N.getX(i);nor[3*j+1]+=N.getY(i);nor[3*j+2]+=N.getZ(i);uv[2*j]+=U.getX(i);uv[2*j+1]+=U.getY(i);of[i]=j
  }
  w.forEach(({q,n},j)=>{pos.push(q[0]/q[3],q[1]/q[3],q[2]/q[3]);uv[2*j]/=n;uv[2*j+1]/=n;const l=hypot(nor[3*j],nor[3*j+1],nor[3*j+2])||1;for(let k=0;k<3;k++)nor[3*j+k]/=l})
  const idx=[],m=I?I.count:P.count
  for(let i=0;i<m;i+=3){const a=of[I?I.getX(i):i],b=of[I?I.getX(i+1):i+1],d=of[I?I.getX(i+2):i+2];if(w[a].q!==w[b].q&&w[b].q!==w[d].q&&w[a].q!==w[d].q)idx.push(a,b,d)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  return g
}
// Trunk: along x, length 1, centred. Stump: on y=0, radius 1.
function fit(src,log){
  const g=src.clone(),box=()=>{g.computeBoundingBox();return g.boundingBox.getSize(new T.Vector3())}
  let s=box()
  if(log){if(s.z>s.x){g.rotateY(PI/2);s=box()}}
  const c=g.boundingBox.getCenter(new T.Vector3())
  g.translate(-c.x,log?-c.y:-g.boundingBox.min.y,-c.z)
  const k=log?1/s.x:2/max(s.x,s.z);g.scale(k,k,k)
  return {g,girth:log?(s.y+s.z)*.25*k:1,high:s.y*k}
}

// How a piece comes to lie. All its corners ask the same questions of the maps of
// the grass survey (prato.js), which are drawn from the ground itself. (The
// processor could ask suolo.js, but a row of the bank nobody has walked on yet
// costs it milliseconds, and it would have to do that while driving.)
const place=/*glsl*/`
attribute vec4 spot; // world x, z; length of the trunk or radius of the stump; its own number
attribute vec4 dice; // which way, roll, age, girth: 0..1
uniform sampler2D capN,capF,maskF;
uniform vec4 frame,frameF;
uniform vec4 forma; // 1 trunk, 0 stump; girth of the model by its length, or its height; reach
float alto(vec2 p){
  vec2 q=vec2(p.x-frame.x,frame.y-p.y)*frame.z+.5,f=vec2(p.x-frameF.x,frameF.y-p.y)*frameF.z+.5;
  float y=textureLod(capF,f,0.).r,rim=max(abs(q.x-.5),abs(q.y-.5));
  if(rim<.49){float n=textureLod(capN,q,0.).r;if(n!=0.)y=mix(n,y,smoothstep(.45,.49,rim));}
  return y;
}
// B: its axes, scaled; at: where; bed: slope of the ground, height at the middle, radius.
bool posa(out mat3 B,out vec3 at,out vec4 bed){
  float d=length(spot.xy-cameraPosition.xz),far=forma.z*(.8+.2*dice.w);
  if(d>far)return false;
  vec2 f=vec2(spot.x-frameF.x,frameF.y-spot.y)*frameF.z+.5;
  if(max(abs(f.x-.5),abs(f.y-.5))>.48)return false;
  vec4 G=texelFetch(capF,ivec2(f*frameF.w),0);
  if(G.g<1.)return false;
  float flags=floor((G.b+4.)*.125),code=floor((G.a+2.)*.25),rock=mod(code,16.)/15.;
  vec2 nx=vec2(G.b-8.*flags,G.a-4.*code),g=-nx/sqrt(max(.04,1.-dot(nx,nx)));
  vec4 m=textureLod(maskF,f,2.);
  float steep=length(g);
  if(steep>.85||rock>.5||fract(G.g)<.4||max(m.r,max(m.g,m.b))>.04)return false;
  float y=alto(spot.xy),L=spot.z,R;
  if(forma.x>.5){
    // A trunk rolls until it lies along the slope; on the flat it lies as it fell.
    float w=dice.x*6.2832;
    if(steep>.12)w=atan(g.x,-g.y)+(dice.x-.5)*.7+(dice.y>.5?3.1416:0.);
    vec2 a=vec2(cos(w),sin(w));
    float h0=alto(spot.xy-a*L*.48),h1=alto(spot.xy-a*L*.24),h3=alto(spot.xy+a*L*.24),h4=alto(spot.xy+a*L*.48),b=(h4-h0)/(.96*L);
    // Stiff: it touches the highest points, and must not bridge a hollow.
    float r1=h1+b*.24*L,r3=h3-b*.24*L,e=h0+b*.48*L,top=max(max(r1,r3),max(e,y)),low=min(min(r1,r3),min(e,y));
    R=(.1+.13*dice.w)*(L>5.?1.:1.15);
    if(abs(b)>.45||top-low>.9*R+.14)return false;
    vec3 X=normalize(vec3(a.x,b,a.y)),Z=normalize(cross(X,vec3(0.,1.,0.))),Y=cross(Z,X);
    float roll=(dice.y-.5)*.5,c=cos(roll),s=sin(roll),r=R/forma.y;
    B=mat3(X*L,(Y*c+Z*s)*r,(Z*c-Y*s)*r);
    at=vec3(spot.x,mix(low,top,.65)+R*(1.-2.*(.28+.3*dice.z)),spot.y);
  }else{
    // A stump stands nearly plumb; the mound round its foot leans with the ground.
    if(steep>.6)return false;
    float k=L*.7,h0=alto(spot.xy+vec2(k,0.)),h1=alto(spot.xy-vec2(k,0.)),h2=alto(spot.xy+vec2(0.,k)),h3=alto(spot.xy-vec2(0.,k));
    if(max(max(h0,h1),max(h2,h3))-min(min(h0,h1),min(h2,h3))>1.1*L)return false;
    vec3 Y=normalize(vec3(-g.x*.75,1.,-g.y*.75)),X=normalize(cross(Y,vec3(sin(dice.x*6.2832),0.,cos(dice.x*6.2832)))),Z=cross(X,Y);
    B=mat3(X*L,Y*L,Z*L);y=.25*(h0+h1+h2+h3);R=.3*L;
    at=vec3(spot.x,y-.13*L*forma.y,spot.y);
  }
  // At the end of their range they sink away, one by one.
  at.y-=smoothstep(far*.9,far,d)*R*2.6;
  bed=vec4(g,y,R);
  return true;
}
`
const vertex=common+place+/*glsl*/`
varying vec3 vP,vN;
varying vec2 vUv;
varying vec4 vT;
void main(){
  mat3 B;vec3 at;vec4 bed;
  if(!posa(B,at,bed)){gl_Position=vec4(3.,3.,3.,1.);vP=vN=vec3(0.);vUv=vec2(0.);vT=vec4(0.);return;}
  vec3 P=at+B*position;
  // (the axes are scaled: divide by the square of the scale for the normal)
  vN=normalize(B*(normal/vec3(dot(B[0],B[0]),dot(B[1],B[1]),dot(B[2],B[2]))));
  vP=P;vUv=uv;
  vT=vec4(P.y-(bed.z+dot(bed.xy,P.xz-spot.xy)),bed.w,.15+.85*dice.z,spot.w);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=common+/*glsl*/`
uniform sampler2D woodMap,woodNormal,woodArm;
uniform float damp,rain;
varying vec3 vP,vN;
varying vec2 vUv;
varying vec4 vT;
void main(){
  vec3 V=safeNorm(cameraPosition-vP),n=safeNorm(vN);
  if(dot(n,V)<0.)n=-n;
  vec3 dp1=dFdx(vP),dp2=dFdy(vP);vec2 du1=dFdx(vUv),du2=dFdy(vUv);
  vec3 t=dp1*du2.y-dp2*du1.y,b=dp2*du1.x-dp1*du2.x;
  float inv=inversesqrt(max(1e-12,max(dot(t,t),dot(b,b))));
  vec3 nt=texture2D(woodNormal,vUv).xyz*2.-1.,nn=safeNorm(t*inv*nt.x+b*inv*nt.y+n*nt.z);
  vec3 arm=texture2D(woodArm,vUv).rgb,col=texture2D(woodMap,vUv).rgb;
  float age=vT.z,up=n.y,lift=vT.x,R=vT.y;
  vec4 f1=texture2D(fields,vP.xz*.83+vP.y*.31),f2=texture2D(fields,vP.xz*3.7+vP.yy*2.9+age);
  // Weathered: grey on top, damp and dark towards the ground.
  col=mix(col,vec3(dot(col,vec3(.36,.5,.14)))*vec3(1.04,1.,.93),.45*sat(up+.3));
  col*=mix(.42,1.,smoothstep(-.02,.9*R,lift));
  // Moss, a cushion with its own light and dark, thick where it is oldest.
  float moss=smoothstep(.62-.55*age,.95-.5*age,up*.75+.7*(f1.a-.35)+.25*(f2.g-.5))*step(.22,age);
  // (The green of the moss on the stones, sassi.js: a purer one glowed in the sun like paint.)
  vec3 green=mix(vec3(.036,.042,.015),vec3(.1,.108,.039),f2.r)*(.7+.45*f1.r);
  col=mix(col,green,moss*.93);
  // Last year's leaves and dirt climb a hand's breadth up its foot.
  float duff=1.-smoothstep(.0,.055+.05*f1.g,lift+.07*(f2.b-.5));
  col=mix(col,mix(vec3(.07,.04,.02),vec3(.2,.12,.055),f2.g),duff*.85);
  nn=safeNorm(mix(nn,n+.9*(f2.rgb-.5),max(moss*.8,duff*.6)));
  float wet=max(damp,rain);
  col*=1.-.42*wet*(1.-.4*moss);
  float snow=snowCover*smoothstep(.3,.7,nn.y+.2*(f1.g-.5));
  col=mix(col,vec3(.82,.84,.88),snow);nn=safeNorm(mix(nn,n,snow));
  // The ground takes the sky away from below, the round of the trunk its underside.
  float open=mix(.3,1.,smoothstep(-.03,.3+R,lift))*mix(.55,1.,smoothstep(-.7,.5,up));
  float sh=surfaceLight(vP,n);
  float ao=mix(1.,arm.r,.9*(1.-snow)),nl=max(0.,dot(nn,sun));
  vec3 light=ambientLight(nn,vP)*ao*open+keyLight*sh*nl*mix(.55,1.,smoothstep(-.02,.12,lift));
  float rough=mix(arm.g,.32,wet*.75)*mix(1.,1.2,moss);
  col=col*light+keyLight*sh*pow(sat(dot(nn,safeNorm(sun+V))),mix(80.,8.,sat(rough)))*sat(1.-rough)*.3*(1.-moss);
  gl_FragColor=vec4(aerial(col,vP),1.);
}`
const depthVertex=place+/*glsl*/`
void main(){mat3 B;vec3 at;vec4 bed;gl_Position=posa(B,at,bed)?projectionMatrix*viewMatrix*vec4(at+B*position,1.):vec4(3.,3.,3.,1.);}`

export class Legna{
  // near, far: maps and frames of the two surveys (prato.js)
  constructor(u,near,far){
    this.root=new T.Group();this.root.name='Legna • fallen trunks and stumps'
    this.casters=new T.Group();this.chunks=new Map();this.seen={};this.ready=false
    this.u={...u,capN:near.capM,frame:near.frame,capF:far.capM,maskF:far.maskM,frameF:far.frame};this.kinds=[]
    if(!real)return
    Promise.all(TIPI.map(k=>scanModel(k.id).then(({geometry,material})=>this.kind(k,geometry,material)))).then(a=>{this.kinds=a;this.ready=true}).catch(e=>console.warn('legna',String(e)))
  }
  kind(k,geometry,material){
    const {g,girth,high}=fit(geometry,k.log),arm=material.roughnessMap||material.aoMap||material.metalnessMap
    const uniforms={...this.u,woodMap:{value:material.map},woodNormal:{value:material.normalMap},woodArm:{value:arm},forma:{value:new T.Vector4(k.log?1:0,k.log?girth:high,FAR,0)}}
    const mat=new T.ShaderMaterial({name:'Legna',uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
    const depth=new T.ShaderMaterial({name:'Legna shadow',uniforms,vertexShader:depthVertex,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide,colorWrite:false})
    const mesh=(from,m,cap,name)=>{
      const o=new T.InstancedBufferGeometry();for(const n in from.attributes)o.setAttribute(n,from.attributes[n]);o.setIndex(from.index);o.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
      const put={};for(const [n,s] of [['spot',4],['dice',4]]){const a=put[n]=new T.InstancedBufferAttribute(new Float32Array(s*cap),s);a.setUsage(T.DynamicDrawUsage);o.setAttribute(n,a)}
      o.instanceCount=0
      const q=new T.Mesh(o,m);q.name=name;q.frustumCulled=false;q.matrixAutoUpdate=false;q.visible=false
      return {q,o,put,cap,n:0}
    }
    const shapes=[g,thin(g,34),thin(g,14)]
    const lods=shapes.map((s,i)=>{const l=mesh(s,mat,i?260:60,`Legna • ${k.id} ${i}`);l.q.layers.set(7);l.q.renderOrder=2+.1*i;this.root.add(l.q);return l})
    const cast=mesh(shapes[1],depth,90,`Legna • ${k.id} shadow`);cast.q.layers.set(3);this.casters.add(cast.q)
    return {...k,girth,high,lods,cast}
  }
  // Candidates on 80 m of road, both sides: x, z, size, number, then four dice.
  deal(i){
    this.chunks.set(i,this.kinds.map((k,j)=>{
      const rng=random(i*6007+j*389+5),v=[]
      for(let m=0;m<k.n;m++){
        const d=(i+rng())*CHUNK,s=rng()<.5?-1:1,a=PAVE+3+rng()**1.25*44,size=k.size[0]+(k.size[1]-k.size[0])*rng()**1.7,id=rng(),dice=[rng(),rng(),rng(),rng()]
        if(d<-40||d>LENGTH+60||ranges(d,bridges,6)||noise(d*.05+j*9.1,s*4.7+a*.09)<-.25+.3*id)continue
        const l=s*a,{x,z}=sidePoint(d,l),kind=landCover(x,z)&15
        if(kind&&kind!==5||rasato(x,z)||!offRoad(x,z,k.log?1.5+size*.5:2.5)||signPocket(d,l,1.6,1.6)>.02)continue
        v.push(x,z,size,id,...dice)
      }
      return new Float32Array(v)
    }))
  }
  update(cam,at,dens,range){
    if(!this.ready)return
    const here=floor(at/CHUNK),e=cam.position,S=this.seen;let fresh=false
    for(const o of [0,1,-1,2])if(!this.chunks.has(here+o)){this.deal(here+o);fresh=true;if(o)break}
    for(const i of this.chunks.keys())if(abs(i-here)>4)this.chunks.delete(i)
    this.dens=dens
    if(!fresh&&S.dens===dens&&S.range===range&&abs(e.x-S.x)+abs(e.z-S.z)<3)return
    S.x=e.x;S.z=e.z;S.dens=dens;S.range=range
    for(const [j,k] of this.kinds.entries()){
      const R=FAR*range,near=k.reach[0]*range,mid=k.reach[1]*range
      for(const l of k.lods)l.n=0
      k.lods[0].q.material.uniforms.forma.value.z=R
      for(const q of this.chunks.values())this.pick(q[j],k,(x,z,r2,l)=>r2<near*near?k.lods[0]:r2<mid*mid?k.lods[1]:r2<R*R?k.lods[2]:null)
      for(const l of k.lods)this.send(l)
    }
    this.any=this.shade()
  }
  pick(v,k,which){
    const S=this.seen
    for(let o=0;o<v.length;o+=8){
      if(v[o+3]>S.dens)continue
      const x=v[o]-S.x,z=v[o+1]-S.z,l=which(x,z,x*x+z*z)
      if(!l||l.n>=l.cap)continue
      const n=l.n++,p=l.put
      for(let i=0;i<4;i++){p.spot.array[4*n+i]=v[o+i];p.dice.array[4*n+i]=v[o+4+i]}
    }
  }
  send(l){
    l.o.instanceCount=l.n;l.q.visible=l.n>0
    if(l.n)for(const n in l.put){const a=l.put[n];a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*l.n);a.needsUpdate=true}
  }
  // For the near sun map (macchia.js, cast()): all within 46 m of the eye. True if there is any.
  shade(){
    if(!this.ready||!(this.dens>.5))return false
    let any=false
    for(const [j,k] of this.kinds.entries()){
      k.cast.n=0
      for(const q of this.chunks.values())this.pick(q[j],k,(x,z,r2)=>r2<46*46?k.cast:null)
      this.send(k.cast);any||=k.cast.n>0
    }
    return any
  }
}

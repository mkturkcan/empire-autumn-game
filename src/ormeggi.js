// Ormeggi • what people keep on the water: plank docks and moored boats along
// the villages of Lake George, the piers of the Bolton Landing marinas (OSM
// has the marinas, not the piers), and a few vessels under way far out, each
// drawing its wake (the wake itself is slope and foam in acqua.js): runabouts
// and a sloop on the lake, a tug pushing a barge up the Hudson.
import * as T from 'three'
import {real,otherRoad,farHeight,landCover,roadPoint,towns,ranges} from './route.js'
import {common} from './light.js'
import {scanTexture} from './scan.js'
import {suolo} from './suolo.js'

const hash=(a,b=0,c=0)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-Math.floor(v)}
// Marinas on Lake George by the road (OSM leisure=marina, game metres).
const MARINAS={ny9n:[[-165,-3543],[213,-4590],[325,-4890],[255,-5089],[145,-5142],[186,-5230],[280,-5194]]}

// A growing vertex list. look: x plank texture, y gloss, z keel phase of a
// floating thing (0: standing on the bottom).
class Pile{
  // hub: middle and heading of the craft being built, about which it rolls.
  constructor(){this.p=[];this.c=[];this.l=[];this.h=[];this.i=[];this.hub=[0,0,0,0]}
  quad(a,b,c,d,col,look){
    const n=this.p.length/3;this.p.push(...a,...b,...c,...d)
    for(let k=0;k<4;k++){this.c.push(...col);this.l.push(...look);this.h.push(...this.hub)}
    this.i.push(n,n+1,n+2,n,n+2,n+3)
  }
  // f: frame [x,y,z,dirx,dirz]; box from (x0,y0,z0) to (x1,y1,z1), z ahead.
  at(f,x,y,z){return [f[0]+f[3]*z-f[4]*x,f[1]+y,f[2]+f[4]*z+f[3]*x]}
  box(f,x0,y0,z0,x1,y1,z1,col,look,taper=0){
    const m=(x0+x1)/2,q=(x,y,z)=>this.at(f,y===y1?m+(x-m)*(1-taper):x,y,z)
    const v=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]].map(a=>q(...a))
    for(const [a,b,c,d] of [[4,7,6,5],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])this.quad(v[a],v[b],v[c],v[d],col,look)
  }
  // A box of planks laid across its long way (axis 0 x, 2 z): look.x carries
  // the metres along it, 8 and up, so the shader can lay every single board.
  deck(f,x0,y0,z0,x1,y1,z1,axis,look){
    const n=this.l.length;this.box(f,x0,y0,z0,x1,y1,z1,WOOD,look)
    ;[4,7,6,5,0,1,5,4,1,2,6,5,2,3,7,6,3,0,4,7].forEach((v,i)=>{this.l[n+3*i]=20+(axis?(v%4>1?z1:z0):(v%4===1||v%4===2?x1:x0))})
  }
  // Rows of cross-sections joined into a skin: rings[j][i]=[x,y,z].
  skin(f,rings,col,look){
    for(let j=1;j<rings.length;j++)for(let i=1;i<rings[j].length;i++)
      this.quad(this.at(f,...rings[j-1][i-1]),this.at(f,...rings[j-1][i]),this.at(f,...rings[j][i]),this.at(f,...rings[j][i-1]),col(i,j),look)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('tone',new T.Float32BufferAttribute(this.c,3));g.setAttribute('look',new T.Float32BufferAttribute(this.l,3));g.setAttribute('hub',new T.Float32BufferAttribute(this.h,4))
    g.setIndex(this.i)
    // Hulls and covers are moulded: smooth across soft creases, sharp at
    // corners. Faces that meet in a point share a normal below 50 degrees.
    const flat=g.toNonIndexed();flat.computeVertexNormals();flat.computeBoundingSphere()
    const p=flat.attributes.position.array,n=flat.attributes.normal.array,face=n.slice(),meet=new Map(),n3=p.length/3
    const key=new Float64Array(n3)
    for(let i=0;i<n3;i++){const k=key[i]=(Math.round(p[3*i]*50)*2097152+Math.round(p[3*i+2]*50))*1024+Math.round(p[3*i+1]*50);const q=meet.get(k);q?q.push(i):meet.set(k,[i])}
    for(let i=0;i<n3;i++){
      let x=0,y=0,z=0;const a=face[3*i],b=face[3*i+1],c=face[3*i+2]
      for(const j of meet.get(key[i])){const u=face[3*j],v=face[3*j+1],w=face[3*j+2];if(a*u+b*v+c*w>.64){x+=u;y+=v;z+=w}}
      const m=Math.hypot(x,y,z)||1;n[3*i]=x/m;n[3*i+1]=y/m;n[3*i+2]=z/m
    }
    return flat
  }
}
// ---- craft
const HULLS=[[.86,.87,.86],[.82,.83,.8],[.05,.09,.17],[.36,.05,.05],[.8,.78,.7]],CANVAS=[[.06,.13,.3],[.09,.2,.16],[.34,.33,.3],[.28,.05,.05],[.1,.1,.11]]
function runabout(o,f,seed,L=6.4){
  const B=L*.37,ph=1+hash(seed)*6,look=[0,.8,ph],hull=HULLS[Math.floor(hash(seed,1)*5)],bottom=hash(seed,2)<.5?[.12,.03,.03]:[.03,.05,.1]
  const N=9,sec=j=>{const s=j/N,z=(s-.5)*L,b=B/2*Math.pow(1-Math.pow(s,3.4),.62),h=.68+.3*s*s,k=-.32+.62*Math.pow(s,5);return {z,b,h,k,s}}
  const rings=side=>Array.from({length:N+1},(_,j)=>{const {z,b,h,k,s}=sec(j);return [[0,k,z],[side*b*.78,k+.24+.1*s,z],[side*b*.94,.12+.3*s*s,z],[side*b,h,z]]})
  o.skin(f,rings(1),i=>i<3?bottom:hull,look);o.skin(f,rings(-1),i=>i<3?bottom:hull,look)
  const t=sec(0);o.quad(o.at(f,-t.b,t.h,t.z),o.at(f,t.b,t.h,t.z),o.at(f,t.b*.78,-.08,t.z),o.at(f,-t.b*.78,-.08,t.z),hull,look)
  const cover=hash(seed,3)<.55,cloth=CANVAS[Math.floor(hash(seed,4)*5)]
  const deck=Array.from({length:N+1},(_,j)=>{const {z,b,h,s}=sec(j),up=cover?.42*Math.sin(Math.PI*Math.min(1,s*1.25))**.7:s>.62?.06:-.34;return [-1,-.55,0,.55,1].map(x=>[x*b*(cover?1.02:.97),h+(cover?up*(1-x*x):Math.abs(x)>.9?0:up),z])})
  o.skin(f,deck,(i,j)=>cover?cloth:j>N*.62?[.72,.71,.68]:[.42,.36,.29],[0,cover?.15:.5,ph])
  if(!cover){
    o.box(f,-B*.36,.62,L*.1,B*.36,1.16,L*.13,[.06,.08,.1],[0,1,ph],.12)
    for(const x of [-.24,.24])o.box(f,(x-.12)*B,.34,-.4,(x+.12)*B,.98,.15,[.7,.68,.63],[0,.4,ph])
    o.box(f,-B*.36,.34,-L*.42,B*.36,.8,-L*.33,[.66,.63,.58],[0,.4,ph])
  }
  o.box(f,-.2,.1,-L*.5-.42,.2,1.05,-L*.5-.02,[.05,.05,.055],[0,.8,ph],.2)
}
// Pontoon boat: two tubes, a railed deck, a canopy on hoops.
function pontoon(o,f,seed){
  const ph=1+hash(seed)*6,L=7.2,rail=hash(seed,5)<.5?[.08,.12,.2]:[.4,.38,.34]
  for(const s of [-1,1]){o.box(f,s*.95-.3,-.2,-L*.48,s*.95+.3,.32,L*.44,[.52,.54,.56],[0,.9,ph],.35);o.box(f,s*.95-.17,-.05,L*.44,s*.95+.17,.28,L*.52,[.52,.54,.56],[0,.9,ph],.5)}
  o.box(f,-1.25,.32,-L*.47,1.25,.44,L*.45,[.5,.47,.41],[0,.3,ph])
  for(const s of [-1,1])o.box(f,s*1.2-.02,.44,-L*.42,s*1.2+.02,1.16,L*.4,rail,[0,.5,ph])
  o.box(f,-1.2,.44,L*.38,1.2,1.16,L*.41,rail,[0,.5,ph]);o.box(f,-1.1,.44,-L*.1,-.35,1.2,L*.02,[.7,.68,.62],[0,.4,ph])
  for(const s of [-1,1])for(const z of [-L*.4,-.1])o.box(f,s*1.16-.02,1.1,z,s*1.16+.02,2.3,z+.05,[.6,.62,.64],[0,.9,ph])
  o.box(f,-1.25,2.3,-L*.44,1.25,2.36,.5,CANVAS[Math.floor(hash(seed,6)*5)],[0,.1,ph]);o.box(f,-.2,-.1,-L*.53,.2,.95,-L*.47,[.05,.05,.055],[0,.8,ph],.2)
}
function sloop(o,f,seed,sail){
  const ph=1+hash(seed)*6,L=8.4;runabout(o,f,seed+.5,L)
  o.box(f,-.75,.7,-L*.12,.75,1.2,L*.2,[.8,.8,.77],[0,.7,ph],.2)
  o.box(f,-.055,.7,L*.12,.055,11.2,L*.12+.11,[.72,.73,.74],[0,.9,ph]);o.box(f,-.05,1.75,-L*.4,.05,1.86,L*.12,[.72,.73,.74],[0,.9,ph])
  if(!sail){o.box(f,-.14,1.86,-L*.38,.14,2.12,L*.1,[.07,.14,.3],[0,.1,ph],.3);return}
  const cloth=[.86,.86,.83],k=.9
  const tri=(a,b,c)=>{o.quad(o.at(f,...a),o.at(f,...b),o.at(f,...c),o.at(f,...c),cloth,[0,.1,ph])}
  for(let i=0;i<7;i++){const y0=1.95+i*1.28,y1=y0+1.28,w=y=>(1-(y-1.95)/9)*L*.5;o.quad(o.at(f,0,y0,L*.12),o.at(f,k*.35,y0,L*.12-w(y0)),o.at(f,k*.35,y1,L*.12-w(y1)),o.at(f,0,y1,L*.12),cloth,[0,.1,ph])}
  tri([0,1.3,L*.49],[-.5,1.7,L*.16],[0,9.6,L*.13])
}
// Hudson freight: a hopper barge and the tug behind it, one tow of 105 m.
function tow(o,f){
  const rust=[.16,.075,.045],look=[0,.35,1]
  o.box(f,-8,-1,-22,8,2.4,50,rust,look);o.box(f,-7.2,2.4,-19,7.2,3.3,47,[.1,.1,.1],look);o.box(f,-6.5,3.3,-14,6.5,5.2,42,[.2,.185,.165],[0,.05,1],.7)
  o.box(f,-7.6,-1,50,7.6,2.2,54,rust,look,.1)
  o.box(f,-4.3,-1,-52,4.3,2.4,-24,[.07,.09,.075],look);o.box(f,-3.4,2.4,-46,3.4,5.2,-28,[.55,.5,.38],look);o.box(f,-2.8,5.2,-39,2.8,7.7,-30,[.62,.58,.46],look)
  o.box(f,-2.85,6.2,-38.8,2.85,7.1,-29.9,[.04,.05,.06],[0,1,1]);o.box(f,-2,7.7,-37,2,10.6,-31.5,[.62,.58,.46],look);o.box(f,-2.05,9.2,-36.8,2.05,10.1,-31.4,[.04,.05,.06],[0,1,1])
  o.box(f,-.9,5.2,-45,.9,9.6,-42.6,[.3,.06,.05],look,.1);o.box(f,-.1,10.6,-34,.1,16,-33.8,[.6,.6,.6],look)
}
// ---- docks
const WOOD=[.62,.55,.45],POST=[.4,.35,.28]
function dock(o,s,L,w,fingers,seed){
  const [x,y,z,nx,nz]=s,f=[x,y,z,-nx,-nz],top=.52
  // The drawn beach may begin some metres behind the mapped shore: the planks
  // run on until they lie on the lawn.
  let foot=-7;while(foot>-15&&suolo(x-f[3]*-foot,z-f[4]*-foot)-y<.62)foot--
  // (every post is driven half a metre into the bed as it lies there)
  const giu=(u,q)=>{const p=o.at(f,u,0,q);return Math.max(-14,Math.min(-1,suolo(p[0],p[2])-y-.5))}
  o.deck(f,-w/2,top-.14,foot,w/2,top,L,2,[1,.1,0])
  for(let q=.6-6.2;q<=L;q+=3.1)for(const e of [-1,1])o.box(f,e*(w/2+.08)-.1,giu(e*(w/2+.08),q),q-.1,e*(w/2+.08)+.1,top+(q%6.2<3?.75:.12),q+.1,POST,[0,.05,0])
  fingers.forEach((q,k)=>{
    for(const e of [-1,1]){
      const F=5.6;o.deck(f,e>0?w/2:-w/2-F,top-.12,q-.45,e>0?w/2+F:-w/2,top-.02,q+.45,0,[1,.1,0])
      o.box(f,e*(w/2+F)-.1,giu(e*(w/2+F),q),q-.55,e*(w/2+F)+.1,top+.7,q-.35,POST,[0,.05,0])
      const h=hash(seed,k,e);if(h<.24)continue
      // Bow in, side by side along the finger, a hand's width of chafe apart.
      const p=o.at(f,e*(w/2+3.5),0,q+1.9),d=[-e*f[4],e*f[3]],g=[p[0],y,p[2],d[0]*-1,d[1]*-1]
      o.hub=[g[0],g[2],g[3],g[4]];if(h<.78)runabout(o,g,seed+k*3.1+e);else pontoon(o,g,seed+k*3.1+e);o.hub=[0,0,0,0]
    }
  })
  if(!fingers.length&&hash(seed,9)<.72){
    const p=o.at(f,(hash(seed,10)<.5?-1:1)*(w/2+1.55),0,L*.55),g=[p[0],y,p[2],f[3],f[4]]
    o.hub=[g[0],g[2],g[3],g[4]];if(hash(seed,11)<.66)runabout(o,g,seed);else pontoon(o,g,seed);o.hub=[0,0,0,0]
  }
}

const vertex=/*glsl*/`
attribute vec3 tone,look;attribute vec4 hub;
uniform float clock,rain;
uniform vec4 windGust;
varying vec3 P,N,C,L;
#ifdef SHIP
  uniform vec4 ship;
#endif
void main(){
  vec3 p=position,n=normal;
  #ifdef SHIP
    vec2 d=vec2(sin(ship.z),-cos(ship.z));
    p.xz=ship.xy+d*position.z+vec2(-d.y,d.x)*position.x;n.xz=d*normal.z+vec2(-d.y,d.x)*normal.x;
  #endif
  // Moored hulls breathe with the chop, roll and pitch a little, and swing on
  // their lines.
  if(look.z>0.)p.y+=(sin(clock*1.71+look.z*5.+p.x*.21)*.6+sin(clock*1.13+look.z*9.+p.z*.19)*.4)*(.018+.006*windGust.z+.02*rain);
  if(dot(hub.zw,hub.zw)>.5){
    vec2 r=p.xz-hub.xy,beam=vec2(-hub.w,hub.z);
    float roll=(.7*sin(clock*1.93+look.z*7.)+.5*sin(clock*1.27+look.z*3.))*(.014+.007*windGust.z+.02*rain),pitch=sin(clock*1.43+look.z*4.)*(.005+.0025*windGust.z);
    p.y+=dot(r,beam)*roll+dot(r,hub.zw)*pitch;
    p.xz+=beam*(sin(clock*.41+look.z*2.)*.06-(p.y-.2)*roll)+hub.zw*sin(clock*.29+look.z)*.09;
  }
  P=p;N=n;C=tone;L=look;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
const fragment=/*glsl*/`
varying vec3 P,N,C,L;
uniform sampler2D plank;
uniform float damp;
void main(){
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  vec3 v=normalize(cameraPosition-P);
  vec3 col=C;
  if(L.x>.5){
    vec3 t=texture2D(plank,abs(n.y)>.5?P.xz*.42:vec2(P.x+P.z,P.y*3.)*.4).rgb;
    col*=.35+1.5*dot(t,vec3(.33));
    // Boards five and a half inches wide, each weathered its own way, a
    // finger's gap between them.
    float b=L.x/.15,e=fwidth(b),id=floor(b),fine=1.-smoothstep(.25,.8,e);
    col*=1.+fine*(.5*hash21(vec2(id,floor(P.x*.07)+floor(P.z*.07)))-.25);
    col*=1.-.75*smoothstep(.09+e,.02,min(fract(b),1.-fract(b)))*min(1.,.08/max(e,1.e-4))*step(.5,abs(n.y));
  }
  float wet=max(.8*damp,1.-smoothstep(.06,.3,P.y-floor(P.y/200.)*0.-waterline));
  col*=mix(1.,.6,wet*(1.-L.y));
  float snow=snowCover*smoothstep(.5,.8,n.y);
  col=mix(col,vec3(.82,.85,.9),snow);
  shadeLite=true;
  float sh=surfaceLight(P,n),gloss=max(L.y,.35*wet)*(1.-snow);
  vec3 c=col*(ambientLight(n,P)+keyLight*sat(dot(n,sun))*sh);
  vec3 R=reflect(-v,n);
  c+=gloss*(.04+.5*pow(1.-sat(dot(n,v)),5.))*bounce*(.4+.9*sat(R.y+.2));
  c+=gloss*keyLight*sh*pow(sat(dot(R,sun)),220.)*2.2;
  gl_FragColor=vec4(aerial(c,P),1.);
}
`
export class Ormeggi{
  constructor(shared,shores){
    this.root=new T.Group();this.root.name='Ormeggi'
    this.navi=[0,1,2].map(()=>new T.Vector4(0,0,0,0))
    this.uniforms={...shared,plank:{value:scanTexture('old_planks_02').map},waterline:{value:0}}
    const mat=(defines={},extra={})=>new T.ShaderMaterial({name:'Ormeggi',defines,uniforms:{...this.uniforms,...extra},vertexShader:vertex,fragmentShader:common+'uniform float waterline;'+fragment,side:T.DoubleSide})
    this.still=[];this.ships=[]
    const add=(o,m,name)=>{const q=new T.Mesh(o.geometry(),m);q.name=name;q.layers.set(7);q.renderOrder=12;this.root.add(q);return q}
    if(real.id==='ny9n'&&shores?.length){
      const o=new Map(),pile=(x,z)=>{const k=Math.floor(z/260);if(!o.has(k))o.set(k,new Pile());return o.get(k)},taken=[]
      const free=(x,z,r)=>taken.every(t=>Math.hypot(t[0]-x,t[1]-z)>r+t[2])
      // The marinas: long piers with finger slips, side by side.
      for(const [mx,mz] of MARINAS.ny9n){
        const near=shores.map(s=>[Math.hypot(s[0]-mx,s[2]-mz),s]).sort((a,b)=>a[0]-b[0]).slice(0,70)
        if(!near.length||near[0][0]>90)continue
        let n=0;for(const [,s] of near){
          if(n===3)break
          if(!free(s[0],s[2],13)||farHeight(s[0]-s[3]*34,s[2]-s[4]*34)>-1)continue
          const L=26+10*hash(s[0],s[2]);dock(pile(s[0],s[2]),s,L,1.9,Array.from({length:Math.floor((L-4)/6.6)},(_,k)=>6+k*6.6),s[0]*.37+s[2]*.11);taken.push([s[0],s[2],13]);n++
        }
      }
      // House docks, one to a waterfront lot.
      for(const s of shores){
        const c=landCover(s[0]+s[3]*14,s[2]+s[4]*14)&15,o2=otherRoad(s[0],s[2],-1e9,0,240),village=ranges(o2.d,towns,260)
        if(c===0&&!village||!free(s[0],s[2],village?17:30)||hash(s[0],s[2],3)<.35||farHeight(s[0]-s[3]*24,s[2]-s[4]*24)>-1)continue
        dock(pile(s[0],s[2]),s,9+7*hash(s[0],s[2],5),1.5,[],s[0]*.53+s[2]*.17);taken.push([s[0],s[2],village?17:30])
      }
      // Swinging at moorings off the village.
      shores.forEach((s,i)=>{
        if(i%23||!ranges(otherRoad(s[0],s[2],-1e9,0,240).d,towns,500))return
        const r=55+60*hash(i),x=s[0]-s[3]*r,z=s[2]-s[4]*r;if(farHeight(x,z)>-1)return
        const a=.48+.3*(hash(i,2)-.5),f=[x,0,z,Math.cos(a),Math.sin(a)];const o=pile(x,z);o.hub=[x,z,f[3],f[4]];(hash(i,4)<.6?sloop:runabout)(o,f,i*1.7);o.hub=[0,0,0,0]
      })
      const m=mat();for(const [k,q] of o)if(q.p.length)this.still.push(add(q,m,'Docks • '+k))
      this.docks=taken.length
    }
    // A lane down the open water, a point every 200 m of road: from the
    // widest reach both ways, always into the nearest stretch of water.
    const p=new T.Vector3(),rows=[],side=real.id==='ny218'?-1:1
    if(real.water!=null)for(let d=-1200;d<real.length+1200;d+=200){
      roadPoint(Math.max(0,Math.min(real.length,d)),0,0,p);const z=p.z-(d<0?d:d>real.length?d-real.length:0)
      const spans=[];let a=null
      for(let k=60;k<4600;k+=40){const w=farHeight(p.x+side*k,z)<-1.5;if(w&&a===null)a=k;if((!w||k>4540)&&a!==null){if(k-a>300)spans.push([p.x+side*a,p.x+side*k,k-a]);a=null}}
      rows.push({x:p.x,z,spans})
    }
    let best=[]
    if(rows.length){
      const aim=real.id==='ny218'?.5:.32,start=rows.reduce((m,r,i)=>{const w=Math.max(0,...r.spans.map(q=>q[2]));return w>m[0]?[w,i]:m},[0,0])[1]
      const first=rows[start].spans.sort((a,b)=>b[2]-a[2])[0]
      if(first)for(const dir of [1,-1]){
        let x=first[0]+(first[1]-first[0])*aim;const out=[]
        for(let i=start+(dir>0?0:-1);i>=0&&i<rows.length;i+=dir){
          let to=null;for(const [a,b,w] of rows[i].spans){const lo=Math.min(a,b)+Math.min(130,w*.3),hi=Math.max(a,b)-Math.min(130,w*.3),want=.8*x+.2*(a+side*Math.min(800,w*aim)),q=Math.max(lo,Math.min(hi,want));if(to===null||Math.abs(q-x)<Math.abs(to-x))to=q}
          if(to===null||Math.abs(to-x)>700)break
          x=to;out.push([x,rows[i].z])
        }
        best=dir>0?out:[...out.reverse(),...best]
      }
    }
    if(best.length>6){
      for(let k=0;k<6;k++)best=best.map((q,i)=>i&&i<best.length-1?[.25*best[i-1][0]+.5*q[0]+.25*best[i+1][0],.25*best[i-1][1]+.5*q[1]+.25*best[i+1][1]]:q)
      const len=[0];for(let i=1;i<best.length;i++)len.push(len[i-1]+Math.hypot(best[i][0]-best[i-1][0],best[i][1]-best[i-1][1]))
      this.lane={p:best,len,total:len.at(-1)}
      const kinds=real.id==='ny218'?[tow,sloop,runabout]:[runabout,sloop,runabout],f=[0,0,0,0,1]
      // Whole laps per clock period (2048 s), so nobody jumps when it wraps:
      // a tow at 4 to 5 m/s, runabouts at 10; the sloop (0) beats up and
      // down one reach at 2.3 m/s.
      const laps=v=>Math.sign(v)*Math.max(1,Math.round(Math.abs(v)*2048/this.lane.total)),pace=real.id==='ny218'?[laps(4.4),0,laps(-10)]:[laps(10),0,laps(-11)]
      // Where they are at the start, so that a car meets them below the cliff
      // of Storm King and off Bolton Landing.
      const from=real.id==='ny218'?[-1700,-1350,-4900]:[-1470,-4000,-8400]
      const along=z=>{let m=0;best.forEach((q,i)=>{if(Math.abs(q[1]-z)<Math.abs(best[m][1]-z))m=i});return len[m]/len.at(-1)}
      kinds.forEach((kind,k)=>{
        const o=new Pile();kind(o,f,k*3.3+1,true)
        const ship={value:new T.Vector4()};this.ships.push({m:add(o,mat({SHIP:1},{ship}),'Boat under way'),ship,pace:pace[k],phase:along(from[k])})
        this.ships.at(-1).m.frustumCulled=false
      })
    }
  }
  update(eye,clock){
    for(const m of this.still){const s=m.geometry.boundingSphere;m.visible=Math.hypot(eye.x-s.center.x,eye.z-s.center.z)-s.radius<1500}
    this.ships.forEach((s,k)=>{
      const {p,len,total}=this.lane,leg=2.3*2048/total,beat=(clock/2048*2)%2,lap=s.pace?s.pace*clock/2048:leg*.5*(beat<1?beat:2-beat)
      const u=((s.phase+lap)%1+1)%1*total
      let i=1;while(i<p.length-1&&len[i]<u)i++
      const t=(u-len[i-1])/(len[i]-len[i-1]),a=p[i-1],b=p[i],x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,w=s.pace?Math.sign(s.pace):beat<1?1:-1
      s.ship.value.set(x,z,Math.atan2((b[0]-a[0])*w,-(b[1]-a[1])*w),0)
      const v=s.pace?Math.abs(s.pace)*total/2048:2.3
      s.m.visible=Math.hypot(eye.x-x,eye.z-z)<4200
      this.navi[k].set(x,z,s.ship.value.z,s.m.visible?v:0)
    })
  }
}

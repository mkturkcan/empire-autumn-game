// Torrente • brooks, rivers and waterfalls of the real roads. The beds are
// the lidar thalweg (tools/real-water.mjs), a point every 4 m with the water
// level there. Slope sets the speed (Manning) and the speed sets the rest:
// chop that rides the current, standing waves and white water where the bed
// falls, dark tannin pools that mirror the woods in between. Moving patterns
// live in "seconds since the source" (tau): they stretch where the water
// runs fast and bunch up where it slows, as on any stream.
import * as T from 'three'
import {real,otherRoad,roadPoint,heading,terrainHeight,realHeight,LENGTH,PAVE} from './route.js'
import {common,skyFunctions} from './light.js'
import {Massi} from './masso.js'
import {Cascate,thread} from './cascate.js'
import {culvertSites} from './road.js'
import {drawn} from './guado.js'
import {suolo} from './suolo.js'
import {settle} from './livello.js' // how high a brook stands
import {letto,SIDE,HIGH} from './ciottoli.js'
import {intera} from './primo.js'

const hash=(a,b,c)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-Math.floor(v)}
const clamp=(v,a,b)=>v<a?a:v>b?b:v
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}

// ---- a river as numbers: distance, grade, direction, seconds since source
export function course(river){
  const p=river.pts,n=p.length,L=new Float64Array(n),G=new Float32Array(n),tau=new Float64Array(n),D=new Float32Array(n*2),V=new Float32Array(n)
  for(let i=1;i<n;i++)L[i]=L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][2]-p[i-1][2])
  for(let i=0;i<n;i++){
    const a=Math.max(0,i-1),b=Math.min(n-1,i+1),c=Math.max(0,i-2),e=Math.min(n-1,i+2)
    G[i]=Math.max(0,(p[a][1]-p[b][1])/Math.max(.5,L[b]-L[a]))
    const dx=p[e][0]-p[c][0],dz=p[e][2]-p[c][2],m=Math.hypot(dx,dz)||1
    D[2*i]=dx/m;D[2*i+1]=dz/m
    // (never slower than a stroll: every foam pattern is drawn in seconds, and a
    // pool at a crawl pressed them into fine straight lines across the bed)
    V[i]=clamp(.24+9.5*Math.sqrt(G[i]),.6,4.2)
    if(i)tau[i]=tau[i-1]+(L[i]-L[i-1])*2/(V[i]+V[i-1])
  }
  const half=river.width/2,pond=river.pond?.map(q=>p.indexOf(q)),room=broad(p,D,half,pond)
  // taper: its width at a point as a share of the mapped one; shift: how far
  // its middle lies beside the mapped line.
  return {p,n,L,G,tau,D,V,half,pond,name:river.name||river.kind,taper:i=>(river.taper?.get(p[i])??1)*room.w[i],shift:i=>room.m[i]}
}
// A brook fills the hollow it lies in: how far to either side the drawn
// ground stays under its level (near the road, where it is seen).
function broad(p,D,half,pond){
  const n=p.length,w=new Float32Array(n).fill(1),m=new Float32Array(n)
  if(half>4)return {w,m}
  for(let i=0;i<n;i++){
    const [x,y,z]=p[i];if(otherRoad(x,z,-1e9,0,70).dist>62)continue
    const most=pond&&i>=pond[0]&&i<=pond[1]?5.4:half*1.9+.4
    const [a,b]=[-1,1].map(s=>{let t=.5*half;while(t<most&&suolo(x-D[2*i+1]*t*s,z+D[2*i]*t*s)<y-.03)t+=.3;return t})
    w[i]=Math.max(.8,(a+b)/2/half);m[i]=(b-a)/2
  }
  const even=q=>q.map((v,i)=>.25*(q[i-1]??v)+.5*v+.25*(q[i+1]??v))
  return {w:even(w),m:even(m)}
}
// A pool that the survey is too coarse for. The fall lands on a gravel apron
// at the share land of the reach before the point at, runs off into the pool
// (from), which stands level behind a bar of boulders, then drops over it.
const PONDS={ny23a:[{bed:'Spruce Creek',at:[619.4,-5018.8],land:.31,from:.78,level:303.2,long:5.6,drop:.58}]}
function ponds(r){
  const q=(PONDS[real.id]||[]).find(q=>q.bed===r.name),p=r.pts,k=q?p.findIndex(a=>Math.hypot(a[0]-q.at[0],a[2]-q.at[1])<2):-1
  if(k<1||k>p.length-4)return r
  const pts=p.slice(0,k),put=(a,b,t,y)=>{const c=[a[0]+(b[0]-a[0])*t,y,a[2]+(b[2]-a[2])*t];pts.push(c);return c}
  const u=p[k-1][0]+(p[k][0]-p[k-1][0])*q.land,v=p[k-1][2]+(p[k][2]-p[k-1][2])*q.land
  const first=put(p[k-1],p[k],q.land,Math.min(p[k-1][1]-.1,drawn(u,v)+.2));put(p[k-1],p[k],q.from,q.level+.01)
  let last=first,s=0,i=k+1
  for(;i<p.length-1;i++){
    const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[2]-a[2])
    if(s+l>=q.long){const t=(q.long-s)/l;last=put(a,b,t,q.level-.02);put(a,b,Math.min(.96,t+1/l),q.level-q.drop);break}
    s+=l;put(a,b,1,q.level-.02*s/q.long)
  }
  let low=q.level-q.drop
  for(;i<p.length;i++){low=Math.min(low-.03,p[i][1]);pts.push([p[i][0],low,...p[i].slice(2)])}
  return {...r,pts,pond:[first,last]}
}
// OSM cuts a brook where it passes under the road: lead both ends to the
// mouths of the culvert (road.js draws the pipes), narrowing to its bore.
function toPipes(r,sites){
  const p=new T.Vector3(),out={...r,pts:r.pts.slice(),taper:new Map()}
  // Where the survey shows a channel narrower than the river as a whole, the
  // point carries that width (tools/real-water.mjs, intoBed).
  for(const q of r.pts)if(q[4])out.taper.set(q,q[4]/r.width)
  for(const first of [true,false]){
    const e=first?r.pts[0]:r.pts.at(-1)
    for(const [d,size] of sites){
      roadPoint(d,0,0,p)
      if(Math.hypot(e[0]-p.x,e[2]-p.z)>15)continue
      const a=heading(d),s=Math.sign((e[0]-p.x)*Math.cos(a)+(e[2]-p.z)*Math.sin(a))||1
      let l=5.5;while(l<16&&terrainHeight(d,s*l)>p.y-size*.85)l+=.5
      // Up the hill the pipe lies in the slope: the brook goes to the ditch.
      if(l>=16)l=6.4
      const m=roadPoint(d,s*(l+.4),0).clone(),y=terrainHeight(d,s*(l+.4))+.06,L=Math.hypot(m.x-e[0],m.z-e[2]),n=Math.max(2,Math.ceil(L/1.4)),add=[]
      for(let i=1;i<=n;i++){const t=i/n;add.push([e[0]+(m.x-e[0])*t,first?Math.max(e[1],e[1]+(y-e[1])*t):Math.min(e[1],e[1]+(y-e[1])*t),e[2]+(m.z-e[2])*t,t])}
      for(const q of add)out.taper.set(q,1-.62*q[3])
      if(first)out.pts.unshift(...add.reverse());else out.pts.push(...add)
      break
    }
  }
  return out
}
// Ribbons of 64 points, 8 columns, wider than the carved bed: the drawn bank
// and the noise of the shader cut the waterline, not the mesh.
const COLS=[-1,-.7,-.4,-.13,.13,.4,.7,1],RUN=64,POOL=3.6,NEAR=.7
function ribbons(c){
  const out=[],reach=c.half+(c.half>4?2.4:1.1)
  // How much of the fall that ends at point e comes down at each column of a
  // row (centre x, z), 0..1.
  const landing=(e,x,z,dx,dz,at)=>{
    const l=c.land?.get(e);if(!l?.length)return at.map(()=>1)
    const share=t=>{let s=0;for(const h of l)s+=h.e*Math.exp(-((((h.z-z)*dx-(h.x-x)*dz-t)/.55)**2));return s}
    let most=1e-9;for(let t=-reach;t<=reach;t+=.3)most=Math.max(most,share(t))
    return at.map(t=>Math.min(1,share(t)/(.3*most)))
  }
  // Metres below the last plunge pool: the water leaves it dark and breaks
  // up only little by little. (Behind a bar it breaks at once.)
  const since=i=>{let m=99;for(const [,e] of c.skip||[])if(e<=i&&e!==c.pond?.[0])m=Math.min(m,c.L[i]-c.L[e]);return m}
  // Metres to the lip of the next fall that is seen from a bridge.
  const toLip=i=>{let m=99;for(const a of c.sill?.keys()||[])if(a>=i)m=Math.min(m,c.L[a]-c.L[i]);return m}
  for(let from=0;from<c.n-1;from+=RUN){
    const to=Math.min(c.n-1,from+RUN),pos=[],R=[],C=[],Q=[],idx=[]
    // Every pattern repeats after 64 s and 64 m: keep the numbers small.
    const t0=64*Math.floor(c.tau[from]/64),l0=64*Math.floor(c.L[from]/64)
    for(let i=from;i<=to;i++){
      const dx=c.D[2*i],dz=c.D[2*i+1],k=c.taper(i),m=c.shift(i),x=c.p[i][0]-dz*m,y=c.sill?.get(i)??c.p[i][1],z=c.p[i][2]+dx*m,ahead=toLip(i)
      const row=w=>{const l=w>-.5?null:landing(c.pond?.[0]??i,x,z,dx,dz,COLS.map(q=>q*reach*k)),m=l?0:since(i);COLS.forEach((q,n)=>{const t=q*reach*k;pos.push(x-dz*t,y,z+dx*t);R.push(t,c.L[i]-l0,c.tau[i]-t0,w);C.push(dx,dz,c.half*k,l?l[n]:m);Q.push(1-Math.abs(q),ahead)})}
      const pond=c.pond&&i>=c.pond[0]&&i<=c.pond[1]
      // (the apron under the last step is white like the pool where it lands)
      const apron=c.pond&&i===c.pond[0]-1
      row(apron?-1:pond?-1-(NEAR+c.L[i]-c.L[c.pond[0]])/POOL:c.G[i])
      // (the falls of salto.js bring their own water)
      if(i>from&&!c.skip?.some(([a,b])=>i>a&&i<=(c.pond?.[0]===b?b-1:b))){const b=pos.length/3-8,a=b-8;for(let k=0;k<7;k++)idx.push(a+k,a+k+1,b+k,b+k,a+k+1,b+k+1)}
      // Behind the bar the grade counts again: a second row, not joined.
      if(pond&&i===c.pond[1])row(c.G[i])
    }
    // Below a fall the pool reaches back under its last ledge. It is level
    // and slow whatever the creek does next: its grade is marked by a minus,
    // which also counts the way from the foot of the fall (-1 there, -2 at
    // the lip).
    for(const [,e] of c.skip||[]){
      const apron=c.pond?.[0]===e,i=apron?e-1:e;if(i<from||i>=to)continue
      const dx=c.D[2*i],dz=c.D[2*i+1],k=c.taper(i),m=c.shift(i),x=c.p[i][0]-dz*m,y=c.p[i][1],z=c.p[i][2]+dx*m,back=POOL
      const rows=apron?[[1,-1],[0,-1]]:[[1,-1],[0,-2]]
      rows.forEach(([f,w],n)=>{
        const o=pos.length/3,at=COLS.map(q=>q*reach*k*(1+.12*f)),l=landing(e,x,z,dx,dz,at)
        at.forEach((t,m)=>{pos.push(x-dx*back*f-dz*t,y+.012*f,z-dz*back*f+dx*t);R.push(t,c.L[i]-l0-back*f,c.tau[i]-t0-back*f/.6,w);C.push(dx,dz,c.half*k*(1+.12*f),l[m]);Q.push(1-Math.abs(COLS[m]),99)})
        if(n)for(let k=0;k<7;k++)idx.push(o-8+k,o-7+k,o+k,o+k,o-7+k,o+k+1)
      })
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('river',new T.Float32BufferAttribute(R,4))
    g.setAttribute('course',new T.Float32BufferAttribute(C,4))
    g.setAttribute('orlo',new T.Float32BufferAttribute(Q,2))
    g.setIndex(idx);g.computeBoundingSphere()
    out.push(g)
  }
  return out
}

const vertex=/*glsl*/`
attribute vec4 river,course;attribute vec2 orlo;
varying vec3 P;varying vec4 R,C;varying float rim,ahead;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;R=river;C=course;rim=orlo.x;ahead=orlo.y;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
// Rock of the bed, darkest to palest: gneiss, granite and pale anorthosite in the
// Adirondacks, red sandstone and bluestone in the Catskills. TEA: what a metre
// of the water swallows. DEEP: the little that comes back out of a pool.
const catskill=real?.id==='ny23a'
const ROCK=catskill?['vec3(.06,.055,.05)','vec3(.15,.15,.145)','vec3(.22,.13,.092)','vec3(.27,.235,.19)']:['vec3(.055,.052,.045)','vec3(.165,.152,.13)','vec3(.27,.195,.135)','vec3(.31,.3,.27)']
const TEA=catskill?'vec3(.5,.66,1.2)':'vec3(.66,.88,1.75)',DEEP=catskill?'vec3(.012,.0155,.0095)':'vec3(.0125,.0145,.0065)'
const fragment=/*glsl*/`
varying vec3 P;varying vec4 R,C;varying float rim,ahead;
uniform sampler2D torScia,torCiottoli;
uniform vec4 torRect;
void main(){
  vec3 view=cameraPosition-P;
  float range=length(view);
  vec3 v=view/max(range,.001);
  if(v.y<0.)discard;
  float t=R.x,s=R.y,tau=R.z,halfW=C.z,big=smoothstep(2.6,7.,halfW);
  // The pool at the foot of a fall: metres from where the water comes down.
  float pool=step(R.w,-.5),foot=(-1.-R.w)*${POOL.toFixed(1)},G=mix(R.w,.006,pool);
  // C.w: in a pool how much lands above here, else metres since the last pool.
  float land=C.w,ease=max(pool,smoothstep(0.,mix(4.,11.,big),C.w));
  vec2 dir=C.xy*inversesqrt(max(1.e-8,dot(C.xy,C.xy))),side=vec2(-dir.y,dir.x);
  float steep=smoothstep(.004,.075,G),full=.25*max(rain,.5*damp);
  // ---- the bed: planned channel, drawn ground, cobbles that shoal the riffles
  // (A smooth level of it: across the bed one texel is metres long, and the
  // fine ones would rule the water with straight lines.)
  vec4 wander=textureLod(fields,vec2(s*.015625,.37+t*.013),3.5);
  vec4 cob=texture2D(fields,P.xz*.21),peb=texture2D(fields,P.xz*.93+.3);
  // (ciottoli.js; in a brook the stones are smaller)
  float size=mix(1.7,1.,big),grit=size/${SIDE.toFixed(1)};vec2 lay=(wander.rg-.5)*.35;
  float top=texture2D(torCiottoli,P.xz*grit+lay).a;
  // Rain makes a mountain stream higher and cloudy; the day after it is half clear.
  float murk=max(rain,.45*damp);
  float plan=mix(.14,.3,big)+(halfW-abs(t))*mix(.2,.3,big)+(wander.r-.5)*mix(.35,1.7,big)+.12*full;
  float depth=min(acquaDepth(P)+.04,min(plan,mix(.42,1.25,big))*mix(1.,.6,steep));
  depth-=(cob.b*.7+cob.g*.3-.43)*mix(.16,.5,steep)*mix(.6,1.,big)+(top-.13)*${HIGH.toFixed(2)}/size;
  // The bank cuts the waterline, never the border of the mesh.
  depth-=.6*(1.-smoothstep(0.,.11,rim));
  // Nor does a level pool begin on a ruled line under its fall: the rock runs
  // out into it in tongues, less so where water strikes. (An apron that still
  // falls carries the water on from the last step.)
  vec3 lie=cross(dFdx(P),dFdy(P)); // (close by both can be nothing: a direction of nothing is no number, and Metal takes it for whatever it likes)
  float level=pool*smoothstep(.97,.995,abs(lie.y)*inversesqrt(max(1.e-20,dot(lie,lie))));
  float brink=foot-(cob.g-.2)*mix(1.7,.7,smoothstep(.15,.7,land))+.25*(peb.b-.5);
  depth-=.7*level*(1.-smoothstep(0.,.45,brink));
  // Nor does the river end on one where it runs over the lip of a fall.
  depth=mix(-.3,depth,smoothstep(0.,.4,ahead-.1-1.3*(cob.g-.2)-.2*(peb.b-.5)));
  if(depth<-.16||abs(t)>halfW&&depth<-.02)discard;
  float grain=acquaGrain();
  // ---- what the stones do to the water (wake survey)
  vec4 wake=vec4(0.);
  vec2 wq=(P.xz-torRect.xy)*torRect.z+.5,heave=vec2(0.);
  float known=torRect.z>0.?1.-smoothstep(.4,.49,max(abs(wq.x-.5),abs(wq.y-.5))):0.;
  if(known>0.){
    wake=texture2D(torScia,wq)*known;
    // White water stands a hand higher than the slick beside it.
    float e=.45*torRect.z;
    heave=(vec2(texture2D(torScia,wq+vec2(e,0.)).r,texture2D(torScia,wq+vec2(0.,e)).r)*known-wake.r)*.42;
  }
  // ---- the surface: standing waves held by the bed, chop on the current,
  // a breath of wind on the pools
  vec2 f=vec2(0.);float var=3.e-5;
  float a=.012+.13*steep+.1*wake.r,b=.016+.17*steep+.16*wake.r,k=.012+.15*steep+.12*wake.r;
  acquaWave(vec2(s,t*.7),9.142857,vec2(9.,2.),a,f,var);
  acquaWave(vec2(s,t*.7+3.),9.142857,vec2(-7.,3.),a,f,var);
  float stand=f.x; // the face the current runs up against
  // (Two crossing trains, never one of straight crests across the bed, both
  // carried by the current; whole turns in 64 s of tau. Slack water has none:
  // it would press them into fine straight lines across the bed.)
  float speed=length(vec2(dFdx(s),dFdy(s)))/max(1.e-5,length(vec2(dFdx(tau),dFdy(tau)))),brisk=smoothstep(.3,1.1,speed);
  // Where nothing stands in its way the water draws together and slides on in
  // smooth dark tongues, some metres long; it ripples where it has just broken.
  float seat=texture2D(fields,vec2(s*.046875,t*.075+.2)).g,slide=texture2D(fields,vec2(s*.03125+.4,t*.19+.1*wander.r)).b;
  float rough=mix(1.,smoothstep(.2,.62,wake.r+.55*steep*steep+1.5*(.55*slide+.45*seat-.52)),.9*(1.-pool));
  b*=brisk*(1.-.65*pool)*mix(.14,1.,rough);k*=brisk*(1.-.65*pool)*mix(.1,1.,rough);
  acquaWave(vec2(tau*.625-t*.19,t*.3125+tau*.25)*2.56,2.56,vec2(1280.,452.),b,f,var);
  acquaWave(vec2(tau*1.328125+t*.6,t*1.109-tau*.5)*.9014,.9014,vec2(2720.,-944.),k,f,var);
  vec2 slope=dir*f.x+side*f.y+heave;
  if(pool>.5){
    // Rings run out from where the strands strike, short ones die first.
    vec2 q=vec2(foot+.25,t);
    for(int i=0;i<4;i++){
      float k=float(i);vec2 o=q-vec2(.1*k*(2.-k),(k-1.6)*halfW*.42);
      float l=length(o),w=1.75-.3125*k+.09375*k*k,wave=6.2832*(l*(3.1-.62*k)-clock*w);
      slope+=(dir*o.x+side*o.y)/max(l,.05)*sin(wave+1.7*k+3.*wander.b)*(.2*exp(-l*1.1)+.075*exp(-l*.24));
    }
    var+=.004*exp(-foot*1.6);
  }
  // A small brook goes down in hops of a stride or two: glassy over the lip,
  // white right below it, dark and streaked before the next.
  float small=(1.-big)*steep,hop=fract(s*.40625+(wander.g-.5)*2.2+(texture2D(fields,vec2(t*.21,.61)).r-.5)*.9);
  float white_=smoothstep(0.,.05,hop)*exp(-hop*6.5),lip=smoothstep(.72,1.,hop)+(1.-smoothstep(0.,.07,hop));
  slope+=dir*small*(.12-.62*lip);
  vec3 wind=acquaWaves(P.xz,.1+.12*big,.0);
  slope+=wind.xy;var+=wind.z;
  if(rain>.01){
    float close=1.-smoothstep(18.,60.,range);
    slope+=rainRings(P.xz,rain)*close;var+=.003*rain;
  }
  float sig=sqrt(var);
  vec2 toward=normalize(v.xz+1.e-5);
  float graze=v.y*inversesqrt(max(1.e-4,1.-v.y*v.y)),lean=.8*var/(sig+graze);
  vec3 n=normalize(vec3(-slope.x+toward.x*lean,1.,-slope.y+toward.y*lean));
  float cosv=clamp(dot(v,n),.004,1.);
  float fresnel=.02+.98*pow(1.-cosv,5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5));
  vec3 Q=reflect(-v,n);Q.y=abs(Q.y)+.0004;Q=normalize(Q);
  vec3 mirror=acquaMirror(P,Q,2.*sig,grain);
  // ---- light, bed and the tea-brown water over it
  shadeLite=true;
  float sh=surfaceLight(P,vec3(0.,1.,0.));
  vec3 skyIn=ambientLight(vec3(0.,1.,0.),P),sunIn=keyLight*max(sun.y,0.)*sh;
  vec3 d=refract(-v,n,.752),ray=-refract(-sun,vec3(0.,1.,0.),.752);
  float path=max(depth,0.)/max(.25,-d.y);
  vec2 bp=P.xz+d.xz*path;
  // Cobbles, each with its own rock, round in the light, dark between them,
  // brown with algae where the water always covers them.
  vec4 st=texture2D(torCiottoli,bp*grit+lay);
  vec3 face=vec3(st.r*2.-1.,.3,st.g*2.-1.);face.y=sqrt(max(.04,1.-dot(face.xz,face.xz)));
  vec3 stones=mix(${ROCK[0]},${ROCK[1]},smoothstep(0.,.35,st.b));
  stones=mix(stones,${ROCK[2]},smoothstep(.55,.66,st.b));stones=mix(stones,${ROCK[3]},smoothstep(.84,.92,st.b));
  stones*=(.62+.76*cob.b)*mix(.7,1.,big);
  float cave=.26+.74*smoothstep(0.,.2,st.a);
  float moss=smoothstep(.52,.7,cob.a)*(1.-steep);
  stones=mix(stones,vec3(.085,.09,.035)*(.6+peb.g),moss*.6);
  float net=pow(1.-abs(texture2D(fields,bp*.9+dir*clock*.03).g-texture2D(fields,bp*1.13-side*clock*.017).b),16.);
  // Clear mountain water, tea from the bogs: it drinks blue first, then green,
  // and throws next to nothing back. Amber over a sunlit bar, black in a pool.
  vec3 tea=${TEA}*(1.+1.4*murk),soak=max(depth,0.)*tea;
  vec3 down=skyIn*cave*exp(-soak)+sunIn*exp(-soak/max(.6,ray.y))*max(dot(face,ray),0.)/max(.6,ray.y)*(.45+.55*cave)*mix(1.,.6+1.9*net,smoothstep(.03,.3,depth)*(1.-smoothstep(12.,45.,range)));
  vec3 lightIn=skyIn+sunIn;
  vec3 water=mix(${DEEP}*(1.+3.*murk)*lightIn,stones*down,exp(-tea*path));
  // ---- white water: thrown up where the bed drops, carried off in lace
  float run=tau-clock;
  float lace=texture2D(fields,vec2(run*.34375,t*.31)).b;
  float mesh=texture2D(fields,vec2(run*.4375+.37,t*.43+.2)).g;
  float fine=mix(.5,texture2D(fields,vec2(run*1.0625+.4,t*1.1)).a,smoothstep(.2,.7,speed));
  float drive=smoothstep(.01,.13,G+full*.03)*mix(.08,1.,ease);
  // It breaks below the rows of stones and on the standing waves; between
  // them the water slides in dark tongues. How much of it is white:
  float boil=max(wake.r*mix(.6,1.12,ease),drive*mix(.9,.62,big*known)*mix(1.,.03+1.2*white_,small))+.35*min(wake.r,drive)*(1.-.6*small)+.7*(seat-.5)*min(1.,wake.r+2.*drive)*(1.-small*(1.-.5*white_))+1.2*clamp(stand,-.14,.14)*drive+.06*full;
  boil*=mix(.34,1.08,rough);
  // (It draws smoothly down to a lip; the white comes below.)
  boil*=mix(.3,1.,smoothstep(.5,4.5,ahead));
  // Foam comes apart into a net of threads, so the net decides where.
  float web=1.-min(1.,abs(lace-mesh)*3.1),net2=.5*web+.3*lace+.2*fine,mean=.3*smoothstep(25.,130.,range);
  boil=mix(boil,(.98*exp(-foot*.8)+.12*exp(-foot*.25))*(.12+.88*land)*mix(1.,smoothstep(.1,.9,brink+.5*lace),level)+.22*(seat-.5),pool);
  // Streaks: what the current draws out is long and thin.
  float pull=texture2D(fields,vec2(run*.15625+.1*wander.a,t*1.7+.4*wander.r)).b;
  // (So too on the steep apron under a fall.)
  net2=mix(net2,.45*net2+.55*pull,max(small*(1.-white_),.8*(pool-level)));
  // (Its foam is thin: it fades out over the dark water, no hard rim.)
  float foam=smoothstep(.98-boil-mean,1.3+.34*small-boil+mean,net2);
  // Old foam drifts through the pools in thin lines.
  float line=texture2D(fields,vec2(run*.03125,t*.43+wander.g*2.)).b*.8+.2*lace;
  foam=max(foam,.17*smoothstep(.62,.84,line+.5*(wander.b-.5)+.12*(fine-.5))*(1.-steep)*smoothstep(.1,.4,depth)*(1.-smoothstep(40.,120.,range)));
  foam*=smoothstep(-.05,.06,depth);
  // Bubbles under the surface: milky tea between the white.
  vec3 airy=lightIn*mix(vec3(.075,.062,.034),vec3(.3,.3,.26),smoothstep(.35,1.05,boil));
  water=mix(water,airy,.7*smoothstep(.42,1.1,boil)*(.35+.65*net2)*smoothstep(0.,.2,depth));
  vec3 c=mix(water,mirror,fresnel*(1.-.8*foam));
  float open=1.-rainCloud;
  if(open>.02&&sh>.004){
    float g=acquaGlint(v,slope,var+4.e-4);
    float crest=texture2D(fields,vec2(run*2.125,t*2.3)).a;
    c+=keyLight*min(g,5.)*mix(.6,1.5*smoothstep(.5,.72,crest),1.-smoothstep(60.,160.,range))*mix(.35,1.,rough)*sh*open*(1.-foam);
  }
  // The foam is heaped: lit by its own relief, not flat like snow.
  float heap=lace-texture2D(fields,vec2(run*.34375,t*.31)+vec2(dot(sun.xz,dir),dot(sun.xz,side))*.022).b;
  vec3 fn=normalize(vec3(-slope.x*2.2,1.,-slope.y*2.2));
  vec3 key=mix(keyLight,vec3(dot(keyLight,vec3(.3,.59,.11))),.4);
  vec3 white=(skyIn*.95+key*(.1+.85*sat(dot(fn,sun)))*sh)*vec3(.8,.83,.84)*(.3+.6*net2)*clamp(1.-3.2*heap,.45,1.2);
  c=mix(c,white,foam*.94);
  // ---- the edge: wet cobbles come out of the water
  float dry=1.-smoothstep(-.05,.03,depth);
  if(dry>.001){
    vec3 bar=stones*.55*(skyIn*cave+keyLight*(.05+max(dot(face,sun),0.))*(.4+.6*cave)*sh);
    bar+=keyLight*sh*open*.1*pow(sat(dot(normalize(v+sun),normalize(face+vec3(0.,.4,0.)))),40.);
    c=mix(c,bar,dry);
  }
  // Leaves ride along the slack edges.
  vec4 leaf=acquaLeaves(P.xz,(.34*(1.-smoothstep(.05,.3,depth))+.03)*(1.-snowCover)*(1.-steep),range);
  c=mix(c,leaf.rgb*(skyIn+keyLight*(.1+max(sun.y,0.))*sh),leaf.a*(1.-foam));
  if(snowCover>.01){
    // Shelf ice along the banks and over the slack pools; snow on it.
    float shelf=smoothstep(.40,.47,1.-smoothstep(.05,mix(.3,.95,big),plan+.35*(cob.g-.5))*.8-.45*steep-.5*wake.r+.3*(wander.b-.5))*snowCover;
    vec3 day=skyIn+keyLight*(.1+max(sun.y,0.))*sh;
    vec3 ice=mix(vec3(.42,.5,.54),vec3(.82,.85,.9),smoothstep(.36,.56,peb.g*.4+cob.g*.6+.25*dry))*day;
    c=mix(c,ice,max(shelf,dry*snowCover));
  }
  gl_FragColor=vec4(aerial(c,P),mix(1.,.9,foam));
}
`

// ---- wake survey: every stone near the eye stamps its cushion, its two
// shoulder waves and the white eddy behind it into a map the water reads.
const SCIA=200
const wakeVertex=/*glsl*/`
attribute vec4 at;attribute vec3 run;
varying vec2 q;varying float k,tongue;
void main(){
  q=vec2(mix(-1.8,3.2+4.5*run.z,position.x),position.y*2.6);
  k=run.z;tongue=at.w;
  // A tongue through a gap (no stone) reaches farther down.
  if(tongue>.5)q=vec2(mix(0.,11.,position.x),position.y*3.6);
  vec2 p=at.xy+(run.xy*q.x+vec2(-run.y,run.x)*q.y)*at.z;
  gl_Position=vec4(p*2.,0.,1.);
}
`
const wakeFragment=/*glsl*/`
varying vec2 q;varying float k,tongue;
void main(){
  float r=length(q),back=max(q.x,0.);
  if(tongue>.5){
    // Glassy at first, then it breaks, then the white is torn apart.
    float w=.95+.17*back;
    gl_FragColor=vec4(smoothstep(.3,1.5,q.x)*exp(-max(0.,q.x-1.5)*.24)*exp(-q.y*q.y/(w*w))*k*smoothstep(11.,8.,q.x),0.,0.,1.);
    return;
  }
  float cushion=exp(-pow((r-1.1)/.2,2.))*smoothstep(.6,-.2,q.x)*.45;
  float shoulder=exp(-pow((abs(q.y)-1.02-.2*back)/(.22+.09*back),2.))*exp(-back*.42)*smoothstep(-.4,.3,q.x)*.85;
  float eddy=exp(-q.y*q.y/(.62+.1*back))*smoothstep(.2,1.1,q.x)*exp(-back*.42);
  gl_FragColor=vec4(max(max(cushion,shoulder),eddy)*k,0.,0.,1.);
}
`

// ---- where still water meets the drawn ground: x, z, level and the way
// inland, about every metre and a half within the surveyed corridor.
export function waterline(){
  const out=[],p=new T.Vector3()
  const put=(x,z,y,nx,nz)=>out.push([x,y,z,nx,nz])
  for(const l of real.lakes||[])for(const r of l.rings){
    const q=r.pts;let area=0
    for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];area+=a[0]*b[1]-b[0]*a[1]}
    const sign=(area>0?1:-1)*(r.hole?-1:1)
    for(let i=0;i<q.length;i++){
      const a=q[i],b=q[(i+1)%q.length],dx=b[0]-a[0],dz=b[1]-a[1],m=Math.hypot(dx,dz);if(m<.5)continue
      const nx=dz/m*sign,nz=-dx/m*sign
      for(let t=.7;t<m;t+=1.5){
        const x=a[0]+dx*t/m,z=a[1]+dz*t/m,o=otherRoad(x,z,-1e9,0,160)
        if(o.dist>150)continue
        roadPoint(o.d,0,0,p);const h=heading(o.d),rx=Math.cos(h),rz=Math.sin(h)
        // The ground as the hill mesh takes it, along the normal of the bank.
        const ground=k=>{const X=x+nx*k-p.x,Z=z+nz*k-p.z;return terrainHeight(o.d+X*rz-Z*rx,X*rx+Z*rz)}
        let k=-5;while(k<8&&ground(k)<l.level)k+=.8
        if(k>-5&&k<8)put(x+nx*k,z+nz*k,l.level,nx,nz)
      }
    }
  }
  if(real.water!=null){
    const q=new T.Vector3()
    for(let d=0;d<LENGTH;d+=2)for(let side=-1;side<2;side+=2){
      let last=1
      for(let l=8;l<168;l+=3){
        const h=realHeight(d,side*l)
        if(l>8&&(h<0)!==(last<0)){
          const t=l-3*h/(h-last),e=h<0?-side:side,a=heading(d);roadPoint(d,side*t,0,q)
          put(q.x,q.z,0,Math.cos(a)*e,Math.sin(a)*e)
        }
        last=h
      }
    }
  }
  return out
}

export class Torrente{
  constructor(u,shared,glsl,piano=false){this.passi=this.posa(u,shared,glsl);if(!piano)intera(this.passi)} // (in pieces: primo.js)
  *posa(u,shared,glsl){
    this.root=new T.Group();this.root.name='Torrente'
    // Mapped falls name the beds they stand on; one without a surveyed bed
    // gets a brook down the slope below it.
    const beds=(real.rivers||[]).filter(r=>r.pts?.length>2),named=new Map()
    const low=Math.min(1e9,...(real.lakes||[]).filter(l=>l.rings?.length&&l.level>20).map(l=>l.level))
    for(const f of real.falls||[]){
      let best=1600,bed=null
      for(const r of beds)for(const p of r.pts){const d=(p[0]-f.x)**2+(p[2]-f.z)**2;if(d<best){best=d;bed=r}}
      if(!bed&&!/Upper|Kaaterskill/.test(f.name||'')){bed=thread(f,real.id==='ny73'?low+1:-1e9);if(bed.pts.length>6)beds.push(bed)}
      if(bed)named.set(bed,f.name)
    }
    const sites=culvertSites()
    this.courses=[];for(const r of beds){yield;const s=settle(r);yield;this.courses.push(Object.assign(course(toPipes(ponds(s),sites)),{fall:named.get(r)}))}
    yield;this.falls=new Cascate(shared,this.courses,true);yield* this.falls.passi;this.root.add(this.falls.root);yield
    this.scia=new T.WebGLRenderTarget(1024,1024,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:false})
    this.scia.texture.name='Torrente • wakes'
    this.own={torScia:{value:this.scia.texture},torRect:{value:new T.Vector4()},torCiottoli:{value:yield* letto()}}
    yield
    this.water=new T.ShaderMaterial({name:'Torrente • water',uniforms:{...shared,...this.own},vertexShader:vertex,fragmentShader:common+skyFunctions+glsl+fragment})
    this.runs=[]
    for(const c of this.courses)for(const g of ribbons(c)){
      const m=new T.Mesh(g,this.water);m.name='Stream • '+c.name
      this.runs.push(m)
    }
    // Stones: sown once from the grade, drawn as scanned boulders near the eye.
    yield
    this.stones=this.sow()
    yield
    try{
      this.massi=new Massi(u)
      this.massi.root.name='Torrente • stones';this.massi.everywhere=true
      // (They stand round the eye, not round the car.)
      this.massi.onReady=()=>{for(const m of this.massi.meshes){m.layers.set(7);if(u.eyePos)m.material.uniforms.playerPos=u.eyePos}this.at.x=1e9}
      this.root.add(this.massi.root)
    }catch(e){console.warn('torrente',e)}
    this.at=new T.Vector3(1e9,0,0)
    const quad=new T.InstancedBufferGeometry()
    quad.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));quad.setIndex([0,1,2,0,2,3])
    this.stamp=new Float32Array(1200*4);this.run=new Float32Array(1200*3)
    quad.setAttribute('at',new T.InstancedBufferAttribute(this.stamp,4))
    quad.setAttribute('run',new T.InstancedBufferAttribute(this.run,3))
    this.quad=quad
    this.wakes=new T.Mesh(quad,new T.ShaderMaterial({name:'Torrente • wakes',vertexShader:wakeVertex,fragmentShader:wakeFragment,depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor}))
    this.wakes.frustumCulled=false
    this.wakeScene=new T.Scene();this.wakeScene.add(this.wakes)
    this.wakeCam=new T.Camera()
  }
  sow(){
    const out=[]
    this.courses.forEach((c,ri)=>{
      const big=c.half>4
      for(let i=1;i<c.n-1;i++){
        const pond=c.pond&&i>=c.pond[0]&&i<c.pond[1]
        // The falls of salto.js are swept clean down to their foot.
        if(c.skip?.some(([a,b])=>i>a&&i<b-1))continue
        const g=c.G[i],rough=smooth(.003,.08,g),wild=big?0:smooth(.07,.2,g),heap=c.heap!=null&&i>=c.heap&&c.L[i]-c.L[c.heap]<17?1:0
        const n=big?1.2+3.4*rough+2.2*hash(ri,i,1)*hash(ri,i,2):(1+3*rough+2.5*wild+3*heap)*Math.min(1,(c.L[i+1]-c.L[i])/3.8)
        for(let k=0;k<n;k++){
          if(k>n-1&&hash(ri,i,k+3)>n-k)break
          const h=hash(ri+.3,i,k*7+11),e=hash(ri+.7,i,k*5+17),w=hash(ri+.1,i,k*3+29)
          // Half of them line the banks, the rest sit in the current.
          const side=w<.5?-1:1,q=e<.55?side*(.82+.32*h):side*h*.85,t=q*(c.half+.3)*(1+heap*(.35+1.1*hash(ri,i,k*11+7)))
          const f=hash(ri,i+.5,k+31),r=(big?.22+1.15*f*f*f+.5*rough*f:.12+.42*f*f+.2*rough*f+.2*wild*f+heap*(.06+.26*f*f))*(Math.abs(q)>.8?1.1:1)
          const a=hash(ri,i+.2,k+41),x=c.p[i][0]+(c.p[i+1][0]-c.p[i][0])*a,z=c.p[i][2]+(c.p[i+1][2]-c.p[i][2])*a
          const dx=c.D[2*i],dz=c.D[2*i+1],px=x-dz*t,pz=z+dx*t
          if(pond&&Math.abs(t)<2.9)continue
          const level=c.p[i][1]+(c.p[i+1][1]-c.p[i][1])*a,y=heap?Math.max(level,drawn(px,pz)+.12*r):level
          if(otherRoad(px,pz,-1e9,0).dist<PAVE+1.2+r)continue
          out.push(px,y,pz,r,.25+.75*hash(ri,i+.8,k+53),dx,dz,Math.min(1,c.V[i]/2.6)*(Math.abs(q)<1?1:.3)*(pond?.1:1))
        }
      }
    })
    // The bar that holds a pool: boulders shoulder to shoulder, one gap.
    for(const c of this.courses)if(c.pond){
      const i=c.pond[1],[x,y,z]=c.p[i],dx=c.D[2*i],dz=c.D[2*i+1],m=c.shift(i),W=c.half*c.taper(i)+.9
      for(let t=-W,k=0;t<W;k++){
        const r=.3+.42*hash(i,k,93)**1.5,s=.35+.5*(hash(i,k,94)-.5),gap=t+r>-.5&&t<.55&&k>1,u=m+t+r
        if(gap)out.push(x+dx*.3-dz*u,y,z+dz*.3+dx*u,.5,-1,dx,dz,1)
        else out.push(x+dx*s-dz*u,y-.05,z+dz*s+dx*u,r,.75+.25*hash(i,k,95),dx,dz,.7)
        t+=gap?1.05:1.72*r
      }
    }
    // Rapids: where a river drops, its big stones lie in rows across the bed.
    // The water stands dammed and dark above a row, shoots through the gaps in
    // smooth tongues and breaks white below it, then runs clear to the next.
    this.courses.forEach((c,ri)=>{
      if(c.half<=4)return
      const W=c.half
      for(let s=6,k=0,i=1;s<c.L[c.n-1]-6;k++){
        while(i<c.n-2&&c.L[i]<s)i++
        const g=c.G[i],w=smooth(.007,.045,g);s+=(21-12.5*w)*(.7+.6*hash(ri,k,81))
        if(g<.0075||c.skip?.some(([a,b])=>i>=a&&i<=b))continue
        const bow=W*(.42*hash(ri,k,82)-.08),tilt=W*.7*(hash(ri,k,83)-.5),dx=c.D[2*i],dz=c.D[2*i+1],push=Math.min(1,c.V[i]/1.9)
        const at=(t,o)=>{const f=t/W,e=s+tilt*f-bow*(1-f*f)+o-c.L[i];return [c.p[i][0]+dx*e-dz*t,c.p[i][2]+dz*e+dx*t,c.p[i][1]-g*e]}
        for(let t=-W+hash(ri,k,84),m=0;t<W;m++){
          const h=hash(ri+k*.37,m,85),r=.24+(.3+1.15*w)*h*h+.22*hash(ri+k*.37,m,86),gap=(.3+2.1*hash(ri+k*.37,m,87)**2)*(1.7-.9*w)
          const [x,z,y]=at(t+r,(hash(ri+k*.37,m,88)-.5)*1.7),[X,Z,Y]=at(t+2*r+gap/2,.1)
          if(otherRoad(x,z,-1e9,0).dist>PAVE+1.2+r)out.push(x,y,z,r,.45+.55*hash(ri+k*.37,m,89),dx,dz,push)
          // The tongue through the gap: a stamp without a stone.
          if(t+2*r+gap/2<W)out.push(X,Y,Z,Math.max(.4,gap*.5+.2),-1,dx,dz,Math.min(1,.5+.7*w)*push)
          t+=2*r+gap
        }
      }
    })
    // Lake shores: cobbles and boulders in runs along the waterline, some of
    // them standing in the shallows.
    // (Along open water battigia.js finds them in the drawn ground instead.)
    const lines=this.shores=real.water!=null?[]:waterline()
    lines.forEach(([x,y,z,nx,nz],i)=>{
      const patch=.5+.5*Math.sin(x*.043+z*.031)*Math.cos(z*.052-x*.017),n=patch>.62?3:patch>.35?1.6:.45
      for(let k=0;k<n;k++){
        if(hash(i,k,61)>n-k)break
        const f=hash(i,k,67),r=.13+.75*f*f*f+.2*patch*f,o=(hash(i,k,71)-.62)*(1.6+r*1.5),a=(hash(i,k,73)-.5)*1.8
        const px=x+nx*o-nz*a,pz=z+nz*o+nx*a
        if(otherRoad(px,pz,-1e9,0).dist<PAVE+1.5+r)continue
        out.push(px,y+Math.max(0,o)*.28,pz,r,.3+.7*hash(i,k,79),nx,nz,0)
      }
    })
    for(const b of this.falls.blocks)out.push(b)
    // The pools under the falls boil like water behind one big stone.
    for(const p of this.falls.pools)if(p.D>.9)out.push(p.x-p.dx*p.half*.35,p.y,p.z-p.dz*p.half*.35,p.half*.8,0,p.dx,p.dz,1)
    return new Float32Array(out)
  }
  update(game,eye){
    this.falls.update(eye)
    const far=game.view?.sight||4000
    for(const m of this.runs){const s=m.geometry.boundingSphere;m.visible=Math.hypot(eye.x-s.center.x,eye.z-s.center.z)-s.radius<Math.min(1600,far)}
    if(Math.hypot(eye.x-this.at.x,eye.z-this.at.z)<12)return
    this.at.copy(eye)
    // Stones and their wakes round the eye.
    const R=240,near=[]
    for(const q of [this.stones,...this.shore||[]])for(let i=0;i<q.length;i+=8){const dx=q[i]-eye.x,dz=q[i+2]-eye.z,d=dx*dx+dz*dz;if(d<R*R&&q[i+3]*q[i+3]>d*3.2e-6)near.push([d,i,q])}
    near.sort((a,b)=>a[0]-b[0])
    if(this.massi?.ready){
      const it=this.item??=new Float32Array(24);this.massi.begin(R)
      for(const [d,i,q] of near.slice(0,1700)){
        const r=q[i+3],up=q[i+4]
        if(up<=0)continue
        it.fill(0);it[0]=r/.93;it[5]=r*up*1.6;it[10]=r/.93
        it[12]=q[i];it[13]=q[i+1]-.45*r*up*1.6-.04;it[14]=q[i+2];it[16]=it[17]=it[18]=.62
        this.massi.take(it,0,20,Math.sqrt(d))
      }
      this.massi.end();this.massi.select(0)
    }
    let n=0
    for(const [,i,q] of near){
      if(n===1200)break
      const k=q[i+7];if(k<.18)continue
      const x=(q[i]-eye.x)/SCIA,z=(q[i+2]-eye.z)/SCIA;if(Math.max(Math.abs(x),Math.abs(z))>.5)continue
      this.stamp.set([x,z,q[i+3]/SCIA,q[i+4]<0?1:0],n*4);this.run.set([q[i+5],q[i+6],k],n*3);n++
    }
    this.quad.instanceCount=n
    this.quad.attributes.at.needsUpdate=this.quad.attributes.run.needsUpdate=true
    this.own.torRect.value.set(eye.x,eye.z,1/SCIA,0)
    const r=game.r,back=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    r.setClearColor(0,1);r.setRenderTarget(this.scia);r.clear();r.render(this.wakeScene,this.wakeCam)
    r.setRenderTarget(back);r.setClearColor(color,alpha)
  }
}

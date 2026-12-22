// Crowns of the real roads (arbor.js stays with the fictional one). A tree is
// grown the way the eye reads it: leaf masses ("puffs", one per branch end)
// fill the crown, a skeleton reaches into each, and cards of real foliage
// (tools/foglie.mjs, leaves at true size) shingle every mass from the outside.
// Light: each vertex stores how much of the sphere it sees through its own
// crown (info.y = a) and where the opening lies (normal = direction). With
//   sun visibility = a + 3a(1-a) dot(normal, sun)       (exact for a half space)
// one crown lights and shades itself for any sun, at every LOD: near mesh,
// middle mesh and the impostor baked from them carry the same two numbers.
// Vertex layout as in arbor.js (sprigs.js finds its sockets):
//   bark  info = (slot*.1 | birch 1, visibility, shade, flex)
//   card  info = (2, visibility, shade, flex): 4 points root 0,0 tip .713, or 6
//   points 0,0 .54,.54 1,1 for a leader; root pair first.
import * as T from 'three'

const {sin,cos,sqrt,abs,min,max,PI,pow,exp,floor,round,hypot,atan2}=Math
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const len=a=>hypot(a[0],a[1],a[2])
const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const rot=(v,k,a)=>{const c=cos(a),s=sin(a),x=cross(k,v),d=dot(k,v)*(1-c);return [v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]}
const UP=[0,1,0]
const jit=(R,k)=>[(R()-.5)*2*k,(R()-.5)*2*k,(R()-.5)*2*k]

// Base heights, bole radius and top match arbor.js / vegetation.js (scatter.js
// scales by height, the shader thins the bole about its axis).
export const kinds=[
  // red oak, beech: stout bole, wide crooked limbs, broad rounded crown
  {height:17.37,broad:true,r0:.36,bole:3.9,top:12.6,centre:[0,10.5,0],radii:[7.2,6.5,7.2],puffs:46,puff:[1.35,2.05],flat:.66,droop:.35,row:0,crook:.3,dense:1},
  // sugar, red maple: clear bole, ascending limbs, full oval crown in layers
  {height:17.39,broad:true,r0:.3,bole:4.1,top:13.8,centre:[0,10.8,0],radii:[6.3,6.5,6.3],puffs:50,puff:[1.2,1.9],flat:.6,droop:.42,row:1,crook:.16,dense:1.15},
  // paper birch, aspen: slender leader to the top, narrow airy crown
  {height:20.26,broad:true,r0:.17,bole:5.2,top:19.4,centre:[0,11.7,0],radii:[3.9,8.1,3.9],puffs:46,puff:[.85,1.35],flat:.8,droop:.62,row:2,crook:.16,dense:.8,airy:true},
  // eastern hemlock: broad soft cone, nodding leader, drooping flat sprays
  {height:20.5,r0:.3,base:4.9,first:2.1,whorl:.5,per:3.2,exp:.85,row:3,nod:true,sag:.3,dense:.5},
  // balsam fir, red spruce: narrow spire in tiers, tips turned up
  {height:14.92,r0:.19,base:1.93,first:.35,whorl:.33,per:5,exp:1.12,row:4,sag:.12,dense:1.1}
]
// White pine is grown from the hemlock's limbs: the crown moves up the bole,
// limbs level out and carry their plumes in open, uneven tiers, widest in the
// lower third, and a few of them reach far out of the outline.
// Keep in step with pineForm in fogliame.js.
export function pineForm(x,y,z,stem=false){
  if(stem)return [x,y,z]
  const H=20.5,t=clamp((y-2.1)/18.4),arm=hypot(x,z),az=atan2(z,x)
  const f=min(2.3,max(.5,(3.1+1.25*smooth(0,.28,t)-3.8*pow(t,1.55))/(4.9*pow(max(.02,1-t),.85))))*(1+.3*sin(az*2+floor(t*7)*2.1)+.18*sin(az*3+floor(t*7)*1.3))
  return [x*f,H*.36+y*.64+.7*smooth(.75,1,t)+arm*(.1+.16*sin(az*5+floor(t*9)*2.4)**2)*(1-t*.6),z*f]
}
// Four habits from one fir, so that no two neighbours are the same spire: slim
// balsam fir, broad uneven spruce, spruce with hanging boughs, a gappy veteran
// that leans to its light. v 0..3; width at the foot, unevenness, droop, bias.
// Keep in step with firForm in fogliame.js.
export const habits=[[1,.1,-.03,.08],[1.2,.2,.05,.15],[1.32,.15,.3,.08],[1.1,.32,.13,.28]]
export function firForm(x,y,z,v){
  const [wide,rough,droop,bias]=habits[v],t=clamp(y/14.92),arm=hypot(x,z),c=arm>1e-4?x/arm:1,s=arm>1e-4?z/arm:0
  const a=y*2.3+v*2.1,b=y*5.3+v*4.7,w=v*1.9
  const f=max(.3,mix(wide,1,t)*(1+rough*(.6*(sin(a)*c+cos(a)*s)+.4*(sin(b)*(c*c-s*s)-cos(b)*2*s*c))+bias*(c*cos(w)+s*sin(w))))
  return [x*f,y>.3?max(.12,y-droop*arm*arm*f*(1-.75*t)):y,z*f]
}
const coneR=(k,y)=>k.base*pow(clamp(1-(y-k.first)/(k.height-k.first)),k.exp)

// ---------------------------------------------------------------- light
// Foliage density on a grid, marched along 14 directions: mean visibility and
// first moment of the opening.
const dirs=[];for(let i=0;i<14;i++){const z=1-2*(i+.5)/14,a=i*2.39996,r=sqrt(1-z*z);dirs.push([r*cos(a),z,r*sin(a)])}
function lightField(density,lo,hi,n=34){
  const s=[(hi[0]-lo[0])/n,(hi[1]-lo[1])/n,(hi[2]-lo[2])/n],g=new Float32Array(n*n*n)
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++)g[(k*n+j)*n+i]=density([lo[0]+(i+.5)*s[0],lo[1]+(j+.5)*s[1],lo[2]+(k+.5)*s[2]])
  return p=>{
    let a=0,b=[0,0,0]
    for(const d of dirs){
      let od=0
      for(let t=.18,h=.3;t<9;t+=h,h*=1.22){
        const i=floor((p[0]+d[0]*(t+h*.5)-lo[0])/s[0]),j=floor((p[1]+d[1]*(t+h*.5)-lo[1])/s[1]),k=floor((p[2]+d[2]*(t+h*.5)-lo[2])/s[2])
        if(i<0||j<0||k<0||i>=n||j>=n||k>=n)continue
        od+=g[(k*n+j)*n+i]*h
      }
      const v=exp(-od);a+=v;b=add(b,d,v)
    }
    return {a:a/14,b:len(b)>1e-3?norm(b):UP}
  }
}

// ---------------------------------------------------------------- wood
function curve(p0,p1,out,R,crook,segs){
  // leaves along `out`, arrives rising a little; crooked, never kinked
  const L=len(sub(p1,p0)),c1=add(p0,out,L*.42),c2=add(p1,[0,-1,0],L*.16),pts=[p0]
  let off=[0,0,0]
  for(let i=1;i<=segs;i++){
    const t=i/segs,a=lerp(p0,c1,t),b=lerp(c1,c2,t),c=lerp(c2,p1,t)
    off=add(off,jit(R,crook*L/segs*.35))
    pts.push(add(lerp(lerp(a,b,t),lerp(b,c,t),t),off,sin(t*PI)))
  }
  return pts
}
function builder(){
  const pos=[],nor=[],uv=[],info=[],idx=[],lato=[],asse=[]
  return {pos,info,idx,
    // sprays also carry their offset from the socket and their face (turned)
    v(p,n,u,v,i,l,d){pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);uv.push(u,v);info.push(i[0],i[1],i[2],i[3]);lato.push(l?l[0]:0,l?l[1]:0,l?l[2]:0);asse.push(d?d[0]:0,d?d[1]:0,d?d[2]:0);return pos.length/3-1},
    geometry(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('info',new T.Float32BufferAttribute(info,4))
      g.setAttribute('lato',new T.Float32BufferAttribute(lato,3));g.setAttribute('asse',new T.Float32BufferAttribute(asse,3))
      g.setIndex(pos.length/3<65536?new T.BufferAttribute(new Uint16Array(idx),1):new T.BufferAttribute(new Uint32Array(idx),1))
      g.computeBoundingSphere()
      return g
    }}
}
// Tapered tube; order 0 carries the root flare. Bark lies ~.8 m per repeat.
function tube(out,b,sides,code,k,light,shade,step=1){
  const n=b.pts.length,ids=[]
  for(let i=0;i<n;i+=step)ids.push(i)
  if(ids.at(-1)!==n-1){if(ids.length>2&&n-1-ids.at(-1)<step*.5)ids[ids.length-1]=n-1;else ids.push(n-1)}
  let nm=null,arc=0
  const nU=max(1,round(2*PI*b.rad[0]/.8)),ring=sides+1,start=out.pos.length/3
  ids.forEach((j,q)=>{
    const a=b.pts[max(0,j-1)],c=b.pts[min(n-1,j+1)],d=norm(sub(c,a)),p=b.pts[j],r=b.rad[j]
    nm=nm?norm(sub(nm,d.map(x=>x*dot(nm,d)))):norm(cross(d,abs(d[1])<.9?UP:[1,0,0]))
    const bi=cross(d,nm)
    if(q){const o=ids[q-1];arc+=len(sub(p,b.pts[o]))*nU/(2*PI*max(.008,(r+b.rad[o])*.5))}
    const y=p[1],base=b.order===0,flare=base?1+.5*exp(-max(0,y)/.2)+(y<0?.25:0):1,lobes=base?(k.broad?.3*exp(-max(0,y)/.25):.18*exp(-max(0,y)/.2)):0
    const L=light?light(p):{a:.6},ao=b.root?.8:base&&y<1?.78+.22*smooth(-.3,1,y):clamp(.3+1.25*L.a,.3,1)
    for(let s=0;s<=sides;s++){
      const t=s/sides*2*PI,dir=add(nm.map(x=>x*cos(t)),bi,sin(t)),lobe=1+lobes*pow(.5+.5*cos(t*(k.broad?5:4)+k.row),3)
      const nn=flare>1.05?norm(add(dir,UP,.35*(flare-1))):dir
      out.v(add(p,dir,r*flare*lobe),nn,s/sides*nU,arc,[code,ao,shade,base?0:b.flex[j]])
    }
  })
  for(let i=1;i<ids.length;i++)for(let s=0;s<sides;s++){const a=start+(i-1)*ring+s,c=start+i*ring+s;out.idx.push(a,c,a+1,a+1,c,c+1)}
}
// ---------------------------------------------------------------- foliage
// cell (row,col) of the 8 x 5 atlas; [u0,v0,du,dv] of the part used.
const W8=1/8,H5=1/5
// A spray seen edge-on squashes its leaves into brush strokes. In the wood the
// leaves of a twig face every way, so there each spray swings about its socket
// toward the eye until it stands at most ~50 deg oblique. One that comes round
// to its other face sheds its leaves first: nothing flips in sight.
// o: offset from the socket, f: face of the spray, v: to the eye, k: how much
// (0 near the eye). Returns [offset, leaves left 0..1]. Keep in step with
// turnedGLSL in fogliame.js.
export function turned(o,f,v,k=1){
  let c=dot(f,v);if(c<0){f=f.map(x=>-x);c=-c}
  const t=Math.acos(min(1,c)),r=t<.45?t:.45+(t-.45)*.4,a=(t-r)*k,ax=cross(f,v),L=len(ax);if(a<1e-3||L<1e-3)return [o,1]
  const n=ax.map(x=>x/L),q=cross(n,o),d=dot(n,o)*(1-cos(a))
  return [o.map((x,i)=>x*cos(a)+q[i]*sin(a)+n[i]*d),1-k*smooth(1.26,1.5,t)]
}
// A flat needle bough seen from the side is a line, and a tier of them plates on
// a pole. It dips its upper side toward the eye, as its hanging shoots would
// show; always the upper side, so there is nothing to flip.
export function dipped(o,f,v,k=1){
  if(f[1]<0)f=f.map(x=>-x)
  const t=Math.acos(max(-1,min(1,dot(f,v)))),a=.66*smooth(.45,1.3,t)*(1-smooth(1.9,2.6,t))*k,ax=cross(f,v),L=len(ax);if(a<1e-3||L<1e-3)return o
  const n=ax.map(x=>x/L),q=cross(n,o),d=dot(n,o)*(1-cos(a))
  return o.map((x,i)=>x*cos(a)+q[i]*sin(a)+n[i]*d)
}
// A card from p along d. wide/long in metres, face the side that looks out.
// base, tip: width at the socket and at the far end; sag bends the leader.
function card(out,c,light,R){
  const d=c.d,L=c.long,w=c.wide??L
  let across=norm(cross(d,c.face));if(!isFinite(across[0])||len(cross(d,c.face))<1e-3)across=norm(cross(d,abs(d[1])<.9?UP:[1,0,0]))
  const face=cross(across,d),flip=c.flip??R()<.5
  const [row,col,u0=0,v0=0,du=1,dv=1]=c.cell
  const leader=c.leader,rows=leader?[[0,0,0],[.5,.06,.54],[1,.24,1]]:[[0,0,0],[1,.2,.713]]
  const shade=c.shade??(.9+.2*R()),n=rows.length*2,s=out.pos.length/3
  for(const [t,bow,wt] of rows){
    const m=add(add(c.p,d,L*t),add([0,-1,0],face,-.35),L*bow*(c.sag??.3))
    const taper=t===0?c.base??.8:t===1?c.tip??1:1,hw=w*.5*taper,q=light(m)
    // near the socket the spray sits inside its mass
    const a=q.a*(c.dim??1)*(t===0?c.root??.8:1)
    for(const sd of [-1,1]){
      const p=add(m,across,sd*hw),nn=norm(add(q.b,face,c.round??.25))
      const f=(flip?-sd:sd)*taper
      const x=u0+du*(.5+f*.496),y=v0+dv*(.004+.992*t)
      out.v(p,nn,(col+x)*W8,1-(row+1)*H5+y*H5,[c.kind??2,a,shade,wt],sub(p,c.p),face)
    }
  }
  out.idx.push(s,s+1,s+2,s+2,s+1,s+3)
  if(n===6)out.idx.push(s+2,s+3,s+4,s+4,s+3,s+5)
}

// The birch's seed was picked for a crown without a hole right through it.
const seeds=[5501,5501,5506]
function broad(slot,seed=seeds[slot]){
  const k=kinds[slot],R=random(seed+slot*7919),hero=builder(),mid=builder(),code=slot===2?1:slot*.1
  // Leaf masses on the envelope, larger low on the sides, small at the top;
  // a few are missing and none sits exactly on the ellipsoid: sky gaps and an
  // uneven outline.
  const puffs=[]
  const lump=d=>1+.17*sin(d[0]*4.1+1.3+slot)*sin(d[2]*3.7+slot*2)+.12*sin(d[1]*6.1+d[0]*2.3)
  for(let i=0;i<k.puffs;i++){
    const z=1-1.82*(i+.5)/k.puffs,a=i*2.39996+R()*.7,r=sqrt(max(0,1-z*z)),d=[r*cos(a),z,r*sin(a)]
    if(R()<.1)continue
    const size=mix(k.puff[1],k.puff[0],smooth(-.1,1,z))*(.82+.36*R()),e=lump(d)*(.97-.12*R())
    // birch and aspen are widest low down and run out into a thin top
    const taper=k.airy?1.04-.36*smooth(-.1,1,z):1
    const c=k.centre.map((x,j)=>x+d[j]*(k.radii[j]*e*(j===1?1:taper)-size*(j===1?k.flat:1)*.72))
    // The lower edge is ragged: here a limb hangs, there it was shaded out. At
    // one height the masses make a mushroom of every tree that stands alone.
    const low=smooth(.3,.75,-z)*(k.airy?.5:1)
    if(low>0){const u=R();if(!k.airy&&u<.16*low)continue;c[1]+=(u<.55?k.airy?-4.2:-1.7:1.5)*low*(.35+.65*R());if(u<.55)for(const j of [0,2])c[j]*=1-.22*low*R()}
    if(c[1]<k.bole+.25)c[1]=k.bole+.25+.9*R()
    puffs.push({c,r:size*(1-.18*low*R()),d})
  }
  // the inside: fewer, open masses that close the view through the crown
  for(let i=0,n=round(k.puffs*(k.airy?.42:.26));i<n;i++){
    const z=1-1.7*(i+.5)/n,a=i*2.39996+1,r=sqrt(1-z*z),d=[r*cos(a),z,r*sin(a)],e=.3+.2*R()
    puffs.push({c:k.centre.map((x,j)=>x+d[j]*k.radii[j]*e),r:k.puff[1]*.95,d,inner:true})
  }
  if(k.airy){
    // the thin top runs out in one line, no tuft on a bare stem
    for(const [low,r] of [[0,.75],[.7,1.1],[1.6,1.4],[2.7,1.6]]){const a=R()*6.28,o=low*.22;puffs.push({c:[cos(a)*o,k.top-.1-low,sin(a)*o],r,d:norm([cos(a)*.4,1,sin(a)*.4])})}
    // a few leafy boughs below the crown, close to the stem
    for(let i=0;i<4;i++){const a=i*1.9+R(),y=k.bole+.5+i*.55,r=.8+.7*R();puffs.push({c:[cos(a)*r,y,sin(a)*r],r:.62+.2*R(),d:norm([cos(a),-.3,sin(a)])})}
  }
  // No group of masses hangs apart: below the crown of a birch it looked like a
  // second small tree tied to the pole. It moves up to its nearest neighbour.
  for(let round=0;round<8;round++){
    const gap=(a,b)=>hypot(a.c[0]-b.c[0],(a.c[1]-b.c[1])/k.flat,a.c[2]-b.c[2])-(a.r+b.r)*.95,group=new Map(),near=[]
    const walk=(q,g)=>{const l=[q];while(l.length){const a=l.pop();if(group.has(a))continue;group.set(a,g);for(const b of puffs)if(!group.has(b)&&gap(a,b)<=1e-6)l.push(b)}}
    puffs.forEach((q,i)=>group.has(q)||walk(q,i))
    const size=new Map();for(const g of group.values())size.set(g,(size.get(g)??0)+1)
    if(size.size<2)break
    const main=[...size].sort((a,b)=>b[1]-a[1])[0][0]
    for(const [g] of size){if(g===main)continue
      let best=null,least=1e9;for(const a of puffs)if(group.get(a)===g)for(const b of puffs)if(group.get(b)===main){const e=gap(a,b);if(e<least){least=e;best=[a,b]}}
      const v=sub(best[1].c,best[0].c),L=hypot(v[0],v[1]/k.flat,v[2]),m=(least+.02)/L;for(const a of puffs)if(group.get(a)===g)a.c=add(a.c,v,m)}
  }
  const density=p=>{
    let s=0
    for(const q of puffs){const x=(p[0]-q.c[0])/q.r,y=(p[1]-q.c[1])/(q.r*k.flat),z=(p[2]-q.c[2])/q.r,e=x*x+y*y+z*z;if(e<1.3)s+=(1-smooth(.75,1.3,e))*(q.inner?.6:1)}
    return min(1.4,s)*.62*k.dense
  }
  const m=max(k.radii[0],k.radii[2])+1.6,light=lightField(density,[-m,k.bole-1.5,-m],[m,k.height+1,m])
  // --- skeleton: trunk, then every mass joins the nearest wood that can
  // reach it upward; the girth follows the masses carried (pipe model).
  // (the tip ends inside the topmost mass, not as a bare spike above it)
  const peak=min(k.top,max(...puffs.map(q=>q.c[1]))+.35),nodes=[],n0=round((peak+.75)/.6),trunk=[]
  let sway=[0,0,0]
  for(let i=0;i<=n0;i++){
    const y=-.75+(peak+.75)*i/n0,t=clamp((y-k.bole)/(peak-k.bole))
    if(y>k.bole)sway=add(sway,[(R()-.5)*k.crook*.5,0,(R()-.5)*k.crook*.5])
    nodes.push({p:[sway[0],y,sway[2]],up:i-1,load:0,t,trunk:true,d:UP});trunk.push(i)
  }
  const order=puffs.map((q,i)=>({q,i,e:hypot(q.c[0],q.c[2])+.25*abs(q.c[1]-k.bole-2)})).sort((a,b)=>a.e-b.e)
  const branches=[]
  for(const {q} of order){
    let best=-1,cost=1e9
    nodes.forEach((n,i)=>{
      if(n.p[1]<k.bole-.3)return
      const v=sub(q.c,n.p),L=len(v);if(L<.35)return
      const rise=v[1]/L,want=k.airy?.45:.35
      const e=L*(1+1.5*max(0,want-rise)**1.3)+(n.trunk?0:.35)+(n.trunk&&n.t>.8?1.2:0)
      if(e<cost){cost=e;best=i}
    })
    const n=nodes[best],v=norm(sub(q.c,n.p)),L=len(sub(q.c,n.p)),segs=max(3,round(L/.55))
    const out=norm(add(add(v,n.d,.55),n.trunk?[v[0],.12,v[2]]:UP,.3)),pts=curve(n.p,q.c,out,R,k.crook,segs),ids=[best]
    for(let i=1;i<pts.length;i++){nodes.push({p:pts[i],up:ids.at(-1),load:0,d:norm(sub(pts[i],pts[i-1]))});ids.push(nodes.length-1)}
    q.end=ids.at(-1);branches.push({ids,main:n.trunk})
    for(let j=ids.at(-1);j>=0;j=nodes[j].up)nodes[j].load+=q.r*q.r
  }
  const total=nodes[0].load,rad=n=>max(.011,k.r0*(k.airy?.62:.8)*pow(n.load/total,.52))
  const boleR=trunk.map(i=>{const n=nodes[i];return n.p[1]<k.bole?k.r0*(1-.18*clamp(n.p[1]/k.bole)):max(.014,k.r0*(k.airy?.9:.82)*pow(max(.004,n.load/total),k.airy?.6:.46))})
  tube(hero,{pts:trunk.map(i=>nodes[i].p),rad:boleR,flex:trunk.map(()=>0),order:0},15,code,k,light,1)
  tube(mid,{pts:trunk.map(i=>nodes[i].p),rad:boleR,flex:trunk.map(()=>0),order:0},7,code,k,light,1,3)
  // (own dice for what came later, so every crown keeps the shape it had)
  const dice=random(seed^0x51ab),forks=new Set(branches.map(b=>b.ids[0]))
  for(const b of branches){
    const pts=b.ids.map(i=>nodes[i].p),rs=b.ids.map((i,j)=>j?rad(nodes[i]):min(rad(nodes[b.ids[1]])*1.12,rad(nodes[i])*1.1))
    // Between two forks the wood carries the same load, so a limb without a fork
    // was a pipe with a sawn end: it tapers on its way, most on the last stretch.
    const end=pts.length-1
    for(let j=1,a=0;j<=end;j++){
      if(j<end&&nodes[b.ids[j+1]].load===nodes[b.ids[j]].load)continue
      const by=j===end&&!forks.has(b.ids[end])?.62:.2
      for(let i=a+1;i<=j;i++)rs[i]=min(rs[i-1],max(.009,rs[i]*(1-by*(i-a)/(j-a))))
      a=j
    }
    const flex=pts.map((p,j)=>.1+.35*j/pts.length),o={pts,rad:rs,flex,order:1},sh=.88+.2*R()
    // The long bare limbs fork: side twigs, the first ones close to the bole.
    if(b.main&&rs[0]>.045)for(let i=0,n=4;i<n;i++){
      const at=(.14+.17*i+.08*dice())*end,j=min(end-1,floor(at)),p=lerp(pts[j],pts[j+1],at-j),d=norm(sub(pts[j+1],pts[j]))
      const side=norm(cross(d,UP)).map(x=>x*(i%2?1:-1)),l=(.6+.7*dice())*(1.1-.12*i),q=add(p,norm(add(add(d.map(x=>x*.7),side,.55+.3*dice()),UP,.25+.5*dice())),l)
      const r=min(.021,rs[j]*.42),w=curve(p,q,norm(add(side,d,.5)),dice,.35,4)
      tube(hero,{pts:w,rad:[r,r*.8,r*.6,r*.42,r*.2],flex:[.15,.25,.35,.5,.6],order:3},3,code,k,light,.92)
    }
    tube(hero,o,rs[0]>.07?8:rs[0]>.035?6:4,code,k,light,sh)
    // (the limbs of a birch are thin: with the maple's limit its crown at 60 m
    // hung on a bare pole, and leafless it was a pole in a puff of smoke)
    if(rs[0]>(k.airy?.0145:.03))tube(mid,k.airy?{...o,rad:rs.map(r=>max(r,.017))}:o,rs[0]>.07?4:3,code,k,light,sh,2)
  }
  // --- twigs and sprays
  for(const q of puffs){
    const end=nodes[q.end],F=k.flat
    const on=(d,e)=>[q.c[0]+d[0]*q.r*e,q.c[1]+d[1]*q.r*F*e,q.c[2]+d[2]*q.r*e]
    const nt=q.inner?2:round(5+2*q.r)
    for(let i=0;i<nt;i++){
      const z=.8-1.25*(i+.5)/nt,a=i*2.39996+R()*2,r=sqrt(1-z*z),d=[r*cos(a),z,r*sin(a)]
      const back=nodes[R()<.4&&end.up>=0?end.up:q.end],tip=on(d,.78),pts=curve(back.p,tip,norm(add(d,UP,.3)),R,.2,3)
      tube(hero,{pts,rad:[.013,.01,.007,.004],flex:[.4,.55,.7,.8],order:3},3,code,k,light,.95)
    }
    // inner boughs: whole branches seen through the outer shell
    for(let i=0,n=q.inner?3:2;i<n;i++){
      const a=i/n*PI+R(),d=norm([cos(a),.15+.4*R(),sin(a)]),l=min(2.5,q.r*1.45)
      const c={p:add(q.c,d,-l*.5),d,long:l,face:norm(add([-d[2],.5,d[0]],jit(R,.4))),cell:[k.row,2+(R()<.5?0:1)],dim:.72,sag:.12,shade:.9+.15*R()}
      card(hero,c,light,R)
    }
    // shell: sprays hang over the mass like shingles, each rooted under its
    // upper neighbour, tips out and down
    const ns=q.inner?6:round(12.5*q.r*q.r*(k.airy?1.2:1)+6)
    for(let i=0;i<ns;i++){
      const z=1-1.62*(i+.5)/ns,a=i*2.39996+R()*.9,r=sqrt(max(0,1-z*z)),d=[r*cos(a),z,r*sin(a)]
      const flatOut=norm([d[0]+q.d[0]*.4+(R()-.5)*.5,0,d[2]+q.d[2]*.4+(R()-.5)*.5])
      const down=norm(add([0,-1,0],d,d[1]*.8))
      const ax=norm(add(add(add(flatOut.map(x=>x*.8),down,k.droop*(1.15-abs(z))),d,.35),jit(R,.42)))
      const l=(k.airy?.8:.92)*(.78+.4*R()),tip=on(d,1.02+.12*R()),p=add(tip,ax,-l*.78)
      const c={p,d:ax,long:l,wide:l*(.92+.16*R()),face:norm(add(add(d,UP,.4),jit(R,.6))),cell:[k.row,R()<.5?0:1],sag:.2+.35*R(),leader:i%2===1&&l>.72}
      card(hero,c,light,R)
    }
    // middle distance: the same mass in a few whole boughs, same outline
    const nm=q.inner?3:q.r>1.5?13:11
    for(let i=0;i<nm;i++){
      const z=nm<3?.2:.92-1.5*(i+.5)/nm,a=i*2.39996+R()*.6,r=sqrt(1-z*z),d=[r*cos(a),z,r*sin(a)]
      const down=norm(add([0,-1,0],d,d[1]*.8)),flatOut=norm([d[0]+.01,0,d[2]])
      const ax=norm(add(add(flatOut.map(x=>x*.75),down,k.droop*(1.1-abs(z))),d,.2)),l=min(2.4,q.r*1.16*(.85+.35*R()))
      const p=add(on(d,q.inner?.6:1.04),ax,-l*.66)
      card(mid,{p,d:ax,long:l,wide:l*1.02,face:norm(add(add(d,UP,.18),jit(R,.5))),cell:[k.row,R()<.5?2:3],kind:1.8,sag:.14,shade:.95+.1*R(),round:.12},light,R)
    }
  }
  roots(hero,k,code,R)
  return {hero,mid,k,puffs}
}
function roots(out,k,code,R){
  const n=k.broad?5:4
  for(let i=0;i<n;i++){
    const a=i/n*6.283+R()*.7,d=norm([cos(a),-.42-.2*R(),sin(a)]),L=.7+R()*.6,p=[cos(a)*k.r0*.45,.16,sin(a)*k.r0*.45]
    tube(out,{pts:[0,1,2,3].map(j=>add(p,d,L*j/3)),rad:[.36,.27,.17,.06].map(x=>x*k.r0),flex:[0,0,0,0],order:1,root:true},7,code,k,null,1)
  }
}

// Fir, spruce, hemlock: whorls of flat boughs. The bough is a frond seen from
// above (cell 0) with drooping side views (cell 1, four strips) hanging in its
// vertical plane, so tiers keep their needles from every side.
function conifer(slot){
  const k=kinds[slot],R=random(6607+slot*7919),hero=builder(),near=hero,mid=builder(),H=k.height,code=slot*.1
  const boughs=[],nod=k.nod
  const n0=round((H+.6)/.6),pts=[],rs=[]
  for(let i=0;i<=n0;i++){
    const t=i/n0,y=-.6+(H+.6)*t
    pts.push([nod?pow(max(0,(y-H+2.2)/2.2),2)*.6:0,y-(nod?pow(max(0,(y-H+2)/2),2)*.35:0),0]);rs.push(k.r0*pow(1-t,.9)+.011)
  }
  const stem=y=>{const f=clamp((y+.6)/(H+.6))*n0,i=min(n0-1,floor(f));return lerp(pts[i],pts[i+1],f-i)}
  let az=R()*6
  for(let y=k.first;y<H-.25;y+=k.whorl*(.82+.36*R())){
    const top=(y-k.first)/(H-k.first),n=max(2,round(k.per*(nod?1:1-.25*top)+(R()-.5)*(nod?1.4:.8)))
    for(let j=0;j<n;j++){
      az+=nod?2.4+R()*.8:6.283/n+(R()-.5)*.4
      // uneven tiers: some boughs short, one now and then long
      const L=coneR(k,y)*(R()<.12?1.18:.78+.3*R())+.14
      const pitch=nod?mix(-.05,.55,pow(top,2)):mix(-.34,.62,pow(top,1.25))+(R()-.5)*.14
      const d=norm([cos(az),pitch,sin(az)]),p0=stem(y),segs=max(2,round(L/.45)),q=[p0]
      for(let i=1;i<=segs;i++){
        const t=i/segs
        // hemlock arches over and hangs; fir dips, then lifts its tip
        // (never into the litter: low boughs flatten out above it)
        const drop=nod?-min(k.sag*L,p0[1]-.7)*pow(t,2.1):-k.sag*L*sin(t*PI)*(1-top)
        q.push([p0[0]+d[0]*L*t,max(.3,p0[1]+d[1]*L*t+drop),p0[2]+d[2]*L*t])
      }
      // dead boughs of the lowest whorls are broken off short
      const dead=!nod&&(top<.13&&R()<.5||top<.03);if(dead){const cut=.3+.3*R();for(const p of q)for(let c=0;c<3;c++)p[c]=p0[c]+(p[c]-p0[c])*cut}
      boughs.push({q,L:dead?len(sub(q[segs],p0)):L,y,top,az,dead})
    }
  }
  const R1=y=>coneR(k,y)+.12
  const density=p=>{
    const r=hypot(p[0],p[2]),e=r/max(.12,R1(p[1]));if(p[1]<k.first-.4||p[1]>H+.2||e>1.05)return 0
    // needles sit in the outer half of the cone, in tiers
    return k.dense*(.4+.9*smooth(.2,.75,e))*(1-smooth(.92,1.05,e))*(.75+.25*sin(p[1]*6.283/(k.whorl*2.4)))
  }
  const m=k.base+.6,light=lightField(density,[-m,-.5,-m],[m,H+.5,m],36)
  const at=(b,t)=>{const f=clamp(t)*(b.q.length-1),i=min(b.q.length-2,floor(f));return {p:lerp(b.q[i],b.q[i+1],f-i),d:norm(sub(b.q[i+1],b.q[i]))}}
  tube(hero,{pts,rad:rs,flex:pts.map(()=>0),order:0},14,code,k,light,1)
  tube(mid,{pts,rad:rs,flex:pts.map(()=>0),order:0},6,code,k,light,1,4)
  const frond=(p,d,l,o={})=>{
    const up=norm(add(add(UP,d,-dot(d,UP)),jit(R,o.roll??.22))),hero=o.to??near
    // (cell 0 a spray, 3 a whole limb; the empty sides of the cell stay out)
    card(hero,{p,d,long:l,wide:l*.72*(o.w??1)*(.9+.2*R()),face:up,cell:[k.row,o.limb?3:0,.14,0,.72,1],base:.75,root:.42,sag:o.sag??(nod?.42:.12),leader:l>.66&&(o.lead??false),dim:o.dim,round:.45},light,R)
    // the hanging side of the same bough, a strip a quarter cell high
    const side=norm(cross(d,UP)),strip=floor(R()*4),h=l*.29
    if(o.side!==false){
      // stood on edge: p at mid height of the strip, axis along the bough
      const s=hero.pos.length/3,flip=R()<.5?1:-1,sh=.9+.2*R()
      const rows=[[0,.713*0],[1,.713]]
      for(const [t,w] of rows)for(const sd of [-1,1]){
        const c=add(add(p,d,l*t),[0,1,0],sd*h*.5-h*.2-(t?(nod?.2:.05)*l*.4:0)),L=light(c)
        const nn=norm(add(L.b,add(side.map(x=>x*flip*.35),UP,.2)))
        hero.v(c,nn,(1+.004+.992*t)*W8,1-(k.row+1)*H5+H5*(1-(strip+1)/4+(.5+sd*.494)/4),[2,L.a*(o.dim??1)*(sd<0?.4:1.08)*(t?1:.7),sh,w])
      }
      hero.idx.push(s,s+1,s+2,s+2,s+1,s+3)
    }
  }
  for(const [i,b] of boughs.entries()){
    if(!b.dead&&(nod?i%3!==0||b.L<1.2:i%6!==0||b.L<.6)){
      const a=at(b,.04),d=norm(sub(at(b,1).p,a.p)),l=b.L*1.12
      if(nod&&b.L>1.7){for(const [t,s] of [[.05,.74],[.36,.68]]){const q=at(b,t);frond(q.p,norm(add(q.d,[0,-1,0],.08)),b.L*s,{to:mid,limb:true,w:1.12,sag:.3,roll:.4})}}
      else frond(a.p,d,l,{to:mid,limb:b.L>1.05,w:nod?1.1:1.05,roll:.35,sag:nod?.3:.14})
    }
    const L=b.L,r0=max(.008,.011+L*.0085),rr=b.q.map((_,i)=>mix(r0,.004,i/(b.q.length-1)))
    tube(hero,{pts:b.q,rad:rr,flex:b.q.map((_,i)=>.12+.6*i/b.q.length),order:1},L>1.6?5:4,code,k,light,.9+.15*R())
    if(nod&&L>1.6&&R()<.6)tube(mid,{pts:b.q,rad:rr.map(x=>x*1.3),flex:b.q.map((_,i)=>.12+.6*i/b.q.length),order:1},3,code,k,light,.9,3)
    if(b.dead){
      // lowest whorls of a closed stand: grey dead twigs
      for(let i=0;i<2;i++){const s=at(b,.25+.35*i),l=min(.9,L*.7);card(hero,{p:s.p,d:norm(add(s.d,jit(R,.4))),long:l,face:norm(add(UP,jit(R,.8))),cell:[4,4+(R()<.5?0:1)],base:.9,sag:.1},light,R)}
      continue
    }
    if(nod){
      // long limbs: overlapping fronds left and right, longer toward the middle
      let side=1
      // over the limb itself, sprays of true size, each at a tilt of its own
      if(L>1.5){const a=at(b,.06);frond(a.p,norm(add(sub(at(b,.8).p,a.p),[0,-.05,0])),min(L*.98,3.4),{limb:true,side:false,w:1.05,roll:.25,sag:.2,lead:true})}
      for(let s=.14*L;s<L-.12;s+=.27*(.75+.5*R())){
        const t=s/L,a=at(b,t),l=min(1.02,(L-s)*.6+.38)*(.75+.4*R());side=-side
        frond(a.p,norm(add(rot(a.d,UP,side*(.62+.4*R())),[0,-1,0],.22+.25*R())),l,{side:R()<.55,roll:.45,lead:s>.5*L})
      }
      const a=at(b,.62);frond(a.p,norm(add(a.d,[0,-1,0],.15)),min(1.2,L*.36+.3),{lead:true})
    }else{
      const a=at(b,.02);frond(a.p,norm(sub(at(b,1).p,a.p)),L*1.05,{limb:L>1.05,lead:true,w:L>1.05?1.05:.95,roll:.3})
      // sprays of true size left and right, each at a tilt of its own: they break
      // the edge of the limb in depth and hang at its tips
      let side=R()<.5?-1:1
      if(L>.55)for(let s=(L>1.05?.24:.3)*L;s<L-.06;s+=.3*(.75+.5*R())){
        const c=at(b,s/L),l=min(.92,(L-s)*.62+.27)*(.75+.4*R());side=-side
        frond(c.p,norm(add(rot(c.d,UP,side*(.5+.5*R())),UP,(R()-.68)*.55)),l,{roll:.6,side:R()<.5,sag:.2,lead:l>.7})
      }
    }
  }
  // needle mass behind the tiers: shell cards standing inside the cone, dark
  const shell=(out,inset,dim,sc,gap)=>{
    // (it ends well below the top: a crown runs out in short whorls and one shoot)
    for(let y=k.first+(nod?.2:.65),end=H-(nod?3.4:2.8);y<end-.5;y+=gap*sc){
      const r1=R1(y+.3)*inset,n=max(3,round(2*PI*r1/(1.02*sc)))
      if(r1<.09)continue
      for(let i=0;i<n;i++){
        const a=(i+.5*R())/n*6.283+y*2.1,o=[cos(a),0,sin(a)],r=r1*(.75+.5*R()),wide=min(1.4*sc,1.12*R1(y+.8)+.05,max(.5,2*PI*r/n*1.45),2.3*R1(min(H,y+1.2))*inset+.16),h=min(1.3*sc,.55+1.4*R1(y),end-y+.5*R())
        const slope=(R1(y+h)-R1(y))*inset/h,d=norm([o[0]*slope,1,o[2]*slope])
        const u=min(1,wide/(1.4*sc)),base=stem(y)
        card(out,{p:[base[0]+o[0]*r,y-.2*R(),base[2]+o[2]*r],d,long:h,wide,face:o,base:1,tip:clamp(R1(min(H,y+h))/R1(y)*1.05-.08,.2,1),cell:[k.row,2,(1-u)*R(),0,u,.94],dim,sag:0,round:.1,shade:.92+.16*R()},light,R)
      }
    }
  }
  shell(hero,nod?.34:.38,.42,1,.9)
  shell(mid,nod?.34:.36,.55,nod?1.2:1,1)
  // leader: slim upright shoots, each a side view of a twig stood on end with
  // its needles outward; three round the stem close to a plume
  const plume=(out,p,d,l,o,h=l*.3)=>{
    const s=out.pos.length/3,q=floor(R()*4),sh=.92+.16*R()
    for(const t of [0,1])for(const v of [0,1]){
      const c=add(add(p,d,l*t),o,h*(.75-v)),L=light(c)
      out.v(c,norm(add(L.b,add(o,UP,.4),.6)),(1+.004+.992*t)*W8,1-(k.row+1)*H5+H5*(1-(q+1)/4+(.03+.94*v)/4),[2,L.a,sh,t*.713])
    }
    out.idx.push(s,s+1,s+2,s+2,s+1,s+3)
  }
  for(let y=H-1.9,i=0;y<H-.08;y+=.15,i++){
    const s=stem(y),f=(H-y)/1.9,n=nod?2:3
    for(let j=0;j<n;j++){
      const a=i*2.1+j*6.283/n+R()*.5,o=[cos(a),0,sin(a)],d=norm([o[0],mix(3.2,.75,f),o[2]]),b=norm([-o[0]*d[1],hypot(o[0],o[2])*-.2-.1,-o[2]*d[1]]),l=(.2+.62*f*f)*(.8+.4*R())
      plume(hero,s,d,l,norm(add([-sin(a),0,cos(a)],b,.4)))
      // the middle LOD: fewer but broader shoots, or its tops are bare poles
      if((i+j)%2===0)plume(mid,s,d,l*1.35,norm(add([-sin(a),0,cos(a)],b,.4)),l*.55)
      plume(hero,s,d,l*.95,norm(add([sin(a),0,-cos(a)],b,.4)))
    }
  }
  for(let j=0;j<3;j++){const a=j*2.094+1;for(const g of [hero,mid])plume(g,stem(H-.55),norm(sub(stem(H),stem(H-.55))),.62,[cos(a),0,sin(a)],.13)}
  roots(hero,k,code,R)
  return {hero,mid,k,boughs}
}

export function chioma(slot){
  const {hero,mid,k,puffs,boughs}=slot<3?broad(slot):conifer(slot)
  const g=hero.geometry()
  g.userData.middle=mid.geometry()
  g.userData.counts={masses:(puffs||boughs).length,near:hero.idx.length/3,middle:mid.idx.length/3}
  return g
}

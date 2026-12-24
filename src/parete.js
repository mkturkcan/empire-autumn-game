// Parete • where rock walls stand beside the real roads, from the survey: every
// steep bank within 40 m of the road, as rising profiles. How the rock is broken
// is the business of rupe.js, which builds one closed skin on these banks. The
// hill mesh waits behind it (rilievo.js, skin), the ground runs level to its
// foot (route.js, cutWall). No DOM, runs in the scenery worker.
import {real,routeName,CHUNK,PAVE,altitude,sidePoint,realHeight,otherRoad,pullOffs,apron,ranges,bridges,tunnels,towns,noise,smooth,clamp,mix} from './route.js'
import {sink} from './balze.js'
import {quiet} from './rilievo.js'
import {greto,onRiver} from './greto.js'
import * as skins from './rupe.js'
import {frei} from './frei.js'

const {abs,min,max,floor,hypot,ceil}=Math
// Strike and dip of the joint sets, their spacing on the painted face, and how
// readily this stone shatters (pendio.js draws by the same table).
const [strike,dip,spacing,bias]={whiteface:[.42,.21,[6.8,9.2,4.8],-.03],ny218:[.75,.16,[2.3,3.4,2.1],.13],ny9n:[.9,.1,[3.8,5.2,2.4],.02]}[routeName]??[.55,.16,[4.6,6.4,3.8],.01]
const unit=(x,y,z)=>{const l=hypot(x,y,z);return [x/l,y/l,z/l]}
export const joints={A:unit(Math.cos(strike),.13,Math.sin(strike)),B:unit(-Math.sin(strike+.2),-.19,Math.cos(strike+.2)),C:unit(dip,1,-.6*dip),spacing,bias}
// from: rise per metre from which a bank breaks as rock; edge: from which it is
// still rock beside such a place; until: where that ends; beds: level courses,
// not joint sets.
export const STONE={
  // (cut: on this side of the road the whole bank was blasted out of the bedrock. The survey, with ten metres between two of its points, draws such a cut as a
  // rounded slope, and rilievo.js set its knobs on it: dunes with a picture of rock. Within five metres above the road what rises like this is rock)
  ny218:{from:1.12,edge:.8,cut:{1:.5}},
  ny23a:{from:.86,edge:.69,beds:true},
  // (low: stretches [from, to, side, rise] where flatter cuts are bare rock too. The
  // knolls beside the road below the summit stood there as smooth as dunes)
  whiteface:{from:1.14,edge:.82,low:[[7330,7560,1,.6],[7330,7560,-1,.75],[7780,7930,1,.6]]},
  ny73:{from:1.05,edge:.78,low:[[860,2000,1,.85]]},
  ny86:{from:1.05,edge:.78},
  ny9n:{from:1.05,edge:.78}
}[routeName]
export const tagliata=s=>STONE?.cut?.[s>0?1:-1]?1:0 // was this side blasted all along? (rilievo.js puts no knobs of its own on it)
// The rise per metre from which the bank on side s breaks as rock at station d.
export const stoneFrom=(d,s,h=99)=>{let f=STONE?.from??99;const c=h<8&&STONE?.cut?.[s>0?1:-1]&&!(apron(d-8,s)>.02||apron(d,s)>.02||apron(d+8,s)>.02)&&STONE.cut[s>0?1:-1]; // (none beside a pull-off, where the hill was cleared away)
  if(c)f=mix(c,f,smooth(4.6,8,h));for(const [a,b,side,low] of STONE?.low??[])if(s*side>0)f=mix(f,low,smooth(a-30,a,d)*(1-smooth(b,b+30,d)));return f}
// The foot of a wall at the shoulder, the last blocks up the slope.
export const FOOT=max(5.6,PAVE+2.3)
export const REACH=38
// (ten stations more at either end: a block across a seam is as wide as four of
// them, and both chunks must come to one mind about where rock stands there)
export const STEP=2,BACK=10
const DA=.5,K=ceil((REACH+9-FOOT)/DA),N=CHUNK/STEP+2*BACK+1
const GROUND=.1 // the ditch lies this far below the crown

// The bank of one side of a chunk as rising profiles, null where none is steep.
const banks=new Map()
export function bank(start,s){
  const key=2*start+(s>0?1:0);let B=banks.get(key)
  if(B!==undefined)return B
  if(banks.size>60)banks.clear()
  const Y=new Float32Array(N*K),alt=new Float32Array(N),foot=new Float32Array(N),tall=new Float32Array(N),low=new Float32Array(N),wet=onRiver?new Uint8Array(N):null;let steep=0,top=-1e9
  for(let r=0;r<N;r++){
    const d=start+(r-BACK)*STEP,o=r*K,edge=stoneFrom(d,s)*STONE.edge/STONE.from,near=stoneFrom(d,s,0)*STONE.edge/STONE.from
    foot[r]=FOOT+(pullOffs.length?apron(d,s):0)
    let y=alt[r]=altitude(d)-GROUND,k0=0
    // Where a river runs below the road, the bank across it stands in the water:
    // its profile starts down there, not at the level of the road.
    if(wet){
      let w=-1,lv=0
      for(let k=0;k<K-10;k++){const p=sidePoint(d,s*(FOOT+k*DA)),g=greto(p.x,p.z);if(g.e<.3&&g.y<alt[r]-.8){w=k;lv=g.y}}
      while(w>=0&&w<K-10&&realHeight(d,s*(FOOT+(w+1)*DA))<lv+.05)w++
      if(w>=0&&w<K-10){wet[r]=1;alt[r]=lv-.25;y=lv-2.4;k0=w+1;for(let k=0;k<k0;k++)Y[o+k]=y}
    }
    for(let k=k0;k<K;k++){const g=realHeight(d,s*(FOOT+k*DA));y=max(y,g);Y[o+k]=y;if(y<alt[r]+1&&g<alt[r]-1.2)low[r]=1}
    for(let k=k0+3;k<K;k++)if((Y[o+k]-Y[o+k-3])/(3*DA)>(Y[o+k]<alt[r]+6?near:edge)&&Y[o+k]>alt[r]+1.6){steep++;top=max(top,Y[o+k])}
    if(Y[o]>alt[r]+2){steep++;top=max(top,Y[o])} // (cut off right at the shoulder)
  }
  // (no wall where the river comes in or leaves: the two profiles do not meet)
  const shores=wet?.some(q=>q)
  B=steep&&!(start>=STONE.until)?{start,s,Y,alt,foot,tall,low,top:min(top,max(...alt)+48),wet:shores?wet:null}:null
  if(B&&!sieve(B))B=null
  if(!B)frei(Y,alt,foot,tall,low)
  if(B&&shores)for(let r=0;r<N;r++)if(wet[max(0,r-1)]!==wet[r]||wet[min(N-1,r+1)]!==wet[r])tall[r]=0
  banks.set(key,B);return B
}
// Rock or no rock, decided once for the wall and the slope around it, on cells
// of two metres by a half, and only then is the border between them softened.
// The survey has ten metres between two of its points and draws a cut as a bank:
// where it is steep there is rock, and what is still fairly steep within six
// metres of such a place is rock as well. (By one limit alone half a face stood
// in blocks and the other half was a smooth slope with a picture of rock on it.)
// A patch of a few square metres high up is a mistake of the survey, and so are
// a few square metres of soil in the middle of a wall: they hung before it as a
// haystack. Soil between two parts of a wall stood out as a fin.
const LEAST=14,SURE=5,SHEETS=real?.id==='ny23a'
function sieve(B){
  // (its heights are the same half metres in every chunk, or two would not agree at their seam)
  const lo=floor(2*min(...B.alt)-2)/2,M=ceil((B.top+4-lo)/.5)+3,m=new Uint8Array(N*M),t=new Float32Array(N*M),core=new Uint8Array(N*M);B.lo=lo;B.M=M
  for(let r=0;r<N;r++){
    const u=B.start+(r-BACK)*STEP,above=stoneFrom(u,B.s)-.12,near=stoneFrom(u,B.s,0)-.12;let last=-99
    // (at the very edge of the road every bank is steep: that says nothing)
    for(let k=0;k<M;k++){const o=r*M+k,from=near<above?mix(near,above,smooth(4.6,8,lo+k*.5-B.alt[r])):above;t[o]=steepness(B,u,lo+k*.5);if(t[o]>from&&lo+k*.5>B.alt[r]+1.6){for(let i=max(0,last+1,k-12);i<=k;i++)core[o-k+i]=1;last=k}else if(k-last<=12)core[o]=1}
  }
  for(let r=0;r<N;r++){
    const u=B.start+(r-BACK)*STEP,above=stoneFrom(u,B.s),near=stoneFrom(u,B.s,0),ra=max(0,r-3),rb=min(N-1,r+3)
    for(let k=0;k<M;k++){
      const o=r*M+k,from=near<above?mix(near,above,smooth(4.6,8,lo+k*.5-B.alt[r])):above,edge=from*STONE.edge/STONE.from;if(t[o]<edge)continue
      if(t[o]>mix(edge,from-.12,smooth(8,15,lo+k*.5-B.alt[r])))for(let i=ra;i<=rb;i++)if(core[i*M+k]){m[o]=1;break}
    }
  }
  // where a cliff stands that is cut from the lidar (balze.js) this rock ends
  if(SHEETS)for(let r=0;r<N;r++){
    const u=B.start+(r-BACK)*STEP;let i=0
    for(let k=0;k<M;k++){while(i<K-1&&B.Y[r*K+i]<lo+k*.5)i++;const a=FOOT+i*DA;if(!m[r*M+k]||a<34)continue
      const p=sidePoint(u,B.s*(a+1));if(sink(p.x,p.z)>.25)m[r*M+k]=0}
  }
  // a gap of up to six metres between two parts of a wall
  core.set(m)
  for(let r=2;r<N-2;r++)for(let k=0;k<M;k++){const o=r*M+k;if(!m[o]&&t[o]>.55&&(core[o-M]||core[o-2*M])&&(core[o+M]||core[o+2*M]))m[o]=1}
  // a wall that starts within a few metres of the road comes down to the ditch:
  // the gentler foot of it was left as a dam of soil with a trench behind it
  core.set(m)
  for(let r=0;r<N;r++){
    const o=r*M;let k=ceil((B.alt[r]+1.6-lo)*2);while(k<M&&!m[o+k])k++
    if(lo+k*.5<B.alt[r]+5.5&&!B.low[r])while(--k>=0&&(t[o+k]>.6||lo+k*.5<B.alt[r]+.8))m[o+k]=1
  }
  // (not where it would be a tongue of less than ten metres)
  for(let k=0;k<M;k++)for(let r=0,a=0;r<=N;r++)if(r===N||!m[r*M+k]){if(r-a<5&&a&&r<N)for(let i=a;i<r;i++)if(!core[i*M+k])m[i*M+k]=0;a=r+1}
  // (one at a seam counts only if both chunks see all of it)
  const heap=[],part=[],whole=()=>{let a=N,b=0;for(const o of part){const r=floor(o/M);a=min(a,r);b=max(b,r)}return [BACK,N-1-BACK].every(s=>a>s+2||b<s-2||a>s-SURE&&b<s+SURE)}
  // 1 rock, 0 none; +2 once looked at
  const patches=(kind,done)=>{for(let i=0;i<N*M;i++){
    if(m[i]!==kind)continue
    heap.push(i);part.length=0;m[i]+=2
    let shut=true,low=false
    while(heap.length){
      const o=heap.pop(),r=floor(o/M),k=o-r*M;part.push(o);if(!r||r===N-1||k<2||k===M-1)shut=false;if(lo+k*.5<B.alt[r]+2.5)low=true
      if(k&&m[o-1]===kind){m[o-1]+=2;heap.push(o-1)}if(k<M-1&&m[o+1]===kind){m[o+1]+=2;heap.push(o+1)}
      if(r&&m[o-M]===kind){m[o-M]+=2;heap.push(o-M)}if(r<N-1&&m[o+M]===kind){m[o+M]+=2;heap.push(o+M)}
    }
    done(shut,low)
  }for(let i=0;i<N*M;i++)if(m[i]>1)m[i]-=2}
  patches(1,(shut,low)=>{if(part.length<(low?LEAST:LEAST*2)&&whole())for(const o of part)m[o]=2})
  patches(0,shut=>{if(shut&&part.length<56&&whole())for(const o of part)m[o]=3})
  // One low step in a slope stays part of the slope (rilievo.js draws it): a
  // wall takes a good metre of steep rock above knee height, on ten metres of road.
  const high=new Float32Array(N);let any=false,top=0
  for(let r=0;r<N;r++)for(let k=2;k<M;k++)if(m[r*M+k]){if(lo+k*.5>B.alt[r]+.8)high[r]+=.5;any=true;top=max(top,k)}
  if(!any){frei(m,t,core);return false}
  B.top=min(lo+top*.5+1,max(...B.alt)+48)
  for(let r=0;r<N;r++){let h=0;for(let i=-2;i<=2;i++)h+=high[clamp(r+i,0,N-1)];B.tall[r]=smooth(.8,1.6,h/5)}
  // from which height the rock of a cell stands: the ground in front of it runs
  // level into the face there (and that line rises and falls gently along the
  // road like the apron under any cliff: cell by cell it left cones standing)
  const own=new Float32Array(N*M),bot=B.bot=new Float32Array(N*M)
  for(let r=0;r<N;r++)for(let k=0;k<M;k++){const o=r*M+k;own[o]=k&&m[o]&&m[o-1]?own[o-1]:lo+k*.5}
  for(let r=0;r<N;r++)for(let k=0;k<M;k++){const o=r*M+k;if(!m[o]){bot[o]=own[o];continue}let v=0,w=0;for(let i=-3;i<=3;i++){const p=o+i*M;if(r+i<0||r+i>=N||!m[p])continue;const q=4-abs(i);v+=own[p]*q;w+=q}bot[o]=v/w}
  const on=B.on=new Float32Array(N*M),up=[1,2,3,2,1]
  for(let r=0;r<N;r++)for(let k=0;k<M;k++){let v=0;for(let x=-1;x<2;x++)for(let z=-2;z<3;z++)v+=m[clamp(r+x,0,N-1)*M+clamp(k+z,0,M-1)]*(2-abs(x))*up[z+2];on[r*M+k]=v/36}
  frei(m,t,core,own);return true
}
// How much of a rock wall stands at station u, height y.
// (it ends under the brow of the slope: at the very top blocks stood on the ridge like chimneys)
export const share=(B,u,y)=>{
  const q=station(B,u),r=floor(q),v=(y-B.lo)*2;if(v>=B.M-1)return 0
  const w=max(0,v),k=floor(w),a=q-r,b=w-k,o=r*B.M+k,p=o+B.M,{on}=B,c=mix(mix(on[o],on[o+1],b),mix(on[p],on[p+1],b),a)
  return c<.12?0:smooth(.12,.88,c)*stands(B,u)*smooth(.3,1.5,brow(B,u)-y)*cap(u,y)*(1-gap(B,u,y))*over(B,q,r,y)
}
// Across a gully the bank opposite goes on below the road: the rock on it ends
// under the soil at the height of the road, or its lower edge hung in the air.
const over=(B,q,r,y)=>{const l=mix(B.low[r],B.low[r+1],q-r);return l&&!B.wet?.[r]?1-l*(1-smooth(.6,2.4,y-mix(B.alt[r],B.alt[r+1],q-r))):1}
const brow=(B,u)=>{const q=station(B,u),r=floor(q),o=r*K+K-1;return mix(B.Y[o],B.Y[o+K],q-r)}
// (rock is built up to this height above the road, the same in every chunk: a
// height of its own for each of them left a gap where two met)
export const cap=(u,y)=>1-smooth(45,49,y-altitude(u))
export const station=(B,u)=>clamp((u-B.start)/STEP+BACK,0,N-1.001)
export function reach(B,r,y){
  const {Y}=B,o=r*K
  if(Y[o]>=y)return FOOT
  if(Y[o+K-1]<y)return 99
  let lo=0,hi=K-1
  while(hi-lo>1){const m=lo+hi>>1;if(Y[o+m]<y)lo=m;else hi=m}
  return FOOT+DA*(lo+(y-Y[o+lo])/max(1e-4,Y[o+hi]-Y[o+lo]))
}
// How far out the bank reaches the height y at station u (99: never).
function lat(B,u,y){
  const q=station(B,u),r=floor(q),a=reach(B,r,y),b=reach(B,r+1,y)
  return a>=99||b>=99?99:a+(b-a)*(q-r)
}
// Its rise per metre there.
export function steepness(B,u,y){
  const a=lat(B,u,y-1.5),b=lat(B,u,y+1.5)
  if(b<99)return 3/max(.05,b-a)
  const m=lat(B,u,y);return m<99?1.5/max(.05,m-a)*.8:0
}
const height=(B,u,a)=>{
  if(a<FOOT)a=FOOT
  const q=station(B,u),r=floor(q),t=q-r,k=clamp((a-FOOT)/DA,0,K-1.001),i=floor(k),f=k-i,{Y}=B,o=r*K+i,p=o+K
  return mix(Y[o]+(Y[o+1]-Y[o])*f,Y[p]+(Y[p+1]-Y[p])*f,t)
}
// Along a river the ledges end here and there, and boulders lie in the gap.
export const gap=(B,u,y)=>{if(!B.wet)return 0;const r=Math.round(station(B,u));return B.wet[r]?smooth(.14,.3,noise(u*.052+4,y*.09+9))*(1-smooth(4,6.5,y-B.alt[r])):0}
export const stands=(B,u)=>{const q=station(B,u),r=floor(q);return B.tall[r]+(B.tall[r+1]-B.tall[r])*(q-r)}
// Buildings by their outline and three metres around it. (As round areas, the way
// the relief of the ground takes them, one across the road took the rock from the
// bank on this side. Lots are no hindrance: rock stands only where the survey
// climbs, and on Whiteface the outline of one ran over the foot of the wall, which
// then hung above the cars like a roof.)
const built=(()=>{
  const m=new Map(),size=16,all=(real?.footprints??[]).map(q=>q.p.map(a=>[a[0],a[1]]))
  for(const p of all){
    const x=p.map(a=>a[0]),z=p.map(a=>a[1])
    for(let i=floor((min(...x)-3)/size);i<=floor((max(...x)+3)/size);i++)for(let j=floor((min(...z)-3)/size);j<=floor((max(...z)+3)/size);j++){const k=i*65536+j;let l=m.get(k);if(!l)m.set(k,l=[]);l.push(p)}
  }
  return (x,z)=>{
    const l=m.get(floor(x/size)*65536+floor(z/size));if(!l)return false
    for(const p of l){
      let inside=false
      for(let i=0,j=p.length-1;i<p.length;j=i++){
        const [ax,az]=p[i],[bx,bz]=p[j],ux=bx-ax,uz=bz-az,t=clamp(((x-ax)*ux+(z-az)*uz)/max(1e-6,ux*ux+uz*uz),0,1)
        if(hypot(x-ax-ux*t,z-az-uz*t)<3)return true
        if(az>z!==bz>z&&x<ax+ux*(z-az)/uz)inside=!inside
      }
      if(inside)return true
    }
    return false
  }
})()
// Is this a place for blocks at all: not in a village, by a side road, a
// building or another leg of the road.
export function clear(u,s,a,river){
  if(ranges(u,bridges,8)||ranges(u,tunnels,14)||ranges(u,towns,2))return false
  const p=sidePoint(u,s*a),o=otherRoad(p.x,p.z,u,15,32)
  return o.dist>PAVE+9&&o.dist>a-3&&quiet(p.x,p.z,river,false)>.6&&!built(p.x,p.z)
}
// Does the point stand on the face of the blocks (scatter.js plants nothing
// there)? How steep the bank is there, or 0.
export function onWall(d,l){
  if(!STONE)return 0
  const a=abs(l);if(a<FOOT-.4||a>REACH)return 0
  const B=bank(CHUNK*floor(d/CHUNK),l>0?1:-1)
  if(!B)return 0
  const y=height(B,d,a),t=steepness(B,d,y);return share(B,d,y)>.6?t:0
}
// Offset of the foot of the wall at a station, 0 where none stands. In front of
// it lies what the wall sheds: chips, earth and leaves, no turf (rilievo.js).
const feet=new Map()
export function footAt(d,s){
  if(!STONE)return 0
  const key=Math.round(d*2)*2+(s>0?1:0);let a=feet.get(key)
  if(a!==undefined)return a
  if(feet.size>4000)feet.clear()
  const B=bank(CHUNK*floor(d/CHUNK),s);a=0
  if(B&&stands(B,d)>.5&&!B.wet?.[Math.round(station(B,d))]){
    const y=altitude(d)+GROUND,b=lat(B,d,y+1)
    if(b<REACH-3&&share(B,d,y+1)>.5&&clear(d,s,b))a=max(B.foot[Math.round(station(B,d))],b)
  }
  if(a&&STONE.beds&&!(onWall(d,s*(a+.6))||onWall(d,s*(a+1.5))||onWall(d,s*(a+3))))a=0
  feet.set(key,a);return a
}
// How far the hill mesh steps down to lie behind the rock (behind: metres back
// from the face), and (out.cut) how much of a wall stands there, 0..1.
export const behind=t=>min(5,2.6+2.2/max(1,t))
export function skin(d,l,out){
  out.cut=0
  if(!STONE)return 0
  const a=abs(l);if(a<FOOT-.2||a>REACH+7)return 0
  const B=bank(CHUNK*floor(d/CHUNK),l>0?1:-1)
  if(!B)return 0
  // (only where the rock stands whole: the hill is a coarser mesh, and where it
  // stepped back too early the rim of the rock hung free in front of it)
  const y=height(B,d,a),t=steepness(B,d,y),c=smooth(.5,1,share(B,d,y))*(1-smooth(REACH-2,REACH+6,a))
  if(c<=0||!clear(d,l>0?1:-1,a,B.wet))return 0
  out.cut=c
  // (never lower than the foot of that rock: a trench opened behind the soil)
  const q=station(B,d),r=floor(q),k=clamp(Math.round((y-B.lo)*2),0,B.M-1),foot=mix(B.bot[r*B.M+k],B.bot[(r+1)*B.M+k],q-r)
  return max(height(B,d,a-c*behind(t)),min(y,foot-.1))-y
}

// How near a wall is: 1 on it, 0 from nine metres beside or above its edge. There the hill keeps
// to the survey (rilievo.js): a ledge of its own, two metres proud, hung over the rock like a cloth.
const WIDE=54
export function crest(d,l){
  const a=abs(l)-FOOT;if(!STONE||a<-.2||a>WIDE-2)return 0
  const s=l>0?1:-1,B=bank(CHUNK*floor(d/CHUNK),s);if(!B)return 0
  let G=B.near
  if(!G){
    G=B.near=new Float32Array(N*WIDE)
    for(let r=0;r<N;r++)for(let k=0;k<REACH+4-FOOT;k++){
      const u=B.start+(r-BACK)*STEP,q=FOOT+k,c=smooth(.5,1,share(B,u,height(B,u,q)))*(1-smooth(REACH-2,REACH+6,q))
      if(c>0&&clear(u,s,q,B.wet))G[r*WIDE+k]=c
    }
    // (the largest value less the way there, once down and once up)
    const from=(o,r,k,way)=>{if(r>=0&&r<N&&k>=0&&k<WIDE)G[o]=max(G[o],G[r*WIDE+k]-way/9)}
    for(let r=0;r<N;r++)for(let k=0;k<WIDE;k++){const o=r*WIDE+k;from(o,r,k-1,1);from(o,r-1,k,2);from(o,r-1,k-1,2.24);from(o,r-1,k+1,2.24)}
    for(let r=N-1;r>=0;r--)for(let k=WIDE-1;k>=0;k--){const o=r*WIDE+k;from(o,r,k+1,1);from(o,r+1,k,2);from(o,r+1,k+1,2.24);from(o,r+1,k-1,2.24)}
  }
  const q=station(B,d),r=floor(q),t=q-r,k=clamp(a,0,WIDE-1.001),i=floor(k),f=k-i,o=r*WIDE+i,p=o+WIDE
  return mix(mix(G[o],G[o+1],f),mix(G[p],G[p+1],f),t)
}

// Treads that hold a handful of soil: [x, y, z, room in metres], and what frost
// has loosened and not yet thrown down: [x, y, z, radius] (rupe.js builds the wall).
export const ledges=start=>skins.ledges(start)
export const chips=start=>skins.chips(start)

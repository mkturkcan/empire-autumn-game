// Detriti • the loose rock of the real roads. The relief (rilievo.js) knows
// where rock stands and which way it falls: every steep riser sheds stones
// onto the slope below it, fines caught high under the face and the big
// blocks rolled out to the toe, thinning as the slope runs out. Under a sheer
// wall (rupe.js) lie heaps, where the rock is shattered and nowhere else. Apart
// from that the ice left half-buried erratics in loose swarms, with their own
// splinters round them, the plough and the frost a line of cobbles along the
// ditch, and above the tree line the slabs break up into fields of blocks.
// Each stone knows how it came there and has the shape for it (sassi-forme.js).
// Replaces the survey's sprinkle of rocks (scatter.js ids 5-10 and 27-30) in the
// same record format, so the contact lattice (soil.js) stamps exactly the stones
// that are drawn (sassi.js).
// Real routes only; runs in the scenery worker, no DOM.
import {CHUNK,real,routeName,alpine,noise,smooth,clamp,ranges,bridges,tunnels,towns,apron,pullOffs,PAVE,cutWall,landCover,sidePoint} from './route.js'
import {onWall,FOOT as WALL} from './parete.js'
import {chips,foot,faceAt} from './rupe.js'
import {suolo,slope} from './suolo.js'
import {seatOf} from './sassi-forme.js'
import {bankGrid,quiet,geo,INNER,COLS} from './rilievo.js'
import {greto,onRiver} from './greto.js'
import {piazza} from './luoghi-dati.js'
import {podere} from './podere.js'

const STRIDE=20,{hypot,min,max,floor,exp,cos,sin,PI}=Math
// till: glacial boulders per road; slab: how flat its stones break.
const TILL={ny23a:1,ny218:1.3,whiteface:1.5,ny86:2,ny73:2,ny9n:.6}[routeName]??1
const SLAB=geo.kind===1?[.34,.34]:geo.kind===2?[.62,.5]:[.6,.45]
// How often a kind lies in a heap under a face, among the blocks above the trees,
// along the ditch: boulder, block, flag, splinter, cobble (sassi-forme.js).
const SCREE=geo.kind===1?[0,.32,.9,1,1]:[0,.58,.68,1,1],TOP=geo.kind===1?[0,.3,.95,1,1]:[.05,.65,.85,1,1],EDGE=[0,.25,.4,.75,1]
const kindOf=(odds,v)=>{let k=0;while(k<4&&v>=odds[k])k++;return k}
// How high a stone of a kind stands over what it lies on, in its half lengths (about: the
// true place in a heap is found with the true shapes, sassi-posa.js).
const HIGH=[.62,.62,.24,.36,.42]
const MOST=5200,FOOT=PAVE<4?1:2 // first column that may hold stones: 5 m, the ditch
function random(seed){
  let a=seed>>>0
  return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
const loose=id=>id>=5&&id<=10||id>=27&&id<=30||id===32

// items: the chunk's records. free(x,z,r): clear of every road and lot.
export function detriti(index,items,free){
  if(!real)return items
  const start=index*CHUNK,out=new Float32Array(MOST*STRIDE)
  let n=0,rnd,share=1
  // where trees stand (scatter.js, 0 to 4): no boulder grows round a stem
  const stems=[];for(let i=0;i<items.length;i+=STRIDE)if(items[i+19]<5)stems.push([items[i+12],items[i+14],.3])
  const put=(x,y,z,nx,nz,s,sy,id,b,kind=0)=>{
    if(n>=MOST*STRIDE||!free(x,z,min(3,s)+.5)||s>.28&&stems.some(t=>hypot(t[0]-x,t[1]-z)<.8*s+t[2]))return false
    const a=rnd()*2*PI,c=cos(a)*s,q=sin(a)*s,h=s*sy
    out[n]=c;out[n+1]=0;out[n+2]=-q;out[n+3]=seatOf(kind,nx)
    out[n+4]=0;out[n+5]=h;out[n+6]=0;out[n+7]=nz
    out[n+8]=q*.85;out[n+9]=0;out[n+10]=c*.85;out[n+11]=y
    out[n+12]=x;out[n+13]=y-h*.25;out[n+14]=z;out[n+15]=1
    out[n+16]=out[n+17]=out[n+18]=b;out[n+19]=id
    n+=STRIDE;return true
  }
  // How the ground lies under a stone of this size, as it is drawn: height and fall from
  // four or six places at its rim. null: too steep or too broken to come to rest on.
  const RIM=[0,0,0,0,0,0],seat=(x,z,s)=>{
    const y=suolo(x,z),R=.8*s,k=s>.35?6:4;if(!(y>-1e8))return null
    let sx=0,sz=0,low=0
    for(let i=0;i<k;i++){const a=i*2*PI/k,h=RIM[i]=suolo(x+R*cos(a),z+R*sin(a))-y;if(!(Math.abs(h)<2.5*s))return null;sx+=h*cos(a)*2/(k*R);sz+=h*sin(a)*2/(k*R)}
    if(hypot(sx,sz)>.84)return null
    for(let i=0;i<k;i++){const a=i*2*PI/k;low=min(low,RIM[i]-(sx*cos(a)+sz*sin(a))*R)}
    if(low<-.55*s)return null
    const u=1/hypot(sx,1,sz);return [y+.85*low,-sx*u,-sz*u]
  }
  const sup=new Float32Array(COLS),run=new Float32Array(COLS)
  const pour=()=>{
  n=0;rnd=random(index*7919+401)
  for(const {s:side,pos,lat,terra} of bankGrid(start).sides)for(let r=1;r<=CHUNK;r++){
    const d=start+r-1
    if(ranges(d,bridges,5)||ranges(d,tunnels,8)||ranges(d,towns,2))continue
    const kerb=min(5.05,PAVE+1.3)+(pullOffs.length?apron(d,side):0),wall=cutWall(d,side)
    sup.fill(0);run.fill(99)
    // What falls keeps going the way the ground falls: once toward the
    // road (a cut), once away from it (a fill).
    for(const dir of [-1,1]){
      let S=0,go=99
      for(let j=dir<0?COLS-2:INNER;j>=FOOT&&j<COLS-1;j+=dir){
        const k=3*(r*COLS+j),q=k-3*dir
        const dy=pos[q+1]-pos[k+1],dh=max(.04,hypot(pos[q]-pos[k],pos[q+2]-pos[k+2]))
        if(dy<=0){S*=.55;go+=dh;continue}
        const g=dy/dh,rock=terra[4*(r*COLS+j)+1]/255
        if(g>1&&rock>.35){S=min(2,S+dy*.4);go=0}
        // (nothing comes to rest on a slope steeper than loose rock can lie)
        else{go+=dh;if(g<.8)S*=exp(-dh/(2.4+2.4*S))*(g<.22?exp(-dh/1.6):1)}
        if(S>sup[j]){sup[j]=S;run[j]=go}
      }
    }
    // rubble gathers where a face is loose, not in an even line
    const shed=.3+1.5*smooth(-.25,.45,noise(d*.11,side*3.1+4))
    for(let j=FOOT;j<COLS-1;j++){
      const c=r*COLS+j,k=3*c,e=k+3,f=k+3*COLS
      const ux=pos[e]-pos[k],uy=pos[e+1]-pos[k+1],uz=pos[e+2]-pos[k+2],vx=pos[f]-pos[k],vy=pos[f+1]-pos[k+1],vz=pos[f+2]-pos[k+2]
      let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
      const area=hypot(nx,ny,nz),w=(ny<0?-1:1)/(area||1)
      nx*=w;ny*=w;nz*=w
      // loose rock lies at 38 degrees at most; on a face it hung in the air
      // (by a river the big ones lean on a steep bank and stand in its edge)
      let edge=99,level=0,home=false // home: the bank on the road's side
      if(onRiver){const g=greto(pos[k],pos[k+2]);edge=g.e;level=g.y;if(edge<13)home=greto(pos[e],pos[e+2]).e<edge}
      const by=edge>-1&&pos[k+1]>level-1.5&&(home?edge<13&&pos[k+1]<level+9.5:edge<6&&pos[k+1]<level+4.2)
      if(ny<(by?.52:.785)||pos[k+1]<.35)continue
      const x=pos[k],y=pos[k+1],z=pos[k+2],a=Math.abs(lat[c]),rock=terra[4*c+1]/255,wood=terra[4*c+3]/255,hol=terra[4*c]/127.5-1
      // the gravel of a river (rilievo.js marks it hollow, raw, treeless)
      const brook=hol>.7&&terra[4*c+2]>150&&wood<.35?hol:0
      if(!brook&&quiet(x,z,by)<.5)continue
      // people clear the stones off lawns, drives and forecourts
      const cover=landCover(x,z)&15
      if(piazza(d,side*a,false)||podere(x,z)||(cover===1||cover===6)&&!by&&rock<.4)continue
      if((wall>.3&&a>WALL+.5||by&&edge>1)&&onWall(d,side*a))continue
      const alp=alpine(y),heap=max(sup[j]*(rock<.55||j<INNER?1:.25)*(j<INNER+2?shed:1),
        // (what a sheer wall drops: see heaps)
        walls.length?0:wall*smooth(WALL-1.1,WALL-.2,a)*(a<WALL+.5?1:0)*(.12+.7*shed*smooth(-.25,.5,noise(d*.31+5,side*9.1))))
      const swarm=smooth(.2,.55,noise(x*.035+3,z*.035-8))
      const field=TILL*(.006+.075*swarm)*(.35+.65*wood)*(1+.6*hol)*(1-alp)*(rock<.6?1:.4)
      const blocks=alp*(.1+1.5*smooth(-.12,.4,noise(x*.055+9,z*.055)))
      const ditch=a<8.5?.14*smooth(-.2,.5,noise(d*.09,side*7.7)):0
      // (none on the bed under brown water, where nobody sees them)
      const river=brook&&!(edge<8&&y<level-.3)?brook*(.4+.9*smooth(-.3,.4,noise(x*.13+2,z*.13))):0
      // Along a river: boulders shoulder to shoulder here and a few there, the
      // first row in the water, fewer and smaller up the bank. (The bed itself
      // has its stones from torrente.js.)
      const hug=by&&edge<6?1.7*smooth(-1,-.5,edge)*(1-smooth(.8,5.4,edge))*(.3+1.1*smooth(-.35,.35,noise(x*.085+4,z*.085))):0
      // The road's own bank falls straight from the shoulder into the water: the
      // highway department has packed it with broken rock the size of a chest.
      const pack=by&&home&&ny<.9&&a>5.9?2.1*smooth(-1,-.4,edge)*(.55+.6*smooth(-.4,.2,noise(x*.13+21,z*.13))):0
      const lam=2.6*heap+field+blocks+ditch+river+hug+pack
      let m=floor(lam*area*share+rnd())
      while(m-->0){
        const p=rnd(),q=rnd(),v=rnd(),pick=rnd()*lam
        let s,id=9,deep=1,kind=0;const w=rnd()
        if(pick<2.6*heap){
          // toe: the blocks that rolled furthest are the largest
          // (a ditch under a wall is where they stop)
          const foot=j<INNER+2,far=foot?.85:smooth(.4,4.5,run[j])
          s=(.085+(.16+.34*min(1,heap))*v**(foot?1.7:2.3))*(.7+.9*far)
          if(v>.988&&heap>.5)s=.6+.7*rnd()
          id=s>.4?7+floor(2*rnd()):9;kind=kindOf(SCREE,w)
        }else if(pick<2.6*heap+field){s=.1+(.85+.55*swarm)*v**3.4;id=s>.3?5+floor(2*rnd()):10;kind=w<(s>.3?.82:.45)?0:w<.9?1:4}
        else if(pick<2.6*heap+field+blocks){s=.13+.85*v**2.4;id=s>.35?7+floor(2*rnd()):9;kind=kindOf(TOP,w)}
        else if(pick<lam-river-hug-pack){s=.04+.09*v*v;id=10;kind=kindOf(EDGE,w)}
        else if(pick>lam-pack){s=.24+.52*v**1.25;id=7+floor(2*rnd());kind=w<.8?1:w<.9?2:3;deep=0;if(a-.9*s<5.7)continue}
        else if(pick>lam-pack-hug){s=(.13+.34*v+1.05*v**6)*(edge>2.5?.75:1);id=s>.3?5+floor(4*rnd()):10;kind=s>.32||w<.4?0:4;deep=0}
        else{s=.07+.16*v+.55*v**7;id=s>.35?5:10;kind=s>.3?0:4}
        // off the kerb, and never one too small to be seen from the road
        if(a+(q-.5)*.4-1.15*s<kerb||a>14+100*s)continue
        // (on the triangle that is drawn there: the plane of this corner runs up to a foot over the other half of a twisted cell)
        const px=x+ux*q+vx*p,pz=z+uz*q+vz*p,py=suolo(px,pz);if(!(Math.abs(py-y-uy*q-vy*p)<1.5))continue
        const bed=s>.1?seat(px,pz,s):0;if(bed===null&&deep)continue
        put(px,(bed&&deep?bed[0]:py)-(deep?0:edge<.6?.12+.3*s:.22*s),pz,deep?bed?bed[1]:nx:nx*.4,deep?bed?bed[2]:nz:nz*.4,s,SLAB[0]+SLAB[1]*rnd(),id,.8+.36*rnd(),kind)
        // a big one has lost pieces: they lie round it
        if(deep&&s>.5)for(let c=floor(5*rnd());c-->0;){
          const t=6.283*rnd(),far=s*(1.02+.7*rnd()),r=s*(.1+.22*rnd()**2),X=x+ux*q+vx*p+cos(t)*far,Z=z+uz*q+vz*p+sin(t)*far
          const w=r>.045?seat(X,Z,r):null
          if(w)put(X,w[0],Z,w[1],w[2],r,1,r>.2?7:9,.8+.36*rnd(),kind===2?2:rnd()<.6?1:3)
        }
      }
    }
  }}
  // On the treads of a rock wall lies what the frost has loosened (a tall cut
  // has thousands of treads: taken evenly).
  // (those on the step at its foot, all of them; what the soil covers is left out)
  const crumbs=[],low=[];for(const c of chips(start)){if(!c[4])crumbs.push(c);else if(!(suolo(c[0],c[2])>c[1]-.01))low.push(c)}
  const few=min(320,crumbs.length),toes=min(260,low.length),crumb=()=>{for(let k=0;k<few+toes;k++){const [x,y,z,r]=k<few?crumbs[floor((k+.5)*crumbs.length/few)]:low[floor((k-few+.5)*low.length/toes)];put(x,y,z,0,0,r,.5+.35*rnd(),r>.13?9:10,.8+.36*rnd(),kindOf(SCREE,rnd()))}}
  // Heaps under a sheer wall. Blasted cuts are cleaned out now and then, so there is
  // no even bank of rubble: a heap below a shattered place, a few strays, and long
  // clean stretches. In a heap the fines stay at the top against the face and the
  // big ones roll out to its rim; those on the slope of it lean with it. They are put down
  // here on the ground, over the whole stretch the big ones first, and marked (kind + 5);
  // sassi-posa.js lets each one down onto those that came before it.
  const lie=new Map(),walls=foot(start),heaps=()=>{lie.clear();const all=[];for(const [u,s,off,high,shat] of walls){
    if(u<start||u>=start+CHUNK||ranges(u,bridges,5)||ranges(u,tunnels,8))continue
    const kerb=min(5.05,PAVE+1.3)+(pullOffs.length?apron(u,s):0),room=off-kerb
    if(room<.35)continue
    const lump=smooth(.02,.5,noise(u*.085+3,s*6.1)+.55*(shat-.4)),rich=lump*min(1.25,.35+high/9),wide=min(room+.1,.55+1.9*rich),tall=min(.16+.95*rich,.62*wide)
    const p=sidePoint(u,s*off),i=sidePoint(u,s*(off-1)),ox=i.x-p.x,oz=i.z-p.z
    let m=floor(1.33*(.5+1.1*shat+26*rich*rich*share)+rnd());const all_=m
    while(m-->0){const v=.999-(1-m/all_)*.999*(.6+.4*rnd());all.push([v,p,ox,oz,wide,tall,rich,room])}}
    all.sort((a,b)=>b[0]-a[0])
    for(const [v,p,ox,oz,wide,tall,rich,room] of all){
      const t=rnd()**.8,roll=v>.94,c=t*wide+(roll?.35*rnd():0),along=(rnd()-.5)*1.5
      let r=roll?.26+.42*rnd()*(.5+rich):(.045+(.07+.24*t*(.4+.6*rich))*(v/.94)**2.1)*(.75+.5*t)
      if(c-1.1*r<-.35*r||c+1.05*r>room+.15)continue
      const X=p.x+ox*c-oz*along,Z=p.z+oz*c+ox*along
      const y=suolo(X,Z);if(!(y>-1e8))continue
      let rest=y,on=0;const I=floor(X),K=floor(Z)
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const [a_,b_,top,R] of lie.get((I+a)*65536+K+b)??[]){const e=((X-a_)**2+(Z-b_)**2)/(R*.9+.2*r)**2;if(e<1){const h=top-.6*R*(1-Math.sqrt(1-e));if(h>rest){rest=h;on=1}}}
      // (no higher than such a heap stands: what is too much rolls off, here it is left out)
      if(rest-y>tall*(1.05-t)+.06)continue
      const kind=kindOf(SCREE,rnd()),key=I*65536+K
      // (the true fall of the ground: a stone may roll on from here)
      let [sx,sz]=slope(X,Z);if(!(hypot(sx,sz)<2))sx=sz=0;const u=1/hypot(sx,1,sz)
      if(!put(X,y,Z,-sx*u,-sz*u,r,1,r>.4?7+floor(2*rnd()):9,.8+.36*rnd(),kind+5))continue
      if(!lie.has(key))lie.set(key,[]);lie.get(key).push([X,Z,rest-on*.1*r+HIGH[kind]*r,r])
    }
    // What a wall sheds all the time, heap or no heap: chips and pieces the size of a fist,
    // thick against its foot and in patches, a few a step away from it. One or two a step are
    // wedged into the angle itself, up to the size of a head: rock never meets soil in a clean line.
    for(const [u,s,off] of walls){
      if(u<start||u>=start+CHUNK||ranges(u,bridges,5)||ranges(u,tunnels,8))continue
      const room=min(1.7,off-min(5.05,PAVE+1.3)-(pullOffs.length?apron(u,s):0));if(room<.3)continue
      const p=sidePoint(u,s*off),i=sidePoint(u,s*(off-1)),ox=i.x-p.x,oz=i.z-p.z,thick=smooth(-.25,.5,noise(u*.42+9,s*5.3))
      for(let k=floor((2.6+8*thick)*share+rnd()),m=k-1-floor(1.7*rnd());k-->0;){
        const rim=k>=m,t=rim?.02+.16*rnd():rnd()**2.2*room,along=(rnd()-.5)*1.5,X=p.x+ox*t-oz*along,Z=p.z+oz*t+ox*along,y=suolo(X,Z);if(!(y>-1e8)||faceAt(u,s,y+.04)<off-t)continue // (or inside the rock)
        const [sx,sz]=slope(X,Z),q=1/hypot(sx,1,sz);if(!(hypot(sx,sz)<.9))continue
        put(X,y,Z,-sx*q,-sz*q,rim?.035+.12*rnd()**2:(.018+.05*rnd()**2.4)*(rnd()<.07?1.9:1),1,10,.8+.36*rnd(),kindOf(SCREE,rnd()))
      }
    }
  }
  // a field too rich for the budget is thinned all over, not cut off halfway
  while(pour(),heaps(),crumb(),n>=MOST*STRIDE&&share>.1)share*=.6
  // the survey's own rocks make way
  let keep=0
  for(let i=19;i<items.length;i+=STRIDE)if(!loose(items[i]))keep+=STRIDE
  const all=new Float32Array(keep+n)
  let o=0
  for(let i=0;i<items.length;i+=STRIDE)if(!loose(items[i+19])){all.set(items.subarray(i,i+STRIDE),o);o+=STRIDE}
  all.set(out.subarray(0,n),o)
  return all
}

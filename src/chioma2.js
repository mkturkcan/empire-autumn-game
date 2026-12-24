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
import {kinds,clamp,smooth,mix,add,sub,dot,cross,len,norm,lerp,UP,jit,random,lightField,curve,builder,tube,card,lontana,snella,stuoia} from './chioma-base.js'
import {conifer} from './conifere.js'
import {rich,apparecchio} from './leggero.js'
export {kinds,pineForm,habits,firForm,turned,dipped} from './chioma-base.js'
const {sin,cos,sqrt,abs,min,max,PI,pow,exp,floor,ceil,round,hypot,atan2}=Math

// The birch's seed was picked for a crown without a hole right through it.
const seeds=[5501,5501,5506]
// How a species sets its twigs along a branch: step (m), pairs or single, angle
// to the branch, how far they rise or hang, share of the branch that is bare.
const twigs=[
  {step:.132,pair:false,ang:.95,lift:.18,bare:.26,per:3.7,len:.94,bent:.62},
  {step:.17,pair:true,ang:.92,lift:.12,bare:.26,per:3.3,len:.95,bent:.36},
  {step:.112,pair:false,ang:.8,lift:-.42,bare:.14,per:3.8,len:.9,bent:.42}
]
// The thick limbs of a near crown bend, they have no elbows: a point more between
// every two, on the curve through all of them.
function smoothed(b){
  const f=(a,c)=>a.map?a.map((x,i)=>(x+c[i])/2):(a+c)/2,o={...b,pts:[],rad:[],flex:[],vento:[]},n=b.pts.length
  for(let i=0;i<n;i++){
    for(const k of ['pts','rad','flex','vento'])o[k].push(b[k][i]);if(i===n-1)break
    const p=b.pts,a=p[max(0,i-1)],d=p[min(n-1,i+2)];o.pts.push(p[i].map((x,j)=>.5625*(x+p[i+1][j])-.0625*(a[j]+d[j])));for(const k of ['rad','flex','vento'])o[k].push(f(b[k][i],b[k][i+1]))
  }
  return o
}
// a bend is spread over a metre, never in one point (the ends stay)
const relaxed=pts=>{for(let q=0;q<2;q++){const o=pts.slice();for(let i=1;i<pts.length-1;i++)pts[i]=o[i].map((x,j)=>.5*x+.25*(o[i-1][j]+o[i+1][j]))}return pts}
export function broad(slot,seed=seeds[slot]){
  const k=kinds[slot],w=twigs[slot],R=random(seed+slot*7919),hero=builder(),mid=builder(),code=slot===2?1:slot*.1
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
    const gap=(a,b)=>hypot(a.c[0]-b.c[0],(a.c[1]-b.c[1])/k.flat,a.c[2]-b.c[2])-(a.r+b.r)*.95,group=new Map()
    const walk=(q,g)=>{const l=[q];while(l.length){const a=l.pop();if(group.has(a))continue;group.set(a,g);for(const b of puffs)if(!group.has(b)&&gap(a,b)<=1e-6)l.push(b)}}
    puffs.forEach((q,i)=>group.has(q)||walk(q,i))
    const size=new Map();for(const g of group.values())size.set(g,(size.get(g)??0)+1)
    if(size.size<2)break
    const main=[...size].sort((a,b)=>b[1]-a[1])[0][0]
    for(const [g] of size){if(g===main)continue
      let best=null,least=1e9;for(const a of puffs)if(group.get(a)===g)for(const b of puffs)if(group.get(b)===main){const e=gap(a,b);if(e<least){least=e;best=[a,b]}}
      const v=sub(best[1].c,best[0].c),L=hypot(v[0],v[1]/k.flat,v[2]),m=(least+.02)/L;for(const a of puffs)if(group.get(a)===g)a.c=add(a.c,v,m)}
  }
  // --- skeleton: trunk, then every mass joins the nearest wood that can
  // reach it upward; the girth follows the masses carried (pipe model).
  // (the tip ends inside the topmost mass, not as a bare spike above it)
  const peak=min(k.top,max(...puffs.map(q=>q.c[1]))+.35),nodes=[],trunk=[],ys=[]
  // (the foot with its roots is a mesh of its own, radici.js; the pole runs on into the ground)
  for(let y=-.8;y<peak;y+=.6)ys.push(y)
  if(peak-ys.at(-1)<.3)ys.pop();ys.push(peak)
  let sway=[0,0,0]
  ys.forEach((y,i)=>{
    const t=clamp((y-k.bole)/(peak-k.bole))
    if(y>k.bole)sway=add(sway,[(R()-.5)*k.crook*.5,0,(R()-.5)*k.crook*.5])
    nodes.push({p:[sway[0],y,sway[2]],up:i-1,load:0,t,trunk:true,d:UP,s:0,limb:0});trunk.push(i)
  })
  const order=puffs.map((q,i)=>({q,i,e:hypot(q.c[0],q.c[2])+.25*abs(q.c[1]-k.bole-2)})).sort((a,b)=>a.e-b.e)
  // s: metres along the wood from the trunk, limb: its number (for the wind)
  const branches=[],starts=[],limbs=[0],grow=(p,up,d,o)=>{const u=nodes[up];nodes.push({p,up,load:0,d,s:u.s+len(sub(p,u.p)),limb:u.trunk?limbs.length-1:u.limb,...o});return nodes.length-1}
  for(const {q} of order){
    let best=-1,cost=1e9
    nodes.forEach((n,i)=>{
      if(n.p[1]<k.bole-.3||n.past)return
      const v=sub(q.c,n.p),L=len(v);if(L<.35)return
      const rise=v[1]/L,want=k.airy?.45:.35
      // (nor beside a limb that leaves there already, like two pipes: it joins that one)
      const twin=n.trunk&&starts.some(o=>abs(o[0]-n.p[1])<1.3&&o[1]*v[0]+o[2]*v[2]>.8*hypot(v[0],v[2]))?1.5:0
      const e=L*(1+1.5*max(0,want-rise)**1.3)+(n.trunk?0:.35)+(n.trunk&&n.t>.8?1.2:0)+twin
      if(e<cost){cost=e;best=i}
    })
    const n=nodes[best],v=norm(sub(q.c,n.p)),L=len(sub(q.c,n.p)),segs=max(3,round(L/.5))
    // low limbs go out level and turn up toward the light, high ones start steeply
    const h=n.trunk?smooth(k.bole,k.height*.8,n.p[1]):0,out=norm(add(add(v,n.d,.3+.45*h),n.trunk?[v[0]*(1-.7*h),.05+.5*h,v[2]*(1-.7*h)]:UP,.34)),pts=relaxed(curve(n.p,q.c,out,R,k.crook*(n.trunk&&!k.airy?2.3:1.25),segs)),ids=[best]
    // (its own weight bends a long low limb down before the tips rise again)
    if(n.trunk&&!k.airy)for(let i=1;i<pts.length-1;i++)pts[i][1]-=L*.075*(1-h)*sin(PI*pow(i/(pts.length-1),.8))
    if(n.trunk){limbs.push(0);const h=hypot(v[0],v[2])||1;starts.push([n.p[1],v[0]/h,v[2]/h])}
    for(let i=1;i<pts.length;i++)ids.push(grow(pts[i],ids.at(-1),norm(sub(pts[i],pts[i-1]))))
    // the bough runs on through its mass, a little up and out
    if(!q.inner){
      const d0=nodes[ids.at(-1)].d,ex=norm(add(add(d0,q.d,.38),UP,k.airy?.05:.12)),l=q.r*.62;let p=q.c
      for(let i=1;i<3;i++){p=add(add(p,ex,l/2),jit(R,.05));ids.push(grow(p,ids.at(-1),ex,{past:true}))}
    }
    q.path=ids;branches.push({ids,main:n.trunk,q})
    for(let j=ids.at(-1);j>=0;j=nodes[j].up)nodes[j].load+=q.r*q.r
  }
  const total=nodes[0].load,rad=n=>max(.009,k.r0*(k.airy?.62:.8)*pow(n.load/total,.52))
  const boleR=trunk.map(i=>{const n=nodes[i];return n.p[1]<k.bole?k.r0*(1-.18*clamp(n.p[1]/k.bole)):max(.014,k.r0*(k.airy?.9:.82)*pow(max(.004,n.load/total),k.airy?.6:.46))})

  // (it gives off a limb over a metre of its length, not in one step)
  for(let q=0;q<3;q++)for(let i=boleR.length-2,b=boleR.slice();i>0;i--)if(nodes[trunk[i]].p[1]>2)boleR[i]=min(boleR[i-1],.25*b[i-1]+.5*b[i]+.25*b[i+1])
  // how whippy each limb is: by the girth it starts with
  for(const b of branches)if(b.main){const a=nodes[b.ids[1]];limbs[a.limb]=clamp(1-rad(a)/.11,0,.98)}
  const bow=(n,y=0,arm=0,phase=0)=>[n.s,y,n.trunk?0:n.limb+limbs[n.limb],arm+phase]

  // --- side branches and twigs. A mass is a bough with its side branches, and
  // leaves stand on nothing but the twigs of these: so every leaf hangs on wood,
  // masses are flat fans with air and dark twigs between them.
  const sprigs=[],arms=[],R0=R
  const twig=(p,d,plane,o={},R=R0)=>{
    const l=(o.l??1)*w.len*.6*(.82+.34*R())
    sprigs.push({p,d:norm(d),face:norm(add(plane,jit(R,o.roll??.75))),l,dead:o.dead,m:add(p,norm(d),l*.55),shade:o.shade??.9+.2*R(),fold:.2+.45*R(),vento:bow(o.n,o.y,o.arm,.01+.98*R()),grumo:o.grumo})
  }
  for(const q of puffs){
    const F=k.flat,path=q.path.map(i=>nodes[i].p),end=path.length-1
    const on=(d,e)=>[q.c[0]+d[0]*q.r*e,q.c[1]+d[1]*q.r*F*e,q.c[2]+d[2]*q.r*e]
    const head=norm(sub(path[end],path[max(0,end-2)])),n=q.inner?3:round(1.6+w.per*q.r)
    for(let i=0;i<n;i++){
      // target points over the upper three quarters of the mass, denser outward
      const z=.86-1.32*(i+.5)/n,a=i*2.39996+R()*1.1,r=sqrt(max(0,1-z*z)),d0=[r*cos(a),z,r*sin(a)],d=q.inner?d0:norm(add(d0,q.d,.34)),to=on(d,.8+.16*R())
      // it leaves the bough where a branch would: behind the target, at an angle
      let best=end,cost=1e9
      for(let j=max(0,end-7);j<=end;j++){const v=sub(to,path[j]),L=len(v),c=dot(v,norm(sub(path[min(end,j+1)],path[max(0,j-1)])))/max(L,1e-3),e=L*(1+1.6*max(0,.45-c))+(L<.4?2:0)+R()*.12;if(e<cost){cost=e;best=j}}
      bough(path[best],to,head,nodes[q.path[best]],q,R)
    }
  }
  // One side branch with its twigs, from wood at b to a point in the leaves.
  function bough(b,to,head,fork,q,R){
      const v=sub(to,b),L=len(v);if(L<.3)return
      const pts=curve(b,to,norm(add(norm(v),head,.5)),R,w.bent*1.6,max(3,round(L/.3))),along=norm(v),plane=norm(add(add(UP,q.d,.55),jit(R,.4)))
      // (one number for a branch and all of its twigs, near and middle: it goes over
      // from one level to the other as a whole, vegetation.js keep)
      const r0=.0055+.0065*L,arm=arms.length+1,shade=.9+.2*R(),same={n:fork,arm,shade,grumo:rich?q.c:null}
      arms.push({pts,L,r0,along,plane,q,shade,n:fork,arm})
      const m=pts.length-1,at=t=>{const f=clamp(t)*m,j=min(m-1,floor(f));return {p:lerp(pts[j],pts[j+1],f-j),d:norm(sub(pts[j+1],pts[j]))}}
      let side=R()<.5?1:-1
      for(let s=w.bare*L*(.7+.6*R());s<L-.05;s+=w.step*(.7+.6*R())){
        const t=s/L,g=at(t);side=-side
        for(const sd of w.pair?[1,-1]:[side]){
          if(R()<.1)continue
          const u=norm(cross(plane,g.d)),an=w.ang*(1-.35*t)*(.72+.56*R())
          twig(g.p,add(add(add(g.d.map(x=>x*cos(an)),u,sd*sin(an)),plane,(R()-.42)*.55),UP,w.lift),plane,{l:.78+.3*(1-t),y:s,...same},R)
        }
      }
      const g=at(1);twig(g.p,add(add(g.d,UP,w.lift),jit(R,.18)),plane,{y:L,...same},R);if(!k.airy||R()<.5)twig(g.p,add(add(g.d,norm(cross(plane,g.d)),side*.6),UP,w.lift*.6),plane,{y:L,...same},R)
  }
  // The outer half of a limb is never bare on its way to its mass: small side
  // branches stand on it. Without them long arches crossed the crown like wire.
  const spare=random(seed^0x2f6b)
  for(const b of branches){
    const n=b.ids.map(i=>nodes[i]),end=n.length-1;let last=-9
    for(let j=max(2,ceil(end*.34));j<end-1;j++){
      const g=norm(sub(n[j+1].p,n[j-1].p)),u=norm(cross(g,UP)),sd=spare()<.5?1:-1,l=(k.airy?.55:.7)+.6*spare(),up=.25+.5*spare(),go=spare()
      if(n[j].s-last<.8||go>.72||arms.some(a=>dot(sub(a.pts[a.pts.length>>1],n[j].p),sub(a.pts[a.pts.length>>1],n[j].p))<.42*.42))continue
      last=n[j].s
      const d=norm(add(add(g.map(x=>x*.75),u,sd*(.6+.5*spare())),UP,up));bough(n[j].p,add(n[j].p,d,l),g,n[j],{c:n[j].p,r:l,d},spare)
    }
  }
  // Dead twigs on the inner limbs, where the light no longer reaches.
  const dice=random(seed^0x51ab)
  for(const b of branches){
    const path=b.ids.map(i=>nodes[i].p),L=path.length-1
    for(let j=1;j<L-2;j++)if(dice()<(b.main?.5:.28)){
      const g=norm(sub(path[j+1],path[j])),u=norm(cross(g,UP)),a=dice()*6.28
      twig(path[j],add(add(g.map(x=>x*.55),u,cos(a)),UP,.35*sin(a)+.1),norm(add(UP,g,.4)),{dead:true,l:.8+.45*dice(),n:nodes[b.ids[j]]})
    }
  }
  // --- light: leaf area on a grid, from the twigs as they stand
  const m=max(k.radii[0],k.radii[2])+1.8,n3=36,lo=[-m,k.bole-1.8,-m],hi=[m,k.height+1.4,m],area=new Float32Array(n3**3),st=[0,1,2].map(j=>(hi[j]-lo[j])/n3),cell=st[0]*st[1]*st[2]
  for(const s of sprigs){if(s.dead)continue
    const f=[0,1,2].map(j=>(s.m[j]-lo[j])/st[j]-.5),i0=f.map(floor)
    for(let c=0;c<8;c++){const i=[0,1,2].map(j=>i0[j]+(c>>j&1)),wt=[0,1,2].reduce((x,j)=>x*(c>>j&1?f[j]-i0[j]:1-f[j]+i0[j]),1);if(i.every(x=>x>=0&&x<n3))area[(i[2]*n3+i[1])*n3+i[0]]+=wt*s.l*s.l*k.leafy/cell}
  }
  const light=lightField(p=>{const i=[0,1,2].map(j=>min(n3-1,max(0,floor((p[j]-lo[j])/st[j]))));return min(2.2,area[(i[2]*n3+i[1])*n3+i[0]])},lo,hi,n3)
  // --- wood
  const rim=trunk.map(i=>nodes[i].p),knots=branches.filter(b=>b.main).map(b=>{const p=nodes[b.ids[0]].p,q=nodes[b.ids[1]].p;return [p[1],atan2(q[2]-p[2],q[0]-p[0]),rad(nodes[b.ids[1]])]})
  tube(hero,{pts:rim,rad:boleR,flex:trunk.map(()=>0),order:0,knots,verso:rich},16,code,k,light,1)
  tube(mid,{pts:rim,rad:boleR,flex:trunk.map(()=>0),order:0,knots,piede:rich},8,code,k,light,1,2)
  // As many sides as the girth needs, as far as it has it: a limb as thick as an arm runs
  // out into a twig, and drew its nine sides every 12 cm to the tip (a third of all
  // triangles beside the road).
  const stick=(o,sh)=>{
    const thick=o.rad.findIndex(r=>r<.1),cut=(q,a,b)=>({...q,pts:q.pts.slice(a,b),rad:q.rad.slice(a,b),flex:q.flex.slice(a,b),vento:q.vento.slice(a,b)}),of=r=>r>.07?9:r>.03?6:r>.012?4:3
    let g=o.rad[0]>.028?smoothed(o):o
    if(thick>1){const j=2*thick+1,a=smoothed(cut(g,0,j)),b=cut(g,j,1e9);g={...g};for(const q of ['pts','rad','flex','vento'])g[q]=[...a[q],...b[q]]}
    let on
    for(let a=0,n=g.pts.length;a<n-1;){const s=of(g.rad[a]);let b=a+1;while(b<n-1&&of(g.rad[b])===s)b++;on=tube(hero,{...cut(g,a,b+1),on},s,code,k,light,sh);a=b}
  }
  const forks=new Set(branches.map(b=>b.ids[0]))
  for(const b of branches){
    const root=nodes[b.ids[0]],pts=b.ids.map(i=>nodes[i].p),stout=root.trunk?boleR[trunk.indexOf(b.ids[0])]:root.r??rad(root),rs=b.ids.map((i,j)=>j?rad(nodes[i]):min(rad(nodes[b.ids[1]])*1.2,stout*.93))
    // Between two forks the wood carries the same load, so a limb without a fork
    // was a pipe with a sawn end: it tapers on its way, most on the last stretch.
    const end=pts.length-1
    for(let j=1,a=0;j<=end;j++){
      if(j<end&&nodes[b.ids[j+1]].load===nodes[b.ids[j]].load)continue
      const by=j===end&&!forks.has(b.ids[end])?.72:k.airy?.2:1-exp(-(nodes[b.ids[j]].s-nodes[b.ids[a]].s)/5.5)
      for(let i=a+1;i<=j;i++)rs[i]=min(rs[i-1],max(.006,rs[i]*(1-by*(i-a)/(j-a))))
      a=j
    }
    b.ids.forEach((i,j)=>{if(j)nodes[i].r=rs[j]})
    const flex=pts.map((p,j)=>.1+.35*j/pts.length),o={pts,rad:rs,flex,order:1,vento:b.ids.map((i,j)=>j||!nodes[i].trunk?bow(nodes[i]):[0,0,nodes[b.ids[1]].limb+limbs[nodes[b.ids[1]].limb],0])},sh=.88+.2*R()
    // A limb grows out of the wood that bears it: it begins below the fork, inside,
    // or its sawn end stood beside a steep fork.
    const back=nodes[root.up]
    if(rs[0]>.02&&back){const v=sub(back.p,root.p),L=len(v)||1;pts.unshift(add(root.p,v,min(1,(2.2*rs[0]+.04)/L)));rs.unshift(rs[0]*.8);flex.unshift(flex[0]);o.vento.unshift(o.vento[0])}
    if(root.trunk){
      const presso=p=>{
        let i=1;while(i<trunk.length-1&&nodes[trunk[i]].p[1]<p[1])i++
        const a=nodes[trunk[i-1]].p,c=nodes[trunk[i]].p,t=clamp((p[1]-a[1])/(c[1]-a[1]||1)),x=p[0]-mix(a[0],c[0],t),z=p[2]-mix(a[2],c[2],t),d=hypot(x,z)||1
        return [x/d,z/d,d/mix(boleR[i-1],boleR[i],t)]
      }
      o.skin=p=>{const [x,z,q]=presso(p);return [[x,.08,z],.85*smooth(2.1,1.05,q)]};o.nodo=p=>presso(p)[2]
    }else o.nodo=p=>len(sub(p,root.p))/max(.01,stout)
    stick(o,sh)
    // (the limbs of a birch are thin: with the maple's limit its crown at 60 m
    // hung on a bare pole)
    // (Every second ring. Out of the pole a limb starts at the fork itself, hidden in the wood: from the point below it the short row of rings ran up along the
    // pole and turned off half a metre out, like a pipe.)
    if(rs[0]>(k.airy?.0145:.028)){
      // (A thick limb takes the curve of the near one: with a straight line from every second point to the next it had elbows, and with five sides it was a beam.)
      const from=root.trunk&&pts.length>b.ids.length?1:0,q0={...o,pts:pts.slice(from),rad:(k.airy?rs.map(r=>max(r,.015)):rs).slice(from),flex:flex.slice(from),vento:o.vento.slice(from),tondo:rs[0]>.045?.35:0,forca:!root.trunk&&pts.length>b.ids.length},grosso=rich&&rs[0]>.055,q=grosso?{...smoothed(q0),tondo:.3}:q0
      tube(mid,q,grosso&&rs[0]>.09?6:rs[0]>.055?5:rs[0]>.04?4:3,code,k,light,sh,2)
    }
  }
  // Side branches on the bare inner half of a limb, without leaves, for it is too dark there: a limb that ran to its leaves without a single one was a pipe.
  const legna=random(seed^0x77e1)
  if(!k.airy)for(const b of branches){
    if(!b.main)continue
    const n=b.ids.map(i=>nodes[i]),L=n.at(-1).s;let at=.5+.6*legna(),side=legna()<.5?1:-1
    for(let q=0;q<3&&at<min(.6*L,4.4);q++,at+=.75+.95*legna()){
      const j=n.findIndex(x=>x.s>=at);if(j<1||j>=n.length-2)break
      const r1=n[j].r??rad(n[j]),g=norm(sub(n[j+1].p,n[j-1].p)),u=norm(cross(g,UP)),l=.8+1.1*legna(),r0=min(.5*r1,.011+.013*l);side=-side
      const ramo=(p,d,l,r,sides,num,sh,fork)=>{
        const pts=[p];for(let i=1;i<=num;i++){d=norm(add(add(d,jit(legna,.3)),UP,.07));pts.push(add(pts[i-1],d,l/num))}
        const o={pts,rad:pts.map((_,i)=>mix(r,.0032,pow(i/num,.8))),flex:pts.map((_,i)=>.3+.3*i/num),order:2,vento:pts.map((_,i)=>bow(n[j],l*i/num)),nodo:fork?null:p=>len(sub(p,n[j].p))/max(.01,r1)}
        tube(hero,o,sides,code,k,light,sh);return o
      }
      const o=ramo(n[j].p,norm(add(add(g.map(x=>x*(.3+.5*legna())),u,side*(.7+.4*legna())),UP,-.25+.8*legna())),l,r0,4,5,.9+.2*legna())
      if(rich&&r0>.012)tube(mid,{...o,nodo:null},3,code,k,light,1,3)
      for(const i of [2,3]){const d=norm(sub(o.pts[i+1],o.pts[i-1])),v=norm(cross(d,add(UP,jit(legna,.8)))),s=i&1?1:-1;ramo(o.pts[i],norm(add(add(d,v,s*(.7+.4*legna())),UP,.2)),l*(.3+.25*legna()),o.rad[i]*.62,3,3,.9,true)}
    }
  }
  for(const a of arms){
    const m=a.pts.length-1
    tube(hero,{pts:a.pts,rad:a.pts.map((_,j)=>mix(a.r0,.0035,j/m)),flex:a.pts.map((_,j)=>.35+.4*j/m),order:3,vento:a.pts.map((_,j)=>bow(a.n,a.L*j/m,a.arm))},3,code,k,light,a.shade)
    // middle distance: the same branch with all of its twigs in one card
    const l=(a.L+.46)*1.04,p=add(a.pts[0],a.along,-.02)
    card(mid,{p,d:norm(sub(a.pts[m],a.pts[0])),long:l,wide:l*(.96+.1*R()),face:norm(add(a.plane,jit(R,.35))),cell:[k.row,R()<.5?2:3],kind:1.8,base:.7,sag:.06,shade:a.shade,dim:.98,round:.2,vento:bow(a.n,0,a.arm,.5),grumo:rich?a.q.c:null},light,R)
  }
  hero.legno=hero.idx.length
  const parts=[]
  for(const s of sprigs){
    const j=floor(R()*8),at=hero.idx.length
    card(hero,{p:s.p,d:s.d,long:s.l,wide:s.l,face:s.face,cell:[k.row,s.dead?0:j>>2,(j&1)*.5,(j>>1&1)*.5,.5,.5],kind:s.dead?2.2:2,fold:s.dead?0:s.fold,base:.5,sag:.12,dim:1,round:.25,shade:s.shade,vento:s.vento,grumo:s.grumo},light,R);parts.push(hero.idx.slice(at))
  }
  // (in no order: a small preset draws only the first part of them, conifere.js dirada)
  hero.idx.length=hero.legno;while(parts.length)hero.idx.push(...parts.splice(floor(dice()*parts.length),1)[0])
  return {hero,mid,k,puffs,sprigs,arms,branches}
}
export function chioma(slot){
  const {hero,mid,k,puffs,boughs}=slot<3?broad(slot):conifer(slot)
  const g=hero.geometry()
  g.userData.middle=mid.geometry()
  g.userData.middle.userData.lontana=lontana(mid,slot===2?.02:.045)
  if(rich&&apparecchio.fine<1)g.userData.middle.userData.media=lontana(mid,slot===2?.012:.02,.09) // (a picture of fewer rows: between the two, grove-view.js MEDIA)
  g.userData.middle.userData.fronde=mid.fronde
  g.userData.elenchi=hero.elenchi
  if(rich&&slot===4)g.userData.middle.userData.stuoia=stuoia(g.userData.middle,1.6)
  if(rich&&slot<3){g.userData.snella=snella(hero,.012,.022/apparecchio.fine);const m=new Set();for(const [st,sides,n] of mid.canne)for(let i=0;i<n*(sides+1);i++)m.add(st+i);g.userData.middle.userData.sola=mid.idx.filter(i=>m.has(i))} // (sola: the middle mesh without its boughs, as long as the leaves are the near ones)
  g.userData.legno=hero.legno // indices of the wood; what follows can be thinned (conifere.js dirada)
  g.userData.counts={masses:(puffs||boughs).length,near:hero.idx.length/3,middle:mid.idx.length/3}
  return g
}

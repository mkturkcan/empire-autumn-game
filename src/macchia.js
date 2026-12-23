// Macchia • the shrub layer of the real roads: hobblebush, witch hazel, beech
// and maple whips, blackberry canes, sumac, blueberry, laurel, and the ferns.
//
//  Habit. Every plant is built the way it grows: shoots from the root, side
//  shoots from the shoots, leaves in pairs or by turns along the twigs, laid
//  flat to the light. Leaves have their true size (blueberry 3 cm, beech 8,
//  hobblebush 15); a taller plant has more reach, not bigger leaves. How much
//  sky and sun gets through the crown to each leaf is worked out once, along
//  six directions, and kept with the leaf (see shade()).
//  Place. The processor deals out candidates per 80 m of road, clear of signs,
//  bridges and other roads. Whether one stands there the card decides from the
//  maps of the grass (prato.js), which are drawn from the ground itself: so a
//  plant stands on the ground as it is, whatever built it.
//  Distance. Leaves are stored in random order. Farther off fewer of them are
//  drawn, each a little larger, so the crown stays equally closed and nothing
//  pops; the three meshes per plant only differ in how many they can hold.
import * as T from 'three'
import {common} from './light.js'
import {ventoGLSL} from './vento.js'
import {CHUNK,LENGTH,PAVE,real,random,noise,ranges,bridges,sidePoint,offRoad,smooth} from './route.js'
import {signPocket} from './sign-sites.js'
import {rasato} from './stima.js'
import {STRIDE} from './scatter.js'

const {sin,cos,PI,hypot,max,min,abs,floor,exp,sqrt}=Math,TAU=2*PI
const unit=v=>{const l=hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const byte=x=>max(-127,min(127,Math.round(x*127))),part=x=>max(0,min(255,Math.round(x*255)))

class Cespo{
  constructor(seed){this.r=random(seed);this.leaves=[];this.wood=[];this.fronds=[]}
  // A shoot from p towards dir that bends as it grows; wobble: the zigzag of the nodes.
  shoot(p,dir,len,n,bend=[0,0,0],wobble=.12){
    const q=[p],r=this.r;let d=unit(dir)
    for(let i=0;i<n;i++){
      d=unit([d[0]+bend[0]/n+(r()-.5)*wobble,d[1]+bend[1]/n+(r()-.5)*wobble*.7,d[2]+bend[2]/n+(r()-.5)*wobble])
      p=add(p,d,len/n);q.push(p)
    }
    return q
  }
  at(q,t){
    const x=min(.9999,max(0,t))*(q.length-1),i=floor(x),f=x-i,a=q[i],b=q[i+1]
    return {p:[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f],d:unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]])}
  }
  // rank: 0 stays to the last, 1 goes first with the distance. tone 0..1: dark to pale bark.
  stick(q,r0,r1,tone=.4,rank=0){this.wood.push({q,r0,r1,tone,rank})}
  leaf(p,axis,up,len,wide,hue,kind=.5){
    const a=unit(axis),d=up[0]*a[0]+up[1]*a[1]+up[2]*a[2]
    this.leaves.push({p,a,n:unit([up[0]-a[0]*d,up[1]-a[1]*d,up[2]-a[2]*d]),len,wide,hue,kind})
  }
  // Leaves along a twig: by turns (or in pairs) left and right, in the plane of the spray.
  spray(q,{from=.15,gap=.05,len=.08,wide=.6,hue=()=>this.r(),out=.95,ahead=.55,droop=.25,pair=false,tilt=.35,end=true,stalk=0,wild=0}){
    const r=this.r;let L=0;for(let i=1;i<q.length;i++)L+=hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1],q[i][2]-q[i-1][2])
    const n=max(1,Math.round(L*(1-from)/gap))
    for(let j=0;j<=n;j++){
      const last=j===n,{p,d}=this.at(q,from+(1-from)*(j+(last?0:(r()-.5)*.5))/n),side=unit(cross(d,[0,1,0]))
      if(last&&!end)break
      for(const s of last?[0]:pair?[-1,1]:[j&1?1:-1]){
        const a=unit([side[0]*s*out+d[0]*ahead+(r()-.5)*wild,side[1]*s*out+d[1]*ahead-droop*(.3+r())+(r()-.5)*wild,side[2]*s*out+d[2]*ahead+(r()-.5)*wild])
        if(stalk)this.stick([p,add(p,a,stalk)],.0013,.001,.3,.8)
        this.leaf(add(p,a,stalk||.006),a,[(r()-.5)*tilt*2+side[0]*s*.12,1,(r()-.5)*tilt*2+side[2]*s*.12],len*(.62+.6*r())*(1-.25*abs(j/n-.55)),wide*(.88+.24*r()),hue())
      }
    }
  }
  // A frond: rachis q, half width w(t), lying flat across it.
  frond(q,wide,hue,face=[0,1,0],rank=0){this.fronds.push({q,wide,hue,face,rank})}
  // How freely light passes from each leaf outwards: extinction along six
  // axes through a grid of leaf area, kept as mean and slope per axis.
  shade(){
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],G=13,all=this.leaves
    for(const l of all)for(let i=0;i<3;i++){lo[i]=min(lo[i],l.p[i]-.05);hi[i]=max(hi[i],l.p[i]+.05)}
    const c=[0,1,2].map(i=>max(.04,(hi[i]-lo[i])/G)),v=new Float32Array(G*G*G),cell=(x,y,z)=>{const i=floor((x-lo[0])/c[0]),j=floor((y-lo[1])/c[1]),k=floor((z-lo[2])/c[2]);return i<0||j<0||k<0||i>=G||j>=G||k>=G?-1:(k*G+j)*G+i}
    for(const l of all){const m=add(l.p,l.a,l.len*.5),k=cell(...m);if(k>=0)v[k]+=l.len*l.len*l.wide*.62}
    const K=.5/(c[0]*c[1]*c[2])
    const look=(p,x,y,z)=>{const st=x?c[0]:y?c[1]:c[2];let t=0;for(let i=1;i<=G;i++){const k=cell(p[0]+x*st*i,p[1]+y*st*i,p[2]+z*st*i);if(k<0)break;t+=v[k]*K*st}return exp(-t)}
    this.veil=p=>{
      if(!all.length)return [1,0,0,0]
      const a=[look(p,1,0,0),look(p,-1,0,0),look(p,0,1,0),look(p,0,-1,0),look(p,0,0,1),look(p,0,0,-1)]
      return [(a[0]+a[1]+a[2]+a[3]+a[4]+a[5])/6,(a[0]-a[1])/2,(a[2]-a[3])/2,(a[4]-a[5])/2]
    }
  }
  // Leaves first (the shader reads the corner from the vertex number), then
  // fronds and wood. Index the other way round: wood always, leaves by rank.
  geometry(){
    this.shade()
    const r=this.r,L=this.leaves,pos=[],asse=[],piano=[],foglia=[],ombra=[],parts=[],leafy=[]
    for(let i=L.length-1;i>0;i--){const j=floor(r()*(i+1));[L[i],L[j]]=[L[j],L[i]]}
    const put=(p,a,k,n,f,x,y,z,w,o)=>{pos.push(p[0],p[1],p[2]);asse.push(byte(a[0]),byte(a[1]),byte(a[2]),byte(k));piano.push(byte(n[0]),byte(n[1]),byte(n[2]),byte(f));foglia.push(part(x),part(y),part(z),part(w));ombra.push(byte(o[0]),byte(o[1]),byte(o[2]),byte(o[3]));return pos.length/3-1}
    L.forEach((l,i)=>{
      const o=this.veil(add(l.p,l.a,l.len*.5)),f=r()
      for(let k=0;k<4;k++)put(l.p,l.a,l.kind,l.n,f,l.len/.5,l.wide/1.5,l.hue,i/L.length,o)
      leafy.push(4*i,4*i+1,4*i+2,4*i+1,4*i+3,4*i+2)
    })
    for(const {q,wide,hue,face,rank} of this.fronds){
      let last=-1;const n=q.length-1,wood=[];parts.push({wood,rank,blade:true})
      q.forEach((p,i)=>{
        const t=i/n,d=unit(add(q[min(n,i+1)],q[max(0,i-1)],-1)),s=unit(cross(d,face)),up=cross(s,d),o=this.veil(p)
        const a=put(add(p,s,-wide),s,.25,up,rank,0,t,hue,rank,o);put(add(p,s,wide),s,.25,up,rank,1,t,hue,rank,o)
        if(i)wood.push(last,last+1,a,last+1,a+1,a)
        last=a
      })
    }
    for(const {q,r0,r1,tone,rank} of this.wood){
      let last=-1;const n=q.length-1,wood=[],rings=[];parts.push({wood,rank,rings})
      q.forEach((p,i)=>{
        const t=i/n,d=unit(add(q[min(n,i+1)],q[max(0,i-1)],-1)),s=unit(cross(d,abs(d[1])>.8?[1,0,0]:[0,1,0])),u=cross(s,d),R=r0+(r1-r0)*t,o=this.veil(p)
        let first=-1
        for(let k=0;k<3;k++){const w=k*TAU/3,a=add([s[0]*cos(w),s[1]*cos(w),s[2]*cos(w)],u,sin(w)),j=put(p,a,0,a,0,R/.05,t,tone,rank,o);if(!k)first=j}
        if(i)for(let k=0;k<3;k++){const a=last+k,b=last+(k+1)%3,c=first+k,e=first+(k+1)%3;wood.push(a,c,b,b,c,e)}
        last=first;rings.push(first)
      })
    }
    // A shoot for the distance: every second ring from 20 m on (a bend of a finger's breadth, under a
    // pixel), from 50 m every third and two of the three sides. Round wood was half of all triangles.
    const lontano=(o,step,sides)=>{
      const w=[],R=o.rings,n=R.length-1
      for(let i=0;i<n;){const j=min(n,i+step),l=R[i],f=R[j];for(let k=0;k<sides;k++){const e=(k+1)%3;w.push(l+k,f+k,l+e,l+e,f+k,f+e)}i=j}
      return w
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('asse',new T.Int8BufferAttribute(asse,4,true));g.setAttribute('piano',new T.Int8BufferAttribute(piano,4,true))
    g.setAttribute('foglia',new T.Uint8BufferAttribute(foglia,4,true));g.setAttribute('ombra',new T.Int8BufferAttribute(ombra,4,true))
    // The index from d metres on (limits as in foglio() below); e: the same for the leaves alone.
    g.userData={leaves:L.length,from:(d,e=d)=>{const keep=share(e),stay=min(1,TWIGS/max(d,.01));return new T.Uint16BufferAttribute(parts.filter(o=>o.rank<=(o.blade?keep*1.4:stay)).flatMap(o=>!o.rings||d<20?o.wood:lontano(o,d<50?2:3,d<50?3:2)).concat(leafy.slice(0,6*Math.ceil(L.length*keep))),1)}}
    if(pos.length>196605)throw Error('macchia: too many corners')
    return g
  }
}

// ---- the plants, in metres ----
const round=(i,n,r,k=.8)=>i/n*TAU+(r()-.5)*k
// Hobblebush: a few long shoots that lean over and root again; round leaves
// as big as a hand, in pairs, flat to the light.
function hobble(K){
  const r=K.r,n=8
  for(let i=0;i<n;i++){
    const a=round(i,n,r,1.1),o=[cos(a),0,sin(a)],lean=.35+.7*r(),L=.8+.85*r()
    const q=K.shoot([o[0]*.06,0,o[2]*.06],[o[0]*lean,1,o[2]*lean],L,7,[o[0]*.55,-.3,o[2]*.55],.16)
    K.stick(q,.0075,.0032,.35,0)
    const tint=r()
    const big={gap:.118,len:.145,wide:.95,pair:true,droop:.42,ahead:.3,tilt:.45,stalk:.034,hue:()=>min(1,max(0,tint*.7+.3*r()))}
    K.spray(q,{...big,from:.45})
    for(let j=0;j<4;j++){
      const {p,d}=K.at(q,.35+.16*j),s=unit(cross(d,[0,1,0])),k=j&1?1:-1
      const e=K.shoot(p,[s[0]*k+d[0]*.5,.45,s[2]*k+d[2]*.5],.24+.3*r(),4,[0,-.1,0],.15)
      K.stick(e,.0036,.002,.4,.45);K.spray(e,{...big,from:.35,len:.13})
    }
  }
}
// A tall shrub of many stems from one foot, opening like a vase: witch hazel,
// alder, dogwood. Side twigs by turns, leaves flat along them.
function vase(K,{stems=7,tall=2.3,gap=.046,len=.1,wide=.66,full=1,hue}={}){
  const r=K.r
  for(let i=0;i<stems;i++){
    const a=round(i,stems,r),o=[cos(a),0,sin(a)],lean=.18+.42*r(),H=tall*(.62+.45*r())
    const q=K.shoot([o[0]*.09,0,o[2]*.09],[o[0]*lean,1,o[2]*lean],H,8,[o[0]*.35,.12,o[2]*.35],.2)
    K.stick(q,.013,.004,.5,0)
    const tint=r(),h=hue??(()=>min(1,max(0,tint*.55+.45*r()))),n=Math.round(H*.78/.128)
    for(let j=0;j<n;j++){
      const t=.24+.74*(j+r()*.5)/n,{p,d}=K.at(q,t),w=j*2.4+a+r()*.8,s=[cos(w),0,sin(w)]
      const e=K.shoot(p,[s[0]+d[0]*.5,.42+.4*r(),s[2]+d[2]*.5],(.26+.48*r())*(1.2-.75*t),4,[s[0]*.1,-.28,s[2]*.1],.22)
      K.stick(e,.0042,.0016,.5,.35+.3*r())
      if(r()<full)K.spray(e,{from:.16,gap,len,wide,droop:.3,ahead:.6,tilt:.32,hue:h})
    }
    K.spray(q,{from:.86,gap,len,wide,hue:h})
  }
}
// Brush of the wood's edge: dogwood, arrowwood, spicebush. Wands from one root, shoulder
// high to a man's height, each with a few short side twigs; it stands in whole thickets.
function brush(K){
  const r=K.r
  for(let i=0;i<9;i++){
    const a=round(i,9,r),H=.95+.95*r(),R=.05+.2*r(),o=[cos(a),0,sin(a)],lean=.1+.42*r()
    const q=K.shoot([o[0]*R,0,o[2]*R],[o[0]*lean,1,o[2]*lean],H,6,[o[0]*.35,.05,o[2]*.35],.16);K.stick(q,.0065,.0022,.45,0)
    const tint=r(),l={gap:.034,len:.078,wide:.6,droop:.45,ahead:.6,tilt:.7,hue:()=>min(1,max(0,tint*.62+.38*r()))}
    for(let j=0;j<5;j++){
      const {p,d}=K.at(q,.24+.145*j+.06*r()),w=j*2.4+a+r(),e=K.shoot(p,[cos(w)*.8+d[0]*.4,.75,sin(w)*.8+d[2]*.4],.2+.3*r(),3,[0,-.1,0],.2)
      K.stick(e,.0026,.0012,.4,.4+.3*r());K.spray(e,{...l,from:.1})
    }
    K.spray(q,{...l,from:.5})
  }
}
// A young beech keeps its copper leaves till spring. The sprays are flat, but no
// two lie in the same plane: each leans its own way, hangs at the end, and the
// leaves fold along the rib. (All level they looked like the rungs of a ladder.)
function beech(K){
  const r=K.r
  for(let m=0;m<3;m++){
    const a=round(m,3,r),H=m?.9+.7*r():1.9+.7*r(),b=[cos(a)*.2*m,0,sin(a)*.2*m]
    const q=K.shoot(b,[cos(a)*(.12+.2*m*r()),1,sin(a)*(.12+.2*m*r())],H,9,[cos(a)*.3,0,sin(a)*.3],.22)
    K.stick(q,.013*(m?.65:1),.003,.62,0)
    const n=Math.round(H/.085),luce=r()*TAU
    for(let j=1;j<n;j++){
      if(r()<.24)continue
      const t=.1+.88*(j+r()*.8)/n,{p}=K.at(q,min(1,t)),w=j*2.4+r()*1.3,s=[cos(w),0,sin(w)],L=(.24+.62*sin(PI*min(1,.2+.76*t)))*(.35+1.05*r())*(.78+.42*cos(w-luce))
      const e=K.shoot(p,[s[0],.75-.5*t+.45*(r()-.35),s[2]],L,5,[(r()-.5)*.8,-.3-.75*r(),(r()-.5)*.8],.42)
      K.stick(e,.0046,.0014,.6,.25)
      const h=r(),leafy={gap:.037,len:.088,wide:.56,droop:.42,ahead:.75,out:.75,tilt:.8,wild:.9,hue:()=>min(1,max(0,h*.55+.55*r()))}
      K.spray(e,{...leafy,from:.14})
      for(let k=0;k<3;k++){
        const {p:u,d}=K.at(e,.28+.22*k+.1*r()),c=unit(cross(d,[0,1,0])),z=k&1?1:-1
        const f=K.shoot(u,[c[0]*z*.85+d[0],d[1]*.6+.5*(r()-.6),c[2]*z*.85+d[2]],L*(.3+.3*r()),3,[0,-.35,0],.3)
        K.stick(f,.0021,.0012,.6,.75);K.spray(f,{...leafy,from:.08})
      }
    }
  }
}
// Red and sugar maple whips under the old trees: a few stems that grope for the
// light, limbs in pairs of which every third is missing, the leaves hanging from
// long stalks in loose bunches at the ends. Widest at half its height, not a cone.
function maple(K){
  const r=K.r
  for(let m=0;m<4;m++){
    const a=round(m,4,r,1.4),H=(m?1.1+.9*r():2.1+.7*r()),o=[cos(a),0,sin(a)]
    const q=K.shoot([o[0]*.09*m,0,o[2]*.09*m],[o[0]*(.12+.3*r()),1,o[2]*(.12+.3*r())],H,9,[o[0]*.35+(r()-.5)*.3,.1,o[2]*.35+(r()-.5)*.3],.26)
    K.stick(q,.0135*(m?.65:1),.003,.42,0)
    const n=Math.round(H/.19),h=r()
    // One leaf on its stalk: it hangs, the blade more or less upright.
    const hang=(p,s,k)=>{
      const w=unit([s[0]*.8+(r()-.5)*.9,.25-.5*r(),s[2]*.8+(r()-.5)*.9]),e=add(p,w,.04+.045*r()),x=unit([w[0]*.7,-.5-1.*r(),w[2]*.7])
      if(k<.6)K.stick([p,e],.0011,.0008,.5,.85)
      K.leaf(e,x,[w[0]*(.7+.7*r())+(r()-.5)*.7,.55,w[2]*(.7+.7*r())+(r()-.5)*.7],.07+.045*r(),1.02,min(1,max(0,h*.5+.55*r())))
    }
    for(let j=1;j<=n;j++){
      const t=.22+.76*(j-.4*r())/n,{p}=K.at(q,t),w=j*1.571+r()*.9,L=(.16+.62*sin(PI*min(1,.12+.86*t)))*(.45+.8*r())
      for(const z of [-1,1]){
        if(r()<.34)continue
        const s=[cos(w)*z,0,sin(w)*z],e=K.shoot(p,[s[0],.8+.5*r(),s[2]],L*(.7+.5*r()),4,[s[0]*.4+(r()-.5)*.4,-.15-.4*r(),s[2]*.4+(r()-.5)*.4],.26)
        K.stick(e,.004,.0016,.45,.35)
        const k=max(2,Math.round(L/.085))
        for(let i=1;i<=k;i++){const c=K.at(e,.3+.7*i/k),u=unit(cross(c.d,[0,1,0]));if(r()<.85)hang(c.p,u,r());if(r()<.85)hang(c.p,[-u[0],0,-u[2]],r());if(i===k){hang(c.p,c.d,0);hang(c.p,[c.d[0]+u[0],0,c.d[2]+u[2]],0);hang(c.p,[c.d[0]-u[0],0,c.d[2]-u[2]],0)}}
      }
    }
  }
}
// Blackberry: long canes that arch over and touch down, leaves of three to five leaflets.
function bramble(K){
  const r=K.r,n=9
  for(let i=0;i<n;i++){
    const a=round(i,n,r,1.2),o=[cos(a),0,sin(a)],L=1.7+1.1*r(),up=3.+1.8*r()
    const q=K.shoot([o[0]*.12*r(),0,o[2]*.12*r()],[o[0],up,o[2]],L,11,[o[0]*1.5,-3.6-up*.66,o[2]*1.5],.14)
    for(const p of q)p[1]=max(.02,p[1])
    K.stick(q,.0046,.0018,.12,.05*(i%3))
    const k=Math.round(L/.085),h=r()
    for(let j=1;j<k;j++){
      const {p,d}=K.at(q,.1+.9*j/k),w=j*2.4,s=unit([cos(w)+d[0]*.4,.75,sin(w)+d[2]*.4]),e=add(p,s,.05+.03*r()),f=unit(cross(s,[0,1,0])),tint=min(1,max(0,h*.5+.5*r())),m=r()<.6?5:3
      K.stick([p,e],.0012,.0009,.3,.85)
      for(let u=0;u<m;u++){const g=(u-(m-1)/2)*(m>3?.72:.95),v=[s[0]*cos(g)+f[0]*sin(g),-.18-.2*r()+s[1]*.2,s[2]*cos(g)+f[2]*sin(g)];K.leaf(add(e,unit(v),.008),v,[(r()-.5)*.5,1,(r()-.5)*.5],(.074-.012*abs(u-(m-1)/2))*(.8+.4*r()),.6,min(1,max(0,tint+.12*(r()-.5))))}
    }
  }
}
// Staghorn sumac: a few thick bare stems that fork, on every end a crown of
// long feathered leaves and in some a red cone.
function sumac(K){
  const r=K.r,n=4
  const crown=(p,d)=>{
    const m=11,tint=r()
    for(let j=0;j<m;j++){
      const w=j*2.4+r()*.5,s=[cos(w),0,sin(w)],L=.4+.18*r(),q=K.shoot(add(p,d,-.016*j),[s[0]+d[0]*.4,.75-.05*j,s[2]+d[2]*.4],L,7,[s[0]*.4,-1.35,s[2]*.4],.08)
      K.stick(q,.0022,.0012,.15,.5)
      const h=min(1,max(0,tint*.6+.4*r()))
      for(let k=0;k<=11;k++){
        const {p:c,d:e}=K.at(q,.16+.84*k/11),f=unit(cross(e,[0,1,0]))
        for(const z of k===11?[0]:[-1,1])K.leaf(c,[f[0]*z+e[0]*.45,f[1]*z+e[1]*.45-.32,f[2]*z+e[2]*.45],[0,1,0],(.092-.03*abs(k/11-.45))*(.85+.25*r()),.27,min(1,max(0,h+.2*(r()-.5))))
      }
    }
    if(r()<.5)for(let j=0;j<16;j++){const w=j*2.4,t=j/16,u=add(p,[cos(w)*.022*(1-t),.02+.13*t,sin(w)*.022*(1-t)]);K.leaf(u,[cos(w)*.6,.9,sin(w)*.6],[cos(w),.2,sin(w)],.034,1.2,.95,.75)}
  }
  for(let i=0;i<n;i++){
    const a=round(i,n,r),o=[cos(a),0,sin(a)],H=.9+.95*r()
    const q=K.shoot([o[0]*.25,0,o[2]*.25],[o[0]*.2,1,o[2]*.2],H,6,[o[0]*.25,.1,o[2]*.25],.3);K.stick(q,.02,.012,.38,0)
    const {p,d}=K.at(q,1)
    for(let k=0;k<(i%2?2:3);k++){const w=k*2.3+r(),e=K.shoot(p,[cos(w)*.75+d[0],.9,sin(w)*.75+d[2]],.32+.34*r(),4,[0,.4,0],.16);K.stick(e,.0125,.009,.3,.1);const f=K.at(e,1);crown(f.p,f.d)}
  }
}
// Lowbush blueberry and huckleberry: a cushion of fine twigs, knee high at most.
function blueberry(K){
  const r=K.r
  for(let i=0;i<30;i++){
    const a=i*2.4,R=.38*sqrt((i+.5)/30),b=[cos(a)*R,0,sin(a)*R],H=(.24+.2*r())*(1.1-.8*R)
    const q=K.shoot(b,[cos(a)*R*1.6+(r()-.5)*.4,1,sin(a)*R*1.6+(r()-.5)*.4],H,4,[(r()-.5)*.6,0,(r()-.5)*.6],.4);K.stick(q,.0019,.0009,.3,r()*.7)
    const h=r(),l={gap:.0165,len:.034,wide:.54,droop:.05,ahead:.8,tilt:.7,hue:()=>min(1,max(0,h*.5+.5*r()))}
    K.spray(q,{...l,from:.14})
    for(let k=0;k<3;k++){const {p}=K.at(q,.45+.18*k),w=r()*TAU,e=K.shoot(p,[cos(w)*.8,.8,sin(w)*.8],.07+.07*r(),2,[0,0,0],.4);K.stick(e,.0011,.0008,.4,.9);K.spray(e,{...l,from:.1})}
  }
}
// Bog bilberry above the last trees: a hand high, twigs and small stiff leaves gone wine red
// and bronze, pressed by the wind into mats that fill every hollow between the slabs.
function mats(K){
  const r=K.r
  const alto=(x,z)=>max(.01,(.055+.03*sin(x*13+1)*cos(z*11)+.022*sin(x*31)*sin(z*27+2))*(1-(x*x+z*z)*3.6)+.03)
  for(let i=0;i<1050;i++){
    const a=i*2.39996,R=.5*sqrt((i+.5)/1050)*(.9+.2*r()),x=cos(a)*R,z=sin(a)*R,w=r()*TAU,h=.5+.5*sin(x*9.+1.7)*sin(z*8.3)
    K.leaf([x,alto(x,z)*(.5+.62*r()),z],[cos(w),.25+.5*r(),sin(w)],[(r()-.5)*1.2+x*1.1,1,(r()-.5)*1.2+z*1.1],.027+.018*r(),.68,min(1,max(0,h*.62+.38*r())))
  }
  for(let i=0;i<26;i++){const a=i*2.4,R=.46*sqrt((i+.5)/26),x=cos(a)*R,z=sin(a)*R,q=K.shoot([x,-.01,z],[x*1.3+(r()-.5),1,z*1.3+(r()-.5)],alto(x,z)*1.5+.02,3,[(r()-.5)*.5,0,(r()-.5)*.5],.4);K.stick(q,.0016,.0009,.3,.3+r()*.6);K.spray(q,{gap:.012,len:.028,wide:.66,droop:.05,ahead:.6,tilt:.9,from:.45,hue:()=>r()})}
}
// A limb the wind has broken off: it lies on the leaves, forks and all, half its twigs gone.
function rami(K){
  const r=K.r
  for(let i=0;i<2;i++){
    const w=r()*TAU,L=1.3+1.5*r(),R=.011+.013*r(),b=[(r()-.5)*.9*i,R*.7,(r()-.5)*.9*i],q=K.shoot(b,[cos(w),.05,sin(w)],L,7,[(r()-.5)*.5,-.03,(r()-.5)*.5],.3)
    for(const p of q)p[1]=max(R*.5,p[1])
    K.stick(q,R,R*.35,.2+.6*r(),0)
    for(let j=0;j<6;j++){
      const {p,d}=K.at(q,.22+.12*j+.08*r()),s=unit(cross(d,[0,1,0])),k=j&1?1:-1,l=(.25+.55*r())*(1.15-.1*j),e=K.shoot(p,[s[0]*k*.8+d[0],.12+.5*r()*r(),s[2]*k*.8+d[2]],l,4,[0,-.35,0],.3)
      for(const u of e)u[1]=max(.004,u[1])
      K.stick(e,R*.42,R*.16,.2+.6*r(),.15+.3*r())
      if(r()<.6){const c=K.at(e,.45+.3*r()),v=unit(cross(c.d,[0,1,0])),f=K.shoot(c.p,[v[0]*k+c.d[0],.2*r(),v[2]*k+c.d[2]],l*.45,2,[0,-.3,0],.3);for(const u of f)u[1]=max(.004,u[1]);K.stick(f,R*.2,R*.1,.3+.5*r(),.6)}
    }
  }
}
// Mountain laurel: crooked bare stems, leathery evergreen leaves in tufts at the ends.
function laurel(K){
  const r=K.r
  const fork=(p,d,L,R,g)=>{
    const q=K.shoot(p,d,L,5,[(r()-.5)*.8,.2,(r()-.5)*.8],.5);K.stick(q,R,R*.62,.45,g>1?0:.2)
    const e=K.at(q,1)
    if(g){const n=g>1?3:2+(r()>.5);for(let k=0;k<n;k++){const w=k*TAU/n+r()*1.4;fork(e.p,[cos(w)*.95+e.d[0]*.6,.75,sin(w)*.95+e.d[2]*.6],L*(.5+.2*r()),R*.6,g-1)}return}
    const h=r()
    for(let j=0;j<13;j++){const w=j*2.4,s=j/13;K.leaf(add(e.p,e.d,-.05*s),[cos(w)*(.5+s),.75-.8*s,sin(w)*(.5+s)],[(r()-.5)*.3-cos(w)*.35,1,(r()-.5)*.3-sin(w)*.35],.072+.028*r(),.36,min(1,h*.6+.4*r()*r()+(s>.85?.35:0)))}
  }
  for(let i=0;i<5;i++){const a=round(i,5,r),o=[cos(a),0,sin(a)];fork([o[0]*.1,0,o[2]*.1],[o[0]*.75,1,o[2]*.75],.42+.22*r(),.013,2)}
}
// Winterberry: a thicket of grey twigs, most leaves gone, red berries along them.
function berries(K){
  const r=K.r
  vase(K,{stems:8,tall:1.75,gap:.075,len:.055,wide:.5,full:.32})
  for(const w of [...K.wood])if(w.rank>.3&&r()<.85)for(let j=0;j<7;j++){const {p}=K.at(w.q,.2+.8*r());K.leaf(add(p,[(r()-.5)*.02,(r()-.5)*.012,(r()-.5)*.02]),[r()-.5,1,r()-.5],[r()-.5,.6,r()-.5],.0105,1,1,.75)}
}
// Ferns: hay-scented (a stand of single fronds, all cured to hay by October) and
// wood or Christmas fern (a shuttlecock, green all winter, half lying down by now).
function hayfern(K){
  const r=K.r
  for(let i=0;i<17;i++){
    const a=i*2.4,R=.36*sqrt((i+.4)/17),w=a+(r()-.5)*2.4,o=[cos(w),0,sin(w)],L=.4+.3*r(),b=[cos(a)*R,0,sin(a)*R]
    K.frond(K.shoot(b,[o[0]*.55,1,o[2]*.55],L,7,[o[0]*1.3,-1.1-1.*r(),o[2]*1.3],.08),.066+.026*r(),r(),[o[0]*.35+(r()-.5)*.6,1,o[2]*.35+(r()-.5)*.6],r()*.5)
  }
}
function woodfern(K){
  const r=K.r,n=13
  for(let i=0;i<n;i++){
    const w=round(i,n,r),o=[cos(w),0,sin(w)],L=.38+.26*r(),up=.3+1.15*r()
    K.frond(K.shoot([o[0]*.025,.01,o[2]*.025],[o[0],up,o[2]],L,7,[o[0]*.5,-1.15-.4*up,o[2]*.5],.05),.062+.022*r(),r(),[(r()-.5)*.3-o[0]*.3,1,(r()-.5)*.3-o[2]*.3],r()*.4)
  }
}
// Bracken: a bare stalk, then three triangular wings, each a rib with its own
// feathers; bronze and brittle by October, the older ones broken over.
function bracken(K){
  const r=K.r
  for(let i=0;i<4;i++){
    const w=r()*TAU,o=[cos(w),0,sin(w)],b=[cos(i*2.4)*.22*r(),0,sin(i*2.4)*.22*r()],H=.34+.36*r(),down=r()<.4?1.7:.3
    const q=K.shoot(b,[o[0]*.35,1,o[2]*.35],H,5,[o[0]*.8*down,-.6*down,o[2]*.8*down],.1);K.stick(q,.0036,.0024,.55,.1)
    const {p,d}=K.at(q,1),s=unit(cross([o[0],0,o[2]],[0,1,0])),h=r()
    for(const [z,big] of [[0,.44],[-1,.3],[1,.3]]){
      const L=big*(.8+.4*r()),e=K.shoot(p,[o[0]*(z?.4:1)+s[0]*z,.2-.45*(down>1)+d[1]*.15,o[2]*(z?.4:1)+s[2]*z],L,6,[(r()-.5)*.3,-.75-.5*r(),(r()-.5)*.3],.1),lot=min(1,max(0,h*.7+.3*r()))
      K.stick(e,.0021,.0007,.5,.2)
      for(let j=0;j<=9;j++){
        const t=.1+.9*j/9.4,{p:c,d:u}=K.at(e,t),f=unit(cross(u,[0,1,0])),l=L*.5*(1.05-t)**.85*(.8+.4*r())
        if(l<.012)continue
        for(const k of [-1,1])if(r()>.07)K.frond(K.shoot(c,[f[0]*k+u[0]*.5,-.06-.25*r(),f[2]*k+u[2]*.5],l,2,[u[0]*.25,-.35-.5*r(),u[2]*.25],.12),.011+.1*l,lot,[(r()-.5)*.7,1,(r()-.5)*.7],.12+.5*r())
      }
    }
  }
}

// ---- shader ----
const shared=/*glsl*/`
attribute vec4 spot; // world x, z; the share of sites that must be good for it; its own number
attribute vec4 asse,piano,foglia,ombra;
uniform sampler2D capN,capF,maskF,mapA,mapC,mapD,mapE;
uniform vec4 frame,frameF,erbaView,specie,gusto,dove,lod;
uniform vec4 bordo; // how readily it grows where the wood begins; how far it lies down under snow; 1: it follows the slope; how readily it grows at the foot of a wall
uniform vec3 tinte[4];
uniform vec3 scorza;
struct Posto{vec3 p;vec2 falda;float s,a,shade,tall,sun,want,m;};
// Does it grow here, and how high is the ground? The far map decides for every
// distance (its texels are fixed in the world), the near one gives the height.
bool posto(out Posto q){
  vec2 root=spot.xy;
  vec2 fuv=vec2(root.x-frameF.x,frameF.y-root.y)*frameF.z+.5;
  if(max(abs(fuv.x-.5),abs(fuv.y-.5))>.495)return false;
  vec4 G=texelFetch(capF,ivec2(fuv*frameF.w),0);
  if(G.g<1.)return false;
  float lat=floor(G.g)/32.,flags=floor((G.b+4.)*.125),code=floor((G.a+2.)*.25);
  vec2 nx=vec2(G.b-8.*flags,G.a-4.*code);float up=sqrt(max(1e-4,1.-dot(nx,nx))),steep=1.-up;
  float rock=mod(code,16.)/15.,rail=mod(floor(flags*.5),8.)/7.;
  vec4 A=textureLod(mapA,fuv,0.),C=textureLod(mapC,fuv,0.),D=textureLod(mapD,fuv,0.),m=textureLod(maskF,fuv,1.);
  float shade=smoothstep(.08,.5,C.a);
  float want=mix(gusto.x,gusto.y,shade);
  // The wood's edge: light from the side and nobody who mows, so the brush closes it.
  want=max(want,bordo.x*smoothstep(.04,.28,C.a)*(1.-smoothstep(.5,.88,C.a)));
  want=mix(want,gusto.z,C.b);
  want=max(want*(1.-smoothstep(.35,.75,rock)),gusto.w*smoothstep(.15,.4,rock+.6*steep)*(1.-smoothstep(.75,.95,rock)));
  want*=(1.-smoothstep(.12,.4,max(D.a,C.r)))*(1.-.9*C.g)*(1.-smoothstep(.36,.5,steep))*(1.-smoothstep(.02,.1,max(m.r,max(m.g,m.b))));
  if(bordo.w>0.&&steep<.12){
    // At the foot of a wall it is damp and shady, and nobody walks there.
    vec2 e=vec2(1.3*frameF.z,0.);float y0=textureLod(capF,fuv,0.).r,su=max(max(textureLod(capF,fuv+e,0.).r,textureLod(capF,fuv-e,0.).r),max(textureLod(capF,fuv+e.yx,0.).r,textureLod(capF,fuv-e.yx,0.).r))-y0;
    want=max(want,bordo.w*smoothstep(.7,1.5,su)*(1.-smoothstep(.12,.4,D.a)));
  }
  // Clear of the pavement; behind a guide rail it may come closer.
  want*=step(${PAVE.toFixed(2)}+dove.x*mix(1.,.45,step(.5,rail)),lat)*(1.-smoothstep(dove.y*.7,dove.y,lat));
  if(spot.z>=want)return false;
  float n0=fract(spot.w*7.13),n1=fract(spot.w*31.7);
  float y=textureLod(capF,fuv,0.).r;
  vec2 nuv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;float rim=max(abs(nuv.x-.5),abs(nuv.y-.5));
  float sunny=textureLod(mapE,fuv,0.).g;
  if(rim<.49){vec4 g=textureLod(capN,nuv,0.);if(g.g>=1.)y=mix(g.r,y,smoothstep(.45,.49,rim));}
  q.s=mix(specie.x,specie.y,n0)*mix(.6,1.,smoothstep(0.,.3,1.-spot.z/want));
  q.falda=bordo.z>0.?-nx/max(.3,up):vec2(0.);
  q.p=vec3(root.x,y-.02-(bordo.z>0.?0.:.25*steep*q.s*specie.z),root.y);q.a=n1*6.2832;q.shade=shade;q.tall=A.g*1.6*smoothstep(.02,.2,A.r);q.sun=sunny;q.want=want;
  return true;
}
// Where this vertex goes. grow: 1 whole, 0 gone; back: 0 wood, 1 leaf.
// No two of a kind are alike: turned, mirrored, wrung about the stem, leaning, wide
// or narrow, and some have shed most of their leaves already.
bool foglio(inout Posto q,float dist,out vec3 P,out vec3 N,out vec3 S,out vec2 uv,out float h){
  vec4 z=fract(spot.w*vec4(57.31,91.7,173.9,229.3));q.m=z.x<.5?1.:-1.;q.a+=(z.y-.5)*.9*position.y;
  float ca=cos(q.a),sa=sin(q.a),kind=asse.w;mat3 R=mat3(ca,0.,sa,0.,1.,0.,-sa,0.,ca);
  float whole=1.-smoothstep(specie.w*.82,specie.w,dist),s=q.s*mix(.4,1.,whole),px=erbaView.x*dist;
  if(whole<=0.)return false;
  vec3 a=R*vec3(asse.x*q.m,asse.yz),p=R*(position*vec3(q.m*mix(.76,1.2,z.z),mix(.86,1.14,z.w),mix(.76,1.2,fract(z.z*7.7))))*s;N=R*vec3(piano.x*q.m,piano.yz);p.xz+=(z.wy-.5)*.34*p.y;S=vec3(0.);uv=vec2(0.);h=position.y;
  p.y=p.y*(1.-bordo.y*snowCover)+dot(q.falda,p.xz);
  float keep=clamp(lod.x/dist,lod.y,1.)*mix(.35,1.,whole);
  // [vento] the air of grass and crowns; each shrub answers a little later than its neighbour
  // (and the draught of a car that goes by: it reaches as high as the car)
  vec2 K=ventoStalk(q.p.xz,1.,0.,.4*z.y);if(dist<50.)K+=ventoScia(q.p.xz)*(.24/(1.+p.y*p.y));
  if(kind<.1){
    float stay=clamp(lod.z/dist,.02,1.);if(foglia.w>stay)return false;
    float r=foglia.x*.05*sqrt(s);p+=a*max(r,.5*px);N=a;uv=vec2(foglia.z,foglia.y);
  }else if(kind<.4){
    if(foglia.w>keep*1.4)return false;
    N=normalize(N);S=a;uv=vec2(foglia.x*2.-1.,foglia.y);
  }else{
    if(foglia.w>=keep||kind<.7&&fract(piano.w*53.7+spot.w*19.)<lod.w*smoothstep(.4,1.,fract(spot.w*311.9)))return false;
    float g=smoothstep(0.,.14,1.-foglia.w/keep),L=foglia.x*.5*sqrt(s)*g*inversesqrt(keep);
    if(snowCover>.4&&foglia.w>keep*.6)return false;
    int c=gl_VertexID&3;uv=vec2(float(c&1)*2.-1.,float(c>>1));
    S=cross(N,a);float W=L*foglia.y*.75;
    float fl=sin(ventoNow()*(14.+9.*fract(piano.w*13.7))+piano.w*50.+spot.w*40.);
    a=normalize(a+N*fl*(.015+.2*length(K)));
    p+=a*L*uv.y+S*W*uv.x-vec3(0.,L*(.16+.34*snowCover)*uv.y*uv.y,0.)+N*W*(piano.w>0.?.34:.2)*(c==0||c==3?1.:-1.);
  }
  // The same wind as the grass; the taller, the farther it gives way.
  K=(K*1.2+ventoA.xy*.12*snowCover)*dove.z;
  p.xz+=K*p.y*p.y;p.y-=.4*dot(K,K)*p.y*p.y*p.y;
  P=q.p+p;return true;
}
`
const vertex=lib=>common+lib+ventoGLSL+shared+/*glsl*/`
uniform float damp,grainy;
varying vec3 vN,vS,vV,vAmb;
varying vec4 vRho,vFog,vUV,vLit;
void main(){
  gl_Position=vec4(3.,3.,3.,1.);vN=vS=vV=vAmb=vec3(0.);vRho=vFog=vUV=vLit=vec4(0.);
  float dist=length(spot.xy-cameraPosition.xz);
  if(dist>specie.w)return;
  Posto q;if(!posto(q))return;
  vec3 P,N,S;vec2 uv;float h;
  if(!foglio(q,dist,P,N,S,uv,h))return;
  float kind=asse.w,ca=cos(q.a),sa=sin(q.a),stage=fract(spot.w*113.1);
  vec3 rho;
  if(kind<.1)rho=scorza*mix(.55,1.35,foglia.z)*mix(1.,.8,foglia.y);
  else if(kind>.7)rho=tinte[3]*1.25;
  else{
    float t=clamp(dove.w+(stage-.5)*.75+(foglia.z-.5)*.62+.22*(q.shade-.5)*-1.,0.,1.)*3.;
    rho=t<1.?mix(tinte[0],tinte[1],t):t<2.?mix(tinte[1],tinte[2],t-1.):mix(tinte[2],tinte[3],t-2.);
    rho*=mix(.72,1.3,fract(foglia.z*17.3+piano.w));
  }
  rho=max(vec3(0.),mix(vec3(dot(rho,vec3(.3,.59,.11))),rho,1.+.28*damp))*(1.-.36*damp);
  // Light that reaches this leaf through the rest of the crown.
  vec3 sl=vec3((ca*sun.x+sa*sun.z)*q.m,sun.y,-sa*sun.x+ca*sun.z);
  float open=sat(ombra.x+dot(ombra.yzw,sl)),sky=sat(ombra.x+.8*ombra.z);
  float foot=smoothstep(-.05,1.,(P.y-q.p.y)/max(.12,q.tall));
  float key;
  if(dist<44.){shadeLite=true;key=staticShadow(P+N*.03+sun*.05);key=mix(key,q.sun*cloudShade(P),smoothstep(36.,44.,dist));}
  else key=q.sun*cloudShade(P);
  key*=mix(open,1.,grainy*.55)*mix(.35,1.,foot);
  vec3 flat_=normalize(N*.55+vec3(0.,.8,0.));
  vAmb=ambientLight(flat_,P)*mix(.24,1.,sky)*mix(.45,1.,foot);
  vRho=vec4(rho,kind);vLit=vec4(key,N.y,foglia.z,h);vN=N;vS=S;vV=cameraPosition-P;vUV=vec4(uv,erbaView.x*dist/max(.002,kind<.4?.02:foglia.x*.5*foglia.y),piano.w);
  vec3 f0=aerial(vec3(0.),P);vFog=vec4(f0,sat(aerial(vec3(1.),P).g-f0.g));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
// Leaf outlines: > 0 inside. u across (-1..1), v from the stalk (0) to the tip (1).
const outline=/*glsl*/`
uniform float lamina;
float sagoma(float k,float u,float v){
  float a=abs(u);
  if(k<.5)return pow(sin(3.1416*pow(v,.78)),.82)*(1.-.1*abs(fract(v*12.-a*2.)-.5))-a;                 // egg-shaped, toothed
  if(k<1.5){vec2 p=vec2(u,(v-.47)*1.95);return .98-length(p)+.2*smoothstep(.22,0.,a)*(step(.5,v)*2.-1.)*smoothstep(.25,.5,abs(v-.5))+.025*sin(atan(p.x,p.y)*34.);} // hobblebush
  if(k<2.5)return pow(sin(3.1416*pow(v,1.28+.16*sign(u))),.72)*(1.+.07*sin(v*31.+u))-a;                // witch hazel, widest past the middle, wavy
  if(k<3.5)return pow(sin(3.1416*pow(v,.88)),.92)*(1.-.05*abs(fract(v*9.-a)-.5))-a;                    // beech
  if(k<4.5){                                                                                          // maple, three to five lobes
    vec2 p=vec2(u*.56,v-.3);float th=atan(p.x,p.y),b=abs(th),r=length(p);
    float lobe=max(max(1.-1.9*b,.86*(1.-2.3*abs(b-.92))),.55*(1.-2.2*abs(b-1.75)));
    return .27+.45*lobe+.02*sin(th*31.)-r-.14*smoothstep(2.35,2.9,b);
  }
  if(k<5.5)return pow(sin(3.1416*pow(v,.62)),1.)*(1.-.12*abs(fract(v*14.)-.5))-a;                      // sumac leaflet, long point
  return pow(max(0.,sin(3.1416*v)),.72)-a;                                                             // blueberry, laurel
}
// A frond: feathers off the midrib, each cut again into leaflets, some of them
// torn off or curled up: it is October. big: bracken, 1 or 0. id: number of the
// feather, for its colour. Returns > 0 inside.
float felce(float u,float v,float big,float lot,out float id){
  float a=abs(u),env=smoothstep(0.,mix(.16,.05,big),v)*pow(max(0.,1.-v),mix(.8,1.,big))*1.2;
  float n=mix(24.,15.,big),q=v*n-a*mix(1.1,1.8,big)*(1.+.9*a),k=floor(q+.5),t=(q-k)*2.;
  id=fract(sin(k*12.9898+step(0.,u)*78.233+floor(lot*255.+.5)*3.77)*43758.5453);
  // Feathers of unequal length; every eighth or so is broken off.
  env*=mix(.72,1.,id)*(id>.9?.42:1.);
  float at=a/max(env,.02);
  if(at>1.)return .026-a;
  // Leaflets: rounded lobes that lean towards the tip, cut almost down to the rib of the
  // feather near the stem and less and less outwards; no two as long, here and there one is gone.
  float w=mix(.97,.34,at*at),m=a*mix(38.,50.,big)+abs(t)*.6+3.*id,c=(fract(m)-.5)*2.,g=fract(sin(floor(m)*7.13+k*3.71+step(0.,u)*5.9+lot*91.)*43758.5453);
  float cut=mix(.88,.42,at),lobe=1.-cut+cut*sqrt(max(0.,1.-c*c))*(g>.94?.25:mix(.66,1.06,g));id=mix(id,g,.35);
  return max(max(w*lobe-abs(t),.07*(1.-at)-abs(t)+.02),.026-a);
}`
const fragment=common+outline+/*glsl*/`
uniform float damp,gloss;
varying vec3 vN,vS,vV,vAmb;
varying vec4 vRho,vFog,vUV,vLit;
void main(){
  float kind=vRho.w,u=vUV.x,v=vUV.y,back=0.,neve=0.;
  // Snow lies in caps: a hand wide over several leaves, thick in the middle of a blade or along the rib of a
  // frond, thin at the margin, and some leaves have thrown it off. (Every leaf white to its edge was a paper cut-out.)
  if(snowCover>.02&&kind<.7){vec3 at=cameraPosition-vV;neve=.5+(texture2D(fields,at.xz*.83+at.y*.61).g-.5)*1.5+(texture2D(fields,at.xz*3.1-at.y*2.3).b-.5)*1.1+.3*(fract(vUV.w*41.7+vLit.z*3.)-.5);}
  vec3 n=safeNorm(vN),rho=vRho.rgb;
  if(kind>.7){if(length(vUV.xy*vec2(1.,2.)-vec2(0.,1.))>1.)discard;n=safeNorm(vN+vS*u+vec3(0.,v-.5,0.));}
  else if(kind>.4){
    float e=sagoma(lamina,u,v);
    // Under three pixels the outline is not resolved: keep the leaf's area instead.
    if(vUV.z>.6?length(vUV.xy*vec2(1.,2.)-vec2(0.,1.))>.92:e<0.)discard;
    neve+=.3*smoothstep(.02,.3,e)-.2;
    float near=1.-smoothstep(.05,.35,vUV.z),a=abs(u);
    vec4 t=texture2D(fields,vUV.xy*vec2(.021,.043)+vLit.z*7.31+vUV.w*3.7);
    float rib=max(1.-smoothstep(.0,.07,a),.55*(1.-smoothstep(.05,.2,abs(fract(v*7.-a*1.9)-.5)))*step(.05,v))*near;
    rho*=1.+.55*(t.r-.5)+.5*(t.b-.5)*near;
    rho=mix(rho,rho*vec3(1.35,.82,.6),smoothstep(.5,.64,t.g)*.6);
    rho=mix(rho,rho*vec3(1.25,1.2,1.)+.02,rib*.5);
    rho=mix(rho,vec3(.2,.115,.05),smoothstep(.16,0.,e)*.45*near*step(lamina,5.5));
    n=safeNorm(vN+vS*u*.42);n=safeNorm(n+cross(vS,n)*(fract(v*7.-a*1.9)-.5)*near*(lamina<.5||lamina>2.5?0.:.42)+vS*(t.b-.5)*near*.8);back=1.;
  }else if(kind>.1){
    float big=step(6.5,lamina)*(1.-step(7.5,lamina)),id,e=felce(u,v,big,vLit.z,id);
    // Too fine for the pixels: the feathers as solid strips, narrower for the light they let through.
    float ala=.62*pow(max(0.,1.-v),.88);neve+=.26*(1.-abs(u)/max(.05,ala))-.12;
    // (it bridges the gaps between the feathers)
    if(vUV.z>.3?abs(u)>ala:e<0.&&(neve*step(.3,snowCover)<.52||abs(u)>ala*(.55+.5*id)))discard;
    vec4 t=texture2D(fields,vec2(v*.06+vLit.z,u*.04+id*.3));
    // Withered from the tips inwards, every feather its own way; the rib stays dark.
    rho*=mix(.55,1.3,t.r)*mix(.72,1.18,id);
    rho=mix(rho,rho*vec3(.62,.5,.42),smoothstep(.35,.95,abs(u)+.6*(t.g-.5)+.3*v)*.7);
    rho*=mix(1.,.5,1.-smoothstep(.0,.045,abs(u)));
    // The feathers hang from the rib and are rolled along their own length.
    n=safeNorm(vN+vS*(u*.75+(id-.5)*.5)+vec3(0.,0.,(t.b-.5)*.5));back=.8;
  }else if(vUV.z<.5){
    // Bark, close by: rough and blotched with lichen. (A bare limb of one grey looked like a water pipe.)
    vec3 at=cameraPosition-vV;float g=1.-smoothstep(.2,.5,vUV.z);
    vec4 t=texture2D(fields,at.xz*7.+at.y*5.),f=texture2D(fields,at.xz*26.-at.y*19.);
    rho*=mix(1.,(.45+1.1*t.r)*(.5+f.g),g);rho=mix(rho,vec3(.17,.19,.15),smoothstep(.56,.68,t.b)*.45*g);
    n=safeNorm(n+(f.rgb-.5)*.8*g);
  }
  vec3 V=safeNorm(vV);
  if(dot(n,V)<0.)n=-n;
  float nl=dot(n,sun);
  vec3 kl=keyLight*vLit.x;
  // Sun behind a leaf comes through deeper in colour.
  // (at most as bright as one the sun shines on: red leaves with the sun behind them burnt like lamps)
  rho*=min(1.,.46/max(.01,max(rho.r,rho.g)));
  vec3 col=rho*vAmb+kl*(rho*sat(nl*.92+.08)+back*rho*(.3+.95*rho)*sat(-nl*.9+.1));
  vec3 H=safeNorm(sun+V);
  float fr=.04+.96*pow(1.-max(0.,dot(V,H)),5.);
  col+=kl*fr*pow(sat(dot(n,H)),mix(16.,70.,max(damp,gloss)))*mix(.35+1.6*gloss,2.1,damp)*(1.-.6*rainCloud)*step(.1,kind)*smoothstep(0.,.3,nl);
  col+=vAmb*pow(1.-sat(dot(n,V)),4.)*(.05+.08*damp+.14*gloss);
  if(snowCover>.02){
    float lie=smoothstep(.12,.55,n.y)*step(0.,vLit.y),cap=smoothstep(.47,.56,kind<.1?.62:neve)*lie*smoothstep(.02,.6,snowCover);
    vec3 dome=safeNorm(n+vec3((neve-.55)*.9,.7,(neve-.55)*.6));
    col=mix(col,vec3(.8,.83,.88)*(vAmb*mix(.8,1.12,smoothstep(.5,.72,neve))+kl*(.12+.68*sat(dot(dome,sun)))),cap*.94);
  }
  gl_FragColor=vec4(col*vFog.a+vFog.rgb,1.);
}`
const depthVertex=lib=>common+lib+ventoGLSL+shared+/*glsl*/`
varying vec3 vUV;
uniform float reach;
uniform vec3 anchor;
void main(){
  gl_Position=vec4(3.,3.,3.,1.);vUV=vec3(0.);
  float dist=length(spot.xy-anchor.xz);
  if(dist>reach)return;
  Posto q;if(!posto(q))return;
  vec3 P,N,S;vec2 uv;float h;
  if(!foglio(q,max(dist*.5,1.),P,N,S,uv,h))return;
  vUV=vec3(uv,asse.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const depthFragment=outline+/*glsl*/`
varying vec3 vUV;
void main(){
  float k=vUV.z;
  if(k>.4&&k<.7&&sagoma(lamina,vUV.x,vUV.y)<0.||k>.1&&k<.4&&abs(vUV.x)>.78*pow(max(0.,1.-vUV.y),.88))discard;
  gl_FragColor=vec4(1.);
}`

// ---- what grows where ----
// n: candidates per 80 m of road; size: smallest and largest; wide: half its spread (m);
// open, shade, wet, rock: how readily it grows there; near: metres clear of the
// pavement; far: how deep into the land; sway; stage: 0 early in its colours, 1 late.
const c=(...v)=>new T.Vector3(...v)
const adk=real&&/^(ny86|ny73|whiteface)$/.test(real.id),cat=real?.id==='ny23a',hud=real?.id==='ny218',lake=real?.id==='ny9n'
const PIANTE=[
  {id:'hobblebush',make:hobble,bordo:.35,n:adk?720:cat?560:240,size:[.65,1.2],wide:1,open:.12,shade:.95,wet:.2,rock:0,near:3.2,far:46,sway:.05,stage:.55,lamina:1,gloss:.1,reach:130,bark:c(.16,.12,.09),tinte:[c(.15,.17,.045),c(.37,.26,.06),c(.24,.078,.03),c(.125,.036,.028)]},
  {id:'witch hazel',make:K=>vase(K),bordo:.4,n:adk?260:430,size:[.7,1.25],wide:1.1,open:.5,shade:.55,wet:.5,rock:.1,near:3.6,far:46,sway:.035,stage:.45,lamina:2,gloss:.1,reach:165,bark:c(.21,.18,.145),tinte:[c(.2,.25,.045),c(.46,.4,.07),c(.52,.35,.06),c(.32,.19,.07)]},
  {id:'beech',make:beech,bordo:.3,shed:.35,n:hud?210:420,size:[.6,1.3],wide:.8,open:.1,shade:.8,wet:.05,rock:0,near:3,far:46,sway:.03,stage:.5,lamina:3,gloss:.12,reach:165,bark:c(.19,.18,.165),tinte:[c(.42,.34,.08),c(.5,.29,.075),c(.43,.2,.065),c(.35,.21,.11)]},
  {id:'maple',make:maple,bordo:.55,n:420,size:[.55,1.25],wide:.8,open:.4,shade:.45,wet:.45,rock:.08,near:3.2,far:46,sway:.03,stage:adk?.62:.5,lamina:4,gloss:.08,reach:165,bark:c(.24,.21,.18),tinte:[c(.4,.36,.075),c(.45,.25,.055),c(.31,.078,.028),c(.2,.036,.022)]},
  {id:'blackberry',make:bramble,cede:.3,bordo:.7,shed:.5,n:480,size:[.65,1.1],wide:1.3,open:.8,shade:.22,wet:.3,rock:.1,near:2.9,far:30,sway:.05,stage:.55,lamina:0,gloss:.2,reach:110,bark:c(.15,.05,.045),tinte:[c(.1,.135,.035),c(.29,.18,.05),c(.3,.06,.035),c(.15,.03,.035)]},
  {id:'sumac',make:sumac,n:adk?36:lake||hud?130:80,size:[.8,1.35],wide:1.2,open:.7,shade:.05,wet:0,rock:.35,near:4.2,far:30,sway:.03,stage:.55,lamina:5,gloss:.15,reach:165,bark:c(.17,.13,.1),tinte:[c(.46,.24,.04),c(.43,.11,.025),c(.33,.036,.018),c(.2,.025,.02)]},
  {id:'blueberry',make:blueberry,giace:1,cede:.3,shed:.45,n:real?.id==='whiteface'||hud?620:400,size:[.8,1.5],wide:.5,open:.45,shade:.3,wet:.1,rock:.9,near:2.6,far:30,sway:.05,stage:.5,lamina:6,gloss:.12,reach:75,bark:c(.2,.12,.08),tinte:[c(.25,.15,.045),c(.31,.08,.035),c(.22,.036,.022),c(.13,.028,.022)]},
  ...(cat||hud?[{id:'laurel',make:laurel,shed:0,n:hud?300:150,size:[.75,1.4],wide:1,open:.15,shade:.75,wet:0,rock:.5,near:3.4,far:46,sway:.015,stage:.3,lamina:6,gloss:.75,reach:140,bark:c(.2,.155,.12),tinte:[c(.04,.07,.02),c(.055,.09,.024),c(.075,.105,.03),c(.17,.13,.035)]}]:[]),
  // (pari 1.1: as many far from the road as near it, for the edge may lie behind a field)
  {id:'dead limbs',make:rami,giace:1,cede:0,n:420,pari:1.5,colony:1.6,bordo:.3,piede:.4,size:[.55,1.15],wide:.9,open:0,shade:.6,wet:.05,rock:0,near:2.6,far:40,sway:0,stage:.5,lamina:0,gloss:0,reach:80,bark:c(.19,.165,.14),tinte:[c(.2,.1,.04),c(.2,.1,.04),c(.2,.1,.04),c(.2,.1,.04)]},
  {id:'edge brush',tronco:.2,make:brush,shed:.12,n:1300,pari:1.1,colony:1.35,bordo:.85,size:[.75,1.3],wide:.6,open:.03,shade:.07,wet:.3,rock:.06,near:4.2,far:46,sway:.04,stage:.5,lamina:0,gloss:.18,reach:150,bark:hud?c(.17,.14,.1):c(.13,.075,.058),tinte:hud?[c(.2,.21,.05),c(.46,.36,.065),c(.4,.21,.05),c(.19,.05,.035)]:[c(.13,.15,.045),c(.34,.26,.065),c(.21,.062,.042),c(.115,.036,.036)]},
  ...(real?.treeline?[{id:'bilberry mats',make:mats,giace:1,cede:.5,shed:.1,n:2300,da:1110,colony:1.7,size:[.8,1.5],wide:.4,open:.85,shade:.2,wet:.5,rock:.95,near:1.9,far:28,sway:.02,stage:.5,lamina:6,gloss:.2,reach:85,bark:c(.13,.08,.06),tinte:[c(.11,.105,.035),c(.27,.125,.045),c(.26,.06,.03),c(.16,.03,.027)]}]:[]),
  {id:'winterberry',make:berries,shed:.95,n:130,size:[.7,1.15],wide:.9,open:.3,shade:.12,wet:1,rock:0,near:3.6,far:36,sway:.03,stage:.6,lamina:0,gloss:.2,reach:120,bark:c(.2,.18,.16),tinte:[c(.2,.22,.05),c(.4,.32,.07),c(.3,.2,.06),c(.5,.035,.02)]},
  {id:'hay-scented fern',make:hayfern,bordo:.4,giace:1,cede:.5,n:1500,size:[.75,1.35],wide:.35,open:.35,shade:.9,wet:.4,rock:.03,near:1.6,far:32,sway:.12,stage:.45,lamina:6,gloss:.02,reach:62,colony:1.5,bark:c(.24,.16,.08),tinte:[c(.3,.27,.09),c(.42,.33,.15),c(.36,.24,.1),c(.22,.13,.055)]},
  {id:'wood fern',make:woodfern,bordo:.25,tronco:.3,giace:1,cede:.42,piede:.6,n:900,size:[.7,1.25],wide:.35,open:.04,shade:.75,wet:.3,rock:.06,near:1.8,far:32,sway:.06,stage:.35,lamina:6,gloss:.2,reach:62,colony:1.2,bark:c(.2,.13,.07),tinte:[c(.038,.075,.02),c(.055,.1,.027),c(.085,.12,.035),c(.24,.2,.07)]},
  {id:'bracken',make:bracken,cede:.4,n:460,size:[.8,1.4],wide:.5,open:.6,shade:.3,wet:.1,rock:.05,near:2.2,far:32,sway:.1,stage:.55,lamina:6,gloss:.03,reach:75,colony:1.6,bark:c(.24,.13,.05),tinte:[c(.34,.27,.08),c(.4,.23,.08),c(.31,.15,.055),c(.2,.1,.045)]}
]
// How high above the sea each kind climbs in these mountains (m); over the last 120 m it thins out.
// The road to Whiteface goes from 710 to 1,400 m: up there only low blueberry is left among the firs.
const CIMA={'edge brush':1100,hobblebush:1150,'witch hazel':800,beech:900,maple:900,blackberry:1100,sumac:600,blueberry:1240,laurel:900,winterberry:800,'hay-scented fern':1000,'wood fern':1320,bracken:850}
// How far each mesh reaches and which share of the leaves is still drawn where
// it takes over: lod.x metres with all leaves, then 1/distance down to lod.y.
const BANDE=[0,26,62],FULL=16,LEAST=.08,TWIGS=26
const share=d=>Math.min(1,Math.max(LEAST,FULL/Math.max(d,.01)))

// For a look at single plants outside the game.
export const bench={PIANTE,Cespo,vertex,fragment,shared}
// Radius of a trunk at the ground, per kind of tree (radici.js), in units of its matrix.
const PIEDE=[.36,.3,.17,.3,.19]
export class Macchia{
  // land: the tree lists of the landscape (landscape.js), once they exist
  constructor(u,near,far,own,lib,land){
    this.land=land;this.fusti=new Map();this.waited=0
    this.root=new T.Group();this.root.name='Macchia • shrubs and ferns'
    this.chunks=new Map();this.seen={}
    this.anchor={value:new T.Vector3()};this.reach={value:0};this.grainy={value:0}
    const maps={capN:near.capM,frame:near.frame,capF:far.capM,maskF:far.maskM,mapA:far.mapA,mapC:far.mapC,mapD:far.mapD,mapE:far.mapE,frameF:far.frame}
    const code=[vertex(lib),fragment,depthVertex(lib),depthFragment]
    this.kinds=PIANTE.map((k,i)=>{
      const K=new Cespo(9001+i*577);k.make(K);const base=K.geometry()
      const uniforms={...u,...own,...maps,anchor:this.anchor,reach:this.reach,grainy:this.grainy,
        specie:{value:new T.Vector4(k.size[0],k.size[1],k.wide,k.reach)},gusto:{value:new T.Vector4(k.open,k.shade,k.wet,k.rock)},dove:{value:new T.Vector4(k.near,k.far+PAVE,k.sway,k.stage)},
        bordo:{value:new T.Vector4(k.bordo??0,k.cede??.1,k.giace??0,k.piede??0)},lod:{value:new T.Vector4(FULL,LEAST,TWIGS,k.shed??.75)},tinte:{value:k.tinte},scorza:{value:k.bark},lamina:{value:k.lamina},gloss:{value:k.gloss}}
      const mat=new T.ShaderMaterial({name:'Macchia',uniforms,vertexShader:code[0],fragmentShader:code[1],side:T.DoubleSide})
      const depth=new T.ShaderMaterial({name:'Macchia shadow',uniforms,vertexShader:code[2],fragmentShader:code[3],side:T.DoubleSide,colorWrite:false})
      const mesh=(cap,from,m,name,e)=>{
        const g=new T.InstancedBufferGeometry();for(const n in base.attributes)g.setAttribute(n,base.attributes[n]);g.setIndex(base.userData.from(from,e))
        g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
        const spot=new T.InstancedBufferAttribute(new Float32Array(4*cap),4);spot.setUsage(T.DynamicDrawUsage);g.setAttribute('spot',spot);g.instanceCount=0
        const o=new T.Mesh(g,m);o.name=name;o.frustumCulled=false;o.matrixAutoUpdate=false;o.visible=false
        return {o,g,spot,cap,n:0}
      }
      const lods=BANDE.map((d,b)=>{const l=mesh(b?1300:480,max(0,d-4),mat,`Macchia • ${k.id} ${b}`);l.o.layers.set(7);l.o.renderOrder=3+.1*b;this.root.add(l.o);return l})
      const cast=mesh(700,20.5,depth,`Macchia • ${k.id} shadow`,0) // (all leaves, but coarse wood: a shadow has no round twigs)
      return {...k,lods,cast,uniforms,tris:lods.map(l=>(l.g.index.count/3)|0)}
    })
    this.casters=new T.Scene();this.casters.matrixWorldAutoUpdate=false;for(const k of this.kinds){k.cast.o.layers.set(3);this.casters.add(k.cast.o)}
    this.strip=new T.Frustum();this.mat=new T.Matrix4();this.ball=new T.Sphere()
    console.info('macchia',this.kinds.map(k=>k.id+' '+k.tris.join('/')).join(', '))
  }
  // The trunks of a stretch by cells of three metres, each in every cell it touches:
  // no shrub and no fern grows out of a tree. null: that stretch is not planted yet.
  tronchi(i,now){
    let t=this.fusti.get(i);if(t)return t
    const land=this.land?.();if(!land?.grove)return this.nessuno??=new Map()
    const m=now?land.get('grove',i):land.grove.get(i);if(!m)return null
    t=new Map()
    for(let j=0;j<m.length;j+=STRIDE){
      const id=m[j+19];if(!(id<=4))continue
      const r=PIEDE[id]*hypot(m[j],m[j+1],m[j+2]),x=m[j+12],z=m[j+14],R=1.25*r+.9
      for(let a=floor((x-R)/3);a<=floor((x+R)/3);a++)for(let b=floor((z-R)/3);b<=floor((z+R)/3);b++){const k=a*65536+b;let l=t.get(k);if(!l)t.set(k,l=[]);l.push(x,z,r)}
    }
    this.fusti.set(i,t);return t
  }
  // Candidates of 80 m of road: [x, z, how good the site must be, number] per kind.
  // One kind per call, returns its number; -2 when the time was up before it was
  // through, -1 when all are dealt. (A whole stretch at once took a frame of its own.)
  deal(i,limit=1.5){
    let q=this.chunks.get(i);if(!q)this.chunks.set(i,q=[])
    const j=q.length,k=this.kinds[j];if(!k)return -1
    // (the trees come from a worker; nobody waits longer than two seconds for them)
    const legni=this.tronchi(i,limit>1e6)
    if(!legni){if(this.waited++<120)return -2;this.fusti.set(i,new Map());this.waited=0}
    const w=q.part??={m:0,v:[],rng:random(i*7919+j*131+17)},{v,rng}=w,n=k.n,t0=performance.now()
    for(;w.m<n;w.m++){
      if((w.m&15)===15&&performance.now()-t0>limit){w.m++;return -2}
      const d=(i+(w.m+rng())/n)*CHUNK,s=rng()<.5?-1:1,a=PAVE+k.near*.4+rng()**(k.pari??1.9)*(k.far-k.near*.4),t=rng(),id=rng()
      if(d<-40||d>LENGTH+60||ranges(d,bridges,4))continue
      // Every kind has its stands: it likes its own company.
      const near=noise(d*.041+j*17.3,s*(3.1+j)+a*.05)*.5+noise(d*.13+j*7.7,s*9.2+a*.11)*.35,colony=smooth(-.12*(k.colony??1),.42,near)*1.15
      if(t>=colony)continue
      const l=s*a,p=sidePoint(d,l)
      if(p.y+(real?.datum??0)>(CIMA[k.id]??9e3)-120*id||k.da&&p.y+real.datum<k.da+120*id)continue
      if(!offRoad(p.x,p.z,k.near*.45)||signPocket(d,l,1.2*k.wide+.6,k.wide*1.1)>.02||rasato(p.x,p.z))continue
      const cx=floor(p.x/3),cz=floor(p.z/3),ceppi=legni?.get(cx*65536+cz);let free=true,q=0
      if(ceppi)for(let o=0;o<ceppi.length&&free;o+=3)free=hypot(p.x-ceppi[o],p.z-ceppi[o+1])>1.25*ceppi[o+2]+.14+.45*k.wide*k.size[0]
      // Round the trees the mower and the rough of the roadside stop: there the brush closes up,
      // or the trunks of the first row stand like poles on a swept floor. (Marked by a whole 1 in
      // front of the number: update() takes the share of the preset first, then this.)
      if(free&&k.bordo&&legni&&a<PAVE+17)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(legni.has((cx+a)*65536+cz+b)){q=1;a=b=2}
      if(free)v.push(p.x,p.z,t/colony,q+.999*id)
    }
    q.part=null;q.push(new Float32Array(v))
    return j
  }
  // tier: share of the plants, share of the reach. One new chunk per frame at most.
  update(cam,at,dens,range){
    this.dens=dens
    const here=floor(at/CHUNK),e=cam.position,m=cam.matrixWorld.elements,S=this.seen
    let fresh=-1,all=false
    if(!this.chunks.has(here)){all=true;for(const o of [0,1,-1,2])while(this.deal(here+o,1e9)!==-1);}
    else for(const o of [0,1,-1,2,3,-2])if((fresh=this.deal(here+o))!==-1)break
    for(const i of this.chunks.keys())if(abs(i-here)>5)this.chunks.delete(i)
    for(const i of this.fusti.keys())if(abs(i-here)>5)this.fusti.delete(i)
    this.lodFor(range)
    const still=!all&&abs(S.fov-cam.fov)<.005*cam.fov&&S.range===range&&S.dens===dens&&abs(e.x-S.x)+abs(e.z-S.z)+abs(e.y-S.y)<1.6&&abs(m[8]-S.a)+abs(m[9]-S.b)+abs(m[10]-S.c)<.03
    if(still&&fresh<0)return
    if(!still){    S.fov=cam.fov;S.range=range;S.dens=dens;S.x=e.x;S.y=e.y;S.z=e.z;S.a=m[8];S.b=m[9];S.c=m[10]}
    const fl=hypot(m[8],m[10])||1,fx=-m[8]/fl,fz=-m[10]/fl,steep=abs(m[9])>.5
    const ta=Math.tan(cam.fov*PI/360)*cam.aspect*1.12/max(.3,fl),cc=1/hypot(1,ta),sc=ta*cc
    for(const [j,k] of this.kinds.entries()){
      if(still&&j!==fresh)continue
      const R=k.reach*range,R2=R*R,folto=k.tronco??.45,wide=k.wide*k.size[1]*1.5+2.6
      for(const l of k.lods)l.n=0
      for(const [i,q] of this.chunks){
        if(abs(i-here)>4)continue
        const v=q[j];if(!v)continue
        for(let o=0;o<v.length;o+=4){
          if(v[o+2]>dens)continue
          const x=v[o]-e.x,z=v[o+1]-e.z,r2=x*x+z*z
          if(r2>R2||!steep&&abs(x*fz-z*fx)*cc-(x*fx+z*fz)*sc>wide)continue
          const l=k.lods[r2<BANDE[1]*BANDE[1]?0:r2<BANDE[2]*BANDE[2]?1:2]
          if(l.n>=l.cap)continue
          const a=l.spot.array,w=4*l.n++
          const f=v[o+3];a[w]=v[o];a[w+1]=v[o+1];a[w+2]=v[o+2]/dens*(f<1?1:folto);a[w+3]=f%1
        }
      }
      for(const l of k.lods){
        l.g.instanceCount=l.n;l.o.visible=l.n>0
        if(l.n){l.spot.clearUpdateRanges();l.spot.addUpdateRange(0,4*l.n);l.spot.needsUpdate=true}
      }
    }
  }
  lodFor(range){
    if(this.range===range)return
    this.range=range
    for(const k of this.kinds)k.uniforms.specie.value.w=k.reach*range
  }
  // Shadows in the near sun map (renderer.js shadow()). It is drawn in strips,
  // a few frames apart: only what stands in the strip of this camera.
  // more: something else hangs in the scene of the casters (legna.js).
  cast(r,cam,more){
    const F=this.strip.setFromProjectionMatrix(this.mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),B=this.ball,e=this.seen,R=46,dens=this.dens
    this.grainy.value=1;this.anchor.value.set(e.x,0,e.z);this.reach.value=R
    let any=!!more
    for(const [j,k] of this.kinds.entries()){
      const l=k.cast,a=l.spot.array,folto=k.tronco??.45;l.n=0;B.radius=k.wide*k.size[1]*1.5+1.5
      for(const q of this.chunks.values()){
        const v=q[j];if(!v)continue
        for(let o=0;o<v.length&&l.n<l.cap;o+=4){
          if(v[o+2]>dens||(v[o]-e.x)**2+(v[o+1]-e.z)**2>R*R)continue
          B.center.set(v[o],e.y,v[o+1]);if(!F.intersectsSphere(B))continue
          const w=4*l.n++,f=v[o+3];a[w]=v[o];a[w+1]=v[o+1];a[w+2]=v[o+2]/dens*(f<1?1:folto);a[w+3]=f%1
        }
      }
      l.g.instanceCount=l.n;l.o.visible=l.n>0
      if(l.n){any=true;l.spot.clearUpdateRanges();l.spot.addUpdateRange(0,4*l.n);l.spot.needsUpdate=true}
    }
    if(any)r.render(this.casters,cam)
  }
}

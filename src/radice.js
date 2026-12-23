// Radice • how the foot of a tree grows. No DOM, no three: only numbers.
// Measure of everything here: 1 = radius of the trunk where it meets the
// ground. radici.js scales it to the tree and lays it on the ground as drawn.
//
//  Growth. Five to eleven main roots leave the trunk as buttresses, wind
//    outwards, taper, fork by the pipe rule (r² = a² + b²), dive under the soil
//    and come up again. Thin wiry ones run between them.
//  Surface. All roots and the flare of the trunk together are ONE height over
//    the ground, H(x,z), joined softly: so a fork, a web between two toes and
//    the way from bark to root have no seam and no crease from the machine.
//  Mesh. A sleeve round the trunk and one long ribbon that runs over root after
//    root; both take their points from H. Every variant has the same number of
//    points, so one draw call holds all trees of the forest.
const {sin,cos,PI,hypot,max,min,abs,floor,exp,sqrt,log,atan2,round,pow}=Math,TAU=2*PI
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// How far under its ridge a root is at a half widths beside it: a tube (e: its upright half axis), or, near the
// trunk (g 1), a bell that runs out softly into the soil.
const fianco=(a,b,up,e,g)=>{const t=e*(a<.96?1-sqrt(1-a*a):.72+(a-.96)*3.43);if(g<=0)return t;const w=(up+.34*b)*(1-exp(-1.15*a*a))+max(0,a-1.5)*.5*b;return g>=1?w:t+(w-t)*g}
function random(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// n main roots; wide: half width at the trunk; long; rise: height of the ridge
// where it leaves the trunk; f, lam: flare of the trunk between the roots;
// forks per root; snake: how much they wind (they run on in one direction, with small
// kinks round stones); out: how far a root stands out of the soil near the trunk (1: half
// a tube), via: the same a step or two farther, where only its back shows; web: how softly neighbours grow together; fine:
// thin ones per main root.
export const ABITI=[
  {id:'oak',n:[4,6],wide:.42,long:[3.6,6.4],rise:1.05,f:.3,lam:.8,forks:.8,snake:.16,out:.42,via:.16,web:.3,fine:.6,dive:.6},
  {id:'beech',n:[5,7],wide:.4,long:[3,5.4],rise:.92,f:.36,lam:.9,forks:.6,snake:.16,out:.36,via:.12,web:.36,fine:.4,dive:.7},
  {id:'maple',n:[4,7],wide:.41,long:[4,7.4],rise:1.12,f:.3,lam:.8,forks:1.1,snake:.2,out:.46,via:.2,web:.3,fine:.8,dive:.5},
  {id:'birch',n:[4,6],wide:.34,long:[4.4,8.4],rise:.86,f:.3,lam:.75,forks:1,snake:.26,out:.52,via:.28,web:.24,fine:1,dive:.45},
  {id:'hemlock',n:[5,8],wide:.33,long:[4.6,8.4],rise:.86,f:.32,lam:.7,forks:1.2,snake:.28,out:.54,via:.3,web:.24,fine:1.2,dive:.4},
  {id:'pine',n:[4,6],wide:.38,long:[3.2,5.8],rise:.84,f:.34,lam:.85,forks:.7,snake:.18,out:.4,via:.15,web:.3,fine:.5,dive:.65},
  {id:'spruce',n:[6,9],wide:.29,long:[4.2,8],rise:.76,f:.32,lam:.62,forks:1.1,snake:.28,out:.52,via:.28,web:.22,fine:1.2,dive:.4}
]
export const VARIANTI=3
// Height of the sleeve over the ground, in trunk radii: above it the bare pole goes on.
export const CIMA=4.6

const DS=.16
// The ridge of a buttress runs up the trunk ever steeper and never ends in a
// shoulder: height over the root at r1 from the wall of the trunk. (Worked out at
// every point. Laid along the centreline as numbers it made a shelf there.)
const cresta=(A,r1)=>r1>6?0:A*log(1+2.3/(max(0,r1)+.004))*exp(-max(0,r1)/1.5)
// One root: a centreline with half width b, ridge height top and vertical half axis e.
function radice(R,h,{x,z,az,b0,L,trunk,parent,at=0,rank=0,drift=0,dive=99}){
  const k1=.55+.45*R(),k2=1.6+1.1*R(),p1=R()*TAU,p2=R()*TAU,w1=R()*TAU,w2=R()*TAU,kink=[[0,0]],n=max(5,round(L/DS)),q={x:[],z:[],b:[],top:[],low:[],s:[],az:[],rank,trunk,az0:az,L,b0,A:trunk?h.rise*.72*(b0/h.wide)**.7:0,kids:[]}
  // Where it goes under and where it comes up again.
  const under=[]
  if(rank<2){
    let s=trunk?3.9+R()*L*.5:2+R()*L*.6
    while(s<L-.9){const l=.7+1.7*R();under.push([s,s+l]);if(R()>.72)break;s+=l+1.3+2.6*R()}
  }
  for(let s=(trunk?1.5:.7)+R();s<L;s+=.8+1.5*R())kink.push([s,(R()-.5)*(rank>1?.9:.62)])
  for(let i=0,g=0;i<=n;i++){
    const s=i/n*L;while(g<kink.length-1&&kink[g+1][0]<=s)g++
    const free=trunk?smooth(1.25,3.4,s):smooth(0,1.4,s)
    const a=az+drift*s*.12+free*h.snake*(.5*sin(k1*s+p1)+.3*sin(k2*s+p2))*(rank>1?2.4:1)+(g?mix(kink[g-1][1],kink[g][1],smooth(0,.34,s-kink[g][0])):0)
    const t=s/L,taper=pow(max(0,1-t),.5)
    const b=trunk?(b0*(.56+.44*exp(-max(0,s-1)/1.15)))*mix(1,taper,smooth(1,2.6,s))+.028:b0*(.32+.68*taper)*smooth(1.02,.8,t)+.012
    const wave=.5*sin(.83*s+w1)+.32*sin(2.1*s+w2)
    // (it goes under slowly, a hand's breadth on a metre, and thins on the way: no end is ever seen)
    const from=min(2.8,L*.45),tail=clamp((s-L+from)/from);let sink=max(tail**1.4*(1.15*b+.09),smooth(dive-1.3,dive+.5,s)*(1.2*b+.12))
    for(const [u,v] of under)sink=max(sink,smooth(u-1.5-3*b,u,s)*(1-smooth(v,v+1.4+3*b,s))*(1.1*b+.07))
    let low=mix(h.out,h.via,trunk?smooth(1.3,3.4,s):smooth(0,1.6,s))*b*(1+.5*wave)-sink
    if(parent){const j=min(parent.s.length-1,round(at)),k=smooth(0,1.5*parent.b[j]+.25+1.6*max(0,parent.top[j]-parent.low[j]),s);low=mix(parent.top[j]-.25*parent.b[j],low,k)}
    const dip=clamp(sink/(.5*b+.05));q.x.push(x);q.z.push(z);q.b.push(b*(1-.6*dip**1.5)*(1-.7*smooth(.45,1,tail)));q.low.push(low);q.top.push(low+cresta(q.A,s-1));q.s.push(s);q.az.push(a)
    x+=cos(a)*L/n;z+=sin(a)*L/n
  }
  return q
}
export function cresce(kind,seed){
  const h=ABITI[kind],R=random(9176*(kind+1)+131*seed+7),roots=[]
  const n=h.n[0]+floor(R()*(h.n[1]-h.n[0]+1)),turn=R()*TAU,big=floor(R()*n)
  // A wide hollow here, two close together there: no star.
  const gap=Array.from({length:n},()=>.5+1.2*R()**1.2),all=gap.reduce((x,y)=>x+y,0);let az=turn
  for(let i=0;i<n;i++){
    // One or two strong ones, the others weaker, none like its neighbour; many a toe is under the leaves after a step.
    az+=gap[i]/all*TAU
    const g=i===big?1.15+.25*R():i===(big+floor(n*.4+.5))%n?.9+.2*R():.42+.45*R(),L=mix(h.long[0],h.long[1],R())*(.36+.64*g)
    roots.push(radice(R,h,{x:.3*cos(az),z:.3*sin(az),az,b0:h.wide*g,L:L+1,trunk:true,drift:(R()-.5)*.8,dive:R()<h.dive?1.7+1.5*g*(.6+.8*R()):99}))
  }
  const branch=(p,rank,most)=>{
    const from=p.trunk?2.1:.8,room=p.L-from-(rank===1?2.4:1.6)
    if(room<.5)return
    const m=floor(most+R())
    let side=R()<.5?-1:1
    for(let i=0;i<m;i++){
      const s=from+room*((i+.15+.7*R())/m),j=min(p.s.length-2,round(s/p.L*(p.s.length-1)));side=-side
      // (high on a buttress a fork would hang down its flank)
      if(p.top[j]<-.05*p.b[j]||p.b[j]<.055||p.top[j]-p.low[j]>.42)continue
      const share=.55+.27*R(),b0=p.b[j]*share,open=(.42+.5*R())*side,q=radice(R,h,{x:p.x[j],z:p.z[j],az:p.az[j]+open,b0,L:max(rank===1?2.6:1.9,(p.L-p.s[j])*(.5+.5*R())*(rank===2?.75:1)),parent:p,at:j,rank,drift:-open*.9})
      // The pipe rule: what the child carries, the parent loses.
      const left=sqrt(max(.3,1-share*share*.75));for(let k=j;k<p.b.length;k++){const w=mix(1,left,smooth(0,.7,p.s[k]-p.s[j]));const less=h.out*p.b[k]*(1-w)*.6;p.top[k]-=less;p.low[k]-=less;p.b[k]*=w}
      q.from=p;q.fromAt=j;roots.push(q);p.kids.push(q)
    }
  }
  const main=roots.slice();for(const p of main)branch(p,1,h.forks*(.6+.5*p.b0/h.wide))
  const second=roots.slice(main.length);for(const p of second)if(p.L>2)branch(p,2,h.forks*.45)
  // Thin wiry ones.
  for(const p of main.concat(second.slice(0,8))){
    const m=floor(h.fine*(p.trunk?1:.5)+R())
    for(let i=0;i<m;i++){
      const j=floor(mix(p.trunk?.18:.1,.8,R())*(p.s.length-1)),side=R()<.5?-1:1
      // (never from high on a buttress: there it hung down the flank like a worm)
      if(p.top[j]<0||p.top[j]>.42)continue
      const q=radice(R,h,{x:p.x[j],z:p.z[j],az:p.az[j]+side*(.6+.7*R()),b0:.045+.045*R(),L:1.7+2.2*R(),parent:p,at:j,rank:3,drift:(R()-.5)*3})
      q.from=p;q.fromAt=j;roots.push(q)
    }
  }
  // Arc along the ridge, from the top of the sleeve: the bark runs by it.
  for(const q of roots){
    q.arc=[];let a=0
    if(q.from)a=q.from.arc[q.fromAt]
    else a=CIMA-h.rise*q.b0/h.wide*.8
    q.s.forEach((s,i)=>{if(i&&(!q.trunk||s>1))a+=hypot(q.x[i]-q.x[i-1],q.z[i]-q.z[i-1],(q.top[i]-q.top[i-1])*.8);q.arc.push(a)})
    q.lat=q.from?q.from.lat:q.az0
  }
  return {h,roots,kind,seed}
}

const GIRO=Array.from({length:8},(_,i)=>[.15,.45].map(r=>[cos(i*TAU/8+.3)*r,sin(i*TAU/8+.3)*r,r]))
// The one surface. Points of the grid know which pieces of root come near.
export class Campo{
  constructor(tree){
    this.h=tree.h;this.roots=tree.roots
    let r=3;for(const q of tree.roots)for(let i=0;i<q.x.length;i++)r=max(r,abs(q.x[i])+q.b[i]*2,abs(q.z[i])+q.b[i]*2)
    this.r=r+.5;this.C=.4;this.N=Math.ceil(2*this.r/this.C);this.cells=new Map();this.near=new Float64Array(64)
    tree.roots.forEach((q,k)=>{
      for(let i=1;i<q.x.length;i++){
        const w=max(q.b[i],q.b[i-1])*1.35+.12,x0=min(q.x[i],q.x[i-1])-w,x1=max(q.x[i],q.x[i-1])+w,z0=min(q.z[i],q.z[i-1])-w,z1=max(q.z[i],q.z[i-1])+w
        for(let a=this.cell(x0);a<=this.cell(x1);a++)for(let b=this.cell(z0);b<=this.cell(z1);b++){const c=a*4096+b;let l=this.cells.get(c);if(!l)this.cells.set(c,l=[]);l.push(k,i)}
      }
    })
    this.out={k:-1,d:0,s:0,arc:0,w:0}
  }
  cell(x){return floor((x+this.r)/this.C)}
  // Height of the bare flare between the roots.
  trunk(rho){const {f,lam}=this.h;return rho<=1.00001?20:min(20,lam*log(f/(rho-1)))}
  height(x,z,find){
    const rho=hypot(x,z),{web}=this.h,k=mix(web,.045,smooth(1.3,3.6,rho)),l=this.cells.get(this.cell(x)*4096+this.cell(z))
    let m=max(-1.4,this.trunk(rho)),sum=1,best=-9,bk=-1,bd=0,ba=0,bs=0,bw=0
    if(l){
      // (neighbours in the list belong to one root: only its nearest piece counts)
      let q=-1,d2=1e9,hh=0,dd=0,aa=0,ss=0,ww=0
      const done=()=>{if(q<0)return;const v=hh;if(v>best){best=v;bk=q;bd=dd;ba=aa;bs=ss;bw=ww}if(v>m){sum=1+sum*exp((m-v)/k);m=v}else sum+=exp((v-m)/k)}
      for(let o=0;o<l.length;o+=2){
        const kk=l[o],i=l[o+1],r=this.roots[kk]
        if(kk!==q){done();q=kk;d2=1e9}
        const ax=r.x[i-1],az=r.z[i-1],ex=r.x[i]-ax,ez=r.z[i]-az,t=clamp(((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)),dx=x-ax-ex*t,dz=z-az-ez*t,e2=dx*dx+dz*dz
        if(e2>=d2)continue
        d2=e2
        const b=mix(r.b[i-1],r.b[i],t),s=mix(r.s[i-1],r.s[i],t),up=r.trunk?cresta(r.A,mix(rho,s,smooth(1.3,2.4,rho))-1):0,top=mix(r.low[i-1],r.low[i],t)+up,e=b+.86*up,d=sqrt(e2)*(ex*dz-ez*dx<0?-1:1),u=d/b,a=abs(u)
        // Not a lathe's work: ribs along it, knots, a flat side here and there.
        const ph=kk*1.7,rib=.055*sin(u*4.2+s*1.3+ph)*(1-min(1,a))+.05*sin(s*2.7+ph*2.3)*cos(u*1.6)+.035*sin(s*6.1+u*2.2+ph)
        hh=top-fianco(a,b,max(0,top),e,r.trunk?1-smooth(1.9,3.1,rho):0)+b*rib*2*(a<1?1:max(0,2-a))
        dd=d;aa=mix(r.arc[i-1],r.arc[i],t);ss=s
        // How far round the wood from its ridge: down the flank as well as sideways,
        // measured across the way the ridge runs (upright on the trunk, level outside).
        if(find){const g=(r.low[i]-r.low[i-1])/(r.s[i]-r.s[i-1])+(r.trunk?(cresta(r.A,s-.94)-cresta(r.A,s-1.06))/.12:0);ww=(d<0?-1:1)*hypot(d,max(0,top-hh)/sqrt(1+g*g))}
      }
      done()
    }
    if(find){find.k=bk;find.h=best;find.d=bd;find.arc=ba;find.s=bs;find.w=bw}
    return m+k*log(sum)
  }
  // (one-sided, away from the axis: two looks instead of four)
  // Height of one root alone, without its knots: which of two neighbours owns a place?
  one(r,x,z){
    const rho=hypot(x,z);let d2=1e9,hh=-9
    for(let i=1;i<r.x.length&&r.s[i-1]<4.2;i++){
      const ax=r.x[i-1],az=r.z[i-1],ex=r.x[i]-ax,ez=r.z[i]-az,t=clamp(((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)),dx=x-ax-ex*t,dz=z-az-ez*t,e2=dx*dx+dz*dz
      if(e2>=d2)continue
      d2=e2
      const b=mix(r.b[i-1],r.b[i],t),s=mix(r.s[i-1],r.s[i],t),up=cresta(r.A,mix(rho,s,smooth(1.3,2.4,rho))-1),a=sqrt(e2)/b
      const top=mix(r.low[i-1],r.low[i],t)+up;hh=top-fianco(a,b,max(0,top),b+.86*up,1-smooth(1.9,3.1,rho))
    }
    return hh
  }
  normal(x,z,H,out,e=.03){
    const p=x>0?e:-e,q=z>0?e:-e,gx=(this.height(x+p,z)-H)/p,gz=(this.height(x,z+q)-H)/q,l=1/sqrt(1+gx*gx+gz*gz)
    out[0]=-gx*l;out[1]=l;out[2]=-gz*l;return out
  }
  // How much of the sky the neighbours hide.
  // (steep: how upright the place is. A wall hides half the sky from itself, and the light
  // knows that from its normal: only what the neighbours take beyond the bare pole counts.)
  open(x,z,H,steep=0){
    let o=0,p=0
    for(let i=0;i<8;i++){let w=0,v=0;for(const [c,s,r] of GIRO[i]){w=max(w,(this.coarse(x+c,z+s)-H)/r);if(steep>0)v=max(v,(max(0,min(6,this.trunk(max(1.012,hypot(x+c,z+s)))))-H)/r)}o+=w/sqrt(1+w*w);p+=v/sqrt(1+v*v)}
    return clamp((1-1.05*o/8)/mix(1,max(.3,1-1.05*p/8),steep),.12,1)
  }
  // The same surface from a grid of .17: enough to say what stands around.
  coarse(x,z){
    const c=.17,n=this.n??=Math.ceil(2*this.r/c)+2,g=this.grid??=new Float32Array(n*n).fill(-99),u=clamp((x+this.r)/c,0,n-1.01),v=clamp((z+this.r)/c,0,n-1.01),i=floor(u),j=floor(v),s=u-i,t=v-j
    const at=(a,b)=>{const k=b*n+a;let h=g[k];if(h===-99)g[k]=h=max(0,min(6,this.height(a*c-this.r,b*c-this.r)));return h}
    return mix(mix(at(i,j),at(i+1,j),s),mix(at(i,j+1),at(i+1,j+1),s),t)
  }
}

// Points across a root: from under the ground over the ridge to the other side.
const FETTE={9:[-1.16,-.955,-.76,-.4,0,.4,.76,.955,1.16],5:[-1.12,-.72,0,.72,1.12]}
// The columns of the sleeve follow the wood: one on the ridge of every main root, two in
// the hollow between two neighbours, the others between them. Each is a way out from the
// trunk (azimuth over radius). So every buttress has its own bark, laid along its ridge
// without stretch, and where two meet in the hollow the bark ends in a crease, as on a tree.
const PASSI=[1,1.03,1.08,1.15,1.25,1.4,1.6,1.8,2,2.2,2.45,2.7,3.05],INCONTRO=2.05
function vie(tree,F,A){
  const main=tree.roots.filter(q=>q.trunk),n=main.length
  const ridge=main.map(q=>{
    const r=[],a=[];let p=q.az0
    for(let i=0;i<q.x.length;i++){const h=hypot(q.x[i],q.z[i]);if(r.length&&h<r.at(-1)+.005)continue;let f=atan2(q.z[i],q.x[i]);f+=TAU*round((p-f)/TAU);p=f;r.push(h);a.push(f);if(h>3.3)break}
    return PASSI.map(o=>{let i=1;while(i<r.length-1&&r[i]<o)i++;return mix(a[i-1],a[i],clamp((o-r[i-1])/(r[i]-r[i-1]||1)))})
  })
  const valley=main.map((q,i)=>PASSI.map((o,k)=>{
    const w=main[(i+1)%n];let lo=ridge[i][k],hi=ridge[(i+1)%n][k]+(i===n-1?TAU:0);const gap=hi-lo;if(gap<.03)return .5*(lo+hi)
    lo+=.1*gap;hi-=.1*gap;for(let m=0;m<12;m++){const c=.5*(lo+hi),x=cos(c)*o,z=sin(c)*o;if(F.one(q,x,z)>F.one(w,x,z))lo=c;else hi=c}
    return .5*(lo+hi)
  }))
  const edge=(i,side)=>side>0?valley[i]:valley[(i+n-1)%n].map(v=>i?v:v-TAU),seg=new Array(2*n).fill(1)
  const wide=seg.map((_,h)=>{const i=h>>1,e=edge(i,h%2?1:-1);return .3+abs(e[5]-ridge[i][5])})
  for(let left=A+1-3*n;left>0;left--){let best=0;for(let h=1;h<2*n;h++)if(wide[h]/seg[h]>wide[best]/seg[best])best=h;seg[best]++}
  const cols=[]
  main.forEach((q,i)=>{
    const put=(t,side)=>{const e=edge(i,side);cols.push({i,t,side,way:PASSI.map((_,k)=>mix(ridge[i][k],e[k],t))})}
    for(let j=seg[2*i];j>0;j--)put(pow(j/seg[2*i],1.15),-1)
    put(0,1)
    for(let j=1;j<=seg[2*i+1];j++)put(pow(j/seg[2*i+1],1.15),1)
  })
  return {main,cols}
}
const lungo=(way,r)=>{let i=1;while(i<PASSI.length-1&&PASSI[i]<r)i++;return mix(way[i-1],way[i],clamp((r-PASSI[i-1])/(PASSI[i]-PASSI[i-1])))}
// The mesh of one variant: [x, z, H, open] [nx, nz, u, v] [half width, rank, ny, way to the centreline] per point.
//   sleeve: A + 1 columns, B rows; ribbon: M rings of P points.
export function maglia(tree,{A,B,M,P,fine=true}){
  const F=new Campo(tree),n=(A+1)*B+M*P,a=new Float32Array(4*n),b=new Float32Array(4*n),c=new Float32Array(4*n),N=[0,1,0],f=F.out;let o=0
  const put=(x,z,H,u,v,w,rank,flat,lift=0,true_=H,cx=0,cz=0)=>{
    F.normal(x,z,true_,N,rank<0?.04:max(.02,w*.16))
    const steep=1-smooth(.2,.75,N[1])
    if(flat){const l=hypot(x,z)||1,k=flat;N[0]=mix(N[0],x/l,k);N[2]=mix(N[2],z/l,k);N[1]*=1-k;const m=hypot(...N);N[0]/=m;N[1]/=m;N[2]/=m}
    a[o]=x;a[o+1]=z;a[o+2]=H+lift;a[o+3]=H>3.4?1:mix(F.open(x,z,max(H,0),steep),1,smooth(1.5,3.4,H));b[o]=N[0];b[o+1]=N[2];b[o+2]=u;b[o+3]=v;c[o]=w;c[o+1]=rank;c[o+2]=N[1]
    c[o+3]=rank<0?0:round(clamp((cx-x)/2.4+.5)*2047)*2048+round(clamp((cz-z)/2.4+.5)*2047);o+=4
  }
  // Leaves have gathered in the hollows: heaps against the trunk, deep here, hardly any there.
  const {main,cols}=vie(tree,F,A),rnd=random(tree.kind*77+tree.seed*13+5),fondo=main.map(()=>.16+.56*rnd()**1.2),lontano=main.map(()=>2+.6*rnd())
  const mucchio=(c,r)=>{const v=c.side>0?c.i:(c.i+main.length-1)%main.length,w=smooth(.3,.95,c.t);return w>0&&r>1.0001?fondo[v]*w*(1-1.3*smooth(.9,lontano[v],r))-(1-w)*.5:-9}
  // The sleeve: down the trunk, out over the flare, at even steps along the way.
  const own=new Float64Array((A+1)*B),ways=[],FINE=fine?2.6:3
  cols.forEach((col,j)=>{
    const {way}=col,line=[],X=r=>cos(lungo(way,r))*r,Z=r=>sin(lungo(way,r))*r,at=r=>max(F.height(X(r),Z(r)),mucchio(col,r))
    // the upper part by height: the wall is nearly upright there
    let lo=1.00002
    for(let i=0;i<=14;i++){
      const y=mix(CIMA,.7,pow(i/14,.8));let p=1.00002,q=3
      if(at(q)>y){line.push([q,at(q)]);break}
      for(let k=0;k<22;k++){const m=.5*(p+q);if(at(m)>y)p=m;else q=m}
      const r=max(lo,.5*(p+q));lo=r;line.push([r,y]);if(r>FINE-.15)break
    }
    for(let r=line.at(-1)[0]+.05;r<FINE;r+=.05){const y=at(r);line.push([r,y]);if(y<-.3)break}
    const len=(i,k)=>hypot(X(line[i][0])-X(line[i-1][0]),Z(line[i][0])-Z(line[i-1][0]),(line[i][1]-line[i-1][1])*k)
    const arc=[0],full=[0];for(let i=1;i<line.length;i++){arc.push(arc[i-1]+len(i,line[i][1]>1.6?.5:1));full.push(full[i-1]+len(i,1))}
    ways[j]=r=>{let i=1;while(i<line.length-1&&line[i][0]<r)i++;return mix(full[i-1],full[i],clamp((r-line[i-1][0])/max(1e-6,line[i][0]-line[i-1][0])))}
    let i=1
    for(let k=0;k<B;k++){
      const w=arc.at(-1)*k/(B-1);while(i<line.length-1&&arc[i]<w)i++
      const t=clamp((w-arc[i-1])/max(1e-6,arc[i]-arc[i-1])),r=mix(line[i-1][0],line[i][0],t),x=X(r),z=Z(r)
      const h0=F.height(x,z),heap=mucchio(col,r),y=mix(line[i-1][1],line[i][1],t),shut=1-smooth(2.5,CIMA-.15,y),rr=(1+(r-1)*shut)/r;let H=k?min(max(h0,heap),y+.02):CIMA
      own[j*B+k]=mix(full[i-1],full[i],t)
      // (beyond the meeting the ribbon carries the ridge, the sleeve goes under it)
      put(x*rr,z*rr,H,0,0,1,-1,smooth(CIMA-1.6,CIMA-.1,H),-.03*smooth(1.7,2,r)-.3*smooth(1.95,2.6,r),h0)
      c[o-1]=clamp(heap-h0,-.4,.4) // (more than nothing: leaves lie here, not bark)
      if(k===0){a[o-4]=cos(way[0]);a[o-3]=sin(way[0])} // the first row lies on the pole itself
    }
  })
  // The bark, laid on without stretch: from the ridge outward over the surface, each step taken
  // apart into its share across the grain and its share along it.
  const at=(j,k)=>{const p=4*(j*B+k);return [a[p],a[p+2],a[p+1]]},V=(j,k,i)=>a[4*(j*B+k)+(i===0?0:i===1?2:1)]
  const grain=(j,k)=>{const p=at(j,max(0,k-1)),q=at(j,min(B-1,k+1)),l=hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])||1;return [(q[0]-p[0])/l,(q[1]-p[1])/l,(q[2]-p[2])/l]}
  let along=0
  const step=(j,i,k)=>{
    if(!k){along=0;return abs(cols[j].way[0]-cols[i].way[0])}
    const p=at(j,k),q=at(i,k),s=grain(j,k),t=grain(i,k),d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],e=[s[0]+t[0],s[1]+t[1],s[2]+t[2]],l=hypot(...e)||1,g=(d[0]*e[0]+d[1]*e[1]+d[2]*e[2])/l
    along=g;return sqrt(max(0,d[0]*d[0]+d[1]*d[1]+d[2]*d[2]-g*g))
  }
  const top=main.map((q,i)=>cols.findIndex(c=>c.i===i&&c.t===0))
  top.forEach((j0,i)=>{for(let k=0;k<B;k++){
    const U=j=>4*(j*B+k)+2,u0=b[U(j0)]=cols[j0].way[0];b[U(j0)+1]=-own[j0*B+k]
    for(const g of [-1,1]){
      let j=j0+g,w=0,l=0;const row=[];for(;j>=0&&j<=A&&cols[j].i===i;j+=g){w+=step(j,j-g,k);l-=along;row.push([j,w]);const p=4*(j*B+k)+3;b[p]=b[4*(j0*B+k)+3]-l}
      // Where the foot widens the plates of the bark widen with it, up to a good half. Only what is
      // more than that meets in the hollow.
      const wide=w/abs(cols[j-g].way[0]-u0),k_=1+.5*(1-exp(-2*max(0,wide-1)));for(const [j,w] of row)b[U(j)]=u0+g*w/k_
      if(k<B-1&&a[4*(j0*B+k)]**2+a[4*(j0*B+k)+1]**2<INCONTRO**2)main[i][g<0?'gl':'gr']=k_
    }
  }})
  // The surface stands upright high on the trunk, no small step on the ground finds its
  // slope: there the light takes it from the sleeve's own points. In the hollow it is one
  // surface above and a crease below.
  const NN=new Float64Array(3*(A+1)*B)
  for(let j=0;j<=A;j++)for(let k=0;k<B;k++){
    const l=j>0&&cols[j-1].i===cols[j].i?j-1:j,r=j<A&&cols[j+1].i===cols[j].i?j+1:j,k0=max(0,k-1),k1=min(B-1,k+1),p=4*(j*B+k)
    const ux=V(r,k,0)-V(l,k,0),uy=V(r,k,1)-V(l,k,1),uz=V(r,k,2)-V(l,k,2),vx=V(j,k1,0)-V(j,k0,0),vy=V(j,k1,1)-V(j,k0,1),vz=V(j,k1,2)-V(j,k0,2)
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l_=hypot(nx,ny,nz)||1;if(nx*a[p]+nz*a[p+1]+ny*.2<0)l_=-l_
    NN.set([nx/l_,ny/l_,nz/l_],3*(j*B+k))
  }
  for(let j=0;j<=A;j++){
    const g=(j+1)%(A+1);if(cols[g].i===cols[j].i)continue
    for(let k=0;k<B;k++){const p=3*(j*B+k),q=3*(g*B+k),w=.5*smooth(.25,1.3,a[4*(j*B+k)+2]);for(let i=0;i<3;i++){const x=NN[p+i],y=NN[q+i];NN[p+i]=mix(x,y,w);NN[q+i]=mix(y,x,w)}}
  }
  for(let j=0;j<=A;j++)for(let k=1;k<B-1;k++){
    const p=4*(j*B+k),m=3*(j*B+k),w=max(smooth(.3,.9,a[p+2]),smooth(-.04,.02,c[p+3]));if(w<=0)continue
    let nx=mix(b[p],NN[m],w),nz=mix(b[p+1],NN[m+2],w),ny=mix(c[p+2],max(0,NN[m+1]),w)
    const t=smooth(CIMA-1.6,CIMA-.1,a[p+2]),r=hypot(a[p],a[p+1])||1;nx=mix(nx,a[p]/r,t);nz=mix(nz,a[p+1]/r,t);ny*=1-t
    const l=hypot(nx,ny,nz)||1;b[p]=nx/l;b[p+1]=nz/l;c[p+2]=ny/l
  }
  // Each root takes over the way counted along its ridge.
  for(const q of tree.roots){
    const L=q.trunk?ways[top[main.indexOf(q)]]:null;q.lat=q.trunk?cols[top[main.indexOf(q)]].way[0]:q.from.lat
    let w=q.trunk?0:q.from.arc[q.fromAt]
    for(let i=0;i<q.x.length;i++){const h=hypot(q.x[i],q.z[i]);if(i)w+=hypot(q.x[i]-q.x[i-1],q.z[i]-q.z[i-1],(q.top[i]-q.top[i-1])*.8);if(L&&h<INCONTRO&&q.s[i]<2.5)w=L(h);q.arc[i]=w}
  }
  // The ribbon. Only what shows over the ground gets points.
  const pieces=[]
  tree.roots.forEach((q,k)=>{
    if(!fine&&(q.rank>1||q.b0<.12))return
    const m=q.s.length;let from=-1
    for(let i=0;i<=m;i++){
      const show=i<m&&q.top[i]>-.07&&(!q.trunk||q.s[i]>1.15)
      if(show&&from<0)from=max(0,i-1)
      if(!show&&from>=0){
        // (what comes up again must be worth it: a short bit alone looks like a peg in the ground)
        let to=min(m-1,i),w=0;const first=from===0||q.trunk&&q.s[from]<1.4
        if(to-from>2&&(first||q.s[to]-q.s[from]>max(fine?2.3:2.6,9*q.b[from+1]))){for(let j=from;j<to;j++)w+=(q.s[j+1]-q.s[j])/(fine?.13+.085*min(3,q.s[j]*(q.trunk?.8:.6)):.32+.12*q.s[j]);pieces.push({q,k,from,to,w})}
        from=-1
      }
    }
  })
  pieces.sort((x,y)=>y.q.b[y.from]*y.w**.5-x.q.b[x.from]*x.w**.5)
  let total=0;for(const p of pieces)total+=p.w
  // Too many for the budget: the thinnest go; the rest shares the rings.
  while(pieces.length*4>M*.8&&pieces.length>1)total-=pieces.pop().w
  const scale=(M-4*pieces.length)/total;let left=M
  pieces.forEach((p,i)=>{p.n=i===pieces.length-1?left:max(4,min(left-4*(pieces.length-1-i),4+floor(p.w*scale)));left-=p.n})
  const Q=FETTE[P],mid=P>>1
  for(const p of pieces){
    const {q}=p,cum=[0];for(let j=p.from;j<p.to;j++)cum.push(cum.at(-1)+(q.s[j+1]-q.s[j])/(fine?.13+.085*min(3,q.s[j]*(q.trunk?.8:.6)):.32+.12*q.s[j]))
    const first=o/4;let i=1
    for(let r=0;r<p.n;r++){
      const w=cum.at(-1)*r/(p.n-1);while(i<cum.length-1&&cum[i]<w)i++
      const t=clamp((w-cum[i-1])/max(1e-6,cum[i]-cum[i-1])),j=p.from+i,x=mix(q.x[j-1],q.x[j],t),z=mix(q.z[j-1],q.z[j],t),bb=mix(q.b[j-1],q.b[j],t),arc=mix(q.arc[j-1],q.arc[j],t),s=mix(q.s[j-1],q.s[j],t)
      const j0=max(0,j-2),j1=min(q.x.length-1,j+1),dx=q.x[j1]-q.x[j0],dz=q.z[j1]-q.z[j0],l=hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,end=r===0||r===p.n-1
      for(const u of Q){
        const d=end?0:u*bb,X=x+nx*d,Z=z+nz*d,edge=abs(u)>1
        const h0=F.height(X,Z,f);let H=h0
        const lift=q.trunk?-.06*(1-smooth(1.45,1.95,s)):0
        if(end)H=min(H-.3*bb,q.trunk&&r===0?.4:-.12)-.12
        else if(edge)H=min(H,-.07-.25*bb)
        put(X,Z,H,q.lat,-arc,bb,q.rank,0,lift,h0,x,z)
      }
    }
    // round the wood from its ridge: the way over the surface, square to the grain
    for(let r=0;r<p.n;r++){
      const e=k=>{const i=4*(first+k*P+mid);return [a[i],a[i+2],a[i+1]]},g0=e(max(0,r-1)),g1=e(min(p.n-1,r+1)),l=hypot(g1[0]-g0[0],g1[1]-g0[1],g1[2]-g0[2])||1,g=[(g1[0]-g0[0])/l,(g1[1]-g0[1])/l,(g1[2]-g0[2])/l]
      for(const w of [-1,1]){let u=0;const larg=q.trunk?mix(w<0?q.gr:q.gl,1,smooth(INCONTRO,3.8,hypot(e(r)[0],e(r)[2]))):1;for(let k=mid+w;k>=0&&k<P;k+=w){const i=4*(first+r*P+k),j=i-4*w,dx=a[i]-a[j],dy=a[i+2]-a[j+2],dz=a[i+1]-a[j+1],t=dx*g[0]+dy*g[1]+dz*g[2];u+=w*sqrt(max(0,dx*dx+dy*dy+dz*dz-t*t));b[i+2]=q.lat+u/larg}}
    }
  }
  return {a,b,c,n}
}
// Triangles, the same for every variant.
export function indici({A,B,M,P}){
  const idx=[],s=(A+1)*B
  for(let j=0;j<A;j++)for(let k=0;k<B-1;k++){const a=j*B+k,b=a+B;idx.push(a,b,a+1,a+1,b,b+1)}
  for(let r=0;r<M-1;r++)for(let p=0;p<P-1;p++){const a=s+r*P+p,b=a+P;idx.push(a,a+1,b,a+1,b+1,b)}
  return idx
}
// Seen from above: how close the roots stand round every place, for the dark
// and the leaves that gather there. n x n bytes over -r..r.
export function ombra(tree,n,r){
  const F=new Campo(tree),out=new Uint8Array(2*n*n),H=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)H[j*n+i]=max(0,min(2.5,F.height(((i+.5)/n*2-1)*r,((j+.5)/n*2-1)*r)))
  const px=2*r/n,ring=[];for(const [q,m] of [[.1,6],[.24,8],[.5,10],[.95,12]])for(let i=0;i<m;i++){const a=(i+.5*q)/m*TAU;ring.push([cos(a)*q,sin(a)*q,q])}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let o=0,near=0
    for(const [x,z,q] of ring){
      const u=i+x/px,v=j+z/px,a=floor(u),b=floor(v);if(a<0||b<0||a>=n-1||b>=n-1)continue
      const s=u-a,t=v-b,h=mix(mix(H[b*n+a],H[b*n+a+1],s),mix(H[(b+1)*n+a],H[(b+1)*n+a+1],s),t),w=h/q
      o+=w/sqrt(1+w*w);if(q<.5)near=max(near,min(1,h*4)*(1-q))
    }
    out[2*(j*n+i)]=round(255*clamp(1-1.5*o/ring.length*1.35));out[2*(j*n+i)+1]=round(255*clamp(near))
  }
  return out
}
// What radici.js needs of variant v: the points of both meshes, three texels
// each in rows of 1024, and the shade map.
export const VICINO={A:72,B:18,M:560,P:9},MEZZO={A:48,B:13,M:230,P:5},LONTANO={A:36,B:10,M:130,P:5,fine:false},OMBRA=96,ESTESA=8,LARGA=1024
export const TOTALE=ABITI.length*VARIANTI,punti=s=>(s.A+1)*s.B+s.M*s.P,righe=s=>Math.ceil(3*punti(s)/LARGA)
export function forgia(v,vicino=VICINO){
  const tree=cresce(floor(v/VARIANTI),v%VARIANTI)
  const pack=s=>{const {a,b,c,n}=maglia(tree,s),t=new Float32Array(4*LARGA*righe(s));for(let i=0;i<n;i++)for(let k=0;k<4;k++){t[12*i+k]=a[4*i+k];t[12*i+4+k]=b[4*i+k];t[12*i+8+k]=c[4*i+k]}return t}
  return {near:pack(vicino),far:pack(LONTANO),shade:ombra(tree,OMBRA,ESTESA)}
}

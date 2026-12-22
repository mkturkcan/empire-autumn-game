// Steli • the stalks that stand above the October grass of the real routes:
// goldenrod gone to fluff, asters in their last flower, milkweed with split
// pods, the brown nests of Queen Anne's lace, chicory, the stems of timothy,
// foxtail and little bluestem with their heads, cattails where the ground is wet.
// One instanced draw per plant on a grid that travels with the camera; the
// vertex shader hashes the cell, reads the habitat maps of prato.js and drops what
// does not belong there. They bow to the same wind as the grass around them.
import * as T from 'three'
import {rasato} from './stima.js'
import {common} from './light.js'
import {landCover,otherRoad,farHeight} from './route.js'

const {sin,cos,PI,sqrt,hypot,max,min,floor}=Math
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const norm=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k)
const mixc=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
// kit.x what it is: 0 stem, 1 leaf, 1.5 husk of a pod, 2 tuft of fluff, 3 flower,
// 4 bristly head of a grass, 5 velvet of a cattail. Stems and heads are ribbons the
// shader turns to the eye and rounds (normal: their direction, kit.y half their width
// with the side as its sign, kit.z where along); fluff is a card turned to the eye
// (kit.y z its half size, signed by the corner); of leaves and flowers y z are the
// place on the blade. w: a number of its own.
class Kit{
  constructor(r){this.r=r;this.p=[];this.n=[];this.c=[];this.k=[];this.i=[]}
  add(p,n,c,k){this.p.push(...p);this.n.push(...n);this.c.push(...c);this.k.push(...k);return this.p.length/3-1}
  rod(pts,radii,col,tip=col,kind=0){
    const m=pts.length-1,w=this.r();let last=-1
    pts.forEach((q,j)=>{
      const t=norm(add(pts[min(m,j+1)],pts[max(0,j-1)],-1)),c=mixc(col,tip,j/m),R=radii[j]??radii[radii.length-1]
      const a=this.add(q,t,c,[kind,-R,j/m,w]);this.add(q,t,c,[kind,R,j/m,w])
      if(j)this.i.push(last,last+1,a,last+1,a+1,a);last=a
    })
  }
  // A ribbon along a path; sides across it, half widths per point.
  ribbon(pts,side,widths,col,tip=col,kind=1){
    const m=pts.length-1,rn=this.r();let last=-1
    pts.forEach((q,j)=>{
      const t=norm(add(pts[min(m,j+1)],pts[max(0,j-1)],-1)),sd=Array.isArray(side[0])?side[j]:side,n=norm(cross(sd,t)),c=mixc(col,tip,j/m),w=widths[j]
      const a=this.add(add(q,sd,-w),n,c,[kind,-1,j/m,rn]);this.add(add(q,sd,w),n,c,[kind,1,j/m,rn])
      if(j)this.i.push(last,last+1,a,last+1,a+1,a);last=a
    })
  }
  card(q,n,size,col,kind=2){
    const w=this.r(),k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>this.add(q,n,col,[kind,a*size,b*size,w]))
    this.i.push(k[0],k[1],k[2],k[0],k[2],k[3])
  }
  disc(q,n,r,col){
    const u=norm(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])),v=cross(n,u),w=this.r(),k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>this.add(add(add(q,u,a*r),v,b*r),n,col,[3,a,b,w]))
    this.i.push(k[0],k[1],k[2],k[0],k[2],k[3])
  }
  geometry(){
    const g=new T.InstancedBufferGeometry(),{p,n,c,k,i}=this
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
    g.setAttribute('tint',new T.Float32BufferAttribute(c,3));g.setAttribute('kit',new T.Float32BufferAttribute(k,4))
    g.setIndex(i);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
    // The same plant for programs that turn nothing to the eye (export-real.js): every ribbon and card twice, crosswise.
    g.userData.flat=()=>{
      const f=new T.BufferGeometry(),P=[],N=[],C=[],I=[]
      for(const turn of [0,1]){
        const o=P.length/3
        for(let v=0;v<p.length/3;v++){
          const kd=k[4*v],q=p.slice(3*v,3*v+3),m=n.slice(3*v,3*v+3);let d=[0,0,0],nn=m
          if(kd<.5||kd>3.5){const u=norm(cross(m,Math.abs(m[1])>.8?[1,0,0]:[0,1,0])),s=turn?cross(m,u):u;d=s.map(x=>x*k[4*v+1]);nn=turn?u:cross(m,u)}
          else if(kd>1.9&&kd<2.5){const s=turn?[0,0,1]:[1,0,0];d=[s[0]*k[4*v+1],k[4*v+2],s[2]*k[4*v+1]];nn=turn?[1,0,0]:[0,0,1]}
          P.push(...add(q,d));N.push(...nn);C.push(...c.slice(3*v,3*v+3))
        }
        for(let t=0;t<i.length;t+=3){const kd=k[4*i[t]],both=kd<.5||kd>3.5||kd>1.9&&kd<2.5;if(!turn||both)I.push(o+i[t],o+i[t+1],o+i[t+2])}
      }
      f.setAttribute('position',new T.Float32BufferAttribute(P,3));f.setAttribute('normal',new T.Float32BufferAttribute(N,3));f.setAttribute('tint',new T.Float32BufferAttribute(C,3));f.setIndex(I)
      return f
    }
    return g
  }
}
const stem=(H,r,bow=.08)=>{const a=r()*2*PI,b=bow*H*(.4+r()),c=(r()-.5)*.03*H,d=a+1.6;return f=>[cos(a)*b*f*f+cos(d)*c*sin(f*7),H*f,sin(a)*b*f*f+sin(d)*c*sin(f*7)]}
const along=(at,n,a=0,b=1)=>Array.from({length:n},(_,j)=>at(a+(b-a)*j/(n-1)))

// Canada and tall goldenrod: withered leaves hang close to the stem; on top a one-sided
// plume of branches that rise and curl back, each with a row of fluff on its upper side.
function goldenrod(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(1,r,.1),wood=[.13,.088,.05]
  K.rod(along(at,5),[.0027,.0024,.002,.0016,.001],wood,[.15,.11,.06])
  for(let j=0;j<20;j++){
    const f=.1+.66*(j+r()*.8)/20,a=j*2.4+r()*.8,L=(.05+.045*r())*(1.1-.4*f),q=at(f),o=[cos(a),0,sin(a)],h=.35+r()
    const c=mixc(mixc([.085,.06,.032],[.16,.115,.06],r()),[.075,.085,.03],r()<.25?r():0)
    K.ribbon([q,add(add(q,o,L*.42),[0,L*(.22-.3*h),0]),add(add(q,o,L*(.62-.2*h)),[0,-L*.75*h,0])],[[-o[2],0,o[0]],norm([-o[2]+.5*(r()-.5),r()-.5,o[0]]),norm([-o[2],1.4*(r()-.5),o[0]])],[.0022,.0045,.0012],c,mixc(c,[.2,.15,.085],.5))
  }
  const lean=r()*2*PI,B=24,pale=[.275,.225,.145],tan=[.17,.12,.062]
  for(let j=0;j<B;j++){
    const f=.68+.31*j/B,q=at(f),a=lean+(r()-.5)*4.6,L=(.035+.12*Math.pow(1-(f-.68)/.34,.8))*(.7+.5*r()),o=[cos(a),0,sin(a)]
    const way=t=>add(add(q,o,L*(.85*t+.05*t*t)),[0,L*(1.25*t-1.05*t*t*t),0]),old=r()*r()
    K.rod([way(0),way(.5),way(1)],[.0008,.0006,.0004],wood)
    const n=max(3,Math.round(L/.0115))
    for(let s=0;s<n;s++){const t=.2+.8*(s+.3*r())/n,z=(.0075+.005*r())*(1.15-.45*t);K.card(add(add(way(t),[0,1,0],z*.5),[r()-.5,r()-.5,r()-.5],.012),norm([o[0]*.3,1,o[2]*.3]),z,mixc(mixc(pale,tan,old),[.12,.08,.045],r()<.16?.8:.25*r()))}
  }
  return K.geometry()
}
// New England aster: much branched, the last violet flowers among heads already gone to down.
function aster(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(.85,r,.14),wood=[.1,.07,.04]
  K.rod(along(at,4),[.0023,.002,.0015,.0009],wood)
  for(let j=0;j<18;j++){
    const f=.12+.7*(j+r()*.7)/18,a=j*2.4+r()*.8,L=.04+.03*r(),q=at(f),o=[cos(a),0,sin(a)],dr=.2+.9*r()*(1-f*.5),c=mixc([.062,.07,.026],[.13,.09,.045],r())
    K.ribbon([q,add(add(q,o,L*.6),[0,L*(.3-.35*dr),0]),add(add(q,o,L*(1-.35*dr)),[0,L*(.35-dr),0])],[-o[2],0,o[0]],[.0035,.0052,.0008],c,mixc(c,[.17,.12,.06],.5))
  }
  const violet=[.17,.075,.36],pink=[.3,.12,.3]
  for(let j=0;j<10;j++){
    const f=.5+.46*(j+r()*.6)/10,q=at(f),a=j*2.4+r(),L=(.1+.15*r())*(1.25-.7*f),o=[cos(a),0,sin(a)],k=add(add(q,o,L*.45),[0,L*.7,0])
    K.rod([q,add(add(q,o,L*.32),[0,L*.28,0]),k],[.0011,.0009,.0007],wood)
    for(let s=0;s<3;s++){
      const b=a+(s-1)*.9+(r()-.5)*.5,M=L*(.25+.35*r()),e=add(k,[cos(b)*M*.6,M*(.55+.4*r()),sin(b)*M*.6]),n=norm([cos(b)*.5+r()-.5,1,sin(b)*.5+r()-.5])
      K.rod([k,e],[.0006],wood)
      if(r()<.42)K.disc(e,n,.0125+.005*r(),mixc(violet,pink,r()*r()));else K.card(e,n,.0065+.003*r(),mixc([.3,.255,.19],[.17,.12,.07],r()))
    }
  }
  return K.geometry()
}
// Calico and heath aster: arching sprays with a hundred tiny heads, white ones here and there.
function frost(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(.72,r,.22),wood=[.11,.075,.05]
  K.rod(along(at,4),[.0017,.0014,.001,.0006],wood)
  const white=r()
  for(let j=0;j<12;j++){
    const f=.3+.68*(j+.6*r())/12,q=at(f),a=j*2.4+r(),L=(.08+.13*r())*(1.3-.8*f),o=[cos(a),0,sin(a)],way=t=>add(add(q,o,L*t),[0,L*(.62*t-.34*t*t),0])
    K.rod([way(0),way(.55),way(1)],[.0006,.0005,.0004],wood)
    for(let s=0;s<6;s++){const t=.25+.75*(s+r()*.5)/6,e=add(way(t),[(r()-.5)*.012,.004+.007*r(),(r()-.5)*.012]);r()<.42?K.card(e,[0,1,0],.0045+.0015*r(),mixc([.46,.43,.42],[.36,.26,.27],r()*.8*white)):K.card(e,[0,1,0],.0042+.002*r(),mixc([.25,.205,.145],[.12,.075,.05],r()))}
  }
  return K.geometry()
}
// Common milkweed: bare grey stem, warty pods split along one seam, silk hanging out.
function milkweed(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(1,r,.07),grey=[.17,.14,.098]
  K.rod(along(at,4),[.0046,.0042,.0034,.0026],grey,[.2,.165,.115])
  for(let j=0;j<3;j++){const f=.3+.5*r(),a=r()*6.283,q=at(f),o=[cos(a),0,sin(a)],L=.09+.05*r(),c=mixc([.18,.13,.055],[.12,.08,.045],r());K.ribbon([q,add(q,[o[0]*L*.4,-L*.12,o[2]*L*.4]),add(q,[o[0]*L*.55,-L*.55,o[2]*L*.55]),add(q,[o[0]*L*.42,-L,o[2]*L*.42])],[norm([-o[2],.3,o[0]]),norm([-o[2],.6,o[0]]),norm([-o[2],-.4,o[0]]),norm([-o[2],.5,o[0]])],[.006,.017,.012,.002],c,mixc(c,[.09,.06,.035],.6))}
  const pods=2+floor(r()*3.4)
  for(let j=0;j<pods;j++){
    const q=at(.68+.3*(j+r()*.5)/pods),a=j*2.2+r(),o=[cos(a),0,sin(a)],b=[-o[2],0,o[0]],L=.082+.024*r(),up=norm([o[0]*.55,1,o[2]*.55]),out=norm(cross(b,up)),gape=.55+.6*r()
    const foot=add(add(q,o,.022),[0,.012,0]);K.rod([q,add(add(q,o,.018),[0,-.004,0]),foot],[.0022,.002,.0024],grey)
    // The husk: five ribs, bellied, tapering to a beak, open toward the sky by `gape`.
    const rows=[0,.18,.42,.68,.88,1],wide=[.004,.0115,.0145,.011,.005,.0008],ribs=5,id=[]
    rows.forEach((t,m)=>{for(let s=0;s<ribs;s++){
      const h=PI*.5+gape+(2*PI-2*gape)*s/(ribs-1),x=cos(h),y=sin(h),w=wide[m]*(1+.12*(r()-.5)),n=norm(add(b.map(v=>v*x),out,-y))
      id.push(K.add(add(add(add(foot,up,L*t),n,w),out,.012*sin(t*PI)*-1),n,mixc([.19,.155,.1],[.13,.1,.065],r()*.8),[1.5,s/(ribs-1)*2-1,t,.5]))
    }})
    for(let m=0;m<rows.length-1;m++)for(let s=0;s<ribs-1;s++){const x=id[m*ribs+s],y=id[m*ribs+s+1],u=id[(m+1)*ribs+s],v=id[(m+1)*ribs+s+1];K.i.push(x,u,y,y,u,v)}
    if(r()<.8){const n=3+floor(5*r());for(let s=0;s<n;s++){const t=s/n;K.card(add(add(add(foot,up,L*(.35+.4*r())),out,.006+.022*t),[(r()-.5)*.02,-.028*t*r(),(r()-.5)*.02]),out,.009+.007*r(),[.52,.5,.45])}}
  }
  return K.geometry()
}
// Queen Anne's lace: the umbels close into bird's nests of ribbed, bristly rays.
function lace(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(.85,r,.07),brown=[.12,.082,.048]
  K.rod(along(at,4),[.002,.0018,.0014,.0011],[.15,.112,.062],brown)
  const nest=(q,R,ax)=>{
    const u=norm(cross(ax,[1,0,.3])),v=cross(ax,u),n=15
    for(let j=0;j<n;j++){
      const a=j*2*PI/n+r()*.3,o=add(u.map(x=>x*cos(a)),v,sin(a)),m=(j%3?1:.62)*(.85+.3*r()),w=t=>add(add(q,o,R*m*sin(PI*.72*t)),ax,R*(1.35-.35*(1-m))*t)
      K.rod([w(0),w(.36),w(.7),w(1)],[.0006,.0006,.0006,.0005],brown,[.15,.11,.065]);K.card(w(1),ax,.0036+.0016*r(),mixc([.17,.125,.075],[.09,.06,.035],r()))
    }
  }
  nest(at(1),.024+.006*r(),norm([.1,1,.05]))
  for(let j=0;j<2;j++){const q=at(.42+.22*j),a=r()*2*PI,L=.2+.12*r(),e=add(q,[cos(a)*L*.5,L,sin(a)*L*.5]);K.rod([q,add(add(q,[cos(a)*L*.34,L*.4,sin(a)*L*.34]),[0,0,0]),e],[.0014,.0012,.001],brown);nest(e,.013+.009*r(),norm([cos(a)*.2,1,sin(a)*.2]))}
  return K.geometry()
}
// Chicory: stiff, bare, wiry forks along the mown edge, a few flowers of clear blue sky.
function chicory(seed){
  const r=seeded(seed),K=new Kit(r),at=stem(.72,r,.12),wood=[.085,.066,.038]
  K.rod(along(at,4),[.0024,.002,.0014,.0008],[.1,.085,.045],wood)
  for(let j=0;j<7;j++){
    const f=.2+.7*(j+r()*.6)/7,q=at(f),a=j*2.4+r(),L=(.16+.2*r())*(1.2-.7*f),e=add(q,[cos(a)*L*.62,L*.8,sin(a)*L*.62]),m=add(q,[cos(a)*L*.36,L*.36,sin(a)*L*.36])
    K.rod([q,m,e],[.0013,.001,.0006],wood)
    for(let s=0;s<3;s++){const p=mixc(m,e,s/2);r()<.17?K.disc(add(p,[cos(a+1)*.006,.004,sin(a+1)*.006]),norm([cos(a)+r()-.5,.8,sin(a)+r()-.5]),.0155,[.11,.17,.52]):K.card(add(p,[0,.003,0]),[0,1,0],.0038,mixc([.12,.1,.05],[.17,.13,.075],r()))}
  }
  return K.geometry()
}
// Timothy: stiff straws, each with a narrow cylinder of a head; some orchard grass among
// them, its spikelets in one-sided clusters.
function timothy(seed){
  const r=seeded(seed),K=new Kit(r)
  for(let j=0;j<7;j++){
    const a=r()*6.283,R=.05*sqrt(r()),H=.62+.34*r(),b=.05+.17*r(),o=[cos(a),0,sin(a)],at=t=>[o[0]*(R+b*H*t*t),H*t*(1-.1*b*t),o[2]*(R+b*H*t*t)],c=mixc([.27,.21,.11],[.2,.17,.075],r()),q=at(1),t=norm(add(at(1),at(.93),-1))
    K.rod([at(0),at(.4),at(.75),q],[.0011,.001,.0008,.0007],c)
    if(j<5){const L=.045+.05*r(),k=mixc([.3,.24,.14],[.21,.165,.1],r());K.rod([q,add(q,t,L*.3),add(q,t,L)],[.0034,.0038,.0028],k,k,4)}
    else for(let s=0;s<5;s++){const g=s*.022,e=add(add(q,t,-g),[o[0]*(.006+g*.42)+(r()-.5)*.01,.004+g*.2,o[2]*(.006+g*.42)+(r()-.5)*.01]);K.card(e,t,.0062+.0025*r(),mixc([.27,.21,.125],[.18,.13,.08],r()));if(s>1)K.rod([add(q,t,-g*1.1),e],[.0004],c)}
  }
  return K.geometry()
}
// Yellow and giant foxtail: bristly heads that nod.
function foxtail(seed){
  const r=seeded(seed),K=new Kit(r)
  for(let j=0;j<6;j++){
    const a=r()*6.283,R=.04*sqrt(r()),H=.42+.32*r(),b=.12+.2*r(),o=[cos(a),0,sin(a)],at=t=>[o[0]*(R+b*H*t*t),H*t*(1-.16*b*t),o[2]*(R+b*H*t*t)],c=mixc([.29,.225,.1],[.2,.17,.07],r()),q=at(1),L=.05+.045*r(),k=mixc([.36,.28,.14],[.25,.18,.1],r())
    K.rod([at(0),at(.45),at(.8),q],[.0011,.001,.0008,.0006],c)
    const n=.5+.9*r(),w=t=>add(q,[o[0]*L*(.35*t+.45*n*t*t),L*(t-.62*n*t*t),o[2]*L*(.35*t+.45*n*t*t)]);K.rod([w(0),w(.3),w(.65),w(1)],[.0052,.0066,.006,.0035],k,k,4)
  }
  return K.geometry()
}
// Little bluestem: a sheaf of russet straws, white wisps of seed along their upper half.
function bluestem(seed){
  const r=seeded(seed),K=new Kit(r)
  for(let j=0;j<17;j++){
    const a=r()*6.283,R=.07*sqrt(r()),H=.55+.4*r(),b=.06+.3*r()*r(),o=[cos(a),0,sin(a)],at=t=>[o[0]*(R+b*H*t*t),H*t*(1-.1*b*t),o[2]*(R+b*H*t*t)],c=mixc([.24,.115,.052],[.27,.165,.08],r())
    K.rod([at(0),at(.35),at(.7),at(1)],[.0014,.0012,.0009,.0005],mixc(c,[.2,.13,.06],.4),c)
    if(j%5<4){const s0=.45+.15*r(),n=6;for(let s=0;s<n;s++){const t=s0+(1-s0)*(s+r()*.5)/n,h=r()*6.283;K.card(add(at(t),[cos(h)*.006,.002,sin(h)*.006]),[cos(h),.4,sin(h)],.0042+.002*r(),mixc([.42,.37,.31],[.3,.18,.1],r()*.8))}}
  }
  return K.geometry()
}
// Broad-leaved cattail: straps taller than a man, bleached and partly broken; stout stems with
// brown velvet heads, some of them already bursting.
function cattail(seed){
  const r=seeded(seed),K=new Kit(r)
  for(let j=0;j<10;j++){
    const a=j*2.4+r(),o=[cos(a),0,sin(a)],b=[-o[2],0,o[0]],H=1.25+.75*r(),lean=.05+.24*r()*r(),W=.0055+.0035*r(),tw=(r()-.5)*2.2,snap=r()<.3?.5+.3*r():2,c=mixc([.25,.2,.105],[.17,.17,.06],r()*r()),e=mixc([.34,.275,.165],[.25,.18,.1],r())
    const pts=[],sd=[];let q=[o[0]*.02,0,o[2]*.02],p=lean*.35
    for(let s=0;s<=6;s++){pts.push(q);const h=tw*s/6;sd.push(norm(add(b.map(x=>x*cos(h)),o,sin(h))));p+=lean*.35;if((s+1)/6>snap&&s/6<=snap)p+=1.5+.7*r();q=add(q,[o[0]*sin(p)*H/6,cos(p)*H/6,o[2]*sin(p)*H/6])}
    K.ribbon(pts,sd,[.9,1,1,.95,.8,.5,.06].map(x=>x*W),c,e)
  }
  const n=r()<.62?1:r()<.7?2:0
  for(let j=0;j<n;j++){
    const at0=stem(1.45+.4*r(),r,.05),a=r()*6.283,at=f=>add(at0(f),[cos(a)*.03*j,0,sin(a)*.03*j]),h=.79,L=.105,c=[.26,.215,.12],q=[.088,.045,.022]
    K.rod([at(0),at(.4),at(h)],[.0042,.0038,.003],c)
    if(r()<.72)K.rod([at(h),at(h+L*.5),at(h+L)],[.0112,.0122,.0112],q,q,5)
    else{K.rod([at(h),at(h+L*.45)],[.0115,.0125],q,q,5);for(let s=0;s<9;s++)K.card(add(at(h+L*(.4+.6*s/9)),[(r()-.5)*.024,0,(r()-.5)*.024]),[0,1,0],.017+.009*r(),mixc([.38,.325,.24],[.27,.2,.13],r()))}
    K.rod([at(h+L),at(1)],[.0015,.0007],[.2,.15,.085])
  }
  return K.geometry()
}

const vertex=(shared)=>common+shared+/*glsl*/`
attribute vec3 tint;
attribute vec4 kit;
attribute vec2 spot;
uniform sampler2D capM,mapA,mapC,mapD,mapE;
uniform vec4 frame,erbaView,grid,taste,place;
uniform vec2 cone;
uniform float damp,rain;
varying vec3 vP,vN,vT,vAmb;
varying vec4 vK;
varying vec2 vR;
void main(){
  gl_Position=vec4(3.,3.,3.,1.);vP=vN=vT=vAmb=vec3(0.);vK=vec4(0.);vR=vec2(0.);
  ivec2 c=ivec2(floor(spot+.5));
  uvec3 h=pcg3(uvec3(uint(c.x+32768),uint(c.y+32768),uint(grid.z)));
  vec3 r0=u01(h);
  vec2 root=(vec2(c)+.08+.84*r0.xy)*grid.x,rel=root-cameraPosition.xz;
  float dist=length(rel);
  if(dist>grid.w)return;
  vec3 vv=mat3(viewMatrix)*vec3(rel.x,0.,rel.y);
  if(-vv.z< -1.5||abs(vv.x)*cone.x>-vv.z+1.5*(cone.x+1.))return;
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.497)return;
  vec4 A=textureLod(mapA,uv,0.),C=textureLod(mapC,uv,0.),D=textureLod(mapD,uv,0.);
  float hc=A.g*1.6;
  // Uncut stands only; fewer in the hay, none under the trees. place: x how much of it wants
  // wet ground, y red-brown stands, z the ragged line where the mower turns.
  float want=smoothstep(mix(.17,.1,place.z),mix(.32,.2,place.z),hc)*smoothstep(.04,.12,A.r)*(1.-D.a*(1.-.35*place.z))*(1.-.85*C.a)*(1.-C.r)*mix(1.,taste.y,C.g);
  want*=mix(mix(1.,.3,C.b),smoothstep(.45,.7,C.b),place.x)*mix(1.,smoothstep(.5,.72,A.b),place.y);
  want*=taste.x*smoothstep(.44,.6,textureLod(fields,root*.037+grid.z*.137,0.).g+.3*(textureLod(fields,root*.19,0.).b-.5)+.12*place.x);
  if(r0.z>=want)return;
  vec4 G=textureLod(capM,uv,0.);
  // Cattail and rush stand in water: never on a slope of more than ten degrees, whatever the map says.
  if(place.x>.3){float o=5./frame.w;vec2 sl=vec2(textureLod(capM,uv+vec2(o,0.),0.).r,textureLod(capM,uv+vec2(0.,o),0.).r)-G.r;if(dot(sl,sl)>sq(.17*o/frame.z))return;}
  if(G.g<1.||snowCover*.5>r0.z/want)return;
  vec3 r1=u01(pcg3(h.yzx));
  float grow=smoothstep(grid.w,grid.w*.8,dist)*smoothstep(0.,.2,1.-r0.z/want);
  float s=mix(taste.z,taste.w,r1.x)*mix(.8,1.15,smoothstep(.2,.6,hc))*mix(.3,1.,grow),a=r1.y*6.2832;
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 p=position*s,n=normal,foot=vec3(root.x,G.r-.01,root.y);
  p.xz=R*p.xz;n.xz=R*n.xz;
  // The same air as the grass; a stiffer stalk, bending with its height, its top nodding a little.
  float y=p.y;
  vec2 lean=ventoStalk(root,mix(1.15,.7,place.x),0.,r1.z*.3)+wake(root,playerPos.xz,playerDir.xz,erbaWake.z)*.9+(r0.xy-.5)*mix(.35,.12,place.x)+(D.rg*2.-1.)*.2+vec2(r1.z-.5,r1.x-.5)*.3*rain;
  for(int i=0;i<6;i++)if(cars[i].x<9000.)lean+=wake(root,cars[i].xz,axes[i].xz,17.)*.7;
  lean+=vec2(sin(clock*5.3+r1.z*40.+y*3.),cos(clock*4.7+r1.x*40.+y*3.))*.012*min(length(lean)*4.,1.)*y;
  vec3 run=orma(root);lean+=run.xy*2.6*run.z;
  lean/=1.+.35*length(lean);
  p.xz+=lean*y*(.35+.5*y);p.y-=dot(lean,lean)*y*y*.35;
  p+=foot;
  float kd=kit.x,px=erbaView.x*dist;
  vec3 eye=normalize(cameraPosition-p);
  vK=vec4(kd,kit.yz,1.);vR=vec2(kit.w,r1.z);
  if(kd<.5||kd>3.5){
    // Stems and heads: turned to the eye, round by their normals. Never much under a pixel.
    vec3 sd=normalize(cross(n,eye))*sign(kit.y);
    float r=abs(kit.y)*s;
    p+=sd*max(r,.42*px)*step(.05,grow);n=normalize(eye+sd*1.3);vK.y=sign(kit.y);
  }else if(kd>1.9&&kd<2.5){
    vec3 sd=normalize(vec3(eye.z,0.,-eye.x)),up=cross(eye,sd);
    float r=max(abs(kit.y)*s*(1.-.3*damp),.5*px)*step(.05,grow);vec2 q=sign(kit.yz);
    p+=(sd*q.x+up*q.y)*r;n=normalize(n+eye*.5+(sd*q.x+up*q.y)*.5);vK.yz=q;
  }
  vec4 E=textureLod(mapE,uv,0.);
  float deep=smoothstep(-.1,.35,(y-E.r*1.6)/max(hc,.1)+.1);
  vK.w=E.g*cloudShade(p)*mix(.35,1.,deep)*exp(-.7*sat(A.r*(.55+hc*2.2))*(1.-min(1.,y/max(hc,.05)))/max(.36,sun.y));
  vP=p;vN=n;vT=tint*mix(.8,1.18,r1.z)*(1.-.35*damp);
  vAmb=ambientLight(vec3(0.,1.,0.),p)*mix(.25,.9,smoothstep(0.,1.,y/max(hc,.1)));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}`
const fragment=common+/*glsl*/`
varying vec3 vP,vN,vT,vAmb;
varying vec4 vK;
varying vec2 vR;
uniform float damp;
void main(){
  vec3 V=safeNorm(cameraPosition-vP),n=safeNorm(vN);
  bool front=dot(n,V)>=0.;if(!front)n=-n;
  vec3 rho=vT,kl=keyLight*vK.w;
  float kind=vK.x,back=.3,wrap=.1,gleam=0.;
  if(kind>4.5){
    // Velvet: thousands of ends, darker where one looks straight at them.
    float e=abs(vK.y);
    rho*=mix(.8,1.35,e*e)*mix(.85,1.15,fract(sin(floor(vK.z*70.)*12.9+floor(vK.y*7.)*78.2)*437.5));back=0.;wrap=.25;
  }else if(kind>3.5){
    // Head of a grass: bristles stand out at the sides, the end is round.
    float e=abs(vK.y),q=vK.z*42.+vR.x*9.+step(0.,vK.y)*.5+e*1.4,f=fwidth(q),s=mix(abs(fract(q)-.5)*2.,.5,smoothstep(.35,.9,f)),round_=sqrt(sat(1.-sq(sat(vK.z*1.25-.25))))*smoothstep(0.,.08,vK.z);
    if(e>(.5+.5*s)*round_)discard;
    rho*=mix(.75,1.2,s)*mix(.85,1.25,e);back=.5;wrap=.3;
  }else if(kind>2.5){
    // Ray flowers, two rows of narrow ones, round a yellow eye.
    float r=length(vK.yz),a=atan(vK.z,vK.y)+vR.x*6.,q=abs(cos(a*10.)),f=smoothstep(.3,1.,fwidth(a*10.));
    if(r>mix(.62+.38*sqrt(q),.86,f))discard;
    rho=mix(vec3(.3,.17,.02),rho*mix(.7,1.15,r)*mix(.8,1.1,q),smoothstep(.2,.28,r));back=.5;
  }else if(kind>1.9){
    // Down: hairs of different length round the seed heads, lit through and through.
    float r=length(vK.yz),a=(atan(vK.z,vK.y)+3.1416)*2.0690+vR.x*13.,k=floor(a),f=fract(a),L=fract(sin(k*17.3+vR.x*91.7)*437.58),M=fract(sin((k+1.)*17.3+vR.x*91.7)*437.58);
    float edge=mix(.42+.56*mix(L,M,f)-.3*abs(f-.5)*step(.35,L),.74,smoothstep(.12,.5,fwidth(r)));
    if(r>edge*mix(1.,.8,damp))discard;
    rho*=mix(1.12,.78,r)*mix(.8,1.15,vR.x);back=.6;wrap=.35;
  }else if(kind>1.2){
    // Husk: rough and grey outside, smooth and pale as straw inside.
    rho=front?rho*mix(.75,1.2,fract(sin(floor(vK.z*13.)*12.9+floor(vK.y*5.)*78.2)*437.5)):vec3(.33,.27,.165)*mix(.75,1.,vK.z);back=.15;gleam=front?0.:.3;
  }
  float nl=dot(n,sun);
  vec3 col=rho*vAmb+kl*rho*(sat((nl+wrap)/(1.+wrap))*(1.-.45*back)+vec3(1.1,1.,.72)*back*sat(-nl*.8+.2));
  if(gleam+damp>.3)col+=kl*.05*(gleam+damp)*pow(sat(dot(n,safeNorm(sun+V))),24.);
  col=mix(col,vec3(.8,.82,.86)*(vAmb*1.1+kl*.5),snowCover*step(.5,kind)*smoothstep(.1,.6,abs(vN.y))*.7);
  gl_FragColor=vec4(aerial(col,vP),1.);
}`

// The shader's hash (prato.js), for the choice of cells on the CPU.
const H=new Float64Array(3)
function pcg(x,y,z){
  const {imul}=Math
  x=imul(x,1664525)+1013904223|0;y=imul(y,1664525)+1013904223|0;z=imul(z,1664525)+1013904223|0
  x=x+imul(y,z)|0;y=y+imul(z,x)|0;z=z+imul(x,y)|0
  x^=x>>>16;y^=y>>>16;z^=z>>>16
  x=x+imul(y,z)|0;y=y+imul(z,x)|0;z=z+imul(x,y)|0
  H[0]=(x>>>0)/4294967296;H[1]=(y>>>0)/4294967296;H[2]=(z>>>0)/4294967296
}
// Can the ground be wet here? Wetland or water on the map, here or a few metres on (the
// shader moves the borders of the map by up to 7 m).
const umido=(x,z)=>{for(let n=0;n<5;n++){const k=landCover(x+(n&1?8:-8)*(n<4),z+(n&2?8:-8)*(n<4))&15;if(k===4||k===5)return true}return false}
// But a shore or a ditch never lies above the road beside it: where the wet cells of the map reach up a bank
// it is dry (a terrace over NY-86 carried thirty cattails in a row).
const sopra=(x,z)=>{const o=otherRoad(x,z,-1e9,0,48);return o.dist<42&&farHeight(x,z)>o.y+1.5}
// geometry, cell (m), salt, share, share in hay, smallest and largest size, wants wet ground, red-brown stand, mower's edge
const PLANTS=[
  [goldenrod,1.15,11,.8,.3,.72,1.2,0,0,0],[goldenrod,1.7,29,.6,.3,.75,1.3,0,0,0],
  [aster,1.6,47,.55,.25,.65,1.15,0,0,0],[frost,1.5,53,.5,.3,.7,1.2,0,0,.5],[milkweed,2.5,71,.6,.5,.75,1.2,0,0,0],[lace,1.8,97,.5,.6,.65,1.15,0,0,.4],
  [chicory,2.3,103,.5,.2,.7,1.1,0,0,1],[timothy,.8,113,.62,.9,.75,1.15,0,0,.25],[foxtail,.95,127,.5,.4,.75,1.2,0,0,.8],[bluestem,.85,131,.75,.3,.8,1.2,0,1,.2],
  [cattail,.46,149,.72,1,.8,1.15,1,0,0]]
export class Steli{
  constructor(u,maps,own,shared,reach=42){
    this.root=new T.Group();this.root.name='Steli • stalks';this.reach=reach
    this.cone={value:new T.Vector2(1,1)}
    this.draws=PLANTS.map(([make,cell,salt,share,hay,small,tall,wet,red,edge],k)=>{
      const g=make(4001+salt),spots=new T.InstancedBufferAttribute(new Float32Array(2*(wet?3200:1600)),2)
      spots.setUsage(T.DynamicDrawUsage);g.setAttribute('spot',spots);g.instanceCount=0
      const mat=new T.ShaderMaterial({uniforms:{...u,...own,...maps,cone:this.cone,grid:{value:new T.Vector4(cell,0,salt,reach)},taste:{value:new T.Vector4(share,hay,small,tall)},place:{value:new T.Vector4(wet,red,edge,0)}},
        vertexShader:vertex(shared),fragmentShader:fragment,side:T.DoubleSide})
      mat.name='Steli '+make.name
      const m=new T.Mesh(g,mat)
      m.name='Steli • '+make.name+' '+k;m.frustumCulled=false;m.layers.set(7);m.renderOrder=3;m.matrixAutoUpdate=false
      this.root.add(m)
      return {m,g,cell,salt,share,hay,wet,spots,list:[],full:0,epoch:-1,n:0}
    })
    this.turn=this.beat=0
  }
  // Cells where a stalk can stand at all, round the middle of the near map: x, z
  // of the root and the cell itself. One plant per frame.
  pick(d,mx,mz){
    const {cell,salt,share,list,wet}=d,R=this.reach+13,B=wet?16:8,i0=floor((mx-R)/cell),i1=(mx+R)/cell,j0=floor((mz-R)/cell),j1=(mz+R)/cell
    let n=0
    // (Block by block: whole lawns, and for a cattail all dry land, are skipped at one look.)
    for(let I=i0;I<=i1;I+=B)for(let J=j0;J<=j1;J+=B){
      if(wet){const x=(I+B/2)*cell,z=(J+B/2)*cell;if(!umido(x,z)||sopra(x,z))continue}
      for(let i=I;i<I+B&&i<=i1;i++)for(let j=J;j<J+B&&j<=j1;j++){
        pcg(i+32768,j+32768,salt)
        if(H[2]>=share)continue
        const x=(i+.08+.84*H[0])*cell,z=(j+.08+.84*H[1])*cell
        if((x-mx)**2+(z-mz)**2>=R*R||rasato(x,z))continue
        list[n]=x;list[n+1]=z;list[n+2]=i;list[n+3]=j;n+=4
      }
    }
    d.full=n
  }
  update(cam,range,near){
    const e=cam.position,m=cam.matrixWorld.elements,on=range>.6
    this.cone.value.x=cam.projectionMatrix.elements[0]
    // (42 m from Ultra on, 35 at High, 29 at Medium: they were a third of the triangles of the grass.)
    const far=this.reach*min(1,range<.9?range*.98:range)
    if(far!==this.far){this.far=far;for(const d of this.draws)d.m.material.uniforms.grid.value.w=far}
    const p=this.draws[this.turn];this.turn=(this.turn+1)%this.draws.length
    if(near.epoch&&p.epoch!==near.epoch){this.pick(p,near.frame.x,near.frame.y);p.epoch=near.epoch}
    // Behind the camera or out of reach: not even submitted. A third of the plants is gone through
    // each frame, all of them when the camera has jumped or swung round (the margin of 3.4 m covers the rest).
    const S=this.seen??={x:1e9,z:0,a:0,c:0,on:false},swung=Math.abs(m[8]-S.a)+Math.abs(m[10]-S.c)>.035||Math.abs(e.x-S.x)+Math.abs(e.z-S.z)>4||S.on!==on
    if(swung||this.beat%3===0){S.x=e.x;S.z=e.z;S.a=m[8];S.c=m[10];S.on=on}
    this.beat=(this.beat+1)%3
    const fl=hypot(m[8],m[10])||1,fx=-m[8]/fl,fz=-m[10]/fl,steep=Math.abs(m[9])>.55
    const ta=Math.tan(cam.fov*PI/360)*cam.aspect*1.06/max(.3,fl),cc=1/hypot(1,ta),sc=ta*cc,R2=(far+2.5)**2
    for(let k=0;k<this.draws.length;k++){
      if(!swung&&k%3!==this.beat)continue
      const d=this.draws[k]
      let n=0
      if(on){
        const a=d.spots.array,L=d.list,most=a.length/2
        for(let q=0;q<d.full&&n<most;q+=4){
          const x=L[q]-e.x,z=L[q+1]-e.z
          if(x*x+z*z>R2||!steep&&Math.abs(x*fz-z*fx)*cc-(x*fx+z*fz)*sc>3.4)continue
          a[2*n]=L[q+2];a[2*n+1]=L[q+3];n++
        }
        if(n){d.spots.clearUpdateRanges();d.spots.addUpdateRange(0,2*n);d.spots.needsUpdate=true}
      }
      d.g.instanceCount=d.n=n;d.m.visible=n>0
    }
  }
}

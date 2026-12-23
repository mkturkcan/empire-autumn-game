// Ruzzola • the car as a body in space. On the asphalt the car is four tyres on a
// plane (chassis.js). The moment it leaves that plane, over the verge, off a crest
// beside the road, or thrown by a big blow, this takes it over: a rigid body with
// four sprung wheels, tyres that steer, drive and brake on whatever lies under
// them, and a hull whose corners meet the ground, trunks, walls and cars. It can
// roll over, fly and land, and gives the car back to the road once it stands on
// the asphalt again. World axes in metres and seconds, y up; body axes x right,
// y up, z to the rear, from the centre of mass. Impulses are per kilogram.
import {Quaternion,Vector3} from 'three'
import {vetture} from './vetture.js'
import {lineup} from './motor.js'
import {setup,mezzo} from './chassis.js'
import {LENGTH,PAVE,clamp,curve,grade,bank,heading,noise,real,roadPoint,smooth} from './route.js'
import {REACH,argine,parete,stazione,terra} from './solidi.js'
import {stoffa} from './zolla.js'

const {abs,atan2,ceil,cos,hypot,max,min,sign,sin,sqrt,PI}=Math
const G=9.81,V=()=>new Vector3()
// Roof heights of the bodies, metres (tools/garage.mjs, crash-bodies.js).
const roofs=[1.31,1.25,1.27,1.42,1.93,1.74,1.5,1.41,1.39,1.3,1.86,2.7,3.06,1.82,2.48,1.13,1.19,1.44,1.79,1.65,1.69,1.95,1.65,1.45,1.39]
// Front and rear edge of the roof, where it is not that of a car: long bodies, cabs far ahead, and the Linnet, which has only the bar of its screen and two hoops.
const tetti={4:[-.12,.75],9:[-.12,.75],11:[-1.3,-.3],12:[-3,5],13:[-.42,.5],14:[-.86,.1],15:[-.1,.62],16:[.02,.62],18:[-.25,.55],21:[-.62,.95],22:[-.2,1.5]}
// Grip and rolling loss on what lies beside the road.
const fondo={road:[1.02,.012,0],gravel:[.66,.07,.55],grass:[.6,.055,.3],leaves:[.5,.08,.5],earth:[.62,.09,.6],rock:[.8,.03,.1]}
// How uneven it is under a tyre, metres: long bumps, half a car's length, that rock the body, and short ones that come through as a rumble. The ground is drawn
// smooth, grass and stones hide the difference. (A field track has some 15 mm on the average, a gravel shoulder 5: typical values, not measured here. Together
// they shake the body with 0.1 to 0.25 g at 40 to 60 mph.)
const buche={gravel:[.005,.008],grass:[.024,.012],leaves:[.018,.009],earth:[.026,.013],rock:[.03,.02]}
const ruvida=(what,x,z)=>{const b=buche[what];return b?b[0]*noise(x*.55,z*.55)+b[1]*noise(x*1.7+31,z*1.7-17):0}
const wrap=a=>a-2*PI*Math.round(a/(2*PI))
const t0=V(),t1=V(),t2=V(),fw=V(),rt=V(),up=V(),n0=V(),pt=V(),vc=V(),qd=new Quaternion(),st={d:0,l:0}

// Corners of a body that can touch something, from the middle of its shadow on
// the ground: sills and bumpers, bonnet, boot and roof.
const corpi=setup.map((cfg,i)=>{
  const w=lineup[i].edge,n=cfg.nose,b=cfg.tail,H=roofs[i],o=[],add=(x,y,z,k)=>{o.push({p:new Vector3(x,y,z),k});if(x)o.push({p:new Vector3(-x,y,z),k})}
  add(w*.8,.24,-n,'nose');add(w,.24,-n+.34,'nose');add(w,.24,0,'sill');add(w,.24,b-.3,'tail');add(w*.82,.26,b,'tail')
  add(w*.8,.6,-n+.02,'nose');add(w*.84,.62,b-.02,'tail')
  add(w*.76,H*.6,-n+.45,'bonnet');add(w*.78,H*.71,b-.22,'boot')
  add(w*.98,H*.56,0,'door')
  const [r0,r1]=tetti[i]??[-.12,1.02];add(w*.6,H*.985,r0,'roof');add(w*.6,H*.985,r1,'roof')
  if(i===11||i===14)add(w*.9,H*.72,b-.3,'boot') // (the body of a plow truck or a pumper behind its cab)
  return o
})
// Outline at bumper height, counter-clockwise seen from above in (x,z).
const sagome=setup.map((cfg,i)=>{
  const w=lineup[i].edge,n=cfg.nose,b=cfg.tail,q=i===0?.18:i===1?.14:.1
  return [[-w+q,-n],[w-q,-n],[w,-n+.3],[w,b-.24],[w-q,b],[-w+q,b],[-w,b-.24],[-w,-n+.3]]
})
// Signed distance of a point to the outline (negative inside), and which side
// it looks out of: hit.x, hit.z the outward normal.
const lato={x:0,z:0,px:0,pz:0}
function fuori(poly,x,z){
  let best=-1e9,bx=0,bz=0,ax=0,az=0,inside=true,near=1e9
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],ex=q[0]-p[0],ez=q[1]-p[1],L=hypot(ex,ez),nx=ez/L,nz=-ex/L,d=(x-p[0])*nx+(z-p[1])*nz
    const t=clamp(((x-p[0])*ex+(z-p[1])*ez)/(L*L),0,1),cx=p[0]+ex*t,cz=p[1]+ez*t
    if(d>0){inside=false;const m=hypot(x-cx,z-cz);if(m<near){near=m;ax=cx;az=cz}}
    if(d>best){best=d;bx=nx;bz=nz;if(inside||d<=0){lato.px=cx;lato.pz=cz}}
  }
  if(inside){lato.x=bx;lato.z=bz;return best}
  const m=max(1e-6,near);lato.px=ax;lato.pz=az
  if(m<1e-5){lato.x=bx;lato.z=bz}else{lato.x=(x-ax)/m;lato.z=(z-az)/m}
  return near
}

const contatto=()=>({r:V(),n:V(),t:V(),pen:0,vn:0,vt:0,e:0,mu:0,kn:0,kt:0,jn:0,jt:0,cap:1e9,q:null,b:null,mr:0,k:'',what:'',body:null,fresh:false})
export class Ruzzola{
  constructor(s){
    this.s=s
    this.p=V();this.q=new Quaternion();this.v=V();this.w=V() // centre of mass, attitude, speed, spin
    this.o=V()                                             // origin of the model, for the renderer
    this.i=V()                                             // inverse inertia per kg, body axes
    this.list=Array.from({length:22},contatto);this.n=0
    this.wheels=Array.from({length:4},()=>({x:0,z:0,y:0,load:0,c:0,on:false,alto:0,what:'road',mx:1e9,mz:1e9,b:0,beat:0}))
    this.grounded=0;this.up=0;this.roll=0;this.pitch=0;this.calm=0;this.time=0;this.air=0;this.turns=0;this.spun=0;this.stuck=0;this.far=0
    this.prese=new Map() // what the crumpled body leans into: solid -> depth it may keep
    this.ground=new Map()
    this.fly=(h,input)=>this.passo(h,input)
  }
  // From the wheels' plane into space.
  prendi(){
    const s=this.s,cfg=setup[s.carId],m=this
    this.cfg=cfg;this.hc=cfg.height;this.poly=sagome[s.carId];this.corners=corpi[s.carId];this.roof=roofs[s.carId]
    const L=cfg.nose+cfg.tail,W=2*lineup[s.carId].edge
    this.i.set(12/(L*L*.8+1.4),1/cfg.inertia,12/(W*W*1.12+1.9))
    const a=heading(s.d)+s.yaw,sg=grade(s.d),b=bank(s.d)
    // the road's plane at the car, in the direction it points
    fw.set(sin(a),sg*cos(s.yaw)+b*sin(s.yaw),-cos(a)).normalize()
    rt.set(cos(a),b*cos(s.yaw)-sg*sin(s.yaw),sin(a)).normalize()
    up.crossVectors(rt,fw).normalize();rt.crossVectors(fw,up)
    // columns: right, up, rear
    const e=[rt.x,up.x,-fw.x,rt.y,up.y,-fw.y,rt.z,up.z,-fw.z]
    fromBasis(this.q,e)
    // the lean on the springs goes along
    qd.setFromAxisAngle(t0.set(1,0,0),s.pitch||0);this.q.multiply(qd);qd.setFromAxisAngle(t0.set(0,0,1),s.roll||0);this.q.multiply(qd)
    roadPoint(s.d,s.l,0,this.o);this.o.y=terra(s.d,s.l,this.o.x,this.o.z);this.o.y+=s.heave||0
    this.p.set(0,this.hc,0).applyQuaternion(this.q).add(this.o)
    this.v.copy(fw).multiplyScalar(s.vel).addScaledVector(rt,s.sideVel)
    this.w.set(s.pitchRate||0,-s.rot,s.rollRate||0);this.w.x*=1;t0.copy(rt).multiplyScalar(this.w.x).addScaledVector(up,this.w.y).addScaledVector(fw,-this.w.z);this.w.copy(t0)
    this.wild=this.wedged=0;this.calm=this.time=this.air=this.turns=this.spun=this.stuck=this.far=0;this.up=0;this.prese.clear();this.first=true
    for(const w of this.wheels){w.mx=1e9;w.what='road';w.c=w.b=w.beat=0}
    s.volo=this;s.fly=this.fly
    return m
  }
  lascia(){const s=this.s;s.volo=null;s.fly=null;if(s.ride)for(const w of s.ride.wheels)w.travel=0}
  // How it stands on the road: lean, dive and height against the road's plane (body axes fw, rt, up as scrivi() leaves them).
  assetto(){
    const s=this.s,a=heading(s.d),g=grade(s.d),b=bank(s.d),x=-b*cos(a)-g*sin(a),z=g*cos(a)-b*sin(a),n=1/hypot(x,1,z)
    return {pitch:Math.asin(clamp((fw.x*x+fw.y+fw.z*z)*n,-1,1)),roll:Math.asin(clamp((rt.x*x+rt.y+rt.z*z)*n,-1,1)),heave:this.o.y-terra(s.d,s.l,this.o.x,this.o.z)}
  }
  // Back on the road it keeps the lean it has, and the springs of the road car take it from there (set level at once, the picture jumped by a hand's breadth).
  posa({pitch,roll,heave}){
    const s=this.s,{w}=this
    s.pitch=clamp(pitch,-.1,.1);s.roll=clamp(roll,-.1,.1);s.heave=clamp(heave,-.08,.08)
    s.pitchRate=clamp(w.x*rt.x+w.y*rt.y+w.z*rt.z,-1.2,1.2);s.rollRate=clamp(-(w.x*fw.x+w.y*fw.y+w.z*fw.z),-1.5,1.5);s.heaveRate=0
    this.lascia()
  }
  // One physics step of h seconds, split so that nothing moves further than a hand.
  passo(h,input){
    const s=this.s,n=max(ceil(h*230),ceil(this.v.length()*h/.13),ceil(this.w.length()*h/.045));this.time+=h
    this.hits=0
    for(let i=0;i<min(12,n);i++){this.step(h/min(12,n),input);if(s.solidi?.spinta?.corpi.length)s.solidi.spinta.passo(h/min(12,n),s)}
    this.scrivi(h)
    this.esito(h)
    return true
  }
  step(h,input){
    const {p,q,v,w,i:I}=this
    v.y-=G*h
    v.multiplyScalar(1-.00035*v.length()*h)
    // a spinning brick wobbles: torque-free precession in body axes
    t0.copy(w).applyQuaternion(qd.copy(q).conjugate())
    t1.set(t0.x/I.x,t0.y/I.y,t0.z/I.z);t2.crossVectors(t1,t0);t0.x+=t2.x*I.x*h;t0.y+=t2.y*I.y*h;t0.z+=t2.z*I.z*h
    w.copy(t0).applyQuaternion(q).multiplyScalar(1-.12*h)
    const f=w.length();if(f>11)w.multiplyScalar(11/f)
    stazione(p.x,p.z,this.s.d,st);this.d=st.d;this.l=st.l;this.a=heading(this.d);this.sn=sin(this.a);this.cs=cos(this.a);this.k=curve(this.d)
    up.set(0,1,0).applyQuaternion(q);fw.set(0,0,-1).applyQuaternion(q);rt.set(1,0,0).applyQuaternion(q)
    this.ruote(h,input)
    this.urti(h)
    p.addScaledVector(v,h)
    const x=w.x*h*.5,y=w.y*h*.5,z=w.z*h*.5,{x:a,y:b,z:c,w:e}=q
    q.set(a+x*e+y*c-z*b,b+y*e+z*a-x*c,c+z*e+x*b-y*a,e-x*a-y*b-z*c).normalize()
  }
  // A blow from another car, in the solver's (north, east) axes, per kg.
  spinta(n,e,jn,je){t0.set(e,0,-n);n0.set(je,0,-jn);const j=n0.length();if(j>1e-6)this.push(t0,n0.multiplyScalar(1/j),j)}
  // Extra spin in body axes (tail up +, right side down +) and a lift.
  scossa(tail,right,lift){
    this.wild=1
    fw.set(0,0,-1).applyQuaternion(this.q);rt.set(1,0,0).applyQuaternion(this.q)
    this.w.addScaledVector(rt,tail).addScaledVector(fw,right);this.v.y+=lift
  }
  // Height of the ground under a point near the car, from the car's own station.
  under(x,z){
    const u=x-this.p.x,v=z-this.p.z,al=u*this.sn-v*this.cs,ac=u*this.cs+v*this.sn
    return terra(clamp(this.d+al/max(.3,1-this.l*this.k),0,LENGTH),this.l+ac-.5*this.k*al*al,x,z)
  }
  normal(x,z,y,o){const e=.22,a=this.under(x+e,z)-this.under(x-e,z),b=this.under(x,z+e)-this.under(x,z-e);return o.set(-a/(2*e),1,-b/(2*e)).normalize()}
  // Speed of the point r (from the centre of mass, world axes).
  at(r,o){return o.crossVectors(this.w,r).add(this.v)}
  // Inverse mass along an axis at r, and an impulse there (all per kg).
  soft(r,n){t1.crossVectors(r,n).applyQuaternion(qd.copy(this.q).conjugate());return 1+t1.x*t1.x*this.i.x+t1.y*t1.y*this.i.y+t1.z*t1.z*this.i.z}
  push(r,n,j){
    this.v.addScaledVector(n,j)
    t1.crossVectors(r,n).multiplyScalar(j).applyQuaternion(qd.copy(this.q).conjugate());t1.set(t1.x*this.i.x,t1.y*this.i.y,t1.z*this.i.z).applyQuaternion(this.q)
    this.w.add(t1)
  }
  ruote(h,input){
    const s=this.s,cfg=this.cfg,ride=s.ride,alive=!s.wrecked,sp=this.v.dot(fw),speed=abs(sp)
    const gas=alive?clamp(+input?.throttle||0,0,1):0,stop=alive?clamp(+input?.brake||0,0,1):.8,turn=alive?clamp(+input?.turn||0,-1,1):0,hand=alive?clamp(+input?.hand||0,0,1):0
    s.throttle+=(gas-s.throttle)*min(1,19*h);s.brake+=(stop-s.brake)*min(1,22*h);s.hand+=(hand-s.hand)*min(1,12*h)
    const V=vetture[s.carId],lock=cfg.lock*(V.quiet??1)/(1+max(0,speed-4)*.075),own=min(1,V.mu[0]/.8);s.angle+=(turn-s.angle)*min(1,8*h);s.steer+=((alive?s.angle*lock:s.steer*.9)-s.steer)*min(1,10*h)
    const back=alive&&stop>.4&&sp<.6&&gas<.1;this.back=back
    let on=0,steer=0,low=1e9
    const wet=s.wetness||0,snow=s.snow||0,share0=cfg.front
    for(let i=0;i<4;i++){
      const W=this.wheels[i],R=ride?.wheels[i],x=R?.x??(i%2?.85:-.85),z=R?.z??(i<2?-1.25:1.35),front=i<2
      // the point where the tyre would touch at its normal ride height
      t0.set(x,-this.hc,z).applyQuaternion(this.q);pt.copy(this.p).add(t0)
      const b=ruvida(W.what,pt.x,pt.z),g=this.under(pt.x,pt.z)+b,gap=g-pt.y;low=min(low,-gap)
      W.beat+=(clamp((b-W.b)/h,-1.5,1.5)-W.beat)*min(1,70*h);W.b=b // (how fast a bump lifts the wheel: the damper hands that on to the body, the tyre swallows the quickest of it)
      const N0=G*(front?share0:1-share0)*.5,x0=.082/cfg.spring
      W.on=false;W.alto=-gap;W.y=clamp(gap,-.085,.066)
      if(gap<-x0||up.y<.24){W.load=0;continue}
      if(abs(pt.x-W.mx)+abs(pt.z-W.mz)>.9){W.mx=pt.x;W.mz=pt.z;W.what=abs(this.l)+1.1<PAVE?'road':this.sotto(pt.x,pt.z,gap)}
      this.normal(pt.x,pt.z,g,n0)
      this.at(t0,vc)
      const vn=vc.dot(n0)-W.beat,k=N0/x0,c=2*sqrt(k*N0/G)*(vn<0?.42:.62)
      let F=N0*(1+min(gap,.07)/x0)-c*vn
      if(gap>.066)F+=N0*(gap-.066)*95-max(0,-vn)*0-min(0,vn)*N0*.32 // the bump stop
      F=clamp(F,0,G*7);W.load=F
      if(F<=0)continue
      this.push(t0,n0,F*h);on++;W.on=true
      // the tyre
      const [mu,roll,loose]=fondo[W.what]??fondo.grass,grip=mu*own*(W.what==='road'?1-.18*wet:1-.16*wet)*(1-.25*snow)*(1-.35*(R?.pressure!=null?1-R.pressure:0))
      const sa=front?s.steer:0,cs=cos(sa),sn=sin(sa)
      t1.copy(fw).multiplyScalar(cs).addScaledVector(rt,sn);t1.addScaledVector(n0,-t1.dot(n0)).normalize()
      t2.crossVectors(t1,n0) // to the right of the wheel
      const fx=t1.x,fy=t1.y,fz=t1.z,rx=t2.x,ry=t2.y,rz=t2.z
      this.at(t0,vc);const vl=vc.x*fx+vc.y*fy+vc.z*fz,vs=vc.x*rx+vc.y*ry+vc.z*rz,m=F/G
      const drive=back?-3.2*stop*smooth(8,5,-vl):gas*min(7.6,lineup[s.carId].power*520/lineup[s.carId].weight/max(4,speed))*(1-.45*(s.engineDamage||0))
      const slow=(back?0:stop*11)+(hand&&!front?9*hand:0)+roll*G*(1+speed*(W.what==='road'?.02:.055))+(alive&&gas<.05?.35:0)
      let jx=drive*m*h-clamp(vl*m*.8,-slow*m*h,slow*m*h),jy=-vs*m*(front?.34:.38)*(hand&&!front?1-.7*hand:1)
      const lim=grip*F*h,use=hypot(jx,jy),lengthwise=abs(jx)>lim;if(use>lim){jx*=lim/use;jy*=lim/use}
      // (what one hears: the angle at which the tyre is dragged, or that it is locked or spins; on grass hardly anything. By the forces alone every turn of the wheel screamed.)
      W.slip=use>lim?min(1,smooth(.07,.26,abs(vs)/max(4,abs(vl)))+(lengthwise?.55:0))*(W.what==='road'?1:.3):0;W.fling=loose
      n0.set(fx*jx+rx*jy,fy*jx+ry*jy,fz*jx+rz*jy);const j=n0.length();if(j>1e-9)this.push(t0,n0.multiplyScalar(1/j),j)
      if(front)steer+=grip*.5
    }
    this.low=low;this.grounded=on;this.up=max(0,low);this.level=up.y
    // The driver's help: on its wheels the car turns as the wheels point.
    if(on>=3&&up.y>.7&&alive){
      const want=sp*Math.tan(s.steer)/cfg.wb,most=max(.12,steer*G*.85/max(5,speed)),have=-this.w.dot(up)
      this.w.addScaledVector(up,-(clamp(want,-most,most)-have)*min(1,(hand?1.2:4.6)*h))
    }
    // It wants to stand on its wheels: a bank or a ditch alone does not turn it
    // over, a big blow does (wild: 1 right after one, gone after two seconds).
    this.wild*=1-.75*h
    if(up.y>.05){
      t0.set(-up.z,0,up.x);const lean=t0.length(),tame=1-min(1,this.wild)
      if(lean>.01){const k=on<2?3.4*tame+.8:15*smooth(.3,.8,lean)*tame;this.w.addScaledVector(t0,k*h);if(on>=1&&lean>.35)this.w.addScaledVector(t0,-min(0,this.w.dot(t0)/(lean*lean))*min(1,3.2*tame*h))}
    }
  }
  sotto(x,z,gap){
    if(!real)return 'road'
    const u=x-this.p.x,v=z-this.p.z,l=this.l+u*this.cs+v*this.sn
    return abs(l)<PAVE+.05?'road':stoffa(clamp(this.d+(u*this.sn-v*this.cs)/max(.3,1-this.l*this.k),0,LENGTH-1),l,x,z)
  }
  add(rx,ry,rz,nx,ny,nz,pen,k,q){
    if(this.n>=this.list.length)return null
    const c=this.list[this.n++];c.r.set(rx,ry,rz);c.n.set(nx,ny,nz);c.pen=pen;c.q=q||null;c.b=null;c.k=k;c.cap=1e9;c.jn=c.jt=0;c.keep=0;c.body=null
    return c
  }
  urti(h){
    const {p,q,v,w,s}=this;this.n=0
    // ---- the ground under the hull
    const base=this.under(p.x,p.z),reach=2.5
    if(p.y-base<reach+1.2||this.low<.4)for(const b of this.corners){
      t0.copy(b.p);t0.y-=this.hc;t0.applyQuaternion(q);const y=p.y+t0.y
      if(y>base+1.6&&y>p.y-.1)continue
      const g=this.under(p.x+t0.x,p.z+t0.z);if(y>=g)continue
      this.normal(p.x+t0.x,p.z+t0.z,g,n0)
      const c=this.add(t0.x,t0.y,t0.z,n0.x,n0.y,n0.z,(g-y)*n0.y,'ground');if(!c)break
      c.what=this.sotto(p.x+t0.x,p.z+t0.z);c.mu=c.what==='road'?.42:c.what==='rock'?.55:.66;c.e=c.what==='road'?.16:.1;c.body=b
    }
    // ---- rails, parapets and rock walls along the road
    this.sponde()
    // ---- everything that stands
    if(s.solidi)this.cose()
    if(!this.n)return
    // ---- impulses
    for(let i=0;i<this.n;i++){
      const c=this.list[i],b=c.b,X=p.x+c.r.x,Z=p.z+c.r.z;this.at(c.r,vc);if(b)b.toglie(X,Z,vc);c.vn=vc.dot(c.n)
      if(c.q&&!b)this.verso(c)
      c.t.copy(vc).addScaledVector(c.n,-c.vn);c.vt=c.t.length();if(c.vt>1e-5)c.t.multiplyScalar(-1/c.vt);else c.t.set(0,0,0)
      c.kn=this.soft(c.r,c.n)+(b?c.mr*b.cede(X,Z,c.n):0);c.kt=c.vt>1e-5?this.soft(c.r,c.t)+(b?c.mr*b.cede(X,Z,c.t):0):1
      c.bounce=c.vn<-1.4?-c.e*c.vn*(1-.6*smooth(6,22,-c.vn)):0
      if(c.q)this.accartoccia(c,h)
    }
    for(let k=0;k<7;k++)for(let i=0;i<this.n;i++){
      const c=this.list[i],b=c.b,X=p.x+c.r.x,Z=p.z+c.r.z;this.at(c.r,vc);if(b)b.toglie(X,Z,vc)
      let j=(c.bounce-vc.dot(c.n))/c.kn;const was=c.jn;c.jn=clamp(c.jn+j,0,c.cap);j=c.jn-was
      if(j){this.push(c.r,c.n,j);if(b)b.spingi(X,Z,c.n,j*c.mr)}
      if(c.vt<=1e-5)continue
      this.at(c.r,vc);if(b)b.toglie(X,Z,vc);let f=-vc.dot(c.t)/c.kt;const old=c.jt,m=c.mu*c.jn;c.jt=clamp(c.jt+f,-m,m);f=c.jt-old
      if(f){this.push(c.r,c.t,f);if(b)b.spingi(X,Z,c.t,f*c.mr)}
    }
    // ---- out of what it sank into, without giving it speed
    let dx=0,dy=0,dz=0
    for(let i=0;i<this.n;i++){
      const c=this.list[i],d=max(0,c.pen-c.keep-.012)*.34-(dx*c.n.x+dy*c.n.y+dz*c.n.z)
      if(d>0){const k=min(d,.09);dx+=c.n.x*k;dy+=c.n.y*k;dz+=c.n.z*k}
      this.sente(c,h)
    }
    p.x+=dx;p.y+=dy;p.z+=dz
  }
  // A trunk that has cut into the front holds it: the force turns against the
  // way the car came, so an offset hit whips it around instead of glancing off
  // the chamfer of the bumper. It acts at the height of the bumper beam, below
  // the centre of mass, and the tail comes up.
  verso(c){
    const m=this.prese.get(c.q)
    if(!m){
      const f=hypot(vc.x,vc.z),b=f>5?smooth(.34,.8,-c.vn/f):0
      if(b>0){c.n.x+=(-vc.x/f-c.n.x)*b*.8;c.n.z+=(-vc.z/f-c.n.z)*b*.8;c.n.y*=1-b;c.n.normalize();c.vn=vc.dot(c.n);c.morso=b}else c.morso=0
      if(c.morso){c.r.addScaledVector(up,-.1-up.dot(c.r))}
      return
    }
    if(m.n){c.n.copy(m.n);c.r.addScaledVector(up,-.1-up.dot(c.r));c.vn=vc.dot(c.n)}
  }
  // A thin-skinned car against something that does not yield: the metal folds
  // for half a metre and takes a twentieth of a second over it.
  accartoccia(c,h){
    let m=this.prese.get(c.q)
    if(!m){
      const u=max(0,-c.vn)
      this.prese.set(c.q,m={keep:0,a:0,v:u,t:0,done:u<2.2})
      if(!m.done){const x=clamp(.02+.0205*u,.04,.5);m.a=u*u/(2*x);if(c.morso)m.n=c.n.clone()}
      c.fresh=true
    }else c.fresh=false
    m.t=this.time
    if(m.done){c.keep=m.keep;if(-c.vn>max(4,m.v*.6)&&c.pen>m.keep+.02){m.done=false;const u=-c.vn;m.v=u;m.a=u*u/(2*clamp(.02+.0205*u,.04,.5));c.fresh=true}return}
    if(c.vn>-.25||m.t-(m.from??=this.time)>.16){m.done=true;m.n=null;m.keep=min(.56,max(m.keep,c.pen));m.from=undefined;c.keep=m.keep;c.bounce=max(c.bounce,m.v*.085);return}
    c.keep=c.pen;m.keep=c.pen;c.cap=m.a*h/c.kn*1.02;c.bounce=0
  }
  sponde(){
    const {p,q,s}=this,L=this.l
    for(const b of this.corners){
      t0.copy(b.p);t0.y-=this.hc;t0.applyQuaternion(q)
      const al=t0.x*this.sn-t0.z*this.cs,ac=t0.x*this.cs+t0.z*this.sn,l=L+ac-.5*this.k*al*al,side=l<0?-1:1,a=abs(l)
      if(a<PAVE-.6)continue
      const d=clamp(this.d+al/max(.3,1-L*this.k),0,LENGTH),r=argine(d,side,s.rails)
      if(r){
        const y=p.y+t0.y-(roadPoint(d,0,0,t2).y+bank(d)*l)
        if(y<r.top+.02&&y>-.6){
          const inside=abs(L)<(r.i+r.o)/2,pen=inside?a-r.i:r.o-a
          if(pen>0&&pen<(inside?1:.95)){
            const n=inside?-side:side,c=this.add(t0.x,t0.y,t0.z,this.cs*n,0,this.sn*n,pen,'rail');if(c){c.what=r.what;c.mu=.3;c.e=.2;c.body=b;c.side=side;c.d=d;c.inside=inside}
          }
        }
      }
      const f=parete(d,side)
      if(f&&a>f-.12&&a<f+1.4){const c=this.add(t0.x,t0.y,t0.z,-this.cs*side*.985,.17,-this.sn*side*.985,a-f+.12,'wall');if(c){c.what='pietra';c.mu=.5;c.e=.12;c.body=b;c.side=side}}
    }
  }
  cose(){
    const {p,q,s}=this,near=s.solidi.near(p.x,p.z,3.1)
    if(this.prese.size)for(const [k,m] of this.prese)if(this.time-m.t>.4)this.prese.delete(k)
    const qi=(this.qi??=new Quaternion()).copy(q).conjugate()
    for(let i=0;i<near.length;i++){
      const o=near[i];if(o.gone)continue
      if(o.hx){this.scatola(o,qi);continue}
      // a post, a trunk: where along its height does the car meet it best?
      const lo=max(o.y0,p.y-1.6),hi=min(o.y1,p.y+1.6);if(hi<lo)continue
      let best=0,by=0,nx=0,nz=0,cx=0,cz=0,cy=0
      for(let y=lo;y<=hi+1e-6;y+=max(.16,(hi-lo)/11)){
        t0.set(o.x-p.x,y-p.y,o.z-p.z).applyQuaternion(qi);const Y=t0.y+this.hc,top=t0.z<-this.cfg.nose+1.25?this.roof*.62:t0.z>1.5?this.roof*.75:this.roof
        if(Y<.2||Y>top+.04)continue
        const e=o.r-fuori(this.poly,t0.x,t0.z);if(e<=0)continue
        const m=e-.05*abs(Y-.52);if(m>best){best=m;by=e;nx=lato.x;nz=lato.z;cx=lato.px;cz=lato.pz;cy=t0.y}
      }
      if(!best)continue
      this.tocca(o,cx,cy,cz,nx,nz,by)
    }
  }
  // Contact with a solid at the point (body axes) with the outward normal of the car's side.
  tocca(o,cx,cy,cz,nx,nz,pen){
    t0.set(cx,cy,cz).applyQuaternion(this.q);n0.set(-nx,0,-nz).applyQuaternion(this.q)
    if(o.hold<Infinity){
      // what is only planted, or lies there: does the blow tear it off?
      this.at(t0,vc);const vn=-vc.dot(n0);if(vn<=.05)return
      const kn=this.soft(t0,n0),mass=lineup[this.s.carId].weight,need=1.12*vn/kn*mass
      if(need>o.hold||o.sciolto){
        const m=o.m/mass,j=min(need/mass,o.hold/mass+1.2*vn/(kn+1/max(.0005,m)))
        this.push(t0,n0,j);this.s.solidi.rompe?.(o,this.s,{x:this.p.x+t0.x,y:this.p.y+t0.y,z:this.p.z+t0.z,nx:-n0.x,ny:-n0.y,nz:-n0.z,v:vn,vx:vc.x,vy:vc.y,vz:vc.z,j:j*mass,dv:j,body:[cx,cy+this.hc,cz]})
        return
      }
    }
    const c=this.add(t0.x,t0.y,t0.z,n0.x,n0.y,n0.z,pen,'solid',o);if(!c)return
    // a parked car is no wall: it takes its share and goes (spinta.js)
    if(o.kind==='parked'&&this.s.solidi.spinta){c.b=this.s.solidi.spinta.corpo(o);c.mr=lineup[this.s.carId].weight/c.b.m}
    c.what=o.what;c.mu=o.what==='pietra'?.5:o.what==='auto'?.35:.42;c.e=.14;c.body={p:{x:cx,y:cy+this.hc,z:cz}}
  }
  // A box: our corners in it, its corners in us.
  scatola(o,qi){
    const {p,q}=this;let best=0,k=null,ax=0,az=0,y=0
    for(const b of this.corners){
      t0.copy(b.p);t0.y-=this.hc;t0.applyQuaternion(q);const Y=p.y+t0.y;if(Y>o.y1||Y<o.y0)continue
      const u=p.x+t0.x-o.x,v=p.z+t0.z-o.z,a=u*o.c+v*o.s,b_=-u*o.s+v*o.c,ex=o.hx-abs(a),ez=o.hz-abs(b_);if(ex<=0||ez<=0)continue
      const e=min(ex,ez);if(e>best){best=e;k=b;const sx=ex<ez;ax=(sx?o.c*sign(a):-o.s*sign(b_));az=(sx?o.s*sign(a):o.c*sign(b_))}
    }
    if(k){
      t0.copy(k.p);t0.y-=this.hc
      t1.set(-ax,0,-az).applyQuaternion(qi)
      this.tocca(o,t0.x,t0.y,t0.z,t1.x,t1.z,min(best,.6))
    }
    let pen=0,nx=0,nz=0,cx=0,cz=0
    for(let i=0;i<8;i++){
      const e=[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]][i],a=o.hx*e[0],b=o.hz*e[1]
      t0.set(o.x+a*o.c-b*o.s-p.x,clamp(p.y-this.hc+.55,o.y0,o.y1)-p.y,o.z+a*o.s+b*o.c-p.z).applyQuaternion(qi)
      const Y=t0.y+this.hc;if(Y<.15||Y>this.roof)continue
      const d=-fuori(this.poly,t0.x,t0.z);if(d>pen){pen=d;nx=lato.x;nz=lato.z;cx=lato.px;cz=lato.pz;y=t0.y}
    }
    if(pen>0)this.tocca(o,cx,y,cz,nx,nz,min(pen,.6))
  }
  // What the driver feels, hears and sees of a contact.
  sente(c,h){
    const s=this.s,mass=lineup[s.carId].weight,dv=hypot(c.jn,c.jt)
    const key=c.q??c.k,m=this.ground.get(key),hard=-c.vn
    let last=m;if(!last)this.ground.set(key,last={t:-9,dv:0})
    // a folding front gives its whole blow away at the first touch
    const first=c.q&&c.fresh,whole=first?hard*1.085/c.kn:dv
    const scrape=c.vt>3.2&&hard<.37*c.vt
    if(scrape&&dv>.002)s.scrape=max(s.scrape,clamp(c.vt*.045*min(1,dv*12),0,1))
    if(whole<(scrape?.05:.42)||s.time-last.t<(scrape?.09:.15)&&whole<last.dv*1.7)return
    if(this.first&&c.k==='ground'&&this.time<.02)return
    last.t=s.time;last.dv=whole
    if(!scrape&&whole>4)this.wild=min(1.6,this.wild+whole/12)
    const b=c.body?.p??{x:0,y:.5,z:0}
    t2.copy(c.n).multiplyScalar(-1).applyQuaternion(qd.copy(this.q).conjugate())
    vc.copy(c.t).multiplyScalar(-c.vt).applyQuaternion(qd)
    const nx=t2.x,ny=t2.y,nz=t2.z,flat=max(.05,hypot(nx,nz)),slip=vc.x*-nz/flat+vc.z*nx/flat
    if(c.k==='rail'&&c.inside)s.rails?.strike?.(c.d,c.side,whole,s.vel,scrape,s.railPaint)
    const point=[b.x,b.y,b.z],hit={
      force:clamp(.065+whole/12.3,.065,1),side:sign(abs(nx)>.34?nx:b.x)||1,traffic:c.q?.kind==='parked',point,normal:[nx,ny,nz],
      energyJ:.5*mass*whole*(hard+.2*c.vt),normalImpulse:(first?hard*1.085/c.kn:c.jn)*mass,tangentImpulse:c.jt*mass,slipSpeed:slip,
      speed:s.vel,deltaV:whole,other:null,otherPoint:null,otherNormal:null,otherDeltaV:0,scrape,closing:hard,soft:false,
      what:c.what,ground:c.k==='ground',solid:c.q,critical:!s.wrecked&&(whole>=15||c.k!=='ground'&&whole>=13)}
    if(c.b){
      const b=c.b,t=b.spot,S=sin(t.yaw),C=cos(t.yaw),X=this.p.x+c.r.x-t.x,Z=this.p.z+c.r.z-t.z
      hit.other=b;hit.otherPoint=[X*C+Z*S,clamp(this.p.y+c.r.y-t.y,.2,1.3),-X*S+Z*C];hit.otherNormal=[c.n.x*C+c.n.z*S,0,-c.n.x*S+c.n.z*C];hit.otherDeltaV=whole*c.mr
      if(hit.otherDeltaV>1.2)b.allarme=Math.max(b.allarme,11)
    }
    s.solidi?.colpita?.(hit,s)
    s.notifyContact(hit)
  }
  // Back into the road's coordinates, for everybody who follows the car.
  scrivi(h){
    const {s,p,q,v,w}=this
    stazione(p.x,p.z,s.d,st)
    const a=heading(st.d);up.set(0,1,0).applyQuaternion(q);fw.set(0,0,-1).applyQuaternion(q);rt.set(1,0,0).applyQuaternion(q)
    const flat=hypot(fw.x,fw.z);if(flat>.25)this.ang=atan2(fw.x,-fw.z)
    this.ang??=a
    s.d=st.d;s.l=st.l;s.yaw=wrap(this.ang-a)
    const fx=sin(this.ang),fz=-cos(this.ang),u=v.x*fx+v.z*fz,r=-v.x*fz+v.z*fx
    s.ax+=((u-s.vel)/max(h,1e-4)-s.ax)*min(1,9*h);s.ay+=((r-s.sideVel)/max(h,1e-4)+u*-w.y-s.ay)*min(1,9*h);s.ax=clamp(s.ax,-30,30);s.ay=clamp(s.ay,-30,30)
    s.vel=u;s.sideVel=r;s.rot=-w.y;s.lat=v.x*cos(a)+v.z*sin(a)
    this.o.set(0,-this.hc,0).applyQuaternion(q).add(p)
    // lean and dive against the ground, for the camera and the sound
    this.roll=atan2(-rt.y,up.y);this.pitch=Math.asin(clamp(fw.y,-1,1))
    s.pitch=s.roll=s.heave=0;s.pitchRate=s.rollRate=s.heaveRate=0
    s.camYaw+=(clamp(s.yaw,-1.2,1.2)-s.camYaw)*min(1,5*h);s.camRoll+=(clamp(-this.roll*.12,-.05,.05)-s.camRoll)*min(1,4*h)
    s.normalG+=((this.grounded?1:.1)-s.normalG)*min(1,6*h)
    let slip=0,ruvido=0
    if(s.ride)for(let i=0;i<4;i++){const W=this.wheels[i];s.ride.wheels[i].travel=W.y;s.ride.wheels[i].load=W.load/G;if(W.on){slip=max(slip,W.slip);ruvido=max(ruvido,W.fling)}}
    const speed=abs(u);s.slip+=(slip*smooth(1,5,speed+abs(r))-s.slip)*min(1,14*h);s.slipRatio=s.slip;s.slide+=(clamp(-atan2(r,max(3,speed)),-1,1)-s.slide)*min(1,9*h)
    if(s.ride){s.ride.shoulder=min(1,ruvido*1.7);s.ride.vibration=clamp(ruvido*.016*smooth(2,20,speed)*sin(s.time*61),-.008,.008)} // (for the pad and the sound)
    s.shake=ruvido*.018*smooth(3,22,speed)*(sin(s.time*61)+.7*sin(s.time*97.3))*(this.grounded>1?1:.15)
    s.frontWheel=(s.frontWheel+(this.grounded?u:s.vel)/this.cfg.radius*h)%(2*PI);s.rearWheel=(s.rearWheel+(u+(s.throttle>.5&&this.grounded<2?9:0))/this.cfg.radius*(1-s.hand)*h)%(2*PI);s.wheel=s.rearWheel
    s.brakeLight=s.wrecked?1:this.back?0:s.brake;s.reverseLight=this.back?1:0
    s.reverseHold=this.back?.4:0 // (or the gauge says R for as long as the car is on the grass, once it was backed onto it)
    if(!s.wrecked){const c=s.setRatio(false);s.rpm+=(clamp(max(950,c,this.grounded<2?s.throttle*s.maxRPM*.9:0),900,s.maxRPM)-s.rpm)*min(1,12*h);s.driveLoad+=(s.throttle-s.driveLoad)*min(1,9*h)}else s.rpm+=(700-s.rpm)*min(1,2*h)
    // a turn over the side or the nose
    const spin=(w.x*fw.x+w.y*fw.y+w.z*fw.z)*h;this.spun+=spin;if(up.y>.6&&this.grounded>2){if(abs(this.spun)>4.2)this.turns+=Math.round(abs(this.spun)/(2*PI));this.spun=0}
    this.air=this.grounded?this.air:this.air+h;this.wind=this.grounded?0:(this.wind||0)+h
    this.first=false
  }
  // Does the road take it back, or is it over?
  esito(h){
    const s=this.s,W=this.wheels,speed=hypot(this.v.x,this.v.y,this.v.z),a=abs(s.l),wob=hypot(this.w.x,this.w.z)
    const flat=this.grounded===4&&up.y>.93&&wob<.55&&W.every(w=>abs(w.y)<.06/min(1,this.cfg.spring+.1))
    this.calm=flat?this.calm+h:0
    const room=lineup[s.carId].edge*abs(cos(s.yaw))+(mezzo[s.carId]-.05)*abs(sin(s.yaw))
    if(this.calm>.09&&a+room<PAVE+.62&&abs(s.yaw)<.8&&!(s.wrecked&&speed>.4)&&!s.solidi?.spinta?.presso(this.p.x,this.p.z)){this.posa(this.assetto());s.event?.('tumble',{turns:this.turns,air:this.air,time:this.time});return}
    // With all four wheels over the asphalt the road car takes it as soon as it stands halfway straight. (This body knows no help and no anti-roll bar: whoever had
    // touched the grass and then steered with keys drove on two wheels, and the pickup fell over on the open road at 60 mph.)
    if(a+room<PAVE-.02&&!s.wrecked&&this.grounded>1&&up.y>.95&&wob<1.7&&abs(s.yaw)<.8&&this.time>.12){
      const q=this.assetto();this.firm=abs(q.pitch)<.075&&abs(q.roll)<.095&&abs(q.heave)<.075?(this.firm||0)+h:0
      if(this.firm>.02&&!s.solidi?.spinta?.presso(this.p.x,this.p.z)){this.firm=0;this.posa(q);s.event?.('tumble',{turns:this.turns,air:this.air,time:this.time});return}
    }else this.firm=0
    // on its roof or its side and at rest, hanging somewhere, or too far out
    const over=up.y<.62&&speed<1.1&&this.w.length()<.8;this.stuck=over||speed<.5&&this.grounded<3?this.stuck+h:0
    // nose against a trunk and no way on
    this.wedged=speed<.7&&!s.wrecked&&(s.throttle>.3||s.brake>.3)?this.wedged+h:max(0,this.wedged-2*h)
    this.far=a>REACH||s.solidi?.bagnato?.(this.p)?this.far+h:0
  }
}
function fromBasis(q,m){
  const [a,b,c,d,e,f,g,h,i]=m,t=a+e+i
  if(t>0){const s=.5/sqrt(t+1);q.set((h-f)*s,(c-g)*s,(d-b)*s,.25/s)}
  else if(a>e&&a>i){const s=2*sqrt(1+a-e-i);q.set(.25*s,(b+d)/s,(c+g)/s,(h-f)/s)}
  else if(e>i){const s=2*sqrt(1+e-a-i);q.set((b+d)/s,.25*s,(f+h)/s,(c-g)/s)}
  else{const s=2*sqrt(1+i-a-e);q.set((c+g)/s,(f+h)/s,.25*s,(d-b)/s)}
  return q.normalize()
}
export function decolla(s){return (s.corpo??=new Ruzzola(s)).prendi()}

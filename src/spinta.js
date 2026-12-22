// Spinta • the parked car that gives way. Hit hard, a car on a lot is a body on the
// ground: it slides on its locked wheels, turns, rocks on its springs, runs into the
// next one in the row or takes a hydrant along, and its alarm goes off. It stays where
// it comes to rest until a new start puts it back. Nothing runs until one is touched.
import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {lineup} from './motor.js'
import {setup} from './chassis.js'
import {LENGTH,PAVE,clamp,heading} from './route.js'
import {argine,parete,stazione,terra} from './solidi.js'
import {stoffa} from './zolla.js'

const {abs,atan,ceil,cos,hypot,max,min,sign,sin}=Math,G=9.81
const presa={road:.74,gravel:.55,grass:.48,leaves:.4,earth:.55,rock:.66}
const st={d:0,l:0},e=new Euler(),q=new Quaternion(),uno=new Vector3(1,1,1),at=new Vector3(),m4=new Matrix4(),n=new Vector3()
// eight points round a box, in halves of its sides
const giro=[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]

class Corpo{
  constructor(solido){
    const t=this.spot=solido.spot,cfg=this.cfg=setup[solido.id]
    this.q=solido;this.sosta=this.active=true;this.repairs=0;this.carId=solido.id;this.grid=null
    this.m=lineup[solido.id].weight;this.i=1/cfg.inertia;this.mid=(cfg.nose-cfg.tail)/2;this.b=cfg.wb/2;this.hc=cfg.height
    this.casa=[t.x,t.y,t.z,t.yaw,t.pitch,t.roll,[...t.posa??[]]]
    this.vx=this.vz=this.w=0;this.lean=this.dive=this.leanV=this.diveV=0;this.via=0;this.sveglio=true;this.fermo=0;this.allarme=0
    this.d=solido.d;this.l=0;this.vel=this.sideVel=this.rot=this.speed=0
    this.suolo();this.dy=t.y-this.y;this.dp=t.pitch-this.pitch;this.dr=t.roll-this.roll;this.kf=1
  }
  // The plane through its four wheels, from the ground as it is drawn.
  suolo(){
    const t=this.spot,s=sin(t.yaw),c=cos(t.yaw);stazione(t.x,t.z,this.d,st);this.d=clamp(st.d,0,LENGTH);this.l=st.l
    const h=heading(this.d),sh=sin(h),ch=cos(h),y=(u,v)=>{const x=s*u+c*v,z=-c*u+s*v;return terra(clamp(this.d+x*sh-z*ch,0,LENGTH),this.l+x*ch+z*sh,t.x+x,t.z+z)}
    const b=this.b,p=y(b,-.8),r=y(b,.8),f=y(-b,-.8),g=y(-b,.8)
    this.y=(p+r+f+g)/4;this.pitch=atan((p+r-f-g)/(4*b));this.roll=atan((r+g-p-f)/3.2)
    this.mu=presa[abs(this.l)<PAVE?'road':stoffa(this.d,this.l,t.x,t.z)]??.5
  }
  // Takes its own speed at a point of the world out of o.
  toglie(x,z,o){const t=this.spot;o.x-=this.vx-this.w*(z-t.z);o.z-=this.vz+this.w*(x-t.x);return o}
  // Its inverse mass there along n, per own kilogram.
  cede(x,z,n){const t=this.spot,k=(z-t.z)*n.x-(x-t.x)*n.z;return n.x*n.x+n.z*n.z+k*k*this.i}
  // It receives -j along n at that point (per own kilogram).
  spingi(x,z,n,j){
    const t=this.spot;this.vx-=j*n.x;this.vz-=j*n.z;this.w+=j*((z-t.z)*n.x-(x-t.x)*n.z)*this.i
    const s=sin(t.yaw),c=cos(t.yaw);this.leanV+=j*(n.x*c+n.z*s)*.42;this.diveV+=j*(n.x*s-n.z*c)*.16
    this.sveglio=true;this.fermo=0
  }
  passo(h){
    const t=this.spot,s=sin(t.yaw),c=cos(t.yaw);let u=this.vx*s-this.vz*c,v=this.vx*c+this.vz*s,w=this.w,fu=0,fv=0,fw=0
    // two axles: across they rub both, along only the one that the brake holds
    for(const [arm,k] of [[this.b,.06],[-this.b,1]]){
      const side=v+w*arm,m=max(.18,hypot(u*k,side)),f=this.mu*G*.5/m
      fu-=f*u*k*k;fv-=f*side;fw-=f*side*arm*this.i
    }
    u+=clamp(fu*h,-abs(u),abs(u));v+=clamp(fv*h,-abs(v)-.3*abs(w),abs(v)+.3*abs(w));w+=clamp(fw*h,-abs(w)-.4*abs(v),abs(w)+.4*abs(v))
    this.vx=u*s+v*c;this.vz=-u*c+v*s;this.w=w
    this.leanV+=(-114*this.lean-4.6*this.leanV-fv*this.hc*1.1)*h;this.diveV+=(-120*this.dive-5.4*this.diveV+fu*this.hc*.5)*h
    this.lean=clamp(this.lean+this.leanV*h,-.16,.16);this.dive=clamp(this.dive+this.diveV*h,-.1,.1)
    t.x+=this.vx*h;t.z+=this.vz*h;t.yaw+=w*h;this.via+=hypot(this.vx,this.vz)*h
    this.fermo=hypot(this.vx,this.vz)<.12&&abs(w)<.06?this.fermo+h:0
    if(this.fermo>.12){this.vx=this.vz=this.w=0;if(abs(this.leanV)+abs(this.diveV)+abs(this.lean)*8<.02)this.sveglio=false}
    this.vel=u;this.sideVel=v;this.rot=w;this.speed=u;this.pitchRate=this.diveV;this.rollRate=-this.leanV
  }
  // The solid follows the car.
  segui(solidi){
    const t=this.spot,o=this.q,s=sin(t.yaw),c=cos(t.yaw)
    solidi.drop([o]);o.x=t.x+s*this.mid;o.z=t.z-c*this.mid;o.c=c;o.s=s;o.d=this.d;const y=t.y;o.y0=y-.3;o.y1=y+1.45;solidi.put(o)
  }
  posa(car){
    const t=this.spot
    // what the parking had settled for this place fades out over the first metre
    this.suolo();this.kf=max(0,1-this.via)
    t.y=this.y+this.dy*this.kf;t.pitch=this.pitch+this.dp*this.kf;t.roll=this.roll+this.dr*this.kf
    e.set(t.pitch+this.dive,-t.yaw,t.roll+this.lean,'YXZ');q.setFromEuler(e)
    if(t.posa)m4.compose(at.set(t.x,t.y,t.z),q,uno).toArray(t.posa)
    if(car){car.position.set(t.x,t.y,t.z);car.quaternion.copy(q);car.updateMatrixWorld(true)}
  }
}

export class Spinta{
  // cars: spot -> its whole model, if one stands there
  constructor(fx,solidi,cars){this.fx=fx;this.solidi=solidi;this.cars=cars;this.corpi=[];solidi.spinta=this}
  get sveglia(){for(const b of this.corpi)if(b.sveglio||b.allarme>0)return true;return false}
  // Does one of them stand or slide right beside this point?
  presso(x,z){for(const b of this.corpi)if(hypot(b.q.x-x,b.q.z-z)<b.q.r+2.9)return true;return false}
  corpo(o){if(o.corpo)return o.corpo;const b=o.corpo=new Corpo(o);this.corpi.push(b);return b}
  // One step of the physics, together with the car that pushes.
  passo(h,s){
    for(const b of this.corpi){
      if(!b.sveglio)continue
      const k=max(1,ceil(hypot(b.vx,b.vz)*h/.12));for(let i=0;i<k;i++){b.passo(h/k);this.urta(b,s)}
      b.segui(this.solidi)
    }
  }
  // Between it and what stands round it.
  urta(b,s){
    if(hypot(b.vx,b.vz)+abs(b.w)<.15)return
    const o=b.q,t=b.spot,S=sin(t.yaw),C=cos(t.yaw);o.x=t.x+S*b.mid;o.z=t.z-C*b.mid;o.c=C;o.s=S
    const near=this.solidi.near(o.x,o.z,o.r+.4)
    for(let i=0;i<near.length;i++){
      const g=near[i];if(g===o||g.gone||g.y1<t.y+.2||g.y0>t.y+1.3)continue
      let pen=0,nx=0,nz=0,px=0,pz=0
      if(g.hx){
        // corners of one in the other, both ways
        for(const [p,r,f] of [[o,g,1],[g,o,-1]])for(const [a,c] of giro){
          const x=p.x+a*p.hx*p.c-c*p.hz*p.s,z=p.z+a*p.hx*p.s+c*p.hz*p.c,u=x-r.x,v=z-r.z,la=u*r.c+v*r.s,lb=-u*r.s+v*r.c,ea=r.hx-abs(la),eb=r.hz-abs(lb)
          if(ea<=0||eb<=0)continue
          const m=min(ea,eb);if(m<=pen)continue
          pen=m;px=x;pz=z;const A=ea<eb,q=sign(A?la:lb)*f;nx=(A?r.c:-r.s)*q;nz=(A?r.s:r.c)*q
        }
      }else{
        const u=g.x-o.x,v=g.z-o.z,la=u*o.c+v*o.s,lb=-u*o.s+v*o.c,ca=clamp(la,-o.hx,o.hx),cb=clamp(lb,-o.hz,o.hz),m=hypot(la-ca,lb-cb);if(m>=g.r)continue
        const A=o.hx-abs(la)<o.hz-abs(lb),wa=m>1e-4?(ca-la)/m:A?-sign(la):0,wb=m>1e-4?(cb-lb)/m:A?0:-sign(lb)
        pen=g.r-m;nx=wa*o.c-wb*o.s;nz=wa*o.s+wb*o.c;px=o.x+ca*o.c-cb*o.s;pz=o.z+ca*o.s+cb*o.c
      }
      if(pen<=0)continue
      this.blocca(b,g,s,px,pz,nx,nz,pen)
    }
    // rails, parapets and the rock beside the road hold it
    if(abs(b.l)<PAVE+9)for(let i=0;i<4;i++){
      const [a,c]=giro[i],x=o.x+a*o.hx*o.c-c*o.hz*o.s,z=o.z+a*o.hx*o.s+c*o.hz*o.c;stazione(x,z,b.d,st);if(!(st.d>=0&&st.d<LENGTH))continue
      const side=st.l<0?-1:1,r=argine(st.d,side,s?.rails),h=heading(st.d),L=abs(st.l);let pen=0,in_=1
      if(r){in_=abs(b.l)<(r.i+r.o)/2?1:-1;pen=in_>0?L-r.i:r.o-L;if(pen>1||L<r.i-1||L>r.o+1)pen=0}
      if(pen<=0){const f=parete(st.d,side);if(f&&L>f-.1&&L<f+1.4){pen=L-f+.1;in_=1}}
      if(pen>0)this.blocca(b,null,s,x,z,-side*in_*cos(h),-side*in_*sin(h),min(pen,.5))
    }
  }
  // n points from the obstacle to the car b.
  blocca(b,g,s,px,pz,nx,nz,pen){
    const t=b.spot;n.set(-nx,0,-nz)
    const altro=g?.kind==='parked'?this.corpo(g):null,vx=b.vx-b.w*(pz-t.z),vz=b.vz+b.w*(px-t.x);let vn=vx*nx+vz*nz
    if(altro)vn-=(altro.vx-altro.w*(pz-altro.spot.z))*nx+(altro.vz+altro.w*(px-altro.spot.x))*nz
    if(vn<-.05){
      const k=b.cede(px,pz,n),r=altro?b.m/altro.m:0,j=-(1+(vn<-1?.16:0))*vn/(k+(altro?r*altro.cede(px,pz,n):0))
      if(g&&!altro&&g.hold<Infinity&&j*b.m>g.hold){
        const m=min(j,g.hold/b.m+g.m/b.m*abs(vn));b.spingi(px,pz,n,m)
        this.solidi.rompe?.(g,s,{x:px,y:t.y+.5,z:pz,nx:-nx,ny:0,nz:-nz,v:-vn,vx,vy:0,vz,j:m*b.m,dv:m,body:[0,.5,0],altri:true});return
      }
      b.spingi(px,pz,n,j)
      if(altro)altro.spingi(px,pz,n,-j*r)
      if(j>.7&&s)this.ammacca(b,altro,s,px,pz,nx,nz,j,altro?j*r:0,-vn)
    }
    const k=altro?.5:1;t.x+=nx*pen*k;t.z+=nz*pen*k
    if(altro){altro.spot.x-=nx*pen*.5;altro.spot.z-=nz*pen*.5;altro.sveglio=true;altro.fermo=0}
  }
  // Dents and splinters where two of them meet (crash-fx.js draws it like the blow of a rival).
  ammacca(b,altro,s,px,pz,nx,nz,dv,dvo,closing){
    const punto=(c,x,z,f)=>{const t=c.spot,S=sin(t.yaw),C=cos(t.yaw),u=x-t.x,v=z-t.z;return [[u*C+v*S,.55,-u*S+v*C],[f*(nx*C+nz*S),0,f*(-nx*S+nz*C)]]}
    const segna=(c,o,x)=>{
      const [point,normal]=punto(c,px,pz,c===b?-1:1);if(s.time-(c.colpita??-9)<.16)return;c.colpita=s.time
      c.lastImpact={point,normal,deltaV:x,speed:c.vel,closing,side:sign(normal[0])||1,traffic:!!o,what:o?'auto':'pietra',other:null,scrape:false,slipSpeed:0,normalImpulse:x*c.m,time:s.time}
      c.time=s.time;this.fx.rivals.push(c)
    }
    segna(b,altro,dv);if(altro&&dvo>.7)segna(altro,b,dvo)
    if(max(dv,dvo)>1.4){b.allarme=max(b.allarme,9);if(altro)altro.allarme=max(altro.allarme,7)}
  }
  // Once per frame: the drawn cars follow, lamps of the alarm, far ones go home.
  mostra(s,dt){
    for(const b of this.corpi){
      const car=this.cars?.get(b.spot)
      if(b.sveglio)b.posa(car)
      if(b.allarme>0){
        b.allarme=max(0,b.allarme-dt);const acceso=b.allarme>0&&b.allarme%.84>.42
        if(car?.params.acceso)car.params.acceso.value=acceso?1:0
        if(acceso&&!b.suona){const o=b.d-s.d,l=b.l-s.l;s.event?.('clacson',{near:clamp(1-hypot(o,l)/80,0,1),x:clamp(l*cos(s.yaw||0)-o*sin(s.yaw||0),-9,9)/10,pitch:.94+.12*((b.d*.37)%1)})}
        b.suona=acceso
      }
    }
    // pushed onto the road and left behind: nobody shall drive through it later
    for(let i=0;i<this.corpi.length;i++){const b=this.corpi[i];if(!b.sveglio&&abs(b.d-s.d)>260&&abs(b.l)<PAVE+2.4){this.casa(b);this.corpi.splice(i--,1)}}
  }
  casa(b){
    const t=b.spot,[x,y,z,yaw,pitch,roll,posa]=b.casa,car=this.cars?.get(t)
    t.x=x;t.y=y;t.z=z;t.yaw=yaw;t.pitch=pitch;t.roll=roll;if(t.posa)for(let i=0;i<16;i++)t.posa[i]=posa[i]
    b.repairs++;b.active=false;b.via=0;stazione(x,z,b.d,st);b.d=st.d;b.segui(this.solidi);b.q.corpo=null
    if(car){car.position.set(x,y,z);car.rotation.set(pitch,-yaw,roll,'YXZ');car.updateMatrixWorld(true);if(car.params.acceso)car.params.acceso.value=0}
  }
  rimetti(){for(const b of this.corpi)this.casa(b);this.corpi.length=0}
}

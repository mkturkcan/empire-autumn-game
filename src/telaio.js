// Telaio (chassis) • the car on four wheels. stepChassis() and suspension() in chassis.js come here for a car that carries s.fisica.
//
// The body has six degrees of freedom: ahead, aside and yaw on the road, heave, pitch and roll on its springs; each wheel has two more, up and round.
// What the tyres do to the road is the only thing that moves the car. The driver's helpers (hands on the wheel, ABS, traction and stability control)
// turn the steering and squeeze single brakes, they never push the body. The one exception is said so where it stands: the car cannot turn round on this road.
//
// Fixed steps of 1/480 s, no clock and no random number: the same keys give the same drive, every time and on every computer.
// Signs as in chassis.js: u ahead, v and all that is sideways to the right, yaw and steering positive to the right; pitch > 0 nose up, roll > 0 right side
// up, heave up. Wheels FL FR RL RR. The travel of a wheel is its height above the plane of the road under the car, as the picture wants it (wishbone.js).
import {lineup} from './motor.js'
import {sampleRide} from './ride.js'
import {stepAero,stepBrakes} from './thermals.js'
import {bank,clamp,curve,grade,heading,mix,smooth,tunnelShade,LENGTH,real} from './route.js'
import {raffica} from './raffica.js'
import {vetture} from './vetture.js'
import {E,inversa} from './gomme.js'
import {damp,drifting,setup} from './chassis.js'

const {abs,atan,atan2,cos,exp,hypot,max,min,sign,sin,sqrt,PI}=Math
const G=9.81,TURN=2*PI,RPM=30/PI,RATE=480,V0=2.6,AIR=.5*1.2,STOP=1.75
const four=()=>new Float64Array(4)

// ---- what follows from the tables, once per car
const pronte=[]
function macchina(s){
  const id=s.carId;if(pronte[id])return pronte[id]
  const cfg=setup[id],V=vetture[id],m=lineup[id].weight,{wb,front,height}=cfg,W=s.ride.wheels,x=abs(W[0].x),un=V.unsprung
  const load=[m*G*front/2,m*G*(1-front)/2],rest=load.map((n,i)=>n-un[i]*G),ms=m-2*(un[0]+un[1]),as=wb*rest[1]/(rest[0]+rest[1])
  const k=V.hz.map((f,i)=>(TURN*f)**2*rest[i]/G),rc=mix(V.rc[1],V.rc[0],front)
  const lean=m*G*(height-rc)/(V.lean*PI/180) // N m per radian of roll, springs and bars together
  const bar=[V.stiff,1-V.stiff].map((q,i)=>max(0,q*lean-2*k[i]*x*x)/(4*x*x)),crit=k.map((k,i)=>2*sqrt(k*rest[i]/G))
  const top=max(...V.torque.map(t=>t[1])),R=cfg.radius,share=[V.split/2,V.split/2,(1-V.split)/2,(1-V.split)/2]
  return pronte[id]={id,cfg,V,m,ms,x,R,load,rest,k,bar,top,share,a:wb*(1-front),b:wb*front,as,bs:wb-as,c0:as-abs(W[0].z),
    bump:crit.map(c=>c*V.damp[0]),reb:crit.map(c=>c*V.damp[1]),wheel:V.wheel,X:[W[0].x,W[1].x,W[2].x,W[3].x],Z:[W[0].z,W[1].z,W[2].z,W[3].z],
    ratio:cfg.gears.map(g=>cfg.redline/RPM*R/(g/3.6)),reverse:-cfg.redline/RPM*R/(48/3.6),relax:[.42,.36],under:1/G*(1/V.cs[0]-1/V.cs[1])}
}
const coppia=(t,rpm)=>{
  if(rpm<=t[0][0])return t[0][1]
  for(let i=1;i<t.length;i++)if(rpm<t[i][0]){const [a,p]=t[i-1],[b,q]=t[i];return p+(q-p)*(rpm-a)/(b-a)}
  const [r,q]=t[t.length-1];return max(0,q*(1-(rpm-r)/600))
}

// ---- what the wheels remember: speed, height, slip that has built up, warmth, brake pressure
function nuovo(s,M){
  const T={id:s.carId,at:s.time,u:s.vel,fresh:true,w:four().fill(s.vel/M.R),t:four(),tv:four(),N:four(),sa:four(),warm:four().fill(60),p:four().fill(1),
    road:four(),rise:four(),mu:four().fill(1),stiff:four().fill(1),shape:four().fill(1.45),fx:four(),fy:four(),slip:four(),use:four(),esc:four(),
    X:0,Y:0,Yf:0,Yr:0,ax:0,ay:0,boost:0,tc:1,cut:1,esp:0,grab:1,lock:0,ref:s.rot,analog:0,key:0,held:0}
  for(let i=0;i<4;i++)T.N[i]=M.load[i>>1]
  return T
}
const share=[.25,.25,.25,.25],c=four(),e=four(),J=four(),base=four(),inertia=four(),brakes=four(),Fx=four(),Fy=four(),sxs=four(),turning=four()

export function passo(s,input,h){
  const M=macchina(s),{cfg,V,m,ms,R,a,b,x,load}=M
  let T=s.telaio
  if(!T||T.id!==s.carId||s.time-T.at>.06||s.time<T.at)T=s.telaio=nuovo(s,M)
  else if(abs(s.vel-T.u)>.3)for(let i=0;i<4;i++)T.w[i]+=(s.vel-T.u)/R // a blow, or a start at speed: the wheels go along
  T.at=s.time
  const auto=s.autopilot,tour=s.assist==='tour',pilot=auto||tour,tune=s.tune
  const hand=s.wrecked?0:clamp(+input.hand||0,0,1),turn=s.wrecked?0:clamp(+input.turn||0,-1,1)
  const gas=s.wrecked?0:clamp(+input.throttle||0,0,1),stop=s.wrecked?.83:clamp(+input.brake||0,0,1)
  // A key is down or up, a foot is not: full pedal takes about 0.12 s.
  s.throttle=damp(s.throttle,gas,gas>s.throttle?17:28,h)
  s.hand=damp(s.hand,hand,hand>s.hand?13:8,h)
  s.brake=damp(s.brake,stop,stop>s.brake?20:26,h)
  const u0=s.vel,v0=s.sideVel,r0=s.rot,speed=abs(u0),dir=u0<-.01?-1:1,reverse=dir<0
  // A key is all or nothing, so time is the measure. It answers at once but gently, enough to keep a lane, and gets stronger the longer it is held: the whole
  // lock after 0.4 s in town, half a second on the open road. (tools/banco-guida.mjs novice: more at once, and a beginner swings from edge to edge.) Let go, the wheel comes back by itself. A stick, a slider, a tilted phone
  // (input.fine) or a robot already knows how far.
  if(!auto&&turn&&abs(turn)<1)T.analog=1
  else T.analog=max(0,T.analog-h*.5)
  const fine=auto||input.fine||T.analog>0
  if(fine){s.angle=damp(s.angle,turn,auto?19:24,h);T.key=turn;T.held=1}
  else{
    if(turn!==T.key){T.key=turn;T.held=0}else T.held+=h
    const fast=smooth(6,38,speed),level=min(1,mix(.3,.15,fast)+T.held*(mix(.6,.4,fast)*(tour?1:1.25)+3*T.held))
    s.angle=damp(s.angle,turn*level,turn===0?13.4:turn*s.angle<0?15:12,h)
  }

  // ---- the road under the car
  const slope=grade(s.d),incline=bank(s.d)-.00234*s.l,k=curve(s.d),rRoad=heading(s.d),cy=cos(s.yaw),sy=sin(s.yaw)
  const kv=(grade(s.d+2)-grade(s.d-2))*.25,warp=(bank(s.d+2)-bank(s.d-2))*.25
  const press=u0*u0*(kv-k*incline) // a dip and a banked bend press the car down, a crest lifts it
  s.normalG=damp(s.normalG,clamp(1+press/G,.3,1.8),8,h)
  s.lamps=tunnelShade(s.d)
  stepAero(s,h)
  const {N,w}=T,sum=N[0]+N[1]+N[2]+N[3]
  for(let i=0;i<4;i++)share[i]=sum>1?N[i]/sum:load[i>>1]/(m*G)
  const ride=sampleRide(s,cfg,h,speed,cy,sy,share[0]+share[1],G*s.normalG,share),W=ride.wheels
  const help=(pilot?1.12:1)*(1-.02*(s.storm||0))
  for(let i=0;i<4;i++){
    const q=W[i],heat=T.warm[i],high=q.relief-q.fold+.5*kv*q.z*q.z-warp*q.z*q.x-.00117*(2*s.l*q.x+q.x*q.x)
    if(T.fresh){T.road[i]=T.t[i]=high}
    T.rise[i]=(high-T.road[i])/h
    T.mu[i]=q.grip*help*(1-.06*smooth(35,0,heat)-.15*smooth(115,180,heat));T.stiff[i]=q.stiff*(.35+.65*q.pressure);T.shape[i]=q.shape
  }
  T.fresh=false

  // ---- pedals, gears, engine
  if(s.reverseHold>.39){if(s.throttle>.18||s.brake<.125||s.wrecked)s.reverseHold=0}
  else if(!s.wrecked&&s.brake>.47&&speed<.16&&s.throttle<.05&&s.hand<.1&&s.d>.04)s.reverseHold+=h
  else s.reverseHold=0
  s.shift=max(0,s.shift-h)
  s.foot=damp(s.foot,s.throttle,s.throttle>s.foot?1.1:.45,h)
  const coupled=s.setRatio(s.wrecked),back=s.gear<0,rev=cfg.redline,G1=back?M.reverse:M.ratio[s.gear-1]
  const pedal=s.wrecked?0:back?(s.reverseHold>.39?s.brake:0):s.throttle
  const brake=s.wrecked?.845:back?(s.reverseHold<.39?max(.22,s.throttle):0):s.brake
  s.brakeLight=s.wrecked?1:back?(s.throttle>.18?s.throttle:0):s.brake
  s.reverseLight=back&&!s.wrecked?1:0
  const idle=917+sin(8.7*s.time)*27+sin(14.5*s.time)*14+s.engineDamage*(sin(31.3*s.time)*65+sin(11.9*s.time)*42)
  const paddle=s.manual&&!auto&&!s.wrecked&&!back,rl=s.rpm/rev
  const opening=pedal*(1-(paddle?smooth(.968,1,max(rl,coupled/rev)):smooth(.965,1.012,rl)))
  s.driveLoad=damp(s.driveLoad,opening,opening>s.driveLoad?1/(.02+.35*cfg.delivery):24,h)
  const gap=s.shift>0?s.shift/s.shiftLength:0,hole=s.shift>0&&!s.downshift?smooth(1,.77,gap)*smooth(.03,.59,gap):0
  const over=s.over||0,draft=s.draft||0,top=s.car.speed+24*over+16*draft
  let full=coppia(V.torque,s.rpm)*(1+.4*over)*(tune?.power??1)*(1-.454*s.engineDamage)*(1-.83*hole)*smooth(top+2,top-5,s.kmh)
  if(V.turbo){const p=s.driveLoad*smooth(V.turbo[1]*.45,V.turbo[1],s.rpm);T.boost=damp(T.boost,p,p>T.boost?1/V.turbo[2]:5,h);full*=1-V.turbo[0]*(1-T.boost)}
  if(back)full*=.55*smooth(11.9,10.43,speed)
  const loss=1-V.loss,torque=s.driveLoad*full+m*.95*draft*s.throttle*smooth(17,42,speed)*R/(abs(G1)*loss)
  const drag=(V.drag[0]+(V.drag[1]-V.drag[0])*rl)*(1-s.driveLoad)
  let we=s.rpm/RPM

  // ---- what the driver wants: a yaw rate, made of the key and, as much as the assistance allows, of the bend ahead
  const capF=max(1,(T.mu[0]*N[0]+T.mu[1]*N[1])*V.mu[0]),capR=max(1,(T.mu[2]*N[2]+T.mu[3]*N[3])*V.mu[0]),grip=(capF+capR)/m
  const beta=atan2(v0,max(2.4,speed)),course=s.yaw+dir*beta
  const slideTo=drifting(s,turn,gas,stop,speed,beta,k,grip,tour,h),drift=reverse?0:s.drift
  const inputMax=min(speed*.887*cfg.lock/cfg.wb,grip*(pilot?1.06:1.12)/max(3,speed))*(1-.45*drift)
  const preview=curve(s.d+u0*(auto?.138:.103))
  const feed0=auto?1:s.racing?(tour?.281:.143):(tour?.889:.436),feed=mix(feed0,max(feed0,tour?.93:.8),drift)
  const straighten=clamp(speed*.53,.06,mix(pilot?3.92:2.89,5.2,drift))
  const aim=reverse?0:preview*u0*feed/max(.82,1-s.l*preview)-straighten*clamp(course,-.47,.47)
  const most=inputMax*(1.215+.5*drift),target=clamp((s.angle+s.alignment)*inputMax*dir+(1-.727*s.hand)*aim,-most,most)
  const groundX=-G*(slope*cy+incline*sy)*smooth(0,1.6,speed),groundY=G*(slope*sy-incline*cy)*smooth(.37,3.5,speed)

  // ---- hands on the wheel: the front tyres get the slip angle that makes the side force this needs, measured from where the front axle is going. So the
  // wheels turn into a slide by themselves, as the caster of a real car turns them, and never further than the tyre can use.
  const low=1-smooth(3,10,speed),muF=capF/max(1,N[0]+N[1]),stiffF=V.cs[0]*(T.stiff[0]*N[0]+T.stiff[1]*N[1])/max(1,N[0]+N[1])
  const angleOf=y=>inversa(y)*muF/stiffF,along=atan2(v0+a*r0,max(4.5,speed))
  const kin=atan(cfg.wb*target/max(.61,speed))*dir
  let want
  if(reverse)want=kin
  else{
    const firm=pilot?1:fine?.4:.55
    const need=((target*speed-(pilot?1:.6)*groundY)*cfg.front+(pilot?14:fine?6:12)*(target-r0)*cfg.inertia/a)*m/capF
    want=along+angleOf(clamp(need,-.985,.985))
    if(firm<1)want=mix(kin+target*speed*M.under+clamp((target-r0)*.098,-.104,.104),want,firm)
  }
  want=mix(want,s.angle*cfg.lock,low)
  // Sliding on purpose: the front wheels and the slip of the rear ones share the work, one holds the angle, the other the line.
  let spin=0
  if(drift>.05){
    const path=(u0*T.ay-v0*T.ax)/max(30,u0*u0+v0*v0),rate=clamp(path+(beta-slideTo)*(s.driftAge<.5?4.6:3.6),-1.9,1.9)
    const moment=clamp((rate-r0)*11,-7,7)*cfg.inertia,side=clamp(target*speed,-grip,grip)-groundY
    const front=clamp((b*side+moment)/cfg.wb*m/capF,-.97,.97)
    want=mix(want,mix(along+angleOf(front),s.angle*cfg.lock,low),smooth(.05,.6,drift))
    // The tail holds what is left. More than that and the wheels must spin faster, less and they are let go.
    spin=clamp(((a*side-moment)/cfg.wb*m)/capR,-1.2,1.2)
  }
  s.steerDemand=clamp((s.wrecked?0:want)+ride.rack,-cfg.lock,cfg.lock)

  // ---- stability control: one wheel is braked, that turns the car. In a skid the outer front one, when the nose runs wide the inner rear one.
  const sliding=drift>.05||s.hand>.25,esc=T.esc;esc[0]=esc[1]=esc[2]=esc[3]=0
  let calm=1
  if(!sliding&&!reverse&&speed>4.5&&!s.wrecked){
    // It compares with what this car does when all is well: the yaw rate wanted, as late as a car follows it, and a rear axle that still holds.
    T.ref=damp(T.ref,clamp(target,-grip/speed,grip/speed),7,h)
    const err=r0-T.ref,late=pilot?.13:.32,tail=atan2(b*r0-v0,max(4,speed)),hold=(pilot?1.9:3)*capR/max(1,N[2]+N[3])/(V.cs[1]*T.stiff[2])
    const out=max(0,abs(err)-late)*sign(err),slid=max(0,abs(tail)-hold)*sign(tail),skid=err*r0>0||slid!==0
    const M0=-(out*(pilot?7:5)+slid*(pilot?30:18))*cfg.inertia*m*smooth(4.5,9,speed),right=M0>0?1:0,i=(skid?0:2)+right
    if(abs(M0)>120){esc[i]=min(abs(M0)/x*R,.8*T.mu[i]*V.mu[1]*N[i]*R)*(skid?1:.5);calm=clamp(1-abs(M0)/(m*cfg.inertia*(pilot?3.4:6)),pilot?.2:.4,1)}
  }else T.ref=r0
  T.cut=damp(T.cut,calm,calm<T.cut?45:5,h)
  T.esp=damp(T.esp,min(1,(esc[0]+esc[1]+esc[2]+esc[3])/900),18,h)

  // ---- brakes: torque asked for at every wheel
  const force=brake*STOP*m*G*R/2,bias=mix(cfg.brakes+(tune?.brakes||0),share[0]+share[1],.5),block=s.hand*1.35*load[1]*R
  for(let i=0;i<4;i++)brakes[i]=force*(i<2?bias:1-bias)*(1-W[i].fade)
  const antilock=!s.wrecked,limitS=pilot?1.75:2.2,rack=1-exp(-28/RATE)
  const wind=real&&s.storm>0&&!s.pair?raffica(s,h,speed,cfg):s.wind=0
  const wings=AIR*u0*u0,upF=wings*V.lift[0],upR=wings*V.lift[1]+ride.wingDownN*-1,tailDown=ride.wingDownN*.67
  const air=wings*V.cda*(1-.44*draft)*(1-.2*over)+ride.wingDragN
  const scrub=m*(s.scrape*(.34+.076*speed+(.00083+.00126*s.grinding)*speed*speed)+s.bodyWear*(.271+.000546*speed*speed))
  const n=max(1,Math.ceil(h*RATE-1e-6)),dt=h/n,locks=[V.frontLock,V.rearLock],split=drift>0?mix(V.split,min(V.split,.12),drift):V.split
  turning[0]=turning[1]=split/2;turning[2]=turning[3]=(1-split)/2
  let u=u0,v=v0,r=r0,psi=0,gone=0,aside=0,X=T.X,Y=T.Y,Yf=T.Yf,Yr=T.Yr,absOn=0,tcs=0,heatF=0,heatR=0,leftF=0,leftR=0,turned0=0,turned2=0,ax=0,ay=0

  for(let j=0;j<n;j++){
    s.steer+=(s.steerDemand-s.steer)*rack
    const sd=sin(s.steer),cd=cos(s.steer)
    // ---- springs, dampers, bars, rubber stops; the links carry their share of dive and roll at once
    const {t,tv}=T,z=M.Z,xs=M.X
    for(let i=0;i<4;i++){c[i]=t[i]-(s.heave-s.pitch*z[i]+s.roll*xs[i]);e[i]=tv[i]-(s.heaveRate-s.pitchRate*z[i]+s.rollRate*xs[i])}
    let lift=0,nose=0,tilt=0
    for(let i=0;i<4;i++){
      const f=i>>1,q=c[i],v=e[i],mu=V.unsprung[f]
      let S=M.k[f]*q+M.bar[f]*(q-c[i^1])+(v>0?M.bump[f]*v/(1+1.2*v):M.reb[f]*v/(1-.8*v))
      if(q>V.stop)S+=1.2e7*(q-V.stop)**2
      else if(q<-.055)S+=1.6e5*(q+.055)
      S+=(i&1?-1:1)*(f?Yr:Yf)*V.rc[f]/(2*x)+(f?V.anti[1]:-V.anti[0])*X*cfg.height/cfg.wb/2
      T.road[i]+=T.rise[i]*dt
      const squash=T.road[i]-t[i]
      N[i]=squash<-.04?0:max(0,load[f]+V.tyre*squash+420*(T.rise[i]-tv[i]))
      tv[i]+=dt*(N[i]-load[f]-S-mu*press)/mu
      t[i]+=dt*tv[i]
      lift+=S;nose+=f?-S*M.bs:S*M.as;tilt+=S*xs[i]
    }
    const up=(lift-ms*press-upF-upR)/ms*1,na=(nose+X*cfg.height+upF*M.as-upR*M.bs+tailDown)/(ms*V.pitch)
    s.heaveRate+=(up+na*M.c0)*dt;s.pitchRate+=na*dt;s.rollRate+=(tilt+Y*cfg.height)/(ms*V.roll)*dt
    s.heave+=s.heaveRate*dt;s.pitch+=s.pitchRate*dt;s.roll+=s.rollRate*dt

    // ---- tyres
    for(let i=0;i<4;i++){
      const f=i>>1,vx=u-r*xs[i],vy=v+r*(f?-b:a),vl=f?vx:vx*cd+vy*sd,vs=f?vy:vy*cd-vx*sd,av=abs(vl),V1=max(av,V0),n=N[i]
      const lag=(av/M.relax[f]+60*(1-smooth(3,9,av)))*dt
      T.sa[i]+=(-vs/V1-T.sa[i])*lag/(1+lag)
      if(n<1){Fx[i]=Fy[i]=J[i]=sxs[i]=0;T.slip[i]=0;T.use[i]=0;inertia[i]=M.wheel[f];base[i]=w[i];continue}
      const over=min(n/load[f],2.6)-1,mu=T.mu[i]*(1-V.fade*over),mx=mu*V.mu[1],my=mu*V.mu[0],st=T.stiff[i]*(1-.16*over),C=T.shape[i]
      // The body leans, the wheels with it, though less: that side of the tread works harder.
      const sx=V.ck[f]*st*(w[i]*R-vl)/(V1*mx),sy=(V.cs[f]*st*T.sa[i]-.35*s.roll)/my,q=hypot(sx,sy)
      if(q<1e-7){Fx[i]=Fy[i]=0;J[i]=V.ck[f]*st*n*R*R/V1}
      else{
        const B=q/C,g=B-E*(B-atan(B)),at=atan(g),F=sin(C*at),p=sx/q,o=sy/q,sec=F/q,tan=cos(C*at)*(1-E*B*B/(1+B*B))/(1+g*g)
        Fx[i]=mx*n*F*p;Fy[i]=my*n*F*o
        J[i]=V.ck[f]*st*n*R*R/V1*max(.1*sec,tan*p*p+sec*o*o)
        T.use[i]=F
      }
      sxs[i]=sx;T.slip[i]=q
      const I=inertia[i]=M.wheel[f]+dt*J[i]
      let B=brakes[i]
      if(B>0&&antilock&&av>1.4){
        // Antilock: the pressure stays near what the tyre can take, falls when the wheel begins to lock and climbs again. That is the chatter in the pedal.
        // The rear wheels get the pressure of the weaker one and keep some side force in hand: a car that brakes must not turn round.
        const most=(f?min(T.p[2],T.p[3]):T.p[i])*mx*n*R,room=f?1.55:2.05
        if(B>most){B=most;absOn++}
        T.p[i]=clamp(T.p[i]+dt*(q>room?-min(34,16*(q-room)+7):q<.6*room?8:3.2),.15,1.1)
      }else if(B<=0)T.p[i]=.96
      B+=esc[i]+(f?block:0)
      const free=w[i]-dt*Fx[i]*R/I,hold=dt*B/I
      base[i]=abs(free)<=hold?0:free-sign(free)*hold
      if(!f){heatF+=(B-0)*abs(w[i]);if(!i)leftF+=B*abs(w[i])}else{heatR+=(B-block)*abs(w[i]);if(i===2)leftR+=(B-block)*abs(w[i])}
    }

    // ---- traction control closes the throttle until the driven wheels keep to the slip allowed; what the side force needs comes first
    let worst=0
    for(let f=0;f<2;f++){
      if(!turning[2*f])continue
      let sum=0,bear=0
      for(let i=2*f;i<2*f+2;i++){
        const sy2=T.slip[i]**2-sxs[i]**2;let ok
        if(drift>.05&&f){const ask=clamp(spin*sign(T.sa[i]),.12,1.05),sy=sqrt(sy2);ok=clamp(sy/ask,1.6,7);ok=sqrt(max(1.2,ok*ok-sy2))} // sliding on purpose: as much wheelspin as leaves the tail the side force it should have
        else ok=sqrt(max(.36,limitS*limitS-sy2))
        sum+=max(0,sxs[i]*dir)/ok*N[i];bear+=N[i]
      }
      worst=max(worst,sum/max(1,bear))
    }
    T.tc=clamp(T.tc+dt*(worst>1?-T.tc*min(70,34*(worst-1)+5):5*(1.05-worst)),.02,1)
    tcs+=1-T.tc

    // ---- engine, clutch, differentials, all against the wheels at once: solved together, so a stiff tyre cannot make them ring
    let nu=0,inv=1/V.flywheel,sumB=0
    for(let i=0;i<4;i++){nu+=turning[i]*w[i];sumB+=turning[i]*base[i];inv+=G1*G1*loss*turning[i]*turning[i]/inertia[i]}
    nu*=G1*RPM
    const rpm=we*RPM;let cap=0
    if(!s.wrecked&&s.hand<.5){
      const grab=s.shift>0?(s.downshift?(gap>.4?0:.3):.1+.36*s.throttle*s.throttle):T.grab
      // Setting off, the clutch slips and takes what the revs allow, so the engine finds its own speed and cannot stall. It closes when both sides turn alike.
      const setting=s.shift<=0&&s.gear<2&&nu<V.launch&&rpm>nu+140
      T.lock+=((setting?0:1)-T.lock)*min(1,dt*(setting?60:14))
      cap=M.top*2.1*smooth(820,1450,nu)*T.lock*(1-.85*smooth(.35,.8,brake))
      if(pedal>.02)cap=max(cap,M.top*V.bite*clamp((rpm-1060)/(V.launch-1060),0,1)**2.4)
      cap*=grab
    }
    T.grab+=((s.shift>0?.12+.4*s.throttle:1)-T.grab)*min(1,dt*(s.shift>0?40:5+9*s.throttle))
    let Te=torque*min(T.tc,T.cut)-drag
    if(rpm<idle)Te+=min(260,(idle-rpm)*1.3)
    if(s.shift>0&&s.downshift&&gap>.3)we+=(clamp(nu,idle,rev)/RPM-we)*min(1,34*dt) // a blip of the throttle, and the lower gear fits
    let Tc=(we+dt*Te/V.flywheel-G1*sumB)/(dt*inv);Tc=clamp(Tc,-cap,cap)
    we=max(600/RPM,we+dt*(Te-Tc)/V.flywheel)
    for(let i=0;i<4;i++)turned[i]=base[i]+dt*Tc*G1*loss*turning[i]/inertia[i]
    const pass=abs(Tc*G1)
    for(let f=0;f<2;f++){ // left and right
      const l=2*f,r=l+1,[pre,bite]=locks[f];if(!pre)continue
      const most=dt*(pre+bite*pass*(f?1-split:split)),z=clamp((turned[l]-turned[r])/(1/inertia[l]+1/inertia[r]),-most,most);turned[l]-=z/inertia[l];turned[r]+=z/inertia[r]
    }
    if(V.centre[0]&&s.hand<.3){ // front and rear
      const most=dt*(V.centre[0]+V.centre[1]*pass)*(1-.8*drift),A=.25*(1/inertia[0]+1/inertia[1]),B=.25*(1/inertia[2]+1/inertia[3])
      const z=.5*clamp((turned[0]+turned[1]-turned[2]-turned[3])*.5/(A+B),-most,most)
      turned[0]-=z/inertia[0];turned[1]-=z/inertia[1];turned[2]+=z/inertia[2];turned[3]+=z/inertia[3]
    }

    // ---- all forces on the car
    X=0;Y=0;Yf=0;Yr=0;let mz=0
    const total=max(1,N[0]+N[1]+N[2]+N[3])
    for(let i=0;i<4;i++){
      const f=i>>1,mx=T.mu[i]*V.mu[1]*N[i]*1.02,fx=clamp(Fx[i]+J[i]/R*(turned[i]-w[i]),-mx,mx),fy=Fy[i],vl=u-r*xs[i]
      w[i]=turned[i]
      const roll=(.0125*(1+speed*speed*.00028)*N[i]+m*W[i].drag*N[i]/total)*clamp(vl*3,-1,1)
      const lx=(f?fx:fx*cd-fy*sd)-roll,ly=f?fy:fx*sd+fy*cd
      T.fx[i]=fx;T.fy[i]=fy
      X+=lx;Y+=ly;if(f)Yr+=ly;else Yf+=ly
      mz+=(f?-b:a)*ly-xs[i]*lx
    }
    ax=(X-sign(u)*min(1,speed)*(air+scrub))/m+groundX;ay=Y/m+groundY+wind
    // The exception: beyond 40 degrees something holds the car, the more the further. It cannot face backwards on this road; contact and game count on that.
    const face=s.yaw+psi,far=max(0,abs(face)-(auto?.35:.7))
    let ra=mz/(m*cfg.inertia)+wind*.9
    if(far>0&&speed>.2)ra-=sign(face)*(24*far+max(0,r*sign(face))*9*min(1,far*4))
    const r1=clamp(r+ra*dt,-3.15,3.15),half=.5*(r+r1)*dt,co=cos(half),si=sin(half),ahead=u+ax*dt,across=(v+ay*dt)*(far>0?1-min(.5,far*6)*dt*2:1)
    u=ahead*co+across*si;v=across*co-ahead*si;r=r1;psi+=half
    const cp=cos(psi),sp=sin(psi)
    gone+=(u*cp-v*sp)*dt;aside+=(u*sp+v*cp)*dt
    turned0+=(w[0]+w[1])*.5*dt;turned2+=(w[2]+w[3])*.5*dt
  }
  T.X=X;T.Y=Y;T.Yf=Yf;T.Yr=Yr;T.ax=ax;T.ay=ay

  // ---- the last metre: a clutch, a brake and rubber hold a car that a formula would let creep
  if(u0>=0&&s.gear>0&&u<0||u0<=0&&s.gear<0&&u>0)u=0
  if(speed<.137&&gas<.01&&s.reverseHold<=.39)u=0
  if((s.hand>.73||hand>.78)&&speed<.31)u=0
  if(s.wrecked&&speed<.171||s.d===0&&u<0)u=0
  if(speed<7){
    const slowR=u*Math.tan(s.steer)/cfg.wb,rest=abs(v-slowR*b)+.68*abs(r-slowR),still=(1-smooth(1.3,7,speed))*(1-smooth(.22,1.16,rest))*(1-exp(-h*24))
    r=mix(r,slowR,still);v=mix(v,slowR*b,still)
  }
  if(u===0&&abs(v0)<.07&&abs(r0)<.065)r=v=0
  if(u===0&&pedal<.05)for(let i=0;i<4;i++)w[i]=0
  if(s.wrecked)v*=exp(-.14*h)
  s.vel=T.u=clamp(u,min(-12.1,u0),max(u0,(s.car.speed+24*over+16*draft)/3.6))
  s.sideVel=clamp(v,-39,39);s.rot=r
  const cp=cos(psi),sp=sin(psi),forward=s.vel*cp-s.sideVel*sp,right=s.vel*sp+s.sideVel*cp
  s.lat=forward*sy+right*cy
  s.d=clamp(s.d+(gone*cy-aside*sy)/(1-s.l*k),0,LENGTH)
  s.l+=gone*sy+aside*cy
  if(s.d===0&&s.vel<0)s.vel=T.u=0
  s.yaw+=psi-(heading(s.d)-rRoad)
  s.ax=damp(s.ax,clamp((forward-u0)/h,-17,13),13,h)
  s.ay=damp(s.ay,clamp((right-v0)/h,-23,23),11,h)
  s.slide=damp(s.slide,-beta,14,h)
  // Springs end at their stops, whatever happens (contact.js, a landing).
  if(abs(s.pitch)>.075){s.pitch=sign(s.pitch)*.075;if(s.pitchRate*s.pitch>0)s.pitchRate=0}
  if(abs(s.roll)>.126){s.roll=sign(s.roll)*.126;if(s.rollRate*s.roll>0)s.rollRate=0}
  if(s.heave>.05||s.heave<-.055){s.heave=clamp(s.heave,-.055,.05);if(s.heaveRate*s.heave>0)s.heaveRate=0}

  // ---- what picture, sound, pad and the other modules read
  s.rpm=clamp(we*RPM,810,rev*1.01)
  s.frontWheel=(s.frontWheel+turned0*R/(R-.012))%TURN;s.rearWheel=(s.rearWheel+turned2)%TURN;s.wheel=s.rearWheel
  const nn=n*R,bf=heatF/n,br=heatR/n,wf=max(.5,abs(w[0]+w[1])*.5),wr=max(.5,abs(w[2]+w[3])*.5)
  stepBrakes(s,h,bf/wf/R/m,br/wr/R/m,wf*R,wr*R,dir*.5*(r0+s.rot),cos(s.steer),0,0,bf>1?leftF/n/bf:.5,br>1?leftR/n/br:.5)
  const all=max(1,N[0]+N[1]+N[2]+N[3]);let hard=0,spun=0
  for(let i=0;i<4;i++){
    const q=W[i],body=s.heave-s.pitch*M.Z[i]+s.roll*M.X[i]
    q.load=N[i]/all;q.travel=clamp(T.t[i]+q.fold,body-.075,body+.066)
    q.fx=T.fx[i]/m;q.fy=T.fy[i]/m;q.contactUse=T.use[i];q.capacity=T.mu[i]*V.mu[0]*N[i]/m
    const vs=v0+r0*(i<2?a:-b),work=abs(T.fx[i]*(w[i]*R-s.vel))+abs(T.fy[i]*vs)
    T.warm[i]+=h*(work*.00014-(T.warm[i]-ride.ambientC)*(.010+.0011*speed+.05*s.wetness*min(1,speed*.1)+.05*(s.snow||0)))
    hard=max(hard,T.slip[i]*min(1,N[i]/load[i>>1]*1.6));if(i>1||V.split)spun=max(spun,sxs[i]*dir)
  }
  const fwd=s.vel*cos(s.steer)+(s.sideVel+a*s.rot)*sin(s.steer)
  s.frontSlip=atan2(s.vel*sin(s.steer)-(s.sideVel+a*s.rot)*cos(s.steer),max(5.5,abs(fwd)))
  s.rearSlip=atan2(b*s.rot-s.sideVel,max(5.5,abs(s.vel)))
  s.rearPull=Yr/m
  s.abs=damp(s.abs,speed>3?min(1,absOn/n*.4):0,23,h)
  s.tcs=damp(s.tcs,brake<.1&&gas>.1&&s.hand<.5&&speed>.18?clamp(max(tcs/n*1.5,.7*T.esp),0,1):.6*T.esp,15,h)
  // A tyre sings before it lets go: from three quarters of its slip at the peak, all of it when it slides.
  s.slipRatio=max(smooth(1.45,4.2,hard),s.hand*smooth(2,18,speed),s.tcs*.24,s.abs*.27)
  s.slip=damp(s.slip,clamp(smooth(.3,3.5,speed+abs(v0))*(s.slipRatio+ride.shoulder*.09+s.scrape*.45),0,1),20,h)
}
const turned=four()

// What is left for suspension(): the springs have moved with the wheels in passo(), here are the camera and the tremor.
export function assetto(s,dt){
  const ride=s.ride
  s.camYaw=damp(s.camYaw,clamp(s.yaw-.39*s.slide,-.623,.623),7.52,dt)
  s.camRoll=damp(s.camRoll,clamp(s.ay*.00107,-.032,.032),5.41,dt)
  const hum=real?.006*smooth(22,62,abs(s.vel))*(.6*sin(s.d*1.9)+.4*sin(s.d*3.1+1.3)):0
  s.shake=s.damage*.064*sin(s.time*82.3)+s.scrape*.018*sin(s.time*62.9)+ride.vibration+hum
}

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
import {bank,clamp,curve,grade,heading,mix,smooth,tunnelShade,LENGTH,PAVE,real,SPAN} from './route.js'
import {raffica} from './raffica.js'
import {vetture} from './vetture.js'
import {E,PEAK,curva,inversa,presa} from './gomme.js'
import {damp,drifting,mezzo,setup} from './chassis.js'
import {bendAt,leanAt,lineAt} from './traiettoria.js'

const {abs,atan,atan2,cos,exp,hypot,max,min,sign,sin,sqrt,PI}=Math
const G=9.81,TURN=2*PI,RPM=30/PI,RATE=480,V0=2.6,AIR=.5*1.2,STOP=1.28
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
  // What the engine has for the rear wheels, m²/s³: divided by the speed the push they give the car.
  const kick=lineup[id].power*745.7*(1-V.loss)*(V.split>.9?0:min(1,(1-V.split)*1.7))/m
  return pronte[id]={id,cfg,V,m,ms,x,R,load,rest,k,bar,top,share,kick,a:wb*(1-front),b:wb*front,as,bs:wb-as,c0:as-abs(W[0].z),
    bump:crit.map(c=>c*V.damp[0]),reb:crit.map(c=>c*V.damp[1]),wheel:V.wheel,X:[W[0].x,W[1].x,W[2].x,W[3].x],Z:[W[0].z,W[1].z,W[2].z,W[3].z],
    ratio:cfg.gears.map(g=>cfg.redline/RPM*R/(g/3.6)),reverse:-cfg.redline/RPM*R/((cfg.motor?cfg.gears[0]:48)/3.6),relax:[.42,.36],
    pace:(cfg.idle??917)/917} // (a diesel idles at 650 rpm: whatever its clutch does happens that much lower down)
}
const molle=s=>{const q=abs(s);return q<.4?1:min(2.6,q/curva(q))} // how much softer a tyre is to the side while it brakes or pulls with this slip
const coppia=(t,rpm)=>{
  if(rpm<=t[0][0])return t[0][1]
  for(let i=1;i<t.length;i++)if(rpm<t[i][0]){const [a,p]=t[i-1],[b,q]=t[i];return p+(q-p)*(rpm-a)/(b-a)}
  const [r,q]=t[t.length-1];return max(0,q*(1-(rpm-r)/600))
}

// Does the car stay on the road from here if it slows down by a, m/s²? Its own way through the next bends: from where it is and where it is going, along the best
// line as well as the grip allows. What the tyres need to the side they do not have for the brakes. trust, 0 .. 1: somebody who drives with his eyes on the bend gets
// the whole grip and the whole width, for the others a third of a second passes first in which they steer no more than now, and there is something in hand.
function passa(s,v,course,most,a,trust){
  const V=vetture[s.carId],room=max(PAVE-mix(1.15,.75,trust)-.12*(mezzo[s.carId]-2.35),abs(s.l)+.12),hold=most*min((V.quiet??1)*1.02,mix(.8-.25*(s.snow||0)-.05*s.wetness*(1-(s.snow||0)),.97,trust)),blind=v*.35*(1-trust),wide=min(1,(room-.25)/min(2.6*SPAN,PAVE-1.42)) // (the best line is drawn for a car: a bus follows it as far out as it can)
  let l=s.l,p=clamp(course,-.6,.6),q=v*v,k=s.rot/max(3,v),d=s.d;const k0=k
  for(let x=0,far=min(230,q/(2*max(.8,a))+14+blind);x<far;){
    const u=sqrt(q),step=clamp(u*.13,1.6,6),L=max(5,u*.62),limit=hold/q,e=l-wide*lineAt(d),back=sign(e)*min(abs(e)/(1.9*L),sqrt(.8*limit*abs(e))) // (back to the line no faster than it can be caught there)
    const road=curve(d+step*.5),best=road+wide*(bendAt(d+step*.5)-road),to=x<blind?(k0*road>0?sign(road)*min(abs(k0),abs(road)):0):clamp(best-1.9*(p-wide*leanAt(d)+back)/L,-limit,limit)
    k+=(to-k)*(1-exp(-step/(u*.16)));p+=(k-road)*step;l+=p*step;d+=step;x+=step
    if(abs(l)>room)return false
    const side=k*q;q=max(20,q-2*min(a,.95*sqrt(max(0,most*most-side*side)))*step)
  }
  return true
}
// The least braking that still gets it round, as a share of the grip: 0 .. 1.
function serve(s,v,course,most,trust){
  if(passa(s,v,course,most,0,trust))return 0
  let low=0,high=1;for(let i=0;i<4;i++){const a=(low+high)/2;if(passa(s,v,course,most,a*most,trust))high=a;else low=a}
  return high
}

// The car ahead: how hard he must brake, as a share of the grip, not to run into it, and what it brakes itself counts too. 0 while he sits in its wake or is on his
// way past.
function davanti(s,v,course,most){
  let need=0
  for(const t of s.nearby||[]){
    const gap=t.d-s.d-setup[s.carId].nose-(setup[t.variant??t.id]?.tail??2.3);if(gap>70)break
    if(gap<-3||(t.sign??1)<0||t.active===false)continue
    const close=v-(t.wrecked?0:t.speed||0),slows=clamp(-(t.ax||0),0,12);if(close<1||close<4&&slows<4)continue
    const soon=min(max(0,gap)/max(4,close),1.1),aside=abs((t.l||0)+(t.lat||0)*soon-s.l-Math.sin(course)*v*soon);if(aside>1.75)continue
    need=max(need,(.8*slows+close*close/(2*max(.8,gap)))/most)
  }
  return min(1.2,need)
}

// ---- what the wheels remember: speed, height, slip that has built up, warmth, brake pressure
function nuovo(s,M){
  const T={id:s.carId,at:s.time,u:s.vel,fresh:true,w:four().fill(s.vel/M.R),t:four(),tv:four(),N:four(),sa:four(),warm:four().fill(60),p:four().fill(1),
    road:four(),rise:four(),mu:four().fill(1),stiff:four().fill(1),shape:four().fill(1.45),fx:four(),fy:four(),slip:four(),sx:four(),esc:four(),
    X:0,Y:0,Yf:0,Yr:0,ax:0,ay:0,boost:0,tc:1,cut:1,esp:0,grab:1,lock:0,ref:s.rot,goal:s.rot,look:0,loose:1,mf:M.V.mu[0],mr:M.V.mu[0],analog:0,key:0,held:0,wait:0,need:0,aid:0,front:0,trust:s.racing||s.competing?.6:.2,slow:s.rot,side:0,across:0,lane:0,away:0,wish:0,hinder:0,water:0,waterV:0,slips:0,wild:0}
  for(let i=0;i<4;i++)T.N[i]=M.load[i>>1]
  return T
}
const share=[.25,.25,.25,.25],c=four(),e=four(),J=four(),base=four(),inertia=four(),brakes=four(),Fx=four(),Fy=four(),sxs=four(),turning=four(),mxs=four(),mys=four(),quick=four()

export function passo(s,input,h){
  const M=macchina(s),{cfg,V,m,ms,R,a,b,x,load}=M
  let T=s.telaio
  if(!T||T.id!==s.carId||s.time-T.at>.06||s.time<T.at)T=s.telaio=nuovo(s,M)
  else if(abs(s.vel-T.u)>.3)for(let i=0;i<4;i++)T.w[i]+=(s.vel-T.u)/R // a blow, or a start at speed: the wheels go along
  T.at=s.time
  // Three steps of help: Tour (and cruise control) never lets go, Sport lets the car move and catches it at about 6 degrees, 'off' leaves only the antilock brakes.
  const auto=s.autopilot,tour=s.assist==='tour',pilot=auto||tour,bare=!auto&&s.assist==='off',tune=s.tune
  const hand=s.wrecked?0:clamp(+input.hand||0,0,1),turn=s.wrecked?0:clamp(+input.turn||0,-1,1)
  const gas=s.wrecked?0:clamp(+input.throttle||0,0,1),stop=s.wrecked?.83:clamp(+input.brake||0,0,1)
  // A key is down or up, a foot is not: full pedal takes about 0.12 s.
  s.throttle=damp(s.throttle,gas,gas>s.throttle?17:28,h)
  s.hand=damp(s.hand,hand,hand>s.hand?13:8,h)
  s.brake=damp(s.brake,stop,stop>s.brake?V.brake?.[1]??20:26,h)
  const u0=s.vel,v0=s.sideVel,r0=s.rot,speed=abs(u0),dir=u0<-.01?-1:1,reverse=dir<0
  // A key is all or nothing, so time is the measure. It answers at once but gently, enough to keep a lane, and gets stronger the longer it is held: the whole
  // lock after 0.4 s in town, half a second on the open road, in Sport 0.6 and 0.8 s, because there it asks for more. (tools/banco-guida.mjs novice: more at once,
  // and a beginner swings from edge to edge.) Let go, the wheel comes back by itself. A stick, a slider, a tilted phone (input.fine) or a robot already knows how far.
  if(!auto&&turn&&abs(turn)<1)T.analog=1
  else T.analog=max(0,T.analog-h*.5)
  const fine=auto||input.fine||T.analog>0,quiet=mix(1,V.quiet??1,tour||auto?1:.5),swift=quiet*(V.hand??1),raw=auto?0:(V.raw||0)*(tour?.6:1)*(1-(s.snow||0))
  if(fine){s.angle=damp(s.angle,turn,auto?19:24,h);T.key=turn;T.held=1}
  else{
    if(turn!==T.key){T.key=turn;T.held=0}else T.held+=h
    const fast=smooth(6,38,speed),level=min(1,mix(.7,.5,fast)*mix(.5,1,smooth(4,11,speed))+swift*T.held) // (at walking pace a tap must not be half a turn of the wheel)
    s.angle=damp(s.angle,turn*level*(1-(1-min(1,swift))*(1-min(1,T.held*2))),turn===0?16:30*swift,h)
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
  // Cars with rear drive wear studs behind in winter, as people in the Catskills do: enough for every hill of these roads.
  const studs=V.split?1:1+(s.snow||0)*(1-s.lamps)*.24*(1-smooth(12,24,speed))
  for(let i=0;i<4;i++){
    const q=W[i],heat=T.warm[i],high=q.relief-q.fold+.5*kv*q.z*q.z-warp*q.z*q.x-.00117*(2*s.l*q.x+q.x*q.x)
    if(T.fresh){T.road[i]=T.t[i]=high}
    T.rise[i]=(high-T.road[i])/h
    T.mu[i]=q.grip*help*(i<2?1:V.tail*studs*mix(1,T.loose,s.drift)*(1-.07*(tune?.drift||0)))*(1-.06*smooth(35,0,heat)-.15*smooth(115,180,heat));T.stiff[i]=q.stiff*(.35+.65*q.pressure);T.shape[i]=q.shape
  }
  T.fresh=false

  // ---- pedals, gears, engine
  if(s.reverseHold>.39){if(s.throttle>.18||s.brake<.125||s.wrecked)s.reverseHold=0}
  else if(!s.wrecked&&s.brake>.47&&speed<.16&&s.throttle<.05&&s.hand<.1&&s.d>.04)s.reverseHold+=h
  else s.reverseHold=0
  s.shift=max(0,s.shift-h)
  s.foot=damp(s.foot,s.throttle,s.throttle>s.foot?1.1:.45,h)
  const coupled=s.setRatio(s.wrecked),back=s.gear<0,rev=cfg.redline,G1=back?M.reverse:M.ratio[s.gear-1]
  // Tour sees the next bend. Whoever keeps his foot down too long is slowed by the car itself, as cars of today do it: first the engine lets go, then it brakes,
  // just enough to get round. It looks at the way of the car itself, not only at the bend, and whoever brakes for himself is let go much further, up to the last moment.
  if(tour&&!auto&&!back&&!s.wrecked&&s.hand<.1&&s.drift<.2&&speed>7&&abs(s.yaw)<1){
    if(--T.wait<0){T.wait=5;T.need=serve(s,speed,s.yaw+atan2(v0,speed),presa(s),T.trust);T.front=davanti(s,speed,s.yaw+atan2(v0,speed),presa(s))}
    const late=mix(.36,.8,T.trust)
    // (what the bend takes to the side comes first: brakes that take it all send the car straight on)
    const side=min(.93,max(abs(s.rot),abs(curve(s.d))*speed)*speed/presa(s)),room=max(.3,sqrt(1-side*side))
    const close=mix(.55,.95,T.trust),ram=T.front>close||T.aid>.03&&T.front>close*.5?T.front+.06:0,ask=max(T.need>late||T.aid>.03&&T.need>late*.45?T.need+.04:0,ram)
    T.aid=damp(T.aid,min(ask,.95*room),ask>T.aid?14:5,h)
    // Who brakes for himself in time is trusted with more, who leaves it to the car with less.
    T.trust=clamp(T.trust+h*(s.brake>.1&&T.need>.03&&T.need<late+.1?1.4:s.throttle<.1&&T.need>.03&&T.need<late?.2:T.aid>.05&&s.brake<.1&&s.throttle>.5?-.5:-.006),0,1)
  }else T.need=T.aid=T.front=0
  const lifted=1-smooth(mix(.12,.6,T.trust),mix(.3,.8,T.trust),T.need),free=1-smooth(mix(.35,.8,T.trust),mix(.55,.95,T.trust),T.front)
  const pedal=s.wrecked?0:back?(s.reverseHold>.39?s.brake:0):s.throttle*min(lifted,free)
  const brake=s.wrecked?.845:back?(s.reverseHold<.39?max(.22,s.throttle):0):max(s.brake,T.aid/STOP)
  s.brakeLight=s.wrecked?1:back?(s.throttle>.18?s.throttle:0):max(s.brake,min(1,T.aid*2),T.side||cfg.motor&&s.throttle<.05&&s.ax<-1.2?1:0) // (motors that slow the car down light the lamps too, as the law wants it)
  s.reverseLight=back&&!s.wrecked?1:0
  const {pace}=M,electric=!!cfg.motor,idle=electric?0:pace*(917+sin(8.7*s.time)*27+sin(14.5*s.time)*14+s.engineDamage*(sin(31.3*s.time)*65+sin(11.9*s.time)*42))
  const paddle=s.manual&&!auto&&!s.wrecked&&!back,rl=s.rpm/rev
  const opening=pedal*(1-(paddle?smooth(.968,1,max(rl,coupled/rev)):smooth(.965,1.012,rl)))
  s.driveLoad=damp(s.driveLoad,opening,opening>s.driveLoad?1/(.02+.35*cfg.delivery):24,h)
  const gap=s.shift>0?s.shift/s.shiftLength:0,hole=s.shift>0&&!s.downshift?smooth(1,.77,gap)*smooth(.03,.59,gap):0
  const over=s.over||0,draft=s.draft||0,top=s.car.speed+24*over+16*draft
  let full=coppia(V.torque,s.rpm)*(1+.4*over)*(tune?.power??1)*(1-.454*s.engineDamage)*(1-.83*hole)*smooth(top+2,top-5,s.kmh)
  if(V.turbo){const p=s.driveLoad*smooth(V.turbo[1]*.45,V.turbo[1],s.rpm);T.boost=damp(T.boost,p,p>T.boost?1/V.turbo[2]:5,h);if(!back)full*=1-V.turbo[0]*(1-T.boost)}
  if(back)full*=.4*smooth(11.9,10.43,speed)
  const loss=1-V.loss,torque=s.driveLoad*full+m*.95*draft*s.throttle*smooth(17,42,speed)*R/(abs(G1)*loss)
  const drag=(V.drag[0]+(V.drag[1]-V.drag[0])*rl)*(1-s.driveLoad)
  let we=s.rpm/RPM

  // ---- what the driver wants: a yaw rate, made of the key and, as much as the assistance allows, of the bend ahead
  const capF=max(1,(T.mu[0]*N[0]+T.mu[1]*N[1])*V.mu[0]),capR=max(1,(T.mu[2]*N[2]+T.mu[3]*N[3])*V.mu[0]),grip=(capF+capR)/m
  const beta=atan2(v0,max(2.4,speed)),course=s.yaw+dir*beta
  const slideTo=drifting(s,turn,gas,stop,speed,beta,k,grip,tour,h,M.kick/(max(4,speed)*grip)),drift=reverse?0:s.drift
  const inputMax=min(speed*.887*cfg.lock/cfg.wb,grip*quiet*(pilot?.92:fine?1:.94)/max(3,speed))*(1-.45*drift)
  const preview=curve(s.d+u0*(auto?.138:.103))
  // How much of the bend ahead the car follows by itself. Keys need more of it than a stick or a wheel; races leave the driving to the driver.
  const feed0=auto?1:s.racing?(tour?.281:.143):(tour?.889:fine?.436:.72),feed=max(mix(feed0,max(feed0,tour?.93:1),drift),s.racing?0:.88*s.brake) // (whoever brakes hard holds on to his lane)
  const straighten=clamp(speed*.53,.06,mix(pilot?3.92:fine?2.89:3.1,5.2,drift))
  const aim=reverse||bare?0:preview*u0*feed/max(.82,1-s.l*preview)-straighten*clamp(course,-.47,.47)
  // The garage: brakes set to the rear bring the nose round while they work, a loose tail does so always.
  const eager=1+.3*(min(1,s.brake*1.5)*clamp((tune?.brakes||0)*-12.5,-1,1)+(tune?.drift||0))*smooth(7,16,speed)
  const most=inputMax*(1.215+.5*drift)*eager,target=clamp((s.angle+s.alignment)*inputMax*eager*dir+(1-.727*s.hand)*aim,-most,most)
  const groundX=-G*(slope*cy+incline*sy)*smooth(0,1.6,speed),groundY=G*(slope*sy-incline*cy)*smooth(.37,3.5,speed)

  // ---- hands on the wheel: the angle this turn needs once the car has settled in it, the geometry and what the front tyres slip more than the rear ones. It is
  // reckoned with the axles as they stand at rest and with the road of the last half second. What braking or lifting off does to the balance, and how the car
  // swings a little past and back, the driver finds out from the car. (Hands that follow the yaw rate at once took all of that away, and it felt like a slot car.)
  const low=1-smooth(3,10,speed),nf=max(1,N[0]+N[1]),nr=max(1,N[2]+N[3]),muF=capF/nf,stiffF=V.cs[0]*max(.1,(T.stiff[0]*N[0]+T.stiff[1]*N[1])/nf),stiffR=V.cs[1]*max(.1,(T.stiff[2]*N[2]+T.stiff[3]*N[3])/nr) // (never 0: over a crest both wheels of an axle may hang in the air)
  const angleOf=y=>inversa(y)*muF/stiffF,along=atan2(v0+a*r0,max(4.5,speed))
  let want=atan(cfg.wb*target/max(.61,speed))*dir
  T.slow=damp(T.slow,target,30,h);T.mf=damp(T.mf,capF/nf,4,h);T.mr=damp(T.mr,capR/nr,4,h);T.goal=pilot?damp(T.goal,target,10,h):target;T.look=damp(T.look,T.goal-r0,pilot?14:8,h)
  if(!reverse){
    const side=target*speed-(pilot?1:.6)*groundY,zone=(pilot?.2:1.9)/max(9,speed),best=PEAK*.95*muF/stiffF
    // A tyre that brakes hard has only half its bite left to the side. Whoever keeps his lane while braking steers more for it and looks closer.
    const lessF=bare?1:molle((T.sx[0]+T.sx[1])*.5),pull=(T.sx[2]+T.sx[3])*.5,lessR=bare?1:pull<0?molle(pull):mix(1,molle(pull),.4) // (under power hardly anything is taken back: the nose bites, the tail steps out a few degrees and is caught)
    // Locked differentials pull the nose out of a bend, on snow by a fifth of what it can hold. The hands turn in more for it.
    T.hinder=damp(T.hinder,max(0,(T.fx[1]-T.fx[0]+T.fx[3]-T.fx[2])*x*sign(target)),6,h)
    const pushed=bare?0:sign(target)*min(.25,T.hinder/(cfg.wb*capF))
    want+=inversa(clamp(side/(G*T.mf)+pushed,-.985,.985))*T.mf/V.cs[0]*lessF-inversa(clamp(side/(G*T.mr),-.97,.97))*T.mr/V.cs[1]*lessR
    // A driver sees late that the car turns more or less than he wants, and leaves small things alone. Tour looks closer and compares with what the car can do, so
    // it takes away what the car swings past (at 100 mph a third, now a sixth) and adds nothing of its own. Without help nobody corrects.
    const bite=stiffF*max(nf,.12*m*G) // (nothing to divide by in the air: without a floor here the whole drive was lost, every number of it)
    if(!bare){const z=zone*(1-.8*brake);want+=(T.look-clamp(T.look,-z,z))*(pilot?12:mix(3,6,brake))*lessF*cfg.inertia*m/a/bite}
    // On Sport the car may turn further than the key asks for, but on the open road never much: what goes beyond 1.4 times that, the hands take back at once. (A driver
    // sees it a fifth of a second late and answers with a key, and so the quick cars went from side to side, the Goshawk a hundred times in ten kilometres.)
    if(!pilot&&!bare){const far=max(abs(target)*1.4,.15);T.wild=damp(T.wild,target*r0>=0||abs(target)<.05?sign(r0)*max(0,abs(r0)-far):0,40,h);want-=T.wild*20*smooth(22,30,speed)*lessF*cfg.inertia*m/a/bite}
    const push=target-T.slow,lack=max(0,(target-r0*1.05)*sign(push))*2
    want+=sign(push)*min(abs(push),lack)*24*(abs(target)<abs(T.slow)?.6:1)*cfg.inertia*m/a/bite // (it ends as the car comes round, or the nose swings a third past what it then keeps)
    // (A new turn needs a push: the front axle has to swing the whole length of the car round before it bends the path)
    want=clamp(want,along-best,along+best) // never further than the tyre can use, seen from where the front axle is going: in a slide the wheels turn into it by themselves
  }
  want=mix(want,s.angle*cfg.lock+(auto?atan(cfg.wb*preview/max(.5,1-s.l*preview)):0),low) // (cruise control knows the bend at walking pace too)
  // Sliding on purpose: the front wheels and the slip of the rear ones share the work, one holds the angle, the other the line.
  let spin=0,ease=0
  // The quarter turn: hand brake, key, foot off the gas, and no bend that way (there it is a slide, as before). Once begun it is brought to its end: front wheels turned in,
  // rear ones locked, to rest across the road. Gas or the other key end it. (By the tyres alone a second of it gave 20 degrees more or less, and at 90 this road ends.)
  // farL, nearL: how far to the side its middle may be so that neither nose nor tail reaches the rail (a bus does not fit at all), T.lane holds it there from the first moment.
  const key=!auto&&s.slides&&abs(turn)>.5?sign(turn):0,verso=T.side||T.away*sign(s.yaw)||key,farL=PAVE-.1-(verso>0?cfg.nose:cfg.tail),nearL=(verso>0?cfg.tail:cfg.nose)-PAVE+.1
  const wish=key&&farL>nearL&&s.hand>.5&&gas<.3&&speed>4&&speed<27&&k*key<.008&&!reverse&&!s.wrecked;T.wish=wish?T.wish+h:0
  // Off again: gas, no key or the one back to the road.
  if(!T.away&&T.across&&!T.side&&gas>.2&&speed<5&&turn*s.yaw<.05&&s.gear>0)T.away=1
  else if(T.away&&(abs(s.yaw)<.1||gas<.05||turn*s.yaw>.3||speed>12||s.wrecked||s.volo))T.away=T.across=0
  T.lane=damp(T.lane,wish||T.side||T.away?1:0,wish||T.side||T.away?16:6,h)
  if(!T.side&&wish&&T.wish>min(.36,(speed-2)*.035))T.side=key // (wish: below 2 m/s that limit is negative, and any steering key would have locked the rear wheels when driving off)
  else if(T.side&&(gas>.3||turn*T.side<-.3||hypot(u0,v0)<.8||s.wrecked||s.volo))T.side=0
  T.across=T.side?damp(T.across,T.side,10,h):T.away?T.across:gas>.3&&abs(s.yaw)<.72||abs(T.across)<.02?0:T.across-sign(T.across)*h*min(abs(T.across)*8,speed>.3?1.2:0)
  if(T.side)want=mix(want,T.side*cfg.lock,abs(T.across))
  if(drift>.05){
    const closing=1-smooth(.02,.12,slideTo*sign(beta)),path=mix((u0*T.ay-v0*T.ax)/max(30,u0*u0+v0*v0),target,closing),rate=path+clamp((beta-slideTo)*2.2,-.9,.9) // (quicker, 3 and 1.2, and the opposite lock that stops the swing threw the car out of its bend for a quarter of a second)
    const moment=clamp((rate-r0)*9,-7,7)*cfg.inertia,inward=sign(abs(beta)>.04?-beta:-slideTo||-beta)||1
    // The rear axle gives what it gives, the front one turns the car against it: that is the opposite lock.
    const front=clamp((b*T.Yr/m+moment)/a*m/capF,-.97,.97)
    ease=smooth(.1,.6,(r0-rate)*sign(-slideTo||r0)) // (the hand brake lets go as soon as the car comes round fast enough)
    const opposite=along+angleOf(front);if(!T.side)want=mix(want,mix(opposite,s.angle*cfg.lock,low),smooth(.05,.6,drift));else ease=0
    // The tail holds what is left. More than that and the wheels must spin faster, less and they are let go.
    // Sliding, an axle pulls with all it has, only the direction is free: sideways it bends the path, ahead (and the car points into the bend) it does that less and keeps the
    // speed. So: the share y of the rear axle's force that has to go sideways, for the bend the car should follow, C = A y + B sqrt(F² - y²).
    const C=clamp(target*hypot(u0,v0),-grip,grip)*m*inward-groundY*m*inward,A=cfg.wb/a*cos(beta),B=abs(sin(beta)),F=.82*capR,AB=A*A+B*B
    let y=(A*C-B*sqrt(max(0,AB*F*F-C*C)))/AB
    // A bend too fast or too wide for a slide would throw the car to the inside: so in this mode the tail gets no more grip than the bend needs, half of it at least.
    const full=F/T.loose
    T.loose=damp(T.loose,clamp(C/((.85*A+.527*B)*full),.5,1),6,h)
    if(abs(opposite)>cfg.lock)y=max(y,(a*T.Yf-moment*m)*inward/b) // (the wheels are at their stop: then only the tail itself can hold the angle)
    spin=clamp(y/capR,-1.2,1.2)*inward
  }else T.loose=1
  // A front wheel bent by a blow stands askew: the car pulls to that side, a little, until it is whole again. (What a long scrape wears off a tyre does not count.)
  const hurt=s.tyreDamage,askew=hurt?.006*(max(0,(hurt[1]||0)-.12)-max(0,(hurt[0]||0)-.12))*smooth(2,9,speed):0
  s.steerDemand=clamp((s.wrecked?0:want)+ride.rack+askew,-cfg.lock,cfg.lock)

  // ---- stability control: one wheel is braked, that turns the car. In a skid the outer front one, when the nose runs wide the inner rear one.
  const sliding=drift>.05||s.hand>.25||T.across!==0,esc=T.esc;esc[0]=esc[1]=esc[2]=esc[3]=0
  let calm=1
  if(!bare&&!sliding&&!reverse&&speed>4.5&&!s.wrecked){
    // It compares with what this car does when all is well: the yaw rate wanted, as late as a car follows it, and a rear axle that still holds.
    T.ref=damp(T.ref,clamp(target,-grip/speed,grip/speed),7*quiet,h)
    const err=r0-T.ref,late=(pilot?.13:.26)*(1+.8*max(0,tune?.drift||0)+raw),tail=atan2(b*r0-v0,max(4,speed)),hold=(pilot?1.5:2.1)*(1+.8*raw)*capR/nr/stiffR
    const out=max(0,abs(err)-late)*sign(err),slid=max(0,abs(tail)-hold)*sign(tail),skid=err*r0>0||slid!==0
    const M0=-(out*(pilot?7:5)+slid*(pilot?30:18))*cfg.inertia*m*smooth(4.5,9,speed),right=M0>0?1:0,i=(skid?0:2)+right
    if(abs(M0)>120){esc[i]=min(abs(M0)/x*R,.8*T.mu[i]*V.mu[1]*N[i]*R)*(skid?1:.5);calm=clamp(1-abs(M0)/(m*cfg.inertia*(pilot?3.4:6)),pilot?.2:.4,1)}
  }else T.ref=r0
  T.cut=damp(T.cut,calm,calm<T.cut?45:5,h)
  T.esp=damp(T.esp,min(1,(esc[0]+esc[1]+esc[2]+esc[3])/900),18,h)

  // ---- brakes: torque asked for at every wheel
  const force=brake*min(STOP*V.mu[1],V.brake?.[0]??9)*m*G*R/2,bias=mix(cfg.brakes,share[0]+share[1],.5)+(tune?.brakes||0)*min(1,s.brake/max(1e-6,brake)), // (the garage sets the pedal, not what the help does by itself)
   block=max(s.hand,T.side?abs(T.across):0)*1.35*load[1]*R*(1-ease)
  for(let i=0;i<4;i++)brakes[i]=force*(i<2?bias:1-bias)*(1-W[i].fade)
  const antilock=!s.wrecked,limitS=(pilot?1.75:2.2)+1.5*raw,rack=1-exp(-40/RATE)
  const wind=real&&s.storm>0&&!s.pair?raffica(s,h,speed,cfg):s.wind=0
  const wings=AIR*u0*u0,upF=wings*V.lift[0],upR=wings*V.lift[1]-ride.wingDownN,tailDown=ride.wingDownN*.67
  const air=wings*V.cda*(1-.44*draft)*(1-.2*over)+ride.wingDragN
  const scrub=m*(s.scrape*(.34+.076*speed+(.00083+.00126*s.grinding)*speed*speed)+s.bodyWear*(.271+.000546*speed*speed))
  // Water in a tank runs to the outside, late, and back again when the bend is over.
  if(V.slosh){T.waterV+=h*(T.ay-11.9*T.water-.8*T.waterV);T.water+=h*T.waterV}
  const swash=V.slosh?m*V.slosh*G*T.water:0
  const n=max(1,Math.ceil(h*RATE-1e-6)),dt=h/n,locks=[V.frontLock,V.rearLock],eds=bare?0:420*(1-smooth(6,14,speed))*min(1,cfg.radius/.35),split=drift>0&&V.split<.9?mix(V.split,min(V.split,.12),drift):V.split
  turning[0]=turning[1]=split/2;turning[2]=turning[3]=(1-split)/2
  // What the driven tyres can still take lengthwise. A good foot on the clutch and a traction control that thinks ahead stay just below it, or the wheels spin up, the
  // engine sags and it all starts again. Without help nobody measures that, and sliding on purpose wants the wheels to spin.
  // What a key or a stick asks for to the side is kept free on the driven tyres before they have to give it: without that a car with rear drive goes straight on under full
  // power, whatever the key says (the beginner in Sport, 18 runs on ny218: 76 s over the line and 11 contacts, now 0.2 s and none).
  const turnIn=auto||drift>.05?0:min(.97,.8*abs(target)*speed/max(1,grip))*(1-.45*raw)
  const few=mix(.7,.02,smooth(3,10,speed))
  // Front wheels that a key turns farther than they can use slide sideways, and there is no pull left to look after: with the side force first, a Kestrel climbed Whiteface on
  // snow in first gear at 14 mph for minutes, as long as its driver sawed at the wheel. Below 20 mph such a wheel may pull with half of what it holds; the car hardly turns less for it.
  const tug=1-smooth(8,11,speed)
  let reach=0;for(let i=V.split?0:2;i<4;i++){const g=T.mu[i]*V.mu[1]*N[i];reach+=sqrt(max((i<2?.04+.22*tug:.04)*g*g,g*g-max(abs(T.fy[i]),turnIn*g)**2))}
  reach=bare||drift>.05?1e6:reach*R/(abs(G1)*loss)*(pilot?.95:.98)*(1+.3*raw)
  // An electric car slows down with its motors as soon as the pedal is let go, as hard as its driven tyres can take it.
  const hold=electric?s.hand>.5?0:(1-s.driveLoad)*min(m*cfg.regen*smooth(0,7,speed)*R/(abs(G1)*loss),reach*.6):drag
  const engineMost=reach*(1+(V.flywheel*G1*G1*loss+2*(M.wheel[0]+M.wheel[1]))/(m*R*R)) // (it turns up itself and the wheels as well)
  const asks=!auto&&pedal>.2&&speed<2.5&&s.gear>0&&turn*s.yaw<0&&abs(s.yaw)>.7&&!T.away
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
    const up=(lift-ms*press+upF+upR)/ms,na=(nose+X*cfg.height+upF*M.as-upR*M.bs+tailDown)/(ms*V.pitch)
    s.heaveRate+=(up+na*M.c0)*dt;s.pitchRate+=na*dt;s.rollRate+=(tilt+Y*cfg.height+swash)/(ms*V.roll)*dt
    s.heave+=s.heaveRate*dt;s.pitch+=s.pitchRate*dt;s.roll+=s.rollRate*dt

    // ---- tyres
    for(let i=0;i<4;i++){
      const f=i>>1,vx=u-r*xs[i],vy=v+r*(f?-b:a),vl=f?vx:vx*cd+vy*sd,vs=f?vy:vy*cd-vx*sd,av=abs(vl),V1=max(av,V0),n=N[i]
      const lag=(av/M.relax[f]+60*(1-smooth(3,9,av)))*dt
      T.sa[i]+=(-vs/V1-T.sa[i])*lag/(1+lag)
      if(n<1){mxs[i]=mys[i]=0;Fx[i]=Fy[i]=J[i]=sxs[i]=T.sx[i]=quick[i]=0;T.slip[i]=0;inertia[i]=M.wheel[f];base[i]=w[i];continue}
      const over=min(n/load[f],2.6)-1,mu=T.mu[i]*(1-V.fade*over),mx=mu*V.mu[1],my=mu*V.mu[0],st=T.stiff[i]*(1-.16*over),C=T.shape[i]
      // The body leans, the wheels with it, though less: that side of the tread works harder.
      const sx=V.ck[f]*st*(w[i]*R-vl)/(V1*mx),sy=(V.cs[f]*st*T.sa[i]-.35*s.roll)/my,q=hypot(sx,sy);mxs[i]=mx*n;mys[i]=my*n
      if(q<1e-7){Fx[i]=Fy[i]=0;J[i]=V.ck[f]*st*n*R*R/V1}
      else{
        const B=q/C,g=B-E*(B-atan(B)),at=atan(g),F=sin(C*at),p=sx/q,o=sy/q,sec=F/q,tan=cos(C*at)*(1-E*B*B/(1+B*B))/(1+g*g)
        Fx[i]=mx*n*F*p;Fy[i]=my*n*F*o
        J[i]=V.ck[f]*st*n*R*R/V1*max(.1*sec,tan*p*p+sec*o*o)
      }
      sxs[i]=T.sx[i]=sx;T.slip[i]=q;quick[i]=w[i]*R-vl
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
        // Sliding on purpose: a tyre that slides altogether pulls against the way it slides, so the wheelspin sets how much of its force goes sideways and how much ahead.
        if(drift>.05&&f){const ask=clamp(spin*sign(T.sa[i]),.15,1.1);ok=clamp(sqrt(sy2)*sqrt(max(.01,(.84/ask)**2-1)),1.2,16)}
        else ok=sqrt(max(f?.36:.36*max(1,tug*sy2),limitS*limitS-sy2))
        sum+=max(0,sxs[i]*dir)/ok*N[i];bear+=N[i]
      }
      // At walking pace the two wheels of an axle have to turn too fast together before it counts: with full lock and one side in wet leaves the locked differential
      // drags the inner wheel along, no closed throttle can help that, and the car crept on at 2 m/s for good.
      worst=max(worst,min(sum/max(1,bear),max(0,(quick[2*f]+quick[2*f+1])*dir)/few))
    }
    if(bare)T.tc=1;else T.tc=clamp(T.tc+dt*(worst>1?-T.tc*min(70,34*(worst-1)+5):5*(1.05-worst)),.02,1)
    tcs+=max(1-T.tc,1-min(1,engineMost/max(1,torque)))

    // ---- engine, clutch, differentials, all against the wheels at once: solved together, so a stiff tyre cannot make them ring
    let nu=0,inv=1/V.flywheel,sumB=0
    for(let i=0;i<4;i++){nu+=turning[i]*w[i];sumB+=turning[i]*base[i];inv+=G1*G1*loss*turning[i]*turning[i]/inertia[i]}
    nu*=G1*RPM
    const rpm=we*RPM;let cap=0,held=1,going=false
    if(!s.wrecked&&s.hand<.5){
      const grab=s.shift>0?(s.downshift?(gap>.4?0:.3):.1+.36*s.throttle*s.throttle):T.grab
      // Setting off, the clutch slips and takes what the revs allow, so the engine finds its own speed and cannot stall. It closes when both sides turn alike.
      const setting=going=!electric&&s.shift<=0&&s.gear<2&&nu<V.launch&&rpm>nu+140
      T.lock+=((setting?0:1)-T.lock)*min(1,dt*(setting?60:14))
      cap=M.top*2.1*smooth(820*pace,1450*pace,nu)*T.lock*(1-.85*smooth(.35,.8,brake))
      if(pedal>.02)cap=max(cap,min(bare?1e6:reach*T.tc,M.top*V.bite*clamp((rpm-1060*pace)/(V.launch-1060*pace),0,1)**2.4))
      if(setting&&!bare)held=clamp((V.launch*1.12-rpm)/280,0,1)/max(.02,T.tc) // (as long as the clutch slips it is the clutch that gives way to a spinning wheel, and the engine keeps its revs)
      cap*=grab
      if(!bare&&rpm>nu+140)cap=min(cap,reach*T.tc) // (after a shift up too: the flywheel must not throw itself on the wheels)
    }
    if(electric)cap=1e6 // (the motors sit on the axles, there is no clutch: they turn as the wheels do)
    T.grab+=((s.shift>0?.12+.4*s.throttle:1)-T.grab)*min(1,dt*(s.shift>0?40:5+9*s.throttle))
    // Two gears up on snow the clutch would slip at the limiter for ever: after a quarter of a second the gas is let go until engine and wheels turn alike.
    T.slips=!electric&&!going&&s.shift<=0&&rpm>nu+260?T.slips+dt:max(0,T.slips-3*dt)
    let Te=(held===1?min(torque*min(T.tc,T.cut),engineMost)*(1-.93*smooth(.2,.4,T.slips)):torque*min(1,T.tc*held)*T.cut)-hold
    if(rpm<idle)Te+=min(260,(idle-rpm)*1.3)
    if(s.shift>0&&s.downshift&&gap>.3)we+=(clamp(nu,idle,rev)/RPM-we)*min(1,34*dt) // a blip of the throttle, and the lower gear fits
    let Tc=(we+dt*Te/V.flywheel-G1*sumB)/(dt*inv);Tc=clamp(Tc,-cap,cap)
    we=max(electric?0:600*pace/RPM,we+dt*(Te-Tc)/V.flywheel)
    for(let i=0;i<4;i++)turned[i]=base[i]+dt*Tc*G1*loss*turning[i]/inertia[i]
    const pass=abs(Tc*G1)
    for(let f=0;f<2;f++){ // left and right
      const l=2*f,r=l+1,pre=locks[f][0]+(turning[l]?eds:0),bite=locks[f][1];if(!pre)continue // (at low speed the brakes of a car of today do what a locked differential does: the wheel with grip gets what the other one wastes)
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
      const f=i>>1,fy=Fy[i],most=mxs[i]*sqrt(max(0,1-(fy/(mys[i]||1))**2)),fx=clamp(Fx[i]+J[i]/R*(turned[i]-w[i]),-most,most),vl=u-r*xs[i] // never outside the friction ellipse
      w[i]=turned[i]
      const roll=(.0125*(1+speed*speed*.00028)*N[i]+m*W[i].drag*N[i]/total)*clamp(vl*3,-1,1)
      const lx=(f?fx:fx*cd-fy*sd)-roll,ly=f?fy:fx*sd+fy*cd
      T.fx[i]=fx;T.fy[i]=fy
      X+=lx;Y+=ly;if(f)Yr+=ly;else Yf+=ly
      mz+=(f?-b:a)*ly-xs[i]*lx
    }
    ax=(X-sign(u)*min(1,speed)*(air+scrub))/m+groundX;ay=Y/m+groundY+wind
    // The exception: beyond 40 degrees something holds the car, the more the further. It cannot face backwards on this road; contact and game count on that.
    // (Nose against a rail, throttle and the key towards the road: then it comes round too, nobody has to know about reverse for that.)
    const face=s.yaw+psi,far=max(0,abs(face)-(auto?.35:min(1.5,.7+.3*drift+.8*abs(T.across)))),round=asks&&far>0?1:0
    let ra=mz/(m*cfg.inertia)+wind*.9
    if(T.side){
      // It pushes a little and brakes well, so that it arrives at 82 degrees without swinging over, and keeps its lane: the turned wheels would carry it four metres aside, into the rail.
      const way=T.side*face,pull=(1.43-way)*30-r*T.side*10,lane=abs(T.across)
      ra+=T.side*lane*clamp(pull,-12,3)*min(1,hypot(u,v)/1.5)
    }
    if(T.away)ra+=clamp((-clamp(face*3.2,-1.9,1.9)-r)*14,-14,14)
    if(T.lane>.02&&verso){const sf=sin(face),cf=cos(face),aL=-clamp((u*sf+v*cf)*6+(s.l+aside-clamp(s.l+aside,nearL,farL))*20,-11,11)*T.lane;ax+=aL*sf;ay+=aL*cf}
    if(far>0&&(speed>.2||round))ra-=sign(face)*(24*far+11*round+max(0,r*sign(face))*9*min(1,far*4))
    const r1=clamp(r+ra*dt,-3.15,3.15),half=.5*(r+r1)*dt,co=cos(half),si=sin(half),ahead=u+ax*dt,across=(v+ay*dt)*(far>0&&drift<.05?1-min(.5,far*6)*dt*2:1)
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
  if(speed<7&&!asks&&!T.away){
    const slowR=u*Math.tan(s.steer)/cfg.wb,rest=abs(v-slowR*b)+.68*abs(r-slowR),still=(1-smooth(1.3,7,speed))*(1-smooth(.22,1.16,rest))*(1-exp(-h*24))
    r=mix(r,slowR,still);v=mix(v,slowR*b,still)
  }
  if(u===0&&abs(v0)<.07&&abs(r0)<.065)r=v=gone=aside=psi=0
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
  s.rpm=clamp(we*RPM,electric?0:810*pace,rev*1.01)
  s.frontWheel=(s.frontWheel+turned0*R/(R-.012))%TURN;s.rearWheel=(s.rearWheel+turned2)%TURN;s.wheel=s.rearWheel
  const nn=n*R,bf=heatF/n,br=heatR/n,wf=max(.5,abs(w[0]+w[1])*.5),wr=max(.5,abs(w[2]+w[3])*.5)
  stepBrakes(s,h,bf/wf/R/m,br/wr/R/m,wf*R,wr*R,dir*.5*(r0+s.rot),cos(s.steer),0,0,bf>1?leftF/n/bf:.5,br>1?leftR/n/br:.5)
  const all=max(1,N[0]+N[1]+N[2]+N[3]);let hard=0,spun=0,near=0
  for(let i=0;i<4;i++){
    const q=W[i],body=s.heave-s.pitch*M.Z[i]+s.roll*M.X[i]
    q.load=N[i]/all;q.travel=clamp(T.t[i]+q.fold,body-.075,body+.066)
    // What the tyre could hold in the direction it is pulled, an ellipse: lengthwise and sideways grip are not the same.
    const fx=q.fx=T.fx[i]/m,fy=q.fy=T.fy[i]/m,force=hypot(fx,fy),used=hypot(fx/(mxs[i]||1),fy/(mys[i]||1))*m
    q.contactUse=used;q.capacity=used>1e-6?force/used:max(1e-6,mys[i]/m)
    const vs=v0+r0*(i<2?a:-b),work=abs(T.fx[i]*(w[i]*R-s.vel))+abs(T.fy[i]*vs)
    T.warm[i]+=h*(work*.00014-(T.warm[i]-ride.ambientC)*(.010+.0011*speed+.05*s.wetness*min(1,speed*.1)+.05*(s.snow||0)))
    near=max(near,used*min(1,N[i]/load[i>>1]*1.5));hard=max(hard,T.slip[i]*min(1,N[i]/load[i>>1]*1.6));if(i>1||V.split)spun=max(spun,sxs[i]*dir)
  }
  const fwd=s.vel*cos(s.steer)+(s.sideVel+a*s.rot)*sin(s.steer)
  s.frontSlip=atan2(s.vel*sin(s.steer)-(s.sideVel+a*s.rot)*cos(s.steer),max(5.5,abs(fwd)))
  s.rearSlip=atan2(b*s.rot-s.sideVel,max(5.5,abs(s.vel)))
  s.rearPull=Yr/m
  s.abs=damp(s.abs,speed>3?min(1,absOn/n*.4):0,23,h)
  s.tcs=damp(s.tcs,brake<.1&&gas>.1&&s.hand<.5&&speed>.18?clamp(max(tcs/n*1.5,.7*T.esp),0,1):.6*T.esp,15,h)
  // A tyre sings before it lets go: softly from three quarters of what it can hold, clearly at the limit, all of it when it slides. (Not on snow, there it only crunches.)
  const [soon,loud]=V.sing??canto
  s.slipRatio=max(loud*smooth(soon,1.02,near)*(1-.5*s.wetness)*(1-.8*(s.snow||0)),smooth(1.45,4.2,hard),s.hand*smooth(2,18,speed),s.tcs*.24,s.abs*.27)
  s.slip=damp(s.slip,clamp(smooth(.3,3.5,speed+abs(v0))*(s.slipRatio+ride.shoulder*.09+s.scrape*.45),0,1),20,h)
}
const turned=four(),canto=[.74,.4]

// What is left for suspension(): the springs have moved with the wheels in passo(), here are the camera and the tremor.
export function assetto(s,dt){
  const ride=s.ride
  s.camYaw=damp(s.camYaw,clamp(s.yaw-.39*s.slide,-.623,.623),7.52,dt)
  s.camRoll=damp(s.camRoll,clamp(s.ay*.00107,-.032,.032),5.41,dt)
  const hum=real?.006*smooth(22,62,abs(s.vel))*(.6*sin(s.d*1.9)+.4*sin(s.d*3.1+1.3)):0
  s.shake=s.damage*.064*sin(s.time*82.3)+s.scrape*.018*sin(s.time*62.9)+ride.vibration+hum
}

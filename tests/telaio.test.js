// The four-wheel model (src/telaio.js, tyres in gomme.js, the cars in vetture.js): what holds for any car on four springs, and the figures a road test would print.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Drive,TICK} from '../src/drive.js'
import {setup} from '../src/chassis.js'
import {lineup} from '../src/motor.js'
import {vetture} from '../src/vetture.js'
import {passo} from '../src/telaio.js'
import {Brio} from '../src/brio.js'
import {LENGTH,PAVE,curve} from '../src/route.js'
import {rig,launch,stop,skidpad,upset,MPH} from '../tools/guida-prove.js'

const {abs,max,min,sign}=Math,G=9.81,o={fisica:1,assist:'sport'},cars=[0,1,2,3,4,5]
const sum=n=>n[0]+n[1]+n[2]+n[3]
const close=(a,b,share,what)=>assert.ok(abs(a-b)<=share*abs(b),what+': '+a.toFixed(3)+' against '+b.toFixed(3))
// Steady running on the flat spot of the rig, mean of the last half second.
function steady(car,v,input,seconds=3,x=o){
  const r=rig(car,x),{s}=r;r.speed(v);const N=[0,0,0,0];let ay=0,roll=0,pitch=0,heave=0,n=0
  let dip=0 // (the flat spot of the rig lies in a very long hollow: at 150 mph that presses too, normalG knows it)
  for(let i=0;i<seconds*120;i++){r.step(typeof input==='function'?input(s,i):input);if(i>=seconds*120-60){dip+=s.normalG-1;s.telaio.N.forEach((q,j)=>N[j]+=q);ay+=s.vel*s.rot;roll+=s.roll;pitch+=s.pitch;heave+=s.heave;n++}}
  return {s,dip:dip/n,N:N.map(q=>q/n),ay:ay/n,roll:roll/n,pitch:pitch/n,heave:heave/n}
}

test('The four tyres carry the car, and the load moves to where the forces say',()=>{
  for(const car of cars){
    const m=lineup[car].weight,cfg=setup[car],track=2*abs(rig(car,o).s.ride.wheels[0].x)
    const slow=steady(car,8,s=>({throttle:min(1,max(0,(8-s.vel)*.8+.1))}))
    close(sum(slow.N),m*G,.012,lineup[car].name+' weight')
    close(slow.N[0]+slow.N[1],m*G*cfg.front,.03,'front axle')
    // In a bend: what the outer wheels carry more is force times height over track. It comes from the springs, the bars and the roll centres, nobody writes it down.
    const v=22,bend=steady(car,v,(s,i)=>({turn:.45*min(1,i/60),fine:true,throttle:min(1,max(0,(v-s.vel)*.8+.2))}),4),more=(bend.N[0]+bend.N[2]-bend.N[1]-bend.N[3])/2
    assert.ok(bend.ay>2.5,'turns right with '+bend.ay.toFixed(1))
    close(more,m*bend.ay*cfg.height/track,.12,lineup[car].name+' to the outside')
    // The grip of a tyre grows less than its load, so the axles share the work of a bend as their bars are chosen.
    assert.ok(bend.roll>.004,'leans outwards')
    // Under the brakes the front axle gets force times height over wheelbase.
    const r=rig(car,o),{s}=r;r.line=true;r.speed(33);let front=0,ax=0,n=0
    for(let i=0;i<150;i++){r.step({brake:.45});if(i>90){front+=s.telaio.N[0]+s.telaio.N[1];ax-=s.ax;n++}}
    close(front/n-m*G*cfg.front,m*ax/n*cfg.height/cfg.wb,.2,lineup[car].name+' to the front')
    assert.ok(s.pitch<-.004,'dives');assert.ok(s.telaio.N[0]>s.telaio.N[2],'front loaded')
  }
})

test('The body moves as one sees it from behind: it squats, dives and leans, and stays inside its travel',()=>{
  for(const car of cars){
    const r=rig(car,o),{s}=r;r.line=true;let squat=0,dive=0
    for(let i=0;i<240;i++){r.step({throttle:1});squat=max(squat,s.pitch)}
    for(let i=0;i<200&&s.vel>5;i++){r.step({brake:1});dive=min(dive,s.pitch)}
    const lean=abs(skidpad(car,undefined,o).roll)
    assert.ok(squat>.006&&squat<.06,lineup[car].name+' squat '+(squat*57.3).toFixed(2))
    assert.ok(dive<-.016&&dive>-.07,lineup[car].name+' dive '+(dive*57.3).toFixed(2))
    assert.ok(lean>1.7&&lean<5,lineup[car].name+' leans '+lean.toFixed(2))
  }
})

test('One blow moves the car the same way however finely a step is divided',()=>{
  for(const car of [0,2,4]){
    const run=parts=>{
      const s=rig(car,o).s;s.vel=30;for(let i=0;i<20;i++)passo(s,{throttle:.2},TICK)
      s.rollRate+=.6;s.pitchRate-=.35;s.heaveRate+=.25;const seen=[]
      for(let i=0;i<30;i++){for(let k=0;k<parts;k++)passo(s,{throttle:.2},TICK/parts);seen.push(s.heave,s.pitch,s.roll)}
      return seen
    }
    const one=run(1),many=run(4)
    one.forEach((x,i)=>assert.ok(abs(x-many[i])<5e-4,'step '+i+': '+x+' '+many[i])) // (the wheels look at the ground once per call)
    assert.ok(max(...one.map(abs))>.003,'it did move');assert.ok(max(...one.slice(-3).map(abs))<max(...one.map(abs)),'and settles')
  }
})

test('Air presses the two cars with a wing down and hardly touches the others',()=>{
  for(const car of cars){
    const v=70,m=lineup[car].weight,[f,r]=vetture[car].lift,hold=s=>({throttle:min(1,max(0,(v-s.vel)*2+.5))})
    const fast=steady(car,v,hold,3),slow=steady(car,8,s=>({throttle:min(1,max(0,(8-s.vel)*.8+.1))})),gain=sum(fast.N)-sum(slow.N)-m*G*(fast.dip-slow.dip),want=-.6*(f+r)*v*v
    if(car===1){assert.ok(gain>900,'pressed down by '+gain.toFixed(0)+' N');assert.ok(fast.heave<slow.heave-.001,'and the body sinks')}
    else if(car===0)assert.ok(gain>60&&gain<700,'its wing outweighs its lift by '+gain.toFixed(0)+' N')
    else assert.ok(gain>-.12*m*G&&gain<.12*m*G,lineup[car].name+' '+gain.toFixed(0)+' N, wanted about '+want.toFixed(0))
  }
})

test('Nothing pushes a car that nobody drives, and it stands still when it stands',()=>{
  for(const car of cars){
    const r=rig(car,o),{s}=r;r.speed(30);let last=s.vel
    for(let i=0;i<360;i++){r.step({});assert.ok(s.vel<=last+1e-4,'no force from nowhere');last=s.vel}
    assert.ok(s.vel<28.5)
    for(let i=0;i<900;i++)r.step({brake:s.vel>.2?.6:0})
    const x=r.x;for(let i=0;i<240;i++)r.step({});assert.ok(abs(r.x-x)<.05,'creeps '+(r.x-x).toFixed(3))
  }
})

test('Left is the mirror of right, and the same keys give the same drive to the last digit',()=>{
  const drive=q=>{
    const r=rig(0,o),{s}=r;r.speed(24);const seen=[]
    for(let i=0;i<420;i++){r.step({turn:q*(i<90?1:i<170?-1:i<260?.5:0),throttle:i<200?.6:0,brake:i>330?1:0});if(i%10===0)seen.push(s.vel,s.sideVel,s.rot,s.roll,s.steer)}
    return seen
  }
  const a=drive(1),b=drive(1),c=drive(-1)
  assert.deepEqual(a,b)
  // (The road itself is no mirror, its crown falls to one side; since the keys answer three times as fast that shows a little more in a quick change of direction.)
  a.forEach((x,i)=>assert.ok(abs(x-(i%5?-1:1)*c[i])<.06*max(1,abs(x)),'value '+i+': '+x+' '+c[i]))
})

test('Figures of a road test: acceleration, brakes and grip lie where cars of this kind lie',()=>{
  //         0-60 mph s  60-0 dry ft  skidpad g
  const real=[[2.5,3.4,98,115,.95,1.12],[2.5,3.5,90,108,1,1.2],[4.1,5.9,125,155,.78,.92],[3.7,4.8,102,122,.9,1.03],[4,5,125,150,.7,.84],[4.1,5,108,128,.8,.94]]
  for(const car of cars){
    const [a,b,c,d,e,f]=real[car],go=launch(car,o).s60,ft=stop(car,60,o).ft,g=skidpad(car,undefined,o).g,name=lineup[car].name
    assert.ok(go>a&&go<b,name+' 0-60 in '+go.toFixed(2));assert.ok(ft>c&&ft<d,name+' 60-0 in '+ft.toFixed(0)+' ft');assert.ok(g>e&&g<f,name+' holds '+g.toFixed(2)+' g')
    const rain=stop(car,60,{...o,weather:'rain'}).ft,snow=stop(car,60,{...o,weather:'snow'}).ft
    assert.ok(rain>ft*1.15&&rain<ft*1.6,name+' in rain '+rain.toFixed(0));assert.ok(snow>220&&snow<320,name+' on snow '+snow.toFixed(0)) // (winter tyres on packed snow)
  }
})

test('Three steps of help: Tour keeps the tail in, Sport lets it out a little, without help it is the driver’s',()=>{
  for(const car of [2,3]){ // the two with rear drive that can
    const lim=skidpad(car,undefined,o).g,tail=assist=>upset(car,'power',{fisica:1,assist,limit:lim,part:.8})
    const tour=tail('tour'),sport=tail('sport'),off=tail('off')
    assert.ok(!tour.spin&&tour.beta<5.5,'Tour '+tour.beta.toFixed(1));assert.ok(!sport.spin&&sport.beta<11,'Sport '+sport.beta.toFixed(1))
    assert.ok(off.beta>sport.beta+3||off.spin,'without '+off.beta.toFixed(1)+' after '+sport.beta.toFixed(1))
  }
})

test('The steering does not tremble: a key held and let go moves it once out and once back',()=>{
  for(const assist of ['tour','sport','off'])for(const v of [9,20,35]){
    const r=rig(0,{fisica:1,assist}),{s}=r;r.speed(v);let turns=0,far=0,way=0 // (a change of direction counts when the wheels really go back, a quarter of a degree)
    for(let i=0;i<300;i++){r.step({turn:i>30&&i<110?1:0,throttle:.25});if(way?(s.steer-far)*way<-.0044:abs(s.steer)>.0044){if(way)turns++;way=way?-way:sign(s.steer);far=s.steer}else if((s.steer-far)*way>0)far=s.steer}
    assert.ok(turns<=5,assist+' at '+(v/MPH).toFixed(0)+' mph: '+turns+' changes of direction')
  }
})

test('Nose in the rail: whoever steers towards the road and gives throttle is out again, on snow too',()=>{
  for(const car of cars)for(const weather of [3,4]){
    const s=new Drive(()=>{});s.fisica=1;s.trafficEnabled=false;s.assist='tour';s.weather=weather;s.select(car);s.reset(600,'drive');s.started=true;s.l=2.4;s.yaw=1.35
    let t=0;while(t<9&&!(abs(s.yaw)<.5&&s.vel>3)){s.tick({turn:s.yaw>.35?-1:s.yaw<-.15?1:0,throttle:1});t+=TICK} // (keys, let go when the nose points down the road)
    assert.ok(t<9,lineup[car].name+' is out after '+t.toFixed(1)+' s')
  }
})

test('Wheels in the air, one, an axle or all four: every number stays a number',()=>{
  for(const car of [0,2,4,11])for(const assist of ['tour','sport','off'])for(const up of [[0,1],[2,3],[0,1,2,3],[1]])for(const turn of [0,1]){
    const r=rig(car,{fisica:1,assist}),{s}=r;r.speed(30)
    for(let i=0;i<150;i++){r.step({turn:i>20?turn:0,throttle:1});if(i>30&&i<90)for(const w of up)s.telaio.N[w]=0}
    assert.ok(Number.isFinite(s.vel+s.sideVel+s.rot+s.steer+s.heave+s.roll+s.pitch+s.rpm),lineup[car].name+' '+assist+' wheels '+up)
  }
})

test('Hand brake and a key on a straight: a quarter turn, in its lane, and the gas alone brings it back',()=>{
  // The straightest hundred metres of the road.
  let at=0,least=1;for(let d=400;d<LENGTH-600;d+=20){let m=0;for(let i=-20;i<80;i+=5)m=max(m,abs(curve(d+i)));if(m<least){least=m;at=d}}
  assert.ok(least<.008,'a straight place')
  const drive=(id,weather,side,held)=>{
    let blow=0;const said=[],s=new Drive((k,d)=>{if(k==='impact')blow=max(blow,d.deltaV||0);if(k==='style')said.push(d.label)});s.fisica=1;s.brio=new Brio(s);s.trafficEnabled=false;s.assist='tour';s.weather=weather;s.select(id);s.reset(at,'drive');s.started=true;s.countdown=0;s.l=1.25;s.vel=35*MPH
    let aside=0,most=0,lamp=1,was=0;for(let i=0;i<9/TICK;i++){const on=i*TICK<held;s.tick({turn:on?side:0,hand:on?1:0,throttle:0,brake:0});if(was)lamp=min(lamp,s.brakeLight);was=s.telaio.side;aside=max(aside,abs(s.l));most=max(most,abs(s.yaw));if(Math.hypot(s.vel,s.sideVel)<.2)break}
    return {s,blow,aside,most,said,lamp}
  }
  for(const weather of [3,4])for(const id of [0,3,4])for(const side of [1,-1]){
    const what=lineup[id].name+(weather===4?' snow ':' dry ')+(side>0?'right':'left'),{s,blow,aside,said,lamp}=drive(id,weather,side,1)
    assert.ok(s.yaw*side>1.2&&s.yaw*side<1.55,what+' stands at '+(s.yaw*57.3).toFixed(0)+' degrees')
    assert.ok(blow<1&&aside<PAVE,what+' aside '+aside.toFixed(1)+' blow '+blow.toFixed(1))
    assert.equal(lamp,1,'the brake lamps are lit in it')
    for(let i=0;i<3/TICK;i++)s.tick({throttle:1,turn:0});assert.ok(said.includes('Handbrake turn'),what+' said '+(said.join()||'nothing'));assert.ok(abs(s.yaw)<.2&&s.vel>2&&abs(s.l)<PAVE,what+' drives on at '+(s.yaw*57.3).toFixed(0)+' degrees, '+s.l.toFixed(1)+' m')
  }
  // A dab is a slide, as before.
  for(const id of [0,3])assert.ok(drive(id,3,1,.2).most<.6,'a dab')
})
test('The right foot throws out the tail only of a car whose rear wheels are driven, and strong enough at this speed',()=>{
  // Key down in a bend at a steady speed, then all the gas (dab: a dab at the hand brake before it). How far the tail comes out, and how far out it is three seconds later.
  const bend=(car,mph,dab)=>{
    const r=rig(car,o),{s}=r,v=mph*MPH,tail=()=>abs(Math.atan2(s.sideVel,max(3,s.vel)))*57.3;r.speed(v)
    if(!dab)for(let i=0;i<2.2/TICK;i++)r.step({turn:i*TICK<.15?0:1,throttle:min(1,max(0,(v-s.vel)*1.2+.2))})
    let most=0;for(let i=0;i<3.2/TICK;i++){const hand=dab&&i*TICK<.3?1:0;r.step({turn:1,throttle:hand?0:1,hand});if(dab||i*TICK<2.4)most=max(most,tail())}
    return {most,end:tail(),mph:s.vel/MPH}
  }
  for(const mph of [35,45,55])assert.ok(bend(23,mph).most<6,'front drive at '+mph+' mph: the nose runs wide, the tail stays')
  const front=bend(23,45,true),rear=bend(3,45,true)
  assert.ok(front.most>10&&front.end<9&&front.mph>45,'after a dab at the hand brake driven front wheels pull the car straight: '+front.most.toFixed(0)+', then '+front.end.toFixed(0)+' degrees')
  assert.ok(rear.end>18,'driven rear wheels hold the slide: '+rear.end.toFixed(0)+' degrees')
  assert.ok(bend(13,25).most>15,'91 hp in the second gear are enough');assert.ok(bend(13,55).most<14,'at 55 mph they are not')
})

test('A key when driving off is a key and nothing else: without the hand brake no wheel is held',()=>{
  for(const id of [0,9,13])for(const weather of [3,4]){
    const go=turn=>{const s=new Drive(()=>{});s.fisica=1;s.trafficEnabled=false;s.assist='tour';s.weather=weather;s.select(id);s.reset(600,'drive');s.started=true;s.countdown=0;s.l=0;let held=0,v=0;for(let i=0;i<1.5/TICK;i++){s.tick({throttle:1,turn,hand:0,brake:0});if(s.telaio.side)held++;if(i<.5/TICK)v=s.vel}return {v,held}}
    const free=go(0),key=go(1),what=lineup[id].name+(weather===4?' on snow':'')
    assert.equal(key.held,0,what+': rear wheels held for '+key.held+' steps')
    assert.ok(key.v>.8*free.v,what+' does '+key.v.toFixed(1)+' m/s after half a second, without the key '+free.v.toFixed(1))
  }
})
test('A front wheel bent by a blow pulls to its side, a little; a worn tyre does not',()=>{
  for(const id of [0,4,13])for(const assist of ['tour','sport']){
    const aside=(...hurt)=>{const r=rig(id,{fisica:1,assist}),{s}=r;r.line=true;s.l=1.25;r.speed(25);for(let i=0;i<360;i++){s.tyreDamage[0]=hurt[0];s.tyreDamage[1]=hurt[1];r.step({throttle:.25})}return s.l-1.25}
    const whole=aside(0,0),left=aside(1,0)-whole,right=aside(0,1)-whole,what=lineup[id].name+' '+assist
    assert.ok(left<-.25&&left>-2&&right>.25&&right<2,what+': '+left.toFixed(2)+' and '+right.toFixed(2)+' m in three seconds')
    assert.ok(abs(aside(.1,0)-whole)<.05,what+': worn rubber pulls')
  }
})

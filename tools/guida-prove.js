// Test bench for the driving model (tools/banco-guida.mjs prints the table). Every test drives a Drive through its ordinary tick(), as the game does.
// The rig: a spot of the fictional road that is flat, straight and level. After every tick the car is put back there and what it has travelled is
// added up in a plane, so a skidpad needs no road of its own and both models can turn as far as they like. The road always leads where the car goes:
// what the helpers do to follow a road is not in these figures.
import {presa} from '../src/gomme.js'
import {Drive,TICK} from '../src/drive.js'
import {setup} from '../src/chassis.js'
import {lineup} from '../src/motor.js'
import {LENGTH,PAVE,SPAN,bank,clamp,curve,grade,real,smooth} from '../src/route.js'

const {abs,atan2,cos,hypot,max,min,sign,sin,sqrt,PI}=Math
export const G=9.81,MPH=.44704,FT=.3048
let flat=null
function spot(){
  if(flat!=null)return flat
  let best=1e9
  for(let d=200;d<LENGTH-200;d+=.25){
    const e=abs(curve(d))*40+abs(curve(d+3))*20+abs(bank(d))*20+abs(bank(d+2))*8+abs(bank(d-2))*8+abs(grade(d))+abs(grade(d+2)-grade(d-2))*4
    if(e<best){best=e;flat=d}
  }
  return flat
}
export const weatherOf={dry:3,damp:1,rain:2,snow:4}
export function rig(car,{fisica=0,weather='dry',assist='sport',slides=true,water=null,tune=null}={}){
  const s=new Drive()
  s.fisica=fisica;s.trafficEnabled=false;s.assist=assist;s.slides=slides;s.weather=weatherOf[weather];s.select(car);s.sampleWater=water
  s.reset(spot(),'drive');s.l=0;s.tune=tune;s.started=true
  const r={s,x:0,y:0,h:0,road:0,t:0,path:0,vx:0,vy:0,free:false,line:false,
    speed(v){s.vel=v;s.rpm=max(955,s.setRatio(true));s.setta?.(v)},
    step(input){
      const l=s.l;s.tick(input)
      if(r.line){const dd=s.d-flat;r.x+=dd;r.y+=s.l-l;r.h=s.yaw;r.path+=abs(dd);s.d=flat;r.t+=TICK;return r} // a straight road: it knows where it leads
      const dd=s.d-flat,dl=s.l-l,c=cos(r.road),n=sin(r.road),dx=dd*c-dl*n,dy=dd*n+dl*c
      r.x+=dx;r.y+=dy;r.vx=dx/TICK;r.vy=dy/TICK;r.path+=hypot(dd,dl);r.h=r.road+s.yaw;s.yaw=-atan2(s.sideVel,max(2.4,s.vel));r.road=r.h-s.yaw;s.d=flat;if(!r.free)s.l=0;r.t+=TICK
      return r
    }}
  return r
}
// Full throttle from rest. US magazines start the clock after one foot of travel.
export function launch(car,o={}){
  const r=rig(car,o),{s}=r,out={};let start=null,last=0;r.line=true
  while(r.t<40&&(!out.quarter||!out.s60)){
    r.step({throttle:1});const v=s.vel/MPH,go=r.x-FT
    if(start===null&&go>=0)start=r.t-go/max(.1,s.vel)
    if(start!==null){for(const m of [30,60,100])if(!out['s'+m]&&v>=m)out['s'+m]=r.t-start-(v-m)/max(.01,v-last)*TICK
      if(!out.quarter&&go>=402.336){out.quarter=r.t-start-(go-402.336)/s.vel;out.trap=v}}
    last=v
    out.beta=max(out.beta||0,abs(atan2(s.sideVel,max(3,s.vel)))*180/PI)
  }
  out.drift=abs(r.y);return out
}
export function stop(car,from=60,o={}){
  const r=rig(car,o),{s}=r;r.line=true;r.speed(from*MPH);for(let i=0;i<24;i++){r.step({throttle:.2});s.vel=from*MPH;s.sideVel=0}
  const x=r.x;let g=0,t0=r.t
  while(s.vel>.05&&r.t<30)r.step({brake:1})
  return {ft:(r.x-x)/FT,m:r.x-x,t:r.t-t0,g:(from*MPH)**2/(2*(r.x-x))/G,yaw:r.h*180/PI,y:r.y}
}
// Lateral grip at the speed of a 300 ft skidpad: the wheel is held, further and further, the speed kept with the pedal, and the best steady value counts.
// (Holding a circle with a controller measured the controller.)
export function skidpad(car,R=45.72,o={}){
  let best={g:0};let v=sqrt((o.guess??.95)*G*R)
  for(let turn=.4;turn<=1.001;turn+=.1){
    const r=rig(car,o),{s}=r;r.speed(v);let g=0,n=0,b=0,roll=0,sp=0
    for(let i=0;i<120*7;i++){r.step({turn:min(1,turn*min(1,i/60)),fine:true,throttle:clamp((v-s.vel)*1.2+.2,0,1)});if(i>=120*5){g+=s.vel*s.rot/G;b+=atan2(s.sideVel,s.vel);roll+=s.roll;sp+=s.vel;n++}}
    g/=n;b/=n;roll/=n;sp/=n;if(abs(b)<.35&&sp>v*.8&&abs(g)>best.g)best={g:abs(g),beta:b*180/PI,roll:roll*180/PI,mph:sp/MPH,turn,steer:s.steer*180/PI}
  }
  return best
}
// 700 ft slalom, seven gates 100 ft apart, the highest speed at which the car clears every cone. The driver knows his car: the best of a few looks ahead.
export function slalom(car,o={}){
  const wide=lineup[car].edge??.93
  const run=(v,lead,gain)=>{
    const r=rig(car,{...o}),{s}=r;r.speed(v);const A=wide+.14,L=30.48,x0=60,at0=x0-L
    const path=x=>x<at0||x>x0+6.5*L?0:A*sin(PI*(x-x0+L/2)/L)*smooth(at0,x0-L*.35,x)
    let worst=9
    for(;r.x<x0+6.2*L&&r.t<30;){
      const u=max(5,s.vel),at=r.x+u*lead,slope=path(at+.5)-path(at-.5),bend=(path(at+3)-2*path(at)+path(at-3))/9,course=r.h+atan2(s.sideVel,u)
      const near=r.x+u*lead*.5,want=(path(near+.5)-path(near-.5))+clamp((path(near)-r.y-0*slope)*2.2/u,-.25,.25),yaw=u*bend+(want-course)*gain
      r.step({turn:clamp(yaw/min(u*.17,(o.limit??1)*11/u),-1,1),throttle:clamp((v-s.vel)*1.5+.25,0,1),fine:true})
      const k=Math.round((r.x-x0)/L);if(k>=0&&k<=6&&abs(r.x-x0-k*L)<s.vel*TICK*.51){const side=sign(A*sin(PI*(k*L+L/2)/L)||1);worst=min(worst,r.y*side)}
      if(abs(r.h)>1.2||abs(r.y)>6)return -9
    }
    return s.vel>v*.93?worst:-1
  }
  let best=0
  for(const lead of [.12,.2,.28,.36])for(const gain of [2,4,7]){let lo=8,hi=44;for(let i=0;i<7;i++){const v=(lo+hi)/2;run(v,lead,gain)>wide?lo=v:hi=v}best=max(best,lo)}
  return {mph:best/MPH}
}
// A sudden turn of the wheel at 80 km/h to about 0.4 g: how far the yaw rate shoots over and how long it swings.
export function step(car,o={}){
  const v=o.v??22.2;let turn=.3
  const run=turn=>{const r=rig(car,o),{s}=r,log=[];r.speed(v);s.manual=true;for(let i=0;i<60;i++)r.step({throttle:.2,fine:true});const t0=r.t
    while(r.t<t0+3){r.step({turn,fine:true,throttle:clamp((v-s.vel)*.8+.2,0,1)});log.push(s.rot)}return {log,s,beta:atan2(s.sideVel,s.vel)}}
  for(let i=0;i<5;i++){const e=run(turn).log.slice(-60).reduce((a,b)=>a+b)/60*v/G;turn=clamp(turn*(o.g??.4)/max(.02,abs(e)),.02,1)}
  const {log,s,beta}=run(turn),end=log.slice(-60).reduce((a,b)=>a+b)/60,peak=max(...log.map(abs)),t90=log.findIndex(x=>abs(x)>=.9*abs(end))*TICK
  const after=log.slice(log.findIndex(x=>abs(x)===peak)),back=(1-min(...after.map(abs))/abs(end))*100
  let settle=0;log.forEach((x,i)=>{if(abs(x-end)>.05*abs(end))settle=(i+1)*TICK})
  return {over:(peak/abs(end)-1)*100,back,t90:t90*1000,settle,g:abs(end)*v/G,beta:beta*180/PI,roll:s.roll*180/PI}
}
// In a steady bend of about 60 m at a share of the limit: feet off, full power or full brake for three seconds, the wheel held as it was.
export function upset(car,what,o={}){
  const R=60,lim=o.limit??1,part=o.part??.85,v0=sqrt(part*lim*G*R)
  const settle=turn=>{const r=rig(car,o),{s}=r;r.speed(v0);let g=0;for(let i=0;i<120*4;i++){r.step({turn:turn*min(1,i/90),fine:true,throttle:clamp((v0-s.vel)*1.2+.2,0,1)});if(i>=360)g+=s.vel*s.rot/G/120}return [r,g]}
  let a=.2,b=1;for(let i=0;i<7;i++){const m=(a+b)/2;settle(m)[1]<part*lim?a=m:b=m}
  const turn=(a+b)/2,[r]=settle(turn),{s}=r
  // The slip of the rear axle counts: in a tight turn at walking speed the middle of the car goes aside without any slide.
  const arm=setup[car].wb*setup[car].front,tail=()=>atan2(arm*s.rot-s.sideVel,max(2,s.vel))
  const b0=tail(),w0=s.rot;let beta=0,spin=false,rate=0
  for(let i=0;i<120*3;i++){r.step({turn,fine:true,throttle:what==='power'?1:0,brake:what==='brake'?1:0});const b=tail();if(s.vel>5){beta=max(beta,abs(b)-abs(b0));rate=max(rate,abs(s.rot)/abs(w0))}if(abs(b)>.9&&hypot(s.vel,s.sideVel)>4)spin=true}
  return {beta:beta*180/PI,start:abs(b0)*180/PI,rate,spin,turn}
}
// A mile straight on at 60 mph, on the right half of the crowned road, hands off.
export function mile(car,o={}){
  const r=rig(car,o),{s}=r;r.line=true;s.l=1.38*1;r.speed(60*MPH);let most=0,half=null
  while(r.x<1609&&r.t<80){r.step({throttle:clamp((60*MPH-s.vel)*.8+.25,0,1)});most=max(most,abs(s.l-1.38));if(half==null&&abs(s.l-1.38)>1)half=r.x;if(abs(s.l)>5)break}
  return {side:s.l-1.38,most,metre:half??1609,yaw:(r.h)*180/PI}
}

// ---- on the real roads -----------------------------------------------------
// In rain the wheels meet the puddles the page draws (sonic-state.js), read from the same small picture.
let pozze=null
try{
  const {readFileSync}=await import('node:fs'),data=new Uint8Array(readFileSync(new URL('../public/models/contact.bin',import.meta.url))),was=globalThis.fetch
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)})
  pozze=await (await import('../src/sonic-state.js')).readSurface({weather:{value:1},fields:{value:1}});globalThis.fetch=was
}catch{} // (without the picture the road is wet, but has no puddles)
// What the racer (tools/racer.js) may ask of the four real tyres in this weather: nearly all of it in the bends, a little less on the brakes.
export const passo=(s,share=+(process.env.SHARE||.6),stop=+(process.env.BRAKE||.6))=>s.fisica?{share,stop}:{}
export function lap(car,driver,o={}){
  const hits=[],s=new Drive((k,d)=>{if(k==='impact')hits.push([Math.round(s.d),+d.deltaV.toFixed(1)])})
  s.fisica=o.fisica??0;s.trafficEnabled=false;s.assist=o.assist??'tour';s.weather=weatherOf[o.weather??'dry'];s.sampleWater=pozze;s.select(car);s.reset(o.from??0,'drive');if(o.slides===false)s.slides=false
  const end=o.to??LENGTH-2,me=driver?driver(s):null;if(!me)s.toggleCruise();else s.started=true
  let out=0,wide=0,t=0,slow=1e9,yaw=0,peak=0,beta=0,gmax=0,gmin=0,esc=0,tick=0,cpu=0,offAt=[]
  const cap=o.cap??900
  while(s.d<end&&t<cap&&!s.wrecked){
    s.tick(me?me(s,TICK):undefined);t+=TICK;tick++
    let w=0;for(const q of s.ride.wheels)w=max(w,abs(q.l));wide=max(wide,w);if(w>PAVE+.02){if(!out||offAt.length&&s.d-offAt.at(-1)>30)offAt.push(Math.round(s.d));out+=TICK}
    if(t>5)slow=min(slow,s.vel);peak=max(peak,s.kmh);yaw=max(yaw,abs(s.yaw));beta=max(beta,s.vel>5?abs(atan2(s.sideVel,s.vel)):0);gmax=max(gmax,abs(s.ay));gmin=min(gmin,s.ax)
  }
  return {t,done:s.d>=end,d:Math.round(s.d),hits,out:+out.toFixed(1),offAt:offAt.slice(0,6),wide:+(wide-PAVE).toFixed(2),mph:(s.d-(o.from??0))/t/MPH,peak:peak*.621371,yaw:yaw*57.3,beta:beta*57.3,g:gmax/G,brake:-gmin/G,wrecked:s.wrecked}
}
// Somebody at a keyboard for the first time: keys that are down or up, everything he does comes 0.2 s after he sees it. He drives
// as fast as looks sensible, looks a second ahead, and presses until he believes it is enough.
export function novice(o={}){
  const w=o.weather??'dry',lat=o.lat??{dry:4.6,damp:4.2,rain:3.6,snow:2.2}[w],slow=o.slow??{dry:4,damp:3.6,rain:3.2,snow:1.8}[w],top=(o.top??{dry:50,damp:48,rain:45,snow:35}[w])*MPH,delay=Math.round((o.delay??.2)/TICK)
  const line=[],lane=o.lane??1.25*SPAN;let key=0,gas=0,stop=0,held=0
  return s=>{
    const v=max(1,s.vel),look=v*(o.look??.85)+3
    let target=top;for(let i=0;i<v*3.4+16;i+=3){const k=abs(curve(s.d+i));if(k>4e-4)target=min(target,sqrt(lat/k+2*slow*max(0,i-v*.35-4)))}
    // where he will be a second from now, against where he wants to be
    let bend=0;for(let i=0;i<4;i++)bend+=curve(s.d+look*(i+.5)/4)/4
    const now=s.rot/max(3,v),course=s.yaw+atan2(s.sideVel,v),e=lane-(s.l+course*look+.5*(now-bend)*look*look)
    held+=TICK
    const want=abs(e)>(key?.18:.42)?sign(e):0;if(want!==key&&held>.07){key=want;held=0}
    if(v>target+1.8)stop=1;else if(v<target+.3)stop=0
    if(v<target-.9)gas=1;else if(v>target-.1)gas=0
    line.push({turn:key,throttle:stop?0:gas,brake:stop,hand:0})
    return line.length>delay?line.shift():{turn:0,throttle:0,brake:0,hand:0}
  }
}
export {lineup,setup,TICK,LENGTH,SPAN,real}

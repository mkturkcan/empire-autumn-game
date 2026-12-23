// Servizio • what the working cars carry, and the horn key (G, or a press on the right stick). The State Trooper has his lamps and the siren: the first
// press switches both on, the second changes the wail into the yelp, the third ends it, and whoever is ahead makes room (traffic.js). The plow has its
// amber beacons on as long as it drives. The school bus flashes amber when it is asked to stop, and once it stands red, with the stop arm out: then
// everybody waits, in both directions. The pumper has red lamps, a siren that has to be wound up, and a bell: the key goes from one to the next as with the
// trooper. All others have a horn, and these four as well, for as long as the key is held.
// State lives on the drive (s.lampade, s.sirena, s.fermata, s.clacson), so that traffic, sound, picture and replay read the same thing.
import {modelOf,shapes} from './fleet.js'

const {sin,cos,min,max,abs,pow}=Math
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)},part=x=>x-Math.floor(x)
const RED=[1,.07,.04],BLUE=[.1,.3,1],AMBER=[1,.42,.03]
// where the lamps sit in the car's frame, how strong they are, and how far to the side
export const kits={
  trooper:{y:1.52,z:.105,power:1,wide:.45},
  plow:{y:2.98,z:-.8,power:.8,wide:.7},
  bus:{y:2.86,z:-1.2,power:.75,wide:.9},
  fire:{y:2.47,z:-.6,power:.85,wide:.35}
}
export const kitOf=s=>kits[modelOf(s.carId).file]
// A fresh car, a fresh start: the plow's beacons burn, everything else is off.
export function servizio(s){s.sirena=0;s.fermata=0;s.clacson=0;s.lampade=modelOf(s.carId).file==='plow'?1:0;s.tasto=0}
// The key, once a frame of the drive. down: it is held now.
export function premi(s,down,dt){
  const file=modelOf(s.carId).file,kit=kits[file],was=s.tasto||0
  s.tasto=down?was+max(dt,1e-3):0
  if(!kit||file==='plow'){s.clacson=down?1:0}
  else{
    if(down&&!was){
      if(file==='trooper'||file==='fire'){s.sirena=((s.sirena||0)+1)%3;s.lampade=s.sirena?1:0}
      else s.lampade=s.lampade?0:1
    }
    s.clacson=s.tasto>.42?1:0
  }
  if(file==='bus'){
    // The arm swings out once the bus stands, and folds when it drives on.
    if(s.fermata&&abs(s.vel)>4){s.lampade=0;s.fermata=0}
    s.fermata=s.lampade&&(s.fermata||abs(s.vel)<1.2)?1:0
  }
  return s.clacson
}
// 0 dark, 2 the trooper on duty, 3 the plow, 4 and 5 the bus, 6 the pumper: the same numbers as in the paint program (vernice.js, beacon).
export const modo=s=>{
  if(!s.lampade)return 0
  const file=modelOf(s.carId).file
  return file==='trooper'?2:file==='plow'?3:file==='bus'?s.fermata?5:4:file==='fire'?6:0
}
// Whoever has asked the computer for less motion gets lamps that burn steadily. For everybody else: red never more than twice a second, never more
// than three flashes a second in the whole picture, and a tenth of a second to rise and to fall: quicker ones can bring on a fit (WCAG 2.3.1), and in rain
// the light fills a good part of the picture.
const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'),calmo=()=>!!motion?.matches
// What the lamps throw to the left and to the right at this moment. The same curves as in the program that draws the lamps themselves.
export function bagliore(m,clock,left,right,calm=false){
  const t=clock+.02
  let a=0,b=0,L=AMBER,R=AMBER
  if(calm&&m){a=b=.4;if(m===2){L=RED;R=BLUE}else if(m>4)L=R=RED}
  else if(m===2){
    const on=q=>smooth(0,.14,q)*(1-smooth(.3,.44,q))
    a=on(part(t*1.3));b=on(part(t*1.3+.5));L=RED;R=BLUE
  }else if(m===3){
    // (two mirrors that turn: what passes on a side is a sweep, never quite dark)
    const p=clock*7.5;a=.12+pow(.5-.5*cos(p),5);b=.12+pow(.5+.5*cos(p),5)
  }else if(m===6){
    const on=q=>smooth(0,.12,q)*(1-smooth(.36,.5,q))
    a=on(part(t));b=on(part(t+.5));L=R=RED
  }else if(m>3){
    const on=q=>smooth(0,.11,q)*(1-smooth(.42,.53,q))
    a=on(part(t*.95));b=on(part(t*.95+.5));if(m===5)L=R=RED
  }
  for(let i=0;i<3;i++){left[i]=L[i]*a;right[i]=R[i]*b}
}
const L=[0,0,0],R=[0,0,0]
// The picture: once a frame, after the lamps of the streets. g: the renderer.
export function lampeggia(g,s,dt=0){
  if(g.car?.data.model===s.carId)muovi(g.car,s,dt)
  const u=g.u,m=modo(s),on=g.car?.data.model===s.carId?m:0
  for(const c of [g.car,g.reflector])if(c?.params.beacon)c.params.beacon.value=on&&calmo()?on+.25:on
  if(!u.giroAt)return
  const seat=!!g.cockpit?.root.visible
  if(!on||!g.car.visible&&!seat){u.giroAt.value.w=0;return}
  const k=kitOf(s),e=g.car.matrixWorld.elements,x=e[4]*k.y+e[8]*k.z+e[12],y=e[5]*k.y+e[9]*k.z+e[13],z=e[6]*k.y+e[10]*k.z+e[14]
  bagliore(on,u.clock.value,L,R,calmo())
  // By day the sun is a hundred times stronger: a trace in the shade. At dusk, in rain and over snow it reaches the first trees.
  const dark=min(1,max(u.lampGlow.value,.55*u.rainCloud.value,u.under.value))
  u.giroAt.value.set(x,y,z,k.power*(.05+.5*dark)) // (three times as much washed car, plate and tyres pink in rain)
  u.giroL.value.fromArray(L);u.giroR.value.fromArray(R)
  // Wet air shows the lamps themselves: two more halos beside those of the streets.
  const h=g.lumi?.halos;if(!h||seat)return
  for(const [c,q] of [[L,-1],[R,1]]){
    const i=h.count.value;if(i>=h.at.value.length)break
    h.at.value[i].set(x+e[0]*k.wide*q,y+e[1]*k.wide*q,z+e[2]*k.wide*q,.06)
    h.tone.value[i].set(c[0]*.25,c[1]*.25,c[2]*.25,20);h.count.value=i+1
  }
}
// ---- What moves on them: the stop arm and the crossing arm of the bus, the blade of the plow (down in snow, carried a foot over a bare road). Each is a run
// of corners in the full body (shapes in fleet.js, parts) that turns about its hinge; nothing is drawn or loaded for it.
// axis y or x, hinge, angle in and out, seconds for the way
const giunti={
  bus:[['stop','y',[-1.256,0,-2.352],0,-Math.PI/2,.9],['arm','y',[1.05,0,-5.462],0,-Math.PI/2,1.3]],
  plow:[['blade','x',[0,.55,-3.16],-.105,.2,1.1]]
}
export function muovi(car,s,dt){
  const file=modelOf(car.data.model).file,list=giunti[file],parts=shapes[file]?.parts
  if(!list||!parts||car.data.lite)return
  const g=car.shell.geometry,p=g.attributes.position,n=g.attributes.normal
  if(p.count<=max(...list.map(j=>parts[j[0]]?.[1]??0))-1)return
  const pose=car.pose_??=new Map(),want=file==='bus'?s.fermata||0:(s.snow||0)>.07?0:1
  if(file==='plow')s.lama=1-(pose.get('blade')?.t??want)
  for(const [name,axis,[hx,hy,hz],from,angle,time] of list){
    const run=parts[name];if(!run)continue
    const [a,b]=run;let q=pose.get(name)
    // (a dented car has points of its own, damage.js: what is out stays where it is)
    if(!q||q.g!==g){if(q&&car.data.body!==g)continue;pose.set(name,q={g,t:q?.g===g?q.t:0,on:-1,p:p.array.slice(3*a,3*b),n:n.array.slice(3*a,3*b)})}
    const go=dt>0?dt/time:1;q.t=want>q.t?min(want,q.t+go):max(want,q.t-go)
    if(q.on===q.t)continue
    q.on=q.t
    const w=from+(angle-from)*smooth(0,1,q.t),c=cos(w),d=sin(w),P=p.array,N=n.array
    for(let i=0,k=3*a;k<3*b;i+=3,k+=3){
      if(axis==='y'){
        const x=q.p[i]-hx,z=q.p[i+2]-hz;P[k]=hx+x*c+z*d;P[k+2]=hz-x*d+z*c
        const u=q.n[i],v=q.n[i+2];N[k]=u*c+v*d;N[k+2]=v*c-u*d
      }else{
        const y=q.p[i+1]-hy,z=q.p[i+2]-hz;P[k+1]=hy+y*c-z*d;P[k+2]=hz+y*d+z*c
        const u=q.n[i+1],v=q.n[i+2];N[k+1]=u*c-v*d;N[k+2]=u*d+v*c
      }
    }
    // (each part notes its own run and strikes out nothing: with clearUpdateRanges() here the front gate took the sign's run away before the picture was drawn, and the STOP
    // arm stood out for the game but lay folded on the screen. three.js empties the list once it has loaded it; the question keeps it short while nobody draws the bus)
    for(const x of [p,n]){if(!x.updateRanges.some(r=>r.start===3*a&&r.count===3*(b-a)))x.addUpdateRange(3*a,3*(b-a));x.needsUpdate=true}
  }
}

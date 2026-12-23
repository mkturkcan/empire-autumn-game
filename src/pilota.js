// How the rivals drive the real roads: the racing line of traiettoria.js,
// braking for the tightest part of the path ahead, room for whoever is
// alongside, and a pass only where a car's width is free. The fictional road
// keeps the lane-based driver in race.js.
import {lineAt,leanAt,bendAt} from './traiettoria.js'
import {LENGTH,PAVE,SPAN,clamp,curve,smooth,mix,random} from './route.js'
import {nextCorner} from './notes.js'

const {abs,cos,sin,ceil,max,min,round,sign,sqrt}=Math
// Car centre limits: all four wheels on the asphalt.
const EDGE=PAVE-1.07,ROOM=EDGE-.2      // .. with someone alongside, alone
const LENGTH_M=4.75                       // nose to tail, with a little air
// .. and the faster, the further from the edge.
const roomFor=(u,t)=>ROOM-.17*smooth(24,44,u)-.09*max(0,t.self.late)-.06*ploughed(t)+(t.fluff?.big?.6:0)
const width=b=>2.2+min(.95,1.5*abs(sin(b.yaw)))
const forward=t=>t.vel*cos(t.yaw)-t.sideVel*sin(t.yaw)
// A ploughed road has its grip in the wheel tracks (ride.js), half as much
// again as in the slush between them: keep a lane there, the right one
// unless passing, and forget the racing line.
const TRACK=1.97*SPAN
const ploughed=t=>(t.snow||0)*(1-t.lamps)
const swing=t=>(1-.06*t.rain)*(1-ploughed(t))*t.self.reach
// Five people, five ways round a bend.
//   reach  share of the racing line's width he uses
//   turn   metres early (-) or late (+) into the bend; bias: off the line
//   late   +1 brakes last and hardest, -1 early and gently
//   quick, push  pace in the bends and on the straights: they even the five
//          cars out, so that each of them wins now and then
//   nerve  seconds with a car in the mirrors before he makes a mistake
//   untidy how often he makes one without any help
export const manner=[
  {reach:1,turn:0,bias:.08,late:.1,quick:.95,push:.93,nerve:15,untidy:.1},      // J. Mercer: by the book
  {reach:1,turn:5,bias:-.08,late:1,quick:.965,push:.955,nerve:11,untidy:.24},   // K. Doyle: last of the late brakers
  {reach:.93,turn:-6,bias:.16,late:-.6,quick:1.02,push:1.2,nerve:13,untidy:.16},  // T. Walsh: lets the old car flow
  {reach:1,turn:3,bias:-.04,late:.6,quick:.94,push:.905,nerve:8,untidy:.34},      // R. Hayes: quick and untidy
  {reach:.8,turn:-3,bias:.2,late:-.25,quick:1.03,push:1.12,nerve:19,untidy:.06,guard:1} // D. Brennan: gives nothing away
]
// Each race is a new day: a little faster or slower, better in other bends.
let races=0
export function character(t,seed=races++){
  const self=t.self=manner[t.grid-1],r=t.rand=random(977*t.grid+7919*seed)
  t.bias=self.bias*SPAN;t.turnIn=self.turn
  t.day=seed?r()*6.283:0
  // Those who start further back are a touch quicker: places change.
  const form=(seed?1+(r()-.5)*.016:1)*(1+.005*((t.slot??2)-2))
  t.mood=self.quick*form
  t.power=min(1,t.power*(self.push*form)**2);t.desired*=self.push*form
  t.reaction*=.75+.5*r()
  t.wall=null;t.lull=0;t.wait=0;t.tell=''
  t.fluff=null;t.press=0;t.due=false;t.seen=-1;t.patience=self.nerve*(.6+.8*r());t.slips=0;t.locked=0
}
// Nobody holds a line to the centimetre,
const waver=(t,d)=>SPAN*(.09*sin(d*.017+t.day)+.05*sin(d*.043+t.day*2.3))
// .. and after a mistake it is half a metre: out from the middle of the bend,
// back on the line fifty metres after it.
const astray=(t,d)=>{
  const e=t.fluff
  if(!e?.wide)return 0
  const c=e.c
  return -c.sign*e.wide*smooth(c.start-4,(c.start+c.end)/2+6,d)*(1-smooth(c.end+6,c.end+50,d))
}
const pathAt=(t,d,w)=>{const p=ploughed(t);return lineAt(d+t.turnIn)*w+(t.bias+waver(t,d))*(1-.75*p)+(t.half||1)*TRACK*p+astray(t,d)}
const bendOn=(d,w)=>w===1?bendAt(d):curve(d)+(bendAt(d)-curve(d))*w
// What a sensible driver asks of the tyres: a little less in the wet, three
// quarters in the wheel tracks of a ploughed road. Braking distances grow.
export const gripFactor=t=>{
  const shade=1-.53*t.lamps
  // In a storm he keeps something in hand for the gusts.
  return (1-.075*t.wetness*shade-.02*t.rain-.035*(t.storm||0)*shade)*(1-.25*(t.snow||0)*shade)
}

// The bend that a car feels which is kept to its strip of the road and may not take the racing line. The roads are surveyed ones, with kinks of three
// degrees within fifteen metres: those it cuts with half a metre of room. Taken as they are in the plan, a rival who had just made room for the player
// braked from 30 m/s to 17 for one of them, right in front of him.
let firm=null
const felt=d=>{
  if(!firm){
    firm=new Float32Array(ceil(LENGTH/4)+2)
    for(let i=0;i<firm.length;i++){
      let sum=0,most=0
      for(let q=-16;q<=16;q+=4){const k=curve(i*4+q);sum+=k;most=max(most,abs(k))}
      // (turned by a over 36 m with .4 m of room: 36² a² / 3.2)
      const a=abs(sum)/9;firm[i]=min(most,max(a,405*a*a))
    }
  }
  return firm[clamp(round(d/4),0,firm.length-1)]
}

// Highest speed from which every bend of the next 250 m can still be made.
// base: how fast he is altogether, dare: how much of it he dares in the bends and on the brakes (duello.js).
export function paceOn(t,level,base=1,dare=1){
  const p=t.driver,u=max(0,t.speed),g=gripFactor(t),e=t.fluff
  // Diving past somebody he leaves it later still; on snow nobody does.
  const late=(t.self.late+(t.attack?.35:0))*(1-.6*ploughed(t))
  // The classic car corners slower than the others, whoever drives it, and
  // on its narrow tyres loses more to them on snow.
  const grip=max(2.4,p.grip-3.3+2.5*level)*g/(t.car.pace??1)**2/max(1,t.car.pace??1)**(law.old*ploughed(t))*mix(t.mood,min(.97,t.mood),ploughed(t))**2,brake=(p.brake-.9+2.4*level)*g*(1+.28*late)
  const margin=(5+u*.21)*(1-.16*late)-(e?.deep||0)*(4+u*.13)+(e?.early||0)*(6+u*.3)
  // Off the line (side by side, passing) the road's own curve counts for the
  // next stretch; further on the car will be back on its path.
  const w=swing(t),off=w?clamp((abs(t.l-lineAt(t.d)*w)-.35)/1.2,0,1):0
  // (never more than the tyres of a road car hold in a fast man's hands, whatever the race would need)
  const all=min((base*dare)**2,max(1,(t.cling||8.4)*g/grip))
  // (with a director the difference lies in the bends: down a dry straight nobody goes at half speed because the race is a slow one)
  let limit=((t.pace?mix(1,base,mix(.35,1,min(1,t.snow||0))):base)*t.desired*mix(1,g,.5)*(1+.075*(t.over||0)+.045*(t.draft||0)))**2
  for(let i=0;i<=250;i+=5){
    const d=t.d+i
    const k=abs(bendOn(d,w));let tight=off&&i<70?mix(k,felt(d),off*(1-smooth(35,70,i))):k
    // Kept off the line further on by somebody beside him: that bend has to be
    // driven where there is room, on the road's own radius.
    if(i<90&&t.low<=t.high){
      const y=pathAt(t,d,w),miss=max(t.low-y,y-t.high)
      if(miss>0)tight=max(tight,mix(k,felt(d),min(1,miss/.7)))
    }
    if(k<8e-4&&tight<8e-4)continue
    // Nobody hits every corner the same: a few percent, per driver and place.
    const form=1+.035*sin(p.phase+t.day+d*.0063)+.022*sin(p.phase*2.7+t.day*1.7+d*.018)
    if(k>=8e-4)limit=min(limit,all*(grip*form/k+2*brake*max(0,i-margin)))
    // (Off his line, beside somebody or pushed over to one side, he has the rest of his tyres for it, which he does not use on his own line in a slow race.
    // Before that he braked by a third in the middle of a bend, with the player right behind him.)
    if(tight>k)limit=min(limit,(t.pace?max(all,1):all)*(grip*form/max(8e-4,tight)+2*brake*max(0,i-margin)))
  }
  // Running wide: off the throttle until the car is back inside.
  const wide=abs(t.l)>ROOM+.12&&t.lat*t.l>0?.92-.1*(t.snow||0):1
  // Out of shape after a mistake: a little slower until he has it together.
  return sqrt(limit)*wide*(e?.wide&&t.d>(e.c.start+e.c.end)/2?t.gift?.86:.955:1)
}

// Small mistakes, always harmless: too late on the brakes and wide, too early
// on them, the tail out on the way back to the throttle, a missed gear. Some
// come by themselves, most from a car that will not go away behind; that is
// the door a player waits for. Decided once for every bend, before the
// braking for it begins. Nobody makes one beside another car, or right in
// front of one.
function slipUp(s,t,level){
  const e=t.fluff
  if(e){
    if(t.d>e.out||t.time>e.until)t.fluff=null
    return
  }
  let front=99,back=99
  for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d
    if(dz>0)front=min(front,dz)
    else back=min(back,-dz)
  }
  t.press=back<27?t.press+.078:max(0,t.press-.05)
  if(t.press>t.patience*(1+.5*level))t.due=true
  // The one that the race asks for (duello.js) comes with the other car right behind him too: then he only runs wide, without a touch of the brakes, and
  // the inside is free.
  const near=back<8.5
  if(t.d-t.start<140||t.time<5||front<9||near&&!(t.due&&t.gift&&back>5.6)||t.attack||s.finishLine-t.d<90)return
  const c=nextCorner(t.d,120)
  if(!c){
    // No bend to get wrong: a missed gear on the straight.
    if(t.due&&back>11&&t.vel>18&&!(t.car.speed===250&&t.id===8)){
      t.fluff={miss:1,until:t.time+.42+.2*t.rand(),out:Infinity}
      done(t)
    }
    return
  }
  if(c.start===t.seen||c.distance<30||c.radius>170)return
  t.seen=c.start
  if(!t.due&&t.rand()>t.self.untidy*(1.25-.5*level)*(1+.5*t.wetness+.4*(t.snow||0)))return
  const white=ploughed(t)>.4,pick=t.rand(),out=c.end+55,until=t.time+14
  // slow: the wheels find no hold on the way out, and the speed is missing all the way down the next straight. big: with two wheels in the leaves.
  if(t.big===1){t.big=2;t.fluff={deep:near?0:white?.4:1.1,wide:(white?.45:1.05)*SPAN,slow:1,big:1,c,out,until}}
  else if(near||t.gift)t.fluff={deep:near||white?0:.5,wide:(white?.3:.55+.15*t.rand())*SPAN,slow:1,c,out,until}
  else if(back<16&&pick<.25||white&&pick<.4)t.fluff={early:.8,c,out:c.start+5,until}
  else if(pick<.72||white||front<22)t.fluff={deep:front<22?0:white?.35:1,wide:(white?.16:.5+.2*t.rand())*SPAN,c,out,until}
  else t.fluff={tail:1,c,out,until}
  done(t)
}
const done=t=>{t.due=false;t.press=0;t.slips++;t.patience=t.self.nerve*(.8+.8*t.rand())}
// .. and what a mistake does to the pedals, every tick.
export function fumble(t,input){
  const e=t.fluff
  t.locked=0
  if(!e)return
  if(e.miss)input.throttle=0
  if(e.slow&&t.d>e.c.end-8&&t.d<e.c.end+(e.big?36:26))input.throttle=min(input.throttle,.2)
  if(e.deep>.5&&input.brake>.45)t.locked=.45
  // Told when it shows, not when it is decided.
  if(!e.told&&(e.miss||e.wide&&t.d>(e.c.start+e.c.end)/2||e.kick)){e.told=true;t.tell=e.miss?'misses a gear':e.kick?'loses the tail':'runs wide'}
  if(e.tail){
    // The tail steps out as the power comes back, and is caught.
    const from=e.c.end-6
    if(!e.kick&&t.d>from){e.kick=t.time;e.out=t.d+45}
    if(e.kick&&t.time-e.kick<.3){input.hand=.55;input.throttle=min(1,input.throttle+.2)}
  }
}

// Is the strip at offset x free of everyone but `leader` for a pass?
function free(s,t,x,gap,leader){
  if(abs(x)>EDGE)return false
  for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b===leader||b.finished)continue
    const dz=b.d-t.d
    if(dz< -LENGTH_M-2-max(0,forward(b)-t.vel)*1.4||dz>gap+LENGTH_M+9)continue
    if(abs(b.l-x)<width(b)+.1)return false
  }
  return true
}

// The pace when only the strip from low to high is his.
const within=(t,level,low,high)=>{
  const a=t.low,b=t.high
  t.low=low;t.high=high
  const v=paceOn(t,level)
  t.low=a;t.high=b
  return v
}
// Taking a side early costs the racing line: through an S-bend at half the
// speed, and the car he wanted to pass is gone. Worth it from close by, or
// where the road is straight enough.
const worth=(t,level,q,x,share=.93)=>within(t,level,q>0?x:-EDGE,q>0?EDGE:x)>share*within(t,level,-EDGE,EDGE)

// Metres from d on where a car at this speed has nothing to do but go: no bend that asks for more than a steady hand.
const opening=(d,u)=>{const least=8.5/(u+5)**2;for(let i=0;i<=260;i+=10)if(felt(d+i)>least)return i;return 260}
// How fast the player has just taken this place, m/s (race.js keeps his time at every eighth metre). 0: he has not been here.
const his=(s,d)=>{
  const {player:o,from}=s.race,k=Math.floor((d-from)/8+.5),a=k>0?o.log?.[k-1]:0
  return a&&k<o.marks?16/max(.05,o.log[k+1]-a):0
}
export function think(s,t,level,band,dare=1){
  const race=s.race,u=max(0,t.speed),here=t.d
  slipUp(s,t,level)
  const mate=t.attack,off=mate?mate.b.d-here:0
  if(mate&&(t.time>mate.until&&!(t.bold>0&&mate.b===s&&abs(off)<LENGTH_M+2)||mate.b.finished||off< -LENGTH_M-1.5)){t.attack=null;if(off>4&&t.bold>0)t.rest=t.time+.8} // (it did not work: back into the slipstream first)
  else if(mate&&off>LENGTH_M+5&&(off>24+u*.3||!worth(t,level,mate.q,mate.b.l+mate.q*width(mate.b)))){
    t.attack=null;t.low=-EDGE;t.high=EDGE;t.rest=t.time+.9
  }
  let open=paceOn(t,level,band/(race.carPace||1),dare)
  // Whoever is behind the player has seen him take this very bend a second ago: what he did there, they can do too, a few percent more or less as the
  // race asks for it (duello.js). So they stay in his mirrors on a fast road and on a slow one. Never more than the tyres hold, and nobody waits for
  // him when he is off his pace.
  const lead=s.d-here,normal=open,going=t.bold>0&&(t.attack?.b===s||lead>-LENGTH_M-2&&lead<LENGTH_M+2)
  if(race.regia&&lead>-10&&(t.gap??-9)>-4.5&&!t.fluff&&!s.finished&&!s.wrecked){
    // (right beside or behind him there is no mark yet: then it is what he does now)
    const seen=lead>3&&his(s,here+u*.25)||(lead>3?lead<14+u*.3:t.bold>0||lead>-2)&&s.vel||0
    // (and once he has pulled out to go by, he goes)
    if(seen>6)open=clamp(seen*(t.bold>0?going?1.2:1.045+.075*smooth(.35,1.2,-(t.gap||0)):t.push),.85*open,paceOn(t,level,1,going?1.5:1.6))
  }
  // Nobody who has not been sent forward sits beside his rear wheels: that would lock him in behind the car ahead. (Unless he has all but stopped.)
  if(race.regia&&!(t.bold>0)&&lead>-1&&lead<9.5&&!s.finished&&!s.wrecked&&s.vel>.7*normal&&here-t.start>120)open=min(open,max(4,s.vel-1.6))
  // Off the grid everybody holds their column, then folds into the line.
  const fold=smooth(35,120,here-t.start)
  t.half=t.attack?t.attack.q:t.hold&&t.time<t.hold.until?t.hold.q:1
  const room=roomFor(u,t),w=swing(t),at=d=>clamp(mix(t.side0*1.67*SPAN,pathAt(t,d,w),fold),-room,room)
  // On snow a car drifts a foot past the line it is given: pass only where
  // that foot is still asphalt.
  const brink=EDGE-law.foot*ploughed(t)
  let low=-EDGE,high=EDGE,target=open,leader=null,gap=Infinity,nose=-99
  // The player comes up much faster in the same lane. Whoever has his thumb on the key steers round nobody: over to the side where he is not, in good
  // time, and leave him the line he is on until he is by. Somebody who pulls out by himself is left alone.
  let roomL=-9,roomR=9
  if(race.regia&&!s.finished&&here-t.start>5&&(s.volo?.up||0)<1){
    const wild=race.regia.wild>.75,slow=1+.6*ploughed(t)
    const far=here-s.d,closing=s.vel-u,heads=s.l+clamp((s.lat||0)*.55,-1.1,1.1),need=width(s)+(wild?.65:.35),most=EDGE+.45
    // (whoever never brakes is given room before the next bend asks for the brakes: right behind them is too late)
    const comes=closing>(wild?2.2:3.5)&&(far-LENGTH_M)/closing<(wild?3.4*slow:1.7)&&(wild||(far-LENGTH_M)/closing>.45)||wild&&far<10+1.1*slow*u&&closing>-3
    // (somebody who does brake will brake for the next bend too. If it comes before he is by, I stay on my line: over on the other side I would have to go
    // through it at half the speed, right in front of him)
    const soon=wild||opening(here,s.vel)>(far+LENGTH_M)/max(1,closing)*u
    if(far>LENGTH_M-1&&far<110&&comes&&soon&&abs(t.l-heads)<need+.25||t.way&&t.time<t.way.until&&far>-LENGTH_M-1&&far<(wild?60:40)){
      // (no dance in the corridor: if he heads for that side himself, I stay on this one. But never across his bows when he is nearly here)
      if(!t.way||t.time>=t.way.until||(s.lat||0)*t.way.q>.7&&(t.l-heads)*t.way.q<.4&&(far-LENGTH_M)/max(1,closing)>1.2){
        // (never in front of somebody else who comes up even faster on that side. Anything else only decides how far over he gets.)
        const quiet=q=>{
          const x=clamp(heads+q*need,-EDGE,EDGE)
          for(const row of race.order){
            const b=row.car,dz=b?b.d-here:9
            if(b&&b!==t&&!b.finished&&dz<2&&dz> -LENGTH_M-2-1.4*max(0,forward(b)-u)&&abs(b.l-x)<width(b)+.1)return false
          }
          return true
        },can=q=>abs(heads+q*need)<=most,picks=!wild&&abs(s.lat||0)>.35&&abs(t.l-heads)<2,to=picks||abs(s.lat||0)>.7&&abs(t.l-heads)<2?-sign(s.lat):abs(t.l-heads)>.6?sign(t.l-heads):heads>0?-1:1
        // (he is on his way to one side already: then to the other one, or nowhere at all)
        const q=picks?can(to)&&quiet(to)?to:0:can(to)&&quiet(to)?to:can(-to)&&quiet(-to)?-to:quiet(to)&&!can(-to)?to:quiet(-to)&&!can(to)?-to:0
        t.way=q?{q,until:0}:null
      }
      if(t.way){
        if(far>LENGTH_M-1&&(closing>1||comes))t.way.until=t.time+.9
        t.attack=null
        if(t.way.q>0)roomL=min(heads+need,most)
        else roomR=max(heads-need,-most)
      }
    }
  }
  const way=race.regia&&t.way&&t.time<t.way.until
  t.haste=way?1:0
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-here
    // Another one comes past much faster: whoever is about to be passed does not cross over to his side now, neither for the bend nor in a mistake nor to
    // defend himself. (All the hard blows among them came from that.) Farther away from him he may go. Both count with where the other one is going.
    const drift=race.regia&&row.car?clamp((b.lat||0)*.5,-.8,.8):0,swift=race.regia&&row.car&&dz<0&&fold>=1&&!t.attack?forward(b)-u:0
    if(swift>3&&-dz-LENGTH_M<2.2*swift){const w=width(b)+.12;if(t.l>=b.l)low=max(low,min(t.l,b.l+drift+w));else high=min(high,max(t.l,b.l+drift-w))}
    // (how far back he looks: for the player a second and a half of what the one behind is quicker. Five metres are nothing at ten metres a second.)
    const back=race.regia&&b===s&&dz<0?max(5,min(30,1.5*(forward(b)-u))):5
    if(dz< -LENGTH_M-(b===s&&race.regia&&fold>=1?max(15,back):back)||dz>120)continue
    const need=width(b)+(row.car?0:.12),side=abs(t.l-b.l)
    // Someone quicker right behind: no more swinging across the road. Leave
    // him the side he has chosen and keep the other until he is by.
    if(dz<0&&dz> -LENGTH_M-back&&forward(b)>u+.7&&!t.attack&&!way&&!(race.regia&&t.bold>0)&&fold>=1&&t.time>(t.hold?.until??0))t.hold={q:b.attack?.b===t?-b.attack.q:side>.7?sign(t.l-b.l):t.l<0?-1:1,until:t.time+1.6}
    // Beside, or about to be: keep to my own side of him.
    // (much faster than he is and clear of him: past him on this side, no cutting in behind him at that speed)
    const more=u-forward(b),rush=race.regia&&more>5&&dz>0&&dz<LENGTH_M+4+1.3*more&&side>need-.3
    // (past the player he stays on his own side until there is a third of a second between them, on snow, where braking takes twice as long, half a second:
    // no folding in under his nose)
    const clear=b===s&&race.regia&&dz<0?clamp((ploughed(t)>.3?.5:.3)*s.vel,4,15):4
    if(abs(dz)<LENGTH_M||abs(dz)<LENGTH_M+clear&&side>need-.45||rush){
      // (beside the player: a car's width from where he is going, not from where he is; if need be with two wheels on the edge)
      const mine=b===s&&race.regia,to=mine?s.l+clamp((s.lat||0)*.45,-.9,.9):b.l+(rush?drift:0),room=mine?need+.22:need,most=mine?EDGE+.45:9
      // (.. and where the road has room, a hand's breadth more than has to be: in an S bend he drifts that far before he has caught the car again)
      const ease=mine?min(.35,max(0,EDGE-.15-(t.l<b.l?room-to:to+room))):0
      nose=max(nose,dz)
      if(t.l<b.l)high=min(high,max(to-room-ease,-most))
      else low=max(low,min(to+room+ease,most))
    }else if(dz>0&&dz<gap&&abs(at(b.d)-b.l)<need+.1){leader=b;gap=dz}
  }
  const sent=t.bold>0&&!!race.regia // (he goes for the player: no making room, no guarding)
  if(t.hold&&t.time<t.hold.until&&!t.attack&&!sent&&!way){
    // (only if nobody else is there: squeezed in between he would brake down to walking pace in the middle of the field)
    if(t.hold.q>0){if(high>=1.25*SPAN)low=max(low,1.25*SPAN)}
    else if(low<=-1.25*SPAN)high=min(high,-1.25*SPAN)
  }
  // Brennan's trade: he moves once, over to the side the other one is coming
  // up on, and stays there to the end of the bend. The other side is free.
  if(t.self.guard&&!t.attack&&!sent&&!way&&fold>=1&&!ploughed(t)){
    if(t.wall&&t.time>t.wall.until){t.wall=null;t.lull=t.time+3.5}
    if(!t.wall&&t.time>t.lull)for(const row of race.order){
      const b=row.car||s
      if(b===t||b.finished)continue
      const dz=b.d-here
      if(dz>-LENGTH_M-3||dz<-26||forward(b)<u-.4)continue
      const q=abs(b.l-t.l)>.5?sign(b.l-t.l):sign(curve(here+40)+curve(here+65))||1
      t.wall={q,until:t.time+2.4}
      break
    }
    if(t.wall&&(!t.hold||t.time>=t.hold.until||t.hold.q===t.wall.q)){
      if(t.wall.q>0)low=max(low,.95*SPAN)
      else high=min(high,-.95*SPAN)
    }
  }
  // The player has just been put back on the road (drive.js recover): whoever comes up from behind stays there for two seconds, on either side.
  const back=s.runTime-(s.back??-9)<2.2
  if(back&&t.attack?.b===s&&s.d-here>LENGTH_M)t.attack=null
  // Faster than the car in the way: pick a side while there is still road
  // to change over. The inside of the next bend wins, then the nearer side.
  // (off the grid only past somebody who has fallen asleep there)
  // Sent forward against the player (duello.js). A pass takes a run: he hangs back through the bend, shows himself in the mirrors on the side that is
  // free, keeps his boost, and goes for it as soon as the road opens far enough.
  // (beside him already, or right behind on the free side: that is the pass, no folding back into the line behind him. On snow only where the other track
  // is wide enough for him, and with more road ahead of him.)
  // (not on snow beside somebody who never touches the brake: at the next bend he would have him in the side)
  const calmly=!(race.regia?.wild>.75&&ploughed(t)>.3)
  if(sent&&calmly&&!t.attack&&!back&&fold>=1&&!t.fluff&&!way&&!s.wrecked&&lead>-LENGTH_M&&lead<LENGTH_M+7&&abs(t.l-s.l)>width(s)-.15&&u>s.vel-3&&abs(s.l+sign(t.l-s.l)*(width(s)+.3))<=brink+.12&&(lead<2.5||opening(here+lead,u)>(1.3+.5*ploughed(t))*u))
    t.attack={b:s,q:sign(t.l-s.l),run:1,until:t.time+4.2}
  // (.. and on snow, with a third car in front on that side there is no pass yet, but no reason either to brake and tuck in behind him: he keeps the side he has, on
  // snow the track he is in, and waits there)
  const beside=sent&&calmly&&ploughed(t)>.3&&!way&&!back&&fold>=1&&!s.wrecked&&lead>-LENGTH_M&&lead<LENGTH_M+4&&abs(t.l-s.l)>width(s)-.15&&u>s.vel-4&&abs(s.l+sign(t.l-s.l)*(width(s)+.3))<=brink+.12
  if(beside)t.hold={q:sign(t.l-s.l),until:t.time+.3}
  const hunt=t.bold>0&&leader===s&&!back&&fold>=1&&!t.fluff
  let ready=false
  if(hunt&&!t.attack){
    const need=width(s)+.3,enough=t.urge?2*u+10:2.5*u+16,can=q=>abs(s.l+q*need)<=brink&&free(s,t,s.l+q*need,gap-6,s)
    if(!can(t.side||0)||!t.side)t.side=[s.l>0?-1:1,s.l>0?1:-1].find(can)||0
    const now=opening(here+gap*.5,u)
    ready=now>=enough||opening(here+45,u)>=enough
    if(t.side&&now>=enough&&u>s.vel-(t.urge?4:2.5)&&t.time>(t.rest??0)&&gap<7+(now>4.4*u?.6:.38)*u)t.attack={b:s,q:t.side,run:1,until:t.time+5.6}
    else if(t.side&&now>45&&gap<34){if(t.side>0)low=max(low,min(s.l+1,brink));else high=min(high,max(s.l-1,-brink))}
  }
  if(leader&&!t.attack&&!(back&&leader===s)&&(here-t.start>40||t.time>1.3&&forward(leader)<1)&&t.time>(t.rest??0)){
    const v=forward(leader),gain=open-v,closing=u-v
    // Against the player he goes by what the race needs (duello.js): sent forward he tries it from further back and with less in hand, held back only past
    // somebody who has plainly slowed down.
    const bold=leader===s?t.bold||0:0
    // Among themselves they fight less in a race with a director: three abreast behind the player nobody gets anywhere. And whoever is sent forward is let go.
    const calm=race.regia&&leader!==s&&fold>=1
    if((bold<0?closing>4.5||gain>7:calm?!(leader.bold>0)&&!sent&&(gain>2.4||closing>2.2):gain>(bold?.1:.5)&&(!bold||u>s.vel-1.5)||closing>1)&&gap<16+max(0,closing)*2.6+u*(bold>0?.42:.25)){
      const inside=sign(curve(here+gap+25)+curve(here+gap+45)),need=width(leader)+(leader===s?.3:.16)
      let best=null,cost=Infinity
      for(const q of [-1,1]){
        const x=leader.l+q*need
        if(abs(x)>brink||!free(s,t,x,gap,leader))continue
        const c=abs(x-t.l)-(q===inside?.9:0)
        if(c<cost){cost=c;best=q}
      }
      if(best&&gap>LENGTH_M+5&&!worth(t,level,best,leader.l+best*need,bold>0?.86:.93)){best=null;t.rest=t.time+.4}
      if(best)t.attack={b:leader,q:best,until:t.time+(bold>0?4.6:3.4)}
    }
  }
  if(t.attack){
    const {b,q}=t.attack,need=width(b)+(b===s?.3:.16),x=b.l+q*need
    if(abs(x)>brink+.12||!free(s,t,clamp(x,-EDGE,EDGE),max(0,b.d-here-(t.attack.run?6:0)),b))t.attack=null
    else if(q>0)low=max(low,x)
    else high=min(high,x)
  }
  // Over to the side only as far as nobody else is there. If it is taken he keeps his lane and his speed: braking in front of him would be the worst.
  if(way){
    const a=max(low,roomL),b=min(high,roomR)
    if(a<=b){low=a;high=b}else if(low<=high){const x=clamp(t.way.q>0?high:low,low,high);low=high=x}
    if(low>high){low=high=clamp(t.l,-EDGE,EDGE)}
  }
  low=min(low,EDGE+(race.regia?.45:0));high=max(high,-EDGE-(race.regia?.45:0))
  // (only the edge of the road against the player beside him: two wheels on the edge then. Before that he counted as squeezed from both sides and
  // dropped to 5 m/s, and with somebody polite behind him the two crept along like that for fifty seconds.)
  if(race.regia&&low>high){if(low===-EDGE)low=high;else if(high===EDGE)high=low}
  t.low=low;t.high=high
  const lane=low<=high?clamp(at(here+u*.3),low,high):clamp(t.l,-EDGE,EDGE)
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-here
    if(dz<=0||dz>139)continue
    const v=forward(b),need=width(b),side=abs(t.l-b.l)
    // Clear of the player now is not enough: he may brake earlier than I do,
    // and where I catch up with him my line may lead right across his tail.
    const meet=b===s?u>v+.5?min(60,dz*u/(u-v)):dz:0
    const onLane=abs(lane-b.l)<need-.12||meet>0&&!t.attack&&!(beside&&b===s)&&fold>=1&&abs(at(here+meet)-b.l)<need-.12
    if(side>need-.12&&!onLane&&!(back&&b===s&&dz>LENGTH_M+1&&dz<80))continue
    // Service brake for the car ahead, with room for his emergency stop; it
    // releases as the new lane comes clear.
    const parked=1-smooth(1.6,6,v)
    const delta=dz-LENGTH_M-.8-7.5*parked
    const near=hunt&&b===s?ready||t.attack?.19:.4:.24
    const stop=sqrt(max(0,max(0,v)**2+15.2*max(0,delta-u*(near+.04))))
    const follow=max(0,v+(delta-near*u)*.95)
    const room=dz-5.25-2.37*max(0,need+.08-side)
    const creep=v>=0&&!onLane&&parked>0?clamp(room*.93,0,4.35)*parked:0
    target=min(target,max(creep,min(stop,follow)))
  }
  // Squeezed from both sides: lift and drop back rather than lean on anyone,
  // but keep rolling: three abreast into a hairpin used to end at a standstill.
  // (nobody is served by that if they are behind him)
  if(low>high&&!(race.regia&&nose>-99&&nose< -LENGTH_M+.3))target=min(target,max(5,u-2.5))
  // The run at him: a little more pressure than the button alone gives (race.js navigate), or beside him the two are equal all the way to the next bend.
  if(race.regia)t.surge=sent&&lead<34&&lead>-LENGTH_M-6&&(going||ready)&&!t.fluff?1:0
  t.held=!!leader&&gap<26&&target<open-.4;t.open=open
  t.targetSpeed=target
  t.targetLane=lane
  // Spare pressure: only where the road lets it out, and only for a place.
  t.wants=u>(t.attack?.run?14:20)&&open>u+(t.over>.2?.6:2.6)&&!t.fluff&&(!!t.attack||!!leader&&gap<34&&(!hunt||ready&&gap>10+.2*u&&t.charge>.55)||t.revenge>t.time)
  // Held up by the player for a second and a half: he shows his lights.
  t.wait=leader===s&&!t.attack&&gap<17&&open>u+1.5?t.wait+.078:max(0,t.wait-.04)
  if(t.wait>1.5&&t.time-t.flashAt>6){t.wait=0;t.flashAt=t.time}
}

// Steering wheel, every tick: the angle the path will ask for by the time
// the car has answered (some hundredths of a second), plus a share of the
// distance still missing. The assist in stepChassis turns the car back
// along the road, so the same angle is asked of it again.
// Gains: position, slope, course, lead (s). Found by random search over all
// six roads; a car on snow answers later and wants a calmer hand.
// On ploughed snow: foot, the strip (m) left free along the edge when passing;
// old, how much more the classic car holds back in the bends.
export const law={road:[1.67,2.1,1.06,1.74],snow:[.78,1.89,2.25,2.69],foot:.3,old:2.5}
export function steer(t,dt){
  const [near,ahead,hard,change]=ploughed(t)>.5?law.snow:law.road
  const u=max(3,t.vel),d=t.d+t.turnIn,w=swing(t),fold=smooth(35,120,t.d-t.start)
  // The path as far as the others leave room for it. Its slope is taken from
  // the cut path too: he straightens up before he reaches his limit, instead
  // of swinging half a metre past it.
  const room=roomFor(u,t),path=x=>clamp(mix(t.side0*1.67*SPAN,pathAt(t,x,w),fold),-room,room),aim=x=>t.low<=t.high?clamp(path(x),t.low,t.high):t.targetLane
  const want=aim(t.d+u*.03),on=want===path(t.d+u*.03)?fold:0,soon=t.d+u*.15,later=t.d+u*.4
  t.lane+=(want-t.lane)*(1-Math.exp(-dt*(on?9:t.haste?change*2.2:change)))
  const tilt=x=>(aim(x+3)-aim(x-3))/6,now=tilt(soon),next=tilt(later)
  const lead=path(later)===aim(later)?now:abs(next)<abs(now)?next:now
  const slope=lead+clamp((t.lane-t.l)*near/u,-.13,.13)
  const course=t.yaw+Math.atan2(t.sideVel,max(3,abs(t.vel)))
  const most=min(u*.17,gripFactor(t)*13.5/u)
  const turn=(ahead*slope+hard*(slope-course)+(bendAt(d+u*.12)-curve(t.d+u*.12))*w*u*on*.33)/most
  return clamp(turn,-1,1)
}

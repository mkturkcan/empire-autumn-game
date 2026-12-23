// Drives on a real road, with keys pressed a fifth of a second late, as a person presses them: what a bench on a flat spot does not show.
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.__route='whiteface'
const {Drive,TICK}=await import('../src/drive.js'),{LENGTH,SPAN,curve,sprints}=await import('../src/route.js'),{lineup}=await import('../src/motor.js'),{Solidi}=await import('../src/solidi.js')
const {abs,atan2,max,min,sign,sqrt}=Math,KM=LENGTH/1e4

// Keeps to the right lane with a key that is down or up. share: brakes for the bend ahead, as much of the grip a car of today has; 0: never lifts.
function hands(s,share){
  const line=[];let key=0,held=0,gas=1,stop=0,old={turn:0,throttle:1}
  return ()=>{
    const v=max(1,s.vel),look=v*.8+3;let bend=0;for(let i=0;i<4;i++)bend+=curve(s.d+look*(i+.5)/4)/4
    const e=1.25*SPAN-(s.l+(s.yaw+atan2(s.sideVel,v))*look+.5*(s.rot/max(3,v)-bend)*look*look),want=abs(e)>(key?.25:.55)?sign(e):0
    held+=TICK;if(want!==key&&held>.09){key=want;held=0}
    if(share){const w=s.weather,side=(w===4?2.2:w===2?5.5:6.2)*share,slow=w===4?1.8:w===2?4:4.5;let to=60
      for(let i=0;i<v*3.4+16;i+=4){const c=abs(curve(s.d+i));if(c>4e-4)to=min(to,sqrt(side/c+2*slow*max(0,i-v*.35-4)))}
      if(v>to+1.8)stop=1;else if(v<to+.3)stop=0;if(v<to-.9)gas=1;else if(v>to-.1)gas=0}
    line.push({turn:key,throttle:stop?0:gas,brake:stop});return line.length>24?old=line.shift():old
  }
}
const place=(car,weather,assist)=>{const s=new Drive(()=>{});s.fisica=1;s.trafficEnabled=false;s.assist=assist;s.weather=weather;s.select(car);s.solidi=new Solidi({grove:()=>null,parked:null,scene:null});return s}
function whole(car,weather,assist,share){
  const s=place(car,weather,assist),drive=hands(s,share);s.reset(0,'drive');s.started=true;s.countdown=0
  let t=0,second=0,off=0,lost=0,swings=0,side=0,calm=0
  while(s.d<LENGTH-30&&t<900){
    s.tick(drive());t+=TICK;if(t>=second){second++;s.solidi.update(s.d,true)}
    const b=-atan2(s.sideVel,max(4,s.vel))*57.3
    if(s.vel>8){if(abs(b)>5){if(side&&sign(b)!==side)swings++;side=sign(b);calm=0}else if(abs(b)<1.2&&(calm+=TICK)>.5)side=0}
    lost=abs(s.l)>8||s.wrecked||s.vel<1&&t>6?lost+TICK:0;if(lost>2.5){off++;lost=0;s.recover();s.vel=max(s.vel,12)}
  }
  return {t,off,swings:swings/KM}
}

test('On Sport, a careful driver with keys keeps the loose ones on the road, dry and in rain',()=>{
  for(const car of [2,9])for(const weather of [3,2]){const r=whole(car,weather,'sport',1);assert.equal(r.off,0,lineup[car].name+' in weather '+weather+' left the road '+r.off+' times')}
})

test('On Sport, the quick ones do not swing from side to side under a key pressed a fifth of a second late',()=>{
  for(const car of [15,1])for(const share of [1,1.45]){const r=whole(car,3,'sport',share);assert.ok(r.off===0&&r.swings<6,lineup[car].name+' swings '+r.swings.toFixed(1)+' times in 10 km, off the road '+r.off)}
})

test('Uphill on snow with driven front wheels: whoever saws at the key all the way still gets out of first gear',()=>{
  for(const car of [7,23]){
    const s=place(car,4,'tour'),c=2,drive=hands(s,0);s.reset(sprints[c].start,'trial',c);s.started=true;s.countdown=0
    let t=0,first=0;while(t<200&&s.d<sprints[c].finish){s.tick(drive());t+=TICK;if(t>10&&s.gear<2)first+=TICK}
    assert.ok(first<20,lineup[car].name+' stays in first gear for '+first.toFixed(0)+' of '+t.toFixed(0)+' s')
  }
})

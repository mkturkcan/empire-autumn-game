// The five drivers among themselves: whoever is about to be passed by somebody much faster does not cross over to his side, and the faster one leaves room
// for where the other one is going. (Every hard blow between two rivals in 257 simulated races came from that, up to 6.6 m/s.)
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny86'
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {Drive,TICK}=await import('../src/drive.js')
const {Brio}=await import('../src/brio.js')
const {curve,SPAN}=await import('../src/route.js')

const {abs,min}=Math
// Two of them on a straight, far from the player and the others: the slow one ahead on one side, the fast one behind him on the other.
function meet({side,faster,gap,drift=0,mistake=false,wild=.9}){
  const s=new Drive(()=>{});s.brio=new Brio(s);s.trafficEnabled=false;s.fisica=1;s.weather=3;s.difficulty=1;s.raceSeed=3;s.form=1.1;s.select(0);s.reset(0,'race',0)
  while(!s.started)s.tick({throttle:0},TICK)
  // (the straightest piece of the first sprint, clear of its start and finish)
  const bent=d=>Math.max(...[...Array(30)].map((_,i)=>abs(curve(d-60+i*10))))
  let d=s.start+350;for(let q=d;q<s.finishLine-420;q+=10)if(bent(q)<bent(d))d=q
  assert.ok(bent(d)<1/600,'no straight in this sprint any more')
  s.race.regia.wild=wild
  const [slow,fast,...others]=s.traffic,put=(t,at,l,v,lat)=>{t.d=at;t.l=t.lane=t.targetLane=l;t.vel=v;t.sideVel=0;t.yaw=lat/v;t.lat=lat;t.time=30;t.delay=0;t.attack=t.fluff=t.hold=null;t.due=false;t.patience=99}
  others.forEach((t,i)=>put(t,d+160+60*i,(i%2?1:-1)*1.2,25,0))
  put(slow,d,-side*1.1,25,drift*side);put(fast,d-gap,side*1.25,25+faster,-drift*side)
  // (his mistake carries him out of a bend that lies just behind him, over to the side the other one is coming up on)
  if(mistake)slow.fluff={wide:1.05*SPAN,c:{start:d-40,end:d+16,sign:-side,radius:80},out:d+90,until:slow.time+9}
  let near=9,blow=0
  for(let i=0;i<2.6/TICK;i++){
    const was=[slow.lastImpact,fast.lastImpact];s.tick({throttle:0},TICK)
    if([slow.lastImpact,fast.lastImpact].some((h,k)=>h&&h!==was[k]))blow=Math.max(blow,slow.lastImpact?.deltaV||0,fast.lastImpact?.deltaV||0)
    if(abs(fast.d-slow.d)<4.6)near=min(near,abs(fast.l-slow.l))
  }
  return {near,blow,by:fast.d-slow.d}
}

// (Two metres from middle to middle: a hand's breadth of air between two cars. Before the rule it was 1.45 to 1.87 m in these places.)
const apart=2
test('A mistake does not carry a slow driver across the bows of a much faster one',()=>{
  for(const side of [-1,1])for(const [faster,gap] of [[12,12],[15,12],[15,16]]){
    const r=meet({side,faster,gap,mistake:true}),where=`side ${side}, ${faster} m/s faster, ${gap} m behind: `
    assert.equal(r.blow,0,where+`blow of ${r.blow.toFixed(1)} m/s`)
    assert.ok(r.near>apart,where+`only ${r.near.toFixed(2)} m from middle to middle`)
    assert.ok(r.by>5,where+'he did not get past')
  }
})

test('Two who drift towards each other leave room for where the other one is going',()=>{
  for(const side of [-1,1])for(const [faster,gap] of [[15,12],[12,16]]){
    const r=meet({side,faster,gap,drift:1.1}),where=`side ${side}, ${faster} m/s faster, ${gap} m behind: `
    assert.equal(r.blow,0,where+`blow of ${r.blow.toFixed(1)} m/s`)
    assert.ok(r.near>apart,where+`only ${r.near.toFixed(2)} m from middle to middle`)
  }
})

// Whoever makes room for the player keeps his speed as far as the tyres allow it: the player is right behind him.
// One rival alone at this place, or with the player coming up 13 m/s faster in his lane. expect: how slow a race it is (1.35: the field goes easy on him).
function squeeze(at,company,expect=1.1){
  const s=new Drive(()=>{});s.brio=new Brio(s);s.trafficEnabled=false;s.fisica=1;s.weather=2;s.difficulty=1;s.raceSeed=3;s.form=1.1;s.select(0);s.reset(0,'race',0)
  while(!s.started)s.tick({throttle:0},TICK)
  const [t,...others]=s.traffic,put=(t,d,l,v)=>{t.d=d;t.l=t.lane=t.targetLane=l;t.vel=t.speed=v;t.sideVel=t.yaw=t.lat=0;t.time=30;t.delay=0;t.attack=t.fluff=t.hold=t.way=null;t.due=false;t.patience=99}
  others.forEach((o,i)=>put(o,s.finishLine-90-12*i,(i%2?1:-1)*1.4,1))
  t.base=t.dare=.985/expect;const pace=min(29,29*1.1/expect)
  put(t,at-62,.1,pace);s.race.regia.wild=.3
  if(company){s.d=at-96;s.l=0;s.yaw=0;s.sideVel=0}
  let least=99,over=0
  for(let i=0;i<2.4/TICK&&t.d<at+8;i++){s.race.regia.expect=expect;if(company){s.vel=pace+13;s.l=0;s.yaw=0}s.tick({throttle:.7},TICK);least=min(least,t.vel);over=Math.max(over,abs(t.l))}
  return {least,over}
}
const first=new Drive(()=>{});first.select(0);first.reset(0,'race',0)
const turn=(d,n)=>{let a=0;for(let q=-n;q<=n;q+=4)a+=curve(d+q)*4;return abs(a)}
const places=(want,apart=60)=>{const l=[];for(let d=first.start+400;d<first.finishLine-420;d+=4)if(want(d)&&!(d-l.at(-1)<apart))l.push(d);return l}

// (A surveyed road has kinks of three degrees within fifteen metres. On the racing line nobody notices them; whoever had moved over to one side took them for
// bends and braked from 30 m/s to 17.)
test('Whoever makes room for the player does not brake for a kink in the plan',()=>{
  // tight in the plan, hardly a turn over thirty metres, and no real bend near them
  const kinks=places(d=>abs(curve(d))>1/200&&turn(d,16)<.09&&turn(d+60,60)<.16)
  assert.ok(kinks.length>=2,'only '+kinks.length+' kinks in this sprint')
  let moved=0
  for(const at of kinks){const alone=squeeze(at,false),two=squeeze(at,true);if(two.over>.9)moved++;assert.ok(two.least>alone.least-4,`${at} m: ${two.least.toFixed(1)} m/s with the player behind him, ${alone.least.toFixed(1)} alone`)}
  assert.ok(moved,'nobody made room, so nothing was tested')
})

test('In a slow race he does not brake in the middle of a bend either, there is plenty left in his tyres',()=>{
  const bends=places(d=>turn(d,24)>.12&&turn(d,24)<.3,70)
  assert.ok(bends.length>=2,'only '+bends.length+' such bends in this sprint')
  let moved=0,lost=0
  for(const at of bends){const alone=squeeze(at,false,1.25),two=squeeze(at,true,1.25);if(two.over>.9)moved++;lost=Math.max(lost,alone.least-two.least)}
  assert.ok(moved,'nobody made room, so nothing was tested')
  assert.ok(lost<2,`${lost.toFixed(1)} m/s slower than alone`)
})

// The director judges how well the player drives. A drive as on paper: so much quicker or slower than the clean time, the five spread around him.
const {stage,direct,regole}=await import('../src/duello.js')
const mean=l=>l.reduce((a,b)=>a+b,0)/l.length
function drive({course,level,share,form=1.1,front=2,hits=0,luck=0,behind=0}){
  const s=new Drive(()=>{});s.brio=new Brio(s);s.trafficEnabled=false;s.fisica=1;s.weather=3;s.difficulty=level;s.raceSeed=5;s.form=form;s.select(0);s.reset(0,'race',course)
  while(!s.started)s.tick({throttle:0},TICK)
  if(behind)s.l=-1.2 // (in the lane of the first of them)
  const g=s.race.regia,dt=.1,long=g.at(s.finishLine)-g.at(s.start),log=[];g.luck=luck
  // (two in front of him unless said otherwise, the others behind, each half a second or so from the next)
  const gaps=s.traffic.map((t,i)=>i<front?.6+.8*i:-.5-.6*(i-front))
  for(let now=dt,need=0;need<long&&now<3*long;now+=dt){
    // (behind: he follows the first of them, who goes as fast as the director lets him, and loses that much on him)
    need+=dt/(behind&&now>8?behind*mean(s.traffic.map(t=>t.own/t.dare)):share);let d=s.d;while(g.at(d)-g.at(s.start)<need&&d<s.finishLine-1)d+=.5
    s.vel=(d-s.d)/dt||1;s.d=d;s.race.elapsed=now;s.throttle=.6;g.hits=hits
    s.traffic.forEach((t,i)=>{t.d=d+gaps[i]*s.vel;t.vel=t.speed=s.vel;t.l=i%2?1.5:-1.5;t.due=false;t.fluff=null;t.finished=false})
    s.race.order=[...s.traffic.map((car,i)=>({car,name:car.name,gap:gaps[i]})),s.race.player].sort((a,b)=>(b.car||s).d-(a.car||s).d);s.race.place=front+1
    direct(s,dt,row=>row.gap)
    log.push({p:(d-s.start)/(s.finishLine-s.start),due:s.traffic.map(t=>t.due),bold:s.traffic.map(t=>t.bold),win:g.due===1})
  }
  return {merit:g.merit,log,g}
}

test('The road does not decide who drives well: the same pace against what is usual for him is worth the same everywhere',()=>{
  for(const level of [0,1,2]){
    const usual=[0,1,2,3].map(course=>drive({course,level,share:1.1}).merit),quick=[0,1,2,3].map(course=>drive({course,level,share:1.02}).merit),slow=[0,1,2,3].map(course=>drive({course,level,share:1.2}).merit)
    const spread=l=>Math.max(...l)-min(...l),show=l=>l.map(x=>x.toFixed(2)).join(' ')
    for(const [name,l] of [['usual',usual],['quick',quick],['slow',slow]])assert.ok(spread(l)<.12,`level ${level}, ${name}: ${show(l)}`)
    usual.forEach((m,c)=>{assert.ok(quick[c]>m+.1,`level ${level}: quicker is worth more, ${show(quick)} against ${show(usual)}`);assert.ok(slow[c]<m-.1,`level ${level}: slower is worth less, ${show(slow)} against ${show(usual)}`)})
  }
})

test('Whoever drives better than usual is given the win on Club, whoever runs into others is not',()=>{
  const good=drive({course:0,level:0,share:1.0}),bad=drive({course:0,level:0,share:1.0,hits:3})
  assert.ok(good.log.at(-1).win,'merit '+good.merit.toFixed(2)+' of '+regole[0].need)
  assert.ok(!bad.log.at(-1).win,'merit '+bad.merit.toFixed(2)+' of '+regole[0].need)
})

test('Nobody goes on attacking a player who has fallen back far enough',()=>{
  const count=(l,from,to)=>l.log.filter(x=>x.p>from&&x.p<to&&x.bold.some(b=>b>0)).length
  for(const level of [0,1]){
    const lead=drive({course:0,level,share:1.25,front:0}),fourth=drive({course:0,level,share:1.25,front:3}),fifth=drive({course:0,level,share:1.25,front:4})
    assert.ok(count(lead,.5,1)>10,`level ${level}: the leader is not attacked`)
    assert.equal(count(fifth,.5,1),0,`level ${level}: attacked on fifth place`)
    assert.equal(count(fourth,.82,1),0,`level ${level}: attacked on fourth place at the end`)
    assert.ok(fourth.g.due<=3,'he is to end on the podium at the worst')
  }
})

test('Club ends kindly for whoever has all but earned the win: no more attacks, and one small mistake right in front of him',()=>{
  // (his luck puts him just below the line)
  const m=drive({course:0,level:0,share:1.1}).merit,near=drive({course:0,level:0,share:1.1,luck:regole[0].need-m-.08}),end=near.log.filter(x=>x.p>.86)
  assert.ok(end.length>20&&end.every(x=>!x.win),'the win is not simply given')
  assert.ok(end.every(x=>x.bold.every(b=>b<=0)),'nobody attacks him in the last seventh')
  assert.ok(near.log.some(x=>x.p>.8&&x.due.some(Boolean)),'somebody in front of him makes a mistake')
  const far=drive({course:0,level:0,share:1.1,front:0,luck:regole[0].need-m-.3})
  assert.ok(far.log.some(x=>x.p>.86&&x.bold.some(b=>b>0)),'whoever is far from it has to fight to the end')
  const n=drive({course:0,level:1,share:1.1}).merit,pro=drive({course:0,level:1,share:1.1,front:0,luck:regole[1].need-n-.08})
  assert.ok(pro.log.some(x=>x.p>.86&&x.bold.some(b=>b>0)),'on Pro nobody is that kind')
})

test('Somebody who follows politely does not make the field slower and slower, a slow driver on a free road is waited for',()=>{
  for(const level of [0,1,2]){
    const polite=drive({course:0,level,share:1.1,behind:1.04}).g.expect
    assert.ok(polite<1.28,`level ${level}: ${polite.toFixed(2)} of the clean time is expected of somebody who drives 1.1 when he can`)
  }
  const free=drive({course:0,level:0,share:1.5,front:0}).g.expect
  assert.ok(free>1.35,`only ${free.toFixed(2)} is expected of somebody who needs 1.5 on a free road`)
})

// (Before the rule he counted as squeezed from both sides, dropped to 5 m/s, and the two crept along together for fifty seconds.)
test('With the player close behind on one side and the edge of the road on the other he drives on',()=>{
  const at=places(d=>[...Array(26)].every((_,i)=>abs(curve(d-20+i*10))<1/500),200)
  assert.ok(at.length,'no straight in this sprint any more')
  for(const side of [-1,1]){
    const s=new Drive(()=>{});s.brio=new Brio(s);s.trafficEnabled=false;s.fisica=1;s.weather=3;s.difficulty=0;s.raceSeed=3;s.form=1.1;s.select(0);s.reset(0,'race',0)
    while(!s.started)s.tick({throttle:0},TICK)
    const [t,...others]=s.traffic,put=(t,d,l,v)=>{t.d=d;t.l=t.lane=t.targetLane=l;t.vel=t.speed=v;t.sideVel=t.yaw=t.lat=0;t.time=30;t.delay=0;t.attack=t.fluff=t.hold=t.way=null;t.due=false;t.patience=99}
    others.forEach((o,i)=>put(o,s.finishLine-90-12*i,(i%2?1:-1)*1.4,1))
    put(t,at[0]+7,side*3.05,12);s.d=at[0];s.race.regia.wild=.3
    for(let i=0;i<3/TICK;i++){s.d=t.d-7;s.l=side*.83;s.vel=t.vel;s.yaw=s.sideVel=0;s.tick({throttle:.4},TICK)}
    assert.ok(t.vel>17,`side ${side}: ${t.vel.toFixed(1)} m/s after three seconds, from 12`)
    assert.ok(abs(t.l)<3.75,`side ${side}: ${t.l.toFixed(2)} m from the middle`)
  }
})

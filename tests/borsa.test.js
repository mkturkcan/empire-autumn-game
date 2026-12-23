import test from 'node:test'
import assert from 'node:assert/strict'
import {Passo} from '../src/driving-resolution.js'
import {Borsa,soft,begin} from '../src/borsa.js'

// A made-up Mac: ms of the card at any size, ms more at the full size of the screen, ms for a million triangles of the trees; how thick the wood is changes on the way (wood).
// Passo judges every picture, Borsa every second, as in main.js.
const ENDS=[1.2e6,3e6,4.5e6]
function drive({fixed=2,each=14,corner=1.4,start=ENDS[1],secs=240,rate=60,hz=120,clock=true,scale=.7,wood=()=>1,cpu=4}){
  const p=new Passo(),b=new Borsa(),plan={floor:.5,maxScale:1,rate},beat=1000/hz,every=hz/rate,log=[]
  let now=0,s=scale,v=start,ring=[],silent=9,n=0,from=0,count=0,times=[],thirty=0
  while(now<secs*1000){
    const card=fixed+each*s*s+corner*Math.min(v,5e6*wood(now/1000))/1e6,dt=Math.max(every,Math.ceil(Math.max(card,cpu)/beat-1e-6))*beat
    if(silent-->0);else if(n%2){ring.push(card);times.push(card);if(ring.length>3)ring.shift()}
    now+=dt;n++;count++
    const next=p.step(now,dt/1000,s,plan,!clock?0:ring.length<3?-1:ring[1],cpu)
    if(next!==s){s=next;ring=[];silent=9}
    if(now-from<1160)continue
    const fps=1000*count/(now-from),was=v,ms=clock&&times.length?times.sort((a,b)=>a-b)[Math.floor(times.length*.85)]:0
    if(fps<.88*rate&&s<=plan.floor+.04&&v<=ENDS[0])thirty++
    v=b.beat(v,ENDS,(now-from)/1000,s,plan,ms,fps);if(v!==was)log.push([now/1000,was,v,s])
    from=now;count=0;times=[]
  }
  return {s,v,log,thirty}
}
const both=f=>{for(const clock of [true,false])f(clock)}
test('A strong Mac with a screen of its own size keeps all of its trees and a sharp picture',()=>both(clock=>{
  const a=drive({fixed:2,each:11,corner:1.2,clock})
  assert(a.v>=ENDS[1]&&a.s>=.72,JSON.stringify(a))
}))
test('Time that is left over goes into more trees, but only where the card has a clock that says so',()=>{
  assert.equal(drive({fixed:1.5,each:4,corner:.5}).v,ENDS[2])
  assert.equal(drive({fixed:1.5,each:4,corner:.5,clock:false}).v,ENDS[1])
})
test('On a large screen trees and points share the time: neither ends at its least',()=>both(clock=>{
  const a=drive({fixed:2,each:19,corner:1.6,clock})
  assert(a.v>1.3e6&&a.v<ENDS[1]&&a.s>.57,JSON.stringify(a))
}))
test('Where corners cost three times as much the trees give before the picture turns soft, and nobody gets thirty pictures a second for them',()=>both(clock=>{
  const a=drive({fixed:2,each:12,corner:4.2,clock})
  assert(a.v<2.4e6&&a.s>=soft(a.v,ENDS)-.04&&!a.thirty,JSON.stringify(a))
}))
test('The first seconds of a drive, when everything comes late, take no trees away',()=>{
  const b=new Borsa(),plan={floor:.5,maxScale:1,rate:60}
  for(let i=0;i<6;i++)assert.equal(b.beat(3e6,ENDS,1.2,.6,plan,20,40),3e6)
  let v=3e6;for(let i=0;i<4;i++)v=b.beat(v,ENDS,1.2,.6,plan,20,40)
  assert(v<3e6)
  b.rest();assert.equal(b.beat(v,ENDS,1.2,.6,plan,20,40),v)
  b.rest();assert(b.beat(v,ENDS,1.2,.5,plan,20,40)<v,'at the floor of the picture there is nothing to wait for')
})
test('It finds its place and stays there: hardly a change in the third and fourth minute',()=>both(clock=>{
  for(const corner of [1.2,1.8,2.4,3,3.6])for(const each of [7,9,12,16,20,26]){
    const a=drive({fixed:2,each,corner,clock}),later=a.log.filter(q=>q[0]>120)
    assert(later.length<=4,JSON.stringify([clock,corner,each,later,a.v,a.s]))
  }
}))
test('What a thick wood took comes back on the open road',()=>both(clock=>{
  const a=drive({fixed:2,each:11,corner:3,secs:240,clock,wood:t=>t<60?1:.2})
  assert(Math.min(...a.log.map(q=>q[2]))<2.7e6,'the wood took something: '+JSON.stringify(a.log))
  assert(a.v>=ENDS[1],JSON.stringify(a))
}))
test('A Mac that is too weak for all of it ends with the fewest trees; only then may it go to thirty',()=>{
  const a=drive({fixed:9,each:30,corner:3})
  assert.equal(a.v,ENDS[0]);assert(a.thirty>0)
})
test('The next visit begins half way between what is expected of the chip and what the last drive ended with',()=>{
  assert.equal(begin(ENDS,0),ENDS[1]);assert.equal(begin(ENDS,NaN),ENDS[1])
  const v=begin(ENDS,1.2e6);assert(v>1.8e6&&v<2e6);assert(begin(ENDS,4.5e6)>3.6e6);assert.equal(begin(ENDS,1e12),ENDS[2]);assert(begin(ENDS,1)>=ENDS[0])
})
test('A slow processor takes no trees away while the picture is large',()=>{
  assert.equal(drive({fixed:2,each:6,corner:1,cpu:22,scale:.9}).v,ENDS[1])
})

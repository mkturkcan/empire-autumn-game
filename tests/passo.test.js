import test from 'node:test'
import assert from 'node:assert/strict'
import {Passo,resolutionPlan} from '../src/driving-resolution.js'
import {refined} from '../src/dettaglio.js'

// A made-up machine: a card (ms at any size, ms more at full size), a processor, a screen. The card's clock begins anew after every step and
// needs some pictures to say something, as WorkTimer does.
function drive({hz=120,rate=60,fixed=4,each=10,cpu=()=>4,secs=40,clock=true,start=.7,floor=.5,load=()=>1,hitch=()=>0}){
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const p=new Passo(),plan={floor,maxScale:1,rate},beat=1000/hz,every=Math.max(1,Math.round(hz/rate)),steps=[]
  let now=0,s=start,late=0,n=0,ring=[],silent=9
  while(now<secs*1000){
    const t=now/1000,card=(fixed+each*s*s)*load(t),work=cpu(t),dt=Math.max(every,Math.ceil(Math.max(card,work+hitch(t,rnd))/beat-1e-6))*beat
    if(silent-->0);else if(n%2){ring.push(card);if(ring.length>3)ring.shift()}
    now+=dt;n++;if(dt>every*beat*1.3)late++
    const next=p.step(now,dt/1000,s,plan,!clock?0:ring.length<3?-1:ring[1],work)
    if(next!==s){steps.push([now/1000,s,next]);s=next;ring=[];silent=9}
  }
  return {s,late:late/n,steps,low:Math.min(start,...steps.map(q=>q[2]))}
}
test('The light game never draws fewer points because the processor is late',()=>{
  for(const clock of [true,false]){
    const a=drive({fixed:3,each:6,clock,cpu:t=>t>5?22:5})
    assert(a.late>.5,'the pictures are late in this one')
    assert(a.low>=.7,`clock ${clock}: went down to ${a.low}`)
  }
})
test('A card that is too slow gets a smaller picture within a second or so, and time that comes free is used',()=>{
  for(const clock of [true,false])for(const hz of [60,120]){
    const slow=drive({hz,fixed:7,each:24,clock})
    assert(slow.steps[0][0]<1.6&&slow.steps[0][2]<.7&&slow.late<.04,JSON.stringify([clock,hz,slow.late,slow.steps[0]]))
    const rain=drive({hz,fixed:5,each:9,load:t=>t>15&&t<30?1.6:1,start:.9,secs:90,clock})
    assert(rain.low<.95&&rain.s>.95,JSON.stringify([clock,hz,rain.low,rain.s]))
  }
})
test('Single hitches and a clock that has not spoken yet change nothing',()=>{
  assert.deepEqual(drive({fixed:3,each:8,start:1,hitch:(t,r)=>r()<.02?60:0}).steps,[])
  const p=new Passo();let s=.8
  for(let i=1;i<200;i++)s=p.step(i*40,.04,s,{floor:.5,maxScale:1,rate:60},-1,5)
  assert.equal(s,.8)
})
test('The late programs and trees of the first seconds do not take the points away',()=>{
  for(const clock of [true,false])for(const hz of [60,120]){
    const a=drive({hz,fixed:3,each:9,start:.6,floor:.42,secs:20,clock,hitch:(t,r)=>t<15&&r()<.16?60+80*r():0})
    assert(a.low>=.6,JSON.stringify([clock,hz,a.low,a.steps.slice(0,4)]))
    assert(!clock||a.s>.8,JSON.stringify([clock,hz,a.s])) // (without a clock it climbs in small steps, three seconds each)
  }
})
test('The ends of the plan hold, and one value for both is taken at once',()=>{
  const p=new Passo(),profile={pixels:8.3e6,scale:1,output:8.3e6,rich:true,lavish:true,lite:true},plan=resolutionPlan(profile,1728,1117,2,60,3)
  assert(plan.passo&&plan.floor<=.5&&plan.initial>=.55&&plan.initial<=.67&&plan.maxScale===1)
  assert.equal(p.step(5000,.016,.7,{floor:.4,maxScale:.4,rate:60},5,5),.4)
})
test('Every lookup of a program can be drawn finer, whatever it looks like',()=>{
  const s='precision highp float;\nuniform sampler2D a,b[2];uniform highp sampler2DArray h;uniform sampler2DShadow s;uniform highp usampler2D w;vec4 f(sampler2D q,vec2 u){return texture2D(q,u+texture(a,u).xy);}'
  const r=t=>refined(s+t).slice(refined(s).length)
  assert(refined(s).startsWith('precision highp float;\nuniform highp vec2 finezza;\nuniform sampler2D a'))
  assert(refined(s).endsWith('return texture2D(q,u+texture(a,u,finezza.x).xy,finezza.x);}'))
  assert.equal(r('texture2D(b[1],uv,-.5)'),'texture2D(b[1],uv,finezza.x+(-.5))')
  assert.equal(r('texture(h,vec3(uv,mix(1.,2.,x)))'),'texture(h,vec3(uv,mix(1.,2.,x)),finezza.x)')
  assert.equal(r('textureGrad(a,uv,dx,dy)'),'textureGrad(a,uv,(dx)*finezza.y,(dy)*finezza.y)')
  for(const t of ['texture(s,p)','texture(w,uv)','textureLod(a,uv,0.)','texelFetch(a,at,0)'])assert.equal(r(t),t)
})

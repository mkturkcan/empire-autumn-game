// The loading bar on a clock of its own: it follows the real progress, never
// stands still, never falls and never promises more than what is in hand.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {attesa,creep} from '../src/attesa.js'

// The bar as the compositor sees it: the last keyframes handed over, and none
// of the script's own steps.
function stage(){
  let t=0
  const s={label:{},shown:[],at:0,film:null,now:()=>t}
  const fill={parentNode:{classList:{add:()=>{}}},animate(frames,{duration}){return s.film={frames,duration:duration/1e3,from:t,cancel(){}}}}
  s.root={hidden:false,classList:{contains:()=>false},style:{setProperty:(name,v)=>{assert.equal(name,'--loaded');s.number=+v}},querySelector:()=>fill}
  s.bar=()=>{
    const {frames,duration,from}=s.film,x=Math.min(1,(t-from)/duration),i=Math.max(1,frames.findIndex(f=>f.offset>=x)),a=frames[i-1],b=frames[i],v=f=>+f.transform.slice(7,-1)
    return v(a)+(v(b)-v(a))*(x-a.offset)/(b.offset-a.offset)
  }
  // Time passes; the script sleeps, as it does while the driver holds the page.
  s.pass=seconds=>{for(let i=0;i<seconds*20;i++){t+=.05;s.shown.push([t,s.bar()])}}
  return s
}
test('The loading bar never stands still, falls or runs ahead, though the news comes in lumps',()=>{
  const s=stage(),report=attesa(s.root,s.label,false,s.now),tops=[]
  const tell=(v,text,next)=>{report(v,text,next);tops.push([s.now(),.03+.97*Math.min(1,next??v+.04)])}
  tell(0,'Opening the route');assert(Math.abs(s.bar()-.03)<1e-4)
  s.pass(2);tell(.05,'Loading the landscape');s.pass(3);tell(.1,'Preparing the light',.1)
  // Linking: long programs first, then many short ones, one long one at the end.
  tell(.1,'Preparing the light',.3);s.pass(9);tell(.27,'Preparing the light',.5);s.pass(6);tell(.5,'Preparing the light',.62)
  for(let i=1;i<=10;i++){s.pass(.4);tell(.5+.025*i,'Preparing the light',Math.min(.95,.62+.025*i))}
  s.pass(11);tell(.95,'Ready at Haines Falls',.99);s.pass(2.4)
  assert(s.bar()<.995&&s.number<.995)
  tell(1,'Ready at Haines Falls');s.pass(1);assert(s.bar()>.999);assert.equal(s.number,1)
  const path=s.shown.slice(0,-20)
  for(let i=1;i<s.shown.length;i++)assert(s.shown[i][1]>=s.shown[i-1][1]-1e-5,'falls at '+s.shown[i][0])
  // In every second and a half it moves on by a pixel at least (the bar is 450 px wide at 1920).
  for(let i=30;i<path.length;i++)assert(path[i][1]-path[i-30][1]>1/450,'stands still at '+path[i][0].toFixed(1)+' s, '+path[i][1].toFixed(3))
  for(const [t,v] of path){const top=tops.filter(a=>a[0]<=t+1e-6).at(-1)[1];assert(v<=top+.002||v<=tops.filter(a=>a[0]<=t+1e-6).reduce((m,a)=>Math.max(m,a[1]),0)+.002,'runs ahead at '+t)}
  assert.equal(s.label.textContent,'Ready at Haines Falls')
})
test('What has been done shows within half a second, late news of an earlier stage is ignored',()=>{
  const s=stage(),report=attesa(s.root,s.label,false,s.now)
  report(0,'Opening the route');s.pass(1);report(.6,'Preparing the light',.7);s.pass(.5)
  assert(s.bar()>.03+.97*.55);report(.08,'Loading the landscape');assert.equal(s.label.textContent,'Preparing the light')
  // Nothing at all for half a minute: still under the mark, still moving.
  s.pass(4);const a=s.bar();s.pass(18);const b=s.bar();assert(b>a&&b<=.03+.97*.7+1e-4)
})
test('The offline copy goes on where its unpacking ended; without animations the bar steps',()=>{
  const values=[],label={},root={style:{setProperty:(name,v)=>{assert.equal(name,'--loaded');values.push(+v)}}},report=attesa(root,label,true)
  for(const n of [0,.054,.03,.55,.49,.82,.97,1,1.08])report(n,n<.95?'Loading':'Ready')
  assert.equal(values[0],.21);assert.equal(values.at(-1),1);assert.equal(label.textContent,'Ready')
  assert.deepEqual(values,[...values].sort((a,b)=>a-b))
})
test('The number beside the bar says what the bar shows',()=>{
  const said={},style=k=>({setProperty:(name,v)=>{assert.equal(name,'--loaded');said[k]=+v}}),bar={parentNode:{style:style('bar')}},number={style:style('number')}
  const report=attesa({hidden:false,classList:{contains:()=>false},querySelector:s=>s==='.loadNumber'?number:bar},{},false)
  for(const v of [0,.3,.8,1]){report(v,'Loading');assert.equal(said.number,said.bar);assert(said.bar>=v)}
})
test('The same news again and again does not start the film anew, and small steps are not lost',()=>{
  const s=stage(),fill=s.root.querySelector(),film=fill.animate;let films=0;fill.animate=(...a)=>{films++;return film(...a)}
  const report=attesa(s.root,s.label,false,s.now)
  report(.9,'Lighting the road');s.pass(2);films=0
  // The first picture: ten seconds without anything new, asked 80 times a second; then 200 programs, one after the other.
  for(let i=0;i<200;i++){for(let k=0;k<4;k++)report(.95,'Drawing the first view');s.pass(.05)}
  assert(films<=12,films+' films for the same news');assert.equal(s.label.textContent,'Drawing the first view')
  films=0;for(let i=1;i<=200;i++){report(.95+.049*i/200,'Drawing the first view');s.pass(.05)}
  assert(films<=30&&s.bar()>.03+.97*.985,films+' films, the bar at '+s.bar())
  report(1,'Ready');s.pass(1);assert(s.bar()>.999)
})
test('The curve starts where the bar stands and ends under the mark',()=>{
  const o={p:.2,s:.4,v:.03,top:.6}
  assert.equal(creep(o,0),.2);assert(creep(o,.6)>.4);assert(creep(o,1e3)<=.6);assert(creep({...o,top:.1},9)<=.4+1e-9)
})

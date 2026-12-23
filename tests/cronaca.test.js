// What a race leaves behind to tell (src/cronaca.js): the call before the line, the photo finish, the one line on the results page; and the camera behind the
// line. A real race runs in node, and what is said about it is compared with what happened.
globalThis.__route='ny23a'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

globalThis.fetch=async p=>new Response(readFileSync(new URL('../public/'+String(p).replace(/^\.\//,''),import.meta.url)))
const {annota,ultimo,racconto,linea,foto,beside,place}=await import('../src/cronaca.js')
const {arrivo}=await import('../src/appostamento.js')
const {PAVE,LENGTH,sprints}=await import('../src/route.js')
const {simulate}=await import('../tools/race-sim.mjs')

// A race that is over: the player and four others, in the order of the line. gap: seconds to the player, + in front of him.
function over({at=1,gaps=[],grid=6,turns=[],led=0,wrecks=[],press=[],long=2000,names=['A. Doyle','B. Walsh','C. Hayes','D. Mercer','E. Brennan']}){
  const line=5600,time=60, // (away from every place with a name)
    player={name:'You',player:true,grid,finishTime:time,d:line}
  const rows=names.map((name,i)=>{
    const g=gaps[i]??(i<at-1?3+at-i:-3-i),d=g>0?line:line+g*40
    return {name,grid:i+1,car:{vel:40,d},d,finishTime:g>0?time-g:null}
  })
  const order=[...rows.slice(0,at-1),player,...rows.slice(at-1)]
  const s={start:line-long,finishLine:line,d:line,wrecked:false,competing:true,race:{order,player,place:at,total:order.length,elapsed:time,cronaca:{grid,turns:turns.map(([from,to,left,name,t=30])=>({from,to,d:line-left,name,t})),led,low:Math.max(at,...turns.map(t=>t[1])),wrecks,press:new Map(press)}}}
  return s
}
test('The line beside the place runs from the grid to the flag, through every change, and marks a wreck',()=>{
  const at=o=>{const h=linea(over(o));return {h,way:h.match(/class="way" d="M0 ([\d.]+)(.*?)L100 ([\d.]+)"/)}}
  const a=at({turns:[[6,3,1500,'Doyle'],[3,1,400,'Hayes']],gaps:[-1]});assert.equal(a.way[1],'100');assert.equal(a.way[3],'0');assert(a.h.includes('From 6th to 1st')&&!a.h.includes('<b'))
  const x=[...a.way[2].matchAll(/L([\d.]+) /g)].map(m=>+m[1]);assert.equal(x.length,4);for(let i=1;i<x.length;i++)assert(x[i]>=x[i-1]&&x[i]<=100,'always on: '+x)
  const b=at({grid:1,at:3,gaps:[2,1,-1],turns:[[1,3,1995,'Doyle'],[3,2,1990,'Hayes'],[2,3,2,'Hayes']],wrecks:[{d:4600,t:30,place:2}]});assert.equal(b.way[1],'0');assert.equal(b.way[3],'40');assert(b.h.includes('left:50%;top:20%'))
  assert.equal(linea({race:null}),'');const open=over({});open.race.player.finishTime=null;assert.equal(linea(open),'')
})
test('The story of a race names what happened, in the units of the display',()=>{
  const tell=(o,imperial=true)=>racconto(over(o),imperial)
  assert.equal(tell({turns:[[2,1,57,'Doyle']],led:60,gaps:[-1]}),'Took the lead from Doyle 200 ft before the line and won by 1.0 s')
  assert.equal(tell({turns:[[2,1,57,'Doyle']],led:60,gaps:[-1]},false),'Took the lead from Doyle 55 m before the line and won by 1.0 s')
  assert.equal(tell({turns:[[2,1,3,'Doyle']],gaps:[-.047]}),'Passed Doyle 10 ft before the line and won by 0.05 s')
  assert.equal(tell({turns:[[2,1,1500,'Doyle']],led:1500,gaps:[-.2]}),'Beat Doyle to the line by 0.20 s')
  assert.equal(tell({turns:[[6,1,1200,'Doyle']],led:1200,gaps:[-2]}),'From 6th on the grid to the front, led the last 0.7 miles')
  assert.equal(tell({turns:[[2,1,1500,'Doyle'],[1,2,900,'Doyle'],[2,1,300,'Doyle']],led:900,gaps:[-2]}),'Lost the lead to Doyle and took it back 1,000 ft before the line')
  assert.equal(tell({grid:1,led:2000,gaps:[-2.44]}),'Led from the start to the line, 2.4 s ahead of Doyle')
  assert.equal(tell({grid:1,led:2000,gaps:[-2.44],press:[['Hayes',14.2]]}),'Led from the start to the line with Hayes right behind for 14 s')
  assert.equal(tell({turns:[[2,1,1500,'Doyle',10],[1,4,900,'Hayes',31],[4,1,300,'Doyle',50]],wrecks:[{d:4100,t:30,place:1}],gaps:[-2]}),'Wrecked, fell back to 4th and still won by 2.0 s')
  assert.equal(tell({at:2,gaps:[.02]}),'Lost to Doyle by 0.02 s')
  assert.equal(tell({at:2,gaps:[.004]}),'Lost to Doyle by 0.004 s')
  assert.equal(tell({at:4,gaps:[3,2,.11]}),'Lost 3rd place to Hayes by 0.11 s')
  assert.equal(tell({at:2,gaps:[1.2],turns:[[2,1,900,'Doyle'],[1,2,100,'Doyle']],led:800}),'Led for 0.5 miles until Doyle came past 350 ft before the line')
  assert.equal(tell({at:3,gaps:[3,1.24]}),'From 6th on the grid to 3rd, 1.2 s behind Walsh')
  assert.equal(tell({at:3,grid:2,gaps:[3,1.24],wrecks:[{d:4100,t:30,place:1}],turns:[[2,1,1500,'Doyle',10],[1,3,900,'Hayes',31]]}),'Wrecked in the lead, 1.2 s behind Walsh at the line')
  assert.equal(tell({at:5,grid:5,gaps:[9,8,7,4.4]}),'4.4 s behind Mercer at the line')
  for(let at=1;at<=6;at++)for(const grid of [1,3,6])for(const turns of [[],[[grid,at,700,'Doyle']]])for(const m of [true,false]){
    const t=tell({at,grid,turns:turns.filter(t=>t[0]!==t[1])},m)
    assert(t.length>8&&t.length<80&&!/undefined|NaN|null|Infinity/.test(t),t)
  }
  assert.equal(racconto({race:null}),'')
  // Near a place that has a name the name says more than the distance.
  const s=over({turns:[[2,1,57,'Doyle']],gaps:[-1]});s.race.cronaca.turns[0].d=3920;s.finishLine=4100;s.start=2100;s.race.order[1].d=4060;assert.equal(racconto(s),'Took the lead from Doyle at Fawn’s Leap and won by 1.0 s')
  assert.deepEqual([1,2,3,4,6].map(place),['1st','2nd','3rd','4th','6th'])
})
test('A photo finish is the nearer neighbour within three tenths',()=>{
  const won=foto(over({gaps:[-.04]}));assert(won.won);assert.equal(won.name,'A. Doyle');assert(Math.abs(won.margin-.04)<1e-9)
  const lost=foto(over({at:2,gaps:[.12,-.2]}));assert(!lost.won);assert.equal(lost.name,'A. Doyle');assert.equal(lost.place,2)
  const held=foto(over({at:2,gaps:[.28,-.1]}));assert(held.won);assert.equal(held.name,'B. Walsh')
  assert.equal(foto(over({gaps:[-.4]})),null)
  const s=over({gaps:[-.04]});s.wrecked=true;assert.equal(foto(s),null)
  s.wrecked=false;s.race.player.finishTime=null;assert.equal(foto(s),null)
})
test('The camera of the photo finish stands over the asphalt behind the line and has both cars in the picture',()=>{
  for(const c of sprints)for(const [l,x,z] of [[1.6,-1.6,0],[-1.6,1.6,-5],[1.5,1.5,-6],[1.6,1.6,5]]){
    const me={d:c.finish,l},him={d:c.finish+z,l:x},a=arrivo(me,him)
    assert(Math.abs(a.post.l)<PAVE&&a.post.d>Math.max(me.d,him.d)+6&&a.post.d<LENGTH,JSON.stringify(a))
    assert(a.post.y>=1&&a.post.y<=2.2&&a.wide>=.5&&a.wide<=1.5)
    const turn=q=>Math.atan2(a.post.l-q.l,a.post.d-q.d)
    for(const q of [me,him])assert(Math.abs(turn(q)-turn(a.aim))<a.wide/2,'outside the picture')
  }
})
test('A real race: called once before the line, and the story holds',()=>{
  let calls=[],S=null
  const out=simulate({course:0,weather:3,level:0,mode:'race',seed:3,watch(s){S=s;if(s.competing&&annota(s)==='last'){const u=ultimo(s);calls.push([Math.round(s.finishLine-s.d),u])}}})
  assert(out.done);assert.equal(calls.length,1);assert(calls[0][0]<=403&&calls[0][0]>380,String(calls[0][0]));assert.equal(calls[0][1].label,'Final quarter mile')
  assert(calls[0][1].big==='Leading'||calls[0][1].big===place(S.race.order.length)||/^\d(st|nd|rd|th)$/.test(calls[0][1].big))
  const c=S.race.cronaca,text=racconto(S);assert.equal(c.place,S.race.place,'the last change counts at the line')
  assert(text&&!/undefined|NaN/.test(text),text)
  // Whoever lies next to him at the line lies there in the words, too.
  const next=[S.race.order[S.race.place-2],S.race.order[S.race.place]].filter(Boolean)
  for(const o of next){const b=beside(S,o);assert(o.finishTime!=null?b>=0:b<=0)}
  // Every change of place is written down with a name and a place on the road.
  for(const t of c.turns)assert(t.name&&t.name!=='him'&&t.d>=S.start-20&&t.d<=S.finishLine)
})

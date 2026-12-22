// Drives every sprint of every real road, in dry, rain and snow, at both
// levels, against the full field, and prints what a player would complain
// about: impacts, wheels off the road, cars that stop, invalid numbers.
//   node tools/race-check.mjs            physics only, a few seconds
//   BROWSER=1 node tools/race-check.mjs  also one race per road in the real
//     game (640x360, Low, fast clock) for console errors; about a minute
// Env: ROADS=ny23a,ny73  WEATHER=3,1,2,4 (dry, after rain, rain, snow)  LEVELS=0,1
//   MODE=race|trial  CAR=<id>  FULL=1 (whole roads too)  LIST=1 (every race)
//   DETAIL=1 (every rival)  JSON=<file>  SHORT=1 (one row per road)
import {spawn} from 'node:child_process'
import {cpus} from 'node:os'
import {writeFileSync} from 'node:fs'
import path from 'node:path'
const env=process.env,t0=Date.now(),here=import.meta.dirname
const names=['ny23a','whiteface','ny86','ny9n','ny73','ny218']
const sprints={ny23a:4,whiteface:3,ny86:4,ny9n:3,ny73:2,ny218:3}
const roads=(env.ROADS||names.join()).split(','),weathers=(env.WEATHER||'3,1,2,4').split(',').map(Number)
const mode=env.MODE||'race',levels=mode==='race'?(env.LEVELS||'0,1').split(',').map(Number):[0],car=Number(env.CAR||0)
const label={0:'changing',1:'after rain',2:'rain',3:'dry',4:'snow',5:'storm'}
// One process per road and weather; a road's tables take most of the start.
const parts=[]
for(const r of roads)for(const w of weathers){
  const jobs=[]
  for(const level of levels){jobs.push({course:'all',weather:w,level,mode,car});if(env.FULL)jobs.push({course:-1,weather:w,level,mode,car})}
  parts.push([r,jobs])
}
const errors=[],results=[]
const run=([road,jobs])=>new Promise(done=>{
  const p=spawn(process.execPath,[path.join(here,'race-sim.mjs'),road,JSON.stringify(jobs)]);let text='',err=''
  p.stdout.on('data',x=>text+=x);p.stderr.on('data',x=>err+=x)
  p.on('close',code=>{
    for(const l of text.split('\n'))if(l.startsWith('{'))results.push(JSON.parse(l))
    if(code||err)errors.push(`${road}: exit ${code} ${err.slice(0,600)}`)
    done()
  })
})
// Beside the races: no tree may hang into the traffic (tools/boughs.mjs).
const boughs=[]
const look=env.BOUGHS==='0'?[]:roads.map(r=>new Promise(done=>{
  const p=spawn(process.execPath,[path.join(here,'boughs.mjs'),r],{env:{...env,JSON:'1'}});let text=''
  p.stdout.on('data',x=>text+=x);p.on('close',()=>{try{boughs.push(JSON.parse(text))}catch{errors.push(r+': the bough check gave no result')}done()})
}))
const queue=[...parts];await Promise.all(Array.from({length:Math.min(parts.length,Math.max(4,cpus().length/2|0))},async()=>{while(queue.length)await run(queue.shift())}))
const sum=(l,f)=>l.reduce((s,x)=>s+f(x),0),fix=(v,n=1)=>Number(v).toFixed(n),pad=(v,n)=>String(v).padStart(n)
results.sort((a,b)=>roads.indexOf(a.road)-roads.indexOf(b.road)||weathers.indexOf(a.weather)-weathers.indexOf(b.weather)||a.level-b.level||a.course-b.course)
const line=(name,l)=>{
  const f=l.flatMap(r=>r.field||[]),times=f.filter(x=>x.time!=null)
  const hard=l.flatMap(r=>r.hits),by=k=>hard.filter(h=>h.by===k).length
  const places=l.map(r=>r.done?(r.place||'ok'):'DNF').join(' ')
  return [name,places,l.map(r=>fix(r.time)).join(' '),f.length?fix(sum(l,r=>r.gap)/l.length):'-',
    by('you'),by('rival'),by('rail'),sum(f,x=>x.hits),sum(f,x=>x.rail),fix(Math.max(0,...hard.map(h=>h.dv),...f.map(x=>x.worst))),
    fix(sum(l,r=>r.off)),fix(sum(f,x=>x.off)),sum(l,r=>r.stuck>1?1:0)+sum(f,x=>x.stuck>1?1:0),sum(f,x=>x.repairs),sum(l,r=>r.swaps||0),sum(l,r=>r.nan)]
}
const head=['road / weather / level','place','your time s','gap s','you hit','hit you','rail','rival-rival','rival rail','worst dv','off s','rivals off s','stuck','repairs','order chg','NaN']
const table=[head]
for(const r of roads)for(const w of weathers)for(const v of levels){
  const l=results.filter(x=>x.road===r&&x.weather===w&&x.level===v)
  if(l.length)table.push(line(`${r} ${label[w]}${mode==='race'?' '+['Club','Pro','Expert'][v]:''}`,l))
}
const all=results
if(all.length)table.push(line('ALL',all).map((v,i)=>i===1||i===2?'':v))
if(env.SHORT){
  // One row per road, for reports: mean place and gap to the winner per level.
  const mean=(l,f)=>l.length?sum(l,f)/l.length:0,seconds=(l,f)=>fix(sum(l,f))
  const row=(name,l)=>{
    const f=l.flatMap(r=>r.field||[]),hits=k=>l.reduce((n,r)=>n+r.hits.filter(h=>k.includes(h.by)).length,0)
    const by=w=>fix(mean(l.filter(r=>r.weather===w),r=>r.time)),pair=g=>levels.map(v=>fix(mean(l.filter(r=>r.level===v),g))).join(' / ')
    return [name,l.length,...weathers.map(by),pair(r=>r.place||0),pair(r=>r.gap||0),hits(['you','rival']),sum(f,x=>x.hits)/2,fix(100*Math.max(0,...l.map(r=>r.deep||0))),fix(mean(l,r=>r.swaps||0)),fix(mean(l,r=>r.slips||0)),seconds(l,r=>r.off),seconds(f,x=>x.off),sum(l,r=>r.stuck>1?1:0)+sum(f,x=>x.stuck>1?1:0),sum(l,r=>r.nan+!r.done)]
  }
  console.log('| '+['Road','Races',...weathers.map(w=>'Your time '+label[w]+', s'),levels.length>1?'Place Club / Pro':'Place',levels.length>1?'Behind winner Club / Pro, s':'Behind winner, s','Contacts with you','Among rivals','Cars inside each other, cm','Places changed per race','Small mistakes per race','You off road, s','Rivals off road, s','Stuck','Failed'].join(' | ')+' |')
  console.log('|'+' --- |'.repeat(13+weathers.length))
  for(const [name,l] of [...roads.map(r=>[r,results.filter(x=>x.road===r)]),['All',results]])console.log('| '+row(name,l).join(' | ')+' |')
  console.log('')
}
const width=head.map((_,i)=>Math.max(...table.map(r=>String(r[i]).length)))
for(const r of table)console.log(r.map((v,i)=>i<3?String(v).padEnd(width[i]):pad(v,width[i])).join('  '))
if(env.LIST||env.DETAIL)for(const r of results){
  console.log(`${r.road}:${r.course} ${label[r.weather]} ${['Club','Pro','Expert'][r.level]} place ${r.place||'-'} ${fix(r.time,2)} s, off ${r.off}, hits ${r.hits.map(h=>h.by+'@'+Math.round(h.d)+' '+fix(h.dv)).join(', ')||'none'}`)
  if(env.DETAIL)for(const f of r.field||[])console.log(`    ${f.name.padEnd(11)} ${f.time!=null?fix(f.time,2):'+'+f.left+' m'}  hits ${f.hits} rail ${f.rail} worst ${f.worst} off ${f.off} rub ${f.rub} top ${f.top}`)
}
// Two cars may touch, but never stand in each other; and nobody races through
// cars that do not belong to the race.
for(const r of results){
  if(r.deep>.08)errors.push(`${r.road}:${r.course} ${label[r.weather]}: two cars stood ${fix(r.deep*100)} cm deep in each other`)
  if(r.strangers)errors.push(`${r.road}:${r.course} ${label[r.weather]}: other traffic on the road during a race`)
}
await Promise.all(look)
if(boughs.length){
  const hang=boughs.flatMap(b=>b.hanging.map(h=>`${b.road} d${h.d} ${h.kind}, trunk ${h.trunk} m from the centre, from ${h.low} m up, ${h.inside} m in`)),tips=sum(boughs,b=>b.tips)
  console.log(`Trees by the road: ${sum(boughs,b=>b.trees)} checked, ${hang.length} hang into the traffic; ${tips} with a few leaf tips over the lane, ${tips?`the lowest ${fix(Math.min(...boughs.map(b=>b.tip??99)))} m up`:"none below 3.4 m"}`)
  if(hang.length)errors.push(...hang.slice(0,12).map(h=>'bough: '+h))
  if(boughs.some(b=>!b.trees))errors.push('bough check: no trees found on '+boughs.filter(b=>!b.trees).map(b=>b.road).join())
}
console.log(`${results.length} races in ${((Date.now()-t0)/1000).toFixed(1)} s`)
if(env.JSON)writeFileSync(env.JSON,JSON.stringify(results))
if(env.BROWSER){
  const {smoke}=await import('./race-smoke.mjs')
  errors.push(...await smoke(roads))
}
console.log(errors.length?'ERRORS\n  '+errors.join('\n  '):'no errors')
process.exitCode=errors.length||results.some(r=>r.nan||!r.done)?1:0

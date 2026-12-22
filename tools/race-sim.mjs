// One road's races without a browser: the game's own physics, rivals, clock
// and rules (src/drive.js, race.js) driven by tools/racer.js at about 300
// times real time. Called by tools/race-check.mjs, one process per road:
//   node tools/race-sim.mjs <road> '<json list of jobs>'   -> one JSON line per job
// job: {course,weather,level,mode,car,bot,seed}  course -1 = the whole road,
// bot = options for the driver (tools/racer.js), 'idle' = parked on the grid.
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..')
const own=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)
if(own)globalThis.__route=process.argv[2]
const net=globalThis.fetch
globalThis.fetch=async(p,...a)=>/^https?:/.test(String(p))?net(p,...a):new Response(readFileSync(path.join(root,'public',String(p).replace(/^\.\//,''))))
const {Drive,TICK}=await import('../src/drive.js')
const {sprints,PAVE,SPAN,routeName,roadPoint,heading}=await import('../src/route.js')
const {hulls}=await import('../src/contact.js')
const {medalTargets,medalFor,weatherPace}=await import('../src/classification.js')
const {parFor,wholePar}=await import('../src/race.js')
const {weatherNames}=await import('../src/climate.js')
const {corners}=await import('../src/notes.js')
const {lineup}=await import('../src/motor.js')
const {readSurface}=await import('../src/sonic-state.js')
const {racer,racerFor}=await import('./racer.js')
const {abs,max,min,sqrt,hypot,cos}=Math
const water=await readSurface({weather:{value:1},fields:{value:1}})
const bends=corners().filter(c=>c.radius<=130)

// How deep two bodies stand in each other (m), in the outlines the contact
// solver uses: what a player would see as cars driving through cars.
function sink(a,ia,b,ib){
  if(abs(a.d-b.d)>5.5||abs(a.l-b.l)>5)return 0
  const at=(s,id)=>{const p=roadPoint(s.d,s.l),w=heading(s.d)+s.yaw,c=cos(w),r=Math.sin(w);return hulls[id].map(([x,y])=>[-p.z+c*x-r*y,p.x+r*x+c*y])}
  const A=at(a,ia),B=at(b,ib);let depth=Infinity
  for(const shape of [A,B])for(let i=0;i<shape.length;i++){
    const p=shape[i],q=shape[(i+1)%shape.length],n=hypot(q[0]-p[0],q[1]-p[1]),x=(q[1]-p[1])/n,y=-(q[0]-p[0])/n
    let ah=-1e9,al=1e9,bh=-1e9,bl=1e9
    for(const [u,v] of A){const t=u*x+v*y;ah=max(ah,t);al=min(al,t)}
    for(const [u,v] of B){const t=u*x+v*y;bh=max(bh,t);bl=min(bl,t)}
    depth=min(depth,ah-bl,bh-al);if(depth<=0)return 0
  }
  return depth
}

export function simulate({course=0,weather=3,level=0,mode='race',car=0,bot={},trace=0,skill,seed=0,watch}={}){
  const hits=[],out={road:routeName,course,weather,level,mode,car}
  const s=new Drive((type,x)=>{
    if(type!=='impact')return
    // Who drove into whom: a rival behind the player and closing is to blame.
    const t=x.other,by=!t?'rail':t.d<s.d&&t.vel>s.vel?'rival':'you'
    hits.push({t:s.runTime,by,dv:x.deltaV,d:s.d,l:s.l,name:t?.name,ol:t?.l,od:t?.d-s.d})
  })
  s.trafficEnabled=false
  s.sampleWater=water
  s.weather=weather
  s.difficulty=level
  s.assist='tour'
  s.select(car)
  s.skill=skill
  s.raceSeed=seed
  s.reset(0,mode,course<0?null:course)
  const driver=bot==='idle'?null:racer({polite:mode==='race',lane:1.2*SPAN,...racerFor(weatherNames[weather],car),...bot})
  const field=s.traffic.map(t=>({t,off:0,stuck:0,rub:0,hits:0,rail:0,worst:0,top:0,last:null,apex:[],where:[]}))
  let off=0,stuck=0,nan=0,swaps=0,order='',yawMax=0,line=[]
  const limit=(s.finishLine-s.start)/6+60,edge=lineup[car].edge
  const wide=(l,e,yaw)=>abs(l)+e*abs(cos(yaw))>PAVE+.02
  const bendHere=bends.filter(c=>c.start>s.start+60&&c.end<s.finishLine-10)
  let i=0,deep=0,inside=0,strangers=0
  for(;!s.finished&&s.runTime<limit;i++){
    s.tick(s.countdown>0?{throttle:.6}:driver?driver.controls(s,TICK):{})
    watch?.(s,i)
    if(!s.started)continue
    if(s.race){
      if(s.traffic.some(t=>!s.race.order.some(o=>o.car===t)))strangers++
      const all=[[s,s.carId],...s.traffic.filter(t=>t.active&&!t.finished).map(t=>[t,t.id])]
      for(let a=0;a<all.length;a++)for(let b=0;b<a;b++){const x=sink(...all[a],...all[b]);deep=max(deep,x);if(x>.03)inside+=TICK}
    }
    if(!Number.isFinite(s.d+s.l+s.vel+s.yaw))nan++
    if(wide(s.l,edge,s.yaw))off+=TICK
    if(s.runTime>4&&abs(s.vel)<2)stuck+=TICK
    yawMax=max(yawMax,abs(s.yaw))
    for(const f of field){
      const t=f.t
      if(t.finished)continue
      if(!Number.isFinite(t.d+t.l+t.vel+t.yaw))nan++
      if(wide(t.l,t.car.edge,t.yaw))f.off+=TICK
      if(s.runTime>5&&abs(t.vel)<2)f.stuck+=TICK
      if(t.scrape>.05)f.rub+=TICK
      f.top=max(f.top,t.kmh)
      if(t.lastImpact!==f.last){
        f.last=t.lastImpact
        if(f.last){
          if(f.last.traffic)f.hits++
          else{f.rail++;f.where.push([Math.round(t.d),+t.l.toFixed(1),Math.round(t.kmh),+f.last.deltaV.toFixed(1),+(t.targetLane||0).toFixed(1)])}
          f.worst=max(f.worst,f.last.deltaV)
        }
      }
      for(const c of bendHere){
        const at=(c.start+c.end)/2
        if(t.before<at&&t.d>=at)f.apex.push({d:Math.round(at),r:c.radius,in:+(t.l*c.sign).toFixed(2),v:+(t.kmh).toFixed(0),hair:c.hairpin})
      }
    }
    if(trace&&i%Math.round(trace/TICK)===0)line.push([+s.runTime.toFixed(2),+s.d.toFixed(1),+s.l.toFixed(2),+s.kmh.toFixed(0),...field.map(f=>[+f.t.d.toFixed(1),+f.t.l.toFixed(2),+f.t.kmh.toFixed(0),+(f.t.targetLane||0).toFixed(2),+((f.t.targetSpeed||0)*3.6).toFixed(0)])])
    if(s.race){
      const now=s.race.order.filter(o=>!o.player).map(o=>o.grid).join('')
      if(order&&now!==order)swaps++
      order=now
    }
  }
  const time=s.timing
  const targets=medalTargets(course<0?wholePar():parFor(course),car,weatherPace(weatherNames[weather]))
  Object.assign(out,{done:s.finished,time:+time.toFixed(2),penalty:s.penalty,medal:s.finished?medalFor(time,targets):0,
    off:+off.toFixed(1),stuck:+stuck.toFixed(1),nan,yaw:+yawMax.toFixed(2),passes:s.passes,swaps,hits,slips:s.traffic.reduce((n,t)=>n+(t.slips||0),0),deep:+deep.toFixed(3),inside:+inside.toFixed(2),strangers})
  if(s.race){
    // Let the rest of the field reach the line, to know every time.
    const r=s.race,left=field.filter(f=>f.t.finishTime==null)
    out.place=r.place
    out.field=field.map(f=>({name:f.t.name,grid:f.t.grid,time:f.t.finishTime,left:Math.round(s.finishLine-f.t.d),off:+f.off.toFixed(1),stuck:+f.stuck.toFixed(1),
      rub:+f.rub.toFixed(1),hits:f.hits,rail:f.rail,worst:+f.worst.toFixed(1),repairs:f.t.repairs+(f.t.wrecked?1:0),where:f.where,top:Math.round(f.top),apex:f.apex}))
    out.gap=out.place===1?(left.length===field.length?+(-min(...field.map(f=>(s.finishLine-f.t.d)/max(8,f.t.vel)))).toFixed(2):0):+(time-r.order[0].finishTime).toFixed(2)
  }
  if(trace)out.line=line
  return out
}
if(own)for(const job of JSON.parse(process.argv[3]||'[{}]')){
  const list=job.course==='all'?sprints.map((_,i)=>i):[job.course??0]
  for(const course of list)console.log(JSON.stringify(simulate({...job,course})))
}

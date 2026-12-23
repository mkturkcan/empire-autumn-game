// How exciting a race is, in numbers: many races of the real game (its physics,
// rivals, clock, points and boost) with a robot at the wheel that is as good or
// as bad as people are, and what the player would tell about them afterwards:
// how often he won, how many places changed hands with him in it, how much of
// the race somebody was close, by how much it was decided, who hit whom.
//   node tools/race-duel.mjs            all roads, about a minute
// Env: ROADS=ny23a,ny73  WEATHER=3,2,4 (dry, rain, snow)  RUNS=2 (races per sprint)
//   WHO=club:casual,pro:decent (which robot on which level)  PROCS=6
//   BY=road|weather (more rows)  LIST=1 (every race)  JSON=<file>  TRACE=1 (one race, second by second)
//   CAR=<id>  SEED=<n>  SECS=85 (then it stops and tells what it has)
// Robots: casual brakes early and makes two or three mistakes a race, decent
// makes one, strong drives the racing line and brakes late.
import {spawn} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const here=path.resolve(import.meta.dirname,'..'),self=fileURLToPath(import.meta.url),env=process.env
const root=existsSync(path.join(here,'public'))?here:process.cwd() // (a copy of src and tools somewhere else, to measure an older state)
const levels=['club','pro','expert'],{abs,min,max,floor,sin}=Math
export const robots={
  casual:{part:.36,stop:.3,line:false,errors:2.6,boost:.35,form:1.25},
  decent:{part:.5,stop:.46,line:false,errors:1,boost:.65,form:1.1},
  strong:{part:.64,stop:.62,line:true,errors:.35,boost:.95,form:1.04},
  thumb:{thumb:true,errors:0,boost:0,form:1.05}} // the thumb on the key: never brakes, never lifts, avoids nobody (the hand of guida-prove.js on the wheel)

if(env.DUEL_ROAD){
  globalThis.__route=env.DUEL_ROAD
  const net=globalThis.fetch
  globalThis.fetch=async(p,...a)=>/^https?:/.test(String(p))?net(p,...a):new Response(readFileSync(path.join(root,'public',String(p).replace(/^\.\//,''))))
  const {Drive,TICK}=await import('../src/drive.js'),{Brio}=await import('../src/brio.js'),{sprints,SPAN,random,curve,routeName}=await import('../src/route.js')
  const {parFor}=await import('../src/race.js'),{weatherPace}=await import('../src/classification.js'),{weatherNames}=await import('../src/climate.js')
  const {Carriera,newcomer}=await import('../src/carriera.js'),{corners}=await import('../src/notes.js'),{readSurface}=await import('../src/sonic-state.js')
  const {racer,racerFor}=await import('./racer.js'),{lineup}=await import('../src/motor.js')
  const {novice}=await import('./guida-prove.js')
  const water=await readSurface({weather:{value:1},fields:{value:1}}),bends=corners()
  // A person: the driver of racer.js, who is sometimes elsewhere with his thoughts.
  const person=(kind,rand,snow)=>{
    const r=robots[kind]
    if(r.thumb){const hand=novice({weather:snow?'snow':'dry',top:400,lat:1e6,slow:1e6});return {controls:s=>({...hand(s),throttle:1,brake:0,boost:0}),count:0,look:()=>null}}
    const me=racer({polite:true,lane:1.2*SPAN,line:r.line,part:r.part,stop:r.stop}),other=racer({polite:true,lane:-1.9*SPAN,line:false,part:r.part,stop:r.stop})
    // Nobody trundles behind a slower car for ever: after two seconds he pulls out, if the other lane is free.
    let bored=0,out=0
    let slip=null,count=0
    return {controls(s,dt){
      const v=s.vel,cars=s.traffic.filter(t=>!t.finished),front=cars.some(t=>t.d-s.d>3&&t.d-s.d<9+.9*v&&abs(t.l-s.l)<2.1&&t.vel<v+1.5)
      bored=front?bored+dt:max(0,bored-dt)
      if(out<=0&&bored>2&&!cars.some(t=>t.l<.3*SPAN&&t.d-s.d>-7-max(0,t.vel-v)&&t.d-s.d<16+.5*v)){out=5;bored=0}
      out-=dt
      const c={...(out>0?other:me).controls(s,dt)}
      if(out>0)me.controls(s,dt)
      if(!slip&&s.runTime>5&&v>14&&rand()<r.errors*dt/58){
        const kind=rand();count++
        slip=kind<.4?{late:1,until:s.runTime+1.1}:kind<.75?{lift:1,until:s.runTime+.9+rand()}:{wide:rand()<.5?-1:1,until:s.runTime+.5}
      }
      if(slip&&s.runTime>slip.until)slip=null
      if(slip?.late)c.brake*=.35
      if(slip?.lift){c.throttle=0;c.brake=max(c.brake,.18)}
      if(slip?.wide)c.turn=min(1,max(-1,c.turn*.5+slip.wide*.16))
      // The button is pressed on a straight, by the better ones for a place and early.
      const room=!bends.some(b=>b.start-s.d>-5&&b.start-s.d<v*2.2&&b.radius<110||b.start<=s.d&&b.end>=s.d+4)
      c.boost=room&&c.throttle>.9&&v>12&&(s.brio.boosting||s.brio.boost>(1.05-r.boost)*.9)?1:0
      return c
    },get count(){return count},look:()=>me}
  }
  function race({course,weather,level,who,seed,form,last,car=0,trace}){
    const hits=[],told=[],s=new Drive((type,x)=>{
      if(type==='impact'){const t=x.other;hits.push({by:!t?'rail':t.d<s.d&&t.vel>s.vel?'rival':'you',dv:+x.deltaV.toFixed(1),t:+s.runTime.toFixed(1),d:Math.round(s.d),name:t?.name,was:t?(t.fluff?JSON.stringify({...t.fluff,c:0}):'')+(t.attack?' attack':'')+(t.bold>0?' sent':'')+' dl '+(t.l-s.l).toFixed(1)+' dd '+(t.d-s.d).toFixed(1)+' v '+t.vel.toFixed(0)+'/'+s.vel.toFixed(0):''})}
      if(type==='news')told.push([+s.runTime.toFixed(1),x.text])
      if(type==='place'){if(x.to<x.from)won+=x.from-x.to;else lost+=x.to-x.from;places.push([+s.runTime.toFixed(1),x.from,x.to,x.name,+(s.vel-(s.traffic.find(t=>t.name===x.name)?.vel??s.vel)).toFixed(1)])}
    })
    let won=0,lost=0,hunt=null;const places=[],hunts=[],rubs=[]
    s.brio=new Brio(s);s.trafficEnabled=false;s.sampleWater=water;s.weather=weather;s.difficulty=level;s.assist='tour';s.select(car)
    s.form=form;s.lastPlace=last;s.raceSeed=seed
    s.reset(0,'race',course)
    const rand=random(7717*seed+97*course+13*level+3*weather+who.length),me=person(who,rand,weather===4),grid=s.race.place,line=[]
    let close=0,next=0,alone=0,ticks=0,third=0,limp=0,crawl=0,pack=0,top=0,over=0,wrecks=0,was=false,lead=0
    const limit=(s.finishLine-s.start)/6+60
    for(let i=0;!s.finished&&s.runTime<limit;i++){
      s.tick(s.countdown>0?{throttle:s.countdown<.35?.8:0}:me.controls(s,TICK),TICK)
      if(s.wrecked&&!was)wrecks++;was=s.wrecked
      // Two rivals who touch: a jump of the speed that no engine and no brake can do.
      for(const t of s.traffic){const j=Math.hypot(t.vel-(t.was0??t.vel),t.sideVel-(t.was1??t.sideVel));t.was0=t.vel;t.was1=t.sideVel
        if(j>.5&&!t.finished&&abs(t.d-s.d)>6&&s.traffic.some(b=>b!==t&&abs(b.d-t.d)<6))rubs.push({t:+s.runTime.toFixed(1),dv:+j.toFixed(1),name:t.name,d:Math.round(t.d)})}
      if(s.wrecked&&s.wreckTime>1.6)s.recover() // (what the game does by itself)
      if(!s.started)continue
      const r=s.race,a=r.place>1?r.secondsAhead:99,b=r.place<6?r.secondsBehind:99
      if(s.runTime>4&&!s.finished){
        ticks++
        if(min(a,b)<2.5)close++
        if((r.place>1?a:b)<2.5)next++
        if(min(a,b)>4)alone++
        if(r.place===1)lead++
        let n=0
        for(const t of s.traffic){
          if(t.finished)continue
          const gap=t.d-s.d,time=abs(gap)/max(12,s.vel)
          if(time<3)n++
          // What would give the help away: somebody in sight ahead who does not pull on a straight, and more speed than his car has.
          if(gap>4&&gap<130&&t.brake<.05&&t.throttle<.45&&!t.fluff&&!t.wrecked&&t.time>5){let k=0;for(let q=0;q<=90;q+=15)k=max(k,abs(curve(t.d+q)));if(k<.0035)limp+=TICK}
          if(t.kmh>t.car.speed+24*t.over+16*t.draft+1)over+=TICK
          top=max(top,t.kmh)
        }
        pack+=n
      }
      if(trace&&i%60===0)line.push([+s.runTime.toFixed(1),Math.round(s.d-s.start),Math.round(s.kmh),r.place,...s.traffic.map(t=>Math.round(t.d-s.d)+(t.attack?'>':'')+(t.fluff?'~':'')+(t.over>.3?'!':'')+(t.draft>.4?'=':'')+(t.bold>0?'*':t.bold<0?'-':''))])
      const g=r.regia
      // Every attack that the director asks for: how it began, how near it came, how it ended.
      if(g){
        if(hunt&&g.hunter!==hunt.t){hunt.done=hunt.by?'by':s.wrecked?'crash':'no';hunt.for=+(s.runTime-hunt.at).toFixed(1);const {t,...x}=hunt;hunts.push(x);hunt=null}
        if(!hunt&&g.hunter)hunt={t:g.hunter,name:g.hunter.name.replace(/^.* /,''),at:+s.runTime.toFixed(1),p:+((s.d-s.start)/(s.finishLine-s.start)).toFixed(2),from:+(g.hunter.gap??0).toFixed(2),near:-99,tries:0,side:0,boost:0,held:0,by:false}
        if(hunt){const h=hunt.t,dz=h.d-s.d;hunt.near=max(hunt.near,+dz.toFixed(1));if(h.attack?.b===s){if(!hunt.on)hunt.tries++;hunt.on=true;hunt.side+=TICK}else hunt.on=false;if(h.over>.3)hunt.boost+=TICK;if(h.held)hunt.held+=TICK;if(dz>5)hunt.by=true}
      }
      if(trace===3&&g?.hunter&&i%24===0){const t=g.hunter,k=n=>t[n]==null?'-':(+t[n]).toFixed(1);line.push(['',s.runTime.toFixed(1),'dz '+(t.d-s.d).toFixed(1),'dl '+(t.l-s.l).toFixed(1),'his '+t.vel.toFixed(1),'you '+s.vel.toFixed(1),'open '+k('open'),'to '+k('targetSpeed'),'thr '+k('throttle')+(t.brake>.02?' br '+k('brake'):''),'low '+k('low')+' '+k('high'),'side '+(t.side||0)+(t.attack?(t.attack.run?' RUN':' att')+(t.attack.b===s?'':'(other)'):''),'over '+k('over')+' tow '+k('draft')+' ch '+k('charge'),'kick '+k('kick')+' push '+(t.base*t.push).toFixed(2)+(t.fluff?' fluff':'')+(t.hold&&t.time<t.hold.until?' hold':'')])}
      if(trace===4&&g&&i%60===0){const c=me.look?.();line.push(['',s.runTime.toFixed(1),(s.d-s.start).toFixed(0),'v '+s.vel.toFixed(1),'l '+s.l.toFixed(1),'P'+r.place+(g.due===1?' due':''),'thr '+s.throttle.toFixed(1)+(s.brake>.02?' br '+s.brake.toFixed(1):''),'aim '+(c?c.target.toFixed(1)+' lane '+(c.pick??0).toFixed(1):''),...s.traffic.filter(t=>abs(t.d-s.d)<45).sort((p,q)=>q.d-p.d).map(t=>t.name.slice(0,4)+' '+(t.d-s.d).toFixed(0)+' l'+t.l.toFixed(1)+' v'+t.vel.toFixed(1)+(t.bold>0?'*':t.bold<0?'-':'')+(t.attack?'>':'')+(t.fluff?'~':''))])}
      if(trace===2&&g&&i%120===0)line.push(['  dir','e'+g.expect.toFixed(2),'m'+g.me.share.toFixed(2),'M'+g.merit.toFixed(2)+'/'+g.due,...s.traffic.map(t=>t.base.toFixed(2)+'*'+t.push.toFixed(2)+' '+t.pace.share.toFixed(2))])
    }
    const r=s.race,second=r.order[1],par=parFor(course)*(lineup[car].pace??1)*weatherPace(weatherNames[weather],s.fisica?car:null)
    // How the race ended, in seconds: won by, or lost by.
    const behind=r.place===1?(r.secondsBehind??max(0,s.finishLine-second.d)/30):r.player.finishTime-r.order[0].finishTime
    const ahead=r.place>1?r.player.finishTime-r.order[r.place-2].finishTime:null
    return {road:routeName,course,weather,level,who,seed,form:+form.toFixed(3),grid,place:s.finished?r.place:6,done:s.finished,time:+s.timing.toFixed(2),share:+(s.timing/par).toFixed(3),
      margin:+behind.toFixed(2),ahead:ahead==null?null:+ahead.toFixed(2),after:r.place<6&&r.secondsBehind!=null?+r.secondsBehind.toFixed(2):null,won,lost,close:close/ticks,next:next/ticks,alone:alone/ticks,pack:pack/ticks,lead:lead/ticks,errors:me.count,hits,wrecks,limp:+limp.toFixed(2),over:+over.toFixed(2),
      merit:r.regia?+r.regia.merit.toFixed(2):null,why:r.regia?[r.regia.norm??r.regia.form??0,r.regia.expect,r.regia.land,r.regia.hits,r.regia.slips,s.brio?.count?.corner||0,r.regia.won-r.regia.lost].map(x=>+x.toFixed(3)):null,due:r.regia?.due??null,at80:r.regia?.at80??null,slips:s.traffic.reduce((n,t)=>n+(t.slips||0),0),news:told,hunts,rubs,km:+((s.d-s.start)/1000).toFixed(2),places,...(trace?{line,names:s.traffic.map(t=>t.name.replace(/^.* /,''))}:{})}
  }
  // One evening of one player after the other, race by race in turn, so that a run that is cut short still knows something of everybody.
  const evenings=JSON.parse(env.DUEL_JOBS).map(job=>{
    // His form is learned from race to race, and who won starts from the back.
    const p=new Carriera(true),level=levels.indexOf(job.level);let last=0
    p.data.form=level?robots[job.who].form:null // (on Pro and Expert it is what he has shown on Club)
    const seed0=Number(env.SEED||1),list=[]
    if(!job.trace||env.WARM)list.push([0,seed0+90]) // (the first one is for getting to know him; WARM=1 keeps it in a trace, or the race is another one than in the table)
    for(let k=0;k<job.runs;k++)for(let c=0;c<sprints.length;c++)if(job.course==null||job.course===c)list.push([c,seed0+k*sprints.length+c])
    return list.map(([course,seed],i)=>()=>{
      const o=race({course,weather:job.weather,level,who:job.who,seed,form:p.data.form??newcomer,last,car:job.car||0,trace:job.trace})
      last=o.place
      if(!level)p.learn(o.share,o.place) // (as sfide.js does it)
      if(job.trace||i)console.log(JSON.stringify(o))
    })
  })
  const most=max(...evenings.map(e=>e.length));let late=0
  for(let i=0;i<most;i++)for(const e of evenings)if(e[i]){if(Date.now()<Number(env.DUEL_UNTIL))e[i]();else late++}
  if(late)console.log('late '+late)
}else{
  const names=(env.ROADS||'ny23a,whiteface,ny86,ny9n,ny73,ny218').split(','),weathers=(env.WEATHER||'3,2,4').split(',').map(Number),runs=Number(env.RUNS||1)
  const who=(env.WHO||'club:casual,club:decent,pro:decent,pro:strong,expert:strong').split(',').map(x=>x.split(':'))
  // Newer versions of Node say with every start that there is no localStorage. That is no error.
  const harmless=/ExperimentalWarning: localStorage|node --trace-warnings/,t0=Date.now(),all=[],bad=[],queue=[];let late=0
  for(const road of names)for(const weather of weathers)queue.push([road,who.map(([level,w])=>({level,who:w,weather,runs,car:Number(env.CAR||0),trace:Number(env.TRACE||0),course:env.COURSE?Number(env.COURSE):undefined}))])
  const run=([road,jobs])=>new Promise(done=>{
    const p=spawn(process.execPath,[self],{env:{...env,DUEL_ROAD:road,DUEL_JOBS:JSON.stringify(jobs),DUEL_UNTIL:String(t0+1000*Number(env.SECS||85))}});let text='',err=''
    p.stdout.on('data',x=>text+=x);p.stderr.on('data',x=>err+=x)
    p.on('close',code=>{err=err.split('\n').filter(l=>l.trim()&&!harmless.test(l)).join('\n');for(const l of text.split('\n'))if(l.startsWith('{'))all.push(JSON.parse(l));else if(l.startsWith('late'))late+=Number(l.slice(5));if(code||err)bad.push(road+': '+(err.split('\n').slice(0,6).join(' | ')||code));done()})
  })
  await Promise.all(Array.from({length:min(queue.length,Number(env.PROCS||6))},async()=>{while(queue.length)await run(queue.shift())}))
  const mean=(l,f)=>l.length?l.reduce((n,x)=>n+f(x),0)/l.length:0,median=l=>{const a=l.filter(x=>x!=null).sort((a,b)=>a-b);return a.length?a[a.length>>1]:NaN}
  const pct=x=>Math.round(100*x)+' %',f1=x=>Number.isFinite(x)?x.toFixed(1):'-',f2=x=>Number.isFinite(x)?x.toFixed(2):'-'
  const head=['level, robot','races','won','podium','place','share of par','places won','places lost','close < 2.5 s','next < 2.5 s','alone > 4 s','cars within 3 s','leads','won by, s','behind winner, s','next ahead, s','hits by him','hits by rivals','rail','limp s','errors','merit','due 1st','.. and won','not due, won']
  const row=(name,l)=>{const w=l.filter(x=>x.place===1),n=l.filter(x=>x.place>1),hit=k=>mean(l,x=>x.hits.filter(h=>h.by===k).length)
    return [name,l.length,pct(mean(l,x=>+(x.place===1))),pct(mean(l,x=>+(x.place<=3))),f1(mean(l,x=>x.place)),f2(mean(l,x=>x.share)),f1(mean(l,x=>x.won)),f1(mean(l,x=>x.lost)),pct(mean(l,x=>x.close)),pct(mean(l,x=>x.next)),pct(mean(l,x=>x.alone)),f1(mean(l,x=>x.pack)),pct(mean(l,x=>x.lead)),f2(median(w.map(x=>x.margin))),f2(median(n.map(x=>x.margin))),f2(median(n.map(x=>x.ahead))),f2(hit('you')),f2(hit('rival')),f2(hit('rail')),f2(mean(l,x=>x.limp)),f1(mean(l,x=>x.errors)),f2(mean(l,x=>x.merit??0)),pct(mean(l,x=>+(x.due===1))),pct(mean(l.filter(x=>x.due===1),x=>+(x.place===1))),pct(mean(l.filter(x=>x.due>1),x=>+(x.place===1)))]}
  const table=[head]
  for(const [level,w] of who){
    const l=all.filter(x=>levels[x.level]===level&&x.who===w)
    if(!l.length)continue
    table.push(row(level+' '+w,l))
    if(env.BY==='road')for(const r of names)table.push(row('  '+r,l.filter(x=>x.road===r)))
    if(env.BY==='weather')for(const v of weathers)table.push(row('  '+({3:'dry',1:'after rain',2:'rain',4:'snow',5:'storm'})[v],l.filter(x=>x.weather===v)))
    if(env.BY==='course')for(const r of names)for(const c of [...new Set(l.filter(x=>x.road===r).map(x=>x.course))].sort())table.push(row('  '+r+':'+c,l.filter(x=>x.road===r&&x.course===c)))
  }
  const wide=head.map((_,i)=>max(...table.map(r=>String(r[i]).length)))
  for(const r of table)console.log(r.map((v,i)=>i?String(v).padStart(wide[i]):String(v).padEnd(wide[i])).join('  '))
  if(env.LIST)for(const x of all)console.log(`${x.road}:${x.course} w${x.weather} ${levels[x.level]} ${x.who} seed ${x.seed} grid ${x.grid} -> ${x.place} ${x.time} s (${x.share}), form ${x.form}, +${x.won} -${x.lost}, close ${pct(x.close)}, ${x.place===1?'won by':'behind'} ${x.margin}, hits ${x.hits.map(h=>h.by+' '+h.dv+' @'+h.t+' '+(h.name||'')).join(', ')||'none'}`)
  if(env.TRACE)for(const x of all.slice(0,3)){
    console.log(`\n${x.road}:${x.course} w${x.weather} ${levels[x.level]} ${x.who}: grid ${x.grid} -> ${x.place}, ${x.time} s (${x.share}), margin ${x.margin}   > attack  ~ mistake  ! boost  = slipstream`)
    console.log(['t','d','km/h','P',...x.names].map((v,i)=>String(v).padStart(i<4?8:16)).join(''));for(const l of x.line)console.log(l.map((v,i)=>String(v).padStart(i<4?8:16)).join(''))
    console.log('places',x.places.map(p=>p.join(' ')).join(' | '));console.log('news',x.news.map(p=>p.join(' ')).join(' | '))
  }
  const failed=all.filter(x=>!x.done);if(failed.length)console.log(failed.length+' races not finished: '+failed.map(x=>x.road+':'+x.course+' '+x.who).slice(0,8).join(', '))
  console.log(`${all.length} races in ${((Date.now()-t0)/1000).toFixed(0)} s`+(late?`, ${late} not driven: out of time (SECS)`:'')+(bad.length?'   ERRORS\n'+bad.join('\n'):''))
  if(env.JSON)writeFileSync(env.JSON,JSON.stringify(all))
}

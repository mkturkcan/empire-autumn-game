// The driving model on the test bench: node tools/banco-guida.mjs [track|laps|novice|all] [old,new] [cars 0,1,..]
// track: acceleration, braking, skidpad, slalom, step steer, upsets in a bend, a mile hands off, each car, beside figures of comparable real cars.
// laps: every real road with cruise control and the racer (CRUISE=0, RACER=0 leave one out; one process per road). novice: keys with 0.2 s delay on NY-218 and NY-73. JSON=1 prints data.
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const [what='track',models='old,new',cars='0,1,2,3,4,5']=process.argv.slice(2),model=models.split(',').map(m=>m==='new'?1:0),list=cars.split(',').map(Number)
const self=fileURLToPath(import.meta.url),roads=(process.env.ROADS||'ny23a,whiteface,ny86,ny9n,ny73,ny218').split(',')
const f=(x,n=1,w=6)=>(x===undefined||x===null||Number.isNaN(x)?'-':typeof x==='string'?x:x===true?'yes':x===false?'no':x.toFixed(n)).padStart(w)
if(process.env.ROAD){
  globalThis.__route=process.env.ROAD;globalThis.location={search:''}
  const B=await import('./guida-prove.js'),{racer,racerFor}=await import('./racer.js'),weathers=(process.env.WEATHER||'dry').split(',')
  for(const car of list)for(const w of weathers)for(const m of model){
    const name={dry:'Dry',rain:'Rain',snow:'Snow',damp:'After rain'}[w]
    const go=what==='laps'?[...(process.env.CRUISE==='0'?[]:[['cruise',null,{}]]),...(process.env.RACER==='0'?[]:[['racer',s=>{const me=racer({...racerFor(name),...(B.passo?.(s)??{}),lane:1.2*B.SPAN||1.2,line:w==='dry'});return (s,dt)=>me.controls(s,dt)},{}]])]:
      [['tour',()=>B.novice({weather:w}),{assist:'tour'}],['sport',()=>B.novice({weather:w}),{assist:'sport'}]]
    for(const [who,driver,o] of go){const r=B.lap(car,driver,{fisica:m,weather:w,...o});process.stdout.write(JSON.stringify({road:process.env.ROAD,car,w,m,who,...r})+'\n')}
  }
}else if(what==='track'||what==='all'){
  const B=await import('./guida-prove.js')
  const {veri}=await import('./guida-veri.js')
  const rows=[['0-60 mph s','s60',2],['0-100 mph s','s100',1],['1/4 mile s','quarter',1],['.. at mph','trap',0],['60-0 dry ft','dry',0],['60-0 rain ft','rain',0],['60-0 snow ft','snow',0],['skidpad 300 ft g','pad',2],['.. roll deg','roll',1],
    ['slalom 700 ft mph','slalom',0],['jerk at 60: yaw over %','over',0],['.. swings back %','back',0],['.. to 90 % ms','t90',0],['.. settled s','settle',2],['feet off, Tour: tail deg','liftT',1],['.. Sport','liftS',1],['.. help off','lift',1],['power, Tour: tail deg','powerT',1],['.. Sport','power',1],['.. help off','wild',1],['brakes, Sport: tail deg','trail',1],['mile hands off: m aside','aside',1]]
  for(const car of list){
    const cols=model.map(m=>{
      const o={fisica:m},a=B.launch(car,{...o,assist:'tour'}),p=B.skidpad(car,undefined,o),lim=p.g,st=B.step(car,{...o,assist:'off',v:26.8,g:.65*lim}),q=(k,x={})=>{const u=B.upset(car,k,{...o,limit:lim,part:.8,...x});return u.spin?'spin':u.beta}
      return {...a,dry:B.stop(car,60,o).ft,rain:B.stop(car,60,{...o,weather:'rain'}).ft,snow:B.stop(car,60,{...o,weather:'snow'}).ft,...st,pad:p.g,roll:p.roll,slalom:B.slalom(car,o).mph,liftT:q('lift',{assist:'tour'}),liftS:q('lift'),lift:q('lift',{assist:'off'}),powerT:q('power',{assist:'tour'}),power:q('power'),wild:q('power',{assist:'off'}),trail:q('brake'),aside:B.mile(car,o).side}
    })
    console.log('\n'+B.lineup[car].name+' ('+B.lineup[car].power+' hp, '+B.lineup[car].weight+' kg)  real: '+veri[car].like)
    console.log(''.padEnd(26)+model.map(m=>(m?'new':'old').padStart(8)).join('')+'   real')
    for(const [label,k,n] of rows)console.log(label.padEnd(26)+cols.map(c=>f(c[k],n,8)).join('')+'   '+(veri[car][k]??''))
    if(process.env.JSON)console.log(JSON.stringify(cols))
  }
}
if(!process.env.ROAD&&(what==='laps'||what==='novice'||what==='all')){
  for(const kind of what==='all'?['laps','novice']:[what]){
    const on=process.env.ROADS?roads:kind==='novice'?['ny218','ny73']:roads
    const runs=await Promise.all(on.map(road=>new Promise(done=>{const p=spawn(process.execPath,['--no-warnings',self,kind,models,cars],{env:{...process.env,ROAD:road,WEATHER:process.env.WEATHER||(kind==='novice'?'dry,rain,snow':'dry')},windowsHide:true});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('close',()=>{if(err)console.log(road,err.slice(0,1500));done(out.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)))})})))
    console.log('\n'+kind);console.log('road       car weather driver model   time   mph  peak  max g brake  slip  off s  over edge  contacts')
    for(const r of runs.flat())console.log(r.road.padEnd(10),String(r.car).padStart(3),r.w.padEnd(7),r.who.padEnd(6),(r.m?'new':'old').padEnd(4),f(r.t,1,7),f(r.mph,0,5),f(r.peak,0,5),f(r.g,2,6),f(r.brake,2,5),f(r.beta,0,5),f(r.out,1,6),f(r.wide,2,8),'  ',r.hits.length,r.hits.slice(0,3).map(h=>h.join(':')).join(' '),r.done?'':'STOPPED at '+r.d,r.offAt.length?'off '+r.offAt.join(','):'')
  }
}

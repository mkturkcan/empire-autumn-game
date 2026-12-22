// Finds the rivals' skill for every sprint so that the quickest of them
// needs a set share of the par time: Club 4 % over it (a clean run wins),
// Pro 8 % under it (only a committed one on the racing line does). Prints the table for routeSkill in src/race.js.
//   node tools/race-tune.mjs [road...]      about 20 s for all six
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const names=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],self=fileURLToPath(import.meta.url)
const share=[1.04,.92],snow=[1.04,.945] // beyond that nobody stays on a ploughed road
if(process.env.TUNE){
  globalThis.__route=process.env.TUNE
  const {simulate}=await import('./race-sim.mjs')
  const {sprints}=await import('../src/route.js'),{parFor}=await import('../src/race.js'),{weatherPace}=await import('../src/classification.js')
  const table=[],miss=[]
  sprints.forEach((_,course)=>table.push([3,2,4].map(weather=>share.map((f,level)=>{
    const want=parFor(course)*weatherPace(weather===3?'Dry':weather===2?'Rain':'Snow')*(weather===4?snow[level]:f)
    const winner=skill=>{
      const r=simulate({course,weather,level,skill}),v=r.field.map(x=>x.time??r.time+x.left/28)
      return Math.min(...v)
    }
    let lo=-.4,hi=weather===4?2.3:weather===2?1.15:1.05
    for(let i=0;i<6;i++){const m=(lo+hi)/2;if(winner(m)>want)lo=m;else hi=m}
    // Traffic makes the result jump a little from one value to the next:
    // take the closest of the neighbours.
    let v=0,t=0,miss0=99
    for(let i=-4;i<=4;i++){
      const x=+((lo+hi)/2+i*.035).toFixed(2),y=winner(x),e=Math.abs(y-want)+Math.abs(i)*.03
      if(e<miss0){miss0=e;v=x;t=y}
    }
    if(Math.abs(t-want)>.6)miss.push(`${course}/${weather}/${level}: ${t.toFixed(1)} instead of ${want.toFixed(1)}`)
    return v
  }))))
  console.log(JSON.stringify({table,miss}))
}else{
  const roads=process.argv.slice(2).length?process.argv.slice(2):names,out={}
  await Promise.all(roads.map(r=>new Promise(ok=>{let t='';const p=spawn(process.execPath,[self],{env:{...process.env,TUNE:r}});p.stdout.on('data',x=>t+=x);p.stderr.on('data',x=>process.stderr.write(x));p.on('close',()=>{out[r]=t&&JSON.parse(t);ok()})})))
  console.log('// per sprint: dry, rain, snow as [Club, Pro]')
  for(const r of roads){console.log(`  ${r}:${JSON.stringify(out[r].table).replace(/0\./g,'.')},`);if(out[r].miss.length)console.log('   // missed: '+out[r].miss.join('; '))}
}

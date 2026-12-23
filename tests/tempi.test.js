// What gold, silver and bronze ask for with the four-wheel driving model (tempi.js, tempi-dati.js).
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.__route='ny73'
const {readFileSync}=await import('node:fs'),net=globalThis.fetch
globalThis.fetch=async(p,...a)=>/^https?:/.test(String(p))?net(p,...a):new Response(readFileSync('public/'+String(p).replace(/^\.\//,'')))
const {aims,clean}=await import('../src/tempi.js'),{tempi}=await import('../src/tempi-dati.js'),{lineup}=await import('../src/motor.js'),{routeSkill,parFor}=await import('../src/race.js')
const {medalFor,medalTargets,weatherPace}=await import('../src/classification.js'),{Carriera}=await import('../src/carriera.js'),{weatherNames}=await import('../src/climate.js')
const roads=Object.entries(routeSkill).map(([r,l])=>[r,l.length])
const each=f=>{for(const [road,n] of roads)for(let course=-1;course<n;course++)lineup.forEach((c,car)=>f(road,course,car,c.name+' on '+road+' '+(course+1)))}

test('every vehicle has a target on every sprint and every whole road, in every weather',()=>{
  each((road,course,car,where)=>{for(const w of weatherNames){
    const a=aims(course,car,w,0,road)
    assert.ok(a?.length===3&&a.every(t=>Number.isFinite(t)&&t>20),where+', '+w+': '+a)
    assert.ok(a[0]<a[1]&&a[1]<a[2],where+', '+w+': gold, silver and bronze are not in order: '+a)
  }})
})
test('rain is not quicker than a dry road, snow is not quicker than rain',()=>{
  each((road,course,car,where)=>{
    const [dry,rain,snow]=['Dry','Rain','Snow'].map(w=>clean(course,car,w,road))
    assert.ok(rain>=dry*.985&&snow>=rain*.985,where+': '+[dry,rain,snow].map(x=>x.toFixed(1)))
  })
  for(const [a,b] of [['Changing','Dry'],['After rain','Dry'],['Storm','Rain']])assert.deepEqual(aims(0,0,a,0,'ny73'),aims(0,0,b,0,'ny73'))
})
test('a rolling start takes the same seconds off all three',()=>{
  each((road,course,car,where)=>{
    const a=aims(course,car,'Dry',0,road),b=aims(course,car,'Dry',1,road)
    a.forEach((t,i)=>assert.ok(Math.abs(t-b[i]-tempi.roll[car])<.11,where+': '+a+' and '+b))
  })
})
test('a slow vehicle is asked for a slow time: the bus and the plow need at least one and a half times as long as the sports car',()=>{
  for(const [road,n] of roads)for(let c=0;c<n;c++)for(const heavy of [11,12,14])assert.ok(aims(c,heavy,'Dry',0,road)[0]>1.5*aims(c,0,'Dry',0,road)[0],lineup[heavy].name+' on '+road+' '+(c+1))
})
test('where nobody has measured there are no numbers, and the older targets go on',()=>{
  assert.equal(aims(0,0,'Dry',0,'strada'),null)
  assert.equal(aims(0,99,'Dry',0,'ny73'),null)
  const old=medalTargets(parFor(0),0,weatherPace('Dry'))
  assert.ok(old[0]>50&&old[0]<old[1]&&old[1]<old[2])
})
test('a medal that has been won stays won when the targets get harder',()=>{
  const p=new Carriera(true)
  p.award('ny73',0,3)
  const t=aims(0,0,'Dry',0,'ny73')[2]-.1 // (today this time is worth bronze)
  assert.equal(medalFor(t,aims(0,0,'Dry',0,'ny73')),1)
  assert.equal(p.award('ny73',0,1),false)
  assert.equal(p.medal('ny73',0),3)
  // .. and the menu shows the one that has been won (main.js bestMedal)
  assert.match(readFileSync('src/main.js','utf8'),/bestMedal\(course\)\{[^]{0,120}let best=real&&sprints\[course\]\?this\.progress\.medal\(routeName,course\):0/)
})

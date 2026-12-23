// The measured times of the four-wheel driving model, from the measurement into the game: checks that nothing is missing and writes src/tempi-dati.js.
//   node tools/tempi.mjs zeiten.json (a trial script, not in this repository)
import {readFileSync,writeFileSync} from 'node:fs'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..'),from=process.argv[2]
if(!from){console.log('node tools/tempi.mjs <zeiten.json>');process.exit(2)}
const z=JSON.parse(readFileSync(from,'utf8')),faults=[],need=(ok,what)=>{if(!ok)faults.push(what)},good=x=>Number.isFinite(x)&&x>0
const {routeSkill}=await import('../src/race.js'),{lineup}=await import('../src/motor.js'),roads=Object.fromEntries(Object.entries(routeSkill).map(([r,l])=>[r,l.length]))
for(const [r,n] of Object.entries(roads)){
  need(z.good[r]?.length===n&&z.good[r].every(good),'good: '+r);need(good(z.whole[r]),'whole: '+r)
  need(z.gold[r]?.length===n&&z.gold[r].every(g=>g.length===3&&g.every(good)),'gold: '+r)
  for(const [id,w] of Object.entries(z.own)){need(w.length===3&&w.every(o=>o[r]?.length===n&&o[r].every(good)),'own: '+id+' '+r);need(good(z.wholeOwn[id]?.[r]),'wholeOwn: '+id+' '+r)}
}
lineup.forEach((c,id)=>{need(z.car[id]?.length===3&&z.car[id].every(good),'car: '+id+' '+c.name);need(good(z.wholeCar[id]),'wholeCar: '+id+' '+c.name);need(good(z.roll[id]),'roll: '+id+' '+c.name)})
need(good(z.silver)&&good(z.bronze)&&z.silver<z.bronze,'silver, bronze')
if(faults.length){console.log('not written, missing or wrong:\n  '+faults.join('\n  '));process.exit(1)}
const row=o=>'{'+Object.entries(o).map(([k,v])=>k+':'+JSON.stringify(v)).join(',')+'}'
writeFileSync(path.join(root,'src/tempi-dati.js'),`// Written by tools/tempi.mjs, not by hand. How it is used: tempi.js.
//   good, whole   seconds of a good clean run in the Corsa on a dry road from a standing start: every sprint, the whole road
//   car, wholeCar how much longer each vehicle needs: [dry, rain, snow], the whole road
//   own, wholeOwn the same for the heavy ones, which lose their time on the hills: road by road
//   gold          what gold asks for, as a share of that time: by road, sprint and weather. silver, bronze: the same everywhere
//   roll          seconds that a rolling start saves
export const tempi={
  good:${row(z.good)},
  whole:${row(z.whole)},
  car:${JSON.stringify(z.car)},
  wholeCar:${JSON.stringify(z.wholeCar)},
  own:{${Object.entries(z.own).map(([id,w])=>id+':['+w.map(row).join(',\n    ')+']').join(',\n   ')}},
  wholeOwn:{${Object.entries(z.wholeOwn).map(([id,o])=>id+':'+row(o)).join(',\n   ')}},
  gold:${row(z.gold)},
  silver:${z.silver},bronze:${z.bronze},wholeGold:${z.wholeGold??1.07},heavyGold:${z.heavyGold??1.04},
  roll:${JSON.stringify(z.roll)}}
`)
console.log('src/tempi-dati.js written:',Object.keys(roads).length,'roads,',lineup.length,'vehicles')

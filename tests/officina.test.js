import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import * as O from '../src/officina.js'
import {lineup} from '../src/motor.js'

const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),m}}

test('every ready-made car and a thousand random ones survive their share code',()=>{
  const same=(a,b,what)=>{for(const k of Object.keys(a)){if(/^#/.test(a[k]??'')&&/^#/.test(b[k]??''))for(const i of [1,3,5])assert.ok(Math.abs(parseInt(a[k].slice(i,i+2),16)-parseInt(b[k].slice(i,i+2),16))<=8,what+' '+k);else if(typeof a[k]==='number')assert.ok(Math.abs(a[k]-b[k])<.04,what+' '+k+': '+a[k]+' '+b[k]);else assert.equal(b[k],a[k],what+' '+k)}}
  for(const b of O.builds){const o=O.cleanOrder({...O.stock(b.car),...b.o},b.car),r=O.decodeOrder(O.encodeOrder(o,b.car));assert.equal(r.car,b.car);same(o,r.order,b.name)}
  // (every car comes back as itself; and a code of version 7, a State Trooper with a little dirt, still opens)
  for(let car=0;car<lineup.length;car++){const o=O.cleanOrder({...O.stock(car),dirt:.25},car),r=O.decodeOrder(O.encodeOrder(o,car));assert.equal(r?.car,car,lineup[car].name);same(o,r.order,lineup[car].name)}
  assert.equal(O.decodeOrder('5G000-00M07-KR')?.car,6)
  const rand=O.dice(7)
  for(let i=0;i<1000;i++){const o=O.cleanOrder(O.randomOrder(rand,i%6,{race:i%2===0}),i%6),c=O.encodeOrder(o,i%6),r=O.decodeOrder(c);assert.ok(c.length<=120);same(o,r.order,'random '+i)}
})
test('a damaged or foreign code is refused, not half read',()=>{
  const c=O.encodeOrder(O.stock(2),2)
  for(const t of ['','EMPIRE',null,undefined,c.slice(0,-3),c.slice(0,9)+'!'+c.slice(10),'x'.repeat(400)])assert.equal(O.decodeOrder(t),null,String(t).slice(0,20))
})
test('whatever is stored, an order comes out whole',()=>{
  for(const junk of [null,7,'x',[],{paint:'red',fin:99,num:1e9,ride:NaN,plate:{},wheel:-4,parts:1e12},{a:null,b:'#12',tint:'2',power:Infinity}]){
    const o=O.cleanOrder(junk,4),s=O.stock(4)
    assert.deepEqual(Object.keys(o).sort(),Object.keys(s).sort())
    for(const v of Object.values(o))assert.ok(v===null||typeof v==='string'||Number.isFinite(v))
    assert.match(o.paint,/^#[0-9a-f]{6}$/)
  }
})
test('plates: eight characters, no slurs, ordinary words pass',()=>{
  assert.equal(O.plateText('leaf  peeper 23').length<=8,true)
  for(const t of ['GRAPE','BEANS','COCKPIT','TITAN','DICKENS','EMPIRE','CLOVE 23','PEACOCK','ADK 46ER'])assert.ok(O.plateAllowed(t),t)
  for(const t of ['SH1T','N1GG3R','KKK','COCK','COCKPITT'.replace('PITT','S')])assert.ok(!O.plateAllowed(t),t)
})
test('the garage remembers, and works where nothing may be stored',()=>{
  const store=mem(),a=new O.Archivio(6,{store});a.orders[1]=O.cleanOrder({...O.stock(1),paint:'#3a1745',design:2},1);a.owned.add('wheel:6');assert.ok(a.save())
  const b=new O.Archivio(6,{store});assert.equal(b.orders[1].paint,'#3a1745');assert.equal(b.orders[1].design,2);assert.ok(b.owned.has('wheel:6'))
  const shut={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}},c=new O.Archivio(6,{store:shut});assert.equal(c.save(),false);assert.equal(c.orders.length,6)
  store.setItem('empire-autumn-garage','{"v":1,"orders":[{"paint":');assert.equal(new O.Archivio(6,{store}).orders.length,6)
  store.setItem('empire-autumn-garage',JSON.stringify({v:9,orders:[{paint:'#ffffff'}]}));assert.equal(new O.Archivio(6,{store}).orders[0].paint,O.stock(0).paint)
})
test('the first minute has enough to choose from, and the rest has a price or a level',()=>{
  const free=l=>l.filter(x=>!(x.level>1)&&!x.cost).length
  assert.ok(free(O.allPaints)>30);assert.ok(free(O.wheels)>=6);assert.ok(free(O.designs)>=6)
  for(const l of [O.allPaints,O.wheels,O.designs,O.wings,O.fronts,O.skirts,O.voices])for(const x of l)assert.ok(!(x.level>12),x.name)
})
test('every level up to the sixth opens something without a price',()=>{
  for(let l=2;l<=6;l++)assert.ok(O.opensAt(l).some(x=>!x.cost),'level '+l)
})
test('no two opponents of a road look alike, and they stay who they are',()=>{
  const grid=[['J. Mercer',1],['K. Doyle',0],['T. Walsh',2],['R. Hayes',1],['D. Brennan',0]].map(([name,carId])=>({name,carId}))
  for(const road of ['ny218','ny23a','whiteface','ny86','ny73','ny9n']){
    const a=O.scuderia(grid,road);assert.deepEqual(a,O.scuderia(grid,road))
    for(const k of ['paint','design','num','wheel'])assert.equal(new Set(a.map(o=>o[k])).size,5,road+' '+k)
  }
})
test('tuning gives and takes: nothing is better everywhere',()=>{
  const o=O.stock(0),t=(x)=>O.tuneOf({...o,...x},0)
  assert.ok(t({power:1}).power>1&&t({power:1}).grip<t({power:0}).grip)
  const s=t({tyre:0}),w=t({tyre:2});assert.ok(s.dry>w.dry&&s.snow<w.snow)
  assert.ok(Math.abs(t({}).power-1)<1e-9&&Math.abs(t({}).drift)<.21)
})
test('every setup slider changes how the car drives, and the factory setting changes nothing',async()=>{
  globalThis.__route='ny218'
  const {Drive,TICK}=await import('../src/drive.js')
  // One second on the brakes with the wheel turned: how far the nose comes round.
  const turned=(tune,pedal=.7)=>{
    const s=new Drive();s.weather=3;s.trafficEnabled=false;s.reset(3600,'free');s.traffic=[];s.tune=null
    for(let i=0;i<14/TICK&&s.vel<30;i++)s.tick({throttle:1,brake:0,turn:Math.max(-.4,Math.min(.4,-s.yaw*4-(s.l-1)*.2))})
    s.tune=tune;const y=s.yaw
    for(let i=0;i<1/TICK;i++)s.tick({throttle:0,brake:pedal,turn:.5})
    return s.yaw-y
  }
  const o=O.stock(0),t=x=>O.tuneOf({...o,drift:0,power:.5,...x},0),middle=turned(t({}))
  assert.ok(turned(t({brakes:0}))>middle*1.15,'brakes at the rear turn the car in')
  assert.ok(turned(t({brakes:1}))<middle*.87,'brakes at the front run wide')
  assert.ok(Math.abs(turned(t({brakes:0}),0)-turned(t({brakes:1}),0))<1e-6,'no pedal, no difference')
  assert.ok(turned(t({drift:1}))>middle*1.05,'a loose tail comes round')
})
// The place of the garage on each road: the lens never in a house, never under the ground.
for(const id of ['ny218','ny23a','whiteface','ny86','ny73','ny9n'])test('the garage camera stays in the open on '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/garage-check.mjs',id],{encoding:'utf8',maxBuffer:1e7}).trim().split('\n').pop())
  assert.ok(r.houses>4,'the houses of the road were read')
  assert.ok(r.house>3,'nearest house '+r.house+' m from the lens at '+r.d)
  assert.ok(r.ground<0,'ground '+r.ground+' m above the road')
  assert.ok(r.rise<.12,'the road rises '+r.rise+' m into the view')
  assert.equal(r.free,null,'the lens leaves the carriageway')
})

test('a locked level is named only on the page where the part was chosen, and what is for sale can be bought beside it',async()=>{
  const {OfficinaPagina}=await import('../src/officina-pagina.js'),{stock,wheels,wings}=await import('../src/officina.js')
  const officina={owned:new Set(),orders:[],save(){}};officina.orders[3]=stock(3)
  const progress={level:1,credits:9000,spend(c){if(c>this.credits)return false;this.credits-=c;return true}}
  const b=Object.assign(Object.create(OfficinaPagina.prototype),{app:{state:{carId:3},officina,progress,audio:{cue(){}}},order:stock(3),tab:3,build(){}})
  assert.equal(b.bill(),'')
  const dish=wheels.find(w=>w.level===4),neck=wings.findIndex(w=>w.level===7&&w.cost)
  b.order.wheel=dish.id
  assert.match(b.bill(),/Level 4/)
  for(const tab of [0,1,2,4,5,6,7]){b.tab=tab;assert.equal(b.bill(),'','page '+tab)}
  b.tab=3;assert.match(b.bill(),/Level 4/)
  progress.level=4;assert.match(b.bill(),/data-action="buy"/)
  b.tab=4;b.order.wing=neck
  assert.match(b.bill(),/Level 7/);assert.match(b.bill(),/data-action="buy"/)
  b.buy()
  assert.equal(progress.credits,9000-dish.cost)
  assert.ok(!/data-action="buy"/.test(b.bill()));assert.match(b.bill(),/Level 7/)
  assert.equal(officina.orders[3].wheel,dish.id);assert.equal(officina.orders[3].wing,stock(3).wing)
})

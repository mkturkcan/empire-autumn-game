import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {roadCards} from '../src/road-cards.js'
import {gradeOf,callText} from '../src/notes.js'
import {bothUnits} from '../src/itinerary.js'

// The six surveyed roads (public/real/<id>.json, tools/real-route.mjs). Each
// is checked in its own node process: route.js builds its tables at import.
const ids=['ny23a','whiteface','ny86','ny9n','ny73','ny218']
const script=fileURLToPath(new URL('./real-route-check.mjs',import.meta.url))
const facts={}
const check=id=>facts[id]??=JSON.parse(execFileSync(process.execPath,['--no-warnings',script,id],{encoding:'utf8',timeout:120000}).trim().split('\n').pop())

for(const id of ids)test(`Real road ${id}: survey, sprints, terrain, water and buildings`,()=>{
  const f=check(id)
  assert.equal(f.id,id,'route data loads')
  assert.equal(f.routeName,id)
  // Centreline: finite, 1 m spacing, no height steps or heading kinks.
  assert.equal(f.bad,0,'NaN on the centreline')
  assert.ok(f.minStep>.95&&f.maxStep<1.05,'spacing '+f.minStep+'..'+f.maxStep)
  assert.ok(f.maxRise<.5,'height step '+f.maxRise)
  assert.ok(f.maxTurn<.25,'heading kink '+f.maxTurn+' rad/m')
  // Sprints (the scenic picks): in order, not overlapping, inside the road,
  // about a minute at par, named after real places at both ends.
  assert.ok(f.sprints.length>=2&&f.sprints.length<=4)
  f.sprints.forEach((c,i)=>{
    assert.ok(c.start>=0&&c.finish<=f.LENGTH&&c.finish>c.start,'sprint '+i+' inside the road')
    if(i)assert.ok(c.start>=f.sprints[i-1].finish,"sprint "+i+" overlaps")
    assert.ok(c.finish-c.start>=1200&&c.finish-c.start<=3600,'sprint '+i+' length')
    assert.ok(c.par>=35&&c.par<=110,'sprint '+i+' par '+c.par)
    assert.match(c.title,/^.+ → .+$/,'sprint '+i+' named')
  })
  // Terrain: the surface at the centre is the road, and the lidar grid agrees.
  assert.ok(f.surface<.05,'road surface '+f.surface)
  assert.ok(f.lidar95<1,'lidar vs road profile (95th pct) '+f.lidar95)
  // Water below the road; no mapped building on the pavement.
  assert.equal(f.waterAboveCount,0,'water above the road: '+f.waterAbove.join('; '))
  assert.deepEqual(f.onRoad,[],'buildings on the pavement')
})

test('Road catalogue covers every surveyed road with an outline and named sprint ends',()=>{
  assert.deepEqual(roadCards.map(c=>c.id),ids)
  for(const c of roadCards){
    assert.ok(c.outline.length>20&&c.outline.every(([x,y])=>x>=0&&x<=1&&y>=0&&y<=1),c.id+' outline')
    assert.ok(c.climb>0&&c.top>c.bottom&&c.length>5000)
    for(const s of c.sprints)assert.ok(s.from&&s.to&&s.from!==s.to,c.id+' sprint names')
  }
  assert.equal(bothUnits(2880),'1.8 mi\u20032.9 km')
  assert.equal(bothUnits(2880,false),'2.9 km\u20031.8 mi')
})

test('Pace notes grade corners by radius and call hairpins',()=>{
  assert.deepEqual([20,40,60,100,150,230,400].map(gradeOf),[1,2,3,4,5,6,0])
  assert.equal(callText({sign:1,grade:3,hairpin:false,long:true}),'Right 3 long')
  assert.equal(callText({sign:-1,grade:1,hairpin:true}),'Left hairpin')
  // The real hairpins: the Bastion Falls horseshoe on NY-23A and the
  // Whiteface switchbacks.
  assert.ok(check('ny23a').hairpins.some(d=>d>5800&&d<6200))
  assert.ok(check('whiteface').hairpins.length>=2)
})

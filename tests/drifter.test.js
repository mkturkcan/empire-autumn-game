// The film's drifter (tools/drifter.js) must really slide, and leave the bend unhurt.
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.__route='ny218'
const {Drive,TICK}=await import('../src/drive.js')
const {Brio}=await import('../src/brio.js')
const {drifter,slides}=await import('../tools/drifter.js')

test('the drifter holds 20 degrees through both film bends of Storm King, with opposite lock and no contact',()=>{
  for(const [from,to,side] of [[3772,3886,1],[3548,3632,-1]]){
    let hits=0
    const s=new Drive(k=>{if(k==='impact')hits++})
    s.brio=new Brio(s);s.trafficEnabled=false;s.weather=3;s.assist='sport';s.reset(from-190,'drive');s.started=true
    const d=drifter({from,to})
    let sum=0,n=0,opposite=0
    for(let i=0;i<120*25&&s.d<to+60;i++){s.tick(d.controls(s,TICK));if(d.phase==='hold'&&s.d<to-15&&d.age>.5){sum+=d.angle;n++;if(s.steer*side<-.2)opposite++}}
    assert.ok(s.d>=to+60,'gets through')
    assert.equal(d.bend?.side??side,side)
    assert.ok(n>90&&sum/n>20&&sum/n<35,`mean angle ${(sum/n).toFixed(1)} over ${(n*TICK).toFixed(1)} s`)
    assert.ok(opposite>n*.9,'opposite lock');assert.equal(hits,0)
    assert.ok(Math.abs(Math.atan2(s.sideVel,s.vel))<.06,'straight at the end')
  }
  assert.ok(slides().length>8)
})

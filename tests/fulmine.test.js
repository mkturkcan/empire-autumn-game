import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shape,Fulmine} from '../src/fulmine.js'

test('a bolt reaches from the cloud to the land, whatever its number',()=>{
  const scene=new T.Scene(),bolt=new Fulmine(scene)
  for(let seed=0;seed<400;seed++){
    const lines=shape(seed),trunk=lines[0]
    assert.deepEqual([trunk[0][1],trunk.at(-1)[1]],[1,0]);assert.equal(trunk[0][2],1)
    assert.ok(lines.flat(2).every(Number.isFinite));assert.ok(trunk.every(([x])=>Math.abs(x)<.75),'number '+seed+' runs aside')
    bolt.build(seed,seed,{x:900,y:140,z:-2300},seed*.7,1700+seed*8,.1+.0004*seed)
    assert.ok(bolt.pieces>=8+128&&bolt.pieces<1100,bolt.pieces+' pieces')
  }
  assert.ok(bolt.a.every(Number.isFinite));bolt.show(.1,.8);assert.ok(bolt.mesh.visible);bolt.show(3,0);assert.ok(!bolt.mesh.visible)
})

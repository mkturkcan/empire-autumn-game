import test from 'node:test'
import assert from 'node:assert/strict'
import {climate,weatherNames,SNOW,STORM} from '../src/climate.js'

test('Weather indices are stable, Snow and Storm are appended',()=>{
  assert.deepEqual(weatherNames.slice(0,4),['Changing','After rain','Rain','Dry'])
  assert.equal(weatherNames[SNOW],'Snow')
  assert.equal(SNOW,4)
  assert.equal(weatherNames[STORM],'Storm')
  assert.equal(STORM,weatherNames.length-1)
})

test('Snow covers the ground, falls in bands and never rains',()=>{
  let low=1,high=0
  for(let d=0;d<24000;d+=50){
    const c=climate({},SNOW,d)
    assert.equal(c.rain,0)
    assert.equal(c.snow,1)
    assert(c.snowfall>=0&&c.snowfall<=1)
    assert(c.cover>.7&&c.cover<=1&&c.wetness>0&&c.wetness<1)
    low=Math.min(low,c.snowfall);high=Math.max(high,c.snowfall)
  }
  assert(high-low>.3,'flurry bands vary along the route')
})

test('Other and unknown weather modes carry no snow',()=>{
  for(const mode of [0,1,2,3,7,undefined,null,NaN]){
    const c=climate({},mode,13000)
    assert.equal(c.snow,0)
    assert.equal(c.snowfall,0)
    assert(Number.isFinite(c.rain)&&Number.isFinite(c.wetness))
  }
})

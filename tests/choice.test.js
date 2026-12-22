import test from 'node:test'
import assert from 'node:assert/strict'
import {automatic,frameCost,profiles} from '../src/fidelity.js'
import {cardPower,LIGHT} from '../src/leggero.js'

const pick=(card,w,h,rate=60)=>profiles[automatic({power:cardPower(`ANGLE (NVIDIA, NVIDIA GeForce ${card} Direct3D11 vs_5_0 ps_5_0, D3D11)`),memory:8},w,h,1,rate)].label
test('Auto takes what a card really manages 60 times a second in the rain',()=>{
  for(const [card,...want] of [['RTX 3060','Medium','Medium','Medium'],['RTX 4060','High','Medium','Medium'],['RTX 3070','High','High','Medium'],
    ['RTX 3080','Ultra','X-High','High'],['RTX 4090','Cinematic','Cinematic','Ultra'],['RTX 5090','Cinematic','Cinematic','Cinematic']])
    assert.deepEqual([[1920,1080],[2560,1440],[3840,2160]].map(([w,h])=>pick(card,w,h)),want,card)
})
test('Cards on which even Medium misses 60 get the light game, the others never do',()=>{
  const [fixed,each]=frameCost[2],need=(fixed+each*.53)*60/1000
  assert(Math.abs(need-LIGHT)<.12,'LIGHT follows frameCost: '+need.toFixed(2))
  for(const card of ['GTX 1060','GTX 970','GTX 1650','GTX 1660'])assert(cardPower('NVIDIA GeForce '+card)<LIGHT,card)
  for(const card of ['RTX 2060','RTX 3050','RTX 3060','RTX 4060','GTX 1080'])assert(cardPower('NVIDIA GeForce '+card)>LIGHT,card)
  // and there it reaches 60 with at least the pixels of a 1600x900 screen
  const [f,e]=frameCost[1];assert((f+e*1.44)*60/1000<=cardPower('NVIDIA GeForce GTX 1060'))
})
test('A stronger card, a smaller screen or a slower rate never get less',()=>{
  const get=(power,w,h,rate)=>automatic({power,memory:8},w,h,1,rate)
  for(const [w,h] of [[1366,768],[1920,1080],[2560,1440],[3840,2160]])for(const rate of [30,60,120])for(let p=.5;p<14;p*=1.15){
    const q=get(p,w,h,rate);assert(q>=2&&q<profiles.length)
    assert(get(p*1.3,w,h,rate)>=q&&get(p,w*.75,h*.75,rate)>=q&&get(p,w,h,rate/2)>=q)
  }
  assert.equal(automatic({power:9},1920,1080,1,60,true),1)
})

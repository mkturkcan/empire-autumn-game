// The farewell of a page (src/commiato.js): every array it can reach is found, and nothing that would have to be fetched first is asked for.
import test from 'node:test'
import assert from 'node:assert/strict'
import {schiere} from '../src/commiato.js'
import {frei} from '../src/frei.js'

test('Arrays are found in objects, lists, maps and under symbols, each once, and circles end',()=>{
  const a=new Float32Array(8),b=new Uint8Array(4),c=new Uint16Array(6),d=new ArrayBuffer(16),app={game:{list:[{a},{b}],map:new Map([[1,{c}]])},[Symbol('kit')]:{d},again:a};app.game.app=app
  const all=schiere([app]);assert.equal(all.size,4);for(const x of [a.buffer,b.buffer,c.buffer,d])assert.ok(all.has(x))
  frei(...all);for(const x of [a,b,c])assert.equal(x.length,0);assert.equal(d.byteLength,0)
})
test('What lies elsewhere is not fetched for it',()=>{
  let asked=0;const o={kept:new Float32Array(3)};Object.defineProperty(o,'array',{enumerable:true,configurable:true,get(){asked++;return new Float32Array(9)}})
  assert.equal(schiere([o]).size,1);assert.equal(asked,0)
})
test('It stops when its time is over',()=>{
  const deep=Array.from({length:3e5},(_,i)=>({i,n:{i}})),t=performance.now();schiere([deep],10);assert.ok(performance.now()-t<400)
})

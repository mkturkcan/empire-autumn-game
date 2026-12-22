import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

// Nothing that can be seen may ever be called hidden (orizzonte.js), and the look around has to be worth its while.
for(const id of ['ny23a','ny73','whiteface','ny218'])test('what the land hides on '+id,()=>{
  const o=JSON.parse(execFileSync(process.execPath,['tests/orizzonte-check.mjs',id],{encoding:'utf8',maxBuffer:1<<26}).trim().split('\n').at(-1))
  assert.equal(o.wrong,0,'seen although it was called hidden: '+o.worst)
  assert.equal(o.under,0,'the road runs under the land that hides (a tunnel?)')
  assert.ok(o.asked>9000&&o.hidden>.3,'hides too little: '+o.hidden)
})

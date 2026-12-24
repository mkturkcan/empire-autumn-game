// The table of machines (src/apparecchi.js): one place says what a PC, a Mac and a phone get, and every other file asks it.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {APPARECCHI,MEZZO,handheld} from '../src/apparecchi.js'
const {pc,mac,phone}=APPARECCHI,powers=[.15,.28,.5,.8,1,1.5,2,2.4,4],src=path.resolve(import.meta.dirname,'../src')
const files=fs.readdirSync(src).filter(f=>f.endsWith('.js')).map(f=>[f,fs.readFileSync(path.join(src,f),'utf8').replace(/^\s*\/\/.*$/gm,'').replace(/\s\/\/ .*$/gm,'')])

test('Every machine has every entry, and every entry is asked for somewhere',()=>{
  const keys=Object.keys(pc)
  for(const [name,m] of Object.entries(APPARECCHI)){assert.deepEqual(Object.keys(m),keys,name);assert.deepEqual(Object.keys(m.budget),Object.keys(pc.budget),name);assert.equal(m.kind,name)}
  // (column: leggero.js, before it is known which form of its column a machine gets)
  const asked=files.filter(([f])=>f!=='apparecchi.js').map(f=>f[1]).join('\n')
  for(const k of keys)if(k!=='budget')assert.match(asked,new RegExp('(?:apparecchio\\??|\\bcolumn)\\.'+k+'\\b'),k+' is in the table, and nobody asks for it')
})
test('No other file asks whether this is a phone',()=>{
  // (leggero.js finds it out; the pointer of the interface, which a touch screen on a PC has as well, is another question)
  for(const [f,text] of files)if(!['leggero.js','apparecchi.js'].includes(f)){
    assert.doesNotMatch(text,/\.handheld\b/,f+' asks machine.handheld: put a number into src/apparecchi.js instead')
    if(f!=='settings.js')assert.doesNotMatch(text,/apparecchio\??\.kind\b/,f+' asks for the kind of machine: put a number into src/apparecchi.js instead')
  }
})
test('A stronger chip never gets less, and a phone never more than a phone can hold',()=>{
  for(const m of [pc,mac,phone]){
    let last=null
    for(const p of powers){
      const now=[m.canvas(p),m.low(p)[0]*1e6,m.low(p)[1],...m.shadows(p,false)]
      if(last)now.forEach((v,i)=>assert.ok(v>=last[i],`${m.kind} at power ${p}: entry ${i} falls from ${last[i]} to ${v}`));last=now
    }
  }
  for(const p of powers){
    const [share,most]=phone.low(p);assert.ok(share<=1&&most<=1.3e6);assert.ok(phone.canvas(p)>=most&&phone.canvas(p)<=2.7e6)
    assert.ok(phone.shadows(p,true).reduce((a,n)=>a+n*n*4,0)<40e6,'shadow maps of a phone')
  }
  for(const k of ['pictures','corners','arrays','loading','letters','programs'])assert.ok(phone.budget[k]>0&&phone.budget[k]<=mac.budget[k]&&phone.budget[k]<=pc.budget[k],k)
  assert.ok(mac.budget.letters<=104621) // (the longest program that is known to run on an M5 Pro)
  assert.ok(phone.budget.pictures+phone.budget.corners+phone.budget.arrays<1100)
})
test('A Mac without a strong chip lies between a phone and a strong Mac',()=>{
  const list=(m,k,p)=>[typeof m[k]==='function'?m[k](p):m[k]].flat(9)
  for(const k of Object.keys(MEZZO)){
    assert.ok(k in mac,k)
    for(const p of [.65,1,1.5]){const [a,b,c]=[phone,MEZZO,mac].map(m=>list(m,k,p));assert.equal(b.length,c.length,k);if(typeof b[0]==='number')b.forEach((v,i)=>assert.ok(v>=a[i]&&v<=c[i],`${k} ${i}: ${a[i]} ${v} ${c[i]}`))}
  }
  // the strong ones do not take it, the weakest chips keep the short programs
  assert.ok(mac.rich(2.4,8));assert.ok(!mac.rich(1.5,8));assert.ok(MEZZO.rich(.65));assert.ok(!MEZZO.rich(.3))
})
test('What counts as a phone or a tablet',()=>{
  assert.equal(handheld(true,390,844),true);assert.equal(handheld(true,1032,1376),true)
  assert.equal(handheld(false,390,844),false);assert.equal(handheld(true,1920,1200),false)
})

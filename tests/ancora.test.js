import test from 'node:test'
import assert from 'node:assert/strict'

// A browser that can only just decode pictures: which ones fail, and how often, is said by the test.
const fails=new Map(),asked=[]
globalThis.fetch=async url=>{asked.push(String(url));return {ok:true,status:200,blob:async()=>({url:String(url)})}}
globalThis.createImageBitmap=async(b,o={})=>{
  const k=[...fails.keys()].find(k=>b.url.includes(k)),n=k?fails.get(k):0
  if(n){fails.set(k,n-1);throw new Error('The source image could not be decoded.')}
  return {width:o.resizeWidth??4,height:o.resizeHeight??4,tone:b.url.length,close(){}}
}
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h}getContext(){let t=0;return {drawImage(b){t=b.tone},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(t)})}}}
const {scanLayers}=await import('../src/scan.js'),{ancora,darkroom}=await import('../src/sviluppo.js')
const layer=(set,i)=>set.map.image.data.subarray(i*set.map.image.width*set.map.image.height*4)

test('a picture that fails is asked for again and counts as on its way meanwhile',async()=>{
  let n=0;const job=ancora(async()=>{if(++n<3)throw Error('no memory');return n},3,20)
  await new Promise(r=>setTimeout(r,5));assert.equal(darkroom().left,1)
  assert.equal(await job,3);assert.equal(darkroom().left,0)
})
test('it gives up after the last try, and at once where nothing is there',async()=>{
  let n=0;await assert.rejects(ancora(async()=>{n++;throw Error('no memory')},3,5));assert.equal(n,3)
  n=0;await assert.rejects(ancora(async()=>{n++;throw Error('scan x/diff.jpg: 404')},3,5));assert.equal(n,1)
})
test('one layer whose picture fails once costs the ground nothing',async()=>{
  fails.set('beta/diff',1);const s=await scanLayers(['alpha','beta','gamma'],8).ready
  assert.equal(s.map.image.width,8);assert.equal(fails.get('beta/diff'),0)
  assert.notDeepEqual([...layer(s,1).slice(0,3)],[118,104,88])
})
test('one layer that never comes is plain earth, the others are there',async()=>{
  fails.set('delta/nor',99);const s=await scanLayers(['alpha','delta','gamma'],8).ready
  assert.equal(s.map.image.width,8);assert.deepEqual([...layer(s,1).slice(0,4)],[118,104,88,128]);assert.notDeepEqual([...layer(s,2).slice(0,3)],[118,104,88])
  fails.delete('delta/nor')
})
test('without any picture the blank ones stay, as before',async()=>{
  fails.set('omega/',99);const s=await scanLayers(['omega','omega/b'],8).ready
  assert.equal(s.map.image.width,1);fails.clear()
})

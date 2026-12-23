// The sound of a film as strict readers want it: X looks into the descriptors before it takes a file, and refused one whose lengths did not add up (Dec 23, 2026).
import test from 'node:test'
import assert from 'node:assert/strict'
import {mp4,esDescriptor} from '../tools/film-mp4.mjs'

// Every descriptor ends exactly where the next one begins, the last one where the box ends.
function walk(b,from=0,to=b.length,out=[]){
  for(let p=from;p<to;){
    const id=b[p++];let n=0,c;do{c=b[p++];n=n<<7|c&127}while(c&128)
    assert.ok(p+n<=to,`descriptor ${id} says ${n} bytes, there are ${to-p}`)
    out.push([id,n]);if(id===3)walk(b,p+3,p+n,out);if(id===4)walk(b,p+13,p+n,out);if(id===5)out.push(['asc',b.subarray(p,p+n).toString('hex')]);p+=n
  }
  return out
}
test('the lengths in the description of the sound add up',()=>{
  for(const asc of [[0x11,0x90],[0x11,0x90,0x56,0xe5,0]]){
    const d=walk(esDescriptor(asc,2))
    assert.deepEqual(d.filter(x=>x[0]!=='asc').map(x=>x[0]),[3,4,5,6])
    assert.equal(d.find(x=>x[0]==='asc')[1],Buffer.from(asc).toString('hex'))
  }
})
test('a whole film: the box of the sound holds that description and nothing else',()=>{
  const film=mp4({video:{data:Buffer.alloc(120,1),sizes:Array(60).fill(2),keys:Array.from({length:60},(_,i)=>i%30===0),avcC:Buffer.from([1,100,0,40,255,225,0,1,0x67,1,0,1,0x68])},audio:{asc:[0x11,0x90],rate:48000,frames:Array.from({length:47},()=>Buffer.alloc(5,2))},W:64,H:36,fps:60})
  const i=film.indexOf('esds')-4,n=film.readUInt32BE(i);assert.ok(i>0)
  walk(film.subarray(i+12,i+n))
  // the boxes of the file as well, one after the other to its last byte
  let o=0;const names=[];while(o<film.length){names.push(film.toString('latin1',o+4,o+8));o+=film.readUInt32BE(o)}
  assert.equal(o,film.length);assert.deepEqual(names,['ftyp','moov','mdat'])
})

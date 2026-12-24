// The cellar (src/cantina.js): what its own unpacking makes of what a browser has packed.
import test from 'node:test'
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import {larghezza,unten} from '../src/cantina.js'
import {inflate,blocchi,ganz} from '../src/scompatta.js'
const rnd=(s=>()=>(s=s*16807%2147483647)/2147483647)(77)
const kinds={
  empty:new Uint8Array(0),one:new Uint8Array([7]),zeros:new Uint8Array(3e5),noise:Uint8Array.from({length:2e5},()=>256*rnd()),
  few:Uint8Array.from({length:3e5},()=>'aabbbbccccdeeeefgh'.charCodeAt(18*rnd())),
  corners:new Uint8Array(Float32Array.from({length:9e4},(_,i)=>i%3?Math.round(rnd()*80)/16:(i>>5)*.25+rnd()).buffer),
  steps:new Uint8Array(Uint16Array.from({length:9e4},(_,i)=>[1,1,65534,2,1,1][i%6]).buffer),
}
test('Whatever a browser has packed comes back byte for byte',()=>{
  for(const [name,x] of Object.entries(kinds))for(const o of [{level:1},{level:6},{level:9},{level:0},{strategy:zlib.constants.Z_FIXED},{strategy:zlib.constants.Z_HUFFMAN_ONLY},{strategy:zlib.constants.Z_RLE}]){
    const out=inflate(new Uint8Array(zlib.deflateRawSync(x,o)),new Uint8Array(x.length));assert.ok(Buffer.from(out).equals(Buffer.from(x)),name+' '+JSON.stringify(o))
  }
})
test('In steps it is the same, and none of them is long',()=>{
  const x=kinds.corners,out=new Uint8Array(x.length);let n=0;for(const at of blocchi(new Uint8Array(zlib.deflateRawSync(x)),out)){n++;assert.ok(at<=x.length)}
  assert.ok(n>3,n+' steps');assert.ok(Buffer.from(out).equals(Buffer.from(x)))
})
test('A whole gzip file is checked against its sum',()=>{
  const x=kinds.few,p=new Uint8Array(zlib.gzipSync(x));assert.ok(Buffer.from(ganz(p)).equals(Buffer.from(x)))
  for(const k of [p.length-6,p.length-3,p.length>>1,0]){const q=p.slice();q[k]^=9;assert.throws(()=>ganz(q),/scompatta/,'byte '+k)}
})
test('A few megabytes take a fraction of a second',()=>{
  const x=new Uint8Array(4e6);for(let i=0;i<x.length;i++)x[i]=i%32<20?(i>>5)*(i%7):256*rnd()
  const p=new Uint8Array(zlib.deflateRawSync(x)),out=new Uint8Array(x.length);inflate(p,out);const t=performance.now();inflate(p,out);const ms=performance.now()-t
  assert.ok(Buffer.from(out).equals(Buffer.from(x)));assert.ok(ms<900,ms.toFixed(0)+' ms')
})
test('What never went down is left alone',()=>{assert.equal(unten({}),false);assert.equal(larghezza({array:new Uint16Array(3)}),2);assert.equal(larghezza({array:new Uint32Array(3)}),4)})

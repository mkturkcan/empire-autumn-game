// The package for itch.io gets its pictures through tools/itch-bagno.js. What stands in clear texels must come through: numbers (the puddles of every road) and the colour
// round each leaf. Up to version 11.1 it was read back as black.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'

const text=fs.readFileSync(new URL('../tools/itch-bagno.js',import.meta.url),'utf8')
const {bytewise}=new Function('onmessage','postMessage','self',text+'\nreturn {bytewise}')(null,()=>{},{})
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
const part=(name,body)=>Buffer.concat([u32(body.length),Buffer.from(name),body,Buffer.alloc(4)]) // (nobody asks for the check sum)
// A PNG whose rows are packed in the five ways a PNG knows, by turns.
function png(w,h,rgba,cut=1){
  const s=w*4,rows=[];const at=(x,y)=>x<0||y<0?0:rgba[y*s+x]
  for(let y=0;y<h;y++){const f=y%5,row=Buffer.alloc(s+1);row[0]=f
    for(let x=0;x<s;x++){const a=at(x-4,y),b=at(x,y-1),c=x<4?0:at(x-4,y-1),e=a+b-c,A=Math.abs(e-a),B=Math.abs(e-b),C=Math.abs(e-c)
      row[x+1]=rgba[y*s+x]-[0,a,b,a+b>>1,A<=B&&A<=C?a:B<=C?b:c][f]}
    rows.push(row)}
  const z=zlib.deflateSync(Buffer.concat(rows)),n=Math.ceil(z.length/cut)
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),part('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),part('tEXt',Buffer.from('a b')),...Array.from({length:cut},(_,i)=>part('IDAT',z.subarray(i*n,(i+1)*n))),part('IEND',Buffer.alloc(0))])
}
test('A PNG with clear texels keeps the colour in them, whichever way its rows are packed',async()=>{
  let a=5;const rnd=()=>(a=Math.imul(a,48271)%2147483647)/2147483647,w=37,h=23
  const rgba=Uint8Array.from({length:w*h*4},(_,i)=>i%4===3?(rnd()<.6?0:255*Math.abs(rnd())):(i/4%w*6+Math.abs(rnd())*60)&255)
  assert(rgba.some((v,i)=>i%4===3&&!v&&rgba[i-1]+rgba[i-2]+rgba[i-3]>0))
  for(const cut of [1,3]){const o=await bytewise(new Blob([png(w,h,rgba,cut)]));assert.deepEqual([o.w,o.h],[w,h]);assert.deepEqual([...o.data],[...rgba])}
})
test('A picture of another kind is refused, not guessed at',async()=>{
  const b=png(2,2,new Uint8Array(16));b[24]=16;await assert.rejects(bytewise(new Blob([b])),/another kind/)
})

// The driver's compartments as numbers, as the game reads them: every part in the space of the cabin, hands and wheel in their rest pose.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {unpackCockpits} from '../../src/cockpit.js'
import {makeGrip} from '../../src/cockpit-hands.js'
export const root=path.resolve(import.meta.dirname,'../..')
export function models(){
  let b=fs.readFileSync(path.join(root,'public/models/cockpit.bin'));if(b[0]===31)b=zlib.gunzipSync(b)
  return unpackCockpits(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
}
// A point of the wheel's frame (the hands live in it too) in the cabin.
export const column=(m,x,y,z)=>{const c=Math.cos(m.phi),s=Math.sin(m.phi);return [x+m.x,y*c-z*s+m.y,y*s+z*c+m.z]}
export const turn=(m,x,y,z)=>{const c=Math.cos(m.phi),s=Math.sin(m.phi);return [x,y*c-z*s,y*s+z*c]}
// Rest pose of the hands (cockpit.js: wrists − (±.214,−.054,.074)): the rim of each car has its own width.
export function rest(id){const g=makeGrip();g.pose(id,0);return [0,1].map(i=>g.uniforms.wrists.value[i].x-(i?1:-1)*.214)}
// parts: {key: {pos,nor,uv,fin,idx}} in the space of the cabin
export function inCabin(m,id,g,frame){
  const p=g.attributes.position.array,n=g.attributes.normal.array,f=g.attributes.finish.array,uv=g.attributes.uv.array,c=p.length/3,pos=new Float32Array(3*c),nor=new Float32Array(3*c),off=frame==='hands'?rest(id):[0,0],k=n instanceof Int8Array?127:1
  for(let i=0;i<c;i++){
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2];let q=[x,y,z],w=[n[3*i]/k,n[3*i+1]/k,n[3*i+2]/k]
    if(frame){q=column(m,x+(frame==='hands'?off[x<0?0:1]:0),y,z);w=turn(m,...w)}
    const l=Math.hypot(...w)||1;pos.set(q,3*i);nor.set([w[0]/l,w[1]/l,w[2]/l],3*i)
  }
  return {pos,nor,uv,fin:f,idx:Uint32Array.from(g.index.array)}
}
export function join(parts){
  let v=0,t=0;for(const p of parts){v+=p.pos.length/3;t+=p.idx.length}
  const pos=new Float32Array(3*v),nor=new Float32Array(3*v),uv=new Float32Array(2*v),fin=new Float32Array(3*v),idx=new Uint32Array(t),from=[];let a=0,b=0
  for(const p of parts){from.push([a,b/3]);pos.set(p.pos,3*a);nor.set(p.nor,3*a);uv.set(p.uv,2*a);fin.set(p.fin,3*a);for(let i=0;i<p.idx.length;i++)idx[b+i]=p.idx[i]+a;a+=p.pos.length/3;b+=p.idx.length}
  return {pos,nor,uv,fin,idx,from}
}
// 8 bit RGB → PNG
export function png(file,w,h,rgb){
  const crc=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^c>>>1:c>>>1;t[n]=c>>>0}return b=>{let c=0xffffffff;for(const x of b)c=t[(c^x)&255]^c>>>8;return (c^0xffffffff)>>>0}})()
  const chunk=(k,d)=>{const o=Buffer.alloc(12+d.length);o.writeUInt32BE(d.length,0);o.write(k,4,'latin1');d.copy(o,8);o.writeUInt32BE(crc(o.subarray(4,8+d.length)),8+d.length);return o}
  const raw=Buffer.alloc(h*(3*w+1));for(let y=0;y<h;y++){Buffer.from(rgb.buffer,rgb.byteOffset+y*3*w,3*w).copy(raw,y*(3*w+1)+1)}
  const head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=2
  fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',zlib.deflateSync(raw,{level:3})),chunk('IEND',Buffer.alloc(0))]))
}

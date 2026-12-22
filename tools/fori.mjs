// Bakes public/surface/fori.png: the holes in a roof of crowns, seen from the
// sun. src/raggi.js looks every point of the air up in it, so one lookup says
// whether a sunbeam passes there.
//   node tools/fori.mjs [out.png]
// One tile is 94 m wide and repeats without a seam. Holes have the size of
// real ones, half a metre to a metre and a half, ragged, and stand in loose
// groups where two crowns meet; about a twelfth of the roof is open.
import {writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
const N=512,out=process.argv[2]||'public/surface/fori.png'
const hash=(x,y,s)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);h=Math.imul(h^h>>>16,1597334677);return ((h^h>>>15)>>>0)/4294967296}
const ease=t=>t*t*t*(t*(t*6-15)+10),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
// Gradient noise on a lattice of `cells` across the tile, so it wraps.
const noise=(u,v,cells,seed)=>{
  const x=u*cells,y=v*cells,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j
  const dot=(a,b)=>{const t=hash((i+a)%cells,(j+b)%cells,seed)*6.2831853;return Math.cos(t)*(f-a)+Math.sin(t)*(g-b)}
  return mix(mix(dot(0,0),dot(1,0),ease(f)),mix(dot(0,1),dot(1,1),ease(f)),ease(g))
}
const field=new Float32Array(N*N)
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=(x+.5)/N,v=(y+.5)/N
  field[y*N+x]=.8*noise(u,v,29,1)+.75*noise(u,v,61,2)+.3*noise(u,v,113,3)+.4*noise(u,v,6,4)
}
const sorted=Float32Array.from(field).sort(),at=p=>sorted[Math.floor(p*(N*N-1))],lo=at(.83),hi=at(.97)
let open=0
const raw=Buffer.alloc((N+1)*N)
for(let y=0;y<N;y++)for(let x=0;x<N;x++){const m=smooth(lo,hi,field[y*N+x]);open+=m/N/N;raw[y*(N+1)+1+x]=Math.round(m*255)}
const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^c>>>1:c>>>1;return c>>>0})
const chunk=(name,data)=>{
  const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length,0);b.write(name,4,'latin1');data.copy(b,8)
  let c=~0;for(let i=4;i<8+data.length;i++)c=table[(c^b[i])&255]^c>>>8
  b.writeUInt32BE(~c>>>0,8+data.length);return b
}
const head=Buffer.alloc(13);head.writeUInt32BE(N,0);head.writeUInt32BE(N,4);head[8]=8
writeFileSync(out,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]))
console.log(out,`open ${(100*open).toFixed(1)} %`)

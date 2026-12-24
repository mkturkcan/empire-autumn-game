// Scompatta (unpacking): the game's own inflate, for what comes packed (deposito.js) and for what lies packed in the cellar of a phone (cantina.js).
// The browser's DecompressionStream hands on what it has unpacked in pieces of 64 KB and leaves every one of them in the page until it clears up. It never did in a whole drive:
// 180 MB of garbage once a road stood, and a hundred more for the houses along it.
//   blocchi(src,dst)   unpacks step by step: a few hundred microseconds from one yield to the next (a block of the pack)
//   inflate(src,dst)   at once
//   gunzip(part)       a whole gzip file (a blob, or bytes of its own, which are gone afterwards), unpacked beside the page and checked against its own sum
// (macchina, intero, banco: their text goes into the worker as it stands here, so nothing from outside may be used in them)
import {frei} from './frei.js'
const macchina=()=>{
  // RFC 1951
  const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LX=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0]
  const DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DX=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13]
  const ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]
  // Lengths of codes -> a table that has the symbol and its length for whatever bits come next. (Three desks for them: every block brings new ones.)
  const desk=[]
  function table(len,k){
    const count=new Uint16Array(16),code=new Uint16Array(16);let most=1;for(const l of len){count[l]++;if(l>most)most=l}
    count[0]=0;for(let b=1,c=0;b<16;b++)code[b]=c=c+count[b-1]<<1
    const t=k===undefined?new Uint16Array(1<<most):(desk[k]??=new Uint16Array(32768)).subarray(0,1<<most).fill(0)
    len.forEach((l,s)=>{if(!l)return;let c=code[l]++,r=0;for(let b=0;b<l;b++){r=r<<1|c&1;c>>=1}for(;r<t.length;r+=1<<l)t[r]=s<<4|l})
    return t
  }
  let fixed=null
  return function*(src,dst){
    let p=0,bits=0,have=0,o=0,last=0
    const get=n=>{while(have<n){bits|=src[p++]<<have;have+=8}const v=bits&(1<<n)-1;bits>>>=n;have-=n;return v}
    const symbol=t=>{while(have<15){bits|=src[p++]<<have;have+=8}const e=t[bits&t.length-1],l=e&15;bits>>>=l;have-=l;return e>>4}
    // One block. (a function of its own: the state of a generator is slow to get at)
    const block=()=>{
      last=get(1);const kind=get(2)
      if(kind===0){p-=have>>3;bits=have=0;const n=src[p]|src[p+1]<<8;p+=4;dst.set(src.subarray(p,p+n),o);p+=n;o+=n;return}
      if(kind===3)throw Error('scompatta: not packed')
      let L,D
      if(kind===1)[L,D]=fixed??=[table(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),table(Array(30).fill(5))]
      else{
        const nl=get(5)+257,nd=get(5)+1,nc=get(4)+4,cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[ORDER[i]]=get(3)
        const C=table(cl,0),all=[];while(all.length<nl+nd){const s=symbol(C);if(s<16)all.push(s);else{const v=s===16?all.at(-1):0;for(let n=s===16?3+get(2):s===17?3+get(3):11+get(7);n--;)all.push(v)}}
        L=table(all.slice(0,nl),1);D=table(all.slice(nl),2)
      }
      const lm=L.length-1,dm=D.length-1,end=dst.length
      for(;;){
        while(have<15){bits|=src[p++]<<have;have+=8}
        const e=L[bits&lm],l=e&15,s=e>>4;bits>>>=l;have-=l
        if(s<256){if(!l||o>=end)throw Error('scompatta: damaged');dst[o++]=s;continue}
        if(s===256)break
        let n=LB[s-257]+get(LX[s-257]);while(have<15){bits|=src[p++]<<have;have+=8}
        const f=D[bits&dm],m=f&15;bits>>>=m;have-=m;let q=o-DB[f>>4]-get(DX[f>>4]);if(q<0||o+n>end)throw Error('scompatta: damaged');while(n--)dst[o++]=dst[q++]
      }
    }
    while(!last){block();yield o}
    if(o!==dst.length)throw Error('scompatta: '+o+' of '+dst.length)
  }
}
export const blocchi=macchina()
export const inflate=(src,dst)=>{for(const _ of blocchi(src,dst));return dst}

// a whole gzip file
const intero=blocchi=>{
  let sums=null
  return b=>{
    const n=b.length,f=b[3],word=k=>(b[k]|b[k+1]<<8|b[k+2]<<16|b[k+3]<<24)>>>0;let h=10
    if(b[0]!==31||b[1]!==139)throw Error('scompatta: no gzip')
    if(f&4)h+=2+(b[h]|b[h+1]<<8);if(f&8)while(b[h++]);if(f&16)while(b[h++]);if(f&2)h+=2
    const out=new Uint8Array(word(n-4));for(const _ of blocchi(b.subarray(h,n-8),out));
    if(!sums){sums=new Int32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=8;k--;)c=c&1?c>>>1^0xEDB88320:c>>>1;sums[i]=c}}
    let c=-1;for(let i=0;i<out.length;i++)c=c>>>8^sums[(c^out[i])&255]
    if((c^-1)>>>0!==word(n-8))throw Error('scompatta: damaged')
    return out
  }
}
const banco=whole=>{
  self.onmessage=async({data:{id,part}})=>{
    try{
      const b=new Uint8Array(part.arrayBuffer?await part.arrayBuffer():part),out=whole(b);self.postMessage({id,out},[out.buffer])
      try{b.buffer.transfer?b.buffer.transfer(0):structuredClone(0,{transfer:[b.buffer]})}catch{}
    }catch(e){self.postMessage({id,error:String(e&&e.message||e)})}
  }
}
export const ganz=intero(blocchi)
let worker=null,next=0
const jobs=new Map()
function hire(){
  worker=new Worker(URL.createObjectURL(new Blob(['('+banco+')(('+intero+')(('+macchina+')()))'],{type:'text/javascript'})))
  worker.onmessage=({data:{id,out,error}})=>{
    const j=jobs.get(id);jobs.delete(id);j?.(out??Error(error))
    // (nothing left to do: the worker's own memory is worth more than its life)
    if(!jobs.size)setTimeout(()=>{if(!jobs.size&&worker){worker.terminate();worker=null}},4000)
  }
  worker.onerror=()=>{worker?.terminate();worker=false;for(const j of [...jobs.values()])j(Error('no worker'));jobs.clear()}
}
export async function gunzip(part){
  if(worker===null)try{hire()}catch{worker=false}
  if(worker){
    const own=!(part instanceof Blob)
    const out=await new Promise(ok=>{const id=++next;jobs.set(id,ok);worker.postMessage({id,part:own?part.buffer:part},own?[part.buffer]:[])})
    if(!(out instanceof Error))return out
    if(own||worker)throw out
  }
  const b=new Uint8Array(part instanceof Blob?await part.arrayBuffer():part.buffer),out=ganz(b);frei(b);return out
}

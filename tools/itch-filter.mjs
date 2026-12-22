// Puts the numbers of a mesh in an order that gzip likes: per block of 64 KB the difference to the element before it (stride, width in
// bytes), then all first bytes, all second bytes and so on. Whichever of the kinds gives the smallest block wins. A car shrinks from 1.4 to
// 0.6 MB that way, without losing a bit. src/deposito.js `ordina` turns it back; the list of kinds must be the same there.
import {deflateRawSync,gzipSync} from 'node:zlib'
export const BLOCK=1<<16,KINDS=[[0,0],[2,2],[4,2],[6,2],[8,2],[12,2],[16,2],[20,2],[4,4],[8,4],[12,4],[1,1],[4,1],[12,1],[16,1]]
function turn(d,[s,w]){
  if(!s)return d
  const n=d.length,o=Buffer.alloc(n),dv=new DataView(d.buffer,d.byteOffset,n),rows=Math.floor(n/s),t=Buffer.from(d),tv=new DataView(t.buffer,t.byteOffset,n)
  for(let i=Math.floor((n-w)/w)*w;i>=s;i-=w){
    if(w===1)t[i]=(d[i]-d[i-s])&255
    else if(w===2){const e=(dv.getInt16(i,true)-dv.getInt16(i-s,true))<<16>>16;tv.setUint16(i,((e<<1)^(e>>15))&65535,true)}
    else{const e=(dv.getInt32(i,true)-dv.getInt32(i-s,true))|0;tv.setUint32(i,((e<<1)^(e>>31))>>>0,true)}
  }
  let k=0;for(let c=0;c<s;c++)for(let r=0;r<rows;r++)o[k++]=t[r*s+c]
  for(let i=rows*s;i<n;i++)o[k++]=t[i]
  return o
}
// {data, raw, filtered}: the shortest of plain, gzip, and filter with gzip.
export function shrink(d){
  const plain=gzipSync(d,{level:9})
  let best={data:d,raw:0,filtered:0}
  if(plain.length<d.length*.97)best={data:plain,raw:d.length,filtered:0}
  const kinds=Buffer.alloc(Math.ceil(d.length/BLOCK)),parts=[]
  for(let b=0;b<kinds.length;b++){
    const x=d.subarray(b*BLOCK,(b+1)*BLOCK);let top=null
    KINDS.forEach((k,i)=>{const o=turn(x,k),n=deflateRawSync(o,{level:4}).length;if(!top||n<top.n*.995)top={o,n,i}})
    kinds[b]=top.i;parts.push(top.o)
  }
  const other=gzipSync(Buffer.concat([kinds,...parts]),{level:9})
  if(other.length<best.data.length*.97)best={data:other,raw:d.length,filtered:1}
  return best
}

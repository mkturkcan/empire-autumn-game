// Packs what the generators beside this file have made into one file for the game: light at every corner of the three interiors (luce.mjs), the gloves
// (guanti.mjs).  node tools/cabina/impacca.mjs → public/models/abitacolo.bin
// Layout after gunzip: 'ABT1', then blocks: name (4 letters), length (uint32), bytes. Numbers lie channel by channel, each as the difference from the
// one before, so that they pack well; sellaio.js reads them.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {root,models} from './leggi.mjs'
import {vicini} from '../../src/sellaio.js'
const home=path.join(root,'temp/cabina')
// next: the corner each one is measured from (vicini in sellaio.js)
export const planes=(a,k,next)=>{const n=a.length/k,o=new Uint8Array(a.length);for(let c=0,p=0;c<k;c++)for(let i=0;i<n;i++,p++)o[p]=a[i*k+c]-(i?a[next[i]*k+c]:0)&255;return Buffer.from(o.buffer)}
export const wide=(a,k,next)=>{const n=a.length/k,lo=new Uint8Array(a.length),hi=new Uint8Array(a.length);for(let c=0,p=0;c<k;c++)for(let i=0;i<n;i++,p++){const d=a[i*k+c]-(i?a[next[i]*k+c]:0)<<16>>16,z=(d<<1^d>>31)&65535;lo[p]=z&255;hi[p]=z>>8}return Buffer.concat([Buffer.from(hi.buffer),Buffer.from(lo.buffer)])}
const blocks=[],put=(name,b)=>{const h=Buffer.alloc(8);h.write(name,0,4,'latin1');h.writeUInt32LE(b.length,4);blocks.push(h,b);console.log(name,b.length,'→',zlib.gzipSync(b,{level:9}).length,'bytes')}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  // The grain of the rays goes first: twice the mean with the neighbours on the same face (3 cm) that are nearly as bright, so the file is a fifth smaller and flat faces are calm.
  const calm=(a,g,see,off)=>{
    const P=g.attributes.position.array,N=g.attributes.normal.array,I=g.index.array,n=P.length/3,key=new Map(),of=new Int32Array(n)
    for(let i=0;i<n;i++){const k=[0,1,2].map(j=>Math.round(P[3*i+j]*12000)).join()+'|'+[0,1,2].map(j=>Math.round(N[3*i+j]/24)).join();of[i]=key.has(k)?key.get(k):(key.set(k,i),i)}
    for(let t=0;t<2;t++){
      const s=new Float32Array(5*n),L=Float32Array.from({length:n},(_,i)=>Math.sqrt(Math.hypot(a[4*i],a[4*i+1],a[4*i+2]))),link=(i,j)=>{const e=(L[i]-L[j])/.035,d=Math.hypot(P[3*i]-P[3*j],P[3*i+1]-P[3*j+1],P[3*i+2]-P[3*j+2]),c=(N[3*i]*N[3*j]+N[3*i+1]*N[3*j+1]+N[3*i+2]*N[3*j+2])/16129,w=Math.max(0,1-d/.03)*Math.max(0,c*4-3)*(see[off+j]?1:0)*Math.exp(-e*e);if(w>1e-3){const o=5*of[i];for(let k=0;k<4;k++)s[o+k]+=w*a[4*j+k];s[o+4]+=w}}
      for(let k=0;k<I.length;k+=3)for(const [x,y] of [[0,1],[1,2],[2,0],[1,0],[2,1],[0,2]])link(I[k+x],I[k+y])
      const b=a.slice();for(let i=0;i<n;i++){const o=5*of[i],w=s[o+4];for(let k=0;k<4;k++)b[4*i+k]=w>.01?.45*a[4*of[i]+k]+.55*s[o+k]/w:a[4*of[i]+k]}
      a=b
    }
    return a
  }
  // One interior: cabin and wheel, meshes of their own. Direction times amount in steps of two (of 127), what the trim sends back in steps of four; what nobody sees repeats its neighbour and costs nothing.
  // (gain: a cab all of windows and light gray plastic, where light goes round more often than twice)
  const lux=(name,m,file,gain=1)=>{
    const raw=new Float32Array(fs.readFileSync(path.join(home,`luce-${file}.f32`)).buffer.slice(0)),see=fs.readFileSync(path.join(home,`luce-${file}.see`)),part=[]
    let off=0
    for(const g of [m.cabin,m.wheel]){
      const n=g.attributes.position.count,a=calm(raw.slice(4*off,4*(off+n)),g,see,off),next=vicini(g.index.array,n,g.attributes.position.array),q=new Int8Array(4*n)
      for(let i=0;i<n;i++){
        if(!see[off+i]&&i){for(let k=0;k<4;k++)q[4*i+k]=q[4*next[i]+k];continue}
        const x=a[4*i]*gain,y=a[4*i+1]*gain,z=a[4*i+2]*gain,l=Math.hypot(x,y,z),k=l>1e-9?Math.sqrt(Math.min(1,l))/l:0
        ;[x*k,y*k,z*k].forEach((v,j)=>q[4*i+j]=Math.round(127*v/2));q[4*i+3]=Math.round(127*Math.sqrt(Math.min(1,Math.max(0,a[4*i+3]*gain*gain)))/4)
      }
      part.push([planes(q,4,next),n]);off+=n
    }
    if(4*off!==raw.length)throw Error('light of another model: run luce.mjs again ('+file+')')
    put(name,Buffer.concat([0,1,2,3].flatMap(c=>part.map(([p,n])=>p.subarray(c*n,c*n+n)))))
  }
  const M=models();M.forEach((m,id)=>lux('LUX'+id,m,id))
  const {cabina}=await import(process.env.CABINA?'file:///'+path.resolve(process.env.CABINA).replaceAll('\\','/'):'../../src/cabina.js')
  // (the two old cabs look out through small panes, but they are painted sheet from door to door)
  const {donatore}=await import('./luce.mjs')
  for(const [file,gain] of Object.entries({bus:2.1,plow:2.8,ridge:2.3,farm:3.3,fire:3.8}))if(fs.existsSync(path.join(home,`luce-${file}.f32`)))lux((file+' ').slice(0,4),cabina(file,M[donatore[file]??0]),file,gain)
  const g=path.join(home,'mano.bin');if(fs.existsSync(g))put('MANO',fs.readFileSync(g));if(process.env.VECCHI)put('MANI',fs.readFileSync(path.join(home,'guanti.bin')))
  const file=zlib.gzipSync(Buffer.concat([Buffer.from('ABT1','latin1'),...blocks]),{level:9}),to=process.env.OUT||path.join(root,'temp/cabina/abitacolo.bin');fs.writeFileSync(to,file);console.log(to,(file.length/1024).toFixed(0),'KB')
}

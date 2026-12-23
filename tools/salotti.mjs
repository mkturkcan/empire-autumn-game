// The light of the windows at every corner of the interiors of src/salotti.js, worked out beforehand as tools/cabina/luce.mjs does it for the others: rays from every corner to the real panes
// (screen, doors, roof, rear), past everything that stands in between, then twice more from what they hit, each in its own colour's lightness.
//   node tools/salotti.mjs <file,file...|all> [threads=8] [rays=160]     → public/models/salotto-<file>.bin (full game) and salotto-<file>-lite.bin; OUT=<folder> writes them elsewhere
// Every change of a shape in src/salotti.js needs this once more, else the game falls back to a plain guess of the light.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {tree,cast,hit} from './cabina/raggi.mjs'
const vetro={26:.78,27:.72,28:.26},{abs,sqrt,cos,sin,min,max,hypot,PI}=Math
if(!isMainThread){
  const {T,P,pos,nor,fin,idx,kf,ki,albedo,rays,skipIds}=workerData,skip=n=>skipIds[n]
  // what leaves the room: through a pane, or through the rear window that nobody has drawn
  const fuori=(x,y,z,a,b,c)=>cast(P,x,y,z,a,b,c)?vetro[kf[3*ki[3*hit.i]]]??0:c>.25&&b>-.15&&z+c*(.95-y)/max(.02,b)>.8?.42:0
  // the driver: trunk and head in dark cloth
  const balls=[[-.345,.70,.40,.20,.30,.14],[-.345,1.10,.33,.085,.12,.1]],corpo=(px,py,pz,dx,dy,dz)=>{for(const b of balls){const ox=(px-b[0])/b[3],oy=(py-b[1])/b[4],oz=(pz-b[2])/b[5],x=dx/b[3],y=dy/b[4],z=dz/b[5],A=x*x+y*y+z*z,B=ox*x+oy*y+oz*z,C=ox*ox+oy*oy+oz*oz-1,D=B*B-A*C;if(D>0&&C>0&&-B-sqrt(D)>0)return (-B-sqrt(D))/A}return 0}
  parentPort.on('message',({from,to,first})=>{
    const out=new Float32Array(4*(to-from))
    for(let i=from;i<to;i++){
      const nx=nor[3*i],ny=nor[3*i+1],nz=nor[3*i+2],a=abs(nx)>.7?[0,1,0]:[1,0,0];let ax=a[1]*nz-a[2]*ny,ay=a[2]*nx-a[0]*nz,az=a[0]*ny-a[1]*nx;const l=hypot(ax,ay,az);ax/=l;ay/=l;az/=l
      const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax,px=pos[3*i]+nx*6e-4,py=pos[3*i+1]+ny*6e-4,pz=pos[3*i+2]+nz*6e-4,spin=(i*.61803398875)%1,lift=(i*.7548776662)%1
      let sx=0,sy=0,sz=0,back=0
      for(let k=0;k<rays;k++){
        const u=(k+lift)/rays,v=(k*.61803398875+spin)%1,r=sqrt(u),h=sqrt(1-u),c=r*cos(2*PI*v),s=r*sin(2*PI*v),dx=ax*c+bx*s+nx*h,dy=ay*c+by*s+ny*h,dz=az*c+bz*s+nz*h,body=corpo(px,py,pz,dx,dy,dz)
        if(cast(T,px,py,pz,dx,dy,dz,body||9,false,skip)){
          const n=hit.i,q=idx[3*n],e=idx[3*n+1],d=idx[3*n+2]
          if(first)back+=(first[q]*(1-hit.u-hit.v)+first[e]*hit.u+first[d]*hit.v)*albedo[fin[3*q]]
          else if(fin[3*q]===18&&hit.t>.1){sx+=dx*.2;sy+=dy*.2;sz+=dz*.2}
          continue
        }
        if(body){if(first)back+=.012;continue}
        const g=fuori(px,py,pz,dx,dy,dz)*(dy<0?.62:1);sx+=dx*g;sy+=dy*g;sz+=dz*g
      }
      const o=4*(i-from);out[o]=sx/rays;out[o+1]=sy/rays;out[o+2]=sz/rays;out[o+3]=back/rays
    }
    parentPort.postMessage({from,out})
  })
}else{
  try{os.setPriority(+(process.env.NICE??10))}catch{}
  const {models,inCabin,join,root}=await import('./cabina/leggi.mjs'),{faceSeats,spots}=await import('./cabina/luce.mjs'),{planes}=await import('./cabina/impacca.mjs'),{vicini}=await import('../src/sellaio.js'),{salotto,piani,vestiti}=await import(process.env.SALA?'file:///'+process.env.SALA:'../src/salotti.js')
  const [which='trillium',threads='8',rays='160']=process.argv.slice(2),M=models(),to=process.env.OUT||path.join(root,'public/models');fs.mkdirSync(to,{recursive:true})
  const share=a=>{const s=new a.constructor(new SharedArrayBuffer(a.byteLength));s.set(a);return s}
  for(const file of which==='all'?Object.keys(piani):which.split(','))for(const lite of process.env.ONLY==='full'?[false]:process.env.ONLY==='lite'?[true]:[false,true]){
    const t0=Date.now(),f=salotto(file,M[1],{lite}),J=join([inCabin(f,0,f.cabin),inCabin(f,0,f.wheel,'wheel')]),K=inCabin(f,0,f.glass),n=J.pos.length/3,nt=J.idx.length/3,{seen}=faceSeats(J),S=spots(J,seen),skipIds=share(Uint8Array.from({length:nt},(_,t)=>[22,53].includes(J.fin[3*J.idx[3*t]])?1:0))
    const albedo=new Float32Array(81),tab=vestiti(file);for(let k=0;k<81;k++){const q=tab[k];albedo[k]=q?q[4]>.5?.45:.2126*q[0][0]+.7152*q[0][1]+.0722*q[0][2]:.04};albedo[18]=.25;albedo[20]=albedo[21]=.02;albedo[24]=albedo[25]=.4;albedo[31]=.3
    const data={T:tree(J.pos,J.idx),P:tree(K.pos,K.idx),pos:share(S.at),nor:share(J.nor),fin:share(J.fin),idx:share(J.idx),kf:share(K.fin),ki:share(K.idx),albedo:share(albedo),skipIds},res=new Float32Array(4*n)
    const pass=async(rays,first)=>{const W=Array.from({length:+threads},()=>new Worker(new URL(import.meta.url),{workerData:{...data,rays}})),part=Math.ceil(n/(threads*6));let next=0;await Promise.all(W.map(w=>new Promise((ok,no)=>{const go=()=>{if(next>=n){w.terminate();return ok()}const from=next;next=min(n,next+part);w.postMessage({from,to:next,first})};w.on('message',({from,out})=>{for(let i=0;i<out.length/4;i++){const a=4*(from+i);if(first)res[a+3]=out[4*i+3];else for(let k=0;k<3;k++)res[a+k]=out[4*i+k]}go()});w.on('error',no);go()})))}
    await pass(+rays,null)
    // three times round the room: what comes back is measured from the light of the panes and what had come back before
    for(let turn=0;turn<3;turn++){const e=new Float32Array(new SharedArrayBuffer(4*n));for(let i=0;i<n;i++)e[i]=hypot(res[4*i],res[4*i+1],res[4*i+2])*1.0+(turn?res[4*i+3]:0);await pass(Math.ceil(rays/(turn<2?4:2)),e)}
    // the grain of the rays goes: twice the mean with the neighbours on the same face that are nearly as bright (impacca.mjs, calm)
    const calm=(a,g,off)=>{const P=g.attributes.position.array,N=g.attributes.normal.array,I=g.index.array,c=P.length/3,key=new Map(),of=new Int32Array(c);for(let i=0;i<c;i++){const k=[0,1,2].map(j=>Math.round(P[3*i+j]*12000)).join()+'|'+[0,1,2].map(j=>Math.round(N[3*i+j]/24)).join();of[i]=key.has(k)?key.get(k):(key.set(k,i),i)}
      for(let t=0;t<2;t++){const s=new Float32Array(5*c),L=Float32Array.from({length:c},(_,i)=>sqrt(hypot(a[4*i],a[4*i+1],a[4*i+2])))
        for(let k=0;k<I.length;k+=3)for(const [x,y] of [[0,1],[1,2],[2,0],[1,0],[2,1],[0,2]]){const i=I[k+x],j=I[k+y],e=(L[i]-L[j])/.05,d=hypot(P[3*i]-P[3*j],P[3*i+1]-P[3*j+1],P[3*i+2]-P[3*j+2]),q=(N[3*i]*N[3*j]+N[3*i+1]*N[3*j+1]+N[3*i+2]*N[3*j+2])/16129,w=max(0,1-d/.045)*max(0,q*4-3)*(seen[off+j]?1:0)*Math.exp(-e*e);if(w>1e-3){const o=5*of[i];for(let m=0;m<4;m++)s[o+m]+=w*a[4*j+m];s[o+4]+=w}}
        const b=a.slice();for(let i=0;i<c;i++){const o=5*of[i],w=s[o+4];for(let m=0;m<4;m++)b[4*i+m]=w>.01?.45*a[4*of[i]+m]+.55*s[o+m]/w:a[4*of[i]+m]}a=b}
      return a}
    const gain=+(process.env.GAIN??1),part=[];let off=0
    for(const g of [f.cabin,f.wheel]){const c=g.attributes.position.count,a=calm(res.slice(4*off,4*(off+c)),g,off),next=vicini(g.index.array,c,g.attributes.position.array),q=new Int8Array(4*c)
      // Paper stuck on the windscreen (5) glows from behind. The program turns every face to the eye, so that light is laid on the side one sees, a little more of it at the upper edge.
      const M=g.attributes.finish.array,U=g.attributes.uv
      for(let i=0;i<c;i++){if(M[3*i]===5){const l=Math.round(63.5*(.61+1.3*U.getY(i)));q.set([0,l,l,1],4*i);continue}if(!seen[off+i]&&i){for(let k=0;k<4;k++)q[4*i+k]=q[4*next[i]+k];continue}const x=a[4*i]*gain,y=a[4*i+1]*gain,z=a[4*i+2]*gain,l=hypot(x,y,z),k=l>1e-9?sqrt(min(1,l))/l:0;[x*k,y*k,z*k].forEach((v,j)=>q[4*i+j]=Math.round(127*v/2));q[4*i+3]=Math.round(127*sqrt(min(1,max(0,a[4*i+3]*gain)))/4)}
      part.push([planes(q,4,next),c]);off+=c}
    const b=Buffer.concat([0,1,2,3].flatMap(c=>part.map(([p,n])=>p.subarray(c*n,c*n+n)))),head=Buffer.alloc(8);head.write((file+' ').slice(0,4),0,4,'latin1');head.writeUInt32LE(b.length,4)
    const name=path.join(to,`salotto-${file}${lite?'-lite':''}.bin`),z=zlib.gzipSync(Buffer.concat([Buffer.from('ABT1','latin1'),head,b]),{level:9});fs.writeFileSync(name,z)
    let m1=0,m2=0,k=0;for(let i=0;i<n;i++)if(seen[i]){m1+=hypot(res[4*i],res[4*i+1],res[4*i+2]);m2+=res[4*i+3];k++}
    console.log(file,lite?'light':'full',n,'corners, seen',k,'triangles',nt,'light',(m1/k).toFixed(3),'back',(m2/k).toFixed(3),(z.length/1024).toFixed(0),'KB',((Date.now()-t0)/1000).toFixed(1),'s')
  }
  process.exit(0)
}

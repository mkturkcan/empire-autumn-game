// What light reaches every corner of the driver's compartments: rays to the real openings (windscreen, side windows, rear light), past the wheel, the dash,
// the seats and the driver himself, and once more from what they hit. Four bytes a corner (sqrt, signed): direction the light comes from times how much of
// it arrives (car's frame: x right, y up, z back), and what the trim around sends back.
//   node tools/cabina/luce.mjs [threads] [rays]     → temp/cabina/luce-<model>.bin (cabin, wheel: Int8 × 4 a corner), read by impacca.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {tree,cast,hit} from './raggi.mjs'
import {models,inCabin,join,root} from './leggi.mjs'
export const home=path.join(root,'temp/cabina')
// The openings as cockpit.js knows them (reflectedOpenings): what leaves the metal through one of them has reached the day. Glass takes a quarter.
export function opening(px,py,pz,dx,dy,dz){
  let best=9e9,share=0
  const k=dy-.666*dz,g=.773+.666*(pz+1.02)-py;if(k!==0){const t=g/k;if(t>0){const y=py+dy*t,x=px+dx*t;if(y>.785&&y<1.292&&Math.abs(x)<.806-.303*(y-.79)&&t<best){best=t;share=.76}}}
  if(dx!==0){const t=(Math.sign(dx)*.75-px)/dx;if(t>0&&t<best){const y=py+dy*t,z=pz+dz*t;if(y>.8&&y<1.252&&z<.683&&z+.59-1.11*(y-.806)>0){best=t;share=.7}}}
  if(dz>0){const t=(1.09-pz)/dz;if(t>0&&t<best){const y=py+dy*t,x=px+dx*t;if(y>.814&&y<1.183&&Math.abs(x)<.616){best=t;share=.5}}}
  return share
}
// The same for the upright cabs of src/cabina.js: the tall screen, the windows of the doors, and what comes through from behind (a bus is a room of windows).
export function openingCab(c,px,py,pz,dx,dy,dz){
  let best=9e9,share=0;const [xc,y0,z0,w0]=c.lastra[0],[y1,z1,w1]=c.lastra[1],g=(z1-z0)/(y1-y0),k=dz-g*dy
  if(k!==0){const t=(z0+g*(py-y0)-pz)/k;if(t>0){const y=py+dy*t,x=px+dx*t-xc;if(y>y0&&y<y1&&Math.abs(x)<w0+(w1-w0)*(y-y0)/(y1-y0)){best=t;share=.76}}}
  if(dx!==0)for(const s of [-1,1]){const [za,zb,yt,x,ya]=c.side[s<0?0:1],t=(x-px)/dx;if(t>0&&t<best&&dx*s>0){const y=py+dy*t,z=pz+dz*t;if(y>ya&&y<yt&&z>za&&z<zb){best=t;share=.7}}}
  if(c.bus&&dz>0&&!share)share=.16
  return share
}
// Two seats, the driver's trunk and head: dark cloth nobody has modelled, and yet it takes the light from behind.
const balls=[[-.345,.72,.42,.21,.31,.15],[-.345,1.11,.33,.085,.12,.1],[.345,.62,.52,.24,.36,.13],[-.345,.62,.56,.24,.36,.13]]
export function body(px,py,pz,dx,dy,dz){
  px-=shift[0];py-=shift[1];pz-=shift[2]
  for(const b of balls){
    const ox=(px-b[0])/b[3],oy=(py-b[1])/b[4],oz=(pz-b[2])/b[5],x=dx/b[3],y=dy/b[4],z=dz/b[5],A=x*x+y*y+z*z,B=ox*x+oy*y+oz*z,C=ox*ox+oy*oy+oz*oz-1,D=B*B-A*C
    if(D>0&&C>0&&-B-Math.sqrt(D)>0)return true
  }
  return false
}
const shift=workerData?.cab?.shift??[0,0,0]
const pale=m=>[59,75,14,13,65].includes(m)?.2:[6,7,8,31,58,64,76,79,34].includes(m)?.4:m===18?.25:[2,15,35,67].includes(m)?.1:.055
if(!isMainThread){
  const {T,pos,nor,fin,idx,from,to,rays,first,skipIds,cab}=workerData,skip=n=>skipIds[n],out=new Float32Array(4*(to-from))
  const put=(o,n)=>{const [x,y,z]=n,a=Math.abs(x)>.7?[0,1,0]:[1,0,0],tx=a[1]*z-a[2]*y,ty=a[2]*x-a[0]*z,tz=a[0]*y-a[1]*x,l=Math.hypot(tx,ty,tz);return [tx/l,ty/l,tz/l,(y*tz-z*ty)/l,(z*tx-x*tz)/l,(x*ty-y*tx)/l]}
  for(let i=from;i<to;i++){
    const nx=nor[3*i],ny=nor[3*i+1],nz=nor[3*i+2],[ax,ay,az,bx,by,bz]=put(0,[nx,ny,nz]),px=pos[3*i]+nx*4e-4,py=pos[3*i+1]+ny*4e-4,pz=pos[3*i+2]+nz*4e-4
    let sx=0,sy=0,sz=0,back=0;const spin=(i*.61803398875)%1,lift=(i*.7548776662)%1
    for(let k=0;k<rays;k++){
      const u=(k+lift)/rays,v=(k*.61803398875+spin)%1,r=Math.sqrt(u),h=Math.sqrt(1-u),c=r*Math.cos(6.28318530718*v),s=r*Math.sin(6.28318530718*v)
      const dx=ax*c+bx*s+nx*h,dy=ay*c+by*s+ny*h,dz=az*c+bz*s+nz*h
      const inside=cast(T,px,py,pz,dx,dy,dz,9,false,skip),t=hit.t,n=hit.i,hu=hit.u,hv=hit.v
      if(!inside){
        if(body(px,py,pz,dx,dy,dz)){back+=.004;continue}
        const g=(cab?openingCab(cab,px,py,pz,dx,dy,dz):opening(px,py,pz,dx,dy,dz))*(dy<0?.7:1);if(g){sx+=dx*g;sy+=dy*g;sz+=dz*g}else back+=.006
      }else{
        const a=idx[3*n],b=idx[3*n+1],d=idx[3*n+2]
        if(first){const w=1-hu-hv,e=first[a]*w+first[b]*hu+first[d]*hv;back+=e*pale(fin[3*a])}
        else if(fin[3*a]===18&&t>.12){const g=.2;sx+=dx*g;sy+=dy*g;sz+=dz*g} // (the lacquer outside sends some of the sky in)
      }
    }
    const o=4*(i-from);out[o]=sx/rays;out[o+1]=sy/rays;out[o+2]=sz/rays;out[o+3]=back/rays
  }
  parentPort.postMessage(out);process.exit(0)
}
export async function bake(J,count,{threads=5,rays=192,quiet=false,cab=null,spots=null}={}){
  const T=tree(J.pos,J.idx),share=a=>{const s=new a.constructor(new SharedArrayBuffer(a.byteLength));s.set(a);return s},n=J.idx.length/3,skipIds=new Uint8Array(new SharedArrayBuffer(n))
  for(let t=0;t<n;t++){const f=J.fin[3*J.idx[3*t]];skipIds[t]=f===22||f===53||f===20||f===21?1:0} // (cards with letters; the dials lie flat in their wells)
  const pos=share(spots??J.pos),nor=share(J.nor),fin=share(J.fin),idx=share(J.idx),v=J.pos.length/3,res=new Float32Array(4*v)
  for(const pass of [0,1]){
    const first=pass?(()=>{const e=new Float32Array(new SharedArrayBuffer(4*v));for(let i=0;i<v;i++)e[i]=Math.hypot(res[4*i],res[4*i+1],res[4*i+2]);return e})():null
    const N=pass?Math.ceil(rays/2):rays,total=pass?count:v,part=Math.ceil(total/(threads*4)),jobs=[];for(let a=0;a<total;a+=part)jobs.push([a,Math.min(total,a+part)])
    const t0=Date.now();let next=0
    await Promise.all(Array.from({length:threads},async()=>{while(next<jobs.length){const [from,to]=jobs[next++];await new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:{T,pos,nor,fin,idx,from,to,rays:N,first,skipIds,cab}});w.on('message',o=>{for(let i=from;i<to;i++){const a=4*(i-from),b=4*i;if(pass)res[b+3]=o[a+3];else for(let k=0;k<3;k++)res[b+k]=o[a+k]}ok()});w.on('error',no)})}}))
    if(!quiet)console.log(pass?'second light':'first light',total,'corners',((Date.now()-t0)/1000).toFixed(1),'s')
  }
  return res
}
// Many panels are single sheets, and some turn their normal away from the seats (the game flips it towards the eye): light has to be gathered on the side
// that somebody sees. Also tells which corners nobody ever sees, from no seat: they cost nothing in the file.
const eyes0=[[-.345,1.105,.18],[-.25,1.12,.08],[-.43,1.07,.24],[-.345,1.02,.1],[.345,1.1,.2],[0,1.12,.66]]
export function faceSeats(J,at=[0,0,0]){
  const eyes=eyes0.map(e=>e.map((v,k)=>v+at[k]))
  const T=tree(J.pos,J.idx),v=J.pos.length/3,vote=new Float32Array(v),seen=new Uint8Array(v),{pos,nor,idx,fin}=J,cards=n=>{const f=fin[3*idx[3*n]];return f===22||f===53}
  for(let t=0;t<idx.length;t+=3){
    const [a,b,c]=[idx[t],idx[t+1],idx[t+2]],p=[0,1,2].map(k=>(pos[3*a+k]+pos[3*b+k]+pos[3*c+k])/3),u=[0,1,2].map(k=>pos[3*b+k]-pos[3*a+k]),w=[0,1,2].map(k=>pos[3*c+k]-pos[3*a+k])
    const g=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],m=[0,1,2].map(k=>nor[3*a+k]+nor[3*b+k]+nor[3*c+k]),side=Math.sign(g[0]*m[0]+g[1]*m[1]+g[2]*m[2])||1
    for(let e=0;e<eyes.length;e++){
      const d=p.map((x,k)=>x-eyes[e][k]),l=Math.hypot(...d);if(cast(T,...eyes[e],d[0]/l,d[1]/l,d[2]/l,l*(1-1e-3)-2e-4,true,cards))continue
      const s=-Math.sign(g[0]*d[0]+g[1]*d[1]+g[2]*d[2])*side*(e<4?1:.2);for(const i of [a,b,c]){vote[i]+=s;seen[i]=1}
    }
  }
  let turned=0;for(let i=0;i<v;i++)if(vote[i]<0){turned++;for(let k=0;k<3;k++)nor[3*i+k]*=-1}
  return {seen,turned}
}
// Where the light of a corner is measured. The cabs are large plain sheets, and the corners of a dashboard or a post lie buried in the doors, the roof, the
// other sheets: measured there, the whole sheet was black. So a corner stands for its part of the faces around it: a third of the way to their middle.
export function spots(J,seen){
  const {pos,nor,idx}=J,v=pos.length/3,sum=new Float64Array(4*v),out=pos.slice();let moved=0
  for(let t=0;t<idx.length;t+=3){
    const q=[idx[t],idx[t+1],idx[t+2]];if(!seen[q[0]]||!seen[q[1]]||!seen[q[2]])continue
    const p=q.map(i=>[pos[3*i],pos[3*i+1],pos[3*i+2]]),a=p[1].map((x,k)=>x-p[0][k]),b=p[2].map((x,k)=>x-p[0][k]),A=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
    for(const i of q){for(let k=0;k<3;k++)sum[4*i+k]+=A*(p[0][k]+p[1][k]+p[2][k])/3;sum[4*i+3]+=A}
  }
  for(let i=0;i<v;i++){
    const w=sum[4*i+3];if(w<1e-9)continue
    const d=[0,1,2].map(k=>sum[4*i+k]/w-pos[3*i+k]),n=[0,1,2].map(k=>nor[3*i+k]),l=Math.hypot(...d);if(l<.03)continue
    const out_=d[0]*n[0]+d[1]*n[1]+d[2]*n[2],m=.36*Math.min(1,1/l);moved++
    for(let k=0;k<3;k++)out[3*i+k]+=(d[k]-Math.min(0,out_)*n[k])*m+n[k]*.0016 // (along the sheet, never into it)
  }
  return {at:out,moved}
}
export const pack=(res,n)=>{const o=new Int8Array(4*n);for(let i=0;i<n;i++){const x=res[4*i],y=res[4*i+1],z=res[4*i+2],l=Math.hypot(x,y,z),k=l>1e-9?Math.sqrt(Math.min(1,l))/l:0;o[4*i]=Math.round(127*x*k);o[4*i+1]=Math.round(127*y*k);o[4*i+2]=Math.round(127*z*k);o[4*i+3]=Math.round(127*Math.sqrt(Math.min(1,Math.max(0,res[4*i+3]))))}return o}
// Which of the three interiors a cab takes its needles and hands from (fleet.js: base), as in the game: the number of corners has to be the same.
export const donatore={farm:2,fire:2}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  try{os.setPriority(10)}catch{}
  fs.mkdirSync(home,{recursive:true});const M=models(),[threads=5,rays=192]=process.argv.slice(2).map(Number),which=process.env.MODEL?process.env.MODEL.split(',').filter(Boolean).map(Number):[0,1,2]
  // (CABS=bus,plow,ridge MODEL=, node tools/cabina/luce.mjs: the cabs of src/cabina.js)
  for(const file of process.env.CABS?.split(',')??[]){
    const {cabina,cabine,posto}=await import(process.env.CABINA?'file:///'+path.resolve(process.env.CABINA).replaceAll('\\','/'):'../../src/cabina.js'),m=cabina(file,M[donatore[file]??0]),p=posto(file),c=cabine[file],o=p.root,J=join([inCabin(m,0,m.cabin),inCabin(m,0,m.wheel,'wheel')]),n=J.pos.length/3,at=p.eye.map((v,k)=>v-[-.345,1.105,.18][k])
    const cab={lastra:p.lastra,bus:file==='bus',shift:at,side:[-1,1].map(s=>{const [za,zb,yt]=s<0?c.glass.l:c.glass.r;return [za-o[2],zb-o[2],yt-o[1],s*(c.W+.018)-o[0],(file==='bus'&&s>0?c.sill-.22:c.sill)-o[1]]})}
    const {seen,turned}=faceSeats(J,at),S=spots(J,seen),res=await bake(J,n,{threads,rays,cab,spots:S.at});let sum=0,k=0;for(let i=0;i<n;i++)if(seen[i]){sum+=Math.hypot(res[4*i],res[4*i+1],res[4*i+2]);k++}
    fs.writeFileSync(path.join(home,`luce-${file}.see`),seen);fs.writeFileSync(path.join(home,`luce-${file}.f32`),Buffer.from(res.buffer));console.log(file,n,'corners, seen',k,'turned',turned,'measured beside the corner',S.moved,'mean light',(sum/k).toFixed(3))
  }
  for(const id of which){
    const m=M[id],a=inCabin(m,id,m.cabin),b=inCabin(m,id,m.wheel,'wheel'),J=join([a,b]),n=J.pos.length/3
    const {seen,turned}=faceSeats(J),res=await bake(J,n,{threads,rays});fs.writeFileSync(path.join(home,`luce-${id}.see`),seen);console.log('seen',seen.reduce((a,b)=>a+b,0),'turned',turned);fs.writeFileSync(path.join(home,`luce-${id}.f32`),Buffer.from(res.buffer));fs.writeFileSync(path.join(home,`luce-${id}.bin`),Buffer.from(pack(res,n).buffer));console.log('model',id,n,'corners written')
  }
}

// Agio (ease) • how a hand that holds the rim makes it easy for its wrist while the wheel turns: it rolls a little round the section of the rim, swivels a little on it,
// and the elbow goes where the wrist bends least. For every wheel a row of [roll, swivel, elbow] in degrees, from 130 below to 130 above three o'clock in steps of 10.
//   node tools/cabina/agio.mjs → prints the rows for prese in src/ossa.js
import {prese,gomito,qmul,qrot,qaxis,add,rad} from '../../src/ossa.js'
import {models} from './leggi.mjs'
const {abs,max,min}=Math
// The palm at the angle th on a round rim of radius R, rolled by a and swivelled by b about the middle of its grip.
export function palmo(p,th,a,b,R=p.R){
  const t=qmul(qaxis(0,0,1,th*rad),qmul(qaxis(0,1,0,a*rad),qaxis(1,0,0,b*rad))),r=[p.o[0]-p.R,p.o[1]-10,p.o[2]],c=qrot(qaxis(0,0,1,th*rad),[R,10,0])
  return {q:qmul(t,p.q),o:add(c,qrot(t,r))}
}
export function agio(p,spalla){
  const N=13,row=new Array(2*N+1),val=(th,a,b,pr)=>{const h=palmo(p,th,a,b),g=gomito(spalla,h.o,h.q,pr?.t??null);return {a,b,t:g.t,su:g.su,la:g.la,e:g.e,c:g.c+(a/34)**2+(b/8)**2+max(0,abs(b)-13)+(pr?((a-pr.a)/9)**2+((b-pr.b)/5)**2:0)}}
  const best=(th,pr)=>{let x=val(th,pr?.a??0,pr?.b??0,pr);for(let d=8;d>.4;d*=.5)for(let go=true,n=0;go&&n<12;n++){go=false;for(const [u,v] of [[d,0],[-d,0],[0,d*.6],[0,-d*.6]]){const y=val(th,x.a+u,x.b+v,pr);if(y.c<x.c-1e-6){x=y;go=true}}}return x}
  row[N]=best(0,null);for(let k=1;k<=N;k++){row[N+k]=best(10*k,row[N+k-1]);row[N-k]=best(-10*k,row[N-k+1])}
  // (and no corner in the movement)
  for(let r=0;r<2;r++){const o=row.map(x=>({...x}));for(let k=1;k<2*N;k++)for(const n of ['a','b','t'])row[k][n]=(o[k-1][n]+2*o[k][n]+o[k+1][n])/4}
  return row
}
if(process.argv[1]&&(await import('node:path')).resolve(process.argv[1])===(await import('node:path')).resolve(import.meta.filename)){
  const {cabina,posto}=await import('../../src/cabina.js'),{donatore}=await import('./luce.mjs'),M=models()
  for(const n of Object.keys(prese)){
    let sp=[190,-57,545]
    if(['ridge','bus','farm','fire'].includes(n)){const s=cabina(n,M[donatore[n]??0]),e=posto(n).eye,c=Math.cos(s.phi),q=Math.sin(s.phi),dy=(e[1]-s.y-.2005)*1000,dz=(e[2]-s.z+.054)*1000;sp=[190,dy*c+dz*q,-dy*q+dz*c];console.log('//',n,'shoulder',sp.map(v=>v.toFixed(0)).join(' '),'tilt',s.phi.toFixed(3))}
    const r=agio(prese[n],sp);console.log('// '+n,r.map((x,k)=>(k-13)*10%30?'':`${(k-13)*10}: ${x.a.toFixed(0)}/${x.b.toFixed(0)}/${(x.t/rad).toFixed(0)} wrist ${x.su.toFixed(0)}/${x.la.toFixed(0)}`).filter(Boolean).join('  '))
    console.log(`  ${n}:[${r.map(x=>`[${x.a.toFixed(1)},${x.b.toFixed(1)},${(x.t/rad).toFixed(1)}]`).join()}],`)
  }
}

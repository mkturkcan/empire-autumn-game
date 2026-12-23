// ritocchi.js : what three cars have for themselves in an interior that they share with others (conStemma in stemmi.js calls it).
// Stallion 69 and Linnet S (the Strale's cabin) and Volta E (the Falco's): the padded top of the doors was one round roll in the hide of the gloves and lay beside the driver's
// arm like a third one. Now it is flat, with a firm edge, a double seam along it and a strap on two bright feet to pull the door to.
// The Volta E was gray all over besides: its dash is dark now and grained, the rim smooth and black, the hub and the seats light (the colours: vesti in sellaio.js).
import * as T from 'three'
import {smussa} from './cabina.js'
const {abs,min,max,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t
// rullo: the material of the old roll; tetto, cucitura, cinghia, piedi: those of the new top, its seam, the strap and its feet; da, a: where the strap begins and ends
const auto={
  fast69:{rullo:14,tetto:67,cucitura:33,cinghia:67,piedi:76,da:-.475,a:-.215},
  roadster:{rullo:14,tetto:67,cucitura:33,cinghia:67,piedi:76,da:-.475,a:-.215},
  volta:{rullo:67,tetto:36,cucitura:33,cinghia:14,piedi:64,da:-.470,a:-.225}
}
// The pieces of one material that hang together: which one a corner belongs to, and the box of each.
function pezzi(g,m){
  const P=g.attributes.position.array,F=g.attributes.finish.array,I=g.index.array,su=new Int32Array(F.length/3).fill(-1),box=new Map(),capo=i=>{while(su[i]!==i)i=su[i]=su[su[i]];return i}
  for(let k=0;k<I.length;k+=3){if(F[3*I[k]]!==m)continue;for(let j=0;j<3;j++)if(su[I[k+j]]<0)su[I[k+j]]=I[k+j];const a=capo(I[k]);su[capo(I[k+1])]=a;su[capo(I[k+2])]=capo(a)}
  for(let v=0;v<su.length;v++){if(su[v]<0)continue;const r=su[v]=capo(v);let b=box.get(r);if(!b)box.set(r,b={lo:[9,9,9],hi:[-9,-9,-9]});for(let j=0;j<3;j++){b.lo[j]=min(b.lo[j],P[3*v+j]);b.hi[j]=max(b.hi[j],P[3*v+j])}}
  return {di:su,box}
}
// g with the triangles for which via(corner) holds left out and the parts of the builder S added; light and shade of a new corner come from the nearest of those that went.
function cambia(g,via,S){
  const A=g.attributes,P=A.position.array,N=A.normal.array,I=g.index.array,n=A.position.count,k=A.normal.normalized?1/127:1,q=S.geometry(),m=S.size,Q=q.attributes,J=q.index.array,resta=[],old=[]
  for(let v=0;v<n;v++)if(via(v))old.push(v)
  for(let i=0;i<I.length;i+=3)if(!via(I[i]))resta.push(I[i],I[i+1],I[i+2])
  const nq=Q.normal.normalized?1/127:1,vicino=new Int32Array(m);for(let i=0;i<m;i++){
    let best=9e9;const [x,y,z]=[0,1,2].map(j=>Q.position.array[3*i+j]),[a,b,c]=[0,1,2].map(j=>Q.normal.array[Q.normal.itemSize*i+j]*nq)
    for(const v of old){const dx=P[3*v]-x;if(abs(dx)>.2)continue;const d=dx*dx+(P[3*v+1]-y)**2+.25*(P[3*v+2]-z)**2+.0012*(1-(a*N[A.normal.itemSize*v]+b*N[A.normal.itemSize*v+1]+c*N[A.normal.itemSize*v+2])*k);if(d<best){best=d;vicino[i]=v}}
  }
  const w=new T.BufferGeometry()
  for(const [name,a] of Object.entries(A)){
    const s=a.itemSize,all=new a.array.constructor(a.array.length+m*s),b=Q[name];all.set(a.array)
    for(let i=0;i<m;i++)for(let j=0;j<s;j++)all[s*(n+i)+j]=!b||name==='luce'?a.array[s*vicino[i]+j]:name==='finish'&&j===1?b.array[b.itemSize*i+1]*a.array[s*vicino[i]+1]:(a.normalized?127:1)*(b.normalized?b.array[b.itemSize*i+j]/127:b.array[b.itemSize*i+j])
    w.setAttribute(name,new T.BufferAttribute(all,s,a.normalized))
  }
  const all=new (n+m>65535?Uint32Array:Uint16Array)(resta.length+J.length);all.set(resta);for(let i=0;i<J.length;i++)all[resta.length+i]=J[i]+n
  w.setIndex(new T.BufferAttribute(all,1));return w
}
function portiera(S,c,s,anelli){
  const Z=anelli.map(a=>a.z),zs=[];Z.forEach((z,i)=>{if(i&&S.q>.8)zs.push((Z[i-1]+z)/2);zs.push(z)})
  const at=z=>{let i=0;while(i<Z.length-2&&z>Z[i+1])i++;const a=anelli[i],b=anelli[i+1],t=min(1,max(0,(z-a.z)/(b.z-a.z)));return {xo:mix(a.xo,b.xo,t),yo:mix(a.yo,b.yo,t),w:mix(a.xo-a.xi,b.xo-b.xi,t),yi:mix(a.yi,b.yi,t)}},pone=(z,a,b)=>[s*(at(z).xo-a),b,z]
  const sez=z=>{const {yo,yi,w}=at(z);return [[w-.007,yi-.001],[w+.0020,yi+.0045,.004,1],[w+.0020,yo+.0050,.0080,3],[w*.42,yo+.0085,.30,1],[.0035,yo+.0050,.0035,1],[-.0005,yo-.0015]]}
  S.banda(zs,sez,c.tetto,1,{pone,passi:2,capi:[.006,.006]})
  S.punto(zs.map(z=>mix(Z[0]+.007,Z.at(-1)-.007,(z-Z[0])/(Z.at(-1)-Z[0]))),sez,'a',z=>at(z).w-.0190,c.cucitura,{pone,passi:2,w:.0098})
  const fuori=(z,e,y=0)=>{const q=at(z);return [s*(q.xo-q.w-.0020-e),q.yi+.0205+y,z]},n=S.N(14,8),lato=[-s,0,0],ax=[[0,0,s],[0,1,0],lato]
  S.guida(Array.from({length:n+1},(_,i)=>{const t=i/n;return fuori(mix(c.da,c.a,t),.0045+.0190*(1-abs(2*t-1)**3))}),lato,smussa([[-.0021,-.0100],[.0021,-.0100],[.0021,.0100],[-.0021,.0100]],.0016,true,2),c.cinghia,1)
  for(const z of [c.da,c.a]){const p=fuori(z,.0100);S.placca(p,[.0150,.0128],.012,.0050,.0030,c.piedi,1,ax,{giri:4});S.tornio(p,[[.0040,-.001],[.0040,.0010,.0007],[0,.0015]],c.piedi,ax,12)}
}
// A seam along the top of the dash, a hand's breadth behind the inlay that sweeps from door to door: it lies on the piece itself, whose height is taken from its triangles.
function filo(S,g,box,di,m){
  const P=g.attributes.position.array,I=g.index.array,[r]=[...box].find(([,b])=>b.hi[0]-b.lo[0]>1.5&&b.lo[2]<-1.1)??[];if(r==null)return
  const T=[];for(let k=0;k<I.length;k+=3)if(di[I[k]]===r)T.push([I[k],I[k+1],I[k+2]])
  const su=(x,z)=>{for(const [a,b,c] of T){const x0=P[3*a]-x,z0=P[3*a+2]-z,x1=P[3*b]-x,z1=P[3*b+2]-z,x2=P[3*c]-x,z2=P[3*c+2]-z,d=(x1-x0)*(z2-z0)-(x2-x0)*(z1-z0);if(abs(d)<1e-12)continue;const u=(x1*z2-x2*z1)/d,v=(x2*z0-x0*z2)/d,w=1-u-v;if(u<-1e-6||v<-1e-6||w<-1e-6)continue;return u*P[3*a+1]+v*P[3*b+1]+w*P[3*c+1]}return null}
  const riga=x=>{const u=abs(x);return u<.30?-.945+.10*(u/.30)**3*.25:-.945+.025+(u-.30)*.62},n=S.N(44,24),L=[]
  for(let i=0;i<=n;i++){const x=mix(-.690,.690,i/n),z=riga(x),y=su(x,z),a=su(x-.012,z),b=su(x+.012,z),c=su(x,z-.012),d=su(x,z+.012);if([y,a,b,c,d].some(v=>v==null))continue;const v=[a-b,.024,c-d],l=hypot(...v);L.push({p:[x,y+.0004,z],n:v.map(e=>e/l)})}
  if(L.length>8)S.cucito(L,m,.95,.0115)
}
export function ritocca(shape,file,S){ // (cucitura del cruscotto: filo)
  const c=auto[file];if(!c)return shape
  let {cabin,wheel}=shape;const {di,box}=pezzi(cabin,c.rullo),rulli=[...box].filter(([,b])=>b.hi[2]-b.lo[2]>1.2&&b.lo[1]>.74&&b.hi[1]<.87&&min(abs(b.lo[0]),abs(b.hi[0]))>.66).map(([k])=>k)
  if(rulli.length!==2)return shape // (another packet than the one this was made for)
  const P=cabin.attributes.position.array,tinta=(g,m,f)=>{const a=g.attributes.finish,v=a.array.slice(),{di,box}=pezzi(g,m);for(let i=0;i<di.length;i++)if(di[i]>=0){const k=f(box.get(di[i]));if(k)v[a.itemSize*i]=k}const w=new T.BufferGeometry();for(const [name,b] of Object.entries(g.attributes))w.setAttribute(name,name==='finish'?new T.BufferAttribute(v,a.itemSize,a.normalized):b);w.setIndex(g.index);return w}
  for(const r of rulli){
    const s=box.get(r).lo[0]<0?-1:1,q=[];for(let v=0;v<di.length;v++)if(di[v]===r)q.push(v);q.sort((a,b)=>P[3*a+2]-P[3*b+2])
    const anelli=[];for(const v of q){const [x,y,z]=[abs(P[3*v]),P[3*v+1],P[3*v+2]];let a=anelli.at(-1);if(!a||z-a.z>.02)anelli.push(a={z,xo:0,yo:0,xi:0,yi:9});if(x>a.xo){a.xo=x;a.yo=y}if(y<a.yi){a.yi=y;a.xi=x}}
    portiera(S,c,s,anelli)
  }
  if(file==='volta')filo(S,cabin,box,di,c.cucitura)
  cabin=cambia(cabin,v=>rulli.includes(di[v]),S)
  if(file==='volta'){
    // top of the dash, hood of the instruments, what holds the vents and the middle: dark; seats, doors and the board below: the light hide that can be ordered in other colours too
    cabin=tinta(cabin,67,({lo,hi})=>hi[1]>.74&&hi[2]<-.40&&lo[1]>.43?36:14)
    wheel=tinta(wheel,67,({lo,hi})=>hi[0]-lo[0]>.3?80:lo[2]>.03?14:36)
  }
  return {...shape,cabin,wheel,depth:null}
}

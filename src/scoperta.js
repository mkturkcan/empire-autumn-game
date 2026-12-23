// Scoperta • the seat of the open two-seater (fleet.js: roadster), made of the interior with the round dials: no roof, no posts of a coupe, no side panes;
// a low screen in a painted frame, the mirror on its middle, the sky from every side. Made once, when such a car is chosen.
import * as T from 'three'
import {lastra,base} from './cabina.js'

const {abs,cos,sin,hypot,max,min,sign,PI}=Math
// Middle line of the frame in the frame of the car (x right, y up, z aft): foot of the post (it goes 5 cm into the dash), its upper end, half way along the bar, its middle.
const piede=[.6455,.848,-.346],alto=[.524,1.184,.070],mezzo=[.266,1.207,.023],cima=[0,1.212,.010]
// The cars that are open: how far the interior is moved up and aft in them.
export const aperte={roadster:[-.045,.25]}
// For update() in cockpit.js, like posto() of cabina.js. pale: in the sun it is as bright inside as out (the light meter, optics.js). aperta: the sun and the sky come from everywhere (trimStyle below zero in the program).
export const seduta=(up,aft)=>({root:[0,up,aft],eye:[-.345,1.105,.18],look:0,wide:0,sterzo:1,aperta:1,pale:6,lastra:[[0,.902-up,-.303-aft,.628],[1.2-up,.075-aft,.52,.078]]})
// Light under the open sky: what the windows gave (abitacolo.bin), and more on all that looks up and has nothing above it. What lay in the dark behind the
// dash stays there. The most, .55, is as bright as the road outside (sellaio.js counts what comes through a window twice). phi: lean of the wheel; hands and wheel have normals of their own frame.
function cielo(l,A,was,sky,phi){
  const P=A.position.array,N=A.normal.array,F=A.finish.array,c=cos(phi),s=sin(phi)
  for(let i=0;i<P.length/3;i++){
    const x=l[4*i]/127,y=l[4*i+1]/127,z=l[4*i+2]/127,q=max(hypot(x,y,z),.01),high=phi?1:min(1,max(0,(P[3*i+1]-.3)/.5)),up=(N[3*i+1]*c-N[3*i+2]*s)/127
    const v=min(.55,q*q*was+sky*high*min(1,F[3*i+1])*max(0,.28+.72*up)),e=[.45*x/q,.45*y/q+.8,.45*z/q],k=127*Math.sqrt(v)/hypot(...e)
    for(let j=0;j<3;j++)l[4*i+j]=Math.round(k*e[j])
    l[4*i+3]=min(127,l[4*i+3]*1.35)
  }
  return l
}
export function scoperta(shape,up,aft){
  const g=shape.cabin,A=g.attributes,P=A.position.array,M=A.normal.array,F=A.finish.array,I=g.index.array,n=P.length/3,L=seduta(up,aft).lastra
  // Pieces that hang together: what reaches above 1.19 m is roof, post or frame of a door, or the mirror.
  const own=new Int32Array(n).map((_,i)=>i),root=i=>{while(own[i]!==i)i=own[i]=own[own[i]];return i},seen=new Map()
  for(let i=0;i<n;i++){const k=Math.round(P[3*i]*5000)+','+Math.round(P[3*i+1]*5000)+','+Math.round(P[3*i+2]*5000)+','+F[3*i];if(seen.has(k))own[root(i)]=root(seen.get(k));else seen.set(k,i)}
  for(let i=0;i<I.length;i+=3){own[root(I[i])]=root(I[i+1]);own[root(I[i])]=root(I[i+2])}
  const box=new Map();for(let i=0;i<n;i++){const r=root(i);let b=box.get(r);if(!b)box.set(r,b=[9,-9,-9,-9]);b[0]=min(b[0],P[3*i]);b[1]=max(b[1],P[3*i]);b[2]=max(b[2],P[3*i+1]);b[3]=max(b[3],P[3*i+2])}
  const mirror=b=>b[2]>=1.19&&b[0]>-.17&&b[1]<.07&&b[2]<1.295&&b[3]<-.2,index=[]
  for(let i=0;i<I.length;i+=3){const b=box.get(root(I[i]));if(b[2]<1.19||mirror(b))index.push(I[i],I[i+1],I[i+2])}
  const p=[...P],nn=[...M],t=[...A.uv.array],f=[...F],l=A.luce?[...A.luce.array]:[]
  for(let i=0;i<n;i++){
    const m=F[3*i]
    if(mirror(box.get(root(i)))){p[3*i]+=.05;p[3*i+1]+=1.128-up-1.25;p[3*i+2]+=-.012-aft+.243} // (to the middle of the bar)
    else if(m>=40&&m<=43){ // the wipers, shorter, on this screen (as in copie(), cabina.js)
      const driver=m===40||m===42,a=driver?.037:.012,ax=driver?[-.652,.012]:[-.042,.002],u=A.uv.getX(i),v=A.uv.getY(i),q=[ax[0]+cos(a)*u-sin(a)*v,ax[1]+sin(a)*u+cos(a)*v],was=base(...q),now=lastra(L,...q)
      for(let j=0;j<3;j++)p[3*i+j]+=now[j]-was[j]
    }
  }
  if(l.length)cielo(l,A,1.2,.36,0)
  // The frame: straight posts, a round corner, a bar in a gentle bow. Its section is a flat rounded bar, 3.4 cm by 2.6.
  const at=([x,y,z],s=1)=>new T.Vector3(s*x,y-up,z-aft),half=s=>{
    const a=at(piede,s),b=at(alto,s),m=at(mezzo,s),c=at(cima,s),q=b.clone().lerp(a,.15),r=b.clone().lerp(m,.24),out=[]
    for(let i=0;i<9;i++)out.push(a.clone().lerp(q,i/9));for(let i=0;i<=12;i++){const k=i/12;out.push(q.clone().multiplyScalar((1-k)**2).addScaledVector(b,2*k*(1-k)).addScaledVector(r,k*k))}
    for(let i=1;i<=12;i++){const k=i/12;out.push(r.clone().multiplyScalar((1-k)**2).addScaledVector(m.clone().multiplyScalar(2).addScaledVector(r,-.5).addScaledVector(c,-.5),2*k*(1-k)).addScaledVector(c,k*k))}
    return out
  }
  const left=half(-1),path=[...left,...half(1).reverse().slice(1)],N=16,end=path.length-1,first=p.length/3;let way=0
  path.forEach((c,i)=>{
    const d=path[min(end,i+1)].clone().sub(path[max(0,i-1)]).normalize(),q=new T.Vector3(0,-.777,.63),a=q.clone().cross(d).normalize(),b=d.clone().cross(a).normalize();if(b.dot(q)<0)b.negate()
    if(i)way+=c.distanceTo(path[i-1])
    for(let k=0;k<=N;k++){
      const w=k/N*2*PI,u=cos(w),v=sin(w),U=.017*sign(u)*abs(u)**.5,V=.013*sign(v)*abs(v)**.5,e=a.clone().multiplyScalar(u*abs(u)*.013).addScaledVector(b,v*abs(v)*.017).normalize()
      p.push(c.x+a.x*U+b.x*V,c.y+a.y*U+b.y*V,c.z+a.z*U+b.z*V);nn.push(127*e.x,127*e.y,127*e.z);t.push(k/N*.1,way);f.push(63,1,0)
      if(A.luce){const g=127*Math.sqrt(.30+.34*max(0,e.y));l.push(0,g*.95,-g*.3,14)}
      if(i&&k){const z=first+i*(N+1)+k;index.push(z-N-2,z-1,z-N-1,z-N-1,z-1,z)}
    }
  })
  // The stem of the mirror.
  const s0=at([0,1.205,.004]),s1=at([0,1.143,-.034]),sd=s1.clone().sub(s0).normalize(),sa=new T.Vector3(1,0,0),sb=sd.clone().cross(sa),foot=p.length/3
  for(let i=0;i<2;i++)for(let k=0;k<=10;k++){
    const w=k/10*2*PI,e=sa.clone().multiplyScalar(cos(w)).addScaledVector(sb,sin(w)),c=(i?s1:s0).clone().addScaledVector(e,.0055)
    p.push(c.x,c.y,c.z);nn.push(127*e.x,127*e.y,127*e.z);t.push(k*.003,i*.06);f.push(3,1,0);if(A.luce)l.push(0,72,-20,12)
    if(i&&k){const z=foot+11+k;index.push(z-12,z-11,z-1,z-11,z,z-1)}
  }
  const c=new T.BufferGeometry(),set=(k,a,size,norm)=>c.setAttribute(k,new T.BufferAttribute(a,size,norm))
  set('position',new Float32Array(p),3);set('normal',new Int8Array(nn),3,true);set('uv',new Float32Array(t),2);set('finish',new Float32Array(f),3);if(A.luce)set('luce',new Int8Array(l),4,true)
  c.setIndex(new T.BufferAttribute(p.length/3>65535?new Uint32Array(index):new Uint16Array(index),1))
  // Of the panes only the screen stays, laid into the frame.
  const G=shape.glass.attributes,was=[...shape.glass.index?.array??Array.from({length:G.position.count},(_,i)=>i)],w=new T.BufferGeometry(),wp=G.position.array.slice()
  // (its upper corners are as round as the frame, 7 cm: otherwise their black edge looked out behind it)
  const high=hypot(L[1][0]-L[0][1],L[1][1]-L[0][2]),R=.075
  for(let i=0;i<G.position.count;i++)if(G.finish.getX(i)===26){
    let u=2*G.uv.getX(i)-1,t=G.uv.getY(i);const half=L[0][3]+(L[1][2]-L[0][3])*t,a=1-(1-abs(u))*half/R,b=1-(1-t)*high/R
    if(a>0&&b>0){const k=max(a,b)/hypot(a,b);u=sign(u)*(1-R*(1-a*k)/half);t=1-R*(1-b*k)/high}
    wp.set(lastra(L,u*.815,t*.974),3*i)
  }
  const d=[L[1][0]-L[0][1],L[1][1]-L[0][2]],q=hypot(...d),wn=G.normal.array.slice(),scale=wn instanceof Float32Array?1:127
  for(let i=0;i<G.position.count;i++)if(G.finish.getX(i)===26)wn.set([0,-d[1]/q*scale,d[0]/q*scale],3*i)
  for(const [k,a] of Object.entries(G))w.setAttribute(k,k==='position'?new T.BufferAttribute(wp,3):k==='normal'?new T.BufferAttribute(wn,3,a.normalized):a)
  w.setIndex(was.filter((_,i)=>G.finish.getX(was[i-i%3])===26))
  // Wheel and hands lie in the same light: the corners of the Strale's, with light of their own.
  const chiaro=(g,was,sky)=>{
    if(!g?.attributes.luce)return g
    const o=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))o.setAttribute(k,k==='luce'?new T.BufferAttribute(cielo(a.array.slice(),g.attributes,was,sky,shape.phi),4,true):a)
    return o.setIndex(g.index)
  }
  return {...shape,cabin:c,glass:w,wheel:chiaro(shape.wheel,.8,.3),gloves:chiaro(shape.gloves,.8,.3),depth:null}
}

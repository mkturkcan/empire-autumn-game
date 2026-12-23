// Folds of the hide over the closed hand (mm, frame of the palm). A glove is sewn for an open hand: over the wrist that bends back, in the web of the thumb and at the joints of
// the thumb there is too much of it, and it lies in the same folds every day. Each group: the place of its middle (o), the way across the folds (n) and along them (s is made from the
// side the hide faces, v), the folds as [across, height, width, from, to, bend], all in mm; where a fold is wanted the net is made four times as fine.
//   rughe({P,N,idx,misto,quieto}) → {P,N,idx} with more corners. misto(a,b,i): what else corner i has between a and b; quieto(p): 0 where nothing may rise
import {add,sub,dot,norm,cross,len} from '../../src/ossa.js'
const {min,max,abs,exp,sin,hypot}=Math,S=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const gruppi=[
  // the wrist, on the back and on the side of the thumb: what the bent joint pushes together
  {o:[28,-2,-2],r:60,n:[.12,-.03,.99],v:[.97,.25,-.1],largo:[-.1,.35],pieghe:[[-9.5,.55,3.2,-13,17,.010],[-4,1.05,3.4,-19,15,.013],[2.5,1.2,3.7,-16,21,.015],[9.3,.85,3.9,-21,11,.013],[16.2,.5,4.1,-9,13,.010]]},
  // the web: from the seam between thumb and index toward the wrist
  {o:[43,-8,27],r:42,n:[.10,.93,-.35],v:[.93,.36,0],largo:[0,.4],pieghe:[[-9,.55,3.6,-15,12,-.006],[-1.5,.95,3.8,-19,17,-.008],[6.5,.8,4.0,-13,20,-.010],[14,.5,4.0,-9,15,-.008]]},
  // the two joints of the thumb, on the side of the nail
  {o:[57.6,-33.1,39.7],r:22,n:[.49,-.60,.63],v:[.9,.25,-.3],largo:[-.2,.25],pieghe:[[-8,.5,2.6,-9,9,.02],[-3,.8,2.7,-11,10,.022],[2.3,.75,2.7,-10,11,.022],[7.5,.45,2.6,-8,8,.02]]},
  {o:[64,-60,56],r:17,n:[.38,-.63,.68],v:[.95,.2,-.35],largo:[-.2,.25],pieghe:[[-5.5,.45,2.3,-8,7,.03],[-1,.7,2.3,-9,9,.03],[3.8,.5,2.3,-7,8,.03]]}
]
// a little unevenness, the same for the same place
const onda=p=>.5*sin(p[0]*.31+p[1]*.17+1.3)+.3*sin(p[1]*.43-p[2]*.29+.4)+.2*sin(p[2]*.61+p[0]*.47+2.1)
// one fold: a round back and, on the side toward the finger tips, a narrow valley
const profilo=t=>exp(-t*t*1.6)-.62*exp(-(((t-1.02)/.42)**2))-.18*exp(-(((t+1.25)/.6)**2))
export function alzata(p,n,G=gruppi,forza=1){
  let h=0
  for(const g of G){
    const d=sub(p,g.o),via=hypot(...d);if(via>g.r)continue
    const lato=S(g.largo[0],g.largo[1],dot(n,g.v))*(1-S(.72*g.r,g.r,via));if(lato<=0)continue
    const a=norm(g.n),s=norm(cross(g.v,a)),x=dot(d,s),y=dot(d,a)+.9*onda(p)
    for(const [q,alto,w,da,a_,curva] of g.pieghe){const t=(y-q-curva*x*x)/w;if(abs(t)>3)continue;h+=alto*lato*S(da-5,da+4,x)*(1-S(a_-4,a_+5,x))*profilo(t)*(1+.25*onda([p[2],p[0],p[1]]))}
  }
  return h*forza
}
export function rughe({P,N,idx,misto,quieto=()=>1},modo='1'){
  const forza=+modo||1,n0=P.length,PP=P.slice(),NN=N.slice(),out=[]
  // where anything happens
  const vivo=new Uint8Array(n0);for(let i=0;i<n0;i++){if(!P[i])continue;let m=abs(alzata(P[i],N[i]));for(let k=0;k<3&&m<.07;k++){const e=[0,0,0];e[k]=1.6;m=max(m,abs(alzata(add(P[i],e),N[i])),abs(alzata(sub(P[i],e),N[i])))}vivo[i]=m>.07?1:0}
  const meta=new Map(),mezzo=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let i=meta.get(k);if(i===undefined){i=PP.length;meta.set(k,i)
    // (between two corners the hide is round, not flat: half way along the arc the two normals tell)
    const m=add(PP[a],sub(PP[b],PP[a]),.5),nn=norm(add(NN[a],NN[b])),l=sub(PP[b],PP[a]),su=(dot(l,NN[b])-dot(l,NN[a]))*.125;PP.push(add(m,nn,su));NN.push(nn);misto?.(a,b,i)}return i}
  for(let t=0;t<idx.length;t+=3){
    const v=[idx[t],idx[t+1],idx[t+2]],taglia=[0,1,2].map(k=>vivo[v[k]]&&vivo[v[(k+1)%3]]),c=taglia[0]+taglia[1]+taglia[2]
    if(c===0){out.push(...v);continue}
    const m=[0,1,2].map(k=>taglia[k]?mezzo(v[k],v[(k+1)%3]):-1)
    if(c===3)out.push(v[0],m[0],m[2],m[0],v[1],m[1],m[2],m[1],v[2],m[0],m[1],m[2])
    else if(c===1){const k=taglia.indexOf(1)<0?taglia.findIndex(Boolean):taglia.indexOf(1),a=v[k],b=v[(k+1)%3],d=v[(k+2)%3];out.push(a,m[k],d,m[k],b,d)}
    else{const k=taglia.findIndex(x=>!x),a=v[k],b=v[(k+1)%3],d=v[(k+2)%3],mb=m[(k+1)%3],ma=m[(k+2)%3];out.push(a,b,mb,a,mb,ma,ma,mb,d)}
  }
  // the height, and the slope of the height for the light
  const Q=PP.map((p,i)=>p),M=NN.map(q=>q)
  for(let i=0;i<PP.length;i++){
    const p=PP[i],n=NN[i];if(!p)continue
    const f=forza*quieto(p);if(f<=0)continue
    const h=alzata(p,n,gruppi,f),u=norm(cross(n,abs(n[0])<.7?[1,0,0]:[0,1,0])),v=cross(n,u),e=.35,hu=(alzata(add(p,u,e),n,gruppi,f)-alzata(add(p,u,-e),n,gruppi,f))/(2*e),hv=(alzata(add(p,v,e),n,gruppi,f)-alzata(add(p,v,-e),n,gruppi,f))/(2*e)
    if(h||hu||hv){Q[i]=add(p,n,h);M[i]=norm(add(add(n,u,-hu),v,-hv))}
  }
  return {P:Q,N:M,idx:out}
}

// Presa (the grip) • nobody poses these hands: the angles of the joints are solved. Each finger closes until its three pads touch the rim, side by side with the next
// one, the end joint bends about two thirds of the middle one, the wrist stays inside what a wrist can do with the elbow of a seated driver, and all of it stays as
// near as possible to what a computer tomograph saw in ten men who gripped cylinders (PMC6339738: 10, 60 and 120 mm; here between 10 and 60).
// Frame of the wheel, right hand, millimetres: x outwards, y up along the rim, z to the driver; the rim goes through (R,0,0).
//   node tools/cabina/presa.mjs [radius of the rim section] [radius of the wheel]
import {misure,scheletro,copia,corpi,qrot,qmul,qinv,qaxis,qframe,add,sub,dot,len,norm,cross,mix,rad} from '../../src/ossa.js'
import {carne,pelle} from './carne.mjs'
const {hypot,min,max,abs,sin,cos,sqrt,atan2,asin,PI}=Math
export const cuoio=.9 // (hide between skin and rim)
// Index to little finger: knuckle, middle, end joint at 10 and at 60 mm.
const visto={10:[[65.6,105.5,48.2],[75.9,104.8,64.8],[76.6,110.5,57.2],[64.1,93,65.8]],60:[[39.7,48,35.2],[46.3,48.1,34.5],[38.7,48.7,27.1],[35.2,32.8,30]]}
export const misurato=diam=>visto[10].map((a,i)=>a.map((v,j)=>v+(visto[60][i][j]-v)*(diam-10)/50))
// Where the forearm comes from at rest: to the hand, in the frame of the wheel (cockpit-hands.js works out the elbow).
const braccio=norm([-.12,.64,-.76])
export const cerchio=(R,r)=>p=>hypot(hypot(p[0],p[1])-R,p[2])-r
const N=31
// The unknowns: palm (turn, place), arch of the palm, four fingers, thumb.
const leggi=(v,q0,o0)=>{
  const q=qmul(qmul(qmul(q0,qaxis(1,0,0,v[0]*rad)),qaxis(0,1,0,v[1]*rad)),qaxis(0,0,1,v[2]*rad)),o=[o0[0]+v[3],o0[1]+v[4],o0[2]+v[5]]
  const f=qrot(qinv(q),braccio),posa={cup:[v[6],v[7]],dita:[0,1,2,3].map(i=>v.slice(8+4*i,12+4*i)),pollice:v.slice(24,30),polso:[asin(max(-1,min(1,-f[1])))/rad,atan2(f[0],f[2])/rad]}
  return {q,o,posa}
}
const vicino=(a,b,c,d)=>{ // closest points of two straight pieces
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),G=A*C-B*B;let s=G<1e-9?0:min(1,max(0,(B*E-C*D)/G)),t=(B*s+E)/C;if(t<0){t=0;s=min(1,max(0,-D/A))}else if(t>1){t=1;s=min(1,max(0,(B-D)/A))}
  return [s,t,len(sub(add(a,u,s),add(c,v,t)))]
}
export function risolvi(o={}){
  // First palm and fingers from several places round the rim, then the thumb with everything free.
  if(o.da)return risolto(o)
  let best=null;for(const ph of [14,30,46])for(const th of [58,70]){const a=risolto({...o,ph,th,passi:40,solo:true});if(!best||a.costo<best.costo)best=a}
  let last=null;for(const p of [[44,30,2,14,0,18],[52,16,0,20,0,24],[34,40,10,10,0,12]]){const v=[...best.v];p.forEach((x,i)=>v[24+i]=x);const a=risolto({...o,da:v,ph:best.ph,th:best.th});if(!last||a.costo<last.costo)last=a}
  return last
}
export function risolto({R=171,r=17,corpo=corpi.uomo,passi=90,giro=null,quota=10,da=null,ph:P0=30,th=62,solo=false}={}){
  const M=misure(corpo),rim=giro??cerchio(R,r),w=M.k*M.largo,want=misurato(2*(r+cuoio))
  const ph=P0*rad,Y=[cos(ph),0,sin(ph)],T=[sin(ph),0,-cos(ph)],Z=norm(add(T.map(x=>x*sin(th*rad)),[0,1,0],cos(th*rad))),X=cross(Y,Z),q0=qframe(X,Y,Z),C=[R,0,0]
  const o0=sub(add(C,Y,r+16),add(X.map(x=>x*2),Z,66))
  let v=da?[...da]:[0,0,0,0,0,0,7,14,...want.flatMap((a,i)=>[a[0],0,a[1],a[2]]),44,30,2,14,0,18]
  const mondo=(s,p)=>add(s.o,qrot(s.q,p))
  const resto=(v,full=false)=>{
    const s=leggi(v,q0,o0),B=scheletro(s.posa,M),f=carne(B,M),e=[],info={gap:[],y:[],fianco:[],peso:{}},push=(x,k,n)=>{e.push(x*k);if(full){info[n]=[...(info[n]??[]),x];info.peso[n]=(info.peso[n]??0)+(x*k)**2}}
    const press=(i,z0,z1,at=null)=>{ // the nearest point of a pad to the rim (a soft minimum, so that the solver sees a slope)
      let a=0,b=0,q=[0,0,0],lo=1e9;for(let k=0;k<=8;k++)for(const x of [-.55,0,.55]){const p=mondo(s,pelle(f,i,x,z0+(z1-z0)*k/8)),d=rim(p);if(d<lo){lo=d;q=p}const g=Math.exp(-d*1.6);a+=g;b+=g*d}
      if(at)at.push(q);return {d:b/a,lo,q}
    }
    const contatti=[]
    for(let k=0;k<4;k++){
      const [a,ab,b,c]=s.posa.dita[k],i=6+3*k,L=[M.prox[k+1],M.media[k+1],M.dist[k+1]]
      const P=[press(i,L[0]*.30,L[0]*.86),press(i+1,L[1]*.18,L[1]*.84),press(i+2,L[2]*.22,L[2]*.95)]
      P.forEach((q,j)=>{push(q.lo-cuoio+[.8,.45,.45][j],[3,3,3][j],'gap')});contatti.push(P.map(q=>q.q))
      // near what was measured, end joint two thirds of the middle joint
      push(a-want[k][0],a>want[k][0]?1/14:1/9,'mcp');push(b-want[k][1],1/10,'pip');push(c-want[k][2],1/14,'dip');push(c-.66*b,1/5,'due terzi');push(ab-[0,0,0,-1][k],1/4,'largo')
      push(max(0,b-108)+max(0,c-68)+max(0,a-88)+max(0,abs(ab)-20*(1-a/90)-1.5),1,'limiti') // (what spreads a straight finger is gone when it is bent)
    }
    // Fingers lie beside each other: a fine gap between two gloves, never one inside the other.
    const seg=k=>{const i=6+3*k,o=B[i].o,a=B[i+1].o,b=B[i+2].o,c=add(b,qrot(B[i+2].q,[0,0,M.dist[k+1]*.86]));return [[o,a,9.9],[a,b,9.3],[b,c,8.6]]},wide=[1,1.015,.955,.845]
    for(let k=0;k<3;k++){const A=seg(k),D=seg(k+1);for(let j=0;j<3;j++){let near=1e9;for(let l=max(0,j-1);l<=min(2,j+1);l++){const g=vicino(A[j][0],A[j][1],D[l][0],D[l][1]);near=min(near,g[2]-(A[j][2]*wide[k]+D[l][2]*wide[k+1])*w-2*cuoio+1.9)}if(j===0)near=max(near,-2);push(near-.35,near<.35?1.5:.6,'fianco') // (two fingers that lie together flatten each other by about a millimetre)
    }}
    // Palm: the pads under the knuckles lie on the rim, the two balls beside it, none goes in.
    const pad=f.mani;for(let k=1;k<5;k++){let lo=1e9;for(const z of [.62,.74,.86,.98])for(const x of [-.5,0,.5]){const q=B.mc[k],S=pad[k].s,u=z*S.N,j=min(S.N-1,Math.floor(u)),g=n=>S.t[3*j+n]+(S.t[3*j+3+n]-S.t[3*j+n])*(u-j),p=mondo(s,add(q.o,qrot(q.q,[x*g(0),-g(2)*sqrt(1-x*x),z*M.meta[k]])));lo=min(lo,rim(p))}push(lo-cuoio+1.3,2,'palmo');push(min(0,lo-cuoio+3.2),1.5,'palmo troppo')} // (the fat of a palm gives three millimetres before it is hard)
    for(const [c,rr,k] of [[add(B[3].o,qrot(B[3].q,[-2.5*w,-6.5*w,.50*M.meta[0]])),14.5*w,.30],[add(B.mc[4].o,qrot(B.mc[4].q,[-3.2*w,-6.6*w,.40*M.meta[4]])),13.4*w,.30]]){const g=rim(mondo(s,c))-rr-cuoio+1;push(g,g<0?.55:k*.5,'cuscini')}
    push(s.posa.cup[0]-8,1/5,'arco');push(s.posa.cup[1]-16,1/6,'arco')
    push(max(0,-s.posa.cup[0])+max(0,-s.posa.cup[1])+max(0,s.posa.cup[0]-14)+max(0,s.posa.cup[1]-25),1,'limiti')
    // Wrist: a little up and a little to the side of the little finger; 25 degrees to the side is the end.
    push(s.posa.polso[0]-24,1/8,'polso su');push(s.posa.polso[1]-18,1/8,'polso lato');push(max(0,s.posa.polso[1]-24)+max(0,s.posa.polso[0]-33),1,'limiti')
    // Height on the rim: the middle of the four fingers.
    push(contatti.reduce((a,c)=>a+c[1][1],0)/4-quota,1/2,'quota')
    if(solo)return full?{e,s,B,f,info,contatti,pollice:[{lo:0,q:[0,0,0]},{lo:0,q:[0,0,0]}],aslant:0,nail:0,M}:e
    // Thumb: first bone and pad on the front of the rim, aslant to its inner edge, the nail to the driver.
    const t1=press(4,M.prox[0]*.45,M.prox[0]*.95),t2=press(5,M.dist[0]*.25,M.dist[0]*.92);push(t1.lo-cuoio-.4,.9,'pollice');push(t2.lo-cuoio+.45,2.4,'pollice')
    const dz=qrot(s.q,qrot(B[5].q,[0,0,1])),dy=qrot(s.q,qrot(B[5].q,[0,1,0])),up=norm([-t2.q[1],t2.q[0],0]),aslant=Math.acos(max(-1,min(1,dot(dz,up))))/rad
    push(aslant-38,1/7,'pollice verso');[[t1,104],[t2,126]].forEach(([t,z])=>push(((atan2(t.q[2],hypot(t.q[0],t.q[1])-R)/rad-z+540)%360)-180,1/9,'pollice intorno'));push(max(0,.80-dy[2])*10,1,'unghia')
    const [fu,vi,gi,m,ms,ip]=s.posa.pollice;push(fu-42,1/9,'pollice ossa');push(vi-26,1/9,'pollice ossa');push(gi-(18-.45*(fu-20)),1/12,'pollice ossa');push(m-16,1/9,'pollice ossa');push(ms,1/4,'pollice ossa');push(ip-20,1/8,'pollice ossa')
    push(max(0,-ip-2)+max(0,-m-2)+max(0,ip-70)+max(0,m-55),1,'limiti')
    // Thumb and index do not go through each other.
    {const a=B[4].o,b=B[5].o,c=add(b,qrot(B[5].q,[0,0,M.dist[0]*.86])),I=seg(0);let near=1e9;for(const [p,q,rr] of [[a,b,10.4],[b,c,10.2]])for(const S of I){const g=vicino(p,q,S[0],S[1]);near=min(near,g[2]-(rr+S[2])*w-2*cuoio)}push(min(0,near-1),1,'pollice e indice')}
    if(full)return {e,s,B,f,info,contatti,pollice:[t1,t2],aslant,nail:dy[2],M}
    return e
  }
  let lam=1,e=resto(v),c=e.reduce((a,x)=>a+x*x,0)
  const n=solo?24:v.length
  for(let it=0;it<passi;it++){
    const J=[],h=.02;for(let i=0;i<n;i++){const u=[...v];u[i]+=h;const g=resto(u);J.push(g.map((x,k)=>(x-e[k])/h))}
    const A=[],b=[];for(let i=0;i<n;i++){A.push(J.map(col=>col.reduce((a,x,k)=>a+x*J[i][k],0)));b.push(-J[i].reduce((a,x,k)=>a+x*e[k],0))}
    let ok=false
    for(let t=0;t<8;t++){
      const S=A.map((row,i)=>row.map((x,j)=>i===j?x*(1+lam)+1e-6:x)),y=[...b]
      for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(abs(S[j][i])>abs(S[p][i]))p=j;[S[i],S[p]]=[S[p],S[i]];[y[i],y[p]]=[y[p],y[i]];for(let j=i+1;j<n;j++){const m=S[j][i]/S[i][i];if(m){for(let k=i;k<n;k++)S[j][k]-=m*S[i][k];y[j]-=m*y[i]}}}
      for(let i=n-1;i>=0;i--){for(let k=i+1;k<n;k++)y[i]-=S[i][k]*y[k];y[i]/=S[i][i]}
      const big=max(...y.map(abs)),k=min(1,12/big),u=v.map((x,i)=>x+(y[i]??0)*k),g=resto(u),d=g.reduce((a,x)=>a+x*x,0)
      if(d<c){ok=c-d>1e-7*c;v=u;e=g;c=d;lam=max(1e-4,lam*.35);break}
      lam*=3.5
    }
    if(!ok&&lam>1e4)break
  }
  const out=resto(v,true);out.v=v;out.costo=c;out.ph=P0;out.th=th;out.mondo=p=>mondo(out.s,p);out.rim=rim;return out
}
if(process.argv[1]&&(await import('node:path')).resolve(process.argv[1])===(await import('node:path')).resolve(import.meta.filename)){
  const [r=17,R=171]=process.argv.slice(2).map(Number),t0=performance.now(),a=risolvi({r,R}),f=x=>x.map(v=>v.toFixed(1)).join(' ')
  console.log('rim',r,'wheel',R,'cost',a.costo.toFixed(2),'ms',(performance.now()-t0).toFixed(0))
  a.s.posa.dita.forEach((d,i)=>console.log(['index ','middle','ring  ','little'][i],'knuckle',d[0].toFixed(1),'spread',d[1].toFixed(1),'middle',d[2].toFixed(1),'end',d[3].toFixed(1),'| measured',f(misurato(2*(r+cuoio))[i])))
  console.log('cup',f(a.s.posa.cup),'thumb',f(a.s.posa.pollice),'aslant',a.aslant.toFixed(0),'nail to the driver',a.nail.toFixed(2),'wrist up',a.s.posa.polso[0].toFixed(1),'to the little finger',a.s.posa.polso[1].toFixed(1))
  console.log('pads to rim (mm, over the hide):',f(a.info.gap.map((x,i)=>x-[.8,.45,.45][i%3])),'| thumb',f([a.pollice[0].lo-cuoio,a.pollice[1].lo-cuoio]),'| palm',f(a.info.palmo.map(x=>x-1.5)),'| balls',f(a.info.cuscini.map(x=>x-1)))
  console.log('beside each other',f(a.info.fianco.map(x=>x+.35)))
  console.log('contact heights',a.contatti.map(c=>c.map(p=>p[1].toFixed(0)).join('/')).join('  '),'round the rim',a.contatti.map(c=>c.map(p=>(atan2(p[2],hypot(p[0],p[1])-R)/rad).toFixed(0)).join('/')).join('  '),'thumb',a.pollice.map(p=>(atan2(p.q[2],hypot(p.q[0],p.q[1])-R)/rad).toFixed(0)+' at '+p.q[1].toFixed(0)).join('  '))
  console.log('what costs',Object.entries(a.info.peso).sort((p,q)=>q[1]-p[1]).slice(0,9).map(([n,c])=>n+' '+c.toFixed(1)).join(', '))
  console.log('wrist at',f(a.s.o),'palm q',a.s.q.map(x=>x.toFixed(3)).join(' '))
}

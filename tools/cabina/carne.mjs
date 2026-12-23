// Flesh round the bones of src/ossa.js, as a distance: right hand in the frame of its palm, millimetres. Breadths and depths of the joints of a man's hand after the
// usual tables (index: middle joint 21 broad and 19 deep, end joint 18 broad; thumb 23 and 21; hand 88 broad, 30 deep at the knuckles; wrist 62 by 42).
// Every bone is a tube with its own half breadth, height above the bone (thin: skin and tendon) and below it (thick: the pads), in steps along its length.
//   import {carne} from './carne.mjs'; const f=carne(scheletro(posa,M),M); f.d(p) → distance, f.osso[i] → tube of bone i
import {qrot,qinv,add,sub,dot,len,norm,cross,mix,rad} from '../../src/ossa.js'
const {hypot,min,max,abs,sin,cos,sqrt,exp,PI,round,floor}=Math
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25}
export const smax=(a,b,k)=>-smin(-a,-b,k)
const liscio=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// [part of the length, half breadth, up, down] of an index finger
const falange1=[[0,10.4,9.7,13.0],[.22,10.1,9.0,11.9],[.45,9.75,8.4,10.9],[.7,9.7,8.0,10.2],[.88,10.25,8.1,9.8],[1,10.5,8.4,9.8]]
const falange2=[[0,10.5,8.4,9.8],[.14,10.2,8.0,9.8],[.4,9.35,7.3,9.9],[.65,8.95,6.85,9.4],[.88,9.0,6.6,8.7],[1,9.0,6.6,8.4]]
const falange3=[[0,9.0,6.6,8.4],[.25,8.8,6.35,8.7],[.55,8.75,6.15,9.2],[.8,8.6,5.95,9.2],[1,8.3,5.7,8.9]] // (to the middle of the pad; the tip beyond it is half an egg)
const pollice2=[[0,11.6,10.8,13.6],[.25,11.0,10.0,12.8],[.5,10.5,9.2,12.0],[.75,10.7,8.9,11.2],[1,11.3,9.3,10.9]]
const pollice3=[[0,11.3,9.3,10.9],[.25,11.1,8.7,11.1],[.55,11.2,7.9,11.6],[.8,11.0,7.3,11.5],[1,10.6,6.9,11.1]]
const pollice1=[[0,12.5,11.5,14],[.35,11.2,11.0,14.5],[.7,11.0,10.8,14.5],[1,11.8,11.0,14.2]]
const mano=[[0,9.5,10.6,13],[.35,9.0,10.0,13],[.7,9.6,10.3,14.2],[.9,10.6,10.7,15.2],[1,10.9,10.8,15.4]]
const misura={1:[1,1],2:[1.015,1.02],3:[.955,.97],4:[.845,.86]}
// (between the rows a curve without corners and without waves: Fritsch and Carlson)
const serie=(rows,L,w,h)=>{
  const N=96,n=rows.length,t=new Float64Array(3*(N+1)),dx=rows.slice(1).map((r,k)=>r[0]-rows[k][0]),m=[1,2,3].map(j=>{const s=dx.map((d,k)=>(rows[k+1][j]-rows[k][j])/d),o=[s[0]*.5];for(let k=1;k<n-1;k++)o.push(s[k-1]*s[k]<=0?0:3*(dx[k-1]+dx[k])/((2*dx[k]+dx[k-1])/s[k-1]+(dx[k]+2*dx[k-1])/s[k]));o.push(s[n-2]*.5);return o})
  for(let i=0;i<=N;i++){const x=i/N;let k=0;while(k<n-2&&rows[k+1][0]<x)k++;const d=dx[k],u=(x-rows[k][0])/d,a=(1+2*u)*(1-u)**2,b=u*(1-u)**2,c=u*u*(3-2*u),e=u*u*(u-1);for(let j=0;j<3;j++)t[3*i+j]=(a*rows[k][j+1]+b*d*m[j][k]+c*rows[k+1][j+1]+e*d*m[j][k+1])*(j?h:w)}
  return {N,t,L}
}
// Distance to an ellipse section with different heights above and below, rounded at both ends.
const tubo=(B,s,c0,c1)=>{
  const [qx,qy,qz,qw]=qinv(B.q),[ox,oy,oz]=B.o,{N,t,L}=s
  return p=>{
    const vx=p[0]-ox,vy=p[1]-oy,vz=p[2]-oz,a=2*(qy*vz-qz*vy),b=2*(qz*vx-qx*vz),c=2*(qx*vy-qy*vx),x=vx+qw*a+qy*c-qz*b,y=vy+qw*b+qz*a-qx*c,z=vz+qw*c+qx*b-qy*a
    const u=min(1,max(0,z/L))*N,i=min(N-1,floor(u)),f=u-i,k=3*i,A=t[k]+(t[k+3]-t[k])*f,H=y>0?t[k+1]+(t[k+4]-t[k+1])*f:t[k+2]+(t[k+5]-t[k+2])*f,e=z<0?z/c0:z>L?(z-L)/c1:0
    const X=x/A,Y=y/H,k0=sqrt(X*X+Y*Y+e*e);if(k0<1e-4)return -min(A,H)
    const k1=sqrt((X/A)*(X/A)+(Y/H)*(Y/H)+(z<0?e/c0:e/c1)**2);return k0*(k0-1)/k1
  }
}
const uovo=(q,o,r)=>{const i=qinv(q);return p=>{const v=qrot(i,[p[0]-o[0],p[1]-o[1],p[2]-o[2]]),k0=hypot(v[0]/r[0],v[1]/r[1],v[2]/r[2]);if(k0<1e-4)return -min(...r);return k0*(k0-1)/hypot(v[0]/r[0]**2,v[1]/r[1]**2,v[2]/r[2]**2)}}
const tri=(a,b,c)=>{ // distance to a flat triangle
  const ba=sub(b,a),cb=sub(c,b),ac=sub(a,c),n=cross(ba,ac),nn=dot(n,n),e1=cross(ba,n),e2=cross(cb,n),e3=cross(ac,n),q=(v,p)=>{const t=min(1,max(0,dot(v,p)/dot(v,v)));return (v[0]*t-p[0])**2+(v[1]*t-p[1])**2+(v[2]*t-p[2])**2}
  return p=>{const pa=sub(p,a),pb=sub(p,b),pc=sub(p,c);return sqrt(Math.sign(dot(e1,pa))+Math.sign(dot(e2,pb))+Math.sign(dot(e3,pc))<2?min(q(ba,pa),q(cb,pb),q(ac,pc)):dot(n,pa)**2/nn)}
}
// (stretto: how closely two joints meet on the inside of a bend, millimetres; a glove bridges the fold that the bare skin has there)
export function carne(B,M,{gonfio=0,stretto=[2.2,2]}={}){
  const w=M.k*M.largo,osso=[],e=(i,v)=>add(B[i].o,qrot(B[i].q,v)),mc=B.mc
  const mani=[null];for(let f=1;f<5;f++){const [a,h]=misura[f],s=serie(mano,M.meta[f],a*w,h*w);mani[f]=tubo(mc[f],s,9*w,10.5*w*a);mani[f].s=s}
  osso[1]=mani[3];osso[2]=mani[4]
  for(let f=1;f<5;f++){const [a,h]=misura[f],i=3+3*f;for(const [k,rows,L,c0,c1] of [[0,falange1,M.prox[f],8,8.2*a*w],[1,falange2,M.media[f],8.2*a*w,6.6*a*w],[2,falange3,M.dist[f]+M.punta[f]-12.2*w*h,6.6*a*w,12.2*w*h]]){const s=serie(rows,L,a*w,h*w);osso[i+k]=tubo(B[i+k],s,c0,c1);osso[i+k].s=s}}
  for(const [i,rows,L,c0,c1] of [[3,pollice1,M.meta[0],9,10.5*w],[4,pollice2,M.prox[0],10.5*w,9.2*w],[5,pollice3,M.dist[0]+M.punta[0]-14.5*w,9.2*w,14.5*w]]){const s=serie(rows,L,w,w);osso[i]=tubo(B[i],s,c0,c1);osso[i].s=s}
  // ball of the thumb, edge of the hand, the carpus, the wrist
  const tenar=uovo(B[3].q,e(3,[-2.5*w,-6.5*w,.50*M.meta[0]]),[15*w,14*w,29*M.k]),ipo=uovo(mc[4].q,add(mc[4].o,qrot(mc[4].q,[-3.2*w,-6.6*w,.33*M.meta[4]])),[13*w,13.6*w,32*M.k])
  const carpo=uovo([0,0,0,1],[0,-1.5*w,12*M.k],[29.5*w,18.5*w,24*M.k])
  const polso=(()=>{const q=qinv(B[18].q);return p=>{const v=qrot(q,p),z=v[2],t=min(1,max(0,-z/110)),a=(30.6+4.5*liscio(.2,1,t)+1.4*liscio(.12,0,t))*w,h=(v[1]>0?19.4+7*liscio(.1,1,t):21+8*liscio(.1,1,t))*w,e=z>4?(z-4)/16:0,X=v[0]/a,Y=v[1]/h,k0=sqrt(X*X+Y*Y+e*e);if(k0<1e-4)return -h;return k0*(k0-1)/hypot(X/a,Y/h,e/16)}})()
  // Between thumb and index: first a muscle, then only skin.
  const A=[15*w,-5*w,24*M.k],P1=e(4,[-4.5*w,-2*w,.10*M.prox[0]]),Q1=add(mc[1].o,qrot(mc[1].q,[7*w,-5.5*w,.80*M.meta[1]])),tela=tri(A,P1,Q1)
  // Pads under the knuckles, where the palm ends.
  const cuscini=[1,2,3].map(f=>{const a=add(mc[f].o,qrot(mc[f].q,[0,-9*w,.93*M.meta[f]])),b=add(mc[f+1].o,qrot(mc[f+1].q,[0,-9*w,.93*M.meta[f+1]]));return mix(a,b,.5)})
  const palmo=p=>{
    let d=mani[1](p);for(let f=2;f<5;f++)d=smin(d,mani[f](p),13)
    d=smin(d,carpo(p),14)
    for(const c of cuscini)d=smin(d,hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])-8.2*w,9)
    d=smin(d,ipo(p),12)
    d=smin(d,polso(p),16)
    let t=smin(osso[3](p),tenar(p),12)
    d=smin(d,t,14)
    return smin(d,tela(p)-6.2*w,11)
  }
  // Each finger by itself: round over the knuckle, a crease inside.
  const fuori=[null];for(let f=1;f<5;f++){const i=3+3*f,y=k=>qrot(B[k].q,[0,1,0]);fuori[f]=[norm(add(y(i),y(i+1))),norm(add(y(i+1),y(i+2)))]}
  const dito=(i,f,p)=>{
    // (outside a bent joint the skin runs in one round over the head of the bone)
    const a=osso[i](p),b=osso[i+1](p),c=osso[i+2](p),o1=B[i+1].o,o2=B[i+2].o,v=fuori[f],s1=(p[0]-o1[0])*v[0][0]+(p[1]-o1[1])*v[0][1]+(p[2]-o1[2])*v[0][2],s2=(p[0]-o2[0])*v[1][0]+(p[1]-o2[1])*v[1][1]+(p[2]-o2[2])*v[1][2]
    return smin(smin(a,b,stretto[0]+(5.6-stretto[0])*liscio(-3,5,s1)),c,stretto[1]+(4.6-stretto[1])*liscio(-3,5,s2))
  }
  const caps=[1,2,3,4].map(f=>{const i=3+3*f,a=B[i+1].o,b=B[i].o;return {i,f,c:mix(b,e(i+2,[0,0,M.dist[f]]),.5),r:M.prox[f]+M.media[f]+16}})
  const d=p=>{
    const h=palmo(p);let r=h
    for(const {i,f,c,r:R} of caps){const far=hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])-R;if(far>r+8)continue;r=min(r,smin(h,dito(i,f,p),7.5))}
    const t=smin(osso[4](p),osso[5](p),2.8);r=min(r,smin(h,t,9))
    return r-gonfio
  }
  return {d,osso,mani,palmo,dito,polso,B,M,w,tela}
}
export const grado=(f,p,h=.25)=>norm([f([p[0]+h,p[1],p[2]])-f([p[0]-h,p[1],p[2]]),f([p[0],p[1]+h,p[2]])-f([p[0],p[1]-h,p[2]]),f([p[0],p[1],p[2]+h])-f([p[0],p[1],p[2]-h])])
// Points on the skin of a pad (below bone i): half breadth x in [-1,1], place z along the bone.
export function pelle(f,i,x,z){const s=f.osso[i].s,u=min(1,max(0,z/s.L))*s.N,k=min(s.N-1,floor(u)),t=u-k,g=j=>s.t[3*k+j]+(s.t[3*k+3+j]-s.t[3*k+j])*t;return add(f.B[i].o,qrot(f.B[i].q,[x*g(0),-g(2)*sqrt(max(0,1-x*x)),z]))}

// The postures of the right arm in the game (src/mani.js, first car), as the elbow sees them: how far it is bent, how far the wrist is turned against it, where up is. For the
// cloth of the sleeve (manica.mjs), and to bring that cloth back to the posture in which the sleeve is kept (mano.mjs): what the bones will do to it, undone.
import {makeMani} from '../../src/mani.js'
import {prese,misure,scheletro,cucito,qmul,qinv,qrot,norm,dot,rad} from '../../src/ossa.js'
const {atan2,acos,PI,min,max}=Math,P=prese.corsa,B=scheletro(P.posa,misure()),C=cucito(P,B),q18=qmul(P.q,B[18].q),alto=norm([0,.9,.43])
const zeta=q=>{const a=2*atan2(q[2],q[3]);return a>PI?a-2*PI:a<-PI?a+2*PI:a}
export const cruna=zeta(qmul(qinv(C.avanti),q18)) // (the hand against the elbow, as it was made)
export function stati(gradi){
  const m=makeMani(),u=m.uniforms.ossa.value
  return gradi.map(g=>{const o={angolo:0,tempo:0,vita:false};m.posa(o);m.mani[0].th=m.mani[0].phi=g*rad;m.posa(o)
    const dq=[18,19,20].map(j=>[...u.slice(8*j,8*j+8)]),R=dq.map(q=>q.slice(0,4)),q19=qmul(R[1],C.avanti),q20=qmul(R[2],C.sopra)
    return {gradi:g,piega:acos(max(-1,min(1,dot(qrot(q19,[0,0,1]),qrot(q20,[0,0,1]))))),giro:zeta(qmul(qinv(q19),qmul(R[0],q18)))-cruna,su:qrot(qinv(q19),alto),dq,q19,gomito:m.mani[0].gomito}})
}
// The same blend as in the vertex program (cockpit.js, osso), backwards: from a place in the wheel's frame (metres) to where it lay when the hand was made. W: weights of the three bones.
export function disfa(dq,W){
  const g=[0,0,0,0],v=[0,0,0,0];dq.forEach((q,i)=>{let w=W[i];if(w<.002)return;if(q[0]*g[0]+q[1]*g[1]+q[2]*g[2]+q[3]*g[3]<0)w=-w;for(let k=0;k<4;k++){g[k]+=w*q[k];v[k]+=w*q[k+4]}})
  const l=1/Math.hypot(...g);for(let k=0;k<4;k++){g[k]*=l;v[k]*=l}
  const c=[g[1]*v[2]-g[2]*v[1],g[2]*v[0]-g[0]*v[2],g[0]*v[1]-g[1]*v[0]],t=[0,1,2].map(k=>2*(g[3]*v[k]-v[3]*g[k]+c[k])),q=qinv(g)
  return {posto:p=>qrot(q,p.map((x,k)=>x-t[k])),verso:n=>qrot(q,n)}
}

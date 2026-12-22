// Needle cells of the leaf atlas (tools/foglie.mjs): shoots of hemlock, white pine, fir
// and spruce with needles of true size, their dead twigs, cones and beard lichen, and
// whole boughs put together from the same shoots as the near trees (src/aghi.js ramo).
// Cells of a species: 0, 1 shoots 2, 3 boughs; fir and spruce share four: 0, 2 fir 1, 3
// spruce. In every picture the shoot runs from left to right, its tip at the right edge.
// prims: stem {k:1,a,b,ra,rb,tone} (tone over .6: lichen) needle {k:2,a,b,r,tip}
import {clamp,sstep,rng,add,dot,cross,norm,rot,jit,stem,along} from './foglie-base.mjs'
import {specie,ramo,numero} from '../src/aghi.js'
const {sin,cos,abs,min,max,sqrt,PI,pow,floor}=Math
const S=512
// A shoot in needles, l metres long. flat: two-ranked like a comb (fir, hemlock), else a
// brush all round. step: metres from needle to needle; tip: share of this year's growth.
function shoot(out,p,d,len,o,R,tip,up,path=null){
  const pts=path??stem(out,p,d,len,.0013,.0008,jit(R,.14),R,3,o.tone)
  for(let s=0;s<=len;s+=o.step*(.6+.8*R())){
    const t=s/len,[q,h]=along(pts,t),sd=R()<.5?-1:1,side=norm(cross(up,h))
    let v
    if(o.flat){const a=1.02+.36*R()-.5*sstep(.85,1,t);v=norm(add(add(h.map(x=>x*cos(a)),side,sd*sin(a)),up,(R()-.38)*.75))}
    else{const a=.72+.5*R()-.35*sstep(.85,1,t),w=R()*6.283,c=cos(w),u=sin(w);v=norm(add(add(h.map(x=>x*cos(a)),side,c*sin(a)),up,(u*.85+.3)*sin(a)))}
    out.push({k:2,a:q,b:add(q,v,o.l*(.78+.4*R())*(1-.4*sstep(.85,1,t))),r:o.r,tip:clamp(tip*(.35+.75*t)+(R()-.5)*.3)})
  }
}
// needle length and spacing: measured trees; the coarse ones are for the boughs, where a
// needle is thinner than a texel
const aghi=[
  {flat:true,l:.0112,step:.00125,r:.0006,tone:.36},{},
  {flat:true,l:.0185,step:.00095,r:.0006,tone:.34},
  {flat:false,l:.0128,step:.0008,r:.00052,tone:.42}]
const memo={}
// one painted shoot in its own frame: x across, y along, z up
export function rametto(k,q,far=false){
  const key=k*100+q*2+far;if(memo[key])return memo[key]
  const R=rng(3301+k*331+q*47),out=[],up=[0,0,1]
  if(k===1){
    // white pine: a twig that ends in a plume of needles as long as a finger, in
    // bundles of five, the outer ones pointing on, the inner ones standing off
    const L=specie[1].shoot[0],ax=stem(out,[0,.004,0],[0,1,0],.225,.0026,.0017,[(R()-.5)*.25,0,.06],R,5,.36),n=far?26:44
    for(let i=0;i<n;i++){
      const t=.3+.7*pow(R(),.75),[p,h]=along(ax,t),w=R()*6.283,a=(1.2-.95*pow(t,1.6))*(.7+.5*R()),d=norm([h[0]*cos(a)+sin(a)*cos(w),h[1]*cos(a),h[2]*cos(a)+sin(a)*sin(w)]),l=(.088+.034*R())*(t>.9?.85:1)
      for(let j=0;j<5;j++){const v=norm(add(d,jit(R,.085))),m=add(p,v,l*.55);out.push({k:2,a:p,b:m,r:.00062*(far?1.6:1),tip:clamp(.2+.5*t+(R()-.5)*.4)});out.push({k:2,a:m,b:add(m,norm(add(v,[cos(w)*.1,.05,-.16])),l*.45*(.8+.3*R())),r:.0005*(far?1.6:1),tip:clamp(.3+.5*t+(R()-.5)*.4)})}
    }
    // last year's needles hang yellow and brown at the foot of the plume
    for(let i=0;i<(far?4:9);i++){const [p]=along(ax,.18+.2*R());for(let j=0;j<3;j++){const v=norm([(R()-.5)*2,.5+.4*R(),(R()-.5)*1.4]);out.push({k:1,a:p,b:add(p,v,.07+.03*R()),ra:.0005,rb:.0004,tone:.5})}}
    return memo[key]=out
  }
  const L=specie[min(k,2)].shoot[0],W=specie[min(k,2)].shoot[1]*.5,hem=k===0,o={...aghi[k]};if(far){o.step*=hem?1.7:1.9;o.r*=1.8;o.l*=1.06}
  const ax=stem(out,[0,.004,0],[0,1,0],L*.955,hem?.0026:.0021,.0009,[(R()-.5)*.2,0,hem?-.12:.05],R,8,o.tone);let sd=1
  const len=L*.955
  for(let s=.015;s<len-.018;s+=(hem?.0195:k===2?.0175:.0135)*(far?1.1:1)*(.6+.8*R())){
    const t=s/len,[q0,h]=along(ax,t);sd=R()<.12?sd:-sd
    // (the outline of a spray is uneven: every fifth twig is short or missing)
    const l=(W*(hem?1.12:1.1)*pow(1-t,.55)*(.62+.38*sstep(0,.1,t))+.012)*(R()<.18?.45+.2*R():.78+.34*R())-o.l*.6;if(l<.008)continue
    const a=(hem?1.02:k===2?.93:.8)*(.8+.36*R()),v=norm(add(rot(h,up,sd*a),up,hem?-.2*R():k===2?(R()-.35)*.3:(R()-.62)*.8)),tw=stem(out,q0,v,l,.0012,.0008,[h[0]*.4,h[1]*.4,hem?-.2:0],R,3,o.tone)
    shoot(out,q0,v,l,o,R,.35+.6*t+.25*R(),up,tw)
    // hemlock twigs fork once more, to lace
    if(hem&&l>.04)for(let u=.25,e=1;u<.85;u+=.23*(.7+.6*R())){e=-e;const [g,hh]=along(tw,u);shoot(out,g,norm(add(rot(hh,up,e*(.7+.4*R())),up,-.15*R())),(.012+.4*l*(1-u))*(.7+.6*R()),o,R,.5+.4*R(),up)}
  }
  shoot(out,[0,.004,0],[0,1,0],len,o,R,.75,up,ax)
  return memo[key]=out
}
// Dead twig of the shaded lower stem: grey, forked, crusted and hung with lichen.
function secco(R,L){
  const out=[],beard=(p,l,n)=>{for(let i=0;i<n;i++){let q=p,v=norm([(R()-.5)*.9,(R()-.3)*.8,(R()-.5)]);for(let j=0;j<4;j++){const e=add(q,v,l*(.5+.7*R())/4);out.push({k:1,a:q,b:e,ra:.0006,rb:.00045,tone:.78+.2*R()});q=e;v=norm(add(v,jit(R,.5)))}}}
  const go=(p,d,l,r,lv)=>{const pts=stem(out,p,d,l,r,r*.45,jit(R,.7),R,max(3,floor(l*26)),.36+.1*R());for(let s=.16*l;s<l;s+=l*(lv?.12:.3)*(.6+.8*R())){const [q,h]=along(pts,s/l);if(lv)go(q,add(rot(h,[0,0,1],(R()<.5?-1:1)*(.6+.6*R())),[0,0,R()-.5],.8),l*(.5-.3*s/l)*(.6+.7*R()),r*.55,lv-1);if(R()<.55)beard(q,.012+.03*R()*R(),3+floor(R()*4))}}
  go([0,.004,0],[(R()-.5)*.3,1,0],L*.93,.0032,2);return out
}
function pigna(R,k){
  const out=[]
  for(let i=0,n=k===0?5:3;i<n;i++){const L=k===0?.02:k===1?.13:.036+.01*R(),r=k===0?.0058:k===1?.017:.0095,p=[(i-(n-1)/2)*(k===1?0:.032)+(R()-.5)*.01,k===1?.01:.02+.04*R(),R()*.01],d=norm([(R()-.5)*.4,1,0]);if(k===1&&i)break
    out.push({k:1,a:[p[0]*.3,.001,0],b:p,ra:.001,rb:.001,tone:.4});const at=t=>add(p,d,L*t),w=[.4,.95,1,.72,.2];for(let j=0;j<4;j++)out.push({k:1,a:at(j/4),b:at((j+1)/4),ra:r*w[j],rb:r*w[j+1],tone:.36+.14*(j&1)+.08*R()})}
  return out
}
function barba(R,L){const out=[];for(let i=0;i<46;i++){let q=[(R()-.5)*L*.3,.001,(R()-.5)*.02],v=norm([(R()-.5)*.5,1,0]),l=L*(.3+.62*R()*(1-abs(q[0])/L*2.4));for(let j=0;j<6;j++){const e=add(q,v,l/6);out.push({k:1,a:q,b:e,ra:.0006,rb:.0005,tone:.76+.24*R()});q=e;v=norm(add(add(v,jit(R,.42)),[0,1,0],.25))}}return out}

const flip=q=>[q[1],q[0],q[2]]
// kk: 0 hemlock 1 pine 2 fir 3 spruce
const row=(prims,L,W,x,y,w,h)=>({prims,span:L,x,y,w,h,map:q=>[q[1]-L/2,q[0]+W/2,q[2]],vec:flip,margin:.03,open:true,strip:true})
function frasche(kk,i){
  const s=specie[min(kk,2)],[L,W]=s.shoot,R=rng(5003+kk*17+i),out=[]
  if(kk===1){for(let q=0;q<(i?2:4);q++)out.push(row(rametto(1,i*4+q),L,L,(q&1)*S/2,(q>>1)*S/2,S/2,S/2))}
  else for(let q=0;q<3;q++)out.push(row(rametto(kk,i*3+q),L,W,0,q*S/4,S,S/4))
  if(kk!==1||i){const l=kk===1?.5:L
    out.push(row(secco(R,l/2),l/2,l/4,0,S*3/4,S/2,S/4),row(pigna(R,min(kk,2)),l/4,l/4,S/2,S*3/4,S/4,S/4),row(barba(R,l/4),l/4,l/4,S*3/4,S*3/4,S/4,S/4))}
  return out
}
// The bough as the near trees have it, for the middle ones. One looks at a wood from the
// side: so it is painted from the side, 18 degrees above its own plane, where a spruce is
// layers and a hemlock hanging fringes; its base runs off to the left. The cell is only as
// high as that view needs (specie.alta), drawn out to fill it.
function rami(kk,js){
  const HS=S/js.length,k=min(kk,2),s=specie[k],[Ls]=s.shoot,[Lb]=s.bough,span=Lb/.975,V=HS/(2*s.alta)/(S/span)
  return js.map((j,n)=>{
    const {el,legni}=ramo(k,j),out=[],R=rng(71+j)
    for(let i=0;i<16;i++){const a=i/16*Lb,b=(i+1)/16*Lb,r=x=>(.0028+.0105*x)*V;out.push({k:1,a:[-b,0,0],b:[-a,0,0],ra:r(b),rb:r(a),tone:.34+.06*R()})}
    for(const w of legni)out.push({k:1,a:w.a,b:w.b,ra:w.ra*sqrt(V),rb:w.rb*sqrt(V),tone:.36})
    for(const [i,e] of el.entries()){
      const chi=numero(i),b=cross(e.d,e.n),sc=k===1?e.l/Ls:1,y0=k===1?0:Ls-e.l,sag=k===1?0:k===0?.15:.09
      const put=q=>{const y=(q[1]-y0)*sc,t=max(0,y/e.l);return add(add(add(add(e.p,e.d,y),b,e.f*q[0]*sc),e.n,q[2]*sc),[0,-1,0],sag*e.l*t*t)}
      for(const q of rametto(kk===3?3:k,k===2?e.q%3:e.q,true)){if(q.a[1]<y0)continue;out.push({...q,a:put(q.a),b:put(q.b),chi})}
    }
    return {prims:out,span,x:0,y:n*HS,w:S,h:HS,map:q=>[q[0]+.488*span,(q[2]*(k===0?.5:.309)+q[1]*(k===0?.32:.6)+s.alta)*V,q[1]*.4+q[2]*.95],vec:q=>[q[0],q[2]*.309+q[1]*.95,q[1]*.309+q[2]*.95],margin:.05,open:true,strip:true}
  })
}
export const conifer=sp=>i=>{
  if(sp==='fir')return i<2?frasche(2+i,0):rami(i,[0,1])
  const kk=sp==='pine'?1:0
  return i<2?frasche(kk,i):rami(kk,[i-2])
}

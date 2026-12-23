// Contorno • what stands along the OPEN road, between the villages: the telephone company's posts, the pipe under the drives that cross the ditch, a row of mail boxes where a side road comes in, one stretch of road works and one rack of firewood a road.
// The pieces: suppellettili.js, cortile.js. Here only: where. (The State's green reference markers are road signs: sign-rilievo.js.) STYLED, the survey knows none of it; what is mapped (roads, drives, poles, ditches) says where it could be.
import {real,roadPoint,heading,curve,towns,bridges,ranges,PAVE,apron} from './route.js'
import {railKind} from './rails.js'
import {pali} from './luoghi-dati.js'
import {frame,groundAt,sulViale} from './real-buildings.js'
import {presso} from './real-viali.js'
import {suVia,signAt} from './sign-sites.js'
import {posato} from './lastrico.js'
import {ingombro,buche} from './real-yard.js'
import {hash} from './real-luoghi.js'
import {lavori} from './suppellettili.js'
import {metti} from './paese.js'

const {sin,cos,hypot,abs,floor,sign}=Math

export function* contorno(Q){
  if(!real)return
  const conto=contorno.conto={},paese=(d,k=0)=>!!ranges(d,towns,k),L=real.length
  // the frame of a thing at d, l: its front to those who come on its side of the road, or to the road, or along it (e 1: on, -1: back)
  const incontro=(x,z,a,s)=>frame(x,z,s*cos(a),s*sin(a),-s*sin(a),s*cos(a)),strada=(x,z,a,s)=>frame(x,z,sin(a),-cos(a),-s*cos(a),-s*sin(a)),lungo=(x,z,a,e)=>frame(x,z,-e*cos(a),-e*sin(a),e*sin(a),-e*cos(a))
  // free ground within r of d, s*l: no lane, drive, lot, board, pole, wall or other thing; and about as high as the road there
  const posto=(d,s,l,r,{su=.9,giu=.9,via=.35}={})=>{
    if(d<14||d>L-14||[-2,0,2].some(t=>{const g=2*Math.round(d/2)+t;return signAt(g)?.side===s&&abs(g-d)<r+.7}))return null
    const p=roadPoint(d,s*l,0),x=p.x,z=p.z,y=groundAt(x,z);if(y==null||y-p.y>su||p.y-y>giu)return null
    if(!Q.free(x,z,r)||suVia(x,z,via+r*.5)||posato(x,z,.1)||sulViale(x,z,via+r*.5-.4)||ingombro(x,z,r+.35)||apron(d,s)>.1)return null
    for(const [V,m] of [[Q.pali,.4],[Q.messi,.4],[Q.fermate,.8]])if(V?.some(v=>hypot(v[0]-x,v[1]-z)<r+m))return null
    if(Q.presi?.some(v=>hypot(v[0]-x,v[1]-z)<r+v[2]+.25)||Q.bassi?.some(v=>hypot(v[0]-x,v[1]-z)<r+(v[2]||.3)+.25))return null
    return {d,s,x,z,y}}
  // what is longer than wide stands on its corners: none of them on asphalt (hu, ho: half its measures in its own frame)
  const asciutto=(F,hu,ho)=>[-1,-.5,0,.5,1].every(a=>[-1,1].every(b=>{const x=F.ox+F.tx*hu*a+F.nx*ho*b,z=F.oz+F.tz*hu*a+F.nz*ho*b;return !(suVia(x,z,.12)||posato(x,z,.12)||sulViale(x,z,.12))}))
  const presso_=(d,s,l,r,giro,o)=>{for(let i=0;i<=giro*2;i++){const p=posto(d+(i%2?1:-1)*((i+1)>>1)*1.1,s,l,r,o);if(p)return p}return null}
  const poni=(nome,p,F,o,r)=>{if(p&&metti(Q,nome,{...p,F},o,r)){conto[nome]=(conto[nome]||0)+1;return true}return false}

  // ---- a pedestal at one pole in six, a step from it on the far side
  for(const {line} of pali())for(let i=2+floor(hash(line.length,3)*3);i<line.length;i+=5+floor(hash(i,line.length)*3)){const q=line[i],s=sign(q.l);if(paese(q.d,20))continue
    let p=null;for(const [e,o] of [[1.5,.3],[-1.5,.3],[2.2,.1],[-2.2,.1],[1.9,.8],[-1.9,.8]])if(p=posto(q.d+e,s,Math.max(PAVE+1.5,abs(q.l)+o),.3,{su:1.3,giu:1.1}))break
    if(p)poni('colonnina',p,incontro(p.x,p.z,heading(p.d),s),{},.45)}
  yield
  // ---- side roads and lanes: where one leaves the road, how wide
  const bocche=[];for(const s of real.stubs||[]){if(!(s.pts?.length>1))continue
    const P=s.pts,a=presso(P[0][0],P[0][2]),b=presso(P[P.length-1][0],P[P.length-1][2]),R=a.dist<=b.dist?P:[...P].reverse();if(Math.min(a.dist,b.dist)>PAVE+1.5)continue
    let e=null;for(let i=1;i<R.length&&!e;i++){const m=Math.max(1,Math.ceil(hypot(R[i][0]-R[i-1][0],R[i][2]-R[i-1][2])));for(let k=0;k<=m&&!e;k++){const x=R[i-1][0]+(R[i][0]-R[i-1][0])*k/m,z=R[i-1][2]+(R[i][2]-R[i-1][2])*k/m,q=presso(x,z);if(q.dist>PAVE+2.4)e=q}}
    if(e&&e.d>25&&e.d<L-25)bocche.push([e.d,sign(e.l)||1,s.w||5,s.kind||''])}
  // ---- the ditch goes on under every lane and drive that crosses it: a pipe's end on either side, where the ground does fall from the crossing to a bed
  const varchi=bocche.map(b=>[b[0],b[1],b[2]/2]);for(const s of [-1,1]){let a=null;for(let d=18;d<L-18;d+=.9){const p=paese(d)?null:roadPoint(d,s*(PAVE+3.4),0),on=!!p&&sulViale(p.x,p.z,-.2);if(on&&a==null)a=d;if(!on&&a!=null){const m=(a+d)/2,w=(d-a)/2;a=null;if(w<4&&!bocche.some(b=>b[1]===s&&abs(b[0]-m)<b[2]/2+w+1.5))varchi.push([m,s,w])}}}
  yield
  const suolo=(d,s,l)=>{const p=roadPoint(d,s*(PAVE+l),0);return groundAt(p.x,p.z)}
  for(const [d,s,w] of varchi){if(paese(d)||railKind(d,s))continue
    for(const e of [-1,1]){if(hash(d,e+5)<.15)continue
      let best=null;for(const l of [2.8,3.3,3.8,4.4,5,5.6]){const G=[];for(let k=-.6;k<3.7;k+=.2)G.push(suolo(d+e*(w+k),s,l));if(G.some(y=>y==null))continue
        const giu=Math.min(...G.slice(4)),i=G.findIndex((y,j)=>j>=4&&y<=giu+.05),alto=Math.max(...G.slice(0,i)),r=Math.min(.23,.42*(alto-giu)),su=G.slice(0,i).reduce((m,y,j)=>y>=G[i]+1.45*r?j:m,-1);if(r<.12||su<0||(i-su)*.2>2.2)continue
        const q=d+e*(w-.6+i*.2),o=roadPoint(q,s*PAVE,0).y;if(o-giu<.2||best&&best.r>=r)continue
        const p=posto(q,s,PAVE+l,.05,{su:-.15,giu:2,via:-.02});if(p&&!railKind(q,s))best={p,r,dietro:(i-su)*.2+.3}}
      if(best){const {p,r,dietro}=best;poni('scolo',{...p,y:p.y-.03},lungo(p.x,p.z,heading(p.d),e),{r,dietro,l:.3},.5)}}}
  yield
  for(const [d,s,w,kind] of bocche){if(paese(d))continue
    // people who live up a side road have their boxes all in one row at its corner
    if(/residential|unclassified|tertiary|living/.test(kind)&&!buche.some(b=>b*s>0&&abs(abs(b)-d)<10)&&hash(d,8)<.7){const n=3+floor(hash(d,9)*4),r=.18*n
      for(const e of hash(d,10)<.5?[1,-1]:[-1,1]){const p=presso_(d+e*(w/2+2.4+r),s,PAVE+1.2,r,3,{su:.35,giu:.3,via:.2});if(p&&!railKind(p.d,s)&&asciutto(strada(p.x,p.z,heading(p.d),s),r+.05,.12)&&poni('cassetteRurali',p,strada(p.x,p.z,heading(p.d),s),{n},r))break}}
  }
  yield
  // ---- road works, one stretch a road: straight, open, no rail; its first sign 150 m before it, all of it off the asphalt
  if(real.id!=='whiteface'){const base=.2+.6*hash(L*.013,4);let fatto=null
    for(let i=0;i<90&&!fatto;i++){const s=i&1?-1:1,d=60+((base+i*.0111*7.3)%1)*(L-300),q=t=>d+s*t;if(d<180||d>L-240||[-160,-60,0,30,80].some(t=>paese(q(t),12)||ranges(q(t),bridges,12))||[-20,0,15,30].some(t=>abs(curve(q(t)))>.0045||railKind(q(t),s)))continue
      const P=lavori.map(([nome,t,l,o])=>{const cart=nome==='cartelloLavori',r=cart?.55:nome==='ghiaia'?1.5:.22;for(const [a,b] of cart?[[0,0],[3,0],[-3,0],[6,.4],[-6,.4],[10,.4],[-10,.4],[14,0]]:nome==='ghiaia'?[[0,0],[2,.4],[-3,.4],[5,.8]]:[[0,0]]){const p=posto(q(t+a),s,PAVE+l+b,r,nome==='ghiaia'?{su:.5,giu:.6}:cart?{su:.45,giu:.5}:{su:.2,giu:.2,via:.8});if(p)return {nome,p,o,r}}return null})
      if(P.slice(2,11).filter(Boolean).length>=8&&P[0]&&P[1])fatto=[s,P]}
    if(fatto)for(const v of fatto[1])if(v){const a=heading(v.p.d);poni(v.nome,v.p,v.nome==='ghiaia'?strada(v.p.x,v.p.z,a,fatto[0]):incontro(v.p.x,v.p.z,a,fatto[0]),v.o,v.r)}}
  yield
  // ---- firewood for sale at one drive a road, back from the shoulder, level ground under all of it
  if(real.id!=='whiteface'){const porte=[...buche.map(b=>[abs(b),sign(b),0]),...bocche.map(b=>[b[0],b[1],b[2]/2])].filter(b=>!paese(b[0],40)&&b[0]>200&&b[0]<L-200).sort((a,b)=>hash(a[0],12)-hash(b[0],12))
    fuori:for(const su of [.4,.8])for(const [d,s,w] of porte)for(const e of [w+4,-w-4,w+6,-w-6,w+8.5,-w-8.5]){const p=posto(d+e,s,PAVE+3.3,1.3,{su,giu:su,via:.5});if(!p||railKind(p.d,s))continue
      const a=heading(p.d),F=strada(p.x,p.z,a,s),piano=[[-.95,-.36],[.95,-.36],[.95,.36],[-.95,.36]].map(([u,o])=>groundAt(F.ox+F.tx*u+F.nx*o,F.oz+F.tz*u+F.nz*o));if(piano.some(y=>y==null)||Math.max(...piano)-Math.min(...piano)>.24||!asciutto(F,1.08,.55))continue
      poni('bancolegna',{...p,y:Math.min(...piano)+.05},F,{},1.3);break fuori}}
}

// Real routes: October at the houses. In the second half of the month every
// other porch in Upstate New York is dressed: pumpkins down the steps, corn
// stalks tied to the posts, pots of mums, a straw bale by the walk, a wreath on
// the door; a few families do Halloween, a few put a scarecrow on the lawn.
// All STYLED. Each house draws one taste from its own seed, so neighbours never
// match and four in ten have nothing at all.
// The same props dress the shops (real-luoghi.js) and the village lamps
// (arredo.js). Everything goes into the near-detail mesh, gone past 120 m.
import {L,C} from './real-casa.js'
import {mum} from './real-yard.js'
import {ghirlanda as intrecciata,mais as covone,fieno} from './cortile.js'

const TAU=Math.PI*2
const hsh=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
const sty=(code,col,o={})=>({code,col,paint:0,g:-1e4,e:1e4,seed:0,...o})
const at=(F,u,o,y)=>[F.ox+F.tx*u+F.nx*o,y,F.oz+F.tz*u+F.nz*o]
const frame=(ox,oz,tx,tz,nx=tz,nz=-tx)=>({ox,oz,tx,tz,nx,nz})
// the frame F moved to (u,o) and turned by a, never quite square to the house
const gira=(F,u,o,a)=>{const p=at(F,u,o,0),c=Math.cos(a),s=Math.sin(a);return frame(p[0],p[2],F.tx*c+F.nx*s,F.tz*c+F.nz*s,F.nx*c-F.tx*s,F.nz*c-F.tz*s)}
const scegli=(l,h)=>l[Math.min(l.length-1,Math.floor(h*l.length))]

// ---- shapes
// a round stick along a bent line P, radius R at each point
function stelo(X,P,R,n,S){
  const i0=X.count,m=P.length,e=P[m-1],up=Math.abs(e[1]-P[0][1])>.8*Math.hypot(e[0]-P[0][0],e[1]-P[0][1],e[2]-P[0][2])?[1,0,0]:[0,1,0]
  let v=0
  for(let j=0;j<m;j++){
    const a=P[Math.max(0,j-1)],b=P[Math.min(m-1,j+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1,w=[(b[0]-a[0])/l,(b[1]-a[1])/l,(b[2]-a[2])/l]
    let p=[up[1]*w[2]-up[2]*w[1],up[2]*w[0]-up[0]*w[2],up[0]*w[1]-up[1]*w[0]];const k=Math.hypot(...p)||1;p=p.map(q=>q/k)
    const q=[w[1]*p[2]-w[2]*p[1],w[2]*p[0]-w[0]*p[2],w[0]*p[1]-w[1]*p[0]];if(j)v+=Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1],P[j][2]-P[j-1][2])
    for(let i=0;i<=n;i++){const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t),d=[p[0]*c+q[0]*s,p[1]*c+q[1]*s,p[2]*c+q[2]*s];X.vtx([P[j][0]+d[0]*R[j],P[j][1]+d[1]*R[j],P[j][2]+d[2]*R[j]],d,v,t*R[0],S)}
  }
  for(let j=0;j+1<m;j++)for(let i=0;i<n;i++){const a=i0+j*(n+1)+i,c=a+n+1;X.idx.push(a,a+1,c+1,a,c+1,c)}
}
// a turned piece round the vertical through x,z: prof [[radius,height],...]
function giro(X,x,z,prof,n,S){
  for(let j=1;j<prof.length;j++){
    const [r0,y0]=prof[j-1],[r1,y1]=prof[j],dr=r1-r0,dy=y1-y0,m=Math.hypot(dr,dy);if(m<1e-5)continue
    const i0=X.count
    for(let i=0;i<=n;i++){const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t),k=[c*dy/m,-dr/m,s*dy/m];X.vtx([x+c*r0,y0,z+s*r0],k,t*Math.max(r0,r1),y0,S);X.vtx([x+c*r1,y1,z+s*r1],k,t*Math.max(r0,r1),y1,S)}
    for(let i=0;i<n;i++){const k=i0+2*i;X.idx.push(k,k+3,k+2,k,k+1,k+3)}
  }
}
// a ribbon through pairs of points, seen from both sides: a leaf, a cloth end
function nastro(X,rows,ns,S){
  const i0=X.count;rows.forEach(([a,b],i)=>{X.vtx(a,ns[i],i*.17,0,S);X.vtx(b,ns[i],i*.17,.05,S)})
  for(let i=0;i+1<rows.length;i++){const k=i0+2*i;X.idx.push(k,k+1,k+3,k,k+3,k+2,k,k+3,k+1,k,k+2,k+3)}
}
function cassa(X,F,u0,u1,o0,o1,y0,y1,S,faces='fblrt'){
  const T_=[F.tx,0,F.tz],N_=[F.nx,0,F.nz],f=(a,uv,n)=>X.face(a.map(p=>at(F,...p)),uv,S,n)
  if(faces.includes('f'))f([[u0,o1,y0],[u1,o1,y0],[u1,o1,y1],[u0,o1,y1]],[u0,y0,u1,y0,u1,y1,u0,y1],N_)
  if(faces.includes('b'))f([[u0,o0,y0],[u1,o0,y0],[u1,o0,y1],[u0,o0,y1]],[u0,y0,u1,y0,u1,y1,u0,y1],N_.map(v=>-v))
  if(faces.includes('l'))f([[u0,o0,y0],[u0,o1,y0],[u0,o1,y1],[u0,o0,y1]],[o0,y0,o1,y0,o1,y1,o0,y1],T_.map(v=>-v))
  if(faces.includes('r'))f([[u1,o0,y0],[u1,o1,y0],[u1,o1,y1],[u1,o0,y1]],[o0,y0,o1,y0,o1,y1,o0,y1],T_)
  if(faces.includes('t'))f([[u0,o0,y1],[u1,o0,y1],[u1,o1,y1],[u0,o1,y1]],[u0,o0,u1,o0,u1,o1,u0,o1],[0,1,0])
}

// ---- the props
// A pumpkin: ten ribs round a squashed ball, the crown sunk in round a bent
// stem. U counts the ribs, V runs from the ground (0) to the crown (1): the
// shader (real-casa.js, code 46) draws the creases from them and, from seed 200
// on, a carved face over ribs 3 to 7, lit from inside at dusk.
// (deep in the linear value: under the full sun the tone curve pales them)
const arancio=[[.47,.1,.006],[.52,.136,.01],[.4,.074,.005],[.49,.112,.007],[.44,.09,.006]],rari=[[.4,.065,.014],[.63,.58,.45],[.27,.31,.25],[.54,.35,.17]]
const buccia=[[.34,0,-.95,0],[.84,.13,-.6,.17],[1,.45,-.05,.45],[.92,.75,.5,.72],[.58,.97,.88,.93],[.17,.9,.97,1.05]]
export function zucca(X,x,y,z,r,o={}){
  const s=o.seed??x*3.7+z*1.9,q=o.povera?1:2,n=10*q,h=r*(o.h??1.36+.34*hsh(s,11)),yaw=o.yaw??hsh(s,12)*TAU,i0=X.count
  const S=sty(C.PUMPKIN,o.col??(hsh(s,14)<(o.rare??.16)?scegli(rari,hsh(s,15)):scegli(arancio,hsh(s,16))),{seed:o.face!=null?200+o.face:Math.floor(hsh(s,13)*190)})
  for(const [a,b,e,v] of buccia){const c=Math.sqrt(1-e*e);for(let i=0;i<=n;i++){
    const t=TAU*i/n,R=r*a*(q>1&&!(i&1)?.93:1)*(1+.05*Math.sin(t+s)),cs=Math.cos(yaw+t),sn=Math.sin(yaw+t);X.vtx([x+cs*R,y+h*b,z+sn*R],[cs*c,e,sn*c],i/q,v,S)}}
  for(let j=0;j<5;j++)for(let i=0;i<n;i++){const a=i0+j*(n+1)+i,c=a+n+1;X.idx.push(a,c,c+1,a,c+1,a+1)}
  const b=hsh(s,17)*TAU,l=r*(.3+.3*hsh(s,18)),k=r*.3,t=y+h*.86
  stelo(X,[[x,t,z],[x+Math.cos(b)*k*.25,t+l*.7,z+Math.sin(b)*k*.25],[x+Math.cos(b)*k,t+l,z+Math.sin(b)*k]],[r*.15,r*.09,r*.11],5,sty(C.TRIM,[.17,.145,.05]))
}
// A shock of dry corn, waist high string round it: stalks splayed at foot and
// head, three long leaves on each that arch out and hang.
const paglia=[[.5,.39,.2],[.42,.31,.15],[.57,.47,.27],[.36,.3,.13],[.48,.36,.17]]
export function mais(X,x,y,z,o={}){
  const s=o.seed??x*2.3+z*4.1,H=o.h??2+.35*hsh(s,1),n=o.n??16,w=H*.47,g=o.r??1
  if(X.Y){covone({X,Y:X.Y},{hash:hsh,sty},frame(x,z,1,0),0,0,y,{seed:Math.abs(s)%97,alto:H,r:o.palo??.035,fiocco:1});return}
  for(let i=0;i<n;i++){
    const a=TAU*(i+.7*hsh(s+i,2))/n,b=a+.9*(hsh(s+i,3)-.5),r0=g*(.08+.16*hsh(s+i,4)),r1=g*(.05+.06*hsh(s+i,5)),r2=g*(.05+.2*hsh(s+i,6)),h=H*(.84+.2*hsh(s+i,7)),S=sty(C.STRAW,paglia[(i*3+Math.floor(Math.abs(s)))%5],{seed:(i*23+Math.abs(s)*31)%190})
    const p0=[x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],p1=[x+Math.cos(a)*r1,y+w,z+Math.sin(a)*r1],p2=[x+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2]
    stelo(X,[p0,p1,p2],[.017,.015,.007],4,S)
    for(let j=0;j<4;j++){
      const top=j===3,t=top?.97:.24+.22*j+.12*hsh(s+i*5+j,8),k=t<.47?t/.47:(t-.47)/.53,P=(t<.47?[p0,p1]:[p1,p2]),c=[0,1,2].map(v=>P[0][v]+(P[1][v]-P[0][v])*k)
      const d=(top?b:a)+(hsh(s+i*5+j,9)-.5)*2.6,dx=Math.cos(d),dz=Math.sin(d),l=(top?.24:.36+.36*hsh(s+i*5+j,10))*(.6+.4*g),lift=top?1.5:.35+.6*hsh(s+i*5+j,11),rows=[],ns=[]
      for(let q=0;q<4;q++){const f=q/3,e=l*f*(top?.8:.78-.36*f),u=l*(lift*f-(top?.9:1.55)*f*f),m=(top?.016:.036)*[.7,1,.72,.06][q],tw=.5*(hsh(s+i+j,12)-.5)*f
        rows.push([[c[0]+dx*e-dz*m,c[1]+u+m*tw,c[2]+dz*e+dx*m],[c[0]+dx*e+dz*m,c[1]+u-m*tw,c[2]+dz*e-dx*m]]);ns.push([dx*(.25+.6*f),.8-.35*f,dz*(.25+.6*f)])}
      nastro(X,rows,ns,S)
    }
  }
  giro(X,x,z,[[g*.1,y+w-.035],[g*.12,y+w],[g*.1,y+w+.035]],8,sty(C.TRIM,o.fiocco?[.34,.24,.12]:[.3,.22,.12]))
  if(o.fiocco&&o.F)fiocco(X,frame(x,z,o.F.tx,o.F.tz,o.F.nx,o.F.nz),0,g*.13,y+w,1.25,o.fiocco)
}
// a bow in the plane of F, facing its normal
export function fiocco(X,F,u,o,y,s,col){
  const S=sty(C.TRIM,col),D=sty(C.TRIM,col.map(c=>c*.62)),f=(p,S)=>X.face(p.map(([a,b,c])=>at(F,u+a*s,o+(c||0)*s,y+b*s)),p.length>3?[0,0,.1,0,.1,.1,0,.1]:[0,0,.1,0,.05,.1],S,[F.nx,.15,F.nz])
  for(const e of [-1,1]){f([[0,.012,.02],[e*.09,.075,.045],[e*.155,.03,.03],[e*.075,.01,.03]],S);f([[0,-.012,.02],[e*.075,.006,.02],[e*.155,.03,.012],[e*.085,-.055,.03]],D);f([[e*.004,0,.012],[e*.045,-.01,.012],[e*.105,-.235,.02],[e*.05,-.25,.03]],S)}
  f([[-.022,-.024,.04],[.022,-.024,.04],[.022,.024,.04],[-.022,.024,.04]],S)
}
// a straw bale of the small square kind, its strings, wisps along the edges
export function balla(X,F,u,o,y,s=0,a=0){
  if(X.Y){fieno({X,Y:X.Y},{hash:hsh,sty},gira(F,u,o,a),0,0,y,{seed:Math.abs(s)%97,n:1});return y+.36}
  const G=gira(F,u,o,a),S=sty(C.STRAW,scegli([[.58,.45,.22],[.62,.5,.27],[.52,.41,.21]],hsh(s,1)),{seed:Math.floor(hsh(s,2)*190)}),l=.47,w=.23,h=.36,D=sty(C.TRIM,[.33,.17,.05])
  cassa(X,G,-l,l,-w,w,y-.03,y+h,S)
  for(const e of [-.21,.2]){cassa(X,G,e-.006,e+.006,-w-.004,w+.004,y-.02,y+h+.004,D,'fbt')}
  for(let i=0;i<22;i++){ // the cut edges are never sharp
    const t=hsh(s+i,3)*2-1,e=i%4,c=e<2?[t*l,(e?1:-1)*w,h]:[(e>2?1:-1)*l,t*w,h*hsh(s+i,4)],d=[(hsh(s+i,5)-.5)*.16+(e>2?.05:e===2?-.05:0),(hsh(s+i,6)-.5)*.1+(e===1?.05:e===0?-.05:0),(hsh(s+i,7)-.35)*.09],p=at(G,c[0],c[1],y+c[2]),q=at(G,c[0]+d[0],c[1]+d[1],y+c[2]+d[2]),r=at(G,c[0]+.014,c[1]+.008,y+c[2]),i0=X.count
    for(const v of [p,r,q])X.vtx(v,[G.nx*.4,.9,G.nz*.4],hsh(s+i,8),0,S);X.idx.push(i0,i0+1,i0+2,i0,i0+2,i0+1)}
  return y+h
}
// chrysanthemums as the garden centre sells them: a dome in a plastic pot, a
// clay pot, or a bushel basket
const fiori=[[.66,.41,.04],[.33,.03,.02],[.5,.155,.026],[.3,.07,.2],[.62,.57,.47],[.2,.02,.032]] // (as in real-luoghi.js)
export function vaso(X,x,y,z,r,s,o={}){
  const k=o.pot??Math.floor(hsh(s,1)*3),c=fiori[Math.floor((o.col??hsh(s,2))*5.99)],h=k===2?.24:.2
  giro(X,x,z,k===2?[[r*.6,y],[r*.74,y+h*.9],[r*.78,y+h*.9],[r*.78,y+h],[r*.66,y+h]]:[[r*.5,y],[r*.62,y+h*.86],[r*.69,y+h*.86],[r*.69,y+h],[r*.58,y+h]],10,sty(k===2?L.LUMBER:C.TRIM,k===2?[.72,.6,.4]:k?[.4,.15,.07]:[.03,.032,.03]))
  mum(X,x,y+h*.8,z,r,r*1.25,sty(C.LEAF,c,{seed:Math.floor(hsh(s,3)*190)}),s%50,o.n??52)
}
// a wreath of oak and maple leaves, a burlap bow under it
const foglie=[[.36,.085,.018],[.48,.27,.04],[.2,.028,.025],[.42,.16,.025],[.17,.09,.035],[.17,.17,.05]]
export function ghirlanda(X,F,u,o,y,r=.24,s=0){
  if(X.Y){intrecciata({X,Y:X.Y},{hash:hsh,sty},F,u,o-.13,y,{seed:s%97,r:r*.95});return} // (o: before the wall; it hangs on the leaf of the door)
  for(let i=0;i<34;i++){
    const a=TAU*i/34,k=r*(.78+.42*hsh(s+i,1)),c=[u+Math.cos(a)*k,o+.02+.05*hsh(s+i,2),y+Math.sin(a)*k],t=hsh(s+i,3)*TAU,w=.055+.03*hsh(s+i,4),q=(p,v)=>{const cs=Math.cos(t),sn=Math.sin(t);return at(F,c[0]+(p*cs-v*sn)*w,c[1]+(p*.45*(hsh(s+i,5)-.3)+v*.3)*w,c[2]+(p*sn+v*cs)*w)}
    X.face([q(-1,0),q(0,-.62),q(1.1,0),q(0,.62)],[0,0,.06,0,.06,.06,0,.06],sty(C.TRIM,foglie[Math.floor(hsh(s+i,6)*6)%6].map(v=>v*(.75+.5*hsh(s+i,7)))),[F.nx+F.tx*(hsh(s+i,8)-.5),.5*(hsh(s+i,9)-.3),F.nz+F.tz*(hsh(s+i,8)-.5)])}
  fiocco(X,F,u,o+.075,y-r*.86,.9,hsh(s,20)<.6?[.45,.35,.2]:[.55,.17,.02])
}
// a ghost of cheesecloth over a ball, hung by its head or set on a stake
export function fantasma(X,x,y,z,s,a,h){
  const S=sty(C.TRIM,[.66,.66,.64]),n=12,i0=X.count,P=[[.012,0,.95],[.065,-.02,.8],[.1,-.09,.15],[.092,-.17,-.25],[.085,-.22,.05],[.14,-.36,.35],[.19,-.58,.25],[.25,-.86,.2]]
  P.forEach(([r,d,e],j)=>{const c=Math.sqrt(1-e*e);for(let i=0;i<=n;i++){const t=TAU*i/n,f=j>4?1+.2*(j-4)*Math.cos(5*t+h*9)*.5:1,R=r*s*f,lo=j===7?(hsh(h+i%n,3)-.5)*.2*s:0;X.vtx([x+Math.cos(a+t)*R,y+d*s+lo,z+Math.sin(a+t)*R],[Math.cos(a+t)*c,e,Math.sin(a+t)*c],t*.2,d,S)}})
  for(let j=0;j<7;j++)for(let i=0;i<n;i++){const p=i0+j*(n+1)+i,q=p+n+1;X.idx.push(p,p+1,q+1,p,q+1,q);if(j>4)X.idx.push(p,q+1,p+1,p,q,q+1)}
  const F=frame(x,z,-Math.sin(a),Math.cos(a),Math.cos(a),Math.sin(a)),D=sty(C.DARK,[.01,.01,.01])
  for(const e of [-1,1])X.face([[-.016,-.028],[.016,-.028],[.019,.022],[-.013,.026]].map(([p,q])=>at(F,(e*.037+p)*s,(.1-Math.abs(e*.037+p)*.32+.004)*s,y+(-.095+q)*s)),[0,0,1,0,1,1,0,1],D,[F.nx,0,F.nz])
  X.face([[-.014,-.03],[.014,-.03],[.012,.012],[-.012,.012]].map(([p,q])=>at(F,p*s,.104*s,y+(-.158+q)*s)),[0,0,1,0,1,1,0,1],D,[F.nx,0,F.nz])
}
// a foam headstone, round shouldered, never plumb
function lapide(X,F,u,o,y,w,h,s){
  const G=gira(F,u,o,(hsh(s,1)-.5)*.5),lean=(hsh(s,2)-.5)*.16,S=sty(L.CONCRETE,scegli([[.5,.51,.5],[.36,.37,.37],[.6,.6,.58]],hsh(s,3)),{paint:1}),r=[],rows=hsh(s,4)<.6?6:2
  r.push([-w/2,0],[w/2,0],[w/2,h-w*.5]);for(let i=1;i<rows;i++)r.push([Math.cos(Math.PI*i/rows)*w/2,h-w*.5+Math.sin(Math.PI*i/rows)*w*.5]);r.push([-w/2,h-w*.5])
  const p=([a,b],e)=>at(G,a+b*lean,e*.035,y-.03+b)
  for(const e of [-1,1])for(let i=1;i+1<r.length;i++)X.face([p(r[0],e),p(r[i],e),p(r[i+1],e)],[r[0][0],0,r[i][0],r[i][1],r[i+1][0],r[i+1][1]],S,[G.nx*e,0,G.nz*e])
  for(let i=1;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],n=[(a[0]+b[0])/2,(a[1]+b[1])/2-h*.4];X.face([p(a,-1),p(b,-1),p(b,1),p(a,1)],[0,0,.2,0,.2,.07,0,.07],S,[G.tx*n[0],n[1],G.tz*n[0]])}
}
// a scarecrow on his post: plaid shirt, old jeans, straw at every opening
export function spaventapasseri(X,F,u,o,y,s=0){
  const G=gira(F,u,o,(hsh(s,1)-.5)*.6),c=at(G,0,0,0),x=c[0],z=c[2],wood=sty(C.TRIM,[.26,.19,.12]),shirt=sty(C.TRIM,scegli([[.36,.045,.04],[.07,.13,.27],[.1,.17,.07],[.45,.2,.03]],hsh(s,2))),jeans=sty(C.TRIM,[.07,.095,.17]),st=sty(C.STRAW,[.6,.49,.27],{seed:40}),sack=sty(C.TRIM,[.47,.37,.22])
  stelo(X,[at(G,0,-.09,y-.2),at(G,0,-.09,y+1.95)],[.03,.03],6,wood);stelo(X,[at(G,-.78,-.07,y+1.42),at(G,.78,-.07,y+1.47)],[.022,.022],5,wood)
  giro(X,x,z,[[.02,y+.86],[.15,y+.88],[.17,y+1.02],[.165,y+1.2],[.2,y+1.42],[.13,y+1.53],[.05,y+1.57]],10,shirt)
  for(const e of [-1,1]){
    stelo(X,[at(G,e*.13,0,y+1.45),at(G,e*.42,.02,y+1.42),at(G,e*.68,.03,y+1.4)],[.085,.07,.075],8,shirt)
    stelo(X,[at(G,e*.08,0,y+.92),at(G,e*.11,.03,y+.6),at(G,e*.14,-.01,y+.3)],[.09,.078,.085],8,jeans)
    for(const [p,d] of [[at(G,e*.68,.03,y+1.4),[e*.2,-.05]],[at(G,e*.14,-.01,y+.3),[0,-.2]]])for(let i=0;i<7;i++){const q=[p[0]+(G.tx*d[0]+(hsh(s+i,4)-.5)*.16),p[1]+d[1]*(.7+.6*hsh(s+i,5))+(hsh(s+i,6)-.5)*.1,p[2]+(G.tz*d[0]+(hsh(s+i,7)-.5)*.16)];stelo(X,[p,q],[.012,.004],3,st)}
  }
  giro(X,x,z,[[.02,y+1.54],[.1,y+1.58],[.128,y+1.7],[.11,y+1.82],[.03,y+1.88]],10,sack)
  giro(X,x,z,[[.02,y+1.8],[.27,y+1.78],[.27,y+1.795],[.13,y+1.83],[.115,y+1.93],[.05,y+2.02],[0,y+2.03]],12,sty(C.STRAW,[.38,.27,.12],{seed:9}))
  for(const e of [-1,1])X.face([[-.012,0],[.012,0],[.012,.026],[-.012,.026]].map(([p,q])=>at(G,e*.045+p,.124,y+1.715+q)),[0,0,1,0,1,1,0,1],sty(C.DARK,[.01,.01,.01]),[G.nx,0,G.nz])
  X.face([[-.055,.012],[0,-.006],[.055,.012],[0,-.016]].map(([p,q])=>at(G,p,.124,y+1.655+q)),[0,0,1,0,1,1,0,1],sty(C.DARK,[.02,.012,.01]),[G.nx,0,G.nz])
}
// kraft paper sacks of raked leaves, out for the village truck
export function sacco(X,F,u,o,y,s){
  const G=gira(F,u,o,(hsh(s,1)-.5)*1.2),S=sty(C.TRIM,[.36,.245,.125].map(c=>c*(.85+.3*hsh(s,2)))),h=.72+.14*hsh(s,3),j=(i,k)=>(hsh(s+i,k)-.5)*.05,b=[[-.2,-.14],[.2,-.14],[.2,.14],[-.2,.14]],q=(i,l)=>{const e=[1,1.1,.98,.5][l];return at(G,b[i][0]*(l===3?.95:e)+j(i+l*4,5),b[i][1]*(l===3?.12:e)+j(i+l*4,6),y+[0,.3,.62,1][l]*h+(l===3?j(i,7):0))}
  for(let l=0;l<3;l++)for(let i=0;i<4;i++){const k=(i+1)%4,n=[[0,-1],[1,0],[0,1],[-1,0]][i];X.face([q(i,l),q(k,l),q(k,l+1),q(i,l+1)],[0,l*.3,.3,l*.3,.3,l*.3+.3,0,l*.3+.3],{...S,col:S.col.map(c=>c*(.86+.28*hsh(s+l*4+i,8)))},[G.tx*n[0]+G.nx*n[1],l>1?.6:.05,G.tz*n[0]+G.nz*n[1]])}
}
// bulbs on a wire along the porch beam, lit at dusk
function lucine(X,F,u0,u1,o,y){
  const n=Math.max(4,Math.round((u1-u0)/.34)),g=sty(C.LAMP,[1,1,1]),w=sty(C.DARK,[.02,.02,.02]);let a=null
  for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n,p=at(F,u,o,y-.05*(i&1)),b=[p[0],p[1]-.03,p[2]];if(a)stelo(X,[a,p],[.004,.004],3,w);cassa(X,frame(b[0],b[2],F.tx,F.tz,F.nx,F.nz),-.017,.017,-.017,.017,b[1]-.04,b[1]+.01,g,'fblr');a=p}
}

// ---- one house. steps() and scala() log each flight they build in \`scale\`:
// {F,c,w,o0,n,r,top}: centre, width, first edge, treads, riser, landing
export const scale=[]
export function ottobre(k,X,R,F,P,S_,dc,o){
  const {H,region,town,st}=o,door=(P||S_)?.door,d0=at(F,dc,0,0)
  let V=null,m=5.5;for(const v of scale){const q=at(v.F,v.c,v.o0,0),e=Math.hypot(q[0]-d0[0],q[2]-d0[2]);if(e<m&&v.F.nx*F.nx+v.F.nz*F.nz>.7){m=e;V=v}}
  scale.length=0
  if(!X||!door||!st||st.dist>58)return
  const dn=(st.x-F.ox)*F.nx+(st.z-F.oz)*F.nz,floor=(P||S_).floor,s=H(149)*977,h=H(212)
  // the taste of the house: nothing, a few pumpkins, flowers, the whole
  // harvest, Halloween for the children, a scarecrow. Plainer in the mountains
  const no=region==='adirondack'?.5:.38;let gusto=o.type==='inn'?3:h<no?0:h<no+.21?1:h<no+.33?2:h<no+.48?3:h<no+.56?4:5
  if(gusto===5&&(town||dn<11))gusto=3
  if(gusto===4&&region==='adirondack')gusto=1
  const terra=(G,u,q,r=.35)=>{const p=at(G,u,q,0),y=k.groundAt(p[0],p[2]);return y==null||k.paved?.(p[0],p[2],.6+r)||R.inside?.(p[0],p[2],r)||o.occ?.(p[0],p[2],0)&&!R.own?null:[p[0],y,p[2]]}
  const Z=(p,r,i,q)=>p&&zucca(X,p[0],p[1]-.008,p[2],r,{seed:s+i*7.3,...q})
  const verso=G=>Math.atan2(G.nz,G.nx)-Math.PI
  // where things stand: down the flight on side e, the ground at its foot, the
  // porch floor behind it; a house with no flight has the ground by the door
  const G=V?.F||F,c=V?V.c:dc,w=(V?.w||1.3)/2,run=V?V.n*.28:.2,o0=V?.o0??.2,e=H(213)<.5?-1:1
  let uc=dc;if(V){const q=at(V.F,V.c,V.o0,0);uc=(q[0]-F.ox)*F.tx+(q[2]-F.oz)*F.tz} // the flight's centre along the front
  const gradino=(i,e,r)=>V&&i<V.n?at(V.F,c+e*(w-.07-r),o0+.28*i+.15,V.top-V.r*(i+1)):null
  const piede=(e,r,q=0)=>terra(G,c+e*(w+.12+r+q),o0+run+.02,r)
  const sopra=(e,r,q=0)=>P?at(F,Math.max(P.u0+.3,Math.min(P.u1-.3,uc+e*(w+.2+r+q))),P.dep-.42,floor):V?null:terra(F,dc+e*(.85+r+q),.45,.1)
  if(gusto===1){
    const n=2+Math.floor(H(214)*3)
    let i=0;for(const p of [piede(e,.2),gradino(H(215)<.5?0:1,e,.13),gradino(2,e,.12),sopra(e,.15),sopra(-e,.17)]){if(i>=n)break;if(p){Z(p,[.2,.14,.12,.15,.17][i]*(.85+.3*H(216+i)),i,V&&i&&i<3?{h:1.35}:{});i++}}
    if(H(222)<.35){const p=piede(-e,.2)||sopra(-e,.2);if(p)vaso(X,p[0],p[1],p[2],.2+.05*H(223),s)}
  }else if(gusto===2){
    const col=H(224),a=sopra(-1,.22),b=sopra(1,.22),q=a&&b?[a,b]:[piede(-1,.24),piede(1,.24)];q.forEach((p,i)=>p&&vaso(X,p[0],p[1],p[2],.24+.04*H(225),s+i,{col,pot:Math.floor(H(226)*3)}))
    const z=piede(e,.18,q[0]===a?0:.5);Z(z,.17+.05*H(227),3,{rare:.7});if(H(228)<.5)Z(gradino(0,e,.1),.1,4,{rare:.7})
  }else if(gusto===3){
    // shocks at the posts that flank the steps, or either side of the door
    // (a bungalow's posts stand on broad stone piers: there it leans outside)
    const post=(e)=>{if(!P)return terra(F,dc+e*(1.12+.1*H(229)),.42,.1);if(R.kind==='bungalow')return V?terra(V.F,c+e*(w+.42),o0+.2,.05):null;if(R.own&&V&&V.F!==F)return at(V.F,c+e*(w+.1),o0-.14,V.top)
      const n=Math.max(2,Math.round((P.u1-P.u0)/2.3)+1);let b=null;for(let i=0;i<n;i++){const u=P.u0+.1+(P.u1-P.u0-.2)*i/(n-1);if((u-P.c)*e>.7&&(b==null||Math.abs(u-P.c)<Math.abs(b-P.c)))b=u}return b==null?null:at(F,b,P.dep-.13,floor)}
    const fi=H(230)<.45?scegli([[.45,.35,.2],[.58,.17,.02],[.3,.03,.03]],H(231)):null
    for(const e of [-1,1]){const p=post(e);if(p)mais(X,p[0],p[1],p[2],{seed:s+e,h:P?1.95+.25*H(232):1.85+.2*H(232),r:P?1:.9,fiocco:fi,F})}
    const g=terra(G,c+e*(w+.85),o0+run+.12,.5)
    if(g){const y=balla(X,G,c+e*(w+.85),o0+run+.12,g[1],s,(H(233)-.5)*.5),t=(u,q)=>at(G,c+e*(w+.85)+u,o0+run+.12+q,y)
      Z(t(-.2,0),.17,1);Z(t(.16,.03),.12,2,{rare:.6});if(H(234)<.6){const p=t(.36,-.05);Z(p,.075,5,{rare:.8})}
      for(const [u,q,r,i] of [[-.38,.42,.21,6],[.06,.46,.14,7],[.42,.38,.17,8]])if(H(235+i)<.75)Z(terra(G,c+e*(w+.85)+u,o0+run+.12+q,.1),r,i)}
    const p=piede(-e,.26)||sopra(-e,.26);if(p)vaso(X,p[0],p[1],p[2],.27,s+5)
    if(!g){Z(gradino(0,e,.14),.14,1);Z(gradino(1,e,.12),.12,2);Z(sopra(e,.2),.18,3)}
  }else if(gusto===4){
    // jack-o'-lanterns down the steps, faces to the street
    const yaw=verso(G);let n=0;for(let i=0;i<4;i++){const q=e*(i&1?-1:1),p=gradino(i,q,.15);if(p&&H(240+i)<.85)Z(p,.15,i,{face:Math.floor(H(244+i)*3),yaw:yaw+(H(248+i)-.5)*.7,rare:0,h:1.55,povera:0}),n++}
    for(const q of [-1,1]){const p=piede(q,.2)||(!n&&sopra(q,.18));if(p)Z(p,.2,8+q,{face:Math.floor(H(252+q)*3),yaw:yaw-q*.25,rare:0,h:1.5})}
    if(P&&P.u1-P.u0>3){const a=Math.atan2(F.nz,F.nx),m=Math.min(4,Math.floor((P.u1-P.u0)/1.5));for(let i=0;i<m;i++){const u=P.u0+(P.u1-P.u0)*(i+.5)/m;if(Math.abs(u-dc)<.55)continue;const y=floor+2.35-.2*H(256+i),p=at(F,u,P.dep-.45,y);fantasma(X,p[0],y,p[2],.85+.2*H(260+i),a+(H(264+i)-.5),s+i);stelo(X,[p,[p[0],floor+2.6,p[2]]],[.003,.003],3,sty(C.DARK,[.03,.03,.03]))}
      if(H(268)<.6)lucine(X,F,P.u0+.1,P.u1-.1,P.dep+.02,floor+2.58)}
    else for(let i=0;i<3;i++){const a=TAU*i/3+H(269)*6,p=terra(F,dc-e*(3.2+.6*Math.cos(a)),Math.min(dn*.4,4.2)+.6*Math.sin(a),.6);if(p)fantasma(X,p[0],p[1]+1.3,p[2],1.45,a+Math.PI/2,s+i)}
    if(dn>9)for(let i=0;i<4;i++){const u=dc+e*(2.4+1.15*i+.5*H(272+i)),p=terra(F,u,Math.max((P?P.dep:0)+1.9,dn*.32)+1.1*H(276+i),.5);if(p)lapide(X,F,u,Math.max((P?P.dep:0)+1.9,dn*.32)+1.1*H(276+i),p[1],.42+.1*H(280+i),.62+.3*H(284+i),s+i)}
  }else if(gusto===5){
    const u=dc+e*(3+2*H(288)),q=Math.min(dn-7,(P?P.dep:0)+2.6+2*H(289)),p=terra(F,u,q,1)
    if(p){spaventapasseri(X,F,u,q,p[1],s);const g=terra(F,u+e*.95,q+.15,.5);if(g){const y=balla(X,F,u+e*.95,q+.15,g[1],s,(H(290)-.5)*.6);Z(at(F,u+e*.9,q+.12,y),.18,1)}
      for(const [a,b,r,i] of [[-.55,.35,.2,2],[-.25,.5,.13,3],[.35,.55,.24,4]])if(H(291+i)<.8)Z(terra(F,u+e*a,q+b,.1),r,i)}
    Z(piede(e,.16),.16,6);if(H(296)<.5)Z(gradino(0,e,.12),.12,7)
  }
  // a wreath hangs on more doors than there are pumpkins below them
  if(H(300)<[.1,.25,.75,.8,.15,.3][gusto])ghirlanda(X,F,(door.u0+door.u1)/2,.07,floor+1.55,.2+.05*H(301),s)
  // leaves in paper sacks at the kerb, where a village truck comes for them
  if(region!=='adirondack'&&st.route&&!town&&H(302)<.17&&dn>9){
    const u=R.hu*2*(.1+.8*H(303));let q=null,w=0;for(let v=dn-3;v>dn-9;v-=.25){const p=at(F,u,v,0);if(!k.paved?.(p[0],p[2],1.5)){q=p;w=v;break}}
    if(q&&k.paved?.(q[0],q[2],2.4))for(let i=0;i<2+Math.floor(H(304)*4);i++){const p=at(F,u+.5*i,w-.12*(i&1),0),y=k.groundAt(p[0],p[2]);if(y!=null&&!k.paved?.(p[0],p[2],1.45))sacco(X,F,u+.5*i,w-.12*(i&1),y,s+i)}
  }
}

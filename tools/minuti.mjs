// The small things of a working vehicle, for tools/carrozze-1.mjs and carrozze-3.mjs:
// what the eye looks for at three metres and a clean model leaves out. Rivets and
// bolts with the shadow they throw on their sheet, hinges, latches, rubber round a
// pane, wipers with a blade, hoses with their fittings, chains, leaf springs, tanks
// in straps, lamps in rubber rings, reflecting tape, weld beads, sheet that is not
// quite flat. At the end: shadows by true rays, and the two masks (age, dirt) that
// src/vernice.js reads from the high bytes of finish and occlusion.
// Units metres, y up, -z ahead, x right.
import {grana,lerp,passo,piu,meno,cr,sc,un,angolo,rett,tondo,piano,lastra,cordone,blocco,tornio,asta,tubo,scritta,specchia,telaio,segno,faccia,LETTERE} from './pressa.mjs'
const {abs,sqrt,sin,cos,min,max,PI,hypot,ceil,round,floor,exp,pow}=Math
const SU=[0,1,0],DX=[1,0,0],DIETRO=[0,0,1]
export const fine=()=>grana.k>.8 // (the light packet of the traffic leaves the smallest things out)
// Axes of a thing that sits on a sheet: [along, up, out], for blocco's R. da: a point in them.
export const assi=(n,su=SU)=>{const f=un(n),a=abs(sc(f,un(su)))>.995?DIETRO:su,u=un(piu(a,f,-sc(a,f)));return [cr(u,f),u,f]}
export const da=(p,R,a,b=0,c=0)=>piu(piu(piu(p,R[0],a),R[1],b),R[2],c)
export const caso=s=>{let q=(s*7919+13)%2147483647;for(let i=0;i<3;i++)q=q*16807%2147483647;return ()=>(q=q*16807%2147483647)/2147483647}
// Section of a bar for tubo(): eight points, each corner shaded round though it is only cut off. lastra's outlines take five steps a corner, too many for a wiper arm.
export const sez=(x0,y0,x1,y1,r)=>[[x1-r,y0,0,-1],[x1,y0+r,1,0],[x1,y1-r,1,0],[x1-r,y1,0,1],[x0+r,y1,0,1],[x0,y1-r,-1,0],[x0,y0+r,-1,0],[x0+r,y0,0,-1]].map(([a,b,c,d])=>({p:[a,b],n:[c,d]}))
// A flat dark slot or patch, two triangles.
export function fessura(m,p,R,w,h,mat=19){const i=m.vert(da(p,R,-w,-h),R[2],mat);m.vert(da(p,R,w,-h),R[2],mat);m.vert(da(p,R,w,h),R[2],mat);m.vert(da(p,R,-w,h),R[2],mat);faccia(m,i,i+1,i+2,i+3)}
// Even steps from a to b, both ends with it.
export const fila=(a,b,d,f)=>{const n=max(1,round(hypot(...meno(b,a))/d));for(let i=0;i<=n;i++)f(piu(a,meno(b,a),i/n),i,n)}

// ---------------------------------------------------------------- shadow on the sheet
// alone: the soft dark that a thing leaves on the sheet it sits on. The corners of a large panel stand too far apart to carry it,
// so a strip in the sheet's own finish lies round the outline of the thing, half a millimetre up, dark inside and open outside.
// (occ 256 and more: a corner of such a strip. The rays of buiare() pass through it, its own value is multiplied in at the end.)
export function alone(m,S,ring,{w=.012,buio=125,f=0,su=.0005,fuori,dentro=.002,passi=2}={}){
  if(!fine())return
  const sg=segno(S,ring[0].p[0],ring[0].p[1],fuori),n=ring.length,g=passi>1?[[-dentro,buio],[w*.35,lerp(buio,255,.62)],[w,255]]:[[-dentro,buio],[w,255]]
  const R=g.map(([d,o],j)=>ring.map(c=>{const q=telaio(S,c.p[0]+c.n[0]*d,c.p[1]+c.n[1]*d,sg),i=m.vert(piu(q.p,q.n,j===g.length-1?su*.2:su),q.n,f);m.occ[i]=256+round(o);return i}))
  for(let k=1;k<g.length;k++)for(let i=0;i<n;i++)faccia(m,R[k-1][i],R[k-1][(i+1)%n],R[k][(i+1)%n],R[k][i])
}
export const alonePunto=(m,p,n,r,o)=>{if(!fine())return;const R=assi(n);alone(m,piano(p,R[0],R[1]),tondo(0,0,r,r>.012?10:7),{w:r*.9,fuori:n,passi:1,buio:140,...o})}

// ---------------------------------------------------------------- fastenings
export function rivetto(m,p,n,r=.006,{f=0,mat=f,h=r*.5,ombra=true,seg=8}={}){
  if(!fine())return
  if(ombra)alonePunto(m,p,n,r,{f});tornio(m,p,n,[{p:[[r,0],[r*.74,h*.66],[0,h]],m:mat}],{seg})
}
// Hexagon head on its washer. f: finish of the sheet below, for its shadow.
export function bullone(m,p,dir,d=.016,{h=d*.6,mat=36,f=null,rond=true,gira:g=0}={}){
  const X=un(dir),R=assi(X),r=d/2/cos(PI/6),b=rond?d*.13:0
  if(f!=null)alonePunto(m,p,X,rond?d*.95:r,{f,w:d*.75})
  if(rond&&fine())tornio(m,p,X,[{p:[[d*.95,0],[d*.88,b],[d*.45,b*1.05]],m:mat}],{seg:d>.02?11:8})
  const c=k=>{const q=PI/3*k+g;return [0,1,2].map(j=>R[0][j]*cos(q)+R[1][j]*sin(q))},o=m.vert(piu(p,X,h),X,mat),giusto=(a,b,e)=>{const P=i=>[0,1,2].map(q=>m.pos[i*3+q]);sc(cr(meno(P(b),P(a)),meno(P(e),P(a))),X)>0?m.idx.push(a,b,e):m.idx.push(a,e,b)}
  if(d<.0195||!fine()){ // small: six walls and a lid
    const l=Array.from({length:6},(_,k)=>m.vert(piu(piu(p,c(k),r*.97),X,h),un(piu(X,c(k),.25)),mat));for(let k=0;k<6;k++){const a=c(k),e=c(k+1),n=un(piu(a,e)),i=m.vert(piu(piu(p,a,r),X,b),n,mat);m.vert(piu(piu(p,e,r),X,b),n,mat);m.vert(piu(piu(p,e,r*.97),X,h),n,mat);m.vert(piu(piu(p,a,r*.97),X,h),n,mat);faccia(m,i,i+1,i+2,i+3);giusto(o,l[k],l[(k+1)%6])}
    return
  }
  const l=Array.from({length:6},(_,k)=>m.vert(piu(piu(p,c(k),r*.84),X,h),un(piu(X,c(k),.2)),mat))
  for(let k=0;k<6;k++){
    const a=c(k),e=c(k+1),n=un(piu(a,e)),i=m.vert(piu(piu(p,a,r),X,b),n,mat);m.vert(piu(piu(p,e,r),X,b),n,mat);m.vert(piu(piu(p,e,r),X,h*.84),n,mat);m.vert(piu(piu(p,a,r),X,h*.84),n,mat);faccia(m,i,i+1,i+2,i+3)
    const sp=un(piu(n,X,.9)),j=m.vert(piu(piu(p,a,r),X,h*.84),sp,mat);m.vert(piu(piu(p,e,r),X,h*.84),sp,mat);m.vert(piu(piu(p,e,r*.84),X,h),un(piu(sp,X)),mat);m.vert(piu(piu(p,a,r*.84),X,h),un(piu(sp,X)),mat);faccia(m,j,j+1,j+2,j+3);giusto(o,l[k],l[(k+1)%6])
  }
}
// Round head with a slot, for lamps and trim.
export function vite(m,p,n,r=.0045,{mat=36,f=null,q=0}={}){
  if(!fine())return
  if(f!=null)alonePunto(m,p,n,r,{f});tornio(m,p,n,[{p:[[r,0],[r*.8,r*.42],[0,r*.55]],m:mat}],{seg:8});const R=assi(n),a=[cos(q),sin(q)],l=piu(R[0].map(v=>v*a[0]),R[1],a[1]);blocco(m,piu(p,R[2],r*.5),[r*.74,r*.13,r*.12],.0001,19,{R:[l,cr(R[2],l),R[2]],n:1,facce:'Z'})
}
// Hinge: two leaves on the sheet, a barrel in pieces with the pin through it.
export function cerniera(m,p,n,{asse=SU,h=.09,ala=.038,r=.0085,sp=.004,mat=34,nodi=3,viti=2,f=0,lati=[1,-1],dv=.0085}={}){
  const R=assi(n,asse)
  for(const s of lati){
    blocco(m,da(p,R,s*(r*.5+ala/2),0,sp*.5),[ala/2,h/2,sp*.5+.0006],.0016,mat,{R,n:1})
    const a=s*r*.4,b=s*(r*.5+ala);alone(m,piano(p,R[0],R[1]),rett(min(a,b),-h/2,max(a,b),h/2,.003),{w:.012,f,fuori:n})
    if(fine())for(let k=0;k<viti;k++)bullone(m,da(p,R,s*(r*.5+ala*.58),viti>1?lerp(-h*.31,h*.31,k/(viti-1)):0,sp),n,dv,{mat:mat===0?0:36,rond:false,gira:k})
  }
  const l=h/nodi,pz=fine()?nodi:1;for(let k=0;k<pz;k++)asta(m,da(p,R,0,-h/2+(fine()?k*l+.0007:0),r*.8),da(p,R,0,-h/2+(fine()?(k+1)*l-.0007:h),r*.8),r,mat,{seg:10})
  if(fine())asta(m,da(p,R,0,-h/2-.0035,r*.8),da(p,R,0,h/2+.0035,r*.8),r*.55,mat,{seg:8})
}
// Paddle latch: a frame let into the sheet, a dark pan, the paddle hinged at one side with room for the fingers, its lock.
export function paletta(m,p,n,{su=SU,w=.13,h=.055,mat=5,conca=2,f=0,chiave=1,buca=false,R=assi(n,su)}={}){
  const S=piano(da(p,R,0,0,.003),R[0],R[1]),g=rett(-w/2,-h/2,w/2,h/2,h*.2),b=.011
  lastra(m,S,rett(-w/2-b,-h/2-b,w/2+b,h/2+b,h*.2+b*.7),{holes:[g],fuori:n,r:.0022,giu:.016,m:mat,mb:mat,mf:mat,k:2,maglia:.3})
  lastra(m,piano(da(p,R,0,0,buca?-.0125:.0009),R[0],R[1]),rett(-w/2-.002,-h/2-.002,w/2+.002,h/2+.002,h*.2),{fuori:n,r:0,giu:0,m:conca,maglia:.3})
  const q=.11;blocco(m,da(p,R,-w*.05,0,.0005),[w*.41,h/2-.0045,.0032],.0026,mat,{R:[un(piu(R[0],R[2],q)),R[1],un(piu(R[2],R[0],-q))],n:2})
  if(fine())asta(m,da(p,R,-w*.455,-h/2+.003,-.003),da(p,R,-w*.455,h/2-.003,-.003),.0032,mat,{seg:8})
  alone(m,piano(p,R[0],R[1]),rett(-w/2-b,-h/2-b,w/2+b,h/2+b,h*.2+b*.7),{w:.014,f,fuori:n})
  if(chiave&&fine())serratura(m,da(p,R,chiave*(w/2+b+.022),0,0),n,{mat,f})
}
export function serratura(m,p,n,{r=.0095,mat=5,f=0}={}){
  tornio(m,p,n,[{p:[[r*1.25,0],[r*1.2,.0022],[r*.98,.0032]],m:mat},{p:[[r*.98,.0028],[r*.9,.0036],[0,.0036]],m:mat}],{seg:16});alonePunto(m,p,n,r*1.25,{f});const R=assi(n);blocco(m,da(p,R,0,0,.0037),[.0009,r*.5,.0004],.0001,19,{R,n:1,facce:'Z'})
}
// Rubber that holds a pane in the sheet: two lips with a groove between them, on wish with the bright strip that is pressed into it.
const LABBRO=[[-.0125,-.0015],[-.0116,.0034],[-.0088,.0058],[-.0048,.0054],[-.0024,.0036],[.0006,.0034],[.0028,.0052],[.0064,.0064],[.0098,.0044],[.0122,.0002]]
export function guarnizione(m,S,ring,{fuori,k=1,mat=40,filo=null}={}){
  cordone(m,S,ring,(fine()?LABBRO:LABBRO.filter((_,i)=>i%3===0)).map(([a,b])=>[a*k,b*k]),mat,{fuori})
  if(filo!=null&&fine())cordone(m,S,ring,[[-.0028,.0034],[-.0018,.0058],[-.0002,.0064],[.0014,.0058],[.0024,.0034]].map(([a,b])=>[a*k,b*k]),filo,{fuori})
}
// Wiper on the pane S: pivot with its cap, arm with the spring cover, hook, yokes, the blade with its rubber. lama: both ends of the blade, u,v on S.
export function tergi(m,S,{perno:[u,v],lama:[[a,b],[c,d]],fuori,mat=51,k=1}){
  const sg=segno(S,u,v,fuori),P=(q,h)=>{const t=telaio(S,q[0],q[1],sg);return piu(t.p,t.n,h*k)},n0=telaio(S,u,v,sg).n,M=[(a+c)/2,(b+d)/2],e=[M[0]-u,M[1]-v],at=(t,h)=>P([u+e[0]*t,v+e[1]*t],h),B=t=>[lerp(a,c,t),lerp(b,d,t)],o={su:n0}
  tornio(m,P([u,v],-.012),n0,[{p:[[.0165*k,0],[.0165*k,.020*k],[.0135*k,.0245*k],[.007*k,.026*k],[0,.0262*k]],m:mat}],{seg:16})
  tubo(m,[at(0,.0135),at(.10,.021),at(.26,.028),at(.42,.030)],0,mat,{...o,R:.06,prof:sez(-.0082*k,-.004*k,.0082*k,.005*k,.003*k)})
  tubo(m,[at(.40,.0305),at(.72,.0315),at(.94,.0285),at(1,.024)],0,mat,{...o,R:.08,prof:sez(-.0042*k,-.0016*k,.0042*k,.0016*k,.0012*k)})
  if(fine()){
    tubo(m,[at(.93,.0285),at(1.0,.0245),at(1.0,.0175)],0,mat,{...o,R:.003,prof:sez(-.006*k,-.0022*k,.006*k,.0022*k,.001*k)})
    tubo(m,[P(B(.24),.0125),P(B(.36),.0180),P(B(.5),.0195),P(B(.64),.0180),P(B(.76),.0125)],0,mat,{...o,R:.1,prof:sez(-.0036*k,-.0012*k,.0036*k,.0016*k,.0008*k)})
    for(const t of [.03,.59])tubo(m,[P(B(t),.0088),P(B(t+.10),.0122),P(B(t+.19),.0130),P(B(t+.28),.0122),P(B(t+.38),.0088)],0,mat,{...o,R:.08,prof:sez(-.003*k,-.001*k,.003*k,.0012*k,.0006*k)})
  }
  const L=hypot(...meno(P(B(1),0),P(B(0),0))),N=max(2,ceil(L/.06)),T=Array.from({length:N+1},(_,i)=>i/N)
  tubo(m,T.map(t=>P(B(t),.0084)),0,mat,{...o,R:0,prof:sez(-.0029*k,-.0008*k,.0029*k,.0009*k,.0004*k)})
  tubo(m,T.map(t=>P(B(t),.0036)),0,40,{...o,R:0,prof:[[-.0027,.0044],[-.0015,.0008],[-.0006,-.0032],[.0006,-.0032],[.0015,.0008],[.0027,.0044]].map(p=>[p[0]*k,p[1]*k])})
}

// ---------------------------------------------------------------- hoses, chains
export function tubazione(m,pts,r,{mat=40,R=.07,capi=36,seg=8,dado=true}={}){
  tubo(m,pts,r,mat,{seg,R});if(!fine()||capi==null)return
  const n=pts.length;for(const [a,b] of [[pts[0],pts[1]],[pts[n-1],pts[n-2]]]){const d=un(meno(b,a));tornio(m,piu(a,d,-.002),d,[{p:[[r*.7,0],[r*1.34,.001],[r*1.34,.021],[r*1.2,.0255],[r*1.02,.0265]],m:capi}],{seg:seg+2});if(dado)bullone(m,piu(a,d,-.013),d,r*2.6,{h:.0125,mat:capi,rond:false})}
}
export function fascetta(m,p,dir,r,{mat=47,su=SU}={}){
  if(!fine())return
  const X=un(dir);tornio(m,p,X,[{p:[[r,-.0062],[r+.0014,-.0058],[r+.0014,.0058],[r,.0062]],m:mat}],{seg:14});const R=assi(X,su);blocco(m,da(p,R,0,r+.004,0),[.009,.0045,.0055],.0016,mat,{R,n:1});bullone(m,da(p,R,.009,r+.004,0),R[0],.0075,{h:.005,mat,rond:false})
}
// Link by link along the line pts.
export function catena(m,pts,{filo=.0042,passo:p=.030,mat=42,seg=5}={}){
  const l=[0];for(let i=1;i<pts.length;i++)l.push(l[i-1]+hypot(...meno(pts[i],pts[i-1])));const T=l.at(-1),n=max(1,round(T/p)),at=s=>{let i=1;while(i<l.length-1&&l[i]<s)i++;const d=meno(pts[i],pts[i-1]);return [piu(pts[i-1],d,(s-l[i-1])/(l[i]-l[i-1]||1)),un(d)]}
  const b=filo*1.75,c=p*.5+filo*1.05-b,N=fine()?10:6
  for(let k=0;k<n;k++){const [o,X]=at((k+.5)*T/n),R=assi(X,abs(X[1])>.9?DIETRO:SU),e=k%2?R[0]:R[1];tubo(m,Array.from({length:N},(_,i)=>{const q=2*PI*(i+.5)/N;return piu(piu(o,X,(cos(q)>0?c:-c)+b*cos(q)),e,b*sin(q))}),filo,mat,{closed:true,seg,su:R[k%2]})}
}
// A line that hangs between two points.
export const pende=(a,b,f=.05,n=8)=>Array.from({length:n+1},(_,i)=>{const t=i/n,p=piu(a,meno(b,a),t);p[1]-=4*f*t*(1-t);return p})
// Leaf spring over the axle: leaves, clips, U bolts with their plates, eyes in hangers under the frame.
export function balestra(m,{x,z,y,L=.66,h=.09,n=6,w=.035,t=.0085,asse,ra=.05,mat=34,telaioY=null,corta=.115}){
  const at=(s,k)=>y+h*s*s-k*t,N=fine()?6:4
  for(let k=0;k<n;k++){const q=k<2?1:1-(k-1)*corta;tubo(m,Array.from({length:N+1},(_,i)=>{const s=(2*i/N-1)*q;return [x,at(s,k),z+s*L]}),0,mat,{su:SU,R:0,prof:sez(-w,-t/2+.0005,w,t/2-.0005,.0022)})}
  for(const s of [-1,1]){
    const o=[x,at(1,0)+.017,z+s*L];asta(m,[x-w,o[1],o[2]],[x+w,o[1],o[2]],.0215,mat,{seg:16})
    if(telaioY!=null){for(const d of [-1,1])blocco(m,[x+d*(w+.007),(o[1]+telaioY)/2-.012,o[2]],[.005,(telaioY-o[1])/2+.034,.030],.009,mat,{n:1});bullone(m,[x+w+.012,o[1],o[2]],DX,.026,{mat,h:.014})}
    if(fine()){const q=.52,k=n-2;blocco(m,[x,at(q*s,k/2),z+s*L*q],[w+.004,t*n*.42,.012],.003,mat,{n:1})}
    // U bolts round axle and leaves
    const zz=z+s*.058,g=asse-ra-.030,su=y+t*.5+.022;tubo(m,[[x-w-.013,g,zz],[x-w-.013,su,zz],[x+w+.013,su,zz],[x+w+.013,g,zz]],.0085,mat,{seg:8,R:.022})
    if(fine())for(const d of [-1,1])bullone(m,[x+d*(w+.013),asse-ra-.008,zz],[0,-1,0],.026,{mat,h:.017})
  }
  blocco(m,[x,y+t*.5+.007,z],[w+.004,.007,.085],.004,mat);blocco(m,[x,asse-ra+.001,z],[w+.026,.008,.085],.005,mat)
}
// Spring brake chamber: two pots held together by a clamp ring.
export function cilindroFreno(m,p,dir,{r=.080,mat=43}={}){
  const X=un(dir);tornio(m,p,X,[{p:[[0,-.004],[r*.55,-.002],[r*.86,.010],[r,.034],[r,.062]],m:mat},{p:[[r*1.10,.060],[r*1.13,.066],[r*1.13,.080],[r*1.10,.086]],m:36},{p:[[r,.084],[r,.120],[r*.90,.142],[r*.55,.156],[0,.158]],m:mat}],{seg:24});const R=assi(X)
  for(const s of [-1,1]){blocco(m,da(p,R,s*(r*1.13+.010),0,.073),[.013,.007,.010],.003,36,{R,n:1});if(fine())bullone(m,da(p,R,s*(r*1.13+.012),.007,.073),R[1],.013,{mat:36,rond:false})}
}
// Tank lying along z in its straps: heads with a rolled seam, straps on rubber, tension bolts, the cap on its chain. lato: side it looks out to.
export function serbatoio(m,[x,y],z0,z1,r,{mat=32,fasce=[],tappo=null,lato=1,seg=56}={}){
  const l=z1-z0,testa=[[0,-.006],[r*.5,-.005],[r*.82,.001],[r*.93,.010],[r*.966,.019]],orlo=[[r*.966,.016],[r*.980,.003],[r*.996,.001],[r*1.008,.006],[r*1.009,.016],[r*1.0005,.023]],gir=a=>a.map(([q,h])=>[q,l-h]).reverse()
  tornio(m,[x,y,z0],DIETRO,[{p:testa,m:mat},{p:orlo,m:mat},{p:[[r,.022],[r,l*.33],[r,l*.67],[r,l-.022]],m:mat},{p:gir(orlo),m:mat},{p:gir(testa),m:mat}],{seg})
  for(const z of fasce){
    if(fine())tornio(m,[x,y,z],DIETRO,[{p:[[r+.0002,-.031],[r+.0026,-.029],[r+.0026,.029],[r+.0002,.031]],m:40}],{seg})
    tornio(m,[x,y,z],DIETRO,[{p:[[r+.002,-.022],[r+.0056,-.0212],[r+.0056,.0212],[r+.002,.022]],m:47}],{seg})
    const q=.62,c=[x+lato*(r+.014)*sin(q),y+(r+.014)*cos(q),z],R=[[lato*sin(q),cos(q),0],[-lato*cos(q),sin(q),0],DIETRO].map(un);for(const s of [-1,1])blocco(m,da(c,R,.004,s*.024,0),[.016,.004,.021],.002,47,{R:[R[0],R[1],cr(R[0],R[1])],n:1})
    if(fine()){asta(m,da(c,R,.008,-.040,0),da(c,R,.008,.044,0),.0055,36,{seg:8});bullone(m,da(c,R,.008,.028,0),R[1],.017,{h:.011});bullone(m,da(c,R,.008,-.028,0),R[1].map(v=>-v),.017,{h:.011})}
  }
  if(tappo!=null){
    const q=.34,n=[lato*sin(q),cos(q),0],p=[x+lato*r*sin(q),y+r*cos(q),tappo];tornio(m,piu(p,n,-.012),n,[{p:[[.052,0],[.052,.026],[.050,.030]],m:mat},{p:[[.060,.026],[.061,.030],[.061,.050],[.057,.057],[.046,.060],[.030,.058],[0,.058]],m:4}],{seg:28,forma:(a,h)=>h>.026&&h<.056?1+.012*sin(a*14):1})
    if(fine()){alonePunto(m,p,n,.052,{f:mat,w:.03});catena(m,pende(da(p,assi(n),.03,0,.050),[x+lato*(r+.004)*sin(q+.55),y+(r+.004)*cos(q+.55),tappo+.10],.028,8),{filo:.0018,passo:.012,mat:47,seg:4})}
  }
}

// ---------------------------------------------------------------- lamps, tape, signs
// Round lamp pushed into a rubber ring: the lens stands a little below the lip.
export function fanale(m,p,n,r,{lente=9,anello=40,f=null,viti=0}={}){
  const X=un(n);if(f!=null)alonePunto(m,p,X,r*1.24,{f,w:.012});tornio(m,p,X,[{p:[[r*1.24,-.002],[r*1.24,.006],[r*1.19,.0098],[r*1.10,.0104],[r*1.035,.0072],[r*1.01,.001]],m:anello},{p:[[r*1.015,.0024],[r*.99,.0070],[r*.93,.0092],[r*.62,.0112],[0,.0122]],m:lente}],{seg:fine()?36:18})
  const R=assi(X);for(let k=0;k<viti;k++){const q=2*PI*(k+.5)/viti;vite(m,da(p,R,r*1.14*cos(q),r*1.14*sin(q),.0095),X,.004,{q:k})}
}
// Side marker: a foot with two screws, a moulded lens over it.
export function lucciola(m,p,n,{su=SU,w=.062,h=.024,sp=.016,lente=13,base=2,f=0,viti=true}={}){
  const R=assi(n,su),S=piano(p,R[0],R[1]),b=viti?.016:.004;blocco(m,da(p,R,0,0,.0025),[w/2+b,h/2+.003,.0035],.0025,base,{R,n:1});if(f!=null)alone(m,S,rett(-w/2-b,-h/2-.003,w/2+b,h/2+.003,.0025),{w:.010,f,fuori:n})
  const D=(u,v)=>da(p,R,u,v,.0055+sp*(1-.30*pow(abs(2*u/w),4)-.35*pow(abs(2*v/h),2.4)));lastra(m,D,rett(-w/2,-h/2,w/2,h/2,h*.28),{fuori:n,r:.003,giu:.012,m:lente,mb:lente,mf:lente,k:2,maglia:[.012,.007]})
  if(viti)for(const s of [-1,1])vite(m,da(p,R,s*(w/2+b*.52),0,.006),n,.0038,{q:s})
}
// Reflecting tape along u: red and white lengths, a film with an edge.
export function nastro(m,S,u0,u1,v,{h=.05,A=[29,.28],B=[37,.18],fuori,maglia=.10,largoV=false}={}){
  const P=(a,b)=>largoV?S(b,a):S(a,b),T=(a,b)=>P(a,b),sg=segno(T,(u0+u1)/2,v,fuori);let u=u0,k=0
  while(u<u1-.004){const [mat,l]=k%2?B:A,e=min(u1,u+l)-(u+l<u1?.0012:0),n=max(1,ceil((e-u)/(maglia/min(1,grana.k)))),righe=(fine()?[[-h/2,.0001,130],[-h/2+.0011,.0005,255],[h/2-.0011,.0005,255],[h/2,.0001,130]]:[[-h/2,.0009,255],[h/2,.0009,255]]).map(([d,su,o])=>Array.from({length:n+1},(_,i)=>{const q=telaio(T,lerp(u,e,i/n),v+d,sg),j=m.vert(piu(q.p,q.n,su),q.n,mat);m.occ[j]=o<255?256+o:255;return j}))
    for(let j=1;j<righe.length;j++)for(let i=0;i<n;i++)faccia(m,righe[j-1][i],righe[j-1][i+1],righe[j][i+1],righe[j][i]);u=e+.0012;k++}
}
// Small plate with print: too small to read from the road, but there. righe: lines of words; titolo: a bar in that finish on top.
export function targhetta(m,p,n,w,h,{su=SU,fondo=37,mat=2,righe=4,titolo=null,seme=3,bordo=true,f=0,viti=false}={}){
  if(!fine())return
  const R=assi(n,su),q=caso(seme),S=piano(p,R[0],R[1]),pezzo=(x0,y0,x1,y1,mm,c)=>{const i=m.vert(da(p,R,x0,y0,c),R[2],mm);m.vert(da(p,R,x1,y0,c),R[2],mm);m.vert(da(p,R,x1,y1,c),R[2],mm);m.vert(da(p,R,x0,y1,c),R[2],mm);m.idx.push(i,i+1,i+2,i,i+2,i+3)}
  if(bordo)lastra(m,S,rett(-w/2,-h/2,w/2,h/2,.004),{fuori:n,w:.0011,r:.0005,giu:.0011,m:fondo,mb:fondo,mf:fondo,k:1,maglia:.4});else pezzo(-w/2,-h/2,w/2,h/2,fondo,.0006)
  if(bordo)alone(m,S,rett(-w/2,-h/2,w/2,h/2,.004),{w:.005,f,fuori:n,passi:1})
  const e=w*.07,a0=h/2-e,al=titolo!=null?h*.24:0;if(al)pezzo(-w/2+e*.5,a0-al,w/2-e*.5,a0,titolo,.0015)
  const al2=(h-2*e-al*1.25)/righe;for(let k=0;k<righe;k++){let x=-w/2+e;const y=a0-al*1.25-k*al2,fin=w/2-e-(k===righe-1?w*.35*q():w*.06*q());while(x<fin-al2*.5){const l=min(fin-x,al2*(.8+2.6*q()));pezzo(x,y-al2*.66,x+l,y-al2*.08,mat,.0015);x+=l+al2*.42}}
  if(viti)for(const a of [-1,1])for(const b of [-1,1])vite(m,da(p,R,a*(w/2-.007),b*(h/2-.007),.001),n,.003,{q:a+b})
}

export const poligono=pts=>{const n=pts.length;let A=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];A+=a[0]*b[1]-b[0]*a[1]}const q=A<0?[...pts].reverse():pts;return q.map((p,i)=>{const a=q[(i+n-1)%n],b=q[(i+1)%n],l=hypot(b[0]-a[0],b[1]-a[1])||1;return {p:[p[0],p[1]],n:[(b[1]-a[1])/l,-(b[0]-a[0])/l]}})}
// ---------------------------------------------------------------- metal as it is
// Weld in the corner along pts. N: the way out of the corner. Never twice the same width.
export function saldatura(m,pts,N,r=.0045,mat=0,{passo:p=.024,seme=1}={}){
  if(!fine())return
  const R=caso(seme),n=un(N);for(let i=1;i<pts.length;i++){const a=pts[i-1],d=meno(pts[i],a),l=hypot(...d),X=un(d),B=un(cr(X,n)),k=max(1,round(l/p));let prima=null
    for(let j=0;j<=k;j++){const c=piu(piu(a,d,j/k),B,(R()-.5)*r*.35),q=r*(.78+.5*R()),t=(R()-.5)*.55,riga=[-1.45,-.52,.52,1.45].map(w=>{const o=piu(n.map(v=>v*cos(w)),B,sin(w));return m.vert(piu(c,o,q),piu(o,X,t),mat)});if(prima)for(let g=0;g<3;g++)faccia(m,prima[g],riga[g],riga[g+1],prima[g+1]);prima=riga}}
}
// How a sheet really stands: long shallow waves (a: height, l: length), dents [u,v,radius,depth]. onda puts them on a surface, with true normals.
export const onde=(a,l,seme=1)=>{const R=caso(seme),w=Array.from({length:4},()=>{const q=R()*2*PI,k=2*PI/(l*(.7+.9*R()));return [k*cos(q),k*sin(q),R()*6.3,.45+.55*R()]});return (u,v)=>{let s=0;for(const [x,y,f,g] of w)s+=g*sin(x*u+y*v+f);return a*s/1.7}}
export const bolli=l=>(u,v)=>{let s=0;for(const [a,b,r,d] of l){const q=((u-a)**2+(v-b)**2)/(r*r);if(q<7)s-=d*exp(-q)}return s}
export const onda=(S,f,fuori,[u0=0,v0=0]=[])=>{let sg=0;return (u,v)=>{sg||=segno(S,u0,v0,fuori);const q=telaio(S,u,v,sg);return piu(q.p,q.n,f(u,v))}}
// griglia: a net of squares over S at the lines us, vs. For ribs and swages: a free triangulation there runs over the folds and the light shows it.
export function griglia(m,S,us,vs,{fuori=SU,mat=0}={}){
  const sg=segno(S,us[us.length>>1],vs[vs.length>>1],fuori),R=us.map(u=>vs.map(v=>{const q=telaio(S,u,v,sg);return m.vert(q.p,q.n,mat)}))
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++)faccia(m,R[i-1][j-1],R[i][j-1],R[i][j],R[i-1][j])
}
// scrivo: letters that the thinning at the end leaves alone.
export const scrivo=(m,...a)=>{const f=m.count;scritta(m,...a);(m.fermi??=[]).push([f,m.count])}
// parola: letters as a film on a sheet that is curved. su(u,v) gives {p,n} there, u runs the way one reads, v up from the middle of the line; long strokes are bent to the
// sheet every `passo` metres. strati: [[finish, wider by (in heights), how far out]...], from the lowest: a dark edge, a shade [.., .., .., dx, dy], the leaf itself.
export function parola(m,su,testo,h,strati,{penna=.17,passoL=.2,largo=1,passo:p0=.032}={}){
  const w=[...testo].map(c=>(LETTERE[c]??LETTERE[' '])[0]*largo),tot=w.reduce((a,b)=>a+b,0)+testo.length*penna+(testo.length-1)*passoL,da0=m.count
  for(const [mat,piuL,o,dx=0,dy=0] of strati){let x=-tot/2+penna/2;const e=(penna+piuL)/2
    ;[...testo].forEach((c,i)=>{for(const t of (LETTERE[c]??[]).slice(1)){
      const q=[[t[0][0],t[0][1]]];for(let k=1;k<t.length-1;k++){if(t[k][2])for(const a of angolo(t[k-1],t[k],t[k+1],t[k][2]))q.push(a.p);else q.push([t[k][0],t[k][1]])}q.push([t.at(-1)[0],t.at(-1)[1]])
      const g=q.map(([a,b])=>[a*largo,lerp(penna/2,1-penna/2,b)]),Q=[g[0]];for(let k=1;k<g.length;k++){const n=max(1,ceil(hypot(g[k][0]-g[k-1][0],g[k][1]-g[k-1][1])*h/p0));for(let j=1;j<=n;j++)Q.push([lerp(g[k-1][0],g[k][0],j/n),lerp(g[k-1][1],g[k][1],j/n)])}
      const n=Q.length,chiuso=hypot(Q[0][0]-Q[n-1][0],Q[0][1]-Q[n-1][1])<1e-6,R=[],dd=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
      const P=(a,b)=>{const f=su((a+dx)*h,(b-.5+dy)*h);return f&&m.vert(piu(f.p,f.n,o),f.n,mat)}
      for(let k=0;k<n;k++){const a=k?Q[k-1]:chiuso?Q[n-2]:null,b=k<n-1?Q[k+1]:chiuso?Q[1]:null,d1=a?dd(a,Q[k]):null,d2=b?dd(Q[k],b):null,A=d1??d2,B=d2??d1;let nx=-(A[1]+B[1]),ny=A[0]+B[0];const l=hypot(nx,ny)||1;nx/=l;ny/=l;let off=e/max(.45,nx*-A[1]+ny*A[0]),px=Q[k][0],py=Q[k][1]
        if(!chiuso&&(k===0||k===n-1)){const s=k?1:-1;if(abs(A[1])>.3&&(q[k?q.length-1:0][1]<.001||q[k?q.length-1:0][1]>.999)){const z=s*e/abs(A[1]);px+=A[0]*z;py+=A[1]*z;nx=-Math.sign(A[1]);ny=0;off=e/abs(A[1])}else{px+=s*A[0]*piuL/2;py+=s*A[1]*piuL/2}}
        R.push([P(x+px+nx*off,py+ny*off),P(x+px-nx*off,py-ny*off)])}
      for(let k=0;k<n-1;k++){const [a,b]=R[k],[d,f]=R[k+1];if([a,b,d,f].some(v=>v==null))continue;const X=i=>[0,1,2].map(j=>m.pos[i*3+j]),N=[0,1,2].map(j=>m.nor[a*3+j]);sc(cr(meno(X(b),X(a)),meno(X(f),X(a))),N)>0?m.idx.push(a,b,f,a,f,d):m.idx.push(a,f,b,a,d,f)}}
      x+=w[i]+penna+passoL})}
  ;(m.fermi??=[]).push([da0,m.count]);return tot*h
}
// Tread plate: raised lozenges on S, every second one turned.
export function mandorle(m,S,u0,u1,v0,v1,{p=.042,mat=33,fuori=SU,alto=.0022}={}){
  const nu=max(1,round((u1-u0)/p)),nv=max(1,round((v1-v0)/p)),sg=segno(S,(u0+u1)/2,(v0+v1)/2,fuori)
  for(let i=0;i<nu;i++)for(let k=0;k<nv;k++){
    const u=u0+(i+.5)*(u1-u0)/nu,v=v0+(k+.5)*(v1-v0)/nv,q=(i+k)%2?PI/4:-PI/4,c=cos(q),s=sin(q),t=telaio(S,u,v,sg),at=(a,b,h)=>piu(piu(piu(t.p,t.tu,a),t.tv,b),t.n,h),w=[[.0165,0],[0,.0055],[-.0165,0],[0,-.0055]].map(([a,b])=>m.vert(at(a*c-b*s,a*s+b*c,0),piu(piu(t.n,t.tu,a*18*c-b*70*s),t.tv,a*18*s+b*70*c),mat)),o=m.vert(at(0,0,alto),t.n,mat)
    for(let j=0;j<4;j++){const a=w[j],b=w[(j+1)%4],P=i=>[0,1,2].map(z=>m.pos[i*3+z]);sc(cr(meno(P(a),P(o)),meno(P(b),P(o))),t.n)>0?m.idx.push(o,a,b):m.idx.push(o,b,a)}
  }
}
// Whip aerial: a foot, a spring, a rod that leans back in the wind.
export function antenna(m,p,{l=1.1,n=SU,cade=.05,mat=51,molla=true}={}){
  tornio(m,p,n,[{p:[[.019,0],[.018,.012],[.011,.020],[.0085,.032]],m:mat}],{seg:14});const N=un(n);let b=piu(p,N,.03)
  if(molla&&fine()){const R=assi(N),g=9,k=g*7;tubo(m,Array.from({length:k+1},(_,i)=>{const q=2*PI*i/7;return da(p,R,.0062*cos(q),.0062*sin(q),.03+.055*i/k)}),.0021,47,{seg:4,R:0});b=piu(p,N,.085)}
  tubo(m,Array.from({length:7},(_,i)=>{const t=i/6;return piu(piu(b,N,t*l),DIETRO,cade*t*t)}),t=>lerp(.0024,.0012,t),mat,{seg:5,R:0});blocco(m,piu(piu(b,N,l),DIETRO,cade),[.0024,.0024,.0024],.002,mat,{n:1})
}

// ---------------------------------------------------------------- shadow by rays
// buiare: how much of the sky each corner sees, measured against the triangles themselves (occlusion() of coach.mjs asks boxes of four
// centimetres: a hinge or a gap was not there for it). Same scale as there with soft:true. altri: other meshes that stand in the way.
// A corner that lies under something (the sheet below a rib) would drag its dark far out over a large triangle: it takes the light of its neighbours.
const DIR=n=>Array.from({length:n},(_,i)=>{const r=sqrt((i+.5)/n),q=i*2.39996;return [r*cos(q),r*sin(q),sqrt(1-r*r)]})
// taglia [how far the light may be off, 0..1; shortest edge, m]: a large face between dark corners (a board in its pockets, the web of a frame) would be dark all over, and in
// winter the game lays snow into what is dark. So an edge is cut where the light in its middle is not what its ends say. parts and m.fermi are put right.
export function buiare(m,{altri=[],raggi=40,lungo=.9,suolo=true,cielo=true,vetro=new Set([1]),taglia=null,parts=null}={}){
  // (letters and painted lines, the runs in fermi, darken nothing: a corner of the sheet beside one would drag that shade out into a long ray)
  const Mm=[m,...altri],T=[];let n=0
  for(const g of Mm){const piatto=new Uint8Array(g.count);for(const [a,b] of g.fermi??[])piatto.fill(1,a,b);for(let t=0;t<g.idx.length;t+=3){const a=g.idx[t],b=g.idx[t+1],c=g.idx[t+2];if(piatto[a]||vetro.has(g.mat[a])||g.occ[a]>255||g.occ[b]>255||g.occ[c]>255)continue;T.push(g.pos[a*3],g.pos[a*3+1],g.pos[a*3+2],g.pos[b*3],g.pos[b*3+1],g.pos[b*3+2],g.pos[c*3],g.pos[c*3+1],g.pos[c*3+2]);n++}}
  const V=new Float64Array(T),C=new Float32Array(n*3),B=new Float32Array(n*6),ord=new Int32Array(n);T.length=0
  for(let t=0;t<n;t++){ord[t]=t;for(let j=0;j<3;j++){const a=V[t*9+j],b=V[t*9+3+j],c=V[t*9+6+j];B[t*6+j]=min(a,b,c);B[t*6+3+j]=max(a,b,c);C[t*3+j]=(a+b+c)/3}}
  // boxes in boxes
  const nb=[],figli=[];const nodo=(a,b)=>{const k=nb.length/6;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9,c0=[1e9,1e9,1e9],c1=[-1e9,-1e9,-1e9];for(let i=a;i<b;i++){const t=ord[i]*6;x0=min(x0,B[t]);y0=min(y0,B[t+1]);z0=min(z0,B[t+2]);x1=max(x1,B[t+3]);y1=max(y1,B[t+4]);z1=max(z1,B[t+5]);for(let j=0;j<3;j++){const v=C[ord[i]*3+j];if(v<c0[j])c0[j]=v;if(v>c1[j])c1[j]=v}}
    nb.push(x0,y0,z0,x1,y1,z1);figli.push(-1,-1,a,b);if(b-a<=4)return k
    let ax=0;for(let j=1;j<3;j++)if(c1[j]-c0[j]>c1[ax]-c0[ax])ax=j;const w=c1[ax]-c0[ax];if(w<1e-7)return k
    // cut where the two halves cost least
    const K=12,num=new Int32Array(K),bb=Array.from({length:K},()=>[1e9,1e9,1e9,-1e9,-1e9,-1e9]),bin=t=>min(K-1,floor((C[t*3+ax]-c0[ax])/w*K));for(let i=a;i<b;i++){const t=ord[i],q=bin(t),o=bb[q];num[q]++;for(let j=0;j<3;j++){if(B[t*6+j]<o[j])o[j]=B[t*6+j];if(B[t*6+3+j]>o[3+j])o[3+j]=B[t*6+3+j]}}
    const area=o=>{const x=o[3]-o[0],y=o[4]-o[1],z=o[5]-o[2];return x<0?0:x*y+y*z+z*x},su=[],giu=[];let o=[1e9,1e9,1e9,-1e9,-1e9,-1e9],s=0;for(let q=0;q<K;q++){for(let j=0;j<3;j++){o[j]=min(o[j],bb[q][j]);o[3+j]=max(o[3+j],bb[q][3+j])}s+=num[q];su[q]=[area(o),s]}o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];s=0;for(let q=K-1;q>=0;q--){for(let j=0;j<3;j++){o[j]=min(o[j],bb[q][j]);o[3+j]=max(o[3+j],bb[q][3+j])}s+=num[q];giu[q]=[area(o),s]}
    let best=1e18,bq=-1;for(let q=0;q<K-1;q++){if(!su[q][1]||!giu[q+1][1])continue;const v=su[q][0]*su[q][1]+giu[q+1][0]*giu[q+1][1];if(v<best){best=v;bq=q}}if(bq<0)return k
    let i=a,j=b-1;while(i<=j){if(bin(ord[i])<=bq)i++;else{const t=ord[i];ord[i]=ord[j];ord[j]=t;j--}}if(i===a||i===b)return k
    const l=nodo(a,i),r=nodo(i,b);figli[k*4]=l;figli[k*4+1]=r;return k};nodo(0,n)
  const NB=new Float32Array(nb),F=new Int32Array(figli),TR=new Float64Array(n*9);for(let i=0;i<n;i++)for(let j=0;j<9;j++)TR[i*9+j]=V[ord[i]*9+j]
  const st=new Int32Array(128);let retro=false
  const colpo=(ox,oy,oz,dx,dy,dz,tm)=>{ // distance of the first triangle on the way, or tm
    const ix=1/dx,iy=1/dy,iz=1/dz;let sp=0,t=tm;retro=false;st[sp++]=0
    while(sp){const k=st[--sp],q=k*6;let a=(NB[q]-ox)*ix,b=(NB[q+3]-ox)*ix,lo=a<b?a:b,hi=a<b?b:a;a=(NB[q+1]-oy)*iy;b=(NB[q+4]-oy)*iy;if(a>b){const c=a;a=b;b=c}if(a>lo)lo=a;if(b<hi)hi=b;a=(NB[q+2]-oz)*iz;b=(NB[q+5]-oz)*iz;if(a>b){const c=a;a=b;b=c}if(a>lo)lo=a;if(b<hi)hi=b;if(hi<0||lo>hi+1e-6||lo>t)continue
      const l=F[k*4];if(l>=0){const r=F[k*4+1];st[sp++]=l;st[sp++]=r;continue}
      for(let i=F[k*4+2],e=F[k*4+3];i<e;i++){const o=i*9,ax=TR[o],ay=TR[o+1],az=TR[o+2],e1x=TR[o+3]-ax,e1y=TR[o+4]-ay,e1z=TR[o+5]-az,e2x=TR[o+6]-ax,e2y=TR[o+7]-ay,e2z=TR[o+8]-az,px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz;if(det<1e-14&&det>-1e-14)continue;const f=1/det,sx=ox-ax,sy=oy-ay,sz=oz-az,u=(sx*px+sy*py+sz*pz)*f;if(u<-1e-6||u>1.000001)continue;const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=(dx*qx+dy*qy+dz*qz)*f;if(v<-1e-6||u+v>1.000001)continue;const d=(e2x*qx+e2y*qy+e2z*qz)*f;if(d>1e-6&&d<t){t=d;retro=det<0}}
    }
    return t}
  let N=m.count;const D=DIR(raggi),raw=Array(N).fill(0),sotto=Array(N).fill(0),memo=new Map(),fatt=Array(N).fill(1);let coperto=0
  const vede=(ox,oy,oz,nx,ny,nz)=>{ // the light at one point; coperto: it lies under something
    const d0=colpo(ox,oy,oz,nx,ny,nz,.08);coperto=d0<.0035||d0<.08&&retro?1:0
    let tx,ty,tz;if(abs(ny)<.9){const l=hypot(nz,nx)||1;tx=-nz/l;ty=0;tz=nx/l}else{const l=hypot(ny,nz)||1;tx=0;ty=nz/l;tz=-ny/l}const sx=ny*tz-nz*ty,sy=nz*tx-nx*tz,sz=nx*ty-ny*tx;let apre=0,peso=0
    for(let i=0;i<raggi;i++){const a=D[i][0],b=D[i][1],c=D[i][2],dx=tx*a+sx*b+nx*c,dy=ty*a+sy*b+ny*c,dz=tz*a+sz*b+nz*c,w=cielo?.25+.75*(dy>0?dy:0):1,l=colpo(ox,oy,oz,dx,dy,dz,lungo);let g=l<lungo?1-.35*l/lungo:0;if(suolo&&dy<0){const q=-oy/dy;if(q<l&&q<lungo)g=.5}apre+=(1-g)*w;peso+=w}
    return apre/peso},tono=r=>max(.0235,min(1,.34+.78*pow(r,1.1)-.34*max(0,1-r/.16))) // (below a sixth of the sky it falls on to black: down in a joint)
  for(let k=0;k<N;k++){
    if(m.occ[k]<255)fatt[k]=m.occ[k]/255;else if(m.occ[k]>255)fatt[k]=(m.occ[k]-256)/255
    const nx=m.nor[k*3],ny=m.nor[k*3+1],nz=m.nor[k*3+2],velo=m.occ[k]>255?.0002:.0006,ox=m.pos[k*3]+nx*velo,oy=m.pos[k*3+1]+ny*velo,oz=m.pos[k*3+2]+nz*velo,key=round(ox*8e3)+','+round(oy*8e3)+','+round(oz*8e3)+','+round(nx*24)+','+round(ny*24)+','+round(nz*24),h=memo.get(key);if(h!==undefined){raw[k]=raw[h];sotto[k]=sotto[h];continue}memo.set(key,k)
    raw[k]=vede(ox,oy,oz,nx,ny,nz);sotto[k]=coperto
  }
  // corners under something: the light of the sheet round them
  const vic=Array.from({length:N},()=>null),lega=(a,b)=>{if(sotto[a])(vic[a]??=[]).push(b);if(sotto[b])(vic[b]??=[]).push(a)};for(let t=0;t<m.idx.length;t+=3){const [a,b,c]=[m.idx[t],m.idx[t+1],m.idx[t+2]];lega(a,b);lega(b,c);lega(c,a)}
  for(let g=0;g<3;g++){const via=[];for(let k=0;k<N;k++)if(sotto[k]&&vic[k]){let s=0,w=0;for(const j of vic[k])if(!sotto[j]&&m.nor[k*3]*m.nor[j*3]+m.nor[k*3+1]*m.nor[j*3+1]+m.nor[k*3+2]*m.nor[j*3+2]>.8){s+=raw[j];w++}if(w)via.push(k,s/w)}for(let i=0;i<via.length;i+=2){raw[via[i]]=via[i+1];sotto[via[i]]=0}if(!via.length)break}
  // A face that sticks with all its corners in something (a slat between two walls, a rung) has no neighbour to ask: it takes what its middle sees.
  const at3=(A,k)=>[A[k*3],A[k*3+1],A[k*3+2]],lung=v=>hypot(...v),PUNTI=[[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]],P=m.pos,Q=m.nor,mezzo=(t,w)=>{const o=[0,0,0,0,0,0];for(let j=0;j<3;j++)for(let c=0;c<3;c++){o[c]+=P[t[j]*3+c]*w[j];o[3+c]+=Q[t[j]*3+c]*w[j]}const l=hypot(o[3],o[4],o[5])||1;return vede(o[0]+o[3]/l*.0006,o[1]+o[4]/l*.0006,o[2]+o[5]/l*.0006,o[3]/l,o[4]/l,o[5]/l)}
  {const S=new Float64Array(N),W=new Float64Array(N);for(let i=0;i<m.idx.length;i+=3){const t=[m.idx[i],m.idx[i+1],m.idx[i+2]];if(!sotto[t[0]]||!sotto[t[1]]||!sotto[t[2]])continue
    const A=lung(cr(meno(at3(P,t[1]),at3(P,t[0])),meno(at3(P,t[2]),at3(P,t[0])))),n=[0,0];for(const w of PUNTI){const l=mezzo(t,w);if(!coperto){n[0]+=l;n[1]++}}if(n[1])for(const k of t){S[k]+=A*n[0]/n[1]*n[1];W[k]+=A*n[1]}}
  for(let k=0;k<N;k++)if(W[k]>1e-9){raw[k]=S[k]/W[k];sotto[k]=0}}
  if(taglia){
    const [tol,corto]=taglia,sedi=new Map(),cl=[],classe=k=>{const s=round(P[k*3]*2e4)+','+round(P[k*3+1]*2e4)+','+round(P[k*3+2]*2e4);let c=sedi.get(s);if(c===undefined)sedi.set(s,c=sedi.size);return c},fermo=new Uint8Array(N),luce=[],prima=m.idx.length/3
    for(const [a,b] of m.fermi??[])fermo.fill(1,a,b);for(let k=0;k<N;k++){cl.push(classe(k));luce.push(tono(raw[k])*fatt[k]);if(m.occ[k]>255||vetro.has(m.mat[k])||FARI.has(m.mat[k])||PULITI.has(m.mat[k]))fermo[k]=1}
    let tri=[];for(let i=0;i<m.idx.length;i+=3)tri.push([m.idx[i],m.idx[i+1],m.idx[i+2]])
    const nato=new Map(),lato=(a,b)=>{const x=cl[a],y=cl[b];return x<y?x*4194304+y:y*4194304+x},meta=(a,b)=>{ // the corner in the middle of an edge, measured once
      const key=a<b?a*4194304+b:b*4194304+a;let k=nato.get(key);if(k!==undefined)return k
      const n=[0,1,2].map(c=>Q[a*3+c]+Q[b*3+c]),l=lung(n)||1;k=m.mat.length;for(let c=0;c<3;c++){P.push((P[a*3+c]+P[b*3+c])/2);Q.push(n[c]/l)}m.mat.push(m.mat[a]);m.occ.push(255);fatt.push((fatt[a]+fatt[b])/2)
      const r=vede(P[k*3]+Q[k*3]*.0006,P[k*3+1]+Q[k*3+1]*.0006,P[k*3+2]+Q[k*3+2]*.0006,Q[k*3],Q[k*3+1],Q[k*3+2]);sotto.push(coperto);raw.push(r);luce.push(coperto?(luce[a]+luce[b])/2:tono(r)*fatt[k]);cl.push(classe(k));nato.set(key,k);return k}
    for(let g=0;g<6;g++){
      const segni=new Set()
      for(const t of tri){if(t[0]<N&&fermo[t[0]]||t.fatto)continue;let L=0,q=0,uno=false;for(let e=0;e<3;e++){const a=t[e],b=t[(e+1)%3],l=hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);if(l>L){L=l;q=lato(a,b)}if(l<corto)continue;const k=meta(a,b);if(!sotto[k]&&abs(luce[k]-(luce[a]+luce[b])/2)>tol){segni.add(lato(a,b));uno=true}}
        if(uno||L<corto*1.5)continue;const r=mezzo(t,PUNTI[0]);if(!coperto&&abs(tono(r)*(fatt[t[0]]+fatt[t[1]]+fatt[t[2]])/3-(luce[t[0]]+luce[t[1]]+luce[t[2]])/3)>tol)segni.add(q);else t.fatto=true}
      if(!segni.size)break;const poi=[]
      for(const t of tri){const [a,b,c]=t,k=[lato(a,b),lato(b,c),lato(c,a)].map(e=>segni.has(e)),n=k[0]+k[1]+k[2];if(!n){poi.push(t);continue}
        const x=k[0]?meta(a,b):-1,y=k[1]?meta(b,c):-1,z=k[2]?meta(c,a):-1;if(n===3){poi.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);continue}
        if(n===1){poi.push(...k[0]?[[a,x,c],[x,b,c]]:k[1]?[[a,b,y],[a,y,c]]:[[a,b,z],[z,b,c]]);continue}
        const [A,B,C,u,v]=!k[2]?[b,c,a,y,x]:!k[0]?[c,a,b,z,y]:[a,b,c,x,z];poi.push([A,u,v],...hypot(...meno(at3(P,u),at3(P,C)))<hypot(...meno(at3(P,v),at3(P,B)))?[[u,B,C],[u,C,v]]:[[u,B,v],[v,B,C]])}
      tri=poi}
    // in the order of the triangles again, so that a piece stays one run of corners
    const id=new Int32Array(m.mat.length).fill(-1),o={pos:[],nor:[],mat:[],occ:[],idx:[]},R2=[],S2=[],F2=[];for(const t of tri)for(const i of t){if(id[i]<0){id[i]=o.mat.length;for(let c=0;c<3;c++){o.pos.push(P[i*3+c]);o.nor.push(Q[i*3+c])}o.mat.push(m.mat[i]);o.occ.push(m.occ[i]);R2.push(sotto[i]&&i>=N?-luce[i]:raw[i]);F2.push(fatt[i])}o.idx.push(id[i])}
    const corre=([a,b])=>{let lo=1e9,hi=-1;for(let i=a;i<b;i++)if(id[i]>=0){lo=min(lo,id[i]);hi=max(hi,id[i])}return [lo,hi+1]}
    if(m.fermi)m.fermi=m.fermi.map(corre).filter(([a,b])=>b>a);if(parts)for(const [k,v] of Object.entries(parts))parts[k]=corre(v)
    Object.assign(m,o);N=m.count;raw.length=0;fatt.length=0;for(let i=0;i<N;i++){raw.push(R2[i]);fatt.push(F2[i])}
    console.log('  light: cut',prima,'to',tri.length)
  }
  for(let k=0;k<N;k++)m.occ[k]=max(6,min(255,round(255*(raw[k]<0?-raw[k]:tono(raw[k])*fatt[k]))))
}
// ---------------------------------------------------------------- the two masks
// vissuto: age U (rust and salt runs, wear) and dirt F, 0..127, put into the high bytes. Smooth fields only, the shader draws the grain.
//   ruote [[x,z,R],...]: they throw dirt behind them and up; colature [[a,b,down,k],...]: seams from a to b that weep; sporco, eta: overall;
//   netto(x,y,z,mat) 0..1: how much is wiped clean (doors, panes); extra(x,y,z,n,mat,o): adds to o.U, o.F.
const FARI=new Set([7,8,9,10]),PULITI=new Set([1,11,12,13,46,45])
// What a crash may tear off or bend is one piece in one run of corners. pezzi(m) → {pezzo, mirror, parti}
//   pezzo(name,f): all that f draws is that piece. 'lamp*' inside mirror(): lampR and lampL; 'board#': board1, board2, …     parti(): {name:[from,to]}
export function pezzi(m){
  const R=[],conta={};const nome=(s,lato)=>s.endsWith('*')?s.slice(0,-1)+lato:s.endsWith('#')?s.slice(0,-1)+(conta[s]=(conta[s]??0)+1):s
  const pezzo=(s,f)=>{const a=m.count;f();if(m.count>a)R.push({s,a,b:m.count,n:nome(s,'R')})},mirror=f=>{const a=m.count,k=R.length,q=m.fermi?.length??0;f();const d=m.count-a;specchia(m,a);for(const r of R.slice(k))R.push({s:r.s,a:r.a+d,b:r.b+d,n:nome(r.s,'L')});for(const [x,y] of m.fermi?.slice(q)??[])m.fermi.push([x+d,y+d])} // (what must stay on one side stays on the other)
  return {pezzo,mirror,parti:()=>Object.fromEntries(R.map(r=>[r.n,[r.a,r.b]]))}
}
// coperchi: [x,y,z,r,bulge] of every lamp whose inside (55, 56, 57) lies behind a clear cover; z < 0 looks ahead. Those corners carry the cover's normal instead of age and dirt.
export function vissuto(m,{ruote=[],colature=[],sporco=.35,eta=.3,alto=.55,netto=null,extra=null,seme=5,coperchi=[]}={}){
  const R=caso(seme),w=Array.from({length:7},()=>[R()*7-3.5,R()*7-3.5,R()*7-3.5,R()*6.3]),rum=(x,y,z)=>{let s=0;for(const [a,b,c,f] of w)s+=sin(a*x+b*y+c*z+f);return .5+s/9}
  const C=colature.map(([a,b,giu=.3,k=.7])=>{const d=[b[0]-a[0],b[2]-a[2]];return {a,b,giu,k,d,l2:d[0]*d[0]+d[1]*d[1]||1e-9}})
  for(let i=0;i<m.count;i++){
    const mat=m.mat[i]&255;m.mat[i]=mat;m.occ[i]&=255;if(FARI.has(mat))continue
    if(mat>54&&mat<58){let q=null,best=.3;for(const c of coperchi){const d=hypot(m.pos[i*3]-c[0],m.pos[i*3+1]-c[1],m.pos[i*3+2]-c[2]);if(d<best){best=d;q=c}}if(q){const e=q[4]??.26,v=q.length>5?q[5]:un([2*e*(m.pos[i*3]-q[0])/q[3],2*e*(m.pos[i*3+1]-q[1])/q[3],q[2]<0?-1:1]);m.mat[i]+=round(127*v[0])*256;m.occ[i]+=round(127*v[1])*256}continue} // (signed)
    const x=m.pos[i*3],y=m.pos[i*3+1],z=m.pos[i*3+2],n=[m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2]],r=rum(x,y,z),oc=m.occ[i]/255
    let F=sporco*(1.15*exp(-max(0,y-.25)/alto)+.12)
    for(const [a,b,g] of ruote){const dz=z-b,dx=abs(x-a),t=max(0,dz-g*.4);if(dx>.9)continue // (both without a hard edge: from corner to corner such an edge draws teeth)
      F+=sporco*max(1.35*passo(g*.15,g*.8,dz)*exp(-t/.95)*exp(-((dx/.42)**2)*.7)*passo(1.9*g+.9*t,.2,y),.5*passo(g*1.7,g*1.15,hypot(dz,y-g))*passo(.55,.36,dx))}
    F+=sporco*.45*max(0,n[1]-.55)*(y<2.2?1:.5)+sporco*.35*max(0,n[2]-.3)*passo(2.2,.6,y)
    F*=(.55+.9*r)*(.72+.42*(1-oc))
    let U=eta*(.25+.8*r)*(.7+.6*(1-oc))+eta*.45*exp(-max(0,y-.4)/.4)
    for(const c of C){const t=max(0,min(1,((x-c.a[0])*c.d[0]+(z-c.a[2])*c.d[1])/c.l2)),yy=lerp(c.a[1],c.b[1],t),h=yy-y;if(h<-.012||h>c.giu)continue;const q=hypot(x-c.a[0]-c.d[0]*t,z-c.a[2]-c.d[1]*t);if(q>.10)continue;U+=c.k*(1-passo(0,c.giu,h))*exp(-((q/.045)**2))}
    if(netto){const q=1-netto(x,y,z,mat);F*=q}
    const o={U,F};if(extra)extra(x,y,z,n,mat,o)
    if(PULITI.has(mat)){o.U=0;if(mat===1)o.F*=.8}
    m.mat[i]=mat|round(127*max(0,min(1,o.U)))<<8;m.occ[i]=(m.occ[i]&255)|round(127*max(0,min(1,o.F)))<<8
  }
}
// Without the rays (a quick look): only the strips' own value.
export const senzaRaggi=m=>{for(let k=0;k<m.count;k++)if(m.occ[k]>255)m.occ[k]=m.occ[k]-256}
// Corners on the open edge of a sheet where that edge bends. The thinning lets an edge grow into the rounded corner of its own hole (it asks how far a lost point lies from the new
// face, and a point that is swallowed lies on it): paint stood in the corners of the panes. These stay, the straight pieces between them may go. tol: how far a corner stands off the
// line between its two neighbours (m).
export function orliVivi(m,tol=.00025,quali=new Set([0,1,52])){
  const P=m.pos,n=m.count,cls=new Int32Array(n),seat=new Map(),dove=[],E=new Map(),vic=new Map(),vivo=new Set()
  for(let i=0;i<n;i++){const k=round(P[3*i]*12000)+','+round(P[3*i+1]*12000)+','+round(P[3*i+2]*12000)+(quali.has(m.mat[i]&255)?'a':'b');let c=seat.get(k);if(c===undefined){seat.set(k,c=dove.length);dove.push(i)}cls[i]=c}
  for(let t=0;t<m.idx.length;t+=3)for(let e=0;e<3;e++){const a=cls[m.idx[t+e]],b=cls[m.idx[t+(e+1)%3]];if(a===b||!quali.has(m.mat[m.idx[t]]&255))continue;const k=min(a,b)*4194304+max(a,b);E.set(k,(E.get(k)??0)+1)}
  for(const [k,c] of E)if(c===1){const a=Math.floor(k/4194304),b=k%4194304;for(const [u,v] of [[a,b],[b,a]]){const l=vic.get(u);l?l.push(v):vic.set(u,[v])}}
  for(const [c,l] of vic){if(l.length!==2){vivo.add(c);continue}
    const [p,a,b]=[c,...l].map(q=>[0,1,2].map(j=>P[3*dove[q]+j])),d=meno(b,a),e=meno(p,a),L=d[0]*d[0]+d[1]*d[1]+d[2]*d[2],t=L?max(0,min(1,(e[0]*d[0]+e[1]*d[1]+e[2]*d[2])/L)):0
    if(hypot(e[0]-d[0]*t,e[1]-d[1]*t,e[2]-d[2]*t)>tol)vivo.add(c)}
  const out=[];for(let i=0;i<n;i++)if(vivo.has(cls[i])){const l=out.at(-1);l&&l[1]===i?l[1]=i+1:out.push([i,i+1])}
  return out
}
// The inside of a lens of pressed glass as it shows through the smooth face: a fine grid of cushions, or of pyramids (tagli: what throws headlamps back). The relief is in the
// normals, each cell has a small sky above and a small road below. su(u,v): {p,n} on the glass; dentro(u,v): under 0 within the outline. A plain rim stays round the grid.
export function prismi(m,su,[ua,ub,va,vb],dentro,mat,{passo:q=.0042,piega=.42,tagli=false,alto=.0004}={}){
  const nu=max(1,round((ub-ua)/q)),nv=max(1,round((vb-va)/q)),eu=(ub-ua)/nu,ev=(vb-va)/nv
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const a=ua+eu*i,b=va+ev*j,Q=[[a,b],[a+eu,b],[a+eu,b+ev],[a,b+ev]];if(Q.some(([u,v])=>dentro(u,v)>0))continue
    const H=Q.map(([u,v])=>su(u,v)),C=su(a+eu/2,b+ev/2);if(!C||H.some(h=>!h))continue
    const n=C.n,U=un(meno(H[1].p,H[0].p)),V=un(meno(H[3].p,H[0].p)),giro=sc(cr(U,V),n)<0,cima=piu(C.p,n,alto),tre=(x,y,z)=>giro?m.idx.push(x,z,y):m.idx.push(x,y,z)
    if(tagli)for(let e=0;e<4;e++){const f=[[V,-1],[U,1],[V,1],[U,-1]][e],g=un(piu(n,f[0],f[1]*piega)),x=m.vert(H[e].p,g,mat);m.vert(H[(e+1)%4].p,g,mat);m.vert(cima,g,mat);tre(x,x+1,x+2)}
    else{const x=m.vert(cima,n,mat);for(let e=0;e<4;e++)m.vert(H[e].p,un(piu(piu(n,U,(e===1||e===2?1:-1)*piega*.7),V,(e>1?1:-1)*piega*.7)),mat);for(let e=0;e<4;e++)tre(x,x+1+e,x+1+(e+1)%4)}
  }
}
// A rubber flap behind a wheel: its lower corners are round, it swings back a little towards its end and is never quite flat. [x,y,z]: middle of its upper edge, on the
// side that looks back; hw: half its width, l: how long it hangs. Returns its surface (u across, v downwards from 0 to -l), for a plate or a weight that lies on it.
export const falda=(m,[x,y,z],hw,l,{mat=40,spess=.010,piega=.020,onda=.004,r=.035,seme=0}={})=>{
  if(!fine()){blocco(m,[x,y-l/2,z-spess/2],[hw,l/2,spess/2],.003,mat);return (u,v)=>[x+u,y+v,z]}
  const S=(u,v)=>{const t=min(1,max(0,-v/l));return [x+u,y+v,z+t*t*(piega+onda*sin(u/hw*2.2+seme))]}
  lastra(m,S,rett(-hw,-l,hw,0,r),{fuori:DIETRO,r:.0018,giu:spess,m:mat,mb:mat,mf:mat,dietro:mat,k:2,maglia:.06});return S
}
// Salt and slush that froze and dried in the lower half of a lamp's ring: a lumpy sickle, thickest at the bottom. c: middle of the lamp, X: where it looks, r: inner radius of its
// ring, largo: how far the crust reaches in, alto: how thick it is, arco: half the angle it fills.
export const crosta=(m,c,X,r,{largo=.018,alto=.006,arco=1.25,mat=48,seme=1,storta=0}={})=>{
  if(!fine())return;const R=assi(X),k=caso(seme),w=Array.from({length:6},()=>[4+k()*24,k()*6.3]),rum=q=>w.reduce((s,[f,g])=>s+sin(f*q+g),0)/3,I=44,J=6
  const S=(u,v)=>{const q=(u*2-1)*arco,t=max(0,1-(q/arco)**2),l=largo*pow(t,.75)*max(.25,.75+.40*rum(q)),h=alto*pow(t,.6)*pow(max(0,1-v**2.4),.6)*(.85+.35*rum(q*1.9+v*2.2)),a=r+.0010-(l+.0010)*v;return da(c,R,a*sin(q+storta),-a*cos(q+storta),h)}
  const f=[];for(let i=0;i<=I;i++)for(let j=0;j<=J;j++){const u=i/I,v=j/J,e=.012,p=S(u,v),n=un(cr(meno(S(min(1,u+e),v),S(max(0,u-e),v)),meno(S(u,min(1,v+e)),S(u,max(0,v-e)))));f.push(m.vert(p,sc(n,R[2])<0?n.map(x=>-x):n,mat))}
  for(let i=0;i<I;i++)for(let j=0;j<J;j++)faccia(m,f[i*(J+1)+j],f[(i+1)*(J+1)+j],f[(i+1)*(J+1)+j+1],f[i*(J+1)+j+1])
}

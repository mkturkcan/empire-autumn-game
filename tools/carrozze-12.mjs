// The Stallion 69 in its second edition: an American fastback of 1969, built with the sheet and the knife of tools/lamiera.mjs, the parts of tools/carrozze-6.mjs and the
// small things of tools/minuti.mjs. Make, badge and marks are invented (a horseshoe, no animal). Car frame: x right, y up, -z ahead, metres.
// What the class measures (published figures, metres): 4.76 long, 1.81 wide, 1.28 high, wheelbase 2.74, half track .74 to .77, tyres F60-15 on rims seven inches wide, five nuts on 114 mm.
// (tools/garage.mjs takes the first file, in the order of the names, that knows a car: this one goes before carrozze-9.mjs, whose Stallion stays as it was.)
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import {tasca,poligono,rmax,ombre,sfoltisci,sonde,norm,smoothstep,mix} from './lamiera.mjs'
import {liscia,telo,tondino,tratto,alza,taglia,forme,tornio,gomma,razze,scritta,calice,tondi,doppio} from './carrozze-2.mjs'
import {dolce,viso,soffice,lamiereQ,isolinea,pari,archiQ,vetroQ,sfuma,fugaQ,pezzo,stacca,ordina,dopo,largoA,bollini} from './carrozze-6.mjs'
import {blocco,tubo,lastra,rett,giro,tornio as giro3,asta,grana,cordone} from './pressa.mjs'
import {targa,proiettore} from './carrozze-1.mjs'
import * as K from './minuti.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,round,exp}=Math
// Strips whose normals look out of the strip, whatever way the path runs (see tools/carrozze-15.mjs).
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0){for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}return a}
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}
// The corner of a fold: 0 on it, falling off to both sides over the lengths su and giu, its edge rounded by r.
const spigolo=(d,su,giu,r=.0045)=>exp(-(sqrt(d*d+r*r)-r)/(d>0?su:giu))

export function stallioneSpec(){
  const naso=-2.325,coda=2.425,R=.335,axles=[-1.36,1.38],Ra=.372,ya=.345,quadro=2.2
  const W=dolce([[naso,.868],[-2.1,.884],[-1.7,.896],[-1.36,.900],[-.9,.888],[-.4,.874],[0,.868],[.4,.873],[.8,.890],[1.1,.903],[1.38,.909],[1.8,.900],[2.15,.880],[coda,.858]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.765,punta:{len:.34,n:3.4},fondo:{len:.30,n:3.8},passo:.026,fitto:.014,nor:.17,cupi:4}
  S.sotto=liscia([[naso,.305],[-2.2,.268],[-1.95,.235],[-1.7,.205],[1.7,.212],[1.95,.262],[2.2,.322],[coda,.372]])
  S.cinta=dolce([[naso,.735],[-2.2,.765],[-1.9,.800],[-1.36,.838],[-.9,.856],[-.6,.864],[-.3,.868],[.4,.870],[.7,.884],[1.0,.908],[1.38,.932],[1.7,.938],[2.1,.934],[coda,.928]])
  S.alto=dolce([[naso,.757],[-2.2,.793],[-1.9,.832],[-1.36,.878],[-.9,.908],[-.6,.922],[0,.930],[1.0,.942],[1.4,.952],[1.7,.960],[2.1,.956],[2.3,.963],[coda,.974]])
  S.cresta=2.6;S.spalla={w:z=>.046,h:z=>.046}
  // Two folds: one from the lamp over the front wheel into the door, where it dies; one that rises behind the door over the haunch to the tail.
  S.riga=dolce([[naso,.690],[-2.1,.712],[-1.8,.738],[-1.36,.752],[-.9,.757],[-.4,.755],[.4,.748]]);S.anca=dolce([[.2,.800],[.6,.814],[.95,.832],[1.38,.846],[1.9,.850],[coda,.846]])
  const a1=z=>.0195*smoothstep(-2.30,-2.10,z)*(1-soffice(-.50,.42,z)),a2=z=>.0240*soffice(.34,1.02,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.60,(y-ya-.25)*.9);b+=(k?.012:.010)*(1-smoothstep(.06,.46,d))}return b}
  S.X=(z,y)=>{const yb=S.sotto(z),yw=.60;let x=W(z);x-=y>yw?.55*(y-yw)**2:.060*pow((yw-y)/(yw-yb),2.1);return x+a1(z)*(spigolo(y-S.riga(z),.050,.090)-.30)+a2(z)*(spigolo(y-S.anca(z),.055,.120)-.30)+gonfio(z,y)}
  S.linee=[{y:S.riga},{y:S.anca}];S.righe={sotto:3,orlo:4,lati:30,spalla:9,tetto:48}
  // The face stands upright, its upper edge leans forward over the lamps; the tail is hollow under a lip that turns up.
  S.F={zona:.42,arco:.0,f:viso([[.24,.150],[.30,.112],[.36,.080],[.42,.056],[.49,.034],[.56,.018],[.64,.006],[.70,0],[.722,.002],[.738,.009],[.750,.020],[.764,.040],[.785,.080],[.815,.16],[.85,.27]])}
  S.B={zona:.44,arco:.0,f:viso([[.30,.170],[.36,.118],[.43,.072],[.50,.046],[.57,.036],[.64,.036],[.72,.034],[.79,.026],[.85,.015],[.90,.005],[.935,0],[.955,.003],[.968,.010],[.980,.022],[1.0,.06]])}
  // bonnet: a field over the engine between two folds that run together towards the nose
  S.falda=z=>mix(.350,.225,smoothstep(-.70,-2.25,z));S.gobba=(x,z)=>{const t=(x-S.falda(z))/.036;return .0165*(1-soffice(-1,1,t))*soffice(-2.33,-1.95,z)*soffice(-.60,-.86,z)}
  S.tetto={n:[20,10,64,20],yE:dolce([[-.05,1.205],[.25,1.238],[.55,1.243],[.95,1.213],[1.2,1.17]]),colmo:dolce([[-.05,1.246],[.2,1.286],[.45,1.298],[.7,1.291],[.95,1.262],[1.2,1.21]]),
    base:{zf:-.630,bf:.215,r:.075,w:dolce([[-.65,.700],[-.3,.722],[0,.735],[.5,.738],[.9,.724],[1.3,.684],[1.72,.606]]),zr:1.700,br:.05,rr:.10},
    tetto:{zf:.020,bf:.090,r:.055,w:dolce([[0,.520],[.4,.540],[.7,.534],[.95,.512]]),zr:.860,br:.05,rr:.07},
    curva:[[.016,.018],[.020,.022],[.008,.024]],orlo:[.055,.034,.12],radice:(z,t)=>.004+.060*smoothstep(.74,1.10,z)*(1-smoothstep(1.52,1.66,z)),righe:{vetro:20,orlo:8,tetto:14}}
  return S
}

// ------------------------------------------------------------ parts of this car
// Five spokes in satin aluminium with a black field pressed into each, dark pockets, a bright ring round them; tall tyre with white letters.
function ruotaStalla(S,lite){
  const w=new Mesh(),rim=.200,hw=.1125,n=5,xf=hw*.60,nq=PI/n,r1=rim-.0200,a=.066,b=r1-.012
  const X=(r,q)=>{const s=r*sin(nq-abs(q)),k=smoothstep(.040,.075,r),g=sin(PI*min(1,max(0,(r-.045)/(r1-.030))));return xf-.010+.004*k+.017*g*(1-.45*smoothstep(.016,.034,s))-.016*smoothstep(.13,r1+.004,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:72,profondo:.0062,taglio:.16,spalla:.84,inclina:.5,sfasa:[0,.5,0,.5,0]})
  const s_=S.R-rim,sp=r=>{const k=(r-rim)/s_;return hw*(k<.6?mix(.965,1,min(1,(k-.36)/.24)):mix(1,.965,(k-.6)/.26))+.0003}
  for(const [g,t] of [[0,'KAATER'],[PI/2,'GT-70'],[PI,'KAATER'],[1.5*PI,'GT-70']]){const rm=rim+s_*.60;K.scrivo(w,(u,v)=>{const q=u/rm;return [sp(v),v*cos(q),-v*sin(q)]},t,[g*rm,rm],lite?.026:.027,{m:62,fuori:[1,0,0],penna:.20,passoL:.34,su:.0011})}
  if(!lite)for(const k of [.33,.83]){const r=rim+s_*k;tornio(w,[[sp(r)-.0002,r-.0022],[sp(r)+.0011,r-.0008],[sp(r)+.0011,r+.0008],[sp(r)-.0002,r+.0022]],6,96,{verso:[1,0,0]})}
  const meta=(r,ws)=>r*tan(nq)-ws/cos(nq),Fo=(k,r)=>poligono(tondi([[a+k,-meta(a,.0245)-.002+k],[mix(a,b,.5),-meta(mix(a,b,.5),.0232)+k],[b-k*.7,-meta(b,.0290)+k*.8],[b-k*.7,meta(b,.0290)-k*.8],[mix(a,b,.5),meta(mix(a,b,.5),.0232)-k],[a+k,meta(a,.0245)+.002-k]],r,lite?2:5)),largo=Fo(0,.013),stretto=Fo(.0060,.010)
  // the black field along the middle of each spoke (it lies on the border of a sector: both halves are cut, mirrored)
  const campo=p=>{const r=hypot(p[1],p[2]),q=abs(Math.atan2(p[2],p[1])),s=r*sin(nq-q);return rmax(.004,s-mix(.0095,.0125,(r-.07)/.09),.079-r,r-b+.016)}
  razze(w,{n,r0:.036,r1,X,m:50,lite,nr:lite?14:22,nq:lite?14:26,tagli:[
    {sd:p=>largo(p[1],p[2]),...tasca({r:.0036,prof:.0080,muro:50,m:50,buio:.85,sfondo:.8,n:lite?1:3})},
    {sd:p=>stretto(p[1],p[2]),livelli:[{d:0,h:0,s:0},{d:-.0014,h:-.0016,s:1.8},{d:-.0018,h:-.022}],bande:[{},{},{m:43,buio:.5},{m:-1}]},
    {sd:campo,...tasca({r:.0014,prof:.0026,muro:51,m:51,buio:.8,sfondo:.95,n:1})}]})
  const seg=lite?36:80,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.030,r1+.0008],[xf-.055,rim-.012],[-hw*.40,rim-.021],[-hw*.84,rim-.013],[-hw*.90,rim-.004]],43,seg,{verso:dentro,buio:.55})
  tornio(w,[[xf-.030,r1-.0006],[xf-.0135,r1+.0010],[xf-.0100,r1+.0060],[hw*.70,rim-.0138],[hw*.78,rim-.0118],[hw*.865,rim-.0062],[hw*.915,rim-.0002],[hw*.925,rim+.005],[hw*.905,rim+.0084],[hw*.865,rim+.0088]],5,lite?56:112,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  // disc in its bell
  const rd=.140,xd=-.006;tornio(w,[[xd-.022,rd],[xd-.014,rd],[xd-.014,rd-.010]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]});tornio(w,[[xd-.008,rd-.010],[xd-.008,rd],[xd,rd],[xd+.0012,rd-.0015],[xd+.0012,.086],[xd-.001,.0845],[xd+.022,.0800],[xd+.026,.076],[xd+.026,0]],k=>k<5?17:34,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  // nuts with their cones, the cap with its ring and a horseshoe, valve, balance weight
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0572*cos(q),z=.0572*sin(q),x0=X(.0572,PI/n)
    telo(w,lite?6:12,6,(u,v)=>{const g=2*PI*u,i=round(v*6),rr=[.0140,.0132,.0100,.0098,.0086,.0050,0][i]*(i>1&&i<5&&!lite?1-.06*(1-abs(cos(3*g))):1);return [x0+[-.002,.0012,.0024,.0185,.0215,.0240,.0246][i],y+rr*cos(g),z+rr*sin(g)]},5,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  const xc=X(.034,0);tornio(w,[[xc-.006,.0385],[xc+.0100,.0378],[xc+.0190,.0352],[xc+.0232,.0312],[xc+.0238,.0292],[xc+.0226,.0280]],5,lite?26:56);tornio(w,[[xc+.0226,.0280],[xc+.0232,.0150],[xc+.0234,0]],2,lite?26:56)
  if(!lite){ferro(w,(u,v,h)=>({p:[xc+.0234+h,v,-u],n:[1,0,0]}),.0165,5,{d:.0022,buchi:false})
    const q=.42,r=.170;tube(w,[xf-.036,r*cos(q),r*sin(q)],[xf-.004,(r-.010)*cos(q),(r-.010)*sin(q)],.0036,40,{seg:12});tube(w,[xf-.004,(r-.010)*cos(q),(r-.010)*sin(q)],[xf+.006,(r-.013)*cos(q),(r-.013)*sin(q)],.0045,47,{seg:12})
    const g=3.6;blocco(w,[hw*.88,(rim-.010)*cos(g),(rim-.010)*sin(g)],[.0050,.0050,.019],.0025,30,{R:[[1,0,0],[0,cos(g),sin(g)],[0,-sin(g),cos(g)]],n:1})}
  return w
}
// The sign of the make (src/stemmi.js, tools/carrozze-16.mjs): a horseshoe, open at the top, with its groove and seven nails. at(u,v,h): point and normal of what it lies on, h above it.
function ferro(mesh,at,r,m,{lite,d=.004,buchi=true}={}){
  const n=lite?12:30,q0=.60,E=lite?[[-1,0],[-.7,1],[.7,1],[1,0]]:[[-1,0],[-.97,.58],[-.84,.95],[-.32,1],[-.17,.80],[.17,.80],[.32,1],[.84,.95],[.97,.58],[1,0]]
  const P=(t,e,h)=>{const q=PI/2+q0+(2*PI-2*q0)*t,l=mix(.235,.165,pow(abs(2*t-1),1.6))*r,c=cos(q),s=sin(q),x=r*(.93-.10*pow(abs(2*t-1),3))*c+l*e*c,y=r*1.06*s+l*e*s;return at(x,y,h)}
  telo(mesh,n,E.length-1,(u,v)=>{const [e,h]=E[round(v*(E.length-1))],k=min(1,min(u,1-u)*n);return P(u,e,h*d*k).p},m,{verso:at(0,-r,0).n})
  if(buchi&&!lite)for(const q of [.15,.26,.376,.5,.624,.74,.85]){const o=[[-.10,-.34],[.10,-.34],[.10,.34],[-.10,.34]].map(([a,b])=>{const h=P(q+a*.10,b*.50,d*.80+.0002);return mesh.vert(h.p,h.n,19)}),X=i=>[0,1,2].map(j=>mesh.pos[i*3+j]),u=X(o[1]).map((v,i)=>v-X(o[0])[i]),w=X(o[2]).map((v,i)=>v-X(o[0])[i]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],N=at(0,0,0).n;c[0]*N[0]+c[1]*N[1]+c[2]*N[2]>0?mesh.idx.push(o[0],o[1],o[2],o[0],o[2],o[3]):mesh.idx.push(o[0],o[2],o[1],o[0],o[3],o[2])}
}
// The way round an end of the car at height y: from the middle to the flank at zf, x and z and the outward normal in plan.
function giroPiano(P,y,zf,dir,passo=.02){
  const q=[],pr=dir<0?P.davanti:P.dietro;for(let x=0;x<.80;x+=.02){const h=pr(x,y);if(h&&abs(h.n[2])>.5)q.push([h.p[0],h.p[2]])}
  const l=[];for(let z=zf;dir<0?z>-2.32:z<2.42;z+=dir*.012){const h=P.lato(z,y);if(h&&abs(h.n[0])>.5)l.push([h.p[0],h.p[2]])}
  const v=[...q,...l.reverse()].map(([x,z])=>({p:[x,0,z],n:[0,0,dir]})),e=pari(v,passo).map(h=>[h.p[0],h.p[2]])
  return e.map(([x,z],i)=>{const a=e[max(0,i-1)],b=e[min(e.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1;let n=[(b[1]-a[1])/l,-(b[0]-a[0])/l];if(n[0]*x+n[1]*(z-dir*1.6)<0)n=n.map(c=>-c);if(!i)n=[0,dir];return {x,z,n}})
}
// Bumper of pressed steel: a blade that follows the body round the corner. f(t): [half height, how far out its back stands]; both ends closed.
function paraurtiLama(mesh,giro_,y,f,m,{lite,alto=t=>0}={}){
  const G=[...giro_.slice(1).reverse().map(g=>({x:-g.x,z:g.z,n:[-g.n[0],g.n[1]]})),...giro_],n=G.length-1
  const sez=lite?[[0,-.80],[.010,-1],[.021,-.5],[.0225,.15],[.019,.85],[.010,1],[0,.80],[.003,0]]:[[0,-.86],[.002,-.95],[.007,-1],[.0125,-.95],[.0170,-.82],[.0195,-.62],[.0208,-.34],[.0212,-.06],[.0208,.10],[.0225,.18],[.0228,.26],[.0215,.34],[.0190,.62],[.0160,.84],[.0120,.95],[.007,1],[.002,.95],[0,.86],[.0035,.45],[.0045,0],[.0035,-.45]]
  const C=k=>{const g=G[k],t=abs(2*k/n-1),[h,o]=f(t);return {g,h,o,y:y+alto(t)}}
  const P=(i,k)=>{const {g,h,o,y:yy}=C(k),[a,b]=sez[i%sez.length],e=k===0||k===n?.0:1,bb=e?b:b*.80,aa=e?a:.006+a*.35;return [g.x+g.n[0]*(o+aa),yy+bb*h,g.z+g.n[1]*(o+aa)]}
  const N=sez.length;telo(mesh,N,n,(u,v)=>P(round(u*N),round(v*n)),m,{chiusa:true,verso:p=>{let b=0,d=9;for(let k=0;k<=n;k+=2){const e=hypot(G[k].x-p[0],G[k].z-p[2]);if(e<d){d=e;b=k}}const c=C(b);return [p[0]-c.g.x-c.g.n[0]*(c.o+.010),p[1]-c.y,p[2]-c.g.z-c.g.n[1]*(c.o+.010)]}})
  for(const k of [0,n]){const c=[0,1,2].map(j=>sez.reduce((s,_,i)=>s+P(i,k)[j],0)/N),q=G[k],d=k?1:-1,e=G[k?n-1:1],nn=norm([q.x-e.x,0,q.z-e.z]),o=mesh.vert(c,nn,m),r=sez.map((_,i)=>mesh.vert(P(i,k),nn,m));for(let i=0;i<N;i++){const a=r[i],b=r[(i+1)%N],X=j=>[0,1,2].map(z=>mesh.pos[j*3+z]),u=X(a).map((v,z)=>v-c[z]),w=X(b).map((v,z)=>v-c[z]),g=u[1]*w[2]*nn[0]-u[2]*w[1]*nn[0]+(u[2]*w[0]-u[0]*w[2])*nn[1]+(u[0]*w[1]-u[1]*w[0])*nn[2];g>0?mesh.idx.push(o,a,b):mesh.idx.push(o,b,a)}}
}
// Horn on a bumper: pressed steel with a rubber cushion in it.
function corno(mesh,[x,y,z],d,lite){
  const X=norm(d),U=[0,1,0],T=[U[1]*X[2]-U[2]*X[1],0,U[0]*X[1]-U[1]*X[0]],R=[T,U,X],at=(a,b,c)=>[0,1,2].map(i=>[x,y,z][i]+T[i]*a+U[i]*b+X[i]*c),h=.0560,nu=lite?6:14,nv=lite?6:20
  const f=(u,v)=>{const q=PI*u,t=2*v-1,k=pow(max(0,1-pow(abs(t),5)),1/2.4),w=.0185*(.55+.45*k);return at(-w*cos(q),h*t-.004*(1-t*t)*0,-.004+.0330*pow(sin(q),.62)*k*(1-.12*t*t))}
  telo(mesh,nu,nv,f,5,{verso:p=>{const o=[p[0]-x,0,p[2]-z];return [o[0]*2,(p[1]-y)*.4,o[2]*2].map((c,i)=>c+X[i]*.004)}})
  if(!lite)telo(mesh,8,14,(u,v)=>{const q=PI*mix(.30,.70,u),t=1.44*v-.72,k=pow(max(0,1-pow(abs(t),5)),1/2.4),e=min(1,min(u,1-u)*8,min(v,1-v)*7);return at(-.0185*cos(q),h*t,-.004+.0330*pow(sin(q),.62)*(1-.12*t*t)*k+.0042*sqrt(e)-.0008)},40,{verso:X})
}
// Sealed beam in a bright ring with its three screws; behind it a closed dark pot. r: radius of the glass.
function faro(mesh,[x,y,z],r,{lite,anello=5,pozzo=.07,n=19}={}){
  const seg=lite?28:96,d=[0,0,-1]
  giro3(mesh,[x,y,z],d,[{p:[[r*1.125,-pozzo],[r*1.125,-.005],[r*1.118,.0002],[r*1.098,.0036],[r*1.072,.0042],[r*1.050,.0018],[r*1.040,-.0040]],m:anello},{p:[[r*1.040,-.0040],[r*1.030,-.0085],[r*1.005,-.0090],[r*.970,-.0094]],m:3}],{seg})
  if(lite)proiettore(mesh,[x,y,z+.0060],r)
  else{
    // A sealed beam: silvered bowl, a bulb with its metal cap in the focus, and the pressed glass before it as a row of ribs. Between the ribs one sees in, so bowl and bulb
    // move behind them. Lit are the bulb and the crests of the ribs; the crests are wide in the middle and thin outside, that makes the hot heart and the dim rim.
    const z0=z+.0060,am=.990,cup=VETRO,p=2*am/n,L=a=>sqrt(max(0,am*am-a*a)),bordo=.985,fondo=.78,xw=min(fondo,(pozzo-.004)/r)
    giro3(mesh,[x,y,z0],d,[{p:Array.from({length:19},(_,j)=>{const q=bordo*pow(1-j/18,.92);return [q*r,-(.012+xw*(1-(q/bordo)**2))*r]}),m:55}],{seg})
    const f=xw-bordo*bordo/(4*xw)*.92 // (how deep the filament stands: the focus of the bowl)
    giro3(mesh,[x,y,z0],d,[{p:[[.050,-xw*.985],[.050,-f-.13]].map(([a,b])=>[a*r,b*r]),m:4},{p:Array.from({length:11},(_,j)=>{const q=PI*j/10;return [.128*r*sin(q)*(1-.10*cos(q)),(-f-.125*cos(q))*r]}),m:10}],{seg:32})
    giro3(mesh,[x,y,z0],d,[{p:[[.098,-f+.060],[.112,-f+.064],[.118,-f+.110],[.112,-f+.150],[.094,-f+.176],[.060,-f+.192],[0,-f+.198]].map(([a,b])=>[a*r,b*r]),m:4}],{seg:36});for(const q of [.5,2.6,4.7])asta(mesh,[x+.108*r*cos(q),y+.108*r*sin(q),z0+(f-.08)*r],[x+.108*r*cos(q),y+.108*r*sin(q),z0+(f+.22)*r],.0011,4,{seg:8})
    const N=22,hw=.385,vert=(a,b,t,m)=>mesh.vert([x+a*r,y+b*r,z0-(cup*(1-a*a-b*b)+.018*(1-t*t)-.012-.024*smoothstep(.90,.985,hypot(a,b)))*r],norm([-.62*a+.50*t,-.62*b,-1]),m) // (what a rib shows is the bowl behind it, spread out: sky below, road above)
    for(let k=0;k<n;k++){const ac=-am+p*(k+.5),l0=L(ac)
      const luce=b=>min(.92,.16+.86*exp(-4.2*(ac*ac+b*b))),su=(i,m,t)=>{const e=2*i/N-1,q=t(l0*e),a=ac+q*hw*p,b=L(a)*e;return vert(a,b,q,m)}
      for(const [m,ts] of [[55,[b=>-1,b=>-.5-.5*luce(b),b=>-luce(b)]],[10,[b=>-luce(b),b=>-.4*luce(b),b=>.4*luce(b),b=>luce(b)]],[55,[b=>luce(b),b=>.5+.5*luce(b),b=>1]]]){
        const c=ts.map(t=>Array.from({length:N+1},(_,i)=>su(i,m,t)));for(let j=1;j<c.length;j++)for(let i=0;i<N;i++){const A=c[j-1],B=c[j];mesh.idx.push(A[i],B[i+1],B[i],A[i],A[i+1],B[i+1])}}
    }
    // three pips of clear glass by which the lamp was set (as lit lens, finish 10, they were white beads)
    for(const q of [PI/2+.35,PI*7/6+.10,-PI/6-.10]){const a=.74*cos(q),b=.74*sin(q);giro3(mesh,[x+a*r,y+b*r,z0-(cup*(1-a*a-b*b)+.004)*r],norm([2*cup*a,2*cup*b,-1]),[{p:[[.028,0],[.0265,.010],[.020,.018],[.010,.022],[0,.023]].map(([c,h])=>[c*r,h*r]),m:55}],{seg:14})}
  }
  if(!lite)for(const q of [PI/2,PI/2+2.094,PI/2-2.094])K.vite(mesh,[x+r*1.084*cos(q),y+r*1.084*sin(q),z-.0042],d,.0030,{mat:47,q})
  giro3(mesh,[x,y,z],[0,0,1],[{p:[[r*1.125,pozzo-.002],[r*.90,pozzo+.022],[r*.42,pozzo+.040],[0,pozzo+.042]],m:43}],{seg:lite?16:32})
}
const VETRO=.22 // (how far the glass of a lamp bulges, in parts of its radius)
// Mirror of the time: a chromed head with a rolled edge on a foot like a wing. Returns the boxes that forme() asks for.
function specchio69(mesh,lato,{z,y,w=.070,h=.045,lite}){
  const parti=[]
  for(const s of [-1,1]){
    const da=mesh.count,hd=lato(z,y-.078),xd=hd?hd.p[0]:.84,yd=hd?hd.p[1]:y-.078,cx=xd+.030+w,cz=z+.024
    // the foot: an oval plate on the door, a neck that leans out
    telo(mesh,lite?14:28,lite?5:9,(u,v)=>{const q=2*PI*u,k=[[1.35,-.003],[1.35,.0025],[1.22,.0050],[.92,.0072]][min(3,round(v*(lite?5:9)))],i=round(v*(lite?5:9)),n=lite?5:9;if(i<=3)return [s*(xd+k[1]),yd+.0135*k[0]*sin(q),cz-.020+.030*k[0]*cos(q)];const t=(i-3)/(n-3);return [s*mix(xd+.0072,cx-w*.62,t),mix(yd,y-h*.55,t*t*.4+t*.6)+.0115*mix(1,.85,t)*sin(q),cz-.020+.010*t+.026*mix(1,.72,t)*cos(q)]},5,{chiusa:true,verso:p=>[0,(p[1]-mix(yd,y-h*.55,min(1,max(0,(abs(p[0])-xd-.007)/(cx-w*.62-xd-.007)))))*20,(p[2]-cz+.015)*9]})
    const casa=mesh.count,nu=lite?24:52,R=lite?[[0,-.060],[.55,-.050],[.92,-.022],[1,.006],[.985,.0125],[.95,.0125]]:[[0,-.0610],[.24,-.0600],[.46,-.0555],[.66,-.0465],[.82,-.0335],[.93,-.0170],[.985,-.0010],[1,.0080],[.998,.0118],[.985,.0142],[.962,.0142],[.948,.0122],[.944,.0080]]
    const e=q=>pow(pow(abs(cos(q)),3.2)+pow(abs(sin(q)),3.2),-1/3.2),at=(u,[r,d])=>{const q=2*PI*u;return [s*(cx+w*r*cos(q)*e(q)),y+h*r*sin(q)*e(q),cz+d]}
    telo(mesh,nu,R.length-1,(u,v)=>at(u,R[round(v*(R.length-1))]),5,{chiusa:true,verso:p=>[p[0]-s*cx,p[1]-y,(p[2]-cz)*1.2-.004]})
    telo(mesh,nu,2,(u,v)=>at(u,[[lite?.95:.944,.0080],[.55,.0070],[0,.0066]][round(v*2)]),1,{chiusa:true,verso:[0,0,1]})
    if(!lite)K.vite(mesh,[s*(xd+.0072),yd,cz-.042],[s,0,0],.0030,{mat:47,q:1})
    parti.push({from:da,housing:casa,to:mesh.count,box:mesh.bounds(casa,mesh.count)})
  }
  return parti
}
// Pull handle of the time: a bar with a thumb button, on two feet.
function maniglia69(mesh,lato,z,y,lite){
  const at=(s,q,v,h)=>{const a=lato(z+q,y+v);return [s*(a.p[0]+a.n[0]*h),y+v+a.n[1]*h*.4,z+q]}
  for(const s of [-1,1]){
    for(const [q0,l,b] of [[-.066,.020,.0165],[.066,.015,.0140]]){const R=giro([[q0-l,-b],[q0+l,-b],[q0+l,b],[q0-l,b]],{r:.012});cordone(mesh,(u,v)=>at(s,u,v,0),R,[[-.001,-.001],[-.0012,.0022],[-.0040,.0042],[-.0100,.0050]],5,{fuori:[s,0,0]})}
    const nu=lite?14:36,nv=lite?8:18;telo(mesh,nu,nv,(u,v)=>{const t=2*u-1,q=2*PI*v,c=cos(q),w=sin(q),k=pow(max(0,1-pow(abs(t),9)),.5),h=.0265-.0060*t*t-.0165*smoothstep(.72,1,abs(t)),b=(.0098+.0030*smoothstep(-.4,-1,t))*(.35+.65*k),a=.0058*(.35+.65*k);return at(s,t*.083,b*w,h+a*c)},5,{verso:p=>{const a=lato(p[2],y);return [s*(abs(p[0])-a.p[0]-.021)*60,(p[1]-y)*60,0]}})
    const o=at(s,-.066,.0005,.0268);giro3(mesh,o,[s,0,0],[{p:[[.0082,-.004],[.0082,.0020],[.0070,.0034],[.0040,.0040],[0,.0041]],m:5}],{seg:lite?10:22});if(!lite)K.serratura(mesh,at(s,-.105,-.002,0),lato(z-.105,y).n.map((c,i)=>i?c:s*c),{r:.0085,mat:5})
  }
}
// Scoop on the bonnet: it sits on the engine and comes through a hole; dark mouth with a net and a rib, letters on its flanks.
function presaCofano(mesh,su,{z0,z1,w0,w1,h,lite}){
  const nu=lite?16:40,nv=lite?10:26,largo=v=>mix(w0,w1,smoothstep(.1,1,v))*(1-.10*pow(1-v,6)),H=v=>h*(.90+.10*smoothstep(0,.18,v))*mix(1,.20,smoothstep(.24,1,v)),e=t=>pow(max(0,1-pow(abs(t),4.2)),1/2.6)
  const f=(u,v)=>{const t=2*u-1,x=largo(v)*t*(1+.045*(1-pow(abs(t),8))*0),z=mix(z0,z1,v)+.020*(1-v)*t*t;return [x,su(x,z)-.012+(H(v)+.012)*e(t),z]}
  telo(mesh,nu,nv,f,69,{verso:p=>[p[0]*1.5,.4,0]})
  const g=(k,d,o=0)=>u=>{const a=f(u,0),b=su(a[0],a[2])-.012;return [a[0]*k,b+(a[1]-b)*d-o,a[2]]}
  // lip: rolled in, then the throat
  const L=[[1,1,0,0],[.9985,.994,.0,-.0030],[.992,.975,0,-.0046],[.982,.950,0,-.0030],[.976,.930,0,.004],[.972,.920,0,.055]];telo(mesh,nu,L.length-1,(u,v)=>{const [k,d,o,dz]=L[round(v*(L.length-1))],p=g(k,d,o)(u);p[2]+=dz;return p},(u,v)=>v>.8?43:69,{verso:p=>[0,-.4,-1],buio:.8})
  telo(mesh,nu,4,(u,v)=>{const a=f(u,0),b=su(a[0],a[2])-.012,Y=(a[1]-b)*.920;return [a[0]*.972,b+Y*(1-v),a[2]+.052]},67,{verso:[0,0,-1],buio:.6})
  telo(mesh,nu,3,(u,v)=>{const a=f(u,0),k=round(v*3);return [a[0]*.985,su(a[0]*.985,a[2]+.03)+[-.012,.0030,.0044,.0044][k],a[2]+[-.0040,-.0036,.0010,.0600][k]]},51,{verso:[0,1,-.4],buio:.8})
  if(!lite){const y0=su(0,z0),y1=f(.5,0)[1];blocco(mesh,[0,(y0+y1)/2-.004,z0+.022],[.0035,(y1-y0)/2-.002,.020],.0022,51,{n:1})
    // a seam round its foot, screws, the lid held by a wing nut
    for(const s of [-1,1])for(const v of [.22,.62]){const a=f(s<0?.022:.978,v);K.vite(mesh,[a[0]+s*.0006,a[1]-.001,a[2]],[s,.25,0],.0034,{mat:47,q:v*9})}
    const p=f(.5,.40);giro3(mesh,[0,p[1]-.0005,p[2]],[0,1,0],[{p:[[.0200,0],[.0194,.0022],[.0120,.0030],[.0085,.0068],[.0060,.0082],[0,.0084]],m:47}],{seg:26});blocco(mesh,[0,p[1]+.0085,p[2]],[.0165,.0045,.0022],.0018,47,{n:1})}
  return f
}
// Louvres over the rear window: slats that lie level between two rails, hinged under the roof.
function lamelle(mesh,Q,{z0,z1,n,xw,lite}){
  const su=(x,z)=>Q.sopra(x,min(z,1.655))?.p[1]??Q.sopra(x*.96,min(z,1.640))?.p[1]??1
  for(let k=0;k<n;k++){const z=mix(z0,z1,k/(n-1)),w=xw(z),a=.056,nu=lite?8:30
    const S=lite?[[-1,.0000],[.93,.0000],[1,-.0040],[.93,-.0062],[-1,-.0030]]:[[-1,-.0012],[-.985,.0002],[-.5,.0030],[.2,.0050],[.80,.0046],[.93,.0036],[.985,.0012],[1,-.0024],[.985,-.0058],[.94,-.0072],[.90,-.0058],[.88,-.0012],[.2,.0024],[-.5,.0004],[-.985,-.0024]],m=S.length
    const P=(i,t)=>{const x=t*w,[c,h]=S[i%m],b=su(x,z-a)+.021;return [x,b+h-.0085*(c+1)*.5,z+a*c-.012*t*t]}
    telo(mesh,m,nu,(u,v)=>P(round(u*m),2*v-1),51,{chiusa:true,verso:p=>{const x=p[0],b=su(x,z-a)+.021;return [0,p[1]-(b-.0045),(p[2]-z)*.02]}})
    for(const s of [-1,1]){const c=[s*w,su(s*w,z-a)+.0168,z-.012];blocco(mesh,c,[.0016,.0085,a*.98],.0008,51,{n:1})}
  }
  for(const s of [-1,1]){
    const giu=[];for(let k=0;k<=(lite?5:14);k++){const z=mix(z0-.075,z1+.060,k/(lite?5:14)),x=xw(z)+.004;giu.push([s*x,su(x,z)+.0125,z])}
    tubo(mesh,giu,0,51,{prof:[[-.007,-.009],[.007,-.009],[.007,.009],[-.007,.009]],su:[0,1,0],R:0})
    if(!lite){for(const x of [.19]){const c=[];for(let k=0;k<=12;k++){const z=mix(z0-.070,z1+.050,k/12);c.push([s*x,su(x,z)+.0125,z])}tubo(mesh,c,0,51,{prof:[[-.0045,-.008],[.0045,-.008],[.0045,.008],[-.0045,.008]],su:[0,1,0],R:0})}
      // hinge above, latch below with its rubber foot
      const zt=z0-.082,x=.30;blocco(mesh,[s*x,su(x,zt)+.0050,zt],[.030,.0032,.016],.002,51,{n:1});asta(mesh,[s*(x-.030),su(x,zt)+.0120,zt+.012],[s*(x+.030),su(x,zt)+.0120,zt+.012],.0050,47,{seg:12});for(const d of [-1,1])K.vite(mesh,[s*x+d*.018,su(x,zt)+.0082,zt-.004],[0,1,-.3],.0032,{mat:47,q:d})
      const zb=z1+.058,xb=.34;blocco(mesh,[s*xb,su(xb,zb)+.0110,zb],[.012,.0110,.011],.003,40,{n:1});blocco(mesh,[s*xb,su(xb,zb)+.0240,zb+.004],[.016,.0028,.016],.0015,47,{n:1})}
  }
}
// Pin of the bonnet: plate, pin, hair clip, a cable to its screw.
function spina(mesh,su,x,z,s){
  const h=su(x,z);if(!h)return;const p=h.p,n=h.n
  giro3(mesh,[p[0],p[1]-.0004,p[2]],n,[{p:[[.0270,0],[.0262,.0022],[.0236,.0032],[.0110,.0036],[.0100,.0052],[.0072,.0056]],m:5}],{seg:30});asta(mesh,[p[0],p[1]-.002,p[2]],[p[0],p[1]+.0300,p[2]],.0056,47,{seg:14});giro3(mesh,[p[0],p[1]+.0295,p[2]],[0,1,0],[{p:[[.0056,0],[.0046,.0030],[0,.0042]],m:47}],{seg:14})
  const y=p[1]+.0165,c=[];for(let k=0;k<=16;k++){const q=PI*(1.12*k/16-.06)-PI/2;c.push([p[0]+.0110*cos(q)+.010,y,p[2]+.0110*sin(q)])}tubo(mesh,[[p[0]-.022,y,p[2]-.0072],[p[0]-.006,y,p[2]-.0064],...c.slice(1,-1),[p[0]-.004,y,p[2]+.0066],[p[0]-.024,y,p[2]+.0078]],.0014,47,{seg:6,R:0})
  const v=su(x-s*.030,z-.115);if(v){giro3(mesh,v.p,v.n,[{p:[[.0070,0],[.0062,.0026],[0,.0034]],m:47}],{seg:14});tubo(mesh,Array.from({length:15},(_,k)=>{const t=k/14,a=su(mix(x+s*.022,x-s*.030,t)+s*.016*sin(PI*t),mix(z,z-.115,t));return [a.p[0],a.p[1]+mix(.0165,.0030,min(1,t*2.6)),a.p[2]]}),.0014,51,{seg:6,R:0})}
}
// Below: a pan with the engine showing in front, behind it the live axle on its leaf springs, the shaft, the tank in its straps, two pipes into a silencer that lies across.
function sottoStalla(mesh,S,lite){
  const [za,zp]=S.axles,sg=lite?8:18,R=S.R,giuS=[0,-1,0]
  // wells
  for(const z0 of S.axles)for(const s of [-1,1]){
    const dietro=z0>0,n=S.quadro,r=S.Ra+.005,xi=dietro?.585:.440,fine_=dietro?.468:min(S.sotto(z0),S.sotto(z0-r*.9),S.sotto(z0+r*.9))-.003,y0=min(S.sotto(z0),S.sotto(z0-r*.9),S.sotto(z0+r*.9))-.003
    const at=u=>{const q0=-Math.asin(min(.98,(S.ya-y0)/r)),q=mix(q0,PI-q0,u),c=cos(q),w=sin(q),k=r*pow(pow(abs(c),n)+pow(abs(w),n),-1/n);return [z0+k*c,max(y0,S.ya+k*w)]},nu=lite?18:40
    telo(mesh,nu,4,(u,v)=>{const [z,y]=at(u);return [s*mix(S.X(z,max(y,S.sotto(z)+.03))-.024,xi,v),y,z]},3,{verso:p=>[0,S.ya-p[1],z0-p[2]],buio:.40})
    telo(mesh,nu,4,(u,v)=>{const [z,y]=at(u);return [s*xi,mix(y,min(y,fine_),v),z]},3,{verso:[s,0,0],buio:.35})
  }
  // over the axle and under the boot: the floor lies high, walls round it
  const z0=.700,z1=2.150,xf=.600,yF=z=>.468-.030*smoothstep(1.75,1.95,z),gu=z=>S.sotto(z)+.004
  telo(mesh,lite?6:16,lite?8:26,(u,v)=>{const x=mix(-xf,xf,u),z=mix(z0,z1,v);return [x,yF(z)+(lite?0:.0035*pow(abs(cos(x*PI/.10)),6)*smoothstep(.02,.10,v)*smoothstep(.98,.90,v)),z]},3,{verso:giuS,buio:.6})
  for(const s of [-1,1])telo(mesh,lite?6:16,2,(u,v)=>{const z=mix(z0,z1,u);return [s*xf,mix(gu(z),yF(z),v),z]},3,{verso:[-s,0,0],buio:.5})
  for(const [z,d] of [[z0,1],[z1,-1]])telo(mesh,4,2,(u,v)=>[mix(-xf,xf,u),mix(gu(z),yF(z),v),z],3,{verso:[0,0,d],buio:.5})
  // axle: tube, middle with its ribbed cover, brake drums
  const m1=43;tubo(mesh,[[-.665,R,zp],[.665,R,zp]],.0385,m1,{seg:sg});giro3(mesh,[0,R,zp],[0,0,1],[{p:[[.040,-.215],[.052,-.205],[.060,-.150],[.092,-.100],[.120,-.055],[.128,0]],m:34},{p:[[.128,0],[.1375,.004],[.1380,.014],[.130,.0170],[.112,.052],[.082,.076],[.040,.088],[0,.091]],m:34}],{seg:lite?16:40})
  for(const s of [-1,1]){giro3(mesh,[s*.640,R,zp],[-s,0,0],[{p:[[.135,-.040],[.137,.010],[.128,.022],[.060,.030],[.040,.034]],m:34}],{seg:lite?16:40});giro3(mesh,[s*.13,R,zp],[s,0,0],[{p:[[.085,-.03],[.070,.02],[.050,.05],[.0385,.07]],m:34}],{seg:lite?10:24})}
  if(!lite)for(let k=0;k<10;k++){const q=2*PI*k/10;K.bullone(mesh,[.1245*cos(q),R+.1245*sin(q),zp+.0168],[0,0,1],.013,{mat:36,rond:false,gira:q})}
  // leaves under the axle, clips, bolts over the tube, shackles behind, eyes in front
  const Lm=.655,h=.080,yb=R-.070,nl=lite?2:4,fy=(q,k)=>yb+h*q*q-k*.0072
  for(const s of [-1,1]){const x=s*.520,w=.0310
    for(let k=0;k<nl;k++){const q=k<1?1:1-(k)*.20,N=lite?6:16;tubo(mesh,Array.from({length:N+1},(_,i)=>{const e=(2*i/N-1)*q;return [x,fy(e,k),zp+e*Lm-.02]}),0,34,{su:[0,1,0],R:0,prof:lite?[[-w,-.004],[w,-.004],[w,.004],[-w,.004]]:K.sez(-w,-.0031,w,.0031,.0016)})}
    for(const [q,zo] of [[-1,zp-Lm-.02],[1,zp+Lm-.02]]){const y=fy(1,0)+.012;asta(mesh,[x-w,y,zo],[x+w,y,zo],.0190,34,{seg:lite?8:16});if(q<0)blocco(mesh,[x,y+.050,zo-.004],[.040,.055,.032],.006,m1,{n:1});else for(const d of [-1,1])blocco(mesh,[x+d*(w+.006),y+.030,zo+.004],[.0045,.050,.018],.0035,m1,{n:1});if(!lite)K.bullone(mesh,[x+s*(w+.012),y,zo],[s,0,0],.021,{mat:36,h:.011})}
    blocco(mesh,[x,R-.0555,zp-.02+.02],[.040,.0085,.075],.004,34,{n:1});blocco(mesh,[x,yb-nl*.0072-.006,zp],[.046,.0050,.080],.003,34,{n:1})
    if(!lite)for(const d of [-1,1]){const zz=zp+d*.052,g=yb-.052,u=R+.0425;tubo(mesh,[[x-.040,g,zz],[x-.040,u,zz],[x+.040,u,zz],[x+.040,g,zz]],.0062,36,{seg:8,R:.030});for(const e of [-1,1])K.bullone(mesh,[x+e*.040,yb-nl*.0072-.011,zz],giuS,.018,{mat:36,h:.012})}
    // shock absorber, leaning inwards
    const a=[s*.440,R-.048,zp+.055],b=[s*.360,yF(zp+.2)-.004,zp+.215],e=[0,1,2].map(i=>mix(a[i],b[i],.48)),e2=[0,1,2].map(i=>mix(a[i],b[i],.40));asta(mesh,a,e,.0215,30,{seg:lite?8:18});asta(mesh,e2,b,.0265,m1,{seg:lite?8:18});blocco(mesh,a,[.020,.012,.012],.004,34,{n:1})
    // lines of the brakes
    if(!lite)K.tubazione(mesh,[[s*.10,R+.048,zp+.030],[s*.30,R+.0425,zp+.030],[s*.60,R+.0425,zp+.020],[s*.625,R+.030,zp+.030]],.0030,{mat:30,R:.03,seg:6,capi:null})
  }
  // shaft with its joints
  tubo(mesh,[[0,.300,z0-.02],[0,.326,zp-.262]],.0385,42,{seg:sg});for(const [y,z] of [[.3265,zp-.246]]){blocco(mesh,[0,y,z],[.044,.020,.026],.006,34,{n:1});blocco(mesh,[0,y,z+.018],[.020,.044,.022],.006,34,{n:1})}
  // silencer across, pipes over the axle, tips
  const ys=.355,zs=1.800;{const N=lite?14:36,f=(q,x)=>[x,ys+.062*sin(q),zs+.088*cos(q)],X=[[-.372,.60],[-.370,.90],[-.362,1],[.362,1],[.370,.90],[.372,.60]];telo(mesh,N,5,(u,v)=>{const q=2*PI*u,[x,k]=X[round(v*5)];return [x,ys+.062*k*sin(q),zs+.088*k*cos(q)]},36,{chiusa:true,verso:p=>[0,p[1]-ys,p[2]-zs]});for(const s of [-1,1])giro3(mesh,[s*.366,ys,zs],[s,0,0],[{p:[[.055,0],[0,.004]],m:36}],{seg:N});if(!lite)for(const x of [-.20,.20]){telo(mesh,N,1,(u,v)=>{const q=2*PI*u;return [x+(v-.5)*.022,ys+.0635*sin(q),zs+.0895*cos(q)]},47,{chiusa:true,verso:p=>[0,p[1]-ys,p[2]-zs]});blocco(mesh,[x,ys+.085,zs],[.010,.030,.0025],.001,47,{n:1})}}
  for(const s of [-1,1]){
    tubo(mesh,[[s*.215,.285,z0-.03],[s*.215,.290,.86],[s*.235,.418,1.15],[s*.240,.424,1.42],[s*.215,.372,1.64],[s*.215,ys,zs-.05]],.0265,42,{seg:lite?8:16,R:.10})
    tubo(mesh,[[s*.350,ys,zs],[s*.440,ys-.002,zs+.020],[s*.462,.318,2.02],[s*.462,.300,2.24]],.0255,42,{seg:lite?8:16,R:.07})
    if(!lite)K.fascetta(mesh,[s*.462,.309,2.12],[0,-.08,1],.0258,{})}
  // tank: two halves with a seam, ribs, straps, filler hose
  {const zt=2.030,yt=.395,N=lite?1:3;blocco(mesh,[0,yt,zt],[.385,.052,.112],.030,36,{n:N});blocco(mesh,[0,yt+.004,zt],[.398,.0028,.124],.0025,36,{n:1});for(const s of [-1,1]){blocco(mesh,[s*.205,yt-.0532,zt],[.016,.0016,.118],.0012,43,{n:1});if(!lite){blocco(mesh,[s*.205,yt-.010,zt+.1145],[.016,.044,.0016],.0012,43,{n:1});K.bullone(mesh,[s*.205,yt-.038,zt+.1165],[0,0,1],.014,{mat:36})}}if(!lite){asta(mesh,[.10,yt-.0515,zt+.02],[.10,yt-.0585,zt+.02],.010,36,{seg:12});tubo(mesh,[[0,yt+.02,zt+.10],[0,yt+.055,zt+.150],[0,.560,zt+.17]],.021,40,{seg:12,R:.04})}}
  // in front: sump, cross member, arms, bar, rods
  const zq0=-1.900,zq1=-.800,xq=.400;telo(mesh,4,4,(u,v)=>[mix(-xq,xq,u),.470,mix(zq0,zq1,v)],19,{verso:giuS,buio:.4});for(const s of [-1,1])telo(mesh,4,2,(u,v)=>{const z=mix(zq0,zq1,u);return [s*xq,mix(gu(z),.470,v),z]},3,{verso:[-s,0,0],buio:.4});for(const [z,d] of [[zq0,1],[zq1,-1]])telo(mesh,4,2,(u,v)=>[mix(-xq,xq,u),mix(gu(z),.470,v),z],3,{verso:[0,0,d],buio:.4})
  blocco(mesh,[0,.345,-1.30],[.155,.090,.300],.030,34,{n:lite?1:2});blocco(mesh,[0,.268,-1.42],[.120,.045,.150],.020,43,{n:lite?1:2});blocco(mesh,[0,.310,-.92],[.110,.075,.135],.030,32,{n:lite?1:2});tubo(mesh,[[-.40,.262,za+.035],[-.20,.232,za+.035],[.20,.232,za+.035],[.40,.262,za+.035]],.030,m1,{seg:sg,R:.08})
  for(const s of [-1,1]){tubo(mesh,[[s*.30,.250,za+.03],[s*.655,.262,za]],.0185,m1,{seg:lite?6:12});tubo(mesh,[[s*.38,.262,za-.42],[s*.640,.252,za-.03]],.0125,m1,{seg:lite?6:12});tubo(mesh,[[s*.12,.282,za+.150],[s*.640,.300,za+.130]],.0100,34,{seg:lite?6:10});tubo(mesh,[[s*.175,.330,-1.10],[s*.215,.280,-.98],[s*.215,.285,-.77]],.0265,42,{seg:lite?8:16,R:.08})}
  tubo(mesh,[[-.600,.285,za-.05],[-.56,.250,za-.28],[.56,.250,za-.28],[.600,.285,za-.05]],.0105,m1,{seg:lite?6:12,R:.05})
}

// An incision that looks at the triangles of its zone only (a triangle with no corner in it can neither be cut nor split): the same sheet comes out, ten times as fast.
function taglio(f,a){
  const qui=new Int8Array(f.P.length).fill(-1),z=i=>qui[i]<0?(qui[i]=a.zona(f.P[i],f.A[i],f.N[i])?1:0):qui[i],T=f.T,M=f.M,t0=[],m0=[],t1=[],m1=[]
  for(let t=0;t<T.length;t+=3){const i=T[t],j=T[t+1],k=T[t+2];if(z(i)||z(j)||z(k)){t1.push(i,j,k);m1.push(M[t/3])}else{t0.push(i,j,k);m0.push(M[t/3])}}
  f.T=t1;f.M=m1;f.incidi(a);for(let i=0;i<f.T.length;i++)t0.push(f.T[i]);for(let i=0;i<f.M.length;i++)m0.push(f.M[i]);f.T=t0;f.M=m0
}
// The part of a sheet round a line, with corners exactly on it (for strips laid along that line, on the sheet as it was before the knife came).
export function lembo(f,sd,v,zona,fine){
  const g=f.copia(),T=[],M=[];for(let t=0;t<g.T.length;t+=3)if([0,1,2].some(k=>{const i=g.T[t+k];return zona(g.P[i],g.A[i],g.N[i])})){T.push(g.T[t],g.T[t+1],g.T[t+2]);M.push(g.M[t/3])}
  g.T=T;g.M=M;g.incidi({...fine,sd,zona,livelli:[{d:v,h:0,s:0}],bande:[{},{}],tol:.0002});return isolinea(g,sd,v+.00025,zona)
}

export function fast69({lite=false}={}){
  grana.k=lite?.5:1;grana.fuga=19
  const S=stallioneSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||taglio(f,{...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const F=fugaQ(lite,{w:.0050,r:.0036}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles,P=sonde(tub),L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  const sul=(x,z)=>Q.sopra(x,z)??P.sopra(x,z)
  // a bright strip along the line where the field sd has the value v on a sheet
  const tub0=tub.copia(),cap0=cap.copia(),orlo=(f,sd,v,zona,prof,m,{passo=.022,min:corto=.05,o=0,muore=0}={})=>{for(const q of lembo(f,sd,v,zona,fine)){let l=0;for(let i=1;i<q.length;i++)l+=hypot(...[0,1,2].map(j=>q[i].p[j]-q[i-1].p[j]));if(l<corto)continue;const w=pari(q,passo),giu=i=>o-muore*max(smoothstep(2,0,i),smoothstep(2,0,w.length-1-i));for(const s of [1,-1])sweep(mesh,w.map((h,i)=>({p:[s*(h.p[0]+h.n[0]*giu(i)),h.p[1]+h.n[1]*giu(i),h.p[2]+h.n[2]*giu(i)],n:[s*h.n[0],h.n[1],h.n[2]]})),prof,m,{flip:s<0})}}
  const TON=(w,h)=>lite?[[-w,-.001],[-w*.5,h],[w*.5,h],[w,-.001]]:[[-w,-.001],[-w*.92,h*.45],[-w*.62,h*.86],[0,h],[w*.62,h*.86],[w*.92,h*.45],[w,-.001]].map(([a,b])=>[b,a])
  // ---- colours pressed into the sheet: black field between the folds of the bonnet, a band along the fold of the flank
  const pz=x=>-.742+.235*(x/.70)**2,nero=p=>rmax(.030,p[0]-(S.falda(p[2])-.026),-2.196-p[2],p[2]-pz(p[0])+.016),sopraC=p=>p[2]<-.60&&p[1]>.70&&p[0]<.42
  lin(tub,{sd:p=>nero(p)-.0060,zona:sopraC,...taglia(64)});lin(tub,{sd:nero,zona:sopraC,...taglia(69)})
  const hB=z=>mix(.0330,.0170,smoothstep(-.80,.60,z)),yB=z=>S.riga(z)-.0147-hB(z),banda=p=>rmax(.004,abs(p[1]-yB(p[2]))-hB(p[2]),-.930+.35*(p[1]-.70)-p[2],p[2]-.664),fianco=p=>p[0]>.6&&p[2]>-1.02&&p[2]<.74&&p[1]>.62&&p[1]<.80
  lin(tub,{sd:p=>banda(p)-.0065,zona:fianco,...taglia(64)});lin(tub,{sd:p=>banda(p)-.0025,zona:fianco,...taglia(0)});lin(tub,{sd:banda,zona:fianco,...taglia(63)})
  // ---- lips of the wheel openings: a flat hem that stands seven millimetres proud
  for(const z0 of S.axles){const v=p=>pow(pow(abs(p[2]-z0),S.quadro)+pow(abs(p[1]-S.ya),S.quadro),1/S.quadro)-S.Ra
    lin(tub,{sd:v,zona:p=>p[0]>.5&&abs(p[2]-z0)<S.Ra+.12&&p[1]<S.ya+S.Ra+.10,livelli:[{d:.044,h:0,s:0},{d:.030,h:.0016,s:-.26},{d:.022,h:.0052,s:-.30},{d:.014,h:.0066,s:0}],bande:[{},{},{},{},{}]})}
  archiQ(tub,S,fine,{r:.0055,dentro:.050,m:0})
  // ---- the face is one mouth, the lamps stand at its ends; the valance below the bumper with an opening and two turn lamps
  const LX=.655,LY=.596,LR=.0885,FX=.425,FY=.594,FR=.0560
  const bocca=poligono(tondi(doppio([[0,.496],[.772,.496],[.772,.696],[0,.703]]),.070,L?26:7)),davanti=p=>p[2]<-1.9
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>davanti(p)&&p[1]>.44&&p[1]<.76,asse:A,...T({r:.006,prof:.105,muro:43,m:19,buio:.55,sfondo:.5})})
  const presaA=poligono(tondi(doppio([[0,.322],[.330,.322],[.376,.346],[.376,.388],[0,.388]]),.016)),frec=poligono(tondi([[.448,.340],[.606,.340],[.606,.386],[.448,.386]],.010))
  lin(tub,{sd:p=>presaA(p[0],p[1]),zona:p=>davanti(p)&&p[1]<.45,asse:A,...T({r:.007,prof:.055,muro:43,m:67,buio:.45,sfondo:.6})})
  lin(tub,{sd:p=>frec(p[0],p[1]),zona:p=>davanti(p)&&p[1]<.45,asse:A,...T({r:.003,prof:.010,muro:5,m:13,buio:.8,sfondo:1})})
  lin(tub,{sd:p=>p[2]+2.128+.10*(p[1]-.6),zona:p=>p[0]>.6&&p[2]<-1.98&&p[1]<.772&&p[1]>.300,forza:p=>smoothstep(.772,.752,p[1]),...F})
  // ---- the tail: a black panel set back, a filler cap in its middle; reversing lamps in the valance
  const pannello=poligono(tondi(doppio([[0,.590],[.722,.590],[.754,.622],[.754,.812],[.726,.836],[0,.840]]),.022)),dietro=p=>p[2]>2.0
  lin(tub,{sd:p=>pannello(p[0],p[1]),zona:p=>dietro(p)&&p[1]>.54&&p[1]<.90,asse:B,...T({r:.005,prof:.016,muro:51,m:69,buio:.8,sfondo:.95})})
  const retro=poligono(tondi([[.420,.420],[.548,.420],[.548,.468],[.420,.468]],.010));lin(tub,{sd:p=>retro(p[0],p[1]),zona:p=>dietro(p)&&p[1]<.53,asse:B,...T({r:.003,prof:.009,muro:5,m:10,buio:.85,sfondo:1})})
  // side markers
  const lum=(z,y,hx,hy)=>poligono(tondi([[z-hx,y-hy],[z+hx,y-hy],[z+hx,y+hy],[z-hx,y+hy]],.007)),segni=[[-2.012,.586,13],[2.140,.664,7]]
  for(const [z,y,m] of segni){const q=lum(z,y,.046,.0165);lin(tub,{sd:p=>q(p[2],p[1]),zona:p=>p[0]>.5&&abs(p[2]-z)<.16&&abs(p[1]-y)<.08,asse:[1,0,0],...T({r:.0025,prof:.006,muro:5,m,buio:.8,sfondo:1})})}
  // ---- scoop behind the door: the sheet rises to a lip, in front of it a ramp runs in and ends in the dark
  {const labbro=poligono(tondi([[.784,.748],[.784,.852],[.92,.866],[1.24,.866],[1.24,.848],[.94,.768]],.022)),gola=poligono(tondi([[.700,.790],[.700,.822],[.806,.8415],[.806,.7590]],.009)),qui=p=>p[0]>.6&&p[2]>.62&&p[2]<1.36&&p[1]>.68
  lin(tub,{sd:p=>labbro(p[2],p[1]),zona:qui,forza:p=>soffice(1.24,.83,p[2]),largo:.03,livelli:[{d:.008,h:0,s:0},{d:.002,h:.0022,s:-.60},{d:-.008,h:.0118,s:-1.05},{d:-.019,h:.0200,s:-.42},{d:-.030,h:.0222,s:0}],bande:[{},{},{},{},{},{}]})
  lin(tub,{sd:p=>gola(p[2],p[1]),zona:qui,asse:[1,0,0],forza:p=>smoothstep(.696,.798,p[2]),...T({r:.0035,prof:.046,muro:0,m:0,buio:.85,sfondo:.75})})
  tub.colora((m,p)=>m===0&&p[0]>.6&&p[2]>.780&&p[2]<.8095&&p[1]>.755&&p[1]<.846&&p[0]<S.X(p[2],p[1])-.0045&&gola(p[2],p[1])<.0002?19:m)}
  // ---- shut lines
  const porta=poligono(tondi([[-.528,1.4],[-.524,.80],[-.522,.262],[.548,.262],[.612,.42],[.652,.80],[.690,1.4]],.075,8))
  lin(tub,{sd:p=>porta(p[2],p[1]),zona:p=>p[0]>.55&&p[1]>.245&&p[2]>-.7&&p[2]<.85,...F})
  const cof=poligono(tondi(doppio([[0,-2.236],[.640,-2.218],[.694,-2.13],[.722,-1.85],[.738,-1.36],[.738,pz(.738)],[.60,pz(.60)],[.45,pz(.45)],[.30,pz(.30)],[.15,pz(.15)],[0,pz(0)]]),.040))
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<-.42&&p[1]>.70,...F})
  lin(tub,{sd:p=>rmax(.045,p[0]-.676,1.742-p[2]),zona:p=>p[2]>1.66&&p[1]>.846,...F})
  // cowl: a row of slots that breathe for the heater
  if(L){const zc=x=>pz(x)+.050;lin(tub,{sd:p=>{const u=p[0]/.0235,q=abs(u-Math.floor(u)-.5);return rmax(.0025,q*.0235-.0058,abs(p[2]-zc(p[0]))-.0195,.040-p[0],p[0]-.592)},zona:p=>p[1]>.84&&p[0]<.62&&abs(p[2]-zc(p[0]))<.045,largo:.010,fine:.0035,tol:.0003,...tasca({r:.0016,prof:.014,n:1,muro:3,m:19,buio:.6,sfondo:.3})})}
  // the hole of the scoop
  const SC={z0:-1.262,z1:-.822,w0:.190,w1:.138,h:.078},foro=poligono(tondi(doppio([[0,SC.z0-.011],[SC.w0*.90+.002,SC.z0+.010],[SC.w0*.985+.010,SC.z0+.095],[SC.w0+.010,SC.z0+.17],[SC.w1+.013,SC.z1-.050],[SC.w1+.008,SC.z1+.010],[0,SC.z1+.011]]),.012));lin(tub,{sd:p=>foro(p[0],p[2]),zona:p=>p[1]>.8&&p[2]<-.75&&p[2]>-1.36&&p[0]<.3,asse:[0,1,0],...T({r:.004,prof:.030,muro:40,m:19,buio:.5,sfondo:.3})})
  // ---- floor: open over the axle and under the engine
  {const buchi=[[0,.704,.596,2.146],[0,-1.896,.396,-.804]].map(([a,b,w,e])=>poligono([[-w,b],[w,b],[w,e],[-w,e]]));lin(tub,{sd:p=>min(buchi[0](p[0],p[2]),buchi[1](p[0],p[2])),zona:(p,a,n)=>n[1]<-.5&&p[1]<.42&&p[0]<.68,asse:[0,1,0],livelli:[{d:0,h:0,s:0},{d:-.002,h:.006}],bande:[{},{m:3},{m:-1}]})}
  // ---- glass in bright frames
  const cromo=(o={})=>vetroQ({lite,telaio:5,r:.0034,...o}),zB=y=>.600+.12*(1.2-y),zQ=y=>.985-.80*(y-.95),lato=(p,a)=>p[0]>.3&&a[1]<-.05
  const par=(p,a)=>rmax(.035,a[0]+.034,.034-a[2],.012-a[3]),v1=(p,a)=>rmax(.018,.034-a[0],.030-a[2],.014-a[3],p[2]-zB(p[1])+.013),v2=(p,a)=>rmax(.026,zB(p[1])+.015-p[2],.034-a[2],.020-a[3],(p[2]-zQ(p[1]))*.78),lun=(p,a)=>rmax(.045,.075-a[1],.055-a[2],.035-a[3])
  lin(cap,{sd:(p,a)=>max(.022-a[0],.016-a[2],abs(p[2]-zB(p[1]))-.022,.010-a[3]),zona:(p,a)=>lato(p,a)&&abs(p[2]-zB(p[1]))<.08,...taglia(51)})
  lin(cap,{sd:par,zona:(p,a)=>p[2]<.25,...cromo()});lin(cap,{sd:v1,zona:lato,...cromo()});lin(cap,{sd:v2,zona:(p,a)=>p[0]>.3&&a[1]<-.02&&p[2]>.4,...cromo()});lin(cap,{sd:lun,zona:(p,a)=>p[2]>.6&&a[1]>-.1,...cromo()})
  lin(cap,{sd:(p,a)=>rmax(.022,.0150-a[0],.0160-a[2],p[2]-zB(p[1])),zona:(p,a)=>lato(p,a)&&a[3]>.004,...F})
  tub.in(mesh);cap.in(mesh)
  // ---- bright work
  if(L){
    orlo(cap0,par,.0085,(p,a)=>p[2]<.25&&a[3]>.004,TON(.0072,.0052),5);orlo(cap0,lun,.0085,(p,a)=>p[2]>.6&&a[1]>-.1,TON(.0072,.0052),5);orlo(cap0,v2,.0062,(p,a)=>p[0]>.3&&a[1]<-.02&&p[2]>.4,TON(.0046,.0042),5)
    orlo(cap0,(p,a)=>a[3],.0065,(p,a)=>p[0]>.3&&a[0]>.02&&p[2]<.98&&a[1]<-.03&&a[3]<.05,TON(.0060,.0046),5)
    // (the gutter: from the foot of the windscreen pillar up and along the roof to the last window)
    orlo(cap0,(p,a)=>rmax(.030,.004-a[0],.002-a[2]),0,(p,a)=>p[0]>.3&&a[1]<-.03&&p[2]<.96&&a[3]>.010&&a[0]<.9,[[-.001,-.0075],[.0055,-.0070],[.0110,-.0050],[.0118,-.0030],[.0100,-.0022],[.0052,-.0024],[.0044,.0035],[-.001,.0050]],5,{muore:.012})
    orlo(tub0,p=>bocca(p[0],p[1]),.0105,p=>davanti(p)&&p[1]>.44&&p[1]<.76,TON(.0062,.0052),5,{passo:.0075});orlo(tub0,p=>pannello(p[0],p[1]),.0095,p=>dietro(p)&&p[1]>.54&&p[1]<.90,TON(.0050,.0040),5)
    for(const [z,y] of segni){const q=lum(z,y,.046,.0165);orlo(tub0,p=>q(p[2],p[1]),.0024,p=>p[0]>.5&&abs(p[2]-z)<.14&&abs(p[1]-y)<.09,TON(.0040,.0036),5,{passo:.0036})}
    orlo(tub0,p=>frec(p[0],p[1]),.0026,p=>davanti(p)&&p[1]<.45,TON(.0042,.0036),5,{passo:.0040});orlo(tub0,p=>retro(p[0],p[1]),.0026,p=>dietro(p)&&p[1]<.53,TON(.0042,.0036),5,{passo:.0040})
    // (pressed glass in the markers, the turn lamps and the reversing lamps)
    for(const s of [-1,1]){
      for(const [z,y,m] of segni){const q=lum(z,y,.046,.0165);K.prismi(mesh,(u,v)=>{const h=P.lato(u,v,s);return h&&{p:[h.p[0]-s*.0052,h.p[1],h.p[2]],n:h.n}},[z-.0425,z+.0425,y-.0130,y+.0130],(u,v)=>q(u,v)+.0028,m,{tagli:true,piega:.55})}
      K.prismi(mesh,(u,v)=>{const h=P.davanti(s*u,v);return h&&{p:[h.p[0],h.p[1],h.p[2]+.0092],n:h.n}},[.4517,.6023,.3437,.3823],(u,v)=>frec(u,v)+.0028,13,{tagli:true,piega:.60})
      K.prismi(mesh,(u,v)=>{const h=P.dietro(s*u,v);return h&&{p:[h.p[0],h.p[1],h.p[2]-.0082],n:h.n}},[.4237,.5443,.4237,.4643],(u,v)=>retro(u,v)+.0028,10,{tagli:true,piega:.60})
    }
    // sill
    const k0=za+S.Ra+.050,k1=zp-S.Ra-.050,sg=[];for(let k=0;k<=30;k++){const z=mix(k0,k1,k/30),h=P.lato(z,.2505);if(h)sg.push(h)}for(const s of [1,-1])sweep(mesh,sg.map(h=>({p:[s*(h.p[0]+h.n[0]*.0004),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})),TON(.0085,.0056),5,{flip:s<0})
  }
  sottoStalla(mesh,S,lite)
  // ---- face
  const zf=(x,y)=>P.davanti(x,y).p[2],zr=(x,y)=>P.dietro(x,y).p[2]
  Z('grille',()=>{
    const fine_=y=>{const w=abs(y-LY)<LR*1.16?LX-sqrt((LR*1.16)**2-(y-LY)**2):largoA(bocca,y)-.002;return min(w,largoA(bocca,y)-.002)}
    for(let k=0,n=lite?5:10;k<n;k++){const y=mix(.5175,.6830,k/(n-1));const w=!lite&&abs(y-FY)<FR*1.09?sqrt((FR*1.10)**2-(y-FY)**2):0;for(const [xa,xb] of w?[[0,FX-w],[FX+w,fine_(y)]]:[[0,fine_(y)]])due(mesh,P.davanti,tratto([xa,y],[xb,y],lite?6:w?12:24),lite?[[-.022,-.0026],[0,-.0030],[.002,0],[0,.0030],[-.022,.0026]]:[[-.026,-.0014],[-.010,-.0024],[-.0012,-.0030],[.0008,-.0020],[.0012,0],[.0008,.0020],[-.0012,.0030],[-.010,.0024],[-.026,.0014]],51,-.052)}
    for(const x of [.115,.305,.540])due(mesh,P.davanti,tratto([x,.500],[x,.699],5),[[-.012,-.0016],[0,-.0016],[.0008,0],[0,.0016],[-.012,.0016]],51,-.066)
    for(const s of [-1,1])faro(mesh,[s*FX,FY,zf(s*FX,FY)+.030],FR,{lite,pozzo:.045,n:15})
    // horseshoe in the middle, on two pins
    const z=zf(0,.6)+.046;ferro(mesh,(u,v,h)=>({p:[u,.598+v,z-h],n:[0,0,-1]}),.057,5,{lite,d:.0105});if(L)for(const [x,y] of [[-.030,.556],[.030,.556],[0,.640]])blocco(mesh,[x*.9,y,z+.012],[.003,.003,.014],.001,43,{n:1})
  })
  Z('lampF',()=>{for(const s of [-1,1])faro(mesh,[s*LX,LY,zf(s*LX,LY)+.0205],LR,{lite,pozzo:.080})},1)
  // bumper in front: blade, bolts, the irons that carry it
  const g1=giroPiano(P,.500,-2.030,-1,lite?.08:.012);Z('barF',()=>{paraurtiLama(mesh,g1,.4545,t=>[mix(.0315,.0205,pow(t,5)),mix(.0165,.0125,t)],5,{lite});for(const s of [-1,1]){if(L)for(const x of [.300,.590]){const h=g1.reduce((a,b)=>abs(b.x-x)<abs(a.x-x)?b:a);giro3(mesh,[s*h.x,.4495,h.z+h.n[1]*.0385],norm([s*h.n[0],0,h.n[1]]),[{p:[[.0125,-.002],[.0118,.0022],[.0088,.0050],[.0040,.0064],[0,.0066]],m:5}],{seg:22})}{const h=g1.reduce((a,b)=>abs(b.x-.405)<abs(a.x-.405)?b:a);corno(mesh,[s*(h.x+h.n[0]*.036),.4560,h.z+h.n[1]*.036],[s*h.n[0],0,h.n[1]],lite)}blocco(mesh,[s*.36,.452,g1[0].z+.075],[.022,.018,.080],.004,43,{n:1})}})
  Z('plateF',()=>{const z=g1[0].z-.018;targa(mesh,[0,.3710,z],-1);if(L){blocco(mesh,[0,.452,z+.012],[.060,.016,.0022],.001,43,{n:1});for(const s of [-1,1])K.vite(mesh,[s*.090,.4390,z-.0050],[0,0,-1],.0050,{mat:47,q:s})}})
  // chin: a black blade that leans forward
  Z('lip',()=>{
    const y0=.334,g=giroPiano(P,y0,-1.775,-1,lite?.09:.030),G=[...g.slice(1).reverse().map(h=>({x:-h.x,z:h.z,n:[-h.n[0],h.n[1]]})),...g],n=G.length-1,corpo=(k,y)=>{const q=G[k],h=abs(q.n[1])>.7?P.davanti(q.x,y):null;return h?(h.p[2]-q.z)*q.n[1]:abs(q.n[1])>.7?-.03:(()=>{const l=P.lato(q.z,y);return l?(l.p[0]-abs(q.x))*abs(q.n[0]):-.03})()}
    // o: outwards from the sheet at the upper edge, y: height; towards the wheels it dies away
    const Sz=lite?[[.0005,0],[.0045,.002],[.0070,-.04],[.0230,-.128],[.0190,-.130],[.0005,-.04]]:[[-.0020,.0010],[.0036,.0014],[.0050,.0004],[.0056,-.0030],[.0062,-.0300],[.0105,-.0700],[.0190,-.1130],[.0250,-.1290],[.0252,-.1318],[.0226,-.1330],[.0190,-.1310],[.0125,-.1080],[.0040,-.0700],[-.0010,-.0360]],m=Sz.length
    const F_=(i,k)=>{const q=G[k],t=abs(2*k/n-1),e=1-.62*smoothstep(.70,1,t),[o,y]=Sz[i],yy=y0+y*e,oo=mix(o,o*.35+.002,smoothstep(.70,1,t));return [q.x+q.n[0]*oo,yy,q.z+q.n[1]*oo]}
    telo(mesh,m,n,(u,v)=>F_(round(u*m)%m,round(v*n)),26,{chiusa:true,verso:p=>{let b=0,d=9;for(let k=0;k<=n;k++){const e=hypot(G[k].x-p[0],G[k].z-p[2]);if(e<d){d=e;b=k}}const q=G[b],o=(p[0]-q.x)*q.n[0]+(p[2]-q.z)*q.n[1],t=min(1,max(0,(y0-p[1])/.133)),c=.002+.019*t*t;return [q.n[0]*(o-c),0,q.n[1]*(o-c)]}})
    if(L)for(let k=3;k<n-2;k+=6){const q=G[k];K.vite(mesh,[q.x+q.n[0]*.0058,y0-.012,q.z+q.n[1]*.0058],[q.n[0],0,q.n[1]],.0042,{mat:47,q:k})}
  })
  // ---- tail
  const pa=(u,v)=>{const h=P.dietro(u,v);return [u,v,(h?h.p[2]:2.35)-.0160]}
  Z('lampR',()=>{for(const s of [-1,1])for(const x0 of [.408,.534,.660]){const x=s*x0,w=.0480,y0=.626,y1=.804,R=giro([[x-w,y0],[x+w,y0],[x+w,y1],[x-w,y1]],{r:.013})
    cordone(mesh,pa,R,lite?[[.007,-.002],[.007,.012],[-.003,.013],[-.004,.004]]:[[.0070,-.002],[.0074,.0070],[.0062,.0118],[.0036,.0140],[.0006,.0144],[-.0020,.0128],[-.0032,.0095],[-.0036,.0030]],5,{fuori:[0,0,1]})
    lastra(mesh,(u,v)=>{const p=pa(u,v);return [p[0],p[1],p[2]+.0038]},R,{fuori:[0,0,1],r:0,giu:0,m:7,maglia:.3})
    // pressed glass: ribs across, the middle ones over the brake lamp, a bright bead between the two chambers
    const nr=lite?5:13;for(let k=0;k<nr;k++){const y=mix(y0+.0085,y1-.0085,k/(nr-1)),e=(k===0||k===nr-1)?.0050:0,l=(y1-y0-.017)/(nr-1)*.5,m=abs(k-(nr-1)/2)<nr*.26?8:9;const path=[];for(let i=0;i<=(lite?2:6);i++){const u=mix(x-w+.0046+e,x+w-.0046-e,i/(lite?2:6)),p=pa(u,y);path.push({p:[p[0],p[1],p[2]+.0052+.0030*(1-pow(abs(2*i/(lite?2:6)-1),2.4))],n:[0,0,1]})}sweep(mesh,path,lite?[[-.001,-l],[.0028,0],[-.001,l]]:[[-.0012,-l],[.0014,-l*.72],[.0030,-l*.30],[.0032,0],[.0030,l*.30],[.0014,l*.72],[-.0012,l]],m)}
  }},1)
  Z('cap',()=>{const h=pa(0,.715),z=h[2];giro3(mesh,[0,.715,z],B,[{p:[[.0790,-.002],[.0790,.0050],[.0760,.0085],[.0715,.0095],[.0700,.0085]],m:5},{p:[[.0700,.0085],[.0690,.0150],[.0672,.0190],[.0640,.0212],[.0600,.0212],[.0580,.0190]],m:5},{p:[[.0580,.0190],[.0560,.0184],[.0300,.0196],[0,.0200]],m:51}],{seg:lite?26:64});ferro(mesh,(u,v,d)=>({p:[u,.715+v,z+.0194+d],n:[0,0,1]}),.0330,5,{lite,d:.0040});if(L)for(let k=0;k<20;k++){const q=2*PI*k/20;blocco(mesh,[.0672*cos(q),.715+.0672*sin(q),z+.0165],[.0022,.0040,.0040],.0012,5,{R:[[sin(q),-cos(q),0],[cos(q),sin(q),0],[0,0,1]],n:1})}})
  const g2=giroPiano(P,.560,2.105,1,lite?.08:.016);Z('barR',()=>{paraurtiLama(mesh,g2,.5385,t=>[mix(.0315,.0205,pow(t,5)),mix(.0155,.0125,t)],5,{lite});for(const s of [-1,1]){if(L)for(const x of [.300,.600]){const h=g2.reduce((a,b)=>abs(b.x-x)<abs(a.x-x)?b:a);giro3(mesh,[s*h.x,.5335,h.z+h.n[1]*.0375],norm([s*h.n[0],0,h.n[1]]),[{p:[[.0125,-.002],[.0118,.0022],[.0088,.0050],[.0040,.0064],[0,.0066]],m:5}],{seg:22})}{const h=g2.reduce((a,b)=>abs(b.x-.400)<abs(a.x-.400)?b:a);corno(mesh,[s*(h.x+h.n[0]*.036),.5400,h.z+h.n[1]*.036],[s*h.n[0],0,h.n[1]],lite)}blocco(mesh,[s*.36,.536,g2[0].z-.075],[.022,.018,.080],.004,43,{n:1})}})
  Z('plateR',()=>{const z=max(zr(0,.42)+.012,g2[0].z-.010);targa(mesh,[0,.4130,z],1);if(L){for(const s of [-1,1])K.vite(mesh,[s*.090,.4810,z+.0050],B,.0050,{mat:47,q:s});for(const s of [-1,1])blocco(mesh,[s*.070,.5020,z+.004],[.012,.006,.010],.003,5,{n:1})}})
  for(const s of [-1,1])Z('tip',()=>{for(const x of [.434,.492]){giro3(mesh,[s*x,.300,2.395],B,[{p:[[.0275,-.150],[.0285,-.050],[.0290,-.006],[.0284,-.0008],[.0264,.0006],[.0246,-.0012]],m:61},{p:[[.0246,-.0012],[.0240,-.030],[.0236,-.120]],m:19},{p:[[.0236,-.120],[0,-.120]],m:19}],{seg:lite?16:36})}blocco(mesh,[s*.463,.300,2.235],[.052,.024,.030],.018,42,{n:1})},1)
  // ---- sides
  const mir=Z('mirror',()=>specchio69(mesh,(z,y)=>P.lato(z,y),{z:-.352,y:.936,lite}),1)
  maniglia69(mesh,(z,y)=>P.lato(z,y),.472,.8020,lite)
  if(L)Z('aerial',()=>{const h=P.sopra(.795,-1.02);K.antenna(mesh,[h.p[0],h.p[1]-.001,h.p[2]],{l:.78,n:[.04,1,.16],cade:.05,mat:47,molla:false})})
  // ---- on top
  Z('scoop',()=>{const f=presaCofano(mesh,(x,z)=>P.sopra(x,z).p[1],{...SC,lite});for(const s of [-1,1]){const pt=(u,v)=>{const z=-1.075-s*u,k=(z-SC.z0)/(SC.z1-SC.z0),alt=f(.5,k)[1]-P.sopra(0,z).p[1]+.012,e=min(.97,max(.02,(.0385+v)/alt)),t=pow(1-pow(e,2.6),1/4.2);return f(.5+.5*s*t,k)},at=(u,v)=>{const p=pt(u,v),a=pt(u+.004,v),b=pt(u,v+.004),A=[0,1,2].map(i=>a[i]-p[i]),C=[0,1,2].map(i=>b[i]-p[i]);let n=norm([A[1]*C[2]-A[2]*C[1],A[2]*C[0]-A[0]*C[2],A[0]*C[1]-A[1]*C[0]]);if(n[0]*s<0)n=n.map(c=>-c);return {p:[0,1,2].map(i=>p[i]+n[i]*.0004),n}};if(L)scritta(mesh,'418',.0270,at,50,{passo:.40,peso:.14,t:.0026})}})
  for(const s of [-1,1])if(L)spina(mesh,P.sopra,s*.560,-2.060,s)
  if(L)bollini(mesh,Q.sopra,[-.455,-.430])
  Z('slats',()=>lamelle(mesh,Q,{z0:.985,z1:1.545,n:6,xw:z=>mix(.462,.540,smoothstep(.95,1.60,z)),lite}))
  const W=(a,b,c)=>K.tergi(mesh,(u,v)=>sul(u,v)?.p??[u,.93,v],{perno:a,lama:[b,c],fuori:[0,1,-.6],mat:47,k:.82})
  if(L){Z('wiperL',()=>W([.030,-.640],[-.560,-.478],[-.150,-.575]));Z('wiperR',()=>W([.520,-.560],[-.060,-.560],[.345,-.548]))}
  // ---- letters
  {const o={passo:.95,peso:.135,t:.0040},w=(u,v)=>alza(P.dietro(u,.8810+v),.0004);if(L)scritta(mesh,'STALLION',.0340,w,50,o)
  for(const s of [-1,1]){const su=(z,y)=>(u,v)=>{const q=P.lato(z-s*u,y+v);return q&&{p:[s*q.p[0],q.p[1],q.p[2]],n:[s*q.n[0],q.n[1],q.n[2]]}};K.parola(mesh,su(-.715,yB(-.715)),'STALLION 69',lite?.030:.0315,[[64,0,lite?.0022:.0008]],{penna:.17,passoL:.30,largo:1.0,...lite?{passo:.3}:{}})}}
  const wm=ruotaStalla(S,lite),parts=finito(mesh,wm,S,lite)
  grana.fuga=0
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.298,lip:1.25,hatch:1.66,cowl:-.60,yCowl:.925,start:.05,end:.86}),luogo:[.90,.50,1.15,-.15,1.25,.64]},rim:[.200,.1125,5],calipers:.76}
}
// Shade, thinning, then the road: a film of dirt low on the flanks, more in the spray behind the wheels.
const sulPratico=new Set([0,3,26,34,36,42,43,50,51])
function finito(mesh,wm,S,lite){
  const giri=lite?{}:ordina(mesh)
  if(process.env.BOZZA){for(const g of [mesh,wm])for(let k=0;k<g.count;k++)g.occ[k]=round(235*(g.buio?.[k]??1));return giri}
  ombre(mesh,wm,{axles:S.axles,track:S.track,R:S.R})
  const fari=lite?[]:[[.655,.596,.0885],[.425,.594,.0560]]
  const k={fissi:[7,8,9,10,13,55,62,63,64],...lite?{pos:.00040,nor:1.6,occ:20,lungo:.30,opaco:3}:{pos:.00020,nor:.50,occ:22,lungo:(x,y,z,m)=>m===0?.058:.18,opaco:6}}
  sfoltisci(mesh,k);sfoltisci(wm,{...k,lungo:.2});const parti=dopo(mesh,giri),n=mesh.mat.length
  for(let i=0;i<n;i++)if(mesh.mat[i]===55){const x=mesh.pos[3*i],y=mesh.pos[3*i+1],s=x<0?-1:1,q=fari[abs(abs(x)-.655)<.10?0:1];if(!q)continue;const a=(x-s*q[0])/q[2],b=(y-q[1])/q[2],v=norm([2*VETRO*a,2*VETRO*b,-1]),d=min(1,hypot(a,b));let na=round(127*v[0]),nb=round(127*v[1]);if(!na&&!nb)nb=1;mesh.mat[i]=55+256*na;mesh.occ[i]=round(mix(150,238,d*d))+256*nb}
  for(let i=0;i<n;i++){const m=mesh.mat[i];if(m<0||m>255||!sulPratico.has(m))continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2];let f=smoothstep(S.ya+.30,S.ya-.16,y)*.30;for(const za of S.axles){const d=hypot(z-za,y-S.ya),r=(d-S.Ra)/.09;f+=.55*exp(-r*r)*(z>za?1:.45)*smoothstep(S.ya+.36,S.ya-.05,y)}
    if(abs(x)<S.track-.16&&y<S.ya+.20)f+=.45;f=min(1,f);const u=m===43||m===42||m===34?.35:m===36?.3:0
    mesh.mat[i]=m+256*round(127*u);mesh.occ[i]=mesh.occ[i]+256*round(f*(m===0?20:70))}
  return parti
}
export const prova12=(S,d)=>lamiereQ(S,d<.8)

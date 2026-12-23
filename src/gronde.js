// Everything at the roof of a house in Upstate New York, 1870 to 1930 and what was hung on it since: gutters, downspouts, cornices, brackets, roof edges, chimney heads, vents.
// Each function only draws and knows nothing of the game: ({M,X,Y},K,F,u,o,y,{…}); M is seen from 0 to 165 m, X joins it under 95 m, Y under 38 m, and what is finer
// lies on what is coarser and hides it. Runs lie from u-l/2 to u+l/2 on wall frame F, o out of the wall, y up. Shapes: penna.js; colours are linear.
import {L,C} from './real-casa.js'
import {penna,quarto,scegli,lerp,mescola,FOGLIE,RUGGINE,MUSCHIO} from './penna.js'

const BIANCO=[.74,.735,.71],ZINCO=[.4,.41,.42],RAME=[.2,.1,.05],VERDERAME=[.16,.29,.23],FERRO=[.032,.033,.035]
const alzo=(s,d)=>s.map(([a,b])=>[a,b+d])

// Moss: a low cushion of 5 to 7 triangles, p its middle, r its reach, n out of the face it grows on.
export function muschio(g,W,K,p,r,seed,n=[0,0,1]){
  if(!W)return;const h=k=>K.hash(seed*3.1+k,17),S=K.sty(C.TRIM,mescola(MUSCHIO,[.14,.12,.03],h(1)),{seed:seed%200|0}),m=6,a=Math.abs(n[2])>.8?[1,0,0]:[0,0,1],b=[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]]
  const q=(s,t,k)=>[0,1,2].map(i=>p[i]+a[i]*s+b[i]*t+n[i]*k),orlo=[],mz=[q(0,0,r*.42),n,0,0];for(let i=0;i<=m;i++){const t=(i%m)/m*6.283,l=r*(.6+.7*h(i%m+3)),c=Math.cos(t),s=Math.sin(t);orlo.push([q(c*l*1.4,s*l,.001),[0,1,2].map(k=>(a[k]*c+b[k]*s)*.8+n[k]*.6),c*l,s*l])}
  g.rete(W,S,[orlo,orlo.map(()=>mz)])
}

// A gutter on its fascia (o: the board's face, y: the upper rim). M 16, X 0, Y 60 to 90 triangles and 14 a metre.
//   tipo 'K' (the ogee of every aluminium gutter since 1950) | 'mezzo' (half round, galvanised or copper, on straps) · ma, mb 1 where it runs on round a corner (a mitre) · capi which ends are closed
const KFINE=[[0,-.0895],[.079,-.0895],[.083,-.0855],[.083,-.067],[.0865,-.059],[.0955,-.052],[.1075,-.0455],[.1165,-.0365],[.1205,-.025],[.1255,-.0235],[.1255,-.003],[.122,0],[.11,0],[.109,-.012]],KGROSSO=[[0,-.0855],[.0745,-.0855],[.078,-.069],[.114,-.026],[.1165,-.004]]
export function canale({M,X,Y},K,F,u,o,y,{l=5,tipo='K',col,ma=0,mb=0,capi=(ma?'':'a')+(mb?'':'b'),seed=0,foglie=1}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*.73,k),a=-l/2,b=l/2,n=seed%200|0,c=col||(tipo==='K'?scegli([BIANCO,BIANCO,BIANCO,[.12,.075,.05],[.42,.38,.31]],H(1)):scegli([ZINCO,ZINCO,mescola(RAME,VERDERAME,.35)],H(1))),S=K.sty(tipo==='K'?C.TRIM:C.DARK,c,{seed:n}),B=K.sty(C.TRIM,[.075,.055,.03],{seed:n}),ta=(x,z)=>[a-ma*x,x,z],tb=(x,z)=>[b+mb*x,x,z]
  const r=.0625,giro=(R,m)=>Array.from({length:m+1},(_,i)=>{const t=Math.PI*(1+i/m);return [r+Math.cos(t)*R,Math.sin(t)*R-.004]}),gr=tipo==='K'?KGROSSO:giro(r-.004,5),s0=-99 // (a gutter is drawn from the coil on the spot: no butt joints, which the program lays where the length passes 1.9 m)
  g.profilo(M,S,'u',a,b,gr,{ma,mb,capi,s0,spigolo:tipo==='K'?.72:.3});{const [x,z]=gr.at(-1);if(M)g.piano(M,B,[ta(0,-.02),tb(0,-.02),tb(x,z-.004),ta(x,z-.004)],[0,0,1])}
  if(!Y)return
  if(tipo==='K'){g.profilo(Y,S,'u',a-(ma?0:.003),b+(mb?0:.003),KFINE,{ma,mb,capi,s0})
    // sleeves where two lengths meet, with their rivets' worth of dirt below
    for(let t=2.2+1.6*H(2);t<l-.8;t+=3.05){g.profilo(Y,S,'u',a+t-.022,a+t+.022,KFINE.slice(1,11).map(([p,q])=>[p+.0035,q-.0035]),{});g.macchia(Y,S,[a+t+.056,.1255,-.004],[.03,0,0],[0,0,-.019],[0,1,0],[.09,.075,.055],.5)}
  }else{g.profilo(Y,S,'u',a-(ma?0:.003),b+(mb?0:.003),giro(r,10),{ma,mb,capi,spigolo:.3,s0})
    g.tubo(Y,S,[ta(2*r+.004,-.004),tb(2*r+.004,-.004)],.0085,7,{capi:'ab'}) // the rolled bead of its rim
    for(let t=.25;t<l;t+=.78){const p=a+t;g.profilo(Y,S,'u',p-.0125,p+.0125,giro(r+.0045,7),{spigolo:.3});g.piano(Y,S,[[p-.0125,0,.012],[p+.0125,0,.012],[p+.0125,2*r,.0045],[p-.0125,2*r,.0045]],[0,0,1])}}
  if(tipo==='K')for(let i=0;i<l*1.3;i++){const x=a+.05+(l-.1)*H(150+i),k=.2+.4*H(170+i);g.macchia(Y,S,[x,.1275,-.004],[.012+.03*H(190+i),0,0],[0,0,-.019],[0,1,0],[.09,.08,.06],k);if(i%2)g.macchia(Y,S,[x+.01,.083,-.0675],[.015+.03*H(210+i),0,0],[0,0,-.0175],[0,1,0],[.09,.08,.06],k)} // (the dark stripes every white gutter gets)
  // the back wall and the bed of old leaves; some stick out over the rim, moss in its shady ends
  g.piano(Y,B,[ta(.001,-.012),tb(.001,-.012),tb(.108,-.02),ta(.108,-.02)],[0,0,1])
  const m=Math.round(l*foglie*(.5+1.8*H(4)));for(let i=0;i<m;i++)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(40+i))),[a+.1+(l-.2)*H(60+i),.035+.07*H(80+i),-.006+.012*H(90+i)],H(100+i)*6,.03+.02*H(110+i),[.3*(H(120+i)-.5),.35,.9])
  if(H(5)<.4)for(let i=0;i<1+4*H(6);i++)muschio(g,Y,K,[a+l*Math.pow(H(130+i),2)+.06,.116,-.001],.016+.018*H(140+i),seed+i)
}

// A downspout from the gutter's outlet down the wall. o: the wall's face, y: the ground at its foot. M 34 to 50, X 26, Y 150 to 250 triangles.
//   h from the ground to the gutter's bottom · sporto how far the outlet hangs before the wall · tipo 'quadro' corrugated 50 by 75 | 'tondo' · piede 'blocco' splash block | 'tubo' runs into the ground | 'gomito' shoe alone · g0 ground at the block
const RIGA=(w,d,k)=>{const q=[];for(const [x0,y0,x1,y1,m] of [[-w,-d,w,-d,k],[w,-d,w,d,2],[w,d,-w,d,k],[-w,d,-w,-d,2]]){const dx=(x1-x0)/m,dy=(y1-y0)/m,lx=Math.hypot(dx,dy),nx=dy/lx,ny=-dx/lx;for(let i=0;i<m;i++)for(const [t,p] of [[.14,0],[.3,-.0045],[.7,-.0045],[.86,0]])q.push([x0+dx*(i+t)+nx*p,y0+dy*(i+t)+ny*p])}return q}
export function pluviale({M,X,Y},K,F,u,o,y,{h=3,sporto=.42,tipo='quadro',col,piede='blocco',seed=0,liscio=false}={}){
  const H=k=>K.hash(seed+u*1.13,k),n=seed%200|0,c=col||BIANCO,tondo=tipo==='tondo',S=K.sty(tondo?C.DARK:C.TRIM,c,{seed:n,g:y}),g=penna(K,F,u,o,y),d=tondo?.04:.025,w=tondo?.04:.0375,m=.022+d,top=h-.07,sl=(sporto-m)*.75,low=piede==='tubo'?.0:.2
  const via=[];if(sporto>m+.05)via.push([0,sporto,h+.02],[0,sporto,top],[0,m,top-sl]);else via.push([0,m,h+.02]);via.push([0,m,low]);if(piede!=='tubo')via.push([0,m+.15,low-.1])
  const sez=(a,b)=>tondo?g.cerchio(a,8,.5):[[-a,-b],[a,-b],[a,b],[-a,b]];g.condotto(M,S,via,sez(w-.004,d-.004),[1,0,0],{s0:-99,spigolo:tondo?.3:2,curva:tondo,capi:piede==='tubo'?'':'b'})
  if(X&&piede==='blocco'){ // a splash block of cast concrete: a trough that opens towards the garden, sunk a little into the grass
    const q=K.sty(L.CONCRETE,[.36,.345,.315],{seed:n,g:y,paint:1}),a=m+.04,b=a+.62,e=.14,f=.17,z=.012
    const sz=(o_,w_,r_,k,h_,t)=>[[-w_,o_,-.03],[-w_,o_,h_],[-w_+r_,o_,h_],[-w_+k,o_,t],[w_-k,o_,t],[w_-r_,o_,h_],[w_,o_,h_],[w_,o_,-.03]];g.fascia(X,q,sz(a,e,.03,.045,.09,.042),sz(b,f,.026,.04,.052,z),-1,[[0,-1,0],[0,1,0]])
    g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(7))),[.03,a+.3,.034],H(8)*6,.045);g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(9))),[-.05,a+.42,.026],H(10)*6,.038)}
  if(!Y)return
  // the corrugated skin of the long drop, plain ones round the bends, sleeves at the joints
  const F_=tondo?g.cerchio(w+.0005,14):liscio?null:RIGA(w+.0035,d+.0035,4),R=sez(w+.0005,d+.0005),i=via.length-(piede==='tubo'?2:3),A=[0,m,via[i][2]-.08],E=[0,m,via[i+1][2]+(piede==='tubo'?0:.08)]
  g.condotto(Y,S,[A,E],F_||R,[1,0,0],{s0:-99,spigolo:tondo?.3:.8,curva:false});g.condotto(Y,S,[...via.slice(0,i+1),A],R,[1,0,0],{s0:-99,spigolo:tondo?.3:2});if(piede!=='tubo')g.condotto(Y,S,[E,via.at(-2),[0,m+.1535,low-.1023]],R,[1,0,0],{spigolo:tondo?.3:2,capi:'b'})
  const cinta=(z,b,t)=>{const q=tondo?g.cerchio(w+.004+t,14):sez(w+.0058+t,d+.0058+t);g.condotto(Y,S,[[0,m,z+b],[0,m,z]],q,[1,0,0],{spigolo:tondo?.3:2,capi:'ab'})}
  cinta(A[2]-.03,.055,.001);if(piede!=='tubo')cinta(E[2]-.025,.055,.001);if(via.length>4)g.condotto(Y,S,[[0,sporto,h+.01],[0,sporto,h-.035]],sez(w+.0055,d+.0055),[1,0,0],{spigolo:tondo?.3:2,capi:'b'});const zc=h>4.2?lerp(A[2],E[2],.5):-9;if(zc>0)cinta(zc,.045,.001)
  // straps with their ears on the wall; a streak of rust or dirt under each
  for(let z=.62;z<A[2]-.25;z+=1.75){if(Math.abs(z-zc)<.1)continue;g.tavola(Y,S,-w-.012,w+.012,m,m+d+.0095,z,z+.026,.002,'lrtd');for(const s of [-1,1]){const x=s*(w+.026);g.tavola(Y,S,x-.022,x+.022,0,.004,z,z+.026,.0015,s>0?'rtd':'ltd');g.tornito(Y,K.sty(C.DARK,[.12,.1,.085]),[x,.004,z+.013],[0,1,0],[[.005,0],[.004,.0025],[0,.003]],5)}}
}

// A saw-cut or planed bracket under an eave, a hood, a shop's cornice. u: its middle, o: the wall, y: its top. M 6, X 40 to 60, Y 60 to 130 triangles.
//   w thick, sporto how far it reaches, alto how high · tipo 0 ogee, 1 double scroll with a turned drop, 2 straight brace with a chamfer (porches, barns), 3 quarter round (Greek Revival)
const MENSOLE=[
  (s,h)=>[[0,0],[s,0],[s,-.12*h],...quarto(s,-.12*h,s*.62,-.36*h,4).slice(1),...quarto(s*.62,-.36*h,s*.36,-.52*h,3,1).slice(1),[s*.36,-.6*h],...quarto(s*.36,-.6*h,.05,-h*.98,5).slice(1),[0,-h]],
  (s,h)=>[[0,0],[s,0],[s,-.1*h],[s*.97,-.2*h],[s*.88,-.27*h],[s*.75,-.28*h],[s*.66,-.23*h],[s*.6,-.29*h],[s*.55,-.4*h],[s*.56,-.52*h],[s*.52,-.63*h],[s*.42,-.7*h],[s*.32,-.69*h],[s*.29,-.76*h],[s*.26,-.88*h],[s*.18,-.97*h],[0,-h]],
  (s,h)=>[[0,0],[s,0],[s,-.1*s],[s*.86,-.13*s],[s*.2,-h+.2*s],[s*.2,-h+.03],[s*.14,-h],[0,-h]],
  (s,h)=>[[0,0],[s,0],[s,-.16*h],...quarto(s,-.16*h,.03,-h,6).slice(1),[0,-h]]],NOCCIOLO=[[.36,-.42],[.42,-.42],[.5,-.42],[.15,-.4]]
export function mensola({M,X,Y},K,F,u,o,y,{w=.1,sporto=.34,alto=.5,tipo=0,col=BIANCO,seed=0,goccia=tipo===1}={}){
  const g=penna(K,F,u,o,y),S=K.sty(C.TRIM,col,{seed:seed%200|0}),a=w/2,s=sporto,h=alto,q=MENSOLE[tipo](s,h),i=.012
  if(M){const [x,z]=NOCCIOLO[tipo];g.lastra(M,S,'u',-a+i,a-i,[[0,-.004],[s-.02,-.004],[s-.02,-.09*h],[x*s,z*h],[0,-.88*h]],{facce:'abo',spigolo:2,senza:(k,p,r)=>(p[0]<1e-6&&r[0]<1e-6)||p[1]>-.005&&r[1]>-.005})}
  if(X)g.lastra(X,S,'u',-a,a,q,{facce:'abo',spigolo:.75,senza:(k,p,r)=>(p[0]<1e-6&&r[0]<1e-6)||(p[1]>-1e-6&&r[1]>-1e-6)})
  if(!Y)return
  // the cap it carries, a raised plate on each side, the drop under its nose
  g.profilo(Y,S,'o',0,s+.022,[[-a-.004,-.052],[-a-.014,-.044],[-a-.022,-.03],[-a-.022,-.004]],{});g.profilo(Y,S,'o',0,s+.022,[[a+.022,-.004],[a+.022,-.03],[a+.014,-.044],[a+.004,-.052]].reverse(),{});g.profilo(Y,S,'u',-a-.022,a+.022,[[s+.002,-.052],[s+.01,-.044],[s+.022,-.03],[s+.022,-.004]],{capi:''})
  if(tipo!==2){const c=[s*.36,-.34*h],r=q.map(([x,z])=>[c[0]+(x-c[0])*.62,c[1]+(z-c[1])*.62]).filter((_,k)=>k%2===0||tipo<1);for(const k of [-1,1])g.lastra(Y,S,'u',k*a,k*(a+.007),r,{facce:'b',c:.004})}
  else for(const k of [-1,1])g.piano(Y,S,[[k*(a+.0005),s*.8,-.2*s],[k*(a+.0005),s*.26,-h+.27*s],[k*(a-.012),s*.23,-h+.24*s],[k*(a-.012),s*.8,-.24*s]].map(p=>p),[k,.4,-.4])
  if(goccia)g.tornito(Y,S,[0,s*.8,-.27*h],[0,0,-1],[[.02,-.01],[.02,.008],[.03,.014],[.031,.024],[.016,.034],[.026,.055],[.027,.075],[.012,.098],[0,.102]],8)
}

// Mouldings along the top of a wall. y: their upper edge (the soffit they run under, or the top of a shop's front), o: the wall's face. ma, mb: 1 where they turn an outer corner, -1 an inner one.
//   tipo 'casa'    under the eave of a house: frieze board, bed mould, on richer houses dentils. M 0, X 14, Y 26 and 10 a dentil
//   tipo 'bottega' the pressed-metal or wooden cornice of a brick shop, stands out sporto, with modillions. M 22, X 14 + 10 a modillion, Y 60 and more
const CYMA=(x0,y0,x1,y1,n=4)=>{const mx=(x0+x1)/2,my=(y0+y1)/2;return [...quarto(x0,y0,mx,my,n,1),...quarto(mx,my,x1,y1,n).slice(1)]}
export function cornice({M,X,Y},K,F,u,o,y,{l=6,tipo='casa',alto=tipo==='casa'?.34:.72,sporto=tipo==='casa'?.075:.46,col=BIANCO,dentelli=true,ma=0,mb=0,capi=(ma?'':'a')+(mb?'':'b'),passo=.52,seed=0,g:suolo=-1e4,e:gronda=1e4}={}){
  const g=penna(K,F,u,o,y),S=K.sty(C.TRIM,col,{seed:seed%200|0,e:gronda,g:suolo}),a=-l/2,b=l/2,a1=a-(capi.includes('a')?.004:0),b1=b+(capi.includes('b')?.004:0),fila=(W,d,z0,z1,o0,o1,p,facce='lrtd',c=0)=>{const n=Math.max(1,Math.round(l/p)),q=l/n;for(let i=0;i<n;i++){const x=a+q*(i+.5);g.tavola(W,S,x-d/2,x+d/2,o0,o1,z0,z1,c,facce)}}
  if(tipo==='casa'){
    const s=sporto,z=dentelli?.115:.03
    if(X)g.profilo(X,S,'u',a,b,[[0,-alto],[.03,-alto],[.03,-.07-z],[.03+(dentelli?.012:0),-.07-z],[.03+(dentelli?.012:0),-.055],[s,-.01],[s,0]],{ma,mb,capi})
    if(!Y)return
    g.profilo(Y,S,'u',a1,b1,[[0,-alto-.036],[.018,-alto-.036],[.026,-alto-.03],[.029,-alto-.02],[.041,-alto-.017],[.045,-alto-.01],[.045,-alto+.004],[.0345,-alto+.012]],{ma,mb,capi}) // the bead below the frieze
    g.profilo(Y,S,'u',a1,b1,[[.034,-.071],[.05,-.071],[.05,-.062],...CYMA(.052,-.058,s+.006,-.013,3),[s+.011,-.012],[s+.011,-.0005]],{ma,mb,capi})
    if(dentelli)fila(Y,.044,-.071-.062,-.071,.04,.074,.076,'lrd')
    for(let i=0;i<l/2.4;i++){const x=a+.2+(l-.4)*K.hash(seed+u+i*1.7,5);g.macchia(Y,S,[x,.03,-.075-z],[.03+.04*K.hash(seed+i,6),0,0],[0,0,-(alto-.1-z)*(.5+.4*K.hash(seed+i,7))],[0,1,0],[.16,.15,.12],.35)}
    return
  }
  // a shop's: three fasciae of the architrave, the frieze with panels, modillions, corona, crown mould, and a lead or tin cover that falls outward
  const s=sporto,A=alto,T=K.sty(L.METAL,[.3,.29,.28],{paint:1,seed:seed%200|0}),cor=-.17*A/.72
  g.profilo(M,S,'u',a,b,[[0,-A],[.05,-A],[.05,cor-.13],[.13,cor-.03],[s-.075,cor-.03],[s-.075,cor+.05],[s,-.02]],{ma,mb,capi,tappo:[[0,-A],[.05,-A],[.05,cor-.13],[.13,cor-.03],[s-.075,cor-.03],[s-.075,cor+.05],[s,-.02],[0,.03]]});if(M)g.piano(M,T,[[a-ma*0,0,.03],[b,0,.03],[b+mb*s,s,-.02],[a-ma*s,s,-.02]],[0,0,1])
  if(X){fila(X,.1,cor-.105,cor-.03,.06,s-.17,passo,'lrd');g.profilo(X,S,'u',a,b,[[.05,-A-.0],[.085,-A],[.085,-A+.06],[.05,-A+.075]],{ma,mb,capi})}
  if(!Y)return
  g.profilo(Y,S,'u',a1,b1,[[s-.071,cor-.036],[s-.071,cor+.046],[s-.06,cor+.05],...CYMA(s-.058,cor+.056,s+.004,-.034,4),[s+.009,-.032],[s+.009,-.012],[s-.002,-.008]],{ma,mb,capi}) // corona and crown
  g.profilo(Y,S,'u',a1,b1,[[.05,cor-.2],[.064,cor-.2],...CYMA(.066,cor-.196,.105,cor-.15,3),[.105,cor-.137],[.05,cor-.133]],{ma,mb,capi}) // the bed mould under the modillions
  {const n=Math.max(1,Math.round(l/passo)),q=l/n;for(let i=0;i<n;i++){const x=a+q*(i+.5);g.lastra(Y,S,'u',x-.056,x+.056,[[.06,cor-.0305],[s-.12,cor-.0305],[s-.115,cor-.05],[s-.12,cor-.075],[s-.14,cor-.094],[s-.17,cor-.103],[.2,cor-.118],[.14,cor-.135],[.06,cor-.17]],{facce:'abo',spigolo:.7,senza:(k,p,r)=>(p[0]<.0601&&r[0]<.0601)||p[1]>cor-.031&&r[1]>cor-.031}) // each modillion's scroll
    const w=q-.16,z0=-A+.12,z1=cor-.235;if(w>.1&&z1-z0>.07&&i<n-1){const p=x+q/2;for(const [x0,x1,y0,y1] of [[p-w/2,p+w/2,z0,z0+.022],[p-w/2,p+w/2,z1-.022,z1],[p-w/2,p-w/2+.022,z0+.022,z1-.022],[p+w/2-.022,p+w/2,z0+.022,z1-.022]])g.tavola(Y,S,x0,x1,.05,.064,y0,y1,.004,'lrtd')}}}
  if(dentelli)fila(Y,.05,-A+.079,-A+.115,.05,.075,.085,'lrtd')
}

// The edge of a shingled roof over its fascia, where no gutter hides it: a metal drip edge and the first courses as single shingles. y: the roof's surface at o, which climbs
// inward by pend a metre. M 0, X 8, Y 26 a metre. tetto: the style of the roof's own surface · passo a shingle's width · alto its thickness
export function bordo({M,X,Y},K,F,u,o,y,{l=5,pend=.6,tetto,tipo='asfalto',file=2,sporto=.028,metallo=BIANCO,seed=0}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*.41,k),a=-l/2,b=l/2,S=K.sty(C.TRIM,metallo,{seed:seed%200|0}),R=tetto||K.sty(L.ASPHALT,[.6,.58,.56]),[p,t,e]=tipo==='ardesia'?[.24,.009,.17]:tipo==='scandola'?[.14,.016,.14]:[.305,.007,.14],q=Math.hypot(1,pend)
  g.profilo(X,S,'u',a,b,[[.004,-.05],[.012,-.05],[.012,-.012],[sporto-.004,-.012-sporto*pend*.2],[sporto-.004,.001-sporto*pend]],{capi:'ab',s0:-99});if(!Y)return
  for(let f=0;f<file;f++)for(let x=a-(f%2)*p*.5,i=0;x<b-.02;i++){const w=p*(tipo==='asfalto'?1:.65+.7*H(i*3+f*77)),x0=Math.max(a,x+.0025),x1=Math.min(b,x+w-.0025);x+=w;if(x1-x0<.03)continue
    const d=(tipo==='asfalto'?.002:.012)*(H(i*3+1+f*77)-.5),o0=sporto-f*e/q+d,o1=o0-(e+.02)/q,v=.88+.24*H(i*3+2+f*77),T={...R,col:R.col.map(c=>c*v)},z=(k,h)=>-k*pend+h,s=u+x0,m=f*e
    const k=tipo==='scandola'?.01*(H(i*3+5+f*77)-.5):0;g.piano(Y,T,[[x0,o0+k,z(o0+k,t+.003)],[x1,o0-k,z(o0-k,t+.003)],[x1,o1,z(o1,.0032)],[x0,o1,z(o1,.0032)]],[0,pend,1],[s,m,s+x1-x0,m,s+x1-x0,m+e,s,m+e]);g.piano(Y,T,[[x0,o0+k,z(o0+k,-.004)],[x1,o0-k,z(o0-k,-.004)],[x1,o0-k,z(o0-k,t+.003)],[x0,o0+k,z(o0+k,t+.003)]],[0,1,-.2],[s,0,s+x1-x0,0,s+x1-x0,.02,s,.02])}
}
// The sloping edge of a gable (rake): a crown mould under the shingles, their edge, a bead along the board's foot. From (u,y) at the eave up to (u+l, y+l*pend); a slope that falls:
// pend below 0. (u,y): the roof's surface in the plane o of the rake board's face; d: the board's height, measured plumb. M 0, X 6, Y 40.
export function rampa({M,X,Y},K,F,u,o,y,{l=4,pend=.7,d=.2,tetto,col=BIANCO,ricca=true,cima=true,seed=0}={}){
  const b=Math.atan(pend),g=penna(K,F,u,o,y,{b}),L_=l*Math.hypot(1,pend),S=K.sty(C.TRIM,col,{seed:seed%200|0}),R=tetto||K.sty(L.ASPHALT,[.6,.58,.56]),k={ta:pend,tb:pend,capi:pend*l>0?'a':'b'};d/=Math.hypot(1,pend)
  g.profilo(X,R,'u',0,L_,[[0,-.012],[.03,-.012],[.03,.006],[0,.012]],{...k,ta:pend,tb:pend});if(!Y)return
  g.profilo(Y,R,'u',0,L_,[[.0,-.016],[.037,-.016],[.037,-.0075],[.0345,-.0075],[.0345,.001],[.037,.001],[.037,.0095],[-.05,.0155]],k)
  if(ricca){g.profilo(Y,S,'u',0,L_,[[.0035,-.082],[.009,-.08],...CYMA(.011,-.074,.026,-.03,3),[.031,-.028],[.031,-.0165]],k);g.profilo(Y,S,'u',0,L_,[[0,-d-.004],[.009,-d-.003],[.013,-d+.004],[.013,-d+.012],[.008,-d+.018],[.0035,-d+.02]],k)}
  else g.profilo(Y,S,'u',0,L_,[[.0035,-.052],[.016,-.05],[.018,-.047],[.018,-.0165]],k)
}

// The head of a brick chimney from its neck up: corbelled courses, a mortar crown with a wash, clay flues or a cap. u,o: its middle, y: the top of the brickwork, a and b: half its size
// along u and o. M 36, X 30 to 60, Y 170 to 330. cappa 'cotto' clay flues | 'metallo' a hood | 'pietra' a slab of bluestone on brick feet · n flues · denti a course of bricks set as teeth
export function comignolo({M,X,Y},K,F,u,o,y,{a=.34,b=.48,n=b>.42?2:1,cappa='cotto',denti=true,col=[1,.92,.86],mat=L.BRICK,seed=0,e:gronda=1e4,g:suolo=-1e4}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.9+o,k),q=seed%200|0,S=K.sty(mat,col,{e:y+1,g:suolo}),P=K.sty(L.CONCRETE,[.3,.285,.255],{seed:q,paint:1}),r=.068
  // four faces and what one sees from below or above of a course that stands out by k
  const corso=(W,k,z0,z1,su,giu)=>{if(!W)return;const A=a+k,B=b+k;g.piano(W,S,[[-A,B,z0],[A,B,z0],[A,B,z1],[-A,B,z1]],[0,1,0],[0,z0,2*A,z0,2*A,z1,0,z1]);g.piano(W,S,[[-A,-B,z0],[A,-B,z0],[A,-B,z1],[-A,-B,z1]],[0,-1,0],[0,z0,2*A,z0,2*A,z1,0,z1]);for(const s of [-1,1])g.piano(W,S,[[s*A,-B,z0],[s*A,B,z0],[s*A,B,z1],[s*A,-B,z1]],[s,0,0],[0,z0,2*B,z0,2*B,z1,0,z1])
    for(const [z,k0,m] of [[z0,giu,-1],[z1,su,1]])if(k0!=null){const C_=a+k0,D=b+k0;for(const s of [-1,1]){g.piano(W,S,[[-A,s*D,z],[A,s*D,z],[A,s*B,z],[-A,s*B,z]],[0,0,m]);g.piano(W,S,[[s*C_,-D,z],[s*A,-D,z],[s*A,D,z],[s*C_,D,z]],[0,0,m])}}}
  corso(M,.028,-.336,-.204,null,0);corso(M,.066,-.204,-.004,null,.028)
  {const A=a+.075,B=b+.075,c=[[-A,-B],[A,-B],[A,B],[-A,B]],i=c.map(([p,s])=>[p*.55,s*.62]);if(M)for(let k=0;k<4;k++){const j=(k+1)%4,m=[[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]][k];g.piano(M,P,[[...c[k],0],[...c[j],0],[...c[j],.045],[...c[k],.045]],m);g.piano(M,P,[[...c[k],.045],[...c[j],.045],[...i[j],.1],[...i[k],.1]],[m[0]*.3,m[1]*.3,1])}g.piano(M,P,i.map(p=>[...p,.1]),[0,0,1]);g.piano(M,P,c.map(p=>[...p,0]),[0,0,-1])}
  const cotto=K.sty(C.TRIM,scegli([[.4,.19,.1],[.36,.21,.12],[.27,.13,.075]],H(1)),{seed:q}),buio=K.sty(C.DARK,[.008,.007,.007]),z0=.085,vs=Array.from({length:n},(_,i)=>n>1?(i-(n-1)/2)*b*.92:0),fum=[.03,.027,.025]
  if(X)for(const [i,v] of vs.entries()){const h=.3+.05*H(4+i),A=.108
    if(cappa==='pietra')continue
    for(const [p0,p1,m] of [[[-A,-A],[A,-A],[0,-1,0]],[[A,-A],[A,A],[1,0,0]],[[A,A],[-A,A],[0,1,0]],[[-A,A],[-A,-A],[-1,0,0]]])g.piano(X,cotto,[[p0[0],v+p0[1],z0],[p1[0],v+p1[1],z0],[p1[0],v+p1[1],h],[p0[0],v+p0[1],h]],m);g.piano(X,buio,[[-A,v-A,h-.02],[A,v-A,h-.02],[A,v+A,h-.02],[-A,v+A,h-.02]],[0,0,1])}
  if(X&&cappa==='metallo')for(const [i,v] of vs.entries()){const Z=K.sty(C.DARK,H(6)<.5?[.3,.31,.32]:[.03,.03,.032]),h=.3+.05*H(4+i),w=.19;g.fascia(X,Z,[[-w,v-w,h+.15],[w,v-w,h+.15],[w,v+w,h+.15],[-w,v+w,h+.15],[-w,v-w,h+.15]],[[0,v,h+.22],[0,v,h+.22],[0,v,h+.22],[0,v,h+.22],[0,v,h+.22]],1);g.piano(X,Z,[[-w,v-w,h+.15],[w,v-w,h+.15],[w,v+w,h+.15],[-w,v+w,h+.15]],[0,0,-1])
    if(Y){for(const [i_,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.condotto(Y,Z,[[i_*.1185,v+j*.1185,h-.09],[i_*.1185,v+j*.1185,h+.152]],[[-.009,-.003],[.009,-.003],[.009,.003],[-.009,.003]]);for(const [p0,p1,m] of [[[-w,-w],[w,-w],[0,-1,0]],[[w,-w],[w,w],[1,0,0]],[[w,w],[-w,w],[0,1,0]],[[-w,w],[-w,-w],[-1,0,0]]])g.piano(Y,Z,[[p0[0],v+p0[1],h+.128],[p1[0],v+p1[1],h+.128],[p1[0],v+p1[1],h+.15],[p0[0],v+p0[1],h+.15]],m)
      const N_=K.sty(C.DARK,[.05,.05,.05],{fine:1});for(const s of [-1,1])for(let t=-2;t<=2;t++){g.tubo(Y,N_,[[t*.045,v+s*.112,h],[t*.045,v+s*.112,h+.14]],.0022,3);g.tubo(Y,N_,[[s*.112,v+t*.045,h],[s*.112,v+t*.045,h+.14]],.0022,3)}}} // the spark screen
  if(X&&cappa==='pietra'){const Z=K.sty(L.BLUESTONE,[1,1,1],{seed:q}),A=a+.05,B=b+.05;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.tavola(X,S,i*(a-.12)-.055,i*(a-.12)+.055,j*(b-.12)-.055,j*(b-.12)+.055,.05,.29,0,'lr');for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.piano(X,S,[[i*(a-.12)-.055,j*(b-.12)-.055,.05],[i*(a-.12)+.055,j*(b-.12)-.055,.05],[i*(a-.12)+.055,j*(b-.12)-.055,.29],[i*(a-.12)-.055,j*(b-.12)-.055,.29]],[0,-1,0])
    for(const [p0,p1,m] of [[[-A,-B],[A,-B],[0,-1,0]],[[A,-B],[A,B],[1,0,0]],[[A,B],[-A,B],[0,1,0]],[[-A,B],[-A,-B],[-1,0,0]]])g.piano(X,Z,[[...p0,.29],[...p1,.29],[...p1,.355],[...p0,.355]],m);g.piano(X,Z,[[-A,-B,.355],[A,-B,.355],[A,B,.355],[-A,B,.355]],[0,0,1]);g.piano(X,Z,[[-A,-B,.29],[A,-B,.29],[A,B,.29],[-A,B,.29]],[0,0,-1])}
  if(!Y)return
  // every corbelled course for itself, the teeth, and mortar that has run over the edge of the crown
  const ks=[.0,.034,.034,.072,.072,.092];corso(Y,.034,-.34,-.336+r,null,0);corso(Y,.046,-.336+r,-.2085,null,.034);corso(Y,.074,-.2085,-.204+r*(denti?1:2),null,.046);corso(Y,.092,-.204+r*2,-.0,.07,denti?.074:.074)
  if(denti){const z=-.204+r;for(const [w,h,ax] of [[a,b,0],[b,a,1]]){const k=Math.round((w+.09)*2/.205),p=(w+.09)*2/k;for(let i=0;i<k;i++)for(const s of [-1,1]){const c=-(w+.09)+p*(i+.5),l0=c-.05,l1=c+.05,d=h+.0915,e=h+.07;const f=(p_,q_,z_)=>ax?[q_,p_,z_]:[p_,q_,z_],nn=ax?[s,0,0]:[0,s,0];g.piano(Y,S,[f(l0,s*d,z),f(l1,s*d,z),f(l1,s*d,z+r),f(l0,s*d,z+r)],nn);for(const [l,m] of [[l0,-1],[l1,1]])g.piano(Y,S,[f(l,s*e,z),f(l,s*d,z),f(l,s*d,z+r),f(l,s*e,z+r)],ax?[0,m,0]:[m,0,0]);g.piano(Y,S,[f(l0,s*e,z),f(l1,s*e,z),f(l1,s*d,z),f(l0,s*d,z)],[0,0,-1])}}
    corso(Y,.0755,z,z+r,null,null)}
  if(cappa!=='pietra')for(const [i,v] of vs.entries()){const h=.3+.05*H(4+i),A=.113,I=.088;const c=(k,z)=>[[-k,v-k,z],[k,v-k,z],[k,v+k,z],[-k,v+k,z],[-k,v-k,z]],nero={...cotto,col:mescola(cotto.col,fum,.75)}
    for(let j=0;j<4;j++){const p=c(A,z0),t=c(A,h+.004),m=[[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]][j],N2={...cotto,col:mescola(cotto.col,fum,.55)};g.rete(Y,cotto,[[[p[j],m,0,0],[p[j+1],m,.23,0]],[[t[j],m,0,.25,N2],[t[j+1],m,.23,.25,N2]]])} // (blacker towards the top)
    const t=c(A,h+.004),s=c(I,h+.004),d=c(I,h-.014);g.fascia(Y,nero,t,s,1);g.fascia(Y,buio,s,d,1)
    g.fascia(Y,P,c(A+.06,z0+.0),c(A+.003,z0+.03),1)} // the mortar they stand in
  // what rain and smoke left on the crown and down the brick
  for(let i=0;i<3;i++)if(H(20+i)<.7){const s=H(30+i)<.5?-1:1;g.macchia(Y,S,[(H(40+i)-.5)*a*1.5,s*(b+.092),-.005],[.05+.07*H(50+i),0,0],[0,0,-.066],[0,s,0],[.1,.085,.07],.55)}
}
// Flashing where a chimney (half sizes a, b) comes through a roof that falls along +o by pend a metre: stepped lead let into the joints. y: the roof's surface at its middle. M 0, X 12, Y 70 to 110
export function conversa({M,X,Y},K,F,u,o,y,{a=.34,b=.48,pend=.7,col=[.19,.195,.205],seed=0}={}){
  const g=penna(K,F,u,o,y),S=K.sty(C.DARK,col,{seed:seed%200|0}),z=t=>-t*pend,q=.1
  if(X){for(const s of [-1,1])g.piano(X,S,[[s*(a+.012),-b,z(-b)-.05],[s*(a+.012),b,z(b)-.05],[s*(a+.012),b,z(b)+.1],[s*(a+.012),-b,z(-b)+.1]],[s,0,0]);g.piano(X,S,[[-a-.012,b+.012,z(b)-.05],[a+.012,b+.012,z(b)-.05],[a+.012,b+.012,z(b)+.13],[-a-.012,b+.012,z(b)+.13]],[0,1,0]);g.piano(X,S,[[-a-.03,b,z(b)+.014],[a+.03,b,z(b)+.014],[a+.03,b+.14,z(b+.14)+.014],[-a-.03,b+.14,z(b+.14)+.014]],[0,pend,1])}
  if(!Y)return
  const n=Math.max(3,Math.round(2*b*pend/.068)),p=2*b/n;for(const s of [-1,1]){for(let i=0;i<n;i++){const t0=-b+p*i,t1=t0+p,h=z(t0)+.135;g.piano(Y,S,[[s*(a+.0165),t0,z(t0)-.02],[s*(a+.0165),t1,z(t1)-.02],[s*(a+.0165),t1,h],[s*(a+.0165),t0,h]],[s,0,0]);g.piano(Y,S,[[s*(a-.002),t0,h],[s*(a+.0165),t0,h],[s*(a+.0165),t1,h],[s*(a-.002),t1,h]],[0,0,1])}
    g.piano(Y,S,[[s*a,-b-.08,z(-b-.08)+.012],[s*(a+q),-b-.08,z(-b-.08)+.0085],[s*(a+q),b+.05,z(b+.05)+.0085],[s*a,b+.05,z(b+.05)+.012]],[0,pend,1])}
  g.tavola(Y,S,-a-.02,a+.02,b,b+.0165,z(b)-.02,z(b)+.136,.003,'lrt');g.piano(Y,S,[[-a-.1,b,z(b)+.0175],[a+.1,b,z(b)+.0175],[a+.1,b+.15,z(b+.15)+.0175],[-a-.1,b+.15,z(b+.15)+.0175]],[0,pend,1])
}
// A lightning rod on a ridge or a chimney, as peddlers sold them to every farm: twisted rod on three feet, a glass ball, its cable. y: the ridge. M 0, X 14, Y 130. cavo: how far the cable runs down the roof along +o
export function parafulmine({M,X,Y},K,F,u,o,y,{h=.95,palla=true,cavo=0,pend=.7,seed=0}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u,k),I=K.sty(C.DARK,[.12,.11,.1]),V=K.sty(C.DARK,scegli([[.62,.64,.62],[.05,.12,.3],[.5,.4,.12]],H(1)))
  g.condotto(X,I,[[0,0,0],[0,0,h]],[[-.0075,-.005],[.0075,-.005],[0,.009]]);if(!Y)return
  g.tubo(Y,I,[[0,0,.1],[0,0,h*.9],[0,0,h+.05]],[.0125,.012,.002],6);for(let i=0;i<3;i++){const t=i*2.094+.5,c=Math.cos(t),s=Math.sin(t);g.tubo(Y,I,[[0,0,.2],[c*.045,s*.045,.12],[c*.085,s*.085,.02-Math.abs(s*.085)*pend]],.0065,4)}
  if(palla)g.tornito(Y,V,[0,0,h*.55],[0,0,1],[[.013,-.062],[.03,-.052],[.05,-.022],[.054,.004],[.045,.032],[.026,.053],[.013,.06]],10);if(cavo)g.tubo(Y,I,[[0,.03,.05],[.02,.1,.02-.1*pend],[.03,cavo,.012-cavo*pend]],.006,4)
}

// What stands on a roof. Its slope falls along +o by pend; y: the roof's surface at u,o.
// The vent pipe of a bathroom in its lead boot, streaked below. M 0, X 18, Y 130 triangles
export function sfiato({X,Y},K,F,u,o,y,{h=.38,r=.045,pend=.7,tipo,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),k=tipo??(K.hash(seed+u*1.7,3)<.6?0:1),S=k?K.sty(C.TRIM,[.62,.61,.57],{seed:seed%200|0}):K.sty(C.DARK,[.085,.075,.068]),Z=K.sty(C.TRIM,[.2,.205,.21],{seed:seed%200|0}),l=Math.hypot(1,pend),n=[0,pend/l,1/l],q=(a,b,d=0)=>[a,b/l+n[1]*d,-b*pend/l+n[2]*d],e=[0,1/l,-pend/l]
  g.tornito(X,S,[0,0,0],[0,0,1],[[r-.004,-.1],[r-.004,h-.004],[0,h-.004]],6);if(!Y)return
  g.tornito(Y,S,[0,0,0],[0,0,1],[[r,-.08],[r,h],[r-.008,h+.002],[r-.009,h-.05],[0,h-.05]],11)
  g.piano(Y,Z,[q(-.17,.19,.008),q(.17,.19,.008),q(.17,-.2,.008),q(-.17,-.2,.008)],n);for(const [a,b,c,d,m] of [[-.17,.19,.17,.19,e],[-.17,-.2,-.17,.19,[-1,0,0]],[.17,.19,.17,-.2,[1,0,0]]])g.piano(Y,Z,[q(a,b,-.004),q(c,d,-.004),q(c,d,.008),q(a,b,.008)],m)
  g.tornito(Y,Z,q(0,0,.008),n,[[r*2.1,0],[r*1.85,.012],[r*1.26,.055]],11);g.tornito(Y,Z,[0,0,0],[0,0,1],[[r+.0135,-.02],[r+.0135,.06],[r+.006,.092],[r-.001,.095]],11)
  g.macchia(Y,Z,q(.02,.05,.009),[.07,0,0],e.map(v=>v*.135),n,RUGGINE,.45)
}
// A square vent of sheet metal, or the round one the wind turns. M 0, X 24, Y 150 to 330 triangles
export function torretta({X,Y},K,F,u,o,y,{pend=.7,tipo,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),t=tipo??(K.hash(seed+u*1.3,5)<.65?'quadra':'girante'),l=Math.hypot(1,pend),p=penna(K,F,u,o,y,{c:Math.atan2(-1,pend)}),c=scegli([[.09,.085,.08],[.2,.17,.13],[.36,.37,.38]],K.hash(seed+u,7)),S=K.sty(t==='quadra'?C.TRIM:C.DARK,t==='quadra'?c:[.42,.43,.44],{seed:seed%200|0}),V=K.sty(C.DARK,[.015,.015,.016])
  if(t==='quadra'){const a=.17,b=.12; // (in p: x along the roof, o out of it, y up the slope)
    p.tavola(X,S,-a,a,.04,b,-a,a,0,'lrtd');if(!Y)return
    p.tavola(Y,S,-a-.09,a+.09,-.01,.006,-a-.08,a+.13,.001,'lrd');p.tavola(Y,V,-a+.03,a-.03,0,.06,-a+.03,a-.03,0,'lrtd')
    p.tavola(Y,S,-a-.004,a+.004,.0385,b+.004,-a-.004,a+.004,.012,'lrtd');for(const s of [-1,1])for(let i=0;i<5;i++)p.tavola(Y,V,-a+.045+i*.055,-a+.075+i*.055,.0,b*.62,s>0?a+.0045:-a-.0075,s>0?a+.0075:-a-.0045,0,s>0?'t':'d');return}
  const h=.16;g.tornito(X,S,[0,0,0],[0,0,1],[[.1,-.14],[.1,h],[.17,h+.02],[.19,h+.13],[.13,h+.24],[0,h+.29]],8);if(!Y)return
  p.tavola(Y,S,-.24,.24,-.01,.006,-.24,.24,.001,'lrd');g.tornito(Y,S,[0,0,0],[0,0,1],[[.105,-.13],[.105,h-.01],[.115,h-.005],[.115,h+.02],[.1,h+.022]],14);g.tornito(Y,V,[0,0,0],[0,0,1],[[.1,h],[.15,h+.05],[.165,h+.13],[.11,h+.235]],10)
  const m=18,A=(i,k)=>{const f=(i+k)/m*6.283,[r,z]=[[.108,h+.018],[.182,h+.05],[.2,h+.13],[.165,h+.2],[.1,h+.255]][k===0?0:0];return [f,r,z]};void A
  for(let i=0;i<m;i++){const f=i/m*6.283,P=[[.112,h+.018,0],[.18,h+.055,.1],[.199,h+.13,.18],[.168,h+.205,.24],[.09,h+.258,.28]],q=(j,d)=>{const [r,z,w]=P[j],a=f+w*1.6+d;return [Math.cos(a)*(r+(d?-.012:.0035)),Math.sin(a)*(r+(d?-.012:.0035)),z]},nn=j=>{const a=f+P[j][2]*1.6+.12;return [Math.cos(a),Math.sin(a),(j-2)*.45]};g.rete(Y,S,[P.map((_,j)=>[q(j,0),nn(j),j*.07,0]),P.map((_,j)=>[q(j,.27),nn(j),j*.07,.05])])}
  g.tornito(Y,S,[0,0,h+.25],[0,0,1],[[.105,0],[.09,.02],[.045,.036],[0,.042]],14)
}
// The ridge. u: its middle, o,y: the ridge line; l long, pend the slope on both sides. M 0, X 4, Y 55 a metre with shingle caps, 30 with boards or a rolled sheet. tipo 'asfalto' · 'assi' · 'lamiera'
export function colmo({X,Y},K,F,u,o,y,{l=6,pend=.7,tipo='asfalto',tetto,col,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),a=l/2,b=tipo==='asfalto'?.15:.13,S=tipo==='asfalto'?(tetto||K.sty(L.ASPHALT,[.4,.4,.4],{seed:4})):K.sty(tipo==='assi'?C.TRIM:L.METAL,col||(tipo==='assi'?[.3,.29,.27]:[.6,.6,.6]),{seed:seed%200|0}),k=1/Math.hypot(1,pend),N=s=>[0,s*pend*k,k]
  for(const s of [-1,1])g.piano(X,S,[[-a,0,.011],[a,0,.011],[a,s*b,.011-b*pend],[-a,s*b,.011-b*pend]],N(s));if(!Y)return
  if(tipo==='asfalto'){const p=.145,n=Math.max(1,Math.round(l/p)),d=l/n;for(let i=0;i<n;i++){const x=-a+i*d,h=K.hash(seed+i*3.1,9),z=.0165+.006*h,q=(h-.5)*.012,V={...S,col:S.col.map(c=>c*(.82+.36*K.hash(seed+i,11)))};for(const s of [-1,1]){const w=b+q*s+.004,A=(t,o_,e)=>[t,s*o_,e-o_*pend];g.piano(Y,V,[A(x+d+.02,0,z-.004),A(x-.002,0,z+.004),A(x-.002,w,z+.004),A(x+d+.02,w,z-.004)],N(s));g.piano(Y,V,[A(x-.002,0,z+.004),A(x-.002,w,z+.004),A(x-.002,w,z-.007),A(x-.002,0,z-.007)],[-1,0,0]);g.piano(Y,V,[A(x-.002,w,z+.004),A(x+d+.02,w,z-.004),A(x+d+.02,w,z-.012),A(x-.002,w,z-.007)],[0,s,-.3])}}
    return}
  const t=tipo==='assi'?.024:.006,r=tipo==='assi'?0:.024,w=b+.004,sez=[[w,-w*pend+.011],[w,-w*pend+.011+t],...(r?[[r,-r*pend+.0165+t],[r*1.05,.03],[r*.75,.052],[0,.062],[-r*.75,.052],[-r*1.05,.03],[-r,-r*pend+.0165+t]]:[[.0,.0165+t]]),[-w,-w*pend+.011+t],[-w,-w*pend+.011]];g.profilo(Y,S,'u',-a,a,sez,{capi:'ab',spigolo:.55,s0:-99});for(let x=-a+.4;x<a-.2;x+=1.2)for(const s of [-1,1])g.tornito(Y,K.sty(C.DARK,[.2,.17,.14]),[x,s*w*.72,-w*.72*pend+.013+t],N(s),[[.007,0],[.005,.003],[0,.004]],5)
}
// Iron cleats that hold the snow on a slate roof, in rows over the eave. u: the middle, o: the fascia's face, y: the roof there (it rises along -o). M 0, X 0, Y 26 a cleat
export function paraneve({Y},K,F,u,o,y,{l=6,pend=.8,file=2,passo=.62,col=[.05,.055,.05],seed=0}={}){
  if(!Y)return
  const p=penna(K,F,u,o,y,{c:Math.atan2(-1,pend)}),S=K.sty(C.DARK,K.hash(seed,2)<.3?[.085,.15,.115]:col),n=Math.max(1,Math.floor(l/passo));for(let r=0;r<file;r++)for(let i=0;i<n;i++){const x=(i-(n-1)/2+(r%2?.5:0))*passo;if(Math.abs(x)>l/2-.08)continue;const z=.55+r*.42+.01*K.hash(seed+i+r*9,4);p.lastra(Y,S,'y',z,z+.008,[[-.04,.006],[.04,.006],[.052,.03],[.034,.062],[.012,.074],[-.012,.074],[-.034,.062],[-.052,.03]].map(([a,b])=>[x+a,b]),{facce:'abo',spigolo:.6});p.tavola(Y,S,x-.014,x+.014,0,.0085,z-.02,z+.075,.001,'lrt')}
}
// A louvred cupola on the ridge of a barn or a carriage house, with a weathervane. u,o: its middle, y: the ridge; w wide, h from the ridge to its eave. M 26, X 90, Y 330 triangles. vento '' none
export function cupola({M,X,Y},K,F,u,o,y,{w=.95,h=1.05,pend=.8,trim=[.76,.75,.71],col=trim,tetto,tp=1,vento='freccia',seed=0}={}){
  const g=penna(K,F,u,o,y),n=seed%200|0,T=K.sty(C.TRIM,trim,{seed:n}),R=tetto||K.sty(L.SHAKE,[.5,.5,.5],{seed:n}),a=w/2,z0=.34,e=a+.13,ht=e*tp,lati=[[0,1],[1,0],[0,-1],[-1,0]],W=(d,x,r,z)=>[d[1]*x+d[0]*r,d[1]*r-d[0]*x,z],faccia=(S,Wr,d,x0,x1,za,zb,r)=>g.piano(Wr,S,[W(d,x0,r,za),W(d,x1,r,za),W(d,x1,r,zb),W(d,x0,r,zb)],[d[0],d[1],0]),lk=Math.hypot(1,tp)
  for(const d of lati){faccia(T,M,d,-a,a,-a*pend-.05,h,a);g.piano(M,T,[W(d,-e,e,h-.02),W(d,e,e,h-.02),W(d,e,e,h+.06),W(d,-e,e,h+.06)],[d[0],d[1],0]);g.piano(M,T,[W(d,-e,e,h-.02),W(d,e,e,h-.02),W(d,a,a,h-.02),W(d,-a,a,h-.02)],[0,0,-1]);g.piano(M,R,[W(d,-e,e,h+.06),W(d,e,e,h+.06),[0,0,h+.06+ht]],[d[0]*tp/lk,d[1]*tp/lk,1/lk],[0,0,2*e,0,e,ht*lk])
    if(X){faccia(K.sty(C.TRIM,mescola(col,[.02,.02,.02],.55)),X,d,-a+.1,a-.1,z0,h-.12,a+.011);for(const s of [-1,1])faccia(T,X,d,s>0?a-.1:-a-.018,s>0?a+.018:-a+.1,-a*pend-.05,h-.02,a+.018);faccia(T,X,d,-a+.1,a-.1,h-.12,h-.02,a+.022);faccia(T,X,d,-a+.1,a-.1,z0-.1,z0,a+.03)}
    if(Y){const G=K.frame(...(([x,,z])=>[x,z])(g.P([d[0]*(a),d[1]*(a),0])),...(([x,,z])=>[x,z])(g.N([d[1],-d[0],0])),...(([x,,z])=>[x,z])(g.N([d[0],d[1],0]))),p=penna(K,G,0,0,y);p.piano(Y,K.sty(C.TRIM,[.018,.017,.016]),[[-a+.1,.0145,z0],[a-.1,.0145,z0],[a-.1,.0145,h-.12],[-a+.1,.0145,h-.12]],[0,1,0]);const S=K.sty(C.TRIM,col,{seed:n});for(let z=z0+.006;z<h-.15;z+=.062)p.profilo(Y,S,'u',-a+.0965,a-.0965,[[.0175,z+.04],[.044,z],[.044,z+.009],[.0175,z+.049]])
      for(const s of [-1,1])p.tavola(Y,T,s>0?a-.1035:-a-.0235,s>0?a+.0235:-a+.1035,.018,.0485,-a*pend-.02,h-.024,.005,'lr');p.tavola(Y,T,-a+.1,a-.1,.018,.0455,h-.1235,h-.02,.004,'d');p.profilo(Y,T,'u',-a+.1,a-.1,[[.03,z0-.1],[.0565,z0-.1],[.062,z0-.094],[.062,z0-.01],[.056,z0-.002],[.014,z0+.0115]]);p.profilo(Y,T,'u',-a,a,[[.134,h-.024],[.1345,h+.0],[.141,h+.012],[.156,h+.034],[.161,h+.05],[.161,h+.066],[.128,h+.072]],{ma:1,mb:1,spigolo:.6})}}
  if(!vento||!X&&!Y)return
  const I=K.sty(C.DARK,K.hash(seed,6)<.4?[.1,.2,.15]:[.03,.03,.032]),z=h+.06+ht;g.tubo(X,I,[[0,0,z-.06],[0,0,z+.62]],.009,4);const f=K.hash(seed+u,8)*6.283,c=[Math.cos(f),Math.sin(f)],V=(r,t,s=0)=>[c[0]*r-c[1]*s,c[1]*r+c[0]*s,z+.5+t],piatto=(Wr,p,k)=>{for(const s of [1,-1])for(const t of k)g.piano(Wr,I,t.map(i=>V(p[i][0],p[i][1],s*.0016)),[-c[1]*s,c[0]*s,0])}
  // an arrow with a feathered tail; on some a running horse stands over it
  piatto(X,[[-.3,-.012],[.27,-.012],[.27,.012],[-.3,.012],[.25,-.05],[.36,0],[.25,.05],[-.34,-.07],[-.2,-.012],[-.2,.012],[-.34,.07]],[[0,1,2],[0,2,3],[4,5,6],[7,8,9],[7,9,10]]);if(!Y)return
  g.tubo(Y,I,[[0,0,z-.05],[0,0,z+.74]],.0125,8,{capi:'b'});g.tornito(Y,K.sty(C.DARK,[.36,.25,.08]),[0,0,z+.1],[0,0,1],[[.012,-.05],[.05,-.03],[.062,0],[.05,.03],[.012,.05]],12);for(const d of lati)g.tubo(Y,I,[[0,0,z+.24],[d[0]*.2,d[1]*.2,z+.24]],.006,5,{capi:'b'})
  if(K.hash(seed+u,12)<.5)piatto(Y,[[-.2,.02],[-.13,.03],[-.09,.1],[.02,.1],[.09,.02],[.14,.03],[.1,.12],[.16,.21],[.25,.2],[.24,.25],[.17,.29],[.09,.22],[-.1,.21],[-.21,.13],[-.27,.16]],[[0,1,2],[0,2,13],[2,3,12],[2,12,13],[3,6,11],[3,11,12],[3,4,5],[3,5,6],[6,7,11],[7,10,11],[7,8,9],[7,9,10]].concat([[13,14,0]]))
}

// The carpenter's work on a dormer, over the plain one of abbaino() in real-dimora.js: corner boards, crowns and shingle edges on its rakes, caps on its ridge, stepped lead up both cheeks and
// an apron of lead under its window. u: its middle, o: its face, y: the foot of the face (the main roof passes 5 cm above it there and climbs by pitch behind it).
// M 0, X 30, Y 260 to 420 triangles. w wide, h to its eave, rise from there to its ridge, ov the overhang · tipo 'gable'|'hip'|'shed' · traversa: a collar beam in the gable, as on the houses of 1880
export function cuffia(W,K,F,u,o,y,{w=1.5,h=1.5,pitch=.9,tipo='gable',rise=tipo==='gable'?w/2:tipo==='hip'?w*.35:0,ov=.22,trim=BIANCO,tetto,piombo=[.19,.195,.205],traversa,seed=0}={}){
  const {X,Y}=W;if(!X&&!Y)return
  const g=penna(K,F,u,o,y),a=w/2,n=seed%200|0,T=K.sty(C.TRIM,trim,{seed:n}),Z=K.sty(C.DARK,piombo,{seed:n}),R=t=>.05-t*pitch,dietro=z=>-(z-.05)/pitch-.02,s=rise/a,ye=h-ov*s,yr=h+rise,N=[0,1,0]
  // a frame along a line that runs back from the face at u+k: its u is our o, it looks to the side e
  const G=(k,e)=>{const p=K.at(F,u+k,o,0);return K.frame(p[0],p[2],F.nx,F.nz,e*F.tx,e*F.tz)}
  const ap=.05-.13*pitch;if(X){g.piano(X,Z,[[-a-.02,.0115,.03],[a+.02,.0115,.03],[a+.02,.0115,.15],[-a-.02,.0115,.15]],N);g.piano(X,Z,[[-a-.1,.13,ap+.0115],[a+.1,.13,ap+.0115],[a+.1,0,.0615],[-a-.1,0,.0615]],[0,pitch,1])}
  g.profilo(Y,Z,'u',-a-.1,a+.1,[[.15,.05-.15*pitch-.004],[.15,.05-.15*pitch+.0155],[.03,.05-.03*pitch+.017],[.0165,.07],[.0155,.158],[0,.162]],{capi:'ab',spigolo:.8,tappo:[[.15,.05-.15*pitch-.004],[.15,.05-.15*pitch+.0155],[.0165,.07],[.0155,.158],[0,.162],[0,.03]]})
  for(const e of [-1,1]){const p=penna(K,G(e*a,e),0,0,y),l=dietro(h),m=Math.max(3,Math.round(-l/.17)),d=-l/m
    if(X){p.piano(X,Z,[[l,.0115,R(l)-.03],[0,.0115,R(0)-.03],[0,.0115,R(0)+.1],[l,.0115,R(l)+.1]],N);p.tavola(X,T,-.1,0,0,.0215,.04,h-.05,0,'l')}
    if(!Y)continue
    for(let i=0;i<m;i++){const t0=-d*i,z=Math.min(R(t0-d)+.085,ye-.135),t1=Math.max(t0-d-.015,(.05-z)/pitch),k=.015+(i%2?.0032:0);if(z<R(t0)+.012)continue;p.piano(Y,Z,[[t1,k,R(t1)-.03],[t0,k,R(t0)-.03],[t0,k,z],[t1,k,z]],N);p.piano(Y,Z,[[t1,0,z],[t0,0,z],[t0,k,z],[t1,k,z]],[0,0,1]);p.piano(Y,Z,[[t0,0,R(t0)],[t0,k,R(t0)],[t0,k,z],[t0,0,z]],[1,0,0])}
    p.piano(Y,Z,[[l,0,R(l)+.017],[.1,0,R(.1)+.017],[.1,.1,R(.1)+.0165],[l,.1,R(l)+.0165]],[pitch,0,1])
    const cima=h-(tipo==='gable'?.02+.03*s:.02);p.tavola(Y,T,-.1035,0,0,.025,.04,cima,.004,'l');g.tavola(Y,T,e>0?a-.0935:-a-.0255,e>0?a+.0255:-a+.0935,0,.0335,.165,cima,.005,'lr')}
  if(tipo==='gable'){for(const e of [-1,1]){rampa(W,K,F,u+e*(a+ov),o+ov,y+ye,{l:-e*(a+ov),pend:-e*s,d:.15,tetto,col:trim,seed});const be=dietro(ye);bordo(W,K,G(e*(a+ov),e),(ov+be)/2,0,y+ye,{l:ov-be,pend:s,tetto,file:1,seed:seed+1+e})}
    const bk=dietro(yr);colmo(W,K,G(0,1),(ov+bk)/2,0,y+yr,{l:ov-bk,pend:s,tetto,seed})
    if((traversa??K.hash(seed+u,21)<.35)&&s>.6){const z=yr-.17-.36,c=(z<ye?0:(yr-.17-z)/s)+.03,o1=ov-.004;if(z>ye){for(const [Q,k,b] of [[X,0,0],[Y,.0035,.005]]){g.tavola(Q,T,-c,c,o1-.055,o1-.01+k,z-.035-k,z+.035+k,b,'td');g.tavola(Q,T,-.03-k,.03+k,o1-.05,o1+k,z-.16-k,yr-.19,b,'lrd')}g.tornito(Y,T,[0,o1-.025,z-.16],[0,0,-1],[[.022,0],[.03,.02],[.024,.05],[0,.068]],8)}}
  }else if(tipo==='hip'){bordo(W,K,F,u,o+ov,y+ye,{l:w+2*ov,pend:s,tetto,file:1,seed});const be=dietro(ye);for(const e of [-1,1])bordo(W,K,G(e*(a+ov),e),(ov+be)/2,0,y+ye,{l:ov-be,pend:s,tetto,file:1,seed:seed+1+e})}
  else{const p2=Math.min(.3,pitch*.4);bordo(W,K,F,u,o+ov,y+h-ov*p2+.06,{l:w+2*ov,pend:p2,tetto,file:1,seed})}
}

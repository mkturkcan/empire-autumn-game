// What closes the holes in a wall, as carpenters in Upstate New York made it between 1870 and 1930: double-hung windows, doors, shutters. Each function only
// draws, it knows nothing of the game: ({M,X,Y},K,F,u,o,y,{…}) with M seen from 0 to 165 m, X added under 95 m, Y under 38 m; what is finer lies on what is
// coarser and hides it. u: the middle of the opening on wall frame F, o: the wall's face, y: the lower edge of the opening. Shapes: penna.js; colours are linear.
import {L,C} from './real-casa.js'
import {penna,quarto,scegli,lerp,mescola,FOGLIE,RUGGINE} from './penna.js'

const OTTONE=[.36,.25,.08],FERRO=[.032,.033,.035],ALU=[.47,.48,.49],LEGNO=[.4,.36,.3],BIANCO=[.76,.75,.71]
const stinto=(c,k)=>mescola(c,[.36,.34,.3],k) // paint that has stood in the rain
// how far the years have got with a house (the same as usura in real-casa.js, from the number of its walls): 0 just painted, 1.4 let go
const usura=s=>{const e=(s|0)*.1373%1,t=(a,b)=>{const k=Math.max(0,Math.min(1,(e-a)/(b-a)));return k*k*(3-2*k)};return t(.15,.25)*(.625+.25*e)+.5*t(.75,.85)}
// where the program draws the bars of a sash (real-casa.js, GLASS; a pane's size is kept in steps of 2 cm): the i-th of k across, and the one bar across each sash
const misura=v=>Math.round(v*50)/50,sbarra=(w,k,i)=>misura(w)*i/k,traverso=(h,su)=>misura(h)*(su?.75:.25)
const MUNTIN=[[.0135,0],[.0045,.012],[-.0045,.012],[-.0135,0]] // putty, nose, putty

// Bare wood where the paint has gone: ragged flakes lying 3 mm over a face, p(a,b) a point of it for a along and b across, n its normal.
function scaglie(g,W,K,p,n,seed,m,l=.05,h=.016){
  const S=K.sty(C.TRIM,[.27,.235,.185],{seed:seed%200|0});for(let i=0;i<m;i++){const r=k=>K.hash(seed*1.31+i*7.7,k),a=r(1),b=r(2)*.6,s=l*(.4+r(3)),t=h*(.5+.7*r(4))
    g.piano(W,S,[p(a,b,-s*.5,0),p(a,b,s*(.3+.2*r(5)),t*.1),p(a,b,s*(.1+.4*r(6)),t),p(a,b,-s*(.2+.3*r(7)),t*(.6+.4*r(8)))],n)}
}
// The boards round an opening: casing with a back band and a bead, or a plain one with worn edges; a head with a drip cap. wi: half the opening, y0: where the side boards begin.
function mostra(g,{X,Y},K,T,{wi,h,po,cw,y0=0,ricca=1,capo='goccia',blocchi}){
  const x1=wi+cw,B=x=>ricca?[[x1+.004,0],[x1+.004,po+.012],[x1,po+.016],[x1-.013,po+.016],[x1-.018,po+.011],[x1-.02,po+.004],[wi+.014,po+.004],[wi+.005,po+.002],[wi,po-.007]]:[[x1+.003,0],[x1+.003,po],[x1-.001,po+.004],[wi+.005,po+.004],[wi,po-.003]]
  for(const s of [1,-1]){const q=B().map(([a,b])=>[s*a,b]);g.profilo(Y,T,'y',y0,h,s>0?q:q.reverse())
    if(X)g.tavola(X,T,s>0?wi:-x1,s>0?x1:-wi,0,po,y0,h,0,s>0?'rn':'ln')
    if(blocchi){const a=s*(wi+cw/2);g.tavola(Y,T,a-cw/2-.01,a+cw/2+.01,0,po+.024,y0,y0+.17,.006,'lrt')}}
  // the head board stands 2 cm before the side boards; on it the cap that throws the rain off, planted on a hollow moulding
  const e=x1+.03,z=po+.02,t=h+cw+.05,c=capo==='cornice'?.115:.05
  if(X){g.tavola(X,T,-e,e,0,z,h,t,0,'lrn');g.piano(X,T,[[-e,po,h],[e,po,h],[e,z,h],[-e,z,h]],[0,0,-1]);g.tavola(X,T,-e-c*.6,e+c*.6,0,z+c-.012,t,t+.024,0,'lrtd')}
  if(!Y)return t+.04
  g.profilo(Y,T,'u',-e-.004,e+.004,[[.0,h-.003],[z+.001,h-.003],[z+.004,h],[z+.004,t-.045]],{capi:''})
  const m=[[z+.004,t-.046],[z+.009,t-.044],...quarto(z+.009,t-.036,z+c-.016,t-.004,3,1),[z+c-.006,t-.004],[z+c-.002,t],[z+c-.002,t+.021],[z+c-.007,t+.027],[0,t+.042]]
  g.profilo(Y,T,'u',-e-c*.6-.004,e+c*.6+.004,[[0,t-.046],...m],{capi:'ab'})
  return t+.042
}
// The frame of a sash: stiles and rails with their putty slope down to the glass, from x0..x1, y0..y1 outside to the light inside; face at of, glass at ov.
function telaio(g,W,S,x0,x1,y0,y1,l,s,d,of,ov){
  const a=x0+l,b=x1-l,c=y0+d,e=y1-s,m=.011,N=[0,1,0]
  for(const [p,q,r,t] of [[x0,a,y0,y1],[b,x1,y0,y1],[a,b,y0,c],[a,b,e,y1]])g.piano(W,S,[[p,of,r],[q,of,r],[q,of,t],[p,of,t]],N)
  g.piano(W,S,[[a,of,c],[a,of,e],[a+m,ov,e-m],[a+m,ov,c+m]],[.7,.7,0]);g.piano(W,S,[[b,of,c],[b,of,e],[b-m,ov,e-m],[b-m,ov,c+m]],[-.7,.7,0])
  g.piano(W,S,[[a,of,c],[b,of,c],[b-m,ov,c+m],[a+m,ov,c+m]],[0,.7,.7]);g.piano(W,S,[[a,of,e],[b,of,e],[b-m,ov,e-m],[a+m,ov,e-m]],[0,.7,-.7])
  return [a,b,c,e]
}

// A double-hung window. M 0, X 26, Y 170 to 260 triangles. The opening itself with reveal, pane (at -dep) and flat casing is the builder's (real-buildings.js,
// opening); this brings its returns, the sill with horns, the drip cap, both sashes (the upper one stands before the lower), and what hangs before them.
//   w,h the opening · dep how deep the pane lies · po how far the casing stands out (0 in brickwork) · cw its width · stile as the pane's: 0 one light in each sash, 1 two, 2 and 3 six ·
//   vetro the S of the pane, for the upper sash · mas set in masonry: brick mould and dressed stone instead of boards · tipo 'nuda' | 'doppia' an aluminium storm window | 'rete' a half screen ·
//   capo 'goccia' | 'cornice' · persa 0..1 how much paint has gone
//   muro the style of the wall round it and uoff its offset (wall() in real-buildings.js): then the rain runs down from the sill's horns
export function finestra({M,X,Y},K,F,u,o,y,{w=.82,h=1.45,dep=.13,po=.028,cw=.1,stile=0,vetro,trim=BIANCO,sash=trim,mas=false,tipo,capo='goccia',seed=0,anni,persa,muro,uoff=0,g:suolo=-1e4,e:gronda=1e4,davanzale=true}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.7+y*.37,k),wi=w/2,mid=h/2,n=Math.min(245,anni??seed%200)|0,T=K.sty(C.TRIM,trim,{g:suolo,e:gronda,seed:n}),Z=K.sty(C.TRIM,sash,{seed:n}),hung=stile<4&&h>.7,N=[0,1,0]
  tipo??=H(1)<.34&&h>.9&&w<1.3?'doppia':H(1)<.5&&hung?'rete':'nuda';persa??=anni==null?H(2)*H(2):Math.min(1,usura(anni)*(.2+H(2)*H(2)))
  // --- the upper sash's pane before the lower one's, and the under side of its meeting rail
  if(X&&hung){
    if(vetro)X.face([[-wi,-dep+.045,mid],[wi,-dep+.045,mid],[wi,-dep+.045,h],[-wi,-dep+.045,h]].map(g.P),[0,mid,w,mid,w,h,0,h],vetro,g.N(N),w*10,h*10)
    g.tavola(X,Z,-wi,wi,-dep,-dep+.05,mid-.014,mid+.016,0,'td')
    // (a half screen shows as its frame only: the veil is the pane's own, real-casa.js. A sheet of mesh there was black by day and hid the lamps at dusk)
  }
  // --- casing and sill
  let testa=h
  if(mas){ // brick mould in the reveal; sill and lintel of dressed stone with a worn arris
    const q=K.sty(L.CONCRETE,[.98,.95,.88],{k:.6,seed:n,g:suolo,e:gronda});testa=h+.24
    if(X){g.tavola(X,q,-wi-.1,wi+.1,0,.03,h,h+.24,0,'lrdn');g.tavola(X,q,-wi-.08,wi+.08,0,.07,-.09,0,0,'lrtdn')}
    if(Y){g.tavola(Y,q,-wi-.104,wi+.104,0,.036,h-.004,h+.244,.009,'lrtd')
      g.profilo(Y,q,'u',-wi-.085,wi+.085,[[0,-.102],[.05,-.102],[.05,-.094],[.058,-.094],[.058,-.102],[.07,-.102],[.077,-.095],[.077,-.006],[.071,.003],[0,.012],[-.06,.02]],{capi:'ab',tappo:[[0,-.102],[.07,-.102],[.077,-.095],[.077,-.006],[.071,.003],[0,.012]]})
      const m=[[wi,-.05],[wi-.006,-.034],[wi-.022,-.034],[wi-.03,-.042],[wi-.036,-.052],[wi-.042,-.06],[wi-.042,-dep+.05]];for(const s of [1,-1]){const r=m.map(([a,b])=>[s*a,b]);g.profilo(Y,T,'y',.015,h,s>0?r:r.reverse())}
      g.profilo(Y,T,'u',-wi,wi,[[-dep+.05,h-.042],[-.06,h-.042],[-.052,h-.036],[-.042,h-.03],[-.034,h-.022],[-.034,h-.006],[-.05,h]])}
  }else{
    testa=mostra(g,{X,Y},K,T,{wi,h,po,cw,y0:-.02,ricca:H(3)<.62&&cw>.07,capo})
    if(davanzale){const a=wi+cw+.04,b=cw>.07?0:-.02
      if(X)g.tavola(X,T,-a,a,-.03,.065,-.05,0,0,'lrtdn')
      if(Y){g.profilo(Y,K.sty(C.TRIM,stinto(trim,.12+.5*persa),{g:suolo,e:gronda,seed:n}),'u',-a-.004,a+.004,[[.0,-.062],[.044,-.062],[.044,-.054],[.052,-.054],[.052,-.062],[.068+b,-.062],[.076+b,-.055],[.079+b,-.03],[.079+b,-.004],[.073+b,.004],[po,.01],[0,.014]],{capi:'ab',spigolo:.6})
        g.tavola(Y,T,-a+.045,a-.045,0,.024,-.14,-.062,.004,'lrd')}} // the apron below it
  }
  if(!Y)return
  // the sill goes on between the jambs, up to the sash
  g.piano(Y,K.sty(C.TRIM,stinto(trim,.1+.55*persa),{g:y-.05,e:gronda,seed:n}),[[-wi,0,.0135],[wi,0,.0135],[wi,-dep+.02,.036],[-wi,-dep+.02,.036]],[0,.1,1])
  if(hung){
    const a=.062,f0=-dep+.012,f1=-dep+.06,R=telaio(g,Y,Z,-wi,wi,.02,mid+.012,a,.044,.088,f0,-dep+.0035),Q=telaio(g,Y,Z,-wi,wi,mid-.02,h,a,.062,.047,f1,-dep+.0485)
    g.piano(Y,Z,[[-wi,f1,mid-.02],[wi,f1,mid-.02],[wi,-dep+.02,mid-.02],[-wi,-dep+.02,mid-.02]],[0,0,-1])
    if(stile>.5){const c=stile>1.5?3:2,bar=(p,v)=>p.map(([a,b])=>[a,b+v])
      for(const [q,ov,su] of [[R,-dep+.0035,0],[Q,-dep+.0485,1]]){for(let i=1;i<c;i++){const x=-wi+sbarra(w,c,i);g.profilo(Y,Z,'y',q[2],q[3],bar(MUNTIN,ov).map(([a,b])=>[x+a,b]))}
        if(c>2&&h>.9){const t=traverso(h,su);g.profilo(Y,Z,'u',q[0],q[1],MUNTIN.map(([a,b])=>[ov+b,t-a]))}}}
    // --- before the sashes: blind stops, or a storm window with its two tracks and the meeting rail of its panes, or a half screen in a wooden frame
    if(tipo==='doppia'){
      const A=K.sty(C.TRIM,H(4)<.55?mescola(BIANCO,ALU,.12):H(4)<.8?ALU:[.09,.065,.045]),r=-dep+.095,t=-dep+.108
      for(const s of [1,-1])g.profilo(Y,A,'y',.03,h,(s>0?q=>q:q=>q.map(([a,b])=>[-a,b]).reverse())([[wi,t],[wi-.027,t],[wi-.03,t-.003],[wi-.03,r-.03]]))
      g.profilo(Y,A,'u',-wi,wi,[[r-.03,h-.03],[t-.003,h-.03],[t,h-.027],[t,h]]);g.tavola(Y,A,-wi+.03,wi-.03,r-.03,r,mid-.02,mid+.012,.003,'td');g.tavola(Y,A,-wi+.03,wi-.03,r-.03,r-.004,.03,.062,.003,'t')
      for(const s of [-1,1])g.tavola(Y,A,s*(wi-.13)-.022,s*(wi-.13)+.022,r,r+.009,.052,.064,.002,'lrtd') // its latches
    }else{
      const q=[[wi-.018,-dep+.062],[wi-.018,-dep+.08],[wi-.014,-dep+.084],[wi,-dep+.084]].reverse();for(const s of [1,-1]){const r=q.map(([a,b])=>[s*a,b]);g.profilo(Y,T,'y',.03,h,s>0?r:r.reverse())}
      g.profilo(Y,T,'u',-wi,wi,[[-dep+.062,h-.018],[-dep+.08,h-.018],[-dep+.084,h-.014],[-dep+.084,h]])
      if(tipo==='rete')for(const [p,q_,r,t] of [[-wi+.018,-wi+.055,.03,mid+.01],[wi-.055,wi-.018,.03,mid+.01],[-wi+.055,wi-.055,.03,.085],[-wi+.055,wi-.055,mid-.03,mid+.01]])g.tavola(Y,Z,p,q_,-dep+.055,-dep+.08,r,t,.003,q_-p>.1?'td':'lr')
    }
  }else{
    // a fixed or hinged light: one frame, and the bar between its two halves
    const l=w<.4?.034:.05,q=telaio(g,Y,Z,-wi,wi,.02,h,l,l,l+.02,-dep+.016,-dep+.0035);if(stile>3.5&&stile<4.5)g.profilo(Y,Z,'y',q[2],q[3],[[.034,-dep+.016],[-.034,-dep+.016]]);else if(stile<4)g.profilo(Y,Z,'u',q[0],q[1],[[-dep+.016,mid-.033],[-dep+.016,mid+.033]])
  }
  // --- what the years did: flakes gone from the sill's nose, a leaf or two that lie there
  if(!mas&&davanzale&&persa>.2)scaglie(g,Y,K,(a,b,s,t)=>[lerp(-wi-cw,wi+cw,a)+s,.0825-(cw>.07?0:.02),-.046+b*.02+t],N,seed+u,Math.round(1+4*persa),.09,.02)
  for(let i=0;i<3;i++)if(H(20+i)<.3)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(30+i))),[(H(40+i)-.5)*w*.86,-.03+.06*H(50+i),.021],H(60+i)*6,.032+.018*H(70+i),[0,.12,1])
}

// A pair of louvred shutters beside a window: M 20, X 20, Y 420 triangles for a window of 1.45 m. They hang on the outer edge of the casing, held back by an iron S;
// one in seven has slipped, one in twenty is gone. w,h: the window's opening; sw: one leaf; pieni: with panels instead of louvres (on the ground floor of older houses).
export function persiane({M,X,Y},K,F,u,o,y,{w=.82,h=1.45,cw=.1,sw=Math.min(.45,w*.5),col=[.03,.05,.035],seed=0,pieni=false,g:suolo=-1e4,e:gronda=1e4}={}){
  const n=seed%200|0,H=k=>K.hash(seed+u*5.3+y*2.9,k)
  for(const s of [-1,1]){
    const r=H(43+s);if(r<.05)continue
    const giu=r>.86?(r-.86)*.42*s:0,g=penna(K,F,u+s*(w/2+cw+.012),o,y-(giu?.012:0),giu?{b:giu,c:0}:undefined),S=K.sty(C.TRIM,col,{g:suolo,e:gronda,seed:n}),X0=s>0?0:-sw,X1=s>0?sw:0,T=.046,N=[0,1,0]
    // a tray: the louvres drawn on its bottom, the edges as thick as the leaf
    if(M){M.face([[X0,.016,0],[X1,.016,0],[X1,.016,h],[X0,.016,h]].map(g.P),[0,0,sw,0,sw,h,0,h],K.sty(pieni?C.TRIM:C.SHUTTER,col,{seed:n}),g.N(N),...(pieni?[]:[sw*10,h*10]));for(const [a,b,c,d,m] of [[X0,0,X0,h,[-1,0,0]],[X1,0,X1,h,[1,0,0]],[X0,h,X1,h,[0,0,1]],[X0,0,X1,0,[0,0,-1]]])g.piano(M,S,[[a,.002,b],[a,T,b],[c,T,d],[c,.002,d]],m)}
    const st=.052,rl=[[0,.1],[h*.5-.035,h*.5+.035],[h-.066,h]]
    if(X)for(const [a,b,c,d] of [[X0,X0+st,0,h],[X1-st,X1,0,h],...rl.map(([p,q])=>[X0+st,X1-st,p,q])])g.piano(X,S,[[a,T,c],[b,T,c],[b,T,d],[a,T,d]],N)
    if(!Y)continue
    for(const [a,b] of [[X0,X0+st],[X1-st,X1]])g.tavola(Y,S,a-(a===X0?.003:0),b+(b===X1?.003:0),.012,T+.004,-.003,h+.003,.004,a===X0?'lr':'lr')
    for(const [c,d] of rl)g.tavola(Y,S,X0+st,X1-st,.018,T+.003,c-(c?0:.003),d+(d<h?0:.003),.003,'td')
    const A={...S,fine:1},a=X0+st-.004,b=X1-st+.004
    for(const [c,d] of [[rl[0][1],rl[1][0]],[rl[1][1],rl[2][0]]]){
      if(pieni){pannello(g,Y,S,X0+st,X1-st,c,d,T+.003,.024,1);continue}
      const k=Math.max(2,Math.round((d-c)/.042)),p=(d-c)/k
      for(let i=0;i<k;i++){const z=c+p*i,rotto=H(80+i+9*s)<.012?.014:0;g.piano(Y,A,[[a,.0435,z+.002],[b,.0435,z+.002-rotto],[b,.02,z+p+.006-rotto],[a,.02,z+p+.006]],[0,.8,.45]);g.piano(Y,A,[[a,.0435,z+.002],[b,.0435,z+.002-rotto],[b,.03,z-.006-rotto],[a,.03,z-.006]],[0,.4,-1])}
    }
    if(!pieni)g.tavola(Y,A,(X0+X1)/2-.007,(X0+X1)/2+.007,.04,.057,rl[1][1]+.03,rl[2][0]-.03,.002,'lrtd') // the rod that tilts them
    // hinges on their pintles, rust below them; the holdback at the foot of the outer edge
    const I=K.sty(C.DARK,FERRO),q=s>0?X0:X1,e=s>0?1:-1
    for(const z of [.15,h-.17]){g.tavola(Y,I,Math.min(q-e*.012,q+e*.17),Math.max(q-e*.012,q+e*.17),T,T+.008,z,z+.028,.002,'lrtd');g.tornito(Y,I,[q-e*.014,T+.002,z-.014],[0,0,1],[[.009,0],[.009,.056]],6)}
    const c=s>0?X1-.03:X0+.03,z=-.05;g.condotto(Y,I,[[c+e*.012,.0,z-.02],[c+e*.012,.052,z-.02]],g.cerchio(.006,5),[1,0,0]);g.condotto(Y,I,[[c-e*.03,.052,z+.075],[c+e*.004,.054,z+.082],[c+e*.022,.054,z+.045],[c+e*.006,.054,z-.012],[c+e*.0,.054,z-.06],[c+e*.034,.054,z-.082],[c+e*.06,.052,z-.062]],[[-.0,-.009],[.007,-.009],[.007,.009],[0,.009]],[0,1,0],{chiuso:false})
  }
}

// One panel of a door or shutter: the moulding goes down from the frame's face of to the ground op, its field is raised (alto 1) or flat.
function pannello(g,W,S,x0,x1,y0,y1,of,op,alto=1){
  const giro=(a,b,p,q,k)=>{const A=[[x0+a,y0+a],[x1-a,y0+a],[x1-a,y1-a],[x0+a,y1-a]],B=[[x0+b,y0+b],[x1-b,y0+b],[x1-b,y1-b],[x0+b,y1-b]];for(let i=0;i<4;i++){const j=(i+1)%4,n=[[0,.6,k],[-k,.6,0],[0,.6,-k],[k,.6,0]][i];g.piano(W,S,[[A[i][0],p,A[i][1]],[A[j][0],p,A[j][1]],[B[j][0],q,B[j][1]],[B[i][0],q,B[i][1]]],n)}}
  giro(0,.013,of,op,.8);const f=alto&&x1-x0>.13&&y1-y0>.13?.05:.013;if(f>.02)giro(.021,f,op,op+.008,-.3)
  if(f>.02)giro(.013,.021,op,op,0);g.piano(W,S,[[x0+f,op+(f>.02?.008:0),y0+f],[x1-f,op+(f>.02?.008:0),y0+f],[x1-f,op+(f>.02?.008:0),y1-f],[x0+f,op+(f>.02?.008:0),y1-f]],[0,1,0])
}
// stiles, rails and the muntins between the fields of rows: [[y0,y1,columns,'p'|'v'],...] from below; v: glass, left open
function ossa(g,W,S,x0,x1,y0,y1,rows,l,of,op,alto,m=.09){
  const q=(a,b,c,d)=>g.piano(W,S,[[a,of,c],[b,of,c],[b,of,d],[a,of,d]],[0,1,0]);q(x0,x0+l,y0,y1);q(x1-l,x1,y0,y1);let y=y0
  for(const [a,b,n,k] of rows){q(x0+l,x1-l,y,a);const wd=(x1-x0-2*l-(n-1)*m)/n
    for(let i=0;i<n;i++){const p=x0+l+i*(wd+m);if(i)q(p-m,p,a,b);if(k==='v'){const s=.012;for(const [A,B,N] of [[[p,a],[p,b],[1,0,0]],[[p+wd,a],[p+wd,b],[-1,0,0]],[[p,a],[p+wd,a],[0,0,1]],[[p,b],[p+wd,b],[0,0,-1]]])g.piano(W,S,[[A[0],of,A[1]],[B[0],of,B[1]],[B[0],op-s,B[1]],[A[0],op-s,A[1]]],N)}else pannello(g,W,S,p,p+wd,a,b,of,op,alto)}
    y=b}
  q(x0+l,x1-l,y,y1)
}
// Knob, rose or plate, the cylinder of the bolt above.
export function maniglia(g,Y,K,x,of,z,{seed=0,lungo=true}={}){
  if(!Y)return;const h=K.hash(seed,71),O=K.sty(C.DARK,h<.5?OTTONE:h<.8?[.05,.042,.034]:[.4,.41,.42]),B=K.sty(C.DARK,h<.25?[.75,.74,.7]:h<.5?OTTONE:h<.8?[.012,.012,.013]:[.4,.41,.42]) // (white china, brass, black, chrome)
  if(lungo)g.tavola(Y,O,x-.026,x+.026,of,of+.005,z-.13,z+.065,.002,'lrtd');else g.tornito(Y,O,[x,of,z],[0,1,0],[[.033,0],[.033,.004],[.028,.008],[0,.008]],10)
  g.tornito(Y,B,[x,of,z],[0,1,0],[[.012,.004],[.011,.024],[.02,.03],[.028,.042],[.027,.053],[.016,.061],[0,.063]],10)
  g.tornito(Y,O,[x,of,z+.16],[0,1,0],[[.024,0],[.024,.006],[.019,.012],[0,.012]],8);if(lungo)g.piano(Y,K.sty(C.DARK,[.005,.005,.005]),[[x-.004,of+.0085,z-.085],[x+.004,of+.0085,z-.085],[x+.003,of+.0085,z-.06],[x-.003,of+.0085,z-.06]],[0,1,0])
}
// A front door: M 0, X 26, Y 420 to 620 triangles. Reveal, leaf (drawn, at -dep) and flat casing are the builder's; this brings the casing's mouldings, plinths, the leaf's rails and
// panels, knob, bolt, kick plate, letter slot, bell, threshold, and before it all, on two in five, a storm door.
//   stile as the leaf's: 0 closed, 1 glass in the upper half · sopra height of the light over the door (its own opening begins 12 cm above) · contro 'nessuna'|'doppia'|'rete' · mano 1|-1 the side of the knob
export function porta({M,X,Y},K,F,u,o,y,{w=.94,h=2.08,dep=.16,po=.028,cw=.1,stile=0,col=[.2,.035,.028],trim=BIANCO,sopra=0,contro,mano,seed=0,anni,posta,barre=true,casing=true,campana=casing,g:suolo=-1e4,e:gronda=1e4,ricca=true}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*2.3+y*.71,k),wi=w/2,n=Math.min(245,anni??seed%200)|0,T=K.sty(C.TRIM,trim,{g:suolo,e:gronda,seed:n}),D=K.sty(C.TRIM,col,{seed:n}),s=mano??(H(1)<.5?-1:1)
  contro??=H(2)<.28?'doppia':H(2)<.42?'rete':'nessuna';posta??=H(3)<.45
  if(casing)mostra(g,{X,Y},K,T,{wi,h,po,cw,ricca,capo:ricca&&H(4)<.5?'cornice':'goccia',blocchi:ricca})
  // threshold: oak worn hollow in the middle, or an aluminium one
  const q=K.sty(L.LUMBER,[.55,.46,.36],{seed:n}),b=.075;if(X)g.tavola(X,q,-wi-.02,wi+.02,-.02,b-.012,-.03,.012,0,'lrt');if(!Y)return
  g.profilo(Y,q,'u',-wi-.024,wi+.024,[[0,-.034],[b-.004,-.034],[b,-.03],[b,.004],[b-.008,.013],[-.02,.02],[-dep+.02,.026]],{capi:'ab'})
  const of=-dep+.024,op=-dep+.007,x0=-wi+.004,x1=wi-.004,B=.028
  if(stile<.5){const r=H(5) // six panels; four; five lying ones, as in every catalogue of 1915
    ossa(g,Y,D,x0,x1,B,h-.004,r<.36?[[.24,.86,2],[1.0,1.62,2],[1.74,h-.13,2]]:r<.68?[[.25,.8,2],[.98,h-.14,2]]:[0,1,2,3,4].map(i=>{const a=.22,p=(h-.12-a)/5;return [a+p*i+(i?.045:0),a+p*(i+1)-(i<4?.045:0),1]}),.115,of,op,r<.68,r<.36?.1:.11)
  }else{ // the light as the program draws it: 15 cm from the edges, from 55 parts in the hundred up; below it two panels, or three lying ones, or a cross of boards
    const a=h*.55,r=H(5);ossa(g,Y,D,x0,x1,B,h-.004,r<.45?[[.23,a-.17,2],[a,h-.15,1,'v']]:[...[0,1,2].map(i=>{const p=(a-.13-.22)/3;return [.22+p*i+(i?.035:0),.22+p*(i+1)-(i<2?.035:0),1]}),[a,h-.15,1,'v']],.146,of,op,r<.45)
    if(barre&&r>.7){const c=[-wi+.15,wi-.15,a,h-.15];for(let i=1;i<3;i++){const x=lerp(c[0],c[1],i/3),z=lerp(c[2],c[3],i/3);g.profilo(Y,D,'y',c[2],c[3],MUNTIN.map(([p,q_])=>[x+p,q_-dep+.0035]));g.profilo(Y,D,'u',c[0],c[1],MUNTIN.map(([p,q_])=>[q_-dep+.0035,z-p]))}}
  }
  g.tavola(Y,K.sty(C.DARK,[.05,.045,.04]),x0,x1,-dep+.01,of+.004,.02,B+.02,.003,'t') // the sweep
  maniglia(g,Y,K,s*(wi-.062),of,.96,{seed:seed+3,lungo:H(6)<.6});if(H(7)>=.4){g.macchia(Y,D,[(H(12)-.5)*.2,of,B+.022],[w*.36,0,0],[0,0,.13+.1*H(13)],[0,1,0],[.13,.115,.09],.45);g.scaglie(Y,K,[x0+.03,of+.003,B+.024],[w-.09,0,0],[0,0,.012],[0,1,0],seed+u,3,.04,.012)} // (what boots and brooms leave)
  if(H(7)<.4)g.tavola(Y,K.sty(C.DARK,H(8)<.6?OTTONE:ALU),x0+.05,x1-.05,of,of+.004,.05,.21,.002,'lrtd')
  if(posta){const z=stile<.5?.92:h*.55-.085,m=K.sty(C.DARK,H(8)<.6?OTTONE:FERRO);g.tavola(Y,m,-.13,.13,of,of+.004,z-.035,z+.035,.002,'lrtd');g.profilo(Y,m,'u',-.1,.1,[[of+.004,z-.018],[of+.01,z-.02],[of+.012,z-.014],[of+.006,z+.02],[of+.004,z+.022]],{capi:'ab'})}
  // the bell on the casing
  if(campana){const x=s*(wi+cw*.5),z=1.12,m=K.sty(C.DARK,OTTONE);g.tornito(Y,m,[x,po+.003,z],[0,1,0],[[.019,0],[.019,.004],[.014,.007],[.008,.007]],8);g.tornito(Y,K.sty(C.TRIM,[.7,.68,.6]),[x,po+.003,z],[0,1,0],[[.007,.006],[.006,.011],[0,.012]],6)}
  if(sopra){ // the light over the door and the moulded bar between
    const a=h+.12;telaio(g,Y,T,-wi,wi,a,a+sopra,.04,.04,.04,-dep+.05,-dep+.034);g.tavola(Y,T,-.03,.03,-dep+.03,-dep+.046,a+.03,a+sopra-.03,.003,'lr')}
  if(contro!=='nessuna'){
    // the storm door hangs in the casing: aluminium with a kick panel, or the summer's screen door of pine
    const al=contro==='doppia',A=K.sty(C.TRIM,al?scegli([mescola(BIANCO,ALU,.1),[.09,.066,.05],ALU],H(10)):H(10)<.5?trim:col,{seed:n}),a=-.014,z=.02,l=al?.062:.095,m=al?.72:.86,X_=wi-.006,t=.024
    for(const [p,r,c,d,k] of [[-X_,-X_+l,.03,h-.004,'lr'],[X_-l,X_,.03,h-.004,'lr'],[-X_+l,X_-l,.03,al?.17:.2,'td'],[-X_+l,X_-l,h-l-.004,h-.004,'d'],[-X_+l,X_-l,m,m+l*.9,'td']])g.tavola(Y,A,p,r,a-t,z-.006,c,d,.004,k)
    if(al)g.tavola(Y,A,-X_+l,X_-l,a-t,z-.016,.17,m,.0,'');else{const p=[-X_+l,X_-l];for(let i=1;i<6;i++){const x=lerp(p[0],p[1],i/6);g.tornito(Y,{...A,fine:1},[x,a-.002,.2],[0,0,1],[[.008,0],[.008,.1],[.014,.14],[.009,.2],[.013,.33],[.009,.46],[.014,.52],[.008,.56],[.008,m-.2]],6)}} // (a row of turned spindles below its middle rail)
    const I=K.sty(C.DARK,al?[.4,.41,.42]:FERRO),x=s*(X_-l*.5);g.tornito(Y,I,[x,z-.006,m+.13],[0,1,0],[[.013,0],[.012,.02],[.006,.024]],7);g.tubo(Y,I,[[x,z+.012,m+.13],[x-s*.02,z+.03,m+.13],[x-s*.085,z+.03,m+.135]],[.008,.008,.006],6,{capi:'b'})
    for(const k of [.24,h-.3])g.tornito(Y,I,[-s*(X_+.004),z,k],[0,0,1],[[.008,0],[.008,.075]],6)
    if(al)g.tubo(Y,I,[[-s*(X_-.02),z+.004,m+.02+l*.45],[s*.08,z+.012,m+.02+l*.45]],.012,7,{capi:'ab'})
  }
}

// An awning. y: the bar on the wall it hangs from, w wide, alt how far it falls, sporto how far it reaches. M 30 to 60, X 60 to 130, Y 60 to 200 triangles.
//   tipo 'tela' canvas on a pipe frame, sagging between its ribs, with a scalloped valance vol high · 'lamiera' the aluminium ones of the 1950s over a window, slats in two colours · righe striped
export function tenda({M,X,Y},K,F,u,o,y,{w=3,alt=.75,sporto=1.1,vol=.24,col=[.05,.2,.1],righe=true,tipo='tela',fianchi=true,seed=0}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*.63,k),a=w/2,S=K.sty(C.AWNING,col,{seed:righe?1:0}),Q=K.sty(C.AWNING,col.map(v=>v*.55),{seed:righe?1:0}),lun=Math.hypot(alt,sporto),nn=[0,alt/lun,sporto/lun]
  if(tipo==='lamiera'){
    const A=K.sty(C.TRIM,[.74,.73,.69]),B=K.sty(C.TRIM,col),n=Math.max(6,Math.round(w/.13)),p=w/n,v=.12
    if(M){g.piano(M,A,[[-a,0,0],[a,0,0],[a,sporto,-alt],[-a,sporto,-alt]],nn);g.piano(M,Q,[[-a,.0,-.012],[a,.0,-.012],[a,sporto,-alt-.012],[-a,sporto,-alt-.012]],nn.map(v=>-v));g.piano(M,A,[[-a,sporto,-alt-v],[a,sporto,-alt-v],[a,sporto,-alt],[-a,sporto,-alt]],[0,1,0]);g.piano(M,Q,[[-a,sporto-.012,-alt-v],[a,sporto-.012,-alt-v],[a,sporto-.012,-alt],[-a,sporto-.012,-alt]],[0,-1,0])
      for(const s of [-1,1]){g.piano(M,A,[[s*a,0,-.02],[s*a,sporto,-alt],[s*a,sporto,-alt-v],[s*a,.0,-alt-v]],[s,0,0]);g.piano(M,Q,[[s*(a-.012),0,-.02],[s*(a-.012),sporto,-alt],[s*(a-.012),sporto,-alt-v],[s*(a-.012),.0,-alt-v]],[-s,0,0])}}
    for(let i=0;i<n;i+=2){const x0=-a+p*i+.004,x1=Math.min(a,x0+p-.008),h=.0135;g.piano(X,B,[[x0,0,h],[x1,0,h],[x1,sporto+h,-alt+h*.4],[x0,sporto+h,-alt+h*.4]],nn);g.piano(X,B,[[x0,sporto+h,-alt-v-.03],[x1,sporto+h,-alt-v-.03],[x1,sporto+h,-alt+h*.4],[x0,sporto+h,-alt+h*.4]],[0,1,0])
      if(Y)for(const [x,s] of [[x0,-1],[x1,1]])g.piano(Y,B,[[x,0,0],[x,sporto,-alt],[x,sporto+h,-alt+h*.4],[x,0,h]],[s,0,0])}
    if(Y){const I=K.sty(C.DARK,ALU);for(const s of [-1,1])g.tubo(Y,I,[[s*(a-.05),sporto-.05,-alt-.03],[s*(a-.05),.0,-alt-.1]],.008,5);g.tavola(Y,A,-a,a,0,.02,-.012,.03,.003,'lrtd')}
    return}
  // canvas: ribs every metre and a bit, the cloth hangs three centimetres through between them
  const n=Math.max(1,Math.round(w/1.15)),k=n*2,gi=i=>i%2?.042+.026*H(i):0,x=i=>-a+w*i/k,P=(i,t,d=0)=>[x(i),sporto*t-nn[1]*(gi(i)*4*t*(1-t)+d),-alt*t-nn[2]*(gi(i)*4*t*(1-t)+d)]
  if(M)for(const [St,d,m,ts] of [[S,0,1,[0,.33,.67,1]],[Q,.03,-1,[0,.5,1]]])for(let i=0;i<k;i++)for(const [t0,t1] of ts.slice(1).map((t,j)=>[ts[j],t]))g.piano(M,St,[P(i,t0,d),P(i+1,t0,d),P(i+1,t1,d),P(i,t1,d)],nn.map(v=>v*m),[x(i)+a,t0*lun,x(i+1)+a,t0*lun,x(i+1)+a,t1*lun,x(i)+a,t1*lun])
  const b=vol*.62,z1=-alt-b,on=i=>.012*Math.sin(i*1.7+seed)*(i%2?1:.3) // the valance hangs free and waves a little
  if(M)for(const [St,d,m] of [[S,0,1],[Q,-.012,-1]])for(let i=0;i<k;i++)g.piano(M,St,[[x(i),sporto+d+on(i),z1],[x(i+1),sporto+d+on(i+1),z1],[x(i+1),sporto+d,-alt],[x(i),sporto+d,-alt]],[0,m,0],[x(i)+a,lun+b,x(i+1)+a,lun+b,x(i+1)+a,lun,x(i)+a,lun])
  if(M&&fianchi)for(const s of [-1,1])for(const [St,d,m] of [[S,0,s],[Q,-.012*s,-s]])g.piano(M,St,[[s*a+d,0,-.01],[s*a+d,sporto,-alt],[s*a+d,sporto,z1],[s*a+d,0,-alt*.42-b]],[m,0,0],[0,0,sporto,0,sporto,b,0,b])
  // its scallops, with the light binding along them
  const m=Math.max(4,Math.round(w/.25)),q=w/m,f=[[0,0],[.07,.55],[.27,.92],[.5,1],[.73,.92],[.93,.55],[1,0]],ov=t=>{const r=t*k,i=Math.min(k-1,Math.floor(r));return lerp(on(i),on(i+1),r-i)},O=(j,t,d)=>{const s=(j+t)/m;return [-a+w*s,sporto+d+ov(s)]},h=vol-b,Z=K.sty(C.TRIM,righe?[.68,.66,.6]:mescola(col,BIANCO,.7))
  for(let j=0;j<m;j++)for(const [St,d,nv] of [[S,0,1],[Q,-.012,-1]])for(let i=1;i<f.length-1;i++){const p=[f[0],f[i],f[i+1]].map(([t,v])=>[...O(j,t,d),z1-v*h]);g.piano(X,St,p,[0,nv,0],[0,1,2].flatMap(r=>[p[r][0]+a,lun+b+z1-p[r][2]]))}
  if(!Y)return
  for(let j=0;j<m;j++)for(let i=0;i<f.length-1;i++){const [t0,v0]=f[i],[t1,v1]=f[i+1],e=.012,c=(t,v)=>[...O(j,t,.005),z1-v*h],r=(t,v)=>{const [p0,p1]=O(j,.5+(t-.5)*.9,.005);return [p0,p1,z1-Math.max(0,v*h-e)]};g.piano(Y,Z,[c(t0,v0),c(t1,v1),r(t1,v1),r(t0,v0)],[0,1,0])}
  {const c=K.sty(C.TRIM,mescola(col,[.09,.08,.07],.65)),q=Math.max(1,Math.round(w/.25)),pu=(f,t)=>{const i=Math.min(k-1,Math.floor(f*k)),A=P(i,t,-.0045),D=P(i+1,t,-.0045);return mescola(A,D,f*k-i)};for(let i=1;i<q;i++)for(const [t0,t1] of [[0,.33],[.33,.67],[.67,1]]){const f=i/q,e=.0035/w;g.piano(Y,c,[pu(f-e,t0),pu(f+e,t0),pu(f+e,t1),pu(f-e,t1)],nn)}} // the seams where the widths of canvas are sewn together
  const I=K.sty(C.DARK,[.3,.31,.32]);g.tubo(Y,I,[[-a+.02,sporto-.03,-alt-.03],[a-.02,sporto-.03,-alt-.03]],.0135,7,{capi:'ab'});for(let i=0;i<=n;i++){const c=lerp(-a+.02,a-.02,i/n);g.tubo(Y,I,[[c,.02,-.04],[c,sporto-.03,-alt-.03]],.0105,5)};for(const s of [-1,1])g.tubo(Y,I,[[s*(a-.02),sporto-.03,-alt-.03],[s*(a-.02),.02,-alt-.06]],.0105,5)
  g.tavola(Y,K.sty(C.TRIM,BIANCO),-a-.01,a+.01,0,.03,-.015,.045,.004,'lrtd')
}

// A stretch of shop front between two doors, on the plain boxes of vetrina() in real-negozi.js and negozio() in real-luoghi.js: panelled bulkhead, sill, n display panes in their
// frames with slender turned columns between them, the moulded bar, the transom with its small lights. u: the stretch's middle, o: the wall, y: the shop's floor.
// M 0, X 14 to 24, Y 200 to 330 triangles a pane.
//   w from the first pane's edge to the last one's, m between two panes · the panes from y0 up h at -dep, the transom from sopra up hs at -ds (hs 0: none)
//   zb,zs the sill's underside and top, ps how far it stands out and es how far past the panes; db the bulkhead's face and eb how far past; oc the face of what stands between two panes
//   tipo of the transom: 0 prism glass in lead, 1 upright bars, 2 plain · col the bulkhead's paint
export function vetrina({M,X,Y},K,F,u,o,y,{w=2,n=1,m=.12,y0=.58,h=1.9,dep=.15,sopra=2.64,hs=.34,ds=.1,zb=y0-.08,zs=y0-.01,ps=.09,es=.09,db=.03,eb=.06,oc=.028,col=[.05,.09,.07],trim=BIANCO,sash=trim,tipo,persa,seed=0,g:suolo=-1e4}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.1,k),a=w/2,q=seed%200|0,A=K.sty(C.TRIM,col,{seed:q,g:suolo}),T=K.sty(C.TRIM,trim,{seed:q}),Z=K.sty(C.TRIM,sash,{seed:q}),b=a+eb,k=Math.max(1,Math.round(w/.95)),t=tipo??(H(1)<.4?0:H(1)<.75?1:2),l=.075,N=[0,1,0],zp=zb-.075,dx=db+.016
  const vetri=Array.from({length:n},(_,i)=>[-a+w*i/n+(i?m/2:0),-a+w*(i+1)/n-(i<n-1?m/2:0)]),pilastri=Array.from({length:n-1},(_,i)=>-a+w*(i+1)/n),c=y0+h,d=sopra-c
  if(X){for(const [r,s] of [[.03,.125],[zp,zb]])g.piano(X,A,[[-b,dx,r],[b,dx,r],[b,dx,s],[-b,dx,s]],N);for(let i=0;i<=k;i++){const x=lerp(-b+l/2,b-l/2,i/k);g.piano(X,A,[[x-l/2,dx,.125],[x+l/2,dx,.125],[x+l/2,dx,zp],[x-l/2,dx,zp]],N)}for(const x of pilastri)g.condotto(X,T,[[x,oc,y0],[x,oc,c]],[[.022,0],[0,.026],[-.022,0]],[1,0,0],{chiuso:false,spigolo:2})}
  if(!Y)return
  const dy=db+.0195,V={...A,col:stinto(col,.12)};ossa(g,Y,A,-b-.004,b+.004,.03,zb,[[.125,zp,k]],l+.004,dy,db+.004,1,l);for(const s of [-1,1])g.piano(Y,A,[[s*(b+.004),0,.03],[s*(b+.004),dy,.03],[s*(b+.004),dy,zb],[s*(b+.004),0,zb]],[s,0,0]);g.piano(Y,A,[[-b,0,zb],[b,0,zb],[b,dy,zb],[-b,dy,zb]],[0,0,1])
  for(let i=0;i<k;i++)g.macchia(Y,A,[lerp(-b,b,(i+.3+.4*H(i+40))/k),dy,.034],[w/k*.38,0,0],[0,0,.05+.06*H(i+50)],N,[.14,.13,.105],.5);g.scaglie(Y,K,[-b+.05,dy+.003,.036],[2*b-.1,0,0],[0,0,.03],N,seed+u,Math.round(w*2.2),.07,.02);void V // (the street splashes up)
  g.profilo(Y,T,'u',-a-es-.004,a+es+.004,[[0,zb-.006],[ps-.04,zb-.006],[ps-.034,zb-.012],[ps-.02,zb-.012],[ps-.012,zb-.005],[ps,zb-.001],[ps+.0055,zb+.01],[ps+.0055,zs-.017],[ps+.001,zs-.004],[ps-.012,zs+.0045],[-.02,zs+.009]],{capi:'ab',spigolo:.6,tappo:[[0,zb-.006],[ps-.012,zb-.005],[ps+.0055,zb+.01],[ps+.0055,zs-.017],[ps-.012,zs+.0045],[0,zs+.007]]})
  g.scaglie(Y,K,[-a,ps-.045,zs+.0055],[w,0,0],[0,.03,0],[0,0,1],seed+u*2,Math.round(w*3*(persa??H(6))),.06,.014)
  const ot=H(2)<.4?K.sty(C.DARK,scegli([OTTONE,ALU,FERRO],H(3))):null
  for(const [p,r] of vetri){telaio(g,Y,Z,p,r,y0,c,.046,.046,.05,-dep+.03,-dep+.0035);if(ot)g.tavola(Y,ot,p+.046,r-.046,-dep+.03,-dep+.034,y0+.012,y0+.04,.002,'lrtd')} // (a strip of brass along the foot of the pane)
  for(const x of pilastri){g.tornito(Y,T,[x,oc-.004,y0-.004],[0,0,1],[[.044,0],[.044,.05],[.036,.06],[.034,.075],[.026,.09],[.0262,h*.45],[.0235,h-.13],[.031,h-.115],[.031,h-.1],[.025,h-.09],[.028,h-.05],[.043,h-.012],[.043,h+.002]],10)}
  const f=oc+.004;if(d>.02)g.profilo(Y,T,'u',-a-eb-.006,a+eb+.006,[[0,c+d*.1],[f,c+d*.12],[f,c+d*.24],[f+.008,c+d*.27],[f+.008,c+d*.42],...quarto(f+.011,c+d*.45,f+.03,c+d*.7,3,1),[f+.036,c+d*.72],[f+.036,c+d*.84],[0,c+d*.95]],{capi:'ab'})
  if(!hs)return
  for(const [p_,r_] of vetri){telaio(g,Y,Z,p_,r_,sopra,sopra+hs,.046,.046,.046,-ds+.028,-ds+.0035);const x0=p_+.057,x1=r_-.057,z0=sopra+.057,z1=sopra+hs-.057,v=-ds+.0035,l_=x1-x0
    if(t===0){const m_=Math.max(4,Math.round(l_/.1)),I=K.sty(C.DARK,[.16,.165,.17]);for(let i=1;i<m_;i++){const x=lerp(x0,x1,i/m_);g.piano(Y,I,[[x-.004,v+.003,z0],[x+.004,v+.003,z0],[x+.004,v+.003,z1],[x-.004,v+.003,z1]],N)}for(const f_ of [1/3,2/3]){const z=lerp(z0,z1,f_);g.piano(Y,I,[[x0,v+.0062,z-.004],[x1,v+.0062,z-.004],[x1,v+.0062,z+.004],[x0,v+.0062,z+.004]],N)}}
    else if(t===1){const m_=Math.max(2,Math.round(l_/.42));for(let i=1;i<m_;i++){const x=lerp(x0,x1,i/m_);g.profilo(Y,Z,'y',z0-.012,z1+.012,MUNTIN.map(([r,s])=>[x+r,s+v]))}}}
}
// An overhead garage door: its four or five sections with raised panels, glass in the uppermost on half of them, joints, a handle, rubber at its foot, the stops round it. y: the sill.
// M 0, X 14, Y 420 to 700 triangles. dep: how deep the plain leaf lies, vetri 0|1
export function saracinesca({X,Y},K,F,u,o,y,{w=2.5,h=2.1,dep=.12,col=BIANCO,trim=BIANCO,vetri,seed=0,g:suolo=y}={}){
  if(!X&&!Y)return
  const g0=penna(K,F,u,o,y),g={...g0,piano:(W,S,p,n,uv)=>{const l=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]),h=Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1],p[0][2]-p[p.length-1][2]);g0.piano(W,S,p,n,uv||(p.length>3?[-99,0,l-99,0,l-99,h,-99,h]:undefined))}} // (pressed steel has no butt joints: they begin at u 1.9 in the program)
  const H=k=>K.hash(seed+u*1.3,k),n=Math.max(3,Math.round(h/.53)),k=Math.max(4,Math.round(w/.61)),a=w/2,q=seed%200|0,S=K.sty(C.TRIM,col,{seed:q,g:suolo}),T=K.sty(C.TRIM,trim,{seed:q,g:suolo}),of=-dep+.03,op=-dep+.012,N=[0,1,0],V=K.sty(C.DARK,[.014,.018,.022]),b=a-.028,ve=vetri??(H(1)<.5?1:0)
  if(X){for(const s of [-1,1])g.tavola(X,T,s>0?a-.03:-a,s>0?a:-a+.03,-dep,-dep+.055,0,h,0,s>0?'l':'r');g.tavola(X,T,-a+.03,a-.03,-dep,-dep+.055,h-.03,h,0,'d');if(ve)g.piano(X,V,[[-b+.07,op,h-h/n+.08],[b-.07,op,h-h/n+.08],[b-.07,op,h-.09],[-b+.07,op,h-.09]],N)}
  if(!Y)return
  for(let i=0;i<n;i++){const z0=h*i/n+(i?.003:.035),z1=h*(i+1)/n-.003,R=i===n-1&&ve;ossa(g,Y,S,-b,b,z0,z1,[[z0+.075,z1-.075,k,R?'v':0]],.07,of,op,1,.075);for(const [z,s] of [[z0,-1],[z1,1]])g.piano(Y,S,[[-b,op-.01,z],[b,op-.01,z],[b,of,z],[-b,of,z]],[0,0,s])
    if(i<n-1&&H(i+20)<.5)g.macchia(Y,S,[(H(i+30)-.5)*w*.7,of,z1-.002],[.18+.2*H(i+31),0,0],[0,0,-.05-.04*H(i+32)],N,[.17,.16,.13],.3)}
  g.tavola(Y,K.sty(C.DARK,[.02,.02,.02]),-b,b,-dep+.004,of+.002,0,.034,.004,'t');for(let i=0;i<3;i++)g.macchia(Y,S,[(i-1+(H(i+40)-.5)*.3)*w*.3,of,.04],[w*.115,0,0],[0,0,.035+.0*i],N,[.16,.14,.11],.6) // (what the tyres throw)
  for(const s of [-1,1])g.tavola(Y,T,s>0?a-.0335:-a+.0,s>0?a-.0:-a+.0335,-dep+.02,-dep+.0585,0,h,.004,s>0?'l':'r');g.tavola(Y,T,-a+.0335,a-.0335,-dep+.02,-dep+.0585,h-.0335,h,.004,'d')
  const I=K.sty(C.DARK,H(5)<.5?[.4,.41,.42]:FERRO),z=h/n*1.5;g.tavola(Y,I,-.05,.05,of,of+.004,z-.05,z+.05,.002,'lrtd');g.tubo(Y,I,[[-.055,of+.028,z],[.055,of+.028,z]],.008,7,{capi:'ab'});g.tornito(Y,I,[0,of,z],N,[[.012,0],[.01,.03]],7);const z_=h/n*.5+.0;g.tubo(Y,I,[[-.09,of,z_],[-.08,of+.035,z_],[.08,of+.035,z_],[.09,of,z_]],.007,6)
}
// A pilaster of a shop front or a porch corner, over a plain box w wide and dep deep with its foot and head 3 cm wider. y: its foot. M 0, X 0, Y 110 to 190. tipo 0 panelled, 1 with raised reeds
export function lesena({M,X,Y},K,F,u,o,y,{h=3.05,w=.28,dep=.075,piede=.3,testa=.15,col=BIANCO,tipo,seed=0,g:suolo=y}={}){
  if(!Y)return
  const g=penna(K,F,u,o,y),t=tipo??(K.hash(seed+u*1.7,1)<.5?0:1),S=K.sty(C.TRIM,col,{seed:seed%200|0,g:suolo}),a=w/2+.004,d=dep+.004,A=w/2+.034,D=dep+.039,z0=piede+.004,z1=h-testa-.004,U=(p,q)=>[[-p,0],[-p,q],[p,q],[p,0]]
  if(t===0)ossa(g,Y,S,-a,a,z0,z1,z1-z0>1.9?[[z0+.12,z0+(z1-z0)*.36,1],[z0+(z1-z0)*.36+.07,z1-.1,1]]:[[z0+.12,z1-.1,1]],.062,d+.011,d,0);else{g.piano(Y,S,[[-a,d,z0],[a,d,z0],[a,d,z1],[-a,d,z1]],[0,1,0]);for(let i=0;i<5;i++){const c=lerp(-a+.045,a-.045,i/4);g.profilo(Y,S,'y',z0+.1,z1-.08,[[c+.017,d],[c+.012,d+.009],[c,d+.013],[c-.012,d+.009],[c-.017,d]],{spigolo:.5})}}
  for(const s of [-1,1])g.piano(Y,S,[[s*a,0,z0],[s*a,d+(t?0:.011),z0],[s*a,d+(t?0:.011),z1],[s*a,0,z1]],[s,0,0])
  g.giro(Y,S,U(A,D),0,[[0,-.02],[.0,piede-.05],[-.004,piede-.045],...quarto(-.006,piede-.04,-.032,piede+.006,3).slice(0),[-.036,piede+.02]]) // foot with a torus over it
  g.giro(Y,S,U(A,D),h,[[-.036,-testa-.055],[-.026,-testa-.05],[-.022,-testa-.035],[-.03,-testa-.028],[-.03,-testa-.012],...quarto(-.028,-testa-.008,0,-testa*.62,3,1),[.006,-testa*.6],[.006,-.022],[.016,-.018],[.016,.003],[-.04,.006]])
}

// Barn doors. y: the sill, w,h the opening. M 14 a leaf, X 90 a leaf, Y 60 to 130 a leaf. tipo 'scorrevole' hung from a track · 'battente' on long strap hinges · aperta 0..1 one leaf pushed aside
//   croce 'Z' or 'X' its bracing · alla the board over the track
export function portone({M,X,Y},K,F,u,o,y,{w=3,h=2.8,ante=2,tipo='scorrevole',col=[.2,.03,.022],trim=BIANCO,croce,aperta=0,legno,seed=0,g:suolo=y}={}){
  const H=k=>K.hash(seed+u*1.9,k),n=seed%200|0,L_=w/ante,sc=tipo==='scorrevole',S=legno||K.sty(L.BARN,col,{paint:1,seed:n,g:suolo}),T=K.sty(C.TRIM,trim,{seed:n,g:suolo}),I=K.sty(C.DARK,FERRO),f=sc?.058:.012,s=.034,ri=.0045,X_=croce||(H(1)<.5?'Z':'X')
  for(let i=0;i<ante;i++){const v=i===0?-1:1,dx=aperta&&i===0?-aperta*L_*.95:0,g=penna(K,F,u-w/2+L_*(i+.5)+dx+(sc?v*.02:0),o,y+.03-.012*H(4+i),{b:(H(2+i)-.5)*.004}),a=L_/2-(sc?-.017:.004),z=h-(sc?-.05:.04)
    g.tavola(M,S,-a+.012,a-.012,f,f+s,.012,z-.012,0,'lrtd');const q=f+s,b=.13,t=.022,asse=(W,x0,x1,y0,y1,c,l)=>g.tavola(W,T,x0,x1,W===X?q-.0:q-.001,q+t+(W===Y?.0035:0),y0,y1,c,l),pz=[[-a+ri,-a+b,ri,z-ri],[a-b,a-ri,ri,z-ri],[-a+b,a-b,ri,b*1.2],[-a+b,a-b,z-b,z-ri],[-a+b,a-b,z*.5-b/2,z*.5+b/2]]
    if(X)for(const p of pz)asse(X,...p,0,'lrtd');if(Y)for(const [x0,x1,y0,y1] of pz){const m=x1-x0<.2;asse(Y,x0-(m?.0035:-.0035),x1+(m?.0035:-.0035),y0-(m?0:.0035),y1+(m?0:.0035),.005,m?'lr':'td')}
    // the braces, sawn to lie between the rails
    for(const [c,d] of [[b*1.2,z*.5-b/2],[z*.5+b/2,z-b]])for(const m of X_==='X'?[1,-1]:[v]){const x0=-(a-b),x1=a-b,dz=d-c,an=Math.atan2(dz,x1-x0),r=b*.5/Math.cos(an),P=[[x0*m,c],[x0*m,c+r],[x1*m-m*b*.5/Math.sin(an),d],[x1*m,d],[x1*m,d-r],[x0*m+m*b*.5/Math.sin(an),c]];g.lastra(X,T,'o',q-.001,q+t-(m<0?.0105:.0005),P,{facce:'bo',spigolo:2})}
    if(!Y)continue
    for(const z_ of [b*.6,z*.5,z-b*.5])for(const x of [-a+b*.5,a-b*.5])g.tornito(Y,I,[x,q+t+.0035,z_],[0,1,0],[[.011,0],[.009,.005],[0,.006]],6)
    if(sc){for(const x of [-a*.62,a*.62]){g.tavola(Y,I,x-.025,x+.025,q+t+.002,q+t+.01,z-.28,z+.11,.002,'lrtd');g.tornito(Y,I,[x,q-.012,z+.1],[0,1,0],[[.02,-.012],[.055,-.01],[.055,.012],[.02,.016],[.02,.04],[0,.042]],10)}
      const x=-v*(a-b*.5);g.tubo(Y,I,[[x,q+t,.95],[x,q+t+.045,.965],[x,q+t+.045,1.2],[x,q+t,1.215]],.011,6)}
    else for(const z_ of [b*.6,z-b*.5]){const x0=v*a,m=-v;g.lastra(Y,I,'o',q+t+.0035,q+t+.0105,[[x0-m*.02,z_-.028],[x0+m*L_*.55,z_-.016],[x0+m*(L_*.55+.04),z_],[x0+m*L_*.55,z_+.016],[x0-m*.02,z_+.028]],{facce:'bo',spigolo:2});g.tornito(Y,I,[x0-m*.03,q+t+.004,z_-.05],[0,0,1],[[.017,0],[.017,.1]],8)}}
  if(sc){const g=penna(K,F,u,o,y+h+.08),l0=-w/2-(aperta||H(9)<.6?L_*.95:.2),l1=w/2+(H(9)<.6?.2:L_*.6);g.profilo(X,I,'u',l0,l1,[[.02,.05],[.075,.05],[.075,.085],[.02,.085]],{capi:'ab'});if(X)g.tavola(X,T,l0-.05,l1+.05,0,.13,.12,.15,0,'lrtd');if(Y){g.tavola(Y,T,l0-.054,l1+.054,0,.134,.1165,.1535,.005,'lrtd');for(let x=l0+.1;x<l1;x+=.8)g.tavola(Y,I,x-.02,x+.02,0,.08,.046,.116,.002,'lrd')}}
}

// Printed letters: strokes of a pen, height 1
const LETTERE={O:[[[.15,0],[.03,.14],[0,.5],[.03,.86],[.15,1],[.35,1],[.47,.86],[.5,.5],[.47,.14],[.35,0],[.15,0]]],P:[[[0,0],[0,1],[.32,1],[.45,.88],[.46,.7],[.42,.55],[.3,.46],[0,.46]]],E:[[[.44,0],[0,0],[0,1],[.44,1]],[[0,.52],[.36,.52]]],N:[[[0,0],[0,1],[.46,0],[.46,1]]]}
// x: the word's middle, z: its foot, h: how high, sp: how thick the stroke; it is read from outside whichever way the wall's u runs
export function scritta(g,W,S,testo,x,o,z,h,sp){if(!W)return
  const m=g.mano,p=h*.72,x0=x-m*(testo.length*p-h*.24)/2;[...testo].forEach((c,i)=>{for(const t of LETTERE[c]||[])for(let j=1;j<t.length;j++){const a=t[j-1],b=t[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]),e=(b[0]-a[0])/l,f=(b[1]-a[1])/l,k=sp*.3/h,q=(P,s,v)=>[x0+m*(i*p+(P[0]+e*k*s)*h-f*sp*.5*v),o,z+(P[1]+f*k*s)*h+e*sp*.5*v];g.piano(W,S,[q(a,-1,-1),q(b,1,-1),q(b,1,1),q(a,-1,1)],[0,1,0])}})}
// The door of a shop, deep in its recess: porta() with glass above, and what a shop puts on it: a push bar rubbed bright, the hours, a card on a string, stickers in the corner,
// a brass sill. y: the floor. M 0, X 28, Y 760 triangles. aperto: the card says OPEN (else it hangs with its back to us)
export function bottega(W,K,F,u,o,y,{w=1,h=2.2,dep=.55,col=[.05,.09,.07],trim=BIANCO,cw=.1,casing=true,aperto=true,seed=0,g:suolo=-1e4,e:gronda=1e4}={}){
  const {X,Y}=W;if(!X&&!Y)return
  porta(W,K,F,u,o,y,{w,h,dep,cw,stile:1,col,trim,contro:'nessuna',posta:false,ricca:false,casing,barre:false,campana:false,seed,g:suolo,e:gronda});if(!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.9,k+40),of=-dep+.024,v=-dep+.0035,wi=w/2,a=h*.55,s=H(1)<.5?-1:1,I=K.sty(C.DARK,H(2)<.55?OTTONE:ALU),CA=K.sty(C.TRIM,[.7,.68,.61]),NE=K.sty(C.TRIM,[.035,.035,.04]),RO=K.sty(C.TRIM,[.36,.028,.02]),N=[0,1,0],foglio=(S,x,z,p,q,d)=>g.piano(Y,S,[[x-p,v+d,z],[x+p,v+d,z],[x+p,v+d,z+q],[x-p,v+d,z+q]],N)
  const z=a-.075;for(const k of [-1,1]){const x=k*(wi-.075);g.tornito(Y,I,[x,of,z],N,[[.026,0],[.026,.005],[.014,.009],[.012,.05]],8);g.tornito(Y,I,[x,of+.05,z],[k,0,0],[[.0165,-.004],[.0165,.02],[.01,.028],[0,.03]],8)}g.tubo(Y,I,[[-wi+.072,of+.05,z],[wi-.072,of+.05,z]],.0125,8)
  // the hours: a printed card, its lines a little askew
  const cx=s*.185,cz=a+.1,rh=.021;foglio(CA,cx,cz,.088,.245,0);foglio(RO,cx,cz+.2,.08,.036,.003);scritta(g,Y,CA,'OPEN',cx,v+.006,cz+.2075,.021,.004)
  for(let i=0;i<7;i++){const q=cz+.018+i*.0245,l=.022+.014*H(10+i),r=i?.03+.012*H(20+i):.024;foglio(NE,cx-g.mano*(.072-l/2),q,l/2,.0085,.003);foglio(NE,cx+g.mano*(.072-r/2),q,r/2,.0085,.003)}
  // the card on its string from a rubber cup
  {const t=(H(3)-.5)*.09,p=penna(K,F,u-s*.06,o-dep,y+a+.72,{b:t}),q=.0075,A=K.sty(C.TRIM,aperto?[.33,.022,.016]:[.7,.68,.62]);p.tavola(Y,A,-.14,.14,q,q+.004,-.27,-.145,.0012,'lrtd');if(aperto){scritta(p,Y,CA,'OPEN',0,q+.0072,-.242,.068,.0135);p.anelli(Y,CA,[[-.128,-.258],[.128,-.258],[.128,-.157],[-.128,-.157]],[[0,q+.0072],[-.0035,q+.0072]])}
    for(const k of [-1,1]){const l=Math.hypot(.115,.145),e=[k*.145/l*.0016,0,.115/l*.0016];p.piano(Y,NE,[[-e[0],q+.001,-e[2]],[e[0],q+.001,e[2]],[k*.115+e[0],q+.001,-.145+e[2]],[k*.115-e[0],q+.001,-.145-e[2]]],N)}p.tornito(Y,K.sty(C.DARK,[.12,.12,.12]),[0,.0035,0],N,[[.014,0],[.009,.004],[.004,.008],[0,.012]],7)}
  // stickers, one over the other, sun-bleached
  const c=[[.05,.11,.32],[.5,.42,.1],[.3,.05,.04],[.08,.26,.14],[.55,.55,.52]];for(let i=0;i<3+3*H(4);i++){const x=-s*(wi-.2-.012*H(30+i))+s*.075*(i%2),q=a+.012+.052*(i>>1)+.004*H(36+i),k=mescola(scegli(c,H(42+i)),[.6,.6,.56],.25);foglio(K.sty(C.TRIM,k),x,q,.034,.045,0);foglio(K.sty(C.TRIM,mescola(k,scegli(c,H(48+i)),.8)),x,q+.008+.008*H(54+i),.029,.012,.003)}
  g.profilo(Y,K.sty(C.DARK,OTTONE),'u',-wi+.006,wi-.006,[[-dep+.15,.027],[-dep+.15,.031],[-dep+.13,.036],[-dep+.03,.036]])
}

// The doors over the cellar stair: two leaves lying slanted on low walls against the foundation. y: the ground, o: the house wall, d how far out, h at the wall, h0 at the foot.
//   tipo 'legno' boards on battens with strap hinges · 'lamiera' pressed steel. muro: the style of its low walls. M 30, X 30 to 60, Y 330 to 640 triangles
export function cantina({M,X,Y},K,F,u,o,y,{w=1.36,d=1.5,h=.8,h0=.2,tipo,col,muro,seed=0,g:suolo=y}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.3,k),n=seed%200|0,a=w/2,b=a+.14,legno=(tipo??(H(1)<.6?'legno':'lamiera'))==='legno',co=col||scegli(legno?[[.17,.045,.03],[.1,.12,.1],[.27,.25,.21],[.05,.09,.07]]:[[.13,.035,.025],[.05,.065,.055],[.2,.2,.19]],H(2)),P=muro||K.sty(L.CONCRETE,[.29,.275,.245],{seed:n,g:suolo,paint:1}),S=K.sty(C.TRIM,co,{seed:n}),lu=Math.hypot(d,h-h0),su=[0,(h-h0)/lu,d/lu],p=penna(K,F,u,o+d,y+h0,{c:Math.atan2(-d,h-h0)}),I=K.sty(C.DARK,mescola(FERRO,RUGGINE,.45)),N=[0,1,0]
  if(M){for(const s of [-1,1]){g.piano(M,P,[[s*b,0,-.25],[s*b,d+.12,-.25],[s*b,d+.12,h0-.05],[s*b,0,h-.004]],[s,0,0]);g.piano(M,P,[[s*b,0,h-.004],[s*b,d+.12,h0-.05],[s*(a-.05),d+.12,h0-.05],[s*(a-.05),0,h-.004]],su);p.tavola(M,S,s>0?.0095:-a-.023,s>0?a+.023:-.0095,0,.03,-.05,lu-.012,0,'lrtd')}g.piano(M,P,[[-b,d+.12,-.25],[b,d+.12,-.25],[b,d+.12,h0-.05],[-b,d+.12,h0-.05]],N);const f=h-.004-(h-h0+.046)*(d-.25)/(d+.12);g.piano(M,P,[[-a+.05,d+.12,h0-.05],[a-.05,d+.12,h0-.05],[a-.05,d-.25,f],[-a+.05,d-.25,f]],su)}
  const T=K.sty(C.TRIM,BIANCO,{seed:n}),riga=legno?[.16,lu*.5,lu-.2]:[];if(X){g.tavola(X,T,-b,b,0,.035,h-.01,h+.1,0,'lrtd');for(const s of [-1,1])for(const z of riga)p.tavola(X,S,s>0?.05:-a+.02,s>0?a-.02:-.05,.03,.052,z-.05,z+.05,0,'lrtd')}
  if(!Y)return
  g.tavola(Y,T,-b-.0035,b+.0035,0,.0385,h-.0135,h+.1035,.004,'lrtd')
  for(const s of [-1,1]){
    if(legno){const m=5,bw=(a+.03-.003)/m;for(let i=0;i<m;i++){const x=s>0?.003+bw*i:-.003-bw*(i+1),V={...S,col:mescola(co,LEGNO,.1+.35*H(i+(s>0?20:30)))};p.tavola(Y,V,x+.0025,x+bw-.0025,0,.0335+.0015*H(i+40),-.0535-.012*H(i+(s>0?50:60)),lu-.0085,.003,'lrd')}
      riga.forEach((z,j)=>{const x0=s>0?.0465:-a+.0165,x1=s>0?a-.0165:-.0465;p.tavola(Y,S,x0,x1,.03,.0555,z-.0535,z+.0535,.004,'lrtd');p.scaglie(Y,K,[x0+.03,.0555,z-.03],[x1-x0-.08,0,0],[0,0,.05],N,seed+z+s,4,.07,.016)
        if(j!==1){const e=s*a,k=-s;p.lastra(Y,I,'o',.0555,.0625,[[e-k*.045,z-.024],[e+k*.33,z-.013],[e+k*.36,z],[e+k*.33,z+.013],[e-k*.045,z+.024]],{facce:'bo',spigolo:2});p.tornito(Y,I,[e-k*.04,.05,z-.045],[0,0,1],[[0,0],[.016,0],[.016,.09],[0,.09]],7);for(const t of [.06,.2,.31])p.tornito(Y,I,[e+k*t,.0625,z],N,[[.009,0],[.007,.004],[0,.005]],5)}})}
    else{const x0=s>0?.003:-a-.034,x1=s>0?a+.034:-.003;p.tavola(Y,S,x0,x1,0,.0335,-.0535,lu-.0085,.005,'lrd');p.anelli(Y,S,[[x0+.05,.03],[x1-.05,.03],[x1-.05,lu-.09],[x0+.05,lu-.09]],[[.012,.0345],[.004,.043],[-.022,.043],[-.034,.0345]]);p.scaglie(Y,K,[x0+.03,.0335,-.04],[x1-x0-.06,0,0],[0,0,.05],N,seed+s,5,.06,.02,RUGGINE)}
    const x=s*(legno?.13:.1),z=lu*.42,q=legno?.034:.034;p.tornito(Y,I,[x,q,z+.045],N,[[.013,0],[.013,.012],[.006,.016]],7);p.tubo(Y,I,Array.from({length:9},(_,i)=>[x+Math.sin(i/8*6.283)*.034,q+.009,z+.01+Math.cos(i/8*6.283)*.034]),.0055,5) // the ring to lift it by
  }
  if(legno)p.tavola(Y,S,-.028,.028,.0365,.0525,-.03,lu-.03,.004,'lrtd');else p.tavola(Y,S,-.024,.024,.0365,.047,-.05,lu-.012,.004,'lrd')
  for(let i=0;i<5;i++)p.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(i+70))),[(H(i+80)-.5)*w,.0345+(legno?.004:.001),.02+H(i+90)*H(i+95)*lu*.5],H(i+100)*6,.035+.025*H(i+105),N)
}

// A window in the foundation: y its foot, o the stone's face; a frame let into nothing, with black glass behind (the plain house has no opening there). M 0, X 26, Y 150 triangles
export function finestrino({X,Y},K,F,u,o,y,{w=.82,h=.42,luci=3,sash=BIANCO,muro,uoff=0,seed=0,g:suolo=-1e4}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.5,k),a=w/2,n=seed%200|0,S=K.sty(C.TRIM,stinto(sash,.2+.3*H(1)),{seed:n,g:suolo}),V=K.sty(C.DARK,[.016,.019,.022]),P=K.sty(L.CONCRETE,[.33,.315,.285],{seed:n,paint:1,g:suolo}),N=[0,1,0]
  if(X){g.piano(X,V,[[-a+.03,.012,.03],[a-.03,.012,.03],[a-.03,.012,h-.03],[-a+.03,.012,h-.03]],N);for(const [p,q,r,s,l] of [[-a,-a+.05,0,h,'lrt'],[a-.05,a,0,h,'lrt'],[-a+.05,a-.05,0,.05,'t'],[-a+.05,a-.05,h-.05,h,'td']])g.tavola(X,S,p,q,0,.045,r,s,0,l)}
  if(!Y)return
  telaio(g,Y,S,-a-.0035,a+.0035,-.0035,h+.0035,.054,.054,.054,.0485,.0165);g.tavola(Y,S,-a-.0035,a+.0035,0,.0484,-.0035,h+.0035,.0,'lrtn');for(let i=1;i<luci;i++){const x=lerp(-a+.05,a-.05,i/luci);g.profilo(Y,S,'y',.052,h-.052,MUNTIN.map(([p,q])=>[x+p*1.1,q*1.6+.0155]))}
  g.profilo(Y,P,'u',-a-.07,a+.07,[[0,-.085],[.066,-.085],[.074,-.078],[.074,-.03],[.068,-.021],[0,-.0035]],{capi:'ab',tappo:[[0,-.085],[.074,-.085],[.074,-.021],[0,-.0035]]});g.profilo(Y,P,'u',-a-.11,a+.11,[[0,h+.0035],[.012,h+.0035],[.017,h+.009],[.017,h+.12],[.012,h+.126],[0,h+.126]],{capi:'ab'})
  g.macchia(Y,V,[0,.012,h-.06],[a*.9,0,0],[0,0,-h*.6],N,[.09,.08,.065],.5) // (nobody ever washes it)
  if(muro)for(const s of [-1,1])g.macchia(Y,muro,[s*(a+.03),0,-.09],[.05,0,0],[0,0,-.18-.2*H(5+s)],N,[.1,.1,.07],.5,{parete:uoff});for(let i=0;i<2;i++)if(H(i+8)<.6)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(i+12))),[(H(i+16)-.5)*w,.045,-.012],H(i+20)*6,.04)
}

// A louvred vent in the gable, over the plain wall. y: the foot of its slats, u: the middle; w wide, h high; forma 'rett' · 'arco' a round head · 'tondo' · 'tri' under the peak (h/w as the roof). M 0, X 30 to 80, Y 110 to 260
export function grata({X,Y},K,F,u,o,y,{w=.6,h=.9,forma='rett',trim=BIANCO,col=trim,cw=.085,passo=.062,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),a=w/2,n=seed%200|0,T=K.sty(C.TRIM,trim,{seed:n}),S=K.sty(C.TRIM,stinto(col,.12),{seed:n}),N=[0,1,0],arco=(m,cz,r,t0,t1)=>Array.from({length:m+1},(_,i)=>{const t=t0+(t1-t0)*i/m;return [Math.cos(t)*r,cz+Math.sin(t)*r]})
  const poly=forma==='tondo'?arco(14,a,a,-Math.PI/2,Math.PI*1.5).slice(0,14):forma==='arco'?[[-a,0],[a,0],...arco(8,h-a,a,0,Math.PI)]:forma==='tri'?[[-a,0],[a,0],[0,h]]:[[-a,0],[a,0],[a,h],[-a,h]],top=forma==='tondo'?w:h
  const fondo=(W,c,d)=>{if(W)for(let i=1;i<poly.length-1;i++)g.piano(W,K.sty(C.TRIM,c),[poly[0],poly[i],poly[i+1]].map(([p,q])=>[p,d,q]),N)}
  const largo=z=>{const r=[];poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length];if((p[1]-z)*(q[1]-z)<0)r.push(p[0]+(q[0]-p[0])*(z-p[1])/(q[1]-p[1]))});return r.length>1?[Math.min(...r),Math.max(...r)]:null}
  fondo(X,mescola(col,[.02,.02,.02],.5),.006);g.anelli(X,T,poly,[[cw,0],[cw,.045],[0,.045],[0,.006]]);if(!Y)return
  fondo(Y,[.018,.017,.016],.0095);g.anelli(Y,T,poly,[[cw+.0035,0],[cw+.0035,.041],[cw-.004,.0485],[.012,.0485],[.003,.043],[-.0035,.0095]])
  for(let z=.004;z<top-.03;z+=passo){const r=largo(Math.min(top-.004,z+.03));if(!r||r[1]-r[0]<.06)continue;const q=K.hash(seed+z*31,3)<.06?.012:0;g.profilo(Y,S,'u',r[0]+.002,r[1]-.002,[[.0125,z+.042-q],[.041,z-q],[.041,z+.009-q],[.0125,z+.051-q]])}
  if(forma==='rett')g.profilo(Y,T,'u',-a-cw-.03,a+cw+.03,[[0,-cw-.03],[.06,-cw-.03],[.066,-cw-.024],[.066,-cw-.002],[.06,-cw+.004],[0,-cw+.016]],{capi:'ab',tappo:[[0,-cw-.03],[.066,-cw-.03],[.066,-cw+.004],[0,-cw+.016]]})
}

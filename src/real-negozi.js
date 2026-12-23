// Main streets of the real roads: the shops and stores that have no picture of
// their own. Cut from the surveyed plan like the houses (src/real-stile.js),
// with the same walls, windows and porches, in the shapes such a street is
// made of: a gabled store behind its porch, a false front, a long store under
// a gallery, a flat front with bays over the shop windows, a brick block. One
// in four is a house turned shop: it keeps its house style and gets a wide
// window and a board. Shops known by name are in src/real-luoghi.js.
// Everything here is STYLED; only plan, place and ground are surveyed.
import {L,C} from './real-casa.js'
import {mostra} from './vetrina.js'
import {kitOf,lato,tratti,bovindo,shaft,stile as sty,pick,lerp} from './real-dimora.js'
import {vaso,zucca} from './ottobre.js'
import {dentro} from './real-fianchi.js'

export const TIPI=/^(emporio|facciata|fila|doppia|blocco)$/
// which of them stands on a plan
export function scegliNegozio(Q,o,casa){
  const {W,D,A,H,f}=Q,r=H(8),mur=/brick|stone/.test(f.mat||'')||o.town&&H(13)<.3
  if(mur&&W>5.5)return Q.brick=true,'blocco'
  if(W>=D*1.3&&W>10.5)return 'fila'
  if(W<5)return 'facciata'
  if(!/^(Hardware|Pharmacy|General Store)$/.test(f.name||'')&&A<300&&r<.26)return casa()
  return r<.52?'emporio':r<.78?'facciata':W>7.5?'doppia':'emporio'
}

export function negozi(t){
  const {strip,ell,wing,ali,portico,abbaini,frontespizio,fumaiolo,retro}=t
  const piani=(Q,due)=>Q.levels?Math.min(3,Math.max(1,Q.levels)):due
  const tr=(c,o)=>sty(C.TRIM,c,o)
  // what stands behind the front block: a lower gabled store room, then a lean-to
  const coda=Q=>{const {m,H}=Q,front=11.5+3.5*H(150),k=m.z1-m.z0-front;if(k<3)return
    if(k>10.5)ell(Q,4.4+1.6*H(151),{a:.22*H(152),b:.74+.26*H(153),st:1,roof:'lean',pitch:.24})
    ell(Q,m.z1-m.z0-front,{a:.04+.12*H(154),b:.96-.12*H(155),st:m.st>=2&&H(156)<.35?m.st:1,roof:'gable',pitch:Math.max(.42,m.pitch*.8)})}
  const servizio=Q=>{const e=Q.blocks.find(b=>b.back);if(e)retro(Q,e,Q.H(110)<.5?'l':'r',lerp(e.z0,e.z1,.4),{hood:Q.H(111)<.6?'shed':null})}

  // ---- the shop front between two plan points of the street wall: lights on
  // low bulkheads, transoms over them, the door set back between. With fascia
  // its board, cornice, lamps and awning; under a porch those belong to the porch.
  function vetrina(Q,x0,x1,o={}){
    const {m,H}=Q,b0=o.b||m,w=x1-x0,n=o.n??Math.max(1,Math.round(w/(6.4+1.4*H(140)))),y=b0.floor,dove=kitOf().at(lato(Q,b0,'f').F,(x0+x1)/2-b0.x0,0,0),g=mostra(Q.f.name,dove[0],dove[2]),D=b0.doors??=[],sash=H(141)<.45?[.05,.05,.05]:H(141)<.75?Q.sc[1]:Q.sc[2]
    let aperta=H(166)<.65 // (one window of the front carries the OPEN sign)
    const luci=[],tratti_=[],soglie=[],alto=b0.top!=null?b0.top-y>3.25:b0.h>3.05;b0.vetrina=1
    const luce=(p,q,i)=>{const e=q-p;if(e<.7)return;const k=Math.max(1,Math.round(e/2.1));tratti_.push([p,q,k])
      for(let j=0;j<k;j++){const u0=p+e*j/k+(j?.06:0),u1=p+e*(j+1)/k-(j<k-1?.06:0),c={side:'f',at:(u0+u1)/2,w:u1-u0,fix:1,cw:.06,lit:H(145+i)<.86,sash};luci.push([u0,u1])
        D.push({...c,yo:.58,h:1.9,kind:'shop',style:g+(aperta?2:H(170+D.length)<.4?1:0),depth:.15});aperta=false;if(alto)D.push({...c,yo:2.64,h:.34,kind:'win',style:4,depth:.1})}}
    for(let i=0;i<n;i++){
      const a=x0+w*i/n+(i?.26:.4),b=x0+w*(i+1)/n-(i<n-1?.26:.4),l=b-a,dw=1
      if(l<1.1)continue
      if(o.senza){luce(a,b,i);continue}
      const dc=l<4.2?(H(142+i)<.5?a+dw/2+.04:b-dw/2-.04):a+l*(H(143+i)<.6?.5:H(143+i)<.8?.36:.64)
      D.push({side:'f',at:dc,w:dw,h:2.2,kind:'door',style:1,depth:.55,main:!i,fix:1,cw:.1,col:Q.sc[3]});soglie.push(dc);if(!i)Q.dx=dc
      if(alto)D.push({side:'f',at:dc,w:dw,yo:2.42,h:.56,kind:'win',style:4,fix:1,cw:.06,depth:.1,sash,lit:true})
      luce(a,dc-dw/2-.16,i);luce(dc+dw/2+.16,b,i)
    }
    (Q.luci??=[]).push(...luci.map(([a,b])=>[a,b,y]))
    const yb=y+3.05,hb=.5
    if(o.fascia)Q.insegna??={x:(x0+x1)/2,w:w-1,y:yb+.05,h:hb-.16,o:.105}
    Q.after.push(()=>{
      const {M,X,T,far}=Q,F=lato(Q,b0,'f').F,U=x=>x-b0.x0,A_=tr(Q.accent),K=kitOf()
      if(o.fascia){K.box(M,F,U(x0)+.02,U(x1)-.02,0,.1,yb,yb+hb,A_,'flrd');K.box(M,F,U(x0)-.1,U(x1)+.1,0,.34,yb+hb,yb+hb+.1,T,'flrtd')}
      if(far)return
      for(const [a,b] of luci){const p=U(a),q=U(b),k=Math.max(1,Math.round((q-p)/1.15))
        K.box(M,F,p-.06,q+.06,0,.03,y+.03,y+.5,A_,'flrt');K.box(M,F,p-.09,q+.09,-.02,.09,y+.5,y+.57,T,'flrtd');void k}
      if(X)tratti_.forEach(([a,b,k],i)=>{const u=(U(a)+U(b))/2;K.fa.vetrina(K.strati(null,X,F,u,0),K,F,u,0,y,{w:b-a,n:k,col:Q.accent,trim:T.col,sash,hs:alto?.34:0,seed:Math.floor(H(167)*200)+i,g:Q.g0})})
      if(X)soglie.forEach((d,i)=>{if(H(168+i)<.7)K.fa.zerbino(K.strati(null,X,F,U(d),0),K,F,U(d),-.5,y+.004,{w:.8,d:.4,seed:Math.floor(H(169)*200)+i})})
      // pilasters at the ends and between two shops, on plinths
      for(let i=0;i<=n;i++){const u=U(i===0?x0+.17:i===n?x1-.17:x0+w*i/n),h=o.fascia?yb:y+3.02;if(!o.fascia&&b0.top-y<3.1)break
        K.box(M,F,u-.14,u+.14,0,.075,y-.02,h,T,'flr');K.box(M,F,u-.17,u+.17,0,.11,y-.02,y+.3,T,'flrt');K.box(M,F,u-.17,u+.17,0,.11,h-.15,h,T,'flrtd');if(X)K.fa.lesena(K.strati(null,X,F,u,0),K,F,u,0,y,{h:h-y,col:T.col,tipo:H(171)<.5?0:1,seed:Math.floor(H(172)*200)+i,g:Q.g0})}
      if(!o.fascia)return
      for(const d of soglie)K.scalini(M,X,F,U(d),y,Math.min(...[-.5,0,.5].map(e=>Q.gy(K.at(F,U(d)+e,.4,0),y)+.04)),Q.seed) // (where the street falls away along the front)
      K.box(M,F,U(x0)-.03,U(x1)+.03,0,.2,yb+hb-.09,yb+hb,T,'fd')
      if(X){for(let u=U(x0)+.1;u<U(x1)-.1;u+=.3)K.box(X,F,u,u+.1,.2,.3,yb+hb-.09,yb+hb,T,'flrd')
        const l=Math.max(2,Math.round(w/2.6));if(H(147)<.7&&Q.insegna?.o>.09&&Q.insegna.h>=.45)for(let i=0;i<l;i++)collo(Q,F,U(x0)+w*(i+.5)/l,yb+hb+.28,i%2===0)}
      if(H(146)<.55){Q.tenda=true;const S=sty(C.AWNING,pick([[.25,.04,.03],[.04,.14,.08],[.05,.07,.17],[.34,.28,.17]],H(148)),{seed:H(149)<.5?0:255});let i=0
        while(i<luci.length){let j=i;while(j+1<luci.length&&luci[j+1][0]-luci[j][1]<.2)j++;tendone(Q,F,U(luci[i][0])-.1,U(luci[j][1])+.1,yb-.02,S);i=j+1}}
    })
    if(!Q.far)Q.after.push(()=>fuori(Q,b0,luci,o))
    return luci
  }
  // a canvas awning with a scalloped valance on its frame
  function tendone(Q,F,a,b,y1,S){const {M,X}=Q,K=kitOf(),d=1.15,drop=.6,A=(u,o,y)=>K.at(F,u,o,y),n=Math.max(2,Math.round((b-a)/.26))
    if(X){K.fa.tenda(K.strati(M,X,F,(a+b)/2,.6),K,F,(a+b)/2,0,y1,{w:Math.round((b-a)*4)/4,alt:drop,sporto:d,vol:.24,col:S.col,righe:S.seed>.5,seed:Math.floor(Q.H(150)*200)});return}
    M.face([A(a,.04,y1),A(b,.04,y1),A(b,d,y1-drop),A(a,d,y1-drop)],[a,0,b,0,b,1.3,a,1.3],S,[F.nx,1,F.nz])
    M.face([A(a,.04,y1-.02),A(b,.04,y1-.02),A(b,d,y1-drop-.02),A(a,d,y1-drop-.02)],[a,0,b,0,b,1.3,a,1.3],S,[-F.nx,-1,-F.nz])
    for(const [e,s] of [[a,-1],[b,1]])for(const k of [1,-1])M.face([A(e+s*k*.004,.04,y1),A(e+s*k*.004,d,y1-drop),A(e+s*k*.004,.04,y1-drop)],[0,0,1.3,0,0,.6],S,[F.tx*s*k,0,F.tz*s*k])
    for(let i=0;i<n;i++){const u0=lerp(a,b,i/n),u1=lerp(a,b,(i+1)/n),c=(u0+u1)/2,p=[[u0,y1-drop],[u1,y1-drop],[u1,y1-drop-.12],[c+.04,y1-drop-.19],[c-.04,y1-drop-.19],[u0,y1-drop-.12]]
      for(const s of [1,-1]){const f=(...q)=>(X||M).face(q.map(([u,y])=>A(u,d+s*.004,y)),q.flat(),S,[F.nx*s,0,F.nz*s]);f(p[0],p[1],p[2],p[5]);f(p[5],p[2],p[3],p[4])}}
    if(X){const s=tr([.5,.5,.49]);for(const u of [a+.02,b-.02])K.beam(X,A(u,.05,y1-drop+.02),A(u,d-.02,y1-drop+.02),.022,s);K.beam(X,A(a,d-.02,y1-drop+.02),A(b,d-.02,y1-drop+.02),.022,s)}
  }
  // a gooseneck lamp over the board
  function collo(Q,F,u,y,conta){const {X}=Q,K=kitOf(),d=sty(C.DARK,[.035,.05,.04]),A=(o,h)=>K.at(F,u,o,y+h),p=[[0,-.04],[.1,.14],[.3,.2],[.46,.12]]
    if(!X){K.box(X,F,u-.05,u+.05,0,.03,y-.09,y+.01,d,'flrtd');for(let i=1;i<4;i++)K.beam(X,A(...p[i-1]),A(...p[i]),.024,d)}
    if(X){K.fa.lampada(K.strati(null,X,F,u,.3),K,F,u,0,y-.05,{tipo:'collo',sporto:.5,col:pick([[.03,.031,.033],[.018,.055,.032],[.7,.69,.65],[.2,.03,.025]],Q.H(151)),seed:Math.floor(Q.H(152)*200)});if(conta)Q.lamps.push(A(.5,-.16));return}
    const c=A(.48,0);shaft(X,c[0],c[2],y-.02,y+.11,.15,.035,d,9);K.box(X,F,u-.07,u+.07,.41,.55,y-.012,y-.006,sty(C.LAMP,[1,1,1]),'d');if(conta)Q.lamps.push(A(.5,-.08))}
  // what a shop puts out in October, against its wall or on its porch
  function fuori(Q,b0,luci,o){const {X,H}=Q;if(!X||!luci.length)return
    const K=kitOf(),F=lato(Q,b0,'f').F,U=x=>x-b0.x0,giu=(u,o_)=>o.fascia?Q.gy(K.at(F,u,o_,0),Q.g0):b0.floor-.04,legno=sty(L.LUMBER,[.42,.36,.29],{seed:7})
    const [a,b]=luci[Math.floor(H(160)*luci.length)],c=(U(a)+U(b))/2
    if(H(161)<.6&&b-a>1.5){const y=giu(c,.45),l=Math.min(.75,(b-a)/2-.1) // a bench under the window
      for(const s of [-1,1]){K.box(X,F,c+s*(l-.1)-.03,c+s*(l-.1)+.03,.22,.62,y,y+.42,legno,'fblr');K.box(X,F,c+s*(l-.1)-.03,c+s*(l-.1)+.03,.2,.25,y+.42,y+.85,legno,'fblrt')}
      K.box(X,F,c-l,c+l,.22,.66,y+.42,y+.46,legno,'fblrtd');for(const h of [.56,.72])K.box(X,F,c-l,c+l,.22,.25,y+h,y+h+.1,legno,'fbtd')}
    const d=U(Q.dx);for(const s of H(162)<.5?[1]:[-1,1]){const u=d+s*.86,p=K.at(F,u,.36,0),y=giu(u,.36);if(H(163+s)<.75)vaso(X,p[0],y,p[2],.24,H(164+s)*9);else for(let i=0;i<3;i++){const q=K.at(F,u+(i-1)*.26,.3+.12*(i%2),0);zucca(X,q[0],y,q[2],.11+.06*H(165+i))}}}

  // ---- the porch along a shop front: a step up from the walk, the board on its eave
  function galleria(Q,p,o={}){const {m,H}=Q,w=m.x1-m.x0,h=o.h??2.86,rise=o.rise??.44
    portico(Q,{dep:p,posts:H(103)<.45?'turn':H(103)<.85?'square':'round',vic:H(103)<.62,spindle:H(103)<.2,hip:1,rise,h,sw:Math.min(w-.8,2.2+1.2*H(105)),skirt:'lattice',pitch:2.7,...o.p})
    const yf=m.floor-.04+h+.22;Q.insegna??={x:(m.x0+m.x1)/2,w:Math.min(w-.8,6),y:yf-.17,h:.5,o:p+.36,dietro:1};Q.tenda=true}
  // the parapet of a front that hides its roof: coping, brackets, frieze
  function corona(Q,o={}){Q.after.push(()=>{const {M,X,T,far,m}=Q,K=kitOf(),w=m.x1-m.x0,F=lato(Q,m,'f').F,y=m.fronte,A_=tr(Q.accent),mur=Q.brick
    K.box(M,F,0,w,-.14,0,m.top-.02,y,Q.W,'blrt')
    if(o.gradino&&!far){const a=w*.28,b=w*.72,h=.55;K.box(M,F,a,b,-.14,0,y-.02,y+h,Q.W,'fblr');K.box(M,F,a-.1,b+.1,-.18,.16,y+h,y+h+.1,T,'fblrtd')}
    if(mur){const S=Q.W,cap=sty(L.CONCRETE,[.95,.92,.86],{k:.6});K.box(M,F,-.08,w+.08,-.18,.1,y,y+.1,cap,'fblrtd');if(far)return
      // corbelled courses under the coping, a sawtooth band between them
      for(const [a,b,d] of [[-.12,0,.06],[-.26,-.12,.04],[-.62,-.5,.05],[-.68,-.62,.03]])K.box(M,F,-.0,w+.0,0,d,y+a,y+b,S,'flrtd')
      if(X)for(let u=.06;u<w-.1;u+=.24)K.box(X,F,u,u+.12,0,.045,y-.5,y-.26,S,'flrd');return}
    if(!far&&X){const l=w+.02;K.box(M,F,-.03,w+.03,-.18,.01,y-.01,y+.05,T,'fblrtd');K.fa.cornice(K.strati(M,X,F,w/2,.3),K,F,w/2,0,y,{l,tipo:'bottega',alto:.72,sporto:.46,col:T.col,seed:Math.floor(Q.H(153)*200)});K.box(M,F,.06,w-.06,0,.056,y-.6,y-.41,A_,'f')
      if(o.fila&&m.top<y-1.1)K.box(M,F,-.05,w+.05,0,.07,m.top-.2,m.top-.04,T,'flrtd');return}
    K.box(M,F,-.24,w+.24,-.18,.38,y,y+.13,T,'fblrtd');if(far)return
    K.box(M,F,-.14,w+.14,-.02,.24,y-.13,y,T,'flrd');K.box(M,F,-.04,w+.04,0,.06,y-.62,y-.13,A_,'flrd');K.box(M,F,-.06,w+.06,0,.1,y-.68,y-.62,T,'flrtd')
    const n=Math.max(3,Math.round(w/.85));for(let i=0;i<=n;i++){const u=.1+(w-.2)*i/n;K.box(M,F,u-.05,u+.05,.06,.23,y-.3,y-.13,T,'flrd');K.box(X||M,F,u-.045,u+.045,.06,.14,y-.52,y-.3,T,'flrd')}
    if(o.fila&&m.top<y-1.1)K.box(M,F,-.05,w+.05,0,.07,m.top-.2,m.top-.04,T,'flrtd')
  })}

  // the iron fire escape on the free side of a brick block
  function uscita(Q){const {X,H,m}=Q,K=kitOf();if(!X||Q.far)return;for(const e of H(174)<.5?['l','r']:['r','l']){const w=lato(Q,m,e),s=tratti(Q.blocks,m,w).find(s=>s.state==='open'&&s.u1-s.u0>5);if(!s)continue
    const u=lerp(s.u0+2.2,s.u1-2.2,.25+.5*H(175)),y=Math.max(...[-1.2,0,1.2].map(t=>Q.gy(K.at(w.F,u+t,.5,0),Q.g0)));if([-1.4,-.7,0,.7,1.4].some(t=>[.3,.9,1.5].some(o=>{const c=K.at(w.F,u+t,o,0);return dentro(c[0],c[2],Q.f.p)})))continue
    K.fa.antincendio(K.strati(X,X,w.F,u,.5),K,w.F,u,0,y,{piani:Array.from({length:m.st-1},(_,k)=>m.floor+m.h*(k+1)-y+.08),muro:Q.W,seed:Math.floor(H(176)*229)});return}}

  return {
    // ---- the gabled store: porch, shop windows, rooms over them, shingles in the gable
    emporio(Q){
      const {m,H,W}=Q;m.ridge='z';m.h=3.2;m.st=piani(Q,Q.A>120||H(20)<.55?2:1.5);if(m.st>2)m.st=2;m.pitch=.74+.28*H(81)
      if(W>11.2){const b=wing(Q,W-(8.2+1.2*H(83)),{st:1,in0:.5+1.4*H(84),pitch:.5,ridge:W>14.5?'x':'z'});if(b&&b.x1-b.x0>2.6)vetrina(Q,b.x0,b.x1,{b,n:1,senza:b.x1-b.x0<4.4})}
      coda(Q);if(m.st===1.5)m.top=m.floor+m.h+1.2
      Q.sp={win:{w:.84,h:1.7,sill:.72,pitch:2.25,style:H(27)<.6?1:2,hood:H(97)<.6?'crown':null,side:3.4},corner:.17,frieze:.3,roofO:{eave:.42,rake:.42,returns:H(92)<.5,attic:{w:.7,h:1.3,n:2},barge:H(92)>.78?'scallop':null}}
      if(!Q.brick&&H(93)<.6)Q.gableCol={col:Q.sc[2]}
      const p=strip(Q,2.1+.3*H(86),7);vetrina(Q,m.x0,m.x1,{fascia:!p});if(p)galleria(Q,p)
      ali(Q);if(H(50)<.6)fumaiolo(Q,(m.x0+m.x1)/2+(H(51)-.5),lerp(m.z0,m.z1,.6));servizio(Q)
    },
    // ---- the false front: a square board wall before a plain gabled shed
    facciata(Q){
      const {m,H,W}=Q;m.ridge='z';m.h=3.2;m.st=piani(Q,Q.A>150&&H(20)<.65?2:1);m.pitch=.42+.12*H(81)
      if(W>12.4){const b=wing(Q,W-(8+2*H(83)),{st:1,in0:.2+H(84),pitch:.4,ridge:W>15.5?'x':'z'});if(b&&b.x1-b.x0>2.6)vetrina(Q,b.x0,b.x1,{b,n:1,senza:b.x1-b.x0<4.4})}
      coda(Q);m.top=m.floor+m.st*m.h+.52;const w=m.x1-m.x0;m.fronte=m.top+Math.max(1.25,w/2*m.pitch+.4)+.3*H(85)
      Q.sp={win:{w:.86,h:1.7,sill:.74,pitch:2.4,style:H(27)<.6?1:2,hood:H(97)<.7?'crown':null,side:3.4},corner:.17,frieze:.26,roofO:{eave:.3,rake:.28,attic:{w:.62,h:.9,n:1},vent:false}}
      const p=H(86)<.45?strip(Q,2,7):null;m.rb={x0:m.x0,x1:m.x1,z0:m.z0+.32,z1:m.z1};m.ro={noend:[-1],norake:[-1],rake:.28} // (its roof starts behind the board wall)
      corona(Q,{gradino:w>6&&H(88)<.4,fila:!!p||m.st>1})
      // the board stands on the bare boards over the shop windows, or up on the parapet
      if(m.st<2){Q.insegna={x:(m.x0+m.x1)/2,w:w-1.4,y:m.top+.06,h:Math.min(.62,m.fronte-m.top-.95),o:.02};Q.after.push(()=>{if(Q.X&&H(147)<.7&&Q.insegna.h>=.45)for(const u of w>7?[.25,.5,.75]:[.32,.68])collo(Q,lato(Q,m,'f').F,w*u,Q.insegna.y+Q.insegna.h+.3,true)})}
      vetrina(Q,m.x0,m.x1,{fascia:!p});if(p)galleria(Q,p,{rise:.36})
      ali(Q);if(H(50)<.5)fumaiolo(Q,(m.x0+m.x1)/2+1,lerp(m.z0,m.z1,.55));servizio(Q)
    },
    // ---- the long store, its eave to the street over a gallery, dormers above
    fila(Q){
      const {m,H,W,D}=Q;m.ridge='x';m.h=3.1;m.st=piani(Q,H(20)<.6?1.5:Q.A>170?2:1);if(m.st>2)m.st=2;m.pitch=.62+.22*H(81);if(m.st===1.5)m.top=m.floor+m.h+1.05
      if(D>10.2)ell(Q,D-(8.3+H(91)),{a:.08+.3*H(94),b:.62+.3*H(95),st:1,roof:H(96)<.4?'lean':'gable',pitch:H(96)<.4?.26:.55})
      Q.sp={win:{w:.84,h:1.6,sill:.72,pitch:2.5,style:H(27)<.6?1:2,hood:H(97)<.4?'crown':null},corner:.17,frieze:.28,roofO:{eave:.42,rake:.4,returns:H(92)<.5,attic:{w:.74,h:1.2,n:2}}}
      const p=strip(Q,2.2,6),n=Math.max(1,Math.round(W/7.6)),x=(m.x0+m.x1)/2;vetrina(Q,m.x0,m.x1,{n,fascia:!p});if(p)galleria(Q,p,{rise:.42})
      // a cross gable over the middle, on a long one every dozen metres
      const g=H(98)<.55||m.st<1.5||W>17,gw=Math.min(5.2,W*.3),gx=!g?[]:W>24?Array.from({length:Math.round(W/13)},(_,i,k=Math.round(W/13))=>lerp(m.x0,m.x1,(i+.5)/k)):[x];for(const c of gx)frontespizio(Q,c,gw,{pitch:.95,attic:{w:.76,h:1.2,n:2},returns:0})
      if(m.st===1.5){const k=Math.max(2,Math.round(W/4.2));abbaini(Q,m,k,1.55,'gable',{set:.8,at:Array.from({length:k},(_,i)=>-W/2+W*(i+.5)/k).filter(u=>gx.every(c=>Math.abs(u-c+x)>gw/2+1.1))})}
      ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,H(51)<.5?.2:.8),(m.z0+m.z1)/2+.4);servizio(Q)
    },
    // ---- two storeys under a flat roof, square bays over the shop windows
    doppia(Q){
      const {m,H}=Q;m.h=3.25;m.st=2;m.roof='flat';coda(Q);m.top=m.floor+2*m.h+.2;m.fronte=m.top+1.05;m.para=.42
      Q.sp={win:{w:.88,h:1.75,sill:.72,pitch:2.4,style:1,hood:'crown',side:3.2},corner:.17,frieze:.3,roofO:{eave:.3,rake:.28,vent:false}}
      const w=m.x1-m.x0,b=w>8.2?[.24,.76]:[.5];corona(Q);vetrina(Q,m.x0,m.x1,{fascia:1})
      for(const t of b){const x=lerp(m.x0,m.x1,t);(m.keep??=[]).push({side:'f',a:x-1.35,b:x+1.35,y0:m.floor+m.h})
        Q.after.push(()=>bovindo(Q,lato(Q,m,'f').F,x-m.x0,2.3,.62,[m.floor+m.h+.42],{base:m.floor+m.h+.08,hang:1,h:2.32,wh:1.55,cap:.42}))}
      ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,H(51)<.5?.12:.88),lerp(m.z0,m.z1,.45),{y:m.top+.1});servizio(Q)
    },
    // ---- the brick block: corbelled parapet, stone lintels, a wooden shop front
    blocco(Q){
      const {m,H}=Q;m.h=3.4;m.st=piani(Q,Q.A>130&&H(20)<.75?2:1);m.roof='flat';coda(Q);m.top=m.floor+m.st*m.h+.25;m.fronte=m.top+1.15;m.para=.42;Q.shutter=null
      Q.sp={win:{w:.94,h:1.9,sill:.75,pitch:2.5,style:H(27)<.6?0:1,side:3.6},corner:0,frieze:0,roofO:{eave:.3,rake:.28,vent:false}}
      if(m.st>1&&H(173)<.75)Q.after.push(()=>uscita(Q));corona(Q);vetrina(Q,m.x0,m.x1,{fascia:1});ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,H(51)<.5?.1:.9),lerp(m.z0,m.z1,.4),{y:m.top+.1});servizio(Q)
    }
  }
}
// a house turned shop: a wide window beside the door, the board on its porch,
// or on two posts in the grass before it
export function adatta(Q){
  const {m,H}=Q,d=m.doors?.find(q=>q.main),K=kitOf();if(!d)return
  const l=d.at-m.x0,r=m.x1-d.at,e=r>l?1:-1,s=Math.max(l,r)-1.5
  if(s>1.5){const w=Math.min(2.5,s-.1);m.doors.push({side:'f',at:d.at+e*(1.05+s/2),w,yo:.62,h:1.7,kind:'shop',style:mostra(Q.f.name,...K.at(lato(Q,m,'f').F,d.at-m.x0,0,0).filter((_,k)=>k!==1))+(H(144)<.5?2:H(144)<.75?1:0),depth:.14,fix:1,lit:H(145)<.86,sash:Q.sc[1]});(Q.luci??=[]).push([d.at+e*(1.05+s/2)-w/2,d.at+e*(1.05+s/2)+w/2,m.floor])}
  const P=Q.porchAt;Q.tenda=true
  if(P&&P.h&&!P.up)Q.insegna={x:(P.x0+P.x1)/2,w:Math.min(P.x1-P.x0-.8,4.2),y:m.floor-.04+P.h+.06,h:.46,o:P.dep+.36,dietro:1}
  else if((P?Q.room:Q.room-1.6)>2.2){const o=(P?.dep||0)+1.9,x=lerp(m.x0,m.x1,H(167)<.5?.2:.8);Q.insegna={x,w:1.7,y:0,h:.62,o,dietro:1,pali:1}
    Q.after.push(()=>{const F=lato(Q,m,'f').F,y=Q.gy(K.at(F,x-m.x0,o,0),Q.g0);Q.insegna.y=y+.95;if(!Q.far)for(const k of [-1,1])K.box(Q.M,F,x-m.x0+k*.98-.05,x-m.x0+k*.98+.05,o-.05,o+.05,y-.3,y+1.85,Q.T,'fblrt')})}
}

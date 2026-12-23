// Real routes: the ordinary houses of the villages, their barns, garages and
// sheds, on their true footprints (src/real-buildings.js hands them over).
// Footprint-real: outline, position, orientation, ground, any tagged storeys.
// STYLED from general knowledge of the Hudson Valley, the Catskills, the
// Lake George shore and the Adirondacks: which house stands on the plan and
// everything above the sill.
//
// An aerial footprint is a roof outline: the front porch, the kitchen ell and
// the lean-to at the back are inside it. So a plan is not extruded; it is cut
// into the volumes such a roof usually covers (main block, porch strip, ell,
// wing, garage), each with its own height and roof, and only then do gables,
// dormers, bays, turrets, chimneys and porches go on.
//
// House coordinates: x along the street front, z from the front wall back
// into the lot. A block is {x0,x1,z0,z1,floor,top,st,ridge:'x'|'z',roof,...}.
import {L,C} from './real-casa.js'
import {scale} from './ottobre.js'
import {fianco,cieco} from './real-fianchi.js'
import {ingombra} from './ingombri.js'

let K=null
const TAU=Math.PI*2
const lerp=(a,b,t)=>a+(b-a)*t
const pick=(a,h)=>a[Math.min(a.length-1,Math.max(0,Math.floor(h*a.length)))]
const wpick=(list,h)=>{let t=0;for(const [w] of list)t+=w;let a=h*t;for(const e of list){a-=e[0];if(a<=0)return e[1]}return list[list.length-1][1]}
const NOUV=[0,0,1,0,1,1,0,1]

// ---- colours: body, trim, accent (gable shingles, sash), door (linear albedo)
const WHITE=[.74,.73,.69],LINEN=[.68,.65,.57],CREAM=[.7,.62,.44],BUTTER=[.7,.57,.29],STRAW=[.58,.47,.26],RED=[.3,.05,.033],BRICKRED=[.33,.1,.065],SAGE=[.33,.38,.28],OLIVE=[.22,.23,.13],
  SLATE=[.24,.31,.38],COLONIAL=[.2,.27,.35],GREY=[.42,.42,.4],DOVE=[.55,.55,.53],TAUPE=[.4,.35,.28],TAN=[.5,.42,.3],BROWN=[.15,.095,.055],UMBER=[.095,.062,.04],FOREST=[.06,.12,.075],HONEY=[.46,.29,.13],
  CHAR=[.1,.105,.11],PLUM=[.2,.09,.1],TEAL=[.13,.24,.24],MINT=[.5,.6,.5],ROSE=[.52,.33,.28],OFF=[.78,.77,.73],BLACK=[.035,.035,.035]
const SCHEMES={
  // body, trim, accent, door/shutter
  plain:[[8,[WHITE,OFF,WHITE,[.05,.1,.06]]],[4,[WHITE,OFF,WHITE,BLACK]],[2,[CREAM,OFF,CREAM,[.2,.04,.03]]],[2,[BUTTER,OFF,BUTTER,[.05,.1,.06]]],[2,[GREY,OFF,GREY,[.28,.04,.03]]],[1.6,[SLATE,OFF,SLATE,[.3,.05,.04]]],
    [1.4,[SAGE,OFF,SAGE,[.2,.04,.03]]],[1.4,[TAN,OFF,TAN,[.07,.1,.16]]],[1.2,[RED,OFF,RED,BLACK]],[1,[DOVE,OFF,DOVE,[.07,.1,.16]]],[.8,[TAUPE,OFF,TAUPE,BLACK]],[.7,[COLONIAL,OFF,COLONIAL,[.3,.05,.04]]],[.4,[MINT,OFF,MINT,[.05,.1,.06]]]],
  victorian:[[3,[SAGE,CREAM,BRICKRED,[.2,.04,.03]]],[3,[BUTTER,OFF,SAGE,[.05,.1,.06]]],[2,[SLATE,OFF,ROSE,PLUM]],[2,[WHITE,OFF,WHITE,[.05,.1,.06]]],[2,[ROSE,CREAM,PLUM,PLUM]],[2,[TEAL,CREAM,BRICKRED,[.28,.04,.03]]],[1.5,[OLIVE,CREAM,STRAW,BRICKRED]],
    [1.5,[GREY,OFF,COLONIAL,[.28,.04,.03]]],[1,[PLUM,LINEN,SAGE,[.06,.1,.06]]],[1.5,[CREAM,OFF,BRICKRED,[.05,.1,.06]]]],
  camp:[[4,[BROWN,FOREST,BROWN,FOREST]],[3,[BROWN,[.27,.042,.03],BROWN,[.24,.04,.03]]],[3,[UMBER,OFF,UMBER,FOREST]],[2.4,[FOREST,OFF,FOREST,[.3,.05,.035]]],[1.6,[RED,OFF,RED,FOREST]],[1.6,[HONEY,FOREST,HONEY,FOREST]],[1.4,[GREY,OFF,GREY,FOREST]],[1,[TAN,FOREST,TAN,FOREST]],[1,[WHITE,FOREST,WHITE,FOREST]]],
  modern:[[4,[WHITE,OFF,WHITE,BLACK]],[3,[LINEN,OFF,LINEN,[.28,.04,.03]]],[3,[DOVE,OFF,DOVE,BLACK]],[2.4,[GREY,OFF,GREY,[.28,.04,.03]]],[2,[SLATE,OFF,SLATE,BLACK]],[2,[TAN,OFF,TAN,FOREST]],[1.5,[SAGE,OFF,SAGE,BLACK]],[1,[CREAM,OFF,CREAM,FOREST]],[1,[CHAR,OFF,CHAR,HONEY]]]
}
const ROOFS={shingle:[[4,[.1,.1,.1]],[4,[.17,.165,.16]],[3,[.2,.165,.13]],[2,[.14,.15,.165]],[1.5,[.24,.235,.225]],[1,[.09,.13,.1]],[1,[.21,.1,.075]]],
  metal:[[3,[.055,.15,.085]],[2,[.3,.05,.035]],[3,[.36,.37,.38]],[1.5,[.075,.075,.08]],[2,[.17,.1,.06]],[1,[.2,.28,.35]]]}

// house paint is earth pigment and chalk, and ten years old: every colour is
// pulled towards its own warm grey, the strong ones most
const vero=(c,k=.4)=>{const m=Math.max(...c),s=m?1-Math.min(...c)/m:0,l=.3*c[0]+.59*c[1]+.11*c[2],a=k*(.42+.75*s);return [c[0]+(l*1.06-c[0])*a,c[1]+(l-c[1])*a,c[2]+(l*.93-c[2])*a]}
// ---- small solids -------------------------------------------------------
const sty=(c,col,o)=>K.sty(c,col,o)
// a tapered box (piers, posts, chimney shoulders): half sizes at foot and head
function taper(M,F,u,o,y0,y1,a0,b0,a1,b1,S,top=true){
  const q=(s,t,k)=>K.at(F,u+s*(k?a1:a0),o+t*(k?b1:b0),k?y1:y0),h=y1-y0
  for(const [s0,t0,s1,t1,n] of [[-1,1,1,1,[F.nx,0,F.nz]],[1,-1,-1,-1,[-F.nx,0,-F.nz]],[1,1,1,-1,[F.tx,0,F.tz]],[-1,-1,-1,1,[-F.tx,0,-F.tz]]]){
    const w=s0===s1?b0*2:a0*2
    M.face([q(s0,t0,0),q(s1,t1,0),q(s1,t1,1),q(s0,t0,1)],[0,y0,w,y0,w,y1,0,y1],S,n)}
  if(top)M.face([q(-1,-1,1),q(1,-1,1),q(1,1,1),q(-1,1,1)],[0,0,2*a1,0,2*a1,2*b1,0,2*b1],S,[0,1,0])
  void h
}
// an upright round shaft of n sides, radius r0 at the foot, r1 at the head
function shaft(M,x,z,y0,y1,r0,r1,S,n=8,cap=false){
  const p=(i,r,y)=>[x+Math.cos(TAU*i/n)*r,y,z+Math.sin(TAU*i/n)*r]
  for(let i=0;i<n;i++){const m=TAU*(i+.5)/n,c=r0*TAU/n
    M.face([p(i,r0,y0),p(i+1,r0,y0),p(i+1,r1,y1),p(i,r1,y1)],[i*c,y0,(i+1)*c,y0,(i+1)*c,y1,i*c,y1],S,[Math.cos(m),0,Math.sin(m)])
    if(cap)M.face([p(i,r1,y1),p(i+1,r1,y1),[x,y1,z]],[0,0,1,0,.5,1],S,[0,1,0])}
}
// a flat sawn plate seen from both sides: pts [along the wall, y] fanned
// from the first, thickness 2*d around offset o
function plate(M,F,pts,o,S,d=.025){
  for(const s of [-1,1])for(let i=2;i<pts.length;i++){const t=[pts[0],pts[i-1],pts[i]];M.face(t.map(([u,y])=>K.at(F,u,o+s*d,y)),t.flat(),S,[F.nx*s,0,F.nz*s])}
}
// the same plate standing at right angles to the wall: pts [out, y] at u
function fin(M,F,u,pts,S,d=.025){
  for(const s of [-1,1])for(let i=2;i<pts.length;i++){const t=[pts[0],pts[i-1],pts[i]];M.face(t.map(([o,y])=>K.at(F,u+s*d,o,y)),t.flat(),S,[F.tx*s,0,F.tz*s])}
}
// a sawn porch bracket: a quarter curve springing from the post to the beam
const curve=(u,y,s,w,h)=>{const p=[[u,y]];for(let i=0;i<=4;i++){const a=Math.PI/2*i/4;p.push([u+s*w*(1-Math.sin(a)),y-h*(1-Math.cos(a))])}return p}

// ---- roofs --------------------------------------------------------------
// the height of a porch roof over a world point, or null: a rain pipe that
// meets one empties onto it instead of running on through the gallery
function sotto(Q,p){
  const h=Q.HF,x=(p[0]-h.ox)*h.tx+(p[2]-h.oz)*h.tz,z=-((p[0]-h.ox)*h.nx+(p[2]-h.oz)*h.nz);let y=null
  for(const f of Q.falde||[])for(const s of f.segs){
    const l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),a=((x-s.a[0])*(s.b[0]-s.a[0])+(z-s.a[1])*(s.b[1]-s.a[1]))/l,o=(x-s.a[0])*s.n[0]+(z-s.a[1])*s.n[1]
    if(a>-.35&&a<l+.35&&o>-.2&&o<f.dep+.3)y=Math.max(y??-1e9,f.y)}
  return y
}
// eave trim between two plan points at eave height: fascia, soffit back to
// the wall, gutter with its downspouts, icicles. n: outward.
function gronda(Q,a,b,nx,nz,ye,ov,top,o={}){
  const {M,X,T}=Q,len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.15)return
  const F=K.frame(a[0],a[1],(b[0]-a[0])/len,(b[1]-a[1])/len,nx,nz),th=o.th??.2
  M.face([K.at(F,0,0,ye-th),K.at(F,len,0,ye-th),K.at(F,len,0,ye),K.at(F,0,0,ye)],[0,0,len,0,len,th,0,th],T,[nx,0,nz])
  if(ov>.02)M.face([K.at(F,0,0,ye-th),K.at(F,len,0,ye-th),K.at(F,len,-ov,o.box?ye-th:top-.03),K.at(F,0,-ov,o.box?ye-th:top-.03)],[0,0,len,0,len,ov,0,ov],T,[0,-1,0])
  if(o.gut){
    const tondo=Q.H(57)<.16,tubi={col:tondo?undefined:Q.G_.col,seed:Math.floor(Q.H(58)*229)};if(X)K.fa.canale(K.strati(M,X,F,len/2,0),K,F,len/2,0,ye-.02,{l:len-.06,tipo:tondo?'mezzo':'K',...tubi});else K.box(M,F,.03,len-.03,0,.12,ye-.14,ye-.02,Q.G_,'fblrd')
    // the pipes come down on the wall's corner boards, not at the end of the overhang
    const e0=(o.in?.[0]||0)+.14,e1=len-(o.in?.[1]||0)-.14,ends=len>9?[e0,e1]:[Q.H(31+o.k)<.5?e0:e1]
    for(const u of ends){
      const yp=sotto(Q,K.at(F,u,-ov+.06,0));if(yp!=null&&top-.3<yp+.25)continue
      if(X){const p=K.at(F,0,-ov,0),D=K.frame(p[0],p[2],F.tx,F.tz,nx,nz),y0=yp??Q.gy(K.at(F,u,-ov+.3,0),Q.base+.5),h=ye-.11-y0;if(h>.7){K.fa.pluviale(K.strati(M,X,D,u,.1),K,D,u,0,y0,{h,sporto:ov+.06,tipo:tondo?'tondo':'quadro',piede:yp!=null?'gomito':Q.H(59+(o.k||0))<.7?'blocco':'tubo',...tubi});continue}}
      K.box(M,F,u-.04,u+.04,-ov+.02,-ov+.1,yp??Q.base+.35,top-.3,Q.G_,'flr')
      K.box(M,F,u-.04,u+.04,-ov+.02,.06,ye-.32,ye-.24,Q.G_,'lrtd')
      if(X&&yp!=null)K.box(X,F,u-.045,u+.045,-ov+.02,-ov+.34,yp-.02,yp+.07,Q.G_,'flrt')
      else if(X){const g=Q.gy(K.at(F,u,-ov+.3,0),Q.base+.5);K.box(X,F,u-.045,u+.045,-ov+.02,-ov+.36,g+.1,g+.19,Q.G_,'flrt');K.box(X,F,u-.15,u+.15,-ov+.2,-ov+.75,g-.1,g+.07,sty(L.CONCRETE,[.9,.88,.85]),'fblrt')}
    }
  }
  if(X)K.icicles(X,K.at(F,.05,o.gut?.1:0,ye-th),K.at(F,len-.05,o.gut?.1:0,ye-th),Q.seed*2.3+(o.k||0))
}
// the wall of a gable between the plate and the rakes, with real holes in it
// (the shade under an eave is measured from S.e: a gable is not all in it)
const sale=(S,y)=>S.e<y?{...S,e:y}:S
function frontone(Q,F,hv,top,rise,S,holes,dy=0){
  S=sale(S,top+rise+.6)
  const {M}=Q,n=[F.nx,0,F.nz],q=(u,y)=>K.at(F,u,0,y),xl=y=>hv*(y-top)/rise,W=2*hv
  const f=(...p)=>M.face(p.map(([u,y])=>q(u,y)),p.flat(),S,n)
  if(!holes.length){f([0,top],[W,top],[hv,top+rise+dy]);return}
  const v0=Math.min(...holes.map(h=>h.v0)),v1=Math.max(...holes.map(h=>h.v1)),hs=holes.slice().sort((a,b)=>a.u0-b.u0)
  f([0,top],[W,top],[W-xl(v0),v0],[xl(v0),v0])
  let u=xl(v0),u1=xl(v1)
  for(const h of hs){f([u,v0],[h.u0,v0],[h.u0,v1],[u1,v1]);u=u1=h.u1}
  f([u,v0],[W-xl(v0),v0],[W-xl(v1),v1],[u1,v1])
  f([xl(v1),v1],[W-xl(v1),v1],[hv,top+rise+dy])
  for(const h of hs)K.opening(M,F,h,S,Q.ctx)
}
// a gable roof on part R (u along the ridge). o: eave, rake, sag, gaps
// {'1':[[u0,u1]],'-1':[...]} where the overhang stops for a wall gable,
// cut: the side a lean-to carries on from, noend: [ends not drawn], attic,
// vent, returns, barge ('scallop'|'plain'|'curl'), truss, tails, gable: wall
function tetto(Q,R,top,pitch,o={}){
  const {M,X,far,T}=Q,{hu,hv}=R,ov=o.eave??.4,rk=o.rake??.32,th=o.th??.2,rise=hv*pitch,ridge=top+rise,U=hu+rk
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v],xz=p=>[p[0],p[2]]
  const RS={...(o.roof||Q.R_),g:-1e4,e:1e4},n=o.sag&&!far?6:1,sag=u=>o.sag?-o.sag*Math.max(0,1-(u/hu)**2):0
  for(const s of [-1,1]){
    const e=o.cut===s?0:ov,ve=s*(hv+e),ye=top-e*pitch,len=Math.hypot(hv+e,rise+e*pitch),hint=[R.nx*s*pitch,1,R.nz*s*pitch]
    const spans=[];let u=-U
    for(const [a,b] of (o.gaps?.[s]||[]).slice().sort((p,q)=>p[0]-q[0])){if(a>u)spans.push([u,a,1]);spans.push([Math.max(u,a),b,0]);u=b}
    if(u<U)spans.push([u,U,1])
    for(const [a,b,full] of spans){
      const v0=full?ve:s*hv,y0=full?ye:top,l0=full?0:Math.hypot(e,e*pitch)
      for(let i=0;i<n;i++){const p=lerp(a,b,i/n),q=lerp(a,b,(i+1)/n)
        M.face([P(p,v0,y0),P(q,v0,y0),P(q,0,ridge+sag(q)),P(p,0,ridge+sag(p))],[p,l0,q,l0,q,len,p,len],RS,hint)}
      if(!far&&full&&e)gronda(Q,xz(P(a,ve,0)),xz(P(b,ve,0)),R.nx*s,R.nz*s,ye,e,top,{gut:o.gut!==false&&Q.gut,th,k:s+2+(a>0?3:0),in:[a<=-U+.01?rk:0,b>=U-.01?rk:0]})
      if(X&&full&&e&&!o.sag&&RS.code===L.SLATE&&pitch<1.6&&b-a>3&&Q.H(66)<(/barn|inn|empire|queen|gothic|ital/.test(Q.kind)?.7:.22)){const c=P((a+b)/2,ve,0),G=K.frame(c[0],c[2],R.tx,R.tz,R.nx*s,R.nz*s);K.fa.paraneve(K.strati(null,X,G,0,0),K,G,0,0,ye,{l:b-a-.5,pend:pitch,file:1+(Q.H(64)<.35),seed:Math.floor(Q.H(65)*229)})}
    }
    if(X&&o.tails){
      const G=K.frame(...xz(P(0,s*hv,0)),R.nx*s,R.nz*s,R.tx,R.tz),w=sty(C.TRIM,o.tails)
      for(let t=-hu+.25;t<hu-.1;t+=.62)fin(X,K.frame(G.ox,G.oz,G.nx,G.nz,G.tx,G.tz),t,[[0,top-.05],[e-.02,top-.05-e*pitch],[e-.02,top-.2-e*pitch],[0,top-.24]],w,.04)
    }
  }
  for(const e of [-1,1]){
    const skip=o.noend?.includes(e)
    const a=P(e*hu,-e*hv,top),b=P(e*hu,e*hv,top),F=K.frame(a[0],a[2],(b[0]-a[0])/(2*hv),(b[2]-a[2])/(2*hv),R.tx*e,R.tz*e)
    if(!skip){
      const S=o.gable||Q.Gw||Q.W,holes=[]
      if(o.attic&&rise>1.9&&!o.attic.no?.includes(e)){
        const A=o.attic,ww=Math.min(A.w,hv*.42),hh=Math.min(A.h,rise*.46),y=top+Math.max(.25,rise*.2),k=A.n===2&&hv>2.6?2:1
        if(hv*(y+hh-top)/rise<hv-(k===2?ww+.12:ww/2)-.06)for(let i=0;i<k;i++){const c=k===2?hv+(i?1:-1)*(ww/2+.07):hv;holes.push({u0:c-ww/2,u1:c+ww/2,v0:y,v1:y+hh,kind:'win',style:A.style??Q.winStyle,sash:A.sash})}
      }
      frontone(Q,F,hv,top,rise,S,holes)
      if(!far){
        const lo=holes.length?holes[0].v1+.55:top+rise*.45,vh=Math.min(.6,rise*.2),vw=Math.min(.26,hv*.14)
        if(o.vent!==false&&rise>1.4&&hv*(lo+vh-top)/rise<hv-vw-.05){
          M.face([K.at(F,hv-vw,.012,lo),K.at(F,hv+vw,.012,lo),K.at(F,hv+vw,.012,lo+vh),K.at(F,hv-vw,.012,lo+vh)],[0,0,2*vw,0,2*vw,vh,0,vh],sty(C.SHUTTER,T.col),[F.nx,0,F.nz],vw*20,vh*10)
          K.box(M,F,hv-vw-.085,hv+vw+.085,0,.03,lo-.085,lo,T,'ftd');K.box(M,F,hv-vw-.085,hv+vw+.085,0,.03,lo+vh,lo+vh+.085,T,'ftd');K.box(M,F,hv-vw-.085,hv-vw,0,.03,lo,lo+vh,T,'flr');K.box(M,F,hv+vw,hv+vw+.085,0,.03,lo,lo+vh,T,'flr')
          if(X)K.fa.grata(K.strati(null,X,F,hv,0),K,F,hv,.018,lo,{w:2*vw,h:vh,trim:T.col,seed:Math.floor(K.hash(F.ox*.31+F.oz*.17,62)*229)})
        }
        // the belt where the gable's own cladding starts
        if(o.gable||Q.Gw){const a=Math.min(hv*.5,.16/pitch),b=2*hv-a // its ends cut to the slope, or they stick out through the roof
          K.box(M,F,-.02,2*hv+.02,0,.05,top-.1,top-.02,T,'fd');M.face([K.at(F,0,.05,top-.02),K.at(F,2*hv,.05,top-.02),K.at(F,b,.05,top+.12),K.at(F,a,.05,top+.12)],[0,0,2*hv,0,b,.14,a,.14],T,[F.nx,0,F.nz]);M.face([K.at(F,a,0,top+.12),K.at(F,b,0,top+.12),K.at(F,b,.05,top+.12),K.at(F,a,.05,top+.12)],[a,0,b,0,b,.05,a,.05],T,[0,1,0])}
        if(o.returns){
          // level with the eave it carries on from, and never out through the slope above
          const cal=Math.min(ov*pitch,.42),fuori=Math.max(0,cal-.15)/pitch,yt=top-cal,w=Math.min(.62,hv*.3)
          for(const [u0,u1] of [[-fuori,w],[2*hv-w,2*hv+fuori]]){
            K.box(M,F,u0,u1,0,rk+.02,yt-.32,yt-.02,T,'fbdlr')
            const y0=yt-.02,y1=yt+.13
            M.face([K.at(F,u0,0,y1),K.at(F,u1,0,y1),K.at(F,u1,rk+.06,y0),K.at(F,u0,rk+.06,y0)],[u0,0,u1,0,u1,.3,u0,.3],RS,[F.nx,1,F.nz])
            for(const [w,d] of [[u0,-1],[u1,1]])M.face([K.at(F,w,0,y1),K.at(F,w,rk+.06,y0),K.at(F,w,0,y0)],[0,0,1,0,0,1],T,[F.tx*d,0,F.tz*d])
          }
        }
        if(o.truss)incavallata(Q,F,hv,top,rise,rk-.06,o.truss)
      }
    }
    if(o.norake?.includes(e))continue
    // rake boards, their undersides, and what the carpenter cut into them
    for(const s of [-1,1]){
      const oe=o.cut===s?0:ov,y0=top-oe*pitch,d=o.barge?th+.12:th
      const q0=P(e*U,s*(hv+oe),y0),q1=P(e*U,0,ridge),dn=(p,k)=>[p[0],p[1]-k,p[2]]
      M.face([dn(q0,d),dn(q1,d),q1,q0],[0,0,1,0,1,d,0,d],T,[R.tx*e,0,R.tz*e])
      if(far)continue
      if(X){const v=s*e<0?1:-1;K.fa.rampa(K.strati(null,X,F,hv,rk),K,F,v>0?-oe:2*hv+oe,rk,y0,{l:v*(hv+oe),pend:v*pitch,d,tetto:RS,col:T.col,ricca:!o.barge,seed:Math.floor(Q.H(61)*229)})}
      const w0=P(e*hu,s*(hv+oe),y0-.02),w1=P(e*hu,0,ridge-.02)
      M.face([w0,w1,dn(q1,d),dn(q0,d)],NOUV,T,[0,-1,0])
      if(o.barge==='scallop'){
        // the scalloped lower edge: half-round drops along the board
        const L_=Math.hypot(hv+oe,rise+oe*pitch),m=Math.max(4,Math.round(L_/.42))
        for(let i=0;i<m;i++){
          const p=k=>{const t=(i+k)/m;return [lerp(q0[0],q1[0],t),lerp(q0[1],q1[1],t)-d,lerp(q0[2],q1[2],t)]},a=p(.04),b=p(.96),c=dn(p(.7),.17),g=dn(p(.3),.17)
          M.face([a,b,c,g],[0,0,.4,0,.3,.17,.1,.17],T,[R.tx*e,0,R.tz*e])
        }
      }
    }
    if(o.barge&&!far){
      // the turned pendant and finial at the peak
      const q=P(e*(U-.02),0,ridge),h=Math.min(1.3,rise*.35)
      taper(M,K.frame(q[0],q[2],R.tx,R.tz,R.nx,R.nz),0,0,ridge-h,ridge+.55,.045,.045,.03,.03,T)
      K.box(M,K.frame(q[0],q[2],R.tx,R.tz,R.nx,R.nz),-.08,.08,-.08,.08,ridge-h-.1,ridge-h+.06,T,'fblrtd')
      if(rise>1.6){const F2=K.frame(q[0],q[2],R.nx,R.nz,R.tx*e,R.tz*e),w=hv*(h-.1)/rise-.05;K.box(M,F2,-w,w,-.03,.03,ridge-h+.05,ridge-h+.17,T,'fbtd')}
    }
  }
  if(!far)for(let i=0;i<n;i++){
    // the ridge cap follows the sag
    const a=lerp(-U,U,i/n),b=lerp(-U,U,(i+1)/n),ya=ridge+sag(a),yb=ridge+sag(b),w=o.ridgeW??.13
    for(const s of [-1,1])M.face([P(a,s*w,ya+.05-w*pitch),P(b,s*w,yb+.05-w*pitch),P(b,0,yb+.05),P(a,0,ya+.05)],[a,0,b,0,b,w*Math.hypot(1,pitch),a,w*Math.hypot(1,pitch)],{...RS,col:RS.col.map(v=>v*.85)},[R.nx*s*pitch,1,R.nz*s*pitch])
  }
  return ridge
}
// timber in the gable: collar, king post, struts (camps, stick style, chalets)
function incavallata(Q,F,hv,top,rise,o,S){
  const {M}=Q,y=top+rise*.34,w=hv*(1-.34)-.1,b=(p,q,d)=>K.beam(M,K.at(F,p[0],o,p[1]),K.at(F,q[0],o,q[1]),d,S)
  b([hv-w,y],[hv+w,y],.17);b([hv,y-.05],[hv,top+rise-.1],.16)
  b([hv-w*.55,y],[hv,y+(top+rise-y)*.62],.12);b([hv+w*.55,y],[hv,y+(top+rise-y)*.62],.12)
}
// a hip on a plan rectangle; o: eave, brackets, flat (a deck at this height)
function padiglione(Q,R,top,pitch,o={}){
  const {M,far,T}=Q,ov=o.eave??.5,P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  const hu=R.hu+ov,hv=R.hv+ov,ye=top-ov*Math.min(pitch,.6)*.6,lim=Math.min(hu,hv),run=o.flat?Math.min(lim-.3,o.flat/pitch):lim,rise=run*pitch,ridge=ye+rise
  const c=[[-hu,-hv],[hu,-hv],[hu,hv],[-hu,hv]],k=[[-hu+run,-hv+run],[hu-run,-hv+run],[hu-run,hv-run],[-hu+run,hv-run]],sl=Math.hypot(run,rise),RS={...(o.roof||Q.R_),g:-1e4,e:1e4}
  for(let i=0;i<4;i++){
    const j=(i+1)%4,a=c[i],b=c[j],p=k[j],q=k[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),nu=i===1?1:i===3?-1:0,nv=i===0?-1:i===2?1:0
    const n=[R.tx*nu+R.nx*nv,0,R.tz*nu+R.nz*nv]
    const pts=[P(a[0],a[1],ye),P(b[0],b[1],ye),P(p[0],p[1],ridge)],uv=[0,0,len,0,len-run,sl]
    if(Math.hypot(p[0]-q[0],p[1]-q[1])>.02){pts.push(P(q[0],q[1],ridge));uv.push(run,sl)}
    M.face(pts,uv,RS,[n[0]*pitch,1,n[2]*pitch])
    if(far){M.face([P(a[0],a[1],ye-.2),P(b[0],b[1],ye-.2),P(b[0],b[1],ye),P(a[0],a[1],ye)],NOUV,T,n);continue}
    const A=P(a[0],a[1],0),B=P(b[0],b[1],0)
    gronda(Q,[A[0],A[2]],[B[0],B[2]],n[0],n[2],ye,ov,top,{gut:Q.gut&&o.gut!==false,box:true,th:.22,k:10+i,in:[ov,ov]})
    if(o.brackets){
      const w0=c[i].map((v,m)=>v-Math.sign(v)*ov),wa=P(w0[0],w0[1],0),L_=len-2*ov,F=K.frame(wa[0],wa[2],(B[0]-A[0])/len,(B[2]-A[2])/len,n[0],n[2]),m=Math.max(1,Math.round((L_-.6)/1.45))
      K.box(M,F,0,L_,0,.035,top-.7,top-.03,T,'fd')
      for(let q_=0;q_<=m;q_++)for(const dd of [-.15,.15]){const u=.3+(L_-.6)*q_/m+dd;K.box(M,F,u-.045,u+.045,.03,ov-.08,ye-.42,ye-.22,T,'flrd');K.box(M,F,u-.045,u+.045,.03,.24,ye-.75,ye-.42,T,'flrd')}
    }
    // the hip's cap
    const hp=(t,y=.03)=>P(lerp(a[0],q[0],t),lerp(a[1],q[1],t),lerp(ye,ridge,t)+y)
    K.beam(M,hp(0),hp(1),.2,{...RS,col:RS.col.map(v=>v*.85)},.05)
  }
  if(o.flat)M.face(k.map(q=>P(q[0],q[1],ridge)),k.flat(),sty(C.ROOFING,[.2,.2,.2]),[0,1,0])
  else if(!far&&Math.abs(hu-hv)>.1){const w=k[0],z=k[2];K.beam(M,P(w[0],w[1],ridge+.03),P(z[0],z[1],ridge+.03),.22,{...RS,col:RS.col.map(v=>v*.85)},.06)}
  return ridge
}
// gambrel: steep lower slopes, shallow upper ones, with the trim a barn or a
// Dutch Colonial wears
function mansarda(Q,R,top,o={}){
  const {M,far,T,X}=Q,ov=o.eave??.4,rk=o.rake??.3,{hu,hv}=R,k=hv*(o.k??.5),p0=o.p0??1.85,p1=o.p1??.5,ym=top+(hv-k)*p0,ridge=ym+k*p1,U=hu+rk
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v],RS={...(o.roof||Q.R_),g:-1e4,e:1e4},n=o.sag&&!far?6:1,sag=u=>o.sag?-o.sag*Math.max(0,1-(u/hu)**2):0
  // the kick at the foot of the steep slope
  const ek=o.kick?.75:p0,ye=top-ov*ek,l0=Math.hypot(ov,ov*ek),l1=l0+Math.hypot(hv-k,ym-top),l2=l1+Math.hypot(k,ridge-ym)
  for(const s of [-1,1]){
    M.face([P(-U,s*(hv+ov),ye),P(U,s*(hv+ov),ye),P(U,s*hv,top),P(-U,s*hv,top)],[-U,0,U,0,U,l0,-U,l0],RS,[R.nx*s*ek,1,R.nz*s*ek])
    M.face([P(-U,s*hv,top),P(U,s*hv,top),P(U,s*k,ym),P(-U,s*k,ym)],[-U,l0,U,l0,U,l1,-U,l1],RS,[R.nx*s*p0,1,R.nz*s*p0])
    for(let i=0;i<n;i++){const a=lerp(-U,U,i/n),b=lerp(-U,U,(i+1)/n);M.face([P(a,s*k,ym),P(b,s*k,ym),P(b,0,ridge+sag(b)),P(a,0,ridge+sag(a))],[a,l1,b,l1,b,l2,a,l2],RS,[R.nx*s*p1,1,R.nz*s*p1])}
    if(!far){const a=P(-U,s*(hv+ov),0),b=P(U,s*(hv+ov),0);gronda(Q,[a[0],a[2]],[b[0],b[2]],R.nx*s,R.nz*s,ye,ov,top-.15,{gut:o.gut!==false&&Q.gut,k:s+20,th:.18,in:[U-hu,U-hu]})}
  }
  for(const e of [-1,1]){
    const S=sale(o.gable||Q.Gw||Q.W,ridge+.6),a=P(e*hu,-e*hv,top),b=P(e*hu,e*hv,top),F=K.frame(a[0],a[2],(b[0]-a[0])/(2*hv),(b[2]-a[2])/(2*hv),R.tx*e,R.tz*e),f=(...p)=>M.face(p.map(([u,y])=>K.at(F,u,0,y)),p.flat(),S,[F.nx,0,F.nz])
    const holes=o.holes?.(e,{hv,top,ym,ridge,k})||[]
    if(holes.length){
      const v0=Math.min(...holes.map(h=>h.v0)),v1=Math.max(...holes.map(h=>h.v1)),xl=y=>(hv-k)*(y-top)/(ym-top),W=2*hv
      if(v0>top+.02)f([0,top],[W,top],[W-xl(v0),v0],[xl(v0),v0])
      let u=xl(v0),u1=xl(v1);for(const h of holes){f([u,v0],[h.u0,v0],[h.u0,v1],[u1,v1]);u=u1=h.u1}
      f([u,v0],[W-xl(v0),v0],[W-xl(v1),v1],[u1,v1])
      if(ym>v1+.02)f([xl(v1),v1],[W-xl(v1),v1],[hv+k,ym],[hv-k,ym])
      for(const h of holes)K.opening(M,F,h,S,Q.ctx)
    }else f([0,top],[2*hv,top],[hv+k,ym],[hv-k,ym])
    f([hv-k,ym],[hv+k,ym],[hv,ridge])
    for(const s of [-1,1]){
      const c=[P(e*U,s*(hv+ov),ye),P(e*U,s*hv,top),P(e*U,s*k,ym),P(e*U,0,ridge)],w=[P(e*hu,s*(hv+ov),ye),P(e*hu,s*hv,top),P(e*hu,s*k,ym),P(e*hu,0,ridge)],dn=p=>[p[0],p[1]-.2,p[2]]
      for(let i=0;i<3;i++){M.face([dn(c[i]),dn(c[i+1]),c[i+1],c[i]],NOUV,T,[R.tx*e,0,R.tz*e]);if(!far)M.face([w[i],w[i+1],dn(c[i+1]),dn(c[i])],NOUV,T,[0,-1,0])}
    }
  }
  void X
  return ridge
}
// a single slope: high at the wall it leans on. b: block, hs: high side
function spiovente(Q,b,hs,top,pitch,o={}){
  const {M,far,T,HF}=Q,al=hs==='f'||hs==='b',d=al?b.z1-b.z0:b.x1-b.x0,w=al?b.x1-b.x0:b.z1-b.z0,ov=o.eave??.35,rk=o.rake??.25,hi=top+d*pitch
  // plan frame: u along the high wall, v from the high wall down the slope
  const f=lato(Q,b,hs).F,F=K.frame(f.ox,f.oz,f.tx,f.tz,-f.nx,-f.nz),q=(u,v,y)=>K.at(F,u,v,y),RS={...(o.roof||Q.R_),g:-1e4,e:1e4},l=Math.hypot(d+ov,(d+ov)*pitch),W=b.S||Q.W,su=o.lap??(o.high?-.05:0)
  M.face([q(-rk,d+ov,top-ov*pitch),q(w+rk,d+ov,top-ov*pitch),q(w+rk,su,hi-su*pitch),q(-rk,su,hi-su*pitch)],[-rk,0,w+rk,0,w+rk,l,-rk,l],RS,[F.nx*pitch,1,F.nz*pitch])
  for(const [u,e] of [[0,-1],[w,1]]){
    M.face([q(u,0,top),q(u,d,top),q(u,0,hi)],[0,top,d,top,0,hi],W,[F.tx*e,0,F.tz*e])
    const x=u+rk*e;M.face([q(x,0,hi-.2),q(x,d+ov,top-ov*pitch-.2),q(x,d+ov,top-ov*pitch),q(x,0,hi)],NOUV,T,[F.tx*e,0,F.tz*e])
    if(!far)M.face([q(u,0,hi-.02),q(u,d+ov,top-ov*pitch-.02),q(x,d+ov,top-ov*pitch-.2),q(x,0,hi-.2)],NOUV,T,[0,-1,0])}
  if(o.high){// a free-standing shed: its tall wall and trim
    M.face([q(0,0,top),q(w,0,top),q(w,0,hi),q(0,0,hi)],[0,top,w,top,w,hi,0,hi],W,[-F.nx,0,-F.nz]);M.face([q(-rk,-.03,hi-.2),q(w+rk,-.03,hi-.2),q(w+rk,-.03,hi+.03*pitch),q(-rk,-.03,hi+.03*pitch)],NOUV,T,[-F.nx,0,-F.nz]);if(!far)M.face([q(-rk,-.03,hi-.2),q(w+rk,-.03,hi-.2),q(w+rk,0,hi-.2),q(-rk,0,hi-.2)],NOUV,T,[0,-1,0])}
  if(!far){const a=q(-rk,d+ov,0),c=q(w+rk,d+ov,0);gronda(Q,[a[0],a[2]],[c[0],c[2]],F.nx,F.nz,top-ov*pitch,ov,top,{gut:Q.gut&&o.gut!==false,k:30,in:[rk,rk]})}
  return hi
}

// ---- dormers. s: the slope (sign of v), uc along the ridge, set: the face's
// distance in from the wall line; kind gable|shed|hip
function abbaino(Q,R,top,pitch,s,uc,w,kind,o={}){
  const {M,far,T}=Q,hv=R.hv,set=o.set??.7,roofY=v=>top+(hv-v)*pitch,vf=hv-set,wh=o.h??1.5,y0=roofY(vf)-.05,y1=y0+wh,ridge=top+hv*pitch
  const p=[R.x+R.tx*uc+R.nx*s*vf,R.z+R.tz*uc+R.nz*s*vf],F=K.frame(p[0],p[1],R.tx,R.tz,R.nx*s,R.nz*s),W=o.wall||Q.Dw||Q.W,RS={...(o.roof||Q.R_),g:-1e4,e:1e4}
  const rise=kind==='gable'?w/2*(o.pitch??1):kind==='hip'?w/2*.7:0
  if(y1+rise>ridge+.02&&kind!=='shed'||y1>ridge-.1)return false
  // how far back each height runs before the main slope swallows it
  const back=y=>-Math.max(0,(y-roofY(vf))/pitch)-.02,n=o.n??(w>2?2:1),ww=o.ww??Math.min(.8,(w-.36)/n-.1),hs=[]
  for(let i=0;i<n;i++){const c=-w/2+w*(i+.5)/n;hs.push({u0:c-ww/2,u1:c+ww/2,v0:y0+.32,v1:Math.min(y1-.14,y0+.32+(o.wh??1.1)),kind:'win',style:o.style??Q.winStyle})}
  K.wall(M,F,-w/2,w/2,y0-.3,y1,W,hs,Q.ctx,uc*3)
  for(const e of [-1,1])M.face([K.at(F,e*w/2,0,y0),K.at(F,e*w/2,0,y1),K.at(F,e*w/2,back(y1),y1)],[0,y0,0,y1,-back(y1),y1],sale(W,y1+.2),[F.tx*e,0,F.tz*e])
  const ov=.22,A=(u,o_,y)=>K.at(F,u,o_,y),veste=()=>{if(Q.X&&!far)K.fa.cuffia(K.strati(null,Q.X,F,0,0),K,F,0,0,y0,{w,h:y1-y0,rise,ov,pitch,tipo:kind,tetto:RS,trim:T.col,seed:Math.floor(K.hash(F.ox*.31+F.oz*.17,63)*229)})}
  if(!far)for(const e of [-1,1])K.box(M,F,e>0?w/2-.09:-w/2-.02,e>0?w/2+.02:-w/2+.09,0,.03,y0,y1,T,'flr')
  if(kind==='shed'){
    // a slack slope from the face up to the main roof
    const p2=Math.min(.3,pitch*.4),d=(ridge-y1-.05)/(pitch-p2)>0?Math.min(vf-.05,(y1-roofY(vf))/(pitch-p2)):vf-.05,yb=y1+d*p2
    M.face([A(-w/2-ov,ov,y1-ov*p2+.06),A(w/2+ov,ov,y1-ov*p2+.06),A(w/2+ov,-d,yb+.06),A(-w/2-ov,-d,yb+.06)],[-w/2,0,w/2,0,w/2,d,-w/2,d],RS,[F.nx*p2,1,F.nz*p2])
    for(const e of [-1,1]){M.face([A(e*w/2,0,y1-.02),A(e*w/2,-d,yb),A(e*w/2,back(y1),y1-.02)],[0,y1,d,yb,-back(y1),y1],W,[F.tx*e,0,F.tz*e])
      if(!far)M.face([A(e*(w/2+ov),ov,y1-ov*p2-.12),A(e*(w/2+ov),-d,yb-.12),A(e*w/2,-d,yb-.02),A(e*w/2,ov,y1-ov*p2-.02)],NOUV,T,[0,-1,0])
      if(!far)M.face([A(e*(w/2+ov),ov,y1-ov*p2-.12),A(e*(w/2+ov),-d,yb-.12),A(e*(w/2+ov),-d,yb+.06),A(e*(w/2+ov),ov,y1-ov*p2+.06)],NOUV,T,[F.tx*e,0,F.tz*e])}
    K.box(M,F,-w/2-ov,w/2+ov,ov-.03,ov,y1-ov*p2-.14,y1-ov*p2+.05,T,'fd')
    if(!far)M.face([A(-w/2-ov,0,y1-.02),A(w/2+ov,0,y1-.02),A(w/2+ov,ov,y1-ov*p2-.14),A(-w/2-ov,ov,y1-ov*p2-.14)],NOUV,T,[0,-1,0])
    veste()
    return true
  }
  const yr=y1+rise,ye=y1-ov*(rise/(w/2)),bk=back(yr),be=back(ye)
  if(kind==='gable'){
    M.face([A(-w/2,0,y1),A(w/2,0,y1),A(0,0,yr)],[-w/2,y1,w/2,y1,0,yr],o.gable||W,[F.nx,0,F.nz])
    for(const e of [-1,1]){
      const sl=Math.hypot(w/2+ov,yr-ye);M.face([A(e*(w/2+ov),ov,ye),A(e*(w/2+ov),be,ye),A(0,bk,yr),A(0,ov,yr)],[0,0,-be+ov,0,-bk+ov,sl,0,sl],RS,[F.tx*e,1,F.tz*e])
      M.face([A(e*(w/2+ov),ov,ye-.15),A(0,ov,yr-.15),A(0,ov,yr),A(e*(w/2+ov),ov,ye)],NOUV,T,[F.nx,0,F.nz])
      if(!far){M.face([A(e*(w/2+ov),ov,ye-.15),A(0,ov,yr-.15),A(0,0,yr-.02),A(e*(w/2+ov),0,ye-.02)],NOUV,T,[0,-1,0])
        M.face([A(e*(w/2+ov),ov,ye-.12),A(e*(w/2+ov),be,ye-.12),A(e*w/2,be,y1-.02),A(e*w/2,ov,y1-.02)],NOUV,T,[0,-1,0])
        M.face([A(e*(w/2+ov),ov,ye-.12),A(e*(w/2+ov),be,ye-.12),A(e*(w/2+ov),be,ye),A(e*(w/2+ov),ov,ye)],NOUV,T,[F.tx*e,0,F.tz*e])}
    }
  }else{
    const r=ov+w/2,sl=Math.hypot(r,yr-ye)
    M.face([A(-w/2-ov,ov,ye),A(w/2+ov,ov,ye),A(0,ov-r,yr)],[0,0,2*r,0,r,sl],RS,[F.nx,1.4,F.nz])
    for(const e of [-1,1]){M.face([A(e*(w/2+ov),ov,ye),A(e*(w/2+ov),be,ye),A(0,bk,yr),A(0,ov-r,yr)],[0,0,ov-be,0,ov-bk,sl,r,sl],RS,[F.tx*e,1.4,F.tz*e]);if(!far){M.face([A(e*(w/2+ov),ov,ye-.12),A(e*(w/2+ov),be,ye-.12),A(e*w/2,be,ye-.12),A(e*w/2,ov,ye-.12)],NOUV,T,[0,-1,0]);M.face([A(e*(w/2+ov),ov,ye-.12),A(e*(w/2+ov),be,ye-.12),A(e*(w/2+ov),be,ye),A(e*(w/2+ov),ov,ye)],NOUV,T,[F.tx*e,0,F.tz*e])}}
    K.box(M,F,-w/2-ov,w/2+ov,0,ov,ye-.14,ye,T,'fd')
  }
  veste()
  return true
}

// ---- round and canted projections ---------------------------------------
// a corner turret: n sides, shingled or clapboarded, belt courses, a steep
// cone or bell with a finial
function torre(Q,x,z,r,o){
  const {M,far,T,X}=Q,n=far?8:12,{y0,y1,base}=o,W=o.wall||Q.W,ph=o.ph??0
  const p=(i,rr,y)=>[x+Math.cos(ph+TAU*i/n)*rr,y,z+Math.sin(ph+TAU*i/n)*rr]
  for(let i=0;i<n;i++){
    const a=p(i,r,0),b=p(i+1,r,0),len=Math.hypot(b[0]-a[0],b[2]-a[2]),m=ph+TAU*(i+.5)/n,F=K.frame(a[0],a[2],(b[0]-a[0])/len,(b[2]-a[2])/len,Math.cos(m),Math.sin(m)),holes=[]
    if(!o.hide?.(m)){
      if(i%2===0||far)for(let k=0;k<o.st;k++){const ww=Math.min(.68,len-.2),y=y0+k*o.h+.75;holes.push({u0:len/2-ww/2,u1:len/2+ww/2,v0:y,v1:y+1.5,kind:'win',style:Q.winStyle,cw:.07})}
      if(base<y0)K.box(M,F,0,len,-.03,.03,base,y0,Q.B,'f')
      K.wall(M,F,0,len,y0,y1,W,holes,Q.ctx,i*len)
      if(!far)for(const y of [y0,...Array.from({length:o.st-1},(_,k)=>y0+(k+1)*o.h-.12),y1-.3])K.box(M,F,-.02,len+.02,0,.05,y,y+(y===y1-.3?.3:.16),T,'ftd')
    }
    const e=r+.42,ye=y1-.08,A=p(i,e,ye),B_=p(i+1,e,ye),c=[Math.cos(m),0,Math.sin(m)],h=o.roofH
    // the cone sweeps out a little at the eave
    const A1=p(i,r*.86,y1+.55),B1=p(i+1,r*.86,y1+.55),RS={...(o.roof||Q.R_),g:-1e4,e:1e4}
    const c0=2*e*Math.sin(Math.PI/n),c1=2*r*.86*Math.sin(Math.PI/n),um=(i+.5)*c0,s1=Math.hypot(e-r*.86,.63),s2=Math.hypot(r*.86,h-.55) // the shingles lie on the slope, not on its shadow
    M.face([A,B_,B1,A1],[um-c0/2,0,um+c0/2,0,um+c1/2,s1,um-c1/2,s1],RS,[c[0],.8,c[2]])
    M.face([A1,B1,[x,y1+h,z]],[um-c1/2,s1,um+c1/2,s1,um,s1+s2],RS,[c[0]*2,1,c[2]*2])
    M.face([[A[0],ye-.18,A[2]],[B_[0],ye-.18,B_[2]],B_,A],NOUV,T,c)
    if(!far)M.face([[A[0],ye-.18,A[2]],[B_[0],ye-.18,B_[2]],p(i+1,r,ye-.18),p(i,r,ye-.18)],NOUV,T,[0,-1,0])
    if(X)K.icicles(X,[A[0],ye-.18,A[2]],[B_[0],ye-.18,B_[2]],Q.seed+i*3)
  }
  if(!far){const g=sty(C.DARK,[.2,.24,.2]);shaft(M,x,z,y1+o.roofH-.15,y1+o.roofH+.2,.11,.05,g,6);shaft(M,x,z,y1+o.roofH+.2,y1+o.roofH+1.05,.03,.008,g,5);shaft(M,x,z,y1+o.roofH+.35,y1+o.roofH+.5,.075,.075,g,6,true)}
}
// a canted bay on a wall frame: three faces with tall windows, one or more
// storeys, its own little hipped roof
function bovindo(Q,F,uc,w,dep,floors,o={}){
  const {M,far,T}=Q,W=o.wall||Q.W,c=.62*dep,pts=[[uc-w/2,0],[uc-w/2+c,dep],[uc+w/2-c,dep],[uc+w/2,0]],y0=floors[0],y1=floors[floors.length-1]+(o.h??2.55),base=o.base??y0-.5
  if(y0-base<2.6)for(const u of [uc-w*.28,uc,uc+w*.28]){const p=K.at(F,u,dep*.5,0);ingombra(p[0],p[2],dep*.55)}
  for(let i=0;i<3;i++){
    const a=K.at(F,...pts[i],0),b=K.at(F,...pts[i+1],0),len=Math.hypot(b[0]-a[0],b[2]-a[2]),tx=(b[0]-a[0])/len,tz=(b[2]-a[2])/len
    let nx=tz,nz=-tx;if(nx*F.nx+nz*F.nz<0){nx=-nx;nz=-nz}
    const G=K.frame(a[0],a[2],tx,tz,nx,nz),holes=[]
    for(const y of floors){const n=i===1&&len>1.7?2:1,ww=Math.min(o.ww??.78,(len-.24)/n-.08);if(ww>.3)for(let k=0;k<n;k++){const cu=len*(k+.5)/n;holes.push({u0:cu-ww/2,u1:cu+ww/2,v0:y+.55,v1:y+.55+(o.wh??1.65),kind:'win',style:Q.winStyle,cw:.06})}}
    if(base<y0-.02)K.box(M,G,0,len,-.03,.02,base,y0,o.hang?T:Q.B,'f')
    K.wall(M,G,0,len,y0,y1,W,holes,Q.ctx,i*3.1)
    if(!far){for(const y of floors)K.box(M,G,-.01,len+.01,0,.04,y-.02,y+.2,T,'ftd');K.box(M,G,-.05,len+.05,0,.08,y1-.24,y1,T,'fdt')}
    const e=.2,A=K.at(G,-e*.4,e,y1),B_=K.at(G,len+e*.4,e,y1),h=o.cap??.75,ta=K.at(F,uc+(i===2?1:-1)*(w/2-c)*(i===1?1:1),0,y1+h),tb=K.at(F,uc+(i===0?-1:1)*(w/2-c),0,y1+h)
    M.face(i===1?[A,B_,tb,ta]:i===0?[A,B_,K.at(F,uc-(w/2-c),0,y1+h)]:[A,B_,K.at(F,uc+(w/2-c),0,y1+h)],i===1?[0,0,len,0,len,1.1,0,1.1]:[0,0,len,0,len/2,1.1],{...(o.roof||Q.R_),g:-1e4,e:1e4},[nx,1.1,nz])
    M.face([K.at(G,-e*.4,e,y1-.14),K.at(G,len+e*.4,e,y1-.14),B_,A],NOUV,T,[nx,0,nz])
    if(!far)M.face([K.at(G,-e*.4,e,y1-.14),K.at(G,len+e*.4,e,y1-.14),K.at(G,len,0,y1-.14),K.at(G,0,0,y1-.14)],NOUV,T,[0,-1,0])
  }
}

// ---- chimneys. F at the stack's foot (t along the ridge or the wall)
function camino(Q,F,y0,yRoof,yTop,o={}){
  const {M,X,far}=Q,S=sty(o.mat??L.BRICK,o.col??[1,.92,.86],{g:Q.base+1.4,e:yTop+1}),a=o.a??.34,b=o.b??.48,crown=sty(C.TRIM,[.4,.39,.37])
  if(o.out){
    // outside the wall: a wide base, sloped shoulders, then the stack
    const A=a+.42*(o.wide??1),sh=o.shoulder
    K.box(M,F,-A,A,-b,b,y0,sh,S,'fblr')
    if(far)K.box(M,F,-a,a,-b*.8,b*.8,sh,yTop,S,'fblr')
    else{taper(M,F,0,0,sh,sh+.75,A,b,a,b*.8,S,false);K.box(M,F,-a,a,-b*.8,b*.8,sh+.75,yTop,S,'fblr')}
    b_(b*.8)
  }else{K.box(M,F,-a,a,-b,b,y0,yTop,S,'fblr');b_(b)
    // lead at the roof line
    if(X&&o.falda){const [k,p]=o.falda,G=k==='n'?F:K.frame(F.ox,F.oz,F.nx,F.nz,F.tx,F.tz),s=p<0?-1:1,V=s>0?G:K.frame(G.ox,G.oz,G.tx,G.tz,-G.nx,-G.nz);K.fa.conversa(K.strati(M,X,F,0,0,1),K,V,0,0,yRoof,k==='n'?{a,b,pend:s*p}:{a:b,b:a,pend:s*p})}
    else if(X)K.box(X,F,-a-.03,a+.03,-b-.03,b+.03,yRoof-.15,yRoof+.16,sty(C.DARK,[.24,.25,.26]),'fblrt')}
  function b_(d){
    if(far){K.box(M,F,-a-.05,a+.05,-d-.05,d+.05,yTop,yTop+.18,crown,'fblrt');return}
    if(X){K.fa.comignolo(K.strati(M,X,F,0,0,1),K,F,0,0,yTop,{a,b:d,cappa:o.cap==='metal'?'metallo':o.cap==='stone'?'pietra':'cotto',denti:S.code===L.BRICK,mat:S.code,col:S.col,seed:Math.floor(K.hash(F.ox*.31+F.oz*.17,71)*229)});return}
    // corbelled courses, crown, flues
    K.box(M,F,-a-.04,a+.04,-d-.04,d+.04,yTop-.32,yTop-.2,S,'fblrtd');K.box(M,F,-a-.08,a+.08,-d-.08,d+.08,yTop-.2,yTop,S,'fblrd')
    K.box(M,F,-a-.1,a+.1,-d-.1,d+.1,yTop,yTop+.09,crown,'fblrtd')
    if(!X)return
    const clay=sty(C.TRIM,[.4,.19,.1]),n=d>.42?2:1
    for(let k=0;k<n;k++){const v=n>1?(k?1:-1)*d*.45:0
      if(o.cap==='metal'){const s=sty(C.DARK,[.3,.31,.32]);for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])K.box(X,F,i*.14-.012,i*.14+.012,v+j*.14-.012,v+j*.14+.012,yTop+.09,yTop+.38,s,'fblr');K.box(X,F,-.2,.2,v-.2,v+.2,yTop+.38,yTop+.42,s,'fblrtd')}
      else if(o.cap==='stone'){for(const j of [-1,1])K.box(X,F,-a+.02,a-.02,v+j*.16-.05,v+j*.16+.05,yTop+.09,yTop+.36,S,'fblr');K.box(X,F,-a-.06,a+.06,v-.26,v+.26,yTop+.36,yTop+.44,sty(L.BLUESTONE,[1,1,1]),'fblrtd')}
      else{K.box(X,F,-.12,.12,v-.12,v+.12,yTop+.09,yTop+.42,clay,'fblr');K.box(X,F,-.085,.085,v-.085,v+.085,yTop+.4,yTop+.405,sty(C.DARK,[.015,.015,.015]),'t')}}
  }
  Q.stacks.push([...K.at(F,0,0,yTop+.35)])
}

// ---- porches ------------------------------------------------------------
// path: wall corners in house coordinates, walked with the yard on one side;
// each segment's outward side given by n. o: dep, floor, h (head room), roof
// 'shed'|'none', posts, rail, skirt, steps [{seg,at,w}], ends ['free'|'abut',..],
// screen, rise (roof rise at the wall), upper (a storey-high gallery above)
function loggia(Q,segs,o){
  const {M,X,far,T,HF,H}=Q,dep=o.dep,fl=o.floor,ph=o.h??2.55,n=segs.length,LP=(p,y)=>K.at(HF,p[0],-p[1],y)
  const add=(p,a,k,b=[0,0],m=0)=>[p[0]+a[0]*k+b[0]*m,p[1]+a[1]*k+b[1]*m]
  const dirs=segs.map(s=>{const l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);return {t:[(s.b[0]-s.a[0])/l,(s.b[1]-s.a[1])/l],l}})
  // the wall line pushed out by k, mitred at corners, run on by e at free ends
  const off=(k,e0=0,e1=e0)=>{const r=[];for(let i=0;i<=n;i++){
    if(i===0)r.push(add(segs[0].a,segs[0].n,k,dirs[0].t,o.ends?.[0]==='abut'?0:-e0))
    else if(i===n)r.push(add(segs[n-1].b,segs[n-1].n,k,dirs[n-1].t,o.ends?.[1]==='abut'?0:e1))
    else r.push(add(add(segs[i].a,segs[i-1].n,k),segs[i].n,k))}return r}
  const wall=off(0),edge=off(dep),deck=o.deckS||K.tavolato(K.hash(HF.ox*.31+HF.oz*.17,88)),lip=.24,oh=o.eave??.32
  const Wn=(v)=>[HF.tx*v[0]-HF.nx*v[1],0,HF.tz*v[0]-HF.nz*v[1]]
  const quad=(a,b,c,d,ya,yb,S,hint,uv)=>M.face([LP(a,ya),LP(b,ya),LP(c,yb),LP(d,yb)],uv,S,hint)
  const RS={...(o.roofS||Q.Rp||Q.R_),g:-1e4,e:1e4},rise=o.rise??.62,yb=fl+ph,ye=yb+lip-.02
  const eav=off(dep+oh,oh),lens=dirs.map(d=>d.l)
  if(!o.noroof||o.galley||o.coperta)for(let i=0;i<n;i++){
    const a=LP(wall[i],0),b=LP(wall[i+1],0),l=lens[i],out=Wn(segs[i].n),F=K.frame(a[0],a[2],(b[0]-a[0])/l,(b[2]-a[2])/l,out[0],out[2]),lungo=p=>(p[0]-segs[i].a[0])*dirs[i].t[0]+(p[1]-segs[i].a[1])*dirs[i].t[1]
    for(const W of [M,X])W?.tetto(F,Math.min(0,lungo(edge[i])),Math.max(l,lungo(edge[i+1])),dep,fl,yb,!i&&o.ends?.[0]!=='abut'?1:0,i===n-1&&o.ends?.[1]!=='abut'?1:0)
  }
  for(let i=0;i<n;i++){
    const u1=lens[i],out=Wn(segs[i].n)
    const lungo=p=>(p[0]-segs[i].a[0])*dirs[i].t[0]+(p[1]-segs[i].a[1])*dirs[i].t[1]
    quad(wall[i],wall[i+1],edge[i+1],edge[i],fl,fl,deck,[0,1,0],[0,0,u1,0,lungo(edge[i+1]),dep,lungo(edge[i]),dep])
    if(o.up&&!far)quad(wall[i],wall[i+1],edge[i+1],edge[i],fl-.2,fl-.2,o.ceil||T,[0,-1,0],[0,0,u1,0,lungo(edge[i+1]),dep,lungo(edge[i]),dep])
    if(!o.noroof){
      // roof slope; the ceiling under it
      const w0=wall[i],w1=wall[i+1],e0=eav[i],e1=eav[i+1],sl=Math.hypot(dep+oh,rise)
      quad(e0,e1,w1,w0,ye,ye+rise,RS,[out[0]*.4,1,out[2]*.4],[lungo(e0),0,lungo(e1),0,lungo(w1),sl,lungo(w0),sl])
      const c0=o.ends?.[0]==='abut'||i?w0:add(w0,dirs[0].t,-oh),c1=o.ends?.[1]==='abut'||i<n-1?w1:add(w1,dirs[n-1].t,oh)
      if(!far)quad(e0,e1,c1,c0,yb+.02,yb+.02,o.ceil||T,[0,-1,0],[lungo(e0),0,lungo(e1),0,lungo(c1),dep,lungo(c0),dep])
      // fascia at the eave
      M.face([LP(e0,ye-.18),LP(e1,ye-.18),LP(e1,ye),LP(e0,ye)],[0,0,u1,0,u1,.18,0,.18],T,out)
      if(!far){M.face([LP(e0,ye-.18),LP(e1,ye-.18),LP(edge[i+1],ye-.18),LP(edge[i],ye-.18)],NOUV,T,[0,-1,0])
        if(X)K.icicles(X,LP(e0,ye-.18),LP(e1,ye-.18),Q.seed*1.3+i*5)}
      for(const [k,p,q,t] of [[0,w0,e0,-1],[1,w1,e1,1]])if((k?i===n-1:i===0)&&o.ends?.[k]!=='abut'){
        // a free end: hipped, or a small gable of siding
        const hx=Wn(dirs[i].t.map(v=>v*t)),z=add(p,dirs[i].t,oh*t)
        if(o.hip){M.face([LP(z,ye),LP(q,ye),LP(p,ye+rise)],[0,0,dep+oh,0,0,Math.hypot(oh,rise)],RS,[hx[0],1,hx[2]]);M.face([LP(z,ye-.18),LP(q,ye-.18),LP(q,ye),LP(z,ye)],NOUV,T,hx)}
        else{M.face([LP(p,yb),LP(edge[k?i+1:i],yb),LP(p,ye+rise-.05)],[0,yb,dep,yb,0,ye+rise],Q.W,hx);M.face([LP(q,ye),LP(q,ye-.18),LP(p,ye+rise-.18),LP(p,ye+rise)],NOUV,T,hx)}
      }
    }
  }
  if(far){
    // skirt and a few posts are all that is left at 200 m
    for(let i=0;i<n;i++){const F=edgeF(i);K.box(M,F,0,F.len,-.04,0,o.base,fl,Q.B,'f');const m=Math.max(1,Math.round(F.len/3.2));for(let k=0;k<=m;k++)if(!o.noroof)K.box(M,F,Math.min(F.len-.16,F.len*k/m),Math.min(F.len,F.len*k/m+.16),-.2,-.04,fl,yb,T,'flr')}
    return
  }
  // edges to be fenced: the outer runs, and the returns to the wall
  function edgeF(i){const a=LP(edge[i],0),b=LP(edge[i+1],0),len=Math.hypot(b[0]-a[0],b[2]-a[2]),out=Wn(segs[i].n),F=K.frame(a[0],a[2],(b[0]-a[0])/len,(b[2]-a[2])/len,out[0],out[2]);F.len=len;return F}
  const runs=[];for(let i=0;i<n;i++)runs.push({F:edgeF(i),seg:i})
  for(const k of [0,1])if(o.ends?.[k]!=='abut'){
    const p=k?wall[n]:wall[0],q=k?edge[n]:edge[0],a=LP(p,0),b=LP(q,0),len=Math.hypot(b[0]-a[0],b[2]-a[2]),out=Wn(dirs[k?n-1:0].t.map(v=>v*(k?1:-1))),F=K.frame(a[0],a[2],(b[0]-a[0])/len,(b[2]-a[2])/len,out[0],out[2]);F.len=len;runs.push({F,seg:-1-k,end:true})}
  const rs=o.railS||T,posts=o.posts||'turn'
  for(const r of runs){
    const {F,seg}=r,len=F.len,gaps=(o.steps||[]).filter(s=>s.seg===seg).map(s=>[s.at-s.w/2,s.at+s.w/2]).sort((a,b)=>a[0]-b[0])
    // skirt: lattice between posts, or stone
    const sk=o.skirt==='stone'?Q.B:o.skirt==='open'?null:sty(C.LATTICE,rs.col)
    if(o.up){}else if(sk)K.box(M,F,0,len,-.06,0,Math.min(o.base,fl-.3),fl-.2,sk,'f')
    else for(let u=.15;u<len;u+=2.2){const g=Q.gy(K.at(F,u,-.12,0),o.base);K.box(M,F,u-.07,u+.07,-.2,-.06,g-1.5,fl-.2,deck,'fblr')}
    K.box(M,F,-.02,len+.02,-.05,.024,fl-.2,fl-.028,T,'fd');K.box(M,F,-.03,len+.03,-.05,.036,fl-.03,fl+.015,o.up?T:deck,'fdt') // the painted board under the floor, the nose of the floor boards over it
    if(o.up&&!r.end)K.box(M,F,0,len,-.18,-.02,fl-.42,fl-.2,T,'fbd')
    // post stations: both ends, both sides of every flight, evenly between
    // (a pier is half a metre wide and keeps out of the flight; too close to the
    // corner there is none, or the railing between the two is a stump)
    const pier=posts==='taper',hw=pier?.27:.06,least=o.screen?0:pier?1.6:.95
    const st=[];if(!r.end){st.push(.11);for(const [a,b] of gaps){if(a-hw-.11>least)st.push(a-hw);if(len-.11-b-hw>least)st.push(b+hw)}st.push(len-.11);st.sort((a,b)=>a-b)}else st.push(.08,len-.11)
    const all=[];for(let i=0;i<st.length;i++){all.push(st[i]);if(i+1<st.length&&!gaps.some(([a,b])=>st[i]<b&&st[i+1]>a)){const g=st[i+1]-st[i],m=Math.floor(g/(o.pitch??2.5));for(let k=1;k<=m;k++)if(g/(m+1)>(pier?1.7:1))all.push(st[i]+g*k/(m+1))}}
    if(!o.noroof||o.railposts)all.forEach((u,k)=>{if(r.end&&k===all.length-1||r.end&&k===0&&posts!=='round')return;palo(Q,F,u,-.12,fl,o.noroof?fl+1:yb,posts,T,{vic:o.vic&&!o.noroof,l:u>.5,r:u<len-.5})})
    // the beam, its frieze of spindles on the fancy ones
    if(!o.noroof)K.box(M,F,-.02,len+.02,-.2,-.03,yb-.02,yb+lip,T,'fbd')
    if(X&&o.spindle&&!r.end){K.box(X,F,.1,len-.1,-.14,-.09,yb-.32,yb-.28,T,'fbtd');for(let u=.2;u<len-.1;u+=.11)K.box(X,F,u-.014,u+.014,-.13,-.1,yb-.29,yb-.02,{...T,fine:1},'fblr')}
    if(o.screen){
      // screened in: dark mesh in frames
      const sc=sty(C.SCREEN,[.05,.055,.05])
      for(let i=1;i<all.length;i++){const a=all[i-1]+.07,b=all[i]-.07;if(b-a<.2)continue
        const dr=gaps.some(([p,q])=>a>p-.2&&b<q+.2)
        M.face([K.at(F,a,-.12,fl),K.at(F,b,-.12,fl),K.at(F,b,-.12,yb),K.at(F,a,-.12,yb)],[0,0,b-a,0,b-a,ph,0,ph],sc,[F.nx,0,F.nz])
        K.box(M,F,a,b,-.13,-.08,fl+.78,fl+.86,T,'ftd');if(!dr)K.box(M,F,a,b,-.13,-.09,fl,fl+.3,T,'f');K.box(M,F,(a+b)/2-.02,(a+b)/2+.02,-.13,-.1,fl,yb,T,'flr')}
    }else if(o.rail!=='none'&&(fl-o.ground>.4||o.up||o.rail==='always'))for(let i=1;i<all.length;i++){
      // from post to post, or to a newel where the steps begin
      const hp=pier?X?.2:.24:.05;let a=all[i-1]+hp;const z=all[i]-hp,pezzi=[]
      for(const [p,q] of gaps){if(q<=a||p>=z)continue;pezzi.push([a,p-.02,0,1]);a=q+.02;pezzi.nuovo=1}
      pezzi.push([a,z,pezzi.nuovo?1:0,0])
      for(const [u,v,n0,n1] of pezzi){if(v-u<.3)continue
        ringhiera(Q,F,u+(n0?.05:0),v-(n1?.05:0),-.12,fl,o.rail||'bal',rs)
        for(const [w,k] of [[u,n0],[v,n1]])if(k)K.box(M,F,w-.05,w+.05,-.17,-.07,fl,fl+1.02,rs,'fblrt')}
    }
  }
  // flights of steps at the openings
  for(const s of o.steps||[]){const F=runs.find(r=>r.seg===s.seg)?.F;if(!F)continue
    if(o.stepS||o.skirt==='stone'&&fl-o.ground<1.1)K.steps(M,F,s.at,s.w,0,fl,o.ground,o.stepS||sty(L.BLUESTONE,[1,1,1]),rs,{X,room:s.room??9,wlen:F.len})
    else scala(Q,F,s.at,s.w,0,fl,o.ground,deck,rs,{room:s.room??9,wlen:F.len})}
}
// wooden stairs: treads with a nosing, painted risers, sawn stringers, newels
function scala(Q,F,c,w,o0,top,ground,S,rs,o={}){
  const {M,X,T}=Q;let g=ground
  for(let i=0;i<2;i++){const f=K.at(F,c,o0+Math.max(.6,(top-g)/.18*.28),0),y=K.groundAt(f[0],f[2]);if(y!=null&&y<top-.05&&y>ground-1.2)g=y}
  const rise=top-g;if(rise<.12)return
  const n=Math.max(1,Math.round(rise/.185)),r=rise/n,run=n*.28
  if((o0+run>o.room||run>5.2)&&!o.turned){
    // no room ahead: a landing, and the flight turns to run along the porch
    const e=o.wlen&&c>o.wlen/2?-1:1,b=Math.min(1.15,Math.max(.8,(o.room??9)-o0)),p=K.at(F,c+e*w/2,o0,0),G=K.frame(p[0],p[2],F.nx,F.nz,F.tx*e,F.tz*e)
    K.box(M,F,c-w/2,c+w/2,o0,o0+b,top-.2,top-.028,T,'flrd');K.box(M,F,c-w/2-.025,c+w/2+.025,o0,o0+b+.025,top-.03,top,S,'flrtd') // (a painted board round it, the floor's nose over that; its posts of the railing's own wood: raw ones stood orange beside white balusters)
    for(const [u,q] of [[-e*w/2+e*.06,b-.06],[e*w/2-e*.06,b-.06]]){const f=K.at(F,c+u,o0+q,0),y=K.groundAt(f[0],f[2])??g;K.box(M,F,c+u-.055,c+u+.055,o0+q-.055,o0+q+.055,y-1.5,X?top-.03:top+.95,rs,'fblrt')}
    if(X){const u=c-e*(w/2-.06),p=K.at(F,u,0,0),W=K.strati(M,X,F,c,o0+b,1),v={h:.93,tipo:Q.torniti?'torniti':'quadri',col:rs.col,seed:Math.floor(K.hash(F.ox+c,77)*200)}
      K.fa.ringhiera(W,K,F,c,o0+b-.06,top,{...v,l:w-.12,montanti:'ab'});K.fa.ringhiera(W,K,K.frame(p[0],p[2],F.nx,F.nz,F.tx,F.tz),o0+b/2-.05,0,top,{...v,l:b-.16,montanti:''})}
    else{K.beam(M,K.at(F,c-w/2,o0+b-.06,top+.9),K.at(F,c+w/2,o0+b-.06,top+.9),.07,rs,.05);K.beam(M,K.at(F,c-e*w/2,o0,top+.9),K.at(F,c-e*w/2,o0+b,top+.9),.07,rs,.05)}
    scala(Q,G,b/2,b-.1,0,top,ground,S,rs,{room:99,turned:true});return}
  scale.push({F,c,w,o0,n:n-1,r,top,turned:o.turned}) // where the pumpkins stand
  if(X&&n>1){const seed=Math.floor(K.hash(F.ox*.37+c,73)*200),Z=K.strati(M,X,F,c,o0+run/2)
    K.fa.gradini(Z,K,F,c,o0+.016,top-n*r,{w,n,alz:r,ped:.28,tipo:'legno',col:S.paint?S.col:[[.3,.31,.3],[.3,.31,.3],[.2,.185,.16],[.12,.15,.115]][seed%4],alzata:T.col,fianchi:false,seed})
    for(const s of [-1,1]){fin(M,F,c+s*w/2,[[o0-.02,top-.3],[o0-.02,top-.02],[o0+run-.05,g+r-.05],[o0+run-.05,g-.9],[o0+run-.4,g-.9]],T,.025)
      if(rise<.5)continue
      const u=c+s*(w/2-.02),p=K.at(F,u,0,0),G=K.frame(p[0],p[2],F.nx,F.nz,F.tx,F.tz),p0=o0+.06,p1=o0+run-.1,dy=-(rise-r*.6)
      K.fa.ringhiera(K.strati(M,X,F,u,o0+run/2,1),K,G,(p0+p1)/2,0,top,{l:p1-p0,dy,montanti:'ab',tipo:Q.torniti?'torniti':'quadri',col:rs.col,seed});K.box(M,F,u-.045,u+.045,p1-.045,p1+.045,g-.9,top+dy,rs,'fblr')}
    return}
  for(let i=0;i<n;i++){const y=top-r*i,a=o0+.28*i
    if(i)K.box(M,F,c-w/2-.03,c+w/2+.03,a-.28,a+.03,y-.045,y,S,'flrtd')
    K.box(M,F,c-w/2,c+w/2,a-(i?.02:0),a+(i?0:.014),y-r,y-(i?.045:.03),T,i?'fb':'f')}
  for(const s of [-1,1]){fin(M,F,c+s*w/2,[[o0-.02,top-.3],[o0-.02,top-.02],[o0+run-.05,g+r-.05],[o0+run-.05,g-.9],[o0+run-.4,g-.9]],T,.025)
    if(rise<.5)continue
    const u=c+s*(w/2-.02),a=[o0+.06,top],b=[o0+run-.12,g+r*.5]
    for(const [p,y] of [a,b]){K.box(M,F,u-.05,u+.05,p-.05,p+.05,p===b[0]?g-.9:y-.1,y+.98,rs,'fblr');K.box(M,F,u-.07,u+.07,p-.07,p+.07,y+.98,y+1.02,rs,'fblrtd')}
    K.beam(M,K.at(F,u,a[0],top+.88),K.at(F,u,b[0],b[1]+.88),.07,rs,.05);K.beam(M,K.at(F,u,a[0],top+.14),K.at(F,u,b[0],b[1]+.14),.045,rs,.045)
    if(X){const m=Math.max(1,Math.round(run/.14));for(let i=1;i<m;i++){const t=i/m,p=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t);K.box(X,F,u-.016,u+.016,p-.016,p+.016,y+.15,y+.88,rs,'fblr')}}}
}
// one post: turned, boxed, round classical, tapered on a pier, peeled log, iron
function palo(Q,F,u,o,y0,y1,kind,T,b={}){
  const {M,X}=Q,c=K.at(F,u,o,0),nuovo={turn:'tornita',square:'smussata',round:'toscana',taper:'rastremata'}[kind]
  if(X&&nuovo){const p=kind==='taper'?Q.pier||Q.B:null;if(p&&Q.base+.3<y0-.02)K.box(M,F,u-.2,u+.2,o-.2,o+.2,Q.base+.3,y0,p,'fblr')
    K.fa.colonna(K.strati(M,X,F,u,o,1),K,F,u,o,y0,{h:y1-y0,tipo:nuovo,d:kind==='round'?.27:kind==='square'?.18:kind==='taper'?.26:.14,col:T.col,mensole:b.vic?(b.l?'l':'')+(b.r?'r':''):'',muro:p||undefined,piede:kind==='taper'?1.02:undefined,seed:Math.floor(K.hash(c[0]*.7+c[2]*.3,74)*200)});return}
  if(kind==='round'){shaft(M,c[0],c[2],y0+.1,y1-.14,.15,.12,T,8);K.box(M,F,u-.19,u+.19,o-.19,o+.19,y0,y0+.1,T,'fblrt');K.box(M,F,u-.17,u+.17,o-.17,o+.17,y1-.14,y1,T,'fblrd')}
  else if(kind==='square'){K.box(M,F,u-.11,u+.11,o-.11,o+.11,y0,y1,T,'fblr');if(X){K.box(X,F,u-.14,u+.14,o-.14,o+.14,y0,y0+.24,T,'fblrt');K.box(X,F,u-.145,u+.145,o-.145,o+.145,y1-.2,y1-.1,T,'fblrtd')}}
  else if(kind==='taper'){const p=Q.pier||Q.B,h=y0+1.02;K.box(M,F,u-.24,u+.24,o-.24,o+.24,Math.min(Q.base+.3,y0),h,p,'fblr');K.box(M,F,u-.29,u+.29,o-.29,o+.29,h,h+.07,sty(L.CONCRETE,[.95,.93,.9]),'fblrtd');taper(M,F,u,o,h+.07,y1,.19,.19,.12,.12,T,false)}
  else if(kind==='log'){const s=Q.logS;shaft(M,c[0],c[2],y0-.1,y1,.12,.1,s,7);if(X)for(const [d,k] of [[-1,b.l],[1,b.r]])if(k){K.beam(X,K.at(F,u+d*.06,o,y1-.62),K.at(F,u+d*.55,o,y1-.04),.09,s)}}
  else if(kind==='iron'){const s=sty(C.TRIM,T.col);for(const d of [-.13,.13])K.box(M,F,u+d-.015,u+d+.015,o-.015,o+.015,y0,y1,s,'fblr');if(X)for(let y=y0+.2;y<y1-.2;y+=.42)K.beam(X,K.at(F,u-.13,o,y),K.at(F,u+.13,o,y+.21),.015,s)}
  else{// turned: square foot and head, a waist between
    K.box(M,F,u-.075,u+.075,o-.075,o+.075,y0,y0+.92,T,'fblr');K.box(M,F,u-.075,u+.075,o-.075,o+.075,y1-.5,y1,T,'fblr')
    shaft(M,c[0],c[2],y0+.92,y0+1.25,.05,.075,T,6);shaft(M,c[0],c[2],y0+1.25,y1-.5,.075,.05,T,6)
    if(X){K.box(X,F,u-.1,u+.1,o-.1,o+.1,y0,y0+.18,T,'fblrt');K.box(X,F,u-.1,u+.1,o-.1,o+.1,y1-.52,y1-.45,T,'fblrtd')}}
  if(b.vic)for(const [d,k] of [[-1,b.l],[1,b.r]])if(k)plate(M,F,curve(u+d*.07,y1,d,.52,.52),o,T,.022)
}
function ringhiera(Q,F,a,b,o,y,kind,S){
  const {M,X}=Q
  if(kind==='twig'){
    // Adirondack: peeled poles, a random lattice of branches
    const s=Q.logS;K.beam(M,K.at(F,a,o,y+.9),K.at(F,b,o,y+.9),.085,s);K.beam(M,K.at(F,a,o,y+.14),K.at(F,b,o,y+.14),.075,s)
    if(X){const n=Math.max(1,Math.round((b-a)/.75));for(let i=0;i<n;i++){const p=lerp(a,b,i/n),q=lerp(a,b,(i+1)/n);K.beam(X,K.at(F,p,o,y+.14),K.at(F,q,o,y+.9),.05,s);K.beam(X,K.at(F,q,o,y+.14),K.at(F,p,o,y+.9),.05,s);K.beam(X,K.at(F,(p+q)/2,o,y+.52),K.at(F,(p+q)/2,o,y+.9),.04,s)}}
    return}
  if(X){K.fa.ringhiera(K.strati(M,X,F,(a+b)/2,o,1),K,F,(a+b)/2,o,y,{l:b-a,h:.93,tipo:kind==='flat'?'piatti':Q.torniti?'torniti':'quadri',passo:kind==='wide'?.3:undefined,montanti:'',col:S.col,seed:Math.floor(K.hash(F.ox+a,75)*200)});return}
  K.box(M,F,a,b,o-.045,o+.045,y+.86,y+.93,S,'fbtd');K.box(M,F,a,b,o-.03,o+.03,y+.09,y+.15,S,'fbtd')
  if(!X)return
  const n=Math.max(1,Math.round((b-a)/(kind==='wide'?.3:.135))),B={...S,fine:1}
  for(let i=1;i<n;i++){const u=lerp(a,b,i/n);
    if(kind==='flat')K.box(X,F,u-.045,u+.045,o-.012,o+.012,y+.15,y+.86,B,'fb')
    else K.box(X,F,u-.018,u+.018,o-.018,o+.018,y+.15,y+.86,B,'fblr')}
}

// ---- the plan ------------------------------------------------------------
// a block's wall as a frame seen from outside; coordinate = c0 + dir*u
function lato(Q,b,side){
  const {HF}=Q,A=(x,z)=>K.at(HF,x,-z,0),t=[HF.tx,HF.tz],n=[HF.nx,HF.nz]
  const f=(o,a,m,len,c0,dir)=>({F:K.frame(o[0],o[2],a[0],a[1],m[0],m[1]),len,c0,dir,side}),neg=v=>[-v[0],-v[1]]
  return side==='f'?f(A(b.x0,b.z0),t,n,b.x1-b.x0,b.x0,1):side==='b'?f(A(b.x1,b.z1),neg(t),neg(n),b.x1-b.x0,b.x1,-1):side==='l'?f(A(b.x0,b.z1),n,neg(t),b.z1-b.z0,b.z1,-1):f(A(b.x1,b.z0),neg(n),t,b.z1-b.z0,b.z0,1)
}
// which stretches of a wall other blocks hide, and up to what height
function tratti(blocks,b,w){
  const e=.06,cov=[],cuts=[0,w.len],s=w.side
  // Two blocks that stand flush share a run of wall. One draws it: the one with
  // the door, else the higher, else the older. (Drawn by both, the boards of the
  // one stood before the glass of the other: window frames without a window.)
  const porte=m=>!!m.doors?.some(d=>d.side===s),filo=m=>Math.abs(s==='f'?m.z0-b.z0:s==='b'?m.z1-b.z1:s==='l'?m.x0-b.x0:m.x1-b.x1)<=e
  const vince=m=>!m.open&&!b.open&&filo(m)&&(porte(m)!==porte(b)?porte(m):m.top>b.top+.05||m.top>b.top-.05&&m.id<b.id)
  for(const m of blocks){
    if(m===b)continue
    const hit=vince(m)||(s==='f'?m.z0<b.z0-e&&m.z1>b.z0-e/2:s==='b'?m.z1>b.z1+e&&m.z0<b.z1+e/2:s==='l'?m.x0<b.x0-e&&m.x1>b.x0-e/2:m.x1>b.x1+e&&m.x0<b.x1+e/2)
    if(!hit)continue
    let a=((s==='f'||s==='b'?m.x0:m.z0)-w.c0)*w.dir,c=((s==='f'||s==='b'?m.x1:m.z1)-w.c0)*w.dir;if(a>c)[a,c]=[c,a]
    a=Math.max(0,a);c=Math.min(w.len,c);if(c-a<.02)continue
    cov.push([a,c,m.top]);cuts.push(a,c)
  }
  cuts.sort((p,q)=>p-q)
  const r=[]
  for(let i=1;i<cuts.length;i++){const a=cuts[i-1],c=cuts[i];if(c-a<.02)continue
    let cover=null;for(const [p,q,t] of cov)if(p<=a+1e-4&&q>=c-1e-4)cover=Math.max(cover??-1e9,t)
    const state=cover==null?'open':cover>=b.top-.05?'hid':'low',l=r[r.length-1]
    if(l&&l.state===state&&l.cover===cover)l.u1=c;else r.push({u0:a,u1:c,state,cover})}
  return r
}
const parte=(Q,b)=>{
  const {HF}=Q,c=K.at(HF,(b.x0+b.x1)/2,-(b.z0+b.z1)/2,0),ax=b.ridge!=='z',w=(b.x1-b.x0)/2,d=(b.z1-b.z0)/2,tx=ax?HF.tx:-HF.nx,tz=ax?HF.tz:-HF.nz
  const R={x:c[0],z:c[2],hu:ax?w:d,hv:ax?d:w,tx,tz,nx:-tz,nz:tx}
  // sf: the sign of v (ridge along the street) or of u (ridge to the street)
  // on the street side
  R.sf=ax?Math.sign(R.nx*HF.nx+R.nz*HF.nz):-1
  return R
}
// windows and doors of one open stretch of wall
// the plan coordinates of a world point
const pianta=(Q,p)=>{const h=Q.HF,x=p[0]-h.ox,z=p[2]-h.oz;return [x*h.tx+z*h.tz,-(x*h.nx+z*h.nz)]}
// how high the roof of block m stands over a plan point; dentro: over its rooms, else over its eaves
function falda(m,x,z){
  const a=m.rb||m,dx=Math.min(x-a.x0,a.x1-x),dz=Math.min(z-a.z0,a.z1-z),e=Math.min(dx,dz);if(e<-.45)return null
  const p=m.pitch??.6,t=m.top;let y=t
  if(m.roof==='gable'){const x_=m.ridge==='z',h=(x_?a.x1-a.x0:a.z1-a.z0)/2,c=x_?Math.abs(x-(a.x0+a.x1)/2):Math.abs(z-(a.z0+a.z1)/2);y=t+(h-c)*p}
  else if(m.roof==='hip')y=t+e*p
  else if(m.roof==='lean'){const s=m.hs||'f';y=t+(s==='f'?a.z1-z:s==='b'?z-a.z0:s==='l'?a.x1-x:x-a.x0)*p}
  else if(m.roof==='gambrel')y=t+Math.max(0,e)*1.6
  else if(m.roof==='flat')y=t+.3
  return {y,dentro:e>=0}
}
// No window behind a wing's roof or across a porch's: where such a roof climbs
// up on the wall the sill goes up over it, and with no room left the window goes.
function sgombra(Q,b,F,h){
  let y0=-1e9
  for(const u of [h.u0-.12,(h.u0+h.u1)/2,h.u1+.12])for(const o of [.06,.4]){
    const p=pianta(Q,K.at(F,u,o,0))
    for(const m of Q.blocks){if(m===b||m.open||m.top==null)continue
      const q=falda(m,p[0],p[1]);if(!q)continue
      if(q.dentro){if(o<.1)y0=Math.max(y0,q.y)}else if(q.y>h.v0-.1&&q.y-.3<h.v1){if(q.y-.32>h.v0+.85)h.v1=q.y-.32;else return false}}
    if(o<.1)for(const f of Q.falde||[])for(const s of f.segs){
      const l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),a=((p[0]-s.a[0])*(s.b[0]-s.a[0])+(p[1]-s.a[1])*(s.b[1]-s.a[1]))/l,d=(p[0]-s.a[0])*s.n[0]+(p[1]-s.a[1])*s.n[1];if(a<-.4||a>l+.4||d<-.2||d>f.dep+.3)continue
      const alto=f.y+.1,basso=f.y-(f.r??.62)-.3;if(h.v0>=alto||h.v1<=basso)continue
      if(h.v1-alto>.75)y0=Math.max(y0,alto-.1);else if(basso-h.v0>.85)h.v1=basso-.05;else return false}
  }
  if(y0>h.v0-.12){if(h.v1-y0-.16<.7)return false;h.v0=y0+.16;h.shutter=null;h.box_=false;h.ac=false}
  return true
}
function aperture(Q,b,w,s){
  const {H,sp}=Q,W=b.win||sp.win,holes=[],len=s.u1-s.u0,front=w.side==='f'||w.side===Q.face2,back=w.side==='b',k0='fblr'.indexOf(w.side)+b.id*4
  const pitch=front?W.pitch??2.5:back?3.1:W.side??3.2,m=W.edge??.55,avail=len-2*m,n0=Math.floor(b.st+.01)
  const door=b.doors?.filter(d=>d.side===w.side).map(d=>({...d,c:(d.at-w.c0)*w.dir}))||[]
  if(avail>.7&&!b.blind?.includes(w.side)){
    const n=Math.max(1,Math.round(avail/pitch))
    for(let k=0;k<n0;k++){
      const y=b.floor+k*b.h
      if(s.cover!=null&&y+W.sill+W.h<s.cover+(b.over??1))continue // (sgombra knows the slope of that roof)
      if((b.first===false||front&&b.vetrina)&&k===0)continue
      for(let i=0;i<n;i++){
        const r=H(200+k0*11+i*5+k*3),cu=s.u0+m+avail*(i+.5)/n
        if(!front&&r<(back?.22:.1))continue
        const g=W.group&&front&&k===0&&(i===0||i===n-1||W.group>2)?2:W.group===2&&r>.55?2:1,ww=g>1?W.w*.92:W.w,hh=k&&W.up?W.up:W.h,sill=k&&W.up?W.sill+.1:W.sill
        for(let j=0;j<g;j++){const c=cu+(g>1?(j-.5)*(ww+.14):0)
          holes.push({u0:c-ww/2,u1:c+ww/2,v0:y+sill,v1:Math.min(y+sill+hh,b.top-.12),kind:'win',style:W.style??Q.winStyle,shutter:Q.shutter&&(front||r>.5)&&g===1&&avail/n>1.9?Q.shutter:null,cw:g>1?.07:undefined,hood:y+sill+hh+.42<b.top?W.hood:null, // (right under the eave a crown would come out through the roof)
            ac:r>.93&&k>0&&Q.town,sash:Q.sash,box_:front&&k===0&&W.boxes&&r<.6})}
      }
    }
  }
  for(let i=holes.length-1;i>=0;i--)if(!sgombra(Q,b,w.F,holes[i])||cieco(K,w.F,holes[i],Q.f))holes.splice(i,1)
  const hit=(h,u0,u1,v0,v1)=>h.u1>u0&&h.u0<u1&&h.v1>v0&&h.v0<v1
  for(const q of b.keep||[])if(q.side===w.side){let u0=(q.a-w.c0)*w.dir,u1=(q.b-w.c0)*w.dir;if(u0>u1)[u0,u1]=[u1,u0];for(let i=holes.length-1;i>=0;i--)if(hit(holes[i],u0-.12,u1+.12,q.y0??-1e9,q.y1??1e9))holes.splice(i,1)}
  for(const d of door){
    if(d.c<s.u0+.3||d.c>s.u1-.3||s.cover!=null)continue
    const y=b.floor+(d.k||0)*b.h+(d.yo||0),dw=d.w??.94,dh=d.h??2.08,pad=(d.lights?.5:.12)+.16
    for(let i=holes.length-1;i>=0;i--)if(!(d.fix&&holes[i].fix)&&hit(holes[i],d.c-dw/2-pad,d.c+dw/2+pad,y-.1,y+dh+.1))holes.splice(i,1)
    const h={u0:d.c-dw/2,u1:d.c+dw/2,v0:y,v1:y+dh,kind:d.kind||'door',style:d.style??(H(75)<.5?0:1),col:d.col,trim:d.trim,casing:d.casing,depth:d.depth,cw:d.cw,sash:d.sash,lit:d.lit,fix:d.fix}
    holes.push(h)
    if(d.lights)for(const e of [-1,1]){const c=d.c+e*(dw/2+.24);holes.push({u0:c-.14,u1:c+.14,v0:y+.5,v1:y+dh,kind:'win',style:0,cw:.05})}
    if(d.trans)holes.push({u0:d.c-dw/2-(d.lights?.38:0),u1:d.c+dw/2+(d.lights?.38:0),v0:y+dh+.12,v1:y+dh+.42,kind:'win',style:4,cw:.05,lume:1})
    if(d.main)Q.door={F:w.F,c:d.c,floor:y,h,w,hs:holes}
  }
  // a garage lies as low as its drive: no window where the bank rises past it
  if(b.garage||Q.type==='garage')for(let i=holes.length-1;i>=0;i--){const h=holes[i];if(h.kind==='win'&&Q.gy(K.at(w.F,(h.u0+h.u1)/2,.3,0),-1e9)>h.v0-.15)holes.splice(i,1)}
  return holes
}
// foundation, walls, corner boards, frieze and water table of every block
function muri(Q,blocks){
  const {M,X,far,T,sp}=Q,cb=sp.corner??.14
  for(const b of blocks){
    if(b.open)continue
    const S0=b.S||Q.W,clad=S0.code===L.CLAP||S0.code===L.SHAKE||S0.code===L.BOARD||S0.code===L.SHIP||S0.code===L.LUMBER
    for(const side of 'fblr'){
      // the builder's colonial wears brick on the street side only
      let S=side==='f'&&Q.frontBrick&&b.id===0?Q.frontBrick:S0
      if(b.roof==='gable'&&(side==='l'||side==='r')===(b.ridge==='x'))S=sale(S,b.top+(b.ridge==='x'?b.z1-b.z0:b.x1-b.x0)*.5*(b.pitch??.7)+.6)
      const w=lato(Q,b,side),segs=tratti(blocks,b,w),bt=side==='f'&&b.fronte||b.top // (a false front goes up past its roof)
      let uo='fblr'.indexOf(side)*7.3+b.id*3.7
      for(const s of segs){
        if(s.state==='hid')continue
        const ea=s.u0<.02?1:0,ec=s.u1>w.len-.02?1:0 // at a corner of the block every course runs on by its own thickness, or a slit stays open
        if(s.state==='open'){
          let y=b.base??Q.base;{const y0=y;for(let q=0,n=Math.max(4,Math.ceil((s.u1-s.u0)/1.2));q<=n;q++)y=Math.min(y,Math.max(Q.gy(K.at(w.F,s.u0+(s.u1-s.u0)*q/n,.05,0),y0+.6)-.6,y0-3))} // (down to the ground before this very wall)
          const S_={...(b.B||Q.B),g:y+.6},hs=far&&Q.lod>1||Q.nocellar?[]:cantina(Q,b,w,s),F=w.F // (its soil line lies on the ground before this wall)
          if(hs.length){K.wall(M,K.frame(F.ox+F.nx*.03,F.oz+F.nz*.03,F.tx,F.tz,F.nx,F.nz),s.u0-ea*.03,s.u1+ec*.03,y,b.floor,S_,hs,Q.ctx);K.box(M,F,s.u0-ea*.03,s.u1+ec*.03,0,.03,y,b.floor,S_,'t')}
          else K.box(M,F,s.u0-ea*.03,s.u1+ec*.03,0,.03,y,b.floor,S_,'ft')
          for(const h of hs)(Q.buche??=[]).push([b.id+side,h.u0,h.u1])}
        const y0=s.state==='open'?b.floor:s.cover;let holes=far&&Q.lod>1?[]:aperture(Q,b,w,s)
        stanze(Q,w,holes)
        // a blank flank: src/real-fianchi.js
        const z=s.state==='open'&&!(side==='f'&&b.id===0)&&!b.garage&&!b.logs&&Q.type!=='shed'&&Q.type!=='boathouse'?fianco(K,{F:w.F,u0:s.u0,u1:s.u1,floor:b.floor,top:b.top,base:b.base??Q.base,S,holes,far,M,X,d:Q.f.d,trim:Q.sc[1],sash:Q.sash,porta:Q.sc[3],finestra:Q.winStyle,tetto:Q.R_,uso:Q.type==='barn'||Q.type==='garage'?'fienile':Q.type==='shop'?'bottega':'casa',cucina:Q.type==='shop'&&/cafe|coffee|deli|pizza|diner|bakery|restaurant|tavern|grill|kitchen/i.test(Q.f.name||Q.f.kind||''),scritta:Q.scritta,piani:Array.from({length:Math.max(0,n1(b.st)-1)},(_,k)=>b.floor+b.h*(k+1)),servizi:1,
          occupato:(b.keep||[]).filter(q=>q.side===side).map(q=>{const p=(q.a-w.c0)*w.dir,r=(q.b-w.c0)*w.dir;return [Math.min(p,r)-.2,Math.max(p,r)+.2,q.y0??-1e9,q.y1??1e9]}),luce:(x,y,z)=>Q.lamps.push([x,y,z])}):null
        if(z)holes=z.holes.filter(h=>h.kind!=='win'||holes.includes(h)||sgombra(Q,b,w.F,h)&&!cieco(K,w.F,h,Q.f))
        const yw=b.wains&&s.state==='open'?b.floor+(b.wh??.95):y0
        if(yw>y0&&!far){// masonry to the sills
          K.wall(M,w.F,s.u0,s.u1,y0,yw,b.wains,holes.map(h=>({...h,custom:()=>{}})),Q.ctx,uo)
          let u=s.u0;for(const h of [...holes.filter(h=>h.v0<yw-.05).sort((p,q)=>p.u0-q.u0),{u0:s.u1,u1:s.u1}]){if(h.u0-u>.1)K.box(M,w.F,u,h.u0,0,.07,yw-.06,yw+.02,sty(L.BLUESTONE,[1,1,1]),'flrtd');u=Math.max(u,h.u1)}}
        K.wall(M,w.F,s.u0,s.u1,yw,bt,S,holes,Q.ctx,uo)
        // clapboards that were put in new, and nails that weep rust: where the road sees the wall from near by, clear of all openings
        if(X&&!far&&S.code===L.CLAP&&s.state==='open'&&s.u1-s.u0>3){const n_='fblr'.indexOf(side)+b.id*5,H_=(t,k)=>K.hash(Q.seed*.7+n_+t*.37,k);if(H_(0,251)<.45){const Z=K.strati(null,X,w.F,(s.u0+s.u1)/2,0);if(Z.Y)for(let t=0;t<6;t++){const u=lerp(s.u0+1.1,s.u1-1.1,H_(t,252)),y=yw+.4+H_(t,253)*Math.max(0,bt-yw-1.5);if(holes.some(h=>{const p=h.shutter?.75:.28;return h.u1+p>u-.85&&h.u0-p<u+.85&&h.v1+.4>y-.1&&h.v0-.35<y+.55}))continue;K.fa.rattoppo(Z,K,w.F,u,0,y,{w:1.5,righe:Math.floor(H_(0,254)*3.4),muro:S,uoff:uo,seed:Math.floor(H_(0,255)*229)});break}}}
        if(far||K.cieca(w.F,s.u0,s.u1))continue // (nobody sees the outside of this wall: no trim)
        // where the electric service may come down: by a corner, clear of windows, doors and the porch
        if(s.state==='open'&&!(side==='f'&&Q.porchAt)&&b.top-b.floor>2.2)for(const [u,e] of [[s.u0,1],[s.u1,-1]])if(Math.abs(e>0?u:w.len-u)<.02&&s.u1-s.u0>1.6){
          const c=u+e*((clad?cb:0)+.22);if(holes.some(h=>c>h.u0-.32&&c<h.u1+.32))continue
          const q=K.at(w.F,c,0,0);if(Q.torri?.some(t=>Math.hypot(q[0]-t[0],q[2]-t[2])<t[3]+.45))continue // (behind a turret: the wire ended in its boards)
          ;(Q.prese??=[]).push({x:q[0],z:q[2],l:s.u1-s.u0,tx:w.F.tx,tz:w.F.tz,nx:w.F.nx,nz:w.F.nz})}
        for(const h of holes)if(h.box_&&X&&h.kind==='win')fioriera(Q,w.F,h)
        if(clad&&s.state==='open'){
          let u=s.u0-ea*.04;for(const h of [...holes.filter(h=>h.v0<b.floor+.15&&/door|garage|barn|bay/.test(h.kind)).sort((p,q)=>p.u0-q.u0),{u0:s.u1+ec*.04+.1,u1:1e9}]){if(h.u0-.1-u>.04)K.box(M,w.F,u,h.u0-.1,0,.04,b.floor-.03,b.floor+.19,T,'ft');u=Math.max(u,h.u1+.1)}
          if(b.frieze!==0&&bt===b.top)K.box(M,w.F,s.u0-ea*.035,s.u1+ec*.035,0,.035,b.top-(b.frieze??sp.frieze??.26)-.05,b.top-.05,T,'fd')
        }
        if(b.band&&n1(b.st)>1&&s.state==='open')K.box(M,w.F,s.u0-ea*.05,s.u1+ec*.05,0,.05,b.floor+b.h-.16,b.floor+b.h+.02,T,'ftd')
        // corner boards where the stretch ends at the block's corner
        if(clad&&cb)for(const [u,e] of [[0,1],[w.len,-1]])if(Math.abs((e>0?s.u0:s.u1)-u)<.02){
          const a=e>0?-.03:w.len-cb,c=e>0?cb:w.len+.03;K.box(M,w.F,a,c,0,.035,y0-.02,bt-.05,T,e>0?'fr':'fl')
          if(sp.pilaster&&(side==='f'||side==='b')){K.box(M,w.F,a-.03,c+.03,0,.075,b.top-.42,b.top-.26,T,'flrtd');K.box(M,w.F,a-.03,c+.03,0,.075,b.floor,b.floor+.3,T,'flrt')}}
        z?.posa()
        if(b.logs&&(side==='f'||side==='b'))for(const [u,e] of [[0,-1],[w.len,1]])if(Math.abs((e<0?s.u0:s.u1)-u)<.02)testate(Q,w.F,u,e,b)
      }
    }
  }
}
const n1=x=>Math.floor(x+.01)
// cellar windows in the foundation; where the ground falls away under it, a
// door or full windows into a walk-out basement
// (the openings only; muri cuts them into the foundation, whose face stands 3 cm before the wall's)
function cantina(Q,b,w,s){
  // (a camp or a log house on the level has no cellar windows; on a slope its cellar is a storey like any other)
  const {H,far}=Q,len=s.u1-s.u0,out=[],davanti=w.side==='f'&&Q.porchAt&&b.id===0,poco=far||/camp|aframe|log/.test(Q.kind)?1.1:davanti?1.5:.6;if(len<2.6||b.garage||!/house|inn|shop/.test(Q.type)||/mobile|raised/.test(Q.kind))return out
  const F=w.F,n=Math.max(1,Math.round(len/4.2)),k='fblr'.indexOf(w.side)*9+b.id,fatto=h=>({...h,custom:(M,G,_,S,ctx,uo)=>K.opening(M,G,{...h,custom:null},h.kind==='door'?S:{...S,code:C.TRIM},{...ctx,X:null},uo)})
  for(let i=0;i<n;i++){const u=s.u0+len*(i+.5)/n+(H(420+k+i)-.5)*.8,q=K.at(F,u,.4,0),y=Q.gy(q,Q.g0),ex=b.floor-y;if(ex<poco||u<s.u0+.6||u>s.u1-.6)continue
    if(b.doors?.some(d=>d.side===w.side&&Math.abs((d.at-w.c0)*w.dir-u)<1.5)||Q.falde?.some(f=>f.segs.some(g=>{const p=pianta(Q,q),l=Math.hypot(g.b[0]-g.a[0],g.b[1]-g.a[1]),a=((p[0]-g.a[0])*(g.b[0]-g.a[0])+(p[1]-g.a[1])*(g.b[1]-g.a[1]))/l,d=(p[0]-g.a[0])*g.n[0]+(p[1]-g.a[1])*g.n[1];return a>-.5&&a<l+.5&&d>-.2&&d<f.dep+.3})))continue // (nor behind the skirt of a porch)
    if(cieco(K,F,{u0:u-.4,u1:u+.4},Q.f))continue
    if(ex>2.05&&!davanti){const dr=i===0&&w.side!=='f';out.push(fatto({u0:u-(dr?.45:.42),u1:u+(dr?.45:.42),v0:dr?y+.06:b.floor-1.55,v1:b.floor-.3,kind:dr?'door':'win',style:1,depth:.12,cw:.07}))}
    else{const h=Math.min(.42,ex-.3);out.push(fatto({u0:u-.38,u1:u+.38,v0:b.floor-.17-h,v1:b.floor-.17,kind:'win',style:4,depth:.12,cw:.05}))}}
  return out
}
// lit rooms: a few windows of an evening house; those of the ground floor
// throw their light into the yard (lumi.js, handed over with the lamps)
function stanze(Q,w,holes){
  if(Q.town===undefined||/barn|garage|shed/.test(Q.type))return
  const awake=Q.H(400)<.86
  for(const h of holes){
    // a shop keeps its lamps on until late
    if(h.kind==='shop'&&h.lit&&!Q.far)Q.panes.push([...K.at(w.F,(h.u0+h.u1)/2,.25,(h.v0+h.v1)/2),w.F.nx,w.F.nz])
    if(h.kind!=='win'||h.fix)continue
    const r=K.hash(h.u0*2.7+h.v0*5.1+Q.H(401)*40,3);h.lit=awake&&r<(h.v0<Q.floor+2.2?.5:.3)
    if(h.lit&&!Q.far&&h.v0<Q.floor+2.2&&h.u1-h.u0>.5)Q.panes.push([...K.at(w.F,(h.u0+h.u1)/2,.25,(h.v0+h.v1)/2),w.F.nx,w.F.nz])}
}
// crossed log ends at a corner, one course through, the next one back
function testate(Q,F,u,e,b){
  const {M,X}=Q,S=Q.logS;if(!X)return
  for(let y=b.floor+.13,i=0;y<b.top-.05;y+=.27,i++){const c=K.at(F,u,-.12,y);
    if(i%2){const a=K.at(F,u-e*.1,-.12,y),q=K.at(F,u+e*.33,-.12,y);tondo(M,a,q,.125,S)}
    else{const a=K.at(F,u-e*.12,-.2,y),q=K.at(F,u-e*.12,.3,y);tondo(M,a,q,.125,S)}
    void c}
}
// a short round log between two points, its sawn end at q
function tondo(M,p,q,r,S,n=7){
  const dx=q[0]-p[0],dz=q[2]-p[2],l=Math.hypot(dx,dz)||1,lx=-dz/l,lz=dx/l,c=(a,t)=>[a[0]+lx*Math.cos(t)*r,a[1]+Math.sin(t)*r,a[2]+lz*Math.cos(t)*r],end=sty(C.TRIM,[.5,.36,.2])
  for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,m=(a+b)/2;M.face([c(p,a),c(q,a),c(q,b),c(p,b)],[0,a*r,l,a*r,l,b*r,0,b*r],S,[lx*Math.cos(m),Math.sin(m),lz*Math.cos(m)]);M.face([q,c(q,a),c(q,b)],[0,0,1,0,.5,1],end,[dx,0,dz])}
}
function fioriera(Q,F,h){
  const {X}=Q,y=h.v0-.12;K.box(X,F,h.u0-.06,h.u1+.06,.03,.24,y-.2,y,sty(C.TRIM,Q.accent),'flrd')
  const c=pick([[.42,.12,.03],[.5,.3,.03],[.35,.06,.08],[.12,.17,.06]],Q.H(77)),n=Math.max(2,Math.round((h.u1-h.u0)/.26))
  for(let i=0;i<n;i++){const p=K.at(F,lerp(h.u0,h.u1,(i+.5)/n),.13,y);K.blob(X,p[0],y-.05,p[2],.14,.22,sty(C.LEAF,c,{seed:i*40}),Q.seed+i,.3,3,6,0)}
}

export {vero,tetto,padiglione,mansarda,spiovente,abbaino,torre,bovindo,camino,loggia,lato,tratti,parte,muri,taper,shaft,plate,fin,tondo,gronda,sty as stile,SCHEMES,ROOFS,pick,wpick,lerp,TAU}
export const setKit=k=>{K=k}
export const kitOf=()=>K

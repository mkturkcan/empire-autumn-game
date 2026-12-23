// Real routes: the big footprints nobody lives in (src/real-buildings.js hands
// them over): the brick mills and works of the river towns, the grey granite
// of West Point, the schools. Footprint-real outline and ground; STYLED from
// general knowledge above it. Every wall of the outline is cut into bays, and
// the bay carries the building: pier, arched window, corbel, downpipe.
import {L,C} from './real-casa.js'
import {setKit,shaft,taper,pick,wpick} from './real-dimora.js'
import {limite,avanti} from './real-viali.js'
import {fianco} from './real-fianchi.js'

const STONE=[.49,.47,.42],IRON=[.05,.05,.052],WEAVE=13 // 13: glass style, steel factory sash
const inside=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}

const TIPI={
  mulino:{storey:4.2,pitch:4.1,win:2.35,sill:.95,head:.72,arch:.32,style:WEAVE,pier:[.36,.17],par:.7},
  scuola:{storey:3.9,pitch:4.9,win:3.3,sill:.95,head:.62,arch:0,style:2,pier:null,par:.95,triple:3},
  granito:{storey:3.75,pitch:4.4,win:2.2,sill:1,head:.7,arch:0,style:1,pier:[.42,.5],par:.6,triple:2},
  officina:{storey:5.7,pitch:6,win:4.6,sill:3.1,head:1,arch:0,style:WEAVE,pier:[.16,.09],par:.45}
}

// (no firm that ever was)
const FIRME=['CARPET & WORSTED MILLS','KNITTING MILLS · EST. 1871','PAPER BOX WORKS','FOUNDRY & MACHINE CO.','LACE & BRAID MILLS','PIANO STOOL CO.']
export function opificio(k,ctx,f,o){
  let firma
  setKit(k)
  const {box,at,sty,wall,frame,groundAt,beam,hash}=k,{p,B,A,H,st,lod,id}=o,far=lod>0,M=ctx.M,X=far?null:ctx.X
  const tipo=id==='ny218'&&f.d>7000?'granito':/school/.test(f.kind||'')||/school|library|hall/i.test(f.name||'')?'scuola':A>1400||H(13)<.45?'mulino':'officina'
  const D=TIPI[tipo],levels=Math.min(5,o.levels??(tipo==='granito'?(A>2600?4:3):tipo==='mulino'?(A>3000?2:3):tipo==='scuola'?2:1))
  const g0=Math.min(f.g0,f.g1),floor=Math.max(f.g0,f.g1)+.25,top=floor+levels*D.storey,seed=H(28)*255
  const lamps=[],env={g:g0,e:top,seed}
  // ---- materials
  const block=tipo==='officina'&&H(14)<.4,steel=tipo==='officina'&&!block&&H(14)<.8
  const S=tipo==='granito'?sty(L.GRANITE,[.74,.77,.82],env):block?sty(L.BLOCK,pick([[.62,.58,.47],[.55,.56,.55],[.45,.5,.5]],H(15)),{...env,paint:1})
    :steel?sty(L.METAL,pick([[.36,.42,.46],[.5,.49,.45],[.3,.05,.035],[.2,.27,.24]],H(15)),{...env,paint:1}):sty(L.BRICK,tipo==='scuola'?wpick([[3,[1,.92,.88]],[1,[1.25,1.12,.92]]],H(15)).map(v=>Math.min(1,v)):[1,.88,.83],env)
  const stone=sty(L.CONCRETE,tipo==='granito'?[.34,.345,.35]:STONE,{paint:1,...env}),trim=tipo==='mulino'?pick([[.1,.17,.13],[.5,.48,.43],[.2,.045,.035]],H(16)):tipo==='granito'?[.07,.065,.06]:tipo==='scuola'?[.72,.71,.67]:[.42,.44,.45]
  const sash=tipo==='mulino'?pick([[.09,.15,.12],[.42,.43,.42],[.2,.06,.045]],H(17)):trim,door=pick([[.07,.13,.1],[.24,.045,.035],[.08,.1,.14]],H(18)),dark=sty(C.DARK,IRON)
  const C_={...ctx,wall:S,far,trim,sash,door,X}
  // ---- the edge on the street, and the one the trucks use
  const n=p.length,edges=p.map((a,i)=>{const b=p[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/(len||1),tz=(b[1]-a[1])/(len||1);return {a,b,len,F:frame(a[0],a[1],tx,tz,tz,-tx),nx:tz,nz:-tx,mx:(a[0]+b[0])/2,mz:(a[1]+b[1])/2}})
  const see=e=>{if(!st)return e.nz;const dx=st.x-e.mx,dz=st.z-e.mz,l=Math.hypot(dx,dz)||1;return (dx*e.nx+dz*e.nz)/l*Math.min(1,e.len/14)-l*.004}
  // no steps, docks or hoods on a wall that stands at the road
  const lim=limite(f),order=edges.filter(e=>e.len>5&&(!lim||avanti(e.F,0,e.len,lim,3)>2.6)).sort((a,b)=>see(b)-see(a)),front=order[0],dock=tipo==='officina'?front:order[1]
  const ground=(F,u,q=.6)=>{const w=at(F,u,q,0);return groundAt(w[0],w[2])??g0}
  // a segmental head over a square hole: the two corners bricked in, a ring
  // of soldiers standing proud, stone sill
  const testa=(F,h,r)=>{
    const w=h.u1-h.u0,c=(h.u0+h.u1)/2,N=[F.nx,0,F.nz],m=far?2:4,arc=t=>[h.u0+w*t,h.v1-r+r*(1-(2*t-1)**2)]
    if(r>0)for(const s of [0,1]){
      const pts=[[s?h.u1:h.u0,h.v1]];for(let i=0;i<=m;i++){const q=arc(s?1-.5*i/m:.5*i/m);pts.push(q)}
      M.face(pts.map(q=>at(F,q[0],-.012,q[1])),pts.flat(),S,N)}
    if(far)return
    if(r>0){const ring=sty(L.BRICK,[.86,.72,.68],{...env,seed:seed+9});for(let i=0;i<6;i++){const a=arc(i/6),b=arc((i+1)/6),A1=[c+(a[0]-c)*1.09,a[1]+.24],B1=[c+(b[0]-c)*1.09,b[1]+.24];M.face([a,b,B1,A1].map(q=>at(F,q[0],.03,q[1])),[a,b,B1,A1].flatMap(q=>[q[1],q[0]]),ring,N)
      M.face([at(F,a[0],.03,a[1]),at(F,b[0],.03,b[1]),at(F,b[0],-.21,b[1]),at(F,a[0],-.21,a[1])],[a[0],0,b[0],0,b[0],.24,a[0],.24],ring,[0,-1,0])}
      box(M,F,c-.12,c+.12,0,.055,h.v1-.03,h.v1+.34,stone,'flrtd')}
    else box(M,F,h.u0-.12,h.u1+.12,-.005,.04,h.v1,h.v1+.26,stone,'flrtd')
    box(M,F,h.u0-.1,h.u1+.1,0,.08,h.v0-.12,h.v0,stone,'flrtd') // (from the wall's face on: inside the recess its top lay in the plane of the reveal)
  }
  // one floor works in the evening and in the rain, a lamp here and there on the others
  const turno=Math.floor(H(43)*levels*.999),luce=(e,i,j)=>+(hash(seed+i*1.7+e.len,44+j)<(j===turno?.85:.09))
  for(const e of edges){
    const {F,len}=e;if(len<.3)continue
    const murate=[],gs=[0,.25,.5,.75,1].map(t=>ground(F,len*t)),low=Math.min(...gs,floor-.3),nb=len<2.8?0:Math.max(1,Math.round(len/D.pitch)),bw=nb?len/nb:len,holes=[],heads=[]
    for(let i=0;i<nb;i++){
      const c=(i+.5)*bw,w=Math.min(D.win,bw-(D.pier?1.25:1.1)),gc=ground(F,c)
      const here=e===front&&i===nb>>1&&floor-gc<1.6,truck=e===dock&&!here&&bw>3.9&&(tipo==='officina'?i%3!==1:i<Math.min(3,nb-1))&&tipo!=='granito'&&tipo!=='scuola'&&floor-gc<2.4
      for(let j=-1;j<levels;j++){
        const y=floor+j*D.storey
        if(j<0&&(gc>floor-D.storey+.7||tipo==='officina')){
          // the wall stands on a cellar: low arched lights with bars, some long bricked up
          if(tipo!=='granito'&&floor-gc>1.2){const v1=floor-.42,v0=v1-Math.min(.74,floor-gc-.75),e=Math.min(1.35,bw*.36)/2;if(v1-v0>.32){const g={u0:c-e,u1:c+e,v0,v1,r:.16};if(hash(seed+i,41)<.36)murate.push(g);else{const h={...g,kind:'win',style:WEAVE,sash:IRON,casing:false,depth:.24};holes.push(h);heads.push(h)}}}
          continue}
        if(j===0&&here){
          const dw=tipo==='officina'?1:1.9;holes.push({u0:c-dw/2,u1:c+dw/2,v0:y,v1:y+2.35,kind:'door',style:1,col:door,trim});holes.push({u0:c-dw/2,u1:c+dw/2,v0:y+2.45,v1:y+3.05,kind:'win',style:4,sash,casing:false,lit:1})
          // a stone doorcase, a lamp each side, steps down to the walk
          if(!far){for(const s of [-1,1]){box(M,F,c+s*(dw/2+.42)-.22,c+s*(dw/2+.42)+.22,0,.22,low,y+3.2,stone,'flrt');const q=at(F,c+s*(dw/2+.42),.34,y+2.3);box(M,F,c+s*(dw/2+.42)-.09,c+s*(dw/2+.42)+.09,.22,.42,y+2.1,y+2.5,sty(C.LAMP,[1,1,1]),'flrtb');lamps.push(q)}
            box(M,F,c-dw/2-.72,c+dw/2+.72,0,.34,y+3.2,y+3.62,stone,'flrtd');box(M,F,c-dw/2-.8,c+dw/2+.8,0,.44,y+3.62,y+3.74,stone,'flrtd')
            const g=ground(F,c,2),m=Math.max(1,Math.ceil((y-g)/.17));for(let s=0;s<m;s++)box(M,F,c-dw/2-.5,c+dw/2+.5,0,1.2+(m-1-s)*.32,s?y-(m-s)*.17-.001:Math.min(g-.3,y-m*.17-.2),y-(m-1-s)*.17-.02,sty(L.CONCRETE,[.82,.81,.78],{g}),'flrt')}
          continue}
        if(j===0&&truck){
          const dw=Math.min(3.2,bw-1.1),dh=tipo==='officina'?4:3.1;holes.push({u0:c-dw/2,u1:c+dw/2,v0:y,v1:y+dh,kind:'garage',style:2,col:pick([[.55,.55,.52],[.24,.26,.27],[.12,.2,.16]],H(60+i)),trim})
          if(!far){
            // dock: concrete lip with rubber bumpers, a hood on tie rods, a lamp
            const g=ground(F,c,1.4);if(y-g>.35){box(M,F,c-dw/2-.4,c+dw/2+.4,0,1.5,g-.5,y-.02,sty(L.CONCRETE,[.78,.77,.74],{g}),'flrt');for(const s of [-1,1])box(M,F,c+s*(dw/2-.25)-.14,c+s*(dw/2-.25)+.14,1.5,1.64,y-.5,y-.08,dark,'flrtd')}
            const hy=y+dh+.42;box(M,F,c-dw/2-.45,c+dw/2+.45,0,1.7,hy,hy+.16,sty(C.TRIM,trim),'flrtd');for(const s of [-1,1])beam(M,at(F,c+s*(dw/2+.2),1.6,hy+.14),at(F,c+s*(dw/2+.2),.05,hy+1.25),.05,dark,.05)
            box(M,F,c-.16,c+.16,.02,.3,hy+.45,hy+.62,sty(C.LAMP,[1,1,1]),'flrtd');if(i<4)lamps.push(at(F,c,.5,hy+.4))}
          if(tipo!=='officina')continue
          continue}
        const v0=y+(j<0?1.3:D.sill),v1=y+D.storey-D.head-(tipo==='mulino'&&j===levels-1?.54:0) // (the top windows of a mill are lower: the corbels hang over them)
        if(j<0&&gc>v0-.35)continue
        if(D.triple&&w>D.triple*.7){const q=D.triple,gap=.2,ww=(w-gap*(q-1))/q;for(let t=0;t<q;t++)holes.push({u0:c-w/2+t*(ww+gap),u1:c-w/2+t*(ww+gap)+ww,v0,v1,kind:'win',style:D.style,sash,casing:false,depth:.22,lit:luce(e,i,j)});heads.push({u0:c-w/2,u1:c+w/2,v0,v1})}
        else{const h={u0:c-w/2,u1:c+w/2,v0,v1,kind:'win',style:D.style,sash,casing:false,depth:.22,lit:luce(e,i,j)};holes.push(h);heads.push(h)}
      }
    }
    wall(M,F,0,len,low-.6,top,S,holes,C_)
    if(!k.cieca(F,0,len))for(const h of heads)testa(F,h,h.r??D.arch)
    if(far||F.cieca&&tipo!=='granito')continue // (battlements show over the roof)
    // the cellar lights: iron bars, or bricks of another firing in the old arch
    for(const h of murate){M.face([at(F,h.u0,.012,h.v0),at(F,h.u1,.012,h.v0),at(F,h.u1,.012,h.v1),at(F,h.u0,.012,h.v1)],[h.v0,h.u0,h.v0,h.u1,h.v1,h.u1,h.v1,h.u0],sty(L.BRICK,[.78,.74,.74],{...env,seed:seed+70}),[F.nx,0,F.nz]);testa(F,h,.16)}
    if(X)for(const h of heads)if(h.r)for(let u=h.u0+.14;u<h.u1-.06;u+=.155)box(X,F,u-.012,u+.012,.02,.045,h.v0-.03,h.v1-.02,dark,'flr')
    if(tipo!=='granito'&&floor-Math.min(...gs)>1.2)box(M,F,0,len,0,.075,floor-.16,floor+.05,stone,'ftd')
    // the sprinkler inlet of the fire brigade; creeper on the oldest brick
    if(X&&e!==front&&nb>3&&tipo!=='granito'){const u=bw*(1+Math.floor(H(231)*(nb-2)))+.75,y=Math.max(ground(F,u)+.85,floor-1.2),r=sty(C.TRIM,[.42,.035,.03]),o=sty(C.DARK,[.42,.3,.1]);box(X,F,u-.24,u+.24,0,.03,y-.16,y+.2,r,'flrtd');box(X,F,u-.06,u+.06,.03,.16,y-.05,y+.1,r,'flrtd');for(const s of [-1,1]){box(X,F,u+s*.13-.06,u+s*.13+.06,.1,.27,y-.06,y+.06,o,'flrtd');box(X,F,u+s*.13-.07,u+s*.13+.07,.2,.235,y-.07,y+.07,r,'flrtd')}}
    if(tipo==='mulino'&&X&&len>14)for(let a=.3;a+11<len;a+=13.5)if(hash(seed+a+len,42)<.45)fianco(k,{F,u0:a,u1:Math.min(len-.3,a+13),floor:Math.min(floor,ground(F,a+6)+.6),top,base:low-.6,S,holes,far,M,X,d:f.d,trim,sash,uso:'edera'}).posa()
    // ---- piers, string courses, the corbelled head of the wall
    const foot=low-.6,ps=D.pier&&nb?Array.from({length:nb+1},(_,i)=>i*bw):[]
    if(tipo==='granito'){
      // buttresses in two stages with sloped weatherings, every second bay
      ps.forEach((u,i)=>{if(i%2&&i!==nb)return;const a=Math.min(len-.45,Math.max(.45,u)),y=floor+(top-floor)*.58
        box(M,F,a-.45,a+.45,0,.62,foot,y,S,'flrt');box(M,F,a-.36,a+.36,0,.34,y,top-.5,S,'flrt')
        // (weatherings of the same granite, closed at the sides: bright and open they hung beside the windows like splinters)
        for(const [q0,q1,yy,h,e] of [[.62,.34,y,.5,.45],[.34,.02,top-.5,.45,.36]]){M.face([at(F,a-e,q0,yy),at(F,a+e,q0,yy),at(F,a+e,q1,yy+h),at(F,a-e,q1,yy+h)],[0,0,2*e,0,2*e,.55,0,.55],S,[F.nx,1,F.nz])
          for(const s of [-1,1])M.face([at(F,a+s*e,q0,yy),at(F,a+s*e,q1,yy+h),at(F,a+s*e,q1,yy)],[q0,yy,q1,yy+h,q1,yy],S,[F.tx*s,0,F.tz*s])}})
      for(let j=0;j<=levels;j++)box(M,F,0,len,0,.07,floor+j*D.storey-.16,floor+j*D.storey+.02,stone,'ftd')
      // battlements
      const m=Math.max(1,Math.round(len/1.95)),q=len/m;for(let i=0;i<m;i++){const u=(i+.5)*q;box(M,F,u-.58,u+.58,-.42,.1,top+D.par,top+D.par+.72,S,'fblr');box(M,F,u-.64,u+.64,-.48,.16,top+D.par+.72,top+D.par+.82,stone,'fblrt')}
    }else{
      const [pw,pd]=D.pier||[0,0],hy=top-(tipo==='mulino'?.62:.3)
      ps.forEach((u,i)=>{const a=Math.min(len-pw,Math.max(pw,u));box(M,F,a-pw,a+pw,0,pd,foot,hy,tipo==='officina'&&steel?sty(C.TRIM,trim,env):S,'flr')
        // downpipes run in the angle of every third pier
        if(i%3===1&&i<nb){const d=a+pw+.09,y0=Math.max(foot,ground(F,d)+.04);if(hy-y0>2){k.fa.pluviale(k.strati(M,X,F,d,.1),k,F,d,0,y0,{h:hy-.3-y0,sporto:.03,tipo:'tondo',col:trim,piede:'tubo',seed:Math.floor(seed)%200+i});box(M,F,d-.13,d+.13,.01,.24,hy-.35,hy-.05,sty(C.TRIM,trim),'flrtd')}}})
      if(tipo==='mulino'){
        box(M,F,-.02,len+.02,0,pd,hy,top+D.par,S,'flrd')
        if(X)for(let u=.2;u<len-.2;u+=.46)box(X,F,u-.1,u+.1,0,pd-.03,hy-.26,hy,S,'flrd')
        box(M,F,-.05,len+.05,0,pd+.07,top-.1,top+.02,stone,'ftd')
        for(let j=1;j<levels;j++)box(M,F,0,len,0,.045,floor+j*D.storey-.12,floor+j*D.storey+.06,stone,'ftd')
        // the firm's name in white lead on the head of the wall, by a painter who has long been dead
        if(len>11&&ctx.signs&&!F.cieca){firma??=ctx.signs.length<32?ctx.signs.push([FIRME.find(t=>!ctx.signs.some(s=>s[0]===t))??FIRME[0],H(44)<.4?'#26221d':'#ddd5bf',9/.56,'700 44px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif'])-1:-1
          if(firma>=0)for(const c of len>40?[len/6,len*5/6]:[len/2]){const y=top+.07,o=pd+.012;M.face([at(F,c-4.5,o,y),at(F,c+4.5,o,y),at(F,c+4.5,o,y+.56),at(F,c-4.5,o,y+.56)],[1,0,0,0,0,1,1,1],sty(C.SIGN,S.col,{seed:200+10*(H(44)<.4)}),[F.nx,0,F.nz],31-firma,0)}}
      }else if(tipo==='scuola'){box(M,F,0,len,0,.09,floor-.15,floor+.12,stone,'ftd');box(M,F,0,len,0,.1,top-.35,top+.12,stone,'ftd');for(let j=0;j<levels;j++)box(M,F,0,len,0,.05,floor+j*D.storey+D.sill-.24,floor+j*D.storey+D.sill-.1,stone,'ftd')}
      else{box(M,F,0,len,0,.13,top-.34,top-.12,sty(C.TRIM,trim),'ftd');if(!block)box(M,F,0,len,0,.06,foot,floor+1,sty(L.BLOCK,[.55,.54,.5],{...env,paint:1}),'ft')}
      // conduit, vents, a meter bank low on the wall
      if(X&&nb>2){const u=bw*2+pw+.21;box(X,F,u-.2,u+.2,.01,.2,ground(F,u)+1.1,ground(F,u)+1.85,sty(C.TRIM,[.42,.43,.43]),'flrtd');box(X,F,u-.03,u+.03,.01,.07,ground(F,u)+1.85,floor+D.storey-.3,dark,'flr')}
    }
  }
  // an iron stair on a side of the house that is not the front
  if(X&&tipo==='mulino'&&levels>1){const e=order.find(e=>e!==front&&!e.F.cieca&&e.len>8&&e.len<34)??order.find(e=>e!==front&&!e.F.cieca&&e.len>8);if(e){const F=e.F,nb=Math.max(1,Math.round(e.len/D.pitch)),u=(Math.floor(nb*.6)+.5)*e.len/nb,y=ground(F,u,.6);if(floor-y<3)k.fa.antincendio(k.strati(M,X,F,u,.5),k,F,u,0,y,{piani:Array.from({length:levels-1},(_,j)=>floor+(j+1)*D.storey+D.sill-.14-y),muro:S,seed:Math.floor(seed)%200})}}
  k.flatRoof(M,p,top,C_,{parapet:D.par,coping:tipo==='officina'?trim:STONE})
  // ---- on the roof: lanterns of glass over the floor, plant, the stack
  const G=frame(B.x,B.z,B.c,B.s,-B.s,B.c),spot=(u,v)=>[B.x+u*B.c-v*B.s,B.z+u*B.s+v*B.c],clear=(u,v,r)=>[[-r,-r],[r,-r],[r,r],[-r,r],[0,0]].every(q=>inside(p,...spot(u+q[0],v+q[1])))
  const taken=[],place=(u,v,a,b)=>taken.every(t=>Math.abs(t[0]-u)>t[2]+a||Math.abs(t[1]-v)>t[3]+b)
  const tar=sty(C.ROOFING,[.24,.24,.24]),metal=sty(L.METAL,[.4,.42,.43],{paint:1,g:-1e4,e:1e4})
  if(tipo==='mulino'||tipo==='officina')for(let v=-B.hv+6;v<=B.hv-6;v+=11.5){
    let run=null,best=null;for(let u=-B.hu+3;u<=B.hu-3;u+=1.5){if(clear(u,v,4.2)){run??=[u,u];run[1]=u}else run=null;if(run&&(!best||run[1]-run[0]>best[1]-best[0]))best=[...run]}
    if(!best||best[1]-best[0]<9)continue
    const a=best[0],b=Math.min(best[1],a+42),h=2.1,w=2.7,y=top+.05,R=sty(L.CORR,[.95,.95,.95])
    taken.push([(a+b)/2,v,(b-a)/2+.8,w+.8])
    box(M,G,a,b,v-w,v+w,y,y+.55,metal,'fblr');box(M,G,a,b,v-w,v+w,y+1.75,y+h,metal,'fblr')
    for(const s of [-1,1]){const FF=frame(...[a,b].map((_,i)=>spot(s>0?a:b,v+s*w)[i]),B.c*s,B.s*s,-B.s*s,B.c*s),l=b-a;M.face([at(FF,0,0,y+.55),at(FF,l,0,y+.55),at(FF,l,0,y+1.75),at(FF,0,0,y+1.75)],[0,0,l,0,l,1.2,0,1.2],sty(C.GLASS,sash,{seed:WEAVE,ua:1}),[FF.nx,0,FF.nz],Math.min(250,l*10),12)
      M.face([at(G,a-.3,v+s*(w+.35),y+h-.05),at(G,b+.3,v+s*(w+.35),y+h-.05),at(G,b+.3,v,y+h+.75),at(G,a-.3,v,y+h+.75)],[0,0,l,0,l,3,0,3],R,[-B.s*s*.25,1,B.c*s*.25])}
    for(const u of [a,b]){box(M,G,u-.02,u+.02,v-w,v+w,y+.5,y+1.8,metal,'lr');M.face([at(G,u,v-w,y+h),at(G,u,v+w,y+h),at(G,u,v,y+h+.72)],[0,0,2*w,0,w,.72],metal,[B.c*(u===a?-1:1),0,B.s*(u===a?-1:1)])
      M.face([at(G,u,v+w,y+h),at(G,u,v-w,y+h),at(G,u,v,y+h+.72)],[0,0,2*w,0,w,.72],metal,[B.c*(u===a?1:-1),0,B.s*(u===a?1:-1)])}
  }
  const seek=(r,i)=>{for(let t=0;t<24;t++){const u=(H(100+i*31+t)*2-1)*(B.hu-r-1),v=(H(140+i*17+t)*2-1)*(B.hv-r-1);if(clear(u,v,r+.6)&&place(u,v,r,r)){taken.push([u,v,r,r]);return [u,v,...spot(u,v)]}}return null}
  if(tipo==='mulino'&&A>1200){
    // the boiler house stack, banded with iron, corbelled at the mouth
    const q=seek(1.6,1),h=top+13+6*H(90),m=far?8:14;if(q){const bs=sty(L.BRICK,[.95,.8,.74],{g:top,e:h,seed:seed+31});shaft(M,q[2],q[3],top,h,1.45,.92,bs,m);shaft(M,q[2],q[3],h-1.1,h-.55,.98,1.2,bs,m);shaft(M,q[2],q[3],h-.55,h,1.2,1.2,bs,m,true);shaft(M,q[2],q[3],h,h+.05,.72,.72,dark,m,true)
      if(!far){for(let y=top+3;y<h-2;y+=2.6){const r=1.45+(.92-1.45)*(y-top)/(h-top)+.025;shaft(M,q[2],q[3],y,y+.09,r,r,dark,m)};box(M,frame(q[2],q[3],1,0,0,1),-.02,.02,-.02,.02,h,h+1.4,dark,'fblr')}}
    // a wooden sprinkler tank on steel legs
    const t=H(91)<.75&&seek(2.3,2);if(t){const y=top+4.6,W=sty(L.LUMBER,[.42,.34,.27],{g:top,e:y+4,seed}),leg=sty(C.DARK,[.09,.05,.04]);
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])beam(M,[t[2]+a*1.5,top,t[3]+b*1.5],[t[2]+a*1.25,y,t[3]+b*1.25],.16,leg,.16)
      if(!far)for(const [a,b,c,d] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){beam(M,[t[2]+a*1.45,top+.4,t[3]+b*1.45],[t[2]+c*1.3,y-.3,t[3]+d*1.3],.045,leg,.045);beam(M,[t[2]+c*1.45,top+.4,t[3]+d*1.45],[t[2]+a*1.3,y-.3,t[3]+b*1.3],.045,leg,.045)}
      box(M,frame(t[2],t[3],1,0,0,1),-1.7,1.7,-1.7,1.7,y-.02,y+.2,leg,'fblrd');shaft(M,t[2],t[3],y+.2,y+3.7,1.95,1.86,W,far?8:16);if(!far)for(let i=0;i<6;i++)shaft(M,t[2],t[3],y+.4+i*.58,y+.45+i*.58,1.98-.015*i,1.98-.015*i,leg,16)
      const m2=far?8:16;for(let i=0;i<m2;i++){const a=i/m2*Math.PI*2,b=(i+1)/m2*Math.PI*2;M.face([[t[2]+Math.cos(a)*2.12,y+3.65,t[3]+Math.sin(a)*2.12],[t[2]+Math.cos(b)*2.12,y+3.65,t[3]+Math.sin(b)*2.12],[t[2],y+4.75,t[3]]],[0,0,.8,0,.4,2.3],sty(L.SHAKE,[.55,.55,.55]),[Math.cos((a+b)/2),1.6,Math.sin((a+b)/2)])}}
  }
  if(!far){
    const units=Math.min(7,2+Math.floor(A/600));for(let i=0;i<units;i++){const q=seek(1.5,4+i);if(!q)continue;const a=1.1+.5*H(200+i),b=.8+.4*H(210+i),h=1+.5*H(220+i);box(M,G,q[0]-a,q[0]+a,q[1]-b,q[1]+b,top+.05,top+.25,dark,'fblr');box(M,G,q[0]-a,q[0]+a,q[1]-b,q[1]+b,top+.25,top+.25+h,sty(C.TRIM,[.55,.56,.55]),'fblrt')
      box(M,G,q[0]-a+.12,q[0]+a-.12,q[1]-b-.01,q[1]+b+.01,top+.4,top+h,sty(C.LATTICE,[.33,.34,.34],{seed:1}),'fb');shaft(M,q[2],q[3],top+.25+h,top+.42+h,.42,.42,dark,10,true)}
    for(let i=0;i<units;i++){const q=seek(.4,14+i);if(q){shaft(M,q[2],q[3],top,top+.75,.14,.14,metal,6);shaft(M,q[2],q[3],top+.7,top+.95,.3,.12,metal,8,true)}}
    // the stair head
    const q=A>500&&seek(2.6,24);if(q){box(M,G,q[0]-1.6,q[0]+1.6,q[1]-2.2,q[1]+2.2,top,top+2.7,S,'fblr');box(M,G,q[0]-1.75,q[0]+1.75,q[1]-2.35,q[1]+2.35,top+2.7,top+2.84,stone,'fblrt')}
  }
  // ---- West Point keeps towers at its corners
  if(tipo==='granito'){
    let c=0;for(let i=0;i<n&&c<2;i++){const e=edges[i],g=edges[(i+n-1)%n];if(e.len<13||g.len<13||g.nx*e.F.tx+g.nz*e.F.tz>-.5&&false)continue;const conv=g.F.tx*e.F.tz-g.F.tz*e.F.tx;if(conv<.5)continue;c++
      const cx=e.a[0]-(e.nx+g.nx)*1.5,cz=e.a[1]-(e.nz+g.nz)*1.5,T=frame(cx,cz,e.F.tx,e.F.tz,e.nx,e.nz),r=2.7,ty=top+3.4,gy=Math.min(groundAt(cx,cz)??g0,g0)-.6
      box(M,T,-r,r,-r,r,gy,ty,{...S,e:ty},'fblr');box(M,T,-r-.12,r+.12,-r-.12,r+.12,ty-.25,ty,stone,'fblrtd');taper(M,T,0,0,gy,floor+1.2,r+.35,r+.35,r,r,S,false)
      if(!far){for(const [F2,u] of [[frame(cx+e.nx*r-e.F.tx*r,cz+e.nz*r-e.F.tz*r,e.F.tx,e.F.tz,e.nx,e.nz),0],[frame(cx-e.F.tx*r-e.nx*r,cz-e.F.tz*r-e.nz*r,e.nx,e.nz,-e.F.tx,-e.F.tz),0]])for(let j=0;j<=levels;j++){const y=floor+j*D.storey+1;M.face([at(F2,r-.35,.02,y),at(F2,r+.35,.02,y),at(F2,r+.35,.02,y+1.7),at(F2,r-.35,.02,y+1.7)],[0,0,.7,0,.7,1.7,0,1.7],sty(C.GLASS,trim,{seed:1,ua:1}),[F2.nx,0,F2.nz],7,17);box(M,F2,r-.5,r+.5,0,.06,y-.14,y,stone,'flrtd');box(M,F2,r-.5,r+.5,0,.06,y+1.7,y+1.9,stone,'flrtd')
          void u}
        for(const s of [-1,1])for(let i=-1;i<=1;i++){box(M,T,i*1.9-.5,i*1.9+.5,s*r-(s>0?.35:0),s*r+(s>0?0:.35),ty,ty+.85,S,'fblrt');box(M,T,s*r-(s>0?.35:0),s*r+(s>0?0:.35),i*1.9-.5,i*1.9+.5,ty,ty+.85,S,'fblrt')}}
    }
  }
  return {kind:tipo,lamps,panes:[],stacks:[],front,floor,top}
}

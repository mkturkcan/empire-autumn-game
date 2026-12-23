// Real routes: which house stands on a footprint. Each style of the region
// (Hudson Valley and Catskill village, Hudson Highlands suburb, Adirondacks)
// is one function that cuts the plan into volumes, sets the spec the walls
// are drawn by, and queues what goes on afterwards (gables, dormers, bays,
// turrets, chimneys, porches, decks). The parts themselves: real-dimora.js.
// Everything here is STYLED; only the outline, the place and the ground are
// surveyed.
import {L,C} from './real-casa.js'
import {vero,setKit,tetto,padiglione,mansarda,spiovente,abbaino,torre,bovindo,camino,loggia,lato,tratti,parte,muri,taper,shaft,plate,fin,tondo,stile as sty,SCHEMES,ROOFS,pick,wpick,lerp,TAU} from './real-dimora.js'

let K=null
import {limite,avanti,ritira} from './real-viali.js'
import {scivolo,dentro} from './real-fianchi.js'
import {TIPI,negozi,scegliNegozio,adatta} from './real-negozi.js'
import {posa} from './lastrico.js'
import {ingombra} from './ingombri.js'
import {civico} from './cartelli-ny.js'
const n1=x=>Math.floor(x+.01)
const OFF=[.78,.77,.73],PIETRA=[.72,.79,.88]

// ---- one building. o: {type,p,B,rect,A,seed,H,region,town,st,lod,levels,alpine}
export function dimora(k,ctx,f,o){
  K=k;setKit(k)
  const {B,H,region,st,lod}=o,far=lod>0
  let rects=k.rectangles(o.p,B)?.filter(r=>(r.a1-r.a0)*(r.b1-r.b0)>5)
  if(!rects?.length){const e=o.rect>.82?1:Math.max(.72,o.rect);rects=[{a0:-B.hu,a1:B.hu,b0:-B.hv*e,b1:B.hv*e}]}
  // hard by the road the walls stand back under the roof's outline
  const lim=limite(f);if(lim)rects=ritira(rects,B,f,o.type==='shed'||o.type==='barn'?.7:1.35)
  rects.sort((a,b)=>(b.a1-b.a0)*(b.b1-b.b0)-(a.a1-a.a0)*(a.b1-a.b0))
  // a shop is what stands at the street, not the store room behind it
  if(o.type==='shop'&&st&&rects.length>1){const g=r=>{const p=k.partFrame(B,r),x=st.x-p.x,z=st.z-p.z,l=Math.hypot(x,z)||1;return l-Math.abs(x*p.tx+z*p.tz)/l*p.hu-Math.abs(x*p.nx+z*p.nz)/l*p.hv},a=r=>(r.a1-r.a0)*(r.b1-r.b0),A0=a(rects[0]),i=rects.map((r,i)=>[a(r)>.3*A0&&Math.min(r.a1-r.a0,r.b1-r.b0)>4.5?g(r):1e9,i]).sort((p,q)=>p[0]-q[0])[0];if(i[1]&&i[0]<g(rects[0])-1.5)rects.unshift(...rects.splice(i[1],1))}
  const R0=k.partFrame(B,rects[0]),m0=rects[0]
  // the front: the side the street sees; long inns turn their long side to it
  const sx=st?st.x-R0.x:1,sz=st?st.z-R0.z:0,sl=Math.hypot(sx,sz)||1,asp=R0.hu/R0.hv
  const ax=[[B.c,B.s,(m0.b1-m0.b0)],[-B.c,-B.s,(m0.b1-m0.b0)],[-B.s,B.c,(m0.a1-m0.a0)],[B.s,-B.c,(m0.a1-m0.a0)]]
  const longBonus=o.type==='inn'||asp>1.9?.45:asp>1.45?.12:0
  let n=null,bd=-9;for(const [x,z,len] of ax){const d=(x*sx+z*sz)/sl+(len>R0.hu*2-.1?longBonus:0);if(d>bd){bd=d;n=[x,z]}}
  const t=[-n[1],n[0]],alongA=Math.abs(n[0]*B.c+n[1]*B.s)>.5
  const W=alongA?m0.b1-m0.b0:m0.a1-m0.a0,D=alongA?m0.a1-m0.a0:m0.b1-m0.b0
  const O=[R0.x+n[0]*D/2-t[0]*W/2,R0.z+n[1]*D/2-t[1]*W/2],HF=k.frame(O[0],O[1],t[0],t[1],n[0],n[1])
  const loc=(a,b)=>{const x=B.x+a*B.c-b*B.s-O[0],z=B.z+a*B.s+b*B.c-O[1];return [x*t[0]+z*t[1],-(x*n[0]+z*n[1])]}
  const rest=rects.slice(1).map(r=>{const p=loc(r.a0,r.b0),q=loc(r.a1,r.b1);return {x0:Math.min(p[0],q[0]),x1:Math.max(p[0],q[0]),z0:Math.min(p[1],q[1]),z1:Math.max(p[1],q[1])}})
  const g0=Math.min(f.g0,f.g1),g1=Math.max(f.g0,f.g1),raise=o.type==='shop'?.17+.2*H(18):o.type==='house'||o.type==='inn'?(lim&&lim<3.2?.2+.18*H(18):.55+.35*H(18)):.12 // a step or two where the street is at the door
  // the ground floor stands a few steps over the front yard; a house on a
  // slope digs its back in to the sills rather than rising on a tower of stone
  const gw=[.12,.5,.88].map(u=>k.groundAt(...(p=>[p[0],p[2]])(k.at(HF,W*u,.8,0)))).filter(v=>v!=null),gF=gw.length?gw.reduce((s,v)=>s+v,0)/gw.length:g0
  const floor=o.type==='house'||o.type==='inn'||o.type==='shop'?Math.min(g1+raise,Math.max(gF+raise,g1-.7,g0+raise)):Math.min(g1+raise,g0+1.6+raise)
  const gc=[[0,0],[W,0],[W,-D],[0,-D]].map(([x,z])=>{const p=k.at(HF,x,z,0);return k.groundAt(p[0],p[2])}).filter(v=>v!=null)
  // room in front before the walk or the street
  let room=st?(st.x-O[0])*n[0]+(st.z-O[1])*n[1]-(st.route?5.4:2.8):30
  if(lim)room=Math.min(st&&!st.route?room:99,avanti(HF,0,W,lim,9))
  const Q={M:ctx.M,X:ctx.X,far,lod,H,HF,W,D,rest,region,town:o.town,st,room,lim,seed:o.seed,base:Math.min(g0,...gw,...gc)-1.5,g0:Math.min(gF,g1),gmin:g0,g1,floor,f,A:o.A,type:o.type,ctxAll:ctx,
    blocks:[],after:[],stacks:[],lamps:[],panes:[],nid:1,sp:{win:{w:.82,h:1.5,sill:.75,pitch:2.5}},gut:H(26)<.75,winStyle:Math.floor(H(27)*3),levels:o.levels,ny:o.id}
  Q.gy=(p,d)=>K.groundAt(p[0],p[2])??d
  Q.m={id:0,x0:0,x1:W,z0:0,z1:D,floor,st:2,h:2.75,pitch:.7,ridge:W>=D?'x':'z',roof:'gable'}
  Q.kind=o.type==='barn'?'barn':o.type==='garage'?'garage':o.type==='shed'||o.type==='boathouse'?'shed':o.type==='shop'?scegliNegozio(Q,o,()=>scegli(Q,o)):scegli(Q,o)
  tinte(Q,o);scomponi(Q)
  ;(STILI[Q.kind]||STILI.farm)(Q)
  if(o.type==='shop'&&!TIPI.test(Q.kind))adatta(Q)
  const m=Q.m;for(const b of Q.blocks)if(b.big){b.h=m.h;b.st=m.st;b.top=(m.top??m.floor+m.st*m.h)-.22;b.pitch=Math.min(m.pitch,.95)}
  if(m.z1-m.z0>17&&/gabled|farm|greek|colonial|cape|dutch|gothic|ital|empire|camp/.test(Q.kind)&&m.roof==='gable'){m.top??=m.floor+m.st*m.h;fianchi(Q,{proj:.7})}
  if(m.top==null)m.top=m.floor+m.st*m.h
  Q.blocks.unshift(m)
  finish(Q)
  muri(Q,Q.blocks)
  for(const b of Q.blocks)coperto(Q,b)
  for(const fn of Q.after)fn()
  if(!far)servizi(Q)
  // what the yard needs: the plan's extent with the front as wall 0, the
  // porch or the stoop, the garage's apron, and what stands in the way
  let X0=1e9,X1=-1e9,Z1=-1e9;for(const b of Q.blocks){X0=Math.min(X0,b.x0);X1=Math.max(X1,b.x1);Z1=Math.max(Z1,b.z1)}
  const c=k.at(HF,(X0+X1)/2,-(m.z0+Z1)/2,0),R=Q.R={x:c[0],z:c[2],hu:(X1-X0)/2,hv:(Z1-m.z0)/2,tx:HF.tx,tz:HF.tz,nx:-HF.tz,nz:HF.tx,front:0,top:m.top,own:true,kind:Q.kind}
  const d=Q.door,dr=d&&{u0:d.h.u0+m.x0-X0,u1:d.h.u1+m.x0-X0},P=Q.porchAt,fr=k.partWalls(R)[0]
  if(dr&&d.w.side==='f'){if(P)R.porch={F:fr.F,u0:P.x0-X0,u1:P.x1-X0,dep:P.dep,floor:m.floor-.04,c:(dr.u0+dr.u1)/2,ground:g0,door:dr};else R.stoop={F:fr.F,c:(dr.u0+dr.u1)/2,floor:m.floor-.04,ground:g0,ld:1.2,door:dr}}
  if(Q.garage){const b=Q.garage,p=k.at(HF,(b.x0+b.x1)/2,-b.z0+.9,0);R.garage=[p[0],p[2]]}
  // where a shop's board hangs, and its windows, for signBoard in real-buildings.js
  if(Q.insegna)R.insegna={...Q.insegna,c:Q.insegna.x-X0,bg:Q.accent};R.tenda=Q.tenda;R.shopHoles=Q.luci?.map(([a,b,y])=>({u0:a-X0,u1:b-X0,v0:y+.58,depth:.15,tubi:1}))
  R.inside=(x,z,pad=.2)=>{const p=k.at(HF,0,0,0),dx=x-p[0],dz=z-p[2],u=dx*HF.tx+dz*HF.tz,v=-(dx*HF.nx+dz*HF.nz);return Q.blocks.some(b=>u>b.x0-pad&&u<b.x1+pad&&v>b.z0-pad&&v<b.z1+pad)||!!P&&u>P.x0-pad&&u<P.x1+pad&&v>P.z-P.dep-pad&&v<P.z}
  return Q
}
// A roof spans ten metres or so, not twenty. A deep plan with its ridge along
// the street is a main block with a wing behind it; a gable wider than twelve
// metres is an upright with a wing beside it. Each style picks its own ridge,
// so it is tried once on a blank plan to see which case this is.
function scomponi(Q){
  if(Math.max(Q.W,Q.D)<11.5||TIPI.test(Q.kind)||/barn|shed|garage|aframe|inn|lodge|saltbox|mobile|ranch|raised/.test(Q.kind))return
  const t={...Q,m:{...Q.m},blocks:[],after:[],stacks:[],lamps:[],panes:[],sp:{...Q.sp}};(STILI[Q.kind]||STILI.farm)(t)
  const a=t.m,m=Q.m,{H}=Q,w=m.x1-m.x0;let b=null
  if(a.roof==='gable'&&a.ridge==='x'&&a.z1-a.z0>11){
    const s=w>11?.5+.18*H(120):.86,l=w>11?(H(121)<.5?.03:.97-s):.07;b=ell(Q,m.z1-a.z0-(8.4+1.4*H(122)),{a:l,b:l+s,roof:'gable'});if(b)b.ridge='z'
  }else if(a.roof==='gable'&&a.ridge==='z'&&a.x1-a.x0>11.8){
    const k=a.x1-a.x0-(8.2+1.3*H(122));if(k>2.8)b=wing(Q,k,{in0:1.6+1.6*H(123),in1:Math.max(.6,(m.z1-m.z0)*.3-2),ridge:'x'})
    if(b&&k<4.6){b.st=1;b.top=b.floor+2.75;Q.solo=1;return}
  }
  if(b){b.big=1;Q.solo=1}
}
// material styles once the scheme is known
function finish(Q){
  // the paint card, weathered: here, once the style has had its say
  Q.sc=Q.sc.map(c=>vero(c));if(Q.wall.paint)Q.wall.col=vero(Q.wall.col);if(Q.roof.paint)Q.roof.col=vero(Q.roof.col,.5);if(Q.shutter)Q.shutter=vero(Q.shutter)
  for(const b of Q.blocks)for(const d of b.doors||[])if(d.col)d.col=vero(d.col)
  const {H,sc,far}=Q,m=Q.m,e=m.top,g=Q.g0
  Q.accent=sc[2]
  Q.W=sty(Q.wall.code,Q.wall.col,{paint:Q.wall.paint,g,e,seed:H(22)*255})
  Q.T=sty(C.TRIM,sc[1],{seed:Math.min(245,H(22)*255)}) // (painted when its walls were: usura in real-casa.js)
  // a foundation that stands a metre and more out of the slope is seen from the road: rubble stone, or block in a darker grey, never a smooth pale box
  const alto=Q.floor-Q.gmin>1.1&&/house|inn/.test(Q.type)&&Q.kind!=='mobile';if(alto&&!Q.found[1]&&Q.found[0]===L.CONCRETE)Q.found=[H(31)<.72?L.FIELD:L.BLOCK]
  const poured=!Q.found[1]&&(Q.found[0]===L.CONCRETE||Q.found[0]===L.BLOCK)
  Q.B=sty(Q.found[0],Q.found[1]||(Q.found[0]===L.FIELD?PIETRA:poured?pick([[.46,.45,.42],[.38,.37,.35],[.55,.54,.5],[.3,.3,.29]],H(30)).map(c=>alto?c*.76:c):[1,1,1]),{g,e:Q.floor,seed:H(28)*255,k:Q.found[2],paint:poured?1:0})
  Q.R_=sty(Q.roof.code,Q.roof.col,{paint:Q.roof.paint?1:0,seed:H(23)*255})
  Q.G_=sty(C.TRIM,H(29)<.65?sc[1]:[.22,.17,.13])
  if(Q.gableCol)Q.Gw=sty(Q.gableCol.code??C.FISH,Q.gableCol.col,{paint:Q.gableCol.paint??0,g,e:e+4,seed:H(21)*255})
  if(Q.porchRoof)Q.Rp=sty(Q.porchRoof.code,Q.porchRoof.col,{paint:Q.porchRoof.paint?1:0,seed:9})
  Q.logS=sty(C.LOGWALL,Q.logCol||[.2,.13,.075],{seed:200})
  Q.sash??=H(24)<.68?OFF:H(24)<.8?[.05,.05,.05]:sc[1]
  Q.torniti=Q.kind==='queen'||Q.kind==='ital'&&Q.H(231)<.6 // (turned balusters: only the richest porches)
  Q.ctx={far,lod:Q.lod,trim:sc[1],sash:Q.sash,door:sc[3],X:Q.X,seed:Q.seed,wall:Q.W,roof:Q.R_,gutter:Q.G_.col,base:Q.base}
  Q.st_=1
}
function tinte(Q,o){
  const {H,region,kind,ny}=Q
  const vic=/queen|ital|gothic|empire|gabled/.test(kind)||TIPI.test(kind),camp=/camp|log|lodge|aframe/.test(kind),mod=/ranch|colonial|cape|raised|mobile|dutch/.test(kind)
  let list=vic?SCHEMES.victorian:camp?SCHEMES.camp:mod?SCHEMES.modern:SCHEMES.plain
  if(vic&&H(1)<(TIPI.test(kind)&&ny==='ny23a'&&Q.town?.1:.4))list=SCHEMES.plain
  const sc=Q.sc=tinta(Q,list)
  if(o.alpine){Q.sc=[[.2,.115,.06],[.8,.78,.72],[.2,.115,.06],[.05,.13,.075]]}
  Q.wall={code:L.CLAP,col:Q.sc[0],paint:1}
  const r=H(3)
  if(camp)Q.wall.code=r<.45?L.LUMBER:r<.7?L.BOARD:L.CLAP
  else if(!mod&&r<.07)Q.wall={code:L.SHAKE,col:[.95,.9,.86],paint:0}
  else if(r<.13)Q.wall.code=L.SHIP
  else if(!vic&&region!=='suburb'&&r>.965)Q.wall={code:L.INSUL,col:[1,1,1],paint:0}
  // masonry houses are an exception here, more common in the Highlands
  if(!camp&&kind!=='mobile'&&H(4)<(region==='suburb'?.13:.05)){const w=H(5)<.25;Q.wall={code:w?L.PBRICK:L.BRICK,col:w?[.7,.68,.62]:[1,.93,.88],paint:w?1:0};Q.brick=true}
  if(TIPI.test(kind)&&H(16)>.12)Q.shutter=null // (over a shop the windows stand too close for shutters)
  if(kind==='blocco'){const w=H(5)<.22;Q.wall={code:w?L.PBRICK:L.BRICK,col:w?pick([[.7,.68,.62],[.52,.5,.46],[.62,.55,.4]],H(17)):[1,.92,.88],paint:w?1:0};Q.brick=true}
  if(/stone/.test(Q.f.mat||''))Q.wall={code:ny==='ny23a'?L.BLUESTONE:L.FIELD,col:[1,1,1],paint:0},Q.brick=true
  if(/brick/.test(Q.f.mat||''))Q.wall={code:L.BRICK,col:[1,.93,.88],paint:0},Q.brick=true
  // sun and weather: every house a little off its paint card
  if(Q.wall.paint){const v=.93+.14*H(6);Q.wall.col=Q.wall.col.map((c,i)=>c*v*(1+(H(7+i)-.5)*.05))}
  const old=!mod
  Q.found=pick(region==='adirondack'?[[L.FIELD],[L.MOSSY,[1.3,1.25,1.2]],[L.CONCRETE],[L.BLOCK]]:ny==='ny23a'?[[L.BLUESTONE],[L.BLUESTONE],[L.FIELD],[L.CONCRETE],[L.BLOCK]]:old?[[L.FIELD],[L.BRICK,[.95,.85,.8]],[L.CONCRETE],[L.BLUESTONE]]:[[L.CONCRETE],[L.BLOCK],[L.CONCRETE]],H(11))
  const metal=H(12)<(camp?.62:region==='adirondack'?.4:region==='suburb'?.05:.22)
  Q.roof=metal?{code:L.METAL,col:wpick(ROOFS.metal,H(13)),paint:1}:H(12)>.975?{code:L.SHAKE,col:[1,1,1]}:{code:L.SLATE,col:wpick(ROOFS.shingle,H(13)),paint:1}
  Q.metal=metal
  if(!camp&&!metal&&H(14)<.3)Q.porchRoof={code:L.METAL,col:vero(wpick(ROOFS.metal,H(15)),.5),paint:1}
  if(!camp&&!Q.brick&&kind!=='mobile'&&H(16)<(mod?.55:.38))Q.shutter=Q.sc[3]
  Q.dish=true
}

// Two neighbours never bought the same tin of paint, but white stands next to
// white. The far shell asks again and gets the same answer.
const dipinte=[]
function tinta(Q,list){
  const f=Q.f;if(f.sc)return f.sc.slice()
  const x=Q.HF.ox,z=Q.HF.oz,qui=dipinte.filter(q=>Math.hypot(q.x-x,q.z-z)<46).map(q=>q.c);let c=null
  for(let k=0;k<8;k++){c=wpick(list,K.hash(Q.seed,2+k*41));if(!qui.includes(c[0])||c[0][2]>.65&&K.hash(Q.seed,3+k*41)<.5)break}
  dipinte.push({x,z,c:c[0]});f.sc=c;return c.slice()
}
// ---- which style
function scegli(Q,o){
  const {W,D,A,H,region,town}=Q,l=Math.max(W,D),s=Math.min(W,D),asp=l/s,wide=W>=D*.95,c=[],add=(w,n)=>{if(w>0)c.push([w,n])}
  if(o.alpine)return 'camp'
  if(Q.levels===1&&A<150)return region==='adirondack'?'camp':'ranch'
  if(o.type==='inn'||A>430)return region==='adirondack'?'lodge':'inn'
  if(s<5.6&&asp>2.1&&A<110)return region==='suburb'&&H(8)<.6?'ranch':H(8)<.7?'mobile':'camp'
  if(region==='adirondack'){
    add(A<150?3:1.2,'camp');add(A<150&&asp<2?2.2:0,'log');add(A<130&&W<11&&W>6?.9:0,'aframe');add(A>=75&&A<260?2:0,'farm')
    add(wide?1.1:0,'cape');add(W>12&&asp>1.5?1.2:0,'ranch');add(A>190?4:0,'lodge');add(A>80&&A<200&&asp<1.35?.7:0,'foursquare')
    add(A>70&&A<170?.8:0,'bungalow');add(A>80&&!wide?1.6:.3,'gabled');add(A>100&&wide?.7:0,'gothic')
  }else if(region==='suburb'){
    add(A<130?2:.6,'cape');add(A>110?3.2:.6,'colonial');add(A>75&&A<200&&asp<1.4?2:0,'foursquare');add(A>130?2.2:.3,'queen');add(W>12&&asp>1.55?1.8:0,'ranch')
    add(A>95&&A<200&&wide?1.2:0,'raised');add(A>95?1.5:0,'tudor');add(A>90&&wide?1.1:0,'dutch');add(A>110?1:0,'ital');add(A>90&&A<220?.8:0,'empire')
    add(A>65&&A<170?1.4:0,'bungalow');add(!wide?2.6:.7,'gabled');add(A>90&&wide?.7:0,'gothic');add(A>80?.9:0,'farm')
  }else{
    add(!wide?3.2:.8,'gabled');add(A>80?2.8:1,'farm');add(A>100?1.9:.3,'greek');add(A>85&&wide?1.7:.2,'gothic');add(A>120?1.5:0,'ital');add(A>140?2:.2,'queen')
    add(A>80&&A<200&&asp<1.4?1.4:0,'foursquare');add(A<120&&wide?1.6:.3,'cape');add(A>65&&A<170?1:0,'bungalow');add(W>13&&asp>1.6?1.1:0,'ranch');add(A>80&&wide?.7:0,'saltbox')
    add(A>90&&wide?.8:0,'dutch');add(A>100&&A<240?.7:0,'empire');add(town?0:A<110?1:0,'camp');add(A>120?.8:0,'colonial')
  }
  return wpick(c,H(19))
}

// ---- cutting the plan
// the front porch strip: inside the footprint when the plan is deep enough,
// else out into the front yard; null when there is no room
function strip(Q,dep,least=5.4){
  const m=Q.m
  if(m.z1-m.z0-dep>least){m.z0+=dep;return dep}
  if(Q.room>dep+(Q.lim?1.25:.6))return dep
  return null
}
// a lower volume taken off the back
function ell(Q,dep,o={}){
  const m=Q.m,W=m.x1-m.x0;if(Q.solo||m.z1-m.z0-dep<5)return null
  const b={id:Q.nid++,x0:m.x0+(o.a??0)*W,x1:m.x0+(o.b??1)*W,z1:m.z1,z0:m.z1-dep,floor:m.floor-(o.drop??0),h:m.h,st:o.st??1,roof:o.roof||'lean',hs:'f',pitch:o.pitch??.32,wing:true,back:true}
  b.top=b.floor+(o.top??b.st*b.h+.05);m.z1-=dep;Q.blocks.push(b);return b
}
// a lower volume taken off one side (the plan's own wing when it has one)
function wing(Q,w,o={}){
  const m=Q.m,right=o.right??Q.H(33)<.5;if(Q.solo||m.x1-m.x0-w<5.6)return null
  // its own roof runs across, so its depth is the span: never more than nine metres
  const in0=o.in0??.9,in1=Math.max(o.in1??.6,o.ridge==='z'||o.roof&&o.roof!=='gable'?0:m.z1-m.z0-in0-(7.4+1.6*Q.H(124))),b={id:Q.nid++,z0:m.z0+in0,z1:m.z1-in1,floor:m.floor-(o.drop??0),h:m.h,st:o.st??1,roof:o.roof||'gable',ridge:o.ridge||'x',pitch:o.pitch??m.pitch,wing:true}
  if(right){b.x1=m.x1;b.x0=m.x1-w;m.x1-=w}else{b.x0=m.x0;b.x1=m.x0+w;m.x0+=w}
  b.right=right;b.top=b.floor+(o.top??b.st*b.h+.05);Q.blocks.push(b);return b
}
// the footprint's own other rectangles
function ali(Q,o={}){
  const m=Q.m,am=(m.x1-m.x0)*(m.z1-m.z0)
  for(const r of Q.rest){
    const w=r.x1-r.x0,d=r.z1-r.z0,big=w*d>.42*am,front=r.z0<m.z0-.7,b={...r,id:Q.nid++,floor:m.floor,h:m.h,roof:'gable',wing:true}
    b.st=big?m.st:Math.max(1,Math.min(n1(m.st),n1(m.st)-(w*d<.42*am?1:0)))
    b.top=b.st===m.st?m.top??m.floor+m.st*m.h:b.floor+b.st*b.h+.05
    b.ridge=front&&w<d*1.8&&w<9.5?'z':w>=d?'x':'z';b.pitch=m.pitch
    // no wing's ridge over the main one
    const half=(b.ridge==='x'?d:w)/2,mh=(m.ridge==='x'?m.z1-m.z0:m.x1-m.x0)/2,lim=(m.top??m.floor+m.st*m.h)+mh*m.pitch-.15
    if(b.top+half*b.pitch>lim)b.pitch=Math.max(.25,(lim-b.top)/half)
    if(w<2.6||d<2.6){b.roof='lean';b.st=1;b.top=b.floor+2.5;b.pitch=.25;b.hs=r.x1<=m.x0+.4?'r':r.x0>=m.x1-.4?'l':r.z0>=m.z1-.4?'f':'b';b.wing=true}
    b.front=front
    o.each?.(b,front,big)
    Q.blocks.push(b)
  }
}
// roofs of all blocks
function coperto(Q,b){
  if(b.roof==='none')return
  const R=parte(Q,b.rb?{ridge:b.ridge,...b.rb}:b),o={/* (without its ridge the roof of a temple front lay across) */...(Q.sp.roofO||{}),...(b.ro||{})};b.R=R
  if(b.roof==='gable'){
    if(b.wing&&o.attic&&(b.ridge==='x'?b.z1-b.z0:b.x1-b.x0)<4.4)o.attic=null
    if(b.wing)o.returns=0
    b.yr=tetto(Q,R,b.top,b.pitch,o)}
  else if(b.roof==='hip')b.yr=padiglione(Q,R,b.top,b.pitch,{eave:o.heave??o.eave,brackets:b.ro?.brackets??Q.sp.brackets,flat:b.flat})
  else if(b.roof==='gambrel')b.yr=mansarda(Q,R,b.top,b.ro||{})
  else if(b.roof==='lean'){
    // it leans on something: no higher than the wall behind it, else it needs one of its own
    const hs=b.hs||'f',d=hs==='f'||hs==='b'?b.z1-b.z0:b.x1-b.x0;let t=-1e9
    for(const q of Q.blocks)if(q!==b&&(hs==='f'?Math.abs(q.z1-b.z0)<.4||q.z0<b.z0&&q.z1>b.z0:hs==='b'?q.z0<b.z1+.4&&q.z1>b.z1:hs==='l'?q.x1>b.x0-.4&&q.x0<b.x0:q.x0<b.x1+.4&&q.x1>b.x1)&&(hs==='f'||hs==='b'?Math.min(q.x1,b.x1)-Math.max(q.x0,b.x0)>.6*(b.x1-b.x0):Math.min(q.z1,b.z1)-Math.max(q.z0,b.z0)>.6*(b.z1-b.z0)))t=Math.max(t,q.top)
    let su=b.top+d*b.pitch>t;if(su&&t-b.top>.09*d){b.pitch=(t-b.top)/d;su=false}
    b.yr=spiovente(Q,b,hs,b.top,b.pitch,{lap:b.lap,...o,...(b.ro||{}),...(su?{high:1}:{})})}
  else if(b.roof==='flat'){
    const P=(x,z)=>{const p=K.at(Q.HF,x,-z,0);return [p[0],p[2]]},ring=[P(b.x0,b.z0),P(b.x1,b.z0),P(b.x1,b.z1),P(b.x0,b.z1)];let a=0;for(let i=0;i<4;i++){const q=ring[i],r=ring[(i+1)%4];a+=q[0]*r[1]-r[0]*q[1]}if(a<0)ring.reverse()
    K.flatRoof(Q.M,ring,b.top,{...Q.ctx,far:Q.far},{parapet:b.para??.14,coping:Q.sc[1],senza:b.fronte?[Q.HF.nx,Q.HF.nz]:null});b.yr=b.top+.2
  }
}
const yMain=(Q,m,x,z)=>{// main roof height over a plan point (gable)
  const c=m.ridge==='x'?Math.abs(z-(m.z0+m.z1)/2):Math.abs(x-(m.x0+m.x1)/2),h=(m.ridge==='x'?m.z1-m.z0:m.x1-m.x0)/2
  return m.top+(h-c)*m.pitch}
// a gable rising from the front wall, flush with it: only roof and gable
// wall; the main eave stops on either side. Valleys gather leaves.
function frontespizio(Q,xc,w,o={}){
  const m=Q.m;if(m.ridge!=='x')return
  const zc=(m.z0+m.z1)/2,h=(m.z1-m.z0)/2;let p=o.pitch??1.05
  if(w/2*p>h*m.pitch-.12)p=(h*m.pitch-.12)/(w/2)
  const R=parte(Q,m),u0=(xc-w/2)-(m.x0+m.x1)/2,g=m.ro??={};g.gaps??={}
  ;(g.gaps[R.sf]??=[]).push([u0,u0+w])
  Q.after.push(()=>{
    const b={x0:xc-w/2,x1:xc+w/2,z0:m.z0,z1:m.z0+Math.min(h,w/2*p/m.pitch+.25),ridge:'z'}
    tetto(Q,parte(Q,b),m.top,p,{...(Q.sp.roofO||{}),eave:o.eave??.3,rake:o.rake??.34,noend:[1],norake:[1],gut:false,attic:o.attic===undefined?{w:.8,h:1.25,n:1}:o.attic,barge:o.barge,truss:o.truss,returns:o.returns,vent:false})
    if(!Q.far)foglie(Q,m,xc,w,p)
  })
}
// drifts of leaves lying in the valleys of a cross gable
function foglie(Q,m,xc,w,p,z0=m.z0){
  if(Q.H(70)<.25)return
  const S=sty(C.LEAF,pick([[.3,.17,.05],[.24,.13,.045],[.36,.22,.05]],Q.H(71)),{seed:71}),z1=z0+w/2*p/m.pitch
  for(const e of [-1,1]){const x0=xc+e*w/2,q=(x,z,dy)=>K.at(Q.HF,x,-z,dy),t0=.03,t1=.8,L_=t=>[lerp(x0,xc,t),lerp(z0,z1,t)],y=t=>m.top+w/2*p*t+.05
    const [ax_,az]=L_(t0),[bx,bz]=L_(t1),k=.16+.12*Q.H(72)
    Q.M.face([q(ax_+e*k*1.4,az,y(t0)),q(bx+e*k*.5,bz,y(t1)),q(bx,bz,y(t1)),q(ax_,az,y(t0))],[0,0,2,0,2,.3,0,.3],S,[0,1,0])
    Q.M.face([q(ax_-e*k*.6,az,y(t0)+k*.6*p),q(bx-e*k*.2,bz,y(t1)+k*.2*p),q(bx,bz,y(t1)),q(ax_,az,y(t0))],[0,0,2,0,2,.3,0,.3],S,[0,1,0])}
}
// a pavilion standing out from the front with its own gable to the street
function avancorpo(Q,xc,w,proj,o={}){
  const m=Q.m,zc=(m.z0+m.z1)/2,h=(m.ridge==='x'?(m.z1-m.z0):(m.x1-m.x0))/2;let p=o.pitch??m.pitch*1.15
  const top=o.top??m.top
  if(top+w/2*p>m.top+h*m.pitch-.12)p=Math.max(.3,(m.top+h*m.pitch-.12-top)/(w/2))
  const b={id:Q.nid++,x0:xc-w/2,x1:xc+w/2,z0:m.z0-proj,z1:zc,floor:m.floor,h:m.h,st:o.st??m.st,top,ridge:'z',roof:'gable',pitch:p,doors:o.doors,win:o.win,keep:o.keep,band:o.band,ro:{noend:[1],norake:[1],attic:o.attic===undefined?{w:.85,h:1.2,n:o.pair?2:1}:o.attic,barge:o.barge,returns:o.returns,truss:o.truss,gable:o.gable,...(o.ro||{})}}
  Q.blocks.push(b)
  if(m.ridge==='x')Q.after.push(()=>{if(!Q.far)foglie(Q,m,xc,w,p)})
  return b
}
// the same out of the long side of a house that turns its gable to the street
function risalto(Q,zc,w,right,proj,o={}){
  const m=Q.m,h=(m.x1-m.x0)/2,xc=(m.x0+m.x1)/2;let p=o.pitch??m.pitch*1.15
  if(w/2*p>h*m.pitch-.12)p=Math.max(.3,(h*m.pitch-.12)/(w/2))
  if(Q.rest.some(r=>r.z0<zc+w/2+.5&&r.z1>zc-w/2-.5&&(right?r.x1>m.x1-.5:r.x0<m.x0+.5)))return null
  if(m.keep?.some(k=>k.side===(right?'r':'l')&&k.a<zc+w/2+.4&&k.b>zc-w/2-.4))return null
  const e=right?-1:1,b={id:Q.nid++,x0:right?xc:m.x0-proj,x1:right?m.x1+proj:xc,z0:zc-w/2,z1:zc+w/2,floor:m.floor,h:m.h,st:m.st,top:m.top,ridge:'x',roof:'gable',pitch:p,win:o.win,band:m.band,wains:m.wains,B:m.B,wing:true,ro:{noend:[e],norake:[e],attic:{w:.8,h:1.2,n:w>4.6?2:1},...o.ro}}
  Q.blocks.push(b);return b
}
// a long roof seen from the side is broken every dozen metres or so: gabled
// bays standing out of the wall, and dormers between them
function fianchi(Q,o={}){
  const m=Q.m,L_=m.z1-m.z0;if(m.ridge!=='z'||L_<16||m.x1-m.x0<5.5)return
  const n=Math.max(1,Math.round(L_/15)),w=Math.min(5.2,L_*.3),at=[]
  for(let i=0;i<n;i++){const z=lerp(m.z0,m.z1,n===1?.56:(i+.5)/n);at.push(z);for(const r of [false,true])risalto(Q,z,w,r,o.proj??.9,o)}
  const free=[],zc=(m.z0+m.z1)/2;for(let z=m.z0+2.2;z<m.z1-2;z+=3.1)if(at.every(a=>Math.abs(a-z)>w/2+1.2))free.push(z-zc)
  if(free.length&&m.pitch>.5)for(const back of [0,1])abbaini(Q,m,free.length,1.5,o.dorm||'gable',{at:free,back,set:.75})
}
const uOf=(m,x)=>x-(m.x0+m.x1)/2
// dormers in a row on the street slope of a side-gabled main
function abbaini(Q,b,n,w,kind,o={}){
  Q.after.push(()=>{const R=b.R,a=b.rb?{ridge:b.ridge,...b.rb}:b,s=(o.back?-1:1)*R.sf,W=a.ridge==='z'?a.z1-a.z0:a.x1-a.x0
    for(let i=0;i<n;i++)abbaino(Q,R,b.top,b.pitch,s,(o.at?.[i]??(-W/2+W*(i+.5)/n)),w,kind,o)})
}
// a chimney at a plan point (inside), or outside a side wall
function fumaiolo(Q,x,z,o={}){
  const m=o.b||Q.m;Q.after.push(()=>{
    const c=K.at(Q.HF,x,-z,0),F=K.frame(c[0],c[2],Q.HF.tx,Q.HF.tz,Q.HF.nx,Q.HF.nz),yr=o.y??(o.dy!=null?m.top+o.dy:yMain(Q,m,x,z)),top=Math.max((m.yr??yr)+.55+.5*Q.H(54),yr+.9)
    let falda=null;if(o.y==null&&o.dy==null&&m.roof==='gable'){const h=o.b_??.48,y=(i,j)=>yMain(Q,m,x+i*h,z+j*h),y0=y(0,0);for(const [k,p,q] of [['n',y(0,1),y(0,-1)],['t',y(-1,0),y(1,0)]])if(Math.abs(p-y0)>.1&&Math.abs(p-y0+q-y0)<.01)falda=[k,(p-q)/(2*h)]}
    camino(Q,F,yr-1.2,yr,top,{mat:o.mat,a:o.a,b:o.b_,cap:o.cap,col:o.col,falda})})
}
function camineFuori(Q,side,at,o={}){
  const m=o.b||Q.m;(m.keep??=[]).push({side,a:at-1,b:at+1})
  Q.after.push(()=>{const w=lato(Q,m,side),u=(at-w.c0)*w.dir,p=K.at(w.F,u,.42,0),F=K.frame(p[0],p[2],w.F.tx,w.F.tz,w.F.nx,w.F.nz)
    const yr=side==='l'||side==='r'?(m.ridge==='x'?m.yr:m.top):m.ridge==='x'?m.top:m.yr
    camino(Q,F,Q.base,0,yr+(m.roof==='gable'&&(side==='l'||side==='r')===(m.ridge==='x')?.75:1.6)+.4*Q.H(55),{out:1,shoulder:Math.min(m.top-.2,m.floor+(m.st>1.4?m.h+.9:1.9)),mat:o.mat,a:o.a??.36,b:o.b_??.42,wide:o.wide,cap:o.cap,col:o.col})})
}
const STONE=Q=>Q.ny==='ny23a'?L.BLUESTONE:L.FIELD
const bays=W=>Math.max(2,Math.round(W/2.5))

// ---- porches in the house's own words
// full front (or a stretch of it), with the door's steps
function portico(Q,o){
  const m=o.on||Q.m,dep=o.dep,z=m.z0,x0=o.x0??m.x0,x1=o.x1??m.x1,dx=o.door??Q.dx
  const segs=[{a:[x0,z],b:[x1,z],n:[0,-1]}],steps=o.steps??[{seg:0,at:Math.max(.95,Math.min(x1-x0-.95,dx-x0+(o.shift||0))),w:o.sw??1.5,room:Q.room-(m.z0===0?dep:0)+(Q.lim?0:.4)}]
  if(o.wrapR)segs.push({a:[x1,z],b:[x1,z+o.wrapR],n:[1,0]})
  if(o.wrapL){segs.unshift({a:[x0,z+o.wrapL],b:[x0,z],n:[-1,0]});for(const s of steps)s.seg++}
  Q.after.push(()=>loggia(Q,segs,{base:Q.base,ground:Q.g0,floor:m.floor-(o.sink??.04),skirt:Q.found[0]===L.BLUESTONE||Q.found[0]===L.FIELD?(Q.H(73)<.35?'stone':'lattice'):'lattice',...o,steps,dep}))
  if(!o.noroof)(Q.falde??=[]).push({segs,dep,r:o.rise??.62,y:m.floor-(o.sink??.04)+(o.h??2.55)+.2+(o.rise??.62)})
  Q.porchAt={m,x0,x1,z,dep,up:o.up,h:o.h??2.55}
  return segs
}
// a small landing at a side or back door, wooden or masonry, with a hood
function pianerottolo(Q,b,side,at,o={}){
  Q.after.push(()=>{const w=lato(Q,b,side),c=(at-w.c0)*w.dir,{M,X,T}=Q,F=w.F,fl=b.floor-.04,wood=o.wood??Q.H(74)<.6,ld=1.15,lw=1.5,g=Q.gy(K.at(F,c,1.2,0),Q.g0)
    if(fl-g<.12){void 0}else if(!Q.far){
      const S=wood?K.tavolato(Q.H(75)*.66,{seed:5}):sty(L.CONCRETE,[1,1,1])
      if(wood){K.box(M,F,c-lw/2,c+lw/2,0,ld,fl-.18,fl,S,'flrtd');for(const e of [-1,1])K.box(M,F,c+e*(lw/2-.08)-.05,c+e*(lw/2-.08)+.05,ld-.12,ld-.02,g-.2,fl+(fl-g>.5?.95:0),S,'fblrt')}
      else K.box(M,F,c-lw/2,c+lw/2,0,ld,g-.4,fl,S,'flrt')
      K.steps(M,F,c,1.15,ld,fl,g,S,fl-g>.5?(wood?S:sty(C.DARK,[.05,.05,.05])):null,{X,room:o.room??(Q.lim?avanti(F,c-.8,c+.8,Q.lim,5):9),wlen:w.len,lw})
    }
    if(o.hood&&!Q.far)pensilina(Q,F,c,fl+2.42,o.hood)
  })
}
// a hood over a door: a gablet or a shed on brackets
function pensilina(Q,F,c,y,kind,w=1.7,d=.95){
  const {M,X,T}=Q,RS={...(Q.Rp||Q.R_),g:-1e4,e:1e4},A=(u,o,h)=>K.at(F,u,o,h)
  if(kind==='gable'){
    const r=w*.36
    for(const e of [-1,1]){M.face([A(c+e*(w/2+.12),0,y-.06),A(c+e*(w/2+.12),d+.12,y-.06),A(c,d+.12,y+r),A(c,0,y+r)],[0,0,d,0,d,1,0,1],RS,[F.tx*e,1,F.tz*e])
      M.face([A(c+e*(w/2+.12),d+.12,y-.18),A(c,d+.12,y+r-.12),A(c,d+.12,y+r),A(c+e*(w/2+.12),d+.12,y-.06)],[0,0,1,0,1,1,0,1],T,[F.nx,0,F.nz])
      K.box(M,F,c+e*w/2-.06,c+e*w/2+.06,0,d,y-.16,y-.02,T,'flrd');fin(M,F,c+e*(w/2-.04),[[0,y-.12],[d*.8,y-.12],[.06,y-.85],[0,y-.85]],T,.045)}
    M.face([A(c-w/2,d,y-.02),A(c+w/2,d,y-.02),A(c,d,y+r-.1)],[0,0,w,0,w/2,r],T,[F.nx,0,F.nz])
    if(X)M.face([A(c-w/2-.12,0,y-.12),A(c+w/2+.12,0,y-.12),A(c+w/2+.12,d+.12,y-.12),A(c-w/2-.12,d+.12,y-.12)],[0,0,w,0,w,d,0,d],T,[0,-1,0]) // boarded from below
  }else{
    if(X)M.face([A(c-w/2-.1,d+.1,y-.07),A(c+w/2+.1,d+.1,y-.07),A(c+w/2+.1,0,y+.4),A(c-w/2-.1,0,y+.4)],[0,0,w,0,w,1.1,0,1.1],T,[-F.nx*.5,-1,-F.nz*.5])
    M.face([A(c-w/2-.1,d+.1,y-.05),A(c+w/2+.1,d+.1,y-.05),A(c+w/2+.1,0,y+.42),A(c-w/2-.1,0,y+.42)],[0,0,w,0,w,1.1,0,1.1],RS,[F.nx*.5,1,F.nz*.5]);K.box(M,F,c-w/2-.1,c+w/2+.1,d+.05,d+.1,y-.17,y-.05,T,'fbd')
    for(const e of [-1,1]){M.face([A(c+e*(w/2+.08),0,y-.1),A(c+e*(w/2+.08),d+.08,y-.12),A(c+e*(w/2+.08),d+.08,y-.05),A(c+e*(w/2+.08),0,y+.4)],[0,0,1,0,1,1,0,1],T,[F.tx*e,0,F.tz*e]);fin(M,F,c+e*(w/2-.06),[[0,y-.05],[d*.85,y-.08],[.06,y-.8],[0,y-.8]],T,.04)}
  }
  void X
}
// classical door case: pilasters, entablature, a pediment on some
// (under a low eave a plain board is all there is room for)
function mostra(Q,b,at,o={}){
  Q.after.push(()=>{if(Q.far)return
    const w=lato(Q,b,'f'),c=(at-w.c0)*w.dir,{M,T}=Q,F=w.F,y=b.floor,hw=(o.w??1.5)/2,alto=b.top-y,basso=alto<3.1,h=basso?Math.min(2.22,alto-.42):o.h??2.35
    for(const e of [-1,1]){K.box(M,F,c+e*hw-.1,c+e*hw+.1,0,.09,y,y+h,T,'flr');K.box(M,F,c+e*hw-.13,c+e*hw+.13,0,.12,y+h-.12,y+h,T,'flrtd')}
    if(basso){K.box(M,F,c-hw-.16,c+hw+.16,0,.1,y+h,y+h+.18,T,'flrtd');return}
    K.box(M,F,c-hw-.16,c+hw+.16,0,.13,y+h,y+h+.28,T,'flrd');K.box(M,F,c-hw-.24,c+hw+.24,0,.22,y+h+.28,y+h+.36,T,'flrtd')
    if(o.ped){const r=.5;M.face([K.at(F,c-hw-.24,.12,y+h+.36),K.at(F,c+hw+.24,.12,y+h+.36),K.at(F,c,.12,y+h+.36+r)],[0,0,1,0,.5,.5],T,[F.nx,0,F.nz]);for(const e of [-1,1])K.beam(M,K.at(F,c+e*(hw+.26),.12,y+h+.38),K.at(F,c,.12,y+h+.4+r),.22,T,.07)}
  })
}
// four columns and a pediment (or a balcony) over the door
function tempietto(Q,b,at,o={}){
  const w_=o.w??2.6,d=o.d??1.5
  if(Q.room<d+1.2){mostra(Q,b,at,{ped:1});Q.after.push(()=>gradini(Q,b,at));return}
  Q.after.push(()=>{const w=lato(Q,b,'f'),c=(at-w.c0)*w.dir,{M,X,T}=Q,F=w.F,fl=b.floor-.03,y1=fl+2.6,g=Q.g0
    K.box(M,F,c-w_/2,c+w_/2,0,d,g-.4,fl,Q.brick||Q.H(76)<.5?sty(L.BRICK,[1,.93,.88]):sty(L.CONCRETE,[1,1,1]),'flr');K.box(M,F,c-w_/2-.05,c+w_/2+.05,0,d+.05,fl-.07,fl,sty(L.BLUESTONE,[1,1,1]),'fblrt')
    if(!Q.far)K.steps(M,F,c,1.7,d,fl,g,sty(L.BLUESTONE,[1,1,1]),sty(C.DARK,[.04,.04,.04]),{X,room:Q.room})
    for(const e of [-1,1])for(const [a,q] of w_>3.2?[[1,d-.2],[.45,d-.2]]:[[1,d-.2]]){const p=K.at(F,c+e*(w_/2-.2)*a,q,0);shaft(M,p[0],p[2],fl,y1,.13,.105,T,Q.far?5:9);if(!Q.far){K.box(M,F,c+e*(w_/2-.2)*a-.17,c+e*(w_/2-.2)*a+.17,q-.17,q+.17,fl,fl+.09,T,'fblrt');K.box(M,F,c+e*(w_/2-.2)*a-.15,c+e*(w_/2-.2)*a+.15,q-.15,q+.15,y1-.12,y1,T,'fblrd')}}
    K.box(M,F,c-w_/2,c+w_/2,0,d,y1,y1+.34,T,'flrd');K.box(M,F,c-w_/2-.12,c+w_/2+.12,0,d+.12,y1+.34,y1+.43,T,'flrtd')
    if(o.top==='balcony')ringe(Q,F,c-w_/2,c+w_/2,d,y1+.43)
    else if(o.top!=='flat'){const r=w_*.23,RS={...Q.R_,g:-1e4,e:1e4};M.face([K.at(F,c-w_/2,d,y1+.43),K.at(F,c+w_/2,d,y1+.43),K.at(F,c,d,y1+.43+r)],[0,0,w_,0,w_/2,r],T,[F.nx,0,F.nz])
      for(const e of [-1,1]){M.face([K.at(F,c+e*(w_/2+.16),0,y1+.4),K.at(F,c+e*(w_/2+.16),d+.16,y1+.4),K.at(F,c,d+.16,y1+.5+r),K.at(F,c,0,y1+.5+r)],[0,0,d,0,d,1.4,0,1.4],RS,[F.tx*e,1.6,F.tz*e]);K.beam(M,K.at(F,c+e*(w_/2+.16),d+.1,y1+.44),K.at(F,c,d+.1,y1+.48+r),.12,T,.1)}}
  })
}
function ringe(Q,F,a,b,d,y){const {M,X,T}=Q
  for(const [p,q] of [[[a,.05],[a,d]],[[a,d],[b,d]],[[b,d],[b,.05]]]){K.beam(M,K.at(F,p[0],p[1],y+.8),K.at(F,q[0],q[1],y+.8),.07,T,.06);K.beam(M,K.at(F,p[0],p[1],y+.1),K.at(F,q[0],q[1],y+.1),.05,T,.05)
    if(X){const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.round(l/.14);for(let i=1;i<n;i++){const u=lerp(p[0],q[0],i/n),o=lerp(p[1],q[1],i/n);K.box(X,F,u-.017,u+.017,o-.017,o+.017,y+.1,y+.8,T,'fblr')}}}
  for(const [u,o] of [[a,d],[b,d]])K.box(M,F,u-.06,u+.06,o-.06,o+.06,y,y+.95,T,'fblrt')}
// plain masonry steps at the front door
function gradini(Q,b,at){const w=lato(Q,b,'f'),c=(at-w.c0)*w.dir,{M,X}=Q,F=w.F,fl=b.floor-.03,g=Q.g0,d=Math.min(1.2,Math.max(.5,Q.room-.6));if(fl-g<.14||Q.far)return
  K.box(M,F,c-.95,c+.95,0,d,g-.4,fl,sty(Q.H(78)<.5?L.BRICK:L.CONCRETE,[1,1,1]),'flr');K.box(M,F,c-1,c+1,0,d+.04,fl-.07,fl,sty(L.BLUESTONE,[1,1,1]),'fblrt')
  K.steps(M,F,c,1.4,d,fl,g,sty(L.CONCRETE,[1,1,1]),sty(C.DARK,[.045,.045,.045]),{X,room:Q.room,wlen:w.len,lw:1.9})}
function porta(Q,b,at,o={}){(b.doors??=[]).push({side:'f',at,main:true,...o});Q.dx=at}
// the kitchen door, usually on the ell or down the side
function retro(Q,b,side,at,o={}){(b.doors??=[]).push({side,at,style:1,...o});pianerottolo(Q,b,side,at,o)}
// a wooden deck on the back, off the kitchen, down to the lawn
function terrazza(Q){
  const b=Q.blocks.find(b=>b.back)||Q.m,W=b.x1-b.x0;if(W<4||Q.H(85)>.42||Q.lim&&avanti(lato(Q,b,'b').F,0,W,Q.lim,7)<5.4)return
  const w=Math.min(W-.4,3.2+2*Q.H(86)),x0=b.x0+.2+(W-.4-w)*Q.H(87),dep=2.8+1.2*Q.H(88)
  ;(b.doors??=[]).push({side:'b',at:x0+w*.3,style:1,w:1.5});const S=K.tavolato(Q.H(89)*.66,{seed:6})
  Q.after.push(()=>loggia(Q,[{a:[x0+w,b.z1],b:[x0,b.z1],n:[0,1]}],{dep,floor:b.floor-.04,ground:Q.g0,base:Q.base,noroof:1,railposts:1,rail:'always',posts:'square',skirt:'open',deckS:S,steps:[{seg:0,at:w*.5,w:1.2}]}))
}
// flat or raised beds of windows changed into one wide opening
const panorama=(m,at,w=2.6,h=1.5,sill=.75)=>(m.doors??=[]).push({side:'f',at,w,h,kind:'win',style:4,yo:sill})

// ---- styles
const STILI={
  // ---- the plain two-storey farmhouse of every New York road
  farm(Q){
    const {m,H,W,D}=Q,wide=W>=D*.9
    m.st=Q.A<85&&H(20)<.5?1.5:2;m.h=2.7+.15*H(25);m.pitch=.62+.28*H(81);m.ridge=wide?'x':'z';Q.gut=H(26)<.6
    Q.sp={win:{w:.8,h:1.5,sill:.72,pitch:2.35,style:H(27)<.55?1:2,hood:H(97)<.25?'crown':null},corner:.16,frieze:.24,roofO:{eave:.36,rake:.3,returns:H(92)<.55,attic:{w:.72,h:1.15,n:H(93)<.35?2:1}}}
    if(m.st===1.5)m.top=m.floor+m.h+.95
    const dep=2+.4*H(84),p=H(90)<.82?strip(Q,dep):null
    if(H(91)<.7)ell(Q,3+1.2*H(94),{a:H(95)<.5?0:.3,b:H(95)<.5?.7:1,roof:H(96)<.55?'lean':'gable',pitch:H(96)<.55?.32:m.pitch,st:1})
    else if(wide&&H(91)>.85)wing(Q,3.4,{st:1})
    const x=lerp(m.x0,m.x1,.5),n=bays(W);porta(Q,m,wide?x:lerp(m.x0,m.x1,H(98)<.5?.28:.72),{lights:H(99)<.25,trans:H(99)<.5})
    if(m.ridge==='x'&&H(101)<.5&&W>7)frontespizio(Q,x,Math.min(3.6,W*.36),{pitch:1.1,attic:{w:.7,h:1.1,n:1},returns:0})
    if(p){const part=H(102)<.35,x0=part?m.x0+W*.16:m.x0,x1=part?m.x1-W*.16:m.x1
      portico(Q,{dep:p,x0,x1,posts:H(103)<.55?'turn':'square',vic:H(103)<.4,hip:H(104)<.55,rise:.5+.3*H(105),wrapR:!part&&H(106)<.22?Math.min(m.z1-m.z0-.3,3.5+2*H(107)):0})}
    else Q.after.push(()=>gradini(Q,m,Q.dx)),H(108)<.6&&Q.after.push(()=>!Q.far&&pensilina(Q,lato(Q,m,'f').F,Q.dx-m.x0,m.floor+2.45,H(109)<.5?'gable':'shed'))
    ali(Q);if(H(50)<.85)fumaiolo(Q,lerp(m.x0,m.x1,H(51)<.5?.24:.76),(m.z0+m.z1)/2+(m.ridge==='x'?.35:0));if(H(52)<.35&&W>9)fumaiolo(Q,lerp(m.x0,m.x1,.8),(m.z0+m.z1)/2)
    const e=Q.blocks.find(b=>b.back);if(e)retro(Q,e,H(110)<.5?'l':'r',(e.z0+e.z1)/2,{hood:H(111)<.5?'shed':null});terrazza(Q)
  },
  // ---- gable to the street: the village's narrow house, one or two porches high
  gabled(Q){
    const {m,H,W,D}=Q;m.ridge='z';m.st=Q.A<70?1.5:H(20)<.12?2.5:2;m.h=2.75+.15*H(25);m.pitch=.8+.3*H(81);if(m.st%1)m.top=m.floor+n1(m.st)*m.h+.95
    if(W>10.5&&H(80)<.75)wing(Q,3.2+1.2*H(83),{st:H(82)<.5?1:2,in0:1.6+1.4*H(84),pitch:.6})
    const w=m.x1-m.x0,two=m.st>=2&&H(85)<.24,dep=2+.3*H(86),p=H(90)<.9?strip(Q,dep):null,side=H(98)<.5
    Q.sp={win:{w:.78,h:1.6,sill:.66,pitch:w<7?2.1:2.5,style:H(27)<.6?0:1,hood:H(97)<.45?'crown':null},corner:.15,frieze:.26,roofO:{eave:.42,rake:.42,attic:{w:.62,h:1.2,n:w>6.4?2:1},barge:H(92)<.3?'plain':null,returns:H(92)>.6}}
    if(!Q.brick&&H(93)<.5)Q.gableCol={col:Q.sc[2]}
    if(H(91)<.65)ell(Q,3+1.4*H(94),{a:.12,b:.88,st:1,roof:H(95)<.5?'gable':'lean',pitch:H(95)<.5?.7:.34})
    const x=lerp(m.x0,m.x1,side?.26:.74);porta(Q,m,x,{style:1,trans:H(99)<.5})
    if(p){const o={dep:p,posts:H(103)<.5?'turn':H(103)<.75?'square':'round',vic:H(103)<.5,spindle:H(103)<.25,hip:1,rise:two?.35:.55+.2*H(105)}
      if(two){portico(Q,{...o,noroof:1,coperta:1,h:m.h-.32,railposts:0});(Q.falde??=[]).push({segs:[{a:[m.x0,m.z0],b:[m.x1,m.z0],n:[0,-1]}],dep,r:o.rise,y:m.floor+m.h-.04+2.35+.2+o.rise});const lx=x-m.x0;(m.doors??=[]).push({side:'f',at:x,k:1,style:1})
        Q.after.push(()=>loggia(Q,[{a:[m.x0,m.z0],b:[m.x1,m.z0],n:[0,-1]}],{...o,up:1,floor:m.floor+m.h-.04,ground:Q.g0,base:Q.base,h:2.35,steps:[],rail:'bal'}))
        Q.after.push(()=>pali(Q,m,p,m.floor-.04,m.floor+m.h-.44));void lx}
      else portico(Q,{...o,wrapR:H(106)<.18&&Q.rest.length===0?Math.min(m.z1-m.z0-.4,4.5):0})}
    else{Q.after.push(()=>gradini(Q,m,Q.dx));Q.after.push(()=>!Q.far&&pensilina(Q,lato(Q,m,'f').F,Q.dx-m.x0,m.floor+2.5,H(109)<.6?'gable':'shed'))}
    if(H(112)<.55){const s=H(113)<.5?'l':'r',at=lerp(m.z0,m.z1,.32),on=!Q.blocks.some(b=>b.wing&&!b.back&&(s==='r')===b.right);if(on){(m.keep??=[]).push({side:s,a:at-1.3,b:at+1.3,y1:m.floor+m.h});Q.after.push(()=>{const w=lato(Q,m,s);bovindo(Q,w.F,(at-w.c0)*w.dir,2.4,.7,[m.floor],{base:Q.base,h:2.6})})}}
    if(D>9&&H(114)<.45)Q.after.push(()=>{for(const s of H(115)<.5?[1]:[-1,1])abbaino(Q,m.R,m.top,m.pitch,s,lerp(-m.R.hu,m.R.hu,.45),1.7,'gable')})
    ali(Q);if(H(50)<.85)fumaiolo(Q,(m.x0+m.x1)/2+(H(51)-.5)*1.4,lerp(m.z0,m.z1,.45+.3*H(52)));terrazza(Q)
  },
  // ---- Greek Revival: temple front, wide frieze, pilasters, a lower wing
  greek(Q){
    const {m,H,W,D}=Q;m.h=2.95;m.st=2;m.pitch=.48+.08*H(81);Q.sc=H(1)<.8?[[.75,.74,.7],OFF,[.75,.74,.7],pick([[.05,.1,.06],[.035,.035,.035],[.28,.04,.03]],H(2))]:Q.sc;if(!Q.brick)Q.wall={code:L.CLAP,col:Q.sc[0],paint:1}
    m.ridge='z';const wg=W>9.8;if(wg)wing(Q,Math.min(W*.4,5),{st:1,top:3.7,pitch:.5,in0:1.7,in1:.4,right:H(33)<.5})
    const w=m.x1-m.x0;if(w>D*1.25)m.ridge='x'
    Q.sp={win:{w:.86,h:1.75,sill:.6,pitch:Math.max(1.9,(w-1.2)/3),style:2,up:1.5},corner:.3,pilaster:1,frieze:.5,roofO:{eave:.4,rake:.42,returns:1,th:.26,attic:{w:.8,h:.75,n:1,style:4},vent:false}}
    const full=H(82)<.34&&strip(Q,2.4,6)
    const x=lerp(m.x0,m.x1,m.ridge==='x'?.5:H(98)<.5?.24:.76);porta(Q,m,x,{lights:1,trans:1,w:1})
    if(full){// the full temple: two-storey columns under the gable
      const z0=m.z0-2.4;m.rb={x0:m.x0,x1:m.x1,z0,z1:m.z1};m.ro={}
      Q.after.push(()=>{const {M,T,HF}=Q,nc=Math.max(4,Math.round(w/2.3)),fl=m.floor-.04,F=lato(Q,m,'f').F;for(const W of [M,Q.X])W?.tetto(F,0,w,2.4,fl,m.top-.5) // (without the shade behind them the tall white columns were loose planks before a wall as white)
        K.box(M,F,0,w,0,2.4,Q.g0-.4,fl,Q.B,'flr');K.box(M,F,-.05,w+.05,0,2.45,fl-.08,fl,K.tavolato(Q.H(89)*.5),'fblrt')
        for(let i=0;i<nc;i++){const u=.25+(w-.5)*i/(nc-1),p=K.at(F,u,2.15,0);if(H(83)<.6){K.box(M,F,u-.22,u+.22,1.93,2.37,fl,m.top-.5,T,'fblr');if(!Q.far){K.box(M,F,u-.28,u+.28,1.87,2.43,fl,fl+.16,T,'fblrt');K.box(M,F,u-.28,u+.28,1.87,2.43,m.top-.66,m.top-.5,T,'fblrd')}}else{shaft(M,p[0],p[2],fl+.12,m.top-.62,.24,.19,T,Q.far?6:12);if(!Q.far){K.box(M,F,u-.3,u+.3,1.85,2.45,fl,fl+.12,T,'fblrt');K.box(M,F,u-.27,u+.27,1.88,2.42,m.top-.62,m.top-.5,T,'fblrd')}}}
        K.box(M,F,0,w,1.95,2.4,m.top-.5,m.top,T,'fblrd');for(const u of [0,w])K.box(M,F,u-(u?.22:0),u+(u?0:.22),0,2.4,m.top-.5,m.top,T,'lrd');M.face([K.at(F,0,0,m.top-.5),K.at(F,w,0,m.top-.5),K.at(F,w,2.4,m.top-.5),K.at(F,0,2.4,m.top-.5)],[0,0,w,0,w,2.4,0,2.4],T,[0,-1,0])
        if(!Q.far)K.steps(M,F,x-m.x0,1.8,2.45,fl,Q.g0,sty(L.BLUESTONE,[1,1,1]),null,{X:Q.X,room:Q.room+2.4});void HF})
      Q.porchAt={m,x0:m.x0,x1:m.x1,z:m.z0,dep:2.4}}
    else if(H(82)<.75&&Q.room>2.8)tempietto(Q,m,x,{w:2.5,d:1.5,top:'flat'})
    else{mostra(Q,m,x,{w:1.9,h:2.75});Q.after.push(()=>gradini(Q,m,x))}
    const g=Q.blocks.find(b=>b.wing&&!b.back)
    if(g){// the wing's recessed porch on square posts
      const dep=Math.min(1.7,g.z0-m.z0+.0),at=(g.x0+g.x1)/2,libero=Q.room+g.z0-m.z0
      if(dep>1.2)g.doors=[{side:'f',at,style:1}];else if(libero>2.1&&g.floor-Q.gy(K.at(Q.HF,at,1.2-g.z0,0),Q.g0)<1.5)retro(Q,g,'f',at,{room:libero})
      if(dep>1.2)Q.after.push(()=>loggia(Q,[{a:[g.x0,g.z0],b:[g.x1,g.z0],n:[0,-1]}],{dep,floor:g.floor-.04,ground:Q.g0,base:Q.base,h:2.3,rise:.45,posts:'square',ends:g.right?['abut','free']:['free','abut'],steps:[{seg:0,at:(g.x1-g.x0)/2,w:1.3,room:Q.lim?Q.room+g.z0-dep:9}]}))}
    if(H(91)<.6)ell(Q,3.2,{a:.1,b:.9,st:1,roof:'gable',pitch:.5});ali(Q);fumaiolo(Q,(m.x0+m.x1)/2+(m.ridge==='x'?w*.28:.8),(m.z0+m.z1)/2+(m.ridge==='x'?.3:1));if(H(52)<.5)fumaiolo(Q,(m.x0+m.x1)/2-(m.ridge==='x'?w*.28:.8),(m.z0+m.z1)/2+(m.ridge==='x'?.3:1))
  },
  // ---- Gothic Revival cottage: steep gables, bargeboard, finials
  gothic(Q){
    const {m,H,W}=Q;m.ridge='x';m.st=Q.A<100?1.5:2;m.h=2.8;m.pitch=.95+.15*H(81);m.top=m.floor+(m.st===1.5?m.h+1.15:2*m.h+.1)
    if(!Q.brick&&H(3)<.5)Q.wall={code:L.BOARD,col:Q.wall.col,paint:1}
    Q.sp={win:{w:.76,h:1.7,sill:.6,pitch:2.5,style:H(27)<.5?1:3,hood:'crown'},corner:.13,frieze:.2,roofO:{eave:.5,rake:.55,barge:'scallop',th:.18,attic:{w:.7,h:1.5,n:1},vent:false}}
    const dep=2.1,p=strip(Q,dep),x=(m.x0+m.x1)/2,three=W>11.5&&H(82)<.4
    if(H(91)<.6)ell(Q,3.2,{a:.2,b:1,st:1,roof:'gable',pitch:.9})
    porta(Q,m,x,{lights:H(99)<.5,trans:1})
    if(three)for(const t of [.18,.5,.82])frontespizio(Q,lerp(m.x0,m.x1,t),W*.24,{pitch:1.5,barge:'scallop',attic:{w:.62,h:1.3,n:1},rake:.5})
    else if(W>8.5&&H(83)<.4){avancorpo(Q,m.x0+W*.24,Math.min(4.6,W*.4),1.1,{pitch:1.3,barge:'scallop',attic:{w:.72,h:1.4,n:1}});frontespizio(Q,lerp(m.x0,m.x1,.72),2.6,{pitch:1.45,barge:'scallop',attic:{w:.6,h:1.1,n:1},rake:.5})}
    else frontespizio(Q,x,Math.min(4.2,W*.4),{pitch:1.4,barge:'scallop',attic:{w:.8,h:1.6,n:1},rake:.55})
    const av=Q.blocks.find(b=>b.ridge==='z'&&!b.back)
    if(av){Q.dx=(av.x1+m.x1)/2;m.doors[0].at=Q.dx}
    if(p)portico(Q,{dep:p,x0:av?av.x1:m.x0,x1:m.x1,ends:av?['abut','free']:null,posts:'turn',vic:1,hip:1,rise:.5})
    else Q.after.push(()=>gradini(Q,m,Q.dx))
    ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,.22),(m.z0+m.z1)/2,{a:.36,b_:.36});if(H(52)<.6)fumaiolo(Q,lerp(m.x0,m.x1,.78),(m.z0+m.z1)/2,{a:.36,b_:.36})
  },
  // ---- Italianate: low hip on brackets, tall hooded windows, a belvedere
  ital(Q){
    const {m,H,W,D}=Q;m.st=2;m.h=3.1;m.pitch=.36;m.roof='hip'
    Q.sp={win:{w:.86,h:1.95,sill:.55,pitch:2.35,style:1,up:1.7,hood:'arch'},corner:.2,frieze:.62,brackets:1,roofO:{heave:.75,eave:.75}}
    if(D>10||H(91)<.5)ell(Q,3.4,{a:.12,b:1,st:H(94)<.4?2:1,roof:'hip',pitch:.36,top:H(94)<.4?6.1:3.2})
    const n=bays(W),side=n<4,x=lerp(m.x0,m.x1,side?(H(98)<.5?.2:.8):.5),p=H(90)<.75?strip(Q,2.2):null
    porta(Q,m,x,{lights:!side,trans:1,style:1,w:1.05,h:2.25})
    if(p)portico(Q,{dep:p,x0:side?m.x0:x-W*.36,x1:side?m.x1:x+W*.36,posts:'square',vic:1,hip:1,rise:.36,h:2.75})
    else{Q.after.push(()=>gradini(Q,m,x));Q.after.push(()=>!Q.far&&pensilina(Q,lato(Q,m,'f').F,x-m.x0,m.floor+2.95,'shed',2,1))}
    if(H(112)<.7){const s=x>(m.x0+m.x1)/2?'l':'r',at=lerp(m.z0,m.z1,.3);(m.keep??=[]).push({side:s,a:at-1.4,b:at+1.4,y1:m.floor+m.h});Q.after.push(()=>{const w=lato(Q,m,s);bovindo(Q,w.F,(at-w.c0)*w.dir,2.6,.8,[m.floor],{base:Q.base,h:2.95,wh:1.9,cap:.35})})}
    if(H(82)<.5&&W>7)Q.after.push(()=>belvedere(Q,(m.x0+m.x1)/2,(m.z0+m.z1)/2,m.yr-.35,Math.min(3,W*.32)))
    ali(Q,{each:b=>{b.roof='hip'}});for(const t of H(52)<.5?[.16,.84]:[.84])fumaiolo(Q,lerp(m.x0,m.x1,t),(m.z0+m.z1)/2+.6,{dy:.7,a:.34,b_:.46})
  },
  // ---- Second Empire: a mansard full of dormers
  empire(Q){
    const {m,H,W}=Q;m.st=H(20)<.6?2:1;m.h=3;m.roof='none'
    Q.sp={win:{w:.86,h:1.85,sill:.58,pitch:2.35,style:1,hood:'crown'},corner:.2,frieze:.5}
    const x=lerp(m.x0,m.x1,W<8?.25:.5),p=H(90)<.8?strip(Q,2.2):null;porta(Q,m,x,{trans:1,style:1,w:1.05,h:2.2,lights:W>9})
    if(H(91)<.6)ell(Q,3.3,{a:.15,b:1,st:1,roof:'lean'})
    Q.after.push(()=>{const R=parte(Q,m);m.top??=m.floor+m.st*m.h;const h=2.55,run=.85,p_=h/run
      const slate={...Q.R_,code:L.SLATE,col:pick([[.13,.135,.15],[.2,.17,.17],[.16,.18,.17]],H(13)),paint:1}
      padiglione(Q,R,m.top,p_,{eave:.42,brackets:1,flat:h,roof:slate});m.yr=m.top+h
      // dormers stand in the steep slope
      for(const [s,len,sl] of [[R.sf,R.hu*2,0],[-R.sf,R.hu*2,0]]){const n=Math.max(2,Math.round(len/2.6));for(let i=0;i<n;i++){void sl;mezzanino(Q,R,s,-R.hu+len*(i+.5)/n,m.top)}}
      for(const e of [-1,1]){const n=Math.max(1,Math.round(R.hv*2/2.9)),R2={...R,tx:R.nx,tz:R.nz,nx:R.tx,nz:R.tz,hu:R.hv,hv:R.hu};for(let i=0;i<n;i++)mezzanino(Q,R2,e,-R.hv+R.hv*2*(i+.5)/n,m.top)}
    })
    if(p)portico(Q,{dep:p,x0:W<8||H(102)<.5?m.x0:x-2.4,x1:W<8||H(102)<.5?m.x1:x+2.4,posts:'turn',vic:1,hip:1,rise:.4,h:2.65});else Q.after.push(()=>gradini(Q,m,x))
    ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,.12),(m.z0+m.z1)/2,{y:m.floor+m.st*m.h+2.3})
  },
  // ---- Queen Anne: turret, wraparound porch, gables in fish-scale shingles
  queen(Q){
    const {m,H,W,D}=Q;m.st=2;m.h=2.95;m.top=m.floor+2*m.h;m.pitch=.86;m.ridge='z';if(!Q.brick&&H(1)<.75)Q.sc=wpick(SCHEMES.victorian,H(2)),Q.wall={code:L.CLAP,col:Q.sc[0],paint:1}
    if(H(93)<.85)Q.gableCol={col:Q.sc[2]}
    Q.sp={win:{w:.82,h:1.75,sill:.6,pitch:2.7,style:0,hood:'crown'},corner:.14,frieze:.3,roofO:{eave:.45,rake:.5,barge:H(92)<.4?'scallop':'plain',attic:{w:.66,h:1.2,n:2},vent:false}}
    const right=H(98)<.5,dep=2.2,p=strip(Q,dep,6.5),w=m.x1-m.x0,s=right?1:-1
    if(H(91)<.55)ell(Q,3.3,{a:.1,b:.9,st:1,roof:'gable',pitch:.7})
    if(w>D*1.2)m.ridge='x'
    // a gabled pavilion on one side of the front, the turret on the other
    const gw=Math.min(4.6,w*.48),gx=right?m.x0+gw/2:m.x1-gw/2,r=Math.max(1.25,Math.min(1.75,w*.16))
    if(m.ridge==='x')avancorpo(Q,gx,gw,.9,{pitch:1.05,pair:1,barge:Q.sp.roofO.barge,band:1})
    else if(D>9)Q.after.push(()=>{abbaino(Q,m.R,m.top,m.pitch,s,lerp(-m.R.hu,m.R.hu,.42),2.6,'gable',{set:.05,h:1.7,n:2,gable:Q.Gw});abbaino(Q,m.R,m.top,m.pitch,-s,lerp(-m.R.hu,m.R.hu,.6),2,'gable',{set:.4,gable:Q.Gw})})
    const tx=right?m.x1-r*.25:m.x0+r*.25,tz=m.z0+r*.25, // (further in, eave and rake board came out through its wall)
      x=lerp(m.x0,m.x1,right?.42:.58);m.band=1
    const T_=w>6.2&&H(82)<.72
    if(T_){(Q.torri??=[]).push([...K.at(Q.HF,tx,-tz,0),r]);(m.keep??=[]).push({side:'f',a:tx-r-.1,b:tx+r+.1},{side:right?'r':'l',a:tz-r-.1,b:tz+r+.1})
      Q.after.push(()=>{const c=K.at(Q.HF,tx,-tz,0);torre(Q,c[0],c[2],r,{y0:m.floor,y1:m.top+.35,base:Q.base,st:2,h:m.h,roofH:2.6+1.3*H(83),ph:H(84),hide:a=>{const ox=Math.cos(a)*r*1.02,oz=Math.sin(a)*r*1.02,px=c[0]+ox-K.at(Q.HF,0,0,0)[0],pz=c[2]+oz-K.at(Q.HF,0,0,0)[2],lx=px*Q.HF.tx+pz*Q.HF.tz,lz=-(px*Q.HF.nx+pz*Q.HF.nz);return lx>m.x0+.25&&lx<m.x1-.25&&lz>m.z0+.25&&lz<m.z1}})})}
    porta(Q,m,x,{style:1,trans:1,w:1.05,lights:H(99)<.4})
    if(p){const av=Q.blocks.find(b=>b.ridge==='z'&&!b.back&&b!==m),wr=Math.min(m.z1-m.z0-.5,4.5+2*H(107))
      portico(Q,{dep:p,x0:av&&!right?m.x0:av?av.x1:m.x0,x1:av&&!right?av.x0:m.x1,ends:av?(right?['abut','free']:['free','abut']):null,posts:'turn',vic:1,spindle:1,hip:1,rise:.55,wrapR:right?wr:0,wrapL:right?0:wr,h:2.7})}
    else Q.after.push(()=>gradini(Q,m,x))
    if(H(112)<.7){const sd=right?'l':'r',at=lerp(m.z0,m.z1,.45);(m.keep??=[]).push({side:sd,a:at-1.5,b:at+1.5});Q.after.push(()=>{const w=lato(Q,m,sd);bovindo(Q,w.F,(at-w.c0)*w.dir,2.8,.85,[m.floor,m.floor+m.h],{base:Q.base,h:2.7,cap:.9})})}
    ali(Q);fumaiolo(Q,lerp(m.x0,m.x1,right?.3:.7),lerp(m.z0,m.z1,.55),{a:.36,b_:.56,dy:1.6})
  },
  // ---- American foursquare: a cube, a pyramid, a dormer, a deep porch
  foursquare(Q){
    const {m,H,W}=Q;m.st=2;m.h=2.8;m.roof='hip';m.pitch=.56;Q.gut=true
    Q.sp={win:{w:.86,h:1.55,sill:.7,pitch:3.1,style:0,group:2},corner:.14,frieze:.3,roofO:{heave:.72,eave:.72}}
    if(H(3)<.4&&!Q.brick)Q.gableCol=null
    const p=strip(Q,2.4),x=lerp(m.x0,m.x1,H(98)<.6?.5:.27);porta(Q,m,x,{style:1})
    if(H(91)<.5)ell(Q,2.6,{a:.2,b:.8,st:1,roof:'lean'})
    Q.pier=H(83)<.5?sty(STONE(Q),PIETRA,{k:1.3}):sty(L.BRICK,[1,.93,.88])
    if(p)portico(Q,{dep:p,posts:H(103)<.55?'taper':H(103)<.8?'square':'round',hip:1,rise:.6,eave:.5,rail:H(103)<.55?'wide':'bal',pitch:3.4,skirt:H(103)<.55?'stone':'lattice',screen:H(104)<.15})
    else Q.after.push(()=>gradini(Q,m,x))
    Q.after.push(()=>{const R=m.R,s=R.sf,sides=H(82)<.6?1:3
      dormeH(Q,R,m,s,0,Math.min(3.2,W*.36));if(sides>1){const R2={...R,tx:R.nx,tz:R.nz,nx:R.tx,nz:R.tz,hu:R.hv,hv:R.hu};for(const e of [-1,1])if(H(50)<.6||e!==(H(51)<.5?-1:1))dormeH(Q,R2,m,e,0,2)}})
    ali(Q,{each:b=>{b.roof=b.st>1?'hip':'lean';if(b.roof==='lean'&&!b.hs)b.hs=b.x0>=m.x1-.4?'l':b.x1<=m.x0+.4?'r':'f',b.pitch=.25}})
    if(H(50)<.6)fumaiolo(Q,lerp(m.x0,m.x1,.22),lerp(m.z0,m.z1,.6),{dy:.9});else camineFuori(Q,H(51)<.5?'l':'r',lerp(m.z0,m.z1,.45));terrazza(Q)
  },
  // ---- bungalow: the roof comes down over the porch; stone piers, knee braces
  bungalow(Q){
    const {m,H,W,D}=Q;m.st=1;m.h=2.7;m.pitch=.55+.12*H(81);const front=W<D*.95
    if(!Q.brick&&H(3)<.35)Q.wall={code:L.SHAKE,col:[.95,.9,.86],paint:0}
    Q.pier=H(83)<.6?sty(STONE(Q),PIETRA,{k:1.3}):sty(L.BRICK,[1,.93,.88]);const tail=H(84)<.6?Q.sc[1]:null
    Q.sp={win:{w:.84,h:1.45,sill:.75,pitch:2.9,style:3,group:3},corner:.12,frieze:.22,roofO:{eave:.75,rake:.7,tails:tail,vent:false,attic:{w:.8,h:.95,n:2}}}
    const dep=Math.min(2.5,D*.28),x=lerp(m.x0,m.x1,H(98)<.6?.5:.3);porta(Q,m,x,{style:1})
    if(front){m.ridge='z';m.top=m.floor+m.h+.3;const p=strip(Q,dep,5)
      if(p){Q.sp.roofO.attic.no=[-1] // the porch roof stands in front of it
        Q.after.push(()=>{const b={x0:m.x0+W*.06,x1:m.x1-W*.06,z0:m.z0-p,z1:m.z0+.3,ridge:'z'};tetto(Q,parte(Q,b),m.floor+2.55,m.pitch*.92,{...Q.sp.roofO,noend:[1],norake:[1],attic:null,gable:Q.Gw||Q.W,truss:null});mensole(Q,parte(Q,b),m.floor+2.55,m.pitch*.92,-1)})
        portico(Q,{dep:p,x0:m.x0+W*.06,x1:m.x1-W*.06,noroof:1,coperta:1,h:2.55,posts:'taper',rail:'always',skirt:'stone',railposts:1,pitch:4,beam:1})
        Q.after.push(()=>pali(Q,{...m,x0:m.x0+W*.06,x1:m.x1-W*.06},p,m.floor-.04,m.floor+2.45,'taper',2))}
      else Q.after.push(()=>gradini(Q,m,x))
      Q.after.push(()=>{mensole(Q,m.R,m.top,m.pitch,-1,p?u=>m.floor+2.6+(W*.44-Math.abs(u))*m.pitch*.92:null);if(H(114)<.6)for(const s of [-1,1])abbaino(Q,m.R,m.top,m.pitch,s,lerp(-m.R.hu,m.R.hu,.55),2.6,'shed',{set:1.1,h:1.25,wh:.85})})
    }else{m.ridge='x';m.top=m.floor+m.h+.15;const p=m.z1-dep>5?dep:0
      if(p){m.rb={x0:m.x0,x1:m.x1,z0:m.z0,z1:m.z1};m.z0+=p;portico(Q,{dep:p,noroof:1,coperta:1,h:m.h-.05,posts:'taper',rail:'always',skirt:'stone',pitch:4.2,railposts:1})
        Q.after.push(()=>{const {M,T}=Q,F=lato(Q,m,'f').F,y=m.top,W_=m.x1-m.x0;K.box(M,F,0,W_,p-.28,p-.02,y-.3,y,T,'fbd');for(const u of [0,W_])K.box(M,F,u?u-.22:0,u?u:.22,0,p,y-.3,y,T,'lrd');M.face([K.at(F,0,0,y-.02),K.at(F,W_,0,y-.02),K.at(F,W_,p,y-.02),K.at(F,0,p,y-.02)],[0,0,W_,0,W_,p,0,p],T,[0,-1,0])})
        Q.after.push(()=>pali(Q,m,p,m.floor-.04,m.top-.28,'taper',4.2))}
      else Q.after.push(()=>gradini(Q,m,x))
      Q.after.push(()=>{const R=m.R;abbaino(Q,R,m.top,m.pitch,R.sf,0,Math.min(4.6,W*.42),H(82)<.55?'shed':'gable',{set:1.5,h:1.3,wh:.9,n:3,pitch:.55});for(const e of [-1,1])mensole(Q,R,m.top,m.pitch,e)})}
    ali(Q);camineFuori(Q,H(51)<.5?'l':'r',lerp(m.z0,m.z1,.35),{mat:H(83)<.6?STONE(Q):L.BRICK,wide:1.1});if(H(91)<.4)terrazza(Q)
  },
  // ---- Cape Cod, dormers or none, a big central or end chimney
  cape(Q){
    const {m,H,W,D}=Q;m.st=1;m.h=2.6;m.pitch=.92+.1*H(81);m.ridge='x';Q.gut=H(26)<.85
    if(!Q.brick&&H(3)<.25)Q.wall={code:L.SHAKE,col:[.9,.88,.86],paint:0}
    if(W>12.5&&H(80)<.7){const w=wing(Q,3.6+2.2*H(83),{st:1,in0:.9,in1:.9,pitch:.8,top:2.45});if(w&&w.x1-w.x0>3.4&&H(82)<.55)rimessa(Q,w)}
    Q.sp={win:{w:.84,h:1.4,sill:.78,pitch:2.35,style:2,boxes:H(97)<.3},corner:.12,frieze:.18,roofO:{eave:.2,rake:.14,attic:{w:.76,h:1.2,n:D>8?2:1},vent:false}}
    m.top=m.floor+m.h+.1;const x=(m.x0+m.x1)/2,w=m.x1-m.x0;porta(Q,m,x,{style:0,lights:H(99)<.3});mostra(Q,m,x,{ped:H(108)<.5,w:H(99)<.3?1.9:1.25});Q.after.push(()=>gradini(Q,m,x))
    if(H(87)<.75)abbaini(Q,m,w>10?3:2,1.55,H(88)<.85?'gable':'hip',{set:1,at:w>10?null:[-w*.24,w*.24]})
    if(H(114)<.6)Q.after.push(()=>abbaino(Q,m.R,m.top,m.pitch,-m.R.sf,0,w*.72,'shed',{set:.5,h:1.9,wh:1.1,n:3}))
    ali(Q,{each:(b,fr)=>{if(!fr&&b.x1-b.x0>3.2&&H(b.id+60)<.5)rimessa(Q,b)}})
    if(H(50)<.55)fumaiolo(Q,x,(m.z0+m.z1)/2,{a:.55,b_:.5});else camineFuori(Q,H(51)<.5?'l':'r',(m.z0+m.z1)/2,{});terrazza(Q)
  },
  // ---- Colonial Revival, and the builder's colonial with its garage
  colonial(Q){
    const {m,H,W,D}=Q;m.st=2;m.h=2.72;m.pitch=.6+.12*H(81);m.ridge=W>=D*.8?'x':'z';Q.gut=true;Q.shutter=H(16)<.8&&!Q.shutter?pick([[.035,.04,.035],[.05,.1,.06],[.08,.1,.14],[.2,.04,.03]],H(17)):Q.shutter
    const gar=W>12&&H(80)<.62&&Q.region==='suburb';let w_
    if(gar)w_=wing(Q,Math.min(6.2,W*.38),{st:1,in0:.8,in1:.9,pitch:.6,top:2.7}),w_&&rimessa(Q,w_)
    else if(W>11&&H(80)<.85){w_=wing(Q,3.2,{st:1,in0:1.2,in1:1.6,roof:'flat',top:2.75});if(w_){w_.win={w:.9,h:1.7,sill:.45,pitch:1.1,side:1.15,style:2,edge:.2};Q.after.push(()=>{const b=w_,F=lato(Q,b,'f').F;if(H(81)<.6)ringe(Q,F,.1,b.x1-b.x0-.1,-.12,b.top+.2);void F})}}
    Q.sp={win:{w:.86,h:1.45,sill:.72,pitch:2.3,style:2,hood:H(97)<.3?'crown':null},corner:.14,frieze:.3,roofO:{eave:.34,rake:.22,returns:H(92)<.5,attic:H(93)<.6?{w:.6,h:.6,n:1,style:4}:null}}
    if(H(94)<.4&&!Q.brick&&Q.region==='suburb')Q.frontBrick=sty(L.BRICK,[1,.93,.88],{g:Q.g0,e:m.floor+5.4,seed:H(22)*255})
    const x=(m.x0+m.x1)/2,r=H(108),w=m.x1-m.x0;porta(Q,m,x,{style:0,lights:r<.6,trans:r<.6&&r>.3})
    if(r<.55)tempietto(Q,m,x,{w:r<.2?3.6:2.4,d:1.5,top:r<.2?'balcony':'ped'});else if(r<.75&&strip(Q,2.2,6.4))portico(Q,{dep:2.2,posts:'round',hip:1,rise:.5,skirt:'stone',rail:'none'});else{mostra(Q,m,x,{ped:1,w:r<.6?1.9:1.3});Q.after.push(()=>gradini(Q,m,x))}
    if(H(87)<.3&&w>8)abbaini(Q,m,3,1.35,'gable',{set:.9,h:1.35,wh:.95});if(H(91)<.45)ell(Q,3,{a:.15,b:.85,st:1,roof:'lean'})
    ali(Q,{each:(b,fr)=>{if(b.x1-b.x0>3.2&&b.x1-b.x0<8&&b.z1-b.z0>4.6&&H(b.id+60)<.6){b.st=1;b.top=b.floor+2.65;rimessa(Q,b)}void fr}})
    const s=w_?(w_.right?'l':'r'):H(51)<.5?'l':'r';if(m.ridge==='x')camineFuori(Q,s,(m.z0+m.z1)/2+(H(52)-.5),{});else fumaiolo(Q,lerp(m.x0,m.x1,.7),lerp(m.z0,m.z1,.6));terrazza(Q)
  },
  // ---- Dutch Colonial Revival: a gambrel along the street, long shed dormer
  dutch(Q){
    const {m,H}=Q;m.st=1;m.h=2.7;m.roof='gambrel';m.ridge='x';m.top=m.floor+m.h+.15
    if(m.x1-m.x0>11.5&&H(80)<.6){const w=wing(Q,3.2,{st:1,in0:1.2,in1:1.4,roof:'flat',top:2.7});if(w)w.win={w:.9,h:1.65,sill:.45,pitch:1.1,side:1.15,style:2,edge:.2}}
    if(m.z1-m.z0>9.5)ell(Q,m.z1-m.z0-8.2,{a:.15,b:.85,st:1,roof:'lean'})
    Q.sp={win:{w:.84,h:1.45,sill:.75,pitch:2.35,style:2,boxes:H(97)<.4},corner:.13,frieze:.22,roofO:{}}
    const d=m.z1-m.z0,hv=d/2;m.ro={k:.52,p0:Math.min(2.4,2.75/(hv*.48)),p1:.5,eave:.55,rake:.25,kick:1,holes:(e,g)=>{const y=g.top+.65,n=2,ww=.8;return Array.from({length:n},(_,i)=>{const c=g.hv+(i?1:-1)*1.05;return {u0:c-ww/2,u1:c+ww/2,v0:y,v1:y+1.35,kind:'win',style:2}})}}
    const x=(m.x0+m.x1)/2,W=m.x1-m.x0;porta(Q,m,x,{style:0,lights:H(99)<.5});if(H(108)<.6)tempietto(Q,m,x,{w:2.4,d:1.4,top:'ped'});else{Q.after.push(()=>gradini(Q,m,x));Q.after.push(()=>!Q.far&&pensilina(Q,lato(Q,m,'f').F,x-m.x0,m.floor+2.4,'gable'))}
    Q.after.push(()=>{const R=m.R||parte(Q,m),h=2.3
      // the wall dormer: nearly the length of the house, two storeys of windows below and in it
      for(const s of [-1,1]){const w=W*.8,vf=hv-.42,c=[R.x+R.nx*s*vf,R.z+R.nz*s*vf],F=K.frame(c[0],c[1],R.tx,R.tz,R.nx*s,R.nz*s),y0=m.top+.5,y1=m.top+h,n=Math.max(2,Math.round(w/2.1)),hs=[],{M,T}=Q
        for(let i=0;i<n;i++){const u=-w/2+w*(i+.5)/n;hs.push({u0:u-.4,u1:u+.4,v0:y0+.35,v1:y0+1.6,kind:'win',style:2,shutter:s===R.sf?Q.shutter:null})}
        K.wall(M,F,-w/2,w/2,y0-.2,y1,Q.W,hs,Q.ctx,s*9);const k=hv*.52,ym=m.top+(hv-k)*m.ro.p0,bk=-(vf-k*.72),yb=ym+(k-k*.72)*.5+.12,A=(u,o,y)=>K.at(F,u,o,y)
        for(const e of [-1,1]){M.face([A(e*w/2,0,y0-.2),A(e*w/2,0,y1),A(e*w/2,bk,yb),A(e*w/2,bk,y0-.2)],[0,y0-.2,0,y1,-bk,yb,-bk,y0-.2],Q.W,[F.tx*e,0,F.tz*e]);M.face([A(e*(w/2+.2),.28,y1-.12),A(e*(w/2+.2),bk,yb-.1),A(e*(w/2+.2),bk,yb+.08),A(e*(w/2+.2),.28,y1+.04)],[0,0,1,0,1,1,0,1],T,[F.tx*e,0,F.tz*e])}
        M.face([A(-w/2-.2,.28,y1+.04),A(w/2+.2,.28,y1+.04),A(w/2+.2,bk,yb+.08),A(-w/2-.2,bk,yb+.08)],[-w/2,0,w/2,0,w/2,2.4,-w/2,2.4],{...Q.R_,g:-1e4,e:1e4},[F.nx*.3,1,F.nz*.3]);K.box(M,F,-w/2-.2,w/2+.2,.24,.29,y1-.16,y1+.04,T,'fd');if(!Q.far)M.face([A(-w/2-.2,0,y1-.05),A(w/2+.2,0,y1-.05),A(w/2+.2,.28,y1-.16),A(-w/2-.2,.28,y1-.16)],[0,0,1,0,1,1,0,1],T,[0,-1,0])}
    })
    ali(Q);camineFuori(Q,Q.blocks.some(b=>b.wing&&b.right)||H(51)<.5?'l':'r',(m.z0+m.z1)/2,{wide:1});terrazza(Q)
  },
  // ---- ranch: long and low, picture window, garage under the same roof
  ranch(Q){
    const {m,H,W,D}=Q;m.st=1;m.h=2.6;m.pitch=.3+.1*H(81);m.ridge=W>=D?'x':'z';m.roof=H(82)<.35?'hip':'gable';Q.gut=true
    Q.sp={win:{w:.95,h:1.15,sill:1,pitch:3,style:4,side:3.8},corner:.1,frieze:.14,roofO:{eave:.6,rake:.42,heave:.65,attic:null}}
    if(W>13.5&&H(80)<.8){const w=wing(Q,Math.min(6.4,W*.36),{st:1,in0:H(83)<.5?0:.8,in1:.4,pitch:m.pitch,top:2.5,drop:.25});if(w){w.id=99;rimessa(Q,w,H(84)<.2)}}
    const w=m.x1-m.x0,x=lerp(m.x0,m.x1,.42),px=lerp(m.x0,m.x1,.7);porta(Q,m,x,{style:H(75)<.6?0:1,lights:H(99)<.4});if(w>7)m.doors.push({side:'f',at:px,w:Math.min(2.7,w*.28),h:1.5,kind:'win',style:4,yo:.65})
    if(H(85)<.6&&!Q.brick)m.wains=H(86)<.5?sty(L.BRICK,[1,.93,.88]):sty(STONE(Q),PIETRA,{k:1.2})
    if(H(90)<.35&&strip(Q,1.7,5.5))portico(Q,{dep:1.7,x0:m.x0,x1:lerp(m.x0,m.x1,.75),posts:H(91)<.6?'iron':'square',noroof:0,rise:.3,hip:0,rail:'none',skirt:'stone',eave:.3});else{Q.after.push(()=>gradini(Q,m,x));if(H(108)<.4)Q.after.push(()=>!Q.far&&pensilina(Q,lato(Q,m,'f').F,x-m.x0,m.floor+2.35,'shed'))}
    ali(Q);if(H(50)<.75)fumaiolo(Q,lerp(m.x0,m.x1,.6),(m.z0+m.z1)/2+(m.ridge==='x'?.4:0),{a:.7,b_:.42,mat:H(86)<.5?L.BRICK:STONE(Q),dy:.7});terrazza(Q)
  },
  // ---- raised ranch: garage and half windows in the exposed basement
  raised(Q){
    const {m,H,W}=Q;m.ridge='x';m.pitch=.36;m.st=1;m.h=2.6;const lift=1.25;m.floor=Q.floor=Q.g0+.35+lift;m.top=m.floor+2.6;Q.gut=true;Q.found=[L.BRICK,[1,.93,.88]]
    Q.sp={win:{w:.95,h:1.2,sill:.95,pitch:2.7,style:4},corner:.1,frieze:.15,roofO:{eave:.5,rake:.35,attic:null}}
    const x=lerp(m.x0,m.x1,.45);m.base=Q.base
    // the split entry: door between the two levels
    Q.after.push(()=>{const {M,T,X}=Q,w=lato(Q,m,'f'),F=w.F,c=x-m.x0,y=m.floor-lift*.85,D_={u0:c-.48,u1:c+.48,v0:y,v1:y+2.08,kind:'door',style:0}
      if(Q.far){K.opening(M,F,D_,Q.W,Q.ctx);return}
      K.box(M,F,c-.95,c+.95,0,.06,y-.05,y+2.9,T,'flrt');K.opening(M,K.frame(F.ox+F.nx*.12,F.oz+F.nz*.12,F.tx,F.tz,F.nx,F.nz),{...D_,depth:.05},T,Q.ctx);for(const e of [-1,1])K.opening(M,K.frame(F.ox+F.nx*.12,F.oz+F.nz*.12,F.tx,F.tz,F.nx,F.nz),{u0:c+e*.72-.14,u1:c+e*.72+.14,v0:y+.4,v1:y+2,kind:'win',style:4,depth:.05,casing:false},T,Q.ctx)
      const g=Q.g0;K.box(M,F,c-1.1,c+1.1,0,1.3,g-.3,y-.03,sty(L.CONCRETE,[1,1,1]),'flrt');K.steps(M,F,c,1.5,1.3,y-.03,g,sty(L.CONCRETE,[1,1,1]),sty(C.DARK,[.05,.05,.05]),{X,room:Q.room,lw:2.2});Q.door={F,c,floor:y,h:D_,w}
      // lower level: a garage door at one end, half windows at the other
      const gx=H(80)<.5?m.x1-1.9:m.x0+1.9,gu=gx-m.x0,yb=Math.min(m.floor-.15,Q.g0+2.2)
      if(m.floor-Q.g0>1.5){K.opening(M,K.frame(F.ox+F.nx*.09,F.oz+F.nz*.09,F.tx,F.tz,F.nx,F.nz),{u0:gu-1.3,u1:gu+1.3,v0:Q.g0+.05,v1:yb,kind:'garage',style:2,col:OFF,depth:.03},Q.B,Q.ctx)}
      for(let u=(gu>W/2?1.2:4.6);u<(gu>W/2?W-4.4:W-1);u+=2.6)if(Math.abs(u-c)>1.5)K.opening(M,K.frame(F.ox+F.nx*.09,F.oz+F.nz*.09,F.tx,F.tz,F.nx,F.nz),{u0:u-.5,u1:u+.5,v0:m.floor-.85,v1:m.floor-.2,kind:'win',style:4,depth:.04,cw:.05},Q.B,Q.ctx)})
    ;(m.keep??=[]).push({side:'f',a:x-1.1,b:x+1.1})
    ali(Q);if(H(50)<.7)camineFuori(Q,H(51)<.5?'l':'r',(m.z0+m.z1)/2,{});terrazza(Q)
  },
  // ---- Tudor Revival: steep gables, half-timber, a great front chimney
  tudor(Q){
    const {m,H,W}=Q;m.st=1.5;m.h=2.75;m.top=m.floor+m.h+1.2;m.pitch=1.15;m.ridge='x';Q.roof={code:L.SLATE,col:pick([[.2,.17,.15],[.13,.13,.14],[.19,.14,.11]],H(13)),paint:1};Q.shutter=null
    const br=H(1)<.6,tim=pick([[.07,.045,.03],[.12,.075,.045],[.05,.05,.05]],H(2));Q.sc=[[.62,.57,.46],tim,[.62,.57,.46],[.16,.08,.04]];Q.sash=[.06,.05,.045]
    Q.wall=br?{code:L.BRICK,col:[.95,.85,.8],paint:0}:{code:L.CONCRETE,col:[.66,.61,.5],paint:1};Q.gableCol={code:L.CONCRETE,col:[.66,.61,.5],paint:1}
    Q.sp={win:{w:1.05,h:1.35,sill:.85,pitch:2.9,style:3,group:2},corner:0,frieze:.12,roofO:{eave:.3,rake:.22,attic:{w:.9,h:1.15,n:1,style:3},vent:false}}
    if(H(91)<.5)ell(Q,3,{a:.1,b:.9,st:1,roof:'lean',pitch:.5})
    const gx=lerp(m.x0,m.x1,H(98)<.5?.27:.73),gw=Math.min(5.2,W*.44),b=avancorpo(Q,gx,gw,1.1,{pitch:1.35}),x=gx+(gx<W/2?1:-1)*(gw/2+.85)
    // timbers over the gable and the upper wall
    Q.after.push(()=>{if(Q.far)return;const F=lato(Q,b,'f').F,rise=gw/2*b.pitch,S=Q.T;K.box(Q.M,F,-.02,gw+.02,0,.06,b.top-1.3,b.top-1.12,S,'ftd')
      for(let u=.5;u<gw-.2;u+=.62){const h=(gw/2-Math.abs(u-gw/2))*b.pitch;if(Math.abs(u-gw/2)>.62)K.box(Q.M,F,u-.07,u+.07,0,.05,b.top-1.12,b.top+Math.max(0,h-.12),S,'flr')};for(const e of [-1,1])K.beam(Q.M,K.at(F,gw/2+e*gw*.42,.02,b.top+.1),K.at(F,gw/2+e*.7,.02,b.top+rise*.42),.14,S,.06)})
    // the little steep entrance gable beside it
    m.doors=[{side:'f',at:x,main:true,style:0,col:[.16,.08,.04]}];Q.dx=x;Q.after.push(()=>{const p={id:1,x0:x-.95,x1:x+.95,z0:m.z0-.85,z1:m.z0+1,ridge:'z'},yb=m.floor+2.3;tetto(Q,parte(Q,p),yb,1.4,{eave:.18,rake:.15,noend:[1],norake:[1],gut:false,vent:false});const F=lato(Q,m,'f').F;for(const e of [-1,1])K.box(Q.M,F,x-m.x0+e*.85-.12,x-m.x0+e*.85+.12,0,.85,Q.g0-.2,yb+.05,Q.brick||br?sty(L.BRICK,[.95,.85,.8]):Q.W,'fblr');gradini(Q,m,x)})
    ali(Q);const cx=gx+(gx<W/2?1:-1)*(gw/2+2.6);if(cx>m.x0+1&&cx<m.x1-1)camineFuori(Q,'f',cx,{a:.45,b_:.4,wide:1.5});else camineFuori(Q,H(51)<.5?'l':'r',(m.z0+m.z1)/2,{wide:1.3})
    if(W>9)abbaini(Q,m,1,1.8,'gable',{at:[(gx<W/2?1:-1)*W*.2],set:.6,h:1.2,wh:.85,pitch:1.2})
  },
  // ---- saltbox: two storeys in front, the roof running down to one behind
  saltbox(Q){
    const {m,H,W,D}=Q;m.ridge='x';m.st=2;m.h=2.6;m.pitch=.78;const back=Math.min(D*.36,3.6),b=ell(Q,back,{st:1,roof:'lean',pitch:m.pitch,top:2.6})
    if(b){const need=back*m.pitch;b.top=m.top_=m.floor+2*m.h-need;b.lap=0;m.ro={cut:-1*0,noBack:1};b.st=1;m.top=m.floor+2*m.h;b.ro={rake:.18}}
    Q.sp={win:{w:.8,h:1.35,sill:.8,pitch:2.35,style:2},corner:.13,frieze:.16,roofO:{eave:.18,rake:.18,vent:false,attic:{w:.6,h:.95,n:1}}};if(H(1)<.6)Q.sc=pick([[[.3,.05,.033],[.3,.05,.033],RED2,[.06,.06,.06]],[[.2,.27,.35],[.2,.27,.35],RED2,[.3,.05,.04]],[[.42,.42,.4],OFF,RED2,[.2,.04,.03]],[[.15,.095,.055],[.15,.095,.055],RED2,[.3,.05,.04]]],H(2)),Q.wall={code:L.CLAP,col:Q.sc[0],paint:1}
    const x=(m.x0+m.x1)/2;porta(Q,m,x,{style:0,trans:1});mostra(Q,m,x,{w:1.3,h:2.6});Q.after.push(()=>gradini(Q,m,x));ali(Q);fumaiolo(Q,x+.4,(m.z0+m.z1)/2,{a:.6,b_:.55});void W
    if(b)Q.after.push(()=>{})
  },
  // ---- Adirondack camp: dark boards, deep eaves on poles, screened porch
  camp(Q){
    const {m,H,W,D}=Q;m.st=Q.A<75||H(20)<.55?1:1.5;m.h=2.6;m.pitch=.72+.35*H(81);m.ridge=W>D*1.15&&(H(82)<.6||W>D*1.4||W>11.5)?'x':'z';m.top=m.floor+m.h+(m.st>1?1:.15);Q.shutter=H(16)<.25?Q.sc[3]:null;Q.gut=H(26)<.2
    if(m.pitch>1)m.pitch=1
    Q.sp={win:{w:.82,h:1.3,sill:.85,pitch:2.5,style:H(27)<.5?2:3},corner:H(83)<.5?.12:.1,frieze:.16,roofO:{eave:.75,rake:.8,tails:[.17,.11,.065],truss:H(84)<.7?sty(C.LOGWALL,[.22,.14,.08],{seed:200}):null,attic:{w:.8,h:.9,n:H(85)<.4?2:1},vent:false,th:.2}}
    if(H(93)<.3&&Q.wall.code!==L.SHAKE)Q.gableCol={code:L.SHAKE,col:[.9,.82,.74]}
    const r=H(90),dep=2.4+.4*H(86),p=r<.85?strip(Q,dep,4.6):null,x=lerp(m.x0,m.x1,H(98)<.5?.5:.3);porta(Q,m,x,{style:1})
    if(H(91)<.45)ell(Q,2.6,{a:H(92)<.5?0:.35,b:H(92)<.5?.65:1,st:1,roof:'lean',pitch:.3,top:2.45})
    if(p){const scr=H(104)<.45,twig=!scr&&H(105)<.6
      if(m.ridge==='z'&&H(87)<.45){// the main gable runs out over the porch on posts
        m.rb={x0:m.x0,x1:m.x1,z0:m.z0-p,z1:m.z1};portico(Q,{dep:p,noroof:1,coperta:1,h:m.h-.05,posts:'log',rail:twig?'twig':'bal',screen:scr,railposts:1,skirt:H(73)<.5?'stone':'open'})
        Q.after.push(()=>{const {M}=Q,F=lato(Q,m,'f').F,y=m.floor+m.h-.02,w=m.x1-m.x0,s=Q.logS;K.beam(M,K.at(F,0,p-.12,y),K.at(F,w,p-.12,y),.24,s);if(m.top>y+.5)for(const u of [.12,w/2,w-.12])K.beam(M,K.at(F,u,p-.12,y),K.at(F,u,p-.12,m.top),.16,s);for(const u of [.12,w-.12])K.beam(M,K.at(F,u,0,m.top-.08),K.at(F,u,p-.12,m.top-.08),.2,s)});Q.after.push(()=>pali(Q,m,p,m.floor-.04,m.floor+m.h-.1,'log',2.8))}
      else portico(Q,{dep:p,posts:'log',rail:twig?'twig':'bal',screen:scr,skirt:H(73)<.5?'stone':'open',rise:.55,wrapR:H(106)<.2?Math.min(m.z1-m.z0-.3,4):0,hip:0})}
    else Q.after.push(()=>gradini(Q,m,x))
    if(m.ridge==='x'&&W>8)frontespizio(Q,lerp(m.x0,m.x1,H(88)<.5?.5:.68),Math.min(3.8,W*.36),{pitch:.95,rake:.6,truss:Q.sp.roofO.truss,attic:{w:.8,h:1,n:1}});else if(m.st>1&&D>8)Q.after.push(()=>{for(const s of [-1,1])if(H(89+s)<.6)abbaino(Q,m.R,m.top,m.pitch,s,lerp(-m.R.hu,m.R.hu,.55),H(114)<.5?3.2:1.8,H(114)<.5?'shed':'gable',{set:.6})})
    ali(Q);if(H(50)<.7)camineFuori(Q,m.ridge==='x'?(H(51)<.5?'l':'r'):(H(51)<.5?'l':'r'),lerp(m.z0,m.z1,.5),{mat:STONE(Q),wide:1.35,a:.42,b_:.46,cap:'stone'});else stufa(Q,m)
    if(H(85)<.5)terrazza(Q)
  },
  // ---- log house: round logs crossed at the corners
  log(Q){
    const {m,H,W,D}=Q;const honey=H(1)<.6;Q.logCol=honey?pick([[.42,.25,.11],[.36,.2,.09],[.48,.3,.14]],H(2)):pick([[.2,.125,.07],[.15,.1,.06],[.27,.22,.17]],H(2));Q.wall={code:C.LOGWALL,col:Q.logCol,paint:0};Q.brick=false;Q.shutter=null;Q.gut=H(26)<.2
    Q.sc=[Q.logCol,pick([[.06,.12,.075],[.16,.1,.06],[.27,.045,.03]],H(3)),Q.logCol,[.06,.12,.075]];Q.gableCol=H(93)<.5?{code:L.BOARD,col:Q.logCol.map(v=>v*.9),paint:1}:null;Q.sash=Q.sc[1]
    m.st=Q.A<85||H(20)<.4?1:1.5;m.h=2.65;m.pitch=.8+.15*H(81);m.ridge=W>D*1.1?'x':'z';m.top=m.floor+m.h+(m.st>1?.95:0);m.logs=1
    Q.sp={win:{w:.85,h:1.25,sill:.9,pitch:2.6,style:2},corner:0,frieze:0,roofO:{eave:.7,rake:.75,tails:Q.logCol.map(v=>v*.8),attic:{w:.8,h:.95,n:W>7?2:1},vent:false}}
    const p=strip(Q,2.4,4.6),x=lerp(m.x0,m.x1,H(98)<.6?.5:.32);porta(Q,m,x,{style:1});ali(Q)
    if(p)portico(Q,{dep:p,posts:'log',rail:H(105)<.5?'twig':'bal',skirt:'open',rise:.6,hip:0});else Q.after.push(()=>gradini(Q,m,x))
    if(m.ridge==='x'&&m.st>1)abbaini(Q,m,2,1.7,'gable',{set:.6});if(m.ridge==='z'&&m.st>1&&D>8)Q.after.push(()=>abbaino(Q,m.R,m.top,m.pitch,H(87)<.5?1:-1,0,3.4,'shed',{set:.6}))
    camineFuori(Q,H(51)<.5?'l':'r',lerp(m.z0,m.z1,.5),{mat:STONE(Q),wide:1.4,a:.45,b_:.48,cap:'stone'});terrazza(Q)
  },
  // ---- A-frame
  aframe(Q){
    const {m,H,W,D}=Q;m.ridge='z';m.st=1;m.h=2.6;const dep=2.6;if(m.z1-m.z0-dep>6)m.z0+=dep;m.top=m.floor+.35;m.pitch=Math.min(1.75,7.6/(W/2));Q.gut=false;Q.shutter=null
    Q.wall={code:L.BOARD,col:Q.sc[0],paint:1};m.frieze=0;Q.sp={win:{w:.9,h:1.2,sill:.9,pitch:2.6,style:4},corner:0,frieze:0,roofO:{eave:.25,rake:1.1,noend:[-1,1],th:.24}}
    m.win={w:.8,h:.1,sill:5,pitch:9};porta(Q,m,(m.x0+m.x1)/2+.0,{style:1});m.doors.length=0
    {const w=lato(Q,m,'b');pianerottolo(Q,m,'b',w.c0+w.dir*(W/2+.9),{wood:true})}
    // both gables are drawn here: glass from the floor to the collar in front
    Q.after.push(()=>{const {M,T}=Q,hv=W/2,rise=hv*m.pitch;for(const s of ['f','b']){const F=lato(Q,m,s).F,xl=y=>hv*(y-m.top)/rise,f=(...p)=>M.face(p.map(([u,y])=>K.at(F,u,0,y)),p.flat(),Q.W,[F.nx,0,F.nz]),y0=m.top,hs=[],fr=s==='f'
        const row=(y,h,cs,ww,kind,st)=>{for(const c of cs){const lim=xl(y+h)+ww/2+.12;if(Math.abs(c)<hv-lim)hs.push({u0:hv+c-ww/2,u1:hv+c+ww/2,v0:y,v1:y+h,kind,style:st,col:Q.sc[3],cw:.09})}}
        f([0,y0],[W,y0],[hv,y0+rise])
        const G=K.frame(F.ox+F.nx*.05,F.oz+F.nz*.05,F.tx,F.tz,F.nx,F.nz);if(fr){row(m.floor+.02,2.1,[0],1.0,'door',1);row(m.floor+.1,2,[-1.35,1.35],1.35,'win',4);row(m.floor+2.75,1.5,[-.62,.62],1.05,'win',4);row(m.floor+4.7,.95,[0],.9,'win',4)}else{row(m.floor+.02,2.05,[.9],.9,'door',1);row(m.floor+.9,1.1,[-.9],1,'win',4);row(m.floor+3.1,1.1,[0],.9,'win',4)}
        for(const h of hs)K.opening(M,G,{...h,depth:.04},Q.W,Q.ctx)
        for(const e of [-1,1]){const a=K.at(F,hv+e*(hv-.1),.03,y0-.12),c=K.at(F,hv,.03,y0+rise-.3);K.beam(M,a,c,.18,T,.05)}}
      if(!Q.far){const F=lato(Q,m,'f').F;const e=(m.floor+2.62-m.top)/m.pitch+.12;K.box(M,F,e,W-e,0,.05,m.floor+2.42,m.floor+2.62,T,'ftd')}})
    const z=m.z0,room=Q.room,dd=Math.min(dep,z>.5?dep:Math.max(1.6,room-1));if(Q.lim&&z<.5&&room<3)Q.after.push(()=>gradini(Q,m,Q.dx));else Q.after.push(()=>{const S=K.tavolato(Q.H(89)*.66,{seed:6});loggia(Q,[{a:[m.x0+.3,z],b:[m.x1-.3,z],n:[0,-1]}],{dep:dd,floor:m.floor-.04,ground:Q.g0,base:Q.base,noroof:1,railposts:1,rail:'always',posts:'square',skirt:'open',deckS:S,steps:[{seg:0,at:(m.x1-m.x0)*.5-.3,w:1.4,room:Q.lim?(z>.5?room:room-dd):9}]})})
    Q.dx=(m.x0+m.x1)/2;stufa(Q,m)
  },
  // ---- Adirondack lodge: stone below, logs and shingles above, gable after gable
  lodge(Q){
    const {m,H,W,D}=Q;m.st=Q.A>260||H(20)<.4?2:1.5;m.h=2.9;m.pitch=.82;m.ridge=W>=D*.85?'x':'z';m.top=m.floor+(m.st===2?2*m.h:m.h+1.1);Q.gut=false;Q.shutter=null
    if(Q.wall.code===L.CLAP&&H(3)<.5)Q.wall={code:L.LUMBER,col:Q.sc[0],paint:1};Q.gableCol={code:L.SHAKE,col:[.88,.78,.68]};const tr=sty(C.LOGWALL,[.23,.145,.085],{seed:200});Q.roof=Q.metal?Q.roof:{code:L.SLATE,col:[.13,.135,.12],paint:1}
    Q.sp={win:{w:.92,h:1.5,sill:.75,pitch:2.6,style:2,group:H(97)<.5?2:0},corner:.16,frieze:.2,roofO:{eave:.85,rake:.9,tails:[.17,.11,.065],truss:tr,attic:{w:.85,h:1.1,n:2},vent:false}}
    if(H(84)<.65)m.B=sty(STONE(Q),PIETRA,{g:Q.g0,e:m.floor+1.2,k:1.2}),m.wains=m.B
    const w=m.x1-m.x0,x=(m.x0+m.x1)/2,p=strip(Q,2.8,6)
    if(m.ridge==='x'){const n=w>22?3:w>13?2:1;for(let i=0;i<n;i++){const t=n===1?.5:n===2?(i?.82:.18):(i+.5)/n,gw=Math.min(5.4,w*.32);if(n===2&&!p||n===1)frontespizio(Q,lerp(m.x0,m.x1,t),gw,{pitch:1,rake:.75,truss:tr,attic:{w:.85,h:1.2,n:2}});else frontespizio(Q,lerp(m.x0,m.x1,t),gw,{pitch:1,rake:.75,truss:tr,attic:{w:.85,h:1.2,n:2}})}
      if(w>16)abbaini(Q,m,2,1.7,'shed',{at:[-w*.12,w*.12],set:.7})
      if(H(114)<.8)abbaini(Q,m,Math.max(2,Math.round(w/4.5)),1.8,'shed',{back:1,set:.7})}
    porta(Q,m,x,{style:1,w:1.5,lights:1,h:2.15})
    if(p){portico(Q,{dep:p,posts:'log',rail:'twig',skirt:'stone',rise:.7,pitch:2.9,sw:2.4,hip:0,wrapR:H(106)<.4?Math.min(m.z1-m.z0-.4,6):0,noroof:0})}else Q.after.push(()=>gradini(Q,m,x))
    ali(Q);camineFuori(Q,'l',(m.z0+m.z1)/2,{mat:STONE(Q),wide:1.6,a:.55,b_:.5,cap:'stone'});fianchi(Q,{dorm:'shed',ro:{truss:tr}});if(w>15)fumaiolo(Q,lerp(m.x0,m.x1,.68),(m.z0+m.z1)/2,{mat:STONE(Q),a:.6,b_:.55,cap:'stone'});terrazza(Q)
  },
  // ---- the old summer hotel or boarding house: galleries the whole length
  inn(Q){
    const {m,H,W,D}=Q,shape=H(20);m.st=Math.min(3,Q.levels||(Q.A>650&&shape<.6?3:2));m.h=2.95;m.pitch=.55+.12*H(81);m.ridge=W>=D*.85?'x':'z';m.roof=H(82)<.3?'hip':'gable';m.top=m.floor+m.st*m.h+.15;Q.gut=true
    const white=H(1)<.7;if(!Q.brick&&white){Q.sc=[[.74,.73,.69],OFF,[.74,.73,.69],pick([[.05,.1,.06],[.035,.035,.035],[.2,.04,.03],[.07,.12,.2]],H(2))];Q.wall={code:L.CLAP,col:Q.sc[0],paint:1}}
    Q.shutter=H(16)<.7?Q.sc[3]:null;Q.sp={win:{w:.86,h:1.65,sill:.62,pitch:2.45,style:1,side:2.6},corner:.2,frieze:.42,brackets:H(83)<.5,roofO:{eave:.55,rake:.42,heave:.7,returns:H(92)<.6,attic:{w:.76,h:1.2,n:2}}}
    const dep=2.5,p=strip(Q,dep,6),w=m.x1-m.x0,x=(m.x0+m.x1)/2;porta(Q,m,x,{style:1,w:1.5,lights:1,trans:1,h:2.2});if(H(91)<.5&&D>12)ell(Q,D*.3,{a:.3,b:.75,st:m.st,roof:m.roof==='hip'?'hip':'gable',pitch:m.pitch*.8,top:m.st*m.h})
    // the centre breaks forward under a cross gable; the galleries run past it
    const c=m.ridge==='x'&&m.roof==='gable'
    if(c&&H(84)<.8)frontespizio(Q,x,Math.min(6.2,w*.3),{pitch:.85,attic:{w:.8,h:1.3,n:2},returns:1,rake:.45})
    if(p){const o={dep:p,posts:H(103)<.45?'square':H(103)<.8?'turn':'round',vic:H(103)>.3&&H(103)<.8,hip:1,pitch:2.7},wr=H(106)<.7?Math.min(m.z1-m.z0-.3,D):0,tiers=m.st>1&&H(85)<.75
      const sr=(st_,k)=>[{seg:wr?1:0,at:x-m.x0,w:2.4,room:Q.room-(m.z0===0?p:0)}]
      const segs=wr?[{a:[m.x0,m.z0+wr*.55],b:[m.x0,m.z0],n:[-1,0]},{a:[m.x0,m.z0],b:[m.x1,m.z0],n:[0,-1]},{a:[m.x1,m.z0],b:[m.x1,m.z0+wr*.55],n:[1,0]}]:[{a:[m.x0,m.z0],b:[m.x1,m.z0],n:[0,-1]}]
      if(tiers)for(let i=0;i<Math.max(1,Math.floor((w-3)/5));i++)(m.doors??=[]).push({side:'f',at:lerp(m.x0,m.x1,(i+.5)/Math.max(1,Math.floor((w-3)/5))),k:1,style:1})
      Q.after.push(()=>{loggia(Q,segs,{...o,base:Q.base,ground:Q.g0,floor:m.floor-.04,skirt:'lattice',steps:sr(),rise:.55,noroof:tiers,h:tiers?m.h-.36:2.7,railposts:tiers?1:0,galley:1})
        if(tiers){for(const s of segs)colonnato(Q,m,s,p,m.floor-.04,m.floor+m.h-.44,o.posts,2.7);loggia(Q,segs,{...o,up:1,base:Q.base,ground:Q.g0,floor:m.floor+m.h-.04,h:2.45,rise:.42,steps:[],rail:'bal'})}})
      ;(Q.falde??=[]).push({segs,dep:p,r:tiers?.42:.55,y:tiers?m.floor+m.h-.04+2.45+.2+.42:m.floor-.04+2.7+.2+.55})
      Q.porchAt={m,x0:m.x0,x1:m.x1,z:m.z0,dep:p}}
    else if(Q.room>3)tempietto(Q,m,x,{w:3.8,d:1.8,top:'balcony'});else{mostra(Q,m,x,{ped:1,w:2.2});Q.after.push(()=>gradini(Q,m,x))}
    if(m.roof==='gable'&&c){const n=Math.max(2,Math.round(w/3.6));abbaini(Q,m,n,1.45,'gable',{set:.8,at:Array.from({length:n},(_,i)=>-w/2+w*(i+.5)/n).filter(u=>Math.abs(u)>Math.min(6.2,w*.3)/2+.9||H(84)>=.8)});abbaini(Q,m,n,1.45,'gable',{set:.8,back:1})}
    else if(m.ridge==='z'&&m.roof==='gable')fianchi(Q,{ro:{returns:H(92)<.6?1:0}})
    else if(m.roof==='hip')Q.after.push(()=>{const n=Math.max(1,Math.round(w/5));for(let i=0;i<n;i++)dormeH(Q,m.R,m,m.R.sf*(m.ridge==='x'?1:1),-w/2+w*(i+.5)/n,1.7)})
    if(H(86)<.55)Q.after.push(()=>belvedere(Q,x,(m.z0+m.z1)/2,m.yr-.5,2.2,1));ali(Q);const zc=(m.z0+m.z1)/2;for(const t of w>18?[.14,.42,.86]:[.16,.84])fumaiolo(Q,lerp(m.x0,m.x1,t),zc+.7,{a:.4,b_:.55})
  },
  // ---- mobile home on blocks behind its skirting
  mobile(Q){
    const {m,H,W,D}=Q;m.ridge=W>=D?'x':'z';m.st=1;m.h=2.45;m.pitch=.16+.12*H(81);m.top=m.floor+2.4;Q.gut=false;Q.roof=H(12)<.55?{code:L.METAL,col:[.55,.56,.56],paint:1}:{code:L.SLATE,col:[.17,.165,.16],paint:1}
    const c=pick([[[.72,.71,.67],[.2,.28,.36]],[[.66,.6,.46],[.3,.2,.12]],[[.6,.63,.62],[.1,.2,.14]],[[.72,.71,.67],[.3,.05,.04]]],H(2));Q.sc=[c[0],OFF,c[1],c[1]];Q.wall={code:L.CLAP,col:c[0],paint:1};Q.found=[C.LATTICE===36&&H(11)<.3?L.BLOCK:L.METAL,[.55,.55,.53]]
    Q.sp={win:{w:.85,h:.95,sill:1.05,pitch:2.7,style:0,side:3.4},corner:.07,frieze:.1,roofO:{eave:.18,rake:.12,vent:false,th:.12}}
    m.band=0;const x=lerp(m.x0,m.x1,W>=D?.36:.5);porta(Q,m,x,{style:1,w:.86,h:1.95})
    const S=K.tavolato(Q.H(89)*.66,{seed:4}),w=2.6+1.4*H(84),dep=1.8,s0=Math.max(m.x0,x-w/2),s1=Math.min(m.x1,s0+w)
    if(Q.room>(Q.lim?3:2.4))Q.after.push(()=>loggia(Q,[{a:[s0,m.z0],b:[s1,m.z0],n:[0,-1]}],{dep,floor:m.floor-.04,ground:Q.g0,base:Q.base,noroof:H(85)<.45,railposts:1,rail:'always',posts:'square',skirt:'open',h:2.1,rise:.2,eave:.15,deckS:S,steps:[{seg:0,at:(s1-s0)*.7,w:1.1,room:Q.lim?Q.room-dep:9}]}))
    else Q.after.push(()=>gradini(Q,m,x));ali(Q)
  },
  // ---- barns
  barn(Q){
    const {m,H,W,D,A}=Q,pole=A>110&&H(20)<.22,old=!pole&&H(14)<.42;m.ridge=W>=D?'x':'z';m.st=1;m.h=4.2;Q.gut=false;Q.barn=1
    const red=wpick([[4,[.3,.05,.033]],[2,[.36,.075,.05]],[1.2,[.72,.71,.67]],[.7,[.2,.13,.08]]],H(15));Q.sc=[red,OFF,red,red]
    if(pole){Q.wall={code:L.METAL,col:pick([[.32,.06,.04],[.12,.2,.14],[.55,.55,.52],[.2,.26,.33]],H(15)),paint:1};Q.found=[L.CONCRETE];Q.roof={code:L.METAL,col:[.5,.51,.52],paint:1};m.pitch=.33;m.top=m.floor+3.8}
    else{Q.wall=old?{code:L.BARN,col:[1.05,1.02,.98],paint:0}:{code:L.BOARD,col:red,paint:1};Q.found=[STONE(Q),[1,1,1],1];m.pitch=.8+.25*H(81);m.top=m.floor+3.9+.5*H(18)
      Q.roof=H(16)<.45?{code:L.CORR,col:[1,.95,.9]}:H(16)<.8?{code:L.METAL,col:pick([[.42,.43,.44],[.3,.07,.045],[.06,.15,.09]],H(17)),paint:1}:{code:L.SLATE,col:[.15,.145,.14],paint:1}}
    const gam=!pole&&H(82)<.5,sag=old?.18+.3*H(83):0;if(gam){m.roof='gambrel';m.ro={sag,eave:.35,rake:.4,k:.46,p0:1.6,p1:.55}}
    Q.sp={win:{w:.62,h:.72,sill:1.8,pitch:3.6,style:3,side:3.8,edge:1},corner:old?0:.18,frieze:old?0:.16,roofO:{eave:.35,rake:.38,sag,vent:false,attic:null}}
    // the big doors: on the eave side of an English barn, in the gable of others
    const fr=m.ridge==='z'||H(84)<.4,ds=Math.min(3.8,(m.ridge==='z'?W:W)*.42),x=(m.x0+m.x1)/2+(H(85)-.5)*W*.2;void fr
    m.doors=[{side:'f',at:x,w:ds,h:Math.min(3.2,m.top-m.floor-.4),kind:'barn',style:3,col:old?[.32,.29,.25]:Q.sc[0],trim:old?[.3,.27,.23]:OFF}];Q.dx=x
    if(A>90&&H(86)<.6){// a lean-to down one side
      const s=H(87)<.5,b={id:Q.nid++,z0:m.z0+.8,z1:m.z1-.5,floor:m.floor,h:2.6,st:1,roof:'lean',hs:s?'r':'l',pitch:.32,wing:true,win:{w:.6,h:.6,sill:1.2,pitch:3,style:3}},wd=Math.min(3.2,W*.28);if(W-wd>5.5&&m.ridge==='z'){if(s){b.x0=m.x0;b.x1=m.x0+wd;m.x0+=wd}else{b.x1=m.x1;b.x0=m.x1-wd;m.x1-=wd}b.top=b.floor+2.2;Q.blocks.push(b);m.doors[0].at=Q.dx=(m.x0+m.x1)/2}}
    ali(Q,{each:b=>{b.pitch=m.pitch*.85;b.ro={sag:sag*.5}}})
    Q.after.push(()=>{const {M,T,X}=Q,R=m.R,e=m.ridge==='z'?-1:(H(88)<.5?-1:1),a=[R.x+R.tx*e*R.hu,R.z+R.tz*e*R.hu],F=K.frame(a[0],a[1],R.nx,R.nz,R.tx*e,R.tz*e),yh=m.top+.1,hw=.85,tr=old?sty(C.TRIM,[.3,.27,.23]):T
      // the hay door in the gable under its hood and beam; white cross-buck
      if(!pole&&R.hv>2.6){K.opening(M,K.frame(F.ox+F.nx*.09,F.oz+F.nz*.09,F.tx,F.tz,F.nx,F.nz),{u0:-hw,u1:hw,v0:yh,v1:yh+1.7,kind:'barn',style:3,col:old?[.3,.27,.23]:Q.sc[0],trim:tr.col,depth:.03},Q.W,Q.ctx);if(!Q.far)K.beam(M,K.at(F,0,-.2,m.yr-.42),K.at(F,0,1.25,m.yr-.42),.16,tr)
        // hay hood: the ridge carried out in a small prow
        const RS={...Q.R_,g:-1e4,e:1e4},rk=.36,p=gam?.55:m.pitch;for(const s of [-1,1])M.face([K.at(F,s*1.15,rk,m.yr-1.15*p),K.at(F,0,1.35,m.yr-.02),K.at(F,0,rk,m.yr)],[0,0,1,1,0,1.2],RS,[F.tx*s,1,F.tz*s])}
      if(H(89)<.55&&A>70)lanternino(Q,R,m.yr,old?tr:T)
      scala(Q)
      if(!Q.far&&X)for(const t of [-.8,0,.8])if(H(90)<.5){const c=[R.x+R.tx*R.hu*t,R.z+R.tz*R.hu*t],y=m.yr+(sag?-sag*(1-t*t):0);shaft(X,c[0],c[1],y,y+1.1,.012,.006,sty(C.DARK,[.2,.2,.2]),4);shaft(X,c[0],c[1],y+.5,y+.62,.05,.05,sty(C.TRIM,[.2,.35,.45]),6,true)}
      if(!pole&&A>120&&H(91)<(Q.town?.25:.6))silo(Q,m)
    })
  },
  // ---- garages and carriage barns
  garage(Q){
    const {m,H,W,D,A}=Q,r=H(20);m.st=1;m.h=2.5;m.pitch=.5+.35*H(81);m.ridge=H(82)<.62||W<D?'z':'x';if(W>D*1.7)m.ridge='x';{const u=[.2,.5,.8].map(a=>Q.gy(K.at(Q.HF,W*a,.1,0),Q.g0));m.floor=Q.floor=Math.max(Q.g0,(u[0]+u[1]+u[2])/3,Math.max(...u)-.25)+.14}Q.gut=H(26)<.35
    if(H(1)<.5)Q.sc=wpick(SCHEMES[Q.region==='adirondack'?'camp':'plain'],H(2)),Q.wall={code:H(3)<.3?L.BOARD:L.CLAP,col:Q.sc[0],paint:1};if(H(3)>.86)Q.wall={code:L.BLOCK,col:[1,1,1],paint:0}
    const loft=A>38&&r<.35;m.top=m.floor+(loft?3.1:2.55);if(loft)m.pitch=Math.max(m.pitch,.85);if(m.ridge==='z'&&W<7.5&&r>.85)m.roof='hip',m.pitch=.55
    Q.sp={win:{w:.7,h:.85,sill:1.1,pitch:3.4,style:3,side:3},corner:.12,frieze:.16,roofO:{eave:.3,rake:.26,vent:!loft,attic:loft?{w:.8,h:1,n:1}:null}};Q.shutter=null
    const n=W>5.4?Math.min(3,Math.max(1,Math.floor((W-.6)/3))):1,old=H(83)<.35;m.doors=[]
    for(let i=0;i<n;i++)m.doors.push({side:'f',at:lerp(m.x0,m.x1,(i+.5)/n),w:Math.min(2.6,W/n-.55),h:2.1,kind:old?'barn':'garage',style:old?3:2,col:H(84)<.6?OFF:Q.sc[3],trim:Q.sc[1]});Q.dx=(m.x0+m.x1)/2
    if(D>4){const s=H(85)<.5?'l':'r',at=lerp(m.z0,m.z1,.3),w=lato(Q,m,s);if(Q.gy(K.at(w.F,(at-w.c0)*w.dir,.9,0),m.floor)<m.floor+.12)retro(Q,m,s,at,{w:.86,h:2})}
    ali(Q,{each:b=>{b.floor=m.floor;b.st=1;b.top=m.top-.35;b.pitch=Math.min(b.pitch,.45)}})
    Q.after.push(()=>{const {M,X}=Q,F=lato(Q,m,'f').F;if(!Q.far)K.box(M,F,-.05,W+.05,0,.9,Q.g0-.2,m.floor-.03,sty(L.CONCRETE,[1,1,1]),'flrt')
      if(X&&m.ridge==='z'&&m.roof==='gable'&&H(261)<.4){K.fa.faretti(K.strati(null,X,F,W/2,.1),K,F,W/2,0,m.top+.32,{seed:Math.floor(H(262)*229)});Q.lamps.push(K.at(F,W/2,.2,m.top+.28))}else if(X)for(const u of n>1?[W/2]:[.3,W-.3]){lampada(Q,F,u,m.floor+2.3)};scala(Q);if(loft&&!Q.far&&m.ridge==='z'&&H(86)<.5)K.beam(M,K.at(F,W/2,-.1,m.yr-.35),K.at(F,W/2,.9,m.yr-.35),.13,Q.T)})
    if(H(87)<.3)Q.after.push(()=>lanternino(Q,m.R,m.yr,Q.T,.45))
  },
  shed(Q){
    const {m,H,W,D,A}=Q,r=H(14);m.st=1;m.h=2.1;m.floor=Q.floor=Math.min(Q.g1+.14,Q.g0+.9);Q.gut=false;m.ridge=W>=D?'x':'z';m.pitch=.55+.35*H(81);m.top=m.floor+(A>40?2.6:2.05);Q.shutter=null
    if(r<.35)Q.wall={code:L.BARN,col:[1,.98,.95],paint:0};else if(r<.5)Q.wall={code:L.LUMBER,col:[.8,.72,.62],paint:0};else Q.wall={code:L.BOARD,col:wpick([[3,[.3,.05,.033]],[2,[.42,.42,.4]],[2,[.15,.095,.055]],[1,[.06,.12,.075]],[2,[.7,.69,.65]]],H(2)),paint:1}
    Q.sc=[Q.wall.col,r<.5?[.3,.26,.21]:OFF,Q.wall.col,Q.wall.col];if(H(16)<.5)Q.roof={code:L.CORR,col:[1,.95,.9]};const lean=H(82)<.3,gam=!lean&&H(82)>.8;Q.found=[L.BLOCK]
    if(lean){m.roof='lean';m.hs='b';m.pitch=.25;m.ro={high:1}}else if(gam){m.roof='gambrel';m.ro={k:.5,p0:1.5,p1:.5,eave:.2,rake:.2}}
    Q.sp={win:{w:.55,h:.6,sill:1.05,pitch:3,style:3,side:2.8,edge:.4},corner:r<.5?0:.1,frieze:0,roofO:{eave:.2,rake:.2,vent:false,attic:null}};m.frieze=0
    const s=W>1.6?'f':'l',at=s==='f'?(m.x0+m.x1)/2:(m.z0+m.z1)/2;m.doors=[{side:s,at,w:Math.min(1.5,(s==='f'?W:D)-.5),h:Math.min(1.9,m.top-m.floor-.12),kind:'barn',style:3,col:Q.wall.paint?Q.wall.col:[.4,.36,.31],trim:Q.sc[1]}];Q.dx=at;ali(Q)
    if(Q.type==='shed')Q.after.push(()=>{if(Q.far)return
      const w=lato(Q,m,s),c=(at-w.c0)*w.dir,l=m.doors[0].w+.15,g=Q.gy(K.at(w.F,c,1,0),Q.g0),S=K.tavolato(.2,{seed:6})
      if(m.floor-g>.55)K.steps(Q.M,w.F,c,l,0,m.floor-.03,g,S,null,{X:Q.X,room:Q.lim?avanti(w.F,c-.7,c+.7,Q.lim,5):9});else if(m.floor-g>.1){const q=scivolo(K,Q.M,w.F,c,l,m.floor-.02,S);if(q)posa(q)}})
  }
}
const RED2=[.3,.05,.033]

Object.assign(STILI,negozi({strip,ell,wing,ali,portico,abbaini,frontespizio,fumaiolo,retro}))

// ---- pieces the styles share
// posts for a porch whose roof belongs to the house (or to the storey above)
function pali(Q,m,dep,y0,y1,kind='square',pitch=2.6){colonnato(Q,m,{a:[m.x0,m.z0],b:[m.x1,m.z0],n:[0,-1]},dep,y0,y1,kind,pitch)}
function colonnato(Q,m,s,dep,y0,y1,kind,pitch=2.6){
  const {M,X,T,HF,far}=Q,l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),t=[(s.b[0]-s.a[0])/l,(s.b[1]-s.a[1])/l],n=Math.max(1,Math.round(l/pitch)),wx=v=>[HF.tx*v[0]-HF.nx*v[1],HF.tz*v[0]-HF.nz*v[1]]
  const o=K.at(HF,s.a[0],-s.a[1],0),tt=wx(t),nn=wx(s.n),F=K.frame(o[0],o[2],tt[0],tt[1],nn[0],nn[1])
  for(let i=0;i<=n;i++){const u=.11+(l-.22)*i/n,c=K.at(F,u,dep-.12,0)
    if(far){K.box(M,F,u-.08,u+.08,dep-.2,dep-.04,y0,y1,T,'fblr');continue}
    if(kind==='log')shaft(M,c[0],c[2],y0-.1,y1,.12,.1,Q.logS,7)
    else if(kind==='taper'){const p=Q.pier||Q.B,h=y0+1.02;K.box(M,F,u-.24,u+.24,dep-.36,dep+.12,Math.min(Q.base+.3,y0),h,p,'fblr');K.box(M,F,u-.29,u+.29,dep-.41,dep+.17,h,h+.07,sty(L.CONCRETE,[.95,.93,.9]),'fblrtd');taper(M,F,u,dep-.12,h+.07,y1,.19,.19,.12,.12,T,false)}
    else if(kind==='round'){shaft(M,c[0],c[2],y0+.1,y1-.12,.14,.115,T,8);K.box(M,F,u-.17,u+.17,dep-.29,dep+.05,y0,y0+.1,T,'fblrt');K.box(M,F,u-.15,u+.15,dep-.27,dep+.03,y1-.12,y1,T,'fblrd')}
    else{K.box(M,F,u-.085,u+.085,dep-.205,dep-.035,y0,y1,T,'fblr');if(X){K.box(X,F,u-.115,u+.115,dep-.235,dep-.005,y0,y0+.2,T,'fblrt');K.box(X,F,u-.12,u+.12,dep-.24,dep,y1-.18,y1-.1,T,'fblrtd')}}
  }
}
// knee braces under the rake (bungalows); sotto(u): height of a porch roof in front
function mensole(Q,R,top,pitch,e,sotto=null){
  if(Q.far)return
  const {M,T}=Q,F=K.frame(R.x+R.tx*e*R.hu,R.z+R.tz*e*R.hu,R.nx,R.nz,R.tx*e,R.tz*e)
  for(const t of [-.92,-.46,0,.46,.92]){const u=t*R.hv,y=top+(1-Math.abs(t))*R.hv*pitch-.16;if(sotto&&sotto(u)>y-.62)continue;K.beam(M,K.at(F,u,0,y),K.at(F,u,.62,y),.1,T);K.beam(M,K.at(F,u,.02,y-.55),K.at(F,u,.5,y-.05),.085,T);K.box(M,F,u-.05,u+.05,0,.06,y-.6,y,T,'flrd')}
}
// a hipped or shed dormer sitting on a hip roof's face. s: slope sign of v
function dormeH(Q,R,m,s,uc,w){
  const {M,T}=Q,p=m.pitch,vf=R.hv-1,y0=m.top+1*p-.32,wh=1.15,y1=y0+wh,P=[R.x+R.tx*uc+R.nx*s*vf,R.z+R.tz*uc+R.nz*s*vf],F=K.frame(P[0],P[1],R.tx,R.tz,R.nx*s,R.nz*s),A=(u,o,y)=>K.at(F,u,o,y),n=w>2.6?3:2,ww=Math.min(.72,w/n-.2),hs=[],W=Q.W
  if(R.hv<3||Math.abs(uc)+w/2>R.hu-1.2)return
  for(let i=0;i<n;i++){const c=-w/2+w*(i+.5)/n;hs.push({u0:c-ww/2,u1:c+ww/2,v0:y0+.24,v1:y1-.16,kind:'win',style:0,cw:.06})}
  K.wall(M,F,-w/2,w/2,y0-.25,y1,W,hs,Q.ctx,uc*3);const bk=-(wh+.05)/p;for(const e of [-1,1])M.face([A(e*w/2,0,y0-.25),A(e*w/2,0,y1),A(e*w/2,bk,y1)],[0,y0,0,y1,-bk,y1],W,[F.tx*e,0,F.tz*e])
  const ov=.42,q=.42,r=w/2+ov,yr=y1+r*q,b2=-(yr-m.top-1*p+.32)/p-.05,RS={...Q.R_,g:-1e4,e:1e4}
  M.face([A(-r,ov,y1),A(r,ov,y1),A(0,ov-r,yr)],[0,0,2*r,0,r,r*1.1],RS,[F.nx,2,F.nz]);for(const e of [-1,1])M.face([A(e*r,ov,y1),A(e*r,Math.min(bk,ov-r)-.3,y1),A(0,Math.min(b2,ov-r-.02),yr),A(0,ov-r,yr)],[0,0,3,0,3,r*1.1,r,r*1.1],RS,[F.tx*e,2,F.tz*e])
  K.box(M,F,-r,r,-.02,ov,y1-.16,y1,T,'fd');for(const e of [-1,1])K.box(M,F,e>0?w/2:-r,e>0?r:-w/2,bk,ov,y1-.16,y1,T,'lrd')
}
// a dormer standing in the steep slope of a mansard
function mezzanino(Q,R,s,uc,top){
  const {M,T}=Q,P=[R.x+R.tx*uc+R.nx*s*(R.hv+.31),R.z+R.tz*uc+R.nz*s*(R.hv+.31)],F=K.frame(P[0],P[1],R.tx,R.tz,R.nx*s,R.nz*s),y=top+.55,A=(u,o,h)=>K.at(F,u,o,h),w=.72,h=1.4 /* (the slope lies .19 before the wall at the sill: the glass must stand clear of it) */
  if(Math.abs(uc)>R.hu-.9)return
  K.opening(M,F,{u0:-w/2,u1:w/2,v0:y,v1:y+h,kind:'win',style:1,depth:.12,cw:.1},T,Q.ctx);for(const e of [-1,1])K.box(M,F,e>0?w/2:-w/2-.12,e>0?w/2+.12:-w/2,-.95,.02,y-.12,y+h,T,'flr')
  const RS={...Q.R_,g:-1e4,e:1e4},r=.34;for(const e of [-1,1])M.face([A(e*.62,.14,y+h),A(e*.62,-.95,y+h),A(0,-.95,y+h+r),A(0,.14,y+h+r)],[0,0,1,0,1,.7,0,.7],RS,[F.tx*e,1,F.tz*e]);M.face([A(-.62,.12,y+h-.02),A(.62,.12,y+h-.02),A(0,.12,y+h+r-.03)],[0,0,1,0,.5,.3],T,[F.nx,0,F.nz]);K.box(M,F,-.62,.62,0,.12,y+h-.12,y+h,T,'flrd')
}
// the belvedere of an Italianate; the cupola of an old hotel
function belvedere(Q,x,z,y,w,small){
  const {M,T}=Q,c=K.at(Q.HF,x,-z,0),R={x:c[0],z:c[2],hu:w/2,hv:w/2,tx:Q.HF.tx,tz:Q.HF.tz,nx:-Q.HF.tz,nz:Q.HF.tx},h=small?1.7:2,save=Q.gut;Q.gut=false
  for(const [a,b,n,m] of [[Q.HF.tx,Q.HF.tz,Q.HF.nx,Q.HF.nz],[-Q.HF.tx,-Q.HF.tz,-Q.HF.nx,-Q.HF.nz],[Q.HF.nx,Q.HF.nz,Q.HF.tx,Q.HF.tz],[-Q.HF.nx,-Q.HF.nz,-Q.HF.tx,-Q.HF.tz]]){const F=K.frame(c[0]+n*w/2-a*w/2,c[2]+m*w/2-b*w/2,a,b,n,m),hs=[],k=small?2:3,ww=(w-.5)/k-.14;for(let i=0;i<k;i++){const u=.25+(w-.5)*(i+.5)/k;hs.push({u0:u-ww/2,u1:u+ww/2,v0:y+.55,v1:y+h-.28,kind:'win',style:0,cw:.05,depth:.08})}K.wall(M,F,0,w,y-.6,y+h,small?Q.T:Q.W,hs,Q.ctx,0);if(!Q.far)for(const u of [0,w-.12])K.box(M,F,u,u+.12,0,.04,y,y+h,T,'flr')}
  padiglione(Q,R,y+h,small?.9:.42,{eave:small?.25:.5,brackets:!small});Q.gut=save
  const p=y+h+(w/2+.3)*(small?.9:.42);if(!Q.far)shaft(M,c[0],c[2],p-.2,p+1,.05,.012,T,5)
}
// a louvred cupola with a weathervane astride a ridge
function lanternino(Q,R,yr,T,s=.62){
  const {M,X}=Q,F=K.frame(R.x,R.z,R.tx,R.tz,R.nx,R.nz),y1=yr+1.05*s/.62;if(X&&!Q.far){K.fa.cupola(K.strati(M,X,F,0,0,1),K,F,0,0,yr,{w:2*s,h:1.05*s/.62,pend:Q.m.roof==='gambrel'?.6:Math.min(1.1,Q.m.pitch),trim:T.col,tetto:{...Q.R_,g:-1e4,e:1e4},seed:Math.floor(Q.H(79)*229)});return}
  K.box(M,F,-s,s,-s,s,yr-s*1.1,y1,T,'fblr');if(!Q.far)for(const G of [F,K.frame(R.x,R.z,-R.tx,-R.tz,-R.nx,-R.nz),K.frame(R.x,R.z,R.nx,R.nz,R.tx,R.tz),K.frame(R.x,R.z,-R.nx,-R.nz,-R.tx,-R.tz)])M.face([K.at(G,-s*.7,s+.01,yr+.18),K.at(G,s*.7,s+.01,yr+.18),K.at(G,s*.7,s+.01,y1-.12),K.at(G,-s*.7,s+.01,y1-.12)],[0,0,s*1.4,0,s*1.4,y1-yr-.3,0,y1-yr-.3],sty(C.SHUTTER,T.col.map(v=>v*.55)),[G.nx,0,G.nz],s*14,(y1-yr-.3)*10)
  K.box(M,F,-s-.12,s+.12,-s-.12,s+.12,y1,y1+.1,T,'fblrtd');const k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>K.at(F,a*(s+.1),b*(s+.1),y1+.1)),t=[R.x,y1+.1+s*1.25,R.z];for(let i=0;i<4;i++){const a=k[i],b=k[(i+1)%4];M.face([a,b,t],[0,0,2*s,0,s,s*1.6],{...Q.R_,g:-1e4,e:1e4},[(a[0]+b[0])/2-R.x,1,(a[2]+b[2])/2-R.z])}
  if(X){const d=sty(C.DARK,[.05,.05,.05]),y=t[1]-.08;shaft(X,R.x,R.z,y,y+.95,.016,.012,d,4);const a=Q.H(79)*TAU,G=K.frame(R.x,R.z,Math.cos(a),Math.sin(a));plate(X,G,[[-.42,y+.62],[-.2,y+.72],[.05,y+.68],[.3,y+.86],[.4,y+.8],[.3,y+.62],[-.1,y+.56]],0,d,.008);K.beam(X,K.at(G,-.5,0,y+.55),K.at(G,.5,0,y+.55),.02,d)}
}
// concrete-stave silo with its hoops and dome, beside the barn
function silo(Q,m){
  const {M,H}=Q,s=H(92)<.5,r=1.9+.5*H(93),x=s?m.x0-r-.35:m.x1+r+.35,z=lerp(m.z0,m.z1,.62),c=K.at(Q.HF,x,-z,0);if(Q.ctxAll.occ?.(c[0],c[2],-1)&&K.nearOther?.(c[0],c[2],r))return
  const g=Q.gy(c,Q.g0),h=9+3.5*H(94),n=Q.far?10:18,S=sty(H(95)<.75?L.CONCRETE:L.METAL,H(95)<.75?[1.15,1.12,1.06]:[.32,.4,.45],{paint:H(95)<.75?0:1,g,e:g+h}),d=sty(L.METAL,[.5,.51,.52],{paint:1});shaft(M,c[0],c[2],g-.5,g+h,r,r,S,n)
  if(!Q.far)for(let y=g+.7;y<g+h;y+=.75)shaft(M,c[0],c[2],y,y+.05,r+.025,r+.025,sty(C.DARK,[.16,.13,.11]),n)
  let r0=r+.06,y0=g+h;for(let i=1;i<=5;i++){const a=Math.PI/2*i/5,r1=(r+.06)*Math.cos(a),y1=g+h+r*.85*Math.sin(a);for(let j=0;j<n;j++){const p=(k,q,y)=>[c[0]+Math.cos(TAU*k/n)*q,y,c[2]+Math.sin(TAU*k/n)*q],t=TAU*(j+.5)/n;if(i<5)M.face([p(j,r0,y0),p(j+1,r0,y0),p(j+1,r1,y1),p(j,r1,y1)],[j*.5,y0,j*.5+.5,y0,j*.5+.5,y1,j*.5,y1],d,[Math.cos(t),.8,Math.sin(t)]);else M.face([p(j,r0,y0),p(j+1,r0,y0),[c[0],y1,c[2]]],[0,0,1,0,.5,1],d,[Math.cos(t),2,Math.sin(t)])}r0=r1;y0=y1}
  if(!Q.far){const F=K.frame(c[0],c[2],Q.HF.tx,Q.HF.tz,Q.HF.nx,Q.HF.nz);K.box(M,F,-.38,.38,r-.1,r+.38,g,g+h-.6,sty(L.METAL,[.42,.43,.43],{paint:1}),'flrt')}
}
// a stovepipe through the roof
function stufa(Q,m){Q.after.push(()=>{const X=Q.X;if(!X)return;const x=lerp(m.x0,m.x1,.3),z=lerp(m.z0,m.z1,.6),c=K.at(Q.HF,x,-z,0),y=yMain(Q,m,x,z),d=sty(C.DARK,[.07,.07,.07]);shaft(X,c[0],c[2],y-.2,y+1.35,.1,.1,d,8);shaft(X,c[0],c[2],y+1.42,y+1.55,.19,.05,d,8);shaft(X,c[0],c[2],y+1.3,y+1.42,.11,.11,sty(C.DARK,[.02,.02,.02]),8);Q.stacks.push([c[0],y+1.6,c[2]])})}
// garage doors in a block's street side (carport when open). The slab lies as
// low as the yard before its doors, or no car could ever drive in: well under
// the rooms where the ground falls away there.
function rimessa(Q,b){
  const w=b.x1-b.x0,n=w>5?2:1,f0=b.floor;b.floor=Math.min(f0-.1,Math.max(...[.1,1.1].map(o=>Q.gy(K.at(Q.HF,(b.x0+b.x1)/2,o-b.z0,0),Q.g0)+.1),f0-2.3,Q.base+.3));b.h+=f0-b.floor;b.garage=1;b.blind=['f'];b.doors=[]
  Q.after.push(()=>{if(Q.far)return;const F=lato(Q,b,'f').F;K.box(Q.M,F,.12,w-.12,0,.95,b.floor-.5,b.floor-.03,sty(L.CONCRETE,[1,1,1]),'flrt');posa([[.12,0],[w-.12,0],[w-.12,.95],[.12,.95]].map(([u,o])=>{const p=K.at(F,u,o,0);return [p[0],p[2]]}))})
  for(let i=0;i<n;i++)b.doors.push({side:'f',at:lerp(b.x0,b.x1,(i+.5)/n),w:Math.min(2.55,w/n-.4),h:2.12,kind:'garage',style:2,col:Q.H(68)<.7?OFF:Q.sc[1],trim:Q.sc[1]})
  if(b.top<b.floor+2.5)b.top=b.floor+2.55
  Q.after.push(()=>{if(Q.X){const F=lato(Q,b,'f').F;for(const u of n>1?[.25,w/2,w-.25]:[.25,w-.25])lampada(Q,F,u,b.floor+1.95,Q.H(236)<.5?'barattolo':'lanterna')}})
  Q.garage=b
}
function lampada(Q,F,u,y,tipo=Q.H(233)<.62?'lanterna':Q.H(233)<.86?'barattolo':'globo'){const {X}=Q,o=K.fa.lampada.luce({tipo});K.fa.lampada(K.strati(null,X,F,u,.1),K,F,u,0,y+.1,{tipo,col:tipo==='lanterna'?pick([[.03,.031,.033],[.03,.031,.033],[.09,.06,.03],[.2,.14,.05]],Q.H(234)):undefined,seed:Math.floor(Q.H(235)*200)});Q.lamps.push(K.at(F,u,o[0],y+.1+o[1]))}

// a ladder left leaning on the long side of a barn or a garage
function scala(Q){const {X,H,m}=Q;if(!X||Q.far||H(256)>.4)return;for(const e of H(257)<.5?['l','r']:['r','l']){const w=lato(Q,m,e),s=tratti(Q.blocks,m,w).find(s=>s.state==='open'&&s.u1-s.u0>2.6);if(!s)continue
  const u=H(258)<.5?s.u0+.75:s.u1-.75,c=K.at(w.F,u,.8,0),y=Q.gy(c,Q.g0);if(dentro(c[0],c[2],Q.f.p)||m.top-y<2.95)continue;K.fa.scalaPioli(K.strati(X,X,w.F,u,.4),K,w.F,u,0,y,{h:Math.min(3.4,m.top-y-.95),tipo:H(259)<.55?'legno':'alluminio',seed:Math.floor(H(260)*229)});return}}
// ---- services and life on the walls ------------------------------------
// a mat at the sill and what leans beside it, where there is a porch or a stoop to stand on
function usci(Q,vuoto){const {X,H,m}=Q,{F,c,floor,h}=Q.door,w=(h.u1-h.u0)/2,P=Q.porchAt,y=floor-.04;if(!P&&m.floor-Q.g0<.2)return
  if(H(240)<.8)K.fa.zerbino(K.strati(null,X,F,c,.3),K,F,c,.02,y,{w:Math.min(.8,2*w-.1),seed:Math.floor(H(241)*229)})
  if(P&&H(242)<.42){const u=[1,-1].map(e=>c+e*(w+.62)).find(u=>u+m.x0>P.x0+.3&&u+m.x0<P.x1-.3&&vuoto(u-.2,u+.2,.1,1.45));if(u!=null)K.fa.attrezzi(K.strati(null,X,F,u,.2),K,F,u,0,y,{tipo:H(243)<.7?'scopa':'pala',seed:Math.floor(H(244)*229)})}}
function servizi(Q){
  const {M,X,H,m,T,type}=Q;if(!X||type==='shed'||type==='barn')return
  // the lamp by the door; a wreath, a storm door in front of the old one
  if(Q.door&&type!=='garage'){const {F,c,floor,h}=Q.door,w=(h.u1-h.u0)/2
    // beside the door only where no window, casing or shutter is in the way
    const vuoto=(a,b,y0,y1)=>!(Q.door.hs||[]).some(q=>{if(q===h)return false;const p=q.shutter?(q.u1-q.u0)*.55+.08:.13;return q.u1+p>a&&q.u0-p<b&&q.v1+.1>floor+y0&&q.v0-.08<floor+y1}),acc=[1,-1].map(e=>[.32,.6,.84].map(o=>c+e*(w+o)).find(u=>vuoto(u-.1,u+.1,1.6,2.05))).filter(u=>u!=null)
    if(acc.length)for(const u of Q.kind==='colonial'||Q.kind==='inn'?acc:acc.slice(0,1))lampada(Q,F,u,floor+1.72)
    else{ // no room beside it: over the door; where the shop's board hangs there, beside the board, never before its letters
      let u=c;const y=.12+Math.max(h.v1,...(Q.door.hs||[]).filter(q=>q.u0<c+.1&&q.u1>c-.1&&q.v0<floor+2.6&&q.v0>floor+1.5).map(q=>q.v1)),I=Q.insegna
      if(I&&!I.pali&&y+.26>I.y&&y-.06<I.y+I.h){const a=K.at(lato(Q,m,'f').F,I.x-m.x0,0,0),p=K.at(F,c,0,0),b=c+(a[0]-p[0])*F.tx+(a[2]-p[2])*F.tz,o=I.w/2+.2;if(Math.abs(c-b)<o)u=b+(c<b?-o:o)}
      lampada(Q,F,u,y)}
    if(type!=='shop'&&H(120)<.35){const S=sty(C.LEAF,pick([[.42,.14,.03],[.07,.13,.05],[.45,.28,.05]],H(121)),{seed:12}),n=10;for(let i=0;i<n;i++){const a=TAU*i/n,p=K.at(F,c+Math.cos(a)*.17,-(h.depth??.16)+.06,floor+1.5+Math.sin(a)*.17);K.blob(X,p[0],p[1]-.05,p[2],.06,.1,S,i,.2,2,5,0)}}
    // screen door
    if(type!=='shop'&&H(122)<.4&&w<.6&&!Q.brick){const s=sty(C.TRIM,Q.sc[1]),y=floor;for(const e of [-1,1])K.box(X,F,c+e*w-(e>0?.1:0),c+e*w+(e>0?0:.1),-.02,.02,y+.02,y+2.02,s,'flr');for(const [a,b] of [[.02,.2],[.92,1.04],[1.92,2.03]])K.box(X,F,c-w,c+w,-.02,.02,y+a,y+b,s,'ftd');for(const [a,b] of [[.2,.92],[1.04,1.92]])X.face([K.at(F,c-w+.1,0,y+a),K.at(F,c+w-.1,0,y+a),K.at(F,c+w-.1,0,y+b),K.at(F,c-w+.1,0,y+b)],[0,0,1,0,1,1,0,1],sty(C.SCREEN,[.05,.055,.05]),[F.nx,0,F.nz])}
    // the mailbox by the door in the village, house number plate
    if(type!=='shop'&&(Q.town||Q.region==='suburb')&&vuoto(c-w-.55,c-w-.27,1.2,1.6))K.fa.cassetta(K.strati(null,X,F,c-w-.41,0),K,F,c-w-.41,0,floor+1.25,{seed:Math.floor(H(123)*229)});usci(Q,vuoto);if(type!=='shop'&&vuoto(c+w+.22,c+w+.42,1.4,1.5)){const p=K.at(F,c,0,0),q=K.nearestD(p[0],p[2]),n=q&&civico(q.d,q.l>0?1:-1);if(n)K.fa.numero(K.strati(null,X,F,c,0),K,F,c+w+.34,0,floor+1.42,{n,h:.1,seed:Math.floor(H(237)*200)})}
  }
  // meter, conduit up to the weatherhead, cable and a downlead
  const side=Q.garage?(Q.garage.right?'l':'r'):H(61)<.5?'l':'r',w=lato(Q,m,side),segs=tratti(Q.blocks,m,w).filter(s=>s.state==='open'),s=segs.find(s=>s.u1-s.u0>2)
  if(s){const F=w.F,u=w.dir>0?s.u0+.7:s.u1-.7,y=m.floor,g=sty(C.TRIM,[.48,.49,.48])
    if(!Q.prese?.length){const y0=Q.gy(K.at(F,u,.15,0),Q.g0),a=Math.max(1.35,Math.min(2,y+.95-y0));K.fa.contatore(K.strati(null,X,F,u,.05),K,F,u,0,y0,{h:m.top-.42-y0,m:a,quadroElettrico:H(238)<.6,muro:Q.W,seed:Math.floor(H(239)*200)})}
    // heat pump or condenser on its pad; the hose on its reel
    const q=K.at(F,(s.u0+s.u1)/2+1,.8,0);ingombra(q[0],q[2],.7);const gy=Q.gy(q,Q.g0),uc=(s.u0+s.u1)/2+1
    if(H(63)<(Q.region==='suburb'?.75:.35)&&uc<s.u1-.5){K.box(X,F,uc-.45,uc+.45,.3,1.2,gy-.1,gy+.05,sty(L.CONCRETE,[.9,.88,.85]),'fblrt');K.box(X,F,uc-.38,uc+.38,.38,1.12,gy+.05,gy+.85,sty(C.TRIM,[.5,.51,.49]),'fblrt');K.box(X,F,uc-.36,uc+.36,.37,1.13,gy+.12,gy+.76,sty(C.LATTICE,[.26,.26,.26],{seed:1}),'fblr')}
    if(H(124)<.4){ // the garden hose in two rounds on its bracket, the end hanging down to the grass
      const h=u-(w.dir>0?-1.1:1.1),S=sty(C.DARK,[.035,.085,.045]),I=sty(C.DARK,[.11,.11,.11]),A=(t,r,o)=>K.at(F,h+Math.cos(t)*r,o,y+.45+Math.sin(t)*r),g=Q.gy(K.at(F,h,.2,0),Q.g0)+.02
      if(y+.45-g>.7&&y+.45-g<1.7)K.fa.gomma(K.strati(null,X,F,h,.1),K,F,h,0,y+.45,{terra:y+.45-g,muro:Q.W,seed:Math.floor(H(245)*229)});else{
      K.box(X,F,h-.1,h+.1,0,.02,y+.35,y+.56,I,'flrtd');K.box(X,F,h-.07,h+.07,.02,.17,y+.4,y+.54,I,'flrtd')
      for(const [r,o] of [[.165,.06],[.185,.11]])for(let i=0;i<9;i++)K.beam(X,A(TAU*i/9,r,o),A(TAU*(i+1)/9,r,o),.045,S)
      if(y-g<1.4){const c=[[.185,.11,y+.45],[.2,.12,(y+g)/2+.12],[.16,.2,g],[-.12,.36,g]].map(q=>K.at(F,h+q[0],q[1],q[2]));for(let i=1;i<4;i++)K.beam(X,c[i-1],c[i],.03,S)}}}
  }
  // the dish under the eave
  if(s&&H(232)<.3){const F=w.F,u=w.dir>0?s.u1-.6:s.u0+.6,y=m.top-.75,g=sty(C.TRIM,[.55,.55,.53]);if(!K.fa.parabola(K.strati(null,X,F,u,.3),K,F,u,0,y-.25,{muro:Q.W,seed:Math.floor(H(246)*229)})){const c=K.at(F,u,.42,y),ax=[F.nx*.6-.35,.65,F.nz*.6+.3],l=Math.hypot(...ax),a=ax.map(v=>v/l),e1=[a[2],0,-a[0]],el=Math.hypot(e1[0],e1[2]);e1[0]/=el;e1[2]/=el;const e2=[a[1]*e1[2],a[2]*e1[0]-a[0]*e1[2],-a[1]*e1[0]],p=(t,r,d)=>[0,1,2].map(i=>c[i]+(e1[i]*Math.cos(t)+e2[i]*Math.sin(t))*r+a[i]*d)
    K.beam(X,K.at(F,u,0,y),c,.045,g);K.beam(X,c,p(-Math.PI/2,.12,.36),.02,g);for(let i=0;i<9;i++){const q=TAU*i/9,r=TAU*(i+1)/9;for(const z of [1,-1])X.face([c,p(q,.3,.07),p(r,.3,.07)],[0,0,1,0,.5,1],g,a.map(v=>v*z))}}}
  // roof furniture: vent stacks, box vents, a dish, now and then panels
  const R=m.R;if(R&&m.roof==='gable'&&type!=='garage'){const s_=R.sf||1,yA=v=>m.top+(R.hv-Math.abs(v))*m.pitch,at=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],d=sty(C.DARK,[.13,.13,.13])
    const falda=(u,v)=>{const c=at(u,v),e=Math.sign(v)||1;return K.frame(c[0],c[1],R.tx,R.tz,R.nx*e,R.nz*e)}
    {const b=-s_*R.hv*.4,G=falda((H(57)-.5)*R.hu,b);K.fa.sfiato(K.strati(null,X,G,0,0),K,G,0,0,yA(b),{pend:m.pitch,h:.36+.2*H(247),seed:Math.floor(H(57)*229)})}
    for(let k=0;k<(H(58)<.5?2:1);k++){const b=-s_*R.hv*.2,G=falda(-R.hu*.5+R.hu*k*.6,b);K.fa.torretta(K.strati(null,X,G,0,0),K,G,0,0,yA(b),{pend:m.pitch,tipo:H(248)<.22?'girante':'quadra',seed:Math.floor(H(249)*229)})}
    if(H(125)<(Q.region==='suburb'?.12:.05)&&R.hv>3){// solar panels on the slope that sees the south
      const s=R.nz>0?1:-1,n=Math.max(2,Math.floor(R.hu*1.3/1.04)),nl=Math.hypot(1,m.pitch),S=sty(C.SOLAR,[.012,.018,.04],{seed:0}),al=sty(C.TRIM,[.35,.36,.37])
      for(let r=0;r<Math.min(2,Math.floor(R.hv*.75*nl/1.7));r++)for(let i=0;i<n;i++){const u=-n*.52+i*1.04,v0=R.hv-.55-r*1.74/nl,v1=v0-1.68/nl,P=(uu,v,l=.09)=>{const c=at(uu,s*v);return [c[0]+R.nx*s*l*m.pitch/nl,yA(v)+l/nl,c[1]+R.nz*s*l*m.pitch/nl]}
        X.face([P(u,v0),P(u+1.0,v0),P(u+1.0,v1),P(u,v1)],[0,0,1,0,1,1.68,0,1.68],S,[R.nx*s*m.pitch,1,R.nz*s*m.pitch]);X.face([P(u,v0,0),P(u+1.0,v0,0),P(u+1.0,v0),P(u,v0)],[0,0,1,0,1,.1,0,.1],al,[R.nx*s,0,R.nz*s])}}
  }
  // a cellar bulkhead by the back door of the old ones
  if(Q.region!=='suburb'&&/farm|gabled|greek|gothic|salt|four|queen/.test(Q.kind)&&H(66)<.5){const b=Q.blocks.find(b=>b.back)||m,w=lato(Q,b,'b'),libero=u=>u>.9&&u<w.len-.9&&!Q.buche?.some(([k,p,q])=>k===b.id+'b'&&p<u+1.02&&q>u-1.02)&&Math.abs(u-w.len*.3)>1.9&&Math.abs(u-w.len*.7)>1.9,u=[.5,.44+.12*H(65),.12,.88].map(k=>w.len*k).find(libero)??-1,F=w.F,y=Q.gy(K.at(F,u,1.5,0),Q.g0),yt=b.floor-.05
    if(u<0);else if(yt-y>.42&&yt-y<1.5&&w.len>3)K.fa.cantina(K.strati(X,X,F,u,.8),K,F,u,0,y,{w:1.44,d:1.5,h:yt-y,h0:.2,muro:Q.B,seed:Math.floor(H(67)*229)});else if(yt-y>.2&&yt-y<1.5&&w.len>3){const d=sty(C.DOOR,pick([[.2,.26,.19],[.28,.06,.045],[.26,.26,.26]],H(67)),{seed:3}),ck=sty(L.CONCRETE,[.85,.83,.8]);for(const [a,c] of [[u-.75,u],[u,u+.75]])X.face([K.at(F,a,0,yt),K.at(F,c,0,yt),K.at(F,c,1.5,y+.2),K.at(F,a,1.5,y+.2)],[0,0,.75,0,.75,1.6,0,1.6],d,[F.nx,1.2,F.nz],7.5,16)
      for(const e of [-1,1])X.face([K.at(F,u+e*.78,0,yt+.02),K.at(F,u+e*.78,1.52,y+.22),K.at(F,u+e*.78,1.52,y-.1),K.at(F,u+e*.78,0,y-.1)],[0,0,1.5,0,1.5,.4,0,.4],ck,[F.tx*e,0,F.tz*e])}}
  void M;void T
}

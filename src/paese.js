// Paese • what stands along the street of a village: on the strip between kerb and walk, on the walk, in the gutter. Mail box, papers, meters, bins, racks, benches,
// planters, boards on legs, cabinets; drains and manholes, the plates with domes where the walk goes down to a side street.
// The pieces themselves: suppellettili.js and cortile.js. Here only: where. STYLED, the survey knows none of it: each thing stands where such villages have it (the mail box
// before the post office, papers at the store, a rack at the library, meters in Bolton Landing alone), and no two pieces come closer than a man needs to pass.
import {real,roadPoint,heading,towns,ranges,PAVE,SPAN,mix,clamp} from './route.js'
import {marciapiedi,lampioni,luoghi,varchi,sedili} from './luoghi-dati.js'
import {frame,groundAt,sulViale,toDL} from './real-buildings.js'
import {suVia,signAt} from './sign-sites.js'
import {rientro} from './piazzali.js'
import {posato,posa} from './lastrico.js'
import {hash,tube,tornio} from './real-luoghi.js'
import * as strada from './suppellettili.js'
import * as cortile from './cortile.js'
import * as soglia from './soglia.js'
import {passeggio} from './passeggio.js'
import * as lumi from './lumi.js'
import {contorno} from './contorno.js'

const FACCIA=4.35*SPAN,TERGO=4.5*SPAN,PASSO=PAVE+.9,FUORI=PAVE+2.7 // face and back of the kerb (cordoli.js), the walk's two edges (real-yard.js)
const manto=(d,l)=>-.00117*(l/SPAN)**2 // how much the road falls from its middle to l
// one thing, by name; what has no model yet stays away
export function metti(Q,nome,p,o={},r=.4){
  const f=strada[nome]??cortile[nome]??soglia[nome];if(!f)return false
  const X=Q.near(p.x,p.z);Q.kit3??={...Q.k,tube,tornio}
  f({M:Q.cell(p.x,p.z).D,X,Y:X.Y},Q.kit3,p.F,0,0,p.y,{seed:Math.floor(hash(p.x*1.37+p.z*.71,nome.length)*229),atl:Q.atlas,...o})
  ;(Q.presi??=[]).push([p.x,p.z,r]);if(f.piede)piede(Q,p.x,p.z,p.y,p.F.tx,p.F.tz,...f.piede);return true
}
// its foot on the ground, for the soft dark round it (lumi.js): middle, height, long side, half length, half width (negative: round), how high, how dark
export const piede=(Q,x,z,y,dx,dz,a,b,h,k)=>(Q.piedi??=[]).push(x,z,y,dx,dz,a,b,h,k)

export function* paese(Q){
  Q.piedi??=[];Q.presi??=[]
  const lati={};for(const s of [-1,1])lati[s]=marciapiedi.filter(v=>v[1]===s).sort((a,b)=>a[0]-b[0])
  const lastra=(d,s)=>{const L=lati[s];let a=0,b=L.length-1;while(a<=b){const m=a+b>>1,v=L[m];if(d<v[0])b=m-1;else if(d>v[0]+v[4])a=m+1;else return v}return null}
  // height at l metres from the middle, and how far the walk stands up there (1 all of it, 0 down at a lane)
  const quota=(d,s,l)=>{const v=lastra(d,s);if(!v)return null;const t=clamp((d-v[0])/v[4],0,1),ya=mix(v[2],v[3],t),yo=mix(v[9],v[10],t)
    return {k:mix(v[7],v[8],t),y:l>=PASSO?mix(ya,yo,(l-PASSO)/(FUORI-PASSO)):mix(roadPoint(d,s*TERGO,manto(d,TERGO)+.134).y,ya,clamp((l-TERGO)/(PASSO-TERGO),0,1))}}
  // the frame of a thing there, its front to the road (or away from it, or down the road), if nothing else has the place
  const posto=(d,s,l,r,verso=1)=>{
    const q=quota(d,s,l);if(!q||q.k<.97)return null
    const p=roadPoint(d,s*l,0),x=p.x,z=p.z,a=heading(d)
    if(suVia(x,z,1.4)||varchi.some(([a,b,t])=>t===s&&d>a-r-.3&&d<b+r+.3)||[-2,0,2].some(t=>{const g=2*Math.round(d/2)+t;return signAt(g)?.side===s&&Math.abs(g-d)<r+.6}))return null
    if(lampioni.some(v=>Math.hypot(v[2]-x,v[4]-z)<r+.5)||Q.pali.some(v=>Math.hypot(v[0]-x,v[1]-z)<r+.45)||Q.fermate.some(v=>Math.hypot(v[0]-x,v[1]-z)<r+.7)||Q.messi.some(v=>Math.hypot(v[0]-x,v[1]-z)<r+.3)||Q.presi?.some(v=>Math.hypot(v[0]-x,v[1]-z)<r+v[2]+.3))return null
    const F=verso===2?frame(x,z,Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)):frame(x,z,Math.sin(a)*verso,-Math.cos(a)*verso,-s*Math.cos(a)*verso,-s*Math.sin(a)*verso)
    return {d,s,x,z,y:q.y,F}}
  const presso=(d,s,l,r,giro=9,verso)=>{for(let i=0;i<=giro*2;i++){const p=posto(d+(i%2?1:-1)*((i+1)>>1)*.9,s,l,r,verso);if(p)return p}return null}
  const bordo=(d,s)=>rientro(d,s)>.05?PASSO+.32:TERGO+.36 // the strip, or the front of the walk where cars park beside it
  // ---- benches and planters, where the walk was laid (real-yard.js)
  for(const [d,s,x,z,y,quale,h] of sedili){const a=heading(d),p={d,s,x,z,y,F:frame(x,z,Math.sin(a),-Math.cos(a),-s*Math.cos(a),-s*Math.sin(a))};metti(Q,quale,p,quale==='fioriera'?{fiore:h}:{},.9)}
  // ---- what belongs to a place
  for(const f of luoghi){
    const [d0,l]=f.luogo.at,s=Math.sign(l),{k,t='',s:sub=''}=f.luogo,nome=t+' '+sub,H=i=>hash(d0*.37,i),vicino=Math.abs(l)<34
    if(!vicino)continue
    yield
    if(k==='posta'||/Post Office/i.test(nome)){const p=presso(d0+5,s,bordo(d0+5,s)+.12,.5,14,-1);if(p)metti(Q,'cassettaPosta',p,{},.5)} // (its flap to those who walk)
    if(/store|market|deli|grocery|cafe|diner|pharmacy|beans|stewart/i.test(nome+k)&&H(1)<.8){const n=1+Math.floor(H(2)*3.4),p=presso(d0-3.5,s,bordo(d0-3.5,s)+.1,.3+.24*n,9,-1);if(p)metti(Q,'giornali',p,{n},.3+.24*n)}
    if(k==='biblioteca'||k==='gelati'||/outfitter|cafe|beans|ice cream|gallery|camp|hardware/i.test(nome)){const p=presso(d0+3.2,s,FUORI-.42,.8);if(p)metti(Q,'rastrelliera',p,{n:3+Math.floor(H(3)*3)},.8)}
    // a board on legs before one door in three, across the walk: whoever comes along reads it
    if(k==='bottega'&&H(4)<.42){const p=presso(d0+(H(5)<.5?-2.4:2.4),s,FUORI-.5,.45,6,2);if(p)metti(Q,'cavalletto',p,{testo:insegna(nome,H(6))},.45)}
  }
  // ---- October: before one house in four the bags with its leaves wait at the kerb for the village truck
  for(const c of Q.catasto){if(/shop|barn|shed|garage/.test(c.type)||hash(c.d*.71,14)>.27)continue
    const q=toDL(c.x,c.z);if(!q||Math.abs(q.l)>30)continue
    const s=Math.sign(q.l),n=1+Math.floor(hash(c.d,15)*3),d=q.d+(hash(c.d,16)-.5)*9,p=presso(d,s,bordo(d,s)+.3,.3+.24*n,7);if(p&&luoghi.every(f=>Math.sign(f.luogo.at[1])!==s||Math.abs(f.luogo.at[0]-p.d)>9))metti(Q,'sacchi',p,{n,rastrello:hash(c.d,17)<.5?1:0},.3+.24*n)}
  // ---- what comes again and again along a street
  for(const s of [-1,1]){
    const L=lati[s];if(!L.length)continue
    const tratti=[];for(const v of L){const z=tratti[tratti.length-1];if(z&&v[0]<z[1]+.3)z[1]=v[0]+v[4];else tratti.push([v[0],v[0]+v[4]])}
    for(const [a,b] of tratti){
      yield
      // where cars stand at the kerb and one pays for it (of these villages only Bolton Landing does that)
      if(real.id==='ny9n'&&a>4500&&b<5400)for(let d=a+3;d<b-2;d+=12.6)if(rientro(d,s)>.95){const p=posto(d,s,PASSO+.3,.18);if(p)metti(Q,'parchimetro',p,{n:2},.18)}
      for(let d=a+9+14*hash(a,s+2),i=0;d<b-3;d+=46+18*hash(d,3),i++){const l=hash(d,21)<.2&&presso(d,s,FUORI-.4,.55,8),p=l||presso(d,s,bordo(d,s)+.05,.5,8,-1);if(p)metti(Q,'cestino',p,{tipo:l?1:0},l?.6:.5)} // (one in five the wide chest that no bear opens: that one stands at the back of the walk)
      // the village's plates: no parking in winter nights; where the meters stand, how long one may stay
      const piastra=real.id==='ny23a'&&a>10000||real.id==='ny218'?1:real.id==='ny9n'?0:-1;if(piastra>=0)for(let d=a+15+20*hash(a,s+11);d<b-6;d+=58+40*hash(d,18)){const p=presso(d,s,bordo(d,s)-.02,.2,5);if(p)metti(Q,'segnale',p,{tipo:hash(d,19)<.16?2:piastra},.2)}
      if(b-a>50)for(let d=a+30+60*hash(a,s+5);d<b-20;d+=170+90*hash(d,6)){const l=PAVE+3.5,p=roadPoint(d,s*l,0),y=groundAt(p.x,p.z);if(y==null||!Q.free(p.x,p.z,.9)||suVia(p.x,p.z,.7)||posato(p.x,p.z,.6)||sulViale(p.x,p.z,.8)||Q.pali.some(v=>Math.hypot(v[0]-p.x,v[1]-p.z)<1.4)||Math.abs((quota(d,s,FUORI)?.y??-1e4)-y)>.35)continue
        const h=heading(d);metti(Q,'armadio',{d,s,x:p.x,z:p.z,y,F:frame(p.x,p.z,Math.sin(h),-Math.cos(h),-s*Math.cos(h),-s*Math.sin(h))},{},.8)}
      // drains in the gutter, where the walk stands up and a hair before it goes down again
      for(let d=a+6+20*hash(a,s+7);d<b-4;d+=38+16*hash(d,8)){const q=quota(d,s,PASSO);const g=roadPoint(d,s*TERGO,0);if(!q||q.k<.97||rientro(d,s)>.02&&rientro(d,s)<.98||suVia(g.x,g.z,2.2)||varchi.some(([a,b,t])=>t===s&&d>a-1.5&&d<b+1.5))continue
        piatto(Q,'caditoia',d,s,FACCIA+(rientro(d,s)>.5?.79:0)-.36)}
    }
  }
  // manholes in the lanes, one in the middle of every second lamp's reach; the small lids of the water beside every other one
  for(const [a,b] of towns){if(real.id==='whiteface')break
    for(let d=a+22+30*hash(a,9);d<b-10;d+=68+34*hash(d,10)){if(d<12||d>real.length-12||ranges(d,real.bridges||[],6))continue
      yield;const s=hash(d,11)<.5?-1:1;piatto(Q,'tombino',d,s,(1.35+.5*hash(d,12))*SPAN)
      if(hash(d,13)<.6)piatto(Q,'tombino',d+3.1,s,PAVE-.75,{r:.13})}}
  // ---- where the walk goes down to a side street: the plate with domes, for the feet of the blind
  for(const s of [-1,1])lati[s].forEach((v,i,L)=>{for(const [on,d,verso] of [[!v[5]&&!(L[i-1]&&L[i-1][0]+L[i-1][4]>v[0]-.05),v[0],1],[!v[6]&&!(L[i+1]&&L[i+1][0]<v[0]+v[4]+.05),v[0]+v[4],-1]]){
    if(!on)continue
    const c=roadPoint(d-verso*1.6,s*(PAVE+1.8),0);if(!suVia(c.x,c.z,.6))continue // (a drive has none)
    const m=d+verso*.5,a=quota(m,s,PASSO+.9),e=quota(m+verso*.4,s,PASSO+.9);if(!a||!e)continue
    const p=roadPoint(m,s*(PASSO+.9),0),h=heading(m),k=(e.y-a.y)/.4
    metti(inclinata(Q,p.x,p.z,Math.sin(h)*k*verso,-Math.cos(h)*k*verso),'rampa',{d:m,s,x:p.x,z:p.z,y:a.y,F:frame(p.x,p.z,-Math.cos(h)*s,-Math.sin(h)*s,-Math.sin(h)*verso,Math.cos(h)*verso)},{w:1.2},.7)}
  })
  // level ground under all of a long thing (P: its own metres to the map's): no lane, drive, lot, pole or other thing there
  const sgombro=(P,us,os,y,tol)=>us.every(u=>os.every(o=>{const [x,z]=P(u,o),g=groundAt(x,z);return g!=null&&Math.abs(g-y)<tol&&Q.free(x,z,.6)&&!suVia(x,z,.8)&&!posato(x,z,.4)&&!sulViale(x,z,.6)&&!Q.pali.some(v=>Math.hypot(v[0]-x,v[1]-z)<1)&&!Q.messi.some(v=>Math.hypot(v[0]-x,v[1]-z)<1.4)&&!Q.presi?.some(v=>Math.hypot(v[0]-x,v[1]-z)<v[2]+1)}))
  // ---- one trailer a village stands on a front lawn with pumpkins and straw for sale, a box for the money on it, its side to the road; a mile at least to the next one
  let carro=-1e9;if(real.id!=='whiteface')for(const [a,b] of towns.length?towns:[[60,1200]]){
    yield;const case_=Q.catasto.filter(c=>c.d>a+20&&c.d<b-20&&c.d-carro>1500&&!/shop|barn|shed|garage/.test(c.type)).sort((c,e)=>hash(c.d,31)-hash(e.d,31))
    fuori:for(const c of case_){const q=toDL(c.x,c.z);if(!q)continue
      for(const l of [FUORI+2,FUORI+3.4,FUORI+5])for(const e of [0,5,-5,9,-9]){const d=q.d+e,s=Math.sign(q.l),m=roadPoint(d,s*l,0),y=groundAt(m.x,m.z);if(y==null||l>Math.abs(q.l)-6)continue
        const h=heading(d)+.12*(hash(c.d,32)-.5),F=frame(m.x,m.z,Math.sin(h),-Math.cos(h),-s*Math.cos(h),-s*Math.sin(h)),P=(u,o)=>[F.ox+F.tx*u+F.nx*o,F.oz+F.tz*u+F.nz*o]
        if(!sgombro(P,[-1.7,-.6,.5,1.6,2.5],[-1.1,0,1.1],y,.16))continue
        metti(Q,'rimorchio',{x:m.x,z:m.z,y,F},{carico:0},2);posa([P(-1.4,-1),P(2.2,-1),P(2.2,1),P(-1.4,1)],true);carro=d;break fuori}}}
  // ---- at Lake George the boats are out of the water by October: on the trailer, under a tarpaulin or not, beside one house in six
  if(real.id==='ny9n'){let ultimo=-1e9
    for(const c of [...Q.catasto].sort((a,b)=>a.d-b.d)){if(c.d<4300||/shop|barn|shed|garage/.test(c.type)||c.d-ultimo<60||hash(c.d*.53,23)>.36)continue
      yield;const q=toDL(c.x,c.z);if(!q||Math.abs(q.l)>36)continue
      const s=Math.sign(q.l),L=Math.abs(q.l),e=hash(c.d,24)<.5?1:-1
      posti:for(const a of [9.5*e,-9.5*e,12*e,-12*e,15*e,-15*e])for(const l of [L-1,L+3,L-5,L+7]){if(l<13)continue
        const d=q.d+a,m=roadPoint(d,s*l,0),y=groundAt(m.x,m.z);if(y==null)continue
        const h=heading(d)+.3*(hash(c.d,25)-.5),F=frame(m.x,m.z,-Math.cos(h)*s,-Math.sin(h)*s),P=(u,o)=>[F.ox+F.tx*u+F.nx*o,F.oz+F.tz*u+F.nz*o]
        if(!sgombro(P,[-3.8,-1.9,0,1.9,3.8],[-1.4,0,1.4],y,.3))continue
        metti(Q,'barca',{x:m.x,z:m.z,y,F},{},3.6);posa([P(-3.6,-1.2),P(3.6,-1.2),P(3.6,1.2),P(-3.6,1.2)],true);ultimo=c.d;break posti}}}
  yield* passeggio(Q,{metti,presso,quota,inclinata}) // (leaves at the kerb, a game in chalk, the banner of the feast)
  yield* contorno(Q) // (the open road between the villages)
  // ---- the feet of the houses, in lengths of five metres at most because the lawns fall; of the lamps and of the poles
  for(const c of Q.catasto){const h=(c.top??c.g+4)-c.g;if(!(c.w>1&&c.dep>1)||!Number.isFinite(c.nx))continue
    for(const [ex,ez,meta,fuori] of [[c.nx,c.nz,c.w,c.dep/2],[-c.nx,-c.nz,c.w,c.dep/2],[c.nz,-c.nx,c.dep,c.w/2],[-c.nz,c.nx,c.dep,c.w/2]]){
      const n=Math.ceil(meta/5)
      for(let i=0;i<n;i++){const u=meta*((i+.5)/n-.5),x=c.x+ex*fuori-ez*u,z=c.z+ez*fuori+ex*u,y=groundAt(x+ex*.5,z+ez*.5);if(y!=null&&Math.abs(y-c.g)<4)piede(Q,x,z,y,-ez,ex,meta/n/2,.05,Math.min(5,Math.max(2,h*.7)),.5)}}}
  for(const v of Q.pali){const y=groundAt(v[0],v[1]);if(y!=null)piede(Q,v[0],v[1],y,1,0,.14,-.14,3.5,.6)}
  if(Q.piedi)lumi.addFeet?.(Q.piedi)
}
// a flat thing in the road: it lies as the road lies there, up or down hill and with its fall to the gutter
function piatto(Q,nome,d,s,l,o={}){
  const P=(a,b)=>{const p=roadPoint(d+a,s*(l+b),manto(d,l+b));return [p.x,p.y,p.z]},c=P(0,0),e=P(.5,0),f=P(0,.5),h=heading(d),t=[Math.sin(h),-Math.cos(h)],n=[Math.cos(h)*s,Math.sin(h)*s],kt=(e[1]-c[1])/.5,kn=(f[1]-c[1])/.5
  return metti(inclinata(Q,c[0],c[2],t[0]*kt+n[0]*kn,t[1]*kt+n[1]*kn),nome,{d,s,x:c[0],z:c[2],y:c[1],F:frame(c[0],c[2],t[0],t[1],-n[0],-n[1])},o,.05)
}
// the same writers, but every height goes with the slope gx, gz round the point x, z
function inclinata(Q,x,z,gx,gz){
  const su=W=>{if(!W)return W;const I=Object.create(W);I.vtx=(p,...r)=>W.vtx([p[0],p[1]+(p[0]-x)*gx+(p[2]-z)*gz,p[2]],...r);return I}
  return Object.assign(Object.create(Q),{cell:(a,b)=>({D:su(Q.cell(a,b).D)}),near:(a,b)=>{const X=Q.near(a,b),I=su(X);I.Y=su(X.Y);return I},presi:Q.presi??=[],kit3:Q.kit3??={...Q.k,tube,tornio}})
}
// what is chalked on the board, by the trade
const GESSO=[[/cafe|coffee|beans|diner|bake/i,[['Hot Cider','& Donuts'],['Fresh Coffee','Pie of the Day'],['Pumpkin','Pancakes']]],[/ice cream|gelati/i,[['Pumpkin','Ice Cream'],['Last Weeks','of the Season']]],[/tavern|pizz|restaurant|bar|margarita|brew/i,[['Today','Chili & Cornbread'],['Happy Hour','4 to 6'],['Soup','of the Day']]],[/antique|bazaar|craft|gift|gallery|candle|book/i,[['Open','Come on in'],['Fall Sale','20% off'],['Local Crafts','inside']]],[/liquor|wine/i,[['Cider','& Fall Wines']]],[/store|market|deli|grocery|pantry/i,[['Apples','Cider  Honey'],['Sandwiches','to go'],['Firewood','Ice']]],[/outfit|camp|fly|ski/i,[['Maps','& Boots'],['Fall Gear','Sale']]],[/./,[['Open',''],['We are','Open']]]]
const insegna=(t,h)=>{const l=GESSO.find(g=>g[0].test(t))[1];return l[Math.min(l.length-1,Math.floor(h*l.length))]}

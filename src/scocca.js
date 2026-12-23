// Scocca • the panels of a car that come loose: both bumpers, the bonnet, the boot
// lid, the doors and the front wings. Each is a list of the body's own triangles,
// drawn as a mesh of its own that shares the dented vertices of the shell, so it
// looks exactly like the piece that was there. A blow opens it on its hinges or
// tears off one side; it swings, drags on the road with sparks, and flies off at
// the next blow or in the wind. The bonnet folds: its sheet keeps its length while
// the front edge is pushed back, so it buckles up in the middle (damage.js, piega).
// Behind the panels stand the crash beam, the radiator and the engine (ossatura.js).
// Real roads only; without a crash nothing of this exists on the graphics card.
import * as T from 'three'
import {advance,ballistic,release} from './debris.js'
import {pointVelocity} from './crash-bodies.js'
import {confini} from './fughe.js'
import {modelOf,shapes} from './fleet.js'
import {clamp,smooth} from './route.js'
import {ossa,telaio} from './ossatura.js'
import {lamiera} from './poi.js'
import {vela} from './veli.js'
import {Fodera,modello} from './fodera.js'

const {abs,ceil,hypot,max,min,sign,sin,SQRT1_2}=Math
// Panels with an inner side of their own (fodera.js): the bonnet, and a lid that opens upward. Only lids that are a sheet of their own: where the region of
// the panel is cut out of the body, its outline runs through the lamps, and the frame stood in them as red splinters (Corsa, seen on Dec 23).
const foderato=(p,file)=>p.pulito&&(p.name==='cofano'||p.name==='baule'&&!p.anta&&!camion(file)&&!/plow|bus|fire|shale/.test(file))
const V=T.Vector3,Q=T.Quaternion
const tables=new WeakMap()
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1)
const a0=new V(),b0=new V(),q0=new Q(),q1=new Q()
const camion=file=>/pickup|hauler|farm|crew/.test(file)

// The regions, from the cuts that the paint shader draws (fughe.js) or, for the
// three sports cars, from their own gaps. All in metres in the car's frame.
const proprie={0:[[-.7,.62,.62,.25],[1.34,.36,.42,.86],[.66,.66,-.86,.62],[.62,.72,1.5,0]],1:[[-.86,.5,.5,.25],[1.45,.36,.42,.84],[.6,.66,-1.0,.62],[.62,.7,1.6,0]],2:[[-.62,.56,.56,.27],[1.31,.36,.42,.84],[.6,.64,-.86,.62],[.62,.7,1.5,0]]}
// A body whose gaps nobody has measured (no row in fughe.js, none above) stays in one piece: it gets its dents, but nothing opens. With the gaps of
// another car a snow plow folded up from the blade to the roof of its cab.
export const intero=file=>!confini(file)[0][3]&&!proprie[file]
export const nomi=['muso','coda','cofano','baule','portaL','portaR','parafL','parafR']
export function regioni(file,box,front,rear,radius){
  if(shapes[file]?.pezzi)return misurate(file,box)
  const t=confini(file),F=t[0][3]?t:proprie[file]??proprie[0],[D,R,C,L]=F
  const truck=C[0]>1.1,muso=front-radius-.1,coda=rear+radius+.1,w=box.x
  const topF=truck?.8:C[0]<.8?C[0]-.05:C[0]*.66,topR=truck?.76:L[1]&&L[1]<2?(L[1]<.55?.54:L[1]-.03):.62
  // Every region is a box with a few slanting sides, so that the shader can cut along it (taglioGLSL):
  // a: side, inner x, lower y, front z; b: outer x, upper y, rear z, which glass belongs to it;
  // c: how the outer x grows toward the nose from the z after it, slope of the upper edge; or, for a bumper, from which x on it reaches how much further, as
  // far as the wheel arch (cut off ahead of it, the hand's breadth between them hung from the wing, a tongue of sheet that swept across the wheel)
  const zona=(s,x0,x1,y0,y1,z0,z1,vetro=0,cx=0,cz=0,cy=0,by=0)=>({a:[s,x0,y0,z0],b:[x1,y1,z1,vetro],c:[cx,cz,cy,by]})
  const belt0=R[3]>5?1.1:R[3],belt1=F[4]?.[0]||0,zone=[
    zona(0,-9,9,-9,topF,-9,muso,0,0,w-.36,radius+.1),zona(0,-9,9,-9,topR,coda,9,0,0,w-.36,-radius-.1),
    zona(0,-9,C[3]+.01,C[0]-.03,9,box.z0+.06,C[2]+.01,1,C[1]-C[3],C[2]),
    truck?file==='crew'?zona(0,-9,.785,.843,1.45,2.89,9):zona(0,-9,.86,.76,1.2,box.z1-.24,9):L[2]>0?zona(0,-9,L[0]+.01,L[1],9,L[2],9,1):zona(0,-9,min(L[0],.8)+.01,L[1],9,box.z1-.62,9,0,0,0,L[3]),
    ...[-1,1].map(s=>zona(s,.5,9,D[3],belt0,D[0],D[1],3,0,0,0,belt1)),
    ...[-1,1].map(s=>zona(s,w-.36,9,.2,C[0]+(truck?.2:.3),muso,D[0],2))]
  return [
    {name:'muso',side:0,hinge:s=>[s*w*.84,topF-.08,muso-.05]},
    {name:'coda',side:0,hinge:s=>[s*w*.84,topR-.08,coda+.05]},
    {name:'cofano',side:0,hinge:()=>[0,C[0]+(truck?.12:.2),C[2]]},
    {name:'baule',side:0,hinge:truck?file==='crew'?()=>[0,.85,2.905]:()=>[0,.78,box.z1-.1]:L[2]>0?()=>[0,L[1]+.25,L[2]]:()=>[0,box.y-.12,box.z1-.6]},
    ...[-1,1].map(s=>({name:s<0?'portaL':'portaR',side:s,hinge:()=>[s*(w-.12),.6,D[0]]})),
    ...[-1,1].map(s=>({name:s<0?'parafL':'parafR',side:s,hinge:()=>[s*(w-.13),.6,D[0]-.02]}))
  ].map((p,k)=>({...p,zona:zone[k]}))
}
// Off-roader, plow and bus: the borders of every panel as the modeller cut them (shapes in fleet.js, pezzi: side, x, y, z from and to, how the bonnet widens
// from which z). A panel that a body does not have (the bus has one door) is a region with nothing in it.
function misurate(file,box){
  const P=shapes[file].pezzi,w=box.x,zona=([s,x0,x1,y0,y1,z0,z1,cx=0,cz=0],vetro)=>({a:[s,x0,y0,z0],b:[x1,y1,z1,vetro],c:[cx,cz,0,0]})
  return nomi.map((name,k)=>{
    const p=P[name]??[name.endsWith('L')?-1:name.endsWith('R')?1:0,9,-9,9,-9,9,-9],side=k>3?p[0]:0,[,,x1,y0,y1,z0,z1]=p,low=max(y0,.3)
    const hinge=k===0?s=>[s*w*.84,min(y1,.9)-.08,z1-.05]:k===1?s=>[s*w*.84,min(y1,1.3)-.08,z0+.05]:k===2?()=>[0,min(y1,confini(file)[2][0]+.12),z1]:
      k===3?file==='plow'?()=>[0,y1+.01,z0+.05]:file==='farm'?()=>[0,y0-.012,z0+.045]:()=>[x1,(y0+y1)/2,min(z1,box.z1)-.2]:()=>[side*(w-.12),low+.1,k>5?z1:z0]
    return {name,side,hinge,zona:zona(p,k===2?1:0),anta:k===3&&!/plow|farm/.test(file)} // (anta: a tailgate that swings to the side, on hinges at the right; the farm truck's falls open on hinges below)
  })
}
// How deep a point of the undented body lies in a region (m), below 0 outside. The same sum as in taglioGLSL.
export function dentro({a,b,c},x,y,z,m){
  if(m===1&&(b[3]===1||b[3]===2)||m===3&&b[3]===2)return -1
  const u=a[0]?x*a[0]:abs(x);let da=z-a[3],fin=b[2]-z
  if(c[2]>0)fin=max(fin,min(fin+c[2],u-c[1]));else if(c[2]<0)da=max(da,min(da-c[2],u-c[1]))
  let q=min(u-a[1],b[0]+c[0]*clamp((c[1]-z)/1.3,0,1)-u,y-a[2],da,fin)
  if(!(b[3]===3&&m===1))q=min(q,b[1]+c[3]*z-y)
  return q
}
// How far a border triangle may stick out of its region (m) and still go with the loose piece in every program. Only the paint of crumpled sheet cuts
// along the gaps (taglioGLSL). The whole paint, which a Mac wears until the other is linked, and the shadow map draw a triangle from corner to corner;
// and the floor of the three sports cars is one sheet of four metres that touches both bumpers: it flew off with them, a black blade between two cars.
export const SPORGE=.25
const sporge=(zona,rest,ids,a,b,c)=>max(-dentro(zona,rest[3*a],rest[3*a+1],rest[3*a+2],ids[2*a]),-dentro(zona,rest[3*b],rest[3*b+1],rest[3*b+2],ids[2*b]),-dentro(zona,rest[3*c],rest[3*c+1],rest[3*c+2],ids[2*c]))
const capo=(parts,x,y,z,m)=>{for(let k=0;k<parts.length;k++)if(dentro(parts[k].zona,x,y,z,m)>0)return k;return -1}
// The dark lines of the gaps are strips of their own that lie on the sheet, round every panel. Where a panel opens there is a real gap, and the strip went on
// hanging beside the crumpled sheet, a thin dark line in the air (Dec 22). They are found as what they are, long and narrow pieces of dark material, and a
// panel that opens takes its lines away: those in its region, and those just outside when most of the line runs around this panel.
function* cuciture({rest,idx},scure,di,parts){
  const nome=new Map(),capi=[],trova=x=>{while(capi[x]!==x)x=capi[x]=capi[capi[x]];return x},n=scure.length,nodi=new Int32Array(3*n),orli=new Map(),pezzi=new Map()
  for(let t=0;t<n;t++){
    for(let j=0;j<3;j++){
      const v=3*idx[scure[t]+j],k=((Math.round(rest[v]*1e4)+2e4)*6e4+Math.round(rest[v+1]*1e4)+1e4)*2e5+Math.round(rest[v+2]*1e4)+1e5
      let q=nome.get(k);if(q===undefined){q=capi.length;nome.set(k,q);capi.push(q)}nodi[3*t+j]=q
    }
    for(let j=1;j<3;j++){const a=trova(nodi[3*t]),b=trova(nodi[3*t+j]);if(a!==b)capi[b]=a}
    if(t%1200===1199)yield
  }
  const lato=(t,j)=>{const a=nodi[3*t+j],b=nodi[3*t+(j+1)%3];return a<b?a*2**21+b:b*2**21+a}
  for(let t=0;t<n;t++){for(let j=0;j<3;j++){const k=lato(t,j);orli.set(k,orli.has(k)?2:1)}if(t%1200===1199)yield}
  for(let t=0;t<n;t++){
    const i=scure[t],r=trova(nodi[3*t]),a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];let p=pezzi.get(r);if(!p)pezzi.set(r,p={t:[],lo:[9,9,9],hi:[-9,-9,-9],area:0,orlo:0,quota:new Uint16Array(9)})
    const ux=rest[b]-rest[a],uy=rest[b+1]-rest[a+1],uz=rest[b+2]-rest[a+2],vx=rest[c]-rest[a],vy=rest[c+1]-rest[a+1],vz=rest[c+2]-rest[a+2]
    p.t.push(i);p.area+=hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2
    for(let j=0;j<3;j++){
      const v=3*idx[i+j],w=3*idx[i+(j+1)%3];for(let q=0;q<3;q++){const x=rest[v+q];if(x<p.lo[q])p.lo[q]=x;if(x>p.hi[q])p.hi[q]=x}
      if(orli.get(lato(t,j))===1)p.orlo+=hypot(rest[v]-rest[w],rest[v+1]-rest[w+1],rest[v+2]-rest[w+2])
      const k=di[idx[i+j]];if(k<255)p.quota[k]++
    }
    if(t%1200===1199)yield
  }
  yield
  // narrow: an open strip of less than 8 mm, a closed one (four sides) with a girth of about one centimetre
  const via=parts.map(()=>[])
  for(const p of pezzi.values()){
    const long=hypot(p.hi[0]-p.lo[0],p.hi[1]-p.lo[1],p.hi[2]-p.lo[2]);if(long<.25||!(p.orlo<.001?p.area<.04*long:2*p.area<.008*p.orlo))continue
    let most=-1;for(let k=0;k<parts.length;k++)if(p.quota[k]>5&&(most<0||p.quota[k]>p.quota[most]))most=k
    for(const i of p.t){
      const a=di[idx[i]],b=di[idx[i+1]],c=di[idx[i+2]];let mine=false
      for(const k of a===b&&b===c?[a]:[...new Set([a,b,c])])if(k<255){via[k].push(i);mine=true}
      if(!mine&&most>=0)via[most].push(i)
    }
  }
  return via
}
// On the newer bodies lid, bumper and door are sheets of their own with a real gap round them. A box with slanting sides never met that gap quite: the cut ran two
// to four centimetres beside it, and a hand's breadth of both rear corners of the bonnet stayed on the car as white blocks. Such a panel is its sheet, all of it and
// nothing else that is painted; only its small parts (letters, vents, nozzles) are still found by the region. Returns for every triangle the panel whose sheet it
// is a part of; 255 paint that belongs to none, 254 no paint. parts[k].pulito: this one has such a sheet.
function* fogli({rest,idx,ids},parts){
  const n=idx.length/3,di=new Uint8Array(n).fill(254),nome=new Map(),nodo=new Int32Array(rest.length/3).fill(-1),capi=[],trova=x=>{while(capi[x]!==x)x=capi[x]=capi[capi[x]];return x}
  let k=0
  for(let t=0;t<n;t++){
    const i=3*t;if(ids[2*idx[i]]!==0||idx[i]===idx[i+1])continue
    let first=-1
    for(let j=0;j<3;j++){
      const v=idx[i+j];let q=nodo[v]
      if(q<0){const o=3*v,key=((Math.round(rest[o]*1e4)+2e4)*6e4+Math.round(rest[o+1]*1e4)+1e4)*2e5+Math.round(rest[o+2]*1e4)+1e5;q=nome.get(key);if(q===undefined){q=capi.length;nome.set(key,q);capi.push(q)}nodo[v]=q}
      if(j){const a=trova(first),b=trova(q);if(a!==b)capi[b]=a}else first=q
    }
    if(++k%3000===0)yield
  }
  const S=new Map(),tutto=parts.map(()=>0);k=0
  for(let t=0;t<n;t++){
    const i=3*t;if(ids[2*idx[i]]!==0||idx[i]===idx[i+1])continue
    const r=trova(nodo[idx[i]]),a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2],ux=rest[b]-rest[a],uy=rest[b+1]-rest[a+1],uz=rest[b+2]-rest[a+2],vx=rest[c]-rest[a],vy=rest[c+1]-rest[a+1],vz=rest[c+2]-rest[a+2]
    const area=hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2,p=capo(parts,(rest[a]+rest[b]+rest[c])/3,(rest[a+1]+rest[b+1]+rest[c+1])/3,(rest[a+2]+rest[b+2]+rest[c+2])/3,0)
    let q=S.get(r);if(!q)S.set(r,q={area:0,in:parts.map(()=>0),k:255});q.area+=area;if(p>=0){q.in[p]+=area;tutto[p]+=area}
    if(++k%3000===0)yield
  }
  for(const q of S.values()){
    let best=0;for(let p=1;p<parts.length;p++)if(q.in[p]>q.in[best])best=p
    if(q.area>.2&&q.in[best]>.8*q.area&&q.in[best]>.6*tutto[best])q.k=best
  }
  // (and none that runs on far beyond its region: that would be more than this panel)
  k=0;for(let t=0;t<n;t++){
    const i=3*t;if(ids[2*idx[i]]!==0||idx[i]===idx[i+1])continue
    const q=S.get(trova(nodo[idx[i]]));if(q.k<255&&dentro(parts[q.k].zona,rest[3*idx[i]],rest[3*idx[i]+1],rest[3*idx[i]+2],0)<-.34)q.k=255
    if(++k%6000===0)yield
  }
  for(let t=0;t<n;t++){const i=3*t;if(ids[2*idx[i]]===0&&idx[i]!==idx[i+1]){di[t]=S.get(trova(nodo[idx[i]])).k;if(di[t]<255)parts[di[t]].pulito=true}}
  return di
}
// How high the sheet k lies over the plan, in cells of four centimetres; and whether a place lies more than nine centimetres below it.
function tetto({rest,idx},di,k){
  const h=new Float32Array(56*64).fill(9),z0=di.length?-6:0
  for(let t=0;t<di.length;t++)if(di[t]===k)for(let j=0;j<3;j++){const o=3*idx[3*t+j],x=Math.floor((rest[o]+1.12)/.04),z=Math.floor((rest[o+2]-z0)/.04)%64;if(x>=0&&x<56){const c=z*56+x;h[c]=min(h[c],rest[o+1])}}
  return h
}
function sottoTetto(h,x,y,z){
  const i=Math.floor((x+1.12)/.04),j=Math.floor((z+6)/.04)
  let top=9;for(let r=0;r<4&&top>8;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const u=i+a;if(u>=0&&u<56)top=min(top,h[((j+b)%64+64)%64*56+u])}
  return top<8&&y<top-.09
}
// Triangles, hinge and outline of every loose panel of one body; once per model.
// A crash cannot wait for 150,000 triangles: prepara() sorts them a few at a time
// while the drive is calm; pezzi() finishes what is missing at once.
function inizio(source,file){
  const {rest,front,rear}=source,box={x:0,y:0,z0:9,z1:-9}
  for(let i=0;i<rest.length;i+=3){const x=abs(rest[i]),y=rest[i+1],z=rest[i+2];if(x>box.x&&y<.75&&y>.4)box.x=x;if(y>box.y)box.y=y;if(z<box.z0)box.z0=z;if(z>box.z1)box.z1=z}
  box.x=min(box.x,1.06)
  const parts=intero(file)?[]:regioni(file,box,front,rear,.335)
  // who owns a vertex: the first region it lies in, 255 none
  return {parts,box,at:0,v:0,di:new Uint8Array(rest.length/3).fill(255),lists:parts.map(()=>[]),pieni:parts.map(()=>[]),lunghi:parts.map(()=>[]),scure:[],cuce:null,done:null}
}
function avanti(t,source,many){
  const {rest,ids,idx}=source,{parts,lists,pieni,lunghi,scure,di}=t
  if(parts.length&&!t.foglio){t.cerca??=fogli(source,parts);let r;do r=t.cerca.next();while(!r.done&&many>=1e8);if(!r.done)return false;t.foglio=r.value;t.cerca=null;if(parts[2].pulito)t.tetto=tetto(source,t.foglio,2);if(many<1e8)return false}
  if(t.v<di.length){
    const e=min(di.length,t.v+many);for(let v=t.v;v<e;v++){const k=capo(parts,rest[3*v],rest[3*v+1],rest[3*v+2],ids[2*v]);if(k>=0)di[v]=k}
    t.v=e;if(e<di.length||many<1e8)return false
  }
  const end=min(idx.length,t.at+3*many),dai=(k,i,a,b,c)=>(sporge(parts[k].zona,rest,ids,a,b,c)>SPORGE?lunghi:lists)[k].push(i)
  // A triangle on the border belongs to both sides; each side draws its part of it (taglioGLSL),
  // so the edge runs along the gap and not along the teeth of the mesh. The ones that reach far out come last in the list of a piece (apri).
  for(let i=t.at;i<end;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2],f=t.foglio?t.foglio[i/3]:254;let p=di[a],q=di[b],r=di[c]
    if(ids[2*a]===3)scure.push(i)
    if(f<254){lists[f].push(i);pieni[f].push(i);continue}
    // (arches, ducts and boxes under a lid stay with the car: with the lid they would swing up)
    if(f===254&&t.tetto&&(p===2||q===2||r===2)&&sottoTetto(t.tetto,(rest[3*a]+rest[3*b]+rest[3*c])/3,(rest[3*a+1]+rest[3*b+1]+rest[3*c+1])/3,(rest[3*a+2]+rest[3*b+2]+rest[3*c+2])/3)){if(p===2)p=255;if(q===2)q=255;if(r===2)r=255}
    if(f===255){if(p<255&&parts[p].pulito)p=255;if(q<255&&parts[q].pulito)q=255;if(r<255&&parts[r].pulito)r=255} // (what is painted and no part of its sheet stays on the car)
    if(p===q&&q===r){if(p<255){lists[p].push(i);pieni[p].push(i)}else if(max(abs(rest[3*a]-rest[3*b]),abs(rest[3*a+2]-rest[3*b+2]),abs(rest[3*a]-rest[3*c]),abs(rest[3*a+2]-rest[3*c+2]),abs(rest[3*a+1]-rest[3*b+1]))>.2){
      // a big plain sheet of a traffic car may span a region without a corner in it
      const k=capo(parts,(rest[3*a]+rest[3*b]+rest[3*c])/3,(rest[3*a+1]+rest[3*b+1]+rest[3*c+1])/3,(rest[3*a+2]+rest[3*b+2]+rest[3*c+2])/3,ids[2*a]);if(k>=0&&!(f===255&&parts[k].pulito))dai(k,i,a,b,c)
    }continue}
    if(p<255)dai(p,i,a,b,c)
    if(q<255&&q!==p)dai(q,i,a,b,c)
    if(r<255&&r!==p&&r!==q)dai(r,i,a,b,c)
  }
  t.at=end
  if(end<idx.length)return false
  if(!parts.length){t.done=[];t.done.box=t.box;t.lists=t.pieni=t.lunghi=t.scure=t.di=null;return true}
  t.cuce??=cuciture(source,scure,di,parts)
  let r;do r=t.cuce.next();while(!r.done&&many>=1e8)
  if(!r.done)return false
  const linee=r.value
  t.done=parts.map((p,k)=>{
    if(linee[k].length){const via=new Set(linee[k]),resta=i=>!via.has(i);lists[k]=lists[k].filter(resta);lunghi[k]=lunghi[k].filter(resta);pieni[k]=pieni[k].filter(resta)}
    const corti=lists[k].length,tri=new Uint32Array(lists[k].concat(lunghi[k])),full=new Uint32Array(pieni[k].length?pieni[k]:lists[k]),lo=[9,9,9],hi=[-9,-9,-9],n=full.length,step=ceil(n/900)
    for(let v=0;v<n;v+=step)for(let q=0;q<3;q++){const u=rest[3*idx[full[v]]+q];if(u<lo[q])lo[q]=u;if(u>hi[q])hi[q]=u}
    const center=new V(...lo.map((v,q)=>(v+hi[q])/2)),half=new V(...lo.map((v,q)=>(hi[q]-v)/2))
    return {...p,k,tri,corti,full,linee:new Uint32Array(linee[k]),center,half,contour:contorno(rest,idx,full,center)}
  })
  t.done.box=t.box;t.lists=t.pieni=t.lunghi=t.scure=t.cuce=t.di=t.foglio=t.tetto=null
  return true
}
// The outermost points of a piece in 26 directions, from its middle: what it lies and rolls on.
function contorno(pos,idx,tri,center){
  const n=tri.length,step=ceil(n/900),pick=new Set()
  if(n)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
    if(!i&&!j&&!l)continue
    let best=-1e9,at=0;for(let v=0;v<n;v+=step){const o=3*idx[tri[v]],d=i*pos[o]+j*pos[o+1]+l*pos[o+2];if(d>best){best=d;at=o}}
    pick.add(at)
  }
  const out=new Float32Array(pick.size*3);let c=0;for(const o of pick){out[c++]=pos[o]-center.x;out[c++]=pos[o+1]-center.y;out[c++]=pos[o+2]-center.z}
  return out
}
// One slice of the sorting; true when there is nothing left to do for this body.
export function prepara(source,file,many=9000){
  let t=tables.get(source.rest);if(!t){tables.set(source.rest,t=inizio(source,file));return false}
  if(t.done){
    if(t.box&&!intero(file)&&!scheletri.has(file)){scheletro(file,t.box,source,false);return false}
    for(const p of t.done)if(foderato(p,file)&&modello(file,p.name,source,p,false)===undefined)return false
    return true
  }
  return avanti(t,source,many)&&(intero(file)||scheletri.has(file))
}
export function pezzi(source,file){
  let t=tables.get(source.rest);if(!t)tables.set(source.rest,t=inizio(source,file))
  if(!t.done)avanti(t,source,1e9)
  return t.done
}

const scheletri=new Map(),cantieri=new Map()
// The skeleton of a body, once per model: a slice at a time (subito false) or finished at once.
function scheletro(file,box,source,subito=true){
  let g=scheletri.get(file);if(g)return g
  let c=cantieri.get(file);if(!c)cantieri.set(file,c=ossa(box,source.front,source.rear,camion(file),/farm/.test(file)?2:/plow|bus|fire/.test(file)?1:0,source.rest,source.idx,source.ids))
  let r;do r=c.next();while(subito&&!r.done)
  if(r.done){scheletri.set(file,g=r.value);cantieri.delete(file)}
  return g
}

// How far out the skin of either flank lies, for every five centimetres upwards and along the car. Where no corner lies, what its neighbours have. (What lies far
// inside, a sheet behind the door, a seat, does not count.)
const CELLA=.05,ALTE=34
function fiancate(p,box){
  const n=ceil((box.z1-box.z0)/CELLA)+1,out=new Float32Array(2*n*ALTE),least=.62*box.x
  for(let j=0;j<p.length;j+=3){const a=Math.floor(p[j+1]/CELLA),b=Math.floor((p[j+2]-box.z0)/CELLA),x=p[j],q=abs(x);if(q<.12||a<0||a>=ALTE||b<0||b>=n)continue;const k=((x<0?0:n)+b)*ALTE+a;if(q>out[k])out[k]=q}
  out.n=n;out.least=least
  return out
}
// Cells whose skin at rest is known from corners of its own: the others are filled from their neighbours, in both lists alike.
function colma(quieta,ora){
  const {n,least}=quieta,note=new Uint8Array(quieta.length);for(let k=0;k<note.length;k++)note[k]=quieta[k]>least&&ora[k]>.12?1:0
  for(let giro=0;giro<6;giro++){
    const was=note.slice()
    for(let s=0;s<2;s++)for(let b=0;b<n;b++)for(let a=0;a<ALTE;a++){
      const k=(s*n+b)*ALTE+a;if(was[k])continue
      let q=0,o=0,m=0;for(let u=max(0,b-1);u<=min(n-1,b+1);u++)for(let v=max(0,a-1);v<=min(ALTE-1,a+1);v++){const c=(s*n+u)*ALTE+v;if(was[c]){q+=quieta[c];o+=ora[c];m++}}
      if(m){quieta[k]=q/m;ora[k]=o/m;note[k]=1}
    }
  }
}

const moto=()=>({state:0,load:0,colpo:0,ora:-9,a:0,w:0,side:1,rest:0,since:0,mesh:null,body:null,pivot:new V()})
// How a panel gives way: loose at this change of speed (m/s), off at that one.
const soglie={muso:[5.4,12],coda:[5.4,12],cofano:[6.5,21],baule:[7,20],portaL:[6.5,14],portaR:[6.5,14],parafL:[8,17],parafR:[8,17]}
const orizzontale=name=>name==='muso'||name==='coda'
// Their wing's blade lies in the lid's region and its feet stand on the body: open, the lid would carry the blade off its feet. It stays shut until it flies off.
const alati=new Set(['0','1','hyper'])

export class Scocca{
  constructor(panel){
    this.panel=panel;this.moti=null;this.loose=0;this.free=0;this.scrape=0;this.geo=[];this.fodere=[]
    this.spinta=0;this.fold=0;this.avanti=this.dietro=this.doveA=this.doveD=0;this.ora=0;this.attesa=null;this.visto=0;this.fianco=false;this.lati=-1 // (fianco: a door or a wing was pressed in; lati: the state of the skin that the structure knows)
    // the bonnet's sheet: hinge z, length, how far its front is pushed back, crease;
    // and where the push is, how the crease runs, whether it is being drawn
    this.uniforms={piega:{value:new T.Vector4(-.9,1.2,0,.46)},piegaX:{value:new V()},
      // the regions, which of them are open, and the piece that is being drawn (-1 the shell)
      zonaA:{value:[...Array(8)].map(()=>new T.Vector4(0,9,9,9))},zonaB:{value:[...Array(8)].map(()=>new T.Vector4())},zonaC:{value:[...Array(8)].map(()=>new T.Vector4())},
      aperto:{value:new Float32Array(8)},aperti:{value:0},quale:{value:-1}}
  }
  get active(){return this.loose+this.free>0}
  // How much shorter the body is at its nose (0) or its tail (1): pushed in, or without its bumper. The dark under the car follows (impronta.js).
  corto(end){return (end?this.dietro:this.avanti)+(this.moti&&this.moti[end]?.state===3?.2:0)}
  parts(){
    if(this.list)return this.list
    const p=this.panel,d=p.car.data
    this.file=modelOf(d.model??d.variant??d.id).file
    this.list=pezzi(p.source,this.file)
    const {zonaA,zonaB,zonaC}=this.uniforms;this.list.forEach(({zona:{a,b,c}},k)=>{zonaA.value[k].set(...a);zonaB.value[k].set(...b);zonaC.value[k].set(...c)})
    return this.list
  }
  // A blow in the car's frame, after the shell has been dented.
  strike(f,hit,settled=false){
    if(!this.panel.car)return
    const dv=f.dv,parts=this.parts();if(!parts.length||dv<.3)return
    this.moti??=parts.map(moto);this.settled=settled
    const end=abs(f.nz),flank=abs(f.nx),nose=f.pz<-1.1&&f.nz<-.2,back=f.pz>1.1&&f.nz>.2
    const take=(k,dose,side,wear)=>{
      const m=this.moti[k],p=parts[k];if(m.state>2||!p.corti)return // (nothing but sheets that run on far beyond it: no piece that could come off)
      const [a,b]=soglie[p.name],ala=k===3&&alati.has(this.file);let more=dose
      // A knock below three fifths of what the mount holds leaves it as it was, however often it comes, and of the touches of one bump only the
      // strongest counts. (Every touch was added up: two light bumps in a race stood the Corsa's lid up half a metre, in front of the rear window.)
      if(!wear&&!settled){
        if(dose<.6*a)return
        if(this.ora-m.ora<.4)more-=m.colpo
        m.ora=this.ora;if(more<=0)return
        m.colpo=dose
      }
      m.load+=more
      if(m.state===0){if(m.load>(ala?b:a))ala?this.stacca(k,hit,f):this.apri(k,side,dose)}
      else if(m.load>b||dose>a*1.1&&m.since>.3)this.stacca(k,hit,f)
    }
    if(hit.scrape){
      // a long rub along a rail wears the corner of a bumper loose
      if(f.pz<-1.3)take(0,dv*.55+.02*min(20,abs(f.slip)),sign(f.px)||1,true);else if(f.pz>1.3)take(1,dv*.55+.02*min(20,abs(f.slip)),sign(f.px)||1,true)
      return
    }
    if(nose){
      const off=abs(f.px)>.3
      take(0,dv*(.6+.4*end),off?sign(f.px):f.px>=0?1:-1)
      if(end>.45){
        this.spinta=min(.5,this.spinta+f.crush*.9*end);this.uniforms.piegaX.value.x=clamp(f.px,-.7,.7)
        take(2,dv*end*(1-.35*smooth(.5,1,abs(f.px))),1)
        if(off||dv>14)take(f.px<0?6:7,dv*(off?1:.7),1)
        if(dv>17)take(f.px<0?7:6,dv*.62,1)
      }else if(flank>.5)take(f.px<0?6:7,dv*flank,1)
    }
    if(back){take(1,dv*(.6+.4*end),abs(f.px)>.3?sign(f.px):f.px>=0?1:-1);if(end>.45)take(3,dv*end,1)}
    if(flank>.6&&f.pz>-1.2&&f.pz<1)take(f.nx<0?4:5,dv*flank,1)
    if(flank>.6&&f.pz<=-.9&&!nose)take(f.nx<0?6:7,dv*flank,1)
    // a car that lands on its roof or its nose shakes everything open
    if(hit.ground&&dv>5)for(let k=2;k<6;k++)take(k,dv*.45*(.5+((k*7+Math.round(dv*10))%5)/5),1,true)
    if(flank>.5)this.fianco=true
    this.schiaccia(f)
  }
  // The skeleton under the skin, as soon as something opens.
  shell(){
    if(this.telaio)return
    const {car,source}=this.panel,box=this.list.box,file=this.file
    const g=scheletro(file,box,source)
    if(!this.ossa){this.ossa=g.clone();this.ossa.boundingSphere=new T.Sphere(new V(0,.8,0),3.2);this.rest=g.attributes.position.array}
    if(this.avanti>0)this.piega(-1);if(this.dietro>0)this.piega(1)
    this.tela??=telaio(this.panel.original.uniforms) // (kept for the next crash, and with it its program)
    this.telaio=new T.Mesh(this.ossa,this.tela);this.telaio.name='Under the panels'
    this.dress(this.telaio,car);car.shell.add(this.telaio);this.telaio.updateMatrixWorld(true);this.lati=-1;this.fianchi()
  }
  // Where the flank was pressed in, what stands behind it gives way too: seat, floor, sill, dashboard and inner wing stay five centimetres behind the skin as it lies now.
  // (Of Shale and Kestrel they stood before the dented door.) After every result of the worker, which moves the skin.
  fianchi(){
    const P=this.panel.geometry.attributes.position;if(!this.ossa||!this.telaio||!this.fianco||this.lati===P.version)return
    this.lati=P.version
    const {box}=this.list,quieta=fiancate(this.panel.source.rest,box),ora=fiancate(P.array,box),n=quieta.n;colma(quieta,ora)
    const a=this.ossa.attributes.position,p=a.array,via=this.ossa.userData.sedili??[];let mosso=false
    for(let i=0;i<p.length;i+=3){
      const x=p[i],q=abs(x);if(q<.12)continue
      const b=Math.floor((p[i+2]-box.z0)/CELLA),v=Math.floor(p[i+1]/CELLA),o=x<0?0:n;let t=9
      // (the lowest place round it, and up to a hand above: a floor does not stand out under a door)
      for(let u=max(0,b-1);u<=min(n-1,b+1);u++)for(let w=max(0,v-1);w<=min(ALTE-1,v+3);w++){const k=(o+u)*ALTE+w;if(quieta[k]-ora[k]>.012&&ora[k]<t)t=ora[k]}
      if(q>t-.05){
        mosso=true
        // (a seat that the door has reached is left out as a whole: pressed flat it looked like a box on the door)
        const g=via.find(r=>i>=3*r[0]&&i<3*r[1]);if(g){for(let j=3*g[0];j<3*g[1];j+=3){p[j]=x<0?-.1:.1;p[j+1]=.4;p[j+2]=.3}i=3*g[1]-3}
        else p[i]=(x<0?-1:1)*max(.1,t-.05)
      }
    }
    if(mosso)a.needsUpdate=true
  }
  // Only where something has opened: nose (1), cabin (2) or tail (4). The other end is whole, and what stands in there has nothing to look for under its bumper.
  mostra(k){
    const v=this.visto|=k===0||k===2||k>5?1:k===1||k===3?4:2,P=this.ossa.userData.parti,da=P[v&1?0:v&2?1:2],a=P[v&4?2:v&2?1:0]
    this.ossa.setDrawRange(da[0],a[0]+a[1]-da[0])
  }
  vesti(material){for(const m of this.moti)if(m.mesh&&m.mesh.material!==material)m.mesh.material=material}
  dress(mesh,car){mesh.layers.mask=car.shell.layers.mask;mesh.renderOrder=car.shell.renderOrder;mesh.receiveShadow=mesh.castShadow=false}
  // The front (or the rear) is shorter now: the parts in it are pushed together, most where it was hit.
  schiaccia(f){
    const end=abs(f.nz);if(end<.4||f.crush<.03)return
    const s=sign(f.nz);if(s<0){this.avanti=min(.56,this.avanti+f.crush*.92*end);this.doveA=f.px}else{this.dietro=min(.56,this.dietro+f.crush*.92*end);this.doveD=f.px}
    if(this.ossa)this.piega(s)
  }
  piega(s){
    const {z0,z1}=this.list.box,a=this.ossa.attributes.position,r=this.rest,p=a.array,L=1.25,push=s<0?this.avanti:this.dietro,px=s<0?this.doveA:this.doveD
    for(let i=0;i<p.length;i+=3){
      const x=r[i],y=r[i+1],depth=s<0?r[i+2]-z0:z1-r[i+2];if(depth>L)continue
      const k=push*(1-.62*smooth(.1,1.5,abs(x-px)))*(1-max(0,depth)/L)
      // no two parts give way alike: each hand's breadth goes its own way, sheets come to lie in folds
      p[i+2]=r[i+2]-s*k*(1+.07*sin(x*13+y*17+depth*9));p[i+1]=y+k*(.13*sin(x*8+depth*6)+.035*sin(depth*27+x*5));p[i]=x+k*.045*sin(y*15+depth*21)
    }
    a.needsUpdate=true;this.lati=-1
  }
  apri(k,side,dose){
    const {panel}=this,p=this.list[k],m=this.moti[k],{geometry,car}=panel
    this.shell();this.mostra(k)
    // its triangles leave the shell's list and get one of their own
    const main=geometry.index,a=main.array,own=new Uint32Array(p.tri.length*3)
    // (from the untouched list: a neighbour may have taken a border triangle's place already)
    const src=panel.source.idx;let n=0;for(const i of p.tri){own[n++]=src[i];own[n++]=src[i+1];own[n++]=src[i+2]}
    for(const i of p.full)a[i+1]=a[i+2]=a[i]
    for(const i of p.linee)a[i+1]=a[i+2]=a[i]
    this.uniforms.aperto.value[k]=p.pulito?2:1;this.uniforms.aperti.value=1
    main.clearUpdateRanges();main.needsUpdate=true
    let g=this.geo[k];if(!g){g=this.geo[k]=new T.BufferGeometry();g.attributes=geometry.attributes;g.boundingSphere=geometry.boundingSphere;g.setIndex(new T.BufferAttribute(own,1))}
    else{g.index.array.set(own);g.index.needsUpdate=true}
    const mesh=m.mesh=new T.Mesh(g,lamiera.fit(panel.material)?panel.material:panel.original);mesh.name='Loose '+p.name;mesh.frustumCulled=false;this.dress(mesh,car)
    // What reaches far out of the region (SPORGE) is only drawn by the paint that cuts it off at the gap. Every other program that ever comes by, the
    // shadow map's too, leaves it out; it stays with the car, whose list keeps all border triangles.
    const {piegaX,quale}=this.uniforms,fold=p.name==='cofano'?1:.25
    g.setDrawRange(0,3*p.corti)
    mesh.onBeforeRender=(r,scene,camera,_,paint)=>{g.drawRange.count=3*(paint===panel.material?p.tri.length:p.corti);piegaX.value.z=fold;quale.value=k;panel.material.uniformsNeedUpdate=true}
    mesh.onAfterRender=()=>{g.drawRange.count=3*p.corti;piegaX.value.z=0;quale.value=-1;panel.material.uniformsNeedUpdate=true}
    if(p.name==='cofano'){
      const {piega}=this.uniforms,h=p.hinge(1)
      piega.value.set(h[2],h[2]-p.center.z+p.half.z-.01,0,.44+.05*sin(dose)); // (from the hinge to the lip; its rear corners may lie behind the hinge)
      piegaX.value.y=.1*sin(dose*3.1)
      this.fold=0 // (drawn with the fold, the shell without: the same program and material)
      // Up to a hard blow the latch holds: hinge and latch keep the ends of the sheet, it buckles to a tent between them. Burst, it flies open, and of the
      // tent only the crease is left. (It was both at once: the rear half stood upright before the glass, the front half lay level in the air on top.)
      m.scatto=dose>14+5*abs(sin(dose*5.7))
    }
    mesh.userData.corti=p.corti;vela(mesh,car)
    if(foderato(p,this.file)){
      const t=modello(this.file,p.name,panel.source,p)
      if(t){const q=this.fodere[k]??=new Fodera(t,this.tela,p.name);q.mesh.material=this.tela;this.dress(q.mesh,car);q.v=-1;this.fodera(k);mesh.add(q.mesh)}
    }
    car.shell.add(mesh);this.corredo(k,mesh)
    m.state=1;m.since=0;m.side=side||1;m.pivot.set(...p.hinge(-m.side))
    // how far it hangs or stands open
    const reach=2*p.half.x*.86,floor=p.center.y-p.half.y
    m.rest=orizzontale(p.name)?clamp(Math.asin(min(.6,(floor-.015)/reach)),.05,.45):p.name==='cofano'?m.scatto?clamp(.02+dose*.005,.03,.12):min(.08,.03+.003*dose):p.name==='baule'?camion(this.file)||p.anta?.5:clamp(.1+.006*dose,.12,.2):p.name[0]==='p'&&p.name[1]==='a'?min(.2+.012*dose,/plow|bus|fire|farm|ridge/.test(this.file)?.1/p.half.z:9):.34
    m.a=this.settled?m.rest:.02
    m.w=this.settled||p.name==='cofano'&&!m.scatto?0:p.name==='cofano'||p.name==='baule'?1+dose*.2:2+dose*.12
    this.loose++;this.pose(k)
  }
  // The inner side hangs from the sheet: after a blow, and as long as the bonnet buckles, it follows.
  fodera(k){const {piega,piegaX}=this.uniforms;this.fodere[k].segui(this.panel.geometry.attributes.position,k===2?piega.value:null,piegaX.value)}
  // Wing, lip and skirts that were bolted on in the garage go with the panel they sit on.
  corredo(k,mesh){
    const kit=this.panel.car.kit,name=this.list[k].name,parti=kit?.geometry.userData.parti,want=name==='muso'?'lip':name==='baule'?'wing':null
    if(!parti||!want)return
    const q=parti.find(e=>e.name===want);if(!q||q.via)return
    const g=kit.geometry,index=g.index,own=index.array.slice(q.start,q.start+q.count)
    this.kit??=[];this.kit.push({g,q,own});q.via=true
    index.array.fill(index.array[q.start]??0,q.start,q.start+q.count);index.needsUpdate=true
    const h=new T.BufferGeometry();h.attributes=g.attributes;h.setIndex(new T.BufferAttribute(own.slice(),1));h.boundingSphere=g.boundingSphere
    const m=new T.Mesh(h,kit.material);m.name='Loose '+want;m.frustumCulled=false;this.dress(m,this.panel.car);mesh.add(m)
  }
  pose(k){
    const p=this.list[k],m=this.moti[k],{mesh,pivot,a,side}=m
    if(!mesh)return
    if(orizzontale(p.name)){
      // hangs by the other corner: down, and swung out in front or behind
      const s=side,aft=p.name==='muso'?-1:1
      q0.setFromAxisAngle(Z,-s*a);q1.setFromAxisAngle(Y,-s*aft*a*.85);q0.premultiply(q1)
    }else if(p.name==='cofano')q0.setFromAxisAngle(X,a)
    else if(p.anta)q0.setFromAxisAngle(Y,-a*1.4)
    else if(p.name==='baule')q0.setFromAxisAngle(X,camion(this.file)?a*2.2:-a)
    // A door hangs at its front edge, a wing holds on at its rear one: both stand out from the car. (The doors had the sign of the wings: a struck door swung INTO the
    // cabin, a hand's breadth and more behind the seat.)
    else q0.setFromAxisAngle(Y,(p.name[1]==='o'?1:-1)*p.side*a)
    mesh.quaternion.copy(q0)
    mesh.position.copy(pivot).sub(a0.copy(pivot).applyQuaternion(q0))
  }
  // From the hinge into the open.
  stacca(k,hit,f){
    const {panel,fx}=this,p=this.list[k],m=this.moti[k],{car}=panel;if(!fx?.stay){this.attesa=[k,hit,f];return} // (the very first blow: with the next picture)
    if(m.state===0)this.apri(k,1,6)
    const mesh=m.mesh;car.shell.updateWorldMatrix(true,false);mesh.updateMatrix()
    const at=a0.copy(p.center).applyMatrix4(mesh.matrix).clone(),state=this.state,flat=p.name==='cofano'||p.name==='baule',b=m.body={...ballistic(),q:new Q(),axis:new V(),part:p,
      // as it is bent now, and it comes to rest on its flat side
      contour:contorno(panel.geometry.attributes.position.array,panel.source.idx,p.full,p.center),piatto:orizzontale(p.name)?Z:p.side?X:Y,
      width:p.half.x,length:p.half.z,thickness:p.half.y,gravity:9.81,drag:flat?.42:.24,elastic:.24,friction:.5,finish:.3,life:1e9,age:0,big:true,
      chip:{at:new V(),normal:new V(),tangent:new V(),left:9,power:0,ready:.05}}
    const speed=state?.vel??state?.speed??0,v=state?pointVelocity(car,state,at.x,at.z,hit?.speed!=null&&f?.dv>9?hit.speed*.5+speed*.5:undefined,at.y):new V()
    b.p.copy(at).applyMatrix4(car.shell.matrixWorld)
    b.q.setFromRotationMatrix(car.shell.matrixWorld).multiply(mesh.quaternion)
    b.v.copy(v).multiplyScalar(.86)
    const out=b0.set(p.side||(orizzontale(p.name)?m.side*.7:.2),p.name==='cofano'?1.5:.55,p.name==='coda'||p.name==='baule'?.8:p.name==='muso'?-.35:.1).transformDirection(car.shell.matrixWorld),force=clamp((f?.dv??6)*.16,.8,3.6)
    b.v.addScaledVector(out,force)
    b.axis.set(p.name==='cofano'?1:.3,p.side||.4,p.name==='cofano'?.15:.7).normalize();b.spin=(p.name==='cofano'?4.5:2.4)+force*1.3
    b.ground.rails=fx.rails;release(b,state?.d??0)
    mesh.removeFromParent();fx.stay.add(mesh);mesh.layers.mask=car.shell.layers.mask;m.state=3;this.loose--;this.free++
    if(k===2&&this.tela)this.tela.uniforms.scoperto.value=1 // the sky looks in where the bonnet was
    this.place(m)
  }
  place(m){
    const b=m.body,c=b.part.center;m.mesh.quaternion.copy(b.q);m.mesh.position.copy(b.p).sub(a0.copy(c).applyQuaternion(b.q))
  }
  // Swinging, dragging and flying. s: the state of the car it belongs to.
  step(fx,s,dt,field){
    this.fx=fx;this.state=s
    if(!this.moti||dt<=0)return
    this.ora+=dt;if(this.attesa){const [k,hit,f]=this.attesa;this.attesa=null;if(this.moti[k].state<3&&this.panel.car)this.stacca(k,hit,f)}
    if(this.fold<this.spinta)this.fold=min(this.spinta,this.fold+dt*(1.2+9*this.spinta))
    // the further the lid has opened, the less the nose still pushes its sheet together
    if(this.fold>0){const {piega}=this.uniforms,m=this.moti[2];piega.value.z=m.scatto?min(this.fold,piega.value.y*(.5-.44*smooth(.05,.45,m.state===3?1:m.a))):this.fold}
    if(!this.loose&&!this.free)return
    this.fianchi()
    const car=this.panel.car,go=s.vel??s.speed??0,speed=abs(go),ax=clamp(s.ax||0,-25,25),ay=clamp(s.ay||0,-25,25),shake=sin(fx.time*47)*smooth(3,25,speed),inside=!!fx.dentro&&car===fx.player?.car,cassone=camion(this.file)
    for(let k=0;k<this.moti.length;k++){
      const m=this.moti[k],p=this.list[k]
      if(m.mesh&&this.fodere[k]?.mesh.parent===m.mesh)this.fodera(k)
      if(m.state===3){
        const b=m.body;if(b.settled)continue
        b.age+=dt;advance(b,dt,field);if(b.age>9||b.age>=b.life)b.settled=true
        if(!Number.isFinite(b.p.x+b.p.y+b.p.z+b.q.x+b.q.w)){b.settled=true;m.mesh.visible=false;continue} // (no place any more: better gone than drawn across the road)
        this.place(m);continue
      }
      if(!m.state||!car)continue
      m.since+=dt
      const n=ceil(dt/.009),h=dt/n,name=p.name
      for(let i=0;i<n;i++){
        let acc
        if(orizzontale(name))acc=(m.rest-m.a)*90-m.w*7+shake*9
        // under the sheet the wind lifts it, more the further it stands open
        else if(name==='cofano'&&!m.scatto)acc=(m.rest-m.a)*160-m.w*9+shake*3
        else if(name==='cofano')acc=(m.rest-m.a)*(m.a>.9?6:26)-m.w*2.6+(go>0?.024*speed*speed*min(1,m.a*4):0)-ax*.5+shake*5
        else if(name==='baule')acc=(m.rest-m.a)*(cassone||p.anta?16:34)-m.w*(cassone||p.anta?2.2:4.2)+ax*.5-(go>0?.006*speed*speed:0)+shake*4
        else if(k>5)acc=(m.rest-m.a)*70-m.w*5+shake*16
        else acc=(m.rest-m.a)*5-m.w*1.6+p.side*ay*.55-ax*.7-(go>0?.012*speed*speed*m.a:0)+shake*3
        m.w+=acc*h;m.a+=m.w*h;if(!Number.isFinite(m.a)){m.a=m.rest;m.w=0}
        // seen from behind the wheel an open bonnet must not blind the driver
        const top=name==='cofano'?m.scatto?inside?.2:1.05:.12:name==='baule'?1.1:k>5?.75:p.side?1.15:m.rest+.03
        if(m.a<.015){m.a=.015;m.w*=-.3}else if(m.a>top){m.a=top;m.w*=-.28}
      }
      this.pose(k)
      // the end that touches the road grinds
      if(orizzontale(name)&&speed>4&&m.a>m.rest*.8){this.scrape+=dt*speed*1.6;if(this.scrape>1){this.scrape%=1;fx.sfrega?.(car,s,m.side*p.half.x*.8,.03,p.center.z)}}
      // the wind takes an open bonnet, the road a bumper that drags too long
      if(name==='cofano'&&m.a>.97&&speed>16&&m.since>.6||orizzontale(name)&&m.since>5+3*k&&speed>9||(k===4||k===5)&&m.since>9&&speed>12)this.stacca(k,null,null)
    }
  }
  // Nobody watched it break: on a rival out of sight everything hangs as it would by now.
  repair(){
    if(this.kit){for(const {g,q,own} of this.kit){g.index.array.set(own,q.start);g.index.needsUpdate=true;q.via=false}this.kit=null}
    if(this.moti){
      for(const m of this.moti)if(m.mesh){m.mesh.removeFromParent();m.mesh=null}
      for(const q of this.fodere)q?.mesh.removeFromParent()
      if(this.loose||this.free){const index=this.panel.geometry.index;index.array.set(this.panel.source.idx);index.clearUpdateRanges();index.needsUpdate=true}
    }
    this.telaio?.removeFromParent();this.telaio=null;this.visto=0;if(this.tela)this.tela.uniforms.scoperto.value=0;this.moti=null;this.loose=this.free=0
    this.spinta=this.fold=this.avanti=this.dietro=0;this.attesa=null;this.fianco=false;this.lati=-1;this.uniforms.piega.value.z=0;this.uniforms.aperto.value.fill(0);this.uniforms.aperti.value=0
    if(this.ossa){this.ossa.attributes.position.array.set(this.rest);this.ossa.attributes.position.needsUpdate=true}
  }
  // The car mesh goes to somebody else, or comes back to this one.
  detach(){this.telaio?.removeFromParent();if(this.moti)for(const m of this.moti)if(m.mesh&&m.state<3)m.mesh.removeFromParent()}
  attach(car){
    if(this.tela)for(const k in this.tela.uniforms)if(this.panel.original.uniforms[k])this.tela.uniforms[k]=this.panel.original.uniforms[k]
    if(this.telaio)car.shell.add(this.telaio)
    if(this.moti)for(const m of this.moti)if(m.mesh&&m.state<3)car.shell.add(m.mesh)
  }
  // The attributes belong to the shell's geometry, which frees them itself.
  dispose(){this.repair();for(const q of this.fodere)q?.dispose();this.fodere.length=0;this.tela?.dispose();this.tela=null;for(const g of this.geo)if(g){g.attributes={};g.dispose()}this.geo.length=0;this.ossa?.dispose();this.ossa=null}
}

// Sheet metal keeps its length: when the front edge of the bonnet is pushed back it
// buckles up along a crease. Vertex shader part for the damage material.
// Cuts the shell and the loose pieces along the gaps between the panels. orlo: 0 at the cut edge.
export const taglioGLSL=/*glsl*/`
  uniform vec4 zonaA[8],zonaB[8],zonaC[8];
  uniform float aperto[8],aperti,quale;
  float orlo;
  float zona(int k,vec3 p,float m){
    vec4 a=zonaA[k],b=zonaB[k],c=zonaC[k];
    // (all sums, no 'and' and no 'or': a Mac's translator writes each of those out as a block of its own. Glass, 1, has no part in 1 and 2, black plastic, 3, none in 2)
    if(max(abs(abs(m-2.)-1.),abs(b.w-1.25-.25*m)-1.25+.25*m)<.1)return -1.;
    float x=mix(abs(p.x),p.x*a.x,abs(a.x)),da=p.z-a.w,fin=b.z-p.z;
    fin=max(fin,min(fin+max(c.z,0.),x-c.y));da=max(da,min(da-min(c.z,0.),x-c.y));
    float q=min(min(x-a.y,b.x+c.x*clamp((c.y-p.z)/1.3,0.,1.)-x),min(min(p.y-a.z,da),fin));
    return min(q,b.y+c.w*p.z-p.y+99.*step(2.5,b.w)*step(abs(m-1.),.1));
  }
  void taglio(){
    orlo=1.;if(aperti<.5)return;
    // (r: 0, 1 or 2 of the region the dot lies in; less 9 for each finish that is not paint, for only the paint has a sheet of its own)
    float m=floor(vFinish.x+.5),e=1.,r=0.;int di=-1,qui=int(quale+.5);
    for(int k=0;k<8;k++){
      float q=zona(k,vLocal,m),g=aperto[k];
      if(q>0.){di=k;r=g;e=min(e,q);break;}
      if(min(max(g,quale+1.)-.5,1.5-g+9.*m)>0.)e=min(e,-q);
    }
    // (2: a sheet of its own, which no line has to cut out of the rest)
    if(quale<-.5){if(r>.5){if(r-9.*m<1.5)discard;e=1.;}}
    else if(aperto[qui]-9.*m>1.5)e=1.;
    else if(di!=qui)discard;
    orlo=smoothstep(.001,.0075,e);
  }
`
export const piegaGLSL=/*glsl*/`
  uniform vec4 piega;
  uniform vec3 piegaX;
  void piegaCofano(){
    float back=piega.z*(1.-.45*smoothstep(.1,1.3,abs(restPoint.x-piegaX.x)));
    float L=piega.y,c=clamp(piega.w+piegaX.y*restPoint.x,.3,.65),s=(piega.x-restPoint.z)/L;
    // A tent has its limit: from some 36 degrees at the hinge on the sheet does not rise any more, it is pressed together in pleats.
    float D=max(L-back,.3*L),E=min(L,D/.87),pressed=1.-E/L,A=c*E,B=E-A;
    float ca=clamp((A*A+D*D-B*B)/(2.*A*D),0.,1.),cb=clamp((B*B+D*D-A*A)/(2.*B*D),0.,1.);
    float a=acos(ca),b=acos(cb),t=max(s,0.);
    float over=smoothstep(c-.035,c+.035,t),first=min(t,c)*E,second=max(t-c,0.)*E;
    vec3 dent=(position-restPoint)*vec3(.7,.3,.12);
    // small waves run across the sheet beside the crease
    float wave=.018*min(1.,back*4.)*sin(restPoint.x*11.+t*9.)*(1.-smoothstep(0.,.3,abs(t-c)));
    float pleat=.05*pressed*smoothstep(.02,.25,t)*(1.-smoothstep(.93,1.,t)),run=t*25.+1.5*sin(restPoint.x*2.7);
    vec3 p=restPoint+dent;
    p.y+=first*sin(a)-second*sin(b)+wave+pleat*sin(run);
    p.z=mix(restPoint.z,piega.x-first*cos(a)-second*cos(b),step(0.,s))+dent.z;
    float w=mix(a,-b,over)*smoothstep(0.,.04,s);
    vec3 n=normalize(mix(restNormal,normal,.5));n.z+=n.y*pleat*25.*cos(run)/E;vRetta.w=w;n.yz=vec2(n.y*cos(w)-n.z*sin(w),n.y*sin(w)+n.z*cos(w));
    n.x+=.2*min(1.,back*4.)*cos(restPoint.x*11.+t*9.)*(1.-smoothstep(0.,.3,abs(t-c)));
    vFace=n;vNormal=mat3(modelMatrix)*n;
    vWorld=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
    // bare metal and cracked lacquer along the crease
    float bent=(1.-smoothstep(.0,.09,abs(t-c)))*min(1.,back*5.);
    vCrease=max(vCrease,vec4(.75*bent,.9*bent,0.,0.));
    vCrease.zw=mix(vCrease.zw,vec2(restPoint.x*.9+.5,t)*vCrease.x,step(.01,bent));
  }
`
export {SQRT1_2}

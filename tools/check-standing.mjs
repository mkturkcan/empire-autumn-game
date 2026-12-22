// Does everything stand on the ground as it is DRAWN?
//   node tools/check-standing.mjs [road ...] [n=12] [only=cars,posts] [json=out.json] [list=1] [trees=0]
// list=1 ends with every gap over 3 cm on all roads, the widest first: it should be empty.
// One Node child per road, all six at once, about a minute, no graphics card.
// Every child builds the road with the page's own modules: the hill and road
// chunks, lots, drives, walks and the far ground become one soup of triangles,
// and everything that stands on them (buildings, fittings, posts, rails, signs,
// walls, docks, trees, stones, parked cars) is taken from the very buffers that
// are drawn, never from the plan. Faces carry the name of the function that
// built them (the call stack), so a class is a rule in the source and a fault
// points at its file.
//   floats   the lowest point hangs more than 3 cm over the drawn ground and
//            nothing carries it from below
//   gap      it stands, but a foot or a stretch of its lower edge is in the air
//   deep     deeper in the ground than its height allows
//   steep    the ground under it is steeper than such a thing stands on
//   water, road, inside: in the water, on the carriageway, in a house or in
//            another object
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'

const ROADS=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],args=process.argv.slice(2)
const opt=(k,v)=>{const a=args.find(q=>q.startsWith(k+'='));return a?a.slice(k.length+1):v}
const child=opt('road',null)
if(!child){
  const want=args.filter(a=>ROADS.includes(a)),t0=Date.now(),rest=args.filter(a=>!ROADS.includes(a)),all={}
  await Promise.all((want.length?want:ROADS).map(r=>new Promise(ok=>{let tries=0;const go=()=>{
    const p=spawn(process.execPath,['--max-old-space-size=6000',fileURLToPath(import.meta.url),'road='+r,...rest],{stdio:['ignore','pipe','pipe']});let o='',e=''
    p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>e+=d)
    p.on('close',c=>{
      // (a module that somebody is writing at this very moment: ask again)
      if(c&&/SyntaxError|ReferenceError|TypeError|ERR_/.test(e)&&tries++<6){setTimeout(go,5000);return}
      const k=o.lastIndexOf('\n@@');if(k>=0){try{all[r]=JSON.parse(o.slice(k+3))}catch{}o=o.slice(0,k)}console.log(o.trimEnd()+(c?'\n'+r+' FAILED '+e.slice(-1500):''));ok()})};go()
  })))
  // all roads in one table
  const rows=new Map(),keys=['n','floats','gap','deep','steep','water','road','inside']
  for(const [r,q] of Object.entries(all))for(const [k,v] of Object.entries(q.classes)){let w=rows.get(k);if(!w)rows.set(k,w=Object.fromEntries(keys.map(k=>[k,0])));for(const j of keys)w[j]+=v[j]||0}
  if(rows.size){
    console.log('\nALL ROADS'.padEnd(27)+keys.map(k=>k.padStart(8)).join(''))
    for(const [k,w] of [...rows].sort((a,b)=>b[1].floats+b[1].gap-a[1].floats-a[1].gap))console.log('  '+k.padEnd(24)+keys.map(j=>String(w[j]||(j==='n'?0:'.')).padStart(8)).join(''))
  }
  const out=opt('json',null);if(out)fs.writeFileSync(out,JSON.stringify(all))
  const over=Object.entries(all).flatMap(([r,q])=>q.faults.filter(f=>/floats|gap/.test(f.what)&&f.v>.03).map(f=>({...f,r}))).sort((a,b)=>b.v-a.v)
  if(opt('list',null))for(const f of over)console.log(f.v.toFixed(2).padStart(6)+' m  '+f.r.padEnd(10)+('d'+f.d.toFixed(0)+' '+(f.l<0?'L':'R')+Math.abs(f.l).toFixed(1)).padEnd(15)+f.k+' '+f.what+(f.by?'  '+f.by:''))
  console.log('over 3 cm: '+over.length+' of '+[...rows].reduce((a,[,w])=>a+w.n,0))
  console.log(((Date.now()-t0)/1000).toFixed(0)+' s')
  process.exit(0)
}

// ---- one road
globalThis.__route=child;globalThis.location={search:'',href:'http://localhost/'}
const {min,max,abs,floor,ceil,round,hypot,sin,cos,atan2}=Math
const t0=performance.now(),lap=s=>opt('time',null)&&console.error(child,((performance.now()-t0)/1000).toFixed(1)+' s',s)
const load=f=>import(new URL('../src/'+f,import.meta.url))
const {suolo}=await load('suolo.js'),R=await load('route.js'),{real,CHUNK,PAVE,heading,roadPoint,bridges,towns,ranges}=R
const RB=await load('real-buildings.js'),{Mesh,cantiere,groundAt}=RB
const Road=await load('road.js'),{built}=await load('vicinanza.js'),{inWater}=await load('guado.js'),{presso,bordo}=await load('real-viali.js')
lap('modules')

// ---- who built it: the names on the call stack
const names=[],ids=new Map(),skip=/^(face|dolce|vtx|vertex|quad|forEach|map|get|Mesh\..*|box|new .*)$/
const frames=(_,s)=>s
function chain(){
  const o={},p=Error.prepareStackTrace;Error.prepareStackTrace=frames;Error.captureStackTrace(o,chain);const s=o.stack;Error.prepareStackTrace=p
  let k='',m=0
  for(const f of s){const n=f.getFunctionName();if(!n||n==="Mesh.<computed>"||n==="B.vertex"||skip.test(n.replace(/^(Mesh|Batch|Pile)\./,'')))continue;k+=(k?'<':'')+n.replace(/^Object\./,'');if(++m>6)break}
  let i=ids.get(k);if(i===undefined){i=names.length;ids.set(k,i);names.push(k)}
  return i
}
Error.stackTraceLimit=16
let cur=-1
const houses=[],houseOf=new Map(),own=()=>{const f=cantiere.f;if(!f)return -1;let i=houseOf.get(f);if(i===undefined){i=houses.length;houseOf.set(f,i);houses.push(f)}return i}
for(const k of ['face','dolce']){const f=Mesh.prototype[k];Mesh.prototype[k]=function(...a){const w=cur;if(w<0)cur=chain();try{return f.apply(this,a)}finally{cur=w}}}
{const v=Mesh.prototype.vtx;Mesh.prototype.vtx=function(...a){(this.tg??=[]).push(cur<0?chain():cur);(this.ow??=[]).push(own());return v.apply(this,a)}
 const g=Mesh.prototype.geometry;Mesh.prototype.geometry=function(){const q=g.call(this);if(q){q.tg=this.tg;q.ow=this.ow}this.tg=this.ow=null;return q}}
{const B=Road.Batch.prototype,v=B.vertex;B.vertex=function(...a){(this.tg??=[]).push(chain());return v.apply(this,a)}
 const p=B.packet;B.packet=function(){const q=p.call(this);if(q)q.tg=this.tg;return q}}

// ---- the ground: triangles in a grid
class Suolo{
  constructor(cell){this.c=cell;this.list=[];this.n=0}
  add(pos,idx,kind,ox=0,oz=0,oy=0,keep=null){this.list.push([pos,idx,kind,ox,oz,oy,keep]);this.n+=idx.length/3}
  seal(){
    const T=this.T=new Float32Array(this.n*9),K=this.K=new Uint8Array(this.n);let n=0,x0=1e9,z0=1e9,x1=-1e9,z1=-1e9
    for(const [P,I,kind,ox,oz,oy,keep] of this.list)for(let i=0;i<I.length;i+=3){
      if(keep&&!keep(i))continue
      for(let k=0;k<3;k++){const v=3*I[i+k],x=P[v]+ox,z=P[v+2]+oz;T[9*n+3*k]=x;T[9*n+3*k+1]=P[v+1]+oy;T[9*n+3*k+2]=z;if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z}
      K[n++]=kind
    }
    this.n=n;this.list=null
    const c=this.c,w=this.w=ceil((x1-x0)/c)+1,h=this.h=ceil((z1-z0)/c)+1;this.x0=x0;this.z0=z0
    const at=this.at0=new Int32Array(w*h+1)
    const span=(i,f)=>{const a=9*i,i0=floor((min(T[a],T[a+3],T[a+6])-x0)/c),i1=floor((max(T[a],T[a+3],T[a+6])-x0)/c),j0=floor((min(T[a+2],T[a+5],T[a+8])-z0)/c),j1=floor((max(T[a+2],T[a+5],T[a+8])-z0)/c);for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++)f(j*w+k)}
    for(let i=0;i<n;i++)span(i,k=>{at[k+1]++})
    for(let i=0;i<w*h;i++)at[i+1]+=at[i]
    const E=this.E=new Int32Array(at[w*h]),fill=at.slice(0,w*h)
    for(let i=0;i<n;i++)span(i,k=>{E[fill[k]++]=i})
    return this
  }
  // metres from a point to the nearest triangle (looked for within one cell)
  dista(x,y,z){
    const {T,E,c}=this,i0=floor((x-this.x0)/c),j0=floor((z-this.z0)/c);let m=1e9
    for(let j=max(0,j0-1);j<=min(this.h-1,j0+1);j++)for(let i=max(0,i0-1);i<=min(this.w-1,i0+1);i++)for(let e=this.at0[j*this.w+i];e<this.at0[j*this.w+i+1];e++){
      const a=9*E[e],A=[T[a],T[a+1],T[a+2]],u=[T[a+3]-A[0],T[a+4]-A[1],T[a+5]-A[2]],v=[T[a+6]-A[0],T[a+7]-A[1],T[a+8]-A[2]],p=[x-A[0],y-A[1],z-A[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
      const uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),pu=dot(p,u),pv=dot(p,v),D=uu*vv-uv*uv||1e-9;let s=(vv*pu-uv*pv)/D,t=(uu*pv-uv*pu)/D
      if(s<0||t<0||s+t>1){let best=1e9;for(const [s0,t0,ds,dt] of [[0,0,1,0],[0,0,0,1],[1,0,-1,1]]){const w=[u[0]*ds+v[0]*dt,u[1]*ds+v[1]*dt,u[2]*ds+v[2]*dt],q=[p[0]-u[0]*s0-v[0]*t0,p[1]-u[1]*s0-v[1]*t0,p[2]-u[2]*s0-v[2]*t0],k=min(1,max(0,dot(q,w)/(dot(w,w)||1e-9))),r=hypot(q[0]-w[0]*k,q[1]-w[1]*k,q[2]-w[2]*k);if(r<best)best=r}
        if(best<m)m=best}
      else m=min(m,hypot(p[0]-u[0]*s-v[0]*t,p[1]-u[1]*s-v[1]*t,p[2]-u[2]*s-v[2]*t))}
    return m
  }
  // the highest ground not above top; without any the lowest above it
  at(x,z,top=1e9){
    this.kind=-1;const {T,E,c}=this,i=floor((x-this.x0)/c),j=floor((z-this.z0)/c)
    if(i<0||j<0||i>=this.w||j>=this.h)return NaN
    let best=-1e9,over=1e9,kb=-1,ko=-1,low=-1e9 // low: the far ground, sunk under the near one
    for(let e=this.at0[j*this.w+i],n=this.at0[j*this.w+i+1];e<n;e++){
      const a=9*E[e],cx=T[a+6],cz=T[a+8],ux=T[a]-cx,uz=T[a+2]-cz,vx=T[a+3]-cx,vz=T[a+5]-cz,D=vz*ux-vx*uz;if(abs(D)<1e-7)continue
      const p=x-cx,q=z-cz,s=(vz*p-vx*q)/D;if(s<-1e-4)continue
      const t=(ux*q-uz*p)/D;if(t<-1e-4||s+t>1.0001)continue
      const y=s*T[a+1]+t*T[a+4]+(1-s-t)*T[a+7]
      if(this.K[E[e]]===4){if(y>low)low=y}
      else if(y<=top){if(y>best){best=y;kb=this.K[E[e]]}}else if(y<over){over=y;ko=this.K[E[e]]}
    }
    if(best<low&&(best>-1e8||over>1e8)){this.kind=4;return low>-1e8?low:NaN}
    this.kind=best>-1e8?kb:ko
    return best>-1e8?best:over<1e8?over:NaN
  }
}
const KIND={hill:0,road:1,pad:2,walk:3,far:4}

// ---- build the road
const stub=()=>new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),u=stub()
const warn=console.warn;console.warn=()=>{}
const case_=RB.loadRealBuildings(u);lap('houses')
const places=case_?(await load('real-luoghi.js')).loadLuoghi(u,case_):null;lap('places')
// (the whole list: realParked itself drops the bodies no fleet has been loaded for, and here none is.
// On 22 December that left this check without a single car, and it said nothing.)
const Parked=case_?await load('real-parked.js'):null,cars=Parked?(Parked.realParked({add(){}},[],u,{},case_),case_.userData.sosta||[]):[]
const near=new Suolo(3),soft=[] // soft: meshes of things
for(const root of [case_,places])root?.updateMatrixWorld(true),root?.traverse(m=>{
  const g=m.geometry;if(!g?.index||!g.attributes.position)return
  const e=m.matrixWorld.elements,o=[e[12],e[13],e[14]]
  if(/^(Drives and pads|Drives) • /.test(m.name))near.add(g.attributes.position.array,g.index.array,KIND.pad,o[0],o[2],o[1])
  else if(g.tg)soft.push({P:g.attributes.position.array,I:g.index.array,tg:g.tg,ow:g.ow,o,far:m.name==='far',near:m.name==='near'})
})
const works=[],rupe=new Suolo(3) // rupe: the rock walls, ground for stones and trees only
for(let i=max(built[0],-3);i<=built[1];i++)for(const {name,packet} of Road.roadData(i*CHUNK)){
  if(name==='hill')near.add(packet.position,packet.index,KIND.hill)
  else if(name==='road')near.add(packet.position,packet.index,KIND.road)
  else if(/rock/.test(name))rupe.add(packet.position,packet.index,KIND.hill)
  // (rock walls stand by themselves, water is no thing, the roots at a cut bank hang on purpose)
  else if(!/rock|stream|frangia/.test(name))works.push({P:packet.position,I:packet.index,tg:packet.tg,o:[0,0,0],name})
}
// docks and boats: what floats has a keel phase (look.z), the rest stands on the bottom
const craft=[]
if(real.water!=null)try{
  const {waterline}=await load('torrente.js'),{Ormeggi}=await load('ormeggi.js'),o=new Ormeggi(u,waterline()),A=names.length;names.push('dock','boat')
  o.root.traverse(m=>{const g=m.geometry;if(!/^Docks/.test(m.name)||!g)return;const P=g.attributes.position.array,L=g.attributes.look.array,n=P.length/3
    works.push({P,I:Uint32Array.from({length:n},(_,i)=>i),tg:Int32Array.from({length:n},(_,i)=>L[3*i+2]>0?A+1:A),o:[0,0,0],name:'craft'})})
}catch(e){console.error(child,'docks',String(e).slice(0,200))}
lap('chunks')
const Far=await load('real-far.js'),{SINK}=await load('pendio.js'),smooth=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
const farRoot=Far.loadRealFar(u),wide=new Suolo(24)
farRoot?.traverse(m=>{const g=m.geometry,a=g?.attributes;if(!/20 m/.test(m.name)||!a?.via)return
  const P=a.position.array,s=a.via.itemSize,sunk=P.slice();for(let i=0;i<P.length/3;i++){const l=abs(a.via.array[i*s]);sunk[3*i+1]-=SINK.reduce((q,[m,a,b])=>q+m*(1-smooth(a,b,l)),0)+.5*(1-smooth(150,170,l))}
  wide.add(P,g.index.array,KIND.far);near.add(sunk,g.index.array,KIND.far)})
wide.seal();near.seal();rupe.seal();lap('far')

// ---- pieces: welded corners, one source each
class Pezzi{
  constructor(){this.tag=[];this.own=[];this.mesh=[];this.box=[];this.pts=[];this.ax=[];this.edges=[]}
  add(m){const {P,I,tg,ow,o,far,name}=m
    const n=P.length/3,q=new Int32Array(n),size=1<<ceil(Math.log2(max(16,n*2))),slot=new Int32Array(size).fill(-1),par=new Int32Array(n)
    for(let i=0;i<n;i++){ // weld at 4 mm, within one source
      const x=round(P[3*i]*250),y=round(P[3*i+1]*250),z=round(P[3*i+2]*250),t=tg?tg[i]:0
      let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^Math.imul(t+7,2654435761))&(size-1)
      for(;;){const j=slot[h];if(j<0){slot[h]=i;q[i]=i;break}if(round(P[3*j]*250)===x&&round(P[3*j+1]*250)===y&&round(P[3*j+2]*250)===z&&(tg?tg[j]:0)===t&&(!ow||ow[j]===ow[i])){q[i]=j;break}h=h+1&size-1}
      par[i]=i
    }
    const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i}
    for(let i=0;i<I.length;i+=3){const a=find(q[I[i]]),b=find(q[I[i+1]]);if(a!==b)par[b]=a;const c=find(q[I[i+2]]),d=find(a);if(c!==d)par[c]=d}
    const id=new Map(),of=new Int32Array(n).fill(-1)
    for(let k=0;k<I.length;k++){const i=q[I[k]];if(of[i]>=0)continue;const r=find(i);let c=id.get(r)
      if(c===undefined){c=this.tag.length;id.set(r,c);this.tag.push(tg?tg[r]:-1);this.own.push(ow?ow[r]:-1);this.mesh.push(name==='sign'?3:name==='hard'?2:far?1:0);this.box.push([1e9,1e9,1e9,-1e9,-1e9,-1e9]);this.pts.push([]);this.ax.push([0,1,0]);this.edges.push([])}
      of[i]=c;const x=P[3*i]+o[0],y=P[3*i+1]+o[1],z=P[3*i+2]+o[2],b=this.box[c];this.pts[c].push(x,y,z)
      if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(z<b[2])b[2]=z;if(x>b[3])b[3]=x;if(y>b[4])b[4]=y;if(z>b[5])b[5]=z}
    m.of=of;m.q=q
    // long axis in plan, and the edges (for the lower rim)
    for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){const a=I[i+k],b=I[i+(k+1)%3],c=of[q[a]],dx=P[3*b]-P[3*a],dz=P[3*b+2]-P[3*a+2],dy=P[3*b+1]-P[3*a+1],l=dx*dx+dz*dz,A=this.ax[c]
      if(l>A[2]&&dy*dy<.01*l){A[0]=dx/Math.sqrt(l);A[1]=dz/Math.sqrt(l);A[2]=l}
      if(l>.25&&this.edges[c].length<240)this.edges[c].push(P[3*a]+o[0],P[3*a+1]+o[1],P[3*a+2]+o[2],P[3*b]+o[0],P[3*b+1]+o[1],P[3*b+2]+o[2])}
  }
  seal(){ // boxes along the long axis
    this.obb=this.pts.map((p,c)=>{const [ax,az]=this.ax[c];let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let i=0;i<p.length;i+=3){const a=p[i]*ax+p[i+2]*az,b=-p[i]*az+p[i+2]*ax;if(a<a0)a0=a;if(a>a1)a1=a;if(b<b0)b0=b;if(b>b1)b1=b}return [a0,a1,b0,b1]})
    return this
  }
}
const pz=new Pezzi();for(const m of soft)if(!m.far)pz.add(m);for(const m of works)pz.add(m);pz.seal();lap('pieces '+pz.tag.length)

if(opt('dump',null)){ // the sources, for the table below
  const m=new Map();pz.tag.forEach((t,c)=>{const k=pz.mesh[c]+' '+(names[t]??'?');let q=m.get(k);if(!q)m.set(k,q=[0,0]);q[0]++;q[1]+=pz.pts[c].length/3})
  fs.writeFileSync(opt('dump')+child+'.txt',[...m].sort((a,b)=>b[1][0]-a[1][0]).map(([k,v])=>v[0]+' '+v[1]+'  '+k).join('\n'));process.exit(0)
}

// ---- how high every piece stands
const N=pz.tag.length,label=names.map(k=>k.split('<').filter(q=>!/^(loadRealBuildings|loadLuoghi|building|casa|dimora|fixtures|roadData)$/.test(q)).join('<'))
// class, how it stands: S on its own feet, B part of a house (all of one kind
// at one house together), W window or door, - hangs or does not matter; how deep
// it may go, the steepest ground it may stand on, how much air a foot may have
const CLASSI=[
  [/icicles|gronda|tetto|Roof|abbaino|camino|cupola|frontone|canna|belvedere|mansarda|cassette<|rampicante|ghirlanda|lucine|fiocco|fantasma|leaf/,'roofs','-'],
  [/^(opening|W)<(cantina)/,'cellar windows','-'],
  [/^(opening|W|drawArch)<|^(porta|vetrine)/,'windows and doors','W'],
  [/cassett|^buca|<buca/,'mailboxes','S',.8,.6,.05],
  [/carrello/,'bins','S',.3,.4,.06],
  [/fence|recint|stein|^arco<giardini/,'fences and hedges','S',.9,.6,.06],
  [/^(beam<|box<)?(fin<)?(scala|steps|gradini|scivolo|stoop|ringe)|<steps/,'steps','S',3,9,9],
  [/zucca|mais|balla|vaso|crisantem|lapide|spaventa|cumulo|sacco|legna|mucchio|andana|rotolo|festa|orto|autunno|ottobre|cassa|barca|nido/,'autumn things','S',.35,.5,.08],
  [/chair|panca|sedi|tavolo|dondolo|fuoco|bacheca/,'benches and tables','S',.3,.35,.05],
  [/idrante/,'hydrants','S',.35,.5,.05],
  [/yardLife|yardProps|^yard$|capsule/,'yard things','S',.6,.6,.08],
  [/cespugli|arbusto|foglia|aiuola|siepe|servizi|fioriera/,'shrubs and beds','S',.6,.8,.15],
  [/tratta|linea|funi|scende|incroci|poles/,'poles and wires','S',3,2,.12],
  [/villageStreets|lampade|lampione|pennone|bandiera|flag/,'lamps and flagpoles','S',1.2,.8,.05],
  [/pietra|muretti/,'stone walls','S',1.2,2,.06],
  [/insegna|cartello|foglio|tigri|leeGate|luoghiAperti|firma|collo/,'name signs','S',1.2,.8,.05],
  [/cordoli|tombini|sentiero|campo/,'kerbs and covers','-'],
  [/gas|condensatore|contatori|bombole|bidone|pluviale|scappa|condotto|bocchetta|botola|pompieri|officina|gomme|ghiaccio|banco/,'fittings','S',1,.8,.08],
  [/loggia|portico|veranda|colonnato|palo|pali|pensilina|openRoof|terrazza/,'porches','B',9,9,.06],
  [/Post|boxRail|guardrail|stamp|bridgeRail|handrail|ribbon/,'guard rails','S',2,3,9],
  [/referenceMarker|markers/,'mile markers','S',1,1,.05],
  [/culvert|abutment|ala|bayEdge/,'bridge and drain stones','-'],
  [/^dock$/,'docks','S',99,99,9],
  [/^boat$/,'boats','-'],
  [/erect/,'road signs','S',2,2,.05],
  [/./,'houses','B',9,9,.06]
]
const cls=new Uint8Array(names.length);label.forEach((l,i)=>{let k=CLASSI.findIndex(q=>q[0].test(l));cls[i]=k<0?CLASSI.length-1:k})
const KERB=CLASSI.findIndex(q=>q[1]==='kerbs and covers'),LAMP=CLASSI.findIndex(q=>q[1]==='lamps and flagpoles')
const kind=c=>{if(pz.tag[c]<0)return CLASSI.length-1;const k=cls[pz.tag[c]],b=pz.box[c];return k===LAMP&&max(b[3]-b[0],b[5]-b[2])>3?KERB:k},mode=c=>CLASSI[kind(c)][2]
const lo=new Float32Array(N).fill(99),cols=new Array(N)
// the lowest corner over every spot of the plan, and how high it is over the ground
const rim=new Map(),RC=.35,rk=(x,z)=>floor(x/RC)*4194304+floor(z/RC)
const low=c=>{const p=pz.pts[c],m=new Map();for(let i=0;i<p.length;i+=3){const k=round(p[i]*20)*1048576+round(p[i+2]*20),y=m.get(k);if(y===undefined||p[y+1]>p[i+1])m.set(k,i)}
  const q=[];let l=99;for(const i of m.values()){const h=p[i+1]-near.at(p[i],p[i+2],p[i+1]+2.5);if(h!==h)continue;q.push(p[i],p[i+1],p[i+2],h);if(h<l)l=h;const k=rk(p[i],p[i+2]),w=rim.get(k);if(w===undefined||h<w)rim.set(k,h)}
  cols[c]=q;return l}
for(let c=0;c<N;c++){
  if(mode(c)==='-')continue
  const b=pz.box[c],g=near.at((b[0]+b[3])/2,(b[2]+b[5])/2,b[4]+2.5)
  if(b[1]-g>5&&max(b[3]-b[0],b[5]-b[2])<12)continue
  lo[c]=low(c)
}
const air=(x,z)=>{let m=99;const i=floor(x/RC),j=floor(z/RC);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const h=rim.get((i+a)*4194304+j+b);if(h<m)m=h}return m}
lap('heights')
// ---- what one can stand on: the level faces of all pieces (porch floors, steps, tables, walls)
const floors=new Suolo(1.5),floorOf=[]
for(const m of [...soft.filter(m=>!m.far),...works]){const {P,I,o,of}=m;if(!of)continue
  const keep=i=>{const a=3*I[i],b=3*I[i+1],c=3*I[i+2],ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;return ny*ny>.4*(nx*nx+ny*ny+nz*nz)&&ny*ny>1e-10}
  floors.add(P,I,0,o[0],o[2],o[1],keep);for(let i=0;i<I.length;i+=3)if(keep(i))floorOf.push(of[m.q[I[i]]])}
floors.seal()
Suolo.prototype.under=function(x,z,y,not){const {T,E,c}=this,i=floor((x-this.x0)/c),j=floor((z-this.z0)/c);if(i<0||j<0||i>=this.w||j>=this.h)return -1
  for(let e=this.at0[j*this.w+i],n=this.at0[j*this.w+i+1];e<n;e++){const a=9*E[e],cx=T[a+6],cz=T[a+8],ux=T[a]-cx,uz=T[a+2]-cz,vx=T[a+3]-cx,vz=T[a+5]-cz,D=vz*ux-vx*uz;if(abs(D)<1e-9)continue
    const p=x-cx,q=z-cz,s=(vz*p-vx*q)/D;if(s<-.03)continue;const t=(ux*q-uz*p)/D;if(t<-.03||s+t>1.03)continue
    const h=y-(s*T[a+1]+t*T[a+4]+(1-s-t)*T[a+7]);if(h>-.09&&h<.06&&!not(floorOf[E[e]]))return floorOf[E[e]]}
  return -1}
// ---- what touches what: upright boxes along their long axis, in a grid of 3 m
const GC=3,grid=new Map(),cell=(x,z)=>floor(x/GC)*131072+floor(z/GC),cells=(b,e,f)=>{for(let i=floor((b[0]-e)/GC);i<=floor((b[3]+e)/GC);i++)for(let j=floor((b[2]-e)/GC);j<=floor((b[5]+e)/GC);j++)f(i*131072+j)}
for(let c=0;c<N;c++)if(cols[c])cells(pz.box[c],.05,k=>{const l=grid.get(k);l?l.push(c):grid.set(k,[c])})
const within=(c,x,y,z,e)=>{const b=pz.box[c];if(x<b[0]-e||x>b[3]+e||z<b[2]-e||z>b[5]+e||y<b[1]-e||y>b[4]+e)return false;const [ax,az]=pz.ax[c],o=pz.obb[c],a=x*ax+z*az,q=-x*az+z*ax;return a>=o[0]-e&&a<=o[1]+e&&q>=o[2]-e&&q<=o[3]+e}
const span=(c,ax,az)=>{const [ux,uz]=pz.ax[c],o=pz.obb[c],m=(o[0]+o[1])/2,n=(o[2]+o[3])/2,x=m*ux-n*uz,z=m*uz+n*ux,r=(o[1]-o[0])/2*abs(ux*ax+uz*az)+(o[3]-o[2])/2*abs(-uz*ax+ux*az),p=x*ax+z*az;return [p-r,p+r]}
const touch=(a,b,e)=>{const p=pz.box[a],q=pz.box[b];for(let k=0;k<3;k++)if(p[k]>q[k+3]+e||q[k]>p[k+3]+e)return false
  for(const c of [a,b]){const [ux,uz]=pz.ax[c];for(const [x,z] of [[ux,uz],[-uz,ux]]){const s=span(a,x,z),t=span(b,x,z);if(s[0]>t[1]+e||t[0]>s[1]+e)return false}}return true}
// (every part of a house can hold something, roofs and gutters too; icicles only hang there in the snow)
const wall=new Map();for(let c=0;c<N;c++)if(mode(c)!=='S'&&pz.mesh[c]!==1&&!/icicles|leaf/.test(label[pz.tag[c]]??''))cells(pz.box[c],.05,k=>{const l=wall.get(k);l?l.push(c):wall.set(k,[c])})
const carried=(c,x,y,z,not=null)=>floors.under(x,z,y,k=>k===c||!!not&&not(k))
// (a board or a plinth on a wall that goes down into the ground a finger behind it does not hang)
const accanto=(c,x,y,z,h)=>{const seen=new Set();let hit=false;cells([x,y-h,z,x,y,z],.1,k=>{if(hit)return;for(const o of wall.get(k)||[]){if(o===c||seen.has(o))continue;seen.add(o);const b=pz.box[o];if(b[4]<y-.06||b[1]>y-h+.03||!within(o,x,y-h*.5,z,.09))continue
  const e=pz.edges[o];for(let i=0;i<e.length;i+=6){const u=e[i+3]-e[i],v=e[i+5]-e[i+2],L=u*u+v*v;if(L<.06)continue;const t=min(1,max(0,((x-e[i])*u+(z-e[i+2])*v)/L));if(hypot(x-e[i]-u*t,z-e[i+2]-v*t)<.08&&e[i+1]+(e[i+4]-e[i+1])*t<y-h+.03){hit=true;return}}}});return hit}
const par=new Int32Array(N).map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},byOwn=new Map()
for(let c=0;c<N;c++){
  if(!cols[c])continue;const k=kind(c),M=CLASSI[k][2]
  if(M==='B'){const o=pz.own[c];if(o>=0){const q=o*64+k,w=byOwn.get(q);w===undefined?byOwn.set(q,c):par[find(c)]=find(w);continue}}
  if(M!=='S'&&M!=='B')continue
  const e=/signs|wires|walls|lamps|autumn|benches/.test(CLASSI[k][1])?.12:.05,seen=new Set()
  cells(pz.box[c],e,q=>{for(const o of grid.get(q)||[]){if(o>=c||seen.has(o)||kind(o)!==k)continue;seen.add(o);const a=find(o),b=find(c);if(a!==b&&touch(c,o,e))par[a]=b}})
}
const things=new Map(),base=new Map();for(let c=0;c<N;c++){if(!cols[c]||!/[SB]/.test(mode(c)))continue;const r=find(c),q=things.get(r);q?q.push(c):things.set(r,[c]);base.set(r,min(base.get(r)??99,lo[c]))}
lap('things '+things.size)

// ---- faults
const poly=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const plots=new Map();(real.footprints||[]).forEach(f=>{let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const q of f.p){x0=min(x0,q[0]);x1=max(x1,q[0]);z0=min(z0,q[1]);z1=max(z1,q[1])}for(let a=floor(x0/40);a<=floor(x1/40);a++)for(let b=floor(z0/40);b<=floor(z1/40);b++){const k=a*65536+b,l=plots.get(k);l?l.push(f):plots.set(k,[f])}})
const inHouse=(x,z,not)=>(plots.get(floor(x/40)*65536+floor(z/40))||[]).find(f=>f!==not&&poly(f.p,x,z))
const KEYS=['n','floats','gap','deep','steep','water','road','inside'],table={},faults=[],row=k=>table[k]??=Object.fromEntries(KEYS.map(k=>[k,0]))
// one fault, however many pieces of the same thing show it within 4 m
// what hangs on another piece by design: the outboard on a boat's stern, the arm of a gate
const APPESI=/^drum<barca|^beam<leeGate|^contatori/
const fault=(k,what,v,x,y,z,by)=>{if((what==='floats'||what==='gap')&&APPESI.test(names[by]??''))return;const g=faults.find(f=>f.k===k&&f.what===what&&hypot(f.x-x,f.z-z)<4);if(g){g.m++;if(abs(v)>abs(g.v))Object.assign(g,{v,x,y,z,by});return}
  row(k)[what]++;const o=presso(x,z);faults.push({k,what,v,x,y,z,by,m:1,d:o.d,l:o.l})}
const slope=(x,z,r,y)=>{const a=near.at(x+r,z,y),b=near.at(x-r,z,y),c=near.at(x,z+r,y),d=near.at(x,z-r,y);return hypot(a-b,c-d)/(2*r)}
const FIT=.03
for(const [r,list] of things){
  const k=kind(r),[,name,M,deep,steep,tol]=CLASSI[k],id=find(r),mine=q=>find(q)===id
  let l=99,at=null,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y0=1e9,y1=-1e9,by=pz.tag[list[0]]
  for(const c of list){const b=pz.box[c];x0=min(x0,b[0]);x1=max(x1,b[3]);z0=min(z0,b[2]);z1=max(z1,b[5]);y0=min(y0,b[1]);y1=max(y1,b[4]);const q=cols[c];for(let i=0;i<q.length;i+=4)if(q[i+3]<l){l=q[i+3];at=[q[i],q[i+1],q[i+2]];by=pz.tag[c]}}
  const cx=(x0+x1)/2,cz=(z0+z1)/2,w=max(x1-x0,z1-z0)
  if(!at||l>4&&M==='S'||/walls/.test(name)&&w<1.5)continue
  row(name).n++
  // nothing of it reaches the ground: does anything carry or hold it?
  if(l>FIT){
    let held=false;const seen=new Set()
    for(const c of list){const q=cols[c];for(let i=0;i<q.length&&!held;i+=4)if(carried(c,q[i],q[i+1],q[i+2],mine)>=0)held=true;if(held)break
      cells(pz.box[c],.08,g=>{if(!held)for(const [m,e] of [[wall,.12],[grid,.08]])for(const o of m.get(g)||[]){if(seen.has(o)||mine(o))continue;seen.add(o);if((m===wall||base.get(find(o))<.1)&&touch(c,o,e)){held=true;break}}});if(held)break}
    if(!held&&M==='S')fault(name,'floats',l,...at,by)
  }else if(tol<5){
    // it stands: corners of its lower rim with nothing under them
    let worst=tol,wp=null,wb=by
    for(const c of list){
      const q=cols[c],b=pz.box[c],s=max(b[3]-b[0],b[5]-b[2]),foot=lo[c]<=FIT,leg=!foot&&M==='S'&&lo[c]<.8&&b[4]-b[1]>1.3*s&&b[1]<y0+.35*w+.06
      if(!foot&&!leg||foot&&(s<.5||/wires/.test(name))||M==='B'&&b[4]-b[1]<.12||leg&&/walls/.test(name)||leg&&list.some(o=>o!==c&&lo[o]<FIT&&pz.box[o][1]<b[1]&&touch(c,o,.05)))continue
      for(let i=0;i<q.length;i+=4){const h=q[i+3];if(h<=worst||h>2.5||leg&&h>lo[c]+.02||air(q[i],q[i+2])<h-.02||carried(c,q[i],q[i+1],q[i+2])>=0||accanto(c,q[i],q[i+1],q[i+2],h))continue
        worst=h;wp=[q[i],q[i+1],q[i+2]];wb=pz.tag[c]}
      // and between two corners that stand: a hollow under a long sill
      if(foot&&s>2){const e=pz.edges[c];for(let i=0;i<e.length;i+=6){const L=hypot(e[i+3]-e[i],e[i+5]-e[i+2]);if(L<2||L>60)continue
        const g0=e[i+1]-near.at(e[i],e[i+2],e[i+1]+2.5),g1=e[i+4]-near.at(e[i+3],e[i+5],e[i+4]+2.5);if(g0>worst||g1>worst)continue
        for(let t=1;t<L;t++){const a=t/L,x=e[i]+(e[i+3]-e[i])*a,y=e[i+1]+(e[i+4]-e[i+1])*a,z=e[i+2]+(e[i+5]-e[i+2])*a,h=y-near.at(x,z,y+2.5);if(h>worst&&h<2.5&&air(x,z)>h-.02&&carried(c,x,y,z)<0&&!accanto(c,x,y,z,h)){worst=h;wp=[x,y,z];wb=pz.tag[c]}}}}
    }
    if(wp)fault(name,'gap',worst,...wp,wb)
  }
  // drowned: three quarters of it under the ground, of small loose things a third (posts and sills go down on purpose)
  if(M==='S'&&(-l>deep&&-l>.75*(y1-y0)||/benches|mailboxes|autumn|yard|bins|hydrants/.test(name)&&-l>max(.22,.34*(y1-y0))))fault(name,'deep',l,...at,by)
  if(M!=='S')continue
  if(w<8&&w>.35&&l<FIT){const s=slope(cx,cz,max(.5,w/2),y0+2.5);if(s>steep)fault(name,'steep',s,cx,y0,cz,by)}
  const o=presso(cx,cz),yr=roadPoint(o.d,0,0).y
  if(!/guard|road signs/.test(name)){
    if(name!=='docks'&&inWater(cx,cz)&&l<FIT)fault(name,'water',0,cx,y0,cz,by)
    if(o.dist<PAVE-.05&&o.d>1&&o.d<real.length-1&&abs(y0-yr)<3.5)fault(name,'road',PAVE-o.dist,cx,y0,cz,by)
    const own=pz.own[r]>=0?houses[pz.own[r]]:null
    if(w<9&&!/wires|steps|fittings|yard/.test(name)&&carried(r,...at,mine)<0){const f=inHouse(cx,cz,own);if(f&&f!==own)fault(name,'inside',0,cx,y0,cz,by)}
  }
}
// windows and doors under the ground
{const seen=new Map();for(let c=0;c<N;c++)if(cols[c]&&mode(c)==='W'&&/^opening/.test(label[pz.tag[c]]??'')){const b=pz.box[c];if(b[4]-b[1]<.35)continue;row('windows and doors').n++;if(lo[c]<-.12){const o=pz.own[c],w=seen.get(o);if(!w||lo[c]<w.v)seen.set(o,{v:lo[c],c})}}
 for(const {v,c} of seen.values()){const b=pz.box[c];fault('windows and doors','deep',v,(b[0]+b[3])/2,b[1],(b[2]+b[5])/2,pz.tag[c])}}
lap('faults')

// ---- parked cars: four wheels, and what they touch
if(case_&&!cars.length)fault('parked cars','MISSING: the tool sees none',0,0,0,0)
// how they stand among each other: the same body next to itself, three of one body among five, room between two in a row
{const twin=[],G=[],by={};let tris=0;for(const c of cars){by[c.variant]=(by[c.variant]||0)+1;const v=cars.filter(o=>o!==c).map(o=>[hypot(o.x-c.x,o.z-c.z),o]).filter(q=>q[0]<17).sort((a,b)=>a[0]-b[0]).slice(0,4);if(v.filter(q=>q[1].variant===c.variant).length>1)tris++
    const f=[Math.sin(c.yaw),-Math.cos(c.yaw)];for(const [r,o] of v){const u=abs((o.x-c.x)*f[0]+(o.z-c.z)*f[1]),w=abs((o.x-c.x)*-f[1]+(o.z-c.z)*f[0]);if((r<4.5||w<1.2&&u<8)&&o.variant===c.variant&&o.d>=c.d)twin.push('d'+c.d.toFixed(0));if(w<1.2&&u<14&&c.bay&&o.bay&&o.d>c.d){const h=v=>Parked.meta?.(v)??2.42;G.push(u-h(c.variant)-h(o.variant))}}}
  G.sort((a,b)=>a-b);console.log(real.id+' cars '+cars.length+' kinds '+JSON.stringify(by)+' | same next to same '+twin.length+' '+twin.slice(0,8).join(' ')+' | three of five '+tris+' | rows: '+G.length+' gaps, under .3 m '+G.filter(g=>g<.3).length+', .4 to 1.6 m '+G.filter(g=>g>=.35&&g<1.7).length+', wider '+G.filter(g=>g>=1.7).length)}
for(const c of cars){
  row('parked cars').n++
  const fx=sin(c.yaw),fz=-cos(c.yaw),W=[],tp=Math.tan(c.pitch||0),tr=Math.tan(c.roll||0)
  const [av,di,CARR]=Parked.passi(c.variant)
  for(const [a,b] of [[av,-CARR],[av,CARR],[-di,-CARR],[-di,CARR]]){const x=c.x+fx*a-fz*b,z=c.z+fz*a+fx*b,y=c.y+tp*a+tr*b;W.push(y-near.at(x,z,y+2.5))}
  const hi=max(...W),dn=min(...W)
  if(dn>.015)fault('parked cars','floats',hi,c.x,c.y,c.z);else if(hi>.025)fault('parked cars','gap',hi,c.x,c.y,c.z)
  if(dn<-.09)fault('parked cars','deep',dn,c.x,c.y,c.z)
  const s=slope(c.x,c.z,1.2,c.y+2);if(s>.16)fault('parked cars','steep',s,c.x,c.y,c.z)
  if(inWater(c.x,c.z))fault('parked cars','water',0,c.x,c.y,c.z)
  // (the body stands clear of posts, walls, tables; a canopy over it is none of that)
  let hit=-1;for(let i=-2;i<=2&&hit<0;i++)for(let j=-1;j<=1&&hit<0;j++){const x=c.x+fx*i*1.05-fz*j*.8,z=c.z+fz*i*1.05+fx*j*.8,y=c.y+tp*i*1.05+tr*j*.8;if(inHouse(x,z)&&i&&j===0&&!/pensilina|canopy|carport|garage|roof/.test(inHouse(x,z).kind||'')){hit=-2;break}
    for(const k of grid.get(cell(x,z))||[]){const b=pz.box[k];if(b[4]-b[1]>.25&&max(b[3]-b[0],b[5]-b[2])<6&&(within(k,x,y+.5,z,0)||within(k,x,y+.9,z,0))){hit=k;break}}}
  if(hit!==-1)fault('parked cars','inside',0,c.x,c.y,c.z,hit>=0?pz.tag[hit]:undefined)
  const o=presso(c.x,c.z),al=abs(fx*sin(heading(o.d))-fz*cos(heading(o.d))),out=o.dist-al*.93-Math.sqrt(max(0,1-al*al))*2.3
  if(o.d>0&&o.d<real.length&&out<PAVE-.05)fault('parked cars','road',PAVE-out,c.x,c.y,c.z)
}
lap('cars')

// ---- holes: where no near ground is drawn beside the road one looks through onto the sunk far mesh
if(opt('holes','1')!=='0'){
  const H=[];for(let d=max(1,built[0]*CHUNK);d<min(real.length,(built[1]+1)*CHUNK)-1;d+=1)for(const s of [-1,1])for(let a=3;a<130;a+=a<48?1:3){
    const q=R.sidePoint(d,s*a),y=near.at(q.x,q.z);if(near.kind!==KIND.far&&y===y||y===y&&abs(suolo(q.x,q.z)-y)<2||inWater(q.x,q.z))continue
    const h=H.find(h=>h.s===s&&abs(h.a-a)<7&&d-h.d1<7);if(h){h.n+=a<48?1:3;h.d1=d;if(a<h.a0)h.a0=a;if(a>h.a1)h.a1=a}else H.push({s,a,d0:d,d1:d,a0:a,a1:a,n:a<48?1:3})}
  for(const h of H)if(h.n>1){row('holes in the ground').n++;const q=R.sidePoint((h.d0+h.d1)/2,h.s*(h.a0+h.a1)/2);row('holes in the ground').deep++;faults.push({k:'holes in the ground',what:'m2',v:h.n,x:q.x,y:q.y,z:q.z,m:1,d:(h.d0+h.d1)/2,l:h.s*(h.a0+h.a1)/2})}
  lap('holes')
}
// ---- trees and stones of the landscape (scatter.js): the foot of every trunk under the
// lowest ground round it, none in a face, none in front of a rock wall with its foot in the air
if(opt('trees','1')!=='0'){
  const {scatter,STRIDE}=await load('scatter.js'),{fuori}=await load('dentro.js'),terra=(x,z,y)=>{const g=near.at(x,z,y+3),k=near.kind;let h=rupe.at(x,z,y+.6);for(const [a,b] of [[.22,0],[-.22,0],[0,.22],[0,-.22]]){const q=rupe.at(x+a,z+b,y+.1);if(q<=y+.1&&!(q<=h))h=q}near.kind=k;if(h<=y+.6&&!(h<=g)){near.kind=KIND.hill;return h}return g}
  for(let c=max(built[0],-3);c<=built[1];c++){const A=fuori(scatter(c)) // (as landscape.js hands it on)
    for(let i=0;i<A.length;i+=STRIDE){const id=A[i+19],x=A[i+12],z=A[i+14];if(id>15)continue
      const tree=id<5,name=tree?'trees':id<9?'outcrops':id<11?'stones':'plants',r=tree?.3:.05
      // a stone lies on the height sassi.js reads from its record, sunk in by a quarter of its size
      let y=A[i+13],giu=0;if(id>4&&id<11){y=A[i+3]>2?A[i+11]:y+.45*hypot(A[i+4],A[i+5],A[i+6]);giu=.25*min(2.2,hypot(A[i],A[i+1],A[i+2]))}
      let g=terra(x,z,y);if(g!==g)continue
      // nothing under it but the far hill, which is lowered near the road: it hangs in the sky
      if(near.kind===KIND.far&&y-g>4){row('over no ground').n++;if(rupe.dista(x,y-giu*.5,z)>.6)fault('over no ground','floats',y-g,x,y,z);continue}
      row(name).n++
      if(tree)for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]]){const h=terra(x+a,z+b,y);if(h<g&&(near.kind!==KIND.far||y-h<4))g=h}
      // (on a ledge the plumb line may miss the lip by a finger: what touches the rock beside it does not hang)
      if(y-g-giu>FIT){const w=rupe.dista(x,y-giu*.5,z);if(w>max(FIT,giu*2))fault(name,'floats',min(y-g-giu,w),x,y,z)}
      else if(giu&&g-y>giu*4)fault(name,'deep',y-g,x,y,z)
      if(tree){const q=slope(x,z,.6,y+3);if(q>1.5)fault(name,'steep',q,x,y,z);if(inWater(x,z))fault(name,'water',0,x,y,z);if(inHouse(x,z))fault(name,'inside',0,x,y,z)}
    }}
  lap('trees')
}
// ---- a boat needs a foot and a half of water under its middle
{const b=names.indexOf('boat');if(b>=0)for(let c=0;c<N;c++)if(pz.tag[c]===b){const q=pz.box[c],w=max(q[3]-q[0],q[5]-q[2]);if(w<4||w>20)continue
  row('boats').n++;const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2,g=near.at(x,z,q[4]+3);if(g>real.water-.4)fault('boats','deep',real.water-.4-g,x,q[1],z)}}

// ---- one place by itself: near=x,z[,r] lists every piece there with its heights over the ground
if(opt('near',null)){for(const w of opt('near').split(';')){const [X,Z,r=1.2,up=3]=w.split(',').map(Number),g=near.at(X,Z),o=presso(X,Z);near.at(X,Z);console.log('== '+w+' d'+o.d.toFixed(0)+' l'+o.l.toFixed(1)+' '+['hill','road','pad','walk','far'][near.kind],g.toFixed(2),'survey',groundAt(X,Z)?.toFixed(2))
  const L=[];for(let c=0;c<N;c++){const b=pz.box[c];if(b[3]<X-r||b[0]>X+r||b[5]<Z-r||b[2]>Z+r||b[1]-g>up)continue;L.push([b[1]-g,'  '+(b[1]-g).toFixed(2)+' .. '+(b[4]-g).toFixed(2)+'  '+(b[3]-b[0]).toFixed(2)+' x '+(b[5]-b[2]).toFixed(2)+'  lo '+lo[c].toFixed(2)+'  '+CLASSI[kind(c)][1]+' | '+label[pz.tag[c]]+' #'+find(c)])}
  L.sort((a,b)=>a[0]-b[0]);for(const q of L.slice(0,+opt('n',30)))console.log(q[1])}
  process.exit(0)}
// ---- report
const only=opt('only',null)?.split(','),show=+opt('n',12),pick=f=>!only||only.some(o=>f.k.includes(o)||f.what===o||(f.by!==undefined&&label[f.by]?.includes(o)))
console.log('\n'+real.id.toUpperCase().padEnd(26)+KEYS.map(k=>k.padStart(8)).join(''))
for(const [k,w] of Object.entries(table).sort((a,b)=>b[1].floats+b[1].gap-a[1].floats-a[1].gap))console.log('  '+k.padEnd(24)+KEYS.map(j=>String(w[j]||(j==='n'?0:'.')).padStart(8)).join(''))
const group=new Map();for(const f of faults.filter(pick)){const k=f.k+' '+f.what;let g=group.get(k);if(!g)group.set(k,g=[]);g.push(f)}
for(const [k,g] of group){g.sort((a,b)=>abs(b.v)-abs(a.v));console.log(k+' ('+g.length+')');for(const f of g.slice(0,show))console.log('   '+(f.m>1?f.m+'x ':'')+'d'+f.d.toFixed(0)+' '+(f.l<0?'L':'R')+abs(f.l).toFixed(1)+'  '+f.v.toFixed(2)+(f.by>=0?'  '+label[f.by]:'')+(opt('xyz',null)?'  '+[f.x,f.y,f.z].map(v=>v.toFixed(1)):''))}
console.log('\n@@'+JSON.stringify({classes:table,faults:faults.map(f=>({...f,by:f.by>=0?label[f.by]:undefined}))}))
process.exit(0)

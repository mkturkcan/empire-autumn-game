// Steps between the pavings of a real road, as they are drawn: where asphalt or gravel of a side street, a drive, a lay-by, a lot or a
// forecourt ends on another paving or on the road, is its edge higher than what lies beside it? One line of JSON:
// node tests/gradini-check.mjs <road> [v: every place]. Walks and kerbs are higher on purpose: of them it looks for edges that hang free.
globalThis.__route=process.argv[2];globalThis.location={search:''};const parla=process.argv[3]==='v'
const T=await import('three'),{real,CHUNK}=await import('../src/route.js'),{loadRealBuildings,groundAt}=await import('../src/real-buildings.js'),{loadLuoghi}=await import('../src/real-luoghi.js'),{presso}=await import('../src/real-viali.js'),{corridor}=await import('../src/road.js'),{pareggia}=await import('../src/calpesto.js')
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),houses=loadRealBuildings(u),luoghi=loadLuoghi(u,houses),posati=pareggia()
const {floor,min,max,abs,hypot,round}=Math,VIA=75,griglia=new Map(),tri=[],visti=new Set(),v=new T.Vector3()
const metti=(A,B,C,kind)=>{
  const D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]);if(abs(D)<1e-7)return
  const e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];if(abs(D)<.8*hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]))return // (stands upright, or is the skirt of the road)
  const t={A,B,C,D,kind};tri.push(t)
  for(let i=floor(min(A[0],B[0],C[0])/2);i<=floor(max(A[0],B[0],C[0])/2);i++)for(let j=floor(min(A[2],B[2],C[2])/2);j<=floor(max(A[2],B[2],C[2])/2);j++){const k=i*65536+j;griglia.has(k)?griglia.get(k).push(t):griglia.set(k,[t])}}
const quota=({A,B,C,D},x,z)=>{const a=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/D,b=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/D,c=1-a-b;return min(a,b,c)<-1e-4?null:a*A[1]+b*B[1]+c*C[1]}
for(const o of [houses,luoghi])o.traverse(m=>{
  const g=m.geometry;if(!/^Drives/.test(m.name)||visti.has(g))return;visti.add(g);m.updateWorldMatrix(true,false)
  const p=g.attributes.position,I=g.index,info=g.attributes.info,tint=g.attributes.tint
  for(let i=0;i<I.count;i+=3){const k=[0,1,2].map(j=>I.getX(i+j)),code=info.getX(k[0]);if(code!==39&&code!==40)continue
    const [A,B,C]=k.map(q=>v.fromBufferAttribute(p,q).applyMatrix4(m.matrixWorld).toArray()),w=info.getZ(k[0])
    if(presso((A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3).dist<VIA)metti(A,B,C,tint.getW(k[0])<.45?'forecourt':w>254?'lot':w<42?'drive':'street')}})
for(let s=0;s<real.length;s+=CHUNK)corridor(s,{}).traverse(m=>{if(m.name!=='road')return;m.updateWorldMatrix(true,false);const p=m.geometry.attributes.position,I=m.geometry.index
  for(let i=0;i<I.count;i+=3)metti(...[0,1,2].map(j=>v.fromBufferAttribute(p,I.getX(i+j)).applyMatrix4(m.matrixWorld).toArray()),'road')})
// an edge that only one triangle has is an outline; two centimetres outside it, what lies there?
const lati=new Map(),q=P=>round(P[0]*500)+','+round(P[2]*500),posti=new Map(),out={id:real.id,laid:posati,over1:0,over2:0,over4:0,near:0,where:[]}
for(const t of tri)if(t.kind!=='road')for(const [a,b,c] of [['A','B','C'],['B','C','A'],['C','A','B']]){const p=q(t[a]),r=q(t[b]),k=p<r?p+'|'+r:r+'|'+p;lati.has(k)?lati.get(k).n++:lati.set(k,{n:1,t,a:t[a],b:t[b],c:t[c]})}
for(const {n,t,a,b,c} of lati.values()){if(n>1)continue
  const dx=b[0]-a[0],dz=b[2]-a[2],L=hypot(dx,dz);if(L<.03)continue
  let nx=-dz/L,nz=dx/L;if((c[0]-a[0])*nx+(c[2]-a[2])*nz>0){nx=-nx;nz=-nz}
  const m=max(1,round(L/.3));for(let i=0;i<m;i++){const w=(i+.5)/m,x=a[0]+dx*w+nx*.02,z=a[2]+dz*w+nz*.02,y=a[1]+(b[1]-a[1])*w;let sotto=null,k=''
    for(const o of griglia.get(floor(x/2)*65536+floor(z/2))||[]){const h=quota(o,x,z);if(h!=null&&h<y+.3&&h>y-.35&&(sotto==null||h>sotto)){sotto=h;k=o.kind}}
    const su=y-sotto;if(sotto==null||su<=.01||(groundAt(x,z)??-1e9)>sotto+.004)continue // (the lawn covers the lower one)
    out.over1+=L/m;if(su>.02)out.over2+=L/m;if(su>.04)out.over4+=L/m
    const e=presso(x,z),key=t.kind+' on '+k+' d'+round(e.d/8)*8+(e.l<0?' L':' R'),s=posti.get(key)||{m:0,su:0,l:99};s.m+=L/m;s.su=max(s.su,su);s.l=min(s.l,e.dist);posti.set(key,s)
    if(e.dist<25)out.near=max(out.near,su)}}
// ---- and the slabs of the walks (concrete and brick, src/cordoli.js and src/real-yard.js): an edge that stands over what lies beside it
// has an upright face below it; without one the slab hangs free, or there is an open slit behind the kerb
{
    const VICINO=22,griglia=new Map(),muri=new Map(),lastre=[],visti=new Set(),posti=new Map()
  const metti=(M,t,R=0)=>{const {A,B,C}=t;for(let i=floor((min(A[0],B[0],C[0])-R));i<=floor((max(A[0],B[0],C[0])+R));i++)for(let j=floor((min(A[2],B[2],C[2])-R));j<=floor((max(A[2],B[2],C[2])+R));j++){const k=i*65536+j;M.has(k)?M.get(k).push(t):M.set(k,[t])}}
  // (a walk lies on the ground: the cast stone of a front, sills at 3 m and a cornice at 8, is of the same code and no slab. Dec 23)
  const basso=(A,B,C)=>{const g=groundAt((A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3);return g==null||(A[1]+B[1]+C[1])/3<g+1.6}
  const add=(A,B,C,kind)=>{
    const e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],N=hypot(...n);if(N<1e-7)return
    const D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]),t={A,B,C,D,kind}
    if(abs(n[1])/N>.6){metti(griglia,t);if(kind==='slab')lastre.push(t)}else metti(muri,t,.05)}
  const quota=({A,B,C,D},x,z)=>{const a=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/D,b=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/D,c=1-a-b;return min(a,b,c)<-1e-3?null:a*A[1]+b*B[1]+c*C[1]}
  for(const o of [houses,luoghi])o.traverse(m=>{
    const g=m.geometry;if(!g?.index||visti.has(g)||/far|smoke|Shrub/i.test(m.name))return;const info=g.attributes.info;if(!info)return;visti.add(g);m.updateWorldMatrix(true,false)
    const p=g.attributes.position,I=g.index
    for(let i=0;i<I.count;i+=3){const k=[0,1,2].map(j=>I.getX(i+j)),code=round(info.getX(k[0]));const [A,B,C]=k.map(q=>v.fromBufferAttribute(p,q).applyMatrix4(m.matrixWorld).toArray()),c=presso((A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3)
      if(c.dist<VICINO)add(A,B,C,(code===13||code===57)&&/detail/.test(m.name)&&c.dist<8.5&&basso(A,B,C)?'slab':'other')}})
  for(let s=0;s<real.length;s+=CHUNK)corridor(s,{}).traverse(m=>{if(m.name!=='road')return;m.updateWorldMatrix(true,false);const p=m.geometry.attributes.position,I=m.geometry.index
    for(let i=0;i<I.count;i+=3)add(...[0,1,2].map(j=>v.fromBufferAttribute(p,I.getX(i+j)).applyMatrix4(m.matrixWorld).toArray()),'road')})
  const cima=(x,z,y,over=.3)=>{let s=null;for(const o of griglia.get(floor(x)*65536+floor(z))||[]){const h=quota(o,x,z);if(h!=null&&h<y+over&&h>y-.8&&(s==null||h>s))s=h}const g=groundAt(x,z);if(g!=null&&g<y+over&&(s==null||g>s))s=g;return s}
  // distance of a point to an upright face, across; and does it reach from y down to b
  const chiuso=(x,z,y,b)=>{for(const o of muri.get(floor(x)*65536+floor(z))||[]){
    const e=[o.B[0]-o.A[0],o.B[1]-o.A[1],o.B[2]-o.A[2]],f=[o.C[0]-o.A[0],o.C[1]-o.A[1],o.C[2]-o.A[2]],n=[e[1]*f[2]-e[2]*f[1],0,e[0]*f[1]-e[1]*f[0]],N=hypot(n[0],n[2]);if(N<1e-9)continue
    const d=((x-o.A[0])*n[0]+(z-o.A[2])*n[2])/N;if(abs(d)>.045)continue
    const tx=-n[2]/N,tz=n[0]/N,s=P=>(P[0]-o.A[0])*tx+(P[2]-o.A[2])*tz,q=(x-o.A[0])*tx+(z-o.A[2])*tz,S=[0,s(o.B),s(o.C)],Y=[o.A[1],o.B[1],o.C[1]];if(q<min(...S)-.01||q>max(...S)+.01)continue
    if(max(...Y)>y-.035&&min(...Y)<b+.03)return true}
    return false}
  const lati=new Map();out.slabs=lastre.length;out.free=0;out.slit=0
  for(const t of lastre)for(const [a,b,c] of [['A','B','C'],['B','C','A'],['C','A','B']]){const p=q(t[a]),r=q(t[b]),k=p<r?p+'|'+r:r+'|'+p;lati.has(k)?lati.get(k).n++:lati.set(k,{n:1,t,a:t[a],b:t[b],c:t[c]})}
  for(const {n,t,a,b,c} of lati.values()){if(n>1)continue
    const dx=b[0]-a[0],dz=b[2]-a[2],L=hypot(dx,dz);if(L<.03)continue
    let nx=-dz/L,nz=dx/L;if((c[0]-a[0])*nx+(c[2]-a[2])*nz>0){nx=-nx;nz=-nz}
    const m=max(1,round(L/.15));for(let i=0;i<m;i++){const w=(i+.5)/m,x=a[0]+dx*w,z=a[2]+dz*w,y=a[1]+(b[1]-a[1])*w
      const s=cima(x+nx*.015,z+nz*.015,y);if(s!=null&&s>y-.02)continue // (it goes on, or something higher stands there)
      const own=cima(x-nx*.03,z-nz*.03,y);if(own!=null&&own>y+.02)continue // (covered by something else)
      const base=s??y-.4;if(chiuso(x,z,y,base))continue
      const oltre=max(...[.03,.05,.08].map(k=>cima(x+nx*k,z+nz*k,y)??-1e9)),slit=oltre>y-.03
      const e=presso(x,z),key=(slit?'slit':'free')+' d'+round(e.d/4)*4+(e.l<0?' L':' R'),r=posti.get(key)||{m:0,su:0,l:e.dist};out[slit?'slit':'free']+=L/m;r.m+=L/m;r.su=max(r.su,y-base);r.l=min(r.l,e.dist);posti.set(key,r)}}
  out.edges=[...posti].sort((a,b)=>b[1].su*b[1].m-a[1].su*a[1].m).map(([k,s])=>k+': '+s.m.toFixed(1)+' m, '+(s.su*100).toFixed(0)+' cm, '+s.l.toFixed(1)+' m out');if(parla)console.log(out.edges.join('\n'));out.edges=out.edges.slice(0,4)
}
const l=[...posti].sort((a,b)=>b[1].su*b[1].m-a[1].su*a[1].m).map(([k,s])=>k+': '+s.m.toFixed(1)+' m, '+(s.su*100).toFixed(1)+' cm, '+s.l.toFixed(0)+' m out')
if(parla)console.log(l.slice(0,60).join('\n'))
out.where=l.slice(0,4);for(const k of ['over1','over2','over4','free','slit'])out[k]=+out[k].toFixed(1);out.near=+(out.near*100).toFixed(1)
console.log(JSON.stringify(out));process.exit(0)

// Child process of posti.test.js: every post, pole, lamp, sign, hydrant and
// mailbox of one real road, and the pavement as it is drawn. Counts those whose
// foot stands on asphalt, gravel or concrete: road, lots, pull-offs, side
// streets, drives, forecourts. Allowed: the furniture strip of a village walk,
// a planted island or a cut-out in a forecourt, tables, and what belongs to a
// building (carports, porches). Usage: node tests/posti-check.mjs <id> [v]
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {real,roadPoint,apron,SPAN,PAVE}=await import('../src/route.js'),{loadRealBuildings,groundAt}=await import('../src/real-buildings.js'),{loadLuoghi,aiuole}=await import('../src/real-luoghi.js'),{presso}=await import('../src/real-viali.js'),{roadSigns}=await import('../src/sign-sites.js'),{marciapiedi,pali,lampioni}=await import('../src/luoghi-dati.js')
const {min,max,abs,hypot,floor,sign}=Math
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),houses=loadRealBuildings(u),places=loadLuoghi(u,houses)
// thin upright faces, one per half metre of ground
const box=(real.footprints||[]).map(f=>{const x=f.p.map(q=>q[0]),z=f.p.map(q=>q[1]);return [min(...x)-3,max(...x)+3,min(...z)-3,max(...z)+3]}),posts=new Map(),bed=new Map(),seen=new Set()
const world=(m,f)=>{const g=m.geometry;m.updateWorldMatrix(true,false);const e=m.matrixWorld.elements,p=g.attributes.position,I=g.index,N=I?I.count:p.count;for(let i=0;i<N;i+=3)f([0,1,2].map(j=>I?I.getX(i+j):i+j).map(q=>[p.getX(q)+e[12],p.getY(q)+e[13],p.getZ(q)+e[14]]))}
for(const o of [houses,places])o.traverse(m=>{
  if(!m.geometry?.attributes?.position||seen.has(m.geometry))return
  seen.add(m.geometry)
  if(/Drives/.test(m.name))return world(m,P=>{
    const x=P.map(q=>q[0]),z=P.map(q=>q[2]);if(abs((x[1]-x[0])*(z[2]-z[0])-(x[2]-x[0])*(z[1]-z[0]))<1e-4)return
    for(let a=floor(min(...x)/2);a<=floor(max(...x)/2);a++)for(let b=floor(min(...z)/2);b<=floor(max(...z)/2);b++){const k=a*65536+b;bed.has(k)?bed.get(k).push(P):bed.set(k,[P])}})
  world(m,P=>{
    const y=P.map(q=>q[1]),lo=min(...y),h=max(...y)-lo;if(h<.6)return
    const d=(a,b)=>hypot(P[a][0]-P[b][0],P[a][2]-P[b][2]),w=max(d(0,1),d(1,2),d(2,0));if(w>.42)return
    const b=P[y.indexOf(lo)],k=floor(b[0]/.5)*1e6+floor(b[2]/.5)
    if(!posts.has(k)&&!box.some(c=>b[0]>c[0]&&b[0]<c[1]&&b[2]>c[2]&&b[2]<c[3]))posts.set(k,[b[0],lo,b[2],h,w])})})
const drawn=(x,z)=>{let t=null;for(const [A,B,C] of bed.get(floor(x/2)*65536+floor(z/2))||[]){const D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]),a=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/D,b=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/D;if(a>=0&&b>=0&&a+b<=1){const y=a*A[1]+b*B[1]+(1-a-b)*C[1];if(t==null||y>t)t=y}}return t}
const E=4.585*SPAN,poles=pali().flatMap(v=>v.line),out=[]
const strip=q=>q.dist<PAVE+2.75&&marciapiedi.some(w=>w[1]===sign(q.l)&&w[0]<=q.d&&w[0]+w[4]>=q.d)
const look=(x,y,z,h,w,n)=>{
  const q=presso(x,z),g=groundAt(x,z);if(g==null||q.d<0||q.d>real.length||q.dist>20||abs(y-g)>1.2)return
  const t=drawn(x,z),lot=q.dist<E+apron(q.d,sign(q.l))-.02
  if(!lot&&(t==null||abs(t-g)>2||y>t+.05&&n==='post')||strip(q)||aiuole.some(a=>hypot(a[0]-x,a[1]-z)<a[2]+.05)||w>.3&&h<1)return
  out.push(`${n} d${q.d.toFixed(0)} l${q.l.toFixed(1)} ${h.toFixed(1)} m high`)
}
for(const [x,y,z,h,w] of posts.values())look(x,y,z,h,w,poles.some(p=>hypot(p.x-x,p.z-z)<.3)?'pole':lampioni.some(p=>hypot(p[2]-x,p[4]-z)<.4)?'lamp':'post')
for(const s of roadSigns){const p=roadPoint(s.d,s.x,0);look(p.x,groundAt(p.x,p.z)??p.y,p.z,2,.1,'sign '+s.boards[0].kind)}
// (the painted reference markers of the State, sign-rilievo.js, are among the signs)
const markers=roadSigns.filter(s=>s.boards.some(b=>b.kind==='marker')).length
if(process.argv[3])for(const o of out)console.log(o)
console.log(JSON.stringify({id:real.id,posts:posts.size,signs:roadSigns.length,poles:poles.length,markers,on:out.length,where:out.slice(0,12)}))
process.exit(0)

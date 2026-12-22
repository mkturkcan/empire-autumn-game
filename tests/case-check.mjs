// Builds the houses of one real road and prints what tests/case.test.js checks.
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {loadRealBuildings,catasto,groundAt,Mesh,cantiere}=await import('../src/real-buildings.js')
const {presso,bordo,limite}=await import('../src/real-viali.js'),{PAVE,real,roadPoint}=await import('../src/route.js')
// Lower than 4 m nothing of a building comes nearer to the edge line than its
// mapped outline (a roof's: the porch, the steps and the pots lie under it),
// up to six metres out; nothing of a yard, a sign or a stall nearer than 1.2 m.
// A walk or a kerb underfoot does not count.
const sporge={case:0,cortili:0,luoghi:0,dove:[]},face=Mesh.prototype.face
const fuori=(p,x,z)=>{let c=false,m=1e9;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j],ex=b[0]-a[0],ez=b[1]-a[1];if(a[1]>z!==b[1]>z&&x<ex*(z-a[1])/ez+a[0])c=!c
  const t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)));m=Math.min(m,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))}return c?0:m}
Mesh.prototype.face=function(pts,...r){
  const {f,cortile}=cantiere;if(f||cortile)for(const q of pts){
    const e=bordo(q[0],q[2]);if(e>6)continue
    const g=groundAt(q[0],q[2]);if(g==null||q[1]>g+4||q[1]<g+.4)continue
    const lim=cortile||f.luogo&&fuori(f.p,q[0],q[2])>3?1.2:limite(f)
    if(e<lim-.12){const k=cortile?'cortili':f.luogo?'luoghi':'case';sporge[k]++;const s=k+' d'+presso(q[0],q[2]).d.toFixed(0)+' '+(f?.luogo?.t||f?.luogo?.k||'')+' '+e.toFixed(1)+'<'+lim.toFixed(1);if(!sporge.dove.some(o=>o.slice(0,-7)===s.slice(0,-7)))sporge.dove.push(s);break}}
  return face.call(this,pts,...r)}
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),root=loadRealBuildings(u)
const tri={},out={broken:0,uv:0,floating:0,buried:0,flat:0,strada:0,camini:0}
root.traverse(o=>{
  const g=o.geometry;if(!g?.index)return
  const k=o.name.replace(/ • .*/,'');tri[k]=(tri[k]||0)+g.index.count/3
  for(const v of g.attributes.position.array)if(!Number.isFinite(v)){out.broken++;break}
  // drives and lanes end at the pavement's edge, short of the white line; only loose
  // gravel (code 39) is dragged on by the tyres, up to 1.4 m (src/platz.js, src/real-viali.js)
  if(k==='Drives and pads'){const a=g.attributes.position.array,I=g.attributes.info;for(let i=0;i<a.length;i+=3){const q=presso(a[i]+o.position.x,a[i+2]+o.position.z);if(q.dist<PAVE-(I.getX(i/3)===39?1.45:.4)&&q.d>9&&q.d<real.length-9)out.strada++}}
  // nor does anything stand on, or hang over, the straight run past the road's two ends
  if(process.argv[2]!=='whiteface'&&/^(detail|near|Drives and pads)$/.test(k)){o.updateWorldMatrix(true,false);const a=g.attributes.position.array,e=o.matrixWorld.elements;for(let i=0;i<a.length;i+=3){const x=a[i]+e[12],z=a[i+2]+e[14],q=presso(x,z);if((q.d<1||q.d>real.length-1)&&q.dist<PAVE-.1){const h=a[i+1]+e[13]-roadPoint(q.d,q.l,0).y;if(h>.25&&h<4.5)out.strada++}}}
  if(k==='Chimney smoke')out.camini=new Set([...g.attributes.puff.array].map((v,i,a)=>i%4?'':v+','+a[i+2])).size-1
  // leaf sprays: every window lies inside the atlas, none on the shadow layers
  // (U from 9 on: heads of chrysanthemums and the surface of leaf heaps, which the shader of real-siepi.js draws without the atlas)
  if(k==='Shrubs and hedges'){if(o.layers.mask!==128)out.uv++;const t=g.attributes.uv.array;for(let i=0;i<t.length;i+=2)if(!(t[i]>9&&t[i]<50&&Math.abs(t[i+1])<5||t[i]>=0&&t[i]<=1&&t[i+1]>=0&&t[i+1]<=1)){out.uv++;break}}
})
for(const c of catasto){
  const f=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>groundAt(c.x+(-c.nz*a*c.w+c.nx*b*c.dep)*.46,c.z+(c.nx*a*c.w+c.nz*b*c.dep)*.46)).filter(v=>v!=null);if(!f.length)continue
  const lo=Math.min(...f),hi=Math.max(...f)
  // a house may step down a bank, West Point's halls span a hillside; an
  // A-frame has no wall to speak of
  if(c.type!=='shed'&&c.floor<lo-.4)out.buried++
  if(c.type!=='big'&&c.floor-lo>9)out.floating++
  if(c.kind!=='aframe'&&c.top-c.floor<1.8)out.flat++
}
// the places on their own footprints (src/real-luoghi.js), without the signs
{const T=await import('three'),{loadLuoghi}=await import('../src/real-luoghi.js');loadLuoghi(u,{userData:{material:new T.ShaderMaterial({uniforms:{}}),cars:[],meshes:[]}})}
sporge.dove.length=Math.min(12,sporge.dove.length)
console.log(JSON.stringify({...out,sporge,houses:catasto.length,kinds:new Set(catasto.map(c=>c.kind)).size,tri,lamps:catasto.reduce((n,c)=>n+c.lamps.length,0),smoke:!!root.getObjectByName('Chimney smoke')}))

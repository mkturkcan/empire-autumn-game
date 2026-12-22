// Counts what stands or can grow on the pavement of one real road, for
// tests/lastrico.test.js: its houses are built first, as in the game, since
// they lay the drives and sidewalks. "As drawn" are the triangles of the
// drives and lots.
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {loadRealBuildings}=await import('../src/real-buildings.js'),{LENGTH,CHUNK,otherRoad,pullOffs,apron,roadPoint,PAVE}=await import('../src/route.js')
const {Landscape}=await import('../src/landscape.js'),{lastrico}=await import('../src/lastrico.js'),{soilTile,SOIL_SIZE,SOIL_RES}=await import('../src/soil.js'),{marciapiedi}=await import('../src/luoghi-dati.js')
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),C=8,grid=new Map(),out={drives:0,plants:0,where:[],points:0,open:0,aprons:0}
loadRealBuildings(u).traverse(o=>{
  if(!/^Drives and pads/.test(o.name)||!o.geometry?.index)return
  const a=o.geometry.attributes.position.array,ix=o.geometry.index.array
  for(let i=0;i<ix.length;i+=3){
    const [p,q,r]=[0,1,2].map(j=>[a[ix[i+j]*3]+o.position.x,a[ix[i+j]*3+2]+o.position.z]),A=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1])
    if(Math.abs(A)<.02)continue
    out.drives++
    const t=[...p,...q,...r,A],lo=k=>Math.floor(Math.min(p[k],q[k],r[k])/C),hi=k=>Math.floor(Math.max(p[k],q[k],r[k])/C)
    for(let x=lo(0);x<=hi(0);x++)for(let z=lo(1);z<=hi(1);z++){const k=x*65536+z;grid.has(k)?grid.get(k).push(t):grid.set(k,[t])}
  }
})
const drawn=(x,z)=>(grid.get(Math.floor(x/C)*65536+Math.floor(z/C))||[]).some(([ax,az,bx,bz,cx,cz,A])=>{
  const s=((x-ax)*(cz-az)-(cx-ax)*(z-az))/A,t=((bx-ax)*(z-az)-(x-ax)*(bz-az))/A
  return s>=0&&t>=0&&s+t<=1
})
// The village sidewalks (real-yard.js, cordoli.js): 2.7 m beside the road.
const walks=new Set();for(const [d,s,,,e] of marciapiedi)for(let q=Math.floor(d*4);q<(d+e)*4;q++)walks.add(s+'/'+q)
const walk=(x,z)=>{
  const o=otherRoad(x,z,-1e9,0,24);if(o.dist>PAVE+2.7)return false
  const c={...roadPoint(o.d,0,0)},r=roadPoint(o.d,1,0),s=(x-c.x)*(r.x-c.x)+(z-c.z)*(r.z-c.z)<0?-1:1
  return walks.has(s+'/'+Math.floor(o.d*4))
}
// Trees, shrubs, ferns and stones, as the renderer reads them (31 and 33, the
// old grass tufts, are no longer drawn: prato.js).
const land=new Landscape(),n=Math.ceil(LENGTH/CHUNK)
for(let k=0;k<n;k++){
  const m=land.get('grove',k)
  for(let a=0;a<m.length;a+=20){const x=m[a+12],z=m[a+14];if(m[a+19]!==31&&m[a+19]!==33&&(lastrico(x,z)||drawn(x,z)||walk(x,z))){out.plants++;const o=otherRoad(x,z,-1e9,0,200);if(out.where.length<20)out.where.push('type '+m[a+19]+' at d'+o.d.toFixed(0)+', '+o.dist.toFixed(1)+' m')}}
  land.grove.delete(k)
}
// Ferns, saplings, logs (flora.js, lettiera.js) grow on the points of the soil lattice.
const look=new Set();for(const p of pullOffs)for(let d=p.d0;d<=p.d1;d+=CHUNK/2)look.add(Math.floor(d/CHUNK));for(let k=0;k<n;k+=9)look.add(k)
for(const k of look){
  const {x,z,pixels}=soilTile(k,()=>new Float32Array(0))
  for(let j=0;j<SOIL_SIZE;j+=2)for(let i=0;i<SOIL_SIZE;i+=2){
    const at=(j*SOIL_SIZE+i)*4;if(!(pixels[at]||pixels[at+1]))continue
    out.points++
    if(lastrico((i+x)/SOIL_RES,(j+z)/SOIL_RES,-.05))out.open++
  }
}
// The aprons themselves count as pavement, from end to end.
for(const p of pullOffs)for(let d=p.d0;d<=p.d1;d+=3){const q=roadPoint(d,p.side*(PAVE+apron(d,p.side)*.6),0);if(!lastrico(q.x,q.z))out.aprons++}
console.log(JSON.stringify(out))

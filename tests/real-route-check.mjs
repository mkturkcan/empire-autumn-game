// Child process of real-routes.test.js: route.js reads its road once at
// import, so every surveyed road is checked in its own process.
// Usage: node tests/real-route-check.mjs <id>   -> one JSON line of facts.
// Reads only public/real/<id>.json (no network, GPU, scans or temp/).
globalThis.__route=process.argv[2]
const R=await import('../src/route.js')
const {parFor}=await import('../src/race.js')
const {sprintInfo}=await import('../src/itinerary.js')
const {corners}=await import('../src/notes.js')
const {real,LENGTH,PAVE,roadPoint,altitude,heading,curve,grade,terrainHeight,realHeight,otherRoad,sprints,bridges,sections}=R
const out={id:real?.id??null,routeName:R.routeName,LENGTH}
const p=roadPoint(0),q=roadPoint(0)
// Centreline: finite everywhere, 1 m horizontal spacing, no jumps in height or heading.
let bad=0,maxStep=0,minStep=9,maxRise=0,maxTurn=0
roadPoint(-real.pre,0,0,q)
for(let d=-real.pre+1;d<=LENGTH;d++){
  roadPoint(d,0,0,p)
  if(![p.x,p.y,p.z,heading(d),curve(d),grade(d),altitude(d)].every(Number.isFinite))bad++
  const step=Math.hypot(p.x-q.x,p.z-q.z)
  maxStep=Math.max(maxStep,step);minStep=Math.min(minStep,step)
  maxRise=Math.max(maxRise,Math.abs(p.y-q.y))
  maxTurn=Math.max(maxTurn,Math.abs(heading(d)-heading(d-1)))
  q.copy(p)
}
Object.assign(out,{bad,maxStep,minStep,maxRise,maxTurn})
// Sprints.
out.sprints=sprints.map((c,i)=>({start:c.start,finish:c.finish,par:parFor(i),title:sprintInfo(i).title}))
out.sections=sections.length
// Terrain under the road centre: the game surface is the road, and the lidar
// grid at the centreline agrees with the road profile away from bridges.
let surface=0,lidar=[]
for(let d=0;d<=LENGTH;d+=10){
  surface=Math.max(surface,Math.abs(terrainHeight(d,0)-altitude(d)))
  if(!bridges.some(([a,b])=>d>a-40&&d<b+40))lidar.push(Math.abs(realHeight(d,0)-altitude(d)))
}
lidar.sort((a,b)=>a-b)
Object.assign(out,{surface,lidar95:lidar[Math.floor(lidar.length*.95)],lidarMedian:lidar[lidar.length>>1]})
// Water: every lake shore and river point beside the road lies at least
// 0.3 m below the pavement; a stream where it passes under the road (within
// 6 m of the centreline) lies below it. Streams further out may run down
// the hillside above the road toward their culvert.
const near=(x,z)=>otherRoad(x,z,-1e9,0,24)
let water=[],checked=0
for(const lake of real.lakes||[])for(const ring of lake.rings)for(const [x,z] of ring.pts){
  const o=near(x,z);if(o.dist>18)continue
  checked++;if(lake.level>o.y-.3)water.push(lake.name+' '+(lake.level-o.y).toFixed(2)+' m at d='+o.d)
}
for(const r of real.rivers||[])for(const [x,y,z] of r.pts){
  const stream=r.kind!=='river',o=near(x,z);if(o.dist>(stream?6:12))continue
  checked++;if(y>o.y-(stream?0:.3))water.push((r.name||r.kind)+' '+(y-o.y).toFixed(2)+' m at d='+o.d)
}
Object.assign(out,{waterChecked:checked,waterAbove:water.slice(0,6),waterAboveCount:water.length})
// Buildings: no mapped footprint corner or centre on the pavement.
let onRoad=[],buildings=0
for(const f of real.footprints||[]){
  buildings++
  const pts=[...f.p,[f.p.reduce((s,v)=>s+v[0],0)/f.p.length,f.p.reduce((s,v)=>s+v[1],0)/f.p.length]]
  for(const [x,z] of pts){const o=otherRoad(x,z,-1e9,0,16);if(o.dist<PAVE){onRoad.push((f.name||f.kind)+' '+o.dist.toFixed(2)+' m from the centre at d='+o.d);break}}
}
Object.assign(out,{buildings,onRoad})
const list=corners()
out.corners=list.length
out.hairpins=list.filter(c=>c.hairpin).map(c=>c.start)
console.log(JSON.stringify(out))

// What covers the land far from the road: woods, fields, lakes, villages and the lines of the roads, as the land cover map has them.
//   node tools/real-valle.mjs whiteface   -> public/real/<id>.valle.bin
// Offline: joins the NLCD 2021 rasters cached for ALL roads (temp/real/*/nlcd_*.tif). Round Whiteface they reach from Lake Placid and its
// village to Jay and Keene; the land cover beside the road itself (real.cover, 10 m) ends 1.5 km from it.
// Written for src/valle.js: one byte for each 30 m of the map, north at the top. Low half the kind (KINDS), high half how much of it trees shade.
import fs from 'node:fs'
import zlib from 'node:zlib'
import {loadNlcd} from './real-nlcd.mjs'

const id=process.argv[2]||'whiteface',REACH=22e3,STEP=30
globalThis.__route=id
const {real,roadPoint,LENGTH}=await import('../src/route.js')
const {min,max,floor,round,cos,sin}=Math
// class of the map → kind
const KINDS={41:1,43:2,42:3,90:4,52:5,71:6,81:6,82:6,95:7,11:8,21:9,22:10,23:11,24:11,31:12},shaded=new Set([4,5,9,10,11])
const {E:E0,N:N0}=real.origin,cr=cos(real.rot),sr=sin(real.rot)
let e0=1e9,e1=-1e9,n0=1e9,n1=-1e9
for(let d=0;d<=LENGTH;d+=50){const p=roadPoint(d,0,0),E=E0+p.x*cr-p.z*sr,N=N0-p.x*sr-p.z*cr;e0=min(e0,E);e1=max(e1,E);n0=min(n0,N);n1=max(n1,N)}
e0-=REACH;e1+=REACH;n0-=REACH;n1+=REACH
// the rasters that lie within reach, this road's own first
const maps=[]
for(const dir of [id,...fs.readdirSync('temp/real').filter(d=>d!==id)]){
  if(!fs.existsSync(`temp/real/${dir}/nlcd_cover.tif`))continue
  const c=await loadNlcd('temp/real/'+dir,'cover'),k=await loadNlcd('temp/real/'+dir,'canopy'),e=c.extent
  if(e.x1<e0||e.x0>e1||e.y1<n0||e.y0>n1)continue
  maps.push({dir,c,k,e})
}
const x0=max(floor(e0/STEP)*STEP,min(...maps.map(m=>m.e.x0))),x1=min(e1,max(...maps.map(m=>m.e.x1))),y0=max(n0,min(...maps.map(m=>m.e.y0))),y1=min(floor(n1/STEP)*STEP,max(...maps.map(m=>m.e.y1)))
const w=round((x1-x0)/STEP),h=round((y1-y0)/STEP),out=new Uint8Array(w*h);let known=0
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const E=x0+(i+.5)*STEP,N=y1-(j+.5)*STEP
  for(const {c,k} of maps){const v=c.sample(E,N);if(v==null)continue;const q=KINDS[v]??0;out[j*w+i]=q|(shaded.has(q)?round(15*min(1,(k.sample(E,N)??0)/85)):0)<<4;known++;break}
}
// world → picture: u=(x*a+z*b)+e, v=(x*c+z*d)+f, both 0 to 1, v downward from the north edge
const U=[cr/(w*STEP),-sr/(w*STEP),(E0-x0)/(w*STEP)],V=[sr/(h*STEP),cr/(h*STEP),(y1-N0)/(h*STEP)]
const js=Buffer.from(JSON.stringify({id,w,h,step:STEP,u:U,v:V})),pad=Buffer.alloc((4-js.length%4)%4,32),len=Buffer.alloc(4);len.writeUInt32LE(js.length+pad.length)
const all=zlib.deflateSync(Buffer.concat([len,js,pad,out]),{level:9}),file=process.argv[3]||`public/real/${id}.valle.bin`
fs.writeFileSync(file,all)
console.log(`${file} ${w} x ${h} (${(w*STEP/1e3).toFixed(1)} x ${(h*STEP/1e3).toFixed(1)} km) from ${maps.map(m=>m.dir).join(', ')}: ${(100*known/w/h).toFixed(1)} % known, ${(all.length/1024).toFixed(0)} kB`)

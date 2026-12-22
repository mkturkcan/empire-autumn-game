// Check a real route as the game builds it against the raw survey data.
//   node tools/real-verify.mjs <id>
// (a) centreline vs raw OSM nodes, (b) elevation profile vs DEM,
// (c) terrain cross-sections vs DEM. Writes docs/real/<id>-map.png,
// docs/real/<id>-profile.png and temp/real/<id>/verify.json.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {chromium} from 'playwright'
import {dem} from './real-route.mjs'

const id=process.argv[2]||'ny23a'
globalThis.__route=id
const R=await import('../src/route.js')
if(R.routeName!==id)throw new Error('route.js did not load '+id)
const dir=path.resolve('temp/real',id)
const centre=JSON.parse(await readFile(path.join(dir,'centre.json'),'utf8'))
const report=JSON.parse(await readFile(path.join(dir,'report.json'),'utf8'))
const D=await dem(dir)
const {E0,N0,datum,rot}=centre,L=R.LENGTH,cr=Math.cos(rot),sr=Math.sin(rot)
// game (X,Z) back to local east/north, and to UTM
const local=(X,Z)=>[X*cr-Z*sr,-X*sr-Z*cr],utmOf=(X,Z)=>{const [x,n]=local(X,Z);return [E0+x,N0+n]}
// game centreline in the local frame (x east, n north)
const step=1,game=[]
// the surveyed line runs past LENGTH (the race ends on a whole chunk)
const Lr=R.real.length
for(let d=-50;d<=Lr+50;d+=step){const p=R.roadPoint(d);game.push(local(p.x,p.z))}
// (a) raw node deviation (nodes inside the exported span)
const near=(x,y)=>{let b=Infinity;for(let i=0;i<game.length-1;i++){const [ax,ay]=game[i],[bx,by]=game[i+1],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));b=Math.min(b,(ax+dx*t-x)**2+(ay+dy*t-y)**2)}return Math.sqrt(b)}
const startP=game[50],endP=game[game.length-51]
let inside=false,devs=[]
const rawIn=[]
for(const [x,y] of centre.raw){
  if(!inside&&Math.hypot(x-startP[0],y-startP[1])<30)inside=true
  if(inside){rawIn.push([x,y]);devs.push(near(x,y))}
  if(inside&&Math.hypot(x-endP[0],y-endP[1])<30)break
}
const dev={nodes:devs.length,max:+Math.max(...devs).toFixed(2),mean:+(devs.reduce((a,b)=>a+b,0)/devs.length).toFixed(2),p95:+devs.slice().sort((a,b)=>a-b)[Math.floor(devs.length*.95)].toFixed(2)}
// (b) profile: game altitude + datum vs DEM on the centreline (excluding bridge decks)
const prof=[];let perr=0,grade=0
for(let d=0;d<=L;d+=5){
  const p=R.roadPoint(d),h=D.sample(...utmOf(p.x,p.z)),g=R.altitude(d)+datum
  const deck=R.bridges.some(([a,b])=>d>a-10&&d<b+10)
  prof.push([d,g,h,deck])
  if(!deck)perr=Math.max(perr,Math.abs(g-h))
}
for(let d=20;d<=L-20;d+=5)grade=Math.max(grade,Math.abs(R.altitude(d+20)-R.altitude(d-20))/40)
// (c) cross sections: terrainHeight vs DEM at the same world point
// Lake beds and stream channels are carved below the DEM on purpose
// (tools/real-water.mjs): such points are listed but kept out of the max.
const J=R.real
const inRing=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!==p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c}
const waterBed=(x,z)=>[[0,0],[9,0],[-9,0],[0,9],[0,-9]].some(([a,b])=>(R.landCover(x+a,z+b)&15)===4)||(J.lakes||[]).some(k=>k.rings.reduce((c,r)=>c!==inRing(x,z,r.pts),false))||
  (J.rivers||[]).some(r=>r.pts.some(([px,,pz])=>Math.hypot(px-x,pz-z)<r.width/2+6))
const xs=[]
for(let k=0;k<10;k++){
  const d=Math.round((k+.5)*L/10),row=[]
  for(const l of [-150,-90,-45,-20,-10,10,20,45,90,125]){
    const p=R.sidePoint(d,l),h=D.sample(...utmOf(p.x,p.z)),g=R.terrainHeight(d,l)+datum
    // points lowered under another leg (hidden by that leg's own ground)
    const leg=Math.abs(l)>12&&R.terrainHeight(d,l)<R.realHeight(d,l)-1
    row.push([l,+(g-h).toFixed(2),leg?'hairpin under-layer':waterBed(p.x,p.z)?'water bed':undefined])
  }
  xs.push({d,err:row,max:Math.max(0,...row.filter(r=>!r[2]).map(r=>Math.abs(r[1]))),nearLeg:row.filter(r=>r[2]).length})
}
const out={id,length:L,datum,centreline:dev,profile:{maxError:+perr.toFixed(2),climb:+(R.altitude(L)-R.altitude(0)).toFixed(1),min:+(Math.min(...prof.map(p=>p[1]))).toFixed(1),max:+(Math.max(...prof.map(p=>p[1]))).toFixed(1),maxGrade:+(grade*100).toFixed(1)},
  crossSections:{maxError:+Math.max(...xs.map(x=>x.max)).toFixed(2),stations:xs},report:{dem:report.dem,centreline:report.centreline}}
await writeFile(path.join(dir,'verify.json'),JSON.stringify(out,null,1))
console.log(JSON.stringify({id,centreline:dev,profile:out.profile,crossMax:out.crossSections.maxError,perStation:xs.map(x=>x.max)}))

// images
await mkdir('docs/real',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true})
const page=await b.newPage({viewport:{width:1600,height:1000}})
await page.setContent('<canvas id=c width=1600 height=1000></canvas>')
const named=JSON.parse(await readFile(`temp/real/${id}/report.json`,'utf8'))
await page.evaluate(({game,raw,dev,title,bridges,sprints})=>{
  const c=document.getElementById('c'),g=c.getContext('2d')
  g.fillStyle='#f4f1ea';g.fillRect(0,0,1600,1000)
  const xs=game.map(p=>p[0]),ys=game.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const s=Math.min(1480/(x1-x0),860/(y1-y0)),ox=60-x0*s+(1480-(x1-x0)*s)/2,oy=110+y1*s+(860-(y1-y0)*s)/2
  const P=([x,y])=>[ox+x*s,oy-y*s]
  g.strokeStyle='#c0392b';g.lineWidth=5;g.beginPath();game.forEach((p,i)=>{const [a,b]=P(p);i?g.lineTo(a,b):g.moveTo(a,b)});g.stroke()
  g.fillStyle='#1f3a93';for(const p of raw){const [a,b]=P(p);g.fillRect(a-1.5,b-1.5,3,3)}
  g.fillStyle='#222';g.font='bold 28px sans-serif';g.fillText(title,40,48)
  g.font='18px sans-serif';g.fillText(`red: game centreline (roadPoint, every 1 m)   blue: raw OpenStreetMap nodes (${dev.nodes})   deviation max ${dev.max} m, mean ${dev.mean} m, p95 ${dev.p95} m`,40,80)
  // scale bar
  g.fillRect(40,960,1000*s,4);g.fillText('1 km',40,950)
  g.fillText('N ↑',1530,960)
  for(const sp of sprints){const i=Math.min(game.length-1,Math.round((sp.start+50)/2)),[a,b]=P(game[i]);g.beginPath();g.arc(a,b,7,0,7);g.fill();g.fillText(sp.name,a+10,b-10)}
},{game:game.filter((_,i)=>i%2===0).map(p=>p),raw:rawIn,dev,title:`${id}: game road vs OpenStreetMap`,bridges:R.bridges,sprints:R.sprints.map(s=>({name:s.name,start:s.start}))})
await page.screenshot({path:`docs/real/${id}-map.png`})
await page.evaluate(({prof,out})=>{
  const c=document.getElementById('c'),g=c.getContext('2d')
  g.fillStyle='#fff';g.fillRect(0,0,1600,1000)
  const h=prof.map(p=>p[2]).concat(prof.map(p=>p[1])),lo=Math.min(...h)-10,hi=Math.max(...h)+10,L=prof.at(-1)[0]
  const X=d=>80+d/L*1480,Y=v=>900-(v-lo)/(hi-lo)*780
  g.strokeStyle='#ddd';g.fillStyle='#555';g.font='16px sans-serif'
  for(let v=Math.ceil(lo/50)*50;v<hi;v+=50){g.beginPath();g.moveTo(80,Y(v));g.lineTo(1560,Y(v));g.stroke();g.fillText(v+' m',20,Y(v)+5)}
  for(let d=0;d<=L;d+=1000){g.fillText(d/1000+' km',X(d)-15,930)}
  for(const [d,,,deck] of prof)if(deck){g.fillStyle='rgba(52,152,219,.15)';g.fillRect(X(d)-2,120,4,780)}
  const line=(k,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();prof.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[k])):g.moveTo(X(p[0]),Y(p[k])));g.stroke()}
  line(2,'#1f3a93',5);line(1,'#c0392b',2)
  g.fillStyle='#222';g.font='bold 26px sans-serif';g.fillText(`${out.id}: elevation, game vs USGS 3DEP (NAVD88)`,40,45)
  g.font='18px sans-serif';g.fillText(`blue: DEM under the centreline   red: game road (altitude + datum ${out.datum} m)   max error ${out.profile.maxError} m off bridges (shaded)   climb ${out.profile.climb} m   max grade ${out.profile.maxGrade} % (over 40 m)`,40,80)
},{prof,out})
await page.screenshot({path:`docs/real/${id}-profile.png`})
await b.close()

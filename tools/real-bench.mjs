// The road bench as built vs the 2 m lidar: cross-sections every 50 m.
//   node tools/real-bench.mjs <id> [--json]
// For each station, game ground (terrainHeight, road surface on the
// pavement) and the DEM at the same world points, l = -15..15 m.
// Reports RMS over 4 <= |l| <= 15 m (shoulder, ditch, cut and fill), the
// DEM's own pavement cross-slope (vs the game's bank) and bench width.
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {dem} from './real-route.mjs'
const id=process.argv[2]||'ny23a'
globalThis.__route=id
const R=await import('../src/route.js')
const dir=path.resolve('temp/real',id)
const centre=JSON.parse(await readFile(path.join(dir,'centre.json'),'utf8')),D=await dem(dir)
const {E0,N0,datum,rot}=centre,cr=Math.cos(rot),sr=Math.sin(rot)
const utmOf=(X,Z)=>[E0+X*cr-Z*sr,N0-X*sr-Z*cr]
const deck=d=>R.bridges.some(([a,b])=>d>a-15&&d<b+15)
export function bench(){
  const st=[];let se=0,n=0,sb=0,nb=0
  for(let d=50;d<R.LENGTH-25;d+=50){
    if(deck(d))continue
    const row=[]
    for(let l=-15;l<=15;l+=.5){const p=R.sidePoint(d,l),h=D.sample(...utmOf(p.x,p.z));if(h==null)continue;row.push([l,R.terrainHeight(d,l)+datum,h])}
    const band=row.filter(([l])=>Math.abs(l)>=4)
    const e=band.map(([,g,h])=>g-h),rms=Math.sqrt(e.reduce((a,b)=>a+b*b,0)/Math.max(1,e.length))
    // DEM cross-slope over the pavement (least squares, |l|<=3)
    const pv=row.filter(([l])=>Math.abs(l)<=3),ml=pv.reduce((a,r)=>a+r[0],0)/pv.length,mh=pv.reduce((a,r)=>a+r[2],0)/pv.length
    const slope=pv.reduce((a,r)=>a+(r[0]-ml)*(r[2]-mh),0)/pv.reduce((a,r)=>a+(r[0]-ml)**2,0)
    // bench: from the centreline out, while the DEM stays within 0.25 m of the pavement plane
    const edge=s=>{let w=0;for(const [l,,h] of row.filter(r=>Math.sign(r[0])===s||r[0]===0).sort((a,b)=>Math.abs(a[0])-Math.abs(b[0]))){if(Math.abs(h-(mh+slope*(l-ml)))>.25)break;w=Math.abs(l)}return w}
    st.push({d,rms:+rms.toFixed(3),max:+Math.max(...e.map(Math.abs)).toFixed(2),demSlope:+slope.toFixed(4),bank:+R.bank(d).toFixed(4),benchL:edge(-1),benchR:edge(1),row})
    se+=e.reduce((a,b)=>a+b*b,0);n+=e.length;sb+=(slope-R.bank(d))**2;nb++
  }
  return {id,stations:st.length,rms:+Math.sqrt(se/n).toFixed(3),p95:+st.map(s=>s.rms).sort((a,b)=>a-b)[Math.floor(st.length*.95)].toFixed(3),bankRmsDiff:+Math.sqrt(sb/nb).toFixed(4),
    benchMedian:+(st.map(s=>s.benchL+s.benchR).sort((a,b)=>a-b)[st.length>>1]).toFixed(1),st}
}
const b=bench()
if(process.argv.includes('--json'))console.log(JSON.stringify(b))
else console.log(JSON.stringify({id:b.id,stations:b.stations,rms4to15:b.rms,p95station:b.p95,bankRmsDiff:b.bankRmsDiff,benchWidthMedian:b.benchMedian,pave:R.PAVE*2}))
// Figure: game vs DEM cross-sections at 5 stations (docs/real/<id>-xsec.png)
if(process.argv.includes('--fig')){
  const {chromium}=await import('playwright'),{mkdir,writeFile}=await import('node:fs/promises')
  await mkdir('docs/real',{recursive:true})
  const picks=[.1,.3,.5,.7,.9].map(q=>b.st.reduce((a,s)=>Math.abs(s.d-q*R.LENGTH)<Math.abs(a.d-q*R.LENGTH)?s:a))
  const wide=picks.map(s=>{const row=[];for(let l=-40;l<=40;l+=1){const p=R.sidePoint(s.d,l),h=D.sample(...utmOf(p.x,p.z));if(h!=null)row.push([l,R.terrainHeight(s.d,l)+datum,h])}return {...s,wide:row}})
  const br=await chromium.launch({channel:'chrome',headless:true}),page=await br.newPage({viewport:{width:1600,height:1000}})
  await page.setContent('<canvas id=c width=1600 height=1000></canvas>')
  await page.evaluate(({id,picks,b})=>{
    const g=document.getElementById('c').getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1600,1000)
    g.fillStyle='#222';g.font='bold 26px sans-serif';g.fillText(`${id}: road cross-sections, game (red) vs USGS 3DEP lidar (blue), looking along travel`,30,40)
    g.font='17px sans-serif';g.fillText(`RMS 4-15 m from centreline over ${b.stations} stations every 50 m: ${b.rms} m (p95 station ${b.p95} m). Bank vs lidar cross-slope RMS ${(b.bankRmsDiff*100).toFixed(1)} %. Grey: pavement +-4.25 m.`,30,70)
    picks.forEach((s,k)=>{
      const x0=30+(k%3)*520,y0=100+Math.floor(k/3)*440,W=490,H=400
      const hs=s.wide.flatMap(r=>[r[1],r[2]]),mid=(Math.min(...hs)+Math.max(...hs))/2,span=Math.max(8,Math.max(...hs)-Math.min(...hs))*1.15
      const X=l=>x0+(l+40)/80*W,Y=h=>y0+H/2-(h-mid)/span*H
      g.strokeStyle='#ccc';g.strokeRect(x0,y0,W,H);g.fillStyle='rgba(0,0,0,.07)';g.fillRect(X(-4.25),y0,X(4.25)-X(-4.25),H)
      g.fillStyle='rgba(31,58,147,.08)';g.fillRect(X(-15),y0,X(-4)-X(-15),H);g.fillRect(X(4),y0,X(15)-X(4),H)
      const line=(i,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();s.wide.forEach((r,j)=>j?g.lineTo(X(r[0]),Y(r[i])):g.moveTo(X(r[0]),Y(r[i])));g.stroke()}
      line(2,'#1f3a93',4);line(1,'#c0392b',2)
      g.fillStyle='#222';g.font='bold 17px sans-serif';g.fillText(`d ${s.d} m   RMS ${s.rms} m   bank ${(s.bank*100).toFixed(1)} % / lidar ${(s.demSlope*100).toFixed(1)} %`,x0+8,y0+22)
      g.font='14px sans-serif';g.fillText('-40 m',x0+4,y0+H-6);g.fillText('+40 m',x0+W-44,y0+H-6);g.fillText(`${span.toFixed(0)} m tall`,x0+8,y0+42)
    })
    g.fillStyle='#555';g.font='15px sans-serif';g.fillText('Blue bands: the 4-15 m bench (shoulder, ditch, cut and fill) where the RMS is measured. Left of each panel = left of travel.',30,990)
  },{id:b.id,picks:wide,b})
  await page.screenshot({path:`docs/real/${b.id}-xsec.png`});await br.close()
}

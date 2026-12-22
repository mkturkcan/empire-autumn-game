// Passo Sera route survey. Distances are even so each fixture belongs to
// exactly one road strip, including at a streaming boundary.
import {real,otherRoad,PAVE,LENGTH,STAGE,roadPoint,curve,heading,bridges,towns,tunnels,forests,altitude,terrainHeight,ranges,clamp} from './route.js'
import {socketHeight} from './verge-ground.js'
import {shortRun,tunnelCell,deerCell,limitCell} from './sign-layout.js'
import {rilievo} from './sign-rilievo.js'
import tavole,{viste} from './cartelli-dati.js'

const {abs,floor,atan2,cos,sin,max,round}=Math
// ---- side streets and lanes (real.stubs) as real-viali.js lays them: a strip,
// flared where it meets the road. Nothing with its foot in the ground, no sign,
// pole or hydrant, stands on one: suVia(x,z) tells, pad metres around it too.
const strade=[],bocche=[]
const proietta=(x,z)=>{const o=otherRoad(x,z,-1e9,0,32);if(o.dist>30)return null;let d=o.d,l=0;for(let i=0;i<3;i++){const c=roadPoint(d,0),h=heading(d);l=(x-c.x)*cos(h)+(z-c.z)*sin(h);d+=(x-c.x)*sin(h)-(z-c.z)*cos(h)}return [d,l]}
export function stradaNuova(s){
  const hw=s.w/2,via=s.kind==='service'||s.kind==='track',r=via?1.7:3.4,la=via?3:4.4,X=s.pts.map(q=>q[0]),Z=s.pts.map(q=>q[2])
  strade.push({p:s.pts,hw,x0:Math.min(...X)-hw,x1:Math.max(...X)+hw,z0:Math.min(...Z)-hw,z1:Math.max(...Z)+hw})
  // the same walk as via(): out from the edge of the road to where the flare begins
  const V=[];s.pts.forEach((q,i)=>{const p=s.pts[i-1];if(p){const m=Math.hypot(q[0]-p[0],q[2]-p[2]),n=Math.max(1,Math.round(m/1.6));for(let k=1;k<n;k++)V.push(proietta(p[0]+(q[0]-p[0])*k/n,p[2]+(q[2]-p[2])*k/n))}V.push(proietta(q[0],q[2]))})
  const t=k=>V[k]?abs(V[k][1])-PAVE:99,n=V.length
  for(let k=0;k<n;k++)if(V[k]&&t(k)>=0)for(const e of [1,-1]){
    const o=k-e;if(!(o>=0&&o<n?t(o)<0:t(k)<2.2))continue
    let q=k;while(q+e>=0&&q+e<n&&t(q+e)>=0&&t(q)<la)q+=e
    if(!V[q]||t(q)<la-.6)continue
    const u=t(q)-t(k),K=u>.4?clamp((V[q][0]-V[k][0])/u,-1.3,1.3):0
    bocche.push([V[q][0]-(t(q)-la)*K,Math.sign(V[q][1]),hw*Math.hypot(1,K),r,K,la])}
}
const larga=(t,la,r)=>{const S=[la,1.9,1.2,.65,.25,-.12],f=q=>r*((la-q)/la)**2;for(let i=1;i<6;i++)if(t>=S[i])return f(S[i])+(f(S[i-1])-f(S[i]))*(t-S[i])/(S[i-1]-S[i]);return f(-.12)}
if(real)for(const s of real.stubs||[])if(s.pts?.length>1)stradaNuova(s)
export function suVia(x,z,pad=.2){
  for(const s of strade){
    if(x<s.x0-pad||x>s.x1+pad||z<s.z0-pad||z>s.z1+pad)continue
    const r=(s.hw+pad)**2;for(let i=1;i<s.p.length;i++){const a=s.p[i-1],b=s.p[i],ex=b[0]-a[0],ez=b[2]-a[2],t=clamp(((x-a[0])*ex+(z-a[2])*ez)/(ex*ex+ez*ez||1),0,1);if((x-a[0]-ex*t)**2+(z-a[2]-ez*t)**2<r)return true}
  }
  const o=otherRoad(x,z,-1e9,0,16);if(o.dist>PAVE+6)return false
  const [d,l]=proietta(x,z),t=abs(l)-PAVE
  return bocche.some(([m,s,hw,r,K,la])=>s===Math.sign(l)&&t<la&&abs(d-m-K*(t-la))<hw+larga(t,la,r)+pad)
}
// Does a side street (no drive) open onto the edge of the road at d? The white line stops where its corner begins to turn.
export const sbocchi=(d,side)=>bocche.some(([m,s,hw,r,K,la])=>s===side&&r>3&&abs(d-m+K*la)<hw+r*.55)
const stations=new Map()
// Local survey corrections in metres. The two tunnel wing walls extend
// past the nominal exits. Keep the warning beyond the guardrail return
// at the first one and clear both sight lines on the high-pass bend.
const warningSites=new Map([[7374,7384],[16732,16792]])
// Keep the high-pass run evenly spaced. At two bridge entrances the
// chevrons move past the enamel name plate, preserving its sight line.
const markerSites=new Map([
  [16730,16738],[16744,16752],[16758,16766], // high-pass tunnel wing
  [17822,17828],[17836,17840],[17850,17854], // Viadotto delle Aquile
  [18158,18156], // flared coping at the far end of the deck
  [22512,22520],[22526,22532] // Ponte della Torre
])
// Let the low bumper camera see the Vallombrosa distance plate over
// the guardrail and keep the Aquile chevron below the bridge name.
const heightAdjustments=new Map([[7044,.32],[17828,-.082]])
const outskirts=d=>ranges(d,tunnels,11)||ranges(d,bridges,26)||ranges(d,towns,7)
const sectionAt=d=>Math.abs(d-Math.round(d/STAGE)*STAGE)
const reserved=(d,s,pad)=>{
  for(let i=d-pad;i<=d+pad;i+=2){
    const row=stations.get(i)
    if(row&&(!s||s===row.side))return true
  }
  return false
}
function place(d,s,kind,cell,lower=null,mirror=false){
  const wide=kind==='direction'
  const x=s*(wide?6.48:kind==='chevron'?5.03:5.019)
  const a=heading(d),p=roadPoint(d,x)
  // Aim the reflective face at the approach lane, particularly important
  // on reverse bends where the road tangent at the sign points away.
  const approach=roadPoint(d-(kind==='chevron'?22:32),1.53)
  const rel=atan2(p.x-approach.x,approach.z-p.z)-a
  const delta=atan2(sin(rel),cos(rel))
  const yaw=a+clamp(delta*.84,-.424,.424)
  const ground=wide?Math.max(socketHeight(d,x,yaw,-.88),socketHeight(d,x,yaw,.88)):socketHeight(d,x,yaw,0)
  // Lift the whole assembly together on a snow bank or a rising verge.
  const lift=Math.max(0,ground-.236)+(heightAdjustments.get(d)??0)
  // MUTCD rural mounting: 5 ft to the bottom of the lowest plate.
  const h=lift+(kind==='warning'?(lower===null?2.08:2.43):kind==='tunnel'?2.127:kind==='speed'?1.95:wide?2.151:1.62)
  const boards=[{kind,cell,h,mirror}]
  if(lower!==null){
    const plaque=lower===4||lower===5
    boards.push({kind:plaque?'advisory':'distance',cell:lower,h:lift+(plaque?1.62:kind==='tunnel'?1.443:1.68)})
  }
  const site={d,side:s,x,yaw,boards,h,half:wide?1.408:kind==='chevron'?.229:kind==='warning'?.539:.533}
  stations.set(d,site)
}

function townBoard(n){
  const end=n*STAGE
  let best,score=Infinity
  // Keep the entire swept panel clear of the hillside and provide room
  // for both posts. Prefer a fairly level shoulder with usable sight lines.
  for(let d=end-46;d>=end-456;d-=2){
    if(d>23845||outskirts(d)||reserved(d,0,20))continue
    for(const s of [-1,1]){
      const x=s*6.48
      const top=roadPoint(d,x).y
      const z=terrainHeight(d,s*7.92)-top
      if(z>1.41)continue
      const t=terrainHeight(d,s*7.36)-top
      const b=terrainHeight(d,s*5.6)-top
      const cost=.25*abs(end-110-d)/80+abs(t-b)*.19+abs(t)*.18+
        Math.max(0,z-.9)*1.7+abs(curve(d-34))*23+(s<0?.117:0)
      if(cost<score){score=cost;best=[d,s]}
    }
  }
  if(best)place(...best,'direction',n+8)
}
// Skip advance-warning locations where a driver would have to see
// through the hillside to read the lower plaque on the approach.
function blindBend(d){
  const eye=roadPoint(d-46,1.48,1.154),edge=roadPoint(d,5.32,1.16)
  const dx=edge.x-eye.x,dz=edge.z-eye.z
  for(let i=d-44;i<d;i+=2){
    const c=roadPoint(i),a=heading(i),u=cos(a),v=sin(a)
    const x=eye.x-c.x,z=eye.z-c.z
    const t=clamp((z*u-x*v)/(dx*v-dz*u),0,1)
    const l=(x+t*dx)*u+(z+t*dz)*v
    if(l>4.6&&terrainHeight(i,l+.12)>eye.y+(edge.y-eye.y)*t-.181)return true
  }
  return false
}
// Hamlet speed zones: 30 mph ahead of the first house, 55 mph once the
// last one is behind. Keep a clear shoulder away from portals and decks.
function speedZones(){
  for(const [a,b] of towns){
    for(let d=2*Math.round((a-64)/2);d>a-240;d-=2){
      if(outskirts(d)||reserved(d,0,26)||sectionAt(d)<16||abs(curve(d))>.006)continue
      place(d,1,'speed',limitCell[30]);break
    }
    for(let d=2*Math.round((b+52)/2);d<Math.min(b+240,LENGTH-200);d+=2){
      if(outskirts(d)||reserved(d,0,26)||sectionAt(d)<16||abs(curve(d))>.006)continue
      place(d,1,'speed',limitCell[55]);break
    }
  }
}
// White-tailed deer cross every hardwood stand in October.
function deerCrossings(){
  let last=-Infinity
  for(const [a,b] of forests){
    if(b-a<240)continue
    const mid=2*Math.round((a+b)/4)
    for(let k=0;k<60;k++){
      const d=mid+(k%2?1:-1)*2*Math.ceil(k/2)*2
      if(d-last<1400||outskirts(d)||reserved(d,0,44)||sectionAt(d)<18)continue
      if(abs(curve(d))>.004||abs(curve(d+54))>.005||blindBend(d))continue
      place(d,1,'warning',deerCell);last=d;break
    }
  }
}
function survey(){
  for(const [i,[a]] of tunnels.entries()){
    for(let d=a-68;d>a-216;d-=2){
      if(outskirts(d)||sectionAt(d)<13)continue
      place(d,1,'tunnel',7,tunnelCell(i))
      break
    }
  }
  for(let i=1;i<=6;i++)townBoard(i)
  speedZones()
  // Advance warnings identify a real sequence of bends. The inset at the
  // lakeside start is deliberately on the approach to the first S curve.
  place(12,1,'warning',2,6)
  let last=12,lastRock=-Infinity,limit=0,posted=-Infinity
  for(let sample=104;sample<LENGTH-176;sample+=2){
    if(sample-last<275)continue
    const d=warningSites.get(sample)??sample
    if(outskirts(d)||reserved(d,0,50)||sectionAt(d)<18||d%44===0)continue
    const k=curve(d+54),pass=d>15770&&d<18680
    if(abs(k)<.00565&&(!pass||d-last<440))continue
    if(blindBend(d))continue
    const steep=pass||terrainHeight(d,11)-altitude(d)>5.5
    // Measure both sweeps of the road. An isolated bend and a reversal
    // have different silhouettes, mirrored to match the first turn.
    const first=heading(d+84)-heading(d+24)
    const second=heading(d+157)-heading(d+96)
    const multiple=first*second<-.052
    const rock=steep&&!multiple&&d-lastRock>870
    const cell=rock?3:multiple?2:8
    const kmax=Math.max(abs(k),abs(curve(d+81)),abs(curve(d+113)))
    const speed=rock||kmax>.0093?4:5
    const repeat=speed===limit&&d-posted<890
    const lower=repeat?(multiple?shortRun:null):speed
    const entrance=ranges(d,tunnels,24)
    if(entrance&&d<entrance[0]){
      // The blue warning is already in place. Leave the portal clear of
      // a bend symbol for a turn the driver would only meet underground.
      place(d,1,'speed',limitCell[45])
      limit=4;posted=d
    }else{
      place(d,1,'warning',cell,lower,!rock&&first<0)
      if(!repeat){limit=speed;posted=d}
      if(rock)lastRock=d
    }
    last=sample
  }
  deerCrossings()
  for(let d=0;d<LENGTH-87;d+=14){
    const k=curve(d+3)
    const start=d===28||d===42||d===56
    if(!start&&(d<=56||abs(k)<.00671||abs(curve(d-11))<.0044&&abs(curve(d+17))<.0044))continue
    if(ranges(d,tunnels,9)||ranges(d,towns,3)||sectionAt(d)<8||stations.has(d))continue
    // Keep a foot out of the narrowing wedge between the cut bank and
    // the outer lip of an abutment. Respect the remaining board spacing.
    const deck=ranges(d,bridges,24)
    let at=markerSites.get(d)??d
    if(deck&&!ranges(d,bridges,18)){
      at=d<deck[0]?deck[0]-18:deck[1]+18
    }
    const s=start||curve(at+3)>0?-1:1
    const clearance=deck?6:12
    if(stations.has(at)||reserved(at,s,clearance))continue
    // The amber point always directs the driver toward the inside.
    place(at,s,'chevron',s<0?1:0,null,s>0)
  }
}
if(real)rilievo(stations,suVia);else survey()
export const signAt=d=>stations.get(d)
export const roadSigns=Array.from(stations.values()).sort((a,b)=>a.d-b.d)
// Sweep the clear sight line from the approach lane out to the furthest
// edge of the foil. The road can curl into the chord on the inside of a bend.
// Sampling each vertical road section once keeps this out of the scatter loop.
const offset=128
const pockets=[new Float32Array(LENGTH+offset*2),new Float32Array(LENGTH+offset*2)]
for(const site of roadSigns){
  const row=pockets[site.side>0?1:0],side=site.side
  const p=roadPoint(site.d,site.x)
  p.x+=side*site.half*cos(site.yaw)
  p.z+=side*site.half*sin(site.yaw)
  // (the oncoming driver looks for himself: his signs keep only their own place free)
  if(site.verso!==-1)for(const span of [18,30,46]){
    const eye=roadPoint(site.d-span,1.48)
    const vx=p.x-eye.x,vz=p.z-eye.z
    for(let d=site.d-span;d<=site.d+1;d++){
      const a=heading(d),cx=cos(a),cz=sin(a)
      const r=roadPoint(d)
      const x=eye.x-r.x,z=eye.z-r.z
      const t=clamp((z*cx-x*cz)/(vx*cz-vz*cx),0,1)
      const gap=(cx*(x+vx*t)+cz*(z+vz*t))*side
      if(gap>3.64)row[offset+d]=Math.max(row[offset+d],gap+.28)
    }
  }
  // The bank below the coastal apex drops a full storey. A tree rooted
  // there can reach across the marker with its first low fork.
  const clearance=site.d===20062?1.731:site.half+.204
  for(let d=site.d-1;d<=site.d+1;d++)row[offset+d]=Math.max(row[offset+d],abs(site.x)+clearance)
}
// Real roads: from 60 m too (the arrows in a bend are read one after the other, from nearer), and the
// same free view on the trail boards and on what the shops have put up by the road.
if(real){
  const libera=(d0,x,half,spans)=>{
    const side=x>0?1:-1,row=pockets[x>0?1:0],p=roadPoint(d0,x+side*half)
    for(const span of spans){
      const eye=roadPoint(d0-span,1.83),vx=p.x-eye.x,vz=p.z-eye.z
      for(let d=max(0,round(d0-span)),e=round(d0)+1;d<=e&&d<LENGTH;d++){
        const a=heading(d),cx=cos(a),cz=sin(a),r=roadPoint(d),X=eye.x-r.x,Z=eye.z-r.z
        const gap=(cx*(X+vx*clamp((Z*cx-X*cz)/(vx*cz-vz*cx),0,1))+cz*(Z+vz*clamp((Z*cx-X*cz)/(vx*cz-vz*cx),0,1)))*side
        if(gap>3.64&&gap<15)row[offset+d]=max(row[offset+d],gap+.28)
      }
    }
    for(let d=round(d0)-1;d<=round(d0)+1;d++)if(row[offset+d]!==undefined)row[offset+d]=max(row[offset+d],abs(x)+half+.3)
  }
  for(const s of roadSigns)if(s.verso!==-1&&s.boards[0].kind!=='chevron')libera(s.d,s.x,s.half,[60])
  for(const [k,d,s] of tavole[real.id]||[])if(k!=='tavoli')libera(d,s*(PAVE+2.6),1.25,[24,42,60])
  for(const [d,l,w] of viste[real.id]||[])libera(d,l,w/2,[24,42,60])
}
// Called after sampling each candidate, so moving a rock never re-seeds
// the town or the rest of the hillside.
export function signPocket(d,l,forward=.64,radius=.32){
  const row=pockets[l>0?1:0]
  let best=0
  for(let i=Math.max(0,offset+floor(d-forward)),end=Math.min(row.length-1,offset+Math.ceil(d+forward));i<=end;i++){
    if(row[i]>best)best=row[i]
  }
  return best?Math.max(0,best+radius-abs(l)):0
}

// Height of the soil touching the post in its own local frame. On a
// viaduct the deck carries the foot, independently of the valley floor.
export function mountingHeight(site,dx){
  const {d,x,yaw}=site
  return socketHeight(d,x,yaw,dx)
}

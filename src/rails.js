import {CHUNK,RAIL,blend,bridges,tunnels,towns,forests,ranges,creekExtent,clamp,smooth,real,altitude,realHeight,roadPoint,heading,otherRoad,apron} from './route.js'

// Both the terrain worker and contact solver select the same two metre
// sections. A concrete kerb, stone wall or tunnel cannot bend like steel.
// Real routes: steel beam on real bridges and wherever the surveyed ground
// falls away steeply beside the road (more than 3.5 m within 14 m). As crews
// build it: no scrap shorter than 24 m, no gap under 30 m, and open where a
// side road joins, along the pull-offs and before a parking lot.
const realRails=new Map()
function tratti(side){
  const o=Math.round((real.pre||0)/2),n=o+Math.ceil(real.length/2)+60
  const ripa=new Uint8Array(n),ponte=new Uint8Array(n),no=new Uint8Array(n),on=new Uint8Array(n)
  for(let i=0;i<n;i++){
    const d=2*(i-o)
    ponte[i]=ranges(d,bridges,3)?1:0
    no[i]=ranges(d,towns)||apron(d,side)>.4?1:0
    if(altitude(d)-realHeight(d,side*14)>3.5)ripa.fill(1,Math.max(0,i-3),i+4)
  }
  const lots=(real.pads||[]).map(p=>({w:0,lot:2,pts:(p.p||p.ring||p.pts||[]).map(q=>[q[0],0,q[q.length-1]])}))
  for(const s of [...real.stubs||[],...lots])for(let j=1;j<s.pts.length;j++){
    const a=s.pts[j-1],b=s.pts[j],m=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/2))
    for(let k=0;k<=m;k++){
      const x=a[0]+(b[0]-a[0])*k/m,z=a[2]+(b[2]-a[2])*k/m,q=otherRoad(x,z,-1e9,0)
      if(q.dist>RAIL+1.5+(s.lot||0))continue
      const h=heading(q.d),p=roadPoint(q.d,0,0)
      if(((x-p.x)*Math.cos(h)+(z-p.z)*Math.sin(h))*side<2)continue
      const c=Math.round(q.d/2)+o,r=Math.ceil((s.w/2+2.5)/2)
      if(c+r>0&&c-r<n)no.fill(1,Math.max(0,c-r),c+r+1)
    }
  }
  for(const {pts:v} of lots){ // a lot mapped across the road itself
    const q=v.map(p=>otherRoad(p[0],p[2],-1e9,0,48)).filter(q=>q.dist<40).map(q=>q.d);if(!q.length)continue
    for(let d=2*Math.floor(Math.min(...q)/2);d<=Math.max(...q);d+=2){
      const {x,z}=roadPoint(d,side*(RAIL+1.4),0);let c=false
      for(let i=0,j=v.length-1;i<v.length;j=i++)if(v[i][2]>z!==v[j][2]>z&&x<(v[j][0]-v[i][0])*(z-v[i][2])/(v[j][2]-v[i][2])+v[i][0])c=!c
      if(c&&d/2+o>=0&&d/2+o<n)no[d/2+o]=1}
  }
  for(let i=0;i<n;i++)on[i]=ponte[i]||ripa[i]&&!no[i]?1:0
  for(let i=0,j;i<n;i=j){
    for(j=i;j<n&&!on[j];)j++
    if(i&&j<n&&j-i<15&&!no.subarray(i,j).includes(1))on.fill(1,i,j)
    for(;j<n&&on[j];)j++
  }
  for(let i=0,j;i<n;i=j){
    for(;i<n&&!on[i];)i++
    let b=0;for(j=i;j<n&&on[j];)b|=ponte[j++]
    if(j-i<12&&!b)on.fill(0,i,j)
  }
  return {o,on}
}
function realRail(d,side){
  let r=realRails.get(side);if(!r)realRails.set(side,r=tratti(side))
  return r.on[Math.round(d/2)+r.o]||0
}
export function railKind(d,side){
  if(real)return realRail(d,side)
  if(ranges(d,tunnels,4))return 0
  const bridge=ranges(d,bridges,3),village=ranges(d,towns)
  if(side<0)return (!village||bridge)&&(d<23920||d>=24104)?1:0
  if(creekExtent(d)>.413)return 2
  return bridge||!village&&blend(d,forests,28)>.61?1:0
}
const joint=(d,s)=>d+(s>0?1:0)
const maxSet=real?.46:.198 // m: a hard blow folds the beam back between its posts (rail-repair.js draws it)
const primer=[.378,.378,.369]
export class RailHistory {
  nodes=new Map()
  revised=new Map()
  revision=0
  // Nodes at adjacent ends of an 80 m streamed section are shared.
  at(d,side){return this.nodes.get(joint(d,side))}
  shift(d,side){
    if(!this.nodes.size)return 0
    const a=2*Math.floor(.5*d),b=a+2
    const x=this.at(a,side)?.bend||0,y=this.at(b,side)?.bend||0
    if(!x&&!y||!railKind(a,side))return 0
    return (x+(y-x)*(.5*(d-a)))*.89
  }
  offset(d,side){
    // A solid curb or bridge coping still supports the tyre even when
    // the beam above has yielded.
    if(!this.nodes.size||side>0&&!real||ranges(d,bridges,6))return 0
    return this.shift(d,side)
  }
  strike(at,side,dv,speed,scrape=false,paint=primer){
    if(!Number.isFinite(at)||Math.abs(side)!==1||!(dv>.61||scrape&&dv>.104))return false
    const d=2*Math.floor(.5*at),kind=railKind(d,side)
    if(!kind)return false
    // A long shallow rub strips the coating. A square strike folds the
    // struck bay with smaller plastic deflections at the neighbouring posts.
    // (the beam of the real roads hangs on weak posts: it gives a hand's breadth when a car only leans on it)
    const impact=real?clamp((dv-.55)/9,0,1):clamp((dv-.85)/14.15,0,1)
    const trace=clamp(Math.abs(speed)*.014+.127,0,.864)*Number(scrape)
    const bend=(kind===2?.093:maxSet)*(1-(1-impact)**2)
    // (a box beam on weak posts gives way in one long flat bow; short bows made a kink at every post, and the beam looked cut)
    const spread=real?9+4*impact:2.856+2.286*impact,reach=real?2*Math.ceil(spread/2):6
    // the whole run rings (rail-repair.js); the newest blow leads unless it is a mere touch
    if(real){const forza=Math.min(.075,.007*dv+(scrape?.009:0)),t=this.tremito;if(!t||forza>t.forza*.55||Math.abs(t.d-at)>9)this.tremito={d:at,side,forza,da:null}}
    const length=2.12+3.16*trace
    const transfer=clamp(.19+trace+impact*.76,0,1)
    const revision=++this.revision
    for(let i=d-reach;i<=d+reach+2;i+=2){
      const offset=i-at
      const weight=1-smooth(0,spread,Math.abs(offset))
      const brush=Math.abs(offset-Math.sign(speed)*trace*1.126)
      const abrasion=transfer*(1-smooth(.22,length,brush))
      if(bend*weight<.0005&&abrasion<.014)continue
      // Stop at the next gap or change of construction.
      let connected=true
      for(let j=Math.min(i,d);j<Math.max(i,d+2);j+=2){
        if(railKind(j,side)!==kind){connected=false;break}
      }
      if(!connected)continue
      const key=joint(i,side)
      const node=this.nodes.get(key)??{bend:0,coat:0,paint:primer}
      const set=bend*weight*(!real&&i%4===0?.81:1)
      // Repeated contacts approach the limit instead of pushing the same
      // section indefinitely out into the scenery.
      node.bend=Math.max(node.bend,set)+Math.min(node.bend,set)*.19*(1-Math.max(node.bend,set)/maxSet)
      if(abrasion>node.coat*.58)node.paint=paint
      node.coat=Math.max(node.coat,abrasion)
      this.nodes.set(key,node)
      this.revised.set(Math.floor(i/CHUNK),revision)
      if(!(i%CHUNK))this.revised.set(Math.floor(i/CHUNK)-1,revision)
    }
    return true
  }
}

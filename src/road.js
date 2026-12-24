import * as T from 'three'
import {creekMesh,joinCreek} from './creek.js'
import {railKind} from './rails.js'
import {muro,tipoRail} from './luoghi-dati.js'
import {railEye,railEnds,vergeItems,finishWorks} from './roadworks.js'
import {beamProfile} from './road-hardware.js'
import {nearestJoint} from './bays.js'
import {markers} from './alpine.js'
import {signAt,suVia,sbocchi} from './sign-sites.js'
import {corsia} from './corsie.js'
import {passZones} from './sorpasso.js'
import {posato} from './lastrico.js'
import {erect,finishKit} from './placards.js'
import {cuts} from './scatter.js'
import {tunnelLampColors} from './tunnels-light.js'
import {bankPacket} from './rilievo.js'
import {sottile} from './fascio.js'
import {lite,apparecchio} from './leggero.js'
import {rupe} from './rupe.js'
import {radicame} from './ribalta.js' // torn edges over the cuts, thrown trees
import {SPAN,apron,pullOffs,CHUNK,LENGTH,STAGE,drift,RAIL,PAVE,sidePoint,groundPoint,roadPoint,bank,heading,curve,grade,tunnels,ranges,bridges,towns,noise,random,mix,smooth,clamp,real} from './route.js'

const V=T.Vector3
const zinc=[.302,.314,.322], black=[.071,.068,.064], concrete=[.507,.478,.421], dark=[.137,.148,.157]
const shoulder=[.291,.253,.207]
// US rural shoulder: no concrete kerb. The raised edge reads as a weathered
// asphalt berm with loose chips and leaf litter washed against its foot.
const berm=[.262,.255,.246], gravel=[.286,.238,.178]
// (the villages of the real roads have concrete kerbs: cordoli.js)
export class Batch {
  pos=[]; idx=[]; uv=[]; tone=[]
  vertex(p,u=0,v=0,t=null){
    const i=this.pos.length/3
    this.pos.push(p.x,p.y,p.z)
    this.uv.push(u,v)
    if(t)this.tone.push(t[0],t[1],t[2])
    return i
  }
  quad(a,b,c,d,reverse=false){
    if(reverse)this.idx.push(d,c,a,c,b,a)
    else this.idx.push(a,b,d,b,c,d)
  }
  face(a,b,c,d,t,s=0,e=0){
    const j=this.vertex(a,s,e,t)
    this.vertex(b,s,e,t);this.vertex(c,s,e,t);this.vertex(d,s,e,t)
    this.quad(j,j+1,j+2,j+3)
  }
  box(p,w,h,len,a,t,s=0,e=0){
    const x=Math.cos(a),z=Math.sin(a)
    const v=(u,y,r)=>new V(p.x+x*u*w*.5+z*r*len*.5,p.y+h*.5*y,p.z+z*u*w*.5-x*r*len*.5)
    const b0=v(-1,-1,-1),b1=v(1,-1,-1),b2=v(1,-1,1),b3=v(-1,-1,1)
    const t0=v(-1,1,-1),t1=v(1,1,-1),t2=v(1,1,1),t3=v(-1,1,1)
    this.face(b0,b1,t1,t0,t,s,e);this.face(b1,b2,t2,t1,t,s,e)
    this.face(b2,b3,t3,t2,t,s,e);this.face(b3,b0,t0,t3,t,s,e)
    this.face(t0,t1,t2,t3,t,s,e);this.face(b3,b2,b1,b0,t,s,e)
  }
  packet(){
    if(!this.pos.length)return null
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    if(this.tone.length)g.setAttribute('tone',new T.Float32BufferAttribute(this.tone,3))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const sphere=g.boundingSphere
    return {position:g.attributes.position.array,normal:g.attributes.normal.array,
      uv:g.attributes.uv.array,tone:g.attributes.tone?.array,index:g.index.array,
      center:sphere.center.toArray(),radius:sphere.radius}
  }
}
function strip(b,xs,start,end,step,point){
  const n=xs.length
  for(let d=start;d<=end;d+=step){
    for(let i=0;i<n;i++){
      const index=b.vertex(point(d,xs[i]),xs[i],d)
      if(i&&d>start)b.quad(index-n-1,index-n,index,index-1)
    }
  }
}
function ribbon(b,d,l,h,l2,h2,t,metal=0,glow=0,n=2){
  const course=metal>.8?1:metal===0?-1:0
  if(course){
    // (flat on top of a tube: the pattern goes on across the width)
    const v2=real&&course>0&&h===h2?h2+Math.abs(l2-l):h2
    const j=b.vertex(roadPoint(d,l,h),course*(2048+d),h,t)
    b.vertex(roadPoint(d,l2,h2),course*(2048+d),v2,t)
    b.vertex(roadPoint(d+n,l2,h2),course*(2048+d+n),v2,t)
    b.vertex(roadPoint(d+n,l,h),course*(2048+d+n),h,t)
    b.quad(j,j+1,j+2,j+3)
  }else b.face(roadPoint(d,l,h),roadPoint(d,l2,h2),roadPoint(d+n,l2,h2),roadPoint(d+n,l,h),t,metal,glow)
}
// A distant barrier still follows every 2 m bend and keeps every post
// and beacon. Reuse its exact top and bottom vertices and welded seams
// when the W-profile ridges occupy less than one pixel.
function span(b,a,bottom,top){
  const j=a+4*bottom,k=a+4*top
  b.contour.push(j,k+1,j+3,k+1,k+2,j+3)
}
function silhouettePost(b){
  const j=b.pos.length/3-24
  // Back and side faces remain double sided from either direction.
  b.contour.push(j,j+1,j+3,j+1,j+2,j+3,j+4,j+5,j+7,j+5,j+6,j+7)
}
// NY guide rail. Weak-post corrugated (W-beam) rail on S3x5.7 steel posts
// every 12.5 ft, no blockouts; in the Adirondack and Catskill Parks the
// State's weathering-steel (Cor-Ten) box beam, a 6 in square tube on
// S3 posts every 6 ft, its ends flared and turned down into the ground.
// Bridge decks keep a galvanized rail. Storm King keeps its stone parapet.
const rust=[.165,.088,.052], rustDark=[.1,.055,.034], rustLight=[.2,.108,.064]
const parkRoute=real&&real.id!=='ny218'
const weathering=d=>real?parkRoute&&!ranges(d,bridges,3):d>=12000&&d<20000&&!ranges(d,bridges,3)
const boxBeam=d=>real&&weathering(d)
const boxProfile=[[.008,.537],[0,.545],[0,.592],[0,.64],[0,.687],[.008,.695],[.076,.695],[.144,.695],[.152,.687],[.152,.612],[.152,.545],[.144,.537],[.008,.537]]
// Distance (m) from station p to the nearer end of its rail run, capped.
function runEnd(p,s,kind){
  let a=0,e=0
  while(a<10&&railKind(p-a-2,s)===kind)a+=2
  while(e<10&&railKind(p+e,s)===kind)e+=2
  return Math.min(a,e)
}
// An S3 steel I-post: flange to the beam, web, back flange.
function iPost(b,d,l,top,a,t,spec){
  const bottom=-.35,h=top-bottom,y=bottom+h*.5,s=Math.sign(l)
  b.box(roadPoint(d,l,y),.0065,h,.059,a,t,spec)
  b.box(roadPoint(d,l+s*.076,y),.0065,h,.059,a,t,spec)
  b.box(roadPoint(d,l+s*.038,y),.076,h,.0043,a,t,spec)
}
function boxRail(b,d,s){
  const start=b.pos.length/3
  const x=s*RAIL,p=boxProfile
  // Turned-down ends: over the last 8 m the tube drops to the ground and
  // flares 0.6 m away from the lane.
  const f0=smooth(0,8,runEnd(d,s,1)),f1=smooth(0,8,runEnd(d+2,s,1))
  for(let i=1;i<p.length;i++){
    const [l,h]=p[i-1],[k,z]=p[i]
    // (across the top the pattern goes on with the width: with the height alone it was one line drawn out, and the steel looked like planks)
    const top=i===6||i===7,tone=top?rustLight:i===11?rustDark:rust,u0=h+10+(top?l:0),u1=z+10+(top?k:0)
    const j=b.vertex(roadPoint(d,x+s*(l+.6*(1-f0)),h-.66*(1-f0)),2048+d,u0,tone)
    b.vertex(roadPoint(d,x+s*(k+.6*(1-f0)),z-.66*(1-f0)),2048+d,u1,tone)
    b.vertex(roadPoint(d+2,x+s*(k+.6*(1-f1)),z-.66*(1-f1)),2048+d+2,u1,tone)
    b.vertex(roadPoint(d+2,x+s*(l+.6*(1-f1)),h-.66*(1-f1)),2048+d+2,u0,tone)
    b.quad(j,j+1,j+2,j+3)
  }
  span(b,start,0,4)
  span(b,start,5,7)
  span(b,start,8,11)
  if(f0>.6){
    const a=heading(d),l=x+s*(.155+.6*(1-f0))
    iPost(b,d,l,.69-.66*(1-f0),a,rustDark,.1)
    silhouettePost(b)
    // Paddle and bolt holding the tube to the post.
    b.box(roadPoint(d,l-s*.004,.616-.66*(1-f0)),.008,.09,.07,a,rustDark,.1)
    // Delineator on the tube every 24 m: white on the right, amber on the left (bolted on: with a
    // hand's breadth of air under it the plate seemed to float over the rail).
    if(d%24===0&&f0>.99){
      b.box(roadPoint(d,x+s*.076,.7),.05,.02,.03,a,rustDark,.1)
      b.box(roadPoint(d,x+s*.076,.752),.075,.1,.006,a,s>0?[.932,.874,.718]:[.96,.6,.07],2.08,s>0?.436:.42)
      silhouettePost(b)
    }
  }
}
// NYSDOT two-rail steel bridge railing on the real decks: a concrete safety
// curb and deck fascia, two galvanized structural tubes on steel posts.
// Weathered grey concrete: low albedo so it does not read cream in sun.
const curb=[.29,.288,.28],curbTop=[.33,.328,.32],fascia=[.25,.248,.242]
function bridgeRail(b,d,s){
  const o=RAIL-4.68,face=(l,h,l2,h2,t,m)=>s>0?ribbon(b,d,s*(l+o),h,s*(l2+o),h2,t,m):ribbon(b,d,s*(l2+o),h2,s*(l+o),h,t,m)
  // Tubes first (12 sheets in all, as the crash wear expects).
  for(const [lo,hi] of [[.5,.62],[.76,.88]]){
    face(4.62,lo,4.62,hi,zinc,.89)
    face(4.62,hi,4.72,hi,[.436,.438,.433],.89)
    face(4.72,hi,4.72,lo,[.178,.177,.167],.89)
    face(4.72,lo,4.62,lo,[.178,.177,.167],.89)
  }
  face(4.45,-.06,4.45,.3,curb,.012)
  face(4.45,.3,4.95,.3,curbTop,.012)
  face(4.95,.3,4.95,-.95,fascia,.012)
  face(4.95,-.95,4.3,-.95,fascia,.012)
  const a=heading(d)
  b.box(roadPoint(d,s*(4.78+o),.6),.12,.6,.16,a,[.2,.205,.21],.5)
  silhouettePost(b)
  b.box(roadPoint(d,s*(4.78+o),.31),.26,.02,.3,a,[.25,.25,.25],.3)
}
function guardrail(b,d,s){
  const start=b.pos.length/3
  const x=s*RAIL
  const p=beamProfile
  const weathered=weathering(d)&&!real // the rebuilt runs are galvanized
  for(let i=1;i<p.length;i++){
    const [l,h]=p[i-1],[k,z]=p[i]
    const tone=weathered?(i===6?rustDark:i===11?rustLight:rust):i===6?[.178,.177,.167]:i===11?[.436,.438,.433]:zinc
    ribbon(b,d,x+s*l,h,x+s*k,z,tone,.89)
  }
  span(b,start,1,3)
  span(b,start,4,7)
  span(b,start,8,10)
  if(d%4===0){
    const a=heading(d)
    iPost(b,d,x+s*.14,.78,a,weathered?rustDark:zinc,weathered?.1:.5)
    silhouettePost(b)
    for(const z of [.512,.748]){
      b.box(roadPoint(d,x-s*.014,z),.022,.031,.039,a,zinc,.88)
    }
    if(d%12===0)railEye(b,d,s)
  }
}
// Whiteface: the highway's dry-laid anorthosite parapet walls, where other
// real roads take a steel beam. About 0.8 m high and 0.5 m thick, with a
// coping course; the outer face runs down to the slope.
function stoneWall(b,d,s){
  const i=s*(RAIL-.22),o=s*(RAIL+.32),seed=Math.sin(d*.71)*.03
  const stone=[.44+seed,.43+seed,.4+seed],cope=[.5,.49,.46]
  const face=(l,h,l2,h2,t)=>s>0?ribbon(b,d,l,h,l2,h2,t):ribbon(b,d,l2,h2,l,h,t)
  face(i,-.25,i,.74,stone)
  face(i,.74,i+s*.04,.82,cope)
  face(i+s*.04,.82,o-s*.04,.82,cope)
  face(o-s*.04,.82,o,.74,cope)
  face(o,.74,o,-2.4,stone)
}
function handrail(b,d){
  const start=b.pos.length/3
  const wood=[.337,.243,.164],x=4.675
  // A low larch parapet, with split planks and overlapping iron shoes.
  ribbon(b,d,x-.07,.384,x-.07,.519,wood,-1)
  ribbon(b,d,x-.07,.519,x-.057,.533,wood,-1)
  ribbon(b,d,x-.057,.533,x+.059,.533,wood,-1)
  ribbon(b,d,x+.059,.533,x+.066,.381,wood,-1)
  span(b,start,0,0)
  span(b,start,1,2)
  if(d%4===0&&railKind(d-2,1)===2){
    const a=heading(d)
    const p=(u,y,v=0)=>roadPoint(d+v,x+u,y)
    b.box(p(.118,.283),.141,.674,.143,a,wood,-1)
    silhouettePost(b)
    b.box(p(.118,.138),.16,.104,.167,a,dark,.587)
    b.box(p(.118,.616),.152,.026,.153,a,zinc,.88)
    b.box(p(-.08,.46),.018,.034,.034,a,zinc,.7)
    if(d%8===0){
      b.box(p(.117,.635,-.089),.091,.191,.025,a,black,.186)
      silhouettePost(b)
      b.box(p(.117,.656,-.109),.066,.117,.012,a,[.96,.6,.07],.4,.603)
      silhouettePost(b)
    }
  }
}
// Corrugated metal culverts where a mapped stream passes under the road
// away from the bridges: a galvanized pipe end at the toe of the fill on
// each side, half buried, with its dark bore and a rusted invert.
let culvertMap=null
function culverts(){
  if(culvertMap)return culvertMap
  culvertMap=new Map()
  if(!real?.rivers?.length)return culvertMap
  const cell=24,grid=new Map(),p=new V()
  for(let d=0;d+2<=LENGTH;d+=2){
    roadPoint(d,0,0,p)
    const k=Math.floor(p.x/cell)+','+Math.floor(p.z/cell)
    if(!grid.has(k))grid.set(k,[]);grid.get(k).push(d)
  }
  // OSM breaks a stream where it passes under the road through a culvert:
  // a mapped end within 14 m of the centre line, away from the bridges.
  for(const r of real.rivers){
    const pts=r.pts||[]
    for(const e of [pts[0],pts.at(-1)]){
      if(!e)continue
      const [x,,z]=e
      let best=1e9,at=-1
      for(let u=-1;u<=1;u++)for(let w=-1;w<=1;w++)for(const d of grid.get((Math.floor(x/cell)+u)+','+(Math.floor(z/cell)+w))||[]){
        roadPoint(d,0,0,p)
        const dd=Math.hypot(p.x-x,p.z-z)
        if(dd<best){best=dd;at=d}
      }
      if(best>14||at<20||at>LENGTH-20||ranges(at,bridges,25))continue
      if(![...culvertMap.keys()].some(c=>Math.abs(c-at)<30))culvertMap.set(at,Math.min(1.8,Math.max(.9,(r.width||2)*.4)))
    }
  }
  return culvertMap
}
const pipeZinc=[.27,.28,.285],pipeRust=[.16,.09,.05],pipeBore=[.03,.03,.03]
export const culvertSites=()=>[...culverts().entries()]
// Where the pipe of a site comes out on side s: how far off the road, the
// height of its axis and of its headwall (arredo.js, tombini). On a gentle
// bank it lies half silted up, so that the wall does not stand free on a lawn.
export function bocca(d,s,size){
  const road=roadPoint(d,0,0).y,R=size/2
  let l=5.5
  while(l<16&&groundPoint(d,s*l).y>road-size*.85)l+=.5
  if(l>=16)return null
  const g=groundPoint(d,s*l).y,top=muro(d,s)?1e4:Math.max(g,groundPoint(d,s*(l-.7)).y)+.2
  return {l,y:Math.min(g+R-.2*size,top-.1-R),top:Math.min(top,g+1.6*R+.3)}
}
function culvert(b,d,size){
  const a=heading(d),R=size/2
  for(const s of [-1,1]){
    // Uphill the brook drops into a grated inlet in the ditch, and downhill the
    // pipe starts inside its headwall: both are built in arredo.js, tombini.
    const b0=bocca(d,s,size);if(!b0)continue
    const back=muro(d,s)?1.2:.1,{l,y}=b0
    const pts=Array.from({length:17},(_,i)=>[Math.cos(i/16*Math.PI*2),Math.sin(i/16*Math.PI*2)])
    const at=(lat,c,r)=>{const v=roadPoint(d,s*lat,0);return new V(v.x-Math.sin(a)*c[0]*r,y+c[1]*r,v.z+Math.cos(a)*c[0]*r)}
    for(let i=0;i<16;i++){
      const c0=pts[i],c1=pts[i+1]
      const tone=c0[1]<-.5?pipeRust:pipeZinc
      // Outer skin, the cut end's lip and the bore.
      b.face(at(l-back,c0,R),at(l+.5,c0,R),at(l+.5,c1,R),at(l-back,c1,R),tone,.35)
      b.face(at(l+.5,c0,R),at(l+.5,c0,R*.94),at(l+.5,c1,R*.94),at(l+.5,c1,R),pipeZinc,.4)
      b.face(at(l+.5,c1,R*.94),at(l+.5,c0,R*.94),at(l-back,c0,R*.94),at(l-back,c1,R*.94),c0[1]<-.4?pipeRust:pipeBore,.05)
    }
  }
}
// Outer edge of a pull-off apron: precast concrete wheel stops on the
// overlooks and paved lots; boulders along the gravel bays (bay-stones.js).
const stopTone=[.42,.41,.39]
function bayEdge(b,d){
  for(const p of pullOffs){
    if(d<p.d0||d>p.d1)continue
    const s=p.side,w=apron(d,s),l=s*(4.585*SPAN+w-.6),a=heading(d)
    const top=-.00117*4.585*4.585-.01*w
    const curb=p.type==='overlook'||p.type==='trailhead'
    if(curb){if(d%2===0)b.box(roadPoint(d,l,top+.07),.2,.15,1.6,a,stopTone,.012)}
    // Gravel bays: scanned boulders from bay-stones.js (nature.js, Massi).
  }
}
// Real bridges: a cast-in-place abutment face under each deck end and
// flared wingwalls retaining the approach fill, in weathered concrete. Their
// uv is 3 + height / 100 and the level of the top edge: surface.js casts them
// in form panels, with runs of water from the top and a damp foot.
const abutTone=[.3,.297,.288],wingTone=[.27,.267,.26],getto=(top,deep)=>[3+Math.min(.9,deep/100),top]
// A wingwall 5 m long from the deck edge outward; its top falls with the bank.
function ala(b,p,deep,a,dir,far){
  const x=Math.cos(a),z=Math.sin(a),low=p.y-deep,[s,e]=getto(p.y,deep)
  const v=(u,r,y)=>new V(p.x+x*u*.225+z*r*2.5,y,p.z+z*u*.225-x*r*2.5),end=y=>r=>r===-dir?y:p.y,top=end(far)
  const b0=v(-1,-1,low),b1=v(1,-1,low),b2=v(1,1,low),b3=v(-1,1,low),t0=v(-1,-1,top(-1)),t1=v(1,-1,top(-1)),t2=v(1,1,top(1)),t3=v(-1,1,top(1))
  for(const f of [[b0,b1,t1,t0],[b1,b2,t2,t1],[b2,b3,t3,t2],[b3,b0,t0,t3],[t0,t1,t2,t3]])b.face(...f,wingTone,s,e)
}
function abutment(b,d){
  for(const [a0,a1] of bridges)for(const [end,dir] of [[2*Math.ceil(a0/2),1],[2*Math.floor(a1/2),-1]]){
    if(d!==end)continue
    const a=heading(d),top=roadPoint(d,0,-.95).y
    for(const s of [-1,1]){
      const g=Math.min(groundPoint(d+dir*3,s*(RAIL+2)).y,top-1)
      const deep=Math.max(1.2,top-g+.6)
      // Flared 30 degrees away from the deck edge, buried where the bank is higher.
      const q=roadPoint(d-dir*2.2,s*(RAIL+1.6),.05),out=groundPoint(d-dir*4.4,s*(RAIL+2.9)).y+.22
      ala(b,q,deep+1,a+s*dir*.52,dir,Math.max(q.y-deep+.2,Math.min(q.y,out)))
    }
    const deep=Math.max(1.5,top-Math.min(groundPoint(d+dir*6,0).y,top-1.5)+.5)
    b.box(roadPoint(d+dir*.5,0,-.95-deep/2),2*RAIL+1.4,deep,.8,a,abutTone,...getto(top,deep))
  }
}
function fixtures(b,g,d){

  const tunnel=ranges(d,tunnels,4)
  const bridge=ranges(d,bridges,3)
  const village=ranges(d,towns)
  if(!tunnel){
    const pins=b.idx.length
    markers(b,d)
    for(let i=pins;i<b.idx.length;i++)b.contour.push(b.idx[i])
    for(const side of [-1,1]){
      const kind=railKind(d,side)
      if(!kind)continue
      const first=b.pos.length/3
      if(kind===2)handrail(b,d)
      else if(muro(d,side)||tipoRail(d,side)==='fune')continue // masonry: muretti.js, cable: arredo.js
      else if(real&&bridge)bridgeRail(b,d,side)
      else if(boxBeam(d)&&tipoRail(d,side)!=='w')boxRail(b,d,side)
      else guardrail(b,d,side)
      b.rails??=[]
      b.endNodes??=[]
      b.endNodes.push(kind===1&&(boxBeam(d)&&tipoRail(d,side)!=='w'||real&&bridge)?b.pos.length/3:railEnds(b,d,side,kind))
      b.rails.push(d,kind===2?2:side,first,b.pos.length/3)
    }
    if(!bridge&&!real){
      const edge=b.pos.length/3
      const k=SPAN
      ribbon(b,d,4.35*k,-.061,4.35*k,.086,berm,.012)
      ribbon(b,d,4.35*k,.086,4.368*k,.107,berm,.012)
      ribbon(b,d,4.368*k,.107,4.616*k,.124,gravel,.012)
      ribbon(b,d,4.616*k,.124,4.625*k,-.05,gravel,.012)
      span(b,edge,0,0)
      span(b,edge,1,2)
    }
    if(pullOffs.length)bayEdge(b,d)
    if(real)abutment(b,d)
    const pipe=culverts().get(d)
    if(pipe)culvert(b,d,pipe)
    const marker=signAt(d)
    if(marker)erect(g,marker)
    if(!village&&!bridge)vergeItems(b,d)
  }
}

// Match the wet specular lobe across chunk boundaries. At a join the
// tangent must be computed from the same survey on both sides, rather
// than from one triangle ending there or one beginning there.
function crownNormals(packet){
  const p=new V(),q=new V(),edge=new V()
  const {uv,normal}=packet
  for(let i=0;i<uv.length;i+=2){
    const l=uv[i],d=uv[i+1],a=heading(d)
    roadPoint(d-1,l*SPAN,0,p)
    roadPoint(d+1,l*SPAN,0,q)
    q.sub(p)
    edge.set(Math.cos(a),bank(d)-.00234*l,Math.sin(a))
    edge.cross(q).normalize().toArray(normal,i*1.5)
  }
}
function vergePoint(d,l){
  const p=groundPoint(d,l)
  if(Math.abs(l)<=6.25&&ranges(d,tunnels,4))p.y=Math.min(p.y,roadPoint(d,l,-.068).y)
  return p
}

// The shoulder continues through the streaming cuts. Use a central
// difference at each open edge so diffuse and wet highlights match too.
function joinBanks(packet,start,end){
  const across=new V(),along=new V()
  const n=cuts.length,m=(1+CHUNK/2)*n
  for(const s of [-1,1])for(const d of [start,end]){
    const row=(s<0?0:m)+(d===start?0:m-n)
    const points=cuts.map(l=>vergePoint(d,s*l))
    for(let i=0;i<n;i++){
      const lo=Math.max(0,i-1),hi=Math.min(n-1,i+1)
      const l=s*cuts[i]
      across.subVectors(points[hi],points[lo]).multiplyScalar(s)
      along.subVectors(vergePoint(d+2,l),vergePoint(d-2,l))
      across.cross(along).normalize().toArray(packet.normal,3*(row+(s<0?n-1-i:i)))
    }
  }
}

// Continental crosswalks in the hamlets, at the mapped village centre,
// library, post office, school or church on the road (fictional route:
// mid-town), at least 150 m apart.
let walkList=null
function crosswalks(){
  if(walkList)return walkList
  walkList=[]
  const keep=new Set(['village','town','hamlet','library','post_office','school','place_of_worship','church','townhall'])
  const cand=real?.landmarks?real.landmarks.filter(m=>keep.has(m.kind)&&Math.abs(m.l)<60).map(m=>m.d):towns.map(([a,b])=>(a+b)/2)
  for(const c of cand.sort((x,y)=>x-y)){
    const d=2*Math.round(c/2)
    if(!ranges(d,towns,-20)||ranges(d,bridges,20))continue
    if(walkList.some(w=>Math.abs(w-d)<150))continue
    walkList.push(d)
  }
  return walkList
}
export function roadData(start){
  const end=start+CHUNK
  const data=[]
  const b=new Batch(),hill=new Batch(),road=new Batch(),sig=new Batch()
  b.contour=[]
  // Vertices at the route width (SPAN); uv.x keeps the nominal lane layout
  // the road shader paints.
  strip(road,[-4.585,-3.96,-2.36,0,2.36,3.96,4.585],start,end,2,(d,l)=>roadPoint(d,l*SPAN,-.00117*l*l))
  // Paint lamp tint into the vertices across each tunnel threshold. The
  // road ahead already has its own exposure when viewed through a portal.
  for(let d=start;d<=end;d+=2){
    const t=ranges(d,tunnels,3)
    const span=ranges(d,bridges)
    const seam=span&&nearestJoint(span,d)===d
    const rgb=t?tunnelLampColors[tunnels.indexOf(t)]:black
    const weight=t?smooth(-3,4,Math.min(d-t[0],t[1]-d)):0
    // Off-tunnel rows carry the markings in the negative channels: green
    // the distance to a crosswalk, blue the passing directions.
    let g=rgb[1]*weight,bl=rgb[2]*weight
    if(!t){
      const pass=passZones()[d>>1]||0
      bl=-(.25*(pass&1)+.5*(pass>>1&1))
      const w=crosswalks().find(c=>Math.abs(c-d)<=6)
      if(w!==undefined)g=-(.9-Math.abs(d-w)/8)
      // Edge line broken across a pull-off apron: right side -2, left -4.
      if(pullOffs.length)bl-=(apron(d,1)>.8?2:0)+(apron(d,-1)>.8?4:0)
      // None at all where a side street comes in or cars park along the kerb: right -8, left -16.
      for(const s of [1,-1])if(sbocchi(d,s)||corsia(d,s))bl-=s>0?8:16
    }
    for(let i=0;i<7;i++)road.tone.push(seam?-1:real&&span?-.25:rgb[0]*weight,g,bl)
  }
  // Pull-off aprons: a gravel bay beyond the pavement edge, level with it
  // and falling 1 % outward, with a short skirt down into the verge.
  for(const s of [-1,1]){
    if(!pullOffs.length)break
    let any=false
    for(let d=start;d<=end;d++)if(apron(d,s)>0)any=true
    if(!any)continue
    const edgeY=-.00117*4.585*4.585
    for(let d=start;d<=end;d++){ // every metre: the edge is a curve
      const w=Math.max(.02,apron(d,s)),cols=[[4.585,edgeY],[4.585+w/SPAN,edgeY-.01*w],[4.585+(w+.35)/SPAN,edgeY-.01*w-.35]]
      for(let i=0;i<3;i++){
        const [l,y]=cols[i]
        const k=road.vertex(roadPoint(d,s*l*SPAN,y),s*l,d,null)
        road.tone.push(0,0,0)
        if(i&&d>start)s>0?road.quad(k-4,k-3,k,k-1):road.quad(k-1,k,k-3,k-4)
      }
    }
  }
  // Real routes: the survey with its ledges, gullies and blocks (rilievo.js).
  const banks=real?bankPacket(start):null
  if(!banks)for(const s of [-1,1]){
    const offsets=cuts.slice()
    if(s<0)offsets.reverse()
    strip(hill,offsets.map(v=>s*v),start,end,2,(d,l)=>{
      hill.tone.push(drift(d,l)*3.2258,0,0)
      return vergePoint(d,l)
    })
  }
  for(let i=start;i<end;i+=2)fixtures(b,sig,i)
  if(start<5296&&end>3688){
    const stream=new Batch()
    creekMesh(stream,start,end)
    const packet=stream.packet()
    if(packet)data.push({name:'stream',packet:joinCreek(packet,start,end)})
  }
  for(const [batch,name] of [[road,'road'],[hill,'hill'],[b,'hard'],[sig,'sign']]){
    const packet=name==='hill'&&banks?banks:name==='sign'?finishKit(batch):name==='hard'?finishWorks(batch):batch.packet()
    if(name==='road')crownNormals(packet)
    if(name==='hill'&&!banks)joinBanks(packet,start,end)
    if(packet)data.push({name,packet})
  }
  // The rock walls: one closed skin with a material of its own (crosta.js).
  const rock=real?rupe(start):null;if(rock)data.push({name:'rock',packet:rock})
  const frangia=radicame(start);if(frangia)data.push({name:'frangia',packet:frangia})
  return data
}

// Which of its lists of triangles does the ground of a stretch need, seen from this camera? (rilievo.js; the metre grid reaches 74 m to each side)
function daLontano(mesh,steps,intero,{x,y,z}){
  const {index,drawRange}=mesh.geometry,voll=index.array.length
  mesh.onBeforeRender=(r,s,camera)=>{
    if(camera.isOrthographicCamera)return
    const e=camera.matrixWorld.elements,d=(Math.hypot(e[12]-x,e[13]-y,e[14]-z)-85)*apparecchio.scarto*2.1/Math.max(.5,camera.projectionMatrix.elements[5])
    let k=steps.length-1;while(k>=0&&d<steps[k][2])k--
    if(k>=0){index.count=voll;drawRange.start=steps[k][0];drawRange.count=steps[k][1]}
  }
  mesh.onAfterRender=()=>{index.count=intero;drawRange.start=0;drawRange.count=intero}
}
export function corridor(start,materials,data=roadData(start)){
  const g=new T.Group()
  g.name='Strada • '+start+' m'
  for(const {name,packet} of data){
    if(name==='rock'){if(materials.rock)g.add(materials.rock.userData.mesh(packet));continue}
    if(name==='frangia'){if(materials.frangia)g.add(materials.frangia.userData.mesh(packet));continue}
    const geometry=new T.BufferGeometry()
    for(const key of ['position','normal','uv','tone']){
      if(packet[key])geometry.setAttribute(key,new T.BufferAttribute(packet[key],key==='uv'?2:3))
    }
    if(packet.terra)geometry.setAttribute('terra',new T.BufferAttribute(packet.terra,4,true))
    if(name==='hard'){
      geometry.setAttribute('enamel',new T.BufferAttribute(new Uint8Array(4*geometry.attributes.position.count),4,true))
      if(packet.rails){
        g.userData.rails=packet.rails
        g.userData.endNodes=packet.endNodes
      }
      g.userData.works=geometry
      g.userData.worksCount=packet.far
      g.userData.worksFull=packet.index.length
    }
    if(packet.contour){
      const index=new packet.index.constructor(packet.index.length+packet.contour.length)
      index.set(packet.index);index.set(packet.contour,packet.index.length)
      g.userData.contour=packet.contour.length
      geometry.setIndex(new T.BufferAttribute(index,1))
      geometry.setDrawRange(0,packet.index.length)
    }else geometry.setIndex(new T.BufferAttribute(packet.index,1))
    const intero=packet.index.length,afar=lite&&sottile&&packet.steps
    if(afar){
      // The thinner lists for afar go behind the full one. By count and range whoever else uses the mesh (shadows, shores, the lawn) sees the full one alone.
      const index=new packet.index.constructor(intero+packet.sottili.length);index.set(packet.index);index.set(packet.sottili,intero)
      geometry.setIndex(new T.BufferAttribute(index,1));geometry.index.count=intero;geometry.setDrawRange(0,intero)
    }
    geometry.boundingSphere=new T.Sphere(new V().fromArray(packet.center),packet.radius)
    const mesh=new T.Mesh(geometry,materials[name])
    mesh.name=name
    if(name==='road')g.userData.asphalt=packet.position
    if(name==='sign'){
      mesh.userData.far=packet.far
      g.userData.panel=mesh.geometry
      g.userData.farCount=packet.far
    }
    mesh.userData.own=true
    mesh.layers.set(name==='road'?1:name==='stream'?4:0)
    mesh.renderOrder=name==='road'?-3:name==='hill'?8:0
    g.add(mesh)
    if(afar)daLontano(mesh,packet.steps,intero,roadPoint(start+CHUNK/2,0,0))
    if(name==='hill'&&materials.bankDepth){
      // Geometry and transforms are shared. Its single owner is mesh.
      const z=new T.Mesh(geometry,materials.bankDepth)
      z.name='Near bank depth'
      z.layers.set(9);z.renderOrder=-5
      z.visible=false
      g.userData.bankDepth=z
      g.add(z)
    }
  }
  return g
}

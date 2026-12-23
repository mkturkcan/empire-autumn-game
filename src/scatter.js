import {Matrix4,Quaternion,Euler,Vector3 as V} from 'three'
import {signPocket} from './sign-sites.js'
import {cascadeClearing} from './falls-site.js'
import {streamStone} from './creek.js'
import {drift,creekExtent,creekHead,creekWidth,CHUNK,TAU,blend,bridges,towns,tunnels,forests,ranges,stageAt,regionStyle,offRoad,otherRoad,real,farHeight,landCover,alpine,conifer,random,noise,groundPoint,roadPoint,mix,smooth,heading,grade,bank,clamp,PAVE} from './route.js'

import {cuts} from './verge-ground.js'
import {SOLO} from './aghi.js'
import {tetto} from './vedute.js' // views the road keeps open
import {sommerso} from './livello.js' // ground under a brook
import {inWater,cleared,sosta} from './guado.js' // rivers and lakes of the real roads, places where cars stand
import {hangs} from './franco.js' // no boughs in the traffic
import {shared,yields} from './conca.js' // ground that belongs to another stretch of road
import * as Near from './vicinanza.js' // built: first and last chunk of road that is really there; away: metres from the nearest stretch of road
import {mix as flora,kindOf,stageOf} from './miscela.js' // species and October colours of each road
import {Rilievo,FAR,quiet} from './rilievo.js'
import {suolo} from './suolo.js' // the ground as it is drawn (GROUND)
import {sink} from './balze.js'
import {detriti} from './detriti.js'
import {onWall,skin,ledges} from './parete.js' // rock walls beside the road (GROUND)
import {underplant} from './underplant.js'
import {beds} from './bedding.js'
import {railKind} from './rails.js'
const u2=(r,a,b)=>a+(b-a)*r()
import {footholds} from './argine-sites.js'
import {piazza} from './luoghi-dati.js' // also adds the footprints OSM only has as points, before nearBuilding
import './podere.js' // house lots and lawns in the land cover (GRASS)
import {libera} from './lastrico.js' // nothing stands on pavement (GRASS)
export {cuts}
export const STRIDE=20
export const CESPO=60 // and 61, 62: the three forms of a shrub at the wood's edge (cespo.js; nature.js draws them in the light game of a strong Mac, everybody else leaves them out)
// (real roads: the fir card holds four habits, the widest 8.4 m across)
export const crown=[[17.37,19.37],[18.54,19.09],[16.42,22.58],[11.125,22.224],[real?8.6:3.957,16.827]]
const firstTrees=[
  [-4.6,7.32,2,16.4,2.52],[1.68,-7.12,2,18.733,1.947],[6.68,6.68,0,17.3,1.31],
  [17.12,6.47,2,15.79,.813],[22.62,10.45,3,18.729,1.55],[30.7,-8.51,2,12.58,1.932],
  [26.95,6.82,1,16.41,.89],[34.6,8.42,3,16.23,2.76],[42.91,7.11,3,14,.91],
  [45.8,-7.77,2,16.26,2.51],[51.1,6.34,0,15.5,3.47],[56.17,7.99,2,13.11,1.31],
  [60.16,-7.94,0,13.43,2.31],[65.1,7.94,3,16.9,.24],[69.42,-7.33,1,16.87,.75],
  [70,7.45,0,14.4,1.0],[77.4,-7.88,3,17.6,.24],[78.9,6.16,2,15.7,1.08],[89.2,7.65,0,18.3,1.22],
  [92,-6.32,2,16.3,1.2],[98,6.75,1,14,.26],[101.1,10.26,3,13.2,3.31]
]

// Peak October in the Adirondacks and Catskills. Stable site hashes keep
// the rng survey untouched. Evergreens (white pine, spruce, hemlock, fir)
// survive in clumped stands; the Whiteface climb stays conifer-heavy and
// mixed with gold birch.
// Real routes: mapped land cover (route.js landCover, tools/real-cover.mjs).
// Trees thin by the canopy density; lawns, water and paving take no rocks
// or undergrowth. Always false/1 on the fictional road.
// Within 25 m of a mapped footprint (50 m buckets of centre and radius).
export const nearBuilding=(()=>{
  if(!real?.footprints)return ()=>false
  const m=new Map()
  for(const f of real.footprints){let cx=0,cz=0;for(const q of f.p){cx+=q[0];cz+=q[1]}cx/=f.p.length;cz/=f.p.length
    let r=0;for(const q of f.p)r=Math.max(r,Math.hypot(q[0]-cx,q[1]-cz))
    const k=Math.floor(cx/50)*65536+Math.floor(cz/50);if(!m.has(k))m.set(k,[]);m.get(k).push(cx,cz,r+25)}
  return (x,z)=>{const i=Math.floor(x/50),j=Math.floor(z/50)
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=m.get((i+a)*65536+j+b);if(l)for(let k=0;k<l.length;k+=3)if(Math.hypot(x-l[k],z-l[k+1])<l[k+2])return true}
    return false}
})()
// inside or within pad metres of a mapped
// footprint wall (40 m buckets of the polygons).
const nearWall=(()=>{
  if(!real?.footprints)return ()=>false
  const m=new Map()
  for(const f of real.footprints){let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const q of f.p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1])}
    for(let i=Math.floor((x0-8)/40);i<=Math.floor((x1+8)/40);i++)for(let j=Math.floor((z0-8)/40);j<=Math.floor((z1+8)/40);j++){const k=i*65536+j;if(!m.has(k))m.set(k,[]);m.get(k).push(f.p)}}
  return (x,z,pad)=>{const l=m.get(Math.floor(x/40)*65536+Math.floor(z/40));if(!l)return false
    for(const p of l){let inside=false
      for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j]
        if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside
        const ex=b[0]-a[0],ez=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)))
        if(Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t)<pad)return true}
      if(inside)return true}
    return false}
})()
const bare=(x,z)=>{const c=landCover(x,z)&15;return c===1||c===4||c===6}
function siteHash(d,l,k){
  const x=Math.sin(d*12.9898+l*78.233+k*37.719)*43758.5453
  return x-Math.floor(x)
}
// Hemlock and spruce hold the cool, shaded creek ravine.
const ravine=(d,l)=>l>0&&creekExtent(d)>.226?1-smooth(6,26,l-creekWidth(d)):0
export function fallSpecies(d,l,id){
  if(id<3)return id
  const high=smooth(15700,16300,d)*(1-smooth(19700,20300,d))
  const stand=noise(d*.0047+3.1,l*.013+17.3)
  const keep=.19+.36*smooth(.52,.84,stand)+.45*high+.3*ravine(d,l)
  if(siteHash(d,l,1)<keep)return id
  const r=siteHash(d,l,2)
  return high>.5||r<.36?2:r<.72?1:0
}
// 0 = evergreen. Otherwise (brown level 0..7 + .98 hue)/8*.45 so the
// skyline proxy can keep its distant flag as an integer offset.
// Terrain drives the stands: lake shore, creek bottoms and the low side
// of the road are wet (red maple); a steep, sunny cut above the road is
// dry rock (oak); the high climb turns to gold birch and aspen; sugar
// maple orange holds the mid slopes. ground/road are heights in metres.
// Real routes: no fictional landmark envelopes or lake shore by d.
const lakeside=d=>!real&&(d<4000||d>=8000&&d<12000||d>=20000)
// Woods grow in stands: half the trees take species and stage from theirs.
const stand=(d,l,k,own)=>siteHash(d,l,k+30)<.5?siteHash(Math.floor((d+14*Math.sin(l*.09))/58),Math.floor((l+12*Math.sin(d*.05))/36),k+40):own
export function fallCode(d,l,id,ground=null,road=null){
  if(id>=3)return 0
  if(flora){
    const E=ground===null?0:ground+(real?.datum??0),wet=ground===null||road===null?0:Math.max(smooth(3,16,road-ground)*.6,ravine(d,l))
    // (red maple and tulip tree stand first in the hollows)
    let [h,brown]=stageOf(id,stand(d,l,3,siteHash(d,l,3))*(id===1?1-.4*wet:1),siteHash(d,l,4),siteHash(d,l,5))
    if(E>880)h=Math.max(h,.27+.12*siteHash(d,l,4))
    const past=flora.bare[0]+(flora.bare[1]-flora.bare[0])*smooth(700,960,E)
    return ((siteHash(d,l,14)<past?7:Math.min(6,Math.floor(brown*8)))+h*.98)/8*.45
  }
  const r0=siteHash(d,l,3),s=siteHash(d,l,4),t=siteHash(d,l,5)
  let r=r0,h,brown=0
  if(ground!==null&&road!==null&&id<2){
    const rel=ground-road
    const wet=Math.max(smooth(3,16,-rel)*(lakeside(d)&&l<0?1:.6),ravine(d,l))
    const dry=smooth(6,22,rel)*(l<0?1:.7)
    const high=smooth(170,330,road)
    // Remap the class draw: [orange | scarlet | yellow | russet].
    // Mostly gold, orange and brown; scarlet (red maple) is an accent of
    // the wet ground (vegetation.js owns the palette).
    let o=.3-.1*wet-.08*dry-.12*high,c=.09+.22*wet-.06*dry-.05*high
    let y=.3+.3*high,k=.31-.1*wet+.25*dry
    const sum=o+c+y+k
    o/=sum;c/=sum;y/=sum
    r=r0<o?r0*.38/o:r0<o+c?.38+(r0-o)/c*.24:r0<o+c+y?.62+(r0-o-c)/y*.14:.76+(r0-o-c-y)/(1-o-c-y)*.24
  }
  if(id===2){
    // Birch, aspen and beech: gold, a few still lime, a few amber.
    h=r<.7?.29+.12*s:r<.86?.15+.1*s:.42+.12*s
    if(r>.96)brown=.35
  }else if(r<.38){h=.5+.15*s}                    // sugar maple orange
  else if(r<.62){h=.69+.31*s}                    // red maple scarlet to crimson
  else if(r<.76){h=.3+.14*s}                     // yellow
  else{h=.42+.24*s;brown=.5+.45*t}               // oak russet and bronze
  if(id===0&&r<.38&&t<.55){h=.44+.14*s;brown=.3+.35*t}
  // Whole hillsides turn together; a few later stands keep some green.
  const late=noise(d*.0061+7.7,l*.021+2.9)
  h=Math.max(.04,h-.3*smooth(.55,.9,late)*(1-.4*h))
  // Late individuals still green-yellow; level 7 = past peak, bare
  // grey-brown (many more on the cold high slopes of the real routes).
  if(siteHash(d,l,13)<.16)h=.04+.12*s
  const E=ground===null?0:ground+(real?.datum??0)
  // Real subalpine paper birch and mountain ash: no summer-green crowns left
  // in October above ~900 m, gold to amber (or bare, below).
  if(real&&E>880)h=Math.max(h,.27+.12*s)
  const past=.07+(real?(.36*smooth(700,1000,E)):.1*smooth(170,330,road??0))
  return ((siteHash(d,l,14)<past?7:Math.min(6,Math.floor(brown*8)))+h*.98)/8*.45
}

function sampler(){
  const cached=new Map()
  function vertex(d,s,i){
    const key=d*64+s*i+(s<0?-1:0)
    let p=cached.get(key)
    if(!p){
      p=groundPoint(d,cuts[i]*s)
      cached.set(key,p)
    }
    return p
  }
  // ledges, gullies and hummocks of the drawn bank
  const rise=real?new Rilievo(vertex):null,_o={},_c={cut:0}
  return function plant(d,l,h=0){
    const s=l>0?1:-1,a=Math.abs(l),d0=Math.floor(d*.5)*2
    let i=0
    while(cuts[i+1]<a&&i<cuts.length-2)i++
    const f=s===1?i:i+1,k=f+s,v=(a-cuts[f])/(cuts[k]-cuts[f]),w=(d-d0)*.5
    const B=vertex(d0,s,k),D=vertex(d0+2,s,f)
    const p=new V()
    if(v+w<1){
      p.copy(vertex(d0,s,f)).multiplyScalar(1-v-w).addScaledVector(B,v).addScaledVector(D,w)
    }else{
      p.copy(vertex(d0+2,s,k)).multiplyScalar(v+w-1).addScaledVector(B,1-w).addScaledVector(D,1-v)
    }
    // (the hill steps back behind a rock wall, rilievo.js: whatever stood on the
    // old slope there hung in the air in front of the rock)
    if(rise&&a<FAR){const h=rise.at(d,l,p.x,p.y,p.z,_o),back=skin(d,l,_c);p.y+=h*(1-_c.cut)+back;p.wall=onWall(d,l)||(_c.cut>.3&&back<-.25?1:0)}
    p.base=p.y;p.at=d;p.off=l
    p.y+=h
    return p
  }
}

// A place in the woods, l metres square to the road. The rows of the ground do that up to 32 m and run along world x from there on (route.js, sidePoint): where a road heads
// east or west, all that was sown out to 150 m by those rows lay within the first 40, and the slope behind it stood open. plain: with the height of the survey, which is
// enough to choose by; without it with that of the drawn ground.
const SQUARE=32
function place(row,plain){
  if(!real)return row
  return (d,l,h=0)=>{
    if(Math.abs(l)<=SQUARE)return row(d,l,h)
    const p=roadPoint(d,l,0,new V());p.y=p.base=plain?farHeight(p.x,p.z):suolo(p.x,p.z);p.at=d;p.off=l;p.wall=0;p.y+=h
    return p
  }
}
// Every place belongs to the stretch of road it is nearest to, and inside a bend, where the lines square to the road draw together, no more than twice as many are sown.
const _g=new V(),_h=new V()
function theirs(p,d,l){
  if(Near.away(p.x,p.z)<Math.abs(l)-6)return true
  const a=roadPoint(d-2,l,0,_g),b=roadPoint(d+2,l,0,_h),k=((b.x-a.x)*Math.sin(heading(d))-(b.z-a.z)*Math.cos(heading(d)))/2
  return k<1&&siteHash(d,l,67)>=k
}

// How steep the drawn ground is round a stem (rise over run), and its lowest point there
let basso=0
const TREAD=[[0,1],[0,-1],[1.2,0],[-1.2,0],[0,2],[0,-2]],pendenza=(x,z)=>{const q=.6,a=suolo(x-q,z),b=suolo(x+q,z),c=suolo(x,z-q),e=suolo(x,z+q);basso=Math.min(a,b,c,e);return Math.hypot(b-a,e-c)/(2*q)}

export function scatter(index){
  const start=index*CHUNK,end=start+CHUNK
  const rng=random(index*359+7878),u=(a,b)=>a+(b-a)*rng()
  const records=new Float32Array((real?.treeline?12000:real?10000:4600)*STRIDE)
  let n=0,heap=false
  const sector=regionStyle(start)
  const row=sampler(),ground=place(row),chart=place(row,true),treeSites=[]
  const mat=new Matrix4(),q=new Quaternion(),e=new Euler(),dims=new V()
  function put(id,p,x,y,z,rot,bri=1,tint=1,tilt=0,roll=0,attr=0){
    if(n>=records.length)throw Error('Too many habitat instances')
    // tree() checks its own site first: it patches the record after put().
    if(id!==17&&id>4&&!offRoad(p.x,p.z,Math.min(3,Math.max(x,z)*.5)+.8))return
    // Mapped bare rock drops plants and loose stones, but not the riprap
    // heaped at the foot of a cut (that is where the cover says rock).
    if(real&&id>=5&&id!==17&&id!==16&&!heap&&bare(p.x,p.z))return
    if(p.wall&&id>4&&id!==17)return
    q.setFromEuler(e.set(tilt,rot,roll,'YXZ'))
    mat.compose(p,q,dims.set(x,y,z))
    mat.toArray(records,n)
    // (onto the very triangles that are drawn: between its columns the mesh is
    // flat, on a ledge a foot off the height that chose the place)
    if(real&&p.base!==undefined)records[n+13]+=suolo(p.x,p.z)-p.base
    records[n+3]=attr
    records[n+16]=bri*tint
    records[n+17]=bri*(1.025-tint*.025)
    records[n+18]=bri*(1.18-.18*tint)
    records[n+19]=id
    n+=STRIDE
  }
  // Loose stones carry their seat for the scanned boulders (masso.js):
  // ground height at the site in row 11, the soil normal's x+4 and z in
  // rows 3 and 7 (both unused by rock records otherwise).
  const _e=new V(),_f=new V()
  function seat(before,d,l){
    if(n===before)return
    // (real roads: height and fall of the very triangles that are drawn there. The height that
    // chose the place lies up to a metre above them on a step or a ledge, and stones hung in
    // the air by that much. On a face steeper than 52 degrees nothing stays lying.)
    if(real){
      const x=records[before+12],z=records[before+14],k=.4,gx=(suolo(x+k,z)-suolo(x-k,z))/(2*k),gz=(suolo(x,z+k)-suolo(x,z-k))/(2*k),m=1/Math.hypot(gx,1,gz)
      if(m<.616){n=before;return}
      records[before+3]=4-gx*m;records[before+7]=-gz*m;records[before+11]=suolo(x,z);return
    }
    const c=ground(d,l),a=ground(d+.9,l),b=ground(d,l+.9)
    _e.subVectors(a,c);_f.subVectors(b,c)
    const nrm=_e.cross(_f).normalize()
    if(nrm.y<0)nrm.negate()
    records[before+3]=nrm.x+4;records[before+7]=nrm.z;records[before+11]=c.y
  }
  // Protect the survey envelopes of the final promenade and the high lift.
  const plaza=(d,l)=>real?piazza(d,l):l<0?d>=23882&&d<24132:d>=23947&&d<24018&&l<14
  // One candidate, up to two trees: one l metres square to the road, and one where the rows of the ground put it, if that is much nearer. Beside a road that heads east or west
  // those rows lie along it (place, above), and the trees on them close the wood behind the verge.
  function tree(d,l,id,h,a,far=false,vil=false,young=false){
    if(!real||Math.abs(l)<=SQUARE)return stem(null,d,l,id,h,a,far,vil,young)
    const q=row(d,l),r=Near.away(q.x,q.z)
    if(r<45&&r<.8*Math.abs(l))stem(q,d,l,id,h,a,false,vil,young)
    const p=chart(d,l)
    if(!theirs(p,d,l))stem(p,d,l,id,h,a,far,vil,young,true)
  }
  function stem(p,d,l,id,h,a,far,vil,young,out=false){
    if(!vil&&Math.abs(l)<24&&ranges(d,towns,7))return
    // no hillside is drawn beside a stretch of road that is not built
    if(real&&Near.built){const c=Math.floor(d/CHUNK);if(c<Near.built[0]||c>Near.built[1])return}
    // The survey keeps its original rng draws (one per maple); the autumn
    // species mix and palette are hashed from the site instead.
    const source=id
    id=fallSpecies(d,l,id)
    // Real roads: whatever the lens can come close to is a tree, not a card.
    if(real)far=out&&Math.abs(l)>62 // (in the villages it was 40: on a lawn nothing hides the plain pole of a card)
    const soil=out?ground:row
    p??=row(d,l);p.y+=far?-.688:-.471
    // nothing roots in a rock face, and the ditch at its foot is kept clear
    if(p.wall||real&&Math.abs(l)<41&&onWall(d,l+3*Math.sign(l)))return
    // West of the road the forest stops at 31 m where the land falls away to
    // the water, but an uphill slope stays wooded right over its crest.
    if(!offRoad(p.x,p.z,3.5))return
    // A card-only tree far from its own station can stand by another leg
    // of the road (switchbacks, the Whiteface loops): those get a 3D tree.
    if(far&&real&&!offRoad(p.x,p.z,12))far=false
    const E=p.y+(real?.datum??0),alp=real?alpine(p.y):0,sub=real?.treeline?smooth(real.treeline-220,real.treeline-110,E):0
    // Krummholz mats grow in the mapped alpine cells between the slabs.
    let cover=real?landCover(p.x,p.z):0xf0
    // NLCD "developed" and lawn cells paint a ~30 m strip along every road;
    // through the woods that strip is the forest edge: take the canopy of
    // the land behind it.
    if(real&&Math.abs(l)<48&&[1,2,6].includes(cover&15)){const q=chart(d,l+Math.sign(l)*32),c2=landCover(q.x,q.z);if((c2&15)===0||(c2&15)===7)cover=c2&0xf0|((c2&15)===7?7:0)}
    // Whiteface: the mapped grass and "developed" patches high on the
    // mountain are fir in every photograph (not the summit lot, above).
    if(real?.treeline&&E>900&&E<real.treeline-20&&[0,1,2,6,7].includes(cover&15))cover=Math.max(cover>>4,12)<<4
    // The mapped alpine cells reach well down the Whiteface road, where the
    // real slopes are closed, stunted fir: stems thin out only over the top
    // ~130 m (the rock keeps the ground band; this is the trees').
    const top=real?.treeline?clamp((E-real.treeline+60)/130,0,1):0
    if(!vil&&real&&siteHash(d,l,9)*15>=Math.max(cover>>4,(cover&15)===7?13*(1-top):0))return
    // Measured species mix (NLCD forest type, route.js conifer): conifer
    // ids 3-4, hardwoods 0-2.
    let cf=real?conifer(p.x,p.z):-1
    // (the first row stays mixed: maples and birches frame the road)
    if(cf>=0&&flora?.evergreen&&Math.abs(l)>22)cf=Math.min(.95,cf*flora.evergreen[0]+flora.evergreen[1])
    if(cf>=0){const want=siteHash(d,l,13)<cf;if(want!==(id>=3))id=want?3+(siteHash(d,l,14)<.5?0:1):Math.floor(siteHash(d,l,15)*3)}
    if(flora&&!vil&&id<3)id=kindOf(stand(d,l,15,siteHash(d,l,15)))
    // Eastern hemlock stays below ~850 m; above it the conifer is balsam fir.
    if(real&&id===3&&E>850)id=4
    // On a green, in a garden, alone in a meadow: a Norway spruce that was planted there and never
    // had a neighbour, broad and green to the ground (aghi.js SOLO). The hemlock of the wood stood
    // there as a pole with a brush at the top.
    const solo=real&&!young&&id>=3&&E<700&&(vil||id===4&&(cover>>4)<5)
    if(solo)id=4
    // Subalpine: the hardwoods in the fir are mountain paper birch.
    if(real&&id<3&&E>880)id=2
    // Krummholz: toward the treeline only stunted balsam fir (route.js alpine).
    // The fir-spruce forest shortens to 4-10 m by the band (vegetation.js
    // flags crowns under 40% height), then waist-high mats thin out to
    // bare rock at the mapped treeline.
    if(sub>0){if(siteHash(d,l,12)<top*top*.97)return;if(siteHash(d,l,17)<.5+.5*sub)id=id===2&&top<.1&&siteHash(d,l,18)>.75*sub?2:4;const f=(1-.55*sub)*Math.max(.11,1-1.3*Math.pow(Math.max(top,.6*alp),1.5));h=young?Math.min(h,Math.max(1.1,8*f)):h*f}
    // The last birches stand at 1,120 to 1,200 m; above them only fir.
    if(real&&id===2&&E>1120+80*siteHash(d,l,46))id=4
    if(p.y<.28||!real&&l< -31&&p.y<roadPoint(d).y+3.5||Math.abs(l)<10.4&&ranges(d,tunnels,14))return
    if(inWater(p.x,p.z,.9)||cleared(p.x,p.z)||shared&&yields(p.x,p.z,d,Math.abs(l))>.1)return
    if(out){const y=suolo(p.x,p.z);p.y+=y-p.base;p.base=y}
    // (above a cliff the crowns stay under the view over the wall, vedute.js)
    if(real)h=Math.min(h,Math.max(2.6,tetto(d,l)-p.y))
    const scale=h/[17.37,17.39,20.26,20.5,14.92][id]
    // Balsam fir is a spire. The spruces of the valleys and gardens are half
    // again as wide, and no two alike: poles with plates stood on every lawn.
    const spruce=real&&id===4?(solo?1.02+.3*siteHash(d,l,24):1.06+.36*siteHash(d,l,24))*(1-smooth(620,860,E))+smooth(620,860,E):
      // (a young hemlock is as wide as half its height and more)
      real&&id===3?1+.45*(1-smooth(.2,.5,scale)):1
    let girth=scale*u(.886,1.136)*spruce
    const b=u(.758,1.081)*(real&&id>=3?.8:1)
    const autumn=source===1&&rng()<.24
    // The distributions use one draw each so all planted sites stay fixed.
    // Broadleaf colour now comes from the palette code; keep only a neutral
    // value spread here so bark and twigs are never tinted.
    const drawn=autumn?u(1.169,1.356):u(.911,1.116)
    const hue=id>=3?drawn:1+.04*(drawn-1)
    // Fir waves: standing dead silver snags in the subalpine fir (level 7,
    // bare: vegetation.js drops the needles and keeps the stem and limbs).
    const snag=!young&&id>=3&&real?.treeline&&siteHash(d,l,19)<.16*smooth(real.treeline-450,real.treeline-200,E)*(1-alp)
    // young fir: an evergreen code just below zero (vegetation.js: no krummholz flag)
    // Every wood has its dead: grey poles without needles, and trunks broken
    // off at a few metres (vegetation.js stub, a code just above the bare ones). Those stand
    // deep in the wood: on a lawn 20 m from the road one read as a sawn black board.
    const dead=real&&!vil&&!young&&Math.abs(l)>9.5&&siteHash(d,l,44)<.024,stub=dead&&Math.abs(l)>42&&siteHash(d,l,45)<.6
    const code=stub?.4493:snag||dead&&id>=3?.4213:young&&id>=3?-.0003:solo&&!snag?SOLO:fallCode(d,l,id,p.y,roadPoint(d).y)
    const phase=u(-3.7,3.7)
    // Gaps in the west canopy let shafts of sunlight cross the road.
    const clearance=Math.sin(d*.063+.019*l)+.418*Math.sin(.124*d-.098*l)
    if(!real&&d>142&&l<0&&l>-14&&clearance>.714-.127*(far?1:0)&&blend(d,forests,76)>.083)return
    // Composition: glades every few hundred metres on each side open the
    // wall of trunks; the deepest ones become glimpses through to the hills.
    // A few specimen trees stand alone in them.
    const glade=Math.sin(d*.0131+(l>0?1.7:4.1))+.6*Math.sin(d*.0347+(l>0?.9:2.6))
    const lone=((Math.sin(d*12.9898+l*78.233)*43758.5453)%1+1)%1<.07
    if(!vil&&!real&&glade>1.02&&Math.abs(l)>6.5&&!lone&&(Math.abs(l)<34||glade>1.3&&Math.abs(l)<70))return
    if(plaza(d,l)||cascadeClearing(d,l,3.8)||!far&&signPocket(d,l,1.33*girth,(real&&id>2?id>3?2.9:3.4:.88)*girth)>.01)return // (firs reach down to the height of a sign)
    if(l>0&&creekExtent(d)>.226&&l<creekWidth(d)+.21)return
    if(real&&sommerso(p.x,p.z))return // (after every draw: no other tree moves)
    // The slipway and the sight line to the moored boats at Porto.
    if(!real&&d>=8660&&d<8886&&l<0)return
    // Keep tree trunks off the observatory terrace and the view from the bend.
    if(!real&&(d>=18210&&d<18254&&l<0||d>=18166&&d<18211&&l>0&&l<13))return
    if(!real&&d>17060&&d<17220&&l<0)return
    if(!real&&d>17175&&d<17485&&Math.abs((p.x-92.258)*.961262+(p.z+16393.312)*.275637)<(d>17420?16:11))return
    // A trunk resting on a steep face can expose a whole root fan.
    // Test the footprint against the very same two triangles as the bank.
    if(!far&&!out){
      const r=(id===2?.729:id===0||id===1?.977:.393)*girth
      const floor=Math.min(row(d,l-r).y,row(d,l+r).y,row(d-r,l).y,row(d+r,l).y)
      p.y=Math.max(p.y-1.6,Math.min(p.y,floor+.008))
    }
    // The ground as it is DRAWN decides (suolo.js). A tree in the face of a step moves
    // onto its tread, up to two metres; where all is steeper than 54 degrees none
    // stands. On a bank the foot goes half a metre under the lowest soil round the
    // stem: birches stood there like stakes. And no low bough grows through a car on a
    // lay-by. (Every draw of rng() is behind us.)
    if(real){
      if(sink(p.x,p.z)>1)return // the big rock faces plant their own ledges (balze.js, CLIFFS)
      if(!far){
        let g=pendenza(p.x,p.z)
        if(g>1)for(const [dd,dl] of TREAD){
          const D=d+dd,L=l+dl,k=soil(D,L);if(k.wall||Math.abs(L)<41&&onWall(D,L+3*Math.sign(L))||pendenza(k.x,k.z)>.9||!offRoad(k.x,k.z,3.5)||inWater(k.x,k.z,.9))continue
          p.set(k.x,k.base+p.y-p.base,k.z);p.base=k.base;p.at=D;p.off=L;g=pendenza(p.x,p.z);break
        }
        if(g>1.4)return
        const fall=suolo(p.x,p.z)-basso;if(fall>.04)p.y=Math.min(p.y,p.base-fall-.5)
      }
      if(id>=3){const R=.56*crown[id][0]*girth+.3;if(sosta(p.x,p.z,R)){if(spruce<=1.1||sosta(p.x,p.z,R/spruce))return;girth/=spruce}}
    }
    // The card that takes over from the mesh farther off (tools/chiome.mjs) knows
    // four sides of a hardwood, two of a hemlock or pine and one of each fir. Turn
    // the stem so that the driver sees just such a side where that happens (25 to
    // 150 m ahead): the crown keeps its outline. Firs may stand a little askew.
    const view=roadPoint(d-(real?80:60),1.3),viewYaw=Math.atan2(view.x-p.x,view.z-p.z)
    const sideOf=yaw=>(Math.round((viewYaw-yaw)*4/TAU)+32)%4
    if(real&&!far)a=viewYaw-sideOf(a)%(id<3?4:1)*TAU/4+(id>3?.28*(siteHash(d,l,27)-.5):0)
    const [w,H]=crown[id]
    let leanX=0,leanZ=0
    if(!far){
      // Canopy tunnel: in dense hardwood the first row leans out over the
      // road, reaching for the light, so the crowns meet overhead. A pure
      // site hash keeps the survey draws fixed; the lean stays small enough
      // that the crown base clears the driving line.
      let tilt=0,roll=0
      const wood=blend(d,forests,65)
      if(id<3&&Math.abs(l)<15&&wood>.35){
        const c=roadPoint(d)
        let dx=c.x-p.x,dz=c.z-p.z
        const m=Math.hypot(dx,dz)||1
        dx/=m;dz/=m
        const lean=(.07+.07*siteHash(d,l,6))*smooth(.35,.8,wood)*(1-smooth(11,15,Math.abs(l)))
        tilt=lean*(dx*Math.sin(a)+dz*Math.cos(a))
        roll=lean*(dz*Math.sin(a)-dx*Math.cos(a))
        leanX=lean*dx;leanZ=lean*dz
      }
      if(real){
        // No two stems stand alike: most lean a degree or two, a few hang.
        const q=siteHash(d,l,21),az=siteHash(d,l,22)*TAU,m=q>.94?.09+.16*siteHash(d,l,23):.055*q*q
        let dx=Math.cos(az)*m,dz=Math.sin(az)*m
        // dead ones go further, but never toward the road
        if(dead){const c=roadPoint(d),k=(stub?1:1.6)*(dx*(c.x-p.x)+dz*(c.z-p.z)>0?-1:1);dx*=k;dz*=k}
        tilt+=dx*Math.sin(a)+dz*Math.cos(a);roll+=dz*Math.sin(a)-dx*Math.cos(a)
        leanX+=dx;leanZ+=dz
        // (both together stay below 6 degrees, a dead one below 12; the stem curves
        // back up over some metres, vegetation.js raddrizza)
        const most=dead?.21:.1,lean=Math.hypot(leanX,leanZ);if(lean>most){const k=most/lean;leanX*=k;leanZ*=k;tilt*=k;roll*=k}
      }
      // A crown that would hang into the traffic is not planted (franco.js).
      // Ask the nearest road, not the tree's own station: in a hairpin that is
      // often the other leg.
      if(real){
        const o=otherRoad(p.x,p.z,-1e9,0)
        if(o.dist<17){
          const c=roadPoint(o.d),over=()=>hangs(id,o.dist-PAVE,o.y-p.y,girth,scale,(leanX*(c.x-p.x)+leanZ*(c.z-p.z))/(o.dist+.01))
          // where a wide spruce has no room, a slim one stands
          if(over()){if(spruce<=1)return;girth/=spruce;if(over())return}
        }
      }
      put(id,p,girth,scale,girth,a,b,hue,tilt,roll,phase)
      records[n-STRIDE+11]=code
      treeSites.push(d,l,girth)
      // Paper birch often stands in twos and threes, grown from one old stump.
      if(real&&id===2&&!young){
        const m=siteHash(d,l,31),o=otherRoad(p.x,p.z,-1e9,0),c=roadPoint(o.d)
        for(let k=0,all=m<.11?2:m<.36?1:0;k<all;k++){
          const az=(siteHash(d,l,32)+k*.44+.1*siteHash(d,l,33+k))*TAU,r=.4+.3*siteHash(d,l,35+k),f=.7+.22*siteHash(d,l,37+k),t=.05+.08*siteHash(d,l,39+k)
          const dx=leanX+Math.cos(az)*t,dz=leanZ+Math.sin(az)*t,yaw=a+TAU/4*(k+1),s=p.clone();s.x+=Math.cos(az)*r;s.z+=Math.sin(az)*r
          // (from the same stump, but in its own ground: on a bank the twin hung over the soil by up to a metre)
          pendenza(s.x,s.z);s.y+=suolo(p.x,p.z)-p.base;if(basso<s.y-1.2)continue;s.y=Math.min(s.y,basso-.05)
          if(o.dist<17&&hangs(id,o.dist-r-PAVE,o.y-p.y,girth*f,scale*f,Math.max(0,(dx*(c.x-p.x)+dz*(c.z-p.z))/(o.dist+.01))))continue
          put(id,s,girth*f,scale*f,girth*f,yaw,b,hue,dx*Math.sin(yaw)+dz*Math.cos(yaw),dz*Math.sin(yaw)-dx*Math.cos(yaw),phase+k)
          records[n-STRIDE+11]=code
          // Its own card, or the second and third stem fade to nothing where the first one becomes a card.
          put(17,s,girth*f*w,scale*f*H,scale*f,0,b*.941,hue,0,0,phase+k)
          records[n-STRIDE+4]=dx*scale*f*H;records[n-STRIDE+6]=dz*scale*f*H
          records[n-STRIDE+7]=sideOf(yaw)+4*id;records[n-STRIDE+11]=code;records[n-STRIDE+15]=d
        }
      }
    }
    const tile=sideOf(a)+4*id
    put(17,p,girth*w,scale*H,scale,0,b*.941,hue,0,0,phase)
    records[n-STRIDE+7]=tile
    records[n-STRIDE+11]=(far?1:0)+code
    // The far crown card shears with its tree's lean (vegetation.js).
    records[n-STRIDE+4]=leanX*scale*H
    records[n-STRIDE+6]=leanZ*scale*H
    // The affine last row is available to the tree shader. Store the
    // exact station to keep long bends from shortening the incoming fade.
    records[n-STRIDE+15]=d
  }
  function outcrop(d,s,id,w,h,depth,yaw,offset,tilt,roll,b,g){
    // Align each angular boulder to the road, checking its scaled and
    // tilted box against the curb. Keep the low vertices below grade.
    const a=heading(d)
    // |cos|: erratics take any yaw, and a reversed block is just as wide.
    const footprint=(w*1.14*Math.abs(Math.cos(yaw))+depth*1.073*Math.abs(Math.sin(yaw))+
      1.26*h*Math.abs(Math.sin(roll)*Math.cos(yaw))+1.21*h*Math.abs(Math.sin(tilt)*Math.sin(yaw)))
    let l=s*(offset+footprint)+(s>0&&id<9?creekExtent(d)*(creekWidth(d)-4.993):0)
    if(h>.25)l+=s*signPocket(d,l,1.24*depth+.6*w,footprint*.937)
    if(cascadeClearing(d,l,Math.min(5.5,depth)))return
    if(plaza(d,l)||!real&&s>0&&d>17269&&d<17286&&id<9)return
    if(!real&&s<0&&d>17060&&d<17220&&h>1.14)return
    const base=ground(d,l,-h*(s>0?.48:.411))
    const lower=ground(d,s*Math.max(4.619,Math.abs(l)-footprint*.679))
    if(base.y-lower.y>h*.823)base.y=lower.y+h*.716
    if(base.y+h<0)return
    // Real routes: no boulders or talus on yards, by a mapped building or
    // on village lawn and paved land (src/real-buildings.js villages).
    if(real&&(nearBuilding(base.x,base.z)||ranges(d,towns,30)&&[1,6].includes(landCover(base.x,base.z)&15)))return
    // The whole block, not just its centre, stays off the pavement of this
    // and any other road (a bend or junction can approach from the side).
    if(!offRoad(base.x,base.z,footprint*.92+.3)||inWater(base.x,base.z))return
    const before=n
    put(id,base,w,h,depth,-a+yaw,b,g,tilt,roll)
    seat(before,d,l)
    // Talus: a spill of fallen stones at the foot of a bedrock cut, on its
    // road side. Site hashes only; the survey draws stay fixed.
    if(n>before&&id<9&&h>2.2&&n<records.length-STRIDE*900){
      const count=2+Math.floor(siteHash(d,l,31)*5)
      for(let k=0;k<count;k++){
        const r=.18+.42*siteHash(d,l,40+k)**1.6
        const dl=Math.abs(l)-footprint*(.55+.35*siteHash(d,l,50+k))-r*1.2*siteHash(d,l,60+k)
        if(dl<4.4)continue
        const dd=d+(siteHash(d,l,70+k)-.5)*w*2.4,ll=s*dl
        const q=ground(dd,ll,-r*.25),at=n
        put(9+(siteHash(d,l,80+k)>.5?1:0),q,r*(.8+.4*siteHash(d,l,90+k)),r*.55,r,siteHash(d,l,100+k)*TAU,b*.95,g,0,0)
        seat(at,dd,ll)
      }
    }
  }
  for(const s of [-1,1]){
    for(let d=start+rng()*2.5;d<end;d+=u(1.52,3.72)){
      if(ranges(d,bridges,27)||ranges(d,tunnels,12)||ranges(d,towns,5))continue
      const wood=blend(d,forests,65),village=blend(d,towns,9)
      const near=s===1
      const rocks=near?.92:.4+wood*.48
      const open=d>-18&&d<105
      const bare=sector===4&&d<18200
      if(rng()<rocks&&village<.1){
        const w=u(.556,1.989)*(near?1:.687)
        const height=(near?u(.813,2.833)+w*.614:u(.541,1.791))*(1.-wood*.428)
        outcrop(d,s,5+Math.floor(rng()*4),w,height,u(1.49,3.39),u(-.326,.31),u(4.73,5.435),u(-.21,.26),u(-.26,.131),u(.731,1.181),u(.933,1.094))
      }
      if(near&&village<.25&&rng()<.87-wood*.266){
        const w=u(2.237,4.611),hh=u(2.61,6.859)
        outcrop(d,s,5+Math.floor(rng()*4),w,hh,u(2.83,6.12),u(-.48,.346),u(5.376,7.167),u(-.36,.346),u(-.29,.061),u(.728,1.17),u(.913,1.061))
      }
      if(!open&&!ranges(d,tunnels,8)&&rng()<(near?.336+wood*.332:.091+wood*.446)*(1-village*.878)){
        let id=rng()<.19+wood*.046?3:Math.floor(u(0,3))
        // Lakeshore sectors: spruce/fir instead of Italian cypress (same draw).
        if(sector===2||sector===5)id=rng()<.5?3:id
        if(bare)id=3
        const l=s*u(6.221,9.21)
        tree(d,l,id,u(13.71,21.42)*(bare?.69:1),u(0,TAU))
      }
      if(!open&&rng()<(.304+wood*.27)*(1.-village*.88)){
        const id=rng()<.578||bare?3:Math.floor(rng()*3)
        tree(d,s*u(10.49,17.3),id,u(12.71,22.04),u(0,TAU))
      }
      if(village<.21){
        for(let i=0;i<5;i++){
          const b=u(.267,1.25)
          outcrop(d+u(-.927,.87),s,9+Math.floor(rng()*2),b*u(.36,.879),b*u(.228,.589),b*.661,u(-.895,.75),u(4.627,5.56),u(-.28,.246),u(-.275,.319),u(.66,1.173),1)
        }
      }
    }
    // Glacial erratics: a few house-sized boulders dropped in the woods,
    // and dry-stone farm walls along the open meadow stretches. Site
    // hashes only (no rng draws), with headroom kept in the record budget.
    for(let k=Math.ceil(start/40)*40;k<end;k+=40){
      if(n>records.length-STRIDE*120)break
      if(ranges(k,bridges,30)||ranges(k,tunnels,20)||ranges(k,towns,12))continue
      const wood=blend(k,forests,65)
      if(siteHash(k,s,11)<.3*wood){
        const d=k+40*siteHash(k,s,12),w=2.6+2.4*siteHash(k,s,13)
        outcrop(d,s,5+Math.floor(siteHash(k,s,14)*4),w,w*(.62+.25*siteHash(k,s,15)),w*(.8+.4*siteHash(k,s,16)),
          6.2*siteHash(k,s,17),7.5+9*siteHash(k,s,18),.1*(siteHash(k,s,19)-.5),.1*(siteHash(k,s,20)-.5),.8+.25*siteHash(k,s,21),1)
      }
      if(wood<.2&&blend(k,towns,40)<.1&&!(s>0&&creekExtent(k)>.05)&&siteHash(k,s,22)<.45){
        const from=k+8*siteHash(k,s,23),to=from+18+22*siteHash(k,s,24),off=8.6+2.5*siteHash(k,s,25)
        for(let d=from;d<to&&d<end;d+=.82){
          const r=siteHash(d,s,26),q=siteHash(d,s,27)
          outcrop(d,s,9+Math.floor(r*2),.62+.3*q,.5+.32*r,.55+.3*siteHash(d,s,28),.5*(q-.5),off+.12*(r-.5),.25*(r-.5),.25*(q-.5),.72+.3*q,.95)
        }
      }
    }
    // A dense belt of lower-cost crowns beyond the immediate shoulder.
    for(let j=0;j<175;j++){
      const d=u(start,end)
      if(ranges(d,bridges,22)&&s<0)continue
      const l=s*(17+Math.pow(rng(),1.42)*104)
      if(s<0&&d>-30&&d<137)continue
      if(s<0&&l<-30&&blend(d,forests,12)<.5&&rng()>.52)continue
      const n=noise(d*.015,l*.032)
      const id=n>.156?Math.floor(u(0,3)):3
      if(sector===4&&rng()<.43)continue
      // Within sight of the road these are full trees, not crown cards.
      tree(d,l,id,u(13.1,23.36),u(.31,5.286),Math.abs(l)>26)
    }
    const density=sector===4?391:548
    for(let j=0;j<density;j++){
      const d=u(start,end)
      if(ranges(d,tunnels,6)||ranges(d,bridges,27)||ranges(d,towns,5))continue
      const layer=rng(),wood=blend(d,forests,54)
      const l=s*(4.626+u(.01,.365)+Math.pow(layer,2.2)*6.228)
      let id=rng()<.176+wood*.298?11:rng()<.67?12:15
      if(layer>.36&&rng()<.569)id=14
      if(layer<.486&&noise(d*.55,s*7)>.147&&rng()>.387+wood*.376)id=13
      const h=id===14?u(.783,1.927):id===12?u(.201,.614):id===13?u(.438,.853):u(.329,.893)
      const p=ground(d,l,-h*(id===11?.051:.129))
      const w=h*u(1.01,1.44)
      if(s>0&&creekExtent(d)>.25&&l>5.7&&l<creekWidth(d)-.32)continue
      if(plaza(d,l)||id===14&&Math.abs(d-12)<1.9&&s>0)continue
      const before=n
      put(id,p,w,h,w,u(0,TAU),u(.696,1.131),u(.91,1.141),u(-.216,.201),u(-.21,.21))
      if(id===13||id===14){
        // Rock faces carry only the odd plant, rooted on a ledge or in a
        // crack: smaller and darker, otherwise a grass tuft in the ledge.
        const lo=ground(d,l-s*.8),hi=ground(d,l+s*.8)
        const rock=Math.min(1,Math.max(0,(Math.abs(hi.y-lo.y)/1.6-.55)/.45))
        if(rock>0){
          const hh=Math.abs(Math.sin(d*12.9898+l*78.233)*43758.5453)%1
          if(hh<.85*rock){
            n=before
            if(hh<.35*rock)put(23,p,.3+.2*hh,.18+.25*hh,.3+.2*hh,hh*97%TAU,.62,.86,0,0,hh<.1?.96:0)
          }else{
            for(const dim of [0,1,2,4,5,6,8,9,10])records[before+dim]*=.6
            for(const c of [16,17,18])records[before+c]*=.72
          }
        }
      }
      if(h>.55&&signPocket(d,l,w*.63,w*.53)>.02){
        // Keep low flowers in the verge wherever the flower heads stay
        // below the sign face. Shrink taller plants instead of clearing a
        // wide bare triangle all the way down to the asphalt.
        const level=p.y-roadPoint(d,l).y
        const safe=Math.min(.751,1.016-level)
        if(safe<.267||id===14&&safe<.52)n=before
        else if(safe<h){
          const k=safe/h
          const j=before
          for(const dim of [0,1,2,4,5,6,8,9,10])records[j+dim]*=k
          records[j+13]+=(h-safe)*(id===11?.051:.129)
        }
      }
    }
    for(let j=0;j<49;j++){
      const d=u(start,end)
      if(ranges(d,tunnels,2)||ranges(d,bridges,7))continue
      const l=s*u(3.859,4.265),p=roadPoint(d,l,-.00117*l*l+.009)
      if(plaza(d,l))continue
      put(16,p,u(.49,1.01),1,u(.739,1.83),-heading(d),u(.76,1.136),1,grade(d),bank(d)-.00234*l)
    }
  }
  if(start<5296&&end>3688){
    for(let i=start/2;i<end/2;i++){
      const {d,l,r,j,yaw,height,gloss}=streamStone(i)
      const ext=creekExtent(d)
      if(ext<.22)continue
      const p=roadPoint(d,l)
      p.y=creekHead(d)-.087-(1.-ext)*1.48
      put(j,p,r*.859,r*height,r*1.14,-heading(d)+yaw,gloss,.953,yaw*.386,.127)
    }
  }
  for(const [d,l,id,h,a] of firstTrees)if(d>=start&&d<end)tree(d,l,id,h,a)
  // A separate seed keeps the larger tree and rock survey invariant.
  const blades=random(index*557+1687)
  for(const s of [-1,1]){
    for(let i=0;i<205;i++){
      const d=start+CHUNK*(i+blades())/205
      if(ranges(d,bridges,24)||ranges(d,tunnels,5)||ranges(d,towns,6))continue
      const a=4.811+.163*blades()+blades()**2*1.684
      const l=s*a,wood=blend(d,forests,54)
      if(plaza(d,l)||s>0&&creekExtent(d)>.14&&a>5.647||drift(d,l)>.087)continue
      const bunch=noise(d*.297,s*28.76+a*.956)
      if(blades()>.755+bunch*.258-wood*.276)continue
      const width=.43+blades()*.516,height=(.126+blades()*.259)*(.91+.16*bunch)
      const plant=ground(d,l,-.018-height*.071)
      const flowers=noise(d*.18,l*.47)>.126&&wood<.326?blades():0
      put(23,plant,width,height,width,blades()*TAU,.684+.446*blades(),.869+.335*blades(),0,0,flowers)
    }
  }
  // October tufts: cured grass and seed heads along the pavement edge and
  // round the rail posts, with leaves drifted against each post.
  const tufts=random(index*911+73)
  for(const s of [-1,1]){
    for(let d=Math.ceil(start/4)*4;d<end;d+=4){
      if(n>records.length-STRIDE*40)break
      if(ranges(d,bridges,6)||ranges(d,tunnels,5)||railKind(d,s)!==1||drift(d,s*4.8)>.087)continue
      if(s>0&&creekExtent(d)>.14||plaza(d,s*4.8))continue
      const count=1+Math.floor(tufts()*2.6)
      for(let k=0;k<count;k++){
        const dd=d+(tufts()-.5)*.9,l=s*(4.72+tufts()*.32)
        const width=.2+tufts()*.24,height=.2+tufts()*.3
        put(23,ground(dd,l,-.015),width,height,width,tufts()*TAU,.62+.4*tufts(),.82+.3*tufts(),0,0,tufts()<.55?.94+.06*tufts():0)
      }
      if(tufts()<.6){
        const l=s*(4.62+tufts()*.18)
        put(16,roadPoint(d+(tufts()-.5)*.4,l,-.00117*l*l+.012),u2(tufts,.32,.62),1,u2(tufts,.4,.8),-heading(d),u2(tufts,.8,1.1),1,grade(d),bank(d))
      }
    }
    for(let i=0;i<70;i++){
      if(n>records.length-STRIDE*40)break
      const d=start+CHUNK*(i+tufts())/70
      if(ranges(d,bridges,6)||ranges(d,tunnels,5)||ranges(d,towns,6))continue
      const l=s*(4.3+tufts()*.36)
      if(plaza(d,l)||drift(d,l)>.087)continue
      const width=.16+tufts()*.22,height=.12+tufts()*.24
      put(23,ground(d,l,-.012),width,height,width,tufts()*TAU,.6+.4*tufts(),.8+.3*tufts(),0,0,tufts()<.4?.94+.06*tufts():0)
    }
  }
  // Wooded banks: a slope rising from the road is solid forest right up to
  // and over its crest, so the skyline is a ragged tree line. Full trees
  // on the face, cheap crown cards beyond. Own seed; nothing after this
  // draws from the shared stream.
  const banks=random(index*733+911)
  for(const s of [-1,1]){
    for(let k=0;k<56;k++){
      if(n>records.length-STRIDE*40)break
      const d=start+CHUNK*(k+banks())/56
      const l=s*(7.5+banks()*41),pick=banks(),size=banks(),yaw=banks()*TAU,keep=banks()
      if(ranges(d,bridges,25)||ranges(d,tunnels,14)||ranges(d,towns,10))continue
      const rise=ground(d,l).y-roadPoint(d).y
      if(rise<1.2+.08*Math.abs(l)||keep>.35+.65*blend(d,forests,65))continue
      tree(d,l,pick<.22?3:Math.floor(pick*3.85)%3,13+9*size,yaw,Math.abs(l)>26)
    }
  }
  // Forest floor on the wooded banks: ferns, cured brush, saplings and
  // half-buried stones between the trunks.
  const floor=random(index*577+313)
  for(const s of [-1,1]){
    for(let k=0;k<110;k++){
      if(n>records.length-STRIDE*30)break
      const d=start+CHUNK*(k+floor())/110
      const l=s*(7.2+floor()**1.3*34),kind=floor(),size=floor(),yaw=floor()*TAU,b=.75+.35*floor()
      if(ranges(d,bridges,25)||ranges(d,tunnels,14)||ranges(d,towns,10)||plaza(d,l)||drift(d,l)>.087)continue
      if(ground(d,l).y-roadPoint(d).y<1.+.08*Math.abs(l))continue
      if(kind<.4){const h=.35+.5*size;put(11,ground(d,l,-h*.051),h*1.2,h,h*1.2,yaw,b,1,0,0)}
      else if(kind<.62){const h=.6+1.*size;put(14,ground(d,l,-h*.129),h*1.1,h,h*1.1,yaw,b*.9,1,0,0)}
      else if(kind<.76){const h=.25+.4*size;put(12,ground(d,l,-h*.129),h*1.2,h,h*1.2,yaw,b,1,0,0)}
      else if(kind<.9){const r=.3+.7*size,at=n;put(9+(size>.5?1:0),ground(d,l,-r*.25),r,r*.55,r*.8,yaw,b,1,.2*(kind-.83),.2*(size-.5));seat(at,d,l)}
      else{const h=.4+.5*size;put(11,ground(d,l,-h*.051),h*1.2,h,h*1.2,yaw,b,1,0,0)}
    }
  }
  // What holds on to a rock wall: ferns, brush and seedlings on its ledges.
  if(real){
    heap=true
    // (a tall cut has a thousand ledges, listed from one end: take them evenly)
    const shelf=ledges(start),few=Math.min(80,shelf.length)
    for(let k=0;k<few&&n<records.length-STRIDE*30;k++){
      const [x,y,z,room]=shelf[Math.floor((k+floor())*shelf.length/few)],kind=floor(),h=Math.min(.3+.5*floor(),.35+.45*room),yaw=floor()*TAU,b=.75+.35*floor()
      // (polypody and wood fern: a hand or two high, green into the winter)
      if(kind<.55)put(11,{x,y:y-h*.03,z},h*.62,h*.52,h*.62,yaw,b*.6,.62,0,0)
      else put(kind<.8?12:14,{x,y:y-h*.05,z},h*1.15,h,h*1.15,yaw,b,1,0,0)
    }
    heap=false
  }
  // Whiteface subalpine belt: wind-stunted balsam fir and spruce in dense
  // low thickets, lichen-crusted boulders and tan sedge and grass between.
  if(!real&&end>16950&&start<17850){
    const alp=random(index*389+57)
    for(const s of [-1,1]){
      for(let k=0;k<90;k++){
        if(n>records.length-STRIDE*30)break
        const d=start+CHUNK*(k+alp())/90
        const l=s*(7+alp()**1.15*38),kind=alp(),size=alp(),yaw=alp()*TAU,b=.7+.35*alp()
        if(d<16950||d>17850||ranges(d,tunnels,14)||plaza(d,l)||drift(d,l)>.087)continue
        if(kind<.3&&Math.abs(l)>8.5)tree(d,l,3,3.2+3.3*size,yaw,Math.abs(l)>24)
        else if(kind<.5){const r=.5+1.3*size,at=n;put(9+(size>.55?1:0),ground(d,l,-r*.22),r,r*.5,r*.8,yaw,b*.8,.95,.15*(kind-.4),.2*(size-.5));seat(at,d,l)}
        else if(kind<.8){const h=.2+.35*size;put(23,ground(d,l,-.015),.35+.4*size,h,.35+.4*size,yaw,.7+.3*b,.85,0,0,size<.3?.96:0)}
        else{const h=.3+.4*size;put(15,ground(d,l,-h*.129),h*1.2,h,h*1.2,yaw,b,1,0,0)}
      }
    }
  }
  // Real subalpine slopes (route treeline): the fir-spruce forest closes up
  // below the band and the krummholz is a carpet of mats, far more stems
  // than the hardwood survey plants. tree() thins them by the cover grid.
  if(real?.treeline){
    const fir=random(index*271+4021)
    for(const s of [-1,1])for(let k=0;k<300;k++){
      if(n>records.length-STRIDE*80)break
      const d=start+CHUNK*(k+fir())/300,l=s*(6.5+fir()**1.6*112),h=6+8*fir(),yaw=fir()*TAU
      if(ranges(d,bridges,25)||ranges(d,tunnels,14))continue
      const E=chart(d,l).y+real.datum
      if(E<real.treeline-330||E>real.treeline+10)continue
      tree(d,l,4,h,yaw,Math.abs(l)>26)
    }
    // Where they shorten to the height of a man they stand closer: as many again, or the last kilometre under the tree line was a white slope with a few sticks on it.
    const nani=random(index*457+2203)
    for(const s of [-1,1])for(let k=0;k<340;k++){
      if(n>records.length-STRIDE*80)break
      const d=start+CHUNK*(k+nani())/340,l=s*(6.5+nani()**1.35*112),h=5+7*nani(),yaw=nani()*TAU
      if(ranges(d,bridges,25)||ranges(d,tunnels,14))continue
      const E=chart(d,l).y+real.datum
      if(E<real.treeline-215||E>real.treeline+25)continue
      tree(d,l,4,h,yaw,Math.abs(l)>26)
    }
    // Fir regeneration: the closed spruce-fir floor is a thicket of young
    // fir, 1-5 m, between and under the spires (tree() keeps them off the
    // road and thins them by the cover grid like the canopy).
    const young=random(index*389+733)
    for(const s of [-1,1])for(let k=0;k<220;k++){
      if(n>records.length-STRIDE*80)break
      const d=start+CHUNK*(k+young())/220,l=s*(5.5+young()**1.5*34),h=1+4.2*young()**1.4,yaw=young()*TAU
      if(ranges(d,bridges,25)||ranges(d,tunnels,14))continue
      const E=chart(d,l).y+real.datum
      if(E<real.treeline-380||E>real.treeline-40)continue
      tree(d,l,4,h,yaw,Math.abs(l)>26,false,true)
    }
  }
  // Riprap at the foot of steep cuts (by the terrain's own slope a few
  // metres uphill, ~45 deg and up): scanned stones of 0.3-0.8 m (masso.js)
  // heaped against the foot, a pile 0.5-1.5 m high climbing the base of the
  // face. Site hashes only, so the survey stays fixed; seats are flattened
  // (masso.js refuses a stone on a face steeper than ~38 deg).
  heap=true
  for(const s of [-1,1])for(let d=start+.7;d<end&&n<records.length-STRIDE*60;d+=1.4){
    if(ranges(d,bridges,8)||ranges(d,tunnels,8)||ranges(d,towns,6)||plaza(d,s*6))continue
    const rise=(ground(d,s*15).y-ground(d,s*8).y)/7
    const odds=smooth(.9,1.4,rise)*(.55+.45*smooth(.3,.6,noise(d*.021,s*3.7)+.5))
    if(siteHash(d,s,201)>=odds)continue
    const foot=ground(d,s*5.3).y
    const count=3+Math.floor(siteHash(d,s,202)*3)
    for(let k=0;k<count;k++){
      const r=.18+.27*siteHash(d,s,210+k)**1.2
      const dd=d+(siteHash(d,s,220+k)-.5)*1.8
      let ll=s*(5.25+.5*r+.8*siteHash(d,s,230+k)**1.6)
      // Keep the heap low: no stone seated more than ~1.3 m above the foot.
      if(ground(dd,ll).y-foot>1.3-r)ll=s*(5.25+.5*r)
      const at=n
      put(9+(siteHash(d,s,240+k)>.5?1:0),ground(dd,ll,-r*.3),r*(.8+.4*siteHash(d,s,250+k)),r*.6,r,siteHash(d,s,260+k)*TAU,.85+.2*siteHash(d,s,270+k),1,0,0)
      seat(at,dd,ll)
      if(n>at){records[at+3]=4+(records[at+3]-4)*.3;records[at+7]*=.3}
    }
  }
  heap=false
  // Real routes: closed forest. The survey above plants the road-edge stand;
  // behind it the mapped canopy (tree() thins by the cover grid, species by
  // NLCD forest type) is a stem every few metres to 150 m, a full tree on the
  // first rows and a crown card beyond. Own seed, real routes only.
  if(real){
    const wood=random(index*613+2909),F=real.treeline?1050:760
    let px=20,pd=start
    for(const s of [-1,1])for(let k=0;k<F;k++){
      if(n>records.length-STRIDE*60)break
      let d=start+CHUNK*(k+wood())/F,a=7.2+wood()*143
      const r=wood(),yaw=wood()*TAU,pick=wood(),group=wood(),age=wood()
      // Stems come in groups of sprouts and seedlings, with light gaps between
      // where only saplings stand.
      if(group<.42&&k%3){a=clamp(px+(group-.21)*19,7.2,150);d=clamp(pd+(age-.5)*7,start,end-.01)}else{px=a;pd=d}
      const l=s*a,gap=Math.sin(d*.107+a*.071+s)*Math.sin(a*.131-d*.053+s*2)>.6
      if(ranges(d,tunnels,14)||ranges(d,towns,10)||plaza(d,l))continue
      const g=chart(d,l),E=g.y+real.datum
      // By a bridge the banks are wooded too, clear of the stream.
      if(ranges(d,bridges,25)&&(a<12||quiet(g.x,g.z)<.95))continue
      // tall hardwood and pine in the valleys, fir shortening up the climb
      // of every age: veterans above the canopy, poles held back below it
      const layer=gap?.24+.22*age:age<.1?1.18+.2*r:age<.64?1:age<.85?.62+.2*r:.24+.24*r
      const h=Math.min(27,(E<820?14.5+7*r:mix(16,9,smooth(820,1150,E))+4*r)*layer)
      tree(d,l,pick<.5?3:pick<.75?4:Math.floor(pick*12)%3,h,yaw,a>10.5)
    }
  }
  // Real routes: the towns are under big
  // old sugar maples. A street row along both frontages, yard trees between
  // and behind the houses thickening into the woods behind; none within 4 m
  // of a mapped wall. Own seed; tree() draws stay after every other site.
  if(real)for(const [t0,t1] of towns){
    if(t1<start-40||t0>end+40)continue
    const vr=random(index*977+t0|0)
    for(const s of [-1,1]){
      for(let d=Math.max(start,t0-40);d<Math.min(end,t1+40);d+=11+vr()*9){
        const l=s*(9.5+vr()*2.5),p=ground(d,l),h=14+8*vr(),yaw=vr()*TAU,id=vr()<.8?0:vr()<.5?1:2
        if(n>records.length-STRIDE*60)break
        if(vr()<.3||nearWall(p.x,p.z,4)||plaza(d,l))continue
        tree(d,l,id,h,yaw,false,true)
      }
      for(let k=0;k<Math.min(end,t1+40)-Math.max(start,t0-40);k+=6){
        const d=Math.max(start,t0-40)+k+vr()*6,a=14+vr()*vr()*90,l=s*a,p=chart(d,l),h=13+9*vr(),yaw=vr()*TAU,pk=vr()
        if(n>records.length-STRIDE*60)break
        if(vr()>.25+a/120||nearWall(p.x,p.z,4)||plaza(d,l))continue
        tree(d,l,pk<.55?0:pk<.7?1:pk<.82?2:3,h,yaw,a>40,true)
      }
    }
  }
  // The brush at the edge of the wood: where light comes in from the side it stands in front of the first trunks and between them, thinner with every row.
  // Without it each trunk of the light game stood on bare soil like a post. Seeds of its own, after everything else: nothing moves.
  if(real){
    const edge=random(index*431+1709),first=[[],[]],piedi=[[],[]]
    for(let i=0;i<treeSites.length;i+=3){const s=treeSites[i+1]>0?1:0,q=Math.floor((treeSites[i]-start)/8),a=Math.abs(treeSites[i+1]);if(!(first[s][q]<a))first[s][q]=a;if(a<PAVE+8.5&&treeSites[i+2]>.5)piedi[s].push(treeSites[i],a)}
    // (a grown trunk in the first metres has roots of its own, radici.js: every second shrub that would stand right before one goes a step aside, so that one sees some of the feet too)
    const copre=(d,l)=>{const P=piedi[l>0?1:0],a=Math.abs(l);for(let i=0;i<P.length;i+=2){const e=P[i+1]-a;if(e>.2&&Math.abs(P[i]-d)<1.1+.35*e)return true}return false}
    // (stanno: where one stands already. fitto: one of the groups that close the gaps, see below)
    const stanno=new Map(),cella=(d,l)=>Math.floor(d/2.4)*1000+Math.floor(l/2.4),libero=(d,l,r)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of stanno.get(cella(d+i*2.4,l+j*2.4))??[])if((q[0]-d)**2+(q[1]-l)**2<r*r)return false;return true}
    const brush=(d,l,size,yaw,b,fitto=0)=>{
      if(copre(d,l)&&siteHash(d,l,41)<.5)d+=siteHash(d,l,43)<.5?-1.7:1.7
      if(fitto&&!libero(d,l,fitto))return
      if(n>records.length-STRIDE*60||d<start-4||d>end+4||ranges(d,towns,7)||ranges(d,tunnels,14)||ranges(d,bridges,5)||plaza(d,l)||onWall(d,l+2*Math.sign(l)))return
      const p=ground(d,l,-.05)
      if(p.wall||p.y+real.datum>860||!offRoad(p.x,p.z,2.3)||inWater(p.x,p.z,.6)||cleared(p.x,p.z)||sosta(p.x,p.z,1.3)||nearBuilding(p.x,p.z)||sommerso(p.x,p.z)||sink(p.x,p.z)>1||pendenza(p.x,p.z)>1.25||signPocket(d,l,1.3,1.3)>.01)return
      // (the strip that the map calls built or lawn along every road counts as the wood behind it, as for the trees; on bare rock nothing grows)
      const cover=landCover(p.x,p.z),c=cover&15;if(c===4)return
      if((c===1||c===2||c===6)&&!(fitto&&cover>>4>5)){const q=chart(d,l+Math.sign(l)*32),e=landCover(q.x,q.z);if((e&15)!==0&&(e&15)!==7&&!(fitto&&e>>4>5))return}
      const faggio=fitto&&size>.8&&siteHash(d,l,51)>.8 // (a young beech among them, twice as high)
      const h=Math.min(size,(tetto(d,l)-p.y)/(faggio?2.95:1.9));if(h<.62)return
      // (Half of them are saplings of the wood itself and have its colours, only that their red is deep, down to rust, not the scarlet of a crown in the sun: in the shade
      // that was salmon pink. The others are kinds of their own, five metres of one kind and single ones between: sumac and blueberry, hobblebush, witch hazel and
      // striped maple, honeysuckle that stays green.)
      const at=n,x=siteHash(d,l,53),y=siteHash(d,l,57),kin=faggio?0:x<.35?x/.35:siteHash(Math.floor(d/5.5)+.5,Math.floor(l/7)+.5,59);let code=fallCode(d,l,faggio?0:1,p.y,roadPoint(d).y)*17.7778,hue=code%1,level=Math.min(3,Math.floor(code))
      if(kin>.92){hue=.08+.13*y;level=0}
      else if(kin>.76){hue=.3+.12*y;level=y>.7?1:0}
      else if(kin>.62){hue=.72+.2*y;level=y>.5?4:3}
      else if(kin>.5){hue=.86+.12*y;level=0}
      else if(!faggio&&hue>.6){hue=.8+.42*(hue-.6);level=Math.max(level,Math.floor(3.6*y))}
      if(fitto&&siteHash(d,l,47)<.05)level=7 // (bare already)
      heap=true;put(CESPO+(faggio?1:0),p,h*(.9+.5*edge()),h,h*(.9+.5*edge()),yaw,b,1);heap=false
      if(n>at){records[at+7]=0;records[at+11]=(level+.985*hue)/17.7778;const q=cella(d,l);stanno.has(q)?stanno.get(q).push([d,l]):stanno.set(q,[[d,l]])}
    }
    for(let i=0,m=treeSites.length;i<m;i+=3){
      const d=treeSites[i],l=treeSites[i+1],s=Math.sign(l),a=Math.abs(l),q=Math.floor((d-start)/8),F=first[s>0?1:0],deep=a-Math.min(F[q-1]??99,F[q]??99,F[q+1]??99)
      for(let j=0;j<3;j++){
        const u=edge(),v=edge(),w=edge(),z=edge(),yaw=edge()*TAU,b=edge()
        if(deep>17||a>58||u>(j?.34:.62)*(1-deep/21))continue
        // (one before the foot of the trunk as the road sees it, the others beside it)
        brush(d+(v-.5)*(j?6:1.7),s*Math.max(PAVE+3.3,a+(j?4.5*w-2.2:-.55-1.1*w)),.68+.62*z*z+(j?.12:0),yaw,.84+.26*b)
      }
    }
    // (and along the edge itself, in clumps: on a slope with few trunks it is the brush that closes the wood)
    for(const s of [-1,1])for(let k=0;k<84;k++){
      const u=edge(),v=edge(),w=edge(),z=edge(),yaw=edge()*TAU,b=edge(),d=start+(k+u)*CHUNK/84,q=Math.floor((d-start)/8),F=first[s>0?1:0],a=Math.min(F[q-1]??99,F[q]??99,F[q+1]??99)
      if(a>52||noise(d*.09,s*5.3+w)+.5<.42+.3*w)continue
      brush(d,s*Math.max(PAVE+3.3,a-2.6+13*w*w),.6+.6*z*z,yaw,.84+.26*b)
    }
    // What these leave open is closed by groups of five to fifteen metres, highest in the middle, lower and looser between them: a wood that begins with a row of bare trunks is a park.
    const folto=(d,l)=>smooth(-.34,.46,noise(d*.098,(l>0?31.7:57.1)+Math.abs(l)*.055)+.6*noise(d*.29,(l>0?11.3:83.9)+Math.abs(l)*.17))
    for(let i=0,m=treeSites.length;i<m;i+=3){
      const d=treeSites[i],l=treeSites[i+1],s=Math.sign(l),a=Math.abs(l),q=Math.floor((d-start)/8),F=first[s>0?1:0],deep=a-Math.min(F[q-1]??99,F[q]??99,F[q+1]??99)
      for(let j=0;j<3;j++){
        const u=edge(),v=edge(),w=edge(),z=edge(),yaw=edge()*TAU,b=edge(),D=d+(w-.5)*(j?7:2),A=Math.max(PAVE+3.3+2.2*z,a+(j?5*u-2.4:-.6-1.2*u)),G=folto(D,s*A)
        if(deep>17||a>58||v>(j?.7:.9)*(.05+.95*G)*(1-deep/18))continue
        brush(D,s*A,.62+(.2+.62*z*z)*G,yaw,.8+.26*b,1.75)
      }
    }
    for(const s of [-1,1])for(let k=0;k<140;k++){
      const u=edge(),v=edge(),w=edge(),z=edge(),yaw=edge()*TAU,b=edge(),d=start+(k+u)*CHUNK/140,q=Math.floor((d-start)/8),F=first[s>0?1:0],a=Math.min(F[q-1]??99,F[q]??99,F[q+1]??99),A=Math.max(PAVE+3.3+2.2*z,a-2.8+12*w*w),G=folto(d,s*A)
      if(a>52||v>(A-a<5?.13+.76*G:.03+.8*G))continue
      brush(d,s*A,.62+(.2+.62*z*z)*G,yaw,.8+.26*b,1.75)
    }
  }
  underplant(index,ground,put)
  beds(index,ground,put)
  footholds(index,ground,(id,frame,bri,tint)=>{
    if(n>=records.length)throw Error('Too many habitat instances')
    if(!offRoad(frame.elements[12],frame.elements[14],1))return
    frame.toArray(records,n)
    records[n+16]=bri*tint
    records[n+17]=bri*(1.025-tint*.025)
    records[n+18]=bri*(1.18-.18*tint)
    records[n+19]=id
    n+=STRIDE
  },treeSites)
  // Loose rock by geology instead of the survey's sprinkle.
  const sown=real?libera(detriti(index,records.slice(0,n),offRoad)):records.slice(0,n)
  if(!real?.treeline)return sown
  // The lists of the subalpine belt (above) thin out away from the road, and a slope that faces it is seen from the front: with a tree every four or five metres it was
  // white from 40 m on, up to the closed rows of the far wood (fila.js). So from 34 m on they stand as close as beside the road. Last of all: whatever steps aside for a
  // trunk (stones, brush) stays where it is.
  const from=n,fronte=random(index*631+1789)
  for(const s of [-1,1])for(let k=0;k<740;k++){
    if(n>records.length-STRIDE*4)break
    const d=start+CHUNK*(k+fronte())/740,l=s*(34+116*fronte()),h=5+7*fronte(),yaw=fronte()*TAU
    if(ranges(d,bridges,25)||ranges(d,tunnels,14))continue
    const E=chart(d,l).y+real.datum
    if(E<real.treeline-215||E>real.treeline+25)continue
    tree(d,l,4,h,yaw,true)
  }
  const all=new Float32Array(sown.length+n-from);all.set(sown);all.set(records.subarray(from,n),sown.length)
  return all
}

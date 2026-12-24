// Rilievo • the metre-scale shape of the ground beside the real roads. The
// survey is a 3-4 m grid drawn on columns 1-6 m apart: a true profile, but
// smooth as a ramp. This adds what the lidar cannot hold, by the rules of
// the place: bedrock steps (thin level sandstone courses in the Catskills,
// thick tilted sheets and glacier-plucked knobs in the granite), pit and
// mound of old windthrow, gullies down the fall line, slump scars with a
// bare head and a lobed toe, and jointed blocks on the sheer faces.
// One function of road station, offset and survey height serves everything
// that must agree on where the ground is: the drawn mesh (bankPacket), the
// litter and grass lattice (soil.js) and the planted objects (scatter.js).
// Nothing within 6.4 m of the centreline, on yards, side roads, streams or
// another leg of the road moves. Real routes only; no DOM, runs in the
// scenery worker.
import {real,routeName,CHUNK,PAVE,apron,pullOffs,ranges,blend,towns,bridges,forests,landCover,alpine,otherRoad,smooth,noise,clamp,groundPoint,roadPoint,sidePoint,realHeight,farHeight,cutWall,heading} from './route.js'
import {cuts} from './verge-ground.js'
import {skin,crest,footAt,stoneFrom,tagliata} from './parete.js'
import {sink} from './balze.js'
import {inWater} from './guado.js'
import {greto,onRiver} from './greto.js'
import {podere} from './podere.js'
import {TAKE,toRoad,rowAt,away,built} from './vicinanza.js'
import {dirada} from './fascio.js'
import {shared,yields} from './conca.js' // a hollow that two stretches of road reach

const {abs,min,max,floor,hypot,sqrt}=Math
// kind 0 gneiss, 1 flat-lying sandstone and shale, 2 anorthosite (terreno.js).
// S bed spacing, r riser share, k how far a tread levels out, strike the
// share of a bed that crops out, warp and dip bend the beds, knob outcrops.
const GEO={
  ny23a:{kind:1,S:2.35,r:.17,k:.78,strike:[-.12,.12],warp:.9,dip:.004,knob:[.62,.82],knobH:.7},
  ny218:{kind:0,S:4.4,r:.2,k:.42,strike:[.1,.4],warp:3.4,dip:.05,knob:[.4,.62],knobH:1.1},
  whiteface:{kind:2,S:3.7,r:.2,k:.45,strike:[.05,.35],warp:3,dip:.04,knob:[.34,.56],knobH:1.15},
  ny86:{kind:2,S:4.6,r:.2,k:.44,strike:[.05,.35],warp:3.2,dip:.03,knob:[.4,.62],knobH:1.2},
  ny73:{kind:2,S:4.6,r:.2,k:.44,strike:[.05,.35],warp:3.2,dip:.03,knob:[.4,.62],knobH:1.2},
  ny9n:{kind:0,S:4,r:.2,k:.4,strike:[.15,.45],warp:2.6,dip:.03,knob:[.46,.68],knobH:.9}
}
export const geo=GEO[routeName]??GEO.ny9n
// (From stoneFrom() of parete.js on, a rise per metre, a face is a wall. Between .7 and
// that a slope is broken ground: ledges, stones, earth, falda.js.)
// Catskill courses: bed number and place in it (0 foot, 1 lip) at a point;
// thick and thin beds alternate and bend a little. pendio.js paints the
// same ones, so lip and recess fall on the steps of the mesh.
// (nothing in a river bed runs on level: within some fifteen metres a bed swells
// to twice its thickness or thins out to a hand, as in the walls of rupe.js)
export const course=(x,y,z)=>{const h=y+.5*Math.sin(x*.031+z*.017)+.45*Math.sin(z*.027-x*.013+2)+.38*Math.sin(x*.21+z*.13+1.9*Math.sin(y*.55+x*.05))+.3*Math.sin(z*.24-x*.11+1.7*Math.sin(y*.8+2));return h/1.7+.35*Math.sin(h*.8)+.32*Math.sin(h*.37+2)}
export const courseGLSL=/*glsl*/`
float course(vec3 p,out float thin){
  float a=p.y*.55+p.x*.05,b=p.y*.8+2.,c=p.x*.21+p.z*.13+1.9*sin(a),d=p.z*.24-p.x*.11+1.7*sin(b);
  float h=p.y+.5*sin(p.x*.031+p.z*.017)+.45*sin(p.z*.027-p.x*.013+2.)+.38*sin(c)+.3*sin(d);
  thin=(.588+.28*cos(h*.8)+.118*cos(h*.37+2.))*max(.15,1.+.397*cos(c)*cos(a)+.408*cos(d)*cos(b));
  return h/1.7+.35*sin(h*.8)+.32*sin(h*.37+2.);
}
`
// Relief runs from LO to the cut at FAR; the outer rows stay on the survey.
export const LO=6.4,EDGE=16,FAR=cuts[EDGE]
const h1=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-floor(v)}

// Places that stay as surveyed: side roads, lots, buildings, streams, falls
// (0 there, 1 in the open; detriti.js drops no stones on them either).
export const quiet=(()=>{
  if(!real)return ()=>1
  const m=new Map(),size=16
  const add=(x,z,r,stream)=>{
    const q=[x,z,r,stream]
    for(let i=floor((x-r-6)/size);i<=floor((x+r+6)/size);i++)for(let j=floor((z-r-6)/size);j<=floor((z+r+6)/size);j++){
      const k=i*65536+j;let l=m.get(k);if(!l)m.set(k,l=[]);l.push(q)
    }
  }
  const line=(p,ix,iz,r,stream)=>{for(let i=0;i<p.length;i++){
    const a=p[i],b=p[min(i+1,p.length-1)],len=hypot(b[ix]-a[ix],b[iz]-a[iz]),n=max(1,Math.ceil(len/4))
    for(let k=0;k<n;k++)add(a[ix]+(b[ix]-a[ix])*k/n,a[iz]+(b[iz]-a[iz])*k/n,r,stream)
  }}
  for(const s of real.stubs??[])line(s.pts,0,2,(s.w??3.4)/2+3.5)
  for(const s of real.rivers??[])line(s.pts,0,2,(s.width??3)/2+2,1)
  for(const s of real.lakes??[])for(const r of s.rings??[])line(r.pts,0,1,4)
  const poly=(p,iz,pad)=>{let x=0,z=0,r=0;for(const q of p){x+=q[0];z+=q[iz]}x/=p.length;z/=p.length;for(const q of p)r=max(r,hypot(q[0]-x,q[iz]-z));add(x,z,r+pad,2)}
  for(const s of real.pads??[])poly(s.p,2,3)
  for(const s of real.footprints??[])poly(s.p,1,7)
  for(const f of real.falls??[]){const p=f.at??f.pts?.[0];if(p)add(p[0],p[p.length-1],10)}
  // (dry: what else is there, leaving the streams out; lots: buildings and lots, as round areas)
  return (x,z,dry,lots=true)=>{
    let f=1
    const l=m.get(floor(x/size)*65536+floor(z/size))
    if(l)for(const q of l)if(q[3]===2?lots:!dry||!q[3])f=min(f,smooth(q[2],q[2]+6,hypot(x-q[0],z-q[1])))
    return f
  }
})()

// Where a plough leaves its bank open: at side roads and drives (0 there),
// across a pull-off, and all through a village, where kerb and sidewalk
// (cordoli.js, real-yard.js) stand in its place and the snow is carted off.
const mouth=(()=>{
  const m=new Map(),size=16
  for(const s of real?.stubs??[])for(const p of s.pts){
    const r=(s.w??3.4)/2+1.2,q=[p[0],p[2],r]
    for(let i=floor((q[0]-r-3)/size);i<=floor((q[0]+r+3)/size);i++)for(let j=floor((q[1]-r-3)/size);j<=floor((q[1]+r+3)/size);j++){
      const k=i*65536+j;let l=m.get(k);if(!l)m.set(k,l=[]);l.push(q)
    }
  }
  return (x,z,d,s)=>{
    let f=1-smooth(.1,.6,apron(d,s))
    for(const [a,b] of towns)f=min(f,smooth(44,50,max(a-d,d-b)))
    const l=f>0&&m.get(floor(x/size)*65536+floor(z/size))
    if(l)for(const q of l)f=min(f,smooth(q[2],q[2]+3,hypot(x-q[0],z-q[1])))
    return f
  }
})()

// Stream beds: 1 on the gravel in and beside a mapped river, 0 a few metres
// up the bank.
const shore=(()=>{
  const m=new Map(),size=16
  for(const s of real?.rivers??[]){
    const p=s.pts,r=(s.width??3)/2
    for(let i=0;i+1<p.length;i++){
      const a=p[i],b=p[i+1],n=max(1,Math.ceil(hypot(b[0]-a[0],b[2]-a[2])/3))
      for(let k=0;k<n;k++){
        const x=a[0]+(b[0]-a[0])*k/n,z=a[2]+(b[2]-a[2])*k/n,q=[x,z,r]
        for(let u=floor((x-r-8)/size);u<=floor((x+r+8)/size);u++)for(let v=floor((z-r-8)/size);v<=floor((z+r+8)/size);v++){
          const key=u*65536+v;let l=m.get(key);if(!l)m.set(key,l=[]);l.push(q)
        }
      }
    }
  }
  return (x,z)=>{
    const l=m.get(floor(x/size)*65536+floor(z/size))
    if(!l)return 0
    let e=99
    for(const q of l)e=min(e,hypot(x-q[0],z-q[1])-q[2])
    return 1-smooth(1.6,6.5,e+1.1*noise(x*.21,z*.21))
  }
})()

// What was worked out stays at hand, in two halves: when the young one is full it becomes the old one, and what nobody has asked for since goes. (One heap without
// an end held 100,000 points of the whole valley, twice, in the page and in the worker: 20 MB on a phone.)
class Memoria{
  constructor(n){this.n=n;this.young=new Map();this.old=new Map()}
  get(k){let v=this.young.get(k);if(v===undefined&&(v=this.old.get(k))!==undefined)this.set(k,v);return v}
  set(k,v){if(this.young.size>=this.n){this.old=this.young;this.young=new Map()}this.young.set(k,v)}
}
const POINTS=8000

export class Rilievo{
  // vertex(d,s,i): the survey point at even station d, side s, column i.
  constructor(vertex){this.vertex=vertex;this.nodes=new Memoria(POINTS)}
  node(d,s,i){
    const key=(d*64+i)*2+(s>0?1:0)
    let q=this.nodes.get(key)
    if(q)return q
    const lo=max(0,i-1),hi=min(i+1,cuts.length-1),p=this.vertex(d,s,i)
    const l=s*cuts[i],c=landCover(p.x,p.z),k=c&15,alp=alpine(p.y)
    // The mapped "developed" strip along a wooded stretch is the forest edge.
    const wild=max(blend(d,forests,24),blend(d,bridges,30))*(1-blend(d,towns,16))
    let wood=k===0?1:k===5||k===7?.8:k===3?.3:k===1||k===6?(c>>4)/15:k===2?.12:0
    if((k===1||k===6||k===4)&&abs(l)<60){
      // ... if there is forest 36 or 60 m out; by a lake or a field it is a verge
      let behind=0
      for(const u of [14,18]){const b=this.vertex(d,s,u),j=landCover(b.x,b.z)&15;if(j===0||j===5||j===7)behind=1}
      wood=wild*(behind?1:.18)
    }
    let m=k===4?.0:k===2?.35:k===1||k===6?max(.12,wild):1
    // Gravel and a calm slope beside a river, but where the bank is steep its
    // rock comes down into the water.
    let sheer=0
    if(onRiver){const e=greto(p.x,p.z).e;if(e<14&&e>-.3)sheer=smooth(.5,.85,abs(this.vertex(d,s,hi).y-p.y)/(cuts[hi]-cuts[i]||1))*smooth(-.3,1.2,e)}
    // a lot somebody mows is graded, whatever stands behind it
    const lot=podere(p.x,p.z)
    if(lot)m*=.12
    m*=(quiet(p.x,p.z)*(1-sheer)+(sheer?quiet(p.x,p.z,1)*sheer:0))*(1-blend(d,towns,16))*(1-blend(d,bridges,14))
    if(m>0){const o=otherRoad(p.x,p.z,d,15,32);if(o.dist<60)m*=smooth(PAVE+5,PAVE+13,o.dist)*smooth(-3,7,o.dist-abs(l))}
    q={g:(this.vertex(d,s,hi).y-this.vertex(d,s,lo).y)/(cuts[hi]-cuts[lo]),m,wood:wood*(1-alp),alp,bed:shore(p.x,p.z)*(1-sheer),
      // mown: mapped as lawn or yard, and no forest behind it
      // (the strip road crews graded lost its knobs too, forest behind it or not)
      lawn:lot?1:k===1||k===6?max(.85,1-smooth(.3,.55,wood)):0}
    this.nodes.set(key,q)
    return q
  }
  // Relief at a survey point (x,y,z) standing at (d,l). Returns the rise in
  // metres; out takes the habitat (hollow -1..1, rock, soil, wood 0..1) and
  // push, the shift of a sheer face along the offset direction.
  at(d,l,x,y,z,out){
    const s=l>0?1:-1,a=abs(l)
    out.hollow=out.rock=out.soil=out.push=0;out.wood=0
    if(a>=cuts[cuts.length-1])return 0
    let i=0
    while(cuts[i+1]<a&&i<cuts.length-2)i++
    const d0=2*floor(d*.5),u=clamp((a-cuts[i])/(cuts[i+1]-cuts[i]),0,1),v=(d-d0)*.5
    const A=this.node(d0,s,i),B=u>0?this.node(d0,s,i+1):A
    let g=A.g+(B.g-A.g)*u,m=A.m+(B.m-A.m)*u,lawn=A.lawn+(B.lawn-A.lawn)*u,wood=A.wood+(B.wood-A.wood)*u,alp=A.alp+(B.alp-A.alp)*u,brook=A.bed+(B.bed-A.bed)*u
    if(v>0){
      const C=this.node(d0+2,s,i),D=u>0?this.node(d0+2,s,i+1):C
      g+=(C.g+(D.g-C.g)*u-g)*v;m+=(C.m+(D.m-C.m)*u-m)*v;lawn+=(C.lawn+(D.lawn-C.lawn)*u-lawn)*v
      wood+=(C.wood+(D.wood-C.wood)*u-wood)*v;alp+=(C.alp+(D.alp-C.alp)*u-alp)*v
      brook+=(C.bed+(D.bed-C.bed)*u-brook)*v
    }
    const t=abs(g),lat=a-(pullOffs.length?apron(d,s):0)
    out.wood=wood
    const cliff=smooth(.95,1.4,t),near=smooth(LO,LO+3,lat)
    // The rows turn along world x at 32 m. Where the road runs that way too they lead
    // no farther from it, or back: there the relief must end at 32 m, not at 47, or it
    // breaks off in a step against the ground beyond.
    const via=max(0,Math.cos(heading(d))),edge=1-smooth(20+15.6*via,31.5+15.1*via,a<32?a:32+(a-32)*via)
    const wall=stoneFrom(d,s);out.rock=smooth(wall-.08,wall+.27,t+.25*noise(x*.23,z*.23+y*.2))
    out.soil=smooth(.58,1,t+.3*noise(x*.11+9,z*.11))*(1-out.rock)
    const amp=m*near*edge
    // A stream bed is the one place that is hollow, raw and treeless at once.
    if(brook>.02){out.wood*=1-brook;out.soil=max(out.soil*(1-brook),brook);out.hollow=brook;out.rock*=1-.6*brook}
    // At the foot of a wall: chips, earth, needles and fallen leaves, no rock
    // yet and no more turf. (soil 1 is kept for this strip: prato.js leaves it bare)
    const foot=real?footAt(d,s):0
    if(foot&&a<foot+1.7){const w=smooth(foot-1.75,foot-.55,a)*(1-smooth(foot+1,foot+1.7,a));if(w>0){out.wood=max(out.wood,w);out.hollow=max(out.hollow,.6*w);out.soil=max(out.soil,w);out.rock*=1-w}}
    if(amp<.004)return 0
    const n1=noise(x*.19+11,z*.19),n2=noise(x*.45,z*.45+7),n3=noise(x*.95+3,z*.95)
    // Pit and mound: root mounds and pits of trees thrown centuries ago.
    let h=(.3+.7*smooth(.08,.35,t))*(.3*n1+.13*n2+.05*n3)*(1-.85*cliff)
    out.hollow=-(.75*n1+.4*n2)
    const soil0=brook>.02?out.soil:0
    // Gullies: water finds the same line down the slope every spring.
    const gn=noise(d*.052+.5*noise(l*.07,s*9.1+d*.01),s*31.7)
    const ch=(1-smooth(0,.15,abs(gn)))*smooth(.26,.48,t)*(1-cliff)*smooth(-.35,.1,noise(d*.013,s*5.3+2))
    h-=ch*(.62+.2*n2)
    out.hollow+=ch
    out.soil=max(out.soil,ch*.7)
    // Bedrock steps: rise sharply over the riser share of each bed, then run
    // level to the next one, where the bed is strong enough to crop out.
    // (what falls away beside the road is fill and has no bedrock in it: see the knobs)
    const fill=1-.92*(1-smooth(12,24,lat))*smooth(.03,.14,-g)*(1-smooth(.6,.85,t))
    let beds,S=geo.S
    if(geo.kind===1){beds=course(x,y,z);S=min(3.2,.5/max(.05,course(x,y+.25,z)-course(x,y-.25,z)))}
    else beds=(y+geo.warp*noise(x*.021+5,z*.021)+.28*noise(x*.11,z*.11)+d*geo.dip)/S
    const bed=floor(beds),f=beds-bed
    // (the steeper the slope, the more of its beds stand out, and the more each
    // tread levels: at 40 degrees the ground is a stair of ledges and earth)
    const scarp=smooth(.5,.82,t),cut0=geo.strike[0]-.42*scarp,cut1=geo.strike[1]-.42*scarp
    const strike=smooth(cut0,cut1,noise(d*.06+bed*7.31,bed*3.17+l*.02))*smooth(.24,.42,t)*(1-smooth(1.25,1.7,t))*fill*(1-lawn*(1-smooth(.3,.5,t)))
    if(strike>0){
      h+=strike*min(.78,geo.k+.2*scarp)*S*(min(1,f/geo.r)-f)
      out.rock=max(out.rock,strike*(1-smooth(geo.r,geo.r+.13,f)))
      out.hollow+=strike*smooth(.72,.97,f)
      out.soil*=1-.8*strike
    }
    // Smaller ones between them: a step to the knee, broken off after a few metres.
    if(scarp>0&&cliff<1){
      const s2=S*.36,b2=(y+.5*noise(x*.13+31,z*.13)+.9*noise(x*.034+3,z*.034))/s2,i2=floor(b2),f2=b2-i2,on=scarp*fill*(1-cliff)*(1-.6*strike)*smooth(-.1,.22,noise(d*.17+i2*3.7,i2*5.3+s*2.1))
      h+=on*.5*s2*(min(1,f2/.3)-f2)
      out.rock=max(out.rock,.8*on*(1-smooth(.3,.42,f2))*smooth(-.05,.2,noise(d*.31+i2*9.1,i2*2.7)))
      out.hollow+=.6*on*smooth(.7,.95,f2)
    }
    // Knobs: hummocks of bedrock the ice rode over, standing out of the soil
    // (not on ground gentle enough to be mown: there they were blasted long ago).
    // What falls away beside the road is fill: no bedrock in it, unless it is
    // as steep as a natural bank.
    lawn=(1-lawn*(1-smooth(.2,.34,t)))*fill
    const kn=noise(x*.105+21,z*.105)+.35*noise(x*.32,z*.32+40),k0=geo.knob[0]-.22*alp,k1=geo.knob[1]-.22*alp
    const kb=smooth(k0,k1,kn)*smooth(.08,.26,t+.25*alp)*(1-cliff)*lawn*(tagliata(s)?smooth(13,19,lat):1) // (a bank that was blasted has none left: smooth as dunes they stood beside the broken rock)
    if(kb>0){
      // Bare rock only where the slope sheds what falls on it. On gentle ground the ice left
      // the same humps, but under moss and leaves: half painted there, they were grey and
      // green clouds lying flat in the meadow.
      const nudo=smooth(.3,.46,t+.35*alp)
      h+=kb*geo.knobH*(.8+.5*n2)*(.55+.45*nudo)
      out.rock=max(out.rock,smooth(k0+.01,k0+.13,kn)*nudo*(.9+.1*alp)*lawn)
    }
    // Slumps: a spoon-shaped scar where a wet bank let go.
    if(t>.4&&t<1.15){
      const cell=floor(d/46)
      for(let c=cell-1;c<=cell+1;c++){
        if(h1(c,s*3.7)>.42)continue
        const R=4.6+3.6*h1(c,s*5.1),p=(d-(c+.2+.6*h1(c,s*7.9))*46)/R,q=(a-(11.5+9*h1(c,s*2.3)))/(R*1.15)*(g>0?1:-1),r2=p*p+q*q
        if(r2>=1)continue
        const w=(1-r2*r2)*smooth(.4,.55,t)
        h+=w*(-.85*smooth(-.35,.55,q)+.42*smooth(.15,-.6,q))
        out.soil=max(out.soil,w*smooth(-.75,.1,q)*1.2);out.hollow-=.5*w
        out.rock*=1-.8*w
      }
    }
    // Sheer faces: joint-bounded blocks stepping in and out of the plane.
    // Courses run on along the strike in the sandstone; the granite breaks
    // into big tilted facets. Never past 6 m from the centreline.
    if(cliff>0){
      let p
      if(geo.kind===1){
        const by=course(x,y,z),b=floor(by),j=floor(d/2.7+4*h1(b,3.1))
        p=.85*(h1(b,1.7)-.45)+.5*(h1(b*13.1,j)-.5)+.25*(by-b-.5)
      }else{
        const yy=y+.12*d,b=floor(yy/2.9+.7*h1(floor(d/9),5)),j=floor(d/3.6+3*h1(b,2.3)),fd=d/3.6+3*h1(b,2.3)-j,fy=yy/2.9-floor(yy/2.9)
        // Rows stand 1 m apart: a taller step would shade as a soft fold, like
        // bark. The shader draws the facets of the single blocks.
        p=.6*(h1(b*7.7,j)-.5)+.55*(h1(j,b*3.3)-.5)*(fd-.5)+.5*(h1(j*5.1,b)-.4)*(fy-.5)+.4*noise(d*.13+3,y*.19+s*9.3)
      }
      // (blasted granite is flat between its joints: soft folds read as bark)
      if(geo.kind===0)p*=.6
      p*=cliff*m*edge*smooth(5.7,6.8,lat)
      // + leans over the road from a bank that rises, off it from one that falls
      out.push=g>0?-min(p,max(0,(lat-6.1)*.4)):p
    }
    const R=amp*h
    out.hollow=clamp(out.hollow,-1,1)*amp*(1-brook)+brook
    out.rock=clamp(out.rock,0,1);out.soil=max(soil0,clamp(out.soil,0,1)*(1-out.rock))
    return R
  }
}

// The drawn bank. Rows every metre; columns in the relief zone spread by
// arc length, so a cliff gets as many as the wide slope above it. Cached by
// chunk: the lattice rasterises the same rows.
const FINE=56,ROWS=CHUNK+1
export const INNER=5,COLS=INNER+FINE
const grids=new Map(),cut={cut:0},out={},cached=new Memoria(POINTS),sums=new Map()
let rows=new Map(),older=new Map()
// Survey points under the bank, one memory for every chunk (and for whoever asks for one row).
// The survey is a grid of 4 by 3 m. A bank a metre high that runs across it slantwise is a flight
// of single cells: six folds of paper side by side at the river in Wilmington, and a lone cell a
// pointed hill. On gentle ground what stands out over the mean of its neighbours goes down to
// it; hollows stay, for brooks run in them. Along the river the mean counts both ways.
// (It begins thirteen metres out, a lot not counted: right at the edge of a deep one the ground sank up to a foot below the asphalt.)
const spigolo=(d,l,e)=>{
  let a=0;const y=realHeight(d,l);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)a+=(2-abs(i))*(2-abs(j))*(i||j?realHeight(d+4*i,l+3.4*j):y)
  const q=a/16-y,both=onRiver?smooth(-6,-3,e)*(1-smooth(11,17,e)):0
  if(abs(q)<.03)return 0
  const t=hypot(realHeight(d+7,l)-realHeight(d-7,l),realHeight(d,l+7)-realHeight(d,l-7))/14
  return clamp(q,-1.2,.6)*(1-smooth(.3,.45,t))*max(both,smooth(.08,.24,-q))
}
const vertex=(d,s,i)=>{const key=(d*64+i)*2+(s>0?1:0);let p=cached.get(key);if(!p){cached.set(key,p=(i>EDGE?wide:groundPoint)(d,s*cuts[i]));if(i<=EDGE&&cuts[i]>=40)p.y-=sink(p.x,p.z);if(real&&cuts[i]>13){const k=smooth(13,17,cuts[i]-max(apron(d-2,s),apron(d,s),apron(d+2,s)));if(k)p.y+=spigolo(d,s*cuts[i],onRiver?greto(p.x,p.z).e:99)*k}if(shared&&cuts[i]>22)p.y-=6*yields(p.x,p.z,d,cuts[i])}return p}
export {vertex as survey}
const field=new Rilievo(vertex)
// cumulative weight of the columns at an even row
const sum=(d,s)=>{
  const key=2*d+(s>0?1:0);let w=sums.get(key)
  if(w)return w
  if(sums.size>4000)sums.clear()
  w=new Float64Array(EDGE-INNER+2)
  for(let i=INNER;i<=EDGE;i++){
    const run=cuts[i]-cuts[i-1],g=min(5,abs(vertex(d,s,i).y-vertex(d,s,i-1).y)/run),mid=.5*(cuts[i]+cuts[i-1])
    w[i-INNER+1]=w[i-INNER]+run*sqrt(1+g*g)/(.42+.017*(mid-6))
  }
  sums.set(key,w);return w
}
// One row of the drawn bank, at a whole station: points, offsets, habitat. suolo.js reads single
// rows, so the height of one spot does not cost a chunk.
export function bankRow(d,s){
  const key=2*d+(s>0?1:0);let row=rows.get(key)
  if(row)return row
  // (two generations: emptied as a whole, the next question paid for hundreds of rows at once)
  if(rows.size>800){older=rows;rows=new Map()}
  if(row=older.get(key)){rows.set(key,row);return row}
  if(field.nodes.size>60000)field.nodes.clear()
  const pos=new Float64Array(3*COLS),lat=new Float32Array(COLS),terra=new Uint8Array(4*COLS)
      const d0=2*floor(d*.5),w=(d-d0)*.5
      const a0=sum(d0,s),a1=w>0?sum(d0+2,s):a0
      // (a lot in front of a wall lies on the ground as far as it goes: the floor of the cut runs on level from its edge. From the edge of
      // the road it fell away under the lot wherever the road leans)
      const fin=apron(d,s),lotto=fin>.3?PAVE+fin+1.1:0
      let i=INNER-1,floorY=0,was=0,low=0
      for(let j=0;j<COLS;j++){
        let a
        if(j<INNER)a=cuts[j]
        else if(j===COLS-1)a=FAR
        else{
          const T=(j-INNER+1)/FINE,last=EDGE-INNER+1,total=a0[last]+(a1[last]-a0[last])*w
          const at=k=>a0[k]+(a1[k]-a0[k])*w
          let k=max(0,i-INNER+1)
          while(k<last-1&&at(k+1)<T*total)k++
          a=cuts[k+INNER-1]+(cuts[k+INNER]-cuts[k+INNER-1])*clamp((T*total-at(k))/(at(k+1)-at(k)),0,1)
        }
        while(cuts[i+1]<a&&i<EDGE-1)i++
        let c=j<INNER?min(j,cuts.length-2):i
        // the same two triangles per cell as the survey mesh and the sampler
        const f=s===1?c:c+1,q=s===1?c+1:c,v=(a-cuts[f])/(cuts[q]-cuts[f])
        const B=vertex(d0,s,q),D=w>0?vertex(d0+2,s,f):null
        let x,y,z
        if(!D||v+w<1){
          const F=vertex(d0,s,f),e=1-v-w
          x=F.x*e+B.x*v+(D?D.x*w:0);y=F.y*e+B.y*v+(D?D.y*w:0);z=F.z*e+B.z*v+(D?D.z*w:0)
        }else{
          const E=vertex(d0+2,s,q),e=v+w-1
          x=E.x*e+B.x*(1-w)+D.x*(1-v);y=E.y*e+B.y*(1-w)+D.y*(1-v);z=E.z*e+B.z*(1-w)+D.z*(1-v)
        }
        const k=j
        const h=field.at(d,s*a,x,y,z,out)
        // behind the blocks of parete.js the skin of the hill steps back
        const back=a<lotto?cut.cut=0:skin(d,s*a,cut)
        // (and beside and above them it keeps to the survey, as forest floor or, where that is steep, as plain rock)
        const calm=min(1-cut.cut,1-smooth(0,.9,crest(d,s*a)))
        out.rock*=max(.25+.75*calm,smooth(.8,1.05,(y-low)/max(.01,a-was)));was=a;low=y
        if(out.push*=calm){
          const p=vertex(d0,s,c),o=vertex(d0,s,c+1),len=hypot(o.x-p.x,o.z-p.z)||1
          x+=(o.x-p.x)/len*out.push;z+=(o.z-p.z)/len*out.push
        }
        y+=h*calm+back
        // and the floor of the cut runs on under them: where the skin dived at
        // their foot, the last hand of level ground was lit and drawn as a cliff
        if(back>-.02)floorY=y
        else y+=cut.cut*max(0,floorY-.03-y)
        // (through a gap between two blocks one sees packed earth, no sunlit rock)
        if(back<-.25&&cut.cut>.5){out.rock=0;out.soil=.8;out.hollow=.9;out.wood=max(out.wood,.6)}
        pos[3*k]=x;pos[3*k+1]=y;pos[3*k+2]=z;lat[k]=s*a
        terra[4*k]=Math.round(127.5+127.5*out.hollow);terra[4*k+1]=Math.round(255*out.rock)
        terra[4*k+2]=Math.round(255*out.soil);terra[4*k+3]=Math.round(255*clamp(out.wood,0,1))
      }
  rows.set(key,row={pos,lat,terra});return row
}
export function bankGrid(start){
  let G=grids.get(start)
  if(G)return G
  // rows -1..81, so normals match across the chunk joints
  const n=(ROWS+2)*COLS,sides=[]
  for(const s of [-1,1]){
    const pos=new Float64Array(3*n),lat=new Float32Array(n),terra=new Uint8Array(4*n)
    for(let r=0;r<ROWS+2;r++){const q=bankRow(start+r-1,s);pos.set(q.pos,3*r*COLS);lat.set(q.lat,r*COLS);terra.set(q.terra,4*r*COLS)}
    sides.push({s,pos,lat,terra})
  }
  G={sides,vertex} // (salto.js reads the survey points of a chunk)
  grids.set(start,G)
  if(grids.size>7)grids.delete(grids.keys().next().value)
  return G
}
// A cell of the bank is folded along its shorter diagonal: b to c, or a to e.
export const short=(b,c,a,e)=>(b.x-c.x)**2+(b.y-c.y)**2+(b.z-c.z)**2<=(a.x-e.x)**2+(a.y-e.y)**2+(a.z-e.z)**2
// Surface triangles between two stations as a callback over point triples,
// out to maxL: the lattice (soil.js) needs exactly what is drawn.
export function eachBankTriangle(from,to,maxL,write){
  const a={},b={},c={},e={}
  const get=(p,k,o)=>{o.x=p[3*k];o.y=p[3*k+1];o.z=p[3*k+2];return o}
  for(let start=CHUNK*floor(from/CHUNK);start<to;start+=CHUNK)for(const {pos,lat} of bankGrid(start).sides){
    for(let r=max(0,from-start);r<min(CHUNK,to-start);r++)for(let j=1;j<COLS;j++){
      const k=(r+1)*COLS+j
      if(abs(lat[k-1])>maxL&&abs(lat[k+COLS-1])>maxL)break
      get(pos,k-1,a);get(pos,k,b);get(pos,k+COLS-1,c);get(pos,k+COLS,e)
      // (cut along the same diagonal as the mesh: on a ledge the other one is half a metre off)
      if(short(b,c,a,e)){write(a,b,c);write(b,e,c)}else{write(a,b,e);write(a,e,c)}
    }
  }
}

// Past the relief zone the rows lie on the survey itself. (groundPoint keeps
// them low beside other legs of the road, sample by sample: that drew combs of
// gullies up the slope. No need for it here: ground beside another leg is
// drawn by that leg's own chunk.) Only under the relief zone of whichever leg
// is nearest do they wait a little deeper: a hand below it, more towards the road.
// That zone reaches 31 m everywhere, but on to its end only where its rows cross the
// road. At the switchbacks of Whiteface and in every stretch that runs east to west
// they do not, and there the slope dropped 4 m at once and stood open.
const place={},cover={}
export function wide(d,l){
  const p=sidePoint(d,l);toRoad(p.x,p.z,place)
  const over=place.r<50?max(1-smooth(28,31.5,place.r),rowAt(p.x,p.z,place,cuts[EDGE],cover)&&place.r>31?1-smooth(40,50,place.r):0):0
  p.y=realHeight(d,l)-over*(.3+3*smooth(26,12,place.r))-sink(p.x,p.z) // (behind a rock face the ground steps back: balze.js)
  return p
}
// Past TAKE metres the wide ground of the far relief (real-far.js) lies on top:
// the chunk dips under it.
export const LAST=cuts.indexOf(202)
export const dip=r=>r>TAKE?6*smooth(TAKE,TAKE+40,r):0
// The rows run along world x out there. Where the road does too they fall
// onto each other, and the slope above and below it stayed open: up to a
// fifth of the ground at the Whiteface switchbacks. Survey cells on a fixed
// lattice close it; a corner that a row does reach sits on the row.
export const CELL=10
const lattice=new Map()
// Past the last chunk (the road ends on a summit: vicinanza.js) no other one fills the slope: behind the castle
// on Whiteface it was open for 100 m, firs and red shrubs in the sky. It goes on from the last row into the survey.
const ULTIMO=(built[1]+1)*CHUNK;let testa=null
export function dopo(x,z,t,m=0){ // metres past that end (m: counted from so much before it); t: what toRoad says there
  if(t.d<ULTIMO-.02-m)return 0
  if(!testa){const a=roadPoint(ULTIMO-2,0,0),u=a.x,v=a.z,b=roadPoint(ULTIMO,0,0),l=hypot(b.x-u,b.z-v);testa=[b.x,b.z,(b.x-u)/l,(b.z-v)/l]}
  return max(0,(x-testa[0])*testa[2]+(z-testa[1])*testa[3]+m)
}
function coda(x,z,e){
  const l=(z-testa[1])*testa[2]-(x-testa[0])*testa[3],q=abs(l)<6?roadPoint(ULTIMO,l,0):groundPoint(ULTIMO,clamp(l,-32,32))
  return farHeight(x,z)-sink(x,z)+(q.y-farHeight(q.x,q.z))*(1-smooth(30,78,abs(l)))*(1-smooth(0,30,e))
}
export function site(i,j){
  const key=i*65536+j;let q=lattice.get(key)
  if(q)return q
  if(lattice.size>9000)lattice.clear()
  const x=i*CELL,z=j*CELL,t={},at={}
  toRoad(x,z,t)
  const e=dopo(x,z,t)
  q={x,z,r:t.r,d:t.d,l:t.l,row:!e&&t.r<TAKE+45&&rowAt(x,z,t,cuts[LAST],at),y:0}
  if(e)q.y=coda(x,z,e)
  else if(q.row)q.y=Math.abs(at.l)>cuts[EDGE]?wide(at.d,at.l).y:groundPoint(at.d,at.l).y-sink(x,z)
  else{
    q.y=farHeight(x,z)-sink(x,z)
    // the grid is 20 m, the survey beside the road 3 m: near it take over the
    // difference at the edge of the strip
    if(t.r<78){const e=groundPoint(t.d,t.l<0?-32:32);q.y+=(e.y-farHeight(e.x,e.z))*(1-smooth(30,78,t.r))}
  }
  q.y-=dip(q.r)
  lattice.set(key,q);return q
}
const near={}
const probe={},row={}
// Height of one drawn row at an offset, with its relief and with the step back behind a rock wall.
function riga(d,l){
  const {pos,lat}=bankRow(Math.round(d),l<0?-1:1),a=abs(l);let j=1
  while(j<COLS-1&&abs(lat[j])<a)j++
  const u=clamp((a-abs(lat[j-1]))/(abs(lat[j])-abs(lat[j-1])||1),0,1)
  return pos[3*j-2]*(1-u)+pos[3*j+1]*u
}
// The ground at a point of the world: the strip beside the road, past it the wide grid with the
// difference at the edge of the strip. (terrainHeight(d,l) is no answer past 32 m: there l runs along x.)
function quota(x,z){
  toRoad(x,z,probe);const e=dopo(x,z,probe);if(e)return coda(x,z,e)
  if(probe.r<32)return riga(probe.d,probe.l)-.15*(1-smooth(30,32,probe.r))
  if(rowAt(x,z,probe,cuts[LAST],row))return abs(row.l)>cuts[EDGE]?wide(row.d,row.l).y-.3:riga(row.d,row.l)-.15 // (a hand below what is drawn there)
  let y=farHeight(x,z)-sink(x,z)
  // (as it is drawn at the edge of the strip, with its relief: by the bare survey triangles of lawn stood out of the gravel)
  if(probe.r<78){const l=probe.l<0?-32:32,e=groundPoint(probe.d,l);y+=(riga(probe.d,l)-.12-farHeight(e.x,e.z))*(1-smooth(30,78,probe.r))}
  return y
}
function gaps(start){
  const cells=[],p={x:0,y:0,z:0};let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
  for(let d=start;d<=start+CHUNK;d+=10){const p=roadPoint(d,0,0);x0=min(x0,p.x);x1=max(x1,p.x);z0=min(z0,p.z);z1=max(z1,p.z)}
  const m=TAKE+30,t={}
  for(let j=floor((z0-m)/CELL);j<=floor((z1+m)/CELL);j++)for(let i=floor((x0-m)/CELL);i<=floor((x1+m)/CELL);i++){
    if(away((i+.5)*CELL,(j+.5)*CELL)>m)continue
    toRoad((i+.5)*CELL,(j+.5)*CELL,t)
    // (past the last chunk nobody else fills: behind the castle on Whiteface the ridge was open for 100 m, its shrubs in the sky)
    if(t.d<start||t.d>=start+CHUNK+(start/CHUNK>=built[1]?1:0)||t.r>TAKE+22)continue
    const q=[site(i,j),site(i+1,j),site(i,j+1),site(i+1,j+1)]
    // Four corners on a row are no proof either: where the rows turn at 32 m and where
    // two families of them meet lay slits and whole open cells between (PLACEMENT found 91).
    if(q.every(v=>v.row)&&t.r>60&&rowAt((i+.5)*CELL,(j+.5)*CELL,t,cuts[LAST],probe))continue
    // One corner that misses its row is no hole yet. Where the rows cover the
    // cell all the same it lay on them as a mound, over a stream even in the
    // water (High Falls): ask inside, and fill only the ninths that are open.
    const bare=[],by=[];let n=0
    for(let b=0;b<3;b++)for(let a=0;a<3;a++){const x=(i+(a+.5)/3)*CELL,z=(j+(b+.5)/3)*CELL;toRoad(x,z,t);by.push(t.r);const o=dopo(x,z,t,2.4)>0||!(t.r<TAKE+45&&rowAt(x,z,t,cuts[LAST],probe));bare.push(o);if(o)n++}
    if(!n)continue
    if((n>6||n>2&&min(...by)>60)&&!(min(...by)<40&&t.d>=ULTIMO-.02))cells.push([i,j,0,0,1])
    else for(let b=0;b<3;b++)for(let a=0;a<3;a++){
      // (a sliver open between two samples: past the first rows a ninth next to an open one goes in too)
      const k=3*b+a,o=bare[k]||by[k]>25&&(a&&bare[k-1]||a<2&&bare[k+1]||b&&bare[k-3]||b<2&&bare[k+3])
      if(o&&!inWater((i+(a+.5)/3)*CELL,(j+(b+.5)/3)*CELL))cells.push([i,j,a/3,b/3,1/3])
    }
  }
  return cells
}

// The height of that filling at a point, for suolo.js: the same cells and corners as gaps() and
// bankPacket() draw. (Suolo went on with the plain ten metre cells when the ninths came down
// onto the bank: at the switchbacks stones hung up to .8 m over them.)
const interi=new Map(),angoli=new Map()
export function colma(x,z){
  const i=floor(x/CELL),j=floor(z/CELL),key=i*65536+j;let k=interi.get(key)
  if(k===undefined){
    if(interi.size>9000){interi.clear();angoli.clear()}
    const t={};let n=0,r=1e9;for(let b=0;b<3;b++)for(let a=0;a<3;a++){const X=(i+(a+.5)/3)*CELL,Z=(j+(b+.5)/3)*CELL;toRoad(X,Z,t);r=min(r,t.r);if(dopo(X,Z,t,2.4)>0||!(t.r<TAKE+45&&rowAt(X,Z,t,cuts[LAST],probe)))n++}
    interi.set(key,k=(n>6||n>2&&r>60)&&!(r<40&&t.d>=ULTIMO-.02))
  }
  const m=k?1:3,u=x/CELL-i,w=z/CELL-j,a=min(m-1,floor(u*m)),b=min(m-1,floor(w*m)),s=u*m-a,t=w*m-b
  const h=(p,q)=>{
    if(k)return site(i+p,j+q).y
    const P=3*i+a+p,Q=3*j+b+q,K=P*262144+Q;let y=angoli.get(K);if(y!==undefined)return y
    const X=P/3*CELL,Z=Q/3*CELL;y=quota(X,Z)-.03
    if(probe.r>=74){const f=(a+p)/3,g=(b+q)/3;y=(site(i,j).y*(1-f)+site(i+1,j).y*f)*(1-g)+(site(i,j+1).y*(1-f)+site(i+1,j+1).y*f)*g}
    angoli.set(K,y);return y}
  return s+t<1?h(0,0)*(1-s-t)+h(1,0)*s+h(0,1)*t:h(1,1)*(s+t-1)+h(0,1)*(1-s)+h(1,0)*(1-t)
}

// The hill packet of a chunk (road.js): relief zone, then the wide survey
// rows beyond it, stitched one to two, then the cells between the rows.
const GONNA=2.4 // how far a skirt goes down (m)
const LONTANI=[240,420,680] // from how many metres on the thinner lists are good
export function bankPacket(start){
  const {sides}=bankGrid(start),outer=LAST-EDGE,cr=CHUNK/2+1,open=gaps(start)
  const per=ROWS*COLS+cr*outer,n=2*per+4*open.length
  const position=new Float32Array(3*n),normal=new Float32Array(3*n),uv=new Float32Array(2*n),tone=new Float32Array(3*n),terra=new Uint8Array(4*n),idx=[]
  const out={}
  let o=0
  const cross=(k,ax,ay,az,bx,by,bz,s)=>{
    let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
    // Round a hairpin the far columns run backwards along the road (the frame
    // out there is a smoothed one). Up stays up: with their normals in the
    // ground whole slopes were lit from below and drawn as dark, streaked rock.
    const n=hypot(x,y,z),m=n?(y*s<-.35*n?-s:s)/n:0
    normal[3*k]=x*m;normal[3*k+1]=y*m;normal[3*k+2]=z*m
  }
  // free edges out there: what only one triangle has
  const bordi=new Map(),orlo=(k,a,b)=>{bordi.has(k)?bordi.delete(k):bordi.set(k,[a,b])}
  const tri=(s,a,b,c)=>{if(s>0)idx.push(a,b,c);else idx.push(a,c,b)}
  const fitti=[] // where the triangles of the metre grid lie in the list: [first, past the last, first point, side]
  for(const {s,pos,lat,terra:t} of sides){
    fitti.push([idx.length,0,o,s])
    for(let r=0;r<ROWS;r++)for(let j=0;j<COLS;j++){
      const k=(r+1)*COLS+j,v=o+r*COLS+j
      position[3*v]=pos[3*k];position[3*v+1]=pos[3*k+1];position[3*v+2]=pos[3*k+2]
      uv[2*v]=lat[k];uv[2*v+1]=start+r
      if(j<INNER)tone[3*v]=mouth(pos[3*k],pos[3*k+2],start+r,s) // room for the plough's bank in snow (pendio.js)
      else if(onRiver){const g=greto(pos[3*k],pos[3*k+2]);if(g.e<8)tone[3*v]=-(1-smooth(.35,1.1,pos[3*k+1]-g.y))} // below 0: wet foot of a river bank
      for(let q=0;q<4;q++)terra[4*v+q]=t[4*k+q]
      if(j<COLS-1){
        const lo=j?k-1:k,hi=k+1
        cross(v,pos[3*hi]-pos[3*lo],pos[3*hi+1]-pos[3*lo+1],pos[3*hi+2]-pos[3*lo+2],
          pos[3*(k+COLS)]-pos[3*(k-COLS)],pos[3*(k+COLS)+1]-pos[3*(k-COLS)+1],pos[3*(k+COLS)+2]-pos[3*(k-COLS)+2],s)
      }else{
        const d=2*floor((start+r)*.5),a=vertex(d,s,EDGE-1),b=vertex(d,s,EDGE+1),c=vertex(d-2,s,EDGE),e=vertex(d+2,s,EDGE)
        cross(v,b.x-a.x,b.y-a.y,b.z-a.z,e.x-c.x,e.y-c.y,e.z-c.z,s)
      }
      if(r&&j){
        const a=v-COLS-1,b=v-COLS,c=v-1,e=v
        const D=(p,q)=>(position[3*p]-position[3*q])**2+(position[3*p+1]-position[3*q+1])**2+(position[3*p+2]-position[3*q+2])**2
        if(D(b,c)<=D(a,e)){tri(s,a,b,c);tri(s,b,e,c)}else{tri(s,a,b,e);tri(s,a,e,c)}
      }
    }
    fitti.at(-1)[1]=idx.length
    // In bands of twelve columns, two rows of which the card remembers: it works out .6 corners per triangle instead of .96. The same triangles.
    const righe=idx.slice(fitti.at(-1)[0]),fila=6*(COLS-1);let p=fitti.at(-1)[0]
    for(let c=0;c<fila;c+=72)for(let r=0;r<righe.length;r+=fila)for(let q=c;q<Math.min(c+72,fila);q++)idx[p++]=righe[r+q]
    const w=o+ROWS*COLS,primo=idx.length,mine=new Uint8Array(cr*outer),under=new Uint8Array(cr*outer)
    for(let r=0;r<cr;r++)for(let j=0;j<outer;j++){
      const d=start+2*r,i=EDGE+1+j,v=w+r*outer+j,p=vertex(d,s,i),q=field.node(d,s,i)
      // Ground beside another leg of the road is that leg's business: rows
      // from here lay up to 5 m over its pavement at the switchbacks.
      toRoad(p.x,p.z,near);mine[v-w]=near.r>900||Math.abs(near.d-d)<=40+1.2*near.r?1:0;under[v-w]=near.r<28?1:0
      position[3*v]=p.x;position[3*v+1]=p.y-dip(away(p.x,p.z));position[3*v+2]=p.z
      uv[2*v]=s*cuts[i];uv[2*v+1]=d
      field.at(d,s*cuts[i],p.x,p.y,p.z,out)
      terra[4*v]=128;terra[4*v+1]=Math.round(255*clamp(out.rock,0,1));terra[4*v+2]=Math.round(255*clamp(out.soil,0,1));terra[4*v+3]=Math.round(255*clamp(q.wood,0,1))
      const a=vertex(d,s,i-1),b=vertex(d,s,min(cuts.length-1,i+1)),c=vertex(d-2,s,i),e=vertex(d+2,s,i)
      cross(v,b.x-a.x,b.y-a.y,b.z-a.z,e.x-c.x,e.y-c.y,e.z-c.z,s)
      if(!r)continue
      if(j){
        const m=v-w,b=mine[m-outer]||mine[m-1],u=under[m-outer]&&under[m-1]
        if((b||mine[m-outer-1])&&!(u&&under[m-outer-1]))tri(s,v-outer-1,v-outer,v-1)
        if((b||mine[m])&&!(u&&under[m]))tri(s,v-outer,v,v-1)
      }
      else{
        const f=o+(2*r-2)*COLS+COLS-1,g=f+COLS,h=g+COLS
        tri(s,f,v-outer,g);tri(s,g,v-outer,v);tri(s,g,v,h)
      }
    }
    for(let t=primo;t<idx.length;t+=3)for(let e=0;e<3;e++){const a=idx[t+e],b=idx[t+(e+1)%3];if(a>=w||b>=w)orlo(min(a,b)*1048576+max(a,b),a,b)}
    for(const [k,[a,b]] of bordi){const p=floor((a-w)/outer),q=floor((b-w)/outer);if(a>=w&&b>=w&&p===q&&(p===0||p===cr-1&&start/CHUNK<built[1]))bordi.delete(k)} // (there the next chunk goes on)
    if(start/CHUNK>=built[1])for(let j=1,v=w-COLS;j<COLS;j++)bordi.set(-1-v-j,[v+j-1,v+j,9]) // (after the last one: down to the slope behind)
    o+=per
  }
  const at=(i,j,u,w,part)=>{ // between the corners of a cell
    // (a ninth between the rows lies on the bank as it is drawn, or it stood out of a river)
    if(part){const q=at(i,j,u,w),y=quota(q.x,q.z);return probe.r<74?{...q,y:y-.03}:q}
    if(!(u%1)&&!(w%1))return site(i+u,j+w)
    const a=site(i,j),b=site(i+1,j),c=site(i,j+1),e=site(i+1,j+1),x=(i+u)*CELL,z=(j+w)*CELL
    toRoad(x,z,probe)
    return {x,z,l:probe.l,d:probe.d,y:(a.y*(1-u)+b.y*u)*(1-w)+(c.y*(1-u)+e.y*u)*w}
  }
  // Station and offset of a corner, always counted from this stretch of the road. Half way to another leg the nearest point lies on that one:
  // with its station the shader took the cell for ground that is not loaded and left it out, while its depth stayed, and a strip of bare sky
  // ran through the wood below the summit of Whiteface.
  const suo=q=>{
    if(q.d>=start-CHUNK&&q.d<=start+2*CHUNK)return q
    let r=1e9,d=start,X=0,Z=0
    for(let k=0;k<=CHUNK;k+=2){const p=roadPoint(start+k,0,0),x=p.x,z=p.z,h=hypot(x-q.x,z-q.z);if(h<r){r=h;d=start+k;X=x;Z=z}}
    const b=roadPoint(d,1,0)
    return {d,l:(b.x-X)*(q.x-X)+(b.z-Z)*(q.z-Z)<0?-r:r}
  }
  for(const [i,j,u0,w0,size] of open){
    for(const [du,dw] of [[0,0],[1,0],[0,1],[1,1]]){
      const u=u0+du*size,w=w0+dw*size,q=at(i,j,u,w,size<1),v=o++,iu=Math.round(u),iw=Math.round(w)
      const gx=(site(i+iu+1,j+iw).y-site(i+iu-1,j+iw).y)/(2*CELL),gz=(site(i+iu,j+iw+1).y-site(i+iu,j+iw-1).y)/(2*CELL),l=hypot(gx,1,gz),t=hypot(gx,gz)
      position[3*v]=q.x;position[3*v+1]=q.y;position[3*v+2]=q.z
      normal[3*v]=-gx/l;normal[3*v+1]=1/l;normal[3*v+2]=-gz/l
      const e=suo(q);uv[2*v]=e.l;uv[2*v+1]=e.d
      const c=landCover(q.x,q.z),k=c&15,rock=smooth(.8,1.15,t),wood=k===0?1:k===5||k===7?.8:k===3?.3:k===1||k===6?(c>>4)/15:k===2?.12:0
      terra[4*v]=128;terra[4*v+1]=Math.round(255*rock);terra[4*v+2]=Math.round(255*smooth(.5,.85,t)*(1-rock));terra[4*v+3]=Math.round(255*wood*(1-alpine(q.y)))
    }
    idx.push(o-4,o-2,o-3,o-3,o-2,o-1)
    const P=3*i+Math.round(3*u0),Q=3*j+Math.round(3*w0),m=size<1?1:3,K=(x,z,h)=>-(((x+32768)*65536+z+32768)*4+h+(m>1?2:0))
    orlo(K(P,Q,0),o-4,o-3);orlo(K(P,Q+m,0),o-2,o-1);orlo(K(P,Q,1),o-4,o-2);orlo(K(P+m,Q,1),o-3,o-1)
  }
  // A skirt under every free edge. Rows, ten metre cells and their ninths run straight between different
  // corners, and through the slit between two of them one looked at the far ground below the hill.
  const gonna=[],sotto=new Map(),fondo=[],giu=(v,h)=>{let q=sotto.get(v);if(q===undefined){sotto.set(v,q=n+gonna.length);gonna.push(v);fondo.push(h)}return q}
  for(const [a,b,h=GONNA] of bordi.values()){const c=giu(a,h),e=giu(b,h);idx.push(a,b,c,b,e,c,a,c,b,b,c,e)}
  const largo=(A,q,f)=>{const B=new A.constructor(A.length+q*gonna.length);B.set(A);gonna.forEach((v,i)=>{for(let k=0;k<q;k++)B[q*(n+i)+k]=A[q*v+k]-(f&&k===1?fondo[i]:0)});return B}

  // From afar a metre of ground is a pixel or two: the same points with fewer triangles, in lists of their own (sottili; road.js chooses). What counts is
  // height as well as slope and kind of ground, for they colour it. The four edges stay, the neighbours are sewn to them.
  const intero=idx.length,thin=[],steps=[]
  const meno=fitti.map(([,,o])=>dirada(COLS,ROWS,(k,a,b)=>{
    const i=k%COLS,j=k/COLS|0;if(!i||!j||i===COLS-1||j===ROWS-1)return 1e9
    const K=3*(o+k),A=3*(o+a),B=3*(o+b),x=position[B]-position[A],y=position[B+1]-position[A+1],z=position[B+2]-position[A+2],L=x*x+y*y+z*z
    const t=L?clamp(((position[K]-position[A])*x+(position[K+1]-position[A+1])*y+(position[K+2]-position[A+2])*z)/L,0,1):.5,u=1-t
    let e=hypot(position[A]+t*x-position[K],position[A+1]+t*y-position[K+1],position[A+2]+t*z-position[K+2])
    e=max(e,.8*hypot(normal[A]*u+normal[B]*t-normal[K],normal[A+1]*u+normal[B+1]*t-normal[K+1],normal[A+2]*u+normal[B+2]*t-normal[K+2]))
    for(let q=0;q<4;q++)e=max(e,Math.abs(terra[4*(o+a)+q]*u+terra[4*(o+b)+q]*t-terra[4*(o+k)+q])*.0026)
    return max(e,.65*Math.abs(tone[A]*u+tone[B]*t-tone[K]))
  },LONTANI.map(d=>d*4e-4)))
  LONTANI.forEach((from,q)=>{
    const start=thin.length;let was=0
    fitti.forEach(([a,b,o,s],i)=>{for(;was<a;was++)thin.push(idx[was]);was=b;const l=meno[i][q];for(let k=0;k<l.length;k+=3)thin.push(o+l[k],o+l[k+(s>0?1:2)],o+l[k+(s>0?2:1)])})
    for(;was<intero;was++)thin.push(idx[was])
    steps.push([intero+start,thin.length-start,from])
  })
  const box=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
  for(let i=0;i<n;i++)for(let q=0;q<3;q++){box[q]=min(box[q],position[3*i+q]);box[q+3]=max(box[q+3],position[3*i+q])}
  const center=[0,1,2].map(q=>.5*(box[q]+box[q+3]))
  let radius=0
  for(let i=0;i<n;i++)radius=max(radius,hypot(position[3*i]-center[0],position[3*i+1]-center[1],position[3*i+2]-center[2]))
  return {position:largo(position,3,1),normal:largo(normal,3),uv:largo(uv,2),tone:largo(tone,3),terra:largo(terra,4),index:n+gonna.length<65536?new Uint16Array(idx):new Uint32Array(idx),sottili:n+gonna.length<65536?new Uint16Array(thin):new Uint32Array(thin),steps,center,radius}
}

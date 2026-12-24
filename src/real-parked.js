// Real routes: parked cars (STYLED placement on real places). Spots come
// from src/real-buildings.js: house drives (yard), the bays of the mapped
// parking lots and of the lidar pull-offs (src/piazzali.js) and the Whiteface
// summit loop bays (src/real-special.js). Leaf-season
// trailheads and overlooks are busier. The bodies are whatever the fleet
// loader returns (renderer.trafficData, lite .car packets): near by as pooled
// Motors, static, posed once, casting into the sun's shadow map (layer 0) and
// drawn with the traffic (layer 5), farther off in their melted forms (sosta.js),
// so that a lot is full from as far as it is seen.
import {Motor} from './motor.js'
import {Sosta,cerchi} from './sosta.js'
import {models,plateSeed,mano} from './fleet.js'
import {real,heading,random,roadPoint} from './route.js'
import {nearestD} from './real-buildings.js'
import {calpesto,sgombra} from './calpesto.js'
import {ingombri} from './ingombri.js'
import {segna,partiti} from './solchi.js'

// The seven bodies of the county, as often as they stand about; no: those the neighbours have already.
const TIPI=[['sedan',19],['trillium',10],['suv',27],['crew',20],['4',10],['3',9],['5',6]].map(([f,w])=>[models.findIndex(m=>m.file===f),w]).filter(q=>q[0]>=0)
const tipo=(h,no=[],giro=[])=>{ // giro: those farther round, each makes its kind rarer
  const L=TIPI.filter(q=>!no.includes(q[0])),K=(L.length?L:TIPI).map(([i,w])=>[i,w/(1+4*giro.filter(v=>v===i).length)]);let t=h*K.reduce((a,q)=>a+q[1],0)
  for(const [i,w] of K){if(t<w)return i;t-=w}
  return K[0][0]
}
// Never the same one next to itself, never more than two of one kind among five.
const pieni=(L,accanto)=>{const n={},no=[...accanto];for(const v of L)if((n[v]=(n[v]||0)+1)>1)no.push(v);return no}
// What stands in a lot upstate: three in four are white, black, grey or silver,
// as they are sold; blues and reds follow, orange is one in a hundred.
const COLOURS=[['#e4e4e0',23],['#101214',19],['#3b4046',15],['#a6aaae',12],['#1b2f57',7],['#2e5f97',3],['#9a1b1b',6],
  ['#511318',4],['#23402f',4],['#69775f',1.5],['#b2a488',2],['#4a3423',1.5],['#b4531b',.7],['#8da4b6',1.3]]
const pickColour=h=>{let t=h*100,i=0;while(i<COLOURS.length-1&&t>=COLOURS[i][1])t-=COLOURS[i++][1];return COLOURS[i][0]}
// Two cars in each other's way, with room for a door on either side.
const MEZZO={crew:[3.02,1.03],suv:[2.34,.93],trillium:[2.43,.92],3:[2.42,.94],5:[2.4,.96]}
// One row along the road: bumper to bumper .4 to 1.6 m, now and then the room of a car that has left.
function riga(r,rng,along){
  // (a pickup is a hand wider on either side: none beside a kerb, where the lane it leaves is three metres)
  const o=[],L=[],n=r.length,larghi=r[0].corsia?TIPI.map(q=>q[0]).filter(i=>models[i].file==='crew'):[];let e=r[0].d-2.9+.6*rng()
  for(const fine=r[n-1].d+2.9;;){
    const v=tipo(rng(),pieni(L.slice(-4),[...L.slice(-1),...larghi])),m=(MEZZO[models[v].file]??[2.42])[0],d=e+m;if(d+m>fine+.2)break
    let q=r[0];for(const b of r)if(Math.abs(b.d-d)<Math.abs(q.d-d))q=b
    if(rng()<q.busy){const p=roadPoint(d,q.l,0);o.push({x:p.x,y:q.y,z:p.z,d,yaw:along(d,q.l),bay:q,variant:v});L.push(v)}
    e+=2*m+.4+1.2*rng()}
  return o
}
export const meta=v=>(MEZZO[models[v]?.file]??[2.42])[0] // half its length
const urto=(a,b)=>{
  const [la,wa]=MEZZO[models[a.variant]?.file]??[2.42,.92],[lb,wb]=MEZZO[models[b.variant]?.file]??[2.42,.92],dx=b.x-a.x,dz=b.z-a.z
  const F=q=>[Math.sin(q.yaw),-Math.cos(q.yaw)],f=F(a),g=F(b),c=Math.abs(f[0]*g[0]+f[1]*g[1]),k=Math.abs(f[0]*g[1]-f[1]*g[0])
  for(const [u,v,p] of [[f[0],f[1],la+lb*c+wb*k+.3],[-f[1],f[0],wa+lb*k+wb*c+.22],[g[0],g[1],lb+la*c+wa*k+.3],[-g[1],g[0],wb+la*k+wa*c+.22]])if(Math.abs(dx*u+dz*v)>p)return false
  return true
}
function collect(root){
  if(root.userData.sosta)return root.userData.sosta
  const rng=random(0x51a7e+(real?.length|0)),spots=[]
  const add=(x,y,z,yaw,busy,lot)=>{if(rng()<busy)spots.push({x,y,z,yaw,lot})}
  // Along the road a parked car faces the way its own side drives; one in twelve does not.
  const along=(d,side)=>heading(d)+(side<0?Math.PI:0)+(rng()<.92?0:Math.PI)
  // drives and summit bays
  for(const c of root.userData.cars||[])add(c.x,c.y,c.z,c.yaw,c.busy??1,c.lot)
  // lots and pull-offs: the bays of src/piazzali.js, every wheel on the
  // pavement; along the road as the traffic of that side goes
  const file=[]
  for(const q of root.userData.posti||[]){
    if(q.yaw==null&&(q.fila||q.corsia)){const r=file[file.length-1],p=r?.[r.length-1];p&&p.l*q.l>0&&q.d>p.d&&q.d-p.d<7.5&&Math.abs(p.l-q.l)<.6?r.push(q):file.push([q]);continue}
    if(rng()<q.busy)spots.push({x:q.x,y:q.y,z:q.z,d:q.d,yaw:(q.yaw??along(q.d,q.l))+(q.yaw!=null&&rng()<.3?Math.PI:0),bay:q})}
  for(const r of file)spots.push(...riga(r,rng,along))
  // Nobody parks with a ruler: a hand to the side, half a metre along, a few
  // degrees askew, one in nine quite crooked.
  for(const s of spots){const f=[Math.sin(s.yaw),-Math.cos(s.yaw)],m=s.bay?.corsia?.3:1,a=s.variant!=null?0:(rng()-.5)*(s.bay?.8:.4),b=(rng()-.5)*(s.bay?.3:.16)*m;s.x+=f[0]*a-f[1]*b;s.z+=f[1]*a+f[0]*b;s.yaw+=(rng()<.5?-1:1)*(rng()<.11?.03+.04*rng():.016+.03*rng())*m}
  for(const s of spots)s.d??=nearestD(s.x,s.z).d
  // In road order, so that neighbours in the list are neighbours on the ground.
  spots.sort((a,b)=>a.d-b.d)
  const tenuti=[]
  for(const s of spots){
    const h=rng(),dritto=s.variant!=null
    // some have stood here for days
    const roll=rng(),days=(s.x*.317+s.z*.731)%1,age=days<0?days+1:days
    s.tint=pickColour(roll)
    // Never the same car twice side by side, and no two of one body and one
    // bright colour in a view; white, black and grey come as often as they do.
    const vicine=[];for(let j=tenuti.length-1;j>=0&&s.d-tenuti[j].d<60;j--){const r=Math.hypot(s.x-tenuti[j].x,s.z-tenuti[j].z);if(r<45)vicine.push([r,tenuti[j]])}
    vicine.sort((a,b)=>a[0]-b[0])
    const presso=vicine.filter(q=>q[0]<17),lato=presso.filter(q=>q[0]<4.5).map(q=>q[1].variant),giro=presso.map(q=>q[1].variant),pieno=pieni(presso.slice(0,4).map(q=>q[1].variant),lato)
    for(const [,v] of presso)if(v.compagno&&!pieno.includes(v.variant))pieno.push(v.variant) // (this one has one of its kind near by already)
    if(!dritto||lato.includes(s.variant))s.variant=tipo(h,pieno,giro)
    for(const [,v] of presso)if(v.variant===s.variant)v.compagno=s.compagno=true
    const doppio=([r,v])=>v.variant===s.variant&&v.tint===s.tint&&(r<9||!/^#(e4|10|3b|a6)/.test(s.tint))
    for(let k=1;k<14&&vicine.some(doppio);k++){s.tint=pickColour((roll+k*.618)%1)}
    // never two in one another's way: a shop's own stalls may lie on a mapped lot
    if(vicine.some(([r,v])=>r<7&&urto(s,v)))continue
    tenuti.push(s)
    s.leaves=.05+.34*age*age;s.dusty=.1+.75*age
    s.plate=plateSeed(s.d+s.x*.01,7)
  }
  return root.userData.sosta=posa(tenuti)
}
// From the middle to the front and to the rear axle, and half the track
const PASSI={sedan:[1.49,1.36,.8],suv:[1.345,1.345,.803],trillium:[1.44,1.435,.792],crew:[1.8465,1.8465,.862],3:[1.2,1.34,.84],4:[1.32,1.45,.88],5:[1.18,1.31,.82]}
export const passi=v=>PASSI[models[v]?.file]??PASSI.sedan
// Settle on what is drawn under the four wheels. The plane through them gives
// height, pitch and roll; where the ground is twisted two wheels sink by as much
// as the springs give. Where that is more than a hand's breadth, on a bank of more
// than 6.7 degrees along the car or 7 across it, or where the ground would reach
// into the bumpers, nobody leaves a car: the spot stays empty.
// the houses of the map, but for roofs on posts: nobody parks inside one
const dentro=(()=>{let L=null;return (x,z)=>{
  L??=(real.footprints||[]).filter(f=>!/canopy|roof|carport/.test(f.kind||'')).map(f=>{const X=f.p.map(q=>q[0]),Z=f.p.map(q=>q[1]);return [Math.min(...X),Math.max(...X),Math.min(...Z),Math.max(...Z),f.p]})
  for(const [x0,x1,z0,z1,p] of L){if(x<x0||x>x1||z<z0||z>z1)continue;let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}if(c)return true}
  return false}})()
function posa(spots){
  const Q=[]
  for(const s of spots){
    const [a,b,w]=passi(s.variant),fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),at=(u,v)=>{const q={x:s.x+fx*u-fz*v,z:s.z+fz*u+fx*v};Q.push(q);return q}
    s.w=[at(a,-w),at(a,w),at(-b,-w),at(-b,w),at(a+.75,0),at(-b-.8,0)]
    s.casa=s.w.some(q=>dentro(q.x,q.z))
  }
  calpesto(Q);sgombra()
  const nel=s=>{const f=Math.sin(s.yaw),g=-Math.cos(s.yaw),[m,w]=MEZZO[models[s.variant]?.file]??[2.42,.92];for(let i=0;i<ingombri.length;i+=3){const x=ingombri[i]-s.x,z=ingombri[i+1]-s.z,r=ingombri[i+2]+.1;if(Math.abs(x)<5&&Math.abs(z)<5&&Math.abs(x*f+z*g)<m+r&&Math.abs(z*f-x*g)<w+r)return true}return false}
  spots=spots.filter(s=>!nel(s));ingombri.length=0
  return spots.filter(s=>{
    const [a,b,w]=passi(s.variant),[p,q,r,t,n,m]=s.w,F=(p.y+q.y)/2,B=(r.y+t.y)/2,k=(F-B)/(a+b),h=(q.y+t.y-p.y-r.y)/(4*w),twist=Math.abs(p.y-q.y-r.y+t.y)/4
    s.y=F-k*a-.8*twist-.006;s.pitch=Math.atan(k);s.roll=Math.atan(h)
    s.ruote=[p.y-k*a+h*w,q.y-k*a-h*w,r.y+k*b+h*w,t.y+k*b-h*w].map(y=>y-s.y) // (the ground under each wheel above the plane of the car: front left, front right, rear left, rear right)
    // on a lot or a drive that is drawn at any distance, with every wheel
    s.pad=p.pad&&q.pad&&r.pad&&t.pad;s.w=null
    if(s.lot&&![p,q,r,t].every(v=>v.pad||v.via))return false // (the bays of the summit loop end where its blacktop ends)
    return !s.casa&&Math.abs(k)<.118&&Math.abs(h)<.125&&twist<.05&&n.y-s.y-k*(a+.75)<.17&&m.y-s.y+k*(b+.8)<.17
  })
}

export function realParked(scene,trafficData,u,common,root){
  const all=collect(root),da=TIPI.map(q=>q[0]).filter(v=>trafficData[v]);if(da.length)for(const t of all)if(!trafficData[t.variant])t.variant=da[Math.abs(Math.round(7*t.x+3*t.z))%da.length] // (a small machine has brought fewer bodies)
  const spots=all.filter(t=>trafficData[t.variant]),live=new Map(),pool=new Map(),sosta=new Sosta(scene,trafficData,u,common,spots)
  const release=(t,car)=>{car.removeFromParent();if(!pool.has(t.variant))pool.set(t.variant,[]);pool.get(t.variant).push(car);live.delete(t)}
  const stand=t=>{
    const car=pool.get(t.variant)?.pop()??new Motor(trafficData[t.variant],u,common,t.tint)
    car.setPaint(t.tint,mano(t.variant,t.tint))
    car.traverse(o=>{o.layers.set(5);o.layers.enable(0)})
    car.position.set(t.x,t.y,t.z)
    car.rotation.set(t.pitch,-t.yaw,t.roll,'YXZ')
    car.poseTraffic({parked:true,speed:0,travel:(t.d*7.3)%40,steer:0,brake:0,pitch:0,roll:0,plate:t.plate,grid:(t.plate%11),leaves:t.leaves,dusty:t.dusty},0,false)
    // Every tyre stands on its own ground and sinks in by a finger: where the ground is twisted two of them were cut off flat, a hand deep.
    for(const w of car.rims){const q=w.userData,y=(t.ruote?.[(w.position.z<0?0:2)+(w.position.x>0?1:0)]||0)-.012;q.rideOffset=Math.max(-.04,Math.min(.075,y));w.position.y=q.radius+q.rideOffset+q.hubShift}
    car.updateCalipers?.()
    if(car.params.rest)car.params.rest.value=1
    car.updateMatrixWorld(true)
    scene.add(car)
    live.set(t,car)
  }
  let R=0,x=1e9,z=1e9,round=[],orme=null
  // lines: height of the picture that is drawn. A whole car stands there before its melted form
  // begins to go (sosta.js) and stays until that covers it again; one comes per frame, the nearest
  // first, and only after a jump all of them. eye: the camera, where nobody else draws the lists.
  function update(s,lines=1080,plants=1,eye=null){
    const p=u.playerPos.value,r=cerchi(lines,plants),way=Math.hypot(p.x-x,p.z-z)
    let changed=false
    if(r[0]!==R||r[1]!==sosta.r?.[1]){R=r[0];sosta.radii(r);changed=true}
    if(changed||way>12){changed=true;x=p.x;z=p.z;round=spots.filter(t=>Math.hypot(t.x-x,t.z-z)<1.25*R+13)}
    for(const [t,car] of live)if(Math.hypot(t.x-p.x,t.z-p.z)>1.2*R){release(t,car);changed=true}
    for(let left=way>40?1e3:1;left>0;left--){
      let best=null,least=1.1*R
      for(const t of round){const d=Math.hypot(t.x-p.x,t.z-p.z);if(d<least&&!live.has(t)){least=d;best=t}}
      if(!best)break
      stand(best);changed=true
    }
    if(changed)sosta.fill(x,z,t=>live.has(t),13)
    if(u.snowCover.value>.01&&(way>12||!orme)){orme??=[...spots,...partiti(root.userData.posti,spots,heading)];segna(orme,p.x,p.z,(a,b)=>nearestD(a,b).dist)} // (their tracks in the snow: solchi.js, platz.js)
    if(eye)sosta.scelta(eye,p)
  }
  return {update,sosta,stand,drop:t=>release(t,live.get(t)),cars:live,get list(){return spots},get live(){return live.size}}
}

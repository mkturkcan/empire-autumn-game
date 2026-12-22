// Land cover for a real route, baked by tools/real-route.mjs from the cached
// OpenStreetMap polygons and the 3DEP surface. One byte per 10 m cell on a
// game-world grid (x east, z = -north): low nibble the class, high nibble
// the tree canopy density 0..15. Only data already in osm.json and the DEM
// is used. NLCD 2021 (30 m land cover and tree canopy %, when cached)
// measures the land OSM leaves unmapped; OSM stays the sharper overlay.
// A second grid gives the conifer share of the canopy (NLCD forest type).
//
//   0 wood      natural=wood, landuse=forest, or unmapped land (fallback)
//   1 lawn      residential/commercial/retail/grass/cemetery/park/recreation,
//               and the yard around every mapped building
//   2 field     meadow/farmland/orchard/heath, power-line clearings
//   3 rock      natural=bare_rock/scree/cliff, or DEM slope over ~50 deg
//   4 water     natural=water, waterway=riverbank, river/stream channels
//   5 wetland   natural=wetland
//   6 paved     building footprints, amenity=parking, other roads
//   7 alpine    above the treeline (krummholz and bare slabs)
import {utm} from './real-fetch.mjs'

export const COVER_CLASSES=['wood','lawn','field','rock','water','wetland','paved','alpine']
const STEP=10,PAD=1200

// NLCD class -> [cover class, conifer share 0..1]
const NLCD={11:[5,.3],21:[1,.35],22:[1,.3],23:[6,.3],24:[6,.3],31:[3,.5],41:[0,.12],42:[0,.88],43:[0,.5],52:[2,.4],71:[2,.3],81:[2,.3],82:[2,.3],90:[5,.6],95:[5,.3]}
export function bakeCover({osm,D,X,Y,Z,pre=0,post=0,toUTM,toGame,E0,N0,treeline=null,nlcd=null}){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(let i=0;i<X.length;i+=10){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
  x0=Math.floor((x0-PAD)/STEP)*STEP;z0=Math.floor((z0-PAD)/STEP)*STEP
  const w=Math.ceil((x1+PAD-x0)/STEP),h=Math.ceil((z1+PAD-z0)/STEP)
  const cls=new Uint8Array(w*h),dens=new Uint8Array(w*h).fill(255)   // 255: not yet decided
  const g=p=>{const [e,n]=utm(p.lat,p.lon);return toGame(e-E0,n-N0)}
  // even-odd scanline fill of a set of rings (game coordinates)
  const fill=(rings,fn)=>{
    const segs=[];let lo=Infinity,hi=-Infinity
    for(const r of rings)for(let i=1;i<r.length;i++){segs.push([r[i-1],r[i]]);lo=Math.min(lo,r[i][1]);hi=Math.max(hi,r[i][1])}
    const j0=Math.max(0,Math.floor((lo-z0)/STEP)),j1=Math.min(h-1,Math.ceil((hi-z0)/STEP))
    for(let j=j0;j<=j1;j++){
      const z=z0+(j+.5)*STEP,xs=[]
      for(const [[ax,az],[bx,bz]] of segs)if(az>z!==bz>z)xs.push(ax+(z-az)*(bx-ax)/(bz-az))
      xs.sort((a,b)=>a-b)
      for(let k=0;k+1<xs.length;k+=2){
        const a=Math.max(0,Math.ceil((xs[k]-x0)/STEP-.5)),b=Math.min(w-1,Math.floor((xs[k+1]-x0)/STEP-.5))
        for(let i=a;i<=b;i++)fn(j*w+i)
      }
    }
  }
  // a band of half-width r along a polyline
  const band=(pts,r,fn)=>{
    for(let k=1;k<pts.length;k++){
      const [ax,az]=pts[k-1],[bx,bz]=pts[k],len=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(len/(STEP/2)))
      for(let s=0;s<=steps;s++){
        const x=ax+(bx-ax)*s/steps,z=az+(bz-az)*s/steps,R=Math.ceil(r/STEP)
        const ci=Math.floor((x-x0)/STEP),cj=Math.floor((z-z0)/STEP)
        for(let dj=-R;dj<=R;dj++)for(let di=-R;di<=R;di++){
          const i=ci+di,j=cj+dj
          if(i<0||j<0||i>=w||j>=h)continue
          if(Math.hypot(x0+(i+.5)*STEP-x,z0+(j+.5)*STEP-z)<=r+STEP*.5)fn(j*w+i)
        }
      }
    }
  }
  const set=(c,d)=>k=>{cls[k]=c;dens[k]=d}
  const ringsOf=e=>e.type==='way'&&e.geometry?[e.geometry.map(g)]:e.type==='relation'?(e.members||[]).filter(m=>m.type==='way'&&m.geometry).map(m=>m.geometry.map(g)):[]
  const kindOf=t=>{
    if(!t)return null
    if(t.natural==='water'||t.waterway==='riverbank'||t.landuse==='reservoir'||t.landuse==='basin')return [4,0,9]
    if(t.building)return [6,0,8]
    if(t.amenity==='parking'||t.highway==='rest_area'||t.landuse==='railway')return [6,0,7]
    if(/^(bare_rock|scree|cliff|shingle|stone)$/.test(t.natural||''))return [3,1,6]
    if(/^(residential|commercial|retail|industrial|grass|cemetery|recreation_ground|village_green|religious|education|construction)$/.test(t.landuse||'')||/^(park|pitch|golf_course|playground|garden|sports_centre|marina|resort|camp_site)$/.test(t.leisure||'')||t.amenity==='grave_yard'||/^(school|place_of_worship)$/.test(t.amenity||''))return [1,3,5]
    if(/^(meadow|farmland|orchard|vineyard|farmyard|allotments|greenfield|brownfield)$/.test(t.landuse||'')||/^(heath|grassland|scrub|sand|beach)$/.test(t.natural||''))return [2,t.natural==='scrub'?6:1,4]
    if(t.natural==='wetland')return [5,3,3]
    if(t.natural==='wood'||t.landuse==='forest')return [0,15,2]
    return null
  }
  // 1. polygons, lowest priority first so the more specific ones win
  const polys=[]
  for(const e of osm.elements){
    const k=kindOf(e.tags);if(!k)continue
    if(e.type==='way'&&!(e.geometry&&e.geometry.length>3&&e.geometry[0].lat===e.geometry.at(-1).lat&&e.geometry[0].lon===e.geometry.at(-1).lon))continue
    const rings=ringsOf(e);if(rings.length)polys.push([k,rings])
  }
  polys.sort((a,b)=>a[0][2]-b[0][2])
  const mapped=new Uint8Array(w*h)
  for(const [[c,d],rings] of polys)fill(rings,k=>{cls[k]=c;dens[k]=d;mapped[k]=1})
  const conifer=new Float32Array(w*h).fill(.35)
  // nearest route point of every cell within 60 m (NLCD near the road, and
  // the shelf-road view below)
  const best=new Float32Array(w*h).fill(1e9),roadY=new Float32Array(w*h),roadI=new Int32Array(w*h)
  for(let i=pre;i<X.length-post;i+=4){
    const ci=Math.floor((X[i]-x0)/STEP),cj=Math.floor((Z[i]-z0)/STEP),R=6
    for(let dj=-R;dj<=R;dj++)for(let di=-R;di<=R;di++){
      const a=ci+di,b=cj+dj;if(a<0||b<0||a>=w||b>=h)continue
      const k=b*w+a,q=Math.hypot(x0+(a+.5)*STEP-X[i],z0+(b+.5)*STEP-Z[i])
      if(q<best[k]){best[k]=q;roadY[k]=Y?Y[i]:0;roadI[k]=i}
    }
  }
  // NLCD, with its grid shift fitted to the OSM water polygons
  let nl=null,fit=null
  if(nlcd?.cover){
    // Alignment check against OSM: share of OSM water cells that NLCD calls
    // open water, and of land cells it does not; route centreline read as
    // developed (the road itself) vs the same line shifted 150 m.
    const L=nlcd.cover;let wa=0,wn=0,la=0,ln=0
    for(let k=0;k<w*h;k+=7){if(!mapped[k]&&cls[k]!==4)continue;const [e,nn]=toUTM(x0+(k%w+.5)*STEP,z0+(Math.floor(k/w)+.5)*STEP),v=L.sample(e,nn);if(v==null)continue
      if(cls[k]===4){wn++;if(v===11)wa++}else{ln++;if(v!==11)la++}}
    const onRoad=off=>{let a=0,n=0;for(let i=pre;i<X.length-post;i+=20){const [e,nn]=toUTM(X[i]+off,Z[i]+off),v=L.sample(e,nn);if(v==null)continue;n++;if(v>=21&&v<=24)a++}return n?+(a/n).toFixed(2):0}
    fit={osmWaterIsNlcdWater:wn?+(wa/wn).toFixed(3):null,waterCells:wn,osmLandNotWater:ln?+(la/ln).toFixed(3):null,centrelineDeveloped:onRoad(0),at150mOff:onRoad(150)}
    if(process.env.NLCD_DEBUG){
      const gridN=new Uint8Array(w*h);for(let k=0;k<w*h;k++){const [e,nn]=toUTM(x0+(k%w+.5)*STEP,z0+(Math.floor(k/w)+.5)*STEP);gridN[k]=L.sample(e,nn)??0}
      globalThis.__nlcdDebug={w,h,gridN,cls:cls.slice()}}
    // within 30 m of the route the 30 m cells are mostly the road itself:
    // read them 35 m out, perpendicular to the road
    nl=k=>{
      let x=x0+(k%w+.5)*STEP,z=z0+(Math.floor(k/w)+.5)*STEP
      if(best[k]<30){const i=roadI[k],ux=x-X[i],uz=z-Z[i],q=Math.hypot(ux,uz)
        if(q>.5){x=X[i]+ux/q*35;z=Z[i]+uz/q*35}else{const hx=X[Math.min(X.length-1,i+2)]-X[Math.max(0,i-2)],hz=Z[Math.min(X.length-1,i+2)]-Z[Math.max(0,i-2)],hl=Math.hypot(hx,hz)||1;x=X[i]-hz/hl*35;z=Z[i]+hx/hl*35}}
      const [e,n]=toUTM(x,z),c=nlcd.cover.sample(e,n);if(c==null)return null
      // the conifer share from the 3x3 NLCD neighbourhood (90 m), so stands blend
      let cs=0,cn=0;for(const de of [-30,0,30])for(const dn of [-30,0,30]){const v=nlcd.cover.sample(e+de,n+dn);if(v!=null&&NLCD[v]&&(v===41||v===42||v===43||v===90)){cs+=NLCD[v][1];cn++}}
      return {c,can:nlcd.canopy?.sample(e,n)??null,conifer:cn?cs/cn:NLCD[c]?.[1]??.35}
    }
  }
  // 2. unmapped land: wood, thinned on steep ground and bared on cliffs and
  // above the treeline (DEM), the canopy guess OSM cannot give.
  const slope=new Float32Array(w*h),elev=new Float32Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,x=x0+(i+.5)*STEP,z=z0+(j+.5)*STEP
    const [e,n]=toUTM(x,z),c=D.sample(e,n),a=D.sample(e+5,n),b=D.sample(e,n+5),a2=D.sample(e-5,n),b2=D.sample(e,n-5)
    elev[k]=c??0
    if(c==null||a==null||b==null||a2==null||b2==null)continue
    slope[k]=Math.atan(Math.hypot((a-a2)/10,(b-b2)/10))*180/Math.PI
  }
  for(let k=0;k<w*h;k++){
    const m=nl?nl(k):null
    if(m)conifer[k]=m.conifer
    if(mapped[k]&&cls[k]!==0)continue
    const s=slope[k]
    if(m&&NLCD[m.c]){
      // measured: the class, and the canopy % as density (90 % = closed)
      let [c]=NLCD[m.c],dd=m.can==null?(c===0?13:2):Math.round(15*Math.min(1,m.can/90))
      if(mapped[k]){c=0;dd=Math.max(dd,11)}      // OSM wood stays wood
      if(c===5&&m.c===11)dd=0                      // NLCD-only open water: a marsh edge, no geometry
      if(c===0&&s>58&&dd<5)c=3                     // sheer ledges with little canopy
      if(treeline!=null){const t=Math.max(0,Math.min(1,(elev[k]-(treeline-110))/110));if(t>0){dd*=1-.8*t;if(t>.6)c=7}}
      cls[k]=c;dens[k]=Math.round(dd);continue
    }
    const base=mapped[k]?15:12
    // Catskill and Adirondack slopes hold their forest (hemlock, birch) up
    // to ~45 deg; ledges and slides take over on the sheer faces.
    if(s>58&&!mapped[k]){cls[k]=3;dens[k]=1;continue}
    let dd=base*(1-Math.max(0,Math.min(1,(s-45)/15))*.6)
    if(treeline!=null){
      const t=Math.max(0,Math.min(1,(elev[k]-(treeline-110))/110))
      if(t>0){dd*=1-.8*t;if(t>.6)cls[k]=7}
    }
    if(!mapped[k])cls[k]=cls[k]===7?7:0
    dens[k]=Math.round(dd)
  }
  // 3. lines: rivers and streams as open channels, other roads and drives
  // as paved strips, power lines as mown clearings.
  for(const e of osm.elements){
    const t=e.tags;if(e.type!=='way'||!t||!e.geometry)continue
    const pts=e.geometry.map(g)
    if(t.power==='line')band(pts,14,k=>{if(cls[k]===0||cls[k]===7){cls[k]=2;dens[k]=Math.min(dens[k],1)}})
    else if(/^(river)$/.test(t.waterway||''))band(pts,9,k=>{if(cls[k]!==6){cls[k]=4;dens[k]=0}})
    else if(/^(stream|canal)$/.test(t.waterway||''))band(pts,3,k=>{if(cls[k]===0)dens[k]=Math.min(dens[k],5)})
    else if(t.highway&&!/^(footway|path|steps|track|bridleway|cycleway|elevator|proposed|construction)$/.test(t.highway)){
      const r=/^(motorway|trunk|primary|secondary)/.test(t.highway)?7:/^(tertiary|residential|unclassified)/.test(t.highway)?5:3.5
      band(pts,r,k=>{if(cls[k]!==4){cls[k]=6;dens[k]=0}})
    }else if(t.highway==='track'||t.highway==='path')band(pts,1.5,k=>{if(cls[k]===0)dens[k]=Math.min(dens[k],8)})
  }
  // 4. yards: lawn around every building, a few yard trees further out;
  // shores open toward the water.
  const near=(test,R)=>{
    const out=new Float32Array(w*h).fill(1e9),r=Math.ceil(R/STEP)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      if(!test(j*w+i))continue
      for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){
        const a=i+di,b=j+dj;if(a<0||b<0||a>=w||b>=h)continue
        const q=Math.hypot(di,dj)*STEP;if(q<out[b*w+a])out[b*w+a]=q
      }
    }
    return out
  }
  const building=new Uint8Array(w*h)
  for(const [[c,,p],rings] of polys)if(p===8){fill(rings,k=>{building[k]=1});for(const r of rings)band(r,2,k=>{building[k]=1;cls[k]=6;dens[k]=0})}
  const yard=near(k=>building[k]===1,45),shore=near(k=>cls[k]===4,30)
  for(let k=0;k<w*h;k++){
    if(cls[k]===4||cls[k]===6||building[k])continue
    if(yard[k]<=22){cls[k]=cls[k]===3?3:1;dens[k]=Math.min(dens[k],1)}
    else if(yard[k]<=45&&cls[k]!==3)dens[k]=Math.min(dens[k],Math.round(3+(yard[k]-22)/23*7))
    if(shore[k]<=30)dens[k]=Math.min(dens[k],Math.round(2+shore[k]/30*6))
  }
  // 5. the open side of a shelf road: where the ground falls steeply away
  // below the road, the canopy within 60 m is thin (fill slopes, ledges,
  // trees rooted far below), so the view over the valley or the water opens.
  if(Y&&!nl){
    for(let k=0;k<w*h;k++){
      if(best[k]>60||cls[k]!==0)continue
      const drop=roadY[k]-elev[k],f=Math.max(0,Math.min(1,(drop-4)/10))*Math.max(0,Math.min(1,(slope[k]-24)/12))*(1-Math.max(0,(best[k]-40)/20))
      dens[k]=Math.round(dens[k]*(1-.75*f))
    }
  }
  const out=new Uint8Array(w*h),con=new Uint8Array(w*h)
  for(let k=0;k<w*h;k++){out[k]=(Math.min(15,dens[k]===255?12:dens[k])<<4)|cls[k];con[k]=Math.round(conifer[k]*255)}
  const stats={}
  for(let k=0;k<w*h;k++)stats[COVER_CLASSES[cls[k]]]=(stats[COVER_CLASSES[cls[k]]]||0)+1
  for(const c in stats)stats[c]=+(stats[c]/(w*h)*100).toFixed(1)
  if(fit)stats.nlcdFit=fit
  stats.conifer=+(conifer.reduce((a,b)=>a+b,0)/(w*h)).toFixed(2)
  return {x0,z0,step:STEP,w,h,data:out,conifer:con,stats,nlcd:!!nl}
}

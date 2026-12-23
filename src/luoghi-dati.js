// Real routes: which mapped building is which place, for the builders in
// real-luoghi.js. OpenStreetMap gives the footprint, position, use and name;
// how each place looks (k: the builder, c: its paint) is STYLED from general
// knowledge of the villages, lettering is generic, no logos. Buildings the map
// leaves unnamed get a plain trade word (Gifts, Cafe), never an invented name.
// Pure data on route.js, so the scenery worker can read it too: places that
// OSM knows only as a point (box) get a footprint here, before the trees,
// the yards and the houses read real.footprints.
import {real,roadPoint,heading,terrainHeight,towns,ranges,bridges,apron,clamp,PAVE,RAIL} from './route.js'
import {railKind} from './rails.js'
import {signAt,suVia,stradaNuova,roadSigns} from './sign-sites.js'
import cartelli,{viste} from './cartelli-dati.js'

// Paint in linear light. Tannersville calls itself the Painted Village in
// the Sky: its Main Street shop fronts wear three and four loud colours.
export const tinte={
  bianco:[.74,.73,.69],crema:[.7,.63,.47],burro:[.72,.6,.32],salvia:[.33,.4,.3],ardesia:[.24,.31,.38],grigio:[.44,.44,.42],
  rosso:[.34,.05,.035],vinaccia:[.19,.03,.035],verde:[.045,.13,.08],bosco:[.035,.08,.05],marrone:[.15,.09,.05],noce:[.095,.055,.032],
  turchese:[.06,.33,.34],viola:[.2,.08,.27],rosa:[.62,.23,.27],ocra:[.62,.34,.06],cielo:[.27,.45,.6],menta:[.35,.58,.42],arancio:[.62,.2,.045],blu:[.04,.078,.205],nero:[.03,.03,.03]
}
const T=tinte
const table={
  ny23a:[
    {k:'banco',at:[640,12.4],box:[19,6],t:'Farm stand'},
    {k:'bottega',at:[610,-30],t:'Rip & Wolf',c:[T.salvia,T.crema,T.vinaccia],roof:'gable'},
    {k:'biblioteca',at:[708,-29],t:'Palenville Branch Library',c:[T.bianco,T.bianco,T.verde]},
    {k:'locanda',at:[748,-51],t:'Griffin House',via:[768,-50],c:[T.burro,T.bianco,T.bosco]},
    {k:'locanda',at:[752,32],c:[T.bianco,T.bianco,T.nero],porch:2},
    {k:'bottega',at:[808,16],t:'Circle W',s:'General Store',c:[T.rosso,T.bianco,T.bosco],roof:'gable',porch:1},
    {k:'officina',at:[1002,23],t:'Pederson Automotive',c:[T.crema,T.bianco,T.blu]},
    {k:'posta',at:[1028,26],t:'Palenville NY 12463'},
    {k:'pensilina',at:[1052,15],t:'Mobil',c:[T.crema,T.bosco]},
    {k:'bottega',at:[1068,25],t:'Palenville Market',s:'Convenience Store',c:[T.grigio,T.bianco,T.blu],mat:'clap'},
    {k:'locanda',at:[7880,-28],t:'The Twilight Lodge',c:[T.noce,T.crema,T.bosco],lodge:1},
    {k:'stazione',at:[8090,38],t:'Mountain Top Historical Society',c:[T.crema,T.vinaccia,T.bosco]},
    {k:'officina',at:[8278,-15.6],box:[17,9.5],t:"Rory's",s:'Auto Repair',c:[T.bianco,T.bianco,T.rosso],old:1},
    {k:'posta',at:[8322,-16],t:'Haines Falls NY 12436'},
    {k:'pompieri',at:[9236,-20],t:'Haines Falls Fire Department'},
    {k:'stewart',at:[9480,54]},
    {k:'pensilina',at:[9498,33],t:"Stewart's",c:[T.crema,T.bosco]},
    {k:'officina',at:[10092,68],t:"Thorpe's GMC",c:[T.grigio,T.bianco,T.rosso],dealer:1},
    {k:'diner',at:[10346,-20],t:"Selena's Diner",c:[T.bianco,T.rosso]},
    {k:'bottega',at:[10520,-18],t:'Marshall & Sterling',s:'Insurance',c:[T.ardesia,T.bianco,T.nero],roof:'gable'},
    {k:'municipio',at:[10560,34],t:'Hunter Town Hall',c:[T.bianco,T.bianco,T.bosco]},
    // (Jessie's Harvest House closed in 2025: no name)
    {k:'locanda',at:[10824,-31],c:[T.marrone,T.crema,T.rosso],lodge:1},
    {k:'locanda',at:[10932,-27],t:'Snowed Inn',c:[T.cielo,T.bianco,T.blu]},
    {k:'motel',at:[10956,32],t:'Sun View Motel',c:[T.burro,T.bianco,T.arancio]},
    {k:'bottega',at:[11272,17],t:'Lucky Catskills',s:'Cafe',c:[T.menta,T.viola,T.burro]},
    {k:'chiesa',at:[11320,24],t:'Kaaterskill United Methodist Church',s:'5942 Main Street',c:[T.bianco,T.bianco,T.rosso]},
    {k:'bottega',at:[11344,26],t:'Twin Peaks',s:'Antiques',c:[T.turchese,T.crema,T.rosa]},
    {k:'bottega',at:[11378,-19],t:"Dabo's",s:'Smoke Shop',c:[T.ocra,T.vinaccia,T.turchese]},
    {k:'officina',at:[11404,26],t:"Thorpe's Pontiac-GMC",c:[T.bianco,T.bianco,T.blu]},
    {k:'mercato',at:[11426,-28],t:'Country K Supermarket',c:[T.crema,T.bosco]},
    {k:'pompieri',at:[11438,27],t:'Tannersville Fire Department',s:'Village Hall'},
    {k:'bottega',at:[11460,-18],t:'Catskills Candle Studio',c:[T.viola,T.burro,T.menta],fila:[['Catskills Candle Studio',null,11455],['Grafika','Art',11462]]},
    {k:'bottega',at:[11476,-21],t:'Lookout Gallery',c:[T.cielo,T.bianco,T.arancio],fila:[['Lookout Gallery',null,11472],['Catskills Resort','& Properties',11479]]},
    {k:'bottega',at:[11476,26],t:'Wellness Rx',s:'Pharmacy',c:[T.crema,T.verde,T.rosso]},
    {k:'locanda',at:[11498,25],t:"The Mansion House",c:[T.rosa,T.bianco,T.viola]},
    {k:'bottega',at:[11504,-25],t:'Kaaterskill Liquors',s:'Wine & Spirits',c:[T.vinaccia,T.burro,T.bosco]},
    {k:'bottega',at:[11530,16],t:'Hunter Foundation',c:[T.salvia,T.bianco,T.viola]},
    {k:'bottega',at:[11544,-21],t:'Rustic Mountain',s:'Antiques',c:[T.arancio,T.crema,T.blu]},
    {k:'bottega',at:[11548,25],t:"Maggie's Krooked Cafe",c:[T.burro,T.viola,T.turchese],fila:[["Maggie's Krooked Cafe",'& Juice Bar',11539],['The British Daily Market',null,11545],['Greene Acres','Real Estate',11551]]},
    {k:'bottega',at:[11566,-14],t:'Last Chance Tavern',c:[T.bosco,T.burro,T.vinaccia]},
    {k:'bottega',at:[11570,18],t:'Camp Catskill',c:[T.turchese,T.ocra,T.rosso],fila:[['Bones & Stones','Gifts',11570],['Camp Catskill','Outdoor Store',11573]]},
    {k:'bottega',at:[11574,-20],t:'Last Chance',s:'Restaurant',c:[T.rosso,T.crema,T.menta]},
    {k:'bottega',at:[11608,24],t:'General Store',c:[T.verde,T.burro,T.rosso],porch:1},
    {k:'bottega',at:[11614,-17],t:'Rip Van Winkle Bazaar',c:[T.cielo,T.vinaccia,T.burro]},
    {k:'bottega',at:[11640,30],t:'The Pantry on Main',c:[T.crema,T.turchese,T.viola]},
    {k:'bottega',at:[11648,-16],t:'Tannersville Laundromat',c:[T.menta,T.bianco,T.blu],fila:[['Thairapy','Hair Salon',11645],['Tannersville','Laundromat',11654]]},
    {k:'bottega',at:[11676,16],t:'Gifts & Crafts',c:[T.salvia,T.crema,T.arancio]},
    // past the end of the course, straight ahead at the finish
    {k:'teatro',at:[11753,27],n:'The Orpheum Performing Arts Center',t:'Orpheum',c:[T.crema,T.rosso]},
    {k:'bottega',at:[11780,16],n:'Millennium Building',t:'Millennium Building',c:[T.ardesia,T.bianco,T.ocra]},
    {k:'posta',at:[11825,18],n:'US Post Office',t:'Tannersville NY 12485'},
    {k:'pompieri',at:[608,117],n:'Palenville Fire Department',t:'Palenville Fire Department'}
  ],
  ny9n:[
    {k:'motel',at:[2660,18],t:"Northward Ho'",c:[T.bianco,T.verde,T.verde]},
    {k:'locanda',at:[3582,32],t:'The Algonquin',s:'Restaurant',c:[T.bianco,T.bianco,T.verde]},
    {k:'marina',at:[3674,26],t:"Chic's Marina",c:[T.ardesia,T.bianco]},
    {k:'locanda',at:[4002,16],t:"Carey's Lakeside Cottages",c:[T.bianco,T.bianco,T.verde]},
    {k:'banco',at:[4284,-12.4],box:[19,6],t:'Farm stand'},
    {k:'chiesa',at:[4674,39],t:'Bolton Historical Museum',s:'4924 Lake Shore Drive',c:[T.bianco,T.bianco,T.rosso]},
    {k:'biblioteca',at:[4712,17],t:'Visitor Center',s:'Bolton Landing',c:[T.marrone,T.crema,T.bosco],small:1},
    {k:'bottega',at:[4732,-20],t:'Bolton Landing Brewing Co.',c:[T.ardesia,T.bianco,T.arancio]},
    {k:'marina',at:[4768,105],t:'Bolton Landing Marina',riva:1,c:[T.grigio,T.blu]},
    {k:'chiesa',at:[4796,-77],t:'Blessed Sacrament Catholic Church',s:'7 Goodman Street',segno:4816,c:[T.crema,T.bianco,T.noce],mat:'stone'},
    {k:'bottega',at:[4810,-17],t:'Gifts & Souvenirs',c:[T.bianco,T.blu,T.rosso]},
    {k:'banca',at:[4838,-22],t:'Bank',c:[T.crema,T.verde]},
    {k:'municipio',at:[4884,-51],t:'Bolton Town Hall',c:[T.bianco,T.bianco,T.bosco]},
    {k:'bottega',at:[4916,-26],t:'Gifts & Books',c:[T.bosco,T.crema,T.rosso]},
    {k:'biblioteca',at:[4926,20],t:'Bolton Free Library',c:[T.bianco,T.bianco,T.verde],mat:'stone'},
    {k:'bottega',at:[4928,-20],t:'Ice Cream',c:[T.rosa,T.bianco,T.turchese]},
    {k:'bottega',at:[4956,-15],t:'Outfitters',c:[T.ardesia,T.bianco,T.ocra]},
    {k:'bottega',at:[4972,-22],t:'Bolton Beans',s:'Cafe',c:[T.burro,T.bianco,T.vinaccia]},
    {k:'chiesa',at:[5006,-58],c:[T.bianco,T.bianco,T.rosso]},
    {k:'mercato',at:[5040,73],t:'Tops',s:'Supermarket',c:[T.crema,T.bosco]},
    {k:'posta',at:[5236,51],t:'Bolton Landing NY 12814'},
    {k:'pompieri',at:[5258,-24],t:'Bolton Volunteer Fire Company',s:'Station 1'},
    {k:'stewart',at:[5268,34]},
    // the map has the shop and the loop of the drive, not the pumps inside it
    {k:'pensilina',at:[5264,11.2],box:[11,5.6],t:"Stewart's",c:[T.crema,T.bosco]},
    {k:'marina',at:[5318,128],n:'Sawmill Bay Marina',t:'Sawmill Bay Marina',riva:1,c:[T.ardesia,T.blu]}
  ],
  ny86:[
    {k:'biblioteca',at:[110,17],t:'Wilmington E. M. Cooper Memorial Public Library',s:'Visitors Bureau',c:[T.noce,T.crema,T.bosco],lodge:1},
    {k:'bottega',at:[328,-42],t:'Unicorn Square',via:[341,-47],c:[T.ardesia,T.bianco,T.viola],roof:'gable'},
    {k:'posta',at:[352,-36],t:'Wilmington NY 12997'},
    {k:'motel',at:[416,-59],t:'Mountain Brook Lodge',c:[T.noce,T.crema,T.bosco]},
    {k:'motel',at:[486,-23],t:'Birch Tree Lodge',c:[T.crema,T.bosco,T.bosco]},
    {k:'bottega',at:[514,-17],t:'Fly Shop',c:[T.noce,T.crema,T.rosso],roof:'gable',porch:1},
    {k:'bottega',at:[610,-48],t:'Adirondack Chocolates',via:[604,-39],c:[T.marrone,T.crema,T.rosa],roof:'gable'},
    {k:'locanda',at:[578,88],n:"Pourman's Tap House",t:"Pourman's Tap House",c:[T.noce,T.crema,T.rosso],lodge:1},
    {k:'motel',at:[668,48],t:'Adirondack Spruce Lodge',c:[T.noce,T.crema,T.bosco]},
    {k:'gelati',at:[794,-24],t:'Whitebrook Dairy Bar',c:[T.bianco,T.rosso]},
    {k:'motel',at:[892,53],t:'Alpine Country Inn',s:'& Suites',c:[T.crema,T.noce,T.rosso],alpine:1},
    {k:'locanda',at:[916,-60],t:'North Pole Inn',c:[T.bianco,T.rosso,T.verde]},
    {k:'gelati',at:[1021,17.5],box:[13,8],t:'A&W',s:'Restaurant',c:[T.crema,T.bosco]},
    {k:'locanda',at:[2153,24],box:[21,11],t:'Wilderness Inn',s:'Restaurant & Bar',via:[2170,33],c:[T.noce,T.crema,T.rosso],lodge:1},
    {k:'locanda',at:[3820,41],t:'The Hungry Trout',s:'Restaurant & Motor Inn',c:[T.marrone,T.crema,T.bosco],lodge:1},
    {k:'banco',at:[4333,12.4],box:[19,6],t:'Farm stand'},
    {k:'motel',at:[5171,-110],n:'Ledgerock at Whiteface',t:'Ledgerock',s:'AT WHITEFACE',c:[T.noce,T.crema,T.bosco]},
    {k:'locanda',at:[5060,57],t:'The Inn at Whiteface',via:[5079,62],c:[T.ardesia,T.bianco,T.nero],lodge:1},
    {k:'gola',at:[7580,23],t:'High Falls Gorge',s:'Waterfalls',c:[T.noce,T.crema,T.bosco]}
  ],
  ny218:[
    // 237 Hudson Street: one civic block, the post office and four shops in it
    {k:'bottega',at:[0,22],t:'Cornwall-on-Hudson Post Office',c:[T.crema,T.bianco,T.bosco],mat:'brick',fila:[['United States Post Office','Cornwall-on-Hudson NY 12520',-3],['CK Beauty',null,-11],['Chez Ana','Ice Cream',-15],['Step By Step','Dance Studio',-22],['Paper Heart Pixie','Gifts',-27]]},
    {k:'bottega',at:[-37,19],n:'Hudson Valley Gallery',t:'Hudson Valley Gallery',c:[T.grigio,T.bianco,T.nero]},
    {k:'pompieri',at:[44,19],t:'Storm King Engine Company No. 2'},
    {k:'chiesa',at:[152,-34],t:'Cornwall Presbyterian Church',s:'222 Hudson Street',c:[T.bianco,T.bianco,T.rosso]},
    {k:'bottega',at:[200,21],t:'My Valet',s:'Dry Cleaners',c:[T.grigio,T.bianco,T.blu]},
    {k:'bottega',at:[268,12],t:'Deli & Grocery',c:[T.crema,T.bosco,T.rosso]},
    {k:'bottega',at:[290,15],t:'Barber Shop',c:[T.bianco,T.blu,T.rosso]},
    {k:'bottega',at:[356,-23],t:'Village Pizzeria',s:'& Restaurant',c:[T.crema,T.rosso,T.verde],mat:'brick'},
    {k:'bottega',at:[414,-22],t:'Hardware',c:[T.grigio,T.bianco,T.rosso],mat:'brick'},
    {k:'bottega',at:[442,19],t:'Las Margaritas',c:[T.ocra,T.bosco,T.rosso]},
    {k:'bottega',at:[446,-22],t:'Cafe',c:[T.ardesia,T.bianco,T.ocra]},
    {k:'bottega',at:[478,-13],t:'Antiques',c:[T.bosco,T.crema,T.vinaccia]},
    {k:'officina',at:[516,-34],t:'Village Auto Repair',c:[T.crema,T.bianco,T.rosso]},
    {k:'banco',at:[880,-12.4],box:[19,6],t:'Farm stand'}
  ],
  whiteface:[{k:'casello',at:[0,14]}]
}
// Shops that OpenStreetMap knows by name but that have no entry above: the houses'
// own builder makes the front (real-buildings.js), the board says who is really there.
const nomi={
  ny23a:[[776,-26,'Guys N Gals Salon'],[11684,-20,'Tabla Restaurant'],[11699,-13,"Pancho's Villa"],[11702,16,'Shandaken Bake'],[11714,-22,'Tannersville Works'],[11720,18,'Catskill Mountain Foundation Gifts'],[11729,-22,'Tannersville Antiques'],[11762,-16,'Tannersville Pop-Up Market'],[11789,21,'Fortune Garden'],[11831,-10,"Mama's Boy Burgers"]],
  ny86:[[-211,16,'Little Super Market']],
  ny218:[[-121,-17,'Storm King Lounge and Fare'],[-85,39,'Storm King Adventure Tours']]
}[real?.id]||[]
// Masonry parapets instead of steel: all of Whiteface's guarded edges, the
// Storm King Highway outside the village, two old bridges in the clove, the
// granite-faced arch bridge of 1935 over the Ausable in Wilmington. The
// masonry itself is built in muretti.js; road.js only leaves the rail out.
const ponti={ny23a:[[3643,3693],[6046,6064]],ny86:[[140,229]]}[real?.id]||[]
// The steel guide rail of a run: the parks' weathering box beam by rule,
// galvanized W-beam where a run was rebuilt, and here and there an old stretch
// of three-strand cable. One kind per run, STYLED. road.js builds the first
// two, arredo.js the cable.
const corse={}
export function corsa(d,s){
  const v=corse[s]??=(()=>{const o=[];let k=null;for(let q=-(real?.pre||0);q<=real.length+200;q+=2){const on=railKind(q,s)===1&&!ranges(q,bridges,3)&&!muro(q,s);if(!on)k=null;else if(k)k[1]=q+2;else o.push(k=[q,q+2])}return o})()
  return v.find(c=>d>=c[0]&&d<c[1])
}
export function tipoRail(d,s){
  if(!real||real.id==='ny218'||railKind(d,s)!==1||muro(d,s))return null
  const c=corsa(d,s);if(!c)return 'box'
  const n=c[1]-c[0],h=hash(c[0]*.7,s+4)
  return n<20?'box':h<.32&&n<=420?'w':h<.5&&n>=40&&n<=420?'fune':'box'
}
export const muro=(d,s)=>!!real&&railKind(d,s)===1&&(!!real.walls||real.id==='ny218'&&!ranges(d,towns)||!!ranges(d,ponti,3))
export const luoghi=[]
// where the village walks want a street lamp: [d,side,x,y,z], filled by real-yard.js
export const lampioni=[]
// benches and planters on the walk: [d,side,x,z,height,which model,0..1], filled by real-yard.js, set by paese.js
export const sedili=[]
// where cars turn in over the kerb: [d0,d1,side], filled by real-yard.js and
// real-luoghi.js, read by cordoli.js
export const varchi=[]
// the sidewalks, 2 m a piece: [d,side,height of the inner edge at d,at d+2];
// real-yard.js lays them, cordoli.js joins them to the kerb
export const marciapiedi=[]
const centre=p=>{let x=0,z=0;for(const q of p){x+=q[0];z+=q[1]}return [x/p.length,z/p.length]}
// d as fps.mjs lists it (nearest road sample), l along that sample's right
const far=(f,[d,l])=>{const q=centre(f.p),c=roadPoint(d,l,0);return Math.hypot(q[0]-c.x,q[1]-c.z)}
function claim(){
  if(!real?.footprints)return
  const list=table[real.id]||[]
  // a name on the map is certain; positions only settle the rest
  for(const s of list)if(s.n){const f=real.footprints.find(f=>f.name===s.n&&!f.luogo&&(s.n!=='US Post Office'||f.d==null&&far(f,s.at)<60));if(f){f.luogo=s;luoghi.push(f)}}
  for(const s of list){
    if(s.n)continue
    const [d,l]=s.at
    if(s.box){
      const [w,h]=s.box,a=heading(d),c=roadPoint(d,l,0),fx=Math.sin(a),fz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a)
      const p=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([u,v])=>[c.x+fx*u+rx*v,c.z+fz*u+rz*v])
      const g=[-w/2,0,w/2].flatMap(u=>[-h/2,h/2].map(v=>terrainHeight(d+u,l+v)))
      real.footprints.push({p,g0:Math.min(...g),g1:Math.max(...g),kind:'yes',name:s.t,luogo:s,d})
      luoghi.push(real.footprints[real.footprints.length-1])
      continue
    }
    const c=roadPoint(d,l,0);let best=null,m=22*22
    for(const f of real.footprints){if(f.luogo)continue;const q=centre(f.p),e=(q[0]-c.x)**2+(q[1]-c.z)**2;if(e<m){m=e;best=f}}
    if(best){best.luogo=s;luoghi.push(best)}
  }
  for(const [d,l,t] of nomi){const c=roadPoint(d,l,0);let best=null,m=9*9;for(const f of real.footprints){if(f.luogo||f.name)continue;const q=centre(f.p),e=(q[0]-c.x)**2+(q[1]-c.z)**2;if(e<m){m=e;best=f}};if(best){best.name=t;best.bottega=1}}
  // A place set back from the road that no mapped drive reaches gets one
  // straight in beside the house (STYLED). It joins the list of side roads, so
  // that the asphalt, the trees, the grass, the poles and the rails all know it.
  for(const {via} of list)if(via){
    const [d,l]=via,n=Math.ceil(Math.abs(l)/3),pts=[]
    for(let i=0;i<=n;i++){const q=l*i/n,p=roadPoint(d,q,0);pts.push([p.x,terrainHeight(d,q),p.z,Math.abs(q)])}
    ;(real.stubs??=[]).push({kind:'service',surface:null,w:5,pts});stradaNuova(real.stubs[real.stubs.length-1])
  }
}
claim()

// is a point clear of footprints, side roads and lots?
let vuoto=null
export const libero=(x,z,pad)=>{
  const S=20;if(!vuoto){
    vuoto=new Map();const put=(x,z,r)=>{const key=Math.floor(x/S)*65536+Math.floor(z/S);if(!vuoto.has(key))vuoto.set(key,[]);vuoto.get(key).push(x,z,r)}
    for(const s of real?.stubs||[])for(const q of s.pts)put(q[0],q[2],s.w/2+.6)
    for(const f of real?.footprints||[])for(let i=0;i<f.p.length;i++){const a=f.p[i],b=f.p[(i+1)%f.p.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let j=0;j<n;j++)put(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,1.2)}
  }
  const i=Math.floor(x/S),j=Math.floor(z/S);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=vuoto.get((i+a)*65536+j+b);if(l)for(let q=0;q<l.length;q+=3)if(Math.hypot(x-l[q],z-l[q+1])<l[q+2]+pad)return false}
  return true
}

// The wooden pole line. OpenStreetMap has no distribution lines along these
// six roads, so pole positions are STYLED: common New York practice (40 to
// 48 m spans, a step behind the shoulder), on the side where the ground is
// gentler; none on the cliffs, the lakes pass or the mountain highway.
// from, to (m along the road), phases of the primary
const linee={ny23a:[[30,2050,3],[6880,11650,3]],ny9n:[[20,9560,3]],ny86:[[20,11560,3]],ny73:[[20,2080,1],[6300,7560,1]],ny218:[[20,1660,3],[8950,9930,1]]}
const hash=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
let posati=null
// From how many of twelve places on the way to it, 60 to 16 m before, does something thin at x, z stand before the
// board at d, l that is w wide? (v: the lane that reads it)
const davantiA=(x,z,[d,l,w,v])=>{
  let n=0;const a=roadPoint(d,l-w/2-.14,0),b=roadPoint(d,l+w/2+.14,0)
  for(let r=60;r>=16;r-=4){
    const e=roadPoint(d-v*r,v*1.83,0),X=x-e.x,Z=z-e.z,ax=a.x-e.x,az=a.z-e.z,bx=b.x-e.x,bz=b.z-e.z
    if((ax*Z-az*X)*(X*bz-Z*bx)>0&&X*(ax+bx)+Z*(az+bz)>0&&Math.hypot(X,Z)<Math.hypot(ax+bx,az+bz)/2)n++}
  return n
}
// ... and before which of all the boards a driver reads, the one it hides longest (0 to 12)?
let tavole=null
export const copre=(x,z,d)=>{
  tavole??=[...roadSigns.map(s=>[s.d,s.x,2*s.half,s.verso===-1?-1:1]),...(cartelli[real.id]||[]).filter(k=>k[0]!=='tavoli').flatMap(([k,d,s])=>[[d,s*(PAVE+2.6+apron(d,s)),2.4,1],...(k==='via'?[[d+7,s*(PAVE+3+apron(d+7,s)),1.6,1]]:[])]),...(viste[real.id]||[]).map(k=>[...k,1])]
  return tavole.reduce((n,b)=>Math.abs(b[0]-d)<62?Math.max(n,davantiA(x,z,b)):n,0)
}
export function pali(){
  if(posati)return posati
  posati=[]
  for(const [d0,d1,ph] of linee[real?.id]||[]){
    // the gentler side, decided per 400 m; the line crosses the road between
    const cost=(d,s)=>{let c=0;for(let e=0;e<400;e+=40){const q=Math.min(d+e,real.length-2),l=s*(PAVE+2.3),h=terrainHeight(q,l)-roadPoint(q,l,0).y;c+=Math.abs(h)+(railKind(q,s)?1.2:0)+Math.max(0,terrainHeight(q,s*(PAVE+7))-roadPoint(q,0,0).y-2.5)*.6}return c}
    // beside a parking lot the line keeps its course, a pole at either end; only
    // where that is too far a span (dietro) one stands behind it
    const posto=(q,side,dietro)=>{
      if(q<8||q>real.length-8||ranges(q,bridges,7)||[-4,-2,0,2,4].some(t=>signAt(2*Math.round(q/2)+t)?.side===side))return null
      const lot=apron(q,side);if(lot>.8&&!dietro)return null
      for(const o of [2.1,2.9,3.8]){
        const l=side*(Math.max(PAVE+o,railKind(q,side)?RAIL+1.3:0)+lot),p=roadPoint(q,l,0),y=terrainHeight(q,l)
        if(libero(p.x,p.z,.5)&&!suVia(p.x,p.z,.3)&&Math.abs(y-p.y)<=4.2)return {d:q,l,x:p.x,z:p.z,y,r:p.y,h:clamp(10.6+Math.max(0,p.y-y)*.8,10.6,13)}}
      return null}
    const line=[];let side=0,seg=-1
    for(let d=d0;d<=Math.min(d1,real.length-8);){
      const g=Math.floor((d-d0)/400);if(g!==seg){seg=g;const a=cost(d,-1),b=cost(d,1);side=!side?(a<b?-1:1):(side<0?a>b+9:b>a+9)?-side:side}
      let best=null
      for(let e=0;e<=16&&!best;e+=2)for(const q of e?[d+e,d-e]:[d])if(best=posto(q,side))break
      if(!best&&apron(d,side)>.8){for(let e=18;e<=34&&!best;e+=2)best=posto(d+e,side);for(let e=0;e<=16&&!best;e+=2)for(const q of e?[d+e,d-e]:[d])if(best=posto(q,side,true))break}
      if(best)line.push(best)
      d=(best?best.d:d)+41+6*hash(d,1)
    }
    // none in the lay-by of a farm stand: that one moves to the nearer end
    for(const f of luoghi)if(f.luogo.k==='banco')line.forEach((p,i)=>{const [d,l]=f.luogo.at;if(p.l*l<0||p.d<d-15.8||p.d>d+14.8)return
      for(const e of [0,2,4,6])for(const q of [d-16.2-e,d+15.2+e].sort((a,b)=>Math.abs(a-p.d)-Math.abs(b-p.d))){const n=posto(q,Math.sign(l));if(n){line[i]=n;return}}})
    // none before a board: a pole that hides one for more than a sixth of the way goes to the best spot within 18 m
    // (and one that stands far out in a yard, where a drive may want to pass, comes back beside the road if it can)
    line.forEach((p,i)=>{let k=copre(p.x,p.z,p.d);const s=Math.sign(p.l);let fuori=Math.abs(p.l)>PAVE+3.5&&!railKind(p.d,s)&&apron(p.d,s)<.1;if(k<3&&!fuori)return
      for(let e=2;e<=18;e+=2)for(const q of [p.d+e,p.d-e]){const n=(k||fuori)&&posto(q,s);if(!n||Math.abs(n.l)>Math.abs(p.l)-(fuori?.7:-.1)||i&&n.d-line[i-1].d<24||i<line.length-1&&line[i+1].d-n.d<24)continue;const c=copre(n.x,n.z,n.d);if(fuori?c<3:c<k){k=c;fuori=false;line[i]=n}}})
    posati.push({line,ph})
  }
  return posati
}

// Ground that trees, boulders and brush keep off (scatter.js): the forecourts
// between the road and the places above, and the trimmed strip of the wires.
const BIN=24
let zone=null
export const accanto=(x,z,d0,w)=>{let m=1e18,b=d0;for(let d=d0-w;d<=d0+w;d+=2){const c=roadPoint(d,0,0),e=(c.x-x)**2+(c.z-z)**2;if(e<m){m=e;b=d}}const a=heading(b),c=roadPoint(b,0,0);return [b,(x-c.x)*Math.cos(a)+(z-c.z)*Math.sin(a)]}
// the open ground of a place, from the road to its front: [d0,d1,l0,l1]
export function davanti(f){
  const q=f.p.map(p=>accanto(p[0],p[1],f.luogo.at[0],90)),s=q[0][1]<0?-1:1,ds=q.map(v=>v[0]),ls=q.map(v=>v[1]*s),l=Math.min(...ls),lot=/stewart|mercato|gelati|diner/.test(f.luogo.k),a=l>44&&!lot&&!(f.luogo.k==='motel'&&l<75)?l-26:0,m=lot?11:5
  return [Math.min(...ds)-m,Math.max(...ds)+m,s>0?a:-(l+5),s>0?l+5:-a]
}
function sgombra(){
  zone=new Map();const put=(d0,d1,l0,l1,filo=0)=>{for(let i=Math.floor(d0/BIN);i<=Math.floor(d1/BIN);i++){if(!zone.has(i))zone.set(i,[]);zone.get(i).push(d0,d1,l0,l1,filo)}}
  for(const f of luoghi){put(...davanti(f));if(f.luogo.via){const [d,l]=f.luogo.via;put(d-4.5,d+4.5,Math.min(0,l-4),Math.max(0,l+4))}}
  // before every board the last 36 m are open: the driver reads it from there
  for(const [k,d,s] of cartelli[real.id]||[])if(k!=='tavoli')put(d-36,d+12,s>0?PAVE:-PAVE-5.4,s>0?PAVE+5.4:-PAVE)
  for(const {line} of pali())for(let i=0;i<line.length;i++){
    const o=line[i];put(o.d-3.5,o.d+3.5,o.l-1.25,o.l+1.25,1);if(!i)continue
    const a=line[i-1],b=line[i],L=Math.hypot(b.x-a.x,b.z-a.z);if(L>120)continue
    for(let t=0;t<L;t+=5){const [d,l]=accanto(a.x+(b.x-a.x)*t/L,a.z+(b.z-a.z)*t/L,a.d+(b.d-a.d)*t/L,14);put(d-3.5,d+3.5,l-1.25,l+1.25,1)}
  }
}
// (stones may lie under the wires: fili=false asks only for the places)
export const piazza=(d,l,fili=true)=>{
  if(!real)return false
  if(!zone)sgombra()
  const z=zone.get(Math.floor(d/BIN));if(z)for(let i=0;i<z.length;i+=5)if(d>z[i]&&d<z[i+1]&&l>z[i+2]&&l<z[i+3]&&(fili||!z[i+4]))return true
  return false
}

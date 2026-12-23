// The garage as data: every choice, what it is called, when it opens, how an
// order is stored, shared as a short text, checked and drawn at random. Nothing
// here knows the page, the renderer or three.js: the garage page, the race
// (rivals order from the same lists), the private drive and the tests read it.

const {round,min,max,floor}=Math
const clamp=(v,a,b)=>min(b,max(a,v))

// --- Paint ----------------------------------------------------------------
// The chart follows the year in Upstate New York. Every name is a real place, a
// tree or a stone of the state; the colour is what it looks like in that season.
// [name, colour, finish, flake, second colour of a pearl, level]
export const chart=[
  ['October',[
    ['Kaaterskill Maple','#8e1c12',1,.45],['Sugar Maple','#b5300e',1,.4],['Hunter Orange','#d4570c',0],['Olana Sunset','#c4491c',2,.5,'#e8a23a'],
    ['Goldenrod','#f2a218',0],['Tug Hill Tamarack','#b98a1e',1,.6],['Oak after Frost','#6b3a1d',1,.5],['Cider Mill','#a9571b',1,.55],['Cranberry Lake','#6f1223',1,.5]]],
  ['November',[
    ['Catskill Bluestone','#46525e',1,.45],['Storm King Granite','#5c5550',1,.55],['Hudson Fog','#9ba3a8',1,.4],['Marcy Anorthosite','#6d747b',1,.7],
    ['Titanium','#626a76',1,.6],['Black Dome','#0b0c0f',0],['Concord Grape','#3a1745',2,.5,'#2f5fc4'],['Bare Birch','#cfc8b8',0],['Leaf Litter','#4d3524',4]]],
  ['Winter',[
    ['Whiteface Snow','#e6e8e8',0],['Porcelain','#d6d3cc',1,.25],['Mirror Lake Ice','#a9c0cc',2,.4,'#e7c9d8',2],['Blue Hour','#23376b',1,.5],
    ['Ausable Night','#0e1a33',1,.6],['Midnight','#15191f',1,.5],['Lake Champlain Slate','#33414c',3,.3],['Northern Lights','#123c3a',2,.7,'#8a3fd1',6]]],
  ['Spring',[
    ['Leaf-Out','#7f9c2e',1,.4],['Rochester Lilac','#8a78b4',2,.4,'#e6b6c8'],['Mountain Laurel','#d9a3ab',1,.3],['Meltwater','#4d8f96',1,.5],
    ['Trout Lily','#e3c43a',0],['Liberty Verdigris','#5d9c89',3,.3],['Red Trillium','#6e1830',4]]],
  ['Summer',[
    ['Adirondack','#163d27',1,.5],['Balsam Fir','#123021',1,.45],['Catskill Moss','#4c5a25',3,.3],['Hudson Blue','#184e8a',1,.5],
    ['Lake George','#1c6f9e',1,.55],['Vermilion','#ab1e0a',0],['Heron','#5a7186',4],['Montauk Sand','#c9b48d',3,.3],['Firefly','#c8d41e',1,.8,null,4]]],
].map(([season,list])=>({season,list:list.map(([name,hex,fin=0,flake=-1,flip=null,level=1])=>({name,hex,fin,flake,flip,level}))}))
export const allPaints=chart.flatMap(g=>g.list.map(p=>({...p,season:g.season})))
export const paintName=hex=>allPaints.find(p=>p.hex===hex)?.name??'Own mix'

export const finishes=[
  {name:'Gloss',note:'Solid color under a clear coat'},
  {name:'Metallic',note:'Aluminum flake, fine to coarse'},
  {name:'Pearl',note:'Turns to a second color at the edges'},
  {name:'Satin',note:'Soft sheen, no mirror'},
  {name:'Matte',note:'Drinks the light',level:2},
  {name:'Bare steel',note:'No paint at all: brushed, and it shows every hand',only:18}, // (the Shale)
]
const NUDA=18
export const splits=[{name:'One color'},{name:'Roof'},{name:'Below the waist'},{name:'Hood'},{name:'Hood to trunk',level:2},{name:'Rocker panels'}]

// --- Graphics (drawn by grafica() in livery.js, in metres on the body) -----
// use: how many free colours the design takes.
export const designs=[
  {id:0,name:'Plain',use:0},
  {id:1,name:'Twin stripes',use:2},
  {id:2,name:'Offset stripe',use:2},
  {id:3,name:'Three bands',use:2},
  {id:13,name:'Coach line',use:1},
  {id:4,name:'Rocker stripe',use:2},
  {id:5,name:'Hockey stick',use:2},
  {id:6,name:'Sash',use:2,level:2},
  {id:8,name:'Seventies',use:2},
  {id:7,name:'Wedge',use:2,level:2},
  {id:14,name:'Rally blocks',use:2,level:4},
  {id:12,name:'Checkers',use:1,level:5},
  {id:9,name:'Fade',use:1,level:6},
  {id:11,name:'Contour lines',use:1,level:7,cost:2400},
  {id:10,name:'Leaf fall',use:2,level:8,cost:3000},
  {id:15,name:'Route marker',use:2,level:10,cost:3600},
]
export const numberStyles=[{name:'None'},{name:'Roundel'},{name:'Board'},{name:'Bare figures'}]

// --- Wheels (meshes from cerchi.js) ---------------------------------------
export const wheels=[
  {id:0,name:'Factory',spokes:0},
  {id:1,name:'Notch Five',spokes:5,note:'Forged five-spoke'},
  {id:2,name:'Clove Mesh',spokes:16,note:'Cross-spoke with a bolted lip'},
  {id:3,name:'Ten Blade',spokes:10,note:'Concave monoblock'},
  {id:5,name:'Rally Eight',spokes:8,note:'Magnesium, made for gravel'},
  {id:7,name:'Steelie',spokes:12,note:'Pressed steel, chrome cap'},
  {id:9,name:'Crossbuck Six',spokes:6,note:'Split six-spoke'},
  {id:4,name:'Headwall Dish',spokes:5,note:'Deep polished lip',level:4,cost:1800},
  {id:6,name:'Turbine',spokes:18,note:'Blades that pull air through',level:6,cost:2600},
  {id:8,name:'Aero Disc',spokes:10,note:'Closed cover for top speed',level:8,cost:3200},
]
export const rimColours=[['Factory',null],['Silver','#b9bdc2'],['Graphite','#2b2e33'],['Black','#0c0d0f'],['White','#e4e3de'],['Bronze','#7d5a33'],['Gold','#b48a3c'],['Copper','#a5603a'],['Champagne','#a89a80'],['Signal red','#a5160f'],['Hudson blue','#1d4d86'],['Lamp yellow','#e0a81c']]
export const caliperColours=[['Factory',null],['Red','#b01410'],['Yellow','#e3a70f'],['Orange','#d0560d'],['Blue','#1b55a5'],['Green','#3f8a2a'],['White','#dfddd6'],['Black','#111214'],['Copper','#a0592c']]
export const tyres=[
  {name:'Summer',note:'Most grip on dry asphalt, helpless in snow',dry:1.02,wet:.97,snow:.72},
  {name:'All season',note:'Does everything, wins nothing',dry:1,wet:1,snow:1},
  {name:'Winter',note:'Soft and siped: bites into snow, squirms in the dry',dry:.95,wet:.98,snow:1.32},
]

// --- Body, glass, light, sound --------------------------------------------
export const wings=[
  {name:'Factory'},{name:'Lip'},{name:'Ducktail'},{name:'Track wing',level:3},{name:'Swan neck',level:7,cost:2800},
]
export const fronts=[{name:'Factory'},{name:'Lip'},{name:'Splitter',level:2},{name:'Splitter with fins',level:5,cost:1200}]
export const skirts=[{name:'Factory'},{name:'Skirts'},{name:'Blades',level:3}]
export const kitFinishes=[{name:'Gloss black'},{name:'Carbon'},{name:'Body color'}]
export const tints=[{name:'Factory',v:-1},{name:'Clear',v:0},{name:'Light',v:.35},{name:'Dark',v:.68},{name:'Limousine',v:.95}]
export const lampTypes=[{name:'Factory',k:0},{name:'Halogen 3200 K',k:3200},{name:'Xenon 4300 K',k:4300},{name:'LED 5500 K',k:5500}]
export const trims=[['Factory',null],['Black','#141416'],['Saddle','#8a5a30'],['Cognac','#7a3b1c'],['Oxblood','#4e1518'],['Ivory','#c9bda4'],['Forest','#1f3527'],['Navy','#1a2740']]
export const voices=[{name:'Factory'},{name:'Quiet'},{name:'Sport'},{name:'Open pipe',level:3}]
export const extras=[ // carried by accessori.js, where they fit the body
  {id:'rack',name:'Roof rack'},{id:'box',name:'Roof box'},{id:'skis',name:'Skis'},{id:'bikes',name:'Bicycles'},
  {id:'lamps',name:'Driving lamps'},{id:'hitch',name:'Tow hitch'},{id:'flaps',name:'Mud flaps'},
]

// --- One order --------------------------------------------------------------
// Colours are hex texts, null means as it left the factory. Kept flat: a stored
// or received order is checked field by field.
const factory=['#163d27','#961307','#163d27','#f2a218','#15191f','#15274d', // as the tints of the lineup in motor.js; the Summit in a deeper blue
  '#141d33','#1f5fae','#e4e3de','#8a1512','#77805f','#d9600f','#f0a20f', // Trooper, Kestrel, Volta, Stallion 69, Ridgeback, plow, school bus
  '#6f8566','#9b1410','#7f8d99','#6d97ad', // orchard truck, pumper, Goshawk, Linnet
  '#e9ebec','#a9acad','#1d3a63','#1f3b2d','#8a1b1d','#2f4a3d','#a9afb4','#1b3a63'] // Trillium, Shale, Keuka, Trailside, 250 Crew, Highpeaks, Otsego, Breakneck
export const stock=(car=0)=>({
  paint:factory[car]??factory[0],fin:car===NUDA?5:1,flake:-1,pearl:.7,flip:'#7a4cff',second:'#101214',split:0,
  design:0,a:'#e9e3d2',b:'#101214',num:-1,numStyle:0,plate:'',
  wheel:0,rim:null,lip:null,rimSheen:.5,caliper:null,tyre:1,
  wing:0,front:0,skirt:0,kit:0,ride:0,
  tint:0,lamp:0,trim:null,voice:0,dirt:0,parts:0,
  power:.5,brakes:.5,drift:0,
})
const hex=/^#[0-9a-f]{6}$/
// kind: c colour, n colour or null, i whole number up to max, f fraction 0..1, s plate text
const fields={
  paint:['c'],fin:['i',5],flake:['f',-1],pearl:['f'],flip:['c'],second:['c'],split:['i',5],
  design:['i',15],a:['c'],b:['c'],num:['i',99,-1],numStyle:['i',3],plate:['s'],
  wheel:['i',9],rim:['n'],lip:['n'],rimSheen:['f'],caliper:['n'],tyre:['i',2],
  wing:['i',4],front:['i',3],skirt:['i',2],kit:['i',2],ride:['f',-1],
  tint:['i',4],lamp:['i',3],trim:['n'],voice:['i',3],dirt:['f'],parts:['i',127],
  power:['f'],brakes:['f'],drift:['f'],
}
export function cleanOrder(raw,car=0){
  const o=stock(car)
  if(!raw||typeof raw!=='object')return o
  for(const [k,[kind,top,low]] of Object.entries(fields)){
    const v=raw[k]
    if(v===undefined)continue
    if(kind==='c'){if(hex.test(v))o[k]=v}
    else if(kind==='n'){if(v===null||hex.test(v))o[k]=v}
    else if(kind==='i'){if(Number.isInteger(v)&&v>=(low??0)&&v<=top)o[k]=v}
    else if(kind==='f'){if(Number.isFinite(v))o[k]=clamp(v,top??0,1)}
    else o[k]=plateText(v)
  }
  return fissi(o,car)
}
// What a body cannot take goes back to the factory, whatever a stored order, a code or the dice say: no wings on the off-roader, no racing number on the
// State Trooper, no other wheels on the plow (lineup in motor.js, not).
const interi=new Set([6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]),lavoro=new Set([6,11,12,13,14])
function fissi(o,car){
  if(o.fin===5){if(car===NUDA)o.paint=factory[NUDA];else o.fin=1}
  if(!interi.has(car))return o
  o.wing=o.front=o.skirt=o.kit=0
  if(lavoro.has(car)){const s=stock(car);for(const k of ['design','num','numStyle','split','second'])o[k]=s[k];if(car>10)for(const k of ['wheel','rim','lip','rimSheen','caliper','ride'])o[k]=s[k]}
  return o
}
export const sameOrder=(a,b)=>Object.keys(fields).every(k=>a[k]===b[k])

// --- Number plates ----------------------------------------------------------
// New York passenger plates take up to eight characters, spaces included.
export const plateText=v=>String(v??'').toUpperCase().replace(/[^A-Z0-9 -]/g,'').replace(/\s+/g,' ').trimStart().slice(0,8)
// What the state would refuse as well. Turned by thirteen letters: nobody who
// reads the source has to read the words.
const barred='avttre avttn snttbg snt sntf xvxr fcvpx puvax tbbx jrgonpx orna eryvtrnccyr genaal qlxr ergneq pbba cnxv enturnq fuvg shpx shx shpc phag phz qvpx pbpx chffl gjng oyybjwbo fyhg juber encr encvfg cbea anmv uvgyre urvyuvgyre xxx urvy avtre fuvgg nffubyr ovgpu onfgneq jnax cvff cravf intvan gvgf obbof nany erne qvyqb zvysshpx fgsh jgs ovgpurf cevpx cvzc pbpnvar zrgu xvyylbh xvyynyy xlf vfvf'.split(' ')
  .map(w=>w.replace(/[a-z]/g,c=>String.fromCharCode((c.charCodeAt(0)-84)%26+97)).toUpperCase())
const leet={0:'O',1:'I',3:'E',4:'A',5:'S',6:'G',7:'T',8:'B',9:'G',2:'Z'}
const squeeze=s=>s.replace(/(.)\1+/g,'$1')
const loose=new Set(['BEAN','REAR','ANAL','CUM','SPICK','KYS','RAPE','METH','PIMP','HEIL','SAG','SAGS','COON','PAKI','KKK','FAG','ISIS','PRICK','TITS']) // short or everyday: only as a whole word
export function plateAllowed(text){
  const plain=plateText(text),words=plain.split(/[ -]+/)
  if(/1488|HH88|88HH/.test(plain.replace(/[ -]/g,'')))return false
  const read=s=>s.replace(/\d/g,d=>leet[d])
  // a cockpit, a peacock and John Hancock may stay
  const joined=[plain.replace(/[ -]/g,''),read(plain).replace(/[ -]/g,'')].map(j=>j.replace(/COCKPIT|PEACOCK|HANCOCK|WOODCOCK|DICKENS|DICKINSO/g,''))
  for(const word of barred){
    if(loose.has(word)){if(words.some(w=>w===word||read(w)===word)||joined.includes(word))return false;continue}
    if(joined.some(j=>j.includes(word)||squeeze(j).includes(squeeze(word))&&word.length>4))return false
  }
  return true
}
// What the shader reads: eight places, index of the character in the atlas of
// targhe.js (0-9, A-Z from 10, dash 36, blank 37), text set in the middle.
export function plateGlyphs(text){
  const t=plateText(text).trimEnd()
  if(!t||!plateAllowed(t))return null
  const lead=floor((8-t.length)/2),line=t.padStart(t.length+lead).padEnd(8)
  return [...line].map(c=>c===' '?37:c==='-'?36:c<='9'?+c:c.charCodeAt(0)-55)
}

// --- The short text of a design ----------------------------------------------
// Only what differs from the stock car is written: a flag per field, then its
// value; colours to six bits a channel. Letters without I, L, O and U, so that a
// code read aloud or copied by hand arrives.
const letters32='0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const VERSION=1
class Bits{
  constructor(list=[]){this.list=list;this.at=0}
  put(v,n){for(let i=n-1;i>=0;i--)this.list.push(v>>i&1)}
  get(n){let v=0;for(let i=0;i<n;i++)v=v*2+(this.list[this.at++]??0);return v}
}
const need=n=>Math.ceil(Math.log2(n+1))
const colourBits=h=>[1,3,5].map(i=>round(parseInt(h.slice(i,i+2),16)/255*63))
const coarse=h=>'#'+colourBits(h).map(v=>round(v/63*255).toString(16).padStart(2,'0')).join('')
const checksum=list=>{let h=2166136261;for(const b of list)h=Math.imul(h^b+1,16777619);return (h^h>>>10^h>>>20)&1023}
export function encodeOrder(order,car=0){
  const o=cleanOrder(order,car),s=stock(car),w=new Bits()
  w.put(VERSION,3);w.put(min(car,15),4);if(car>14)w.put(car-15,5) // (four bits as in the codes people have; 15: five more follow)
  for(const [k,[kind,top,low]] of Object.entries(fields)){
    const v=o[k],same=v===s[k]
    w.put(same?0:1,1)
    if(same)continue
    if(kind==='c'||kind==='n'){if(kind==='n')w.put(v===null?0:1,1);if(v!==null)for(const c of colourBits(v))w.put(c,6)}
    else if(kind==='i')w.put(v-(low??0),need(top-(low??0)))
    else if(kind==='f'){const a=top??0;w.put(round((v-a)/(1-a)*127),7)}
    else{w.put(v.length,4);for(const c of v)w.put(c===' '?37:c==='-'?36:c<='9'?+c:c.charCodeAt(0)-55,6)}
  }
  const sum=checksum(w.list);w.put(sum,10)
  while(w.list.length%5)w.list.push(0)
  let t=''
  for(let i=0;i<w.list.length;i+=5)t+=letters32[parseInt(w.list.slice(i,i+5).join(''),2)]
  return t.replace(/(.{5})(?=.)/g,'$1-')
}
export function decodeOrder(text){
  const t=String(text??'').toUpperCase().replace(/O/g,'0').replace(/[IL]/g,'1').replace(/[^0-9A-Z]/g,'')
  if(t.length<4||t.length>120||/U/.test(t))return null
  const list=[]
  for(const c of t){const v=letters32.indexOf(c);if(v<0)return null;for(let i=4;i>=0;i--)list.push(v>>i&1)}
  const r=new Bits(list)
  if(r.get(3)!==VERSION)return null
  let car=r.get(4);if(car>14)car+=r.get(5)
  if(car>=factory.length)return null
  const o=stock(car)
  for(const [k,[kind,top,low]] of Object.entries(fields)){
    if(!r.get(1))continue
    if(kind==='c'||kind==='n'){
      if(kind==='n'&&!r.get(1)){o[k]=null;continue}
      o[k]='#'+[0,0,0].map(()=>round(r.get(6)/63*255).toString(16).padStart(2,'0')).join('')
    }else if(kind==='i'){const v=r.get(need(top-(low??0)))+(low??0);if(v>top)return null;o[k]=v}
    else if(kind==='f'){const a=top??0;o[k]=+(a+r.get(7)/127*(1-a)).toFixed(3)}
    else{const n=r.get(4);if(n>8)return null;let p='';for(let i=0;i<n;i++){const v=r.get(6);if(v>37)return null;p+=v===37?' ':v===36?'-':v<10?v:String.fromCharCode(v+55)}o[k]=p}
  }
  if(r.at+10>list.length||checksum(list.slice(0,r.at))!==r.get(10))return null
  // The nearest colour of the chart wins back the bits that the code left out.
  for(const k of ['paint','a','b','second','flip'])o[k]=allPaints.find(p=>coarse(p.hex)===o[k])?.hex??o[k]
  return {car,order:cleanOrder(o,car)}
}

// --- What an order means for the drive -----------------------------------------
// More power costs grip and the other way round, so times and medals stay fair.
export function tuneOf(o,car=0){
  const p=(o.power-.5)*2,t=tyres[o.tyre]
  const down=[0,.004,.008,.016,.02][o.wing]+[0,.003,.006,.008][o.front]
  return {power:1+.12*p,grip:1-.07*p+down*.5,brakes:(o.brakes-.5)*.16,drift:o.drift,dry:t.dry,wet:t.wet,snow:t.snow,ride:rideOf(o,car)}
}
// Ride height in metres: -1 slammed, 0 factory, 1 raised.
const alti=new Set([4,5,10,11,12,13,14,18,20,21]),cassoni=new Set([4,21]) // (pickup, SUV, off-roader, plow, bus · with an open bed)
export const rideOf=(o,car=0)=>o.ride<0?o.ride*(alti.has(car)?.06:.048):o.ride*(car===4?.06:alti.has(car)?.07:.045)

// --- For the paint program ------------------------------------------------------
// The words that CARS' setOrder() takes (motor.js).
// (kind: what is on the sheet instead of lacquer. A Shale that is matt wears a film, as they do.)
export function coatOf(o,car=0){
  const fin=o.fin,flake=fin===0?0:fin===1?o.flake:fin===2?max(.45,o.flake):fin===3?min(.35,max(0,o.flake)):0
  return {paint:o.paint,second:o.second,split:o.split,flake,pearl:fin===2?o.pearl:0,flip:o.flip,sheen:fin===3?.5:fin===4?1:0,kind:fin===5?'steel':fin===4&&car===NUDA?'film':'',
    wheels:o.rim,rimSheen:o.rimSheen,calipers:o.caliper,tint:tints[o.tint].v,tintRear:o.tint?min(1,tints[o.tint].v+.12):-1,tintScreen:o.tint===1?0:-1,dirt:o.dirt}
}
export const partsOf=o=>Object.fromEntries(extras.map((e,i)=>[e.id,o.parts>>i&1]))

// --- Ready-made builds and orders at random ----------------------------------------
export const builds=[
  {name:'Clove Runner',car:0,note:'Low, loud, orange',o:{paint:'#c4491c',fin:1,flake:.5,design:1,a:'#e9e3d2',b:'#1a1c20',num:23,numStyle:1,wheel:2,rim:'#b48a3c',lip:'#c9ccd0',rimSheen:.35,caliper:'#111214',wing:2,kit:2,front:1,skirt:1,ride:-.75,tint:2,plate:'CLOVE 23',trim:'#8a5a30',tyre:0,voice:2}},
  {name:'Storm King',car:1,note:'Stone gray, warning light',o:{paint:'#46525e',fin:3,flake:.3,design:4,a:'#d4570c',b:'#101214',wheel:3,rim:'#0c0d0f',rimSheen:.6,caliper:'#d0560d',wing:3,kit:1,front:2,skirt:2,ride:-.6,tint:3,plate:'STORM K',tyre:0,voice:3}},
  {name:'Special Stage 82',car:2,note:'Stuck in October 1982',o:{paint:'#e6e8e8',fin:0,design:8,a:'#e0a81c',b:'#8e1c12',num:82,numStyle:2,wheel:5,rim:'#b48a3c',rimSheen:.7,caliper:'#b01410',wing:2,kit:0,front:1,ride:.35,dirt:.55,plate:'STAGE 82',trim:'#4e1518',voice:2}},
  {name:'Concord',car:3,note:'Grape, blue at dusk',o:{paint:'#3a1745',fin:2,flake:.55,pearl:.85,flip:'#2f5fc4',design:2,a:'#cfc8b8',b:'#b48a3c',wheel:4,rim:'#2b2e33',lip:'#d2d5d8',rimSheen:.4,caliper:'#e3a70f',wing:2,kit:2,front:1,skirt:1,ride:-.7,tint:3,plate:'CONCORD',trim:'#c9bda4',voice:2}},
  {name:'Sugarbush',car:4,note:'Sap runs and back roads',o:{paint:'#123021',fin:1,flake:.35,second:'#cfc8b8',split:2,design:13,a:'#b48a3c',wheel:7,rim:'#cfc8b8',lip:'#c9ccd0',rimSheen:1,ride:.1,dirt:.4,parts:16|32|64,plate:'SAP RUN',trim:'#8a5a30',tyre:1}},
  {name:'First Chair',car:5,note:'Up before the lifts',o:{paint:'#1c6f9e',fin:1,flake:.55,second:'#e6e8e8',split:1,design:5,a:'#e6e8e8',b:'#d4570c',wheel:9,rim:'#e4e3de',rimSheen:.8,caliper:'#d0560d',ride:.2,parts:1|4,plate:'1ST CHR',tyre:2}},
  {name:'Leaf Peeper',car:0,note:'Took the leaves along',o:{paint:'#cfc8b8',fin:0,design:10,a:'#b5300e',b:'#d98a14',wheel:1,rim:'#7d5a33',rimSheen:.45,caliper:'#a0592c',wing:1,kit:2,front:1,ride:-.5,plate:'OCTOBER',trim:'#7a3b1c'}},
  {name:'Survey Party',car:1,note:'High peaks in contours',o:{paint:'#123021',fin:4,design:11,a:'#c9b48d',b:'#101214',wheel:6,rim:'#7d5a33',rimSheen:.4,caliper:'#a0592c',wing:4,kit:1,front:3,skirt:2,ride:-.6,tint:2,plate:'5344 FT',tyre:0,voice:2}},
  {name:'Night Ferry',car:3,note:'Black, one red line',o:{paint:'#0b0c0f',fin:4,design:13,a:'#ab1e0a',wheel:3,rim:'#0c0d0f',rimSheen:.7,caliper:'#b01410',wing:1,kit:0,front:2,skirt:1,ride:-.8,tint:4,plate:'NOCTURNE',trim:'#141416',voice:3}},
  {name:'Road Crew',car:4,note:'First out after the storm',o:{paint:'#d4570c',fin:0,second:'#101214',split:3,design:12,a:'#e6e8e8',num:86,numStyle:3,wheel:9,rim:'#0c0d0f',rimSheen:.9,ride:.4,dirt:.7,parts:16|64,plate:'PLOW 86',tyre:2,voice:3}},
  {name:'Lilac Sunday',car:2,note:'From Highland Park',o:{paint:'#8a78b4',fin:2,flake:.45,pearl:.8,flip:'#e6b6c8',design:3,a:'#3a1745',b:'#d9a3ab',wheel:2,rim:'#e4e3de',lip:'#d2d5d8',rimSheen:.8,wing:1,kit:2,ride:-.6,plate:'LILACS',trim:'#c9bda4'}},
  {name:'Black Diamond',car:5,note:'Steep, narrow, quick',o:{paint:'#15191f',fin:1,flake:.7,design:7,a:'#b98a1e',b:'#e6e8e8',wheel:8,rim:'#2b2e33',rimSheen:.35,caliper:'#e3a70f',wing:1,kit:0,front:1,skirt:1,ride:-.9,tint:4,plate:'DBL BLK',voice:2,tyre:0}},
  {name:'Mud Season',car:7,note:'Gravel, lamps, no mercy',o:{paint:'#e6e8e8',fin:0,design:3,a:'#1c6f9e',b:'#d4570c',num:7,numStyle:2,wheel:5,rim:'#e4e3de',rimSheen:.8,ride:.3,dirt:.5,parts:16|64,plate:'MUD SZN'}},
  {name:'Quiet Hours',car:8,note:'Nobody hears it leave',o:{paint:'#0e1a33',fin:2,flake:.4,pearl:.85,flip:'#2f5fc4',design:13,a:'#a9b7c4',wheel:3,rim:'#b9bdc2',ride:-.5,tint:3,plate:'NO GAS'}},
  {name:'Drive-In',car:9,note:'Double feature at nine',o:{paint:'#8a1512',fin:0,design:1,a:'#e9e3d2',wheel:1,rim:'#b9bdc2',lip:'#d2d5d8',rimSheen:.4,ride:-.2,plate:'OCT 69'}},
  {name:'Fire Tower',car:10,note:'For the last two miles',o:{paint:'#123021',fin:0,second:'#cfc8b8',split:1,wheel:7,rim:'#cfc8b8',rimSheen:.8,ride:.5,dirt:.35,parts:32|64,plate:'LOOKOUT',tyre:2}},
]
// Harmonies that a painter would not refuse: body, design colours, metal.
const schemes=[
  ['#8e1c12','#e9e3d2','#101214','#b48a3c'],['#d4570c','#101214','#e9e3d2','#0c0d0f'],['#f2a218','#101214','#e9e3d2','#2b2e33'],['#163d27','#cfc8b8','#b48a3c','#b48a3c'],
  ['#184e8a','#e9e3d2','#d4570c','#e4e3de'],['#e6e8e8','#184e8a','#ab1e0a','#b9bdc2'],['#e6e8e8','#b5300e','#101214','#7d5a33'],['#46525e','#d4570c','#101214','#0c0d0f'],
  ['#5d9c89','#cfc8b8','#6b3a1d','#7d5a33'],['#6f1223','#cfc8b8','#b48a3c','#b9bdc2'],['#0e1a33','#c9b48d','#b5300e','#b48a3c'],['#c9b48d','#123021','#6b3a1d','#7d5a33'],
  ['#0b0c0f','#f2a218','#e9e3d2','#b48a3c'],['#9ba3a8','#ab1e0a','#101214','#2b2e33'],['#3a1745','#cfc8b8','#b48a3c','#b9bdc2'],['#1c6f9e','#e9e3d2','#e3c43a','#e4e3de'],
  ['#7f9c2e','#101214','#e9e3d2','#0c0d0f'],['#a9571b','#e9e3d2','#4d3524','#b48a3c'],['#5a7186','#e9e3d2','#a5160f','#b9bdc2'],['#e3c43a','#184e8a','#101214','#2b2e33'],
]
export function dice(seed){
  let a=seed>>>0||1
  return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
// open(item): what this player may use; a rival may use everything.
export function randomOrder(rand,car=0,{open=()=>true,race=false}={}){
  const pick=l=>l[floor(rand()*l.length)],from=l=>{const f=l.filter(open);return f.length?pick(f):l[0]}
  const [paint,a,b,metal]=pick(schemes),o=stock(car),known=allPaints.find(p=>p.hex===paint)
  const swap=rand()<.25
  Object.assign(o,{paint,a:swap?b:a,b:swap?a:b,fin:rand()<.7?known?.fin??1:floor(rand()*4),flake:.3+.5*rand(),flip:pick(['#2f5fc4','#8a3fd1','#e8a23a','#1f8f6a','#e6b6c8']),pearl:.5+.5*rand()})
  const d=from(race||rand()<.8?designs.slice(1):designs);o.design=d.id
  if(rand()<.3){o.split=pick(cassoni.has(car)?[1,2,5]:[1,1,4,5]);o.second=pick([b,'#101214',b])}
  if(race||rand()<.45){o.num=1+floor(rand()*98);o.numStyle=numberStyles.indexOf(from(numberStyles.slice(1)))}
  o.wheel=from(rand()<.12?wheels:wheels.slice(1)).id
  o.rim=rand()<.75?metal:pick(rimColours.slice(1))[1];o.lip=rand()<.5?'#c9ccd0':null;o.rimSheen=.3+.5*rand()
  o.caliper=rand()<.7?pick(caliperColours.slice(1))[1]:null
  o.wing=wings.indexOf(from(alti.has(car)?wings.slice(0,2):wings));o.front=fronts.indexOf(from(fronts));o.skirt=skirts.indexOf(from(skirts));o.kit=pick([0,0,1,2])
  o.ride=alti.has(car)?rand()*1.4-.5:-rand()*.9
  o.tint=pick([0,0,2,3,3,4]);o.dirt=rand()<.35?rand()*.6:0
  o.trim=pick(trims)[1];o.plate=''
  if(o.tint===4&&race)o.tint=3
  return fissi(o,car)
}

// The paint of the player's own car, for lists that show a chip of it.
export const mio={paint:null}
// The opponents of a road: every driver has one car there and keeps it, so that
// one gets to know him. No two on a grid share a colour, a design or a number.
export function scuderia(grid,road){
  const all=[],seed=s=>{let a=2166136261;for(const c of s)a=Math.imul(a^c.charCodeAt(0),16777619);return a>>>0}
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),far=(p,q)=>{const a=rgb(p),b=rgb(q);return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}
  for(const {name,carId} of grid){
    const rand=dice(seed(name+road));let o
    for(let k=0;k<60;k++){
      o=randomOrder(rand,carId,{race:true})
      if(all.every(q=>q.design!==o.design&&q.num!==o.num&&q.wheel!==o.wheel&&far(q.paint,o.paint)>.3-.004*k))break
    }
    all.push(o)
  }
  return all
}

// --- What is open, what is owned, where it is kept -----------------------------------
const saveKey='empire-autumn-garage'
export class Archivio{
  constructor(cars,{staging=false,store}={}){
    this.staging=staging
    try{this.store=store??globalThis.localStorage}catch{this.store=null}
    this.owned=new Set();this.saved=[]
    let d=null
    if(!staging)try{d=JSON.parse(this.store?.getItem(saveKey))}catch{}
    if(d?.v>2)d=null // written by a later version of the game: leave it alone
    this.locked=d===null&&false
    this.orders=Array.from({length:cars},(_,i)=>cleanOrder(d?.orders?.[i],i))
    if(Array.isArray(d?.owned))for(const k of d.owned)if(typeof k==='string'&&k.length<24)this.owned.add(k)
    if(Array.isArray(d?.saved))for(const s of d.saved.slice(0,24)){
      const car=Number.isInteger(s?.car)&&s.car>=0&&s.car<cars?s.car:0
      this.saved.push({name:String(s?.name??'').slice(0,24),car,order:cleanOrder(s?.order,car)})
    }
    this.fresh=!d;this.old=!!d&&!(d.v>1)
  }
  save(){
    if(this.staging)return false
    try{this.store.setItem(saveKey,JSON.stringify({v:this.old?1:2,orders:this.orders,owned:[...this.owned],saved:this.saved}));return true}catch{return false}
  }
  // The colours and designs of the older workshop come along once. It knew six cars; those that came later have their own colours from the factory. (Until version 8
  // they took the nearest one of the old list of eight, so the plow was yellow and the Trillium cream: whoever has never touched such a car gets the right colour now.)
  adopt(paints,designsOld,colours){
    if(this.old){
      this.orders.forEach((o,i)=>{const s=stock(i);if(i>5&&o.paint===colours[paints?.[i]]?.[1]&&Object.keys(s).every(k=>k==='paint'||o[k]===s[k]))o.paint=s.paint});this.old=false
    }
    if(!this.fresh)return
    this.orders.forEach((o,i)=>{
      if(i>5)return
      const c=colours[paints?.[i]]?.[1];if(c&&hex.test(c))o.paint=c
      const [l=0,f=0,r=0]=designsOld?.[i]??[]
      o.design=[0,1,6,3][l]??0;o.fin=[1,3,2][f]??1;o.rim=[null,'#b9bdc2','#7d5a33','#2b2e33'][r]??null
      if(l===2)o.num=[24,68,82][i]??24,o.numStyle=1
      if(l===3)o.a='#0d6d34',o.b='#c01a0e'
    })
    this.fresh=false
  }
}
// What a level opens, for the results page: what comes with it first, then what also has a price.
export const opensAt=level=>[finishes,splits,designs,wheels,wings,fronts,skirts,voices,allPaints].flatMap(l=>l.filter(i=>i.level===level)).sort((a,b)=>(a.cost||0)-(b.cost||0)).map(i=>({name:i.name,cost:i.cost||0}))
export const keyOf=(list,item)=>list+':'+(item.id??item.name)
export function lockOf(list,item,progress,owned){
  const level=item.level??1,cost=item.cost??0
  if(owned?.has(keyOf(list,item)))return null
  if((progress?.level??1)<level)return {level,cost}
  return cost?{level:0,cost}:null
}

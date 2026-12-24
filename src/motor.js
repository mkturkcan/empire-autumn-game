import * as T from 'three'
import {attachAero} from './aero.js'
import {attachFlex} from './flex.js'
import {setupArm,moveArm} from './wishbone.js'
import {designFor,gridDesign,liveryShader} from './livery.js'
import {models,modelOf,shapes,mano} from './fleet.js'
import {LENGTH,real} from './route.js'
import {manto} from './climate.js'
import {binary} from './asset.js'
import {prepareCalipers,attachCalipers} from './calipers.js'
import {calza} from './pneumatici.js'
import {attachRolling,rollingVertex,rollingFragment} from './rolling.js'
import {selectRims} from './rim.js'
import {attachCabin,glazing} from './glazing.js'
// Cars on the real roads wear the lacquer, lamps and glass of this module.
import {lacquer,coachFragment,coachVertex,coachUniforms,dressLamps,livrea,ariaDi} from './vernice.js'
import {viaCars,lisce} from './fughe.js'
import {lite as lightGame,apparecchio} from './leggero.js'
import {laccaDi} from './materia.js'
import {vele,vela} from './veli.js'
import {vesti} from './accessori.js'
import {frei} from './frei.js'
import {tieni} from './scarico.js'

// pace: clean-run time against the Corsa 6S (tools/autodrive.mjs, CAR=<id>,
// Mirror Lake trial, dry), so medal targets fit each car class.
// kind: how the car page groups them. not: what of an order (officina.js) the body cannot take. truck: running boards and a roof spoiler for skirts and wing.
export const lineup = [
  {make:'Thorne', name:'Corsa 6S', pace:1, year:'2025', type:'Twin-turbo flat six', power:518, weight:1510, speed:305, grip:1.08, edge:.994, tint:real?3:0, kind:'sport'}, // green on the October roads, silver is still in the list
  {make:'Thorne', name:'Falco R', pace:0.969, year:'2026', type:'Naturally aspirated V10', power:702, weight:1430, speed:335, grip:1.16, edge:1.04, tint:1, kind:'sport'},
  {make:'Thorne', name:'Strale 82', pace:1.032, year:'1982', type:'Turbocharged V6', power:362, weight:1150, speed:278, grip:.98, edge:.955, tint:3, kind:'classic'},
  {make:'Thorne', name:'Stallion GT', pace:1.041, year:'2025', type:'Naturally aspirated V8', power:486, weight:1745, speed:250, grip:1.0, edge:.955, tint:6, kind:'sport'},
  {make:'Thorne', name:'Granite TR', pace:1.119, year:'2025', type:'Twin-turbo V8 pickup', power:560, weight:2650, speed:180, grip:.86, edge:1.04, tint:5, kind:'rough', truck:true},
  {make:'Thorne', name:'Summit GTS', pace:1.075, year:'2026', type:'Supercharged V8 SUV', power:475, weight:2290, speed:250, grip:.95, edge:.985, tint:6, kind:'rough', truck:true},
  {make:'Mohawk', name:'State Trooper', pace:1.055, year:'2024', type:'Police V8, all-wheel drive', power:370, weight:1990, speed:240, grip:.95, edge:.94, tint:5, kind:'duty', not:['design','num','split','second','wing','front','skirt','kit']},
  {make:'Kestrel', name:'Kestrel RS', pace:1.045, year:'2026', type:'Turbo four, all-wheel hatch', power:300, weight:1290, speed:235, grip:1.03, edge:.91, tint:6, kind:'rough', not:['wing','front','skirt','kit']},
  {make:'Volta', name:'Volta E', pace:1.01, year:'2027', type:'Two electric motors', power:760, weight:2290, speed:250, grip:1.03, edge:.98, tint:4, kind:'sport', not:['wing','front','skirt','kit','voice']},
  {make:'Thorne', name:'Stallion 69', pace:1.12, year:'1969', type:'7.0-liter V8 fastback', power:375, weight:1560, speed:205, grip:.84, edge:.91, tint:7, kind:'classic', not:['wing','front','skirt','kit']},
  {make:'Ironwood', name:'Ridgeback', pace:1.16, year:'2026', type:'Turbo V6 off-roader', power:315, weight:2150, speed:175, grip:.82, edge:.96, tint:3, kind:'rough', truck:true, not:['wing','front','skirt','kit']},
  {make:'Highway Dept.', name:'Tug Hill Plow', pace:3.15, year:'2019', type:'Turbodiesel plow truck', power:350, weight:15500, speed:105, grip:.58, edge:1.25, tint:2, kind:'duty', not:['design','num','split','second','wing','front','skirt','kit','wheel','rim','lip','rimSheen','caliper','ride','lamp']},
  {make:'Saranac', name:'Schoolcoach', pace:3, year:'2016', type:'Turbodiesel school bus', power:300, weight:11500, speed:105, grip:.55, edge:1.24, tint:2, kind:'duty', not:['design','num','split','second','wing','front','skirt','kit','wheel','rim','lip','rimSheen','caliper','ride','lamp']},
  {make:'Kinderhook', name:'Half-Ton', pace:2, year:'1950', type:'Straight-six orchard truck', power:91, weight:1480, speed:128, grip:.7, edge:.945, tint:3, kind:'classic', truck:true, not:['design','num','split','second','wing','front','skirt','kit','wheel','rim','lip','rimSheen','caliper','lamp']},
  {make:'Kinderhook', name:'Pumper', pace:3.35, year:'1952', type:'Straight-six fire engine', power:154, weight:7200, speed:108, grip:.57, edge:1.10, tint:1, kind:'duty', not:['design','num','split','second','wing','front','skirt','kit','wheel','rim','lip','rimSheen','caliper','ride','lamp']},
  {make:'Goshawk', name:'Goshawk 12', pace:.95, year:'2026', type:'Naturally aspirated V12', power:1020, weight:1290, speed:360, grip:1.3, edge:1.02, tint:0, kind:'sport', not:['wing','front','skirt','kit']},
  {make:'Linnet', name:'Linnet S', pace:1.057, year:'2026', type:'Turbo six, open two-seater', power:335, weight:1380, speed:270, grip:1.06, edge:.935, tint:6, kind:'sport', not:['wing','front','skirt','kit','tint']},
  // 17 to 23: cars of today, still being built (finite below)
  {make:'Volta', name:'Trillium', pace:1.125, year:'2024', type:'Electric sedan, rear motor', power:335, weight:1765, speed:201, grip:.96, edge:.925, tint:4, kind:'daily', not:['wing','front','skirt','kit','voice']},
  {make:'Volta', name:'Shale', pace:1.19, year:'2024', type:'Electric steel pickup', power:603, weight:3000, speed:180, grip:.86, edge:1.015, tint:0, kind:'daily', not:['design','num','split','second','wing','front','skirt','kit','voice']},
  {make:'Volta', name:'Keuka', pace:1.12, year:'2025', type:'Electric crossover, two motors', power:389, weight:1990, speed:201, grip:.94, edge:.96, tint:6, kind:'daily', not:['wing','front','skirt','kit','voice']},
  {make:'Mohawk', name:'Trailside', pace:1.34, year:'2025', type:'Compact SUV, 2.5-liter four', power:203, weight:1640, speed:190, grip:.86, edge:.93, tint:3, kind:'daily', not:['wing','front','skirt','kit']},
  {make:'Ironwood', name:'250 Crew', pace:1.45, year:'2024', type:'6.6-liter V8 crew-cab pickup', power:403, weight:3130, speed:165, grip:.78, edge:1.02, tint:7, kind:'daily', truck:true, not:['wing','front','skirt','kit']},
  {make:'Mohawk', name:'Highpeaks', pace:1.24, year:'2025', type:'Turbo flat-four wagon', power:260, weight:1720, speed:208, grip:.89, edge:.935, tint:3, kind:'daily', not:['wing','front','skirt','kit']},
  {make:'Mohawk', name:'Otsego', pace:1.235, year:'2025', type:'Front-drive family sedan', power:225, weight:1580, speed:210, grip:.92, edge:.92, tint:0, kind:'daily', not:['wing','front','skirt','kit']},
  {make:'Thorne', name:'Breakneck', pace:1.03, year:'2026', type:'Twin-turbo straight-six coupe', power:480, weight:1740, speed:290, grip:1.05, edge:.965, tint:6, kind:'sport', not:['wing','front','skirt','kit']},
]
// Which of them stand in the garage. A car that is still being built stays away, unless somebody puts ?garage=1 into the address.
const finite=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]
// Rows without a body: their packets are not in public/models yet. Take a number out as soon as they are, and ?garage=1 shows that car. (At present all are there.)
export const attesa=new Set([])
export const rimessa=/[?&]garage=1/.test(globalThis.location?.search??'')||globalThis.__garage?lineup.map((_,i)=>i).filter(i=>!attesa.has(i)):finite
// The order in which they are shown (the car page: each within its group; lists; the next one in the game for two). Whoever is not named stands behind.
const mostra=[0,1,24,17,2,15,16,8,19,18,22,23,20,21,9,7,10,13,6,12,11,14,3,5,4],posto=i=>mostra.includes(i)?mostra.indexOf(i):99+i
export const inFila=[...rimessa].sort((a,b)=>posto(a)-posto(b))
export const colours=[
  ['Titanium','#626a76'],['Vermilion','#961307'],['Goldenrod','#f2a218'],['Adirondack',real?'#163d27':'#0e5148'],
  ['Porcelain','#d6d3cc'],['Midnight','#15191f'],['Hudson Blue','#15274d'],['Cranberry','#6f1223'],
]
export function paint(p){
  const rgb=typeof p==='string'?p:colours[p][1]
  return new T.Color(rgb).convertLinearToSRGB()
}
// STR1: 'STR1', six header floats, then the body and wheel groups with
// int16 positions on a 1/12000 m grid (±2.73 m). STR2 adds one float after
// the header that scales that grid, for vehicles longer than 5.4 m.
export function parseVehicle(buf,index,lite=false){
  const magic=new Uint32Array(buf,0,1)[0]
  if(magic!==0x31525453&&magic!==0x32525453) throw Error('Invalid vehicle data')
  const [offset,radius,frontRadius,rear,front,tail]=new Float32Array(buf,4,6)
  let p=28,unit=1/12000
  if(magic===0x32525453){unit*=new Float32Array(buf,28,1)[0];p=32}
  function group(){
    const [n,i]=new Uint32Array(buf,p,2);p+=8
    const v=new Int16Array(buf,p,n*8);p+=n*16
    const wide=new Uint32Array(buf,p,i),idx=n<65536?Uint16Array.from(wide):wide.slice();p+=i*4 // (a view would keep the whole file)
    const g=new T.BufferGeometry()
    const pos=new Float32Array(n*3), normal=new Int16Array(n*3), surface=new Uint8Array(n*2)
    let usura=null // (the two spare bytes of a corner, if anything is in them: age and dirt, 0 to 127, or the way a lamp's cover looks: vernice.js, dressLamps)
    for(let k=0;k<n;k++){
      for(let j=0;j<3;j++){
        pos[k*3+j]=v[k*8+j]*unit
        normal[k*3+j]=v[k*8+j+3]
      }
      surface[k*2]=v[k*8+6];surface[k*2+1]=v[k*8+7]
      if((v[k*8+6]|v[k*8+7])>>8){usura??=new Int8Array(n*2);usura[k*2]=v[k*8+6]>>8;usura[k*2+1]=v[k*8+7]>>8}
    }
    g.usura=usura
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    g.setAttribute('finish',new T.BufferAttribute(surface,2))
    g.setIndex(new T.BufferAttribute(idx,1))
    g.computeBoundingSphere()
    return g
  }
  const entry=modelOf(index)
  const body=group(),wheel=group(),wheelRear=p<buf.byteLength?group():undefined // (a truck: two tyres beside each other at the back, another wheel in front)
  const segno=entry.segno??index;if(segno>8.5||segno>2.5&&segno<5.5)senzaTavola(body)
  return calza(prepareCalipers({id:entry.base,variant:index,model:index,label:entry.name,lite,
    offset,radius,frontRadius,rear,front,tail,body,wheel,wheelRear,offsetFront:shapes[entry.file]?.offsetFront,mirrorsAt:shapes[entry.file]?.mirrorsAt,plates:findPlates(body,tail)}))
}
// The wide European board behind the New York plate: the paint hides it on these bodies (coachVertex in vernice.js, the same question), the shadow map
// knew nothing of that, and a board that nobody saw threw a ragged shadow on the round nose behind it. Its corners stay, findPlates measures them.
function senzaTavola({index,attributes:{position,finish}}){
  const p=position.array,f=finish.array,i=index.array,via=k=>(f[2*k]===11||f[2*k]===12)&&p[3*k+1]<1.4
  for(let k=0;k<i.length;k+=3)if(via(i[k])&&via(i[k+1])&&via(i[k+2]))i[k+1]=i[k+2]=i[k]
}
// Registration plates sit between the two blue end bands of the original
// enamel. Measure them once so the shader can repaint a New York plate.
function findPlates(body,tail){
  const p=body.attributes.position.array,f=body.attributes.finish.array
  const box=()=>[Infinity,-Infinity,Infinity,-Infinity,-Infinity,Infinity]
  const rear=box(),front=box()
  for(let i=0,j=0;j<p.length;i++,j+=3){
    const m=f[2*i],x=p[j],y=p[j+1],z=p[j+2]
    if(Math.abs(x)>.34||y>1.12||y<.15)continue // (in the gate of an SUV or a pickup it hangs at y .8 to 1.1, on the light school bus too)
    const b=z>1.2&&m===12?rear:z< -1.2&&(m===11||m===12)?front:null
    if(!b)continue
    b[0]=Math.min(b[0],y);b[1]=Math.max(b[1],y)
    b[2]=Math.min(b[2],x);b[3]=Math.max(b[3],x)
    b[4]=Math.max(b[4],z);b[5]=Math.min(b[5],z)
  }
  const rect=(b,back)=>b[1]>b[0]&&b[3]-b[2]>.25?
    new T.Vector4((b[0]+b[1])/2,back?b[4]:b[5],(b[3]-b[2])/2,(b[1]-b[0])/2):new T.Vector4(0,0,0,0)
  return {rear:rect(rear,true),front:rect(front,false)}
}
// Two packets have their wheels set wider than the bodies they carry: the Summit
// by ten centimetres, the coupe's front pair by four. Under the arches with them,
// brake calipers and all. Half track of the front and the rear axle.
const strette={}
function stringi(data){
  const to=strette[modelOf(data.variant).file];if(!to)return data
  const p=data.calipers?.position,by=to.map(v=>data.offset-v)
  if(p)for(let i=0;i<p.length;i+=3)p[i]-=Math.sign(p[i])*by[p[i+2]<0?0:1]
  data.offset=to[1];data.offsetFront=to[0]
  return data
}
// What the lamps, the glass and a crash ask of a body stays in the page as well (lamp-field.js, veli.js, crash-fx.js): fetched back from the card in the middle of a
// drive it would hold up the picture. A phone needs the room.
function bereit(data){
  if(apparecchio.dents){const {position,finish,faro}=data.body.attributes;tieni({attributes:{position,finish,faro},index:data.body.index})}
  return data
}
export async function vehicleData(id,lite=false){
  const entry=models[id]
  if(!entry) throw Error('Vehicle '+id+' unavailable')
  // On the real roads the traffic has light bodies of its own, whose panel gaps
  // the paint shader draws (src/fughe.js).
  if(lite&&lacquer&&viaCars.has(entry.file))try{
    const res=await binary('./models/'+entry.file+'-via.car')
    if(res.ok){const file=await res.arrayBuffer(),data=parseVehicle(file,id,lite);frei(file);data.via=true;return bereit(dressLamps(data))}
  }catch{}
  // A rival stands two metres from the camera in the introduction and on the grid,
  // and the light bodies of the three sports cars have six thousand points: arches
  // with corners, a wavy flank. On the real roads they wear the full body there too.
  const pieno=lite&&lacquer&&!lightGame&&/^[012]$/.test(entry.file)
  const res=await binary('./models/'+entry.file+(lite&&!pieno?'-lite':'')+'.car')
  if(!res.ok) throw Error('Vehicle '+id+' unavailable')
  const file=await res.arrayBuffer(),data=stringi(parseVehicle(file,id,lite));frei(file)
  if(lite&&lisce.has(entry.file))data.via=true
  return bereit(lacquer?dressLamps(data):data)
}

// A 5×7 condensed type for New York registrations and door lettering.
// Rows run top to bottom. Index: 0-9, A-Z (10-35), dash 36, space 37.
const glyphRows=[
  '.###.#...##..###.#.###..##...#.###.','..#...##....#....#....#....#...###.','.###.#...#....#...#...#...#...#####',
  '####.....#....#.###.....#....#####.','...#...##..#.#.#..#.#####...#....#.','######....####.....#....##...#.###.',
  '..##..#...#....####.#...##...#.###.','#####....#...#...#...#....#....#...','.###.#...##...#.###.#...##...#.###.',
  '.###.#...##...#.####....#...#..##..','.###.#...##...#######...##...##...#','####.#...##...#####.#...##...#####.',
  '.###.#...##....#....#....#...#.###.','####.#...##...##...##...##...#####.','######....#....####.#....#....#####',
  '######....#....####.#....#....#....','.###.#...##....#.####...##...#.####','#...##...##...#######...##...##...#',
  '.###...#....#....#....#....#...###.','..###...#....#....#....#.#..#..##..','#...##..#.#.#..##...#.#..#..#.#...#',
  '#....#....#....#....#....#....#####','#...###.###.#.##.#.##...##...##...#','#...##...###..##.#.##..###...##...#',
  '.###.#...##...##...##...##...#.###.','####.#...##...#####.#....#....#....','.###.#...##...##...##.#.##..#..##.#',
  '####.#...##...#####.#.#..#..#.#...#','.#####....#.....###.....#....#####.','#####..#....#....#....#....#....#..',
  '#...##...##...##...##...##...#.###.','#...##...##...##...##...#.#.#...#..','#...##...##...##.#.##.#.##.#.#.#.#.',
  '#...##...#.#.#...#...#.#.#...##...#','#...##...#.#.#...#....#....#....#..','#####....#...#...#...#...#....#####',
  '................###................','...................................'
]
const fontWords=glyphRows.flatMap(rows=>{
  const bits=[...rows].map(c=>c==='#'?1:0)
  const word=(from,to)=>bits.slice(from,to).reduce((a,b)=>a*2+b,0)
  return [word(0,20),word(20,35)]
})
const registrationShader=/*glsl*/`
uniform vec4 plateRear,plateFront,plateInfo;
const uint FONT[${fontWords.length}]=uint[${fontWords.length}](${fontWords.map(w=>w+'u').join(',')});
const int LETTERS[23]=int[23](10,11,12,13,14,15,16,17,19,20,21,22,23,25,27,28,29,30,31,32,33,34,35);
const int STATE_NAME[8]=int[8](23,14,32,37,34,24,27,20);
const int TROOPER[13]=int[13](28,29,10,29,14,37,29,27,24,24,25,14,27);
const int MARQUE[6]=int[6](29,17,24,27,23,14);
float glyphInk(int ch,vec2 c){
  if(c.x<0.||c.x>=1.||c.y<0.||c.y>=1.)return 0.;
  int bit=int(c.y*7.)*5+int(c.x*5.);
  uint w=bit<20?FONT[2*ch]:FONT[2*ch+1];
  return float((w>>uint(bit<20?19-bit:34-bit))&1u);
}
int plateChar(int i,int code){
  if(i==3)return 36;
  if(i>3){
    int k=7-i,v=code;
    for(int j=0;j<3;j++)if(j<k)v/=10;
    return v-v/10*10;
  }
  uint h=uint(code)*2654435761u+0x9e3779b9u;
  h^=h>>15;h*=0x85ebca6bu;h^=h>>13;
  return LETTERS[int((h>>uint(5*i))%23u)];
}
// One line of text. q in metres from the line centre, u right and v up.
float textLine(vec2 q,float height,float width,float pitch,int n,int which,int code,float px){
  float x=q.x+.5*pitch*float(n);
  int k=int(floor(x/pitch));
  if(k<0||k>=n||abs(q.y)>.5*height)return 0.;
  int ch=which==0?plateChar(k,code):which==1?STATE_NAME[k]:which==2?TROOPER[k]:MARQUE[k];
  vec2 c=vec2((x-float(k)*pitch-.5*(pitch-width))/width,.5-q.y/height);
  // Beyond a pixel per stroke, show the average ink rather than aliasing.
  return mix(glyphInk(ch,c),.32,smoothstep(.1,.24,px/height));
}
// A New York registration over the European plate recess. The remaining
// enamel of the wider original plate reads as a dark mounting bracket.
vec4 registration(vec3 p,int m,float px){
  bool back=p.z>0.;
  vec4 r=back?plateRear:plateFront;
  if(r.z<.01)return vec4(0.);
  float depth=back?r.y-p.z:p.z-r.y;
  if(depth>.07||depth< -.035)return vec4(0.);
  vec2 q=vec2(back?p.x:-p.x,p.y-r.x);
  const vec2 half_=vec2(.152,.076);
  vec2 e=abs(q)-half_+.009;
  float outside=length(max(e,0.))+min(max(e.x,e.y),0.)-.009;
  if(outside>0.){
    bool bracket=abs(q.x)<r.z+.006&&abs(q.y)<r.w+.006&&depth<.03&&(m==3||m==4||m==11||m==12||m==13);
    return bracket?vec4(.021,.022,.025,2.):vec4(0.);
  }
  int code=int(plateInfo.x);
  vec3 c=vec3(.86,.865,.85);
  // The gold Excelsior band runs along the foot of the plate.
  float band=smoothstep(-half_.y+.003,-half_.y+.005,q.y)*(1.-smoothstep(-half_.y+.015,-half_.y+.017,q.y));
  c=mix(c,vec3(.84,.55,.09),band);
  float ink=textLine(q-vec2(0.,-.006),.064,.0275,.0352,8,0,code,px);
  ink=max(ink,textLine(q-vec2(0.,.053),.017,.0098,.0128,8,1,0,px)*.9);
  c=mix(c,vec3(.02,.05,.19),ink);
  return vec4(c,1.);
}
// State Police livery: dark blue with a gold waist stripe and door legend.
vec3 trooperPaint(vec3 c,vec3 p,vec3 face,float px){
  float s=plateInfo.z;
  if(abs(face.x)<.5)return c;
  float aa=max(px,.002);
  float stripe=1.-smoothstep(.024-aa,.024+aa,abs(p.y-s));
  float pin=1.-smoothstep(.004-aa,.004+aa,abs(abs(p.y-s)-.034));
  c=mix(c,vec3(.78,.54,.12),max(stripe,pin*.85));
  vec2 q=vec2(p.x>0.?-(p.z-plateInfo.w):p.z-plateInfo.w,p.y-s-.085);
  float ink=textLine(q,.056,.03,.04,13,2,0,px);
  return mix(c,vec3(.8,.56,.14),ink);
}
`
const vertexShader=/*glsl*/`
varying vec3 vLocal,vWorld,vNormal,vFace;
varying vec2 vFinish;
attribute vec2 finish;
#if !defined(LITE)&&!defined(ARIA) // (ARIA: the light text stands in front and has them)
uniform vec3 playerDir,playerPos;
#endif
${rollingVertex}
void main(){
  vLocal=position;
  vFace=normal;
  vNormal=mat3(modelMatrix)*normal;
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  wheelFrame(vWorld);
  vFinish=finish*vec2(1.,1./255.);
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
}`
const fragmentShader=/*glsl*/`
${liveryShader}
uniform vec3 paintRGB,tunnelHue;
uniform float odometer,damp,rain;
uniform sampler2D beads;
uniform samplerCube probe;
uniform float brake, lamps, interiorShade, reverse;
// Parked State Police light bar, and 1 for a car at rest (snow settles).
uniform float beacon, rest;
#ifdef LITE
uniform vec4 mirrorLamps;
#endif
#ifndef LITE
uniform vec4 coatState;
uniform float surfaceTag;
uniform vec3 sillState;
#endif
varying vec3 vLocal,vWorld,vNormal,vFace;
varying vec2 vFinish;
${rollingFragment}
${glazing}
${registrationShader}
float pow5(float t){float q=t*t;return q*q*t;}
vec3 finishColor(int m){
  if(m==0)return paintRGB;
  if(m==1)return vec3(.025,.038,.049);
  if(m==2)return vec3(.032,.035,.042);
  if(m==3)return vec3(.021,.022,.026);
  if(m==4)return vec3(.38,.395,.427);
  if(m==5)return vec3(.58,.584,.589);
  if(m==6)return vec3(.02,.0201,.0205);
  if(m==7)return vec3(.39,.009,.023);
  if(m==8 || m==9)return vec3(.54,.014,.028);
  if(m==10)return vLocal.z< -1.38&&wheelFinish.w<2.5?vec3(.143,.174,.198):vec3(.74,.81,.94);
  if(m==11)return vec3(.91,.891,.813);
  if(m==12)return vec3(.02,.197,.54);
  if(m==13)return vec3(.95,.634,.038);
  if(m==14)return vec3(.053,.056,.064);
  if(m==15)return vWheel.x>=0.&&coachFinish.z>.5?forgedRim(coachFinish.z):vec3(.126,.14,.164);
  if(m==16)return vec3(.74,.053,.015);
  if(m==17)return vec3(.23,.22,.21);
  if(m==18)return vec3(.092,.091,.088);
  if(m==19)return vec3(.018,.021,.023);
  if(m==20)return vec3(.39,.357,.293);
  return vec3(.11);
}
void main(){
  vec3 P=vWorld,V=normalize(cameraPosition-P);
  vec3 N=normalize(vNormal);
  if(dot(N,V)<0.)N*=-1.;
  float occ=vFinish.y;
  int m=int(vFinish.x+.5);
  vec3 base=finishColor(m);
  float pxSpan=length(fwidth(vLocal));
  bool script=false;
  if(vWheel.x<0.){
    vec4 plate=registration(vLocal,m,pxSpan);
    if(plate.w>0.){base=plate.rgb;m=plate.w>1.5?2:11;}
    // Hide the old marque script cast into the sports tail lamps.
    else if(m==11&&wheelFinish.w<2.5&&vLocal.z>1.6&&vLocal.y>.5){base=vec3(.03,.031,.034);m=2;script=true;}
    // Corsa 6S light band: the donor script under the lamp bar is blacked
    // out above; spaced THORNE capitals in satin alloy go over it.
    if(wheelFinish.w<.5&&vLocal.z>2.18&&vLocal.z<2.24&&vLocal.y>.657&&vLocal.y<.703&&abs(vLocal.x)<.44&&(m==2||m==15)){
      // The cast letters stand a few millimetres proud of the band. Shade
      // every face there with the plane of the band (the local-to-world
      // rotation from the screen derivatives of both frames); a depth
      // prepass rules out discarding them.
      vec3 lx=dFdx(vLocal),ly=dFdy(vLocal),wx=dFdx(vWorld),wy=dFdy(vWorld);
      N=normalize(mat3(wx,wy,cross(wx,wy))*(inverse(mat3(lx,ly,cross(lx,ly)))*vec3(0.,.1,1.)));
      occ=max(occ,.8);
      float ink=textLine(vec2(vLocal.x,vLocal.y-.68),.028,.021,.072,6,3,0,pxSpan);
      base=mix(vec3(.03,.031,.034),vec3(.36,.37,.39),ink);m=ink>.5?15:2;
    }
    if(m==0&&plateInfo.y>.5)base=trooperPaint(base,vLocal,vFace,pxSpan);
  }
  #ifdef LITE
    // The light forging uses a single strip across the spoke instead
    // of separate machined and painted faces. Keep the steel disc bare.
    if(vWheel.x>=0.&&coachFinish.z>.5&&(m==4||(m==17&&vLocal.x>.1)))
      base=mix(base,forgedRim(coachFinish.z),.59);
  #endif
  if(m==0&&coachFinish.x>.5)base=racingPaint(base,vLocal);
  float satin=float(m==0&&coachFinish.y==1.);
  float nacre=float(m==0&&coachFinish.y==2.);
  float clear=float(m==0||m==1||m==2||m==7||m==14);
  float metal=float(m==4||m==5||m==15||m==17);
#ifndef LITE
  if(vWheel.x>=0.){
    // Keep an anodised finish on the Strale spokes and Falco centre lock.
    // A selected wheel colour also tints the machined flats between the
    // boss and the turned lip, leaving the hardware in its native finish.
    if(m==13||m==16)metal=.59;
    if(coachFinish.z>.5&&(m==13||m==4||(m==17&&vLocal.x>.1))){
      float rr=dot(vLocal.yz,vLocal.yz);
      if(rr>.00436&&rr<sq(wheelFinish.x-.011))
        base=mix(forgedRim(coachFinish.z),vec3(.649,.668,.691),.178);
    }
    if(metal>.5){
      // Brake dust: iron-oxide grey-brown baked onto the spokes, heaviest
      // around the hub and in the lee of each spoke, blotchy at the lip.
      float hub=1.-smoothstep(.0,sq(wheelFinish.x),dot(vLocal.yz,vLocal.yz));
      float blot=texture2D(fields,vLocal.yz*7.3+vLocal.x*.5).g;
      float dust=sat(.12+.32*hub+.4*(blot-.5));
      base=mix(base,vec3(.2,.17,.14),dust*.75);
    }
  }
#endif
  float matte=float(m==3||m==6||m==11||m==12||m>=18);
  float shade=surfaceLight(P,N);
  vec3 H=normalize(V+sun);
  float sparkle=0.,drip=0.,film=0.,streak=0.;
  float varnish=float(m==0);
  float glass=float(m==1);
  vec3 microN=N;
#ifdef LITE
  // The main pass can resolve droplets on a car one lane away. Read
  // the existing capillary field once, fading out before it aliases.
  // Explicit LOD keeps silhouettes and the edges of paint decals stable.
  vec3 range=P-cameraPosition;
  float dist2=dot(range,range);
  if(passId<.5&&dist2<196.&&(m==0||m==1)){
    vec3 axis=abs(vFace);
    vec2 tex=axis.y>max(axis.x,axis.z)?vLocal.xz:axis.x>axis.z?vLocal.zy:vLocal.xy;
    float closeUp=1.-smoothstep(42.,196.,dist2);
    vec4 d=textureLod(beads,tex*.672,.5*log2(max(1.,dist2)));
    float moisture=sat(.78*damp+.54*rain);
    drip=closeUp*moisture*smoothstep(.183,.75,d.b);
    vec3 tangent=cross(N,abs(N.y)<.8?vec3(0,1,0):vec3(0,0,1));
    vec2 slope=(d.rg-.5)*(.762*drip);
    N=normalize(N+tangent*slope.x+cross(N,tangent)*slope.y);
    base*=1.+closeUp*(d.a-.5)*.084-.092*drip;
    sparkle=.026*drip*(.32+.68*shade);
  }
#else
  vec3 axis=abs(normalize(vFace));
  vec2 tex=vLocal.xy;
  if(axis.y>max(axis.x,axis.z))tex=vLocal.xz;
  else if(axis.x>axis.z)tex=vLocal.zy;
  // The capillary field is in metres. Only a few millimetre-size drops
  // should stay resolved when the side panels fill the frame. Let the
  // smaller ones join the varnish at their actual projected pixel size.
  vec4 d=texture2D(beads,tex*.899,-.096);
  vec4 textureGrain=texture2D(fields,tex*vec2(1.82,.74)+.235);
  vec4 splatter=texture2D(fields,tex*vec2(6.94,1.58));
  float noise=d.a-.5;
  float layer=smoothstep(.03,.46,N.y+.16);
  float drops=smoothstep(.082,.637,d.b)*smoothstep(.067,.81,d.b*2.04);
  float buildup=clamp(.188+textureGrain.g+.33*splatter.r,.251,1.);
  float moisture=coatState.x;
  float stream=coatState.w;
  float beadRoof=1.-smoothstep(.76,1.35,vLocal.y)*.276*sillState.z;
  float moving=stream*glass*smoothstep(.193,.747,splatter.g)*smoothstep(.29,.571,textureGrain.r);
  float cling=(.521+.469*layer)*(.862+.138*textureGrain.r)-.089*glass;
  drip=min(.934,drops*moisture*clear*cling*buildup*beadRoof+.115*moving);
  vec3 Tn=normalize(cross(N,abs(N.y)<.8?vec3(0,1,0):vec3(0,0,1)));
  vec3 B=cross(N,Tn);
  vec2 slope=(d.rg-.5);
  vec2 warp=slope*drip*1.574;
  float nlBase=max(0.,dot(H,N));
  microN=normalize(N+warp.x*Tn+warp.y*B);
  vec2 peel=(textureGrain.rb-.5)*.0046+vec2(noise,-noise)*.0071;
  // Orange peel: a few-millimetre ripple in the clear coat that breaks up
  // sharp reflections close up; the mip chain averages it away with range.
  peel+=(texture2D(fields,tex*11.3+.61).rg-.5)*.014+(texture2D(fields,tex*29.7+.27).gb-.5)*.008;
  N=normalize(N+(peel.x*Tn+peel.y*B)*varnish);
  float dirtMask=(1.-smoothstep(.15,.83,vLocal.y+textureGrain.r*.127))*(.5+.5*axis.z);
  film=smoothstep(.32,.731,textureGrain.b*.46+splatter.g*.64+noise*.741)*dirtMask;
  streak=smoothstep(.348,.76,textureGrain.r*.57+splatter.g*.78)*dirtMask;
  base*=1.+noise*(.068+.12*float(m==6))-.041*drip;
  if(m==14){
    vec2 weave=tex*172.;
    vec2 a=fract(weave),k=floor(weave);
    float strand=mod(k.x+k.y,2.)<.5?a.x:a.y;
    base*=.98+.263*strand-.308*strand*strand*strand;
  }
  sparkle=(.43*pow(nlBase,112.)+.026)*noise*clear;
#endif
  float nv=sat(dot(N,V)),nl=max(0.,dot(N,sun));
  float f=pow5(1.-nv);
  vec3 R=reflect(-V,N);
  float blur=m==6||m==3||m>=18?3.5:m==15?1.64:m==0?.07+3.26*satin:0.;
  // The 256 px probe carries dithered cloud edges; a flat pane magnifies
  // them into a stipple. Read the window glass one octave down.
  if(m==1)blur=1.7;
#ifndef LITE
  if(vWheel.x>=0.&&metal>.5){
    float grain=m==17&&vLocal.x<.051?3.73:.92;
    blur=max(blur,grain+1.41*vWheel.x);
  }
#endif
  // The interference tint of pearl is strongest on grazing panels.
  if(nacre>.5){
    base+=mix(vec3(.016,.004,-.011),vec3(.049,.109,.19),pow(1.-nv,1.56))*(.673+nl*.327);
    sparkle*=2.373;
  }
  // The hero paint sees a parallax-corrected reflection at body height.
  // High angles intersect the canopy, shallow angles meet the verge.
#ifndef LITE
  vec3 pole=playerPos+vec3(0.,1.224,0.);
  vec3 relief=P-pole;
  vec3 shell=vec3(9.2,12.7,14.);
  vec3 reach=(shell-sign(R)*relief)/max(vec3(.003),abs(R));
  float hit=min(min(reach.x,reach.y),reach.z);
  vec3 ref=normalize(relief*.72+R*max(3.,hit));
#else
  vec3 ref=R;
#endif
  vec3 env=textureCube(probe,ref,blur).rgb;
  float envY=dot(env,vec3(.317,.569,.114));
  // Clearcoat reflects light independently from the coloured layer below it.
  float spec=.041+.20*clear+.508*metal;
  if(m==0)spec=.306+.057*damp-.158*satin+.031*nacre;
  if(m==1)spec=.591;
#ifndef LITE
  // Only the four bonded window groups. The headlight lenses and
  // reversing camera use the same material tag beyond these limits.
  bool windowPane=m==1&&vLocal.y>.73&&vLocal.z> -1.32&&vLocal.z<1.69;
  float transmission=1.;
  if(windowPane){
    // Measure against the side rail in rest space. Denting the glass
    // changes specular normals while its tint stays with the pane.
    float door=step(cabinRail.x-.102,abs(vLocal.x)+cabinRail.y*(vLocal.y-1.));
    float rear=(1.-door)*step(.30,vLocal.z);
    // Tinted (privacy on the rear screen) laminated glass: in daylight the
    // sky reflection dominates and the cabin reads only as a dark shape.
    float day=sat(dot(keyLight,vec3(.3,.59,.11))*.8)*(1.-under);
    transmission=(.735-.102*door-.082*rear)*(1.-day*(.32+.3*rear));
    spec=.151+.026*damp+.052*door+.015*rear+day*(.07+.05*rear);
  }
#endif
  if(m==5)spec=.836;
  if(m==7)spec=.176;
  float coat=mix(spec,1.-matte*.79,f);
  vec3 ambient=ambientLight(N,P)*(1.-.081*forest);
  float ndh=sat(dot(N,H));
  vec3 lit=base*(ambient+keyLight*nl*shade);
  if(m==0)lit*=.673+.246*nv+.148*nl;
  vec3 reflection=max(vec3(.0),(env-.227)*1.266+.217)*(1.09+.227*f);
  vec3 color=lit*(1.-.59*coat)+reflection*coat;
  if(m==0){
    // Layered paint: a pigmented base with aluminium flake (rough ~.4, its
    // reflection blurred and tinted by the pigment) under a clear coat that
    // mirrors sharply but only ~5% at normal incidence, rising at grazing.
    float F=mix(.05,1.,f)*(1.-.45*satin);
    float flake=.42+.18*nacre-.12*satin;
    vec3 basecoat=lit*(1.-.55*flake)+base*textureCube(probe,ref,4.6).rgb*flake*1.35;
    color=basecoat*(1.-F)+env*F;
    coat=F;
    spec=.11+.05*damp;
  }
#ifndef LITE
  if(windowPane)color=mix(cabinView(vLocal,V,reflection,shade)*transmission,
                          reflection*vec3(.923,.968,1.),coat);
#endif
  color+=sparkle;
  // A highlight narrower than one pixel can flash between the two
  // sides of a low-resolution crease. Broaden it and preserve its energy.
  vec2 focus=vec2(1.);
  #ifdef LITE
    vec3 span=fwidth(N);
    focus=1./(1.+vec2(523.,2450.)*min(.022,.066*dot(span,span)));
  #else
    if(vWheel.x>=0.){
      vec3 span=fwidth(N);
      float spread=.061*dot(span,span)+.0041*vWheel.x;
      focus=1./(1.+vec2(523.,2450.)*min(.029,spread));
    }
  #endif
  float gloss=pow(ndh,523.*focus.x)*1.17*focus.x+pow(ndh,2450.*focus.y)*4.6*focus.y;
  color+=keyLight*shade*spec*(pow(ndh,38.)*(.23+.872*satin)+gloss*(1.-satin*.957));
#ifndef LITE
  if(m==0&&satin<.5){
    // Metallic flake: millimetre aluminium platelets under the clear coat,
    // each tilted its own way, glitter in the sun. Faded to nothing before
    // a cell shrinks below a pixel (the broad lobe already carries it).
    vec2 fg=tex*760.;
    float near=1.-smoothstep(.3,.8,length(fwidth(fg)));
    if(near>.01){
      vec2 fi=floor(fg);
      vec3 fn=normalize(N+(vec3(hash21(fi),hash21(fi+3.7),hash21(fi+9.1))-.5)*.55);
      float glit=pow(sat(dot(fn,H)),160.)*step(.5,hash21(fi+5.3));
      color+=keyLight*shade*glit*(.7+.6*nacre)*near*(1.-drip);
    }
  }
#endif
  if(under>.01){
    // Pairs of ceiling lights above the lane at eight-metre intervals.
    float station=odometer+dot(P-playerPos,playerDir);
    float beam=.5-.5*cos(station*.7853981634);
    vec3 shine=tunnelHue*under;
    float up=sat(N.y*.59+.35);
    color+=shine*base*(.285+.456*beam)*(.37+.72*up);
    float reflY=max(.035,R.y);
    vec3 spot=P+R*((6.28+playerPos.y-P.y)/reflY);
    float x=abs(dot(spot-playerPos,vec3(-playerDir.z,0.,playerDir.x)));
    float t=odometer+dot(spot-playerPos,playerDir);
    float edge=abs(mod(t,8.)-4.);
    float soft=exp(-abs(x-2.42)*2.454-max(0.,edge-1.)*1.477);
    color+=shine*soft*coat*smoothstep(.11,.384,R.y)*1.61;
  }
#ifndef LITE
  vec3 wet=textureLod(probe,reflect(-V,microN),.87).rgb;
  float keySpec=pow(sat(dot(microN,H)),88.)*shade;
  float beadGlint=pow(sat(dot(microN,normalize(vec3(-.69,.67,.316)))),13.);
  // A low-angle bead picks up the sky, but its centre still carries
  // the pigment of the door beneath the water. Use the same key shadow.
  vec3 meniscus=wet*(.237+f*.388)+keyLight*(1.576*keySpec+.154*beadGlint);
  color=mix(color,color*(.654-.152*f)+meniscus,drip);
  float right=smoothstep(-.4,.4,vLocal.x);
  float dirt=mix(coatState.y,coatState.z,right);
  float caked=mix(sillState.x,sillState.y,right);
  float low=1.-smoothstep(.08,.51,vLocal.y);
  float flung=1.-smoothstep(.043,.548,abs(abs(vLocal.x)-.866));
  float trail=smoothstep(-1.35,.76,vLocal.z)*flung+.22*low;
  float mineral=smoothstep(.362,.576,.54*textureGrain.g+.57*splatter.r-.14*noise);
  // A clean car keeps only a faint film; road grime builds as a smooth
  // gradient on the sills and on the aft faces in the wake.
  float aft=smoothstep(.3,.85,normalize(vFace).z)*(1.-smoothstep(.25,.75,vLocal.y));
  float veil=(.07+.64*dirt)*film+(.024+.48*dirt)*streak+(.035+.55*dirt)*(.6*low+.4*aft)*(.55+.45*film);
  float grains=(.411+trail)*(.34*dirt+.829*caked)*mineral*dirtMask;
  float mud=min(.91,veil+grains)*sat(varnish+.322*matte+.123*metal);
  vec3 earth=mix(vec3(.352,.297,.226),vec3(.165,.132,.102),sat(moisture*.87+stream*.33));
  earth*=.497+envY*.54+nl*shade*.68;
  color=mix(color,earth,mud);
#endif
  // A thin snow cap settles on the upward faces of cars standing still;
  // it is shed above walking pace (rest from Motor.updateAero/poseTraffic).
  // (Not in the hidden script's engraving, where a cap would spell it out.)
  if(snowCover>.01&&rest>.01&&vWheel.x<0.&&m!=6&&!script){
    vec3 up=normalize(vNormal);
    if(dot(up,V)<0.)up=-up;
    float grain=fract(sin(dot(floor(vLocal.xz*36.),vec2(12.9898,78.233)))*43758.5453);
    float cap=smoothstep(.5,.86,up.y+.08*grain)*snowCover*rest;
    vec3 flake=vec3(.84,.87,.91)*(ambient*1.15+keyLight*nl*shade*.9)+keyLight*shade*.05*pow(ndh,24.);
    color=mix(color,flake,min(.96,cap*1.3));
  }
  color*=mix(.088,1.,pow(occ,.907));
  if(vWheel.x>=0.)color=rollingSurface(color,m,ambient,reflection,shade);
  else color*=mix(.59,1.,smoothstep(.0,.47,vLocal.y+float(m==6||m==15||m==4)*.3));
#ifndef LITE
  if(m==3&&vWheel.x<0.)color=archLiner(color,ambient);
#endif
  color*=interiorShade;
  if(m==4||m==5)color+=ambient*.147*occ*(1.-max(vWheel.x,0.)*.83);
  if(m==11)color+=base*.224*occ;
  if(vHeat>.0001){
    float patina=.943+.057*cos(length(vLocal.yz)*989.);
    float t=vHeat*patina;
    color+=vec3(1.48*t,.686*t*t,.113*t*t*t);
  }
  if(m==9)color+=vec3(1.,.139,.074)*(1.34+brake*1.56);
  if(m==8)color+=vec3(1.,.073,.04)*(.16+brake*2.7);
  // The headlamp has a dark convex lens over a reflective cup. Only
  // the small focal image and light pipes are tagged as emitters.
  if(m==1&&wheelFinish.w<2.5&&vLocal.z< -1.54&&abs(vLocal.x)>.38&&vLocal.y>.53){
    // Thin optical coating on the glass, violet at the outer edge.
    // Lens normals are in the original frame, even after panel damage.
    vec3 n=normalize(vFace);
    vec3 axis=normalize(vec3(.076*sign(vLocal.x),wheelFinish.w>1.5?.21:.285,-1.));
    float incidence=sat(dot(n,axis));
    float caustic=smoothstep(.937,.999,incidence)*smoothstep(.59,.98,nv);
    float rim=1.-smoothstep(.73,.88,incidence);
    vec3 tint=wheelFinish.w>1.5?vec3(.219,.185,.126):vec3(.074,.173,.266);
    color=color*(.591+.25*f)+(.061+.219*rim)*vec3(.41,.44,.68)*occ;
    color+=tint*(.48+1.69*lamps)*caustic;
  }
  if(m==10){
    if(vLocal.z< -1.38&&wheelFinish.w<2.5){
      // Narrow forward lobe, a slower roll-off on a raised lamp at
      // oblique angles. Keep the glass edges beneath the white point.
      bool classic=wheelFinish.w>1.5;
      vec3 bulb=classic?vec3(1.,.823,.614):vec3(.766,.891,1.);
      float lobe=nv*nv;
      float flux=(.514+.52*lobe+.452*lobe*lobe)*(.86+lamps*1.89);
      flux*=mix(.67,1.,occ);
      if(vLocal.y<.53)flux*=classic?.533:.762;
      color=.676*min(color,vec3(.53))+bulb*flux/(.89+.604*flux);
    }else{
      color+=vec3(.78,.89,1.)*(vLocal.z>.7?(.08+reverse*1.56):(.76+1.23*lamps));
    }
  }
  // Surface tag in alpha permits a sharp player silhouette in the shutter pass.
  #ifdef LITE
    if(m>=7&&m<=10){
      vec2 pair=vLocal.z<0.?mirrorLamps.xy:mirrorLamps.zw;
      float power=mix(pair.x,pair.y,smoothstep(-.167,.167,vLocal.x));
      color*=mix(.095,1.,power);
    }
    float tag=.78;
  #else
    float tag=surfaceTag;
  #endif
  if(m==9 || (m==8 && brake>.1)) tag+=.116;
  if(beacon>.5&&(m==7||m==12)&&vLocal.y>1.48){
    // Slow alternating flash: red on the left half, blue on the right.
    float phase=fract(clock*.8+(m==12?.5:0.));
    float on=smoothstep(0.,.06,phase)*(1.-smoothstep(.4,.46,phase));
    color+=(m==12?vec3(.1,.3,1.):vec3(1.,.07,.04))*on*3.2;
    tag+=.116*on;
  }
  gl_FragColor=vec4(aerial(color,P),tag);
}`
export class Motor extends T.Group{
  constructor(data,common,lib,tint,sharedLayout){
    super()
    this.data=data
    const uniforms=this.params={...common,paintRGB:{value:paint(tint)},brake:{value:0},lamps:{value:0},reverse:{value:0},interiorShade:{value:1}}
    uniforms.coachFinish={value:new T.Vector4(0,0,0,data.id)}
    uniforms.beacon={value:0};uniforms.rest={value:0}
    // Registration seed, livery, trooper stripe height and door legend centre.
    const entry=modelOf(data.model??data.variant??data.id)
    uniforms.plateRear={value:data.plates?.rear??new T.Vector4()}
    uniforms.plateFront={value:data.plates?.front??new T.Vector4()}
    uniforms.plateInfo={value:new T.Vector4((61403+(data.model??0)*7741)%999983,entry.livery??0,entry.stripe?.[0]??0,entry.stripe?.[1]??0)}
    // In the light game (leggero.js) the player's car wears the paint of all the others: one program for the whole street, and one for crumpled sheet.
    const simple=data.lite||lightGame&&lacquer
    if(simple)uniforms.mirrorLamps={value:new T.Vector4(1,1,1,1)}
    uniforms.surfaceTag={value:data.lite?.78:.04}
    if(!data.lite){
      uniforms.coatState={value:new T.Vector4(.85,.044,.044,.174)}
      uniforms.sillState={value:new T.Vector3(.018,.018,0)}
      this.updateCabin=attachCabin(uniforms,data.id)
    }
    if(lacquer){coachUniforms(uniforms,data,common);laccaDi(uniforms.lacca.value,tint,mano(data.model??data.variant??data.id,tint),entry.file)}
    if(entry.rims&&uniforms.wheelRGB){const c=paint(entry.rims);uniforms.wheelRGB.value.set(c.r,c.g,c.b,entry.rimSheen??1)} // (wheels that leave the works in a colour of their own)
    this.updateRolling=attachRolling(this)
    this.material=new T.ShaderMaterial({vertexShader:lacquer?(simple?ariaDi(lib):'')+coachVertex(vertexShader):vertexShader,fragmentShader:lib+(lacquer?coachFragment:fragmentShader),uniforms,
      side:T.DoubleSide,defines:simple?{LITE:1}:{}})
    this.aria=lib // for the plate of dark under it (impronta.js), which stands in the same mist
    this.shell=new T.Mesh(data.body,this.material)
    this.shell.name=data.label??lineup[data.id].name
    this.add(this.shell)
    this.rims=[]
    for(const z of [data.rear,data.front]) for(const s of [-1,1]){
      const r=z>0?data.radius:data.frontRadius
      const obj=new T.Mesh(z>0&&data.wheelRear||data.wheel,this.material)
      obj.position.set(s*(z>0?data.offset:data.offsetFront??data.offset),r,z)
      obj.userData.radius=r
      obj.userData.rideOffset=0
      obj.userData.hubShift=0
      obj.scale.set(s,r/data.radius,s*r/data.radius)
      if(data.lite)obj.rotation.order='YXZ'
      else setupArm(obj)
      this.rims.push(obj)
      this.add(obj)
    }
    this.updateCalipers=attachCalipers(this)
    this.updateAero=attachAero(this,sharedLayout)
    this.updateFlex=attachFlex(this)
    if(lib&&vele(this)){vela(this.shell,this);livrea(this)} // (without light text it is the ghost of a time trial, which gets a material of its own, rival.js)
  }
  // kind: 'steel' bare sheet, 'film' matt wrap; else lacquer, and the colour tells which (materia.js)
  setPaint(tint,kind){this.params.paintRGB.value.copy(paint(tint));if(this.params.lacca)laccaDi(this.params.lacca.value,tint,kind,modelOf(this.data.model??this.data.variant??this.data.id).file);this.partnerTint=undefined}
  setDesign(order){
    const [livery,clearcoat,rims]=designFor(order)
    this.params.coachFinish.value.set(livery,clearcoat,rims,this.data.id);livrea(this)
  }
  // An order from the garage: only uniforms change, so nothing compiles. Whatever
  // is left out stays as the car left the works.
  //   paint second flip wheels calipers: a colour ('#rrggbb')   split 0..5: what wears the second one
  //   flake -1|0..1  pearl 0..1  sheen 0 gloss .5 satin 1 matt  rimSheen 0 polished .5 satin 1 gloss lacquer
  //   tint tintRear tintScreen -1|0 clear..1 black   dirt 0..1
  setOrder(o={}){
    const p=this.params;if(!p.paintMix)return this
    const c=hex=>hex==null?null:paint(hex),set=(v,q,w)=>v.set(q?.r??0,q?.g??0,q?.b??0,w)
    if(o.paint!=null)this.setPaint(o.paint,o.kind)
    const who=modelOf(this.data.model??this.data.variant??this.data.id),two=o.split?c(o.second):null,rim=c(o.wheels??who.rims),cal=c(o.calipers),flip=c(o.flip)
    set(p.paintTwo.value,two,two?o.split:0)
    p.paintMix.value.set(o.flake??who.flake??-1,o.pearl??0,o.sheen??who.sheen??-1,0)
    p.paintFlip.value.set(flip?.r??0,flip?.g??0,flip?.b??0)
    set(p.wheelRGB.value,rim,rim?o.rimSheen??who.rimSheen??1:-1)
    set(p.caliperRGB.value,cal,cal?1:0)
    p.glassTint.value.set(o.tint??-1,o.tintRear??o.tint??-1,o.tintScreen>=0?o.tintScreen:who.chiaro?0:-1,0) // (chiaro: a windshield through which one sees wheel and seats)
    p.sporco.value=o.dirt??0
    return this
  }
  // {rack,box,skis,bikes,lamps,hitch,flaps}: what fits the body, see partsFor() in accessori.js.
  setParts(o){return vesti(this,o)}
  poseTraffic(t,lamps,shutter=false){
    // Pooled cars may have come straight from a race or a different
    // starting slot. Reset the design in place without touching player
    // paint orders, damage uniforms or the common road materials.
    const design=t.remote?t.design:gridDesign(t.parked?0:t.grid)
    if(t.remote&&t.tint!==this.partnerTint){
      this.setPaint(t.tint)
      this.partnerTint=t.tint
    }
    if((this.data.lite||t.remote)&&!this.ordine)this.params.coachFinish.value.set(design[0],design[1],design[2],this.data.id) // (ordine: a design of the garage)
    livrea(this)
    selectRims(this)
    this.params.rest.value=manto(t,this.params.clock?.value??0,this.params.snowfall?.value??0)
    // A parked car is dark; dust and fallen leaves come with the spot.
    if(this.params.acceso){
      this.params.acceso.value=t.parked?0:1
      if(this.params.chiguida){this.guida??=this.params.chiguida.value.w;this.params.chiguida.value.w=t.parked?0:this.guida} // (nobody sits in a parked car, not even while its alarm flashes)
      this.params.leaves.value=t.leaves??0
      this.params.dusty.value=t.dusty??.12
      // Road haze in the wet: a car of the traffic brings its miles along, one that stands was rained clean, a rival starts as clean as you.
      this.params.strada.value=t.parked?.25:t.grid!=null?Math.min(1,Math.max(0,(t.travel||0)/2000)):.6+.4*((t.id??0)*.37%1)
    }
    this.params.plateInfo.value.x=t.plate??((t.grid??1)*7919+(t.id??0)*613+(t.remote?271:0))%999983
    // Competitors have real axle speeds and suspension, unlike the
    // kinematic village traffic. Beyond the timing line race.js keeps
    // distance moving but stops advancing their wheel phase.
    const coast=t.finished?Math.max(0,t.d-(t.finishLine??LENGTH)):0
    const rear=t.rearWheel==null?t.travel/this.data.radius:t.rearWheel+coast/this.data.radius
    const front=t.frontWheel==null?t.travel/this.data.frontRadius:t.frontWheel+coast/this.data.frontRadius
    this.pose(rear,t.steer||0,t.pitch||0,t.roll||0,t.heave||0,
      t.brakeLight??t.brake??0,lamps,t.reverseLight,front,t.visualRide??t.ride,shutter?t:null)
  }
  pose(rollRad,steer,pitch,roll,heave,brake,light,reverse=0,frontRad=rollRad,ride=null,shutter=null){
    this.updateRolling(ride,shutter)
    const turn=ride?Math.tan(steer):0
    const rack=turn*(this.data.offsetFront??this.data.offset)/(this.data.rear-this.data.front)
    for(let i=0;i<4;i++){
      const wheel=this.rims[i]
      wheel.rotation.x=i>1?-frontRad:-rollRad
      // Wheel models are ordered rear first. Each wheel follows the
      // filtered road contact, independent of any permanently bent upright.
      const hub=wheel.userData,contact=ride?.wheels[(i+2)%4]
      hub.rideOffset=contact?.travel??0
      wheel.position.y=hub.radius+hub.rideOffset+hub.hubShift
      // The inner wheel runs on a tighter circle than the outer one.
      if(i>1)wheel.rotation.y=ride?-Math.atan(turn/(1+(i===2?1:-1)*rack)):-steer
      if(hub.arm)moveArm(wheel,pitch,roll,heave,contact)
    }
    this.updateCalipers?.()
    this.updateFlex?.(ride)
    this.updateCabin?.(steer,pitch,roll)
    this.shell.rotation.set(pitch,0,roll)
    this.shell.position.y=heave+(this.lift||0) // lift: springs from the garage
    this.params.brake.value=brake
    this.params.lamps.value=light
    this.data.palpebre?.(light,this.shell.geometry)
    this.params.reverse.value=reverse?1:0
  }
}

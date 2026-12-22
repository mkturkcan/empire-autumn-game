// Intertempi / Punta Stella. Both kits are built in art/Cronometro.blend.
// Layer zero shares scene depth, the cached sun map and both reflections.
import * as T from 'three'
import {binary} from './asset.js'
import {common} from './light.js'
import {bank,heading,roadPoint,altitude,terrainHeight,smooth,STAGE,LENGTH} from './route.js'
import {cuts} from './scatter.js'

const FINISH=LENGTH/STAGE

async function archive(){
  const resource=await binary('./models/cronometro.bin')
  if(!resource.ok)throw Error('Missing course timing equipment')
  let buffer=await resource.arrayBuffer()
  if(new Uint8Array(buffer)[0]===31){
    const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
    buffer=await new Response(stream).arrayBuffer()
  }
  const bytes=new DataView(buffer)
  if(bytes.getUint32(0,true)!==0x314e5243)throw Error('Unsupported Cronometro mesh')
  let offset=4
  function read(){
    const n=bytes.getUint32(offset,true)
    const far=bytes.getUint32(offset+4,true)
    const near=bytes.getUint32(offset+8,true)
    offset+=12
    const xyz=new Float32Array(n*3)
    const normal=new Int8Array(n*3)
    const enamel=new Uint8Array(n*4)
    for(let i=0;i<n;i++,offset+=13){
      for(let j=0;j<3;j++){
        xyz[i*3+j]=bytes.getInt16(offset+2*j,true)/4096
        normal[i*3+j]=bytes.getInt8(offset+6+j)
      }
      for(let j=0;j<4;j++)enamel[i*4+j]=bytes.getUint8(offset+9+j)
    }
    const ids=new Uint16Array(near)
    for(let i=0;i<near;i++,offset+=2)ids[i]=bytes.getUint16(offset,true)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    geometry.setAttribute('enamel',new T.BufferAttribute(enamel,4))
    // Blender layout before terrain fitting: the livery prints read it.
    geometry.setAttribute('rest',new T.BufferAttribute(xyz.slice(),3))
    geometry.setIndex(new T.BufferAttribute(ids,1))
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,2.8,-.25),6.81)
    return {geometry,datum:xyz.slice(),far,near}
  }
  const kits=[read(),read()]
  if(offset!==buffer.byteLength)throw Error('Incomplete timing data')
  return kits
}

// The left finish tower steps behind Stella's travertine bollard. Its
// partner fits the slot in front of the dry-stone terraces. Elsewhere the
// three rubber shoes seat independently, including on the San Luca paving.
function foot(d,l,t,read){
  if(d===LENGTH&&l<0)return .184
  if(d===2*STAGE)return .124+.037*(Math.abs(l)-4.616)
  const s=Math.sign(l),a=Math.abs(l),x=d+t,k=Math.floor(x/2)*2
  let j=0
  while(j<cuts.length-2&&cuts[j+1]<a)j++
  const i=s>0?j:j+1,r=i+s
  const p=(a-cuts[i])/(cuts[r]-cuts[i]),q=(x-k)*.5
  const b=read(k,s,r),e=read(k+2,s,i)
  const h=p+q<1?read(k,s,i)*(1-p-q)+b*p+e*q:
    read(k+2,s,r)*(p+q-1)+b*(1-q)+e*(1-p)
  return h-altitude(d)-bank(d)*l
}

// Surveyed in metres from the painted line. The first two columns are the
// longitudinal positions of the west and east mast sockets. The final
// column sets the east cell back from its nominal foot. Its optical axis
// remains on the line. The west flag at 16 km sits in front of a fir.
const sockets=[
  [1.326,.872,.023],
  [.714,.715,.166],
  [.634,.836,-.077],
  [-.758,1.713,-.055],
  [.596,1.433,-.272]
]
function fit(kit,d){
  const {geometry,datum}=kit
  const pos=geometry.attributes.position
  const slope=bank(d)
  const survey=kit.split?sockets[d/STAGE-1]:null
  // Duplicate vertices on each chamfer share a handful of terrain
  // samples on three cross sections. Cache them for the whole site.
  const ground=new Float64Array(6*cuts.length).fill(NaN)
  function read(k,s,j){
    const index=(k-d+2+(s>0?1:0))*cuts.length+j
    if(Number.isNaN(ground[index]))ground[index]=terrainHeight(k,s*cuts[j])
    return ground[index]
  }
  for(let i=0;i<pos.count;i++){
    const h=datum[i*3+1]
    let x=datum[i*3],z=datum[i*3+2]
    if(survey){
      // In the Blender layout the stands end at +0.29 m. The entire
      // pennant and sector repeater start beyond +0.39 m.
      if(z<-.36)z+=.806-survey[x<0?0:1]
      else if(x>0)x+=survey[2]
    }
    // Preserve the rigid lens housings and their common optical axis.
    let y=h+slope*x
    if(h<.71)y+=foot(d,x,-z,read)*(1-smooth(.067,.71,h))
    pos.setXYZ(i,x,y,z)
  }
  pos.needsUpdate=true
}

// Empire Autumn livery over the lettering modelled into the Blender kits.
// Each print is an object-space window on one face of a kit. Inside it the
// raised cream letters take the panel colour and the new text is printed
// from a canvas onto texels that match that panel colour, so stripes,
// borders and chequers keep their paint. Text runs along x, or up along y
// with the letter tops toward -x ("vertical").
const cream='#f7efd6'
const prints=[
  // Split gate: the two feather flags (front) and the timing box (back).
  [
    // Flag letters face either way; the panel colour picks the printed side.
    // Both sides are printed: seen from behind, the text is turned to read.
    {box:[-5.7,2.6,-4.9,4.12],z:[-1.0,-.8,0],vertical:true,bg:[29,31,34],text:'EMPIRE\nAUTUMN'},
    {box:[4.98,2.6,5.52,4.02],z:[-1.0,-.8,0],vertical:true,bg:[249,97,16],text:'EMPIRE\nAUTUMN'},
    {box:[-5.56,1.64,-5.08,1.88],z:[-.75,-.4,-1],bg:[50,51,49],text:'EMPIRE AUTUMN',mirror:true}
  ],
  // Finish arch: top banners, both tower drops and the beam back.
  [
    {box:[-4.12,5.08,-2.12,5.66],z:[.3,.4,1],bg:[29,31,34],text:'EMPIRE AUTUMN'},
    {box:[2.08,5.08,4.02,5.66],z:[.3,.4,1],bg:[249,97,16],text:'FINISH'},
    {box:[-5.63,1.2,-5.37,3.05],z:[.25,.33,1],vertical:true,bg:[29,31,34],text:'EMPIRE AUTUMN'},
    {box:[4.70,1.2,4.93,3.05],z:[.25,.33,1],vertical:true,bg:[29,31,34],text:'EMPIRE AUTUMN'},
    {box:[-1.55,5.12,1.55,5.5],z:[-.4,-.24,-1],bg:[29,31,34],text:'UPSTATE NEW YORK',mirror:true}
  ]
]
const MAX_PRINTS=5
function printSheet(){
  const cn=document.createElement('canvas')
  cn.width=1024;cn.height=128*8
  const c=cn.getContext('2d')
  let row=0
  for(const kit of prints)for(const p of kit){
    const [x0,y0,x1,y1]=p.box
    const aspect=p.vertical?(y1-y0)/(x1-x0):(x1-x0)/(y1-y0)
    const w=Math.min(1024,Math.round(128*aspect)),h=128,y=row*128
    c.save()
    c.beginPath();c.rect(0,y,w,h);c.clip()
    const lines=p.text.split('\n'),size=Math.round(h*(lines.length>1?.4:.62))
    c.font='700 '+size+'px Bahnschrift,"Roboto Condensed","Arial Narrow",Arial,sans-serif'
    const tw=Math.max(...lines.map(l=>c.measureText(l).width)),fit=Math.min(1,w*.88/tw)
    c.translate(w/2,y+h*.53)
    if(p.mirror)c.scale(-1,1)
    c.scale(fit,1)
    c.fillStyle=cream;c.textAlign='center';c.textBaseline='middle'
    lines.forEach((l,i)=>c.fillText(l,0,(i-(lines.length-1)/2)*size*1.08))
    c.restore()
    p.tile=[0,1-(y+h)/cn.height,w/1024,h/cn.height]
    row++
  }
  const t=new T.CanvasTexture(cn)
  t.flipY=true
  t.anisotropy=4
  t.generateMipmaps=true
  return t
}
function printUniforms(){
  const v4=()=>Array.from({length:MAX_PRINTS},()=>new T.Vector4())
  return {printBox:{value:v4()},printDepth:{value:v4()},printTile:{value:v4()},
    printBg:{value:Array.from({length:MAX_PRINTS},()=>new T.Vector3())},printCount:{value:0}}
}
function usePrints(uniforms,kit){
  const list=prints[kit]
  uniforms.printCount.value=list.length
  list.forEach((p,i)=>{
    uniforms.printBox.value[i].set(...p.box)
    uniforms.printDepth.value[i].set(p.z[0],p.z[1],p.z[2],p.vertical?1:0)
    uniforms.printTile.value[i].set(...p.tile)
    uniforms.printBg.value[i].set(...p.bg.map(x=>x/255))
  })
}

const vertex=/*glsl*/`
  attribute vec4 enamel;
  attribute vec3 rest;
  varying vec3 P,N,C,O,ON;
  flat varying float finishCode;
  varying float behind;
  uniform int digits[8];
  uniform float flagClock,wind;

  void main(){
    vec3 p=position;
    vec3 n=normal;
    O=rest;ON=normal;
    C=enamel.rgb*(1./255.);
    finishCode=enamel.w;
    if(enamel.w>31.5){
      int lamp=int(enamel.w)-32;
      int address=lamp/7;
      int bit=1<<(lamp-7*address);
      finishCode=(digits[address]&bit)!=0 ? 7. : 10.;
    }
    if(enamel.w==4.||enamel.w==5.){
      // A stiff feather spar anchors the sleeve. The print and folded
      // fabric share the same displacement on the free edge.
      float rise=clamp((p.y-2.428)/2.037,0.,1.);
      float u=clamp((abs(p.x)-4.945-.087*rise*rise)*1.54,0.,1.);
      float phase=p.y*2.7+sign(p.x)*1.81-flagClock*3.18;
      float breeze=.028+.015*clamp(wind,0.,2.);
      float wave=sin(phase)+.27*sin(2.13*phase+1.4);
      p.z+=u*breeze*wave;
      p.y+=u*.011*cos(phase*.93);
      n.y-=u*breeze*2.7*(cos(phase)+.575*cos(2.13*phase+1.4));
      n.x-=sign(p.x)*breeze*1.54*wave;
    }
    N=mat3(modelMatrix)*n;
    P=(modelMatrix*vec4(p,1.)).xyz;
    behind=dot(cameraPosition-P,modelMatrix[2].xyz);
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
  }
`

const fragment=common+/*glsl*/`
  varying vec3 P,N,C,O,ON;
  flat varying float finishCode;
  varying float behind;
  uniform float damp;
  uniform vec3 gateSignal;
  uniform sampler2D printSheet;
  uniform vec4 printBox[${MAX_PRINTS}],printDepth[${MAX_PRINTS}],printTile[${MAX_PRINTS}];
  uniform vec3 printBg[${MAX_PRINTS}];
  uniform int printCount;
  vec3 livery(vec3 c,inout float k){
    bool letter=(k==5.||k==2.)&&c.r>.9&&c.g>.88&&c.b>.78;
    for(int i=0;i<${MAX_PRINTS};i++){
      if(i>=printCount)break;
      vec4 b=printBox[i],z=printDepth[i];
      if(O.x<b.x||O.x>b.z||O.y<b.y||O.y>b.w||O.z<z.x||O.z>z.y||z.z!=0.&&ON.z*z.z<.2)continue;
      vec3 bg=printBg[i];
      // A letter that is painted over takes the finish of its ground along with the colour.
      if(letter){c=bg;k=k==5.?4.:z.z<0.?0.:k;}
      if(dot(abs(c-bg),vec3(1))>.06)return c;
      vec2 q=(O.xy-b.xy)/(b.zw-b.xy);
      vec2 uv=z.w>.5?vec2(q.y,1.-q.x):q;
      if(z.z==0.&&behind<0.)uv=z.w>.5?vec2(uv.x,1.-uv.y):vec2(1.-uv.x,uv.y);
      vec4 t=printTile[i];
      float ink=texture2D(printSheet,t.xy+uv*t.zw).a;
      return mix(bg,vec3(.969,.937,.839),ink);
    }
    return c;
  }
  void main(){
    float k=finishCode;
    vec3 paint=livery(C,k);
    vec3 v=safeNorm(cameraPosition-P);
    vec3 n=safeNorm(N);
    if(dot(n,v)<0.)n=-n;
    float rim=1.-abs(dot(n,v));
    float ndl=dot(n,sun);
    float cloth=float(k==4.||k==5.);
    // Against the sun the raised letters stood in the shadow of their own flag, and the old name showed
    // through as dark shapes: the light is looked up just in front of the cloth.
    float shade=surfaceLight(P+sun*(.07*cloth),n);
    float metal=float(k==1.);
    float glass=float(k==3.);
    vec3 diffuse=ambientLight(n,P)+vec3(.035,.032,.029);
    float direct=.074+.82*max(0.,ndl);
    direct+=cloth*(.47*max(0.,-ndl)+.18*sunShaft(-v));
    vec3 colour=paint*(diffuse+keyLight*(direct*shade));
    vec3 halfRay=safeNorm(v+sun);
    float lobe=pow(sat(dot(n,halfRay)),24.+metal*39.+glass*56.);
    float gloss=.025+metal*.39+glass*.19+.051*damp;
    colour+=keyLight*(shade*lobe*gloss);
    vec3 ray=reflect(-v,n);
    colour+=mix(vec3(.045,.037,.026),mist,smoothstep(-.044,.32,ray.y))*
      (glass*.117+metal*.129+gloss*.43*sq(rim));
    if(k==5.||k==2.)colour+=paint*.053;
    if(k==6.)colour=gateSignal;
    if(k==7.)colour=vec3(1.69,.55,.069)*(.94+.132*dusk+.087*rainCloud);
    if(k==8.)colour=vec3(1.24,1.04,.763)*(.61+.51*dusk+.31*rainCloud);
    if(k==10.)colour=vec3(.086,.048,.026)*(.731+.183*shade);
    gl_FragColor=vec4(aerial(colour,P),1.);
  }
`

// Segment order follows each Blender lamp face, starting at twelve
// o'clock, clockwise around the perimeter and then the centre stroke.
const numeral=[63,6,91,79,102,109,125,7,127,111]
function clock(digits,seconds){
  const ms=Math.min(59999999,Math.max(0,Math.floor(seconds*1000+1e-6)))
  const minutes=Math.floor(ms/60000)
  digits[0]=minutes>=100?numeral[Math.floor(minutes/100)]:0
  digits[1]=numeral[Math.floor(minutes/10)%10]
  digits[2]=numeral[minutes%10]
  digits[3]=numeral[Math.floor(ms/10000)%6]
  digits[4]=numeral[Math.floor(ms/1000)%10]
  digits[5]=numeral[Math.floor(ms/100)%10]
  digits[6]=numeral[Math.floor(ms/10)%10]
  digits[7]=numeral[ms%10]
}

export async function loadTiming(u){
  const kits=await archive()
  kits[0].split=true
  const digits=new Int32Array(8)
  const signal=new T.Vector3()
  const livery=printUniforms()
  const material=new T.ShaderMaterial({
    name:'Cronometro / printed canvas, aluminium, live cells',
    uniforms:{...u,digits:{value:digits},gateSignal:{value:signal},flagClock:{value:0},
      printSheet:{value:printSheet()},...livery},
    side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment
  })
  const root=new T.Group()
  root.name='Timing gate / Empire Autumn'
  const mesh=new T.Mesh(kits[0].geometry,material)
  mesh.name='Time trial / split'
  root.add(mesh)
  root.visible=false
  let current=0
  // The nearest gate of the course being timed: the start gantry, the
  // 4 km split gantries strictly inside it, and the finish arch with its
  // clock at the course's own finish line (any station, not just 24 km).
  function gateNear(s){
    const start=s.start??0,end=s.finishLine??LENGTH
    let best=null
    const consider=(d,kind,place)=>{
      const gap=d-s.d
      if(gap< -273||gap>(kind===1?591:398))return
      if(!best||Math.abs(gap)<Math.abs(best.gap))best={d,kind,place,gap}
    }
    consider(end,1,FINISH)
    if(start>0)consider(start,0,0)
    for(let d=(Math.floor(start/STAGE)+1)*STAGE;d<end;d+=STAGE)consider(d,0,d/STAGE)
    return best
  }
  function update(s){
    const gate=(s.racing||s.competing)?gateNear(s):null
    if(!gate){
      root.visible=false
      return
    }
    const {d,gap,place}=gate
    const finish=gate.kind===1
    const kit=kits[finish?1:0]
    if(current!==d+'/'+gate.kind){
      current=d+'/'+gate.kind
      fit(kit,d)
      usePrints(livery,finish?1:0)
      mesh.geometry=kit.geometry
      mesh.name=finish?'Finish / '+d+' m':'Split / 0'+place
      roadPoint(d,0,0,root.position)
      root.rotation.y=-heading(d)
    }
    root.visible=true
    kit.geometry.setDrawRange(0,Math.abs(gap)<79?kit.near:kit.far)
    const time=s.time||0
    material.uniforms.flagClock.value=time%2048
    if(!s.started)signal.set(.301,.103,.015)
    else if(finish?s.finished:s.d>=d){
      const fired=1.-smooth(0,5,-gap)
      signal.set(.097+fired*.243,.963+fired*.434,.48+fired*.221)
    }else{
      const armed=.9+Math.sin(time*4.3)*.1
      signal.set(1.273*armed,.419*armed,.045)
    }
    if(finish)clock(digits,s.started?s.timing||0:0)
    else {digits[0]=numeral[0];digits[1]=numeral[place]}
  }
  return {root,update}
}


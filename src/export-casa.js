// Everything built beside the real roads, for the USD export (export-real.js):
// houses, landmarks and shops, street furniture, masonry parapets, drives and
// lots. They all share one packed mesh format and one shader (real-casa.js):
// per vertex a uv in metres, a tint and a code that names a scan or a look
// drawn in the shader. The scans go into the stage as they are; what the
// shader draws (repainted boards, laps, shingle courses, windows, doors,
// lettering) is baked here once into small tiles and atlases, so that any USD
// renderer shows it without that shader. Dirt, moss, rain streaks and the
// rooms behind the glass are not carried over.
import {LAYERS,C} from './real-casa.js'
import {real,roadPoint,heading,RAIL,PAVE} from './route.js'
import {muro,pali,lampioni} from './luoghi-dati.js'

const {floor,min,max,abs,hypot,round,sqrt,cos,sin,PI}=Math
const sat=x=>x<0?0:x>1?1:x
const sstep=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const fract=x=>x-floor(x)
const mix=(a,b,t)=>a+(b-a)*t
const LIN=Float32Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})
const S8=Uint8Array.from({length:4097},(_,i)=>{const v=i/4096;return round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))})
export const srgb8=v=>S8[(sat(v)*4096+.5)|0]
const hash=(x,y=0)=>fract(sin(x*127.1+y*311.7+17.3)*43758.5453)
const hex=t=>t.map(v=>srgb8(v).toString(16).padStart(2,'0')).join('')
const css=(t,a=1)=>`rgba(${t.map(srgb8).join(',')},${a})`
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})]}
const encode=(cn,type,q=.9)=>new Promise(res=>cn.toBlob(b=>b.arrayBuffer().then(x=>res(new Uint8Array(x))),type,q))
const jpg=(c,q)=>encode(c,'image/jpeg',q),png=c=>encode(c,'image/png')

// ------------------------------------------------------------- harvest
// Every cell stands in memory from the start of the game, whatever level of
// detail the camera shows: take the full one, never 'far'.
export function raccogli(roots){
  const cells=[]
  for(const root of roots)if(root){
    root.updateMatrixWorld(true)
    root.traverse(o=>{
      const a=o.isMesh&&o.geometry?.attributes
      if(!a||!a.position||o.name==='far')return
      // (windows and shop panes hang under the walls they belong to)
      const su=o.parent?.name==='detail'?o.parent.parent:o.parent
      const kind=a.wuv?(/^Drives/.test(o.name)?'drive':o.name==='near'?(/Fittings/.test(su?.name)?'fitting':'trim'):/^Places/.test(su?.name)?'place':'house'):a.leaf?'shrub':null
      if(!kind)return
      // in doubles: ten kilometres from the origin a float is 1 mm off, and
      // lettering stands 1 to 2 mm before its board
      const p=a.position,n=p.count,P=new Float64Array(n*3),e=o.matrixWorld.elements,q=p.array,off=p.isInterleavedBufferAttribute?null:q
      for(let i=0;i<n;i++){const x=off?off[i*3]:p.getX(i),y=off?off[i*3+1]:p.getY(i),z=off?off[i*3+2]:p.getZ(i)
        P[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];P[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
      const raw=k=>{const t=a[k];if(!t)return null;const s=t.itemSize,out=new Float32Array(n*s);for(let i=0;i<n;i++)for(let j=0;j<s;j++)out[i*s+j]=t.getComponent(i,j);return out}
      const I=o.geometry.index?Uint32Array.from(o.geometry.index.array):Uint32Array.from({length:n},(_,i)=>i)
      const name=(kind==='shrub'?'Shrubs • '+(o.parent?.parent?.name??'').replace(/^.*• /,''):kind==='house'||kind==='place'||kind==='trim'||kind==='fitting'?su.name:o.name)
      let cx=0,cz=0;for(let i=0;i<n;i++){cx+=P[i*3];cz+=P[i*3+2]}
      cells.push({name,kind,mesh:o,P,I,wuv:raw('wuv'),tint:raw('tint'),info:raw('info'),uv:raw('uv'),leaf:raw('leaf'),cx:cx/n,cz:cz/n,material:o.material})
    })
  }
  return cells
}

// ------------------------------------------------------------- classes
// What a triangle is, for the semantic labels. The meshes hold a pole, its
// lamp and the wall beside it in one buffer, so poles are told by the places
// where the game sets them and parapets by the run of wall along the road.
export function classi(near){
  const S=8,bin=new Map(),put=(x,z,y,arm,reach)=>{const k=floor(x/S)+','+floor(z/S);if(!bin.has(k))bin.set(k,[]);bin.get(k).push([x,z,y,arm,reach])}
  for(const v of pali())for(const p of v.line)put(p.x,p.z,p.y,4.5,1.75)
  for(const [,,x,y,z] of lampioni)put(x,z,y,2.3,1.6)
  for(const l of real?.poles||[])for(const p of l.pts)put(p[0],p[2],p[1],4.5,2.2)
  const pole=(x,y,z)=>{
    const i=floor(x/S),j=floor(z/S)
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [px,pz,py,arm,reach] of bin.get((i+a)+','+(j+b))||[]){
      const r=hypot(px-x,pz-z);if(r<.42||r<reach&&y-py>arm)return true
    }
    return false
  }
  const runs=new Map(),wall=(d,s)=>{const k=(round(d/2)*2+4000)*2+(s>0?1:0);let v=runs.get(k);if(v===undefined)runs.set(k,v=muro(round(d/2)*2,s));return v}
  const parapet=(x,z)=>{
    const n=near(x,z,14);if(!n)return false
    const a=heading(n.d),c=roadPoint(n.d,0,0),l=(x-c.x)*cos(a)+(z-c.z)*sin(a)
    return abs(l)>RAIL-.32&&abs(l)<RAIL+.5&&wall(n.d,l<0?-1:1)
  }
  return (kind,code,x,y,z)=>{
    if(code===C.SIGN||code===C.NEON)return 'sign'
    if(code===C.LEAF||code===C.CORE||code===C.MUM)return 'vegetation.low'
    // kerbs, slabs and brick bands of the villages lie in the meshes of the shops
    if(code===C.COTTO)return 'sidewalk'
    if(code===13&&kind==='place'){const n=near(x,z,14);if(n){const c=roadPoint(n.d,0,0);if(n.dist<PAVE+4.5&&abs(y-c.y)<.5)return 'sidewalk'}}
    if(kind==='drive')return code===C.TAR?'driveway':code===C.GRAVEL?'gravel':code===C.TRIM?'lane_marking':'sidewalk'
    if(pole(x,y,z))return 'pole'
    if((kind==='place'||kind==='fitting')&&parapet(x,z))return 'wall'
    return kind==='fitting'||code===C.PUMPKIN||code===C.STRAW||code===C.FLAG?'object':'building'
  }
}
// Semantic labels and physics per class. Side roads, drives and lots carry
// 'road' with their own surface as a second label.
export const CLASSI={
  building:{group:'Buildings',sem:[['class','building']],phys:'Terrain'},
  wall:{group:'Roadside',sem:[['class','wall']],phys:'Rock'},
  pole:{group:'Roadside',sem:[['class','pole']],phys:'Terrain'},
  sign:{group:'Signs',sem:[['class','sign'],['sign_type','shop']],phys:'Steel'},
  object:{group:'Roadside',sem:[['class','object']],phys:'Terrain'},
  'vegetation.low':{group:'Plants',sem:[['class','vegetation.low']]},
  driveway:{group:'Road',sem:[['class','road'],['surface','driveway']],phys:'Road'},
  gravel:{group:'Road',sem:[['class','road'],['surface','gravel_drive']],phys:'Shoulder'},
  sidewalk:{group:'Road',sem:[['class','sidewalk']],phys:'Road'},
  lane_marking:{group:'Road',sem:[['class','lane_marking']]}
}

// ------------------------------------------------------------- looks
const PLAIN={[C.TRIM]:['vernice',1],[C.DARK]:['ferro',1],[C.LAMP]:['vernice',0],[C.ROOFING]:['opaco',.95],[C.PUMPKIN]:['vernice',.85],[C.CORE]:['opaco',.4],[C.PALO]:['opaco',.9],[C.SCREEN]:['opaco',.6],[C.SHUTTER]:['vernice',.85]}
const FINISH={vernice:{roughness:.55},ferro:{roughness:.45,metallic:.3},opaco:{roughness:.9}}
// tiles drawn here: name, metres across and up, roughness, has its own normal
const TILES={[C.LATTICE]:['graticcio',.44,.44,.6],[C.LOGS]:['catasta',1.28,1.28,.9],[C.LOGWALL]:['tronchi',2.16,1.08,.7,1],[C.FISH]:['scaglie',1.2,1.28,.6],[C.SOLAR]:['solare',.996,.996,.12],[C.STRAW]:['paglia',.8,.8,.9],[C.LEAF]:['siepe',1.2,1.2,.85],[C.COTTO]:['lastricato',.82,.832,.85],[C.MUM]:['crisantemo',.3226,.3226,.82]}
const ROOF={5:[2.2,2.28,.19],6:[2.1,2.002,.143],7:[1.65,1.716,.143]}
// windows: sash patterns across, rows up; doors likewise
const WIN={w:146,h:256,cols:14,kinds:7,moods:3},DOOR={w:128,h:256,kinds:5}
const near3=(list,t)=>{let b=0,m=1e9;list.forEach((c,i)=>{const e=(sqrt(c[0])-sqrt(t[0]))**2+(sqrt(c[1])-sqrt(t[1]))**2+(sqrt(c[2])-sqrt(t[2]))**2;if(e<m){m=e;b=i}});return [b,m]}
// tints seen, weighted by area, gathered into few enough colours
function grappoli(seen,step,most){
  const list=[...seen.values()].sort((a,b)=>b[3]-a[3]),out=[]
  for(const t of list){const [i,e]=out.length?near3(out,t):[0,1e9];if(e<step*step||out.length>=most)continue;out.push([t[0],t[1],t[2]]);void i}
  return out
}

export class Stile{
  constructor({scanSet,constMat,gen,write,log}){Object.assign(this,{scanSet,constMat,gen,write,log});this.seen=new Map();this.memo=new Map();this.pal=new Map();this.signs=new Map()}
  note(base,t,area){
    let m=this.seen.get(base);if(!m)this.seen.set(base,m=new Map())
    const k=(round(sqrt(t[0])*48)<<16)|(round(sqrt(t[1])*48)<<8)|round(sqrt(t[2])*48),v=m.get(k)
    if(v)v[3]+=area;else m.set(k,[t[0],t[1],t[2],area])
  }
  base(code,painted){
    if(code<20)return (code in ROOF&&!painted?'r':painted?'p':'s')+code
    if(code in TILES)return 't'+code
    return code===C.GLASS?'win':code===C.DOOR?'door':code===C.AWNING?'awn':null
  }
  // No paint keeps its pure colour: the sun takes it out of the south and west
  // sides (real-casa.js, stinto). The face's normal and the house's age decide.
  faded(c,t){
    const {P,I,tint,info}=c,v=I[t],code=info[v*4],T=[tint[v*4],tint[v*4+1],tint[v*4+2]],board=code<20&&tint[v*4+3]>.5
    // white paint outdoors gives back .7 of the light, not .85
    if(board||code>31&&code<35){const l=.2126*T[0]+.7152*T[1]+.0722*T[2],g=1/(1+(board?.55:.4)*max(0,l-.45));for(let j=0;j<3;j++)T[j]*=g}
    // (a century of road spray and soot on the parapet of Storm King; muretti.js)
    if(board&&code===15&&real.id==='ny218'&&abs(T[0]-.262)<.01&&abs(T[2]-.247)<.01)for(let j=0;j<3;j++)T[j]*=[.6,.54,.46][j]
    if(!board&&code!==C.TRIM&&code!==C.SHUTTER)return T
    const a=I[t]*3,b=I[t+1]*3,d=I[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[d]-P[a],vy=P[d+1]-P[a+1],vz=P[d+2]-P[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=hypot(x,y,z)||1,side=sat(z/l*.8+.2),hi=max(...T),lo=min(...T),L=T[0]*.3+T[1]*.55+T[2]*.15
    let k=.04,gain=.97
    if(board){if(abs(y/l)>=.5)return T;const q=sat((-.42*x+.9*z)/l*.75+.25)*(.12+.42*fract(info[v*4+3]*.1373))*.9;k=.05+q;gain=.96*(1+.2*q)}
    else if(code===C.SHUTTER)k=.06+.27*side
    else k=.04+.2*side
    k=sat(k+.34*sstep(.42,.9,(hi-lo)/max(hi,.01)));return T.map(w=>(w+(L-w)*k)*gain)
  }
  // First pass: which colours on what, how much of each, and the lettering.
  count(cells){
    for(const c of cells){
      if(!c.wuv)continue
      const {P,I,tint,info}=c
      for(let t=0;t<I.length;t+=3){
        const v=I[t],code=info[v*4]
        const ax=P[I[t+1]*3]-P[v*3],ay=P[I[t+1]*3+1]-P[v*3+1],az=P[I[t+1]*3+2]-P[v*3+2],bx=P[I[t+2]*3]-P[v*3],by=P[I[t+2]*3+1]-P[v*3+1],bz=P[I[t+2]*3+2]-P[v*3+2]
        const area=.5*hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
        const b=this.base(code,tint[v*4+3]>.5)
        if(b)this.note(b,this.faded(c,t),area)
        if(code===C.SIGN||code===C.NEON)this.letters(c,t,code)
      }
    }
  }
  letters(c,t,code){
    const tex=c.material?.uniforms?.bSigns?.value,img=tex?.image
    if(!img||!(img.width>1))return
    let a=this.signs.get(tex);if(!a){a={i:this.signs.size,rects:new Map(),img};this.signs.set(tex,a)}
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9
    for(let j=0;j<3;j++){const v=c.I[t+j],u=c.wuv[v*2],w=(c.info[v*4+1]+c.wuv[v*2+1])/32;u0=min(u0,u);u1=max(u1,u);v0=min(v0,w);v1=max(v1,w)}
    const k=[u0,u1,v0,v1].map(v=>round(v*2048)).join(',')
    if(!a.rects.has(k)){const i=c.I[t]*4;a.rects.set(k,{u0,u1,v0,v1,ink:code===C.NEON?[.012,.012,.012]:[c.tint[i],c.tint[i+1],c.tint[i+2]]})}
  }
  async image(id,n=1024){
    const b=await (await fetch(`./scan/tex/${id}/diff.jpg`)).blob(),m=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
    const [c,x]=canvas(n,n);x.drawImage(m,0,0,n,n);return {c,x,d:x.getImageData(0,0,n,n)}
  }
  // A tile of light and dark, 1 stored as .5: the material's tint gives it its
  // colour, as the shader repaints a scanned board by its own luminance.
  tile(name,w,h,fn,q=.9){return this.gen(`casa_${name}.jpg`,async()=>{
    const [c,x]=canvas(w,h),d=x.createImageData(w,h),a=d.data
    for(let y=0;y<h;y++)for(let i=0;i<w;i++){const v=fn((i+.5)/w,1-(y+.5)/h),o=(y*w+i)*4,r=v.length?v:[v,v,v];a[o]=srgb8(r[0]*.5);a[o+1]=srgb8(r[1]*.5);a[o+2]=srgb8(r[2]*.5);a[o+3]=255}
    x.putImageData(d,0,0);return jpg(c,q)})}
  bump(name,w,h,fn){return this.gen(`casa_${name}_n.jpg`,async()=>{
    const [c,x]=canvas(w,h),d=x.createImageData(w,h),a=d.data
    for(let y=0;y<h;y++)for(let i=0;i<w;i++){const v=fn((i+.5)/w,1-(y+.5)/h),l=hypot(...v),o=(y*w+i)*4;a[o]=(v[0]/l*.5+.5)*255;a[o+1]=(v[1]/l*.5+.5)*255;a[o+2]=(v[2]/l*.5+.5)*255;a[o+3]=255}
    x.putImageData(d,0,0);return jpg(c,.95)})}
  // Painted boards: the grain of the scan, and on lap siding the laps.
  async painted(code){
    const [id,tile,,w,mean]=LAYERS[code],k=code===0?.26:.85*(code===17||code===15||code===14?1:code<5?.55:.82)
    const lap=v=>{const s=fract(v*10),lip=1-sstep(0,.09,s);return [lip,s]}
    const file=await this.gen(`casa_dipinto_${code}.jpg`,async()=>{
      const n=1024,{c,x,d}=await this.image(id,n),a=d.data
      for(let y=0;y<n;y++)for(let i=0;i<n;i++){
        const o=(y*n+i)*4,lum=(LIN[a[o]]*w[0]+LIN[a[o+1]]*w[1]+LIN[a[o+2]]*w[2])/mean;let v=1+(lum-1)*k
        if(code===0){const [lip,s]=lap(1-(y+.5)/n);v*=mix(1,.42,lip)*(.92+.08*s)}
        a[o]=a[o+1]=a[o+2]=srgb8(v*.5);a[o+3]=255
      }
      x.putImageData(d,0,0);return jpg(c,.88)})
    const normal=code===0?await this.bump('dipinto_0',64,1024,(u,v)=>{const [lip]=lap(v),t=lip*.85;return [0,mix(.09,-.94,t),mix(.996,.33,t)]}):null
    return {file,normal,tile:code===0?[1.05,1.05]:[tile,tile],id}
  }
  // Shakes, slates and shingles: the courses the shader lays over the scan.
  async roof(code){
    const [id,,gain,,mean]=LAYERS[code],[W,H,ex]=ROOF[code],rows=round(H/ex),n=1024,gainK=.35/(mean*gain)
    const tab=(u,v)=>{
      const cy=v*rows,ci=floor(cy),cf=cy-ci,tw=code===5?W/round(W/(.16+.14*hash(ci,3))):code===6?.3:.33,cnt=round(W/tw)
      let tx=u*cnt+(code===5?hash(ci,1.7):.5*(ci%2));const ti=((floor(tx)%cnt)+cnt)%cnt,tf=fract(tx)
      return {cf,th:hash(ti+.5,ci+7.1),lip:sstep(.78,1,cf),slot:(1-sstep(0,.05,min(tf,1-tf)))*(code===7?1:.7)}
    }
    const file=await this.gen(`casa_tetto_${code}.jpg`,async()=>{
      const {c,x,d}=await this.image(id,n),a=d.data
      for(let y=0;y<n;y++)for(let i=0;i<n;i++){
        const o=(y*n+i)*4,t=tab((i+.5)/n,1-(y+.5)/n),k=gain*gainK*(code===5?.75+.5*t.th:.86+.28*t.th)*(1-.5*t.lip)*(1-.55*t.slot)*(1-.35*t.lip)
        for(let j=0;j<3;j++)a[o+j]=srgb8(LIN[a[o+j]]*k);a[o+3]=255
      }
      x.putImageData(d,0,0);return jpg(c,.88)})
    const normal=await this.bump('tetto_'+code,512,512,(u,v)=>{const t=tab(u,v);return [0,-(.12+.5*t.lip),1]})
    return {file,normal,tile:[W,H],gain:1/gainK,id}
  }
  drawn(code){
    const [name]=TILES[code]
    if(code===C.LATTICE)return this.tile(name,256,256,(u,v)=>max(+(fract((u+v)*4)<.36),+(fract((u-v)*4+4)<.36))?1:.03)
    if(code===C.LOGS)return this.tile(name,512,512,(u,v)=>{
      const y=v*8,r=floor(y),q=u*8+.5*(r%2),c=((floor(q)%8)+8)%8,a=fract(q)-.5,b=fract(y)-.5,h=hash(c,r),l=hypot(a,b)/(.42+.08*h)
      if(l>1)return [.05,.045,.04]
      const g=sstep(.2,.8,fract(l*4+hash(c+3,r))),k=1.4*(.7+.5*h);return [mix(.42,.6,g)*k,mix(.3,.45,g)*k,mix(.17,.28,g)*k]})
    if(code===C.LOGWALL)return this.tile(name,1024,512,(u,v)=>{
      const c=v*4,r=floor(c),a=(c-r-.5)*2,gap=sstep(.8,.97,abs(a)),g=.5+.5*sin(u*37.7+r*9)*.5+.25*(hash(floor(u*340),r)-.5)
      return mix((.72+.4*g)*(.85+.35*hash(r,5))*(1-.35*a*a*(a<0?1:.3)),1.9,gap*.75)})
    if(code===C.FISH)return this.tile(name,512,512,(u,v)=>{
      const y=v*8,r=floor(y),x=u*8+.5*(r%2),f=fract(x),d=fract(y)-(.5-sqrt(max(0,.25-(f-.5)**2)))
      const id=hash((((floor(x)+(d<0?.5:0))%8)+8)%8,((r+(d<0?-1:0))%8+8)%8);return (.86+.2*id)*(1-.5*sstep(-.22,-.01,d)*(d<=0?1:0))*.98})
    if(code===C.SOLAR)return this.tile(name,256,256,(u,v)=>{const a=u*6,b=v*6,e=max(abs(fract(a)-.5),abs(fract(b)-.5));return e>.47?1.9:.8+.4*hash(floor(a),floor(b))})
    // brick paving in running bond, sand in the joints, a few bricks overburnt
    if(code===C.COTTO)return this.tile(name,512,512,(u,v)=>{
      const y=v*8,r=floor(y),x=u*4+.5*(r%2),c=((floor(x)%4)+4)%4,a=fract(x),b=fract(y)
      if(min(min(a,1-a)*.205,min(b,1-b)*.104)<.004)return .3
      const h=hash(c+3.7,r),k=(hash(c+51,r)>.84?.45:1)*(.86+.28*hash(floor(u*220),floor(v*220)));return [mix(.62,1.4,h)*k,mix(.6,1.3,h)*k,mix(.62,1.22,h)*k]})
    // chrysanthemums: heads of 3 cm, edge to edge, leaves dark between them
    if(code===C.MUM)return this.tile(name,512,512,(u,v)=>{
      const x=u*10,y=v*10,i=floor(x),j=floor(y);let d=9,id=0,px=0,py=0
      for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const a=((i+p)%10+10)%10,b=((j+q)%10+10)%10,h=hash(a,b),X=i+p+.5+.75*(h-.5)-x,Y=j+q+.5+.75*(hash(a+31.7,b)-.5)-y,e=hypot(X,Y);if(e<d){d=e;id=h;px=X;py=Y}}
      if(d>.62)return [.25,.4,.3]
      return mix(.66,1.22,id)*mix(.55,1.1,sstep(.02,.3,d))*(1-.24*(.5+.5*cos(Math.atan2(py,px)*11+id*40))*sstep(.12,.4,d))})
    // straw and hedges: many small strokes
    return this.gen(`casa_${name}.jpg`,async()=>{
      const n=512,[c,x]=canvas(n,n);let s=7;const r=()=>(s=s*16807%2147483647)/2147483647
      const ink=v=>{const g=srgb8(v*.5);return `rgb(${g},${g},${g})`}
      const leaf=code===C.LEAF;x.fillStyle=ink(leaf?.22:.55);x.fillRect(0,0,n,n)
      for(let i=0;i<(leaf?5200:7000);i++){
        const X=r()*n,Y=r()*n,a=leaf?r()*PI:(r()-.5)*.9,v=leaf?mix(.3,1.25,r()):mix(.45,1.5,r())
        for(const ox of [-n,0,n])for(const oy of [-n,0,n])if(abs(X+ox-n/2)<n/2+24&&abs(Y+oy-n/2)<n/2+24){
          x.save();x.translate(X+ox,Y+oy);x.rotate(a);x.fillStyle=ink(v)
          if(leaf){x.beginPath();x.ellipse(0,0,8+4*(i%3),4+2*(i%2),0,0,7);x.fill()}else x.fillRect(-14,-.8,28,1.6);x.restore()}
      }
      return jpg(c,.85)})
  }
  // ---- atlases of the route: windows, doors, lettering, plain paints
  async windows(){
    const sash=grappoli(this.seen.get('win')??new Map([[0,[.75,.74,.7,1]]]),.12,4);if(!sash.length)sash.push([.75,.74,.7])
    this.sash=sash
    const {w,h,cols,kinds,moods}=WIN,cells=kinds*moods*sash.length,rows=Math.ceil(cells/cols)
    this.winRows=rows
    const [c,x]=canvas(cols*w,rows*h),[o,y]=canvas(cols*w,rows*h);y.fillStyle='rgb(255,140,0)';y.fillRect(0,0,o.width,o.height)
    let n=0
    sash.forEach((tone,s)=>{for(let k=0;k<kinds;k++)for(let m=0;m<moods;m++){
      const i=s*kinds*moods+k*moods+m,X=(i%cols)*w,Y=floor(i/cols)*h,shop=k===5,mill=k===6,sz=shop?[2.2,1.8]:mill?[2.2,2]:[.92,1.5],px=v=>v/sz[0]*w,py=v=>v/sz[1]*h
      x.save();x.beginPath();x.rect(X,Y,w,h);x.clip();y.save();y.beginPath();y.rect(X,Y,w,h);y.clip()
      // the room by day: dim, a little lighter toward the floor's bounce
      const g=x.createLinearGradient(0,Y,0,Y+h);g.addColorStop(0,css([.06,.056,.05]));g.addColorStop(.6,css([.09,.075,.056]));g.addColorStop(1,css([.05,.038,.028]));x.fillStyle=g;x.fillRect(X,Y,w,h)
      y.fillStyle='rgb(255,14,0)';y.fillRect(X,Y,w,h)
      const cloth=css(m===1?[.36,.33,.27]:[.27,.2,.13])
      if(shop){for(let r=0;r<4;r++)for(let q=0;q<6;q++){n++;x.fillStyle=css([.05+.1*hash(n,1),.045+.08*hash(n,2),.04+.09*hash(n,3)]);x.fillRect(X+w*(.06+.15*q),Y+h*(.3+.17*r),w*.12,h*.1)}x.fillStyle=css([.25,.23,.18]);x.fillRect(X,Y+h*.08,w,h*.03)}
      else if(!mill&&m===1){x.fillStyle=cloth;x.fillRect(X,Y,w*.24,h);x.fillRect(X+w*.76,Y,w*.24,h)}
      else if(!mill&&m===2){x.fillStyle=cloth;x.fillRect(X,Y,w,h*.42)}
      const bar=(bx,by,bw,bh)=>{x.fillStyle=css(tone);x.fillRect(X+bx,Y+by,bw,bh);y.fillStyle='rgb(255,135,0)';y.fillRect(X+bx,Y+by,bw,bh);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(X+bx,Y+by+bh,bw,1.5);x.fillRect(X+bx+bw,Y+by,1,bh)}
      const f=mill?.045:.055;bar(0,0,w,py(f));bar(0,h-py(f),w,py(f));bar(0,0,px(f),h);bar(w-px(f),0,px(f),h)
      if(k<4)bar(0,h/2-py(.03),w,py(.06))
      if(k===1)bar(w/2-px(.012),0,px(.024),h)
      if(k===2||k===3){for(const q of [1/3,2/3])bar(w*q-px(.011),0,px(.022),h);for(const q of [.25,.75])bar(0,h*q-py(.011),w,py(.022))}
      if(k===4)bar(w/2-px(.03),0,px(.06),h)
      if(mill){for(let q=1;q<5;q++)bar(w*q/5-px(.02),0,px(.04),h);for(let q=1;q<4;q++)bar(0,h*q/4-py(.02),w,py(.04))}
      x.restore();y.restore()
    }})
    const dir=`textures/route/${real.id}/`
    await this.write('@root/'+dir+'windows.jpg',await jpg(c,.92));await this.write('@root/'+dir+'windows_arm.png',await png(o))
    this.constMat('casa_windows_'+real.id,{diffuse:dir+'windows.jpg',orm:dir+'windows_arm.png',ior:1.7,note:'windows of this road: sash, muntins, blinds and dark rooms baked from the look of real-casa.js; the glass is smooth and reflects the scene'})
  }
  async doors(){
    const tones=grappoli(this.seen.get('door')??new Map(),.09,12);if(!tones.length)return
    this.tones=tones
    const {w,h,kinds}=DOOR,[c,x]=canvas(tones.length*w,kinds*h)
    tones.forEach((t,i)=>{for(let k=0;k<kinds;k++){
      const X=i*w,Y=k*h,dark=css([.03,.032,.035]);x.fillStyle=css(t);x.fillRect(X,Y,w,h)
      const box=(a,b,cw,ch,s=.72)=>{x.strokeStyle=css(t.map(v=>v*s));x.lineWidth=3;x.strokeRect(X+a*w,Y+b*h,cw*w,ch*h);x.strokeStyle=css(t.map(v=>v*1.18));x.lineWidth=1;x.strokeRect(X+a*w+3,Y+b*h+3,cw*w,ch*h)}
      if(k===0)for(let r=0;r<3;r++)for(let q=0;q<2;q++)box(.09+.46*q,.05+.32*r,.36,.25)
      else if(k===1){x.fillStyle=dark;x.fillRect(X+w*.16,Y+h*.07,w*.68,h*.38);for(let q=0;q<2;q++)box(.09+.46*q,.56,.36,.36)}
      else if(k===2){for(let r=0;r<4;r++){x.fillStyle=css(t.map(v=>v*.45));x.fillRect(X,Y+h*r/4,w,2);for(let q=0;q<4;q++)box(.02+.25*q,.04+.25*r,.2,.17,.8)}}
      else if(k===3){for(let q=1;q<20;q++){x.fillStyle=css(t.map(v=>v*.8));x.fillRect(X+w*q/20,Y,1,h)}x.strokeStyle=css(t.map(v=>v*1.12));x.lineWidth=11;x.beginPath();x.moveTo(X+8,Y+8);x.lineTo(X+w-8,Y+h-8);x.moveTo(X+w-8,Y+8);x.lineTo(X+8,Y+h-8);x.stroke();x.strokeRect(X+5,Y+5,w-10,h-10)}
      else{for(let r=0;r<6;r++){x.fillStyle=css(t.map(v=>v*.7));x.fillRect(X,Y+h*r/6,w,2)}x.fillStyle=dark;for(let q=0;q<3;q++)x.fillRect(X+w*(.06+.32*q),Y+h*.3,w*.24,h*.13)}
    }})
    const f=`textures/route/${real.id}/doors.jpg`;await this.write('@root/'+f,await jpg(c,.92))
    this.constMat('casa_doors_'+real.id,{diffuse:f,roughness:.5,note:'doors of this road: panels, glazing, garage and barn doors baked from the look of real-casa.js'})
  }
  async boards(){
    for(const a of this.signs.values()){
      const [c,x]=canvas(a.img.width,a.img.height);x.drawImage(a.img,0,0)
      const W=c.width,H=c.height,d=x.getImageData(0,0,W,H),p=d.data,done=new Uint8Array(W*H)
      for(const r of a.rects.values()){
        const x0=max(0,floor(r.u0*W)),x1=min(W,Math.ceil(r.u1*W)),y0=max(0,floor((1-r.v1)*H)),y1=min(H,Math.ceil((1-r.v0)*H))
        for(let y=y0;y<y1;y++)for(let i=x0;i<x1;i++){const q=y*W+i;if(done[q])continue;done[q]=1;const o=q*4,f=p[o+3]/255
          for(let j=0;j<3;j++)p[o+j]=srgb8(r.ink[j]*(1-f)+LIN[p[o+j]]*f);p[o+3]=255}
      }
      for(let i=0;i<W*H;i++)if(!done[i]){p[i*4]=p[i*4+1]=p[i*4+2]=128;p[i*4+3]=255}
      x.putImageData(d,0,0)
      const f=`textures/route/${real.id}/lettering_${a.i}.jpg`;await this.write('@root/'+f,await jpg(c,.92))
      a.key=this.constMat(`casa_lettering_${real.id}_${a.i}`,{diffuse:f,roughness:.6,note:'names on shop fronts, inns and boards along this road, over the paint of each board'})
    }
  }
  async bake(){
    const n={}
    for(const [b,seen] of this.seen){
      const code=+b.slice(1)
      if(b[0]==='p'){const m=await this.painted(code);this.memo.set(b,{...m,tints:grappoli(seen,.036,48),k:2})}
      else if(b[0]==='r'){const m=await this.roof(code);this.memo.set(b,{...m,tints:grappoli(seen,.05,24),k:m.gain})}
      else if(b[0]==='s'){const l=LAYERS[code];this.memo.set(b,{id:l[0],tile:[l[1],l[1]],tints:grappoli(seen,.05,24),k:l[2]})}
      else if(b[0]==='t'){const t=TILES[code];this.memo.set(b,{file:await this.drawn(code),tile:[t[1],t[2]],rough:t[3],tints:code===C.LOGS?[[1,1,1]]:grappoli(seen,.06,24),k:code===C.LOGS?1.43:2,
        normal:t[4]?await this.bump('tronchi',64,512,(u,v)=>{const a=(fract(v*4)-.5)*2;return [0,a*.82,sqrt(max(.12,1-a*a*.9))]}):null})}
      else if(b==='awn')this.memo.set(b,{tints:grappoli(seen,.05,16)})
      n[b]=seen.size+'>'+(this.memo.get(b)?.tints.length??0)
    }
    await this.windows();await this.doors();await this.boards()
    // the shader draws drives in its own colours: bring the scans to their mean
    this.lots=[]
    for(const [id,want] of [['asphalt_04',[.137,.135,.131]],['gravel',[.262,.258,.243]]]){
      const {d}=await this.image(id,64),m=[0,0,0];for(let i=0;i<d.data.length;i+=4)for(let j=0;j<3;j++)m[j]+=LIN[d.data[i+j]]/4096
      this.lots.push(want.map((w,j)=>w/m[j]))
    }
    this.flag=await this.gen('casa_bandiera.jpg',async()=>{
      const [c,x]=canvas(608,320),W=608,H=320;for(let i=0;i<13;i++){x.fillStyle=css(i%2?[.72,.71,.68]:[.42,.03,.045]);x.fillRect(0,H*i/13,W,H/13+1)}
      x.fillStyle=css([.03,.05,.17]);x.fillRect(0,0,W*.4,H*7/13);x.fillStyle=css([.72,.71,.68]);for(let r=0;r<9;r++)for(let q=0;q<(r%2?5:6);q++){x.beginPath();x.arc(W*.4*((r%2?1:.5)+q)/6,H*7/13*(r+.5)/9,5.5,0,7);x.fill()}
      return jpg(c,.92)})
    return n
  }
  // The palette holds every plain colour of the road as one texel block.
  paint(t){const k=(round(sqrt(sat(t[0]))*63)<<12)|(round(sqrt(sat(t[1]))*63)<<6)|round(sqrt(sat(t[2]))*63);let i=this.pal.get(k);if(i===undefined)this.pal.set(k,i=this.pal.size);return i}
  async palette(){
    const f=`textures/route/${real.id}/paints.png`,[c,x]=canvas(256,256)
    if(this.pal.size>4096)this.log?.(`  WARNING: ${this.pal.size} plain colours, the palette holds 4096`)
    for(const [k,i] of this.pal){x.fillStyle=css([(k>>12&63)/63,(k>>6&63)/63,(k&63)/63].map(v=>v*v));x.fillRect((i%64)*4,floor(i/64)*4,4,4)}
    await this.write('@root/'+f,await png(c))
    for(const [n,o] of Object.entries(FINISH))this.constMat(`casa_${n}_${real.id}`,{diffuse:f,...o,note:'plain paints of this road (trim, posts, iron, flat roofs): one block of the palette per colour'})
  }
  // Material and uv rule of a triangle. st(v) writes into out.
  look(c,t,out){
    const v=c.I[t],code=c.info[v*4],T=c.tint,tint=this.faded(c,t)
    if(code===C.SIGN||code===C.NEON){
      const a=this.signs.get(c.material?.uniforms?.bSigns?.value)
      if(a){out.key=a.key;out.st=w=>[c.wuv[w*2],(c.info[w*4+1]+c.wuv[w*2+1])/32];return out}
    }
    if(code===C.GLASS){
      const seed=c.info[v*4+3],style=seed===13?6:seed%8>4?5:seed%8,[s]=near3(this.sash,tint),{cols,w,h,moods,kinds}=WIN,rows=this.winRows
      // the mood of a room: from where its opening stands, the same for both triangles
      const U=j=>[c.wuv[c.I[t+j]*2],c.wuv[c.I[t+j]*2+1]],a=U(0),b=U(1),e=U(2),D=(b[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(b[1]-a[1])||1
      const p=(-a[0]*(e[1]-a[1])+a[1]*(e[0]-a[0]))/D,q=(-a[1]*(b[0]-a[0])+a[0]*(b[1]-a[1]))/D
      const at=j=>c.P[v*3+j]+(c.P[c.I[t+1]*3+j]-c.P[v*3+j])*p+(c.P[c.I[t+2]*3+j]-c.P[v*3+j])*q
      const r=hash(round(at(0)*2+.13),round(at(2)*2+.13)+round(at(1)*2+.13)*7),m=r<.45?0:r<.75?1:2
      const i=s*kinds*moods+style*moods+m,X=i%cols,Y=floor(i/cols),W=max(.1,c.info[v*4+1]*.02),H=max(.1,c.info[v*4+2]*.02)
      out.key='casa_windows_'+real.id
      out.st=n=>[(X+.006+.988*sat(c.wuv[n*2]/W))/cols,1-(Y+1-.004-.992*sat(c.wuv[n*2+1]/H))/rows];void w;void h
      return out
    }
    if(code===C.DOOR&&this.tones){
      const style=min(4,c.info[v*4+3]%8),[i]=near3(this.tones,tint),W=max(.1,c.info[v*4+1]*.02),H=max(.1,c.info[v*4+2]*.02),N=this.tones.length
      out.key='casa_doors_'+real.id;out.st=n=>[(i+.008+.984*sat(c.wuv[n*2]/W))/N,1-(style+1-.004-.992*sat(c.wuv[n*2+1]/H))/DOOR.kinds]
      return out
    }
    if(code===C.FLAG){out.key=this.constMat('casa_bandiera',{diffuse:this.flag,roughness:.8,twoSided:true,note:'US flag'});out.st=n=>[c.wuv[n*2]/1.52,c.wuv[n*2+1]/.8];return out}
    if(code===C.TAR||code===C.GRAVEL){
      const tar=code===C.TAR,id=tar?'asphalt_04':'gravel',tile=tar?4.04:2
      out.key=this.scanSet(id,{key:tar?'casa_lot_asphalt':'casa_lot_gravel',tile,disp:false,tint:this.lots[tar?0:1]});out.st=n=>[c.P[n*3]/tile,-c.P[n*3+2]/tile];return out
    }
    const painted=T[v*4+3]>.5,b=this.base(code,painted),m=b&&this.memo.get(b)
    if(b==='awn'&&m){
      const [i]=near3(m.tints,tint),q=m.tints[i],stripe=c.info[v*4+3]>=1
      if(stripe){out.key='casa_tenda_'+hex(q);out.awning=q;out.st=n=>[c.wuv[n*2]/.5,c.wuv[n*2+1]/.5];return out}
    }else if(m){
      const [i]=near3(m.tints,tint),q=m.tints[i],key=`casa_${b}_${hex(q)}`,s=q.map(x=>min(8,x*m.k))
      out.key=key
      if(!this.made?.has(key)){
        (this.made??=new Set()).add(key)
        const note=b[0]==='p'?`Poly Haven ${m.id} (CC0), repainted: its light and dark in the colour of the house`:b[0]==='r'?`Poly Haven ${m.id} (CC0) laid in courses as in real-casa.js`:null
        if(m.id)this.scanSet(m.id,{key,tint:s,tile:m.tile[0],disp:false,...(m.file?{diffuse:m.file}:{}),...(m.normal?{normal:m.normal}:{}),...(note?{note}:{})})
        else this.constMat(key,{diffuse:m.file,normal:m.normal??null,roughness:m.rough,tint:s,tile:m.tile[0],note:`${TILES[code][0]}: drawn as in real-casa.js`})
      }
      const [W,H]=m.tile;out.st=n=>[c.wuv[n*2]/W,c.wuv[n*2+1]/H]
      return out
    }
    const [name,k]=PLAIN[code]??['vernice',1],i=this.paint(code===C.LAMP?[.6,.55,.45]:tint.map(x=>x*k)),s=((i%64)*4+2)/256,r=1-(floor(i/64)*4+2)/256
    out.key=`casa_${name}_${real.id}`;out.st=()=>[s,r]
    return out
  }
  async awnings(keys){for(const [key,t] of keys)if(!this.made?.has(key)){(this.made??=new Set()).add(key)
    const f=await this.gen(key+'.png',async()=>{const [c,x]=canvas(64,8);x.fillStyle=css(t);x.fillRect(0,0,64,8);x.fillStyle=css([.75,.73,.68]);x.fillRect(32,0,32,8);return png(c)})
    this.constMat(key,{diffuse:f,roughness:.8,twoSided:true,note:'striped canvas awning'})}}
}

// Split one cell by class, and each class by material. Stage coordinates in
// doubles; st per vertex; no normals (corners are not shared, so the faces
// give them).
export function dividi(c,stile,classe,frame,awnings){
  const out=new Map(),{P,I}=c,o={},n=P.length/3
  for(let t=0;t<I.length;t+=3){
    const a=I[t],b=I[t+1],d=I[t+2],code=c.info[a*4]
    if(code===C.ICE||a===b||b===d||a===d)continue
    o.awning=null;stile.look(c,t,o);if(!o.key)continue
    if(o.awning)awnings.set(o.key,o.awning)
    const cls=classe(c.kind,code,(P[a*3]+P[b*3]+P[d*3])/3,(P[a*3+1]+P[b*3+1]+P[d*3+1])/3,(P[a*3+2]+P[b*3+2]+P[d*3+2])/3)
    let q=out.get(cls);if(!q)out.set(cls,q={at:new Map(),p:[],st:[],sub:new Map(),keys:new Map()})
    let k=q.keys.get(o.key);if(k===undefined)q.keys.set(o.key,k=q.keys.size)
    let s=q.sub.get(o.key);if(!s)q.sub.set(o.key,s=[])
    for(const v of [a,b,d]){
      const id=k*n+v;let i=q.at.get(id)
      if(i===undefined){i=q.p.length/3;q.at.set(id,i);q.p.push(P[v*3],P[v*3+1],P[v*3+2]);const [x,y]=o.st(v);q.st.push(x,y)}
      s.push(i)
    }
  }
  return [...out].map(([cls,q])=>{
    const indices=[],subsets=[];let f=0
    for(const [key,list] of q.sub){const m=list.length/3;for(const v of list)indices.push(v);subsets.push({key,faces:Array.from({length:m},(_,i)=>f+i)});f+=m}
    return {cls,points:frame.point(q.p,new Float64Array(q.p.length)),st:q.st,indices,subsets,tris:f}
  })
}

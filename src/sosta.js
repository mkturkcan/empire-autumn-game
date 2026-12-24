// sosta: cars seen from afar. A whole car is a model of 80 000 triangles
// (motor.js), too much for every space of a lot half a mile ahead. So the lot lay
// empty until the car was 180 m from it and then filled from one frame to the
// next, and what drove toward you came out of nothing at 278 m. Here each body
// has three more forms of 20 000, 6000 and 2000 triangles, melted down from the
// first one while the road loads: what lies in one cell of 4, 10 or 20 cm becomes
// one corner. Each takes over where its cell is about a pixel and a half on the
// screen, pixel by pixel over a band of distance (cambio.js). All cars of a body
// are one draw, with the light, the lacquer, the lamps and the snow of the real one,
// without what no pixel shows from there (gaps, letters, drops).
import * as T from 'three'
import {paint} from './motor.js'
import {fleetKey,modelOf,mano} from './fleet.js'
import {heading,grade,bank,roadPoint} from './route.js'
import {coperta} from './climate.js'
import {improntaGLSL} from './impronta.js'
import {trapasso} from './cambio.js'
import {riflesso} from './vernice.js'
import {quando} from './primo.js'
import {lite,rich,apparecchio} from './leggero.js'
import {materie,laccaDi} from './materia.js'
import {frei} from './frei.js'

export const CELLS=[.045,.1,.2]
// Tagged materials (vernice.js finishColor): colour, roughness, metal, kind
// 0 lacquer in the car's own colour, 1 glass, 2 anything else.
const FINISH={0:[1,1,1,.05,0,0],1:[.012,.015,.018,.03,0,1],2:[.009,.0095,.011,.07,0,2],3:[.02,.0205,.022,.55,0,2],4:[.5,.51,.53,.3,1,2],5:[.62,.63,.64,.09,1,2],
  6:[.0175,.0178,.0182,.82,0,2],7:[.16,.004,.004,.08,0,2],8:[.2,.008,.007,.1,0,2],9:[.2,.008,.007,.1,0,2],10:[.3,.31,.32,.12,0,2],11:[.7,.72,.73,.4,0,2],
  12:[.01,.08,.32,.4,0,2],13:[.4,.115,.005,.12,0,2],14:[.02,.021,.024,.16,0,2],15:[.2,.21,.225,.32,1,2],16:[.42,.012,.006,.22,0,2],17:[.36,.35,.335,.34,1,2],
  18:[.032,.0325,.034,.62,0,2],19:[.008,.009,.01,.6,0,2],20:[.13,.1,.066,.7,0,2],
  // (the interior of the garage's own cars, livery.js; from 27 on the table that the paint has too)
  21:[.05,.047,.044,.55,0,2],22:[.06,.05,.04,.8,0,2],23:[.2,.2,.2,.4,0,2],24:[.03,.03,.03,.6,0,2],25:[.05,.05,.05,.6,0,2],26:[.05,.05,.05,.6,0,2],
  ...Object.fromEntries(Object.entries(materie).map(([m,[r,g,b,rough,metal]])=>[m,[r,g,b,rough,metal,2]]))}

// One body with its four wheels, melted down. Corners of one cell share their
// place, so no gap opens between a door and its window; what faces another way
// or is made of something else keeps its own normal and finish.
export function melt(data,cell=CELLS[1]){
  const cells=new Map(),corners=new Map(),place=[],list=[],index=[],seen=new Set()
  // The number plates are not melted (vernice.js targhette has given each a sheet of its own): with the bumper round them they became a ragged white patch.
  const targhe=[data.plates?.rear,data.plates?.front].map((r,i)=>r?.z>.01?[r,i?-1:1]:null).filter(Boolean)
  const take=(g,ox,oy,oz,sx,sy,sz)=>{
    const p=g.attributes.position.array,n=g.attributes.normal.array,f=g.attributes.finish.array,ix=g.index.array,own=new Int32Array(p.length/3)
    for(let i=0;i<own.length;i++){
      const x=p[3*i]*sx+ox,y=p[3*i+1]*sy+oy,z=p[3*i+2]*sz+oz
      if(f[2*i]===11&&targhe.some(([r])=>Math.abs(x)<.18&&Math.abs(y-r.x)<.1&&Math.abs(z-r.y)<.06)){own[i]=-1;continue}
      let a=n[3*i]/32767*Math.sign(sx),b=n[3*i+1]/32767,c=n[3*i+2]/32767*Math.sign(sz)
      const k=(Math.floor(x/cell)+64)*65536+(Math.floor(y/cell)+16)*256+Math.floor(z/cell)+128
      let q=cells.get(k)
      if(q==null){q=place.length;cells.set(k,q);place.push([0,0,0,0])}
      const at=place[q];at[0]+=x;at[1]+=y;at[2]+=z;at[3]++
      const A=Math.abs(a),B=Math.abs(b),C=Math.abs(c),way=A>B&&A>C?a>0?0:1:B>C?b>0?2:3:c>0?4:5,m=f[2*i],key=(q*256+m)*6+way
      let v=corners.get(key)
      if(v==null){v=list.length;corners.set(key,v);list.push([q,m,0,0,0,0,0])}
      const s=list[v];s[2]+=a;s[3]+=b;s[4]+=c;s[5]+=f[2*i+1]/255;s[6]++
      own[i]=v
    }
    for(let i=0;i<ix.length;i+=3){
      const a=own[ix[i]],b=own[ix[i+1]],c=own[ix[i+2]];if(a<0||b<0||c<0)continue
      const A=list[a][0],B=list[b][0],C=list[c][0]
      if(A===B||B===C||A===C)continue
      const lo=Math.min(A,B,C),hi=Math.max(A,B,C),t=lo*4e10+(A+B+C-lo-hi)*2e5+hi
      if(seen.has(t))continue // the inner skin of a panel, melted onto the outer one
      seen.add(t)
      index.push(a,b,c)
    }
    frei(own)
  }
  take(data.body,0,0,0,1,1,1)
  for(const z of [data.rear,data.front])for(const s of [-1,1]){const r=z>0?data.radius:data.frontRadius;take(data.wheel,s*data.offset,r,z,s,r/data.radius,s*r/data.radius)}
  for(const [r,s] of targhe){
    const o=list.length
    for(const y of [-.076,.076])for(const x of [-.1525,.1525]){list.push([place.length,11,0,0,s,1,1]);place.push([x,r.x+y,r.y+s*(.35*cell+.004),1])} // (as far out as the melted sheet round it may stand)
    if(s>0)index.push(o,o+1,o+3,o,o+3,o+2);else index.push(o,o+3,o+1,o,o+2,o+3)
  }
  // The floor pan: nobody sees it from out there.
  const keep=[]
  for(let i=0;i<index.length;i+=3){
    let low=true
    for(let k=0;k<3;k++){const v=list[index[i+k]],q=place[v[0]];if(q[1]/q[3]>.34||v[3]>-.6*v[6])low=false}
    if(!low)keep.push(index[i],index[i+1],index[i+2])
  }
  const used=new Map(),order=[]
  for(let i=0;i<keep.length;i++){let v=used.get(keep[i]);if(v==null){v=order.length;used.set(keep[i],v);order.push(keep[i])}keep[i]=v}
  const pos=new Float32Array(order.length*3),nor=new Int8Array(order.length*4),tint=new Uint8Array(order.length*4),fin=new Uint8Array(order.length*4)
  order.forEach((v,i)=>{
    const [q,m,a,b,c,o,n]=list[v],at=place[q],l=Math.hypot(a,b,c)||1,F=FINISH[m]??[.05,.05,.05,.5,0,2]
    // (a pane stands clear of the wall right behind it: both have the corners of the same cells)
    const out=F[5]===1?.3*cell/l:0
    pos.set([at[0]/at[3]+a*out,at[1]/at[3]+b*out,at[2]/at[3]+c*out],i*3)
    nor.set([a/l*127,b/l*127,c/l*127,0],i*4)
    tint.set([Math.sqrt(F[0])*255,Math.sqrt(F[1])*255,Math.sqrt(F[2])*255,F[5]*127],i*4)
    fin.set([F[3]*255,F[4]*255,o/n*255,(m===9?1:m===8?2:m===7?3:m===10?at[2]/at[3]<0?4:0:0)*50],i*4) // which lamp
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(nor,4,true))
  g.setAttribute('tinta',new T.BufferAttribute(tint,4,true))
  g.setAttribute('finitura',new T.BufferAttribute(fin,4,true))
  g.setIndex(new T.BufferAttribute(order.length<65536?new Uint16Array(keep):new Uint32Array(keep),1))
  g.computeBoundingSphere()
  return g
}
const share=/*glsl*/`
attribute vec4 velo; // station, how far it is seen, leaves, dust
attribute vec3 stato; // 1: the whole model stands there; 1: under way, lamps on demand; brake
uniform vec3 playerPos;
uniform vec2 terrainReach;
uniform float odometer;
float lontana; // metres from the player's car
// Grows out of nothing where a car is a few pixels long. On open ground it goes
// before the hillside does (pendio.js); a road, a drive or a lot is drawn at any distance.
float cresce(vec3 q){
  lontana=distance(playerPos.xz,q.xz);
  float grow=1.-smoothstep(.86*velo.y,velo.y,lontana);
  if(velo.x>=0.&&velo.y<700.){float go=velo.x-odometer;grow*=1.-smoothstep(.56,.68,abs(go)/(go>0.?terrainReach.x:terrainReach.y));}
  return grow;
}`
const vertex=share+/*glsl*/`
attribute vec4 tinta,finitura;
uniform vec4 fascia; // from and to of the change to the finer form, then to the coarser one
varying vec3 vP,vN,vL,vTinta;
varying vec4 vFin;
varying vec2 vPolvere,vResto;
varying vec3 vLuce;
void main(){
  vec3 q=instanceMatrix[3].xyz;
  float grow=cresce(q);
  // Two shares: what the finer form still has here, what the coarser one has already.
  vResto=vec2(fascia.x<0.&&stato.x<.5?0.:1.-smoothstep(abs(fascia.x),fascia.y,lontana),smoothstep(fascia.z,fascia.w,lontana));
  if(grow<.02||vResto.x>=1.||vResto.y>=1.){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec4 w=instanceMatrix*vec4(position*grow,1.);
  vP=w.xyz;vL=position;vN=mat3(instanceMatrix)*normal.xyz;
  vec3 c=tinta.rgb*tinta.rgb;
  vTinta=tinta.a<.25?instanceColor:c;
  vFin=vec4(finitura.rgb,floor(tinta.a*2.+.5)+8.*floor(finitura.a*5.1+.5));
  vPolvere=velo.zw;
  vLuce=vec3(stato.yz,pow(max(0.,-(normalize(cameraPosition-w.xyz)*mat3(instanceMatrix)).z),6.));
  // While the whole model stands inside this one it is a cell's width nearer to
  // the eye, so that it covers it until its share is gone.
  if(stato.x>.5)w.xyz+=normalize(cameraPosition-w.xyz)*.13;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragment=/*glsl*/`
uniform samplerCube probe;
uniform float damp,rain;
varying vec3 vP,vN,vL,vTinta;
varying vec4 vFin;
varying vec2 vPolvere,vResto;
varying vec3 vLuce;
uniform vec2 canopySample;
uniform float trapasso,lampsOn;
#ifdef RICCO
uniform vec3 probeAt[6],roadUp;
int lato(vec3 d){vec3 a=abs(d);return a.x>max(a.y,a.z)?(d.x>0.?0:1):a.y>a.z?(d.y>0.?2:3):(d.z>0.?4:5);}
// As a whole car looks into the cube (mondo() in vernice.js, scarto() in specchio.js): each thing where it stands. Else there was a brown crown in its
// windscreen where the whole one shows blue sky, and grey doors where that one shows the street, and the change was seen.
vec3 intorno(vec3 P,vec3 R,float l){
  float climb=dot(R,roadUp),k=mix(.035714*sqrt(sqrt(max(textureLod(probe,R,log2(float(textureSize(probe,0).x))-3.).a,0.))),max(0.,-climb)/max(vL.y,.05),smoothstep(.015,.15,-climb));
  vec3 c=playerPos+roadUp*1.224,f=P-c,d;f=f*min(1.,5./max(length(f),.01))+c;
  d=R+(f-probeAt[lato(R)])*k;d=R+(f-probeAt[lato(d)])*k;
  return min(max(textureLod(probe,d,l).rgb,vec3(0.)),vec3(9.));
}
#endif
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ggx(float nh,float a){float a2=a*a,d=(nh*a2-nh)*nh+1.;return a2/(3.14159265*d*d);}
float vis(float nv,float nl,float a){return .5/max(mix(2.*nl*nv,nl+nv,a),.05);}
float p5(float t){float q=t*t;return q*q*t;}
void main(){
  if(vResto.x+vResto.y>0.){
    float dot_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);
    if(dot_<vResto.x||dot_>=1.-vResto.y)discard;
  }
  vec3 P=vP,V=normalize(cameraPosition-P),N=normalize(vN);
  if(dot(N,V)<0.)N=-N;
  float occ=vFin.z,rough=vFin.x,metal=vFin.y,top=log2(float(textureSize(probe,0).x));
  int kind=int(vFin.w+.5),faro=kind>>3;kind&=7;
  vec2 genere=step(1.5,vTinta.rg);
  vec3 base=vTinta-2.*vec3(genere,0.),ambient=ambientLight(N,P)*(1.-.081*forest),H=normalize(V+sun),R=reflect(-V,N);
  if(genere.y>.5){kind=2;metal=1.;rough=.36;base=vec3(.5,.495,.485);}
  shadeLite=true;
  float shade=surfaceLight(P,N),nv=max(dot(N,V),.001),nl=max(0.,dot(N,sun)),nh=sat(dot(N,H)),f=p5(1.-nv);
  float vivo=shade*(1.-smoothstep(.15,.7,rainCloud)),feet=mix(.3,1.,smoothstep(.02,.5,vL.y+.22*N.y));
  float ao=mix(.06,1.,occ)*feet,so=mix(.12,1.,sat(occ*1.05))*mix(.5,1.,feet),moist=sat(.78*damp+.54*rain);
  vec3 beam=keyLight*3.14159265,color;
  // A panel this small shows the wood and the sky at once, not their edge.
  #ifdef RICCO
  vec3 env=intorno(P,R,top-mix(5.6,4.2,smoothstep(30.,90.,distance(P,cameraPosition))));
  #else
  vec3 env=min(textureLod(probe,R,top-4.2).rgb,vec3(9.));
  #endif
  float Fs=.04+.96*p5(1.-sat(dot(V,H)));
  if(kind==0){
    // (the numbers of vernice.js, or a car changes its colour where the forms change)
    // (bianco: a white sheet hands on light from half the world. Without it a white car in the shade was a fifth darker here than the whole one, and full of dots while the two changed.)
    float bianco=smoothstep(.3,.7,min(base.r,min(base.g,base.b))),mica=mix(.88,.13,smoothstep(.2,.55,max(base.r,max(base.g,base.b))))*(1.-.95*genere.x)*(1.-.6*bianco),F=.043+.957*f,wet=.42*smoothstep(.05,.8,moist);
    vec3 scale=pow(base,vec3(.86))*1.05+.007,soft;
    #ifdef RICCO
    soft=intorno(P,normalize(mix(N,R,.72)),top-3.7);
    #else
    soft=min(textureLod(probe,normalize(mix(N,R,.72)),top-3.4).rgb,vec3(9.));
    #endif
    soft=mix(soft,mix(vec3(lum(soft)),soft,.35),bianco);
    vec3 pigment=base*mix(1.,.5,mica)*(mix(ambient,soft,mix(.45,.15,bianco))*ao+keyLight*nl*shade);
    vec3 flake=scale*mica*mix(1.15,.34,(1.-nv)*(1.-nv))*(soft*so*1.05+beam*vivo*nl*ggx(nh,.32)*vis(nv,nl,.32));
    float glint=ggx(nh,.16)*vis(nv,nl,.16);
    vec3 spark=beam*nl*Fs*glint;
    color=(pigment*(1.-.75*wet)+flake*(1.-1.35*wet))*(1.-F)*.96+env*F*so+spark/(1.+max(spark.r,max(spark.g,spark.b))/4.)*vivo;
  }else if(kind==1){
    float F=.04+.96*f;
    #ifdef RICCO
    // (interno() of vernice.js in the mean: dark seats, a third of it the windows beyond; one pane, not two)
    vec3 inside=ambient*.015+min(textureLod(probe,-V,top-5.8).rgb,vec3(4.))*.035,zwei=vec3(F,.0019,1.);
    #else
    vec3 inside=(ambient*.05+min(textureLod(probe,-V,top-5.8).rgb,vec3(4.))*.02)+.0022,zwei=vec3(F+.5*F*(1.-F)*(1.-F),.0036,1.);
    #endif
    vec3 spark=beam*nl*2.*Fs*ggx(nh,.16)*vis(nv,nl,.16);
    color=(inside*(1.-F)+env*zwei.x*mix(.55,1.,so)+zwei.y*(ambient+keyLight*nl*shade)+spark/(1.+max(spark.r,max(spark.g,spark.b))/4.)*vivo)*mix(.25,1.,smoothstep(.1,.6,occ));
  }else{
    float a=max(rough*rough,.12);
    vec3 F0=mix(vec3(.04),base,metal),spark=beam*nl*(F0+(1.-F0)*p5(1.-sat(dot(V,H))))*ggx(nh,a)*vis(nv,nl,a);
    color=base*(1.-metal)*(ambient*ao+keyLight*nl*shade)+env*(F0*mix(1.,.6,rough)+(1.-rough)*.6*f)*so*mix(1.,.45,rough)+spark/(1.+max(spark.r,max(spark.g,spark.b))/5.)*vivo+base*ambient*.1*ao*metal;
  }
  // Lamps as vernice.js lights them, each as one piece.
  if(faro>0&&vLuce.x>.5){
    float lamps=lampsOn,e=(smoothstep(.02,.2,lamps)*(faro==1?.62:faro==2?.05:.2)+vLuce.y*(faro==1?1.9:faro==2?1.5:.6));
    if(faro<4)color=color*(faro==1?.35:.8)+vec3(1.,.004+.028*clamp(e-2.,0.,6.),.032)*e;
    else color+=vec3(.86,.93,1.)*(.35+lamps*(1.1+5.*vLuce.z))+vec3(.9,.95,1.)*(1.-smoothstep(.02,.3,lamps))*(1.3+9.*vLuce.z);
  }
  vec4 blot=texture2D(fields,(abs(N.y)>.7?vL.xz:vec2(vL.z+vL.x,vL.y))*vec2(1.82,.74)+.235);
  float grit=sat((.1+.5*vPolvere.y)*(1.-smoothstep(.2,.75,vL.y+.2*blot.r))*.9+vPolvere.y*.22*sat(N.y)*(.5+blot.g))*(1.-.8*moist);
  color=mix(color,mix(vec3(.15,.135,.115),vec3(.045,.039,.032),moist)*(ambient*ao+keyLight*nl*shade),grit);
  // Fallen leaves on roof and bonnet: a tint from here.
  color=mix(color,vec3(.42,.17,.035)*(ambient*ao+keyLight*nl*shade),.11*max(0.,vPolvere.x)*smoothstep(.6,.88,N.y));
  if(snowCover>.01){
    float cap=smoothstep(.5,.86,N.y+.3*(blot.g-.5)),along=dot(N,sun),high=max(sun.y,0.);
    vec3 open_=mix(ambient,lum(ambient)*vec3(.86,.98,1.2),.85),turn=mix(vec3(.8,.96,1.24),vec3(1.),smoothstep(-.02,clamp(high*.9,.06,.33),along));
    turn*=max(0.,(along+.28)/1.28)*1.133*(high+.13)/(high+.28);
    color=mix(color,vec3(.755,.857,1.)*.92*(open_*1.15+keyLight*(turn+.05)*shade)*mix(.8,1.,ao),snowCover*min(.96,cap*1.3)*(1.-.88*max(0.,-vPolvere.x)));
  }
  gl_FragColor=vec4(aerial(max(color,vec3(0.)),P),.78);
}`
// The dark a car stands in (impronta.js), for all of them in one draw per body.
const plateVertex=share+/*glsl*/`
uniform vec4 car;
varying vec2 q;
varying vec3 suolo;
varying float quanto;
void main(){
  vec3 o=vec3(position.x*(car.x+1.3),.012,position.z*(car.y+1.3)-car.w);
  quanto=velo.y<0.?0.:cresce(instanceMatrix[3].xyz);
  if(quanto<.02){gl_Position=vec4(3.,3.,3.,1.);return;}
  q=vec2(o.x,-o.z);
  vec3 p=(instanceMatrix*vec4(o,1.)).xyz;suolo=p;
  vec3 e=cameraPosition-p;float l=length(e);
  p+=e/l*clamp(.06*l/max(.05,e.y),.07,.9);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const plateFragment=improntaGLSL+/*glsl*/`
varying vec2 q;
varying vec3 suolo;
varying float quanto;
uniform vec4 car,ruote;
void main(){
  asse=ruote;
  float gap,open=sottoscocca(q,car,gap);
  open=mix(1.,mix(open,1.,smoothstep(-.02,.3,gap)*.35+.65*smoothstep(.55,1.3,gap)),quanto);
  vec3 c=vec3(open);
  if(max(groundMist.z,rainCloud)>0.){
    vec3 aria=aerial(vec3(0.),suolo),terra=max(aerial(vec3(.1),suolo),1.e-4);
    c=(aria+(terra-aria)*open)/terra;
  }
  gl_FragColor=vec4(c,1.);
}`
const forms=new WeakMap()
const shapes=data=>{let g=forms.get(data);if(!g)forms.set(data,g=CELLS.map(c=>melt(data,c)));return g}
// The forms of a car that comes along during a drive (renderer.js, lieve): one in a free moment each, before it counts as there. All of them in the picture that
// shows it first held that one up by 30 to 70 ms. (On a page without free moments they are made all the same, a little later.)
export async function fondi(data){
  const g=[];for(const c of CELLS){await Promise.race([quando(),new Promise(done=>setTimeout(done,90))]);g.push(melt(data,c))}
  forms.set(data,g);return data
}
let quad=null
// The melted form before the whole model goes from .95 to FINO of the first radius. (To .72 half of a car changed its light within three metres.
// Where the picture has fewer rows each point of it stands alone and shows the dots of the change: there it is over sooner, now that both forms have the same paint.)
const FINO=apparecchio.fine<1?.78:.56
// Radii of the change-overs for a picture of so many lines: whole model, then the three forms. A light
// preset leaves the finest form out. (Not with the rich materials: on a phone the form with cells of 10 cm stood before the whole car from 11 m on, seven points wide each, and
// a white car by the road was full of dark dots.)
export function cerchi(lines,plants=1,least=30,most=95){
  const near=Math.min(most,Math.max(least*(apparecchio.fine<1?.67:1),.03*lines)),first=plants<.3&&!rich?near:2.2*near
  return [near,first,2.1*Math.max(first,1.6*near)]
}
// All cars of one use (standing or under way): three forms and the dark, per body one draw each.
class Fila{
  constructor(scene,data,u,common,name,cap,casts){
    this.data=data;this.cap=cap;this.casts=casts // (what drives may not leave its shadow in the sun map, which stands still for twenty metres)
    this.root=new T.Group();this.root.name=name;this.bodies=new Map()
    const all={...u,trapasso,probeAt:riflesso.probeAt,roadUp:riflesso.roadUp}
    this.fasce=CELLS.map(()=>new T.Vector4(-1,1,1e6,1e6+1))
    this.mats=this.fasce.map(v=>new T.ShaderMaterial({name:'Cars from afar',vertexShader:vertex,fragmentShader:common+fragment,uniforms:{...all,fascia:{value:v}},side:T.DoubleSide}))
    this.plate=[plateVertex,common+plateFragment,all]
    scene.add(this.root)
  }
  body(k){
    let b=this.bodies.get(k);if(b)return b
    const data=this.data[k],n=this.cap(k);if(!data||!n)return null
    const make=(g,m,label)=>{
      const geo=new T.BufferGeometry();geo.index=g.index;Object.assign(geo.attributes,g.attributes)
      const mesh=new T.InstancedMesh(geo,m,n)
      mesh.name=label;mesh.count=0;mesh.layers.set(5);mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.visible=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
      geo.setAttribute('velo',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
      geo.setAttribute('stato',new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
      mesh.boundingSphere=new T.Sphere();this.root.add(mesh)
      return mesh
    }
    const name=this.root.name+' • '+(data.label??k)
    const meshes=shapes(data).map((g,i)=>{const m=make(g,this.mats[i],name);if(this.casts)m.layers.enable(0);return m})
    if(data.pianta){
      quad??=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
      // (a car that comes during the drive takes the switches of those the loading screen has prepared, warmup.js ease: without them its dark was a program of its own)
      const [v,f,all]=this.plate,ready=[...this.bodies.values()].map(b=>b.meshes.at(-1).material).find(m=>m.name==='Impronta di fila')?.defines
      const m=make(quad,new T.ShaderMaterial({name:'Impronta di fila',vertexShader:v,fragmentShader:f,defines:{...ready},uniforms:{...all,car:{value:data.pianta},ruote:{value:data.assi??new T.Vector4()}},
        transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),name+' dark')
      m.renderOrder=-20;m.layers.set(7);meshes.push(m)
    }
    this.bodies.set(k,b={meshes})
    return b
  }
  radii([near,first,second]){
    this.r=[near,first,second]
    this.fasce[0].set(-FINO*near,.95*near,.78*first,first)
    // (without the finest form the middle one stands before the whole model)
    if(first<=near)this.fasce[1].set(-FINO*near,.95*near,.8*second,second);else this.fasce[1].set(.78*first,first,.8*second,second)
    this.fasce[2].set(.8*second,second,1e6,1e6+1)
  }
  begin(){for(const {meshes} of this.bodies.values())for(const m of meshes){m.count=0;m.extra=0;m.box=null}}
  // M: sixteen numbers; d: metres from the car; slack: how far it may go before the next list
  put(k,M,rgb,velo,stato,d,slack=0,dark=true){
    const b=this.body(k);if(!b)return
    const [near,first,second]=this.r,x=M[12],y=M[13],z=M[14]
    b.meshes.forEach((m,i)=>{
      if(i===0&&(first<=near||d-slack>first||stato[0]&&d+slack<FINO*near))return
      if(i===1&&(d-slack>second||(first>near?d+slack<.78*first:stato[0]&&d+slack<FINO*near)))return
      if(i===2&&d+slack<.8*second)return
      if(i===3&&!dark||m.count>=m.instanceMatrix.count)return
      const n=m.count++,g=m.geometry.attributes
      scrivi(m.instanceMatrix,n*16,M,16);scrivi(m.instanceColor,n*3,rgb,3);scrivi(g.velo,n*4,velo,4);scrivi(g.stato,n*3,stato,3)
      const q=m.box??=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
      q[0]=Math.min(q[0],x);q[1]=Math.min(q[1],y);q[2]=Math.min(q[2],z);q[3]=Math.max(q[3],x);q[4]=Math.max(q[4],y);q[5]=Math.max(q[5],z)
    })
  }
  end(){
    for(const {meshes} of this.bodies.values())for(const m of meshes){
      m.visible=m.count>0;m.tutti=m.count
      const g=m.geometry.attributes,q=m.box,all=m.count+(m.extra??0)
      if(!all)continue
      for(const a of [m.instanceMatrix,m.instanceColor,g.velo,g.stato])if(a.nuovo){ // (a list that nobody has drawn since has not sent its last news yet: they go along)
        let to=all*a.itemSize;for(const r of a.updateRanges)to=Math.max(to,r.start+r.count)
        a.nuovo=false;a.clearUpdateRanges();a.addUpdateRange(0,to);a.needsUpdate=true
      }
      if(!m.count)continue
      m.boundingSphere.center.set((q[0]+q[3])/2,(q[1]+q[4])/2,(q[2]+q[5])/2);m.boundingSphere.radius=Math.hypot(q[3]-q[0],q[4]-q[1],q[5]-q[2])/2+5
    }
  }
  // Every frame, where nobody but the main camera draws them (the light game: rullo.js and specchietto.js have lists of their own): what stands in the
  // picture, at a distance where the vertex program would draw it at all, comes first, and only so many are drawn. A village of parked cars had 480,000
  // triangles, half of them behind the camera or in two forms at once. Cars change places in the list only when one comes into the picture or leaves it.
  scelta(camera,p){
    piani.setFromProjectionMatrix(vista.compose(camera.position,camera.quaternion,one).invert().premultiply(camera.projectionMatrix))
    for(const {meshes} of this.bodies.values())for(let f=0;f<meshes.length;f++){
      const m=meshes[f],n=m.tutti||0;if(!n)continue
      const {velo,stato}=m.geometry.attributes,M=m.instanceMatrix.array,V=velo.array,W=stato.array,band=this.fasce[f] // (the dark, the fourth, has no band)
      const qui=i=>{
        const x=M[16*i+12],y=M[16*i+13]+.8,z=M[16*i+14],d=Math.hypot(x-p.x,z-p.z)
        if(d>Math.abs(V[4*i+1])+1.5||band&&(d>band.w+1.5||(band.x>0||W[3*i]>.5)&&d<Math.abs(band.x)-1.5))return false
        for(let k=0;k<4;k++){const {normal:a,constant:c}=piani.planes[k];if(a.x*x+a.y*y+a.z*z+c<-4.6)return false}
        return true}
      let i=0,j=n-1,lo=n,hi=-1
      for(;;){
        while(i<=j&&qui(i))i++
        while(j>i&&!qui(j))j--
        if(i>=j)break
        for(const a of [m.instanceMatrix,m.instanceColor,velo,stato])for(let k=0,s=a.itemSize,A=a.array;k<s;k++){const t=A[i*s+k];A[i*s+k]=A[j*s+k];A[j*s+k]=t}
        lo=Math.min(lo,i);hi=Math.max(hi,j);i++;j--
      }
      if(hi>=0)for(const a of [m.instanceMatrix,m.instanceColor,velo,stato]){a.addUpdateRange(lo*a.itemSize,(hi-lo+1)*a.itemSize);a.needsUpdate=true}
      m.count=i;m.visible=i>0
    }
  }
}
// What kind of lacquer it is travels with the colour: 2 more in red without flakes, 2 more in green for bare steel (materia.js).
const genere=new T.Vector4(),lacquer=(tint,variant)=>{
  const c=paint(tint).toArray().map(c=>Math.max(c,.02)**2.2*.97+.0055),l=laccaDi(genere,tint,mano(variant,tint),modelOf(variant).file)
  if(l.w===1)c[1]+=2;else if(l.x>.5||l.w===2)c[0]+=2
  return c
}
// n numbers into a list, from place o on, and a mark if one of them is new. Of a car under way only the place changes from picture to picture; its lacquer, dust and lamps were sent
// again with it every time, three uploads of four (Dec 23).
const scrivi=(a,o,w,n)=>{const A=a.array;for(let i=0;i<n;i++){const x=Math.fround(w[i]);if(A[o+i]!==x){A[o+i]=x;a.nuovo=true}}}
const piani=new T.Frustum(),vista=new T.Matrix4()
const e=new T.Euler(),q=new T.Quaternion(),one=new T.Vector3(1,1,1),at=new T.Vector3(),m4=new T.Matrix4()

// Standing cars. spots: x y z yaw pitch roll variant tint d leaves dusty, pad: all wheels on a drawn lot or drive.
export class Sosta extends Fila{
  constructor(scene,data,u,common,spots){
    const many=new Map();for(const s of spots)many.set(s.variant,(many.get(s.variant)??0)+1)
    super(scene,data,u,common,'Sosta',k=>many.get(k)??0,true)
    this.spots=spots
    for(const s of spots){
      e.set(s.pitch,-s.yaw,s.roll,'YXZ');s.posa=m4.compose(at.set(s.x,s.y,s.z),q.setFromEuler(e),one).toArray()
      s.vernice=lacquer(s.tint,s.variant);s.velo=[s.d,s.pad?900:640,s.leaves,s.dusty]
    }
    for(const k of many.keys())this.body(k) // melted and linked while the road loads
  }
  // whole: does the full model stand there? Called when that changes or the car has gone on by slack metres.
  fill(x,z,whole,slack=0){
    this.begin()
    for(const s of this.spots){
      const d=Math.hypot(s.x-x,s.z-z)
      if(d<s.velo[1]+slack)this.put(s.variant,s.posa,s.vernice,s.velo,[whole(s)?1:0,0,0],d,slack)
    }
    this.end()
  }
}
// The traffic, every frame.
export class Convoglio extends Fila{
  constructor(scene,data,u,common,variants){
    super(scene,data,u,common,'Convoglio',()=>32,false)
    for(const k of variants)this.body(k)
    this.list=[];this.tints=new Map();this.scie=new Map() // car under way > whole model or its stand-in {data,matrixWorld}, for spray, plume and the resolve
  }
  // Where every car under way stands, nearest first. t.via: x y z, heading, distance, stand-in for the model.
  survey(s,back){
    const p=roadPoint(s.d,s.l),l=this.list;l.length=0;this.scie.clear()
    for(const t of s.traffic??[]){
      if(!t.active||t.remote||!this.data[fleetKey(t)]||t.d<s.d-back)continue
      const a=heading(t.d)+(t.sign<0?Math.PI:0)+t.yaw,v=t.via??={pos:new T.Vector3(),matrixWorld:new T.Matrix4()}
      v.data=this.data[fleetKey(t)]
      roadPoint(t.d,t.l,-.00117*t.l*t.l-.003,v.pos)
      v.a=a;v.r=Math.hypot(v.pos.x-p.x,v.pos.z-p.z);l.push(t)
      if(v.r<300)this.scie.set(t,v)
    }
    return l.sort((a,b)=>a.via.r-b.via.r)
  }
  // whole: the cars that have their full model; lit: those the road itself shades (surface.js).
  fill(s,far,whole,lit){
    this.begin()
    const close=[] // (the light game: whole cars close by stand once more behind the end of the list, for the wet road alone, specchietto.js)
    for(const t of this.list){
      const v=t.via;if(v.r>far)continue
      const nudo=coperta(t)-1 // (whoever drives has swept his car)
      const own=fleetKey(t)+' '+t.tint;let c=this.tints.get(own);if(!c)this.tints.set(own,c=lacquer(t.tint,fleetKey(t)))
      e.set(Math.atan(grade(t.d))*t.sign+(t.pitch||0),-v.a,Math.atan(bank(t.d))*t.sign+(t.roll||0),'YXZ')
      v.matrixWorld.compose(v.pos,q.setFromEuler(e),one)
      this.put(fleetKey(t),v.matrixWorld.elements,c,[-1,far,nudo,.12],[whole(t)?1:0,1,t.brakeLight??t.brake??0],v.r,0,!lit(t))
      if(lite&&v.r<FINO*this.r[0]&&whole(t))close.push([t,c])
    }
    for(const [t,c] of close){
      const m=this.bodies.get(fleetKey(t))?.meshes[this.r[1]<=this.r[0]?1:0],n=m?m.count+m.extra:1e9;if(!m||n>=m.instanceMatrix.count)continue
      const {velo,stato}=m.geometry.attributes;m.extra++;scrivi(m.instanceMatrix,n*16,t.via.matrixWorld.elements,16);scrivi(m.instanceColor,n*3,c,3)
      scrivi(velo,n*4,[-1,far,coperta(t)-1,.12],4);scrivi(stato,n*3,[0,1,t.brakeLight??t.brake??0],3)
    }
    this.end()
  }
}

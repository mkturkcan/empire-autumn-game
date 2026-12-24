// Prato • grass of the real routes, near blade to far field, in one model.
//
//  1. Survey. The rendered verge and road meshes are drawn from above into
//     float maps (height, distance from the centreline, normal) with a mask
//     of buildings, drives and water: a near map (12.5 cm) and a far map
//     (75 cm). Grass stands exactly on the ground it grows from.
//  2. Habitat. One pass per map turns survey, land cover, slope, moisture
//     and noise into what grows on every texel: density, height, share of
//     dead straw, colours, lean, fallen leaves. Blades and ground read the
//     SAME maps, so they cannot disagree. A second pass marches the canopy
//     height toward the sun: clumps shadow each other, trees shadow all.
//  3. Blades. Slices of 512 blades on world-aligned patches; blade k of a
//     patch appears where the wanted density (it falls with the square of
//     the distance, which keeps the view equally closed) exceeds k, and
//     grows in from zero width. Nothing pops, nothing is stored. Where nothing can
//     grow stima.js knows; nothing is read back from the card.
//  4. Sward. The verge mesh again, shaded as the field the blades belong to:
//     dark thatch at one's feet, the mean radiance of a lit stand of blades
//     (closed form over blade azimuth) farther out.
//  Wind: u.windGust, the same wind as rain and trees; gust fronts travel
//  with it across the field.
import * as T from 'three'
import {common} from './light.js'
import {altiGLSL} from './terreno.js'
import {Steli} from './steli.js'
import {Tappeto} from './tappeto.js'
import {piota} from './piota.js'
import {Ciuffi} from './ciuffi.js'
import {Fili} from './fili.js'
import {Lame} from './lame.js'
import {Orme,ormeGLSL} from './orme.js'
import {ventoGLSL} from './vento.js'
import {mown} from './flora.js'
import {Caduta} from './caduta.js'
import {Quadro} from './stima.js'
import {railKind} from './rails.js'
import {muro} from './luoghi-dati.js'
import {real,forests,towns,bridges,blend,blendAll,roadPoint,CHUNK,LENGTH,PAVE,RAIL,SPAN} from './route.js'
import {vicina} from './cambio.js'
import {lite,prati,floatFilter,apparecchio} from './leggero.js'

// Quality tiers (fidelity.js labels): density, reach (1 is 260 m), and how far out (m) all blades of
// that density stand; from there on they get fewer with the square of the distance, and broader:
// last number, against what would keep the ground covered as at one's feet.
// (Triangles in view, a wide lawn: 1.5 million at Medium, 3 at High, 8 at Cinematic; the light game has ciuffi.js.)
const TIERS={Low:[.2,.13,3.4,2.2],Auto:[.54,.8,4.4,1.65],Medium:[.5,.7,4.2,1.75],High:[.7,.85,4.9,1.6],'X-High':[.85,.92,6.3,1.3],Ultra:[.95,1,7.1,1.2],Cinematic:[1,1,8,1.15]}
const RHO=5200,SLICE=256 // blades per square metre at one's feet
// Rings: patch size (m), from, to (m), blade shape.
const RINGS=[[1,0,8,0],[2,8,15,1],[3,15,26,1],[5,26,46,2],[9,46,82,3],[16,82,146,3],[29,146,260,3]]
// X-High the same with simpler blades from 15 m on; High and below: last number, the shape for patches where
// nothing stands higher than SHORT (stima.js allows .36 on a lawn).
const MID=RINGS.map((r,k)=>k===2?[3,15,26,2]:r),LEAN=[[1,0,3.6,0,0],[1,3.6,8,1,2],[2,8,15,2,2],[3,15,26,2,2],...RINGS.slice(3).map(r=>[...r.slice(0,3),3,3])],SHORT=.4
// Shapes: heights of the vertex rows (two vertices each), whether the
// tip is a single vertex; then the rows of a stem with a seed head (it sits
// between the last rows).
const SHAPES=[
  [[0,.2,.4,.58,.75,.89,1],0,[0,.3,.6,.84,.87,.95,1]],
  [[0,.38,.72,1],0,[0,.82,.9,1]],
  [[0,.55,1],1,[0,.86,1]],
  [[0,1],1,[0,1]]]
const CAP=[4000,11000,5000,12000]
// Reach of a ring: it comes in between the first two distances, goes out between the others.
const reach=(k,range,rings=RINGS)=>{const [,a,b]=rings[k],last=k===rings.length-1;return [k?a*.9*range:-2,k?a*1.1*range:-1,(last?b*.8:b*.9)*range,(last?b:b*1.1)*range]}
// The most that may stand in a patch whose nearest point is q*PASSO metres off: thinned
// by the distance, coming in and going out with its ring (the rule of the blade shader).
const PASSO=.25,step=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
const shares=(range,D0,rings)=>rings.map(([size],k)=>{
  const [f0,f1,o0,o1]=reach(k,range,rings),w=new Float32Array(Math.ceil(o1/PASSO)+2)
  for(let q=0;q<w.length;q++)for(let n=0;n<=24;n++){
    const r=Math.max(.01,q*PASSO+(size*1.415+1.1)*n/24);w[q]=Math.max(w[q],1.01*Math.min(1,(D0/r)**2)*step(f0,f1,r)*(1-step(o0,o1,r)))
  }
  return w
})

// ---- shared GLSL ----
const pcgGLSL=/*glsl*/`
uvec3 pcg3(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 u01(uvec3 h){return vec3(h)*(1./4294967296.);}
`
// Wind at a world point: xz speed vector (m/s) , y the local gust 0..1.
// windPath: how far the air has travelled (integrated on the CPU, so a
// change of speed never makes the pattern jump).
export const windGLSL=/*glsl*/`
uniform vec4 windGust;
uniform vec2 windPath;
`+ventoGLSL+/*glsl*/`
// How far a gust front is over a place: crowns, hedges, rain, flags feel the same one (vento.js).
float gustAt(vec2 p){return ventoAt(p).y;}
`
// The field as a surface: blades stand upright with random azimuth. Over
// azimuth the share of lit faces turned to the eye and of lit faces seen
// through is a closed form in the angle between eye and sun.
export const fieldGLSL=/*glsl*/`
vec3 strawTint(float hue,float r){
  vec3 c=mix(vec3(.36,.3,.175),vec3(.34,.245,.115),smoothstep(.15,.6,hue+.3*(r-.5)));
  return mix(c,vec3(.29,.155,.075),smoothstep(.55,1.,hue+.35*(r-.5)));
}
// Light sent through a leaf: yellow-green in green tissue, amber in straw.
vec3 through(vec3 rho,float dry){return rho*mix(vec3(1.1,1.22,.42),vec3(1.05,.88,.5),dry);}
// Wet through: green gets deeper, straw turns from cream to brown.
vec3 soak(vec3 rho,float dry,float w){return rho*mix(vec3(1.),mix(vec3(.74,.84,.7),vec3(.5,.43,.33),dry),w);}
// Dew where one stands (0: none), set before the call.
float dewOn=0.;
vec3 fieldLight(vec3 rho,float dry,vec3 V,float vis,vec3 amb,float gust){
  vec2 e=V.xz*inversesqrt(max(1e-6,dot(V.xz,V.xz))),s=sun.xz*inversesqrt(max(1e-6,dot(sun.xz,sun.xz)));
  float c=clamp(dot(e,s),-1.,1.),psi=acos(c),sn=sqrt(max(0.,1.-c*c));
  float R=((3.14159-psi)*c+sn)*.25,Tr=(sn-psi*c)*.25;
  float ce=sqrt(max(0.,1.-sun.y*sun.y));
  // Seen with the sun at one's back every visible blade is lit; against it
  // the shaded sides of the clumps show.
  float open=.7+.3*sq(.5+.5*c);
  vec3 k=keyLight*vis*open;
  vec3 col=rho*amb*.78+k*(rho*(R*ce*1.15+.42*sun.y)+through(rho,dry)*(Tr*ce*1.15+.25*sun.y));
  // Sheen: waxy upper sides of bowed blades mirror the low sun and the sky.
  float vh=sqrt(max(0.,.5+.5*dot(V,sun)));
  float fr=.04+.96*pow(1.-vh,5.);
  col+=k*fr*(.05+.13*gust)*(1.-.8*rainCloud);
  // A grey bloom of droplets, and against the sun every one of them shines.
  col+=dewOn*(vec3(.036,.042,.044)*(amb+k*.6)+k*.13*pow(max(0.,-dot(V,sun)),5.));
  return col;
}
`

// ---- 1. survey ----
const captureVertex=/*glsl*/`
attribute vec4 terra;
varying vec3 wp,wn,tr;
varying vec2 st;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  wp=w.xyz;wn=mat3(modelMatrix)*normal;st=uv;tr=terra.gba;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const captureFragment=/*glsl*/`
varying vec3 wp,wn,tr;
varying vec2 st;
uniform float road;
uniform sampler2D woods;
uniform float len,odometer;
uniform vec2 terrainReach;
float fence(int i){vec4 v=texelFetch(woods,ivec2(clamp(i,0,4095),0),0);return st.x<0.?v.b:v.a;}
void main(){
  // The hill shader lets go of ground too far along the road (pendio.js). Its
  // widest rows arch over other legs of a hairpin, bridge decks included.
  float away=st.y-odometer;
  // The skirt by which the road mesh dives into the ground beside it: turf lies over that.
  if(road>.5&&length(vec2(dFdx(wp.y),dFdy(wp.y)))>.5*length(dFdx(wp.xz)))discard;
  if(road<.5&&abs(away)/(away>0.?terrainReach.x:terrainReach.y)>.93)discard;
  vec3 n=normalize(wn);if(n.y<0.)n=-n;
  // g: distance from the centreline in 1/32 m plus the wooded share of this
  // stretch of road in the fraction.
  // b: normal x, plus 8 inside a village, plus 16 times what stands beside the
  // road there: 0 to 7 a guide rail (running out over 3 m), 8 more for a wall.
  // a: normal z, plus 4 times rock, bare soil and woodland in 16 steps each,
  // as rilievo.js gave them to the ground mesh.
  vec2 f=texture2D(woods,vec2(clamp(st.y/len,0.,1.),.5)).rg;
  vec3 q=floor(clamp(tr,0.,1.)*15.+.5);
  float at=clamp(st.y/len,0.,1.)*4096.,i=floor(at-.5);
  float rail=floor(7.*mix(step(.2,fence(int(i))),step(.2,fence(int(i)+1)),at-.5-i)+.5)+8.*step(.8,fence(int(at)));
  // (the road: height, 0, place across the lanes as road.js counts it, station)
  gl_FragColor=road>.5?vec4(wp.y,0.,st.x,st.y):vec4(wp.y,floor(min(abs(st.x),480.)*32.)+min(f.r,.99),n.x+8.*(step(.5,f.g)+2.*rail),n.z+4.*(q.x+16.*q.y+256.*q.z));
}`
// Mask: r anything built, g still water, b pavement, bridge decks, brooks;
// a only what stands taller than a man over its ground, that is houses.
const maskVertex=/*glsl*/`
varying float high;
void main(){vec4 w=modelMatrix*vec4(position,1.);high=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`
// A drive or a brook that runs under the bank is not there for the grass; only
// a deck and the pavement keep their place when the bed is captured above them.
const maskFragment=/*glsl*/`
varying float high;
uniform vec4 tint;
uniform float slack,cell;
uniform sampler2D capM;
void main(){
  float g=texelFetch(capM,ivec2(gl_FragCoord.xy),0).r;
  if(high<g-slack||slack>1.&&length(vec2(dFdx(high),dFdy(high)))>.35*cell)discard; // (the road mesh ends in a skirt that dips into the ground)
  bool legs=tint.r>.5&&high>g+.32&&high<g+2.2; // on legs or wheels: there is ground below it
  gl_FragColor=vec4(tint.rgb*(legs?.5:1.),tint.a>.5&&high>g+2.2?1.:0.);
}`

// ---- 2. habitat ----
const quadVertex=/*glsl*/`void main(){gl_Position=vec4(position.xy,0.,1.);}`
const bakeFragment=common+/*glsl*/`
layout(location=0) out vec4 oA; // density, height/1.6, straw hue, fallen leaves
layout(location=1) out vec4 oB; // sqrt(2.5*green), share of dead straw
layout(location=2) out vec4 oC; // lawn, meadow, wet, woodland
layout(location=3) out vec4 oD; // lean x, z; ground open between the tufts; cut tips
uniform sampler2D capM,maskM,maskFar,soilMap,leafM,edgeM;
uniform vec4 frame,frameFar,soilFrame,lakeBox;
uniform float lakeLevel;
uniform float fine;
vec4 cell(vec2 xz){
  if(coverRect.w<.5)return vec4(1.,0.,0.,0.);
  vec2 t=(xz-coverRect.xy)/coverRect.z;
  if(t.x<0.||t.y<0.||t.x>=coverSize.x||t.y>=coverSize.y)return vec4(.8,0.,0.,0.);
  return texelFetch(coverMap,ivec2(t),0);
}
// Trodden and driven bare: within a metre of what is built beside the road, in patches (fine map only).
float worn(vec2 xz,vec2 at,float lat){
  float by=textureLod(maskM,at,2.8).r;
  if(by<.02||lat>10.)return 0.;
  vec4 a=textureLod(fields,xz*.107+vec2(.13,.47),0.),b=textureLod(fields,xz*.41+vec2(.77,.29),0.);
  return smoothstep(.02,.2,by)*(1.-smoothstep(7.,10.,lat))*smoothstep(.44,.6,.5*a.g+.3*b.r+.2*b.g);
}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);
  vec4 g=texelFetch(capM,ij,0);
  vec2 xz=frame.xy+vec2(1.,-1.)*(gl_FragCoord.xy/frame.w-.5)/frame.z;
  oA=oB=oC=vec4(0.);oD=vec4(.5,.5,0.,0.);
  vec4 m=texelFetch(maskM,ij,0);
  if(fine>.5&&g.g<1.&&g.r!=0.)for(int i=0;i<8;i++){
    float a=.7854*float(i);ivec2 o=ivec2(round(1.3*vec2(cos(a),sin(a))));vec4 q=texelFetch(capM,ij+o,0);
    if(q.g>=1.){g=q;m=texelFetch(maskM,ij+o,0);m.b=0.;break;}
  }
  if(fine>.5&&g.g>=1.&&m.b>.1&&min(min(texelFetch(maskM,ij+ivec2(2,0),0).b,texelFetch(maskM,ij-ivec2(2,0),0).b),min(texelFetch(maskM,ij+ivec2(0,2),0).b,texelFetch(maskM,ij-ivec2(0,2),0).b))<.1)m.b=0.;
  if(g.g<1.){
    // On the road only leaves lie (foglie.js): oA.a holds the root of their share.
    // Tyres keep two tracks per lane bare, their wind sweeps the rest together
    // between the tracks, along the centre line and most of all beyond the edge line.
    if(g.r==0.)return;
    float l=abs(g.b),w=.5*(textureLod(fields,xz*.043+.27,0.).g+textureLod(fields,xz*.19+.61,0.).r)-.5;
    vec4 big=textureLod(fields,xz*.0127+vec2(.11,.43),0.);
    float trees=.25*(coverAt(xz+vec2(16.,0.)).r+coverAt(xz-vec2(16.,0.)).r+coverAt(xz+vec2(0.,16.)).r+coverAt(xz-vec2(0.,16.)).r);
    trees=sat(.1+.75*trees+.6*textureLod(leafM,gl_FragCoord.xy/frame.w,0.).a);
    float track=max(exp(-sq((l-1.05)*2.9)),exp(-sq((l-2.85)*2.9)));
    float lane=mix(.055,.004,track)+.05*(1.-smoothstep(.2,.55,l));
    float edge=smoothstep(3.3,3.95,l+.5*w),lies=mix(lane*(.5+1.6*smoothstep(-.12,.16,w)),.16+.9*smoothstep(-.14,.12,w+.3*(big.g-.5)),edge);
    lies*=trees*mix(1.,.45,smoothstep(4.5,5.4,l))*(1.-${altiGLSL('g.r')});
    oA.a=sqrt(sat(lies));
    // The shoulder beside the slab has the colour of the verge, or the map would mix black into the blades at the edge, and weeds stand in it: single tufts, burnt and short,
    // none where a walk or a yard runs along the road.
    if(l>4.1){
      vec4 w1=textureLod(fields,xz*.41+.13,0.),w2=textureLod(fields,xz*1.3+.7,0.);
      // (only within half a metre of the true edge: the gravel of a pull-off is of the same mesh, three times as wide, and was a lawn)
      float orlo=0.;for(int i=0;i<8;i++){float a=.7854*float(i);orlo=max(orlo,step(1.,texelFetch(capM,ij+ivec2(round(2.2*vec2(cos(a),sin(a)))),0).g));}
      float ciu=orlo*smoothstep(.53,.62,.6*w1.g+.4*w2.r+.3*(min(l,4.6)-4.45))*smoothstep(4.2,4.3,l)*(1.-smoothstep(.02,.15,textureLod(maskM,gl_FragCoord.xy/frame.w,2.8).r))*step(.5,fine);
      oA.r=.6*ciu;oA.g=(.035+.075*w2.b)/1.6;oA.b=.55;oB=vec4(sqrt(mix(vec3(.082,.104,.036),vec3(.1,.115,.042),w1.b)*2.5),.42);
    }
    return;
  }
  float y=g.r,lat=floor(g.g)/32.,F=fract(g.g);
  float flags=floor((g.b+4.)*.125),town=mod(flags,2.),code=floor((g.a+2.)*.25);
  float rail=floor(flags*.5),wall=step(8.,rail);rail=mod(rail,8.)/7.;
  vec3 n=vec3(g.b-8.*flags,0.,g.a-4.*code);n.y=sqrt(max(1e-4,1.-dot(n.xz,n.xz)));
  vec3 terra=vec3(mod(code,16.),mod(floor(code/16.),16.),floor(code/256.))/15.; // rock, soil, wood
  // The edge of a drive crumbles inside its mesh (platz.js), and grass closes over it: a hand's breadth is open.
  float rim=0.;
  if(fine>.5&&m.r>=.12&&min(min(texelFetch(maskM,ij+ivec2(2,0),0).r,texelFetch(maskM,ij-ivec2(2,0),0).r),min(texelFetch(maskM,ij+ivec2(0,2),0).r,texelFetch(maskM,ij-ivec2(0,2),0).r))<.12){rim=1.;m.r=0.;}
  float below=step(.3,m.r)*step(m.r,.7);if(below>.5)m.r=0.;
  vec2 fuv=vec2(xz.x-frameFar.x,frameFar.y-xz.y)*frameFar.z+.5;
  vec4 mb=textureLod(maskFar,fuv,3.2);
  // Noise at 50, 24, 10, 3 and 1 m. The picture of it repeats, at the two finest scales every
  // 9 and 2.7 m: so each is turned its own way and bent by the coarser ones, and on the far
  // map averaged over the texel. Read straight its repeats stood on far lawns as a grid of dots.
  vec4 n50=textureLod(fields,xz*.0061+vec2(.57,.13),0.),n24=textureLod(fields,xz*.0127+vec2(.11,.43),0.);
  vec4 n10=textureLod(fields,xz*.031+vec2(.21,.67),fine>.5?0.:3.5);
  vec2 bent=xz+7.*(n24.rg-.5)+2.4*(n10.ba-.5);
  vec4 n3=textureLod(fields,mat2(.87,.49,-.49,.87)*bent*.107+vec2(.71,.29),fine>.5?0.:5.3);
  vec4 n1=textureLod(fields,mat2(.61,-.79,.79,.61)*bent*.37+vec2(.37,.83),fine>.5?0.:7.1);
  vec4 cv=cell(xz+(n10.rg-.5)*11.+(n3.rg-.5)*3.+(n1.rg-.5)*2.2);
  // Neighbourhood canopy: a mapped lawn strip whose surroundings are trees
  // is the edge of the wood.
  float canopy=.25*(coverAt(xz+vec2(14.,0.)).r+coverAt(xz-vec2(14.,0.)).r+coverAt(xz+vec2(0.,14.)).r+coverAt(xz-vec2(0.,14.)).r);
  bool isLawn=cv.g>.9,isPaved=cv.g>.2&&cv.g<.4,isWet=cv.b>.6&&cv.b<.8,isField=cv.b>.9,isRock=cv.a>.9&&cv.r<.4;
  // The map draws water in squares of 30 m. What lies dry in them is the bank: rough
  // grass down to a strip of gravel, not the litter of a wood.
  bool isBank=cv.r+cv.g+cv.b+cv.a<.02;
  float alpine=${altiGLSL('y')};
  // Whatever lies within some 20 m of a house is mown.
  // So is the village on both sides of its street.
  float yard=max(smoothstep(.03,.16,mb.a),smoothstep(.012,.05,textureLod(maskFar,fuv,5.).a)),shore=smoothstep(.02,.3,mb.g);
  yard=max(yard,town*(1.-smoothstep(18.,27.,lat+8.*(n10.r-.5))));
  float e=lat-${(RAIL+.04).toFixed(2)}-.38*wall+.55*(n1.g-.5)+.35*(n3.b-.5);
  // Mown strip along the pavement, 1.3 to 2.6 m; rough edge beyond it.
  float strip=1.3+2.6*smoothstep(.3,.7,n50.r);
  // (The mower's last pass is a line only on paper: it swings round things, misses corners,
  // and what stands behind it hangs over.)
  float mown=1.-smoothstep(strip-.35,strip+.5,e+1.6*(n3.r-.5)+1.2*(n10.r-.5)+.5*(n1.r-.5));
  // Behind a guide rail or a wall no mower gets at it: two metres of tall, tousled
  // grass full of weeds, right up to the posts.
  float behind=rail*(1.-smoothstep(1.6,2.7,e+.8*(n3.r-.5)+.5*(n1.a-.5)));
  mown*=1.-rail;
  float rough=1.-smoothstep(strip+mix(2.5,.8,F),strip+mix(8.,4.,F),e+mix(4.,2.2,F)*(n10.b-.5));
  // Near the road the ground is painted by the woodland of its own mesh.
  float treed=max(max(cv.r,terra.z*(1.-smoothstep(50.,70.,lat))),smoothstep(.45,.75,canopy)*(isLawn||isPaved?1.:0.));
  // High on Whiteface the map says shrub, grass or lawn where every photograph
  // shows fir and krummholz (crinale.js woodCover holds the same rule).
  float belt=${real?.treeline?`(1.-smoothstep(${(real.treeline+30-real.datum).toFixed(1)},${(real.treeline+130-real.datum).toFixed(1)},y))*smoothstep(${(880-real.datum).toFixed(1)},${(920-real.datum).toFixed(1)},y)`:'0.'};
  float fir=belt*(isRock?0.:1.);
  treed=max(treed,.8*fir);
  // (Canopy 15 of 15 on lawn is podere.js saying: not kept.)
  float lawn=isLawn?max(1.-smoothstep(.35,.6,treed)*max(step(.05,F),step(.93,cv.r)),yard):isPaved?max(.75-.3*smoothstep(.3,.6,treed),yard):0.; // (village ground: under its trees too, thinner)
  lawn=max(lawn,yard*(1.-shore*(1.-town)));
  lawn*=(1.-alpine)*(1.-fir)*(1.-behind);
  float meadow=(isField?1.:0.)*(1.-lawn)*(1.-fir);
  float wet=max(isWet?1.:0.,shore*(1.-lawn))*(1.-alpine);
  // Hollows and ditches collect water: rushes in the ditch behind the strip.
  // Mapped as wood is litter with tufts, however thin the canopy.
  bool isWood=!isBank&&cv.g+cv.b+cv.a<.05;
  float woods=max(smoothstep(.3,.55,treed),isWood?.8:0.)*(1.-lawn)*(1.-meadow)*(1.-wet)*(1.-alpine);
  float under=woods*(1.-rough)*(1.-behind);
  // Thin tufts belong where pendio.js paints litter, by its very rule. Where it leaves the ground open, under trees too,
  // it is pale straw: there grass has to stand, or a bald bright patch lies at the edge of every wood.
  vec4 gc=coverAt(xz);
  under*=max(mix(terra.z,gc.r,smoothstep(50.,70.,lat)),smoothstep(.3,.55,gc.r+.25*(textureLod(fields,xz*.049+vec2(.53,.19),0.).a-.5))*(1.-gc.g)*(1.-step(.9,gc.b))*smoothstep(6.,9.,lat));
  // --- density (1 = a closed lawn of RHO blades)
  // The sod creeps over the edge of the asphalt in one place and leaves a hand's breadth of
  // grit, or an arm's length, in the next. What stands there gets salt and dust: thin, short, burnt.
  float out_=lat-${(PAVE+.68).toFixed(2)}+1.35*(n3.a-.5)+.9*(n10.g-.5)+.45*(n1.g-.5);
  float edge=mix(mix(.22+.3*smoothstep(.42,.62,n1.a),1.,smoothstep(-.1,.3,out_)),smoothstep(-.05,.8,e),wall),burnt=(1.-smoothstep(.1,1.05,out_))*(1.-wall);
  float gap=smoothstep(.47,.62,n24.g+.35*(n3.r-.5)),conifer=max(fir,smoothstep(.55,.72,textureLod(fields,xz*.013+.7,0.).b));
  float light=1.-smoothstep(9.,26.,lat+10.*(n10.a-.5));
  float dens=.4;
  dens=mix(dens,1.,lawn);dens=mix(dens,.8,mown*(1.-lawn));
  dens=mix(dens,.3,meadow);dens=mix(dens,.24,wet);
  // Under the trees: tufts and sedge in the litter, more in the light.
  float tuft=smoothstep(.4,.58,n3.g*.55+n1.b*.2+n10.r*.25);
  dens=mix(dens,mix(.34*gap,.3+.25*gap,light)*tuft*(1.-.75*conifer)+.02,under);
  dens=mix(dens,.62*mix(.75,1.1,n3.g),behind);
  dens=mix(dens,.85*smoothstep(.4,.68,.62*n3.g+.38*n1.r+.35*(n10.r-.5)),alpine);
  // Under closed firs grow moss and needles; under other closed woods the
  // sward of the far map would read as a golden floor where litter lies.
  dens*=1.-.98*belt*(1.-light)*(1.-rough);
  if(fine<.5)dens*=1.-.55*under*(1.-light);
  // Broken rock and road cuts: grass in every pocket that holds some soil.
  if(isRock)dens*=mix(mix(.14,.6,smoothstep(.93,.985,n.y)*(1.-alpine)),.95,smoothstep(.4,.56,n3.g*.6+n1.r*.25+n10.r*.15));
  if(isBank)dens*=1.-.85*smoothstep(.06,.3,mb.b)*smoothstep(10.,16.,lat);
  // Thin and bare spots: compacted, stony, burnt off.
  dens*=1.-.6*smoothstep(.66,.8,n3.a+.25*(n1.b-.5))*(1.-.6*lawn);
  // Where the ground stops painting the leaves beside the pavement (pendio.js shoulder) grass
  // has to stand: with a line of its own it left bands of bright, bare paint there.
  vec4 rB=textureLod(fields,xz*.049+vec2(.53,.19),0.),rC=textureLod(fields,xz*.31+vec2(.11,.7),0.);
  float sod=smoothstep(${(4.75*SPAN).toFixed(2)},${(5.5*SPAN).toFixed(2)},lat+.7*(rB.r-.5)+.3*(rC.r-.5));
  dens*=max(edge*mix(1.,.5,burnt),.5*smoothstep(.35,.85,sod))*(1.-step(.12,m.r))*(1.-step(.3,m.g))*(1.-step(.1,m.b));
  dens*=(1.-(lat<5.6?1.:.45)*rim)*smoothstep(.55,.7,n.y+.05*(n1.a-.5)); // (none where a drive or a street meets the road: that is no edge)
  // Cobbles, not turf, on the last step down to a lake (battigia.js).
  if(shore>0.&&all(lessThan(abs(xz-lakeBox.xy),lakeBox.zw)))dens*=smoothstep(.1,.5,y-lakeLevel+.45*(n3.g-.5));
  // Where woods stand round a lake its bank is dark wet earth, roots and stones (pendio.js, riva) and
  // grass grows there in single tufts. A closed strip of it all along the water was a woven
  // band on the far side: on the far map only a clump every ten metres or so is left, and across
  // the lake, where nobody comes nearer than thirty metres, none (shrubs and boulders stand there, versante.js).
  if((shore>.02||isBank)&&all(lessThan(abs(xz-lakeBox.xy),lakeBox.zw))){
    float lido=(1.-lawn)*max(smoothstep(.02,.1,canopy),smoothstep(.2,.5,treed))*smoothstep(9.,14.,lat+3.*(n10.g-.5))*(1.-smoothstep(3.,6.,y-lakeLevel));
    // (the map calls the first metres of the bank water: no canopy there, whatever leans over it)
    lido=max(lido,(1.-lawn)*smoothstep(26.,40.,lat)*(1.-smoothstep(3.,6.,y-lakeLevel)));
    dens*=mix(1.,.9*(fine>.5?smoothstep(.52,.64,.5*n3.g+.3*n1.r+.2*n10.r):smoothstep(.58,.66,n10.r))*(1.-smoothstep(26.,40.,lat)),lido);
  }
  // Rock and raw soil by the very rule that paints them (pendio.js).
  // (On a mown lawn sod has long closed over the low hummocks.)
  float steep=1.-n.y,rk=max(smoothstep(.36,.62,terra.x+.5*(rC.b-.5)+.35*(rB.a-.5))*(1.-smoothstep(.3,.7,lawn)),smoothstep(.33,.45,steep+.16*(rB.r-.5)+.07*(rC.g-.5)))*smoothstep(4.9,5.6,lat);
  dens*=(1.-smoothstep(.15,.5,rk))*(1.-(.8+.2*smoothstep(.7,.88,terra.y))*smoothstep(.45,.85,terra.y+.3*(n1.b-.5))); // (soil 1: the foot of a rock wall, chips and leaves)
  // From about 145 m on the wider ground of real-far.js lies on top.
  dens*=1.-smoothstep(118.,142.,lat+14.*(n10.g-.5));
  // From some 33 degrees up a bank holds single tufts, not a closed sward.
  dens*=mix(1.,smoothstep(.47,.6,.55*n1.g+.45*n3.a),.9*smoothstep(.16,.3,steep+.08*(n3.r-.5))*(1.-mown)*(1.-.7*behind));
  vec2 t=xz*soilFrame.z-soilFrame.xy;float foot=0.,collar=0.${prati?',ciuffo=0.':''};
  if(t.x>1.&&t.y>1.&&t.x<430.&&t.y<430.){
    vec2 sc=textureLod(soilMap,(t+.5)*soilFrame.w,0.).ba;
    // sc: x contact with trunks and stones, y stones alone. The sod grows right
    // up to a stone, longer where no mower reaches; at a trunk it thins out.
    foot=smoothstep(.12,.6,sc.y);collar=smoothstep(.1,.7,sc.x)*(1.-smoothstep(.02,.25,sc.y));
${prati?`    // Round a stem on a lawn the turf gives way: the roots take the water, boots and the wheels of the mower the rest. A ragged ring of packed earth with old leaves in it (lieve.js paints
    // that where hardly a blade stands), and in the ring and at its rim tufts no mower gets at, twice as long as the lawn.
    float vic=sc.x*(1.-smoothstep(.02,.25,sc.y)),turf=max(lawn,max(.8*mown,.5*meadow))*(1.-under);
    ciuffo=smoothstep(.53,.61,.55*n1.b+.45*n1.r)*smoothstep(.1,.24,vic)*turf;
    dens*=1.-.95*turf*(1.-ciuffo)*smoothstep(.2,.42,vic+.36*(n1.g-.5)+.34*(n3.b-.5));
`:''}    dens*=(1.-smoothstep(.28,.75,sc.x)*.5*(1.-smoothstep(.02,.25,sc.y))${prati?'*(1.-ciuffo)':''})*(1.-smoothstep(.79,.84,sc.x+.02*(n1.b-.5))*smoothstep(.8,.95,sc.y));
  }
  float wear=fine>.5?worn(xz,gl_FragCoord.xy/frame.w,lat):0.;dens*=1.-.9*wear;
  // At the foot of a rock wall, in the chips that have come down: single tufts, half dry.
  float foot2=smoothstep(.6,.85,terra.y)*(1.-lawn)*(1.-alpine);
  if(foot2>0.)dens=max(dens,.5*foot2*smoothstep(.47,.58,.5*n3.g+.3*n1.b+.2*n10.r)*smoothstep(-.05,.5,e)*(1.-step(.12,m.r))*(1.-step(.1,m.b))*smoothstep(.55,.75,n.y));
  // --- height of the stand
  float h=mix(.24,.52,smoothstep(.25,.75,n10.g))*mix(.75,1.25,n3.b);
  h=mix(h,mix(.062,.125,n3.g)*mix(.75,1.3,n1.b)*mix(1.,.7,burnt),mown);
  h=mix(h,mix(.5,.9,smoothstep(.25,.75,n24.a))*mix(.8,1.15,n3.b),meadow*(1.-mown));
  h=mix(h,mix(.55,1.05,n10.b),wet*(1.-.8*mown));
  h=mix(h,mix(.16,.32,n3.b),under);
  h=mix(h,mix(.09,.33,n3.b*.6+n1.a*.4)*mix(.25,1.,smoothstep(.06,.6,dens)),alpine);
  // Yards are cut every week; other lawns stand longer, with stalks in them.
  float kept=max(yard,smoothstep(.4,.56,n50.a+.2*(n10.b-.5)));
  float hl=mix(mix(.11,.2,n10.g)*mix(.8,1.2,n3.b),mix(.05,.068,n10.g),kept);
  h=mix(h,hl,lawn);
  h=mix(h,mix(.32,.68,smoothstep(.25,.75,.6*n3.b+.4*n10.g)),behind*(1.-alpine));
  h*=1.+.8*foot*max(mown,lawn)*n3.g;
  // Round a trunk nothing tall: its roots lie open there, moss and low sprigs between them (radici.js).
  ${prati?'h=mix(h,min(h,.035+.045*n1.r),smoothstep(.08,.45,collar)*(1.-ciuffo));h=mix(h,max(h,.12+.1*n1.a),ciuffo);':'h=mix(h,min(h,.035+.045*n1.r),smoothstep(.08,.45,collar));'}
  h*=1.-.35*rim;if(below>.5){h=min(h,.075);dens*=.6;}
  // Regrowth after the last cut: some fields stand short and green.
  float regrow=smoothstep(.52,.62,n50.b+.15*(n24.g-.5));
  h=mix(h,h*.36,regrow*meadow);
  // --- tussocks: blades lean out of clump centres (near map only)
  vec2 lean=vec2(0.);float dome=.6;
  if(fine>.5&&lawn<.9){
    float S=mix(.3,.42,meadow);S=mix(S,.36,max(under,alpine));
    vec2 q=xz/S,qi=floor(q),qf=q-qi;float best=9.;vec2 to=vec2(0.);float id=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j)),r=h2(qi+o);vec2 dd=o+.12+.76*r-qf;float a=dot(dd,dd)*mix(.75,1.4,r.x);
      if(a<best){best=a;to=dd;id=fract(r.x*7.3+r.y*3.1);}
    }
    float rr=sqrt(best);
    dome=1.-smoothstep(.12,.78,rr);
    lean=-to*mix(.7,1.1,max(under,alpine))*(1.-lawn);
    h*=mix(1.,mix(.55,1.12,dome)*mix(.78,1.24,id),1.-lawn);
    dens*=mix(1.,mix(.35,1.12,dome),(1.-lawn)*(1.-.5*mown));
  }
  // What is mown lies the way the last mower and the last rain have combed it.
  float ca=6.2832*(n3.b*1.7+n10.a);
  lean=mix(lean,vec2(cos(ca),sin(ca))*mix(.12,.6,n1.a),max(lawn,.45*mown));
  // What stands at the edge of the pavement leans out over it; its roots stay in the soil.
  if(fine>.5&&lat<14.){
    vec2 out2=vec2(0.);for(int i=1;i<3;i++){out2.x+=step(texelFetch(capM,ij+ivec2(i,0),0).g,.5)-step(texelFetch(capM,ij-ivec2(i,0),0).g,.5);out2.y-=step(texelFetch(capM,ij+ivec2(0,i),0).g,.5)-step(texelFetch(capM,ij-ivec2(0,i),0).g,.5);}
    if(dot(out2,out2)>0.)lean=mix(lean,normalize(out2)*mix(.5,.95,n1.b),.8);
  }
  // Lodged patches: a storm has laid the tall grass down in swirls.
  float lodge=(1.-smoothstep(.05,.2,steep))*smoothstep(.62,.74,n24.b+.2*(n3.a-.5))*(1.-lawn)*(1.-mown)*(1.-under)*(1.-alpine);
  float la=6.2832*(n50.g*2.+.35*n10.r);
  lean=mix(lean,vec2(cos(la),sin(la))*.95,lodge*.85);
  h*=1.-.22*lodge;
  // --- colour: 50, 10 and 1 m
  vec3 green=mix(vec3(.064,.093,.032),vec3(.112,.132,.048),smoothstep(.25,.75,n10.r*.45+n50.a*.25+n1.g*.3));
  float shorn=max(lawn,mown);
  green=mix(green,mix(vec3(.056,.1,.029),vec3(.096,.143,.042),smoothstep(.25,.75,n10.r*.4+n50.a*.25+n1.g*.35)),shorn);
  green=mix(green,vec3(.108,.123,.045),(1.-shorn)*.6);
  // Short grass is never one green: dark mats of clover and bluegrass, pale ones where the
  // soil is thin and the summer has burnt it, a metre or two wide.
  float clover=smoothstep(.54,.63,.55*n3.g+.45*n1.a)*shorn,pale=smoothstep(.56,.65,.5*n3.a+.5*n1.b)*(1.-clover)*shorn;
  green=mix(green,vec3(.034,.073,.024),.72*clover);h*=1.-.22*clover;
  green=mix(green,vec3(.12,.128,.048),under*.6);
  float coarse=smoothstep(.6,.67,.55*n1.b+.45*n1.g+.25*(n10.a-.5))*shorn*(1.-clover)*(1.-pale);
  green=mix(green,vec3(.047,.094,.036),.6*coarse);h*=1.+.75*coarse;
  // Mower stripes on the lawns.
  float lot=floor(n50.r*5.)*.7+.4;
  float sw=dot(xz,vec2(cos(lot),sin(lot)))/1.07;
  // (He drives by eye: his lines wander, all of them alike, and in places last week has grown over them.)
  sw+=.75*(n24.b-.5)+.4*(n10.b-.5);
  green*=1.+mix(.085,.12,fine)*lawn*kept*mix(.3,1.15,smoothstep(.36,.62,n24.g+.3*(n10.a-.5)))*sin(sw*3.14159)*(1.35-.35*sq(sin(sw*3.14159)));
  // Under the crown, at the foot of the trunk, what grows is darker: shade, moss, wet litter (radici.js lays its own shade over it).
  green=mix(green,vec3(.045,.074,.026),.5*smoothstep(.06,.5,collar));
  float dry=.48+.6*(n10.a-.5)+.5*(n50.g-.5)+.35*(n3.r-.5)+.2*(n1.r-.5);
  dry=mix(dry,.66*(dry-.17)+.4*burnt,mown);
  dry=mix(dry,.74+.5*(n24.r-.5)+.4*(n3.r-.5),meadow);
  dry=mix(dry,dry*.45,regrow*meadow);
  dry+=.4*smoothstep(.1,.28,steep); // steep banks dry out first
  dry=mix(dry,.55+.5*(n3.r-.5),max(wet,under));
  dry=mix(dry,.5+.45*(n3.r-.5)+.3*(n10.a-.5),behind);
  dry=mix(dry,.78+.5*(n3.r-.5)+.4*(n1.b-.5),alpine);
  dry=mix(dry,.1+.14*(1.-kept)+.2*smoothstep(.55,.8,n3.a+.3*(n1.b-.5))+.12*smoothstep(.55,.8,n24.r)+.25*burnt,lawn);
  dry=mix(mix(dry,.06,.8*clover),max(dry,.62),.7*pale);
  dry*=1.-.75*smoothstep(.06,.5,collar);
  float hue=.35+.7*(n24.a-.5)+.5*(n3.b-.5)+.45*smoothstep(.56,.68,n10.g)*(1.-mown);
  hue=mix(hue,.62+.7*(n3.a-.5)+.4*(n10.b-.5),alpine);hue=mix(hue,.3,lawn);
  float fall=sat(.16+.95*canopy+.5*treed)*smoothstep(.3,.65,n10.g*.5+n3.b*.35+n1.a*.3)*(1.-alpine);
  // On open ground they lie where they fell, under each crown (caduta.js), or
  // where something stopped them: walls, fences, hedges, the edge of a walk.
  vec2 uv=gl_FragCoord.xy/frame.w;
  vec4 lv=textureLod(leafM,uv,0.);
  float stop=max(smoothstep(.05,.42,textureLod(maskM,uv,fine>.5?3.:.4).r),fine>.5?smoothstep(.03,.3,textureLod(edgeM,uv,2.2).r):0.);
  float heap=lv.a*mix(.55,1.35,smoothstep(.3,.7,.5*n1.a+.5*n3.b))+stop*(.2+.7*lv.a+.5*canopy)*mix(.5,1.3,n1.r)+.03*step(.5,n3.a);
  // Along the woods the verge keeps the even fall of the woods.
  heap+=.45*foot*mix(.4,1.4,n1.r);fall=max(fall,.5*foot*n1.a);
  fall=mix(fall,sat(1.15*heap),max(lawn,max(.85*mown,.6*meadow))*(1.-smoothstep(.45,.8,max(canopy,cv.r))));
  fall=max(fall,behind*(.12+.5*canopy)*mix(.4,1.3,n1.r));
  // They gather round a trunk, between its roots (radici.js).
  fall=max(fall,collar*mix(.45,1.15,n1.r)*mix(1.,.6,yard));
  // (what the traffic has blown together there)
  fall=max(fall,(.16+.95*max(canopy,cv.r))*(1.-smoothstep(.25,1.35,e+.5*(n1.g-.5)))*mix(.45,1.35,smoothstep(.35,.65,n3.r)));
  oA=vec4(sat(dens),sat(h/1.6),sat(hue),sat(fall));
  oB=vec4(sqrt(green*2.5),sat(dry));
  oC=vec4(lawn,meadow,wet,under);
  // A walk or a drive counts as cut: no weeds or branches on it (cutAt()).
  // Litter, soil and rock show between the tufts in the woods, on steep banks
  // and around every outcrop; elsewhere thatch closes the ground.
  float open=max(under,(1.-lawn)*(1.-mown)*smoothstep(.09,.26,steep+.12*(n3.r-.5)));
  open=max(open,(isBank?.5:1.)*(1.-lawn)*smoothstep(.12,.45,max(terra.x,terra.y)+.5*(rC.b-.5)+.35*(rB.a-.5))*smoothstep(4.9,5.6,lat));
  // So they do along the pavement, where the leaves lie that traffic has blown together.
  open=max(open,1.-smoothstep(.1,.5,sod));
  // And round a trunk: soil, moss and litter between its roots, not a sheet of turf.
  open=max(open,.8*smoothstep(.12,.5,collar));
  oD=vec4(clamp(lean*.5+.5,0.,1.),sat(open),max(max(lawn*mix(.4,1.,kept),mown),step(.12,m.r)));
}`
const lightFragment=common+/*glsl*/`
layout(location=0) out vec4 oE; // horizon height/1.6, sun through trees and hills, open ground (oD.z), worn bare
uniform sampler2D capM,mapA,mapD,maskM;
uniform vec4 frame;
uniform float fine;
// Trodden and driven bare: within a metre of what is built beside the road, in patches (fine map only).
float worn(vec2 xz,vec2 at,float lat){
  float by=textureLod(maskM,at,2.8).r;
  if(by<.02||lat>10.)return 0.;
  vec4 a=textureLod(fields,xz*.107+vec2(.13,.47),0.),b=textureLod(fields,xz*.41+vec2(.77,.29),0.);
  return smoothstep(.02,.2,by)*(1.-smoothstep(7.,10.,lat))*smoothstep(.44,.6,.5*a.g+.3*b.r+.2*b.g);
}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);
  vec4 g=texelFetch(capM,ij,0);
  oE=vec4(0.,1.,0.,0.);
  if(g.g<1.){
    float by=0.;for(int i=0;i<8;i++){float a=.7854*float(i);by=max(by,texelFetch(capM,ij+ivec2(round(vec2(cos(a),sin(a))*(i%2==0?3.:2.))),0).g);}
    if(by<1.||g.b==0.&&g.a==0.)return; // (nothing there at all)
  }
  vec2 uv=gl_FragCoord.xy/frame.w,xz=frame.xy+vec2(1.,-1.)*(uv-.5)/frame.z;
  float lh=max(1e-3,length(sun.xz)),tanE=max(.05,sun.y/lh);
  vec2 dir=sun.xz/lh;
  float h=texelFetch(mapA,ij,0).g*1.6,top=0.;
  float st=fine>.5?.14:.8;
  for(int i=1;i<=7;i++){
    float s=st*float(i)*(1.+.12*float(i));
    vec2 q=uv+vec2(dir.x,-dir.y)*s*frame.z;
    vec2 a=textureLod(mapA,q,0.).rg;
    float yy=textureLod(capM,q,0.).r;
    top=max(top,yy-g.r+a.g*1.6*smoothstep(.02,.2,a.r)-s*tanE);
  }
  shadeLite=true;
  vec3 p=vec3(xz.x,g.r+h*.7+.05,xz.y);
  // Tree and hill shadow without the drifting clouds (added per blade).
  vec2 o=.35/frame.z/frame.w*vec2(1.,.6);
  float s=0.;
  for(int i=0;i<4;i++){
    vec3 q=p+vec3(i<2?o.x:-o.x,0.,i==1||i==2?o.y:-o.y)+sun*.12;
    s+=staticShadow(q)/max(.15,cloudShade(q));
  }
  oE=vec4(sat(top/1.6),sat(s*.25)*(1.-under*.993),texelFetch(mapD,ij,0).b,fine>.5&&g.g>=1.?worn(xz,uv,floor(g.g)/32.):0.);
}`

// ---- 3. blades ----
// What a passing car does to grass and stalks.
export const wakeGLSL=/*glsl*/`
uniform vec4 erbaWake;
uniform vec4 cars[6];
uniform vec3 axes[6];
`+ormeGLSL+/*glsl*/`
// Push away from a car (capsule along its axis) with a slowly closing wake
// and the turbulent air it drags behind it.
vec2 wake(vec2 r,vec2 cp,vec2 ax,float speed){
  vec2 d=r-cp;
  float along=dot(d,ax),trail=2.+.45*speed;
  if(along>6.||along< -trail*2.5||dot(d,d)>4000.)return vec2(0.);
  float a=clamp(along,-2.2-trail,2.2);
  vec2 off=d-ax*a;
  float q=length(off);
  float k=1.-smoothstep(.95,2.2+.09*speed,q);
  float behind=max(0.,-2.2-along);
  k*=exp(-behind/max(.5,.4*trail));
  float shake=sin(clock*17.+behind*1.9+r.x*3.)*.35*step(.01,behind);
  return (off/max(q,.05)*(1.+shake)-ax*.35*shake)*k*min(1.,speed/16.);
}
`
// Grass grows in tufts. TUFTS of them stand on a square metre, on a jittered low-discrepancy
// sequence, and blade n of a patch is leaf n/T of tuft n%T. As the wanted density falls with
// the distance every tuft loses leaves and none goes as a whole; what a tuft shares (its
// green, its height, how broad its leaves are, whether it has died back) holds the blades
// together for the eye. Single blades with a colour each were a hedgehog.
const TUFTS=64
const bladeVertex=(shape)=>{
  const [rows,tip,rowsC]=SHAPES[shape],n=rows.length,vpb=n*2-tip,arr=a=>`float[${n}](${a.map(r=>r.toFixed(3)).join(',')})`
  return common+windGLSL+pcgGLSL+wakeGLSL+fieldGLSL+/*glsl*/`
attribute vec4 tile,ring;
uniform sampler2D capM,mapA,mapB,mapC,mapD,mapE,leafM;
uniform vec4 frame,erbaView;
uniform float damp,rain;
const float ROW[${n}]=${arr(rows)},ROWC[${n}]=${arr(rowsC)};
#ifdef NEAR
varying vec3 vP,vN,vS,vAmb;
varying vec4 vRho,vInfo;
varying vec4 vEdge;
varying float vWet;
#else
varying vec3 vCol;
#endif
void cull(){
  gl_Position=vec4(3.,3.,3.,1.);
  #ifdef NEAR
  vP=vN=vS=vAmb=vec3(0.);vRho=vInfo=vEdge=vec4(0.);vWet=0.;
  #else
  vCol=vec3(0.);
  #endif
}
// A leaf in its own plane, one long: x outward, y up; it starts a off the upright and bends by k.
vec2 arc(float a,float k,float s){return vec2(cos(a)-cos(a+k*s),sin(a+k*s)-sin(a))/k;}
void main(){
  int v=gl_VertexID,b=v/${vpb},k=v-b*${vpb},row=k>>1;
  float side=${tip?`k==${vpb-1}?0.:`:''}float(k&1)*2.-1.;
  float t=ROW[row],size=tile.z,area=size*size;
  // The densest spot of this patch (stima.js): only as many tufts as that can feed, each one full.
  float most=fract(tile.w)*1.0101;
  int idx=b+int(tile.w)*${SLICE},nt=max(1,int(area*${TUFTS}.*min(1.,1.25*sqrt(most))+.5)),tu=idx%nt,leaf=idx/nt;
  ivec2 cl=ivec2(floor(tile.xy/size+.5));
  uint sz=uint(size*4.)+${shape}u;
  uvec3 key=uvec3(uint(cl.x+32768)+(sz<<18),uint(cl.y+32768),uint(idx));
  vec3 rc=u01(pcg3(uvec3(uint(cl.x+32768),uint(cl.y+32768),sz)));
  uvec3 hs=pcg3(key);
  vec3 r0=u01(hs),h0=u01(pcg3(uvec3(key.xy,uint(tu)+1048576u)));
  float rank=(float(idx)+.5)/area,ang=r0.z*6.2832,rim=sqrt(r0.x);
  vec2 away=vec2(cos(ang),sin(ang));
  // (The first of them outlive the rest far out: each strays as far as they then stand apart, or
  // a distant lawn shows the lattice of the sequence, like cloth.)
  float stray=1.15/sqrt(min(${TUFTS}.,(float(tu)+.5)/area));
  vec2 tuft=tile.xy+fract(vec2(.7548776662,.5698402910)*float(tu)+rc.xy+(h0.xy-.5)*stray/size)*size;
  vec2 root=tuft+away*rim*.085;
  float dist=length(root-cameraPosition.xz);
  float want=erbaView.y*most*min(1.,sq(erbaView.z/dist))*smoothstep(ring.x,ring.y,dist)*(1.-smoothstep(ring.z,ring.w,dist));
  if(rank>=want){cull();return;}
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.497){cull();return;}
  vec4 D=textureLod(mapD,uv,0.);
  vec2 ln=D.rg*2.-1.;
  float cut=D.a;
  ${shape<3?`// Uncut grass grows in bunches: the roots stand close together, the tips lean out.
  root-=ln*.15*(1.-cut);uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;`:''}
  vec4 A=textureLod(mapA,uv,0.);
  // Low swards vanish into the ground where a blade is about a pixel tall: until then the
  // tops of the tufts are the grain of a lawn, which no picture lying flat can show.
  float px=erbaView.x*dist,hc=A.g*1.6;
  // Thin ground carries fewer tufts, not thinner ones: half of the thinning falls on whole tufts.
  float part=sqrt(min(1.,A.r/max(most,.004))),thin=part*1.25;
  want*=part*smoothstep(0.,.22,thin-h0.y)*smoothstep(.7,1.8,hc/px);
  if(rank>=want){cull();return;}
  vec4 G=textureLod(capM,uv,0.);
  ${shape<2?`// (The map carries the sod one cell into the asphalt: where the edge really runs its four neighbours say.)
  vec2 cp=uv*frame.w-.5,cf=fract(cp);ivec2 ci=ivec2(floor(cp));
  vec4 on=step(1.,vec4(texelFetch(capM,ci,0).g,texelFetch(capM,ci+ivec2(1,0),0).g,texelFetch(capM,ci+ivec2(0,1),0).g,texelFetch(capM,ci+ivec2(1,1),0).g));
  if(mix(mix(on.x,on.y,cf.x),mix(on.z,on.w,cf.x),cf.y)<.5&&A.r<.05){cull();return;} // (but for the weeds on the shoulder)
  `:'if(G.g<1.){cull();return;}'}
  vec4 B=textureLod(mapB,uv,0.),C=textureLod(mapC,uv,0.),E=textureLod(mapE,uv,0.);
  vec3 r1=u01(pcg3(hs.yzx)),r2=u01(pcg3(hs.zxy^uvec3(0x9e3779b9u)));
  float lawn=C.r,meadow=C.g,wet=C.b,wood=C.a;
  float grow=smoothstep(0.,.3,1.-rank/want);
  float far=smoothstep(14.,55.,dist);
  float tall=smoothstep(.2,.45,hc),h1=fract(h0.x*7.31+h0.z*3.7);
  // A tuft is alive or has died back nearly as a whole; one blade in a few is a stem with a seed head.
  float dry=step(r1.y,sat(max(B.a+(h0.z-.5)*mix(.5,.85,tall),.05)));
  float russet=smoothstep(.6,.78,A.b)*tall;
  float culm=step(r2.x,mix(.04+.06*meadow,.24,russet)*tall*(1.-wood))*(1.-far*.5);
  if(culm>.5)t=ROWC[row];
  // Broad leaves flat on the ground among the blades of what is mown: plantain, dandelion, hawkweed.
  // They keep together, a corner full of them and the next one clean; every other tuft is white clover.
  ${shape<2?`float weedy=smoothstep(.4,.66,textureLod(fields,tuft*.043+.19,0.).g);bool mat=h0.y>.52;
  bool weed=leaf<(mat?26:10)&&cut>.3&&h1<mix(.045,.2,weedy)*mix(1.,.62,lawn),bloom=weed&&!mat&&leaf==9&&h0.z>.78;`:'const bool weed=false;'}
  if(weed&&thin-h0.y<.13){cull();return;} // whole or not at all: single leaves would lie about like chips
  // Length: most blades reach the top of the stand, a skirt of short ones.
  float L=hc*mix(mix(.55,1.3,sqrt(r1.x))*mix(.82,1.2,h1),mix(.75,1.4,r1.x)*mix(.8,1.25,h1),cut);
  L*=1.+.3*culm;
  // Leaves of the trees lie among them; near by foglie.js draws each, from here on one blade in so many is one.
  bool leafy=far>0.&&fract(r1.z*7.31)<.34*A.a*far;
  if(leafy)L=min(L,.07);
  if(snowCover>.01){
    float deep=.13*snowCover;
    // (where the stand gets low only single stalks look out: it ends in them, not along a line)
    if(L-deep<.03+.3*r1.z*r1.z+.16*max(0.,textureLod(fields,root*.71+.3,0.).g-.42)){cull();return;}
    dry=max(dry,step(.12,r1.y));
  }
  // Half its width. One tuft in four has broad leaves (fescue, orchard grass), one in four hairs.
  float W=mix(.0025,.0029,meadow);
  W=mix(W,.0042,wet);W=mix(W,mix(.0027,.0021,lawn),cut);W=mix(W,.0013,wood);
  W*=mix(.62,1.,smoothstep(.025,.09,L))*mix(.7,1.3,r2.y)*(h1<.27?1.4:h1>.74?.66:1.)*pow(erbaView.y*${(1/RHO).toFixed(8)},-.6);
  // --- static lean, wind, passing cars: one bend vector, radians
  float aw=ang+(r2.z-.5)*2.6;
  vec2 rad=vec2(cos(aw),sin(aw));
  vec2 K=ln*(.5+r1.z)*mix(1.45,1.,cut)+rad*mix(.12,1.05,r1.z*r1.z)*(1.+.5*wood)+away*rim*mix(.75,.5,cut);
  K*=(1.-.6*culm)*(1.+.8*dry*cut);
  // The wind: every stalk is a damped spring in the one air of the world (vento.js). It leans
  // with the gust, each a moment late, and swings back past its rest when that is through. What
  // is finer than that field, the ripples of two to five metres on a meadow, runs along on top.
  // (One frequency for all: a clock times anything that varies would slip.)
  vec4 air=ventoAt(root);
  float g0=air.y,gale=min(air.x*1.6,5.),give=mix(.3,1.35,smoothstep(.06,.6,L))*mix(1.25,.75,r2.y)*(1.-.45*culm);
  float ph=dot(root,ventoA.xy)*1.35+dot(root,vec2(-ventoA.y,ventoA.x))*.45+r2.y*1.3;
  float sway=sin(clock*4.3-ph)*(.015+.12*g0)*gale*.42+sin(clock*9.1+r1.x*40.)*.02*(.3+g0)*gale*t;
  K+=${shape<3?'ventoStalk(root,give,1.-tall,.05+.22*r2.y)':'air.zw*give*min(.7,.036*pow(air.x,1.7))'}+give*(air.zw*sway+vec2(-air.w,air.z)*sin(clock*2.9+r0.z*20.+ph)*.035*gale);
  ${shape<2?`vec2 push=wake(root,playerPos.xz,playerDir.xz,erbaWake.z);
  for(int i=0;i<6;i++)if(cars[i].x<9000.)push+=wake(root,cars[i].xz,axes[i].xz,17.)*.8;
  K+=push*2.2;`:''}
  float trod=0.;
  ${shape<2?`// Where a wheel has gone it lies flat along the track and comes up again slowly (orme.js).
  vec3 run=orma(root+(r1.xz-.5)*.1);
  if(run.z>0.){trod=run.z;K=mix(K,run.xy*(1.35+.9*r1.y)+rad*.45,trod);L*=1.-.22*trod;culm*=1.-step(.3,trod);}`:''}
  // Dew of a clear night (light.js: dawn) lies on what stands under the open sky, and not where a
  // wheel has wiped it off: dark tracks in a silver lawn.
  if(dawn>0.){vec3 gv=groveAt(vec3(root.x,G.r,root.y));dewOn=dawn*(1.-rainCloud)*(1.-sat(2.*snowCover))*(1.-.8*sat(gv.x+gv.y))*(1.-.9*trod);}
  // Rain and snow weigh the stand down.
  float load=.7*rain+.8*snowCover+.2*damp+.25*dewOn;
  float kap=length(K);
  vec2 dir=kap>1e-3?K/kap:rad;
  kap=min(kap*(1.+.4*load)+load*mix(.85,.22,cut),2.7)+.03;
  // It stands first and arches over in its upper half, the more the longer it is.
  float p0=.13*kap+.03,soft=mix(1.,.55,smoothstep(.06,.32,L)),k1=.87*kap*soft,k2=.87*kap*(2.-soft)+culm*load*(.7+1.1*r1.z);
  ${shape<2?`if(weed){
    float a=float(leaf)*2.39996+h0.y*6.2832;dir=vec2(cos(a),sin(a));root=tuft+dir*.008;
    L=mix(.06,.13,r1.x)*mix(.8,1.2,h0.z);W=mix(.006,.0115,h0.y);p0=.62+.35*r1.z;k1=.5;k2=.75;dry=0.;culm=0.;
    // Clover: a leaflet lying flat on each upright stem. And one dandelion in two flowers once more in October.
    if(mat){root=tuft+dir*.13*sqrt(r1.y);L=mix(.035,.065,r1.x);W=mix(.0065,.0095,r2.y);p0=.05+.2*r1.z;k1=.12;k2=2.5;}
    if(bloom){L=.055+.05*r1.x;W=.016;p0=.06;k1=.1;k2=2.6;}
  }`:''}
  float pm=p0+.5*k1,ph1=t<.5?p0+k1*t:pm+k2*(t-.5);
  vec2 xy=arc(p0,k1,min(t,.5));if(t>.5)xy+=arc(pm,k2,t-.5);
  xy*=L;
  ${shape<2?`// Broken straws hang from a kink.
  if(r2.y<.09*dry*tall&&t>.5&&culm<.5){
    float pd=pm+1.7;xy=(arc(p0,k1,.5)+vec2(sin(pd),cos(pd))*(t-.5))*L;ph1=pd;
  }`:''}
  vec3 tang=vec3(dir.x*sin(ph1),cos(ph1),dir.y*sin(ph1));
  float tw=(r2.y-.5)*1.7+(r1.z-.25)*1.6*t;
  ${shape<2?'if(weed)tw=(r2.y-.5)*.5;':''}
  vec2 sd=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*vec2(-dir.y,dir.x);
  vec3 S=vec3(sd.x,0.,sd.y);
  S=normalize(S-tang*dot(S,tang));
  // Far blades stand for tufts: turn them to the eye.
  vec2 tv=(root-cameraPosition.xz)/max(dist,.01);
  float bill=smoothstep(10.,40.,dist);
  if(bill>0.){vec3 sv=vec3(-tv.y,0.,tv.x);S=normalize(mix(S,dot(S,sv)<0.?-sv:sv,bill*.92));}
  vec3 N=cross(S,tang);
  // Parallel-sided, tapering over the last two fifths to a point; one mown tip in two is blunt.
  float prof=min(1.,(1.-t)*2.5)*mix(.72,1.,min(1.,t*5.));
  prof=max(prof,.6*cut*step(r2.x,.5));
  bool head=culm>.5&&row>${n>2?n-3:9};
  if(culm>.5)prof=!head?.34:row==${n-1}?.3:1.25;
  ${shape<2?'if(weed)prof=mat||bloom?t<.56?.09:sin(3.1416*(.1+.86*(t-.56)/.44)):max(.12,sin(3.1416*pow(t,.72)*.97))*(t<.05?1.6:1.);':''}
  ${tip?'prof=t>.99?0.:t>.4?max(prof,.85):1.15;':''}
  // Never under a pixel, and as much broader with the distance as they get fewer: the ground
  // stays covered (erbaView.w: half the width per metre of distance).
  if(leafy)prof=.4+1.5*t*(1.-t);
  float w=(leafy?2.2:1.)*max(W*prof,erbaView.w*dist*(prof>.02?mix(1.,.8,t):0.))*mix(1.,.82,bill)*grow;
  float y0=G.r-.012;
  vec3 P=vec3(root.x+dir.x*xy.x,y0+xy.y,root.y+dir.y*xy.x)+S*w*side;
  // --- colour: that of the tuft; blades of one tuft differ little
  float tone=mix(.76,1.24,h1)*mix(.88,1.12,r2.z);
  vec3 straw=strawTint(sat(A.b+(h0.y-.5)*.3),r1.z);
  vec3 grn=B.rgb*B.rgb*.4;
  vec3 live=grn*mix(vec3(.72,.9,1.12),vec3(1.34,1.12,.78),h0.x);
  // Even in a green lawn one blade in seven has turned yellow, more in one tuft than in the next, and one in twenty is straw.
  live=mix(live,vec3(.21,.185,.05),.75*step(fract(r1.y*7.93),.25*h0.z*h0.z+.07)*(1.-far));
  ${shape<2?'if(weed)live=mix(vec3(.05,.085,.026),vec3(.085,.11,.034),h0.z)*mix(vec3(1.),vec3(1.5,.7,.8),step(.8,r2.z)*t);if(weed&&mat)live=vec3(.05,.098,.031)*mix(.85,1.2,r2.z);if(bloom)live=t>.55?vec3(.5,.34,.02):vec3(.09,.1,.04);':''}
  // A sheath pale and straw at the root; the tip dies first, a mown one always.
  float sere=dry>.5?1.:smoothstep(.55,1.,t)*smoothstep(.4,.95,r1.z)*(1.-.75*lawn);
  sere=max(sere,cut*step(.99,t)*.55*float(!weed));
  vec3 rho=mix(live*mix(vec3(1.35,1.18,1.),vec3(1.),min(1.,t*3.)),straw,sere)*tone;
  float mdry=sere;
  // Bowed by a front tall grass shows its pale flanks; where it stands up
  // again one looks down into the dark between the blades.
  float bowed=(g0-.42)*min(1.,windGust.z*.4)*(.7+.5*windGust.w)*smoothstep(.08,.3,hc);
  // In the distance a carpet of leaves shows between and over the blades.
  if(head){rho=mix(mix(vec3(.38,.31,.19),vec3(.27,.19,.11),h0.y),vec3(.4,.31,.22),russet)*tone;mdry=1.;}
  else if(culm>.5)rho=mix(rho,mix(vec3(.3,.235,.125),vec3(.27,.13,.065),russet)*tone,.8);
  // Far out a blade stands for its tuft, and tufts are light or dark.
  vec3 mean=mix(grn,strawTint(A.b,.5),B.a);
  rho=mix(rho,mean*mix(.72,1.28,h1),far*.75);mdry=mix(mdry,B.a,far*.75);
  if(leafy){vec4 lv=textureLod(leafM,uv,0.);rho=mix(lv.a>.02?lv.rgb/lv.a:vec3(.36,.21,.07),vec3(.3,.19,.1),.75*h0.y)*mix(.6,1.35,r1.y);mdry=.35;}
  rho*=1.+1.05*bowed;rho=mix(rho,vec3(dot(rho,vec3(.4,.45,.15))),.3*max(0.,bowed));
  float z=xy.y/max(hc,.02);
  rho*=1.+.28*trod; // (one looks at the flats of the blades)
  // Wet it is darker, but greener too, and every tip carries water that shines.
  rho=soak(rho,mdry,damp)*(1.+.3*damp*t*t*(1.-mdry));
  // Light is taken up on its way down through the stand, the more the lower the sun
  // stands; clumps toward the sun cover everything below their shadow line.
  float stand=sat(A.r*(.55+hc*2.2)),deep=1.-min(1.,z);
  float ao=exp(-1.55*stand*deep);
  float line=smoothstep(-.12,.3,(xy.y-E.r*1.6)/max(hc,.04)+.1);
  float vis=E.g*cloudShade(P)*exp(-.8*stand*deep/max(.36,sun.y))*mix(.3,1.,line);
  // A tuft is a small dome: one flank in the sun, one in its own shade.
  vec3 dome=normalize(vec3(ln.x*.8*(1.-cut)+away.x*rim*.6,1.,ln.y*.8*(1.-cut)+away.y*rim*.6));
  vis*=mix(1.,(sat(dot(dome,sun))+.2)/(sun.y+.2),.6*(1.-.55*far));
  vec3 V=normalize(cameraPosition-P);
  vec3 nf=dot(N,V)<0.?-N:N;
  vec3 amb=ambientLight(normalize(nf*.6+vec3(0.,.75,0.)),P)*ao;
  #ifdef NEAR
  vP=P;vN=N;vS=S;vAmb=amb;vRho=vec4(rho,mdry);vInfo=vec4(vis,snowCover*smoothstep(.45,.95,t),weed?2.:1.,t);vEdge=vec4(side,head||culm>.5&&row==${n-3}?1.:0.,r1.x,L);vWet=max(dewOn,max(rain,.7*damp)*(1.-snowCover));
  #else
  float nl=dot(nf,sun);
  vec3 kl=keyLight*vis;
  vec3 col=rho*amb+kl*(rho*sat(nl*.88+.12)+through(rho,mdry)*sat(-nl));
  vec3 H=normalize(sun+V);
  float fr=.04+.96*pow(1.-max(0.,dot(V,H)),5.);
  col+=kl*fr*pow(sat(abs(dot(nf,H))),22.)*mix(.55,.9,damp)*(1.-.6*rainCloud)*(1.-far);
  // Water: a grey bloom of droplets, each a lamp against the sun; in rain a film that shows the sky.
  col+=amb*damp*(1.-snowCover)*.3*pow(1.-abs(dot(nf,V)),5.)*t*step(.35,r2.y);
  col+=dewOn*(vec3(.036,.042,.044)*(amb+kl*.6)+kl*.2*pow(max(0.,-dot(V,sun)),5.)*t*step(.4,r1.x)*1.6);
  if(far>0.)col=mix(col,fieldLight(rho,mdry,V,vis,amb,g0),far);
  col=mix(col,vec3(.8,.82,.86)*(amb*1.1+kl*.5),snowCover*smoothstep(.45,.95,t)*.7);
  vCol=aerial(col,P);
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`}
const bladeFragment=/*glsl*/`
#ifdef NEAR
varying vec3 vP,vN,vS,vAmb;
varying vec4 vRho,vInfo;
varying vec4 vEdge;
varying float vWet;
uniform float damp;
void main(){
  vec3 V=safeNorm(cameraPosition-vP);
  float e=abs(vEdge.x),kind=vInfo.z;
  vec3 rho=vRho.rgb;
  if(vEdge.y>.5){
    // Seed head: spikelets in rows, no smooth ribbon.
    float q=(vInfo.w*1.+.012*e)*96.+vEdge.z*9.+step(0.,vEdge.x)*.5,s=abs(fract(q)-.5)*2.,f=fwidth(q);
    s=mix(s,.5,smoothstep(.35,.9,f));
    if(e>.45+.6*s)discard;
    rho*=.72+.5*s;
  }
  // Folded along the midrib, edges curling up.
  vec3 n=safeNorm(vN+vS*vEdge.x*.55);
  if(dot(n,V)<0.)n=-n;
  float nl=dot(n,sun),rib=1.-smoothstep(.0,.2,e);
  rho*=kind>1.5?1.+.55*rib:1.-.16*rib;
  vec3 kl=keyLight*vInfo.x;
  vec3 col=rho*vAmb+kl*(rho*sat(nl*.9+.1)+through(rho,vRho.a)*sat(-nl));
  vec3 H=safeNorm(sun+V);
  float fr=.04+.96*pow(1.-max(0.,dot(V,H)),5.);
  float nh=sat(dot(n,H));
  col+=kl*fr*pow(nh,mix(26.,60.,damp))*mix(.7,1.4,damp)*(1.-.6*rainCloud);
  if(vWet>.02){
    // Water on it: a film that shows the sky at a flat angle, and beads, one every centimetre and a
    // half (y: how far up the leaf, x: across it). Against the sun each of them is a lamp.
    float back=pow(max(0.,-dot(V,sun)),4.),dw=vWet*(1.-.85*damp);
    col+=vAmb*damp*vWet*.42*pow(1.-abs(dot(n,V)),5.)*smoothstep(-.05,.45,reflect(-V,n).y);
    col+=dw*vec3(.036,.042,.044)*(vAmb+kl*.6);
    float y=vInfo.w*vEdge.w/.021+vEdge.z*37.,id=floor(y),fy=fwidth(vInfo.w)*vEdge.w/.021,fx=fwidth(vEdge.x);
    vec3 hb=fract(vec3(.7549,.5698,.4301)*(id+floor(vEdge.z*91.)));
    vec2 r0=vec2(.24,.04)*(.35+hb.z*hb.z*4.),r=max(r0,vec2(fx,fy)*.6);
    float bead=(1.-smoothstep(.55,1.,length(vec2(vEdge.x-hb.x*1.5+.75,fract(y)-.2-.6*hb.y)/r)))*r0.x*r0.y/(r.x*r.y)*step(hb.z,.62)*step(fract(vEdge.z*7.7),.25+.5*vWet)*step(kind,1.5);
    // (a drop shows the sky upside down: bright below, dark above)
    float low=smoothstep(.5,-.5,(fract(y)-.2-.6*hb.y)/r.y);
    col=mix(col,vAmb*vec3(.42,.46,.5)*mix(.25,1.1,low)+kl*(.12+1.1*back),bead*.9*(1.-smoothstep(.4,1.,fy)));
  }
  col=mix(col,vec3(.8,.82,.86)*(vAmb*1.1+kl*(.2+.6*sat(nl))),vInfo.y*smoothstep(-.1,.5,n.y)*.85);
  gl_FragColor=vec4(aerial(col,vP),1.);
}
#else
varying vec3 vCol;
void main(){gl_FragColor=vec4(vCol,1.);}
#endif`

// ---- 4. sward ----
const swardVertex=/*glsl*/`
invariant gl_Position;
varying vec3 P,N;
varying float along;
attribute vec3 tone; // y above 0: a block of a rock wall (parete.js), the map from above cannot see its face
void main(){
  P=position;N=normal;along=uv.y;
  gl_Position=tone.y>.01?vec4(0.,0.,2.,1.):projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const swardFragment=common+windGLSL+fieldGLSL+/*glsl*/`
varying vec3 P,N;
varying float along;
uniform sampler2D nearA,nearB,nearE,farA,farB,farE,farL,piota;
uniform vec4 frame,frameFar,erbaView;
uniform vec2 terrainReach,canopySample;
uniform float trapasso;
uniform float damp,odometer;
// Noise without a period: value noise of three numbers.
vec3 h32(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float h12(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn1(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1.,0.)),f.x),mix(h12(i+vec2(0.,1.)),h12(i+vec2(1.,1.)),f.x),f.y);}
vec3 vn3(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h32(i),h32(i+vec2(1.,0.)),f.x),mix(h32(i+vec2(0.,1.)),h32(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  if(P.y<.3||snowCover>.9)discard;
  // Dissolves with the ground it lies on, far along the road (pendio.js).
  float go=along-odometer,reach=abs(go)/(go>0.?terrainReach.x:terrainReach.y);
  if(reach>.87&&smoothstep(.878,.992,reach)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso))discard;
  vec2 fuv=vec2(P.x-frameFar.x,frameFar.y-P.z)*frameFar.z+.5;
  float rim=max(abs(fuv.x-.5),abs(fuv.y-.5));
  float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+shadeSpin+fract(clock*7.31));
  if(rim>mix(.42,.495,phase))discard;
  vec2 nuv=vec2(P.x-frame.x,frame.y-P.z)*frame.z+.5;
  float nr=max(abs(nuv.x-.5),abs(nuv.y-.5));
  // The fine map gives way to the coarse one pixel by pixel over eight metres.
  bool close=nr<mix(.38,.44,phase);
  vec4 A,B,E;
  if(close){A=texture2D(nearA,nuv);B=texture2D(nearB,nuv);E=texture2D(nearE,nuv);}
  else{A=texture2D(farA,fuv);B=texture2D(farB,fuv);E=texture2D(farE,fuv);}
  if(A.r<.012)discard;
  vec3 ray=cameraPosition-P;
  float dist=length(ray);vec3 V=ray/dist;
  ${real?.treeline?`// Above the tree line pendio.js paints mats and slabs of its own from here on.
  if(${altiGLSL('P.y')}*smoothstep(42.,76.,dist)>phase)discard;`:''}
  // Grain of the stand, filtered by its footprint: patches of 1.5 m, tufts of 40 cm, and the turf
  // itself from above (piota.js). Its picture is 1.6 m wide: a slow noise says which of many
  // shifted copies lies here, or it repeated across a lawn like the weave of a cloth.
  vec2 q=P.xz;
  vec4 f1=texture2D(fields,mat2(.8,.6,-.6,.8)*q*.23+.17),f2=texture2D(fields,mat2(.47,-.88,.88,.47)*(q+.6*(f1.rg-.5))*.83+.41);
  // (That picture comes again every 1.2 m: nobody sees it at his feet, but a bank sixty metres off was a quilt of equal
  // tufts in rows. From some ten metres on a noise without a period stands in for it.)
  float lungi=smoothstep(8.,20.,dist);vec2 g2=mat2(.47,-.88,.88,.47)*(q+1.3*(f1.rg-.5))*2.9;
  if(lungi>0.){vec3 w2=.5+.75*(vn3(g2)-.5);f2=mix(f2,vec4(w2,1.-w2.g),lungi);}
  vec4 f0=texture2D(fields,q*.047+.31);float copy=(f0.r+f0.a)*29.,ck=floor(copy);
  vec2 pq=q*.625,px=dFdx(pq),py=dFdy(pq);
  vec4 z=mix(textureGrad(piota,pq+fract(vec2(.7549,.5698)*ck),px,py),textureGrad(piota,pq+fract(vec2(.7549,.5698)*(ck+1.)),px,py),smoothstep(.3,.7,copy-ck));
  // On a steep bank no sward closes: single tufts hold there (the blades do
  // that), and rock, litter and roots show between them.
  // Close by one sees that; farther off the tufts run together.
  float far=smoothstep(22.,60.,dist),held=1.-smoothstep(mix(.09,.15,far),mix(.24,.38,far),1.-normalize(N).y+.12*(f1.b-.5));
  // Between the tufts lies thatch, never the bright bare slope. Where the
  // ground is open (E.b) only a close stand counts. The edge ends tuft by tuft
  // near by and softly in the distance.
  float cov=smoothstep(mix(.015,.2,E.b),mix(.15,.6,E.b),A.r)*held;
  float hold=1.25*cov+(f2.g-.5)*.6+(z.r-.45)*.7+(f1.r-.5)*.25;
  if(hold+(phase-.5)*mix(.1,.7,smoothstep(7.,45.,dist))<.5)discard;
  A.r*=held;
  if(snowCover>.02&&snowCover*1.4+(f1.g-.5)*.8+(phase-.5)*.2>.55)discard;
  float hc=A.g*1.6,stand=sat(A.r*(.55+hc*2.2));
  vec3 grn=B.rgb*B.rgb*.4,straw=strawTint(sat(A.b+.3*(z.g-.5)),f2.r);
  grn*=mix(vec3(.84,.95,1.08),vec3(1.2,1.06,.84),sat(.5+1.1*(z.g-.5)+.5*(f2.a-.5)));
  float dry=sat(B.a+.45*(f2.b-.5)+.7*(z.g-.5));
  grn=soak(grn,0.,damp);straw=soak(straw,1.,damp);
  vec3 rho=mix(grn,straw,dry);
  // Fallen leaves: single flecks near by, a speckle in the distance. However thick they lie, the
  // grass stands up between them and shades them: a closed coat of one yellow read as sand.
  vec4 lv=texture2D(farL,fuv);
  // The finest grain: near by the single tufts, farther off always some four pixels wide, step by
  // step coarser. Grass has structure at every size; a noise that is averaged away leaves paint, and
  // one from a picture repeats every few pixels out there, like cloth. And it stands up: painted
  // flat it lay on lawns as dashes and on banks as combed fur. So the ray goes through a layer of
  // tufts as high as they are wide, and what it meets first is what one sees: tips far out, the
  // hollows between them where one looks down.
  vec3 ng=normalize(N);if(ng.y<0.)ng=-ng;
  float flat_=max(.07,dot(V,ng)),cell=.05*exp2(floor(max(0.,log2(3.4*erbaView.x*dist*pow(flat_,-.3)/.05))+phase)),tuft=clamp(hc*.8,.7*cell,2.2*cell);
  const mat2 G3=mat2(.29,.957,-.957,.29);
  vec2 gq=G3*(q+.1*(f2.rg-.5))/cell,slide=G3*V.xz*(ng.y/flat_*tuft/cell);
  slide*=min(1.,7./max(1e-3,length(slide)));
  // (Such a noise sits on a lattice: on a bank sixty metres off its cells stood in rows like the scales of a fish.
  // So the lattice is bent by itself, some three cells wide and one deep, and clumps come out larger and smaller.)
  vec3 storto=vn3(gq*.37+19.7);gq+=2.2*(storto.xy-.5);
  float met=0.;for(int i=0;i<4;i++){float y=.22+.26*float(i);met=max(met,min(.1+.9*smoothstep(.12,.88,vn1(gq+slide*y)+.45*(storto.z-.5)),y));}
  vec3 f3=vn3(gq+slide*met+7.3);
  float grain=clamp(1.+mix(1.1,1.5,smoothstep(12.,40.,dist))*(met-mix(.7,.5,smoothstep(.07,.8,flat_))),.42,1.6);
  float fleck=smoothstep(-.12,.12,A.a*.92-.55*f3.b-.3*f2.a-.06)*smoothstep(.04,.2,A.a);
  vec3 leaf=lv.a>.02?lv.rgb/lv.a*(.25+1.3*f3.g):vec3(.34,.2,.07)*(.4+1.1*f3.g);
  leaf=mix(leaf,vec3(.3,.19,.1)*(.7+.6*f2.b),.42+.3*smoothstep(.35,.65,f1.b)); // last week's, brown already
  shadeLite=true;
  vec3 n=normalize(N);if(n.y<0.)n=-n;
  float sh=surfaceLight(P,n);
  float g=gustAt(P.xz);
  // (erbaView: how dense, and out to where all of them stand.)
  float full=erbaView.y*(1./5200.),away=smoothstep(.5*erbaView.z,3.25*erbaView.z,dist),nl=sat(dot(n,sun));
  // Tufts are small domes, and the clumps larger ones: lit on the sun's side, dark on the
  // other and between them. (Slope of the turf, and how much higher the clump stands than what
  // lies 25 cm toward the sun.)
  vec2 hs=sun.xz*inversesqrt(max(1e-6,dot(sun.xz,sun.xz)));
  vec4 fs=texture2D(fields,mat2(.47,-.88,.88,.47)*(q+hs*.16+.6*(f1.rg-.5))*.83+.41);
  if(lungi>0.)fs.r=mix(fs.r,.5+.75*(vn3(g2+mat2(.47,-.88,.88,.47)*hs*.46).r-.5),lungi);
  float up=(f2.r-fs.r)*mix(1.1,3.6,smoothstep(.07,.4,hc)),low=1.-smoothstep(.06,.42,sun.y);
  vec3 nz=normalize(n+vec3(z.b-.5,0.,z.a-.5)*2.2);
  float relief=mix(1.,(sat(dot(nz,sun))+.22)/(nl+.22),.62)*(1.+up*(.55+.45*low));
  // (Between the tufts it is dark in the shade as well: without that a lawn under trees or behind
  // a house was a smooth sheet.)
  float hollow=mix(.6,1.34,smoothstep(.12,.85,z.r))*(1.+.4*up);
  hollow*=grain;relief=max(.25,relief)*hollow;
  // At one's feet: matted dead blades and the bottom leaves, in the shade of the rest.
  vec3 thatch=mix(straw*vec3(.8,.74,.66),grn*1.05,sat(.78-.5*dry+1.1*(z.g-.5)));
  vec3 bed=thatch*mix(.5,1.15,z.r)*mix(.8,1.2,f3.g);
  vec3 amb=ambientLight(n,P);
  vec3 floorC=bed*(amb*mix(.85,.36,stand)+keyLight*sh*(nl*.9+.12)*mix(.9,.34,max(stand,.62*smoothstep(.3,.9,A.r)))*mix(.55,1.,smoothstep(.02,.0,E.r)))*mix(1.,relief,.7);
  // Farther out: the stand itself.
  float line=1.-.62*smoothstep(.0,.6,E.r*1.6/max(hc,.05));
  // Bowed by a gust the field shows its paler, shining flanks.
  float wave=(g-.42)*min(1.,windGust.z*.4)*(.7+.5*windGust.w)*smoothstep(.08,.3,hc);
  if(dawn>0.){vec3 gv=groveAt(P);dewOn=dawn*(1.-rainCloud)*(1.-sat(2.*snowCover))*(1.-.8*sat(gv.x+gv.y))*(.45+1.1*f3.g);}
  vec3 fld=fieldLight(rho*(1.+1.05*wave),dry,V,sh*mix(1.,line,.75)*relief,amb*mix(.9,.75,stand)*mix(1.,hollow,.85)*(1.+.5*rainCloud),g)*mix(.86,.8,stand);
  // As long as blades stand over it one sees it between them, down in the dark; where they get too
  // small to draw (prato blades: hc/px) it takes their light over, as it does for all those a thinner
  // stand leaves out.
  fld*=mix(1.,mix(.94,.68,smoothstep(.45,1.,full)),smoothstep(.7,1.8,hc/(erbaView.x*dist))*sat(A.r*1.3));
  vec3 col=mix(floorC,fld,away);
  // The last tufts before bare ground are dark at the foot; a cut edge would look like paint.
  col*=mix(mix(.5,1.,away),1.,smoothstep(.45,.95,hold));
  col=mix(col,leaf*(1.-.35*damp)*(amb*mix(1.,hollow,.85)+keyLight*sh*relief*(nl*.9+.1)),fleck*away*mix(.3,.58,smoothstep(.3,.6,.5*f1.a+.5*f2.g))*mix(.7,1.1,z.r));
  // Trodden bare beside a mailbox, at the mouth of a drive: packed soil with a few stones in it.
  if(close&&E.a>.02){
    float bare=smoothstep(.3,.62,E.a+.5*(f2.g-.5)+.35*(z.r-.5));
    vec3 soil=mix(vec3(.15,.112,.074)*(.55+.7*f3.r+.35*z.g),vec3(.27,.25,.22)*(.6+.8*f3.b),smoothstep(.8,.9,f3.g))*mix(1.,.5,damp);
    col=mix(col,soil*(amb*.9+keyLight*sh*(nl*.92+.08)),bare);
  }
  gl_FragColor=vec4(aerial(col,P),1.);
}`

// Blade slices: only gl_VertexID matters; the index strip repeats per blade.
function sliceGeometry(shape){
  const [rows,tip]=SHAPES[shape],n=rows.length,vpb=n*2-tip,idx=[]
  for(let b=0;b<SLICE;b++){
    const o=b*vpb
    for(let r=0;r<n-1;r++){
      const a=o+r*2
      if(tip&&r===n-2)idx.push(a,a+1,a+2)
      else idx.push(a,a+1,a+2,a+1,a+3,a+2)
    }
  }
  const g=new T.InstancedBufferGeometry()
  g.setIndex(idx)
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
  return g
}

class Survey{
  constructor(size,span,fine){
    this.size=size;this.span=span;this.fine=fine
    const rt=(o)=>new T.WebGLRenderTarget(size,size,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false,...o})
    this.cap=rt({type:T.FloatType,depthBuffer:true,minFilter:floatFilter,magFilter:floatFilter}) // (an M1 or M2 cannot filter these: every look would give 0)
    this.mask=rt({minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
    const mip=fine?{}:{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true}
    this.bake=rt({count:4,...mip})
    this.lit=rt(mip)
    // Leaf carpets and what stops a drifting leaf (caduta.js).
    this.leaf=new T.WebGLRenderTarget(fine?256:512,fine?256:512,{depthBuffer:false,generateMipmaps:false})
    this.edge=new T.WebGLRenderTarget(fine?512:1,fine?512:1,{depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
    if(!fine)for(const t of [...this.bake.textures,this.lit.texture])t.anisotropy=lite?2:8
    this.cap.texture.name='Prato survey';this.mask.texture.name='Prato mask'
    this.camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,1,8000)
    this.camera.up.set(0,0,-1)
    this.frame=new T.Vector4(1e9,1e9,1/span,size)
    this.center=new T.Vector3(1e9,0,1e9)
  }
}

export class Prato{
  constructor(u,nature,understory,water,buildings){
    this.u=u;this.nature=nature;this.understory=understory;this.water=water;this.buildings=buildings
    this.root=new T.Group();this.root.name='Prato • grass'
    u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
    const side=lite?512:1024
    this.near=new Survey(side,128,1);this.far=new Survey(side,768,0);this.caduta=new Caduta(nature)
    const N=this.near,F=this.far
    // Wooded share of the road by distance, for the survey; village; what stands
    // on the left and on the right: 0 nothing, 128 a guide rail, 255 a wall.
    const W=4096,wood=new Uint8Array(4*W),fence=(d,s)=>muro(d,s)?255:railKind(d,s)?128:0
    for(let i=0;i<W;i++){const d=(i+.5)/W*LENGTH;wood.set([255*blendAll(d,forests,76),255*blend(d,towns,24),fence(d,-1),fence(d,1)],4*i)}
    this.woods=new T.DataTexture(wood,W,1,T.RGBAFormat);this.woods.minFilter=this.woods.magFilter=T.LinearFilter;this.woods.needsUpdate=true
    this.own={
      windPath:{value:new T.Vector2()},erbaView:{value:new T.Vector4(.0004,RHO,8,.0003)},erbaWake:{value:new T.Vector4()},
      rain:u.rain,damp:u.damp
    }
    // Wheel tracks (orme.js); a wreck or anything else heavy may press too: erba.orme.press(ax,az,bx,bz,half,force).
    this.orme=new Orme();Object.assign(this.own,this.orme.uniforms)
    const maps=s=>({capM:{value:s.cap.texture},mapA:{value:s.bake.textures[0]},mapB:{value:s.bake.textures[1]},mapC:{value:s.bake.textures[2]},mapD:{value:s.bake.textures[3]},mapE:{value:s.lit.texture},leafM:{value:s.leaf.texture},frame:{value:s.frame}})
    // Survey scene: proxies of the verge, road, building and water meshes.
    this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false
    const cap=road=>new T.ShaderMaterial({uniforms:{road:{value:road},woods:{value:this.woods},len:{value:LENGTH},odometer:u.odometer,terrainReach:u.terrainReach},vertexShader:captureVertex,fragmentShader:captureFragment,side:T.DoubleSide,blending:T.NoBlending})
    this.hillMat=cap(0);this.roadMat=cap(1)
    this.roadMat.polygonOffset=true;this.roadMat.polygonOffsetFactor=-1;this.roadMat.polygonOffsetUnits=-4
    this.ground={value:N.cap.texture};this.cell={value:.125}
    // Four independent channels, so ONE,ONE: plain additive blending multiplies
    // the colour by alpha, and alpha is 0 for all that is not a tall house.
    const mask=(tint,slack=.06)=>new T.ShaderMaterial({uniforms:{tint:{value:new T.Vector4(...tint)},slack:{value:slack},capM:this.ground,cell:this.cell},vertexShader:maskVertex,fragmentShader:maskFragment,side:T.DoubleSide,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true})
    this.houseMat=mask([1,0,0,1]);Object.assign(this.houseMat,{blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});this.waterMat=mask([0,1,0,0]);this.brookMat=mask([0,0,1,0]);this.paveMat=mask([0,0,1,0],.02)
    // Bridge decks with their parapets and the walls that lead up to them:
    // from above the deck hides the stream bed only where the road mesh
    // lies, and the bed may be captured a hand's breadth over the pavement.
    this.decks=[]
    for(const [a,b] of bridges){
      const p=[],k=[],w=PAVE+2.4
      for(let d=a-5,i=0;d<=b+5;d+=1,i++){
        for(const s of [-1,1]){const q=roadPoint(d,s*w);p.push(q.x,q.y+.5,q.z)}
        if(i)k.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i)
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(k);g.computeBoundingSphere()
      const m=new T.Mesh(g);m.matrixWorldAutoUpdate=false;this.decks.push(m)
    }
    this.proxies=new WeakMap();this.paved=new WeakMap()
    // Bakes.
    this.quad=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)))
    this.quad.frustumCulled=false
    this.quadScene=new T.Scene();this.quadScene.add(this.quad);this.quadScene.matrixWorldAutoUpdate=false
    for(const s of [N,F]){
      const flat={depthTest:false,depthWrite:false,blending:T.NoBlending,glslVersion:T.GLSL3,vertexShader:quadVertex}
      s.habitat=new T.ShaderMaterial({...flat,fragmentShader:bakeFragment,uniforms:{...u,capM:{value:s.cap.texture},maskM:{value:s.mask.texture},maskFar:{value:F.mask.texture},leafM:{value:s.leaf.texture},edgeM:{value:s.edge.texture},frame:{value:s.frame},frameFar:{value:F.frame},fine:{value:s.fine}}})
      s.light=new T.ShaderMaterial({...flat,fragmentShader:lightFragment,uniforms:{...u,capM:{value:s.cap.texture},mapA:{value:s.bake.textures[0]},mapD:{value:s.bake.textures[3]},maskM:{value:s.mask.texture},frame:{value:s.frame},fine:{value:s.fine}}})
    }
    // Blades.
    this.draws=(lite?[]:SHAPES).map((_,k)=>{
      const s=k<3?N:F,g=sliceGeometry(k),cap=CAP[k]
      const tile=new T.InstancedBufferAttribute(new Float32Array(cap*4),4),ring=new T.InstancedBufferAttribute(new Float32Array(cap*4),4)
      tile.setUsage(T.DynamicDrawUsage);ring.setUsage(T.DynamicDrawUsage)
      g.setAttribute('tile',tile);g.setAttribute('ring',ring);g.instanceCount=0
      const mat=new T.ShaderMaterial({uniforms:{...u,...this.own,...maps(s)},vertexShader:bladeVertex(k),fragmentShader:common+fieldGLSL+bladeFragment,defines:k?{}:{NEAR:1},side:T.DoubleSide})
      mat.name='Prato blades '+k
      const m=new T.Mesh(g,mat)
      m.name='Prato • blades '+k;m.frustumCulled=false;m.layers.set(7);m.renderOrder=3+k*.1
      m.matrixAutoUpdate=false
      this.root.add(m)
      return {m,tile,ring,cap,n:0}
    })
    // The light game: cards of two triangles in their place (ciuffi.js), and no sward.
    this.ciuffi=!lite?null:prati?new Fili(u,{...maps(N),erbaView:this.own.erbaView},fieldGLSL):new Ciuffi(u,maps(N));if(this.ciuffi)this.root.add(this.ciuffi.mesh)
    // (a strong Mac: real blades within some twenty metres, lame.js)
    this.lame=prati?new Lame(u,{...maps(N),...this.own},fieldGLSL+wakeGLSL):null;if(this.lame)this.root.add(this.lame.root)
    // Sward: the verge meshes once more, in front of the bare ground.
    this.sward=new T.ShaderMaterial({uniforms:{...u,...this.own,nearA:{value:N.bake.textures[0]},nearB:{value:N.bake.textures[1]},nearE:{value:N.lit.texture},farA:{value:F.bake.textures[0]},farB:{value:F.bake.textures[1]},farE:{value:F.lit.texture},farL:{value:F.leaf.texture},frame:{value:N.frame},frameFar:{value:F.frame},piota:{value:piota().texture}},
      vertexShader:swardVertex,fragmentShader:swardFragment,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3})
    this.sward.name='Prato sward'
    this.sheets=new T.Group();this.sheets.name='Prato • sward';this.root.add(this.sheets)
    this.sheetOf=new Map()
    // The fern beds and shrubs of flora.js keep off what is cut here.
    mown.map.value=N.bake.textures[3];mown.frame.value=N.frame;mown.fall.value=N.bake.textures[0];mown.leaf.value=N.leaf.texture;mown.hard.value=N.mask.texture;mown.herb.value=N.bake.textures[1];mown.far.value=F.bake.textures[1];mown.wide.value=F.frame
    // Goldenrod, aster, milkweed above the uncut grass.
    this.steli=new Steli(u,maps(N),this.own,(prati?'#define VENTO_PRATO 1\n':'')+windGLSL+pcgGLSL+wakeGLSL)
    this.root.add(this.steli.root)
    // Shrubs, ferns, fallen leaves.
    this.tappeto=new Tappeto(u,{...maps(N),maskM:{value:N.mask.texture}},{...maps(F),maskM:{value:F.mask.texture}},this.own,windGLSL,nature,understory)
    this.root.add(this.tappeto.root)
    // What may grow on the patches of every ring (stima.js).
    this.patches=new Map((lite?[]:RINGS).map(([size])=>[size,new Quadro(size)]))
    this.frustum=new T.Frustum();this.box=new T.Box3();this.mat4=new T.Matrix4()
    this.frameNo=0;this.lastClock=0;this.seen={}
    this.retire()
  }
  // The grass this replaces: scatter tufts and the meadow verge (nature.js)
  // and the procedural sward / meadow / scanned grass flora (flora.js).
  retire(){
    const n=this.nature
    if(n?.sets)for(const i of [12,23]){
      const o=n.sets[i];if(o)o.layers.mask=0
      const s=n.groveView?.streams?.[i]
      if(s){s.mesh.layers.mask=0;if(s.pre)s.pre.layers.mask=0}
    }
    ;(this.understory?.root||this.understory)?.traverse?.(o=>{
      if(o.isMesh&&o.layers.mask&&/^Flora • (sward|meadow|grass_medium)/.test(o.name))o.layers.mask=0
    })
  }
  // Only chunks the main view draws are ground (renderer.js, visible()). The
  // widest rows of those left behind arch over the road where it doubles back.
  drawn(i){const o=i*CHUNK-this.at;return o<this.ahead&&o+CHUNK>-this.back}
  pass(r,target,mat){this.quad.material=mat;r.setRenderTarget(target);r.render(this.quadScene,this.far.camera)}
  survey(r,s,game,eye){
    s.center.copy(eye)
    const cam=s.camera,snap=s.span/s.size*8
    cam.position.set(Math.round(eye.x/snap)*snap,eye.y+3000,Math.round(eye.z/snap)*snap)
    cam.lookAt(cam.position.x,0,cam.position.z);cam.updateMatrixWorld()
    s.frame.set(cam.position.x,cam.position.z,1/s.span,s.size)
    const proxy=(src,mat,store=this.proxies)=>{
      let p=store.get(src)
      if(!p||p.material!==mat){p=new T.Mesh(src.geometry,mat);p.matrixAutoUpdate=false;p.matrixWorldAutoUpdate=false;store.set(src,p)}
      p.geometry=src.geometry;p.matrixWorld.copy(src.matrixWorld)
      return p
    }
    const ground=[],masks=[]
    for(const [i,g] of game.chunks)if(this.drawn(i))for(const o of g.children){
      if(o.name==='hill')ground.push(proxy(o,this.hillMat))
      else if(o.name==='road'){ground.push(proxy(o,this.roadMat));masks.push(proxy(o,this.paveMat,this.paved))}
    }
    for(const m of this.decks)masks.push(proxy(m,this.paveMat))
    // The road after the verge, so it wins where the two coincide.
    ground.sort((a,b)=>(a.material===this.roadMat)-(b.material===this.roadMat))
    for(const m of this.buildings?.userData?.meshes||[])if(m.name==='detail'&&vicina(m)||m.name.startsWith('Drives'))masks.push(proxy(m,this.houseMat))
    this.water?.traverse(o=>{if(o.isMesh&&!o.name.startsWith('Falls'))masks.push(proxy(o,o.name.startsWith('Brook')?this.brookMat:this.waterMat))})
    this.ground.value=s.cap.texture;this.cell.value=s.span/s.size
    r.setClearColor(0x000000,0)
    this.scene.children=ground
    r.setRenderTarget(s.cap);r.clear();r.render(this.scene,cam)
    this.scene.children=masks
    r.setRenderTarget(s.mask);r.clear();r.render(this.scene,cam)
    if(s.fine){
      const m=this.caduta.edgeMat;m.uniforms.capM.value=s.cap.texture
      this.scene.children=(this.buildings?.userData?.meshes||[]).filter(o=>(o.name==='near'||o.name==='Shrubs and hedges')&&vicina(o)).map(o=>proxy(o,m))
      r.setRenderTarget(s.edge);r.clear();r.render(this.scene,cam)
    }
    this.scene.children=[]
  }
  update(game,s,around){
    const u=this.u,cam=game.camera,r=game.r,eye=cam.position
    this.at=s.d;this.ahead=game.view.ahead;this.back=around?game.view.back:74
    // Its models arrive over the first seconds, one by one.
    if(this.frameNo++<1200||this.frameNo%60===0)this.retire()
    const [dens,range,D0,wide]=lite?TIERS.Low:TIERS[game.view?.label]||TIERS.High
    const V=this.own.erbaView.value
    const px=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,game.sceneHeight||1080)
    V.set(px,RHO*dens,D0,Math.max(.56*px,.0019*wide/D0))
    this.own.erbaWake.value.z=Math.abs(s?.vel||0)
    // The air moves on: gust fronts travel a little faster than the wind.
    const w=u.windGust.value,now=u.clock.value,dt=Math.min(.1,Math.max(0,now-this.lastClock));this.lastClock=now
    this.own.windPath.value.x+=w.x*dt*(2.5+1.2*w.z);this.own.windPath.value.y+=w.y*dt*(2.5+1.2*w.z)
    if(!lite)piota().draw(r)
    this.orme.update(r,u,game,s)
    this.renew(r,game,eye)
    if(this.ciuffi){this.lame?.update(cam,eye,r,this.near);this.ciuffi.update(cam,eye,this.lame?.conta)}
    else{this.sheetsFor(game);this.scatter(cam,eye,dens,range,D0)}
    this.steli.update(cam,prati?apparecchio.fine<1?.64:.85:range,this.near,this.lame?.conta) // (35 m of goldenrod, asters and straws with heads on a strong Mac, 26 on a phone, none in the plain light game)
    this.tappeto.update(game,s)
  }
  // Shrubs in the near sun map (renderer.js, shadow()).
  cast(r,c){this.tappeto.cast(r,c)}
  renew(r,game,eye){
    const N=this.near,F=this.far,u=this.u,sig=Math.floor((this.at+this.back)/CHUNK)+':'+this.back
    const moved=(c,limit)=>Math.hypot(eye.x-c.center.x,eye.z-c.center.z)>limit||Math.abs(eye.y-c.center.y)>400
    // One heavy refresh per frame (renderer.js, draw): a little early in a calm
    // frame, at the limit in a full one. New chunks are far ahead and light can wait.
    const full=game.busy
    const all=sig!==this.sig&&!full||moved(F,full?48:46),close=all||moved(N,(full?8:7.3)*(lite?2.2:1))
    // New shadow atlas or a new sun: only the light has changed.
    const e=u.shadeVP.value.elements,sun=u.sun.value
    const lit=e[12]*1e3+e[13]*7e3+e[0]*11+sun.x*31+sun.y*77+sun.z*13+(u.shadeFarPixel.value>0?game.lunga?game.lunga.epoch*3e3:u.shadeFarVP.value.elements[12]*3e3:0)
    // (maps that roll, rullo.js, never change what lies in them: once they are complete under the grass its light is final)
    // (Every third picture is often enough for that: new shade only comes in at the rim of a map, and each time takes two passes of a quarter of a million points.)
    const relit=(this.frameNo%3>0&&!game.force)?false:game.rullo?game.rullo.epoch!==this.sole||Math.abs(sun.x-this.sunX)>.01:lit!==this.lit&&(!lite||Math.abs(sun.x-this.sunX)>.01)
    if(!close&&(!relit||full&&!game.force))return
    game.busy=game.calm
    const back=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear
    const fresh=this.caduta.gather([...game.chunks.keys()].filter(i=>this.drawn(i)))
    if(all){this.sig=sig;this.survey(r,F,game,eye)}
    if(all||fresh)this.caduta.paint(r,F.leaf,F.frame,F.camera)
    if(all||fresh){this.pass(r,F.bake,F.habitat)}
    if(close){this.survey(r,N,game,eye);this.caduta.paint(r,N.leaf,N.frame,N.camera);this.pass(r,N.bake,N.habitat);N.epoch=(N.epoch||0)+1}
    // Before the first shadow map there is only the far one: lend it, or the
    // driver refuses both passes. The first real map lights the grass again.
    const lent=!u.shadeDepth.value&&!u.shadeLast.value&&u.shadeFar.value
    if(lent)u.shadeDepth.value=u.shadeLast.value=lent
    if(all||relit)this.pass(r,F.lit,F.light)
    this.pass(r,N.lit,N.light)
    if(lent)u.shadeDepth.value=u.shadeLast.value=null
    this.lit=lit;this.sunX=sun.x;this.sole=game.rullo?.epoch
    r.setRenderTarget(back);r.setClearColor(color,alpha);r.autoClear=auto
  }
  // One sheet per streamed verge mesh, sharing its geometry.
  sheetsFor(game){
    const f=this.far.frame,w=this.far.span*.5
    for(const m of this.sheetOf.values()){const {i,box:b}=m.userData;m.visible=this.drawn(i)&&b.min.x<f.x+w&&b.max.x>f.x-w&&b.min.z<f.y+w&&b.max.z>f.y-w}
    if(game.index===this.sheetSig&&this.sheetOf.size===game.chunks.size)return
    this.sheetSig=game.index
    const live=new Set()
    for(const [i,g] of game.chunks)for(const o of g.children)if(o.name==='hill'){
      live.add(o)
      let m=this.sheetOf.get(o)
      if(!m){
        m=new T.Mesh(o.geometry,this.sward);m.name='Prato • sward';m.layers.set(7);m.renderOrder=7
        m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;m.matrixWorld.copy(o.matrixWorld)
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
        m.userData.i=i;m.userData.box=o.geometry.boundingBox;m.visible=this.drawn(i)
        this.sheetOf.set(o,m);this.sheets.add(m)
      }
    }
    for(const [o,m] of this.sheetOf)if(!live.has(o)){m.removeFromParent();this.sheetOf.delete(o)}
  }
  scatter(cam,eye,dens,range,D0){
    // Patches outside the horizontal view cone go first, by one cross product;
    // looking steeply up or down the full frustum decides alone.
    const e=cam.matrixWorld.elements,S=this.seen
    // Its margins allow for .4 m and half a degree. The angle of view breathes with the speed, a hundredth of a degree in every picture: compared to the last digit it had this
    // list and those of ciuffi, fili, foglie, lame, macchia and radici made anew in every picture (Dec 23). Half a per cent is a tenth of the margin.
    if(Math.abs(S.fov-cam.fov)<.005*cam.fov&&S.range===range&&S.dens===dens&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)+Math.abs(eye.y-S.y)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[9]-S.b)+Math.abs(e[10]-S.c)<.009)return
    if(S.range!==range||S.dens!==dens){this.rings=D0<6?LEAN:D0<7?MID:RINGS;this.shares=shares(range,D0,this.rings)}
    S.fov=cam.fov;S.range=range;S.dens=dens;S.x=eye.x;S.y=eye.y;S.z=eye.z;S.a=e[8];S.b=e[9];S.c=e[10]
    const fl=Math.hypot(e[8],e[10]),fx=-e[8]/fl,fz=-e[10]/fl,steep=Math.abs(e[9])>.55
    const ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc
    this.frustum.setFromProjectionMatrix(this.mat4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const d of this.draws)d.n=0
    const px=this.own.erbaView.value.x
    this.rings.forEach(([size,,,shape,low=shape],k)=>{
      const patch=this.patches.get(size),share=this.shares[k],h=size*.5
      const [f0,f1,o0,o1]=reach(k,range,this.rings)
      const R=o1+size*.71,I=k?f0-size*.71:-1
      const x0=Math.floor((eye.x-R)/size),x1=Math.floor((eye.x+R)/size),z0=Math.floor((eye.z-R)/size),z1=Math.floor((eye.z+R)/size)
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const cx=(i+.5)*size-eye.x,cz=(j+.5)*size-eye.z,d=Math.sqrt(cx*cx+cz*cz)
        if(d>R||d<I||!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>size*.71+.8)continue
        if(steep){
          const v=14+.55*d
          this.box.min.set(i*size-.4,eye.y-v-6,j*size-.4);this.box.max.set((i+1)*size+.4,eye.y+v,(j+1)*size+.4)
          if(!this.frustum.intersectsBox(this.box))continue
        }
        const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),near=Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4),w=share[near/PASSO|0]
        if(!w)continue
        const grown=patch.at(i,j),most=grown&255
        // Nothing there, or shorter than the eye resolves (see the shader).
        if(!most||(grown>>8)*.00625<.7*px*near)continue
        const slices=Math.ceil(RHO*dens*most/255*w*size*size/SLICE),D=this.draws[(grown>>8)*.00625<SHORT?low:shape]
        for(let q=0;q<slices&&D.n<D.cap;q++){
          const o=D.n++*4,t=D.tile.array,g=D.ring.array
          t[o]=i*size;t[o+1]=j*size;t[o+2]=size;t[o+3]=q+most*.003882 // (slice, and the densest spot of the patch as its fraction)
          g[o]=f0;g[o+1]=f1;g[o+2]=o0;g[o+3]=o1
        }
      }
    })
    for(const d of this.draws){
      d.m.geometry.instanceCount=d.n;d.m.visible=d.n>0
      if(!d.n)continue
      for(const a of [d.tile,d.ring]){a.clearUpdateRanges();a.addUpdateRange(0,d.n*4);a.needsUpdate=true}
    }
  }
}
export function loadPrato(u,nature,understory,water,buildings){
  if(!real)return null
  return new Prato(u,nature,understory,water,buildings)
}

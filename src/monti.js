// Monti • the real mountains beyond the survey grids, and the lakes between
// them. From the Whiteface road the eye goes out to Lake Placid, the McKenzie
// range and Mount Marcy; the grids of real-far.js end at 10 km. The heights
// come from public/real/<id>.monti.bin (tools/real-monti.mjs: joined 10 m
// survey tiles, only what the road can see) as three nested rings, drawn far
// to near in twelve sectors so that only the ones in view cost anything.
// All of it lies under the same air as the rest of the land (light.js airReal).
//
// For every far material: farSun(p), farLight(p) and farGround(p, normal, lit).
import * as T from 'three'
import {real} from './route.js'
import {binary} from './asset.js'
import {common,skyFunctions} from './light.js'
import {boscoGLSL,versanteUniforms} from './versante.js'
import {valleGLSL,valleUniforms,chiamaValle,loadValle} from './valle.js'
import {lite} from './leggero.js'
import {schiarisci,Fascio,sottile} from './fascio.js'
import {distante} from './vicinanza.js'
import {fette} from './primo.js'
import {sgombera} from './sgombero.js'

const roads=new Set(['whiteface'])
const {min,max,floor,hypot,atan2,PI}=Math

// The sun over the ridges at a far point: one lookup, 1 without the data.
export const farSunGLSL=/*glsl*/`
uniform sampler2D montiShade;
uniform vec4 montiRect; // world origin and 1/size of the shade map
float farSun(vec3 p){
  if(montiRect.w<=0.)return 1.;
  vec2 t=(p.xz-montiRect.xy)*montiRect.zw,e=min(t,1.-t);
  float k=smoothstep(0.,.03,min(e.x,e.y));
  return k<=0.?1.:mix(1.,dot(textureLod(montiShade,t,0.).rgb,sunPick),k);
}
// The same with the shadows of the clouds that sail over the far slopes.
float farLight(vec3 p){return min(farSun(p),cloudShade(p));}
`
// Ground kilometres away, lit, before the air (needs `fields` and common). At
// that range no tree shows, only stands: russet and gold hardwoods, spruce and
// fir on the heights, on north faces and in cold hollows, a few open fields in
// the valleys, slides and bare summits. The noise is read at three turned,
// unrelated scales, or its tile shows as a woven net. A wood is dark: crowns
// shade each other, most of all where one looks toward the sun.
//
// On the real roads the map says what grows there (valle.js), the noise only frays its cells of 30 m and goes on where the map ends; the wood itself
// is bosco() (versante.js), and what lies open is drawn here: fields, bogs, slides and summits, villages, the strips the roads cut.
const wind=real?[-.95*Math.cos(real.rot)-.3*Math.sin(real.rot),.95*Math.sin(real.rot)-.3*Math.cos(real.rot)]:[1,0] // from west-north-west, in the axes of the game
export const ghiaccioGLSL=/*glsl*/`
// A lake under ice and snow: drifts as the wind drew them out, dark swept ice between them, a trail or two across. lit: the sun past ridges and clouds.
vec3 ghiaccio(vec3 p,float lit,float wide){
  vec2 w=vec2(${wind.map(x=>x.toFixed(4)).join(',')}),q=vec2(dot(p.xz,w),dot(p.xz,vec2(-w.y,w.x)));
  float l=log2(max(1.,wide));
  vec4 a=textureLod(fields,q*vec2(.00043,.0017)+.31,l-1.7),b=textureLod(fields,q*vec2(.0021,.0098)+vec2(.7,.13),l+.2),c=textureLod(fields,q*vec2(.011,.063)+vec2(.2,.57),l+2.7);
  float spazzato=smoothstep(.5,.66,a.r+.42*(b.g-.5)+.2*(c.r-.5)),duna=.5*(b.r-.5)+.4*(c.b-.5);
  // (its shore holds the snow)
  vec3 v=normalize(p-cameraPosition);
  vec3 neve=vec3(.74,.775,.83)*(1.+.22*duna),nudo=vec3(.2,.25,.29)*(1.+.5*duna);
  vec3 col=mix(neve,nudo,.74*spazzato);
  // trails of sleds: two metres wide, so fainter the farther off
  float via=0.;
  for(int i=0;i<3;i++){
    float f=float(i),s=q.x*(.6+.5*f)+q.y*(.9-.8*f),x=q.y*(.6+.5*f)-q.x*(.9-.8*f);
    float d=abs(mod(x+90.*sin(s*.0023+f*2.)+31.*sin(s*.0091+f),1900.)-950.);
    via=max(via,(1.-smoothstep(1.2,2.4+wide,d))*min(1.,2.6/max(wide,1.)));
  }
  col*=1.-.3*via;
  float F=.02+.98*pow(1.-sat(-v.y),5.);
  vec3 luce=bounce*.97+keyLight*(max(0.,sun.y)*.92+.05*duna)*lit;
  return mix(col*luce,fogTint(vec3(v.x,max(.02,-v.y),v.z)),spazzato*.55*F);
}
`
export const farGroundGLSL=(real?boscoGLSL+valleGLSL+ghiaccioGLSL:'')+/*glsl*/`
// What the caller knows of a point: metres it lies in a hollow, share of conifers (below 0:
// not mapped), and how much of the open fields and slabs drawn here by chance it wants.
float gCavo=0.,gPini=-1.,gCampi=1.;
`+(real?/*glsl*/`
vec3 farGround(vec3 p,vec3 n,float lit){
  vec2 r=p.xz-cameraPosition.xz;
  float E=p.y+dot(r,r)*7.85e-8+${(real?.datum??0).toFixed(1)},steep=1.-n.y,l=log2(max(gWide,.25));
  vec4 a=textureLod(fields,p.xz*.000107+vec2(.13,.71),0.),
    b=textureLod(fields,mat2(.857,.515,-.515,.857)*p.xz*.00041,0.),
    c=textureLod(fields,mat2(.292,.956,-.956,.292)*p.xz*.0013+.37,0.),
    d=textureLod(fields,mat2(.764,-.645,.645,.764)*p.xz*.0083+vec2(.71,.43),l+1.),
    e=textureLod(fields,mat2(.41,.912,-.912,.41)*p.xz*.034+vec2(.17,.53),l+3.);
  // by chance: a few clearings among the mountains, more of them in the plain that begins below 300 m
  float piana=1.-smoothstep(190.,360.,E),field=smoothstep(.02,.08,.5*(b.g-.5)+.6*(c.b-.5)+.2*(a.r-.5)-mix(.3,.03,piana))*(1.-smoothstep(.02,.07,steep)),share=gPini<0.?mix(.3,.85,smoothstep(800.,1100.,E)):gPini,town=0.,wet=0.;
  float rock=sat(smoothstep(1300.,1430.,E+130.*(b.g-.5))+.7*smoothstep(.17,.3,steep+.12*(c.r-.5))*smoothstep(700.,1000.,E));
  // by the map: a wood or none; what lies open is a field where it is level, a slide or a slab where it is steep or high
  float nudo=smoothstep(.4,.6,1.-gValle.y+.42*(d.r-.5)+.3*(e.g-.5)),roccia=max(nudo*max(smoothstep(.12,.24,steep),smoothstep(1050.,1220.,E)),smoothstep(.34,.46,steep+.12*(c.r-.5)));
  share=mix(share,gValle.x,gNoto);field=mix(field,nudo*(1.-roccia),gNoto)*gCampi;rock=mix(rock,roccia,gNoto)*gCampi;
  town=gNoto*gValle.w*gCampi;wet=gNoto*gCampi*smoothstep(.5-max(.06,.012*gWide),.5+max(.06,.012*gWide),gValle.z);
  // hay, stubble and pasture, parcel by parcel
  float zolla=vh(floor((p.xz+40.*(d.rg-.5))/vec2(170.,130.)));
  vec3 col=mix(mix(vec3(.17,.145,.066),vec3(.105,.122,.042),smoothstep(.25,.6,zolla)),vec3(.12,.088,.05),step(.86,zolla))*(.8+.4*e.r);
  col=mix(col,vec3(.21,.205,.195)*(.72+.56*e.r),rock/max(.001,max(rock,field)));
  // roofs, walls and asphalt, too small to be seen one by one
  col=mix(col,mix(vec3(.105,.1,.095),vec3(.34,.33,.32),smoothstep(.52,.68,e.b)),smoothstep(.25,.8,town));
  if(snowCover>.01){
    vec3 bianco=vec3(.77,.795,.845)*(.93+.14*d.b);
    bianco=mix(bianco,vec3(.3,.305,.32),.62*rock*smoothstep(.12,.4,steep+.3*(e.r-.5)));
    col=mix(col,mix(bianco,vec3(.2,.19,.19),smoothstep(.2,.9,town)*smoothstep(.42,.62,e.b)),snowCover);
  }
  col*=1.-.3*rainCloud*(1.-snowCover);
  float nl=dot(n,sun),open=max(max(field,rock),wet);
  col*=bounce*(.55+.45*n.y)+keyLight*(.85*max(0.,nl)+.13*smoothstep(-.12,.25,nl))*lit;
  if(open<.99)col=mix(bosco(p,n,lit,gCavo,share),col,open);
  if(wet>.004){
    vec3 v=normalize(p-cameraPosition),q=vec3(.012,.02,.022)*(bounce+keyLight*.12)+(.04+.9*pow(1.-sat(.06-v.y),5.))*fogTint(vec3(v.x,max(.04,-v.y+.08),v.z));
    if(snowCover>.01)q=mix(q,ghiaccio(p,lit,gWide),snowCover);
    col=mix(col,q,wet);
  }
  return col;
}
`:/*glsl*/`
vec3 farGround(vec3 p,vec3 n,float lit){
  vec2 r=p.xz-cameraPosition.xz;
  float E=p.y+dot(r,r)*7.85e-8+${(real?.datum??0).toFixed(1)};
  vec4 a=texture2D(fields,p.xz*.000107+vec2(.13,.71)),
    b=texture2D(fields,mat2(.857,.515,-.515,.857)*p.xz*.00041),
    c=texture2D(fields,mat2(.292,.956,-.956,.292)*p.xz*.0013+.37);
  float north=dot(n.xz,vec2(${(-Math.sin(real?.rot??0)).toFixed(3)},${(-Math.cos(real?.rot??0)).toFixed(3)}));
  float pine=smoothstep(.3,.62,.32+.6*(a.g-.5)+.7*(b.b-.5)+.4*(c.r-.5)+.5*smoothstep(560.,980.,E)+.55*north);
  float age=sat(.5+1.1*(b.r-.5)+.8*(c.g-.5)),late=smoothstep(640.,900.,E+260.*(a.b-.5));
  vec3 col=mix(mix(vec3(.082,.058,.022),vec3(.108,.047,.019),age),vec3(.062,.05,.041),.75*late);
  col=mix(col,vec3(.02,.031,.02),pine)*(.72+.56*c.b);
  float steep=1.-n.y,field=smoothstep(.66,.76,a.r+.3*(b.g-.5)+.2*(c.b-.5))*(1.-smoothstep(.02,.07,steep))*(1.-smoothstep(600.,760.,E));
  col=mix(col,vec3(.15,.13,.058),.7*field);
  float rock=sat(smoothstep(1300.,1430.,E+130.*(b.g-.5))+.7*smoothstep(.17,.3,steep+.12*(c.r-.5))*smoothstep(700.,1000.,E));
  col=mix(col,vec3(.21,.205,.195),.8*rock);
  if(snowCover>.01)col=mix(col,mix(mix(vec3(.33,.33,.37),vec3(.1,.125,.125),pine),vec3(.74,.76,.8),max(field,rock)),snowCover);
  col*=1.-.3*rainCloud*(1.-snowCover);
  float toSun=dot(r,sun.xz)*inversesqrt(max(1.,dot(r,r)*dot(sun.xz,sun.xz))),nl=dot(n,sun);
  float key=.85*max(0.,nl)+.13*smoothstep(-.12,.25,nl);
  key*=1.-.36*toSun*(1.-rock)*(1.-field);
  col*=bounce*(.55+.45*n.y)+keyLight*key*lit;
  return col;
}
`)
export function montiUniforms(u){
  versanteUniforms(u);valleUniforms(u)
  if(u.montiRect)return u
  const t=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=true
  u.montiShade={value:t};u.montiRect={value:new T.Vector4(0,0,0,0)}
  return u
}

const vertex=/*glsl*/`
varying vec3 P,N;
void main(){
  vec3 p=position;
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8; // the earth is round: 60 m lower at 28 km
  P=p;N=normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`
const fragment=common+/*glsl*/`varying vec3 P,N;
`+farSunGLSL+farGroundGLSL+/*glsl*/`
void main(){
  ${real?'misura(P);guarda(P);':''}
  // alpha .97: far ground, no screen-space veil on top of its own air
  gl_FragColor=vec4(aerial(farGround(P,normalize(N),farLight(P)),P),.97);
}
`
const waterVertex=/*glsl*/`
attribute vec3 shore;
varying vec3 P;
void main(){
  vec3 p=shore;
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  // The outline is exact to a few metres, the coarse ground round it is not:
  // the lake wins over ground just in front of it, a hill still hides it.
  vec4 q=projectionMatrix*viewMatrix*vec4(mix(p,cameraPosition,.03),1.);
  gl_Position.z=q.z/q.w*gl_Position.w;
}
`
const waterFragment=common+skyFunctions+farSunGLSL+ghiaccioGLSL+/*glsl*/`
uniform vec4 windGust;
varying vec3 P;
void main(){
  vec3 v=P-cameraPosition;
  float dist=length(v),epoch=clock/2048.;
  vec3 d=v/dist;
  if(snowCover>.5){gl_FragColor=vec4(aerial(ghiaccio(P,farLight(P),dist*max(length(dFdx(d)),length(dFdy(d)))),P),.97);return;}
  // Kilometres off no wave is resolved, only its slopes: rough lanes under the
  // breeze, stretched along the wind, and calm water in the lee.
  vec2 q=vec2(dot(P.xz,windGust.xy),dot(P.xz,vec2(-windGust.y,windGust.x)));
  float a=texture2D(fields,q*vec2(.00019,.00061)+vec2(3.,-5.)*epoch).g,b=texture2D(fields,q*vec2(.0009,.0037)+vec2(-7.,11.)*epoch).r;
  float breeze=smoothstep(.34,.68,a+.55*(b-.5));
  float mss=mix(.0035,.004+.0052*windGust.z,breeze),s=sqrt(mss);
  float o=max(cloudShape.w,rainCloud),lit=farLight(P);
  // The facets one sees lean toward the eye: they show the sky a bit higher.
  vec3 r=normalize(vec3(d.x,max(.01,-d.y)+.9*s,d.z));
  vec3 sky=mix(skyRadiance(r),fogTint(r)*.96,o*.85);
  vec4 k=nubiAt(r);
  sky=sky*mix(1.,k.a,1.-.6*breeze)+k.rgb*(1.-.6*breeze);
  float F=.02+.98*pow(1.-sat(-d.y+.6*s),5.);
  vec3 c=mix(waterTint*(bounce+keyLight*max(0.,sun.y)*lit),sky,F);
  // Sun glitter after Cox and Munk: the share of facets that mirror the disc.
  vec3 h=normalize(sun-d);
  float y2=h.y*h.y,f=.02+.98*pow(1.-dot(h,sun),5.);
  vec3 g=keyLight*lit*(1.-o)*f*exp(-dot(h.xz,h.xz)/(y2*mss))/(4.*mss*max(.05,-d.y)*y2*y2);
  c+=g*2.6/(2.6+max(g.r,max(g.g,g.b)));
  gl_FragColor=vec4(aerial(c,P),.97);
}
`
// The light game: the same three rings with a sixth of the triangles and in one draw (fascio.js), cut until no point lies farther off than a part of
// a pixel seen from the road. Slope and hollows come out of a picture with one point for each point of the grids.
const magroVertex=/*glsl*/`
attribute vec3 giro;
uniform vec2 montiPunto; // one over the size of the picture
varying vec3 P;
varying vec2 vLie;
void main(){
  vec3 p=position;
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;vLie=(p.xz/giro.x+giro.yz)*montiPunto;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}
`
const magroFragment=common+/*glsl*/`varying vec3 P;
varying vec2 vLie;
uniform sampler2D montiLie;
`+farSunGLSL+farGroundGLSL+/*glsl*/`
void main(){
  misura(P);guarda(P);
  vec4 t=texture2D(montiLie,vLie);vec3 n=vec3(t.x*2.00787-1.00393,0.,t.y*2.00787-1.00393);n.y=sqrt(max(.0025,1.-dot(n,n)));
  gCavo=(t.z-.502)*32.;
  gl_FragColor=vec4(aerial(farGround(P,n,farLight(P)),P),.97);
}
`
const FETTE=24
function* magro(head,data,centre,u){
  const L=head.levels,GAP=8,PW=L.reduce((s,l)=>s+l.w+GAP,0)+3&~3,PH=max(...L.map(l=>l.h))+3&~3,pic=new Uint8Array(4*PW*PH),pos=[],giro=[],idx=[],pieces=[]
  for(let k=0;k<PW*PH;k++){pic[4*k]=pic[4*k+1]=pic[4*k+2]=128;pic[4*k+3]=255}
  let right=0
  const rings=[]
  for(const l of L){
    const {x0,z0,step,w,h,count}=l,bits=new Uint8Array(data,l.bits,(w*h+7)>>3),dh=new Int16Array(data,l.data,count),y=new Float32Array(w*h).fill(NaN),q=new Int16Array(1),near=new Float32Array(w*h)
    for(let k=0,n=0;k<w*h;k++)if(bits[k>>3]>>(k&7)&1){q[0]+=dh[n++];y[k]=q[0]/10}
    yield
    // slope over the neighbours that are there, and how deep the point lies among those 100 m around
    const far=max(1,Math.round(100/step)),at=(i,j)=>i<0||j<0||i>=w||j>=h?NaN:y[j*w+i],deep=1.6/far
    for(let j=0;j<h;j++){if(!(j&31))yield;for(let i=0;i<w;i++){
      const k=j*w+i,c=y[k];if(c!==c)continue
      let a=at(i-1,j),b=at(i+1,j),e=at(i,j-1),f=at(i,j+1)
      const gx=a===a?b===b?(b-a)/2:c-a:b===b?b-c:0,gz=e===e?f===f?(f-e)/2:c-e:f===f?f-c:0,m=127/hypot(gx/step,1,gz/step),o=4*(j*PW+i+right)
      a=at(i-far,j);b=at(i+far,j);e=at(i,j-far);f=at(i,j+far);const v=(a+b+e+f)/4-c
      pic[o]=Math.round(128-gx/step*m);pic[o+1]=Math.round(128-gz/step*m);pic[o+2]=v===v?Math.round(min(255,max(0,128+v*deep*8))):128
    }}
    for(let j=0;j<h;j+=8)for(let i=0;i<w;i+=8){const d=max(2000,distante(x0+(i+3.5)*step,z0+(j+3.5)*step)-6*step);for(let b=j;b<min(h,j+8);b++)near.fill(d,b*w+i,b*w+min(w,i+8))}
    yield
    const blocks=yield* schiarisci({w,h,z:y,cell:step,near,flip:true,rim:.1}),reach=hypot(w,h)*step*.5,list=Array.from({length:FETTE},()=>[]),own=new Int32Array(w*h).fill(-1)
    for(const {levels:[{idx:l}]} of blocks)for(let k=0;k<l.length;k+=3){
      const a=l[k],b=l[k+1],c=l[k+2];if(max(a,b,c)>=w*h)continue // (no skirts: all of one level)
      const x=x0+(a%w+b%w+c%w)/3*step-centre.x,z=z0+(floor(a/w)+floor(b/w)+floor(c/w))/3*step-centre.z
      list[min(FETTE-1,floor((atan2(z,x)/PI*.5+.5)*FETTE))].push([hypot(x,z),a,b,c])
    }
    const vert=k=>{let v=own[k];if(v<0){v=own[k]=pos.length/3;pos.push(x0+k%w*step,y[k],z0+floor(k/w)*step);giro.push(step,.5-x0/step+right,.5-z0/step)}return v}
    rings.push({list,vert,step});right+=w+GAP
  }
  // The farthest ring first, in every slice the farthest triangles first: past 20 km the depth resolves some 300 m, there the painter decides.
  for(const {list,vert,step} of rings.reverse())for(const l of list){
    if(!l.length)continue
    yield
    l.sort((a,b)=>b[0]-a[0]);const start=idx.length,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],spots=new Map(),S=step<100?2000:5000
    for(const [,...t] of l)for(const k of t){const v=vert(k);idx.push(v);const x=pos[3*v],h=pos[3*v+1],z=pos[3*v+2];lo[0]=min(lo[0],x);hi[0]=max(hi[0],x);lo[1]=min(lo[1],h);hi[1]=max(hi[1],h);lo[2]=min(lo[2],z);hi[2]=max(hi[2],z)
      const i=floor(x/S),j=floor(z/S),q=spots.get(i*4096+j);if(q)q[3]=max(q[3],h+4);else spots.set(i*4096+j,[(i+.5)*S,(j+.5)*S,S*.75+step*8,h+4])}
    const sag=step<100?60:step<500?400:1500
    pieces.push({x:.5*(lo[0]+hi[0]),y:.5*(lo[1]+hi[1])-sag/2,z:.5*(lo[2]+hi[2]),r:.5*hypot(hi[0]-lo[0],hi[1]-lo[1]+sag,hi[2]-lo[2]),levels:[{e:0,start,count:idx.length-start}],spots:step<500?[...spots.values()]:null})
  }
  yield
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('giro',new T.Float32BufferAttribute(giro,3));g.setIndex(new T.BufferAttribute(pos.length/3<65536?new Uint16Array(idx):new Uint32Array(idx),1))
  const tex=new T.DataTexture(pic,PW,PH,T.RGBAFormat,T.UnsignedByteType);tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.name='Monti • slope and hollows';tex.needsUpdate=true;sgombera(tex)
  u.montiLie={value:tex};u.montiPunto={value:new T.Vector2(1/PW,1/PH)}
  const m=new Fascio(g,new T.ShaderMaterial({name:'Monti • land',vertexShader:magroVertex,fragmentShader:magroFragment,uniforms:u}),pieces)
  m.name='Monti • 50 m';m.layers.set(7);m.renderOrder=9.6;m.fixed=true;m.userData.note=`${pieces.length} pieces, ${pos.length/3} corners, ${(idx.length/3e3).toFixed(0)} k triangles`
  return m
}
// One ring: vertices the road can see, triangles sorted far to near (at 20 km
// the depth buffer resolves 300 m, there the painter decides) in sectors.
const SECTORS=12
function ring(L,data,centre,mat,order,sag){
  const {x0,z0,step,w,h,count}=L,bits=new Uint8Array(data,L.bits,(w*h+7)>>3),dh=new Int16Array(data,L.data,count)
  const at=new Int32Array(w*h).fill(-1),pos=new Float32Array(3*count),q=new Int16Array(1)
  for(let k=0,n=0;k<w*h;k++)if(bits[k>>3]>>(k&7)&1){q[0]+=dh[n];at[k]=n;pos[3*n]=x0+(k%w)*step;pos[3*n+1]=q[0]/10;pos[3*n+2]=z0+floor(k/w)*step;n++}
  // counting sort of the cells by sector and distance
  const reach=hypot(w,h)*step*.5,BANDS=96,slot=new Uint16Array((w-1)*(h-1)).fill(65535),size=new Uint32Array(SECTORS*BANDS+1)
  for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
    const k=j*w+i;if(at[k]<0||at[k+1]<0||at[k+w]<0||at[k+w+1]<0)continue
    const x=x0+(i+.5)*step-centre.x,z=z0+(j+.5)*step-centre.z,s=min(SECTORS-1,floor((atan2(z,x)/PI*.5+.5)*SECTORS)),b=max(0,BANDS-1-floor(hypot(x,z)/reach*BANDS))
    size[(slot[j*(w-1)+i]=s*BANDS+b)+1]++
  }
  for(let i=1;i<size.length;i++)size[i]+=size[i-1]
  const next=size.slice(),index=new Uint32Array(6*size[size.length-1])
  for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
    const s=slot[j*(w-1)+i];if(s===65535)continue
    const k=j*w+i,a=at[k],b=at[k+1],c=at[k+w],d=at[k+w+1]
    // split along the diagonal that follows the ridge
    const o=6*next[s]++,cut=Math.abs(pos[3*a+1]-pos[3*d+1])<Math.abs(pos[3*b+1]-pos[3*c+1])
    if(cut){index[o]=a;index[o+1]=c;index[o+2]=d;index[o+3]=a;index[o+4]=d;index[o+5]=b}
    else{index[o]=a;index[o+1]=c;index[o+2]=b;index[o+3]=b;index[o+4]=c;index[o+5]=d}
  }
  const all=new T.BufferGeometry(),P=new T.BufferAttribute(pos,3)
  all.setAttribute('position',P);all.setIndex(new T.BufferAttribute(index,1));all.computeVertexNormals()
  const N=all.getAttribute('normal'),out=[]
  for(let s=0;s<SECTORS;s++){
    const from=6*size[s*BANDS],to=6*size[(s+1)*BANDS];if(to<=from)continue
    const g=new T.BufferGeometry(),box=new T.Box3(),p=new T.Vector3()
    g.setAttribute('position',P);g.setAttribute('normal',N);g.setIndex(new T.BufferAttribute(index.subarray(from,to),1))
    for(let k=from;k<to;k+=3)box.expandByPoint(p.fromArray(pos,3*index[k]))
    box.min.y-=sag;g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
    const m=new T.Mesh(g,mat);m.name=`Monti • ${step} m ${s}`;m.layers.set(7);m.renderOrder=order;out.push(m)
  }
  return out
}
function lakes(W,data,mat,datum){
  const v=new Int16Array(data,W.data,2*W.count),pos=new Float32Array(3*W.count)
  for(const {level,start,count} of W.ranges)for(let k=start;k<start+count;k++){pos[3*k]=v[2*k]*W.unit;pos[3*k+1]=level;pos[3*k+2]=v[2*k+1]*W.unit}
  const g=new T.BufferGeometry();g.setAttribute('shore',new T.BufferAttribute(pos,3));g.setDrawRange(0,W.count)
  const m=new T.Mesh(g,mat);m.name='Monti • lakes';m.layers.set(7);m.renderOrder=9.8;m.frustumCulled=false
  return m
}
// {root, ready}: the group fills when the file is there; ready never rejects,
// without the file the land ends in haze as before.
// Its file, unpacked: on its way while the houses are built (renderer.js), for reading and unpacking go on other threads.
let file=null
export function chiama(){
  chiamaValle()
  if(!real||!roads.has(real.id)||/[?&]monti=0/.test(location.search))return null
  if(!file){
    file=(async()=>{
      const got=await binary(`./real/${real.id}.monti.bin`);if(!got.ok)throw Error('HTTP '+got.status)
      return new Response((await got.blob()).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
    })()
    file.catch(()=>{}) // (loadMonti says so)
  }
  return file
}
// land: what the land hides (orizzonte.js), for the light game.
export function loadMonti(u,land=null){
  if(!real||typeof document==='undefined')return null
  montiUniforms(u)
  const root=new T.Group(),map=loadValle(u);root.name='Monti'
  if(!roads.has(real.id)||/[?&]monti=0/.test(location.search))return {root,ready:map}
  const ready=(async()=>{
    const raw=await chiama();file=null
    const n=new DataView(raw).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n))),data=raw.slice(4+n)
    const S=head.shade,rgb=new Uint8Array(data,S.data,S.w*S.h*3),px=new Uint8Array(S.w*S.h*4)
    for(let k=0;k<S.w*S.h;k++){px[4*k]=rgb[3*k];px[4*k+1]=rgb[3*k+1];px[4*k+2]=rgb[3*k+2];px[4*k+3]=255}
    const t=new T.DataTexture(px,S.w,S.h);t.minFilter=t.magFilter=T.LinearFilter;t.name='Monti • ridge shade';t.needsUpdate=true
    u.montiShade.value.dispose();u.montiShade.value=t
    u.montiRect.value.set(S.x0-.5*S.step,S.z0-.5*S.step,1/(S.w*S.step),1/(S.h*S.step))
    const water=new T.ShaderMaterial({name:'Monti • water',vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:u,side:T.DoubleSide})
    const [L]=head.levels,centre={x:L.x0+(L.w-1)*L.step*.5,z:L.z0+(L.h-1)*L.step*.5}
    if(lite&&sottile){const m=await fette(magro(head,data,centre,u));m.land=land;root.add(m)}
    else{
      const land=new T.ShaderMaterial({name:'Monti • land',vertexShader:vertex,fragmentShader:fragment,uniforms:u})
      head.levels.forEach((l,i)=>root.add(...ring(l,data,centre,land,9.6-.2*i,[60,400,1500][i])))
    }
    root.add(lakes(head.water,data,water,head.datum))
    root.traverse(o=>{o.matrixAutoUpdate=false})
  })().catch(e=>console.warn('Far mountains missing:',e.message??e))
  return {root,ready:Promise.all([ready,map])}
}

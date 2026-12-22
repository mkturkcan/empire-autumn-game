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
// Beyond the last single trees (lontano.js, 4 km) a wood is still made of
// crowns: rows that hide each other's feet, light at the top, dark below. One
// cell is a crown as the summit road sees it: 8.5 m across the line of sight
// and as long on the ground as it takes to look 8 m tall. The cells hang on a
// point of the road, not on the eye, or they would swim.
const crowns=real?.id==='whiteface'
const grain=crowns?/*glsl*/`
vec2 crownRnd(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// x light of the crown (mean 1), y and z two random numbers of it. Columns of
// crowns on rings that widen by a quarter; every column has its own phase, so
// that no row runs on like a course of tiles.
vec3 crownAt(float R,float A,float len,float seed){
  float ring=floor(log2(R)*3.),m=floor(6.2831853*exp2((ring+.5)/3.)/8.5);
  float x=(A*.15915494+.5)*m+.32*sin(R/len*1.9+A*m*.37),j=floor(x);
  float row=R/len+crownRnd(vec2(j+seed*17.,ring*3.7+seed)).x*7.,i=floor(row),y=row-i;
  vec2 h=crownRnd(vec2(i+seed,j+.5*ring));
  float u=(2.*(x-j)-1.)*(.85+.4*h.x)+.5*(h.y-.5),top=(.42+.58*sqrt(max(0.,1.-u*u)))*(.6+.4*h.y);
  return vec3(y<top?mix(.66,1.3,y/top)*(.8+.4*h.x):.56,h);
}
`:''
export const farGroundGLSL=grain+boscoGLSL+/*glsl*/`
// What the caller knows of a point: metres it lies in a hollow, share of conifers (below 0:
// not mapped), and how much of the open fields and slabs drawn here by chance it wants.
float gCavo=0.,gPini=-1.,gCampi=1.;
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
`+(crowns?/*glsl*/`
  {
    vec2 q=p.xz-vec2(13.,-4242.);
    // metres of ground under a pixel, across the line of sight and along it: a crown is as
    // long on the ground as it takes to look round, however flat the slope is seen
    float R=length(q);vec2 rad=q/max(R,1.),dx=dFdx(p.xz),dy=dFdy(p.xz);
    float wide=abs(dot(dx,vec2(-rad.y,rad.x))),deep=abs(dot(dy,rad));
    float k=1.00*(1.-smoothstep(.24,.52,wide/8.5))*(1.-snowCover*.5);
    if(k>.01){
      float A=atan(q.y,q.x),sees=clamp(wide/max(deep,1e-3),.02,1.),l=log2(8.0/sees),f=floor(l);
      vec3 g=crownAt(R,A,exp2(f),f),g2=crownAt(R,A,exp2(f+1.),f+1.);
      g=fract(l)>g.z?g:g2;
      vec3 one=g.y<pine?vec3(.019,.03,.02):1.20*mix(mix(vec3(.128,.044,.018),vec3(.15,.088,.022),smoothstep(.35,.65,fract(g.z*7.7))),vec3(.07,.058,.048),step(fract(g.z*3.3),.75*late+.12));
      col=mix(col,one*g.x*1.1*(.78+.44*c.b),k);
    }
  }
`:'')+/*glsl*/`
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
`+(real?`  float open=max(max(.7*field,.8*rock)*gCampi,snowCover);
  if(prova3.x>.5&&open<.99)col=mix(bosco(p,n,lit,gCavo,gPini<0.?mix(.3,.85,smoothstep(800.,1100.,E)):gPini),col,open);
`:'')+/*glsl*/`  return col;
}
`
export function montiUniforms(u){
  versanteUniforms(u)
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
  ${real?'misura(P);':''}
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
const waterFragment=common+skyFunctions+farSunGLSL+/*glsl*/`
uniform vec4 windGust;
varying vec3 P;
void main(){
  vec3 v=P-cameraPosition;
  float dist=length(v),epoch=clock/2048.;
  vec3 d=v/dist;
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
export function loadMonti(u){
  if(!real||typeof document==='undefined')return null
  montiUniforms(u)
  if(!roads.has(real.id)||/[?&]monti=0/.test(location.search))return null
  const root=new T.Group();root.name='Monti'
  const ready=(async()=>{
    const got=await binary(`./real/${real.id}.monti.bin`);if(!got.ok)throw Error('HTTP '+got.status)
    const raw=await new Response((await got.blob()).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
    const n=new DataView(raw).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n))),data=raw.slice(4+n)
    const S=head.shade,rgb=new Uint8Array(data,S.data,S.w*S.h*3),px=new Uint8Array(S.w*S.h*4)
    for(let k=0;k<S.w*S.h;k++){px[4*k]=rgb[3*k];px[4*k+1]=rgb[3*k+1];px[4*k+2]=rgb[3*k+2];px[4*k+3]=255}
    const t=new T.DataTexture(px,S.w,S.h);t.minFilter=t.magFilter=T.LinearFilter;t.name='Monti • ridge shade';t.needsUpdate=true
    u.montiShade.value.dispose();u.montiShade.value=t
    u.montiRect.value.set(S.x0-.5*S.step,S.z0-.5*S.step,1/(S.w*S.step),1/(S.h*S.step))
    const land=new T.ShaderMaterial({name:'Monti • land',vertexShader:vertex,fragmentShader:fragment,uniforms:u})
    const water=new T.ShaderMaterial({name:'Monti • water',vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:u,side:T.DoubleSide})
    const [L]=head.levels,centre={x:L.x0+(L.w-1)*L.step*.5,z:L.z0+(L.h-1)*L.step*.5}
    head.levels.forEach((l,i)=>root.add(...ring(l,data,centre,land,9.6-.2*i,[60,400,1500][i])))
    root.add(lakes(head.water,data,water,head.datum))
    root.traverse(o=>{o.matrixAutoUpdate=false})
  })().catch(e=>console.warn('Far mountains missing:',e.message??e))
  return {root,ready}
}

// Versante • the wood on a far hillside: which tree stands where, and what a
// slope of crowns looks like from 150 m to 40 km.
//
// A hillside of equal balls in all colours is a carpet of bobbles. Real ones are
// a patchwork: stands of pole wood with fine grain next to old crowns twice as
// wide, clumps and gaps, single giants above the rest. Neighbours share their
// colour, for they share their soil. Spruce, fir and hemlock take the hollows of
// the brooks, the north sides and the crests, birch a band below them where fire
// and slides have been. And the light goes by the hill, not by the tree: a slope
// that leans away from the sun is darker as a whole, and so is every hollow.
//
// Up to 1.4 km every crown is a card of its own (lontano.js). Beyond, a crown is
// 5 to 10 pixels wide and there are 20 000 to the square kilometre: as cards they
// had to be twice as big and stand three times as far apart, shells on a plate.
// There the ground wears the wood itself: a relief of tree tops, true in size and
// closed as it is, walked through along the line of sight (bosco), so that crowns
// hide the feet of those behind them and throw their shade on them. Only the trees
// on a skyline stay cards. Both ask popolo() what grows at a point of the world.
import {distanzaGLSL} from './distanza.js'
import * as T from 'three'
import {real} from './route.js'
import {mix as flora,mixGLSL} from './miscela.js'
import {rich} from './leggero.js'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

const f=x=>x.toFixed(3),sr=Math.sin(real?.rot??0),cr=Math.cos(real?.rot??0),bare=flora?.bare??[0,0]
// The tree tops, 128 m square and seamless, half a metre a texel. Layer 0 round
// crowns of 10 to 18 m, layer 1 spires of 5 to 9 m: height over the floor (1 is 16 m) and
// slope of the skin; layers 2 and 3 four numbers of each tree's own. (One number, folded
// four ways, was noise: at the rim of a crown the filter runs through all values between two
// trees.) Built here in some 90 ms.
const SIDE=256,TILE=128,HIGH=16
let map=null
export function mantoMap(){
  if(map)return map
  const n=SIDE,m=TILE/n,h=new Float32Array(n*n),id=new Uint32Array(n*n),px=new Uint8Array(16*n*n)
  let q=4711;const R=()=>(q=q*16807%2147483647)/2147483647
  for(let layer=0;layer<2;layer++){
    h.fill(.06);id.fill(0x80808080)
    const c=layer?25:15,step=TILE/c
    for(let j=0;j<c;j++)for(let i=0;i<c;i++){
      const x=(i+.5+(R()-.5)*.98)*step,z=(j+.5+(R()-.5)*.98)*step,age=R(),tree=(Math.floor(R()*256)|Math.floor(R()*256)<<8|Math.floor(R()*256)<<16|Math.floor(R()*256)<<24)>>>0,a=R()*6.283,b=R()*6.283
      const r=layer?2.7+1.8*age:5.3+3.6*age*age,top=layer?.46+.3*age+.24*R():.5+.24*age+.26*R(),k=Math.ceil(r*1.25/m),cx=Math.floor(x/m),cz=Math.floor(z/m)
      for(let v=-k;v<=k;v++)for(let u=-k;u<=k;u++){
        const dx=(cx+u+.5)*m-x,dz=(cz+v+.5)*m-z,w=Math.atan2(dz,dx),e=Math.hypot(dx,dz)/(r*(1+.13*Math.sin(3*w+a)+.09*Math.sin(5*w+b)))
        if(e>=1)continue
        // a crown is a heap of boughs, not a ball; a spire is ragged where its whorls end
        const y=layer?top*(1-.8*e)+.02*Math.sin(e*12+a):top-.52*(1-Math.sqrt(1-e*e))-.04*(1+Math.sin(dx*1.25+a)*Math.sin(dz*1.4+b))
        const p=((cz+v)&(n-1))*n+((cx+u)&(n-1))
        if(y>h[p]){h[p]=y;id[p]=tree}
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const p=j*n+i,gx=(h[j*n+((i+1)&(n-1))]-h[j*n+((i-1)&(n-1))])*HIGH/(2*m),gz=(h[((j+1)&(n-1))*n+i]-h[((j-1)&(n-1))*n+i])*HIGH/(2*m),l=Math.hypot(gx,1,gz),o=4*(layer*n*n+p)
      px[o]=Math.round(255*Math.min(1,h[p]));px[o+1]=0;for(let e=0;e<4;e++)px[o+8*n*n+e]=id[p]>>>8*e&255;px[o+2]=Math.round(127.5-127.5*gx/l);px[o+3]=Math.round(127.5-127.5*gz/l)
    }
  }
  frei(h,id);nur(px)
  map=new T.DataArrayTexture(px,n,n,4)
  map.format=T.RGBAFormat;map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.unpackAlignment=4;map.name='Versante • tree tops';map.needsUpdate=true
  return sgombera(map)
}
export function versanteUniforms(u){
  u.manto??={value:mantoMap()}
  u.prova3??={value:globalThis.prova3??=new T.Vector4(1,0,1,3)}
  return u
}

// What grows at a point. xz of the world, E metres above the sea, north: how far
// the slope looks north (rise per metre), cavo: metres it lies below the middle of
// the land within 40 m (a brook's hollow; negative on a crest), share: conifers by
// the land cover map.
export const versanteGLSL=/*glsl*/`
struct Bosco{vec2 cell;float pine,cold,band,gola,dorso,eta;vec4 na,nb;};
float vh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Woods grow in stands of 46 to 88 m that share species and stage.
vec2 particella(vec2 xz,vec4 na,vec4 nb){return floor((xz+110.*(na.rg-.5)+34.*(nb.gb-.5))/mix(46.,88.,step(.5,vh(floor(xz/180.)*.7+3.3))));}
Bosco popolo(vec2 xz,float E,float north,float cavo,float share){
  Bosco b;
  b.na=textureLod(fields,xz*.00213+vec2(.31,.17),0.);b.nb=textureLod(fields,xz*.0071+vec2(.71,.43),0.);
  // One picture of the noise is 470 m wide: from a summit its groves stood there 400 times, side by side. So two scales, turned against each other,
  // and a slow third that gathers the groves in one valley and leaves the next without.
  vec4 nc=textureLod(fields,mat2(.8,-.6,.6,.8)*xz*.00131+vec2(.53,.29),0.);float lento=textureLod(fields,mat2(.8,.6,-.6,.8)*xz*.00023+vec2(.11,.67),0.).r-.5;
  b.gola=smoothstep(.5,3.2,cavo);b.dorso=smoothstep(.5,3.2,-cavo);
  // north faces and heights are colder: hemlock and fir, bare birch
  b.cold=E+260.*clamp(north,-.6,.6)+90.*b.gola+60.*b.dorso;
  // Even a cell mapped evergreen holds a quarter of hardwoods, in groves along
  // the gullies: gold low down, bare grey birch on the heights.
  b.pine=.03+.88*smoothstep(.36,1.02,share+1.29*(mix(b.na.b,nc.a,.45)-.5)+.5*(b.nb.a-.5)+.3*smoothstep(640.,1080.,b.cold)+.2*b.gola+.12*b.dorso+.16*clamp(north*1.6,-.7,1.));
  // (hemlocks keep company: dark groves of 60 to 90 m, a tenth of the slope; fewer where the map says hardwoods)
  b.pine=max(b.pine,.86*smoothstep(.62,.665,mix(b.na.r,nc.r,.45)+.08*b.gola+.13*lento+.16*clamp(share-.3,-.25,.4)));
  if(E>1000.)b.pine=mix(b.pine,1.,smoothstep(1000.,1150.,E));
  b.band=smoothstep(560.,680.,b.cold)*smoothstep(.46,.56,b.nb.b); // birch, where fire and slides have been
  b.cell=particella(xz,b.na,b.nb);
  b.eta=mix(vh(b.cell*1.77+5.1),b.nb.r,.3);
  return b;
}
`
// The vertex side: seats that drift together by a few metres, and the hollow of the land under one.
export const seggioGLSL=/*glsl*/`
uniform vec4 prova3;
vec2 raduna(vec2 p){vec4 a=textureLod(fields,p*.0063+vec2(.37,.11),0.);return (a.rg-.5)*17.;}
float conca(vec2 xz,float y){
  ivec2 k=ivec2(round((xz-farGrid.xy)/farGrid.z)),m=textureSize(farHeight,0)-1;
  int s=max(1,int(40./farGrid.z+.5));
  #define FH(o) texelFetch(farHeight,clamp(k+o,ivec2(0),m),0).g
  float a=FH(ivec2(s,0)),b=FH(ivec2(-s,0)),c=FH(ivec2(0,s)),d=FH(ivec2(0,-s)),e=FH(ivec2(0,0));
  if(min(min(a,b),min(c,d))<-5000.)return 0.;
  return (a+b+c+d)*.25-e;
}
`
// The far wood as the ground wears it, lit, before the air. Needs fields, the light
// of common and clear derivatives of p. lit: the sun past ridges and clouds.
export const macchiaGLSL=real?/*glsl*/`
uniform highp sampler2DArray manto;
// Metres across the view in a pixel. (Asked once at the start: a derivative inside a branch makes
// Microsoft's compiler work off both sides of it, in every pixel.)
float gWide=1.;
vec3 gFaccia=vec3(0.,1.,0.); // (the triangle's own direction, of any length: how steep the land really is there)
void misura(vec3 p){gFaccia=cross(dFdx(p),dFdy(p))*1.e4;if(gFaccia.y<0.)gFaccia=-gFaccia;vec3 D=p-cameraPosition;float l=length(D);D/=l;gWide=max(length(dFdx(D)),length(dFdy(D)))*l;}
// The low wood beneath the trees, from 60 to 450 m: beech and maple whips in their last
// gold, hobblebush, young spruce. The relief of the tree tops once more, a quarter the
// size, and of it only what stands above a threshold: between the bushes lies the floor that
// the caller has drawn. (From 80 m on a scan of leaves is one even colour, and the ground
// under the trees was smooth clay.) sh: the sun that gets here, pine: conifers by the map.
// sassi: how much of it is boulders, 1 in the line of the water and on a bank of riprap.
// Colour times cover, and the cover; what covers without colour is shade at the foot.
vec4 macchia(vec3 p,vec3 n,float sh,float pine,float sassi){
  #ifdef LEGGERO
  return vec4(0.);
  #else
  vec3 D=p-cameraPosition;float dist=length(D);D/=dist;
  float wide=gWide;
  vec2 g=-n.xz/max(n.y,.25);
  vec4 na=textureLod(fields,p.xz*.0083+vec2(.71,.43),0.),nb=textureLod(fields,p.xz*.031+vec2(.17,.53),0.);
  vec3 q=fract(sin(vec3(12.9898,78.233,39.425)*(floor(11.*na.g+5.*nb.r)+4.3))*43758.5453);
  bool pietre=sassi>.42+.4*(nb.r-.2);
  float s=pietre?mix(.085,.135,q.y):mix(.16,.32,q.y),c0=cos(6.2831853*q.x),s0=sin(6.2831853*q.x),k=1./(${TILE}.*s),H=${(HIGH/2).toFixed(1)}*s;
  mat2 m=mat2(c0,s0,-s0,c0);
  float lod=max(0.,log2(wide/(${(TILE/SIDE).toFixed(2)}*s)));
  float fall=max(dot(D.xz,g)-D.y,.05),run=min(H/fall,15.),h0=min(1.,run*fall/H);
  vec2 end=m*p.xz*k+q.zx*7.3,way=m*D.xz*(run*k);
  // thickets and open floor in turns of 30 to 100 m
  float from=pietre?.4+.2*nb.b:mix(.45,.84,smoothstep(.36,.64,na.b+.45*(nb.g-.5)));
  float t=1.,t0=0.,t1=1.;vec4 c;bool in_=false;
  for(int j=1;j<=7;j++){
    t=float(j)/7.;c=textureLod(manto,vec3(end-way*(1.-t),0.),lod);
    if(h0*(1.-t)<(c.r-from)*1.8){in_=true;t1=t;break;}
    t0=t;
  }
  // (open floor: darker close to a bush)
  float foot=smoothstep(from-.3,from,c.r);
  if(!in_)return vec4(0.,0.,0.,.42*foot);
  for(int j=0;j<2;j++){
    t=.5*(t0+t1);c=textureLod(manto,vec3(end-way*(1.-t),0.),lod);
    if(h0*(1.-t)<(c.r-from)*1.8)t1=t;else t0=t;
  }
  c=textureLod(manto,vec3(end-way*(1.-t1),0.),lod);
  float su=(c.r-from)*1.8,under=smoothstep(.05,.4,su-h0*(1.-t1)),cov=smoothstep(-.02,.07,su);
  vec4 u=mix(textureLod(manto,vec3(end-way*(1.-t1),2.),lod),vec4(.5,na.r,nb.b,.5),smoothstep(2.4,4.,lod));
  vec2 skin=c.ba*2.-1.,lean=skin*m;
  vec3 nl=normalize(vec3(lean.x,.35+.65*sqrt(max(.05,1.-dot(skin,skin))),lean.y));
  // colours of the plants that stand by the road (sottobosco), as a whole bush seen from afar
  float fir=step(u.x,.12+.6*pine),h=mix(u.y,na.r,.5);
  vec3 rho=mix(vec3(.15,.145,.05),vec3(.4,.33,.066),smoothstep(.3,.42,h));
  rho=mix(rho,vec3(.4,.22,.05),smoothstep(.48,.56,h));
  rho=mix(rho,vec3(.27,.085,.032),smoothstep(.62,.7,h));
  rho=mix(rho,vec3(.19,.125,.07),step(.72,u.z)); // (bare already, or last year's bracken)
  // (within some 170 m in the brown and olive of the ground: in the colours of the crowns the low wood was a camouflage carpet there)
  float presso=1.-smoothstep(.05,.17,wide);
  rho=mix(rho,vec3(.17,.135,.075)*(.55+.9*dot(rho,vec3(.3,.59,.11))),.85*presso);
  rho*=.5+.4*u.w;
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*.9*(1.-fir);
  rho=mix(rho,mix(vec3(.05,.073,.03),vec3(.045,.049,.027),presso)*(.8+.5*u.w),fir);
  // (grey granite, wet and dark below, lichen and moss on some)
  if(pietre){tau=vec3(0.);rho=mix(vec3(.165,.16,.15),vec3(.1,.103,.075),step(.7,u.y))*(.55+.7*u.w)*mix(.5,1.,sat(su*3.));}
  float a=(.35+.65*sat(su*2.4))*(1.-.65*under),face=.5-.5*dot(D,sun);
  vec3 col=bounce*1.45*rho*(.2+.8*a)*(.7+.3*nl.y)+keyLight*sh*a*(rho*sat(.2+.8*dot(nl,sun))*mix(.6,1.,face)+tau*.5*(1.-face));
  col*=1.-.3*rainCloud;
  return vec4(col*cov,cov+(1.-cov)*.42*foot);
  #endif
}
`:''
export const boscoGLSL=real?mixGLSL+versanteGLSL+macchiaGLSL+distanzaGLSL+/*glsl*/`
uniform vec4 prova3;
// Mean reflectance of a crown seen from afar, leaves, twigs and the shade between
// them (the pigments of fogliame.js, h its hue 0 green .3 gold .5 orange .7 red 1 wine).
vec3 chiomaMedia(float h,float brown){
  vec3 c=mix(vec3(.084,.127,.033),vec3(.225,.23,.048),smoothstep(.02,.2,h));
  c=mix(c,vec3(.475,.322,.06),smoothstep(.16,.36,h));
  c=mix(c,vec3(.44,.172,.04),smoothstep(.38,.6,h));
  c=mix(c,vec3(.315,.06,.028),smoothstep(.62,.82,h));
  c=mix(c,vec3(.18,.03,.025),smoothstep(.85,1.,h));
  c=mix(c,mix(vec3(.27,.14,.05),vec3(.23,.075,.03),h),.72*brown*smoothstep(.1,.42,h));
  c=mix(c,dot(c,vec3(.3,.59,.11))*mix(vec3(1.2,1.05,.3),vec3(1.7,.78,.3),smoothstep(.2,.7,h)),.18);
  c=mix(c,vec3(.25,.147,.075),(.14+.26*brown)*smoothstep(.1,.3,h));
  return mix(dot(c,vec3(.3,.59,.11))*vec3(1.16,.98,.58),c,.72)*.9;
}
vec3 bosco(vec3 p,vec3 n,float lit,float cavo,float share){
  vec3 D=p-cameraPosition;float dist=length(D);D/=dist;
  float wide=gWide;
  float E=p.y+dist*dist*7.85e-8+${f(real.datum??0)};
  vec2 g=-n.xz/max(n.y,.25); // the ground rises by g per metre
  Bosco b=popolo(p.xz,E,-dot(g,vec2(${f(-sr)},${f(-cr)})),cavo,share);
  // On a face steeper than some 50 degrees the crowns as seen from above ran down the slope in streaks five to ten times as long as wide (ny73 5500, across the lake): there they are laid on from the side,
  // height for length, on the nearest of eight walls. (How steep it is the triangle itself says: the normal of a grid of 20 m is rounded, a wall of 65 degrees passes for a bank.)
  vec2 gf=-gFaccia.xz/max(gFaccia.y,.2*length(gFaccia.xz)+1.e-12);if(dot(gf,gf)<dot(g,g))gf=g;
  bool parete=length(gf)>1.2+.6*(b.nb.g-.5);vec3 asseU=vec3(1.,0.,0.),asseV=vec3(0.,0.,1.),fuori=vec3(0.,1.,0.),muro=n;
  if(parete){float w8=floor(atan(gf.y,gf.x)*1.2732395+.5)*.7853982;vec2 e8=vec2(cos(w8),sin(w8));asseU=vec3(-e8.y,0.,e8.x);asseV=vec3(0.,.8,0.);fuori=vec3(-e8.x,0.,-e8.y);muro=normalize(vec3(-gf.x,1.,-gf.y));}
  vec2 pz=vec2(dot(p,asseU),dot(p,asseV)),Dz=vec2(dot(D,asseU),dot(D,asseV));
  float spire=step(.6,b.pine);
  // The pattern lies turned, shifted and in another size on every patch of some
  // 100 m, cut along a wandering line: nothing repeats, and no cut can be seen
  // between crowns that stand as they please.
  float i=floor(9.*b.na.g+5.*b.nb.r);
  vec3 q=fract(sin(vec3(12.9898,78.233,39.425)*(i+1.7))*43758.5453);
  float s=mix(.74,1.24,q.y)*mix(1.,.66,step(930.,b.cold+140.*(b.nb.g-.5))),c0=cos(6.2831853*q.x),s0=sin(6.2831853*q.x),k=1./(${TILE}.*s),H=${HIGH}.*s;
  mat2 m=mat2(c0,s0,-s0,c0);
  // Down from the height of the highest tops to the floor along the line of sight.
  float fall=max(parete?-dot(D,muro):dot(D.xz,g)-D.y,.05),run=min(H/fall,parete?20.:${rich?'mix(75.,46.,spire)':'75.'}),h0=min(1.,run*fall/H);
  // (on a slope that turns away one row of pixels skips whole crowns: there the relief goes soft, or it broke up into single points that sparkled)
  float lod=max(0.,log2(${rich?'max(wide,.5*wide/fall)':'wide'}/(${(TILE/SIDE).toFixed(2)}*s)));
  vec2 end=m*pz*k+q.zx*7.3,way=m*Dz*(run*k);
  float t=1.,giu=0.;vec4 c;
  #if !defined(LEGGERO)||defined(RICCO)
  if(wide<${rich?'5.':'9.'}){
    float t0=0.,d0=h0,d1=0.;
    for(int j=1;j<=${rich?8:12};j++){
      t=float(j)/${rich?'8.':'12.'};
      c=textureLod(manto,vec3(end-way*(1.-t),spire),lod);
      d1=h0*(1.-t)-c.r;
      if(d1<0.)break;
      t0=t;d0=d1;
    }
    // (between the last step in the open and the first inside a crown: halved three times)
    float t1=t;
    for(int j=0;j<${rich?2:3};j++){
      t=.5*(t0+t1);c=textureLod(manto,vec3(end-way*(1.-t),spire),lod);
      if(h0*(1.-t)<c.r)t1=t;else t0=t;
    }
    t=t1;c=textureLod(manto,vec3(end-way*(1.-t),spire),lod);
    // Seen from the side a relief has walls, not trees. What lies under the rim of a
    // crown is the dark between the stems.
    giu=smoothstep(.04,.3,c.r-h0*(1.-t));
  }else
  #endif
  c=textureLod(manto,vec3(end,spire),max(lod,${rich?'2.5':'5.'}));
  vec2 at=end-way*(1.-t),skin=c.ba*2.-1.,lean=skin*m; // (lean: the slope of the crown's skin in the world)
  vec3 storto=asseU*lean.x+asseV*lean.y,nb=storto+fuori*sqrt(max(.05,1.-dot(skin,skin)));if(parete)nb=safeNorm(nb+vec3(0.,.6,0.));
  // whose crown it is; single trees melt into their stand as they shrink below a pixel or two
  float own=1.-smoothstep(2.6,4.4,lod);vec4 suoi=mix(vec4(.5),textureLod(manto,vec3(at,spire+2.),lod),own);float u=suoi.x,v1=suoi.y,v2=suoi.z,v3=suoi.w;
  vec2 seat=p.xz-(parete?vec2(0.):D.xz*(run*(1.-t))+lean*mix(5.,1.8,spire)*s),cell=particella(seat,b.na,b.nb);
  float con=mix(b.pine,smoothstep(b.pine+.03,b.pine-.03,u),own);
  float slot=b.cold>880.||vh(cell*3.1+1.9)<.8*b.band${flora?.alto?`||vh(cell*4.7+.3)<${f(flora.alto[2])}*smoothstep(${f(flora.alto[0])},${f(flora.alto[1])},b.cold)`:''}?2.:kindOf(mix(vh(cell*1.17+2.3),v2,step(.7,v3)*own)),r=mix(vh(cell*1.31+7.7),v3,step(.72,v1)*own);
  vec4 stage=stageOf(slot,r);
  float hue=mix(vh(cell*2.13+.7),v1,.45),h=max(.03,mix(stage.x,stage.y,hue)-.12*smoothstep(.55,.8,b.na.g)*(1.-.4*stage.x)),north=-dot(g,vec2(${f(-sr)},${f(-cr)}));
  if(b.cold>880.)h=max(h,.27+.12*hue);
  float brown=min(1.,mix(stage.z,stage.w,mix(vh(cell*1.93+4.1),v2,.5))+.25*clamp(-north*1.4-.1,0.,1.)+.1);
  float empty=mix(${f(bare[0])},${f(bare[1])},smoothstep(700.,960.,b.cold));empty=mix(empty,1.-smoothstep(empty-.03,empty+.03,v2),own);
  float tono=mix(vh(cell*2.7+8.8),v3,.5);
  vec3 rho=mix(chiomaMedia(.1+.9*h,brown),vec3(.14,.119,.103),empty)*(.66+.42*tono),fir=vec3(.05,.073,.03)*(.74+.4*tono)*(.8+.4*v1);
  rho=lontananza(rho,dist);fir=lontananzaAghi(fir,dist); // (one curve with the crowns that stand on it, distanza.js)
  // Light. Open to the sky at the top, dark between the crowns, and the shade of the
  // neighbour toward the sun: two looks along its rays.
  float mid=textureLod(manto,vec3(at,spire),lod+3.).r,a=sat(.62+1.5*(c.r-mid))*(1.-.8*giu),sh=lit;
  vec2 su=vec2(dot(sun,asseU),dot(sun,asseV));float sL=max(length(su),.05);su/=sL;
  float rise=(dot(sun,fuori)/sL-(parete?0.:dot(g,su)))/H,ombra=1.;
  #if !defined(LEGGERO)||defined(RICCO)
  vec2 ray=m*su*(s*k);
  for(int j=0;j<2;j++){float d=j<1?4.:10.;ombra*=1.-.78*smoothstep(-.02,.15,textureLod(manto,vec3(at+ray*d,spire),lod+.4).r-c.r-.02-d*s*rise);}
  #endif
  float flat0=.68*smoothstep(-.06,.3,dot(n,sun));
  sh*=mix(ombra*(1.-.85*giu),flat0,smoothstep(3.2,5.,lod));
  float inner=.46*mix(.28,1.,a);
  vec3 V=-D;
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1))*(1.-.3*b.gola);
  // leaves throw light back, let it through and pass it on (leafLight, fogliame.js)
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*.9,w=min(rho+tau,vec3(.96)),many=.55*w/(1.-.55*w);
  float face=.5+.5*dot(V,sun);
  vec3 col=(bounce*1.6*(rho*(.3+.85*sky)*(.85+.15*nb.y)+tau*.35*sky)+keyLight*.09*(rho+.6*tau)*(.5+.5*sky))*(.25+.75*inner)*(1.+.9*many)
    +keyLight*sh*(.62*sv+.2*a)*(.4+.6*inner)*.5*(rho+tau)*(many+.12)
    +keyLight*sv*sh*mix(.12,1.,smoothstep(.1,.72,inner))*mix(.5,abs(dot(nb,sun)),.35)*mix(tau*(1.+.5*sunShaft(D)),rho,face);
  // needles keep it to themselves (crownLight)
  vec3 dark=fir*(bounce*1.35*(.16+1.25*sky)*(.25+.8*inner)*(1.+.4*nb.y)+keyLight*(.3+.7*sh)*(.05+.17*sat(a*1.6))*.38+keyLight*sv*sh*(.35+.65*inner)*(.3+.62*sat(dot(nb,sun)))*.72);
  col=mix(col,dark,con);
  if(snowCover>.01){
    // Winter. The hardwoods stand bare: a haze of violet-grey twigs, and between the stems the snow on the ground, the more of it the steeper one
    // looks down. Spruce and fir are near black, white where their tops lie open to the sky, and grown over with rime on the heights.
    float piano=smoothstep(3.2,5.,lod),brina=smoothstep(960.,1250.,b.cold);
    vec3 nv=normalize(vec3(n.x,max(n.y,.3),n.z)+.85*storto);
    float chiaro=mix(mix(.34,1.14,a),.8,piano),luce=(max(0.,dot(nv,sun))*1.1+.05)*mix(ombra*(1.-.85*giu),.72,piano)*lit;
    float cima=mix(smoothstep(.45,.95,a)*smoothstep(.25,.85,nb.y),.42,piano),fondo=mix(.14,.5,sat(1.25*fall))*mix(1.-smoothstep(.25,.75,c.r),.5,piano)*(1.-.6*giu);
    vec3 rami=vec3(.135,.116,.12)*(.62+.66*tono)+vec3(.2,.215,.24)*(.12+.7*brina),bianco=vec3(.68,.72,.79);
    vec3 r=mix(mix(rami,bianco*.72,fondo),mix(vec3(.026,.036,.031)*(.7+.6*tono),bianco,cima*(.16+.42*v1*own+.21*(1.-own))+.38*brina*(.5+.5*a)),con);
    col=mix(col,r*(bounce*chiaro+keyLight*luce),snowCover);
  }
  if(prova3.y>1.5){float q9=prova3.y;return vec3(q9<2.5?c.r:q9<3.5?u:q9<4.5?lod/8.:q9<5.5?a:q9<6.5?ombra:q9<7.5?t:s*.5)*.6;}
  // up to some 2.4 km single trees stand on it (lontano.js) and it lies in their shade
  col*=mix(.76,1.,smoothstep(1900.,2600.,dist));
  // the air within a slope of trees: blue shade between the crowns, and less colour the farther it lies
  col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),.15*smoothstep(1600.,7000.,dist)*(1.-dusk));
  return mix(col,bounce*.5,(.05*smoothstep(350.,1900.,dist)+.05*smoothstep(2400.,8000.,dist))*(1.-.7*snowCover))*(1.-.3*rainCloud*(1.-snowCover));
}
`:''

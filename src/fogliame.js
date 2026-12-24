// Shading and motion of the real-road trees (chioma.js meshes, foglie.png leaf
// atlas, chiome.png far crowns). One light model for all three LODs:
//   a, nb   how open a point of the crown is and to which side (baked)
//   sv      sun reaching it through its own crown: a + 3a(1-a) dot(nb,sun)
//   sh      sun reaching the crown at all (shadow maps, read where the sun ray
//           enters the crown, so a tree never shadows itself twice)
// A leaf then reflects, and lets through light tinted by its own pigment: the
// rim of a backlit crown glows, its core stays deep but warm.
import {distanzaGLSL} from './distanza.js'
import {fallHueGLSL} from './bosco.js'
import {mix as flora} from './miscela.js'
import {fogliaGLSL} from './vento.js'
import {aghiGLSL,aghiFrag,neveAghiGLSL} from './aghi.js'
import {filaFrag} from './fila.js'

export const treeWindGLSL=/*glsl*/`
uniform vec4 windGust;
uniform vec2 windPath;
// The same travelling fronts as the grass (prato.js gustAt).
float gustFront(vec2 p){
  vec2 q=p-windPath,a=windGust.xy,b=vec2(-a.y,a.x);
  vec2 l=vec2(dot(q,a),dot(q,b));
  float g=textureLod(fields,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(fields,l*vec2(.034,.021)+.73,0.).g*.38;
  return smoothstep(.36,.68,g);
}
// The stem leans with the mean wind and rocks at its own slow period, limbs
// lag behind, leaves shiver. p tree space, q root in the world, r mat3 of the
// instance (wind blows in the world, the crown is turned).
vec3 treeSway(vec3 p,vec3 q,mat3 r,vec3 nrm,float flex,float ph,bool leaf,float shiver){
  float g=gustFront(q.xz),U=windGust.z*(.45+1.1*g),h=max(0.,p.y),arm=length(p.xz);
  vec2 w=normalize((vec3(windGust.x,0.,windGust.y)*r).xz);
  float T0=1.05+.25*sin(ph*3.1),rock=sin(clock*T0+ph)+.35*sin(clock*T0*2.3+1.7*ph);
  float bend=h*h*(.00006*U*U+.00011*U*(.4+g)*rock);
  // each limb has its own phase: by its bearing and height
  float lp=ph+dot(floor(p*.55+.5),vec3(1.7,2.9,2.3)),limb=arm*smoothstep(1.5,7.,h)*U*(.0024+.0052*g);
  float bob=sin(clock*(1.9+.4*sin(lp))+lp);
  p.xz+=w*(bend+limb*(.6+.5*bob));
  p.y+=limb*.8*bob;
  if(leaf){
    float f=sin(clock*(7.+3.*shiver)+dot(p,vec3(3.1,2.3,2.7))+ph)+.5*sin(clock*13.7+dot(p,vec3(1.9,5.3,4.1)));
    p+=nrm*(f*flex*(.006+.007*U*(.35+g))*(1.+1.3*shiver));
  }
  return p;
}
`
// Eastern white pine from the hemlock mesh (chioma.js pineForm).
export const firFormGLSL=/*glsl*/`
// Four habits of the fir slot (chioma.js firForm): keep in step.
vec3 firForm(vec3 p,float v){
  vec4 h=v<0.5?vec4(1.00,0.10,-0.03,0.08):v<1.5?vec4(1.20,0.20,0.05,0.15):v<2.5?vec4(1.32,0.15,0.30,0.08):vec4(1.10,0.32,0.13,0.28);
  float t=clamp(p.y/14.92,0.,1.),arm=length(p.xz),a=p.y*2.3+v*2.1,b=p.y*5.3+v*4.7,w=v*1.9;
  vec2 c=arm>1e-4?p.xz/arm:vec2(1.,0.);
  float f=max(.3,mix(h.x,1.,t)*(1.+h.y*(.6*(sin(a)*c.x+cos(a)*c.y)+.4*(sin(b)*(c.x*c.x-c.y*c.y)-cos(b)*2.*c.x*c.y))+h.w*dot(c,vec2(cos(w),sin(w)))));
  return vec3(p.x*f,p.y>.3?max(.12,p.y-h.z*arm*arm*f*(1.-.75*t)):p.y,p.z*f);
}
`
export const turnedGLSL=/*glsl*/`
// Sprays swing a little toward the eye (chioma.js turned): keep in step.
vec3 turned(vec3 o,vec3 f,vec3 v,float k,out float left){
  left=1.;
  float c=dot(f,v);if(c<0.){f=-f;c=-c;}
  float t=acos(min(1.,c)),a=(t-(t<.45?t:.45+(t-.45)*.4))*k;
  vec3 n=cross(f,v);float L=length(n);
  if(a<.001||L<.001)return o;
  n/=L;left=1.-k*smoothstep(1.26,1.5,t);
  return o*cos(a)+cross(n,o)*sin(a)+n*(dot(n,o)*(1.-cos(a)));
}
// flat needle boughs dip their upper side toward the eye (chioma.js dipped)
vec3 dipped(vec3 o,vec3 f,vec3 v,float k){
  if(f.y<0.)f=-f;
  float t=acos(clamp(dot(f,v),-1.,1.)),a=.66*smoothstep(.45,1.3,t)*(1.-smoothstep(1.9,2.6,t))*k;
  vec3 n=cross(f,v);float L=length(n);
  if(a<.001||L<.001)return o;
  n/=L;
  return o*cos(a)+cross(n,o)*sin(a)+n*(dot(n,o)*(1.-cos(a)));
}
`
export const pineFormGLSL=/*glsl*/`
vec3 pineForm(vec3 p){
  float t=clamp((p.y-2.1)/18.4,0.,1.),arm=length(p.xz),az=atan(p.z,p.x),tier=floor(t*7.);
  float f=clamp((3.1+1.25*smoothstep(0.,.28,t)-3.8*pow(t,1.55))/(4.9*pow(max(.02,1.-t),.85)),.5,2.3)*(1.+.3*sin(az*2.+tier*2.1)+.18*sin(az*3.+tier*1.3));
  float lift=sin(az*5.+floor(t*9.)*2.4);
  return vec3(p.x*f,7.38+p.y*.64+.7*smoothstep(.75,1.,t)+arm*(.1+.16*lift*lift)*(1.-t*.6),p.z*f);
}
`
// The bole as chioma.js builds it and the tree shader bends it, one text for the
// trunk (vegetation.js) and for its foot (radici.js). Heights in tree space,
// metres at natural size; slot 0 oak 1 maple 2 birch 3 hemlock, pine 4 fir.
// The number of a plant, 0 to 1: it picks species, thickness, bark, habit and colour, and comes from the place of the plant alone. In whole numbers (a place counts by quarters of a metre), so
// that every program on every chip gets the same one. It was the sine of a number in the hundred thousands: there the last bit decided, each compiler rounds that in its own way, and a tree
// could be an oak on its far card and a beech close by, stand on the foot of another kind, or be painted a hair beside its own depth. sorteggio() gives the same number on the processor.
const SEME=0x7F4A7C15
export const sorteggioGLSL=/*glsl*/`
float sorteggio(vec2 p){uvec2 u=uvec2(ivec2(floor(p*4.)));uint h=(u.x*0x9E3779B1u^u.y*0x85EBCA77u)+${SEME>>>0}u;h=(h^h>>15)*0x2C1B3C6Du;h=(h^h>>12)*0x297A2D39u;return float((h^h>>15)>>16)/65536.;}
`
export function sorteggio(x,z,seme=SEME){let h=(Math.imul(Math.floor(Math.fround(x)*4),0x9E3779B1)^Math.imul(Math.floor(Math.fround(z)*4),0x85EBCA77))+seme|0;h=Math.imul(h^h>>>15,0x2C1B3C6D);h=Math.imul(h^h>>>12,0x297A2D39);return ((h^h>>>15)>>>16)/65536}
export const fustoGLSL=/*glsl*/`
// Girth: mostly 15 to 40 cm poles, a few veterans. A beech stays slim: with its smooth skin a stem more than a metre thick was a pier of concrete.
float fustoGirth(float slot,float pick){float g=pow(fract(pick*91.7),2.2);return slot<.5&&pick<=${(flora?.beech??.4).toFixed(2)}?.45+.3*g:.42+.7*g;}
// the radius the thinning reckons with
float fustoRt(float slot,float y){
  float r0=slot<.5?.36:slot<1.5?.3:slot<2.5?.17:.3,top=slot<.5?12.6:slot<1.5?13.8:slot<2.5?19.4:20.5;
  return r0*(1.-.85*min(1.,max(y,0.)/top));
}
// radius of the bole of this tree below its first limb; az = atan(z,x), never quite round
float fustoR(float slot,float y,float az,float pick){
  float r=slot<.5?.36*(1.-.18*clamp(y/3.9,0.,1.)):slot<1.5?.3*(1.-.18*clamp(y/4.1,0.,1.)):slot<2.5?.17*(1.-.18*clamp(y/5.2,0.,1.)):slot<3.5?.3*pow(clamp(1.-(y+.6)/21.1,0.,1.),.9)+.011:.19*pow(clamp(1.-(y+.6)/15.52,0.,1.),.9)+.011;
  r*=1.+.05*sin(az*2.+y*.35+slot)+.035*sin(az*3.-y*.6+slot*2.3)+.02*sin(az*5.+y*1.7);
  float g=fustoGirth(slot,pick);
  return mix(r*g,r-(1.-g)*min(r,fustoRt(slot,y)),smoothstep(.1,.6,y));
}
// how far the axis stands off the line of the pole at height y: sweep, one kink
// and a slow wander, the same for wood and leaves of a height
vec2 fustoAsse(float slot,float y,float pick){
  float g1=fract(pick*91.7),g2=fract(pick*57.3+.21),g3=fract(pick*23.1+.63),yy=max(y,0.),top=slot<.5?12.6:slot<1.5?13.8:slot<2.5?19.4:20.5;
  vec2 sw=normalize(vec2(g2-.5,g3-.5)+.001);
  return sw*(.6*(g2-.25)*yy*yy/(top*top))+vec2(-sw.y,sw.x)*(.06*(g1-.5)*max(0.,yy-2.5-6.*g3))
    +vec2(sin(yy*.62+g1*41.),sin(yy*.53+g2*37.))*.075*smoothstep(.6,3.5,yy)*(slot>3.5?.4:1.)
    // (one in three looked for the light on its way up: two or three bends that one sees)
    +vec2(sin(yy*.98+g2*53.),sin(yy*.8+g3*47.))*(slot<2.5?.115:.03)*smoothstep(.5,1.,fract(pick*31.7))*smoothstep(.9,4.5,yy);
}
// metres of lean a stem has taken back at height y
float raddrizza(float y){return max(0.,y-6.*(1.-exp(-y/6.)));}
// Form of a young tree (0 grown .. 1 small): how wide its crown is at height y of the grown
// tree, and where that height goes. An egg: narrow where the lowest limbs leave the stem,
// widest above the middle, a leader at the top. The same for its meshes and its card.
vec2 crescita(float y,float young,bool stem){
  float t=clamp(y/17.,0.,1.1);
  return vec2(stem?1.-.3*young-.4*young*(t-.45):1.-young*(1.-mix(.56,.82,smoothstep(.15,.6,t))*(1.-.6*smoothstep(.6,1.1,t))),mix(y,(y-3.)*1.22,young));
}
// A young tree in the shade of the others looked for the light all its life: its
// stem is crooked (metres of the grown tree; nothing at the foot, radici.js)
vec2 storto(float y,float pick){
  float u=max(0.,y-1.5),a=pick*40.,b=pick*77.;
  return smoothstep(0.,3.,u)*(.62*vec2(sin(u*.41+a)-sin(a),sin(u*.36+b)-sin(b))+.17*vec2(sin(u*1.13+b),sin(u*.97+a)));
}
// No bough is a rod: it turns a little at every bud, and its end hangs. rv: metres along the limb
// and along its side branch, with their numbers (chioma2.js): wood, twigs and leaves go together.
vec3 storta(vec4 rv,float pick,float slot){
  vec3 a=fract(floor(rv.z)*.61803+pick*5.3)*vec3(61.,103.7,140.3),b=fract(floor(rv.w)*.75488+pick*3.1)*vec3(61.,128.1,79.3);
  vec3 o=min(.05*rv.x,.13)*(sin(rv.x*vec3(1.6,1.9,1.4)+a)-sin(a))+min(.07*rv.y,.085)*(sin(rv.y*vec3(3.9,3.3,4.4)+b)-sin(b));
  o.y-=(slot>1.5?.045:.015)*rv.y*rv.y;
  return o;
}
`
// Vertex side: crown envelope for the sun entry point. slot -> centre, radii.
export const crownBoundGLSL=/*glsl*/`
float sunEntry(vec3 p,vec3 s,float slot){
  // conifers: a slim ellipsoid does for the cone
  vec3 c=slot<.5?vec3(0.,10.5,0.):slot<1.5?vec3(0.,10.8,0.):slot<2.5?vec3(0.,12.2,0.):slot<3.2?vec3(0.,7.5,0.):slot<3.5?vec3(0.,14.5,0.):vec3(0.,6.,0.);
  vec3 r=slot<.5?vec3(8.4,7.3,8.4):slot<1.5?vec3(7.8,7.4,7.8):slot<2.5?vec3(4.6,8.4,4.6):slot<3.2?vec3(5.2,13.5,5.2):slot<3.5?vec3(6.4,11.,6.4):vec3(2.6,9.5,2.6);
  vec3 o=(p-c)/r,d=s/r;
  float a=dot(d,d),b=dot(o,d),e=dot(o,o)-1.;
  float q=b*b-a*e;
  return q<0.?0.:max(0.,(-b+sqrt(q))/a);
}
`
export const crownGLSL=/*glsl*/`
uniform sampler2D foglie,foglieN;
varying vec4 vTree;
varying float vGiro;
#ifndef FARWOOD
varying vec3 vFusto;
#endif
#ifdef RAMI2
${fogliaGLSL}
#endif
// One level of a crown turns into the next leaf by leaf (keep, vegetation.js): n is the
// number of the leaf. No dots: standing or driving, sharp in every frame.
bool pezzo(float n){return passId<.5&&abs(keep)<.99999&&(keep<0.?n>=-keep:1.-n>=keep);}
float texelLod(vec2 tc){return .5*log2(max(1e-6,max(dot(dFdx(tc),dFdx(tc)),dot(dFdy(tc),dFdy(tc)))));}
#ifdef FILI
float filo=1.; // how much of its pixel a painted twig fills (below; vegetation.js writes it into the alpha)
#endif
float leafCut(float a,float lod,float aHash,float fine){
  // coarse mips average gaps and leaves: lower the cut so far sprays keep mass
  // (needles stay cut out as needles up close, then need more help: thin as
  // they are, the tops of far firs would be bare poles)
#ifdef RAMI2
  // (measured on the twigs and boughs of the atlas: this cut keeps the share of
  // sky in every mip, a crown neither closes nor thins out with the distance)
  float cut=fine>.5?.5-.27*smoothstep(1.3,4.5,lod):.5-.045*smoothstep(.5,2.,lod)-.06*smoothstep(3.5,5.5,lod);
#else
  float cut=.5-mix(.2,.27,fine)*smoothstep(mix(.5,1.3,fine),4.5,lod);
#endif
  return (a-cut)/max(fwidth(a),1e-4)+aHash*.8;
}
vec4 ramo(vec2 uv,float lod,float grow){
  // (the single twigs stand four to a cell)
  vec2 g=uv.x<.625?vec2(16.,10.):vec2(8.,5.),q=uv*g;
  return textureLod(foglie,(floor(q)+vec2(.5,0.)+(fract(q)-vec2(.5,0.))/grow)/g,max(0.,lod-log2(grow)-.5));
}
float fr_(vec3 p){return textureLod(fields,p.xz*2.3+p.y*vec2(1.3,1.7),0.).b;}
// Leaf clusters inside one bough, 0..1 (plain arithmetic: the depth pass uses it too).
float grumo(vec2 p){
  vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
}
#ifdef RAMI2
// The three pictures of one tree (near mesh, middle mesh, card) made equal: measured
// with vivaio.mjs (a trial script, not in this repository) levels=1, solved by pari.mjs. For each species (red oak,
// beech, sugar maple, red maple, birch, aspen) the colour of the leaves of the middle
// mesh and of the card against the near one, and in w what the alpha cut gives up.
const vec4 PARI[12]=vec4[12](
/*pari*/vec4(0.884,0.985,1.001,0.6),vec4(0.774,0.744,0.816,0.6),vec4(0.892,0.94,1.042,0.789),vec4(0.639,0.569,0.778,0.6),vec4(0.904,0.954,0.925,0.975),vec4(0.642,0.591,0.657,0.771),vec4(0.985,1.001,0.982,0.949),vec4(0.484,0.629,0.703,0.652),vec4(0.956,0.971,0.931,1.031),vec4(0.789,0.806,0.815,0.854),vec4(0.955,0.976,0.936,0.975),vec4(0.743,0.7,0.891,0.865)/*irap*/);
// bark on the card, as corteccia.js paints it near by
const vec3 FUSTO[6]=vec3[6](
/*fusto*/vec3(0.149,0.125,0.085),vec3(0.353,0.317,0.258),vec3(0.191,0.169,0.116),vec3(0.196,0.154,0.115),vec3(0.462,0.432,0.388),vec3(0.443,0.438,0.326)/*otsuf*/);
// a number for the branch a leaf grows on: branches turn one by one
float ramoTinta=.5;
// October leaves, linear reflectance, as leaves on a table measure: green, olive,
// gold, orange, red, wine. (Purer than this they are paint, not leaves.)
vec3 leafHue(float h){
  vec3 c=mix(vec3(.072,.11,.028),vec3(.235,.235,.045),smoothstep(.02,.2,h));
  c=mix(c,vec3(.53,.37,.06),smoothstep(.16,.36,h));
  c=mix(c,vec3(.53,.205,.042),smoothstep(.38,.58,h));
  // (little blue in the reds: with more, a maple in the shade was pink)
  c=mix(c,vec3(.42,.075,.022),smoothstep(.6,.82,h));
  return mix(c,vec3(.215,.034,.02),smoothstep(.85,1.,h));
}
#else
// October leaves, linear reflectance: green, olive, yellow, orange, red, crimson.
vec3 leafHue(float h){
  vec3 c=mix(vec3(.095,.15,.035),vec3(.25,.26,.045),smoothstep(.02,.2,h));
  c=mix(c,vec3(.5,.33,.05),smoothstep(.16,.36,h));
  c=mix(c,vec3(.45,.16,.03),smoothstep(.38,.6,h));
  c=mix(c,vec3(.32,.045,.02),smoothstep(.62,.82,h));
  return mix(c,vec3(.19,.025,.02),smoothstep(.85,1.,h));
}
#endif
// Pigment of one leaf. seed its own hue, code the tree's (scatter.js
// fallCode), sp the species: 0 red oak 1 beech 2 sugar maple 3 red maple
// 4 birch 5 aspen. expo 0 core .. 1 shell, top 0..1 height in the crown.
// tree its hash; crisp 1 while single leaves are wider than a pixel.
${distanzaGLSL}vec3 leafPigment(float sp,float code,float seed,float ramp,float expo,float top,float zone,float tree,float crisp,out float turned){
  float qc=code*17.7778,h=clamp(fract(qc)*1.0204,0.,1.),brown=floor(qc)/7.;
  // a sugar maple runs from a green core over orange to a red top; the red
  // maple turns whole; birch and aspen stay yellow; beech goes copper, oak
  // russet, both from the outside in
  bool sugar=sp>1.5&&sp<2.5;
  float spread=sp<.5?.3:sp<1.5?.2:sugar?.4:sp<3.5?.26:.18;
  float grad=sp<.5?.34:sp<1.5?.24:sugar?.56:sp<3.5?.28:.16;
#ifdef RAMI2
  // (the crown turns from the top and the sunny outside: low down and inside it is
  // weeks behind, there green and yellow stay; and no two leaves of a twig agree)
  float hl=.03+.96*h+(seed-.5)*(spread+.1)+(ramoTinta-.5)*.2+(ramp-.4)*.3+grad*1.3*(.5*expo+.5*top-.5)+(zone-.5)*(sugar?.7:.42);
#else
  float hl=.1+.9*h+(seed-.5)*spread+(ramp-.4)*.3+grad*(.62*expo+.38*top-.5)+(zone-.5)*(sugar?.62:.3);
#endif
  if(sp>3.5)hl=min(hl,sp>4.5?.47:.4);
  hl=clamp(hl,.02,1.);
  vec3 c=leafHue(hl);
  float br=sp>.5&&sp<1.5?max(brown,.55):brown;
#ifdef RAMI2
  br=min(1.,br+.5*step(.86,fract(ramoTinta*7.3))); // one branch in seven dries first
#endif
  vec3 rust=sp>.5&&sp<1.5?mix(vec3(.36,.21,.075),vec3(.29,.12,.04),hl):mix(vec3(.27,.14,.05),vec3(.23,.075,.03),hl);
#ifdef RAMI2
  c=mix(c,rust,br*(.3+.5*seed)*smoothstep(.1,.42,hl));
#else
  c=mix(c,rust,br*(.45+.55*seed)*smoothstep(.1,.42,hl));
#endif
  // one tree in ten burns; the rest of a hillside is cut with ochre, rust and olive
#ifdef RAMI2
  float vivid=smoothstep(.8,.92,fract(tree*7.31)),mute=(1.-vivid)*(.06+.3*fract(tree*3.77));
  c=mix(c,c*c*vec3(2.5,3.4,5.)+c*.1,vivid*.4);
#else
  float vivid=smoothstep(.8,.93,fract(tree*7.31)),mute=(1.-vivid)*(.04+.36*fract(tree*3.77));
#endif
  c=mix(c,dot(c,vec3(.3,.59,.11))*mix(vec3(1.2,1.05,.3),vec3(1.7,.78,.3),smoothstep(.2,.7,hl)),mute);
  // every tree carries dry leaves, tired ones many
#ifdef RAMI2
  float dry=.05+.2*fract(tree*5.13)*(1.-vivid)+.25*br;
#else
  float dry=.04+.24*fract(tree*5.13)*(1.-vivid)+.3*br;
#endif
  float dead=mix(dry,smoothstep(1.-dry-.05,1.-dry+.05,fract(seed*13.7)),crisp);
  c=mix(c,mix(vec3(.17,.085,.04),vec3(.33,.21,.11),fract(seed*29.3)),dead*.85*smoothstep(.1,.3,hl));
  // edges and tips brown first
#ifdef RAMI2
  c=mix(c,vec3(.15,.075,.035),smoothstep(.55,.95,ramp)*(.16+.4*br+.5*step(.66,fract(seed*17.3))*crisp));
#else
  c=mix(c,vec3(.15,.075,.035),smoothstep(.62,1.,ramp)*(.35+.4*br));
#endif
  turned=smoothstep(.05,.3,hl);
  return c;
}
vec3 needlePigment(float sp,float young,float expo,float dead){
  // fir and spruce blue-green, hemlock warmer, pine grey-green; this year's
  // tips lighter and yellower; the inside old and brown
  // (measured needles: green .06 to .12, blue half of that; bluer reads as mint)
  vec3 old=sp>7.5?vec3(.049,.074,.036):sp>6.5?vec3(.034,.056,.03):vec3(.04,.064,.029);
  vec3 tip=sp>7.5?vec3(.107,.148,.064):sp>6.5?vec3(.094,.14,.066):vec3(.108,.155,.06);
  vec3 c=mix(old,tip,young*(.35+.65*expo));
  return mix(c,vec3(.15,.1,.055),dead);
}
#ifdef RAMI2
// Leaf on leaf. The sun comes through a crown in flecks with the edges of leaves,
// not as a grey mean: a pattern of leaves thrown on each other (foglie.png, row 5
// cell 6, a number for each) lies across the rays; a point is lit where its number
// is below the share of sun that gets there. Same light in all, but sharp.
float raggio(float sv,float fade,float px){
  vec3 r=normalize(vec3(-sun.z,0.,sun.x)),u=cross(r,sun);
  // (a new pattern every metre down the ray)
  float s=dot(P,sun)*.9;vec2 q=vec2(dot(P,r),dot(P,u))*.72+floor(s)*vec2(.37,.61);
  float lod=clamp(log2(max(px,1.)),0.,5.);
  vec3 f=textureLod(foglie,(vec2(5.,0.)+(32.+448.*fract(q))/512.)*vec2(.125,.2),lod).rgb;
  // leaves of the same bough stand together in light and shade
  float t=.62*f.r+.38*f.g,w=.06+.1*lod;t=mix(t,smoothstep(.08,.92,t),.8);
  return mix(mix(sv,smoothstep(t-w,t+w,sv),.88),sv,max(fade,smoothstep(2.6,4.4,lod)));
}
#endif
#ifdef RAMI2
${aghiGLSL}${neveAghiGLSL}
#ifdef FARWOOD
${filaFrag}
#endif
#endif
// Light on leaves. One face of a blade throws back rho, the other lets tau
// through, deeper in colour; which one we see is the leaf's own angle to sun
// and eye. rho + tau stays below one, so nothing glows by more than arrives.
vec3 leafLight(vec3 rho,float a,vec3 nb,vec3 n,float inner,float tissue,float sh,vec3 V,float crisp){
  rho*=1.-damp*rainCloud*(1.-snowCover)*(.4-.5*rho); // (wet: dark colours lose more than bright ones)
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));
  sv=mix(sv,sv*sv*(3.-2.*sv),.7);
#ifdef RAMI2
  float mean=sv;
#ifndef LEGGERO
  // (derivatives outside, so that the card skips it where no single leaf is seen)
  float px=max(length(dFdx(P)),length(dFdy(P)))*322.;
  if(crisp>.004)sv=raggio(sv,1.-crisp,px);
#endif
#endif
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1));
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*(.9*tissue);
  float ns=dot(n,sun),face=mix(.5+.5*dot(V,sun),smoothstep(-.12,.12,ns*dot(n,V)),crisp);
  float cosi=mix(mix(.5,abs(dot(nb,sun)),.35),abs(ns),crisp*.9);
  // deeper leaves of the spray stand in the shade of the outer ones
  float lit=sv*sh*mix(.12,1.,smoothstep(.1,.72,inner));
#ifdef RAMI2
  // (against the light the thin blades stand like lamps: what comes through goes on
  // in the direction of the sun)
  float verso=sat(dot(-V,sun));
  vec3 key=keyLight*lit*cosi*mix(tau*(1.2+.7*sunShaft(-V)),rho,face);
#else
  vec3 key=keyLight*lit*cosi*mix(tau*(1.+.5*sunShaft(-V)),rho,face);
#endif
  // Autumn leaves absorb next to no red: that light goes from blade to blade
  // and warms the sunlit half of a crown, green and blue die out at once.
  vec3 w=min(rho+tau,vec3(.96)),many=.55*w/(1.-.55*w);
  // (a share of it comes out again on the shaded side: a crown against the
  // light is never black)
#ifdef RAMI2
  vec3 inside=keyLight*sh*(.5*mean+.2*a)*(.4+.6*inner)*.5*(1.+1.1*verso*verso)*(rho+tau)*(many+.1);
#else
  vec3 inside=keyLight*sh*(.62*sv+.2*a)*(.35+.65*inner)*.36*(rho+tau)*(many+.12);
#endif
  // the shaded side sees the sky and the sunlit wood and ground around it
  vec3 amb=(bounce*1.6*(rho*(.3+.85*sky)*(.85+.15*n.y)+tau*.35*sky)+keyLight*.09*(rho+.6*tau)*(.5+.5*sky))*(.25+.75*inner);
  // Sky light goes from blade to blade as well: a crown in the shade keeps
  // the glow of its red and gold instead of turning brown.
#if defined(RAMI2)&&defined(LEGGERO)
  return amb*(1.+.75*many)+inside+key;
#elif defined(RAMI2)
  // The skin of a leaf is wax: it throws back sky and sun without colour. A thin
  // white veil, more at a glancing angle; that is why a photographed crown is
  // never as pure in colour as its pigment.
  vec3 nf=dot(n,V)<0.?-n:n,h2=normalize(sun+V);float nv=max(.05,dot(nf,V)),nh=sat(dot(nf,h2)),wet=damp*rainCloud*(1.-snowCover);
  float fr=.035-.015*wet+.5*pow(1.-nv,5.),k=mix(22.,60.,wet),shine=(k+8.)/25.*pow(nh,k)*(.075+.9*pow(1.-sat(dot(V,h2)),5.));
  vec3 gloss=mix(bounce,mist,.4)*fr*mix(.35+.9*sat(.5+.5*nf.y),2.75*smoothstep(.375,.875,2.*nv*nf.y-V.y),wet)*sky*(.3+.7*inner)+keyLight*(shine*lit*sat(dot(nf,sun))*(1.+1.5*wet));
  return amb*(1.+.75*many)+inside+key+gloss*tissue*(.35+.65*crisp);
#else
  return amb*(1.+.9*many)+inside+key;
#endif
}
vec3 crownLight(vec3 c,float a,vec3 nb,vec3 nl,float inner,float tissue,float thin,float sh,vec3 V){
  // needles hold their shade: shoots stand out against the dark between them
  float deep=thin<.5?1.:0.;
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));
  sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float ndl=dot(nl,sun),over=sunShaft(-V),back=sat(dot(-V,sun)*.5+.5);
  // open sky above the point, and what neighbouring leaves pass on
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1));
  float L=max(.02,dot(c,vec3(.3,.59,.11)));
  vec3 tint=min(c/L,vec3(2.6));
  float lit=sv*sh*(.35+.65*inner);
  float refl=.3+.62*sat(ndl)+.1*sat(-ndl);
  // transmitted light: the pigment twice, strongest toward the sun
  vec3 glow=mix(vec3(1.),tint,.75)*(thin*tissue);
  float trans=.2*sat(-ndl)+.1+.42*back*back+.9*over;
  vec3 key=keyLight*lit*(refl+glow*trans)*.66;
  // light scattered on from the sunlit shell into the shaded side and core
  vec3 inside=keyLight*(.3+.7*sh)*mix(vec3(.5),tint,.85)*(.05+.17*sat(a*1.6))*max(thin,.62);
  vec3 amb=(bounce*1.35*mix(vec3(1.),tint,.45*thin)+keyLight*.06)*mix(.55+.85*sky,.42+1.1*sky,deep)*mix(.6+.5*inner,.5+.65*inner,deep)*(1.+mix(.12,.3,deep)*nl.y);
  return c*(amb+inside+key);
}
`
// PARTE: a mesh draws its wood, its leaves or its needles with a program of their own (0 all
// in one, 1 leaves, 2 needles, 3 wood, 4 cards of the far trees, 5 shrubs and herbs), see
// spartito.js.
export const chiomaFrag=/*glsl*/`
#ifndef PARTE
#define PARTE 0
#endif
#if PARTE==1||PARTE==2
#define LONTANA false
#elif PARTE==4
#define LONTANA true
#else
#define LONTANA (vMode.x>4.5)
#endif
#ifdef RAMI2
#if PARTE==0||PARTE==4
  if(vTree.x>5.5)
#endif
#if PARTE!=1
  ${aghiFrag}
#endif
#if PARTE==0||PARTE==4
  else
#endif
#endif
#if PARTE!=2
  // vTree: species, distance to the sun entry of the crown, height 0..1, hash
  {
    bool far=LONTANA,bareCard=!far&&vMode.x>2.1;
    // how much of a crown has blended with the shade and air around it
    float reach=length(cameraPosition-P),away=smoothstep(130.,480.,reach);
#ifdef FARWOOD
    away=smoothstep(60.,330.,reach); // (these stand in a wood, all of them)
#endif
    vec2 tc=coord*(far?vec2(2048.,2560.):vec2(4096.,2560.));
#ifdef RAMI2
    // (every tree has a girth of its own, vegetation.js; the cards are painted with
    // .6: the pole is drawn thinner or thicker, the crown round it stays)
    vec2 dove=coord;
#ifndef FARWOOD
    if(far&&vTree.x<5.5){
      float x=fract(coord.x*4.)-.5,y=fract(coord.y*8.),g=max(.7,(.42+(vTree.x>.5&&vTree.x<1.5?.33:.7)*pow(fract(vTree.w*91.7),2.2))/.6)*(1.+.7*exp(-4.*max(0.,vFusto.z-.7))),e=.017,ax=abs(x); // (and wide at the foot)
      float x1=ax<e*g?ax/g:ax-e*(g-1.)*(1.-smoothstep(e*g,.12,ax));
      dove.x+=sign(x)*(x1-ax)*.25*(1.-smoothstep(.3,.42,y));
    }
#endif
    vec4 fa=far?texture2D(treeline,dove,-.5):texture2D(foglie,coord,-.5);
#else
    vec4 fa=far?texture2D(treeline,coord,-.5):texture2D(foglie,coord,-.5);
#endif
#ifdef FARWOOD
    if(vTree.x<5.5&&coord.y>.375){
      // Three hundred metres off four paintings a species are few: every crown has other
      // pieces of its rim missing, none is a ball.
      vec2 c=vec2(fract(coord.x*4.)-.5,fract(coord.y*8.));
      fa.a-=.8*smoothstep(.42,1.,length((c-vec2(0.,.62))*vec2(2.5,2.8)))*smoothstep(.6,.34,grumo(c*vec2(5.5,6.5)+vTree.w*vec2(71.,37.)));
    }
#endif
    float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
    // (the road mirror is drawn once, nothing averages dots there)
    if(passId>.5&&passId<1.5)aHash=0.;
    vec3 V=normalize(cameraPosition-P),faceN=normalize(cross(dFdx(P),dFdy(P)));
    faceN*=dot(faceN,V)<0.?-1.:1.;
    // cells of a needle row: 0 spray from above, 1 its hanging side, 2 filler,
    // 3 a whole limb from above (counted with 0)
    float lod=texelLod(tc),cell=fract(coord.x*2.)*4.,pad=0.;if(cell>=3.)cell-=3.;
    float heap=0.;
    // Twigs are 3 to 8 mm thick, far less than a pixel: cut out by share they
    // stood round a leafless crown as a cloud of single dots. A twig has the
    // shape of its limb, so a bare card shows the lower part of its painting,
    // enlarged as far as it takes to keep strokes of a good pixel.
    float grow=exp2(clamp(lod-1.7,0.,3.));
#ifdef RAMI2
#define RAMI(uv) ramo(uv,lod,grow)
#else
#define RAMI(uv) textureLod(foglie,(floor((uv)*vec2(8.,5.))+vec2(.5,0.)+(fract((uv)*vec2(8.,5.))-vec2(.5,0.))/grow)/vec2(8.,5.),max(0.,lod-log2(grow)-.5))
#endif
    // (strokes twice as wide, half as many fans: else a leafless crown at 60 m
    // is a mat of grey smoke; a fan thins out before it goes)
    if(bareCard&&vTree.x<5.5&&grow>1.){fa=RAMI(coord);fa.a-=smoothstep(.8,1.2,fract(vMode.z*123.6)*grow);}
    // Wet snow stands on the upper side of every bare twig: its own painting once more, moved up by the thickness of the snow.
    // (snow first and alone: a condition that is the same for all pixels is one the card can jump over)
    float colmo=0.;
    if(snowCover>.01){
    if(bareCard&&vTree.x<5.5){
      vec3 e1=dFdx(P),e2=dFdy(P),r1=cross(e2,faceN),r2=cross(faceN,e1);float q=dot(e1,r1);
      vec2 su=(r1.y*dFdx(coord)+r2.y*dFdy(coord))/(abs(q)>1e-12?q:1e-12)*max(.013,.62*sqrt(abs(q)));
      su*=min(1.,.03/max(length(su),1e-6));
      vec4 giu=grow>1.?RAMI(coord-su):textureLod(foglie,coord-su,max(0.,lod-.5));
      // (a third of the fans stay away: white above, dark below each twig takes the room of two)
      float via=snowCover*smoothstep(.74,1.,fract(vMode.z*123.6)*max(1.,grow)*1.35);fa.a-=via;giu.a-=via;
      colmo=smoothstep(0.,.14,giu.a-fa.a)*smoothstep(.35,.6,giu.a)*snowCover;
      fa.a=max(fa.a,giu.a*snowCover);
    }else if(far&&coord.y<.375){
      float k=max(0.,lod-.5);vec4 giu=textureLod(treeline,coord-vec2(0.,1.1*exp2(k)/2560.),k);
      colmo=smoothstep(-.03,.16,giu.a-fa.a)*snowCover;
    }
    }
    // Limbs, hanging sides and fillers are painted at 180 to 370 texels a
    // metre, soft within some 12 m of the eye. There the twigs of the spray
    // cell lie over them, along their own boughs, needles at true size.
    vec2 twigUV=vec2(0.),twigX=vec2(1.,0.);float twig=0.,twigL=0.;
    if(!far&&vTree.x>5.5&&lod<.5&&!(coord.y<.2&&coord.x>.5)){
      float kind=floor(fract(coord.x*2.)*4.);
      if(kind>.5){
        vec2 lx=fract(coord*vec2(8.,5.)),q=(lx-vec2(.5,0.))*1.8;float sd=lx.x<.5?-1.:1.,wide=.2;
        vec2 d=vec2(.55*sd,-.835);twigL=1.84;
        if(kind>2.5){q=(lx-vec2(.5,0.))*2.8;d=vec2(.74*sd,.67);wide=.24;twigL=2.14;}
        else if(kind<1.5){float k=floor(lx.y*4.);q=vec2(lx.x*2.,(lx.y*4.-k)*.42);sd=k+2.;d=vec2(.94,-.34);wide=.15;twigL=1.64;}
        twig=1.-smoothstep(-.9,.5,lod+(kind<1.5?.25:0.));twigL=max(0.,lod+twigL);twigX=vec2(d.y,-d.x);
        float s=2.2*dot(q,twigX)/wide,row=floor(s);
        twigUV=(floor(coord*vec2(8.,5.))-vec2(kind,0.)+vec2(.5+(s-row-.5)*wide/1.4,.1+fract(2.2*dot(q,d)/.78+hash21(vec2(row,sd)))*.557))/vec2(8.,5.);
        vec4 da=textureLod(foglie,twigUV,twigL);float on=smoothstep(.35,.6,da.a);
        fa.a+=twig*(.8*(da.a-.6)+.05);
        if(fa.b<.5){fa.g=mix(fa.g,mix(fa.g*.25,da.g*(.65+.9*fa.g),on),twig);fa.r=mix(fa.r,mix(fa.r*.6,da.r,on),twig*.8);}
      }
    }
    // (not on the dead lower boughs, which wear the bare twig cells)
    if(snowCover>.01&&!far&&vTree.x>5.5&&(cell<1.?faceN.y>.06:true)&&!(coord.y<.2&&coord.x>.5)){
      // Snow lies in ridges along the side twigs and on the upper edge of a
      // hanging bough (foglieN.a, tools/foglie.mjs drift); here and there it
      // has slid off. From below a bough keeps its needles.
      // (it changes the outline only where it closes the gaps between the
      // needles of a spray seen from above: the depth pass, which draws every
      // hidden bough too, looks it up there and nowhere else)
      bool fill=cell<1.&&fa.a<.62-.27*smoothstep(1.3,4.5,lod);
#ifdef PREPASS
      if(fill)
#endif
      {
        // Near the eye the ridges of all side twigs, filled up, made a white oak
        // leaf of every spray: there the snow lies in rounder pads over its
        // middle (the same ridges, blurred), needles stand out round them, and
        // a spray that hangs steeply carries little.
        float by=cell<1.?1.-smoothstep(2.,4.,lod):0.;
        float rib=textureLod(foglieN,coord,max(1.5+1.6*by,lod+.5)).a*(1.+.25*by),soft=.05+.05*lod;
#ifdef PREPASS
        if(rib>.2)
#endif
        heap=rib-(cell<1.?.46+.24*by:.62)-.9*by*(1.-smoothstep(.25,.8,faceN.y))+.8*(textureLod(fields,P.xz*1.7+P.y*vec2(.9,1.1),0.).g-.5)+.7*(textureLod(fields,P.xz*.47,0.).b-.5);
        // (blurred, the ridges reach the rim of the painting: a pad ended there
        // along a ruler)
        vec2 rim=abs(fract(coord*vec2(8.,5.))-.5);
        heap-=by*smoothstep(.38,.49,max(rim.x,rim.y)+.1*(rib-.5));
        pad=smoothstep(-soft,soft,heap+.35*by*(fa.a-.5))*(cell<1.?smoothstep(.06,.3,faceN.y):1.);
        if(fill)fa.a=max(fa.a,snowCover*pad*smoothstep(.2+.2*by,.42+.28*by,rib));
      }
    }
    // From some 30 m a bough is 20 to 60 pixels wide: its leaves melt into one
    // smooth lobe with a hard rim. Birch, aspen and every young tree carry an
    // open crown, so there the sky comes back between the clusters of a bough
    // and the stem behind them (thin young crowns: vGiro, vegetation.js).
    // And a bough of the middle crowns is one flat card of two metres: where it
    // crossed the stem of its own tree it cut it off along a straight line,
    // like a sawn post. So before the stem its leaves come in by clusters.
    bool gap=false;
#ifdef RAMI2
    if(false){
#else
    if(!bareCard&&vTree.x<5.5&&!(far&&coord.y<.375)){
#endif
      float slim=0.,over=0.;
      if(!far&&reach>26.&&lod>1.)slim=(vTree.x>3.5?1.:smoothstep(0.,.3,1.-vGiro))*smoothstep(26.,40.,reach)*smoothstep(1.,2.2,lod);
#ifndef FARWOOD
      // Seen from the eye the outer third of a crown is thin: the sky stands in
      // ragged holes between the leaf masses, crossed by dark twigs. The holes
      // go through all layers (they lie in the plane across the view, the same
      // for the cards of the middle crowns and the one card farther off). One
      // tree in eight is half bare already.
      vec3 dome=vTree.x<1.5?vec3(7.2,6.5,10.5):vTree.x<3.5?vec3(6.3,6.6,10.8):vec3(3.9,8.6,11.7);
      vec2 u=vFusto.yz;
      float e=length(vec2(u.x,u.y-dome.z)/dome.xy);
      float open=(smoothstep(.15,.75,e)*(.42+.08*fract(vTree.w*31.7)+.15*smoothstep(.84,.9,fract(vTree.w*57.3)))+.2*smoothstep(.85,1.1,e))*smoothstep(50.,80.,reach)*(1.-smoothstep(700.,1200.,reach));
      if(open>.1&&fa.b<.5){
        vec4 lumps=textureLod(fields,u*.135+vTree.w*vec2(7.3,3.1),max(0.,lod+(far?1.9:-1.)));
        // (whole leaves stay or go: fa.r is one number per leaf)
        gap=.5*(lumps.g+lumps.b)+.1*(fa.r-.5)<open;
        if(gap){
          // the same bough, or the same tree, without its leaves
          fa=far?textureLod(treeline,coord-vec2(0.,.625),max(0.,lod-.5)):RAMI(vec2(fract(coord.x*2.)*.5+.5,fract(coord.y*5.)*.2));
          // (every second bough is gone altogether, or their twigs add up to a grey mat)
          if(!far&&fract(vMode.z*123.6)>.45)fa.a=0.;
          slim=0.;
        }
      }
      if(vMode.x<1.9&&vFusto.x>-.3)over=(1.-smoothstep(.1,1.2,vFusto.x))*(1.-smoothstep(1.2,2.4,abs(u.x)/((vTree.x<1.5?.36:vTree.x<3.5?.3:.17)*(.95-.05*u.y)+.03)));
#endif
      if(slim+over>0.){
        float bush=grumo(fract(coord*vec2(8.,5.))*vec2(9.,5.)+floor(vMode.z*200.+.5)*vec2(7.13,12.1)+vTree.w*91.);
        fa.a-=.8*slim*(1.-smoothstep(.43,.69,bush))+smoothstep(-.1,.1,1.2*over-.1-bush);
      }
    }
#ifndef FARWOOD
    // The needle mass that fills a conifer is cut out of one painting: its
    // sides frayed, or the tree ends there along a ruler where no bough stands
    // before it.
    if(!far&&vTree.x>5.5&&cell>=2.&&abs(vFusto.y)>.4){
      vec2 lx=fract(coord*vec2(8.,5.));
      fa.a-=smoothstep(-.1,.1,1.2*smoothstep(.4,1.,abs(vFusto.y))-.1-grumo(lx*vec2(6.,24.)+floor(vMode.z*200.+.5)*vec2(3.1,17.3)+vTree.w*91.));
    }
#endif
    float edge=leafCut(fa.a,lod,aHash,step(5.5,vTree.x));
#ifdef RAMI2
    // (0 near, 1 middle, 2 card)
    int piano=far?2:vMode.x<1.9?1:0,specie=int(min(5.,vTree.x)+.5);bool pari=piano>0&&vTree.x<5.5&&snowCover<.5;
    if(pari)edge+=(PARI[specie*2+piano-1].w-1.)/max(fwidth(fa.a),1e-4);
#endif
    // (a far card keeps the limbs, baked brighter than its twigs, as lines down
    // to the last pixel)
    bool fines=vTree.x<5.5&&(bareCard||far&&coord.y<.375||gap);
    if(fines){
      float twigs;
      if(far){
        float k=clamp(lod-.5,0.,3.),g0=.3-.014*k-.03*snowCover;
        float cov=smoothstep(g0,g0+.08-.007*k,fa.g)*smoothstep(.45-.017*k-.1*snowCover,.75-.033*k-.12*snowCover,fa.a);
        twigs=(cov-.5)/max(fwidth(cov),.02);
      }else{
        twigs=(fa.a-.74+.12*snowCover)/max(fwidth(fa.a),1e-4);
      }
      // (dithered no wider than the edge of a leaf: while you drive the pattern
      // stands still on the screen, only a photo averages it)
#ifdef FILI
      edge=mix(edge-aHash*.8,twigs,far?1.:smoothstep(.4,1.6,lod));
#else
      edge=mix(edge,twigs+aHash*.8,far?1.:smoothstep(.4,1.6,lod));
#endif
    }
    float sp=vTree.x,seed=fa.r,wood=fines?1.:smoothstep(.5,.62,fa.b),ramp=min(1.,fa.b*2.5);
    bool conif=sp>5.5;
    // leaves already down: some trees keep all, some a good half, the top
    // goes first; twigs and the dark inside show through the gaps
#ifdef RAMI2
    // (a bough of the middle crown is painted at 3.7 mm a texel, a twig at 2.1: counted in
    // the pixels of a leaf, or the same leaves were lit in two ways side by side)
    float near=far?0.:1.-smoothstep(2.2,4.,lod+(vTree.x<5.5&&vMode.x<1.9?.8:0.));
#else
    float near=far?0.:1.-smoothstep(2.2,4.,lod);
#endif
    float loss=conif?0.:max(.36*snowCover,.42*smoothstep(.3,1.,fract(vTree.w*9.17))*(.45+.55*vTree.z));
    // a spray on its way round to the other side (turned) goes leaf by leaf
    if(vGiro<.999&&!far){loss=max(loss,1.02-vGiro);if(vGiro<.02)discard;}
    edge-=loss*(1.-near)*(far?.2:.32)/max(fwidth(fa.a),1e-4);
#ifdef FILI
    // A twig before the sky by dots was a row of dashes, others in every frame: it says what
    // share of the pixel it fills, and the resolve (reconstruct.js thin) mixes so much of it.
    if(fines&&passId<.5){filo=clamp(edge*1.25+.5,0.,1.);edge=filo-.1;}
#endif
    // a spray seen edge-on is a hard streak: gone below some ten degrees, in
    // a narrow band, so that no wide share of a crown stands half transparent
    // (sooner close to the eye, where boughs keep still and would smear)
#ifdef RAMI2
    // (twigs are folded and stand every way: the half that is seen edge-on can go)
#define RADENTE mix(.36,.2,smoothstep(9.,26.,reach))
#else
#define RADENTE .2
#endif
#ifndef EQUAL
    // (the colour pass draws where the depth is its own: what the depth pass
    // kept is there. Tested again, a rounding apart, it left black specks.)
    if(!far&&pezzo(fract(seed*7.3+vMode.z*61.+vTree.w*17.)))discard;
    if(edge<0.||wood<.5&&seed<loss*near||!far&&dot(faceN,V)<(conif?mix(.25,.13,smoothstep(7.,20.,reach)):RADENTE)+.1*aHash)discard;
#endif
    float qc=fallCode*17.7778;
    // dead fir: the needles are gone
    if(conif&&qc>=7.&&wood<.5)discard;
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
#if defined(RAMI2)&&defined(LEGGERO)
    // (the light game reads one picture for a leaf: the crown of a card is a dome)
    vec4 fb=vec4(.5,.5,.72,.5);
    if(far){vec3 d=normalize(vec3((fract(coord.x*4.)-.5)*2.6,(fract(coord.y*8.)-.58)*2.2,.75));fb=vec4(d*.5+.5,clamp(.3+.55*length(d.xy)+.15*d.y,0.,1.));}
#elif defined(RAMI2)
    vec4 fb=far?texture2D(impostorN,dove,-.5):texture2D(foglieN,coord,-.5);
#else
    vec4 fb=far?texture2D(impostorN,coord,-.5):texture2D(foglieN,coord,-.5);
#endif
    if(twig>0.){vec4 db=textureLod(foglieN,twigUV,twigL);fb.rg=mix(fb.rg,.5+(db.r-.5)*twigX+(db.g-.5)*vec2(-twigX.y,twigX.x),twig);fb.b=mix(fb.b,.4*fb.b+.75*db.b,twig);}
    float a,inner;vec3 nb,nl;
    if(far){
      // tile frame: x right, y up, z to the eye
      vec3 tn=fb.xyz*2.-1.;vec2 fw=normalize(N.xz);
      a=fb.a;
#ifdef FARWOOD
      tn.x*=vMode.z; // mirrored crowns (lontano.js)
#endif
      nb=safeNorm(vec3(fw.y*tn.x+fw.x*tn.z,tn.y,-fw.x*tn.x+fw.y*tn.z));
      // the lower half of a crown stands in its neighbours' shade
      // (half of the leaves in a spray stand in the shade of the others, on a
      // card as in the crown beside the road: means measured on foglie-n)
      a=min(1.,a*1.18)*mix(1.,mix(.05,1.,smoothstep(.3,.9,vMode.y)),away);inner=.46*mix(1.,mix(.25,1.,smoothstep(.25,.85,vMode.y)),away);
#ifdef RAMI2
      // (against the light the patches of a painted maple or oak stood out twice as hard as
      // those of its mesh, where one sees through to the sunlit leaves on the other side; the
      // painting knows only the side that faces us: measured, vivaio.mjs)
      if(sp<3.5)nb=safeNorm(nb-V*(dot(nb,V)*(sp>1.5?.95:.6)*smoothstep(-.1,.6,-dot(V,sun))));
#endif
      nl=nb;
    }else{
      nb=normalize(N);a=vMode.y;inner=fb.b;
      // The middle crowns wear the whole boughs, painted darker inside than the
      // sprays of the near ones: as an outer shell they get the same light.
      if(vMode.x<1.9)inner=min(1.,inner*(sp<1.5?1.28:sp<2.5?1.6:sp<3.5?1.4:1.12));
      // leaf normal: the opening of the crown bent by the blade's own tilt
      vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 du1=dFdx(coord),du2=dFdy(coord);
      vec3 r1=cross(dp2,nb),r2=cross(nb,dp1);
      vec3 Tg=r1*du1.x+r2*du2.x,Bg=r1*du1.y+r2*du2.y;
      float sc=inversesqrt(max(1e-24,max(dot(Tg,Tg),dot(Bg,Bg))));
      if(sp>5.5)nl=normalize(nb*.75+(Tg*(fb.r-.5)+Bg*(fb.g-.5))*sc*1.9);
      else{
        // a blade has its own angle: the card's plane and the tilt drawn on it
        vec2 t2=(fb.rg-.5)*2.;
        vec3 F=faceN*(dot(faceN,nb)<0.?-1.:1.);
        nl=normalize((Tg*t2.x+Bg*t2.y)*sc*1.25+mix(F,nb,.3)*sqrt(max(.06,1.-dot(t2,t2))));
#ifdef RAMI2
        // (the wind: each leaf about its own stalk, vento.js)
        if(near>.01&&wood<.5)nl=ventoFlutter(nl,fa.r,sp,near*(1.-wood));
#endif
      }
    }
    // A crown without leaves hardly shades itself, it is open to sun and sky
    // right through. Lit like a full one it stood nearly black before the sky.
    bool naked=fines;
    // (not the twigs in the gaps of a full one: pale, they hung in it like smoke)
    float shut=a;
    // (in snow it is white and needs its shade: lit all over a slope had no crowns)
    if(naked&&!gap){a=mix(a,1.,far?mix(.72,.1,snowCover):mix(.5,.14,snowCover));inner=mix(inner,1.,far?mix(.6,.08,snowCover):mix(.4,.12,snowCover));}
    float expo=smoothstep(.0,.72,a),top=vTree.z,turned=0.,thin=1.;
    // A wood that stands in the sun, seen across the light or with the sun
    // behind the eye: beyond some 60 m its crowns turned into paint, evenly
    // lit and pure in colour. What holds a crown together there are the gaps
    // between its leaf masses and their undersides; both are in the picture
    // (opening of a far card, inner shade of a middle bough), only the light
    // drowned them. Against the light crowns glow, that stays as it is.
#ifdef RAMI2
    // (the new crowns have these gaps: what is left is the shade between the trees of a
    // slope, far beyond the change from mesh to card)
    float front=conif||naked?0.:smoothstep(130.,420.,reach)*
#else
    float front=conif||naked?0.:smoothstep(45.,85.,reach)*
#endif
      (1.-smoothstep(500.,1100.,reach))*smoothstep(-.34,-.12,dot(V,sun))*(1.-snowCover)*smoothstep(.4,1.3,dot(keyLight,vec3(.3,.59,.11)));
    // (past some 400 m the air does half of it)
    float hazy=smoothstep(250.,480.,reach),pale=front*(1.-.75*hazy);front*=1.-.45*hazy;
#ifdef LEGGERO
    float zone=.5+.22*sin(P.x*.31+vTree.w*40.)*sin(P.z*.27+P.y*.4);
#else
    float zone=textureLod(fields,P.xz*.043+P.y*vec2(.031,.047)+vTree.w*7.,0.).r;
#endif
    vec3 c;
    // blades of 6 to 14 cm are about 40 texels across
    float crisp=near;
    if(conif){
      c=needlePigment(sp,seed,expo,.55*(1.-smoothstep(.04,.2,a))*step(.45,hash21(floor(P.xz*2.1)+floor(P.y*2.7))));
      thin=.2;
      // A closed stand of conifers drinks the light between its spires; the
      // open plumes of a white pine keep more of it than hemlock and fir.
      if(far){c*=mix(vec3(1.),sp>7.5?vec3(.79,.72,.5):sp<6.5?vec3(.92,.87,.66):vec3(1.,1.,.88),away);c=mix(lontananzaAghi(c,reach),c,snowCover);}
#ifdef RAMI2
      c=ventoArgento(c,sp); // a gust shows the white side of the needles (vento.js)
#endif
    }else{
#ifdef RAMI2
      if(!far)ramoTinta=fract(vMode.z*123.6);
#endif
      c=leafPigment(sp,fallCode,seed,ramp,expo,top,zone,vTree.w,crisp,turned);
#ifdef RAMI2
      // the back of a leaf is dull and paler (far off, the mean of both sides)
      c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.2,1.04,.74),.26*mix(.5,step(dot(nl,V),0.),crisp));
      // a gust turns leaves over: the paler wave that runs through a wood
      c=ventoRovescio(c,seed,sp,crisp);
#endif
      // Leaves, twigs and the shade between them blend with the distance: a
      // slope is darker and less colourful than a single leaf, its greens olive.
      // (by distance, so the planted trees and the far slopes meet unseen)
      if(far)c=mix(c,mix(dot(c,vec3(.3,.59,.11))*vec3(1.16,.98,.58),c,.72)*.9,away);
      c=lontananza(c,reach)*(1.-.4*snowCover); // (scarlet goes to rust, distanza.js; a leaf with snow on it is wet: the same colour, darker)
      // an oak that keeps its leaves in the snow wears them dry, leather brown
      // (maple, birch and aspen glow on through the snow, a little dulled by the frost)
      if(snowCover>.01)c=mix(c,mix(vec3(.17,.08,.035),vec3(.28,.155,.075),fract(seed*29.3))*(.75+.5*seed),(sp<1.5?.85:.2)*snowCover);
      // In one mass of leaves the outer, sunlit ones are paler and yellower, those
      // inside it darker and purer in colour.
      if(.85>0.&&!naked){
        float shell=(far?smoothstep(.12,.7,fb.a):smoothstep(.15,.8,fb.b))*mix(.6,1.,smoothstep(-.4,.6,dot(nb,sun)));
#ifdef RAMI2
        c*=mix(vec3(1.),mix(vec3(.86,.74,.6),vec3(1.05,1.14,1.1),shell),.6);
#else
        c*=mix(vec3(1.),mix(vec3(.86,.74,.6),vec3(1.05,1.14,1.1),shell),.85*smoothstep(50.,80.,reach));
#endif
      }
      if(front>0.){
        // lime leans to gold, yellow is less pure than a single leaf
        float q=c.g/max(c.r,1e-3);
        c=mix(c,c*vec3(1.1,.8,.9),.6*pale*smoothstep(.62,.85,q)*(1.-smoothstep(1.3,1.7,q)));
        c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.18*pale*smoothstep(.42,.6,c.g/max(c.r,1e-3)));
      }
    }
    float al=2.*fa.g;
    if(conif)al*=mix(.45,1.12,sat(al));
    c*=al*(.9+.2*abs(vMode.z)*(far?1.:.5));
    if(!conif)c=min(c,vec3(.55));
    c=mix(c,(naked?gap?vec3(.1,.087,.075):far?mix(vec3(.148,.126,.108),vec3(.088,.074,.066),snowCover):mix(vec3(.27,.228,.195),vec3(.092,.074,.062),snowCover):
#ifdef RAMI2
      far&&!conif?FUSTO[specie]*(1.-(specie>3?.22:.27)*damp*rainCloud*(1.-snowCover)):
#endif
      sp>3.5&&!conif?vec3(.21,.17,.15):vec3(.17,.145,.125))*(.5+fa.g),wood);
#if defined(RAMI2)&&!defined(FARWOOD)&&(PARTE==0||PARTE==4)
    // The pole of a card has bark as well, or it stood on a lawn like a pillar: ribs along oak and
    // maple, dashes across a birch, clouds on a beech; dark where it stands in the grass.
    if(far&&!conif&&wood>.5&&reach<150.){
      vec2 q=vFusto.yz+vTree.w*vec2(37.,91.),f=sp>3.5?vec2(.5,2.1):sp>.5&&sp<1.5?vec2(.9,.6):vec2(1.7,.19);
      vec4 v=textureLod(fields,q*f,max(0.,log2(reach*.17*max(f.x,f.y))));
      float b=sp>3.5?1.12-.8*smoothstep(.56,.68,v.g):.55+.9*v.r;
      c*=mix(1.,b,1.-smoothstep(80.,150.,reach))*mix(.5,1.,smoothstep(.65,1.15,vFusto.z));
    }
#endif
    float tissue=1.-wood;
    if(snowCover>.01){
      // snow lies on what faces the sky and is open to it
      // (far leafless crowns: by the closed crown, else a slope is one white sheet)
      float lies=naked?far?mix(shut,a,.4):mix(a,1.,.6):a,open=sat(lies+3.*lies*(1.-lies)*nb.y);
      float up=conif?.55+.45*nl.y:.35+.65*nl.y;
      float grain=textureLod(fields,P.xz*.31+P.y*vec2(.23,.17),0.).r;
      float load=smoothstep(.36,.62,up*open*1.15+.35*(grain-.5)+.25*(fb.a-.5)+(conif?.16*seed:far&&!naked?.75*snowCover-.8125:.1));
      if(conif&&!far){
        load=pad*smoothstep(.15,.45,.3+.75*open);
        if(load>.01){
          // the relief of the ridges, some 6 cm high
          vec3 q1=dFdx(P),q2=dFdy(P),g1=cross(q2,faceN),g2=cross(faceN,q1);float det=dot(q1,g1),hh=.07*clamp(heap+.2,0.,.8);
          vec3 top=normalize(abs(det)*faceN-sign(det)*(dFdx(hh)*g1+dFdy(hh)*g2)+1e-9*faceN);
          if(cell>=1.)top=normalize(top+vec3(0.,.8,0.));
          nl=normalize(mix(nl,top,load));
          inner=mix(inner,.62+.38*smoothstep(-.05,.3,heap),load);
        }
      }
      if(naked){
        // white above, dark below: that line is all one sees of a bare wood in snow
        load=colmo*(far?.35+.65*smoothstep(.1,.5,open):.55+.45*open);nl=normalize(mix(nl,vec3(0.,1.,0.)+.35*faceN,.8*colmo));
      }else if(!conif&&!far){
        // Leaves carry it in pads a hand wide, on the upper rim of every tuft and as caps on the shoulders of the crown;
        // their undersides and the inside keep their colour.
        vec3 e1=dFdx(P),e2=dFdy(P),r1=cross(e2,faceN),r2=cross(faceN,e1);float q=dot(e1,r1),k=max(lod,3.5);
        vec2 su=(r1.y*dFdx(coord)+r2.y*dFdy(coord))/(abs(q)>1e-12?q:1e-12)*max(.1,1.6*sqrt(abs(q)));su*=min(1.,.05/max(length(su),1e-6));
        float rim=textureLod(foglie,coord-su,k).a-textureLod(foglie,coord+su,k).a,clot=textureLod(fields,P.xz*.3125+P.y*.0625,0.).g+textureLod(fields,vec2(P.x-P.z,P.y*1.5)*.25,0.).g-1.;
        load=smoothstep(.3,.4,.375*rim+.35*a*(.6+.6*nb.y)+1.3*clot+.3*V.y+.75*snowCover-.6875)*smoothstep(-.6,-.1,nb.y+.5*rim);
      }
      if(!conif&&!naked){
        // The storm came from one side: there the crown is white, in its lee half of the tufts have kept their colour.
        float lee=dot(nb.xz,vec2(.887,.462)),ciuffo=textureLod(fields,P.xz*.47+P.y*vec2(.31,.43),0.).b;
        load*=1.-.94*smoothstep(-.3,.45,lee)*smoothstep(.45,.53,ciuffo+.05*lee);
      }else load*=snowCover; // (a leaf's cap grows with the snow, by its threshold: half a white over scarlet is pink)
      // (blue hollows between the side twigs: without them a pad is white paper.
      // A bare twig is white above and dark below: all white, a crown was a sheet)
      c=mix(c,mix(vec3(.755,.857,1.),vec3(.72,.755,.79),rainCloud)*(conif&&!far?mix(vec3(.6,.67,.8),vec3(1.),smoothstep(.2,.65,fb.a)):vec3(1.)),load*(conif?.92:naked?far?.78:.9:far?.8:.93));
      tissue*=1.-load;turned*=1.-load;thin*=1.-.6*load;
    }
    // (four shadow samples: the soft edge of 28 is for the road, on leaves it is lost)
    shadeLite=true;
    float sh=surfaceLight(P+sun*vTree.y,vec3(0.,.6,0.));
    col=conif?crownLight(c,a,nb,nl,inner,tissue,thin,sh,V):leafLight(c,a,nb,nl,inner,tissue,sh,V,crisp);
#ifdef RAMI2
    if(pari)col*=mix(PARI[specie*2+piano-1].rgb,vec3(1.),wood);
#endif
    if(front>0.){
      float open=(far?smoothstep(.12,.55,fb.a):smoothstep(.08,.55,fb.b))*mix(.7,1.,smoothstep(-.7,.3,nb.y)),lit=sh*smoothstep(0.,.5,a+3.*a*(1.-a)*dot(nb,sun));
      // (far cards of maple and oak took twice the sun of the same tree nearer by)
#ifdef RAMI2
      float most=1.;
#else
      float most=far?sp>3.5?.93:.76:sp>3.5?.95:1.;
#endif
      // Measured against the sun: yellow gives up half of its light, a dark red
      // next to nothing (one factor for all left the reds brown).
      float hell=most*dot(col,vec3(.3,.59,.11))/dot(keyLight,vec3(.3,.59,.11));
      float deep=mix(.35,1.,smoothstep(.04,.2,dot(c,vec3(.3,.59,.11))));
      col*=mix(1.,mix(1.,most*mix(1.,mix(far?.3:.4,1.,open),deep),lit)/(1.+6.*hell),front);
    }
    // At sunset the tops look over the wood into the bright western sky, the
    // road does not: gold above, cool shade below.
    if(dusk>.01)col+=c*airToward*(.45*dusk*dusk*smoothstep(.2,.95,vTree.z)*(.4+.6*sat(.5+.5*dot(nb,normalize(vec3(sun.x,.3,sun.z)))))*(.35+.65*inner));
    // waxy glint of blades toward the sun, and the sky on wet ones
    float soak=damp*rainCloud*(1.-snowCover);
    vec3 nf=dot(nl,V)<0.?-nl:nl;
#if defined(RAMI2)&&!defined(LEGGERO)
    // (the skin of the new leaves has its glint in leafLight)
    if(!far&&conif)
#else
    if(!far)
#endif
    col+=keyLight*(pow(sat(dot(nf,normalize(sun+V))),40.)*(.06+.12*damp*step(.5,terrainLightRect.w))*tissue*sh*a*(1.-rainCloud));
    float Lc=dot(col,vec3(.3,.59,.11));
    col=max(vec3(0.),mix(vec3(Lc),col,1.+.25*soak))*(1.-.12*soak);
    // the air within a slope of trees: blue shade between the crowns
    if(far)col=mix(col,bounce*.5,.15*smoothstep(350.,1900.,reach));
    // (3 km away a crown is a few pixels: at full light it is a bright bead on a
    // dark floor, and lighter than the painted woods behind it)
    if(far)col*=1.-.26*smoothstep(2600.,4200.,reach);
#ifndef FARWOOD
    // every tree has a tint of its own, but not its snow: some stood there pink
    if(snowCover>.01)col*=mix(vec3(1.),dot(Vcolor,vec3(.3,.59,.11))/max(Vcolor,vec3(1e-3)),snowCover);
#endif
  }
#endif
`

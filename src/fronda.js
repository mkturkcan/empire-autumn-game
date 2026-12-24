// Fronda • leaves, needles, twigs and bark of the light game (leggero.js): one short fragment program for the trees and
// one for the far crowns. The long one (fogliame.js, aghi.js, corteccia.js) has 128,000 letters; Microsoft's compiler
// takes 10 to 20 seconds for each of its three versions, and on a first visit the player waits for all of that. This one is
// linked in one. The cut of the leaves, their pigments, the light on them and the measured numbers are taken from
// those modules by name, so a crown keeps its shape and colour; left out are the tilt of single leaves, the leaf shadows
// inside a crown, the relief of the needles, snow in ridges and everything below a pixel at this size.
// What a crown of the middle mesh and a card have to be multiplied with to be as bright and as full as the near tree (x y z light, w cover), and the bark on a card.
import {distanzaGLSL} from './distanza.js'
import {PESO,neveAghiGLSL} from './aghi.js'
import {contorni,lite,rich} from './leggero.js'
import {tondoGLSL,scorzaBase} from './corteccia.js'
export const parita=/*glsl*/`#ifdef LEGGERO
#define APERTO(a) mix(.62,1.,a)
const vec4 PARI[12]=vec4[12](
vec4(0.742,0.82,0.836,0.6),vec4(0.511,0.526,0.612,0.855),vec4(0.793,0.808,0.853,0.67),vec4(0.505,0.461,0.616,0.601),vec4(0.794,0.824,0.752,0.946),vec4(0.396,0.463,0.495,0.854),vec4(0.89,0.893,0.795,0.896),vec4(0.444,0.609,0.692,0.634),vec4(1.144,1.167,1.209,0.993),vec4(0.504,0.54,0.686,0.867),vec4(1.06,1.096,1.087,0.923),vec4(0.498,0.498,0.682,0.845));
const vec3 FUSTO[6]=vec3[6](
vec3(0.146,0.12,0.078),vec3(0.25,0.195,0.136),vec3(0.207,0.178,0.118),vec3(0.186,0.131,0.082),vec3(0.334,0.302,0.248),vec3(0.328,0.316,0.22));
#else
#define APERTO(a) (a)
const vec4 PARI[12]=vec4[12](
vec4(0.884,0.985,1.001,0.6),vec4(0.774,0.744,0.816,0.6),vec4(0.892,0.94,1.042,0.789),vec4(0.639,0.569,0.778,0.6),vec4(0.904,0.954,0.925,0.975),vec4(0.642,0.591,0.657,0.771),vec4(0.985,1.001,0.982,0.949),vec4(0.484,0.629,0.703,0.652),vec4(0.956,0.971,0.931,1.031),vec4(0.789,0.806,0.815,0.854),vec4(0.955,0.976,0.936,0.975),vec4(0.743,0.7,0.891,0.865));
const vec3 FUSTO[6]=vec3[6](
vec3(0.149,0.125,0.085),vec3(0.353,0.317,0.258),vec3(0.191,0.169,0.116),vec3(0.196,0.154,0.115),vec3(0.462,0.432,0.388),vec3(0.443,0.438,0.326));
#endif
`
// The same for the strong Mac, whose painted crowns have single leaves (grano): measured against the near tree with the light of fronda-ricca.js at 2300 x 1294.
// Of a card w is the measure of its density; LONTA is what its cover is multiplied with, in the old way, from where on a leaf is less than a point.
export const paritaRicca=/*glsl*/`#define APERTO(a) (a)
const vec4 PARI[12]=vec4[12](
vec4(0.861,0.953,0.963,0.525),vec4(0.836,0.796,0.84,0.485),vec4(0.934,0.972,1.031,0.785),vec4(0.641,0.569,0.76,0.534),vec4(0.948,0.994,0.934,0.953),vec4(0.669,0.624,0.715,0.907),vec4(1.028,1.02,0.991,0.92),vec4(0.495,0.613,0.803,0.754),vec4(0.946,0.954,0.895,1.045),vec4(0.834,0.804,0.718,0.852),vec4(0.96,0.971,0.893,0.97),vec4(0.677,0.638,0.753,0.823));
const vec3 FUSTO[6]=vec3[6](
vec3(0.182,0.146,0.093),vec3(0.388,0.336,0.256),vec3(0.229,0.195,0.125),vec3(0.237,0.179,0.124),vec3(0.492,0.445,0.376),vec3(0.498,0.446,0.304));
const float LONTA[6]=float[6](.6,.63,.855,.73,.86,.855);
// A tree keeps its leaves on the way (tools/livelli.mjs WAYS): in the small pictures of its texture a bough has fewer and fewer points over the cut, and an oak that was full at 30 m
// had half of its leaves at 64 and a third at 130. RADE: what is added to the alpha of a bough there, in place of w above. PRESSO: a painted crown up to 130 m from the eye, where
// the real tree has just been; it goes over into the row above by 420, which fits the far slopes.
// VERSI: how much more light a bough gets with the sun behind the eye than against it, to be as bright as the leaves it stands for from both sides.
const float RADE[6]=float[6](-.2,-.07,-.005,-.015,.085,-.01),VERSI[6]=float[6](.07,.05,.07,.085,.03,0.);
const vec4 PRESSO[6]=vec4[6](
vec4(1.21,1.14,1.015,0.93),vec4(0.781,0.645,0.686,0.878),vec4(0.931,0.906,0.846,1.01),vec4(0.573,0.65,0.75,0.835),vec4(0.86,0.835,0.697,0.95),vec4(0.743,0.7,0.768,0.97));
vec4 dipinta(int k,float via){return mix(PRESSO[k],PARI[k*2+1],smoothstep(130.,420.,via));}
`
// A painted crown knows where its leaf masses are and not its leaves: from 60 m on it was a smooth cloud of one colour with the outline of cut paper. The numbers
// of leaves thrown on each other (raggio, fronda-ricca.js) lie over it. A leaf is there if its number is below the density of the mass around it, and what
// makes it a leaf goes with the same number: in the sun or behind another one, its slope, its colour. The pattern hangs on the picture of the crown.
// x: number, y: a second one, z: of the clump. chiomaAlfa: the picture's alpha with these leaves; k: how much of it is leaves, D: measure of the density.
export const granoGLSL=/*glsl*/`
vec4 grano(vec2 uv,float lod,float pick,float sp){
  vec2 q=uv*vec2(4.,8.)*(sp<1.5?vec2(17.37,19.37):sp<3.5?vec2(18.54,19.09):vec2(16.42,22.58))*.4762+pick*vec2(7.3,3.1); // (a tile is 2.1 m)
  float l=max(0.,lod+2.46);
  vec3 f=textureLod(foglie,(vec2(5.,0.)+(32.+448.*fract(q))/512.)*vec2(.125,.2),min(l,5.8)).rgb;
  // (a coarse mip holds the mean of a few leaves: they are drawn apart again. No number of nothing: such leaves hung in the clear sky)
  return vec4(max(.07,.5+(1.37+.16*l)*(.65*f.r+.35*f.g-.482)),.5+(1.+.15*l)*(f.b-.5),f.g,0.);
}
float granoFin(float lod){return 1.-smoothstep(2.2,3.6,lod);} // (200 to 540 m)
float chiomaAlfa(vec4 fa,float lod,float n,float k,float D){
  float A=textureLod(treeline,coord,lod+1.7).a;
  return mix(fa.a,.5+1.6*(A*D-n)-.6*(1.-smoothstep(0.,.15,A)),k);
}
`
// The same for the needle trees: hemlock, white pine, balsam fir, spruce. x light between the needles, y turned to the eye, z light of the sky (middle), w cover.
export const aghiPari=/*glsl*/`const vec4 FOLTO[4]=vec4[4](vec4(1.81,.395,1.055,1.7),vec4(1.22,.15,1.57,1.7),vec4(2.7,.07,1.,1.7),vec4(2.83,.075,1.,1.17));
const vec4 LONTANO=vec4(.07,.12,.3,.3);
const vec4 CARTA[4]=vec4[4](vec4(.2,1.71,2.38,1.23),vec4(.34,-.03,1.05,1.16),vec4(.24,1.66,2.35,.935),vec4(.23,2.04,2.33,1.26));
`
// <<< copied by a trial script
export const presi=/*glsl*/`
bool pezzo(float n){return passId<.5&&abs(keep)<.99999&&(keep<0.?n>=-keep:1.-n>=keep);}
float texelLod(vec2 tc){return .5*log2(max(1e-6,max(dot(dFdx(tc),dFdx(tc)),dot(dFdy(tc),dFdy(tc)))));}
float leafCut(float a,float lod,float aHash,float fine){
  float cut=fine>.5?.5-.27*smoothstep(1.3,4.5,lod):.5-.045*smoothstep(.5,2.,lod)-.06*smoothstep(3.5,5.5,lod);
  return (a-cut)/max(fwidth(a),1e-4)+aHash*.8;
}
vec4 ramo(vec2 uv,float lod,float grow){
  vec2 g=uv.x<.625?vec2(16.,10.):vec2(8.,5.),q=uv*g;
  return textureLod(foglie,(floor(q)+vec2(.5,0.)+(fract(q)-vec2(.5,0.))/grow)/g,max(0.,lod-log2(grow)-.5));
}
float grumo(vec2 p){
  vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
}
float spina(vec2 uv,float v,float m,float lod){
  // Tips of twigs and needles, slanting off on both sides of the wood and two points wide: from some metres on the picture of a bough holds only their mean, and the cut had the smooth outline of paper.
  float l=max(0.,lod-.1),o=floor(l),f=smoothstep(.15,.85,l-o);vec2 t=vec2(uv.x*4096.,abs(v)*m)*exp2(-o),c=vec2(t.x+t.y,t.x-t.y)*vec2(.16,.5)+step(0.,v)*vec2(17.,5.);
  return sat((mix(grumo(c),grumo(c*.5+7.3),f)-.5)*1.7+.5)-.5;
}
`+parita+/*glsl*/`float ramoTinta=.5,neveLuce=1.; // neveLuce: how high in its pad of snow a point lies, 1 on top and 0 at its foot
`+neveAghiGLSL+/*glsl*/`// On leaves it lies in small clots: along the upper edge of a tuft and here and there on top of it. On bare twigs: along their upper side.
float neveCiuffi(vec2 uv,bool rami,float pick,float lod,float seed){
  vec2 m=rami?vec2(.5,.0012):vec2(2.5,.0045);float k=max(lod,m.x),rim=textureLod(treeline,uv,k).a-textureLod(treeline,uv+vec2(0.,m.y),k).a;
  if(rami)return smoothstep(0.,.40625,rim);
  neveLuce=mix(smoothstep(-.1,.5,rim+.5*(seed-.5)),.75,smoothstep(2.75,4.5,lod));
  // Seen large, a grain no wider than a hand, denser along the rims: a patch of a metre with a clean edge is a hole with the sky behind it. Where the
  // grain gets smaller than a point, its mean.
  float base=.42*rim+textureLod(fields,vec2(fract(uv.x*4.)-.5,fract(uv.y*8.))*vec2(7.,11.)+pick*vec2(7.5,3.125),lod).g-.5;
  return mix(sat(.13+.8125*base),smoothstep(.2,.5,base+1.3125*(grumo(uv*vec2(560.,1300.)+pick*61.)-.5)+.6875*(seed-.5)+.03),1.-smoothstep(.59375,2.25,lod));
}
// On the leaves close by, as in the full game (fogliame.js): along the upper rim of every tuft and here and there on its shoulders, leaf by leaf; undersides and
// the lee of the storm keep their colour. (By slope alone a spray that lies flat was one white cut-out of leaves, a metre wide.) c1 .. e2: slopes of coord and P.
float neveFoglie(vec2 uv,vec2 c1,vec2 c2,vec3 e1,vec3 e2,vec3 F,vec3 nb,float a,float lod,float leaf){
  vec3 r1=cross(e2,F),r2=cross(F,e1);float q=dot(e1,r1),k=max(lod,3.5),lee=dot(nb.xz,vec2(.875,.46875));
  vec2 su=(r1.y*c1+r2.y*c2)*(q/max(q*q,1e-24)*max(.1,1.625*sqrt(abs(q))));su*=min(1.,.05/max(length(su),1e-6));
  float rim=textureLod(foglie,uv-su,k).a-textureLod(foglie,uv+su,k).a,clot=textureLod(fields,P.xz*.3125+P.y*.0625,0.).g+textureLod(fields,vec2(P.x-P.z,P.y*1.5)*.25,0.).g-1.;
  return smoothstep(.3,.4,.375*rim+.35*a*(.6+.6*nb.y)+1.3*clot+.1*(leaf-.5)+.75*snowCover-.6875+.3*(cameraPosition.y-P.y)/length(cameraPosition-P))*smoothstep(-.6,-.1,nb.y+.5*rim)*(1.-.9375*smoothstep(-.3,.4375,lee)*smoothstep(.4375,.53125,textureLod(fields,P.xz*.46875+P.y*vec2(.3125,.4375),0.).b+.05*lee));
}
// Snow on the ground sends the light up again: the shaded side of a bough is a cold grey green then, not black. And snow in the shade is grey, not the blue of the sky.
vec3 neveOmbra(vec3 col,vec3 c,vec3 nl,float inner,float a,float sh,float pad){
  col+=c*(1.-pad)*snowCover*(bounce*vec3(.84375,1.,1.1875)*(.8125-.25*nl.y)+keyLight*.02)*(.25+.75*inner)*(.40625+.59375*a);
  return mix(col,dot(col,vec3(.3,.59375,.11))*vec3(.9375,1.,1.0625),.59375*min(1.,pad)*(1.-.75*sh*(1.-rainCloud)));
}
vec3 neveTinta(float g){return mix(vec3(.59375,.6875,.875),vec3(1.),neveLuce)*(.71875+.5625*g);} // g: light and dark of the picture, .5 on average
// Fresh snow on needles: in the sun it throws more light from pad to pad than anything else in a crown.
vec3 neveColore(float inner,float sh){return vec3(.8125,.8125,.96875)*mix(1.125,1.50,sh)*mix(vec3(.6875,.75,.875),vec3(1.),smoothstep(.1,.6875,inner+.2))*mix(vec3(.59375,.6875,.875),vec3(1.),neveCima);}
vec3 leafHue(float h){
  vec3 c=mix(vec3(.072,.11,.028),vec3(.235,.235,.045),smoothstep(.02,.2,h));
  c=mix(c,vec3(.53,.37,.06),smoothstep(.16,.36,h));
  c=mix(c,vec3(.53,.205,.042),smoothstep(.38,.58,h));
  c=mix(c,vec3(.42,.075,.022),smoothstep(.6,.82,h));
  return mix(c,vec3(.215,.034,.02),smoothstep(.85,1.,h));
}
${distanzaGLSL}vec3 leafPigment(float sp,float code,float seed,float ramp,float expo,float top,float zone,float tree,float crisp,out float turned){
  float qc=code*17.7778,h=clamp(fract(qc)*1.0204,0.,1.),brown=floor(qc)/7.;
  bool sugar=sp>1.5&&sp<2.5;
  float spread=sp<.5?.3:sp<1.5?.2:sugar?.4:sp<3.5?.26:.18;
  float grad=sp<.5?.34:sp<1.5?.24:sugar?.56:sp<3.5?.28:.16;
  float hl=.03+.96*h+(seed-.5)*(spread+.1)+(ramoTinta-.5)*.2+(ramp-.4)*.3+grad*1.3*(.5*expo+.5*top-.5)+(zone-.5)*(sugar?.7:.42);
  if(sp>3.5)hl=min(hl,sp>4.5?.47:.4);
  hl=clamp(hl,.02,1.);
  vec3 c=leafHue(hl);
  float br=sp>.5&&sp<1.5?max(brown,.55):brown;
  br=min(1.,br+.5*step(.86,fract(ramoTinta*7.3)));
  vec3 rust=sp>.5&&sp<1.5?mix(vec3(.36,.21,.075),vec3(.29,.12,.04),hl):mix(vec3(.27,.14,.05),vec3(.23,.075,.03),hl);
  c=mix(c,rust,br*(.3+.5*seed)*smoothstep(.1,.42,hl));
  float vivid=smoothstep(.8,.92,fract(tree*7.31)),mute=(1.-vivid)*(.06+.3*fract(tree*3.77));
  c=mix(c,c*c*vec3(2.5,3.4,5.)+c*.1,vivid*.4);
  c=mix(c,dot(c,vec3(.3,.59,.11))*mix(vec3(1.2,1.05,.3),vec3(1.7,.78,.3),smoothstep(.2,.7,hl)),mute);
  float dry=.05+.2*fract(tree*5.13)*(1.-vivid)+.25*br;
  float dead=mix(dry,smoothstep(1.-dry-.05,1.-dry+.05,fract(seed*13.7)),crisp);
  c=mix(c,mix(vec3(.17,.085,.04),vec3(.33,.21,.11),fract(seed*29.3)),dead*.85*smoothstep(.1,.3,hl));
  c=mix(c,vec3(.15,.075,.035),smoothstep(.55,.95,ramp)*(.16+.4*br+.5*step(.66,fract(seed*17.3))*crisp));
  turned=smoothstep(.05,.3,hl);
  return c;
}
vec3 aghiTinta(float kind,float giovane,float expo,float secco,float tree){
  vec3 old=kind<.5?vec3(.032,.044,.017):kind<1.5?vec3(.046,.058,.024):kind<2.5?vec3(.029,.04,.018):vec3(.032,.039,.016);
  vec3 tip=kind<.5?vec3(.066,.088,.029):kind<1.5?vec3(.08,.098,.038):kind<2.5?vec3(.058,.078,.032):vec3(.061,.073,.029);
  vec3 c=mix(old,tip,giovane*(.5+.6*expo));
  float t=fract(tree*7.7);c*=mix(vec3(.93,1.,1.1),vec3(1.13,1.02,.86),t);
  c+=vec3(.007,.0095,.0085)*(kind<.5?.3:kind<2.5&&kind>1.5?.8:1.)*expo*(.4+.6*giovane);
  return mix(c,vec3(.058,.038,.024),secco);
}
`+aghiPari+/*glsl*/`vec3 aghiLuce(vec3 c,float a,vec3 nb,vec3 nl,float inner,float sh,vec3 V,float fade,float cielo){
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float mean=sv;
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1)),ndl=dot(nl,sun),nv=max(.06,dot(nl,V));
  float lit=sv*sh*mix(.1,1.,smoothstep(.06,.75,inner));
  float over=sunShaft(-V),wet=damp*rainCloud*(1.-snowCover);
  vec3 key=keyLight*c*lit*(.18+.92*sat(.22+.78*ndl)+vec3(1.1,1.12,.68)*(.18*sat(dot(-V,sun))+1.1*over));
  vec3 inside=keyLight*c*sh*(.035+.12*mean+.07*a)*(.3+.7*inner);
  float su=.5+.5*nl.y;
#ifdef DENTRO
  float within=DENTRO; // (carte.js asks once per corner)
#else
  vec3 wood=groveAt(P);float within=1.-exp(-1.6*(wood.x+1.2*wood.y));
#endif
  vec3 amb=(bounce*vec3(.95,1.04,1.03)*(1.7*(.1+1.05*sky)*(.42+1.75*su*su)*mix(1.75,1.05,within)+.35*(1.-within))+keyLight*mix(vec3(.15,.155,.105),vec3(.085,.06,.03),within)*(1.-.3*nl.y))*c*(.2+.95*inner)*cielo;
  vec3 h=normalize(sun+V);float nh=sat(dot(nl,h)),fr=.03+.32*pow(max(0.,1.-nv),4.);
  vec3 gloss=keyLight*lit*(.02+.05*wet)*pow(nh,mix(7.,26.,wet))*(1.+4.*pow(1.-sat(dot(V,h)),4.))
    +mix(bounce,mist,.4)*fr*sky*(.2+.8*inner)*(.11+.35*wet)*(.6+.4*nl.y);
  return key+inside+amb+gloss;
}
`
// >>>
export const head=/*glsl*/`
#if defined(CARTE)||defined(FARWOOD)
#define TIPO 5.
#else
#define TIPO vMode.x
#endif
uniform sampler2D foglie,foglieN;
uniform float damp;
uniform vec2 canopySample;
uniform float trapasso;
varying vec4 vTree;
varying float vGiro,fallCode;
#ifndef FARWOOD
varying vec3 vFusto;
#define VERSO vFusto
#else
#define VERSO vec3(1.,0.,0.)
#endif
// The depth pass alone decides where a leaf is. The colour pass (EQUAL) cuts nothing: one point that it left out by a rounding of its own would show
// what the picture was cleared with.
#ifdef EQUAL
#define TAGLIA(x)
#else
#define TAGLIA(x) if(x)discard;
#endif
`+presi
export const luceFoglie=/*glsl*/`
// Light on a mass of leaves (leafLight of fogliame.js without the skin of the single leaf).
vec3 luceFoglie(vec3 rho,float a,vec3 nb,vec3 n,float inner,float tissue,float sh,vec3 V,float crisp){
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1));
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*(.9*tissue);
  float ns=dot(n,sun),face=mix(.5+.5*dot(V,sun),smoothstep(-.12,.12,ns*dot(n,V)),crisp);
  float lit=sv*sh*mix(.12,1.,smoothstep(.1,.72,inner)),verso=sat(dot(-V,sun)),cosi=mix(mix(.5,abs(dot(nb,sun)),.35),abs(ns),crisp*.9);
  vec3 key=keyLight*lit*cosi*mix(tau*(1.2+.7*sunShaft(-V)),rho,face);
  vec3 w=min(rho+tau,vec3(.96)),many=.55*w/(1.-.55*w);
  vec3 inside=keyLight*sh*(.5*sv+.2*a)*(.4+.6*inner)*.5*(1.+1.1*verso*verso)*(rho+tau)*(many+.1);
  vec3 amb=(bounce*1.6*(rho*(.3+.85*sky)*(.85+.15*n.y)+tau*.35*sky)+keyLight*.09*(rho+.6*tau)*(.5+.5*sky))*(.25+.75*inner);
  return amb*(1.+.75*many)+inside+key;
}
`
// The crown: cut first (all the depth pass does), then colour and light. Leaves col.
const corona=/*glsl*/`{
    bool far=TIPO>4.5,bare=!far&&TIPO>2.1,middle=!far&&TIPO<1.95,ago=vTree.x>5.5;
    float sp=vTree.x,reach=length(cameraPosition-P);
#ifdef FARWOOD
    float away=smoothstep(60.,330.,reach);
#else
    float away=smoothstep(130.,480.,reach);
#endif
    float kind=sp<6.5?0.:sp>7.5?1.:vTree.w<.50013?2.:3.;
    int specie=int(min(5.,sp)+.5),piano=far?2:middle?1:0;
    vec4 fa=far?texture2D(treeline,coord,-.5):texture2D(foglie,coord,-.5);
    float lod=texelLod(coord*(far?vec2(2048.,ago?4096.:2560.):vec2(4096.,2560.))),grow=exp2(clamp(lod-1.7,0.,3.));
    // (strokes of a leafless crown no finer than a pixel)
    if(bare&&!ago&&grow>1.){fa=ramo(coord,lod,grow);fa.a-=smoothstep(.8,1.2,fract(vMode.z*123.6)*grow);}
#ifdef FARWOOD
    if(!ago&&coord.y>.375){
      vec2 c=vec2(fract(coord.x*4.)-.5,fract(coord.y*8.));
      fa.a-=.8*smoothstep(.42,1.,length((c-vec2(0.,.62))*vec2(2.5,2.8)))*smoothstep(.6,.34,grumo(c*vec2(5.5,6.5)+vTree.w*vec2(71.,37.)));
    }
#endif
    vec2 c1=dFdx(coord),c2=dFdy(coord);
    vec3 e1=dFdx(P),e2=dFdy(P),V=(cameraPosition-P)/max(reach,1e-3),F=cross(e1,e2);float wide=dot(F,F);F=wide>1e-24?F*inversesqrt(wide):V;F*=dot(F,V)<0.?-1.:1.; // (hard by the camera and kilometres from the origin two points beside each other are one)
    float aHash=passId>.5&&passId<1.5?0.:fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
    vec4 pari=far?CARTA[int(kind)]:middle?FOLTO[int(kind)]:vec4(1.);
    float pad=0.;
    if(ago){
      if(middle){float lt=smoothstep(2.2,4.1,lod);pari.w*=1.-.4*lt;pari.x*=1.-LONTANO[int(kind)]*lt;}
      fa.a*=pari.w;
      // snow in pads on what looks up, over the gaps between the needles as well, and powder on shoots here and there: most boughs are seen from below,
      // and a crown without any white there jumped when its card took over
      if(snowCover>.01&&!far){
        float u=textureLod(fields,P.xz*1.1+P.y*vec2(.6,.8),1.).g-.5;
        pad=snowCover*neveCuscino(coord,neveSu(c1,c2,e1,e2,F),F,u,fa.g,fa.a,lod);
        fa.a=max(fa.a,snowCover*neveColmo(coord,neveSu(c1,c2,e1,e2,F),F.y,lod,u));
      }
    }
    float slope=max(fwidth(fa.a),1e-4),edge=leafCut(fa.a,lod,aHash,ago?1.:0.),seed=fa.r;
    bool same=piano>0&&!ago&&snowCover<.5,fines=!ago&&(bare||far&&coord.y<.375);
    if(same)edge+=(PARI[specie*2+piano-1].w-1.)/slope;
    if(fines){
      float twigs;
      if(far){
        float k=clamp(lod-.5,0.,3.),g0=.3-.014*k-.03*snowCover,cov=smoothstep(g0,g0+.08-.007*k,fa.g)*smoothstep(.45-.017*k-.1*snowCover,.75-.033*k-.12*snowCover,fa.a);
        twigs=(cov-.5)/max(fwidth(cov),.02);
      }else twigs=(fa.a-.74+.12*snowCover)/slope;
      edge=mix(edge,twigs+aHash*.8,far?1.:smoothstep(.4,1.6,lod));
    }
    bool morto=ago&&fallCode*17.7778>=7.; // a dead tree: its needles are gone, what is left is wood
    float wood=fines||morto?1.:smoothstep(.5,.62,fa.b),near=far?0.:1.-smoothstep(2.2,4.,lod),loss=ago?0.:max(.36*snowCover,.42*smoothstep(.3,1.,fract(vTree.w*9.17))*(.45+.55*vTree.z));
    if(vGiro<.999&&!far&&!ago){loss=max(loss,1.02-vGiro);TAGLIA(vGiro<.02)}
    edge-=loss*(1.-near)*(far?.2:.32)/slope;
#ifndef EQUAL
    // (needles go shoot by shoot, the near ones in the vertex stage: aghi.js turno)
    if(!far&&(ago?middle&&abs(keep)<.99999&&pezzo(morto?1.-vTree.z:fa.b>.55?.3:fract(textureLod(foglieN,coord,max(0.,lod-.5)).a+floor(vMode.z*200.+.5)*.377+vTree.w*91.)):pezzo(fract(seed*7.3+vMode.z*61.+vTree.w*17.))))discard;
    if(edge<0.||!ago&&(wood<.5&&seed<loss*near||!far&&dot(F,V)<mix(.36,.2,smoothstep(9.,26.,reach))+.1*aHash))discard;
#endif
    TAGLIA(morto&&fa.b<.56*exp2(-.45*max(0.,lod-1.))) // (as in frondaFondo)
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    // The crown of a card is a dome; how open a leaf stands comes with its corner.
    float a=vMode.y,aperto=a,inner=.72*(middle?sp<1.5?1.28:sp<2.5?1.6:sp<3.5?1.4:1.12:1.);vec3 nb=normalize(N),nl;
    if(far){
      vec3 d=normalize(vec3((fract(coord.x*(ago?8.:4.))-.5)*2.6,(fract(coord.y*8.)-.58)*2.2,.75));a=clamp(.3+.55*length(d.xy)+.15*d.y,0.,1.);
      vec2 fw=normalize(N.xz);nb=normalize(vec3(fw.y*d.x+fw.x*d.z,d.y,-fw.x*d.x+fw.y*d.z));
      // (what one sees of a crown is its outside: behind the light, too, its leaves have the sun in them. A dome alone was a third too dark there, and at the
      // change from branches to card the whole tree changed colour. PARI, measured anew for these short programs: within 4 percent, from both sides)
      float giro=mix(1.,mix(.05,1.,smoothstep(.3,.9,vMode.y)),away);a=min(1.,a*1.18);aperto=APERTO(a)*giro;a*=giro;inner=mix(1.,mix(.25,1.,smoothstep(.25,.85,vMode.y)),away);
    }
    shadeLite=true;
    float sh=surfaceLight(P+sun*abs(vTree.y),vec3(0.,.6,0.)),expo=smoothstep(0.,.72,a),soak=damp*rainCloud*(1.-snowCover);
    vec3 c;
    if(ago){
      if(far){inner*=pari.x*(.55+.9*fa.g);nl=normalize(nb+V*pari.y);}
      else{
        if(middle)nb=normalize(nb+V*pari.y);
#ifndef FARWOOD
        inner=min(1.,(.3+.75*fa.g)*pari.x)*mix(.5,1.,smoothstep(-.75,.35,vFusto.x));
#endif
        nl=normalize(F*.62+nb*.6);
      }
      float cell=hash21(floor(P.xz*4.3)+floor(P.y*5.1)),secco=.85*(1.-smoothstep(.04,.27,a))*smoothstep(.2,.6,cell)+.07*fract(seed*17.3),al=2.*fa.g;
      c=aghiTinta(kind,seed,smoothstep(0.,.7,a),secco,vTree.w);
      if(far){c*=pari.z*mix(vec3(1.),vec3(.95,.93,.8),away);c=mix(lontananzaAghi(c,reach),c,snowCover);}
      c*=mix(al*.55,al*1.08,sat(al));
      c=mix(c,mix(vec3(.09,.08,.068)*(.5+fa.g*1.3)*(far?.5:1.),vec3(.2,.225,.175)*(.35+fa.g*.9),smoothstep(.56,.72,fa.g)),wood);
      if(snowCover>.01){
        if(morto)pad=.42*snowCover;else if(far)pad=snowCover*neveRami(coord,sp>6.5&&sp<7.5,vTree.w,lod,seed)*mix(.6,1.,sat(a+3.*a*(1.-a)*nb.y));
        if(far)c=mix(c,neveColore(inner,sh),pad*.93);else{c=mix(c,vec3(.36,.385,.42)*(.45+1.1*fa.g),snowCover*nevePolvere*(1.-wood));c=mix(c,NEVETONO(fa.g)*(1.+.25*sh),pad*.95);}
        inner=mix(inner,far?.4+.6*inner:.72+.28*inner,pad);nl=normalize(mix(nl,F*.55+vec3(0.,1.5*neveCima-.449,0.),far?0.:pad)); // (the top of a cushion looks up, its foot down)
      }
      col=aghiLuce(c,a,nb,nl,inner,sh,V,1.,middle?pari.z:1.)*(1.-.2*soak*(1.-pad));
      if(snowCover>.01)col=neveOmbra(col,c,nl,far?inner:.33+.67*inner,far?a:.42+.58*a,sh,pad);
#ifdef RICCO
      if(middle)col*=mix(kind<.5?.74:kind<1.5?1.05:.7,1.,pad); // (the small sprays of a bough, conifere.js, had half as much light again as the shoots nearer by)
#endif
    }else{
      if(far)inner*=.46;
      bool naked=fines;float shut=a,turned=0.;
      if(naked){a=mix(a,1.,far?mix(.72,.1,snowCover):mix(.5,.14,snowCover));inner=mix(inner,1.,far?mix(.6,.08,snowCover):mix(.4,.12,snowCover));}
      nl=far?nb:normalize(mix(F*(dot(F,nb)<0.?-1.:1.),nb,.3));
      if(!far)ramoTinta=fract(vMode.z*123.6);
      float zone=.5+.22*sin(P.x*.31+vTree.w*40.)*sin(P.z*.27+P.y*.4);
      c=leafPigment(sp,fallCode,seed,min(1.,fa.b*2.5),expo,vTree.z,zone,vTree.w,near,turned);
      c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.2,1.04,.74),.26*mix(.5,step(dot(nl,V),0.),near));
      if(far)c=mix(c,mix(dot(c,vec3(.3,.59,.11))*vec3(1.16,.98,.58),c,.72)*.9,away);
      c=lontananza(c,reach)*(1.-.4*snowCover); // (scarlet goes to rust, distanza.js; under snow a leaf is wet: the same colour, darker)
      if(snowCover>.01)c=mix(c,mix(vec3(.17,.08,.035),vec3(.28,.155,.075),fract(seed*29.3))*(.75+.5*seed),(sp<1.5?.85:far?.3:.2)*snowCover);
      if(snowCover>.01&&far)c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.14,1.,.88),.25*snowCover);
      if(!naked)c*=mix(vec3(1.),mix(vec3(.86,.74,.6),vec3(1.05,1.14,1.1),(far?smoothstep(.12,.7,a):.95)*mix(.6,1.,smoothstep(-.4,.6,dot(nb,sun)))),.6);
      c=min(c*(2.*fa.g)*(.9+.2*abs(vMode.z)*(far?1.:.5)),vec3(.55));
      c=mix(c,(naked?far?mix(vec3(.148,.126,.108),vec3(.088,.074,.066),snowCover):mix(vec3(.27,.228,.195),vec3(.092,.074,.062),snowCover):far?FUSTO[specie]*(1.-(specie>3?.22:.27)*soak):sp>3.5?vec3(.21,.17,.15):vec3(.17,.145,.125))*(.5+fa.g),wood);
      float tissue=1.-wood;
      if(snowCover>.01){
        // white on what faces the sky, in clots (a card: neveCiuffi, leaves close by: neveFoglie)
        float lies=naked?mix(shut,1.,far?.2:.6):a,clot=textureLod(fields,P.xz*.93+P.y*vec2(.61,.47),1.).g;
        float load=far?snowCover*neveCiuffi(coord,naked,vTree.w,lod,seed)*mix(.4,1.,sat(lies+3.*lies*(1.-lies)*nb.y)):naked?snowCover*smoothstep(.34,.62,(.35+.65*max(nl.y,F.y))*sat(lies+3.*lies*(1.-lies)*nb.y)*1.15+.7*(clot-.5)+.05):
          neveFoglie(coord,c1,c2,e1,e2,F,nb,a,lod,fract(seed*13.7+vMode.z*61.));
        c=mix(c,mix(vec3(.755,.857,1.),vec3(.72,.755,.79),rainCloud)*neveTinta(far&&!naked?fa.g:.5),load*(far?.78:.88));tissue*=1.-load;
      }
      // a wood in the sun, seen across the light: its gaps and undersides keep it from turning into paint
      float front=naked?0.:smoothstep(130.,420.,reach)*(1.-smoothstep(500.,1100.,reach))*smoothstep(-.34,-.12,dot(V,sun))*(1.-snowCover)*smoothstep(.4,1.3,dot(keyLight,vec3(.3,.59,.11)))*(1.-.45*smoothstep(250.,480.,reach));
      col=luceFoglie(c,far&&!naked?mix(aperto,a,snowCover):a,nb,nl,inner,tissue,sh,V,near);
      if(same)col*=mix(PARI[specie*2+piano-1].rgb,vec3(1.),wood);
      if(front>0.){
        float open=(far?smoothstep(.12,.55,a):1.)*mix(.7,1.,smoothstep(-.7,.3,nb.y)),lit=sh*smoothstep(0.,.5,a+3.*a*(1.-a)*dot(nb,sun)),deep=mix(.35,1.,smoothstep(.04,.2,dot(c,vec3(.3,.59,.11))));
        col*=mix(1.,mix(1.,mix(1.,mix(far?.3:.4,1.,open),deep),lit)/(1.+6.*dot(col,vec3(.3,.59,.11))/dot(keyLight,vec3(.3,.59,.11))),front);
      }
      float Lc=dot(col,vec3(.3,.59,.11));
      col=max(vec3(0.),mix(vec3(Lc),col,1.+.375*soak))*(1.-.25*soak);
    }
    col+=c*airToward*(.45*dusk*dusk*smoothstep(.2,.95,vTree.z)*(.4+.6*sat(.5+.5*dot(nb,normalize(vec3(sun.x,.3,sun.z)))))*(.35+.65*inner));
    if(far){col=mix(col,bounce*.5,.15*smoothstep(350.,1900.,reach));col*=1.-.26*smoothstep(2600.,4200.,reach);}
#ifndef FARWOOD
    if(snowCover>.01)col*=mix(vec3(1.),dot(Vcolor,vec3(.3,.59,.11))/max(Vcolor,vec3(1e-3)),snowCover);
#endif
  }`
export const close=/*glsl*/`
  col*=Vcolor;
  float peak=max(col.r,max(col.g,col.b)),high=max(0.,peak-.591);
  col*=(min(peak,.591)+high/(1.+high*2.85))/max(peak,.0001);
  gl_FragColor=vec4(aerial(col,P),1.);
}`
export const scambio=/*glsl*/`  if(vTree.x>5.5&&TIPO<2.5&&fallCode*17.7778>=7.&&fallCode*17.7778<7.984&&fract(fallCode*17.7778)<.5)discard; // (a dead bough ends where it broke off: vegetation.js)
  if(abs(keep)<.99999){
    // one level of a tree turns into the next by pieces that belong to the tree, as in the full game
    float coverage=abs(keep),noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+(passId<.5?trapasso:0.));
    if(passId>.5&&passId<1.5)noise=.5;
    if(passId<.5){
      // (A dead needle tree is a pole before the sky, and nothing hides it: in dots or pieces it was a dashed line. Its card grows out of the ground, then the mesh sinks from its top.)
      bool palo=vTree.x>5.5&&fallCode*17.7778>=7.;
      if(TIPO<1.5){if(palo)noise=1.-vTree.z;else if(vMode.w>.0001)noise=hash21(vec2(floor(coord.y*8.),floor(vMode.z*200.)+floor(vTree.w*97.)));} // (limbs; a bole goes in even dots)
      else if(TIPO<2.5)noise=keep<0.?-1.:2.;
      // (the trunk on a card stands a hand beside the real one: it comes when that goes, or one sees boxes hanging on it)
      else if(TIPO>4.5&&palo)noise=vTree.z;
      else if(TIPO>4.5&&gl_FragCoord.w>.0033){noise=smoothstep(.1,.9,grumo(coord*vec2(400.,900.)+vTree.w*61.));if(vTree.z<.001)noise=.86+.14*noise;}
    }
    if((keep<0.?noise:1.-noise)>=coverage)discard;
  }
`
export const frondaLieve=head+luceFoglie+tondoGLSL+/*glsl*/`
void main(){
  vec3 col=vec3(0.);
#ifndef EQUAL
`+scambio+/*glsl*/`#endif
#if defined(CARTE)
  ${corona}
#else
  if(vMode.x>4.5||vMode.x>1.5&&vMode.x<2.5)${corona}
  else if(vMode.x>1.5){
    // ferns and grass of the old kind
    vec4 leaf=texture2D(botany,coord,-.4);TAGLIA(leaf.a<.42)
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    vec3 n=normalize(N);col=leaf.rgb*(ambientLight(n,P)+keyLight*(.25+.5*sat(dot(n,sun)))*surfaceLight(P,n));
  }else{
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    // Bark: one look at its scan, dark and mossy at the foot, wet after rain, white on top of a limb.
    float code=vMode.x,s2=floor(code*10.+.01),a2=step(.3,fract(code*10.+.01)),sp=code>.5?code>1.02?5.:4.:s2<2.5?s2*2.+a2:s2<3.5?6.+a2:step(.5,vTree.w)+8.;
    vec3 n=normalize(N),k=texture(barkC,vec3(coord*1.25+floor(vTree.w*89.)*.31,sp<.5?0.:sp<1.5?1.:sp<2.5?2.:sp<3.5?3.:sp<5.5?4.:sp<6.5?5.:sp<7.5?7.:6.)).rgb;
    float L=dot(k,vec3(.3,.59,.11));
    if(sp>3.5&&sp<5.5)k=mix(vec3(.07,.06,.055),sp<4.5?vec3(.52,.495,.455):vec3(.37,.39,.3),smoothstep(.5,1.,L*10.));
    else if(sp<3.5)k=mix(vec3(L)*vec3(1.02,1.,.95),k,.55);
    bool dead=fallCode*17.7778>=(s2>2.5&&code<.5?7.:7.984);
    if(dead)k=vec3(.33,.325,.31)*min(1.3,.55+3.*L);
    float foot=vMode.w<.01?1.-smoothstep(.1,1.4,vFusto.z):0.,open=vMode.y*vMode.z,shade=sp>5.5&&!dead?sat(.06+1.7*(vMode.y-.3)):1.;
    k=mix(k,vec3(.06,.075,.025),foot*forest*(1.-snowCover)*.7*smoothstep(-.3,.6,-dot(n.xz,normalize(sun.xz+1e-4))));
    shadeLite=true;
    shadeAloft=sat((vFusto.z-1.5)*.286);shadeStem=1.; // (the shade of its own crown comes from the sun maps: fronda-ricca.js)
    float sh=surfaceLight(P,n),soak=damp*mix(.7,1.,rainCloud)*(1.-snowCover)*(sp>3.5&&sp<5.5?.75:1.);
    vec3 lift=bounce*(.16+.14*sat(.5-n.y))*vec3(1.1,.94,.76)*(1.-.5*snowCover),giri=fustoTondo(P,n,normalize(cameraPosition-P)),intorno=ambientLight(n,P)*giri; // (round: corteccia.js)
    col=k*open*(1.-.25*foot-.3*smoothstep(.88,1.,foot))*(intorno+lift*giri+keyLight*vec3(1.06,1.,.9)*(sat(dot(n,sun))+.094)*sh*shade)*(1.-.5*soak);
    if(soak>.01)col+=intorno*open*(.14*soak*pow(1.-sat(dot(n,normalize(cameraPosition-P))),4.)); // (dead twigs in deep shade shone like silver)
    if(snowCover>.01){
      float lies=max(smoothstep(.1,.3,n.y),.6*smoothstep(.55,.85,dot(n.xz,vec2(-.887,-.462)))*(1.-smoothstep(.3,.6,abs(n.y))));
      col=mix(col,vec3(.755,.857,1.)*(intorno*1.25+keyLight*(sat(dot(n,sun))+.18)*sh),lies*snowCover*.9);
    }
  }
#endif
${close}`
// The depth pass of the light game: where a leaf is, and nothing else. The beginning of corona, which stood here, ran at every point of every card, the gaps and
// the hidden leaves too, eight to twelve of them one behind the other, with a picture filtered along the slant of the card: two thirds of all that the trees
// cost (ny73 1500 m in the rain, 1715 x 965 on the built-in chip: 41 ms, now 14). What is the same for a whole card comes from its corners (vTaglio, fondoVert),
// and the slant goes into the mip: it is chosen by the area that a point covers. The cut itself is that of corona, so keep them in step.
export const fondoVert=/*glsl*/`
varying vec4 vTaglio;
`+aghiPari+'#ifdef GRANA\n'+paritaRicca+'#else\n'+parita+'#endif\n'+/*glsl*/`
// x: the alpha of the picture times this, y: and this added, z: share of the leaves that are gone, w: how far it shows its face
vec4 taglia(float sp,float pick,float high,float giro,bool far,bool middle,float via){
  bool ago=sp>5.5;int kind=sp<6.5?0:sp>7.5?1:pick<.50013?2:3,specie=int(min(5.,sp)+.5);
  float loss=ago?0.:max(.36*snowCover,.42*smoothstep(.3,1.,fract(pick*9.17))*(.45+.55*high));
  if(giro<.999&&!far&&!ago)loss=max(loss,1.02-giro);
#ifdef GRANA
  if(far&&!ago)return vec4(snowCover<.5?LONTA[specie]-1.:0.,dipinta(specie,via).w,loss,giro); // (a painted crown: x is added where leaves are too small, y is the measure of its density)
  if(!ago)return middle&&snowCover<.5?vec4(RADE[specie],PARI[specie*2].w-1.,loss,giro):vec4(0.,0.,loss,giro); // (leaves: what is added to the alpha, x in the coarse mips and y in the fine ones)
#endif
  return vec4(ago&&far?CARTA[kind].w:ago&&middle?FOLTO[kind].w:1.,!ago&&snowCover<.5&&(far||middle)?PARI[specie*2+(far?1:0)].w-1.:0.,loss,giro);
}
`
// With several samples for each outline (contorni, leggero.js): not in or out, but how much of the point the leaf covers, with a little noise for what lies between two
// steps. A point whose cover is a half is the one where the cut below falls.
const quarti=contorni?/*glsl*/`
  if(quarti>.5){
    if(!ago&&!fines&&fa.b<.56&&fa.r<vTaglio.z*near)discard;
    e-=(fines&&far?aHash*.4:jag)+vTaglio.z*(1.-near)*(far?.2:.32);
    float w=max(fwidth(e),1e-4);if(far&&!ago)w=min(w,.5);
    float c=e/w+.5+aHash*.25;
    if(c<.05)discard;
    gl_FragColor=vec4(min(c,1.));
  }else`:''
export const frondaFondo=head+'#ifdef GRANA\n'+granoGLSL+'#endif\n'+(lite&&rich?'#ifndef CARTE\n'+scorzaBase+'#endif\n':'')+/*glsl*/`
varying vec4 vTaglio;
${contorni?'uniform float quarti;':''}
void main(){
  vec2 dx=dFdx(coord),dy=dFdy(coord); // (slopes before any branch: they need the neighbours)
#ifndef CARTE
  vec3 px=dFdx(P),py=dFdy(P);
#endif
`+scambio+/*glsl*/`
  gl_FragColor=vec4(1.);
  bool far=TIPO>4.5,bare=!far&&TIPO>2.1,middle=!far&&TIPO<1.95,ago=vTree.x>5.5;
#ifndef CARTE
  if(TIPO<1.5){ // wood
#ifdef RICCO
    // Close by a stem has the outline of its bark: the shell of the mesh is where the ridges end, and what looks past it into a furrow at the rim sees what stands
    // behind. (On a round stem the eye's ray comes nearest to the axis at r*sqrt(1-c*c), c the slope against the ray. The foot has its own edges: radici.js.)
    vec3 g=normalize(N),V=cameraPosition-P;float v=length(V),c=max(0.,dot(g,V))/v;
    if(vMode.w<1e-4&&v<13.&&vFusto.z>1.4&&passId<.5){
      float s2=floor(vMode.x*10.+.01),a2=step(.3,fract(vMode.x*10.+.01)),sp=vMode.x>.5?vMode.x>1.02?5.:4.:s2<2.5?s2*2.+a2:s2<3.5?6.+a2:step(.5,vTree.w)+8.;
      float k=2.*scorzaFondo(sp)/max(vFusto.y,.05)*(1.-smoothstep(8.,13.,v))*smoothstep(1.4,2.2,vFusto.z);
      if(c*c<k){
        float per=SCORZAPER(sp),layer=scorzaStrato(sp),l=log2(max(1e-6,.5*(length(dx)+length(dy))*per*1024.));vec2 f=scorzaFila(coord,per,velo(P,g,1.17,v)),w=coord*per+vec2(.317,.251)*floor(vTree.w*89.);
        float h=textureLod(barkN,vec3(w+scorzaPosto(f.x,vTree.w),layer),l).a;if(f.y<.22)h=mix(h,textureLod(barkN,vec3(w+scorzaPosto(f.x-1.,vTree.w),layer),l).a,smoothstep(.3,.7,1.-f.y/.22));
        if(c*c<k*(1.-h))discard;
      }
    }
#endif
    return;}
  if(vTaglio.w<.02)discard;
  if(TIPO>2.5&&!far){if(texture2D(botany,coord,-.4).a<.42)discard;return;} // ferns of the old kind
#endif
  float lod=.5*log2(max(1e-12,abs(dx.x*dy.y-dx.y*dy.x)))+(far?11.5:11.66),near=far?0.:1.-smoothstep(2.2,4.,lod);
#ifdef CARTE
  vec4 fa=textureLod(treeline,coord,lod-.5);
#else
  vec4 fa=far?textureLod(treeline,coord,lod-.5):textureLod(foglie,coord,lod-(ago?1.3:.5));
#endif
  float aHash=passId>.5&&passId<1.5?0.:fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
#ifndef CARTE
  if(bare&&!ago){float grow=exp2(clamp(lod-1.7,0.,3.));if(grow>1.){fa=ramo(coord,lod,grow);fa.a-=smoothstep(.8,1.2,fract(vMode.z*123.6)*grow);}}
#endif
  if(ago&&fallCode*17.7778>=7.){ // a dead tree: its needles are gone; a bough thinner than a point stays, or pieces of it hang in the air
#ifndef CARTE
    // (The bough itself, the middle line of its picture, is a point wide at least: the raster met it here and there only, and beside a bare spruce hung a lattice of dots.)
    if(middle&&fract(coord.x*2.)>.5){float q=(1.-coord.y)*(vTree.x>7.5?10.:5.);if(abs(fract(q)-.5)<.62*(abs(dx.y)+abs(dy.y))*(vTree.x>7.5?10.:5.))return;}
#endif
    if(far&&passId<.5&&vTree.z<.9&&abs(fract(coord.x*8.)-.5)<4.8*(abs(dx.x)+abs(dy.x)))return; // (and so is the bole of the card)
    if(fa.b<.56*exp2(-.45*max(0.,lod-1.)))discard;
  }
#ifdef GRANA
  float a=fa.a,pieno=0.;
  if(far&&!ago){
    // (single leaves; trunk and limbs stay as they are painted)
    float k=coord.y>.375?granoFin(lod):0.,legno=smoothstep(.5,.62,fa.b);
    if(k>0.)a=chiomaAlfa(fa,lod,grano(coord,lod,vTree.w,vTree.x).x,k*(1.-legno),vTaglio.y);
    pieno=(1.-k)*(1.-.6*k)*(1.-legno)*vTaglio.x; // (where both patterns are at work, each fills gaps of the other)
  }else if(ago||far){a*=vTaglio.x;pieno=vTaglio.y;}else pieno=mix(vTaglio.y,vTaglio.x,sat(.385*lod-.54));
#else
  float a=fa.a*vTaglio.x,pieno=vTaglio.y;
#endif
#ifndef CARTE
  if(ago&&middle)a*=1.-.4*smoothstep(2.2,4.1,lod);
#ifdef GRANA
  if(ago&&!far){float aw=textureLod(foglie,coord,lod+.6).a,k=smoothstep(.5,1.8,lod);a=mix(a,aw*(middle?1.-.4*smoothstep(2.2,4.1,lod):1.),.4*k)+.62*spina(coord,vFusto.y,middle?vTree.x>7.5?128.:256.:128.,lod)*k*smoothstep(.03,.16,aw);}
#endif
  if(snowCover>.01){
    vec3 F=cross(px,py);F*=inversesqrt(max(1e-24,dot(F,F)));if(dot(F,cameraPosition-P)<0.)F=-F;
    if(ago){float u=textureLod(fields,P.xz*1.1+P.y*vec2(.6,.8),1.).g-.5;a=max(a,snowCover*neveColmo(coord,neveSu(dx,dy,px,py,F),F.y,lod,u));}
  }
#endif
  float slope=max(fwidth(a),1e-4);
#ifdef GRANA
  if(far&&!ago)slope=min(slope,.5);
#endif
  float jag=aHash*.8*slope,e=a-(ago?.5-.27*smoothstep(1.3,4.5,lod):.5-.045*smoothstep(.5,2.,lod)-.06*smoothstep(3.5,5.5,lod))+pieno+jag;
  bool fines=!ago&&(bare||far&&coord.y<.375);
  if(fines){
    if(far){float k=clamp(lod-.5,0.,3.),g0=.3-.014*k-.03*snowCover,cov=smoothstep(g0,g0+.08-.007*k,fa.g)*smoothstep(.45-.017*k-.1*snowCover,.75-.033*k-.12*snowCover,fa.a);e=cov-.5+aHash*.4;}
    else e=mix(e,fa.a-.74+.12*snowCover+jag,smoothstep(.4,1.6,lod));
  }
${quarti}
  if(e<vTaglio.z*(1.-near)*(far?.2:.32)||!ago&&!fines&&fa.b<.56&&fa.r<vTaglio.z*near)discard;
#ifndef CARTE
  if(!far){
    // (a leaf seen from its edge; the boughs of the middle mesh have turned to the eye beyond 17 m, there it is not asked)
    vec3 V=cameraPosition-P;float v=dot(V,V);
    if(!ago&&(!middle||v<300.)){vec3 F=cross(px,py);float q=dot(F,V),m=mix(.36,.2,smoothstep(9.,26.,sqrt(v)))+.1*aHash;if(q*q<m*m*v*dot(F,F))discard;}
    if(abs(keep)<.99999&&(ago?middle&&pezzo(fallCode*17.7778>=7.?1.-vTree.z:fa.b>.55?.3:fract(.50196+floor(vMode.z*200.+.5)*.377+vTree.w*91.)):pezzo(fract(fa.r*7.3+vMode.z*61.+vTree.w*17.))))discard;
  }
#endif
}`
// The crowns of the far slopes (lontano.js): cards alone.
export const frondaLontana=head+luceFoglie+/*glsl*/`
void main(){
  vec3 col=vec3(0.);
  if(keep<.9999&&1.-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso)>=keep)discard;
  ${corona}
${close}`

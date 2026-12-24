// Radici • the feet of the trees on the real roads: the flare of the trunk, its
// buttresses, and the roots that run out over the ground.
//
//  Form. radice.js grows them (in a worker, once): seven habits, three of each,
//    all as points in one texture. One draw call holds every near tree, a second
//    one every tree farther off.
//  Place. The foot belongs where the axis of the trunk meets the ground AS IT IS
//    DRAWN (height map of prato.js): so no tree has to stand exactly right for it.
//    Each point then takes the height of the ground under itself. High on the
//    trunk that turns into the measure of the trunk itself (fustoGLSL), so the
//    sleeve lies on the pole and has its bark, turn for turn (corteccia.js).
//  Distance. Nothing is switched. A root sinks into the soil when it is about two
//    pixels wide, thin ones first; the flare goes back into the pole long before
//    the pole becomes a card (nature.wood).
import * as T from 'three'
import {common} from './light.js'
import {real} from './route.js'
import {mix as flora} from './miscela.js'
import {lite,ricche,apparecchio} from './leggero.js'
import {sorteggioGLSL,fustoGLSL} from './fogliame.js'
import {cortecciaUniforms,cortecciaGLSL,tondoGLSL} from './corteccia.js'
import {foliageMaps} from './vegetation.js'
import {sgombera} from './sgombero.js'
import {prova} from './prova.js'
import {groundUniforms} from './terreno.js'
import {CIMA,VICINO as FINO,MEZZO,LONTANO,OMBRA,ESTESA,LARGA,TOTALE,VARIANTI,punti,righe,indici,forgia} from './radice.js'
import * as Opera from './radice-opera.js?worker&inline'

// Most trees with fine feet, most with plain ones (.08, .25, .45, .7, 1
// million triangles; Cinematic by the clock).
const QUANTI={Low:[0,70],Auto:[22,130],Medium:[10,90],High:[22,140],'X-High':[36,200],Ultra:[52,280],Cinematic:[60,320]}
// The light game of a strong Mac (`ricche`): the nearest feet with their roots, in a mesh of a quarter of the triangles (radice.js, MEZZO), all others a bare sleeve.
const NUDE=lite&&!ricche // (the light game but its rich form: bare sleeves only, nothing of the fine feet is ever drawn)
const RICCA=apparecchio.feet,NETTO=ricche?12:22,TOP=[72,360],R0=[.36,.3,.17,.3,.19]

export const terraGLSL=/*glsl*/`
uniform highp sampler2D capN,capF;
uniform vec4 frameN,frameF;
// Height of the ground as drawn (prato.js), fine near the eye.
float terra(vec2 p){
  vec2 a=vec2(p.x-frameN.x,frameN.y-p.y)*frameN.z+.5,b=vec2(p.x-frameF.x,frameF.y-p.y)*frameF.z+.5;
  float e=max(abs(a.x-.5),abs(a.y-.5)),near=textureLod(capN,a,0.).r,far=textureLod(capF,b,0.).r;
  return e>.49||near==0.?far:mix(near,far,smoothstep(.45,.49,e));
}
`
// Which tree is it, and where does its axis meet the ground.
const piantaGLSL=/*glsl*/`
attribute vec4 pianta0,pianta1,pianta2,pianta3;
attribute vec4 tinta;
uniform vec3 playerPos;
uniform float raggio,pixel,taglio;
uniform vec2 limite;
${sorteggioGLSL}${fustoGLSL}${terraGLSL}
// 1 on a lawn or in a meadow, 0 on the floor of a wood (prato.js, survey: the last number in the mesh's paint)
float aperto(vec2 p){
  vec2 a=vec2(p.x-frameN.x,frameN.y-p.y)*frameN.z+.5,b=vec2(p.x-frameF.x,frameF.y-p.y)*frameF.z+.5;
  float c=max(abs(a.x-.5),abs(a.y-.5))<.49?texelFetch(capN,ivec2(a*frameN.w),0).a:texelFetch(capF,ivec2(b*frameF.w),0).a;
  return 1.-smoothstep(.2,.55,floor(floor((c+2.)*.25)/256.)/15.);
}
vec3 q,A,ex,eu,ez;mat3 m;
float slot,pick,specie,abito,sx,sy,y0,R,dead,giovane;vec2 giu;
// A half-grown broadleaf is its big model pushed into the ground and drawn slimmer (crescita, vegetation.js): at
// the ground it shows a higher, thinner piece of itself. With the grown stem's measure the foot stood round it like a boot.
float salita(float y){if(giovane<=0.)return y;float b=crescita(0.,giovane,true).y;return (y-b)/(crescita(1.,giovane,true).y-b);}
float bole(float y,float az){
  if(giovane<=0.)return fustoR(slot,y,az,pick);
  float u=salita(y),r=(slot<.5?.36*(1.-.18*clamp(u/3.9,0.,1.)):slot<1.5?.3*(1.-.18*clamp(u/4.1,0.,1.)):.17*(1.-.18*clamp(u/5.2,0.,1.)))*(1.+.05*sin(az*2.+u*.35+slot)+.035*sin(az*3.-u*.6+slot*2.3)+.02*sin(az*5.+u*1.7))*crescita(u,giovane,true).x,g=fustoGirth(slot,pick);
  return mix(r*g,r-(1.-g)*min(r,fustoRt(slot,y)),smoothstep(.1,.6,y));
}
void pianta(){
  q=pianta3.xyz;slot=pianta3.w;m=mat3(pianta0.xyz,pianta1.xyz,pianta2.xyz);
  sx=length(m[0]);sy=length(m[1]);giovane=slot<2.5?1.-smoothstep(.34,.66,sy):0.;ex=m[0]/sx;eu=m[1]/sy;ez=normalize(m[2]);
  float fall=max(0.,pianta2.w)*17.7778;
  // (vegetation.js: the same tree must get the same species)
  pick=sorteggio(q.xz);
  float alt=slot<.5?step(pick,${(flora?.beech??.4).toFixed(2)}):slot<1.5?step(.66,fract(fall)):slot<2.5?step(pick,${(flora?.aspen??.35).toFixed(2)}):slot<3.5?step(.7,fract(pick*53.7)):step(.5,pick);
  specie=slot<3.5?slot*2.+alt:8.+alt;
  abito=(slot<.5?alt:slot<1.5?2.:slot<2.5?3.:slot<3.5?4.+alt:6.)*${VARIANTI}.+floor(fract(pick*13.7)*${(VARIANTI-.001).toFixed(3)});
  dead=step(slot>2.5?7.:7.984,fall);
  y0=.47/sy;
  for(int i=0;i<3;i++){vec2 o=fustoAsse(slot,y0,pick);A=q+m*vec3(o.x,y0,o.y);y0+=(terra(A.xz)-A.y)/max(.2,m[1].y);}
  y0=clamp(y0,-1.2/sy,5./sy);
  vec2 o=fustoAsse(slot,y0,pick);A=q+m*vec3(o.x,y0,o.y);
  R=.5*(bole(y0,0.)+bole(y0,1.5708))*sx;
  // which way the ground falls: there the rain has laid the roots bare, above soil lies against them
  giu=-vec2(terra(A.xz+vec2(1.1,0.))-terra(A.xz-vec2(1.1,0.)),terra(A.xz+vec2(0.,1.1))-terra(A.xz-vec2(0.,1.1)))/2.2;giu/=max(1.,length(giu)*1.4);
}
`
const vertex=/*glsl*/`
// (the number of a tree, pick, is the last digits of a sine: rounded another way than in vegetation.js, which has this promise, every other foot was that of
// another tree, too thin by half or of another kind, and hid inside its stem)
invariant gl_Position;
uniform highp sampler2D ceppo;
uniform int rows;
uniform float snowCover,soli;
varying vec3 P,N;
varying vec2 vMetri;
varying vec4 vA,vB;
varying vec4 vTinta;
varying vec3 vFuori;
${piantaGLSL}
// How open the pole itself is at this height, as painted on its mesh (arbor.js): the sleeve must have
// the same light where it ends. (A fir or spruce stands in its own boughs down to a metre.)
float uno(float x){return clamp(x,0.,1.);}
float luceFusto(float s,float y){return s<2.5?(y<.4?mix(.78,.9,uno(y/.4)):mix(.9,1.,uno((y-.4)/.6))):s<3.5?mix(.83,1.,uno((y-.1)/.9)):y<.5?mix(.79,.93,uno((y+.1)/.6)):y<1.2?mix(.93,.45,(y-.5)/.7):mix(.45,.36,uno((y-1.2)/.6));}
vec4 punto(int i){return texelFetch(ceppo,ivec2(i&${LARGA-1},int(abito)*rows+(i>>10)),0);}
void main(){
  pianta();
  float far=length(A-cameraPosition),reach=(1.-smoothstep(.66,1.,length(A.xz-cameraPosition.xz)/raggio))*(1.-smoothstep(.78,.98,far/(pianta0.w*limite.x)));
  if(reach<=0.||R<.035||abs(A.y-q.y)>4.){gl_Position=vec4(3.,3.,3.,1.);return;}
  int i=gl_VertexID*3;vec4 a=punto(i),b=punto(i+1),c=punto(i+2);
  bool sleeve=c.y<0.;
  // Every foot of a kind stands turned another way.
  float tu=pick*97.3;vec2 cs=vec2(cos(tu),sin(tu)),p=vec2(a.x*cs.x-a.y*cs.y,a.x*cs.y+a.y*cs.x),nr=vec2(b.x*cs.x-b.y*cs.y,b.x*cs.y+b.y*cs.x);
  float rho=length(p),wide=2.*c.x*R;
  // (a foot without its roots, on the lightest preset, dives with its buttresses)
${ricche?`  // (and a fine one becomes just that before the plain one takes its place)
  float lascia=smoothstep(.62,.96,far/(pianta0.w*taglio)),solo=max(soli,lascia);
  if(sleeve)a.z=mix(a.z,-.14,solo*smoothstep(1.45,2.7,rho));`:'  if(sleeve)a.z=mix(a.z,-.14,soli*smoothstep(1.45,2.7,rho));'}
  // (an old thick stem lifts its roots no higher than a young one: a foot at the bark, not in proportion)
${ricche?`  // Rain and the slope bring soil and leaves down to the upper side of a stem: a wedge a hand high lies against it there, and the flare is lost in it.
  vec2 fuori=normalize(ex.xz*p.x+ez.xz*p.y+1e-5);float prato_=aperto(A.xz),erta=smoothstep(.36,.68,length(giu)),monte=clamp(-dot(fuori,giu)*3.,0.,1.);
  if(sleeve){float cumulo=mix(.62,.4,prato_)*monte*(1.-smoothstep(1.02,2.5,rho)),su_=cumulo-a.z;if(su_>-.3&&cumulo>.01){a.z=max(a.z,cumulo);c.w=max(c.w,su_);nr=mix(nr,p/max(rho,1e-3)*.55,smoothstep(-.02,.06,su_));c.z=mix(c.z,.83,smoothstep(-.02,.06,su_));}}
`:''}  float basso=min(1.,.31/R),H=a.z*R*basso,yv=y0+max(H,0.)/sy;
  vec2 d=p/max(rho,1e-4),o=fustoAsse(slot,yv,pick);
  float grow=reach;
  if(!sleeve)grow*=smoothstep(.9,2.4,wide/(pixel*far))*${ricche?'(1.-lascia)':'(c.y>1.5?1.-smoothstep(.72,1.,far/(pianta0.w*taglio)):1.)'};
  // On the pole ...
  float on=bole(yv,atan(d.y,d.x))*sx+(rho-1.)*R*(sleeve?grow:1.)${ricche?`*(1.-.4*erta)`:''};
  // (the pole is a prism of flat sides: the sleeve goes into it slowly, no edge shows)
  if(sleeve)on-=R*(.07*(1.-reach)+.045*smoothstep(${(CIMA-2.4).toFixed(2)},${CIMA.toFixed(2)},a.z)*(1.+smoothstep(8.,15.,far)));
  vec3 Q=q+m*vec3(o.x,yv,o.y)+(ex*d.x+ez*d.y)*on;
  // (a leaning tree rights itself, vegetation.js: without it the upper end of the sleeve stood out beside its stem by the width of a finger or two, a step in the outline)
  Q.xz-=m[1].xz*(.8*raddrizza(max(yv,0.)));
  // ... and on the ground.
  float e=mix(.16,.7,smoothstep(40.,60.,far)),hc;
  vec2 gr=clamp(vec2(terra(Q.xz+vec2(e,0.))-terra(Q.xz-vec2(e,0.)),terra(Q.xz+vec2(0.,e))-terra(Q.xz-vec2(0.,e)))/(2.*e),-2.5,2.5);
  // On a steep slab the roots end in the first crack. (Only one birch, hemlock or spruce in six holds on with
  // long ones; thin ones never: they hung down it like cables.) What would barely show is not drawn: black dots.
  float erto=length(gr),ripido=sleeve?0.:smoothstep(.45,.85,erto);if(!(fract(pick*71.3)<.17&&(specie>3.5&&specie<6.5||specie>7.5)))grow*=1.-ripido*smoothstep(1.7,3.2,rho);if(c.y>1.5)grow*=1.-ripido;
  // What fades gets narrow as well as low: a root ends in a point, not in a stump.
  vec2 w=vec2(0.);
  if(!sleeve){vec2 k=vec2(floor(c.w/2048.),mod(c.w,2048.))/2047.*2.4-1.2;k=vec2(k.x*cs.x-k.y*cs.y,k.x*cs.y+k.y*cs.x)*R;w=ex.xz*k.x+ez.xz*k.y;float st=.15+.85*grow;Q.xz+=w*(1.-st);w*=st;}
  float vero=terra(Q.xz),ht=vero;
  // A root does not climb a wall: it goes on as the ground rises beside the trunk, a little more, and
  // what stands steeper it runs into.
  vec2 via=ex.xz*d.x+ez.xz*d.y;float sa=(terra(A.xz+via*(R+.3))-A.y)/(R+.3),sb=(terra(A.xz+via*(R+.75))-A.y)/(R+.75),lim=A.y+(clamp(min(sa,sb),0.,.6)+.22)*rho*R+.03;
  ht=hc=min(ht,lim);
  if(!sleeve){
    // (where the ground breaks off beside it a root stands free: no apron down to the bottom)
    hc=min(lim,terra(Q.xz+w));ht=clamp(ht,hc-.55*wide-.03,hc+.55*wide+.03);
  }
  float up=smoothstep(.3,2.7,a.z),h=H*mix(min(1.5,sqrt(1.+dot(gr,gr))),1.,up);
  // (on a slab the toes run out flat)
  float lastra=smoothstep(.4,.8,erto);if(h>0.)h*=1.-.55*lastra*smoothstep(1.15,2.,rho);
  h+=(1.-up)*R*smoothstep(.9,2.,rho)*dot(ex.xz*d.x+ez.xz*d.y,giu)*mix(.16,.05+.3*max(a.z,0.),step(0.,a.z));
  h-=sleeve?0.:(1.-grow)*(wide*.9+.05)+.035*snowCover;
  h-=ripido*.07*(1.-smoothstep(.012,.05,h));
${ricche?'  h-=.05*snowCover*smoothstep(1.02,1.5,rho); // (the toes lie under the snow)\n':''}
  P=vec3(Q.x,mix(ht+h,Q.y,up),Q.z);
  // Down a wall it lies against the rock: thick outward, not upward.
  float ripa=sleeve?0.:smoothstep(.8,1.8,length(gr))*(1.-smoothstep(0.,.08,vero-lim));
  if(ripa>0.)P=mix(P,vec3(Q.x,ht,Q.z)+normalize(vec3(-gr.x,1.,-gr.y))*(h/min(1.5,sqrt(1.+dot(gr,gr)))),ripa);
  vec3 n0=ex*nr.x+normalize(mix(vec3(0.,1.,0.),eu,up))*c.z+ez*nr.y;n0.xz-=c.z*gr*(1.-up);
  N=normalize(n0);
  // Bark: whole turns of .8 m round the pole, metres up along the wood.
  float turns=max(1.,floor(7.854*fustoR(slot,1.3/sy,0.,pick)*sx+.5));
  float lungo=-b.w;
  vMetri=vec2(-(b.z+tu+1.5708)/6.283185*turns*.8,y0*sy+(${CIMA.toFixed(1)}*basso-basso*min(lungo,3.4)-max(0.,lungo-3.4))*R+(ht-A.y)*(1.-up)*(1.-smoothstep(1.3,2.2,rho))-max(0.,A.y-hc-.5*rho*R)*(1.-up)*smoothstep(1.3,2.2,rho));
  vA=vec4(a.w,mix(P.y-ht,H,ripa),pick,specie);
  // (down a cliff none at all: the rock drawn there, rupe.js, stands before or behind this height, and they hung in the air)
  if(!sleeve)vA.y=mix(vA.y,-1.,smoothstep(.95,1.3,erto));
  float palo=luceFusto(slot,salita(yv)),testa=smoothstep(${(CIMA-2.6).toFixed(2)},${(CIMA-.5).toFixed(2)},a.z);
  if(sleeve)vA.x=mix(vA.x*min(1.,palo/.93),palo,testa);
  vB=vec4(wide,c.y,dead,sleeve&&slot>3.5&&dead<.5?uno(.06+1.7*(palo-.3)):1.);// (only the stem of a birch wears paper, its roots are brown)
  vFuori=vec3(smoothstep(1.2,2.4,rho),${ricche?'prato_,erta':'0.,0.'});
  // (and all of them carry the soil: a root is darker and browner than its stem)
  vTinta=vec4(tinta.rgb*mix(vec3(1.),${ricche?'specie>3.5&&specie<5.5?vec3(.62,.54,.46):specie>.5&&specie<1.5?vec3(.8,.73,.63):vec3(.92,.87,.8)*(1.-.3*erta),smoothstep(1.5-.4*erta,3.2-1.3*erta,rho)':'specie>3.5&&specie<5.5?vec3(.5,.42,.35):specie>.5&&specie<1.5?vec3(.52,.45,.37):vec3(.8,.74,.66),smoothstep(1.1,2.5,rho)'}),sleeve?c.w*R*basso-.3*lastra:-1.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
// The light game has the bark of its stem, word for word (fronda.js), and with a strong Mac that is the bark of the full game again (fronda-ricca.js).
const corta=lite&&!ricche
const fragment=common+cortecciaUniforms+(corta?'#define CORTA 1\n':ricche?'#define CONTATTO 1\n':'')+/*glsl*/`
#define NEVE(r,g,b) vec3(.755,.857,1.)
#if !defined(LEGGERO)||defined(CONTATTO)
uniform highp sampler2DArray groundMap,groundArm;
uniform float groundGain[10];
uniform float groundReady;
#endif
varying vec3 P,N;
varying vec4 vTinta;
varying vec3 vFuori;
varying vec2 vMetri;
varying vec4 vA,vB;
${corta?tondoGLSL:lite?'#undef LEGGERO\n'+cortecciaGLSL+'\n#define LEGGERO 1\n':cortecciaGLSL}
uniform sampler2D foglie;
// (fogliame.js, raggio: the share of sun as the leaves let it through, in flecks)
float fiocchi(float sv){
  vec3 r=normalize(vec3(-sun.z,0.,sun.x)),u=cross(r,sun);
  float s=dot(P,sun)*.9;vec2 q=vec2(dot(P,r),dot(P,u))*.72+floor(s)*vec2(.37,.61);
  float px=max(length(dFdx(P)),length(dFdy(P)))*322.,lod=clamp(log2(max(px,1.)),0.,5.);
  vec3 f=textureLod(foglie,(vec2(5.,0.)+(32.+448.*fract(q))/512.)*vec2(.125,.2),lod).rgb;
  float t=.62*f.r+.38*f.g,w=.06+.1*lod;t=mix(t,smoothstep(.08,.92,t),.8);
  return mix(mix(sv,smoothstep(t-w,t+w,sv),.88),sv,smoothstep(2.6,4.4,lod));
}
void main(){
  vec3 n=normalize(N);
  float su=vA.y;
  // Crumbs of soil and litter lie against the wood: no ruler's line at the foot.
  vec4 grit=textureLod(fields,P.xz*1.9+P.y*.7,max(0.,log2(length(cameraPosition-P)*.5)));
  if(su<.018*(grit.g+grit.r-.55))discard;
  // (a root lies low but under the open sky: only its flanks stand in the splash)
  float high=su+(vB.y<0.?0.:.2*smoothstep(.25,.85,n.y))+.07*snowCover;
#ifdef CORTA
  // The light game: the bark of its stem word for word (fronda.js). With the long one of the full game the foot stood in the rain like a pale collar.
  float sp=vA.w;vec3 k=texture(barkC,vec3(vMetri*1.25+floor(vA.z*89.)*.31,sp<.5?0.:sp<1.5?1.:sp<2.5?2.:sp<3.5?3.:sp<5.5?4.:sp<6.5?5.:sp<7.5?7.:6.)).rgb;
  float L=dot(k,vec3(.3,.59,.11)),foot=1.-smoothstep(.1,1.4,su);
  if(sp>3.5&&sp<5.5)k=mix(vec3(.07,.06,.055),sp<4.5?vec3(.68,.65,.6):vec3(.37,.39,.3),smoothstep(.5,1.,L*10.));else if(sp<3.5)k=mix(vec3(L)*vec3(1.02,1.,.95),k,.55);
  if(vB.z>.5)k=vec3(.33,.325,.31)*min(1.3,.55+3.*L);
  k=mix(k,vec3(.06,.075,.025),foot*forest*(1.-snowCover)*.7*smoothstep(-.3,.6,-dot(n.xz,normalize(sun.xz+1e-4))));
  shadeLite=true;
  float sh=surfaceLight(P,n),soak=damp*mix(.7,1.,rainCloud)*(1.-snowCover)*(sp>3.5&&sp<5.5?.4:1.);
  vec3 giri=fustoTondo(P,n,normalize(cameraPosition-P)),intorno=ambientLight(n,P)*giri;
  vec3 col=k*vA.x*(1.-.25*foot)*(intorno+bounce*(.16+.14*sat(.5-n.y))*vec3(1.1,.94,.76)*(1.-.5*snowCover)*giri+keyLight*vec3(1.06,1.,.9)*(sat(dot(n,sun))+.094)*sh*vB.w)*(1.-.5*soak);
  if(soak>.01)col+=intorno*vA.x*(.14*soak*pow(1.-sat(dot(n,normalize(cameraPosition-P))),4.));
  if(snowCover>.01){
    float lies=max(smoothstep(.1,.3,n.y),.6*smoothstep(.55,.85,dot(n.xz,vec2(-.887,-.462)))*(1.-smoothstep(.3,.6,abs(n.y))));
    col=mix(col,vec3(.755,.857,1.)*(intorno*1.25+keyLight*(sat(dot(n,sun))+.18)*sh),lies*snowCover*.9);
  }
#else
  float pelle=vB.z>.5?scorzaMorta(vA.w,vMetri,vA.z,high):vA.w; // (a dead one: corteccia.js)
#ifdef CONTATTO
  // One shade at the foot, not five on top of each other. (Splash, contact, the roots' own shade, moss and the skin of the root left a fiftieth of the light together: black claws laid
  // round a pale stem.) The darker of what its neighbours hide and what the soil hides, gone a forearm above it; the light within reach of the ground is that of the ground.
  float vicino=1.-smoothstep(0.,.62,su),tocco=mix(mix(.44,.36,vFuori.z),1.,smoothstep(-.03,.27+.5*vFuori.z,su+.08*(grit.r-.5))) /* (on a wall the drawn rock stands a hand or two before the height map) */;
  vec3 col=scorza(P,n,vMetri,pelle,vA.z,high+.36*vicino,min(mix(vA.x,max(vA.x,.45),vicino),tocco),vB.w<.99?fiocchi(vB.w):1.,0.);
#else
  vec3 col=scorza(P,n,vMetri,pelle,vA.z,high,vA.x,vB.w<.99?fiocchi(vB.w):1.,0.);
#endif
#endif
  col*=vTinta.rgb;
#ifndef LEGGERO
  // The skin of a root is coarser than that of its stem: beech, birch and fir, smooth above, have fibres
  // along it and folds across, and soil in both.
  float liscio=vFuori.x*(vA.w>.5&&vA.w<1.5||vA.w>3.5&&vA.w<5.5?1.:vA.w>7.5?.6:.25);
  if(liscio>.01){vec4 f1=texture2D(fields,vMetri*vec2(5.3,1.1)),f2=texture2D(fields,vMetri*vec2(2.1,6.7)+.31);col*=mix(1.,(.45+1.1*f1.g)*(.7+.6*f2.r)*(1.-.5*smoothstep(.56,.7,f2.b)),liscio);}
#endif
#ifndef LEGGERO
  // The litter has gathered against the wood: single leaves lie on its lower edge,
  // whole drifts between two roots. The same scans as on the ground (pendio.js).
  float dist=length(cameraPosition-P),mucchio=smoothstep(-.012,.016,vTinta.w+.05*(grit.r-.5)+.03*(grit.g-.5))*(1.-smoothstep(.05,.1,su+.07*(grit.b-.5)))*smoothstep(-.05,.2,normalize(N).y);// (never on an underside that stands free over a slab)
  if((mucchio>0.||su<.26&&dist<30.)&&groundReady>.5&&snowCover<.9){
    // (up a flank the scan goes on as if the ground were folded up)
    vec2 w=(P.xz-n.xz/max(.25,length(n.xz))*su*(1.-mucchio))*.5;float kind=step(.5,grit.b);
    float lh=texture(groundArm,vec3(w,kind)).b,heap=smoothstep(.36,.68,textureLod(fields,P.xz*.41,0.).g),drift=(.006+.05*heap*(1.15-vA.x)+.014*smoothstep(.45,.7,grit.r))*smoothstep(.02,.2,vB.x);
    // (in the angle between two of them it lies a hand deep)
    if(vB.y<0.)drift+=.05*sat(.86-vA.x)*(.35+.65*heap);
    float lit=smoothstep(-.004,.006,drift*(.35+lh)-su)*(1.-smoothstep(20.,30.,dist));
    // (beside a root, never on its back)
    if(vB.y>=0.)lit*=1.-smoothstep(.45,.75,n.y);lit=max(lit*smoothstep(-.3,-.08,normalize(N).y),mucchio);
    if(lit>.01){
      vec3 l=texture(groundMap,vec3(w,kind)).rgb*groundGain[int(kind)];
      // (old brown leaves; a red one only here and there)
      l=mix(min(dot(l,vec3(.3,.59,.11)),.16)*vec3(1.16,.95,.7),l,.18+.5*smoothstep(.64,.74,grit.r))*(.45+.45*smoothstep(.2,.75,lh))*mix(vec3(.62,.6,.56),vec3(.98,.94,.86),grit.g)*(1.-.45*damp*(1.-snowCover));
      vec3 m=normalize(mix(n,vec3(0.,1.,0.),mix(.75,.35,mucchio))+(grit.rgb-.5)*.5*mucchio);
      l*=1.+.35*mucchio;
      col=mix(col,l*(ambientLight(m,P)*mix(mix(.45,.7,mucchio),1.,vA.x)+keyLight*sat(dot(m,sun))*surfaceLight(P,m)),lit*(1.-snowCover));
    }
  }
#elif defined(CONTATTO)
  float dist=length(cameraPosition-P);
  if(su<.6&&dist<60.){
    float sole=sat(sunHere/(smoothstep(-.02,.3,dot(n,sun))+.04)),ombra=min(mix(1.,vA.x,.8),mix(.55,1.,smoothstep(-.02,.2,su)));
    vec4 g1=textureLod(fields,vec2(P.x-P.z,P.y*1.4+.6*P.x)*1.27,max(0.,log2(dist*.3))),g2=textureLod(fields,P.xz*.41,0.);
    // Snow has drifted against the cold side and lies on every toe down there; on the south side the bowl round the stem is bare (ombraFragment).
    if(snowCover>.01){
      float sud=.5+.5*dot(n.xz,normalize(sun.xz+1e-4)),banco=smoothstep(.0,.03,.05+.1*(1.-sud)+.09*(grit.r-.5)+.06*(g1.b-.5)-.05*smoothstep(.6,.9,sud)-su)*snowCover;
      vec3 m=normalize(mix(n,vec3(0.,1.,0.),.7));col=mix(col,vec3(.755,.857,1.)*(ambientLight(m,P)*1.1+keyLight*(sat(dot(m,sun))+.06)*sole)*mix(.7,1.,smoothstep(0.,.05,su)),.95*banco);
    }
    // Moss: on the backs of the roots and up the damp side, a hand or two high, in cushions with bark between them; on a lawn, in the sun, little of it.
    float mt=fract(vA.z*13.7),nord=dot(n.xz,vec2(-.42,-.907)),alza=(.16+.6*mt)*(.22+.78*sat(.45+.75*nord))*(1.-.5*vFuori.y)*(vA.w>3.5&&vA.w<5.5?.5:1.);
    float verde=smoothstep(.0,.2,(.55+.35*mt-.3*vFuori.y)*(1.-smoothstep(0.,alza,su-.1*g1.g))+.3*smoothstep(.35,.85,n.y)*vFuori.x-.62+.9*(g1.r-.5)+.5*(grit.b-.5))*(1.-.85*snowCover)*(1.-vB.z);
    if(verde>.01){
      vec3 m=normalize(n+vec3(0.,.35,0.)+(grit.rgb-.5)*.7);
      col=mix(col,mix(vec3(.034,.05,.013),vec3(.105,.135,.034),smoothstep(.25,.8,grit.g*.6+g1.b*.5))*(1.-.35*damp)*(ambientLight(m,P)+keyLight*(sat(dot(m,sun))+.05)*sole)*ombra,.88*verde);
    }
    // Soil and last year's leaves against the wood: the wedge above the tree, whole drifts between two roots, a crumbling edge everywhere (pendio.js, the same scans as on the ground).
    float mucchio=smoothstep(-.012,.016,vTinta.w+.05*(grit.r-.5)+.03*(grit.g-.5))*smoothstep(-.05,.2,normalize(N).y);
    if((mucchio>0.||su<.2)&&groundReady>.5&&snowCover<.9){
      vec2 w=(P.xz-n.xz/max(.25,length(n.xz))*su*(1.-mucchio))*.5;float kind=step(.5,grit.b);
      vec4 s=texture(groundMap,vec3(w,kind));float lh=s.a,heap=smoothstep(.36,.68,g2.g),drift=.012+.05*heap*(1.15-vA.x)+.02*smoothstep(.45,.7,grit.r);
      if(vB.y<0.)drift+=.05*sat(.86-vA.x)*(.35+.65*heap);
      float lit=smoothstep(-.006,.01,drift*(.35+lh)-su);if(vB.y>=0.)lit*=1.-smoothstep(.45,.75,n.y);lit=max(lit,mucchio);
      if(lit>.01){
        vec3 l=s.rgb*groundGain[int(kind)];
        l=mix(min(dot(l,vec3(.3,.59,.11)),.16)*vec3(1.16,.95,.7),l,.18+.5*smoothstep(.64,.74,grit.r))*(.5+.6*smoothstep(.2,.75,lh))*mix(vec3(.62,.6,.56),vec3(.98,.94,.86),grit.g)*(1.-.45*damp);
        vec3 m=normalize(mix(n,vec3(0.,1.,0.),mix(.75,.45,mucchio))+(grit.rgb-.5)*.5*mucchio);
        col=mix(col,l*1.25*(ambientLight(m,P)*mix(.65,1.,vA.x)+keyLight*sat(dot(m,sun))*sole),lit*(1.-snowCover));
      }
    }
  }
#else
  col=mix(col,vec3(.1,.066,.04)*(ambientLight(n,P)*vA.x+keyLight*sat(dot(n,sun))),smoothstep(-.01,.015,vTinta.w)*(1.-smoothstep(.05,.1,su))*(1.-snowCover));
#endif
  // The trees keep their brightest places below white (end of the tree shader in vegetation.js): the foot must
  // do the same, or a beech in the sun stands white on a cream stem.
  float peak=max(col.r,max(col.g,col.b)),picco=max(0.,peak-.591);
  picco/=1.+picco*2.85*mix(1.,smoothstep(.12,.45,1.-min(col.r,min(col.g,col.b))/max(peak,.0001)),snowCover);
  col*=(min(peak,.591)+picco)/max(peak,.0001);
  gl_FragColor=vec4(aerial(col,P),1.);
}`
// The dark that gathers round the foot and along every root, over ground and grass.
const ombraVertex=/*glsl*/`
invariant gl_Position;
attribute vec2 quadro;
varying vec3 vO,vG;
varying float vF;
varying vec3 vR;
${piantaGLSL}
void main(){
  pianta();
  float far=length(A.xz-cameraPosition.xz),reach=(1.-smoothstep(.45,.85,far/raggio))*(1.-smoothstep(.7,.98,far/(pianta0.w*limite.y)));
  if(reach<=0.||R<.035||abs(A.y-q.y)>4.){gl_Position=vec4(3.,3.,3.,1.);return;}
  float tu=pick*97.3;vec2 cs=vec2(cos(tu),sin(tu)),p=quadro*${ESTESA.toFixed(1)}*R,w=vec2(p.x*cs.x-p.y*cs.y,p.x*cs.y+p.y*cs.x);
  vec3 g=A+ex*w.x+ez*w.y;g.y=terra(g.xz)+.012+.0006*far;
  vO=vec3(quadro*.5+.5,abito);vF=reach;vG=g;vR=vec3((g.xz-A.xz)/R,R);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(g-cameraPosition),1.);
}`
const ombraFragment=/*glsl*/`
uniform highp sampler2DArray ombraM;
uniform float snowCover;
${ricche?'uniform sampler2D fields;\nuniform vec3 sun;':''}
varying vec3 vO,vG;
varying float vF;
varying vec3 vR;
${terraGLSL}
void main(){
  vec2 e=abs(vO.xy-.5)*2.;
  vec2 om=texture(ombraM,vec3(vO.xy,floor(vO.z+.5))).rg;
  float o=om.r,k=vF*(1.-smoothstep(.86,1.,max(e.x,e.y)))*mix(1.,.55,snowCover);
  // (over a step in the ground the net stands off: there it would cut through the roots)
  k*=1.-smoothstep(.05,.13,abs(vG.y-terra(vG.xz)));
  vec3 t=pow(vec3(.2+.8*o),vec3(.92,1.,1.1));
${ricche?`  if(snowCover>.01){
    // In snow a stem stands in a bowl: the sun on its bark and the drops from its crown melt it out, wider on the south side. Its wall is bright where it looks at the sun and blue where it does
    // not, and close to the wood lies wet litter. (All that lies here is multiplied: brown over snow is litter in the same light.)
    float r=length(vR.xy);vec2 via=vR.xy/max(r,.01);vec4 a1=textureLod(fields,vG.xz*.63,0.),a2=textureLod(fields,vG.xz*2.9+.3,1.);
    float sud=.5+.5*dot(via,normalize(sun.xz+1e-4)),orlo=1.+(1.2+.75*sud)*(.65+.7*a1.r)+.25*(a2.g-.5),x=clamp((r-1.)/(orlo-1.),0.,1.),fondo=min(.17,.42*vR.z);
    vec3 nb=normalize(vec3(-via.x,0.,-via.y)*fondo*6.*x*(1.-x)/((orlo-1.)*vR.z)+vec3(0.,1.,0.));
    float lam=clamp((.4+max(0.,dot(nb,sun))/max(sun.y,.16))/1.4,.34,1.2);
    t=pow(vec3(.35+.65*o),vec3(1.12,1.,.86))*mix(vec3(1.),pow(vec3(lam),vec3(1.15,1.,.8))*(1.-.2*(1.-x)*(1.-x)),1.-smoothstep(.97,1.,x));
    float nuda=smoothstep(.3,.5,(1.-o)*(1.2*sud-.08)+.15*om.g*sud+.75*(a2.r-.5)+.4*(a1.b-.5));
    t=mix(t,vec3(.13,.084,.05)*(.45+1.1*a2.b)/vec3(.755,.857,1.),.94*nuda);k=vF*(1.-smoothstep(.86,1.,max(e.x,e.y)))*(1.-smoothstep(.05,.13,abs(vG.y-terra(vG.xz))))*snowCover;
  }\n`:''}  gl_FragColor=vec4(mix(vec3(1.),t,k),1.);
}`

const VICINO=ricche?MEZZO:FINO,TESTA=['pianta0','pianta1','pianta2','pianta3','tinta'],PASSO=20
function stuolo(idx,cap,quadro){
  const g=new T.InstancedBufferGeometry(),data=new T.InstancedInterleavedBuffer(new Float32Array(PASSO*cap),PASSO)
  data.setUsage(T.DynamicDrawUsage)
  TESTA.forEach((k,i)=>g.setAttribute(k,new T.InterleavedBufferAttribute(data,4,4*i)))
  if(quadro)g.setAttribute('quadro',quadro)
  g.setIndex(idx.length&&Math.max(...idx.slice(-6000))<65536?new T.BufferAttribute(new Uint16Array(idx),1):new T.BufferAttribute(new Uint32Array(idx),1))
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e9);g.instanceCount=0
  return {g,data,cap,n:0}
}
export class Radici{
  constructor(u,erba){
    this.root=new T.Group();this.root.name='Radici • roots and trunk feet'
    groundUniforms(u)
    this.ready=false;this.seen={};this.cut=this.cut2=this.cut3=0;this.bins=new Uint16Array(256)
    const tex=s=>{const t=new T.DataTexture(new Float32Array(4*LARGA*righe(s)*TOTALE),LARGA,righe(s)*TOTALE,T.RGBAFormat,T.FloatType);t.name='Radici points';return t}
    this.near=NUDE?new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType):tex(VICINO);this.far=tex(LONTANO)
    this.shade=new T.DataArrayTexture(new Uint8Array(2*OMBRA*OMBRA*TOTALE),OMBRA,OMBRA,TOTALE);Object.assign(this.shade,{format:T.RGFormat,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,name:'Radici shade'})
    const N=erba.near,F=erba.far
    this.own={capN:{value:N.cap.texture},capF:{value:F.cap.texture},frameN:{value:N.frame},frameF:{value:F.frame},raggio:{value:75},pixel:{value:.0005},taglio:{value:100},limite:{value:new T.Vector2(1e4,1e4)},soli:{value:0}}
    const mat=(points,s,o)=>new T.ShaderMaterial({name:'Radici',uniforms:{...u,...foliageMaps(),...this.own,...o,ceppo:{value:points},rows:{value:righe(s)}},vertexShader:vertex,fragmentShader:fragment})
    const quadro=[],qi=[],S=NETTO
    for(let j=0;j<=S;j++)for(let i=0;i<=S;i++){quadro.push(2*i/S-1,2*j/S-1);if(i&&j){const b=j*(S+1)+i,a=b-S-1;qi.push(a-1,b-1,a,a,b-1,b)}}
    this.lods=[stuolo(NUDE?[0,0,0]:indici(VICINO),NUDE?1:TOP[0]),stuolo(indici(LONTANO),TOP[1])]
    const add=(l,m,name,order)=>{const o=new T.Mesh(l.g,m);o.name=name;o.frustumCulled=false;o.matrixAutoUpdate=false;o.layers.set(7);o.renderOrder=order;o.visible=false;l.o=o;this.root.add(o)}
    add(this.lods[0],mat(this.near,VICINO),'Radici • near',2.2);add(this.lods[1],mat(this.far,LONTANO,ricche?{soli:{value:1}}:null),'Radici • far',2.3)
    this.plain=(LONTANO.A*(LONTANO.B-1))*6
    this.dark=stuolo(qi,ricche?48:160,new T.Float32BufferAttribute(quadro,2))
    add(this.dark,new T.ShaderMaterial({name:'Radici shade',uniforms:{...this.own,ombraM:{value:this.shade},snowCover:u.snowCover,playerPos:u.playerPos,fields:u.fields,sun:u.sun},vertexShader:ombraVertex,fragmentShader:ombraFragment,
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8}),'Radici • shade',7.2)
    this.grow()
  }
  // Three quarters of a second of work: beside the game, not in it.
  grow(){
    let left=TOTALE
    const take=({v,near,far,shade})=>{
      if(!NUDE)this.near.image.data.set(near,v*near.length);this.far.image.data.set(far,v*far.length);this.shade.image.data.set(shade,v*shade.length)
      if(--left)return
      for(const t of [this.near,this.far,this.shade]){t.needsUpdate=true;sgombera(t)}
      this.ready=true;this.seen={}
    }
    const alone=()=>{for(let v=0;v<TOTALE;v++)take({v,...forgia(v,VICINO)})}
    this.done=new Promise(ok=>{
      if(typeof Worker!=='function'||!Opera.default){alone();return ok()}
      try{
        const w=new Opera.default()
        w.onmessage=({data})=>{take(data);if(!left){w.terminate();ok()}}
        w.onerror=e=>{w.terminate();console.warn('radici: no worker',e.message||'');left=TOTALE;alone();ok()}
        w.postMessage(VICINO)
      }catch{left=TOTALE;alone();ok()}
    })
  }
  // The trees are those nature.js has chosen; here they are only sorted by how
  // large their foot looks. Nothing is stored: a tree that moves takes its roots along.
  update(game,around){
    if(!this.ready)return
    // No foot without its tree: should the program of the trunks not run, nothing stands here either.
    const bark=game.r?.properties?.get(game.nature.treeParts?.legno??game.nature.treeColor)?.currentProgram;this.root.visible=!(bark?.diagnostics&&!bark.diagnostics.runnable)
    const n=game.nature,cam=game.camera,e=cam.position,m=cam.matrixWorld.elements,S=this.seen,view=game.view,label=view?.label||'High'
    if(S.last===n.last&&Math.abs(S.fov-cam.fov)<.005*cam.fov&&S.label===label&&S.around===around&&S.crown===n.wood?.crown&&Math.abs(e.x-S.x)+Math.abs(e.z-S.z)<1.2&&Math.abs(m[8]-S.a)+Math.abs(m[9]-S.b)+Math.abs(m[10]-S.c)<.03)return
    const cutNow=S.last===undefined||Math.abs(e.x-S.x)+Math.abs(e.z-S.z)>30||S.label!==label
    S.last=n.last;S.crown=n.wood?.crown;S.fov=cam.fov;S.label=label;S.around=around;S.x=e.x;S.z=e.z;S.a=m[8];S.b=m[9];S.c=m[10]
    const [most,plain]=ricche?RICCA:QUANTI[label]??QUANTI.High,only=!ricche&&(lite||label==='Low'),Q=(ricche?.8:.5)*(n.wood?.crown??120),R2=Q*Q,own=this.own
    own.raggio.value=Q;own.pixel.value=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,game.sceneHeight||1080)
    const fl=Math.hypot(m[8],m[10])||1,fx=-m[8]/fl,fz=-m[10]/fl,steep=Math.abs(m[9])>.5,ta=Math.tan(cam.fov*Math.PI/360)*(cam.aspect||1.8)*1.12/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc
    const out=(x,z)=>!steep&&Math.abs(x*fz-z*fx)*cc-(x*fx+z*fz)*sc>4
    const [N,F]=this.lods,D=this.dark,bins=this.bins.fill(0);N.n=F.n=D.n=0
    // key: distance over size of the foot. How far down do the fine ones reach?
    for(let k=0;k<5;k++){
      const o=n.sets[18+k],a=o.instanceMatrix.array
      for(let i=0,c=o.total||0;i<c;i++){
        const j=16*i,x=a[j+12]-e.x,z=a[j+14]-e.z,r2=x*x+z*z;if(r2>R2||out(x,z))continue
        const size=R0[k]*Math.hypot(a[j],a[j+1],a[j+2]);bins[Math.min(255,Math.sqrt(r2)/size*.5|0)]++
      }
    }
    // (and how far the plain ones, and the shade: in a dense wood the near feet come first, whatever tree it is)
    const giu=(most,cap)=>{let sum=0,b=0;while(b<255&&sum+bins[b]<=most)sum+=bins[b++];return b>254?cap:2*b},slow=(old,v)=>cutNow||v>9e3||old>9e3?v:old+(v-old)*.25,few=Math.min(most,N.cap)
    this.cut=slow(this.cut,giu(few,510));this.cut2=slow(this.cut2,giu((only?0:few)+Math.min(plain,F.cap),1e4));this.cut3=slow(this.cut3,giu(D.cap-8,1e4));own.limite.value.set(Math.max(1,this.cut2),Math.max(1,this.cut3))
    const cut=only?0:this.cut;own.taglio.value=Math.max(1,cut)
    for(let k=0;k<5;k++){
      const o=n.sets[18+k],a=o.instanceMatrix.array,h=o.instanceColor?.array
      for(let i=0,c=o.total||0;i<c;i++){
        const j=16*i,x=a[j+12]-e.x,z=a[j+14]-e.z,r2=x*x+z*z;if(r2>R2||out(x,z))continue
        const size=R0[k]*Math.hypot(a[j],a[j+1],a[j+2]),r=Math.sqrt(r2);if(size<.05)continue
        const l=r<cut*size&&N.n<N.cap?N:F;if(l===F&&(F.n>=F.cap||r>this.cut2*size))continue
        for(const t of only||r>.85*Q||r>this.cut3*size||D.n>=D.cap?[l]:[l,D]){const w=t.data.array,v=PASSO*t.n++;for(let q=0;q<15;q++)w[v+q]=a[j+q];w[v+3]=size;w[v+15]=k;for(let q=0;q<3;q++)w[v+16+q]=h?h[3*i+q]:1}
      }
    }
    F.g.setDrawRange(0,only||ricche?this.plain:Infinity);own.soli.value=only?1:0
    for(const l of [N,F,D]){l.g.instanceCount=l.n;l.o.visible=l.n>0;if(l.n){l.data.clearUpdateRanges();l.data.addUpdateRange(0,PASSO*l.n);l.data.needsUpdate=true}}
  }
}
// Only where the ground map of prato.js is there, and on the new trunks (prova.js): the old
// ones carry another bark. ?radici=0 leaves them out.
export const radici=(u,erba)=>real&&prova&&erba?.near?.cap&&!/[?&]radici=0/.test(globalThis.location?.search||'')?new Radici(u,erba):null

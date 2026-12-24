// Strapiombo • the big rock faces of the real roads, from the end of the road cuts
// (rupe.js, 40 m) to the mountains across the valley: Wilmington Notch, the walls
// over the Cascade Lakes, Storm King, the tiers of Kaaterskill Clove, Whiteface.
// tools/balze.mjs cut them out of the lidar: sheets of offsets from a plane that
// leans with the face, two metres fine, so a cliff is measured across its face and
// not from above. Buttresses, gullies and big ledges are the survey's. What is
// smaller is broken here by the rules of the stone: joint sets, cell within cell,
// blocks that fell and left a roof, sheets that peel off a dome, beds of sandstone
// over shale, talus at the foot. All of it is worked out once, on the graphics
// card, while the page loads (bake): height, slope, colour, the light of the
// three suns with every cast shadow, and where water runs down. Drawing it reads
// that back. Nothing changes its detail while the car comes nearer.
import * as T from 'three'
import {real,routeName,landCover,conifer} from './route.js'
import {live,sink,clear} from './balze.js'
import {binary} from './asset.js'
import {common} from './light.js'
import {pietraGLSL} from './litica.js'
import {rockMean} from './terreno.js'
import {roadSuns} from './meridiana.js'
import {poseGLSL} from './neve.js'
import {lite,snello,apparecchio} from './leggero.js'
import {farWoodMaterial} from './vegetation.js'
import {mix as flora,mixGLSL} from './miscela.js'
import {schiarisci,Fascio,sottile} from './fascio.js'
import {Elenco} from './elenco.js'
import {frei} from './frei.js'
import {fette} from './primo.js'
import {campo} from './semina.js'
import {rupestri} from './rupestri.js'
import {respiro as attesa} from './sgombero.js'
import {distante} from './vicinanza.js'
import {orizzonte} from './real-far.js'
import {macchiaGLSL} from './crinale.js'

const {min,max,ceil,floor,hypot,round}=Math
// How each road's stone breaks. col, row: size of the first cells in metres
// (upright columns, or beds). whole: how often a cell stays one piece. slab: share of
// the face that peels in sheets instead. deep: how far blocks stand out, as a share
// of their size. lean: how far the upright joints lean. streak: black water marks.
const ROCK={
  ny86:{col:11,row:15,whole:.26,slab:.3,deep:.15,lean:.12,streak:1,soil:0},
  ny73:{col:12,row:17,whole:.24,slab:.38,deep:.14,lean:-.16,streak:1.1,soil:0},
  ny218:{col:15,row:11,whole:.3,slab:.5,deep:.13,lean:.2,streak:.75,soil:1,tone:.6},
  ny9n:{col:13,row:10,whole:.25,slab:.35,deep:.13,lean:.15,streak:.5,soil:1},
  whiteface:{col:16,row:18,whole:.34,slab:.66,deep:.1,lean:.1,streak:.5,soil:2},
  ny23a:{col:4.2,row:9,whole:.2,slab:.1,deep:.2,lean:.03,streak:.45,soil:0,beds:1,tone:.62}
}[routeName]??{col:13,row:12,whole:.25,slab:.35,deep:.13,lean:.12,streak:.6,soil:0}
const f=x=>(+x).toFixed(4)

// ---- what the bake programs share ----
const noiseGLSL=/*glsl*/`
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 h4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.27*vn(p*2.03+7.7)+.15*vn(p*4.1+3.1)+.08*vn(p*8.3+1.7);}
`
const headGLSL=/*glsl*/`
precision highp float;precision highp int;precision highp sampler2D;
uniform vec2 uAt;       // corner of this sheet in the target, texels
uniform float uTexel;   // metres per texel of the target
uniform float uFine;    // the same of the sheet's finest picture
uniform vec3 uO,uD;     // foot of the plane, and which way it looks
uniform float uFar,uTag;// metres to the road; one number per sheet
#define GRIGIO sqrt(max(0.,1.-uD.y*uD.y))
vec2 here(){return (gl_FragCoord.xy-uAt)*uTexel;}
float sat(float x){return clamp(x,0.,1.);}
`
// The survey under a point of the sheet. r: metres along the plane's normal,
// g: metres to the sheet's end, b: how far the ground there looks up (y of its
// normal), a: how hollow it lies in the big shape, -1 gully .. 1 buttress.
const grezzoGLSL=/*glsl*/`
uniform sampler2D grezzo;uniform vec4 uGrid;uniform float uStep;
vec2 at(ivec2 i){i=clamp(i,ivec2(0),ivec2(uGrid.zw)-1);return texelFetch(grezzo,ivec2(uGrid.xy)+i,0).rg;}
// lowest and highest corner of a cell of the survey
vec2 span(ivec2 i){vec4 c=vec4(at(i).x,at(i+ivec2(1,0)).x,at(i+ivec2(0,1)).x,at(i+1).x);return vec2(min(min(c.x,c.y),min(c.z,c.w)),max(max(c.x,c.y),max(c.z,c.w)));}
`
const pianoFrag=headGLSL+grezzoGLSL+/*glsl*/`
vec4 cr(float f){float a=f*f,b=a*f;return vec4(-.5*b+a-.5*f,1.5*b-2.5*a+1.,-1.5*b+2.*a+.5*f,.5*b-.5*a);}
vec2 base(vec2 p){
  vec2 g=p/uStep;ivec2 i=ivec2(floor(g));vec2 f=g-vec2(i),s=vec2(0.);vec4 x=cr(f.x),y=cr(f.y);
  for(int b=0;b<4;b++)for(int a=0;a<4;a++)s+=at(i+ivec2(a-1,b-1))*x[a]*y[b];
  // (at a crest with nothing behind it the curve must not swing over)
  vec2 c=span(i);s.x=mix(s.x,clamp(s.x,c.x,c.y),smoothstep(2.,5.,(c.y-c.x)/uStep));
  return s;
}
void main(){
  vec2 p=here(),m=base(p);
  float e=max(1.4,uStep*.7);
  vec2 g=vec2(base(p+vec2(e,0.)).x-base(p-vec2(e,0.)).x,base(p+vec2(0.,e)).x-base(p-vec2(0.,e)).x)/(2.*e);
  float up=(-g.y*GRIGIO+uD.y)/sqrt(1.+dot(g,g)),w=0.;
  for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 o=vec2(cos(a),.6*sin(a));w+=base(p+o*13.).x+base(p+o*24.).x;}
  gl_FragColor=vec4(m,up,clamp((m.x-w/16.)/7.,-1.,1.));
}`
// How the stone breaks.
const rompeGLSL=noiseGLSL+/*glsl*/`
struct Pezzo{float h,id,edge,fresh,whole;};
float riga(float i,float s,float j){return i+j*(h1(vec2(i,s))-.5);}
// Cell within cell: upright columns, each cut into its own storeys, each of them
// split again and again along planes that keep near the two joint sets. A piece
// stands out or lies back by a share of its size, leans, or has fallen out.
Pezzo rompe(vec2 p,vec2 L,float seed,float least){
  Pezzo z;z.h=0.;z.fresh=0.;z.whole=0.;
  vec2 w=p+(vec2(vn(p/L.x*.34+3.),vn(p/L.x*.3+17.))-.5)*L.x*.8+(vec2(vn(p/L.x*2.3+31.),vn(p/L.x*2.1+53.))-.5)*L.x*.17+(vec2(vn(p*.61+81.),vn(p*.57+13.))-.5)*1.1+(vec2(vn(p*1.3+11.),vn(p*1.2+43.))-.5)*.7+(vec2(vn(p*3.7+61.),vn(p*3.4+23.))-.5)*.24;
  w.x+=w.y*${f(ROCK.lean)};
  float i=floor(w.x/L.x),x0=riga(i,seed,.7),x1=riga(i+1.,seed,.7),u=w.x/L.x;
  if(u<x0){i-=1.;x1=x0;x0=riga(i,seed,.7);}else if(u>=x1){i+=1.;x0=x1;x1=riga(i+1.,seed,.7);}
  float hi=h1(vec2(i,seed+5.)),lr=L.y*(.5+hi),v=w.y/lr+17.*h1(vec2(i,seed+9.)),s2=seed+13.+i*3.7,j=floor(v),y0=riga(j,s2,.66),y1=riga(j+1.,s2,.66);
  if(v<y0){j-=1.;y1=y0;y0=riga(j,s2,.66);}else if(v>=y1){j+=1.;y0=y1;y1=riga(j+1.,s2,.66);}
  vec2 e=.5*vec2((x1-x0)*L.x,(y1-y0)*lr),q=vec2(w.x-.5*(x0+x1)*L.x,(v-.5*(y0+y1))*lr);
  z.edge=min(e.x-abs(q.x),e.y-abs(q.y));z.id=h1(vec2(i*1.7+j*11.3,seed+j));
  float a=min(e.x,e.y),r0=h1(vec2(z.id*331.,seed));
  z.h=a*${f(ROCK.deep)}*2.*(r0-.55)+dot(q,(h4(vec2(z.id*77.,seed)).xy-vec2(.5,.56))*vec2(.2,.24));
  // (they fall in some parts of a wall, and others stay whole for a thousand years)
  float poor=smoothstep(.5,.68,vn(p/L.x*.47+seed+71.)*.75+.25*vn(p/L.x*1.3+seed+7.));
  for(int k=0;k<6;k++){
    vec4 r=h4(vec2(z.id*977.3+float(k)*3.1,seed+float(k)));
    a=min(e.x,e.y);
    if(a<least)break;
    if(r.w<${f(ROCK.whole)}*(k==0?.6:1.)){z.whole=a;break;}
    bool across=e.y*(.7+.6*r.x)>e.x;
    float t=(r.y-.5)*(fract(r.y*37.)<.16?2.1:.42),E=across?e.y:e.x,c=(r.z-.5)*.95*E;
    vec2 n=across?vec2(sin(t),cos(t)):vec2(cos(t),sin(t));
    float d=dot(q,n)-c,s=d<0.?-1.:1.;
    z.edge=min(z.edge,abs(d));
    q-=n*(.5*(s*E+c));E=.5*(E-s*c);if(across)e.y=E;else e.x=E;
    z.id=h1(vec2(z.id*531.7,s*3.3+float(k)*7.7+seed));
    float b=fract(z.id*91.7),g=fract(z.id*37.3);a=min(e.x,e.y);
    // A few stand proud. Some have fallen out, and a block can only leave where it is
    // free to: the scar is deepest under its roof and in one corner, and runs out
    // below and to the other side. (A pocket closed all round looks like a window.)
    float gone=(k<2?.3:.2)*poor,out0=b>.9?1.1*g:.62*(g-.5);
    if(b<gone){
      vec2 t=clamp(.5+.5*q/e*vec2(g<.5?1.:-1.,1.),0.,1.);float bite=t.y*t.y*mix(.25,1.,smoothstep(0.,.8,t.x));
      out0=-2.3*(.45+g)*bite;z.fresh=max(z.fresh,step(.6,fract(g*7.3))*smoothstep(0.,.35,t.y)*step(float(k),2.5));
    }
    z.h+=a*${f(ROCK.deep)}*2.*out0+dot(q,(vec2(fract(z.id*17.1),fract(z.id*23.9))-vec2(.5,.57))*vec2(.3,.34)/(1.+.45*float(k)));
  }
  return z;
}
// Sheets that peel off a dome: a lip that hangs over the sheet below it.
float sfoglia(vec2 p,float S,float seed,out float lip){
  float v=(p.y+S*.95*(vn(p/S*.42+seed)-.5)*2.+S*.34*(vn(p/S*1.7+seed*3.)-.5)*2.+.25*p.x)/S,i=floor(v),q=v-i;
  float t=.06*S*smoothstep(.36,.62,vn(vec2(p.x/S*.5+i*7.3,i*3.1+seed)));
  lip=(1.-smoothstep(0.,.05,q))*step(.02,t);
  return t*(1.-q)*(.8+.4*h1(vec2(i,seed)));
}
// Blocks at the foot of a face, half sunk: x height, y number, z how near the middle
vec3 massi(vec2 p,float S,float much,float seed){
  vec2 g=p/S,c=floor(g);vec3 b=vec3(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 k=c+vec2(float(i),float(j));vec4 r=h4(k+seed*17.);if(r.w>much)continue;
    vec2 q=g-k-.5-.7*(r.xy-.5);float R=.16+.42*r.z*r.z,t=6.283*fract(r.x*7.7);
    q=mat2(cos(t),sin(t),-sin(t),cos(t))*q;q.x*=1.25;
    // cut by five planes
    float h=.5+.4*fract(r.x*5.3)+dot(q,vec2(r.y,r.z)-.5)/R*.5;for(int n=0;n<5;n++){float a=float(n)*1.2566+.9*(fract(r.y*float(n*5+3))-.5);h=min(h,(1.-dot(q,vec2(cos(a),sin(a)))/R)*(1.1+1.6*fract(r.z*float(n*7+5))));}
    h*=R*S*.95;if(h>b.x)b=vec3(h,r.y,1.);
  }
  return b;
}
`
// The Catskills lie in level beds. A unit of them: shale below, which crumbles back
// and carries earth and trees, sandstone above, which stands over it. They follow
// the height over the sea, so one ledge runs on from sheet to sheet; no two are of
// one thickness, and along the wall they swell, thin out and end.
const stratiGLSL=/*glsl*/`
struct Strato{float i,f,soft,sand,hb,along,green;}; // number; metres over its foot; how much of that is shale; and sandstone; its own number; how strong here; overgrown
Strato strati(vec2 p,vec2 q,vec4 m,float big){
  Strato s;
  float Y=uO.y+p.y*GRIGIO+m.r*uD.y+.012*p.x+3.*(vn(q*.015)-.5)+.8*(vn(q*.083+9.)-.5)+.3*(vn(q*.41+2.)-.5);
  float L=${f(ROCK.row)}*big,v=Y/L,i=floor(v),y0=riga(i,41.,.86),y1=riga(i+1.,41.,.86);
  if(v<y0){i-=1.;y1=y0;y0=riga(i,41.,.86);}else if(v>=y1){i+=1.;y0=y1;y1=riga(i+1.,41.,.86);}
  float thick=(y1-y0)*L;s.i=i;s.f=(v-y0)*L;s.hb=h1(vec2(i,7.7));
  s.along=vn(vec2(q.x/(43.*big)+i*5.3,i*2.7))*.7+.3*vn(vec2(q.x/(13.*big)+i*9.1,i*1.3));
  float strong=smoothstep(.38,.6,s.hb)*smoothstep(.3,.5,s.along);
  s.soft=thick*mix(.82,.3+.25*h1(vec2(i,3.3)),strong);s.sand=thick-s.soft;s.hb=mix(.15,.35+.65*s.hb,strong);
  float t=s.f/s.soft;
  s.green=t<1.?smoothstep(.95,.6,t+.5*(vn(q*.37+5.)-.5))*smoothstep(.2,.42,m.b+.3*(vn(q*.1+13.)-.5)):smoothstep(.5,.12,s.sand-(s.f-s.soft))*.7;
  return s;
}
`
const bigGLSL=ROCK.beds?'(uFar<600.?1.:uFar<1500.?1.4:1.9)':'(1.+min(uFar,2400.)*.00042)'
// Low growth where the ground is gentle: juniper, blueberry, fern, seedlings of
// spruce. Without it a tread is a smooth brown sheet from afar. x height, y number
const cespiGLSL=/*glsl*/`
vec2 verde(vec2 p,vec2 q,vec4 m,float big){
  float s=max(smoothstep(.56,.76,m.b),smoothstep(8.,2.5,m.g)*smoothstep(.3,.5,m.b));
${ROCK.beds?'  s=max(s,strati(p,q,m,big).green);':''}
  float S=max(1.8,uFine*3.),much=.85*smoothstep(.75,1.05,uFine)*s*smoothstep(.34,.58,vn(q*.085+43.)*.7+.3*vn(q*.31+4.)+.12*s+.3*smoothstep(9.,3.,m.g)*smoothstep(.3,.5,m.b))*smoothstep(.4,1.6,m.g);vec2 b=vec2(0.);
  if(much<.03)return b;
  vec2 g=q/S,c=floor(g);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 k=c+vec2(float(i),float(j));vec4 r=h4(k+91.);if(r.w>much)continue;
    vec2 d=g-k-.5-.8*(r.xy-.5)+.34*(vec2(vn(g*2.7+3.),vn(g*2.5+71.))-.5);d.x*=.7+.5*r.x;float R=.24+.42*r.z*r.x,h=1.-dot(d,d)/(R*R);
    if(h>0.){h=sqrt(h)*R*S*(.35+.5*r.x)*(.6+.8*vn(g*5.3));if(h>b.x)b=vec2(h,r.z);}
  }
  return b;
}
`
// Everything smaller than the survey, in metres along the plane's normal.
const formaGLSL=rompeGLSL+(ROCK.beds?stratiGLSL:'')+cespiGLSL+/*glsl*/`
uniform sampler2D piano;uniform vec4 uPlan; // where the survey picture of this sheet lies: uv = xy + st * zw
vec4 survey(vec2 p){return textureLod(piano,uPlan.xy+p*uPlan.zw,0.);}
struct Faccia{float h,id,edge,fresh,steep,lip,shale,stone,red,bush;};
Faccia faccia(vec2 p,vec4 m){
  Faccia z;
  vec2 q=p+uTag*613.;
  float big=${bigGLSL},fade=smoothstep(1.,8.,m.g),up=m.b;
  z.steep=1.-smoothstep(.57,.69,up+.16*(vn(q*.21+5.)-.5));
  float least=max(uFine*2.6,.34),lip=0.;
  z.shale=0.;z.stone=0.;z.red=0.;z.bush=0.;
${ROCK.beds?/*glsl*/`
  Strato t=strati(p,q,m,big);z.red=step(.86,h1(vec2(t.i,6.6)));
  float over=t.f-t.soft,back=(.4+1.3*h1(vec2(t.i,8.8)))*big,lead=t.hb*1.6*big*smoothstep(.12,.45,t.along);
  if(over<0.){
    // shale: hollow under the lip, coming out to a foot of its own crumbs
    float g=t.f/t.soft;
    z.shale=1.;z.h=-back*smoothstep(.12,1.,g+.18*(vn(q*.45)-.5))+.22*(vn(vec2(q.x*.35,t.f*3.1))-.5)+.3*(fbm(q*.8)-.5);
    // (the lip is round underneath)
    z.h=mix(z.h,lead,.8*pow(smoothstep(-.7*big,0.,over),2.));
    z.id=fract(t.hb*7.7+floor(t.f*1.3)*.37);z.edge=9.;z.fresh=0.;
  }else{
    // Sandstone: beds within beds. The first parting runs through and swells; the
    // finer ones belong to a stretch of 6 to 28 m, end there at a joint, and the
    // next stretch is divided otherwise: no line runs along the whole wall.
    float cw=(6.+22.*h1(vec2(t.i,9.1)))*sqrt(big),cx=q.x/cw+.25*(vn(vec2(over*.35,t.i*5.1))-.5)+t.i*3.7,ci=floor(cx),c0=riga(ci,t.i+11.,.8),c1=riga(ci+1.,t.i+11.,.8);
    if(cx<c0)ci-=1.;else if(cx>=c1)ci+=1.;
    float lo=0.,hi=t.sand,n=h1(vec2(t.i,2.2)),fine=max(.3,least*1.3);
    for(int k=0;k<4;k++){
      float th=hi-lo,g=h1(vec2(n*913.7,float(k)+(k==0?0.:ci*3.1)));if(th<fine*2.2||k>1&&g<.3)break;
      float c=lo+th*clamp(.2+.6*fract(g*7.7)+.34*(vn(vec2(q.x/(k==0?21.*big:8.*big),n*71.+float(k)*9.))-.5),.12,.88);
      if(over<c){hi=c;n=fract(n*3.7+g*1.31+.17);}else{lo=c;n=fract(n*5.3+g*2.17+.59);}
    }
    float t2=hi-lo,f2=over-lo,hj=n;
    Pezzo b=rompe(vec2(q.x+n*371.,f2),vec2(${f(ROCK.col)}*sqrt(big)*(.4+1.2*h1(vec2(n*77.,1.))),max(2.,t2*2.2)),n*57.+3.,least);
    // (thin beds lie a hand further back, the thick ones carry the wall)
    float stand=lead+(hj-.5)*.55*big*smoothstep(.2,1.2,t2)-.3*big*smoothstep(1.1,.35,t2/sqrt(big));
    z.h=b.h*1.25+stand;z.id=fract(b.id+t.hb);z.edge=min(b.edge,min(f2,t2-f2)+.06);z.fresh=b.fresh;
  }
`:/*glsl*/`
  Pezzo b=rompe(q,vec2(${f(ROCK.col)},${f(ROCK.row)})*big,uTag*9.+1.,least);
  // where the rock is whole it peels instead of breaking
  float whole=smoothstep(${f(.72-.5*ROCK.slab)},${f(.86-.5*ROCK.slab)},vn(q/(38.*big)+5.)*.7+.3*vn(q/(11.*big)+2.));
  float l0,l1,s=sfoglia(q,17.*big,uTag+1.,l0)+.5*sfoglia(q*vec2(-1.,1.)+31.,7.*big,uTag+4.,l1);
  lip=max(l0,.6*l1)*whole;
  z.h=mix(b.h,s*1.5+b.h*.16,whole);z.id=mix(b.id,floor(b.id*3.)/3.,whole);z.edge=b.edge+whole*3.*step(.25,h1(vec2(b.id,2.)));z.fresh=b.fresh*(1.-whole);
  // clefts between the great columns, now and then
  float cx=q.x+q.y*.11+5.*(vn(q*.05)-.5),cw=34.*big,ci=floor(cx/cw),cd=abs(cx-(ci+.5+.6*(h1(vec2(ci,uTag))-.5))*cw);
  z.h-=(1.1+2.2*h1(vec2(ci,uTag+3.)))*big*step(.42,h1(vec2(ci,uTag+5.)))*exp(-sq0(cd/(.7+.9*h1(vec2(ci,8.)))))*smoothstep(.3,.6,vn(vec2(q.y*.03,ci)));
`}
  z.lip=lip;
  // worn: it is rough all over, more so along the joints
  float rough=(fbm(q*.55)-.5)*.62+(fbm(q*1.9+5.)-.5)*.26;
  z.h+=rough*(.6+.9*exp(-z.edge*2.));
  z.h-=.3*min(1.,least)*exp(-z.edge/(.06+.35*least));
  // (the ground behind has stepped back by a metre or three, tools/balze.mjs: no niche is deeper)
  {float lim=clamp(1.+uFar*.0022,1.2,3.4)*.82;z.h=z.h<0.?-lim*(1.-exp(z.h/lim)):2.2*lim*(1.-exp(-z.h/(2.2*lim)));}
  z.h*=z.steep;
  // Gentle ground between and below the walls: hummocks, and the blocks that fell.
  float heap=0.;for(int k=1;k<=4;k++)heap=max(heap,(1.-smoothstep(.42,.62,survey(p+vec2(0.,8.*float(k)*big)).b))*(1.-.18*float(k)));
  float loose=(1.-z.steep)*heap*smoothstep(.24,.56,vn(q*.045+uTag*31.)+.35*(vn(q*.16)-.5));
  vec3 s0=massi(q,7.5*big,.4*loose,3.),s1=massi(q+11.,3.6*big,.55*loose,5.),s2=massi(q+23.,1.7*big,.7*loose,7.);
  vec3 st=s0.x>s1.x?s0:s1;if(s2.x>st.x)st=s2;
  z.h+=(1.-z.steep)*(.7*(fbm(q*.16)-.5)-.25);
  if(st.x>.05){z.h+=st.x;z.stone=1.;z.id=st.y;z.edge=1.;z.fresh=step(.8,fract(st.y*7.));}
  else{vec2 b=verde(p,q,m,big);if(b.x>.05){z.h+=b.x;z.bush=.02+b.y;z.edge=1.;z.fresh=0.;}}
  z.h=z.h*mix(fade,1.,z.stone*.75);
  return z;
}
`.replace('sq0(','(')
const altoFrag=headGLSL+formaGLSL.replace(/exp\(-\(cd\/\((.*?)\)\)\)\*smoothstep/,(m,a)=>`exp(-pow(cd/(${a}),2.))*smoothstep`)+/*glsl*/`
void main(){
  vec2 p=here();vec4 m=survey(p);float h=m.r+faccia(p,m).h;
  // its last metres dive into the hill, along no straight line
  h-=4.5*smoothstep(3.4,0.,m.g+3.2*(fbm(p*.37+uTag*57.)-.5));
  gl_FragColor=vec4(h,0.,0.,1.);
}`
// Slope, how much sky a point sees, and where soil lies.
const pelleFrag=headGLSL+rompeGLSL+(ROCK.beds?stratiGLSL:'')+cespiGLSL+/*glsl*/`
uniform sampler2D alto,piano;uniform vec4 uPlan;uniform vec2 uSize;
float H(ivec2 i){return texelFetch(alto,i,0).r;}
float Hs(vec2 t){return textureLod(alto,t/uSize,0.).r;}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy);vec2 p=here();float h=H(i);
  vec2 g=vec2(H(i+ivec2(1,0))-H(i-ivec2(1,0)),H(i+ivec2(0,1))-H(i-ivec2(0,1)))/(2.*uTexel);
  g*=min(1.,2.6/max(length(g),1e-3));
  vec3 n=normalize(vec3(-g,1.));
  // the horizon in ten directions, out to nine metres
  float open=0.,turn=.628*vn(p*1.7);
  for(int k=0;k<10;k++){
    float a=float(k)*.6283+turn,top=0.;vec2 d=vec2(cos(a),sin(a));
    for(int j=0;j<5;j++){float r=max(uTexel*1.5,.3)*pow(2.1,float(j));top=max(top,(Hs(gl_FragCoord.xy+d*r/uTexel)-h)/r);}
    open+=1.-top/sqrt(1.+top*top);
  }
  // Soil needs a tread: the slope over a metre and a half.
  float e=max(.8,uTexel*2.)/uTexel;
  vec2 w=vec2(Hs(gl_FragCoord.xy+vec2(e,0.))-Hs(gl_FragCoord.xy-vec2(e,0.)),Hs(gl_FragCoord.xy+vec2(0.,e))-Hs(gl_FragCoord.xy-vec2(0.,e)))/(2.*e*uTexel);
  float up=(-w.y*GRIGIO+uD.y)/sqrt(1.+dot(w,w)),hollow=1.-open*.1;
  float soil=smoothstep(.57,.72,up+.36*(fbm(p*.3/max(1.,uTexel*1.4)+uTag*77.)-.5)+.25*hollow-.02);
${ROCK.beds?`  soil=max(soil,strati(p,p+uTag*613.,textureLod(piano,uPlan.xy+p*uPlan.zw,0.),${bigGLSL}).green*smoothstep(.3,.55,up+.3*hollow));`:''}
  {vec4 e=textureLod(piano,uPlan.xy+p*uPlan.zw,0.);soil=max(soil,smoothstep(5.5,2.,e.g+5.*(fbm(p*.23+uTag*31.)-.5))*smoothstep(.12,.4,up+.4*hollow));}
  soil=max(soil,step(.05,verde(p,p+uTag*613.,textureLod(piano,uPlan.xy+p*uPlan.zw,0.),${bigGLSL}).x));
  gl_FragColor=vec4(n.xy*.5+.5,open*.1,soil);
}`
// Colour of the stone and of what grows on it; alpha: where water runs.
const tintaFrag=headGLSL+formaGLSL.replace(/exp\(-\(cd\/\((.*?)\)\)\)\*smoothstep/,(m,a)=>`exp(-pow(cd/(${a}),2.))*smoothstep`)+/*glsl*/`
uniform sampler2D alto,pelle,fields;uniform vec2 uSize;
`+pietraGLSL+/*glsl*/`
void main(){
  vec2 p=here(),uv=gl_FragCoord.xy/uSize;vec4 m=survey(p),s=textureLod(pelle,uv,0.);
  Faccia z=faccia(p,m);float h=textureLod(alto,uv,0.).r;
  vec3 S=normalize(vec3(uD.z,0.,-uD.x)),U=cross(uD,S),P=uO+S*p.x+U*p.y+uD*h;
  vec2 nm=s.xy*2.-1.;vec3 n=normalize(S*nm.x+U*nm.y+uD*sqrt(max(.02,1.-dot(nm,nm))));
  // Water comes over a lip or out of a seam and marks the face below it, wide at
  // the top, in threads further down, always in the same lanes.
  float run=0.;vec2 q=p+uTag*613.;
  float lane=smoothstep(.5,.68,.6*vn(vec2(q.x*.17+.4*(vn(q*.09)-.5),q.y*.012))+.28*vn(vec2(q.x*.62,q.y*.02+5.))+.16*vn(vec2(q.x*2.1,q.y*.05)));
  for(int k=1;k<=14;k++){float y=float(k)*float(k)*.17+.5;vec2 t=gl_FragCoord.xy+vec2(.35*(vn(vec2(y*.3,q.x*.4))-.5)*y,y)/uTexel;vec4 a=textureLod(pelle,t/uSize,0.);run=max(run,a.a*exp(-y/30.));}
  run=max(run,.5*z.lip);
  float wall=1.-smoothstep(.55,.76,n.y);
  float water=sat(lane*(.5+1.3*run)+.5*smoothstep(.55,.78,vn(vec2(q.x*.5,q.y*.03+9.)))*run)*wall*(1.-z.stone);
  float cav=mix(s.b,1.,.45)*mix(1.,smoothstep(-.02,.25+.3*uFine,z.edge+.12),.2+.6*smoothstep(.45,.7,vn(q*.31+27.)));
  // Weather made the whole wall one colour; only what broke lately has its own
  // (low numbers are fresh, litica.js).
  float id=${ROCK.beds?'z.red>.5?.0715:.37':'.37'},wash=water*${f(min(1,ROCK.streak))},pale=z.stone>.5?0.:z.fresh*smoothstep(.42,.66,.6*vn(q*.7+19.)+.4*vn(q*2.3+3.));
  vec3 c=pietra(vec3(1.),P,n,id,cav,wash);if(pale>.01)c=mix(c,pietra(vec3(1.),P,n,.1166+.01*z.id,cav,wash),.6*pale);
  // big zones that the weather has darkened, others that it washes
  c*=mix(.82,1.09,smoothstep(.3,.7,vn(q*.034+3.)*.65+.35*vn(q*.11)))*(.97+.06*fract(z.id*13.7))*${f(ROCK.tone??.72)};
${ROCK.beds?`  c=mix(c,mix(vec3(.062,.057,.05),vec3(.074,.055,.045),step(.66,fract(z.id*5.7)))*(.7+.6*fbm(q*2.3)),z.shale*.9);c*=vec3(1.,.985,.9);`:''}
  // Soil on the treads: litter, moss, dark earth, blueberry gone red, dry grass.
  // (on the far walls the patches grow with the texel, or they turn to camouflage)
  q=(P.xz+P.y*vec2(.31,-.27))/max(1.,uFine*2.2);float a=fbm(q*.31+7.),b=fbm(q*.52+3.);
  float d0=mix(.5,fbm(q*2.1+13.),.6);vec3 g=mix(vec3(.096,.064,.036),vec3(.055,.041,.027),smoothstep(.36,.66,.75*b+.25*d0));
  g=mix(g,vec3(.052,.056,.026),.6*smoothstep(.52,.7,a+.15*(d0-.5)));
  g=mix(g,${ROCK.soil===1?'vec3(.112,.047,.032)':ROCK.soil===2?'vec3(.12,.075,.045)':'vec3(.15,.085,.035)'},smoothstep(.52,.68,.75*fbm(q*.5+31.)+.25*d0)*.6);
  g=mix(g,vec3(.17,.135,.075),smoothstep(.54,.7,.75*fbm(q*.42+57.)+.25*d0)*.45);
  if(z.bush>0.)g=mix(z.bush<${ROCK.soil===2?'.8':'.55'}?vec3(.032,.041,.02):z.bush<.78?${ROCK.soil===1?'vec3(.075,.04,.028)':'vec3(.082,.042,.026)'}:vec3(.1,.074,.034),g,.35)*(.7+.6*vn(q*3.1));
  c=mix(c,g*(.7+.6*d0),s.a*(1.-.6*z.stone));if(z.stone>.5)c=mix(c,vec3(.05,.058,.026)*(.6+d0),smoothstep(.45,.75,n.y+.5*(b-.5))*.6);
  gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),water);
}`
// What the three suns reach, and how deep in a gully it lies.
const oreFrag=headGLSL+/*glsl*/`
uniform sampler2D alto,piano;uniform vec4 uPlan;uniform vec2 uSize;uniform vec3 uSun[3];uniform float uHalf;
float Hs(vec2 t){return textureLod(alto,t/uSize,0.).r;}
void main(){
  vec2 t=gl_FragCoord.xy*uHalf,p=(t-uAt)*uTexel;float h=Hs(t);vec3 v=vec3(1.);
  float grain=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int k=0;k<3;k++){
    vec3 s=uSun[k];float l=length(s.xy);if(l<1e-3)continue;
    vec2 d=s.xy/l;float rise=s.z/l,r=uTexel*(1.2+.35*grain),lit=1.;
    if(rise<-.7){v[k]=0.;continue;}
    for(int j=0;j<34;j++){
      // (every point looks at other distances, or the steps show as stripes in the shade)
      float q=r+(grain-.5)*(.15*r+.35*uTexel),gap=h+rise*q+.03+uTexel*.25-Hs(t+d*q/uTexel);
      lit=min(lit,gap/(q*.022+uTexel*.35)+.5);
      if(lit<0.||r>85.)break;
      r*=1.15;r+=uTexel*.35;
    }
    v[k]=sat(lit);
  }
  gl_FragColor=vec4(v,textureLod(piano,uPlan.xy+p*uPlan.zw,0.).a*.5+.5);
}`
// Heights for the mesh: the mean of the picture around every vertex.
const reteFrag=headGLSL+grezzoGLSL+/*glsl*/`
uniform sampler2D alto,piano;uniform vec4 uPlan;uniform vec2 uSize,uFrom;
void main(){
  vec2 p=(gl_FragCoord.xy-.5-uAt)*uTexel,t=uFrom+p/uFine;float w=uTexel/uFine,h=0.;
  // (a tent wider than the next vertices, or a slanting ledge gets teeth)
  float all=0.;for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 o=vec2(float(i),float(j))*.45;float k=(1.-abs(o.x)/1.7)*(1.-abs(o.y)/1.7);all+=k;h+=textureLod(alto,(t+o*w)/uSize,0.).r*k;}
  h*=16./all;
  // No corner where the sheet has ended, nor where it leaps from a crest to what
  // the plane sees behind it: another sheet shows that side (vertex).
  vec2 c=span(ivec2(floor(p/uStep)));
  if(textureLod(piano,uPlan.xy+p*uPlan.zw,0.).g<.3||c.y-c.x>(uStep>2.5?2.2*uStep+.5:9.))h=1.6e5;
  gl_FragColor=vec4(h/16.,0.,0.,1.);
}`
// A square of broken stone that repeats, for what is finer than the sheets:
// normal in xy, how open (joints dark) in z, shade of the piece in w.
const TILE=20,SPLIT=7
const pezzaGLSL=/*glsl*/`
precision highp float;precision highp int;
uniform float uN;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 h4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float vp(vec2 p,float n){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 a=mod(i,n),b=mod(i+1.,n);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
`
const tramaFrag=pezzaGLSL+/*glsl*/`
float edge(float i,float n,float s){float k=mod(i,n);return i+.7*(h1(vec2(k,s))-.5);}
vec3 pezzi(vec2 u){ // u 0..1; height in tiles, edge, id
  vec2 w=u+(vec2(vp(u*5.,5.),vp(u*5.+.5,5.))-.5)*.05+(vec2(vp(u*21.,21.),vp(u*21.+.5,21.))-.5)*.008;
  const float N=${SPLIT}.;
  float x=w.x*N,i=floor(x),x0=edge(i,N,1.),x1=edge(i+1.,N,1.);
  if(x<x0){i-=1.;x1=x0;x0=edge(i,N,1.);}else if(x>=x1){i+=1.;x0=x1;x1=edge(i+1.,N,1.);}
  float c=mod(i,N),M=3.+floor(4.*h1(vec2(c,5.))),y=w.y*M+h1(vec2(c,6.)),j=floor(y),y0=edge(j,M,c+9.),y1=edge(j+1.,M,c+9.);
  if(y<y0){j-=1.;y1=y0;y0=edge(j,M,c+9.);}else if(y>=y1){j+=1.;y0=y1;y1=edge(j+1.,M,c+9.);}
  float r=mod(j,M),id=h1(vec2(c*1.7+r*11.3,3.));
  vec2 e=.5*vec2((x1-x0)/N,(y1-y0)/M),q=vec2((x-.5*(x0+x1))/N,(y-.5*(y0+y1))/M);
  float ed=min(e.x-abs(q.x),e.y-abs(q.y)),h=0.;
  for(int k=0;k<6;k++){
    vec4 g=h4(vec2(id*977.3+float(k)*3.1,float(k)));float a=min(e.x,e.y);
    if(a<.0035||g.w<.2)break;
    bool across=e.y*(.7+.6*g.x)>e.x;float t=(g.y-.5)*(fract(g.y*37.)<.2?2.2:.5),E=across?e.y:e.x,m=(g.z-.5)*.95*E;
    vec2 n=across?vec2(sin(t),cos(t)):vec2(cos(t),sin(t));float d=dot(q,n)-m,s=d<0.?-1.:1.;
    ed=min(ed,abs(d));q-=n*(.5*(s*E+m));E=.5*(E-s*m);if(across)e.y=E;else e.x=E;
    id=h1(vec2(id*531.7,s*3.3+float(k)*7.7));a=min(e.x,e.y);
    float b=fract(id*91.7),z=fract(id*37.3);
    vec2 l=clamp(.5+.5*q/e*vec2(z<.5?1.:-1.,1.),0.,1.);
    h+=a*.2*(b<.16?-1.7*(.5+z)*l.y*l.y*mix(.3,1.,l.x):b>.9?z:.55*(z-.5))+dot(q,(vec2(fract(id*17.1),fract(id*23.9))-vec2(.5,.56))*vec2(.26,.3));
  }
  h+=.0016*(vp(u*64.,64.)-.5)+.0008*(vp(u*150.,150.)-.5)+.0004*(vp(u*320.,320.)-.5);
  h-=.0022*exp(-ed*900.);
  return vec3(h,ed,id);
}
void main(){
  vec2 u=gl_FragCoord.xy/uN;float e=1./uN;vec3 a=pezzi(u);
  vec2 g=vec2(pezzi(u+vec2(e,0.)).x-pezzi(u-vec2(e,0.)).x,pezzi(u+vec2(0.,e)).x-pezzi(u-vec2(0.,e)).x)/(2.*e);
  g*=min(1.,1.5/max(length(g),1e-4));
  vec3 n=normalize(vec3(-g,1.));
  gl_FragColor=vec4(n.xy*.5+.5,mix(1.,mix(.4,1.,smoothstep(0.,.0026,a.y)),smoothstep(.32,.62,vp(u*17.,17.)))*(.86+.28*vp(u*90.,90.)),a.z);
}`

// The ground of the treads as another such square, seen from above: shrubs, tufts
// and litter. Normal in xy (x east, y south), how open in z, what stands there in w
// (0 litter, from .1 tufts, from .4 fern, blueberry and stones, from .7 shrubs).
const PRATO=14
const pratoFrag=pezzaGLSL+/*glsl*/`
vec3 terra(vec2 u){ // height in tiles; kind: leaves .. low plants; stone
  vec2 v=u+.022*(vec2(vp(u*23.+3.1,23.),vp(u*23.+7.7,23.))-.5)+.009*(vec2(vp(u*67.+1.3,67.),vp(u*67.+5.9,67.))-.5);
  float n1=vp(v*73.+1.,73.)-.5,n2=vp(v*151.+1.,151.)-.5,bush=0.,st=0.;
  float h=.006*vp(v*29.,29.)+.0042*vp(v*61.+3.,61.)+.0026*vp(v*127.+5.,127.)+.0015*vp(v*257.+9.,257.);
  // (single plants and stones, ragged by the noise: a round one looks like a bean from the road)
  for(int s=1;s<3;s++){
    float n=s==1?13.:31.,much=s==1?.34:.4;vec2 g=v*n,c=floor(g);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 k=c+vec2(float(i),float(j));vec4 r=h4(mod(k,n)+float(s)*31.);
      vec2 d=g-k-.5-.7*(r.xy-.5);float R=.16+.34*r.z*r.x;
      float leaf=smoothstep(.1,.75,1.-length(d)/R+1.1*n1+.8*n2)*(s==1?1.:.6),block=1.-max(abs(d.x+.5*d.y),1.4*abs(d.y-.4*d.x))/(R+.1)+.5*n1+.3*n2;
      if(r.w<much)bush=max(bush,leaf);else if(s==2&&r.w<much+.07&&block>.12)st=1.;
    }
  }
  st*=step(bush,.12);h+=.014*bush*(.35+.65*vp(v*97.+2.,97.))+.005*st;
  return vec3(h,max(.62*(.4*vp(v*37.+1.,37.)+.32*vp(v*83.+3.,83.)+.28*vp(v*191.+6.,191.)),bush>.12?.7+.3*bush:0.),st);
}
void main(){
  vec2 u=gl_FragCoord.xy/uN;float e=1./uN,m=0.;vec3 a=terra(u);vec2 g=vec2(terra(u+vec2(e,0.)).x-terra(u-vec2(e,0.)).x,terra(u+vec2(0.,e)).x-terra(u-vec2(0.,e)).x)/(2.*e);
  g*=min(1.,1.6/max(length(g),1e-4));vec3 n=normalize(vec3(-g,1.));
  for(int i=0;i<8;i++){float t=float(i)*.785;vec2 d=vec2(cos(t),sin(t));m+=terra(u+d*.021).x+terra(u+d*.008).x;}
  gl_FragColor=vec4(n.xy*.5+.5,a.z>.5?1.:clamp(.6+(a.x-m/16.)*95.,.08,.88),a.y);
}`

// ---- drawing ----
const vertex=/*glsl*/`
attribute vec4 qO,qD,qAt,qUv,qEnd; // foot and mesh size; normal and number; place in the mesh picture and first cell; uv of the pictures; last cell
uniform highp sampler2D balzeRete;
varying vec3 P;varying vec4 vA,vD;
void main(){
  vec2 c=min(qAt.zw+position.xy,qEnd.xy);
  vec3 D=qD.xyz,S=normalize(vec3(D.z,0.,-D.x)),U=cross(D,S);
  vec2 st=c*qO.w;float h=texelFetch(balzeRete,ivec2(qAt.xy+c),0).r;
  P=vec3(0.);vA=vD=vec4(0.);
  // Past the end of the sheet: a triangle with such a corner is not drawn at all.
  if(h>9e3){gl_Position=vec4(uintBitsToFloat(0x7fc00000u));return;}
  vec3 p=qO.xyz+S*st.x+U*st.y+D*h;
  vec2 r=p.xz-cameraPosition.xz;p.y-=dot(r,r)*7.85e-8; // the earth is round
  P=p;vA=vec4(qUv.xy+st*qUv.z,st);vD=qD;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}`
// The same with every corner worked out beforehand (fitta): no picture is read per corner, and only those that shape the face are there.
const vertexFitto=/*glsl*/`
attribute vec4 verso;attribute vec2 posto,foglio; // normal and number of the sheet; metres on it; place in its pictures
varying vec3 P;varying vec4 vA,vD;
void main(){
  vec3 p=position;vec2 r=p.xz-cameraPosition.xz;p.y-=dot(r,r)*7.85e-8;
  P=p;vA=vec4(foglio,posto);vD=verso;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}`
const fragment=/*glsl*/`
uniform sampler2D balzePelle,balzeTinta,balzeOre,balzeTrama,balzePrato;
uniform float damp;
#ifndef SAGGIO
uniform highp sampler2DArray groundMap;uniform float groundReady;
#endif
varying vec3 P;varying vec4 vA,vD;
`+poseGLSL+macchiaGLSL+/*glsl*/`
void main(){
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  vec4 a=texture2D(balzePelle,vA.xy),c=texture2D(balzeTinta,vA.xy),o=texture2D(balzeOre,vA.xy);
  vec3 D=normalize(vD.xyz),S=normalize(vec3(D.z,0.,-D.x)),U=cross(D,S);
  vec2 m=a.xy*2.-1.;vec3 col=c.rgb*c.rgb;float ao=a.z,soil=a.w,vis=dot(o.rgb,sunPick);
  if(passId>.5){
    // in mirrors, water and paint
    vec3 n=normalize(S*m.x+U*m.y+D*sqrt(max(.05,1.-dot(m,m))));
    col=mix(col,vec3(.72,.76,.82),snowCover*smoothstep(.45,.7,n.y));
    gl_FragColor=vec4(aerial(col*(ambientLight(n,P)*ao+keyLight*max(0.,dot(n,sun))*vis*ridgeSun(P)*cloudShade(P)),P),1.);return;
  }
  // The pictures are laid on from the front, from above or from the side, whichever
  // way the ground turns there: nothing is drawn out long under a ledge.
  const mat2 T=mat2(.94,.342,-.342,.94);const float K=${f(1/PRATO)};
  vec3 k3=vec3(vA.zw,dot(P,D)),kx=dFdx(k3),ky=dFdy(k3),an=vec3(abs(m),sqrt(max(.03,1.-dot(m,m))));
  int way=an.y>max(an.x,an.z*.86)?1:an.x>an.z*.86?2:0;
  vec2 q0=way==0?k3.xy:way==1?k3.xz:k3.zy,x0=way==0?kx.xy:way==1?kx.xz:kx.zy,y0=way==0?ky.xy:way==1?ky.xz:ky.zy;
  // What grows and lies on the treads, at two sizes.
  vec4 v1=vec4(.5,.5,.6,0.),v2=v1;float g1=1.-smoothstep(80.,230.,dist),g2=smoothstep(50.,190.,dist);
  if(soil>.01){
    vec2 u1=q0*K+vD.w*3.7;v1=textureGrad(balzePrato,u1,x0*K,y0*K);v2=textureGrad(balzePrato,T*u1*.231+.41,T*x0*K*.231,T*y0*K*.231);
    // (the border between earth and stone is as fine as they are)
    soil=mix(soil,smoothstep(.3,.7,soil-.9*(mix(v2.z,v1.z,g1)-.6)),min(1.,4.*soil*(1.-soil)));
  }
  // Joints and chips finer than the sheet, at two sizes: each fades where it is
  // finer than a pixel or coarser than what the sheet itself knows.
  float bare=1.-soil,fratta=0.,punto=dist*length(dFdx(V));vec4 mac=vec4(0.);vec3 ge=cross(dFdx(P-cameraPosition),dFdy(P-cameraPosition));ge*=(dot(ge,V)<0.?-1.:1.)/max(length(ge),1e-9); // (how the face really stands)
  vec2 q=q0*${f(1/TILE)}+vD.w*7.1,qx=x0*${f(1/TILE)},qy=y0*${f(1/TILE)};
  vec4 f1=textureGrad(balzeTrama,q,qx,qy),f2=textureGrad(balzeTrama,T*q*.231+.37,T*qx*.231,T*qy*.231);
  float w1=bare*(1.-smoothstep(260.,900.,dist)),w2=bare*smoothstep(50.,190.,dist);
  vec2 fine=(f1.xy*2.-1.)*${ROCK.beds?'.5':'.85'}*w1+(f2.xy*2.-1.)*${ROCK.beds?'.3':'.8'}*w2;float mz=an.z;
  if(way==0)m+=fine;else if(way==1){m.x+=fine.x;mz+=fine.y;}else{m.y+=fine.y;mz+=fine.x;}
  float cav=mix(1.,f1.z,${ROCK.beds?'.35':'.6'}*w1)*mix(1.,f2.z,${ROCK.beds?'.15':'.4'}*w2),tone=(.93+.14*mix(.5,f1.w,w1))*(.96+.08*mix(.5,f2.w,w2));
  #ifndef SAGGIO
  if(dist<170.&&groundReady>.5){
    // the grain of the real stone
    vec2 w=q*${f(.23*TILE)}+.06*(texture2D(fields,q*.7).rg-.5);const vec3 Y=vec3(.3,.59,.11);
    float near=1.-smoothstep(110.,170.,dist),g=dot(textureGrad(groundMap,vec3(w,10.),qx*${f(.23*TILE)},qy*${f(.23*TILE)}).rgb,Y)/max(.02,dot(textureLod(groundMap,vec3(w,10.),6.5).rgb,Y));
    tone*=mix(1.,clamp(g,.45,1.7),.8*bare*near);
    // and fallen leaves on the treads
    if(soil>.05){vec3 l=textureGrad(groundMap,vec3(q0*.37+vD.w*5.3,7.),x0*.37,y0*.37).rgb;col*=mix(vec3(1.),mix(vec3(dot(l,vec3(.3,.59,.11))),l,.12)*10.2,.85*soil*near);}
  }
  #endif
  vec3 n=normalize(S*m.x+U*m.y+D*max(.03,mz));
  if(soil>.01){
    vec4 v=mix(v2,v1,g1),z=texture2D(fields,P.xz*.0047+.3);float k=v.w,o=min(1.,v.z/.88);
    vec2 t=(v1.xy*2.-1.)*g1+(v2.xy*2.-1.)*.8*g2;
    n=normalize(n+soil*(way==0?S*t.x+U*t.y:way==1?S*t.x+D*t.y:D*t.x+U*t.y));
    // leaves, older leaves, low plants, a stone
    vec3 g=col*mix(vec3(1.),vec3(.6,.58,.6),.85*smoothstep(.29,.38,k)*(1.-smoothstep(.5,.62,k)));
    g=mix(g,mix(vec3(.05,.055,.026),${ROCK.soil===1?'vec3(.085,.042,.028)':ROCK.soil===2?'vec3(.05,.052,.024)':'vec3(.095,.058,.028)'},smoothstep(.4,.6,z.b)),.75*smoothstep(.5,.68,k));
    g=mix(g,vec3(.105,.1,.092),.7*smoothstep(.9,.98,v.z));
    col=mix(col,g*mix(.16,1.32,o),soil);ao*=mix(1.,.35+.65*o,.7*soil);
    // From a distance the pictures of leaves run together into sand: there brush grows on the treads (crinale.js).
    fratta=soil*smoothstep(60.,120.,dist)*(1.-snowCover);
    if(fratta>.01){vec2 lm=textureLod(balzePelle,vA.xy,3.).xy*2.-1.;vec3 no=normalize(S*lm.x+U*lm.y+D*sqrt(max(.05,1.-dot(lm,lm))));if(ge.y<no.y-.25)no=ge;mac=macchia(P,no,normalize(D.xz),.2+.6*z.b,punto);col=mix(col,mac.rgb,fratta);ao=mix(ao,1.,fratta);}
  }
  col*=mix(1.,tone,bare)*mix(.42,1.,cav);ao*=mix(.5,1.,cav);
  float run=c.a;
  // --- wet ---
  float wet=damp*(1.-snowCover),rough=.8;
  float film=sat(run*1.5-.25)*wet;
  col*=mix(vec3(1.),vec3(.44,.43,.42),wet*mix(.8,1.,run));
  rough=mix(rough,mix(.36,.13,film),wet*bare);
  // --- snow: on every tread, in the grooves, never on the steep stone ---
  float snow=0.;
  if(snowCover>.01){
    vec3 nb=normalize(S*(a.x*2.-1.)+U*(a.y*2.-1.)+D*.45);
    snow=max(posa(P,n,.35*(cav-.6),1.,0.,.7),snowCover*smoothstep(.5,.8,n.y+.35*(soil-.4)));
    col=mix(vec3(dot(col,vec3(.3,.59,.11)))*vec3(.96,1.,1.05),col,1.-.5*snowCover);
    col=mix(col,vec3(.8,.82,.85),snow);ao=mix(ao,.5+.5*ao,snow);
    float ice=smoothstep(.45,.8,run)*snowCover*(1.-snow);col=mix(col,vec3(.5,.6,.68),.7*ice);rough=mix(rough,.2,ice);
  }
  // --- light ---
  float sh=vis;
  if(dist<420.)sh*=staticShadow(P+n*.3);else sh*=ridgeSun(P)*cloudShade(P);
  float nl=dot(n,sun);
  vec3 lit=col*(ambientLight(n,P)*ao+keyLight*(mix(max(0.,(nl+.04)/1.04),mac.a,fratta)*sh+.035*ao*vis));
  // light that the lit stone and ground below throws back into the shade
  lit+=col*keyLight*vec3(.075,.066,.052)*(1.-max(0.,nl))*ao*(.5-.4*n.y)*(1.-rainCloud);
  float gloss=1.-rough;
  if(gloss>.35){
    vec3 H=safeNorm(sun+V),R=reflect(-V,n);float al=rough*rough+.01,k=sat(dot(n,H)),d=al*al/(3.1416*sq(k*k*(al*al-1.)+1.)),F=.03+.97*pow(1.-sat(dot(V,n)),5.);
    lit+=keyLight*sh*min(5.,d*.05)*sat(nl*4.);
    lit+=ambientLight(normalize(vec3(R.x,abs(R.y)+.1,R.z)),P)*F*smoothstep(.35,.9,gloss)*(.55+.45*film)*ao;
  }
  // after rain the breath of the woods hangs in the gullies
  float veil=mistLift*smoothstep(.02,-.55,o.a*2.-1.)*smoothstep(90.,500.,dist);
  if(veil>.01)lit=mix(lit,fogTint(-V)*.9,.62*veil*smoothstep(.3,.62,texture2D(fields,P.xz*.0031+P.y*.0043+clock*.0004).r));
  gl_FragColor=vec4(aerial(lit,P),mix(1.,.97,smoothstep(900.,1500.,dist)));
}`

// The wood on the ledges, in the gullies and over the foot of the faces: crowns of
// the far forest (lontano.js, the same picture and the same choice of kinds), each
// with its foot on the rock as it is drawn.
const woodVertex=/*glsl*/`
attribute vec4 post,way,lot; // foot on the sheet's plane, place in the mesh picture; the plane's normal, height over the sea; conifers, size, light, place in the pictures
uniform highp sampler2D balzeRete;
uniform sampler2D balzeOre;
uniform vec3 sunPick;uniform float rainCloud;
uniform sampler2D fields;
uniform float snowCover;
varying vec3 P,N,Vcolor;varying vec2 coord;varying vec4 vMode,vTree;varying float keep,fallCode,vGiro;
#ifdef RAMI2
varying vec2 vAria;
#endif
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${mixGLSL}
void main(){
  vec3 foot=post.xyz+way.xyz*(texelFetch(balzeRete,ivec2(mod(post.w,4096.),floor(post.w/4096.)),0).r-.35);
  vec2 xz=post.xz,to=cameraPosition.xz-foot.xz;float dist=length(to),E=way.w;keep=1.;
  float s1=h1(xz*.73+1.7),s2=h1(xz*.61+9.2),s3=h1(xz*.57+4.4),s4=h1(xz*.67+6.1);
  float north=dot(way.xz,vec2(${(-Math.sin(real?.rot??0)).toFixed(3)},${(-Math.cos(real?.rot??0)).toFixed(3)}))/max(.35,way.y);
  vec4 na=textureLod(fields,xz*.00213+vec2(.31,.17),0.),nb=textureLod(fields,xz*.0071+vec2(.71,.43),0.);
  float cold=E+260.*clamp(north,-.6,.6);
  float pine=.05+.8*smoothstep(.3,1.12,lot.x+.9*(na.b-.5)+.5*(nb.a-.5)+.3*smoothstep(640.,1080.,cold));
  pine=max(pine,.78*smoothstep(.66,.73,na.r));if(E>1000.)pine=mix(pine,1.,smoothstep(1000.,1150.,E));
  // (what stands on a ledge is mostly spruce, pine or cedar, with a birch between)
  pine=mix(pine,.76,smoothstep(.8,.5,lot.y));
  bool con=s2<pine;
  vec2 cell=floor((xz+90.*(na.rg-.5))/64.);
  float own=step(.5,fract(s2*53.1)),r=mix(h1(cell*1.31+7.7),s4,step(.45,fract(s1*41.3)));
  float slot=con?(E>850.||s3<.45?4.:3.):cold>880.||lot.y<.75${flora?.alto?`||fract(s4*31.7)<${flora.alto[2].toFixed(2)}*smoothstep(${flora.alto[0].toFixed(1)},${flora.alto[1].toFixed(1)},cold)`:''}?2.:kindOf(mix(h1(cell*1.17+2.3),s3,own));
  float s=fract(s3*17.3),t=fract(s2*23.7);vec4 stage=stageOf(slot,r);
  float h=max(.03,mix(stage.x,stage.y,s)-.12*smoothstep(.55,.8,na.g)*(1.-.4*stage.x)),brown=min(1.,mix(stage.z,stage.w,t)+.25*clamp(-north*1.4-.1,0.,1.));
  if(cold>880.)h=max(h,.27+.12*s);
  float level=fract(s4*47.)<mix(${(flora?.bare?.[0]??0).toFixed(3)},${(flora?.bare?.[1]??0).toFixed(3)},smoothstep(700.,960.,cold))?7.:min(6.,floor(brown*8.));
  fallCode=con?0.:(level+h*.98)/8.*.45;
  float alt=slot<.5?step(fract(s1*31.7),${(flora?.beech??0).toFixed(2)}):slot<1.5?step(.66,h):step(fract(s1*31.7),${(flora?.aspen??0).toFixed(2)});
  vec2 size=slot<.5?vec2(17.37,19.37):slot<1.5?vec2(18.54,19.09):slot<2.5?vec2(16.42,22.58):slot<3.5?vec2(11.125,22.224):vec2(8.6,16.827);
  float big=mix(h1(cell*1.77+5.1),fract(s1*91.7+s3*57.3),.65);
  float scale=(E<820.?(con?.76:.66)+(con?.6:slot>1.5?.6:.8)*pow(big,1.6):mix(.95,.55,smoothstep(820.,1150.,E))+.2*s2)*lot.y;
  ${real?.treeline?`scale*=(1.-.55*smoothstep(${(real.treeline-200).toFixed(1)},${(real.treeline+30).toFixed(1)},E))*(1.-.5*smoothstep(${(real.treeline).toFixed(1)},${(real.treeline+90).toFixed(1)},E));`:''}
  float s5=fract(s1*7.31),s6=fract(s4*91.3),lean=(fract(s3*37.7)-.5)*(con?.05:slot>1.5?.1:.08),side=s6<.5?-1.:1.;
  vec2 wide=con?vec2(slot>3.5?1.05+.4*s1:.7+.25*s1,.85+.3*s5):slot>1.5?vec2(.62+.5*s1,.72+.5*s5):vec2(.42+.3*s1,.92+.4*s5);
  wide.x*=1.+(position.y-.55)*(con?.3*(s5-.5):slot>1.5?.1+1.1*s6:1.1*s6-.45);
  vec2 toward=to/max(dist,1.),right=vec2(toward.y,-toward.x);
  bool bare=fallCode>.0004&&(level>6.5||snowCover>.3);
  float pineTree=con&&slot<3.5?step(.7,fract(s3*61.7)):0.;
  float tile=con&&slot<3.5?12.+floor(s4*1.999)+2.*pineTree:floor(s4*3.999)+4.*slot;
  vec2 uv=vec2(position.x*side+.5,position.y);
  coord=(vec2(mod(tile,4.),7.-slot-(bare?5.:0.))+uv*.987+.0065)*vec2(.25,.125);
#ifdef RAMI2
  // (the needle rows hold eight trees, each half as wide, as in lontano.js: two of them on one
  // card stood here side by side, squeezed to half their width)
  if(con){float q=floor(fract(s4*17.3)*3.999);if(slot>3.5&&s1>=.50013&&q<.5)q=1.+floor(fract(s4*29.7)*2.999);coord.x=(q+4.*(slot<3.5?pineTree:step(.50013,s1))+uv.x*.987+.0065)*.125;if(slot<3.5)scale*=1.+.2*pineTree;}
#endif
  // Out of a ledge a tree grows forward first, then up.
  float out0=.9*scale*(1.-smoothstep(.0,.7,position.y))*smoothstep(.8,.5,lot.y);
  P=foot-way.xyz*out0*.6+vec3(right.x,0.,right.y)*(position.x*size.x*scale*wide.x+lean*position.y*size.y*scale)+vec3(0.,(position.y*size.y-.84)*scale*wide.y-dist*dist*7.85e-8,0.);
  N=vec3(toward.x,.1,toward.y);
  // (the wall throws its shade over what grows on it)
  float vis=dot(textureLod(balzeOre,vec2(mod(lot.w,4096.)+.5,floor(lot.w/4096.)+.5)/4096.,1.).rgb,sunPick);
  Vcolor=vec3(con?.68+.5*fract(s4*13.7):.52+.66*fract(s4*13.7))*lot.z*mix(mix(.42,1.,rainCloud),1.,vis);
  vMode=vec4(5.,position.y+.34*(big-.45),side,tile);
  vTree=vec4(slot<2.5?slot*2.+alt:slot+3.+2.*pineTree,9.*scale,clamp((position.y-.24)/.76,0.,1.),s1);
  vGiro=1.;
#ifdef RAMI2
  vAria=vec2(0.);
#endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
// The beds of stratiGLSL once more, for the trees: 0 bare stone .. 1 overgrown shale.
const fr=x=>x-floor(x),ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const hash=(x,y)=>{let a=fr(x*.1031),b=fr(y*.1031),c=a;const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fr((a+b)*c)}
const noise=(x,y)=>{const i=floor(x),j=floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v}
function overgrown(x,y,qx,qy,r,O,D,big){
  const Y=O[1]+y*Math.sqrt(1-D[1]*D[1])+r*D[1]+.012*x+3*(noise(qx*.015,qy*.015)-.5)+.8*(noise(qx*.083+9,qy*.083+9)-.5)+.3*(noise(qx*.41+2,qy*.41+2)-.5)
  const L=ROCK.row*big,v=Y/L,line=i=>i+.86*(hash(i,41)-.5);let i=floor(v),a=line(i),b=line(i+1);if(v<a){i--;b=a;a=line(i)}else if(v>=b){i++;a=b;b=line(i+1)}
  const thick=(b-a)*L,f=(v-a)*L,along=noise(qx/(43*big)+i*5.3,i*2.7)*.7+.3*noise(qx/(13*big)+i*9.1,i*1.3),strong=ease(.38,.6,hash(i,7.7))*ease(.3,.5,along),soft=thick*(.82+(.3+.25*hash(i,3.3)-.82)*strong)
  return f<soft?ease(1.02,.7,f/soft):.55*ease(2.2,.4,thick-f)
}
// Seats for it. The survey's own slope decides: closed wood where it is gentle,
// single trees on whatever ledge is a car's length deep, none on the bare face.
// loose: how much farther apart than in the full game. In pieces (primo.js).
function* seats(sheets,mesh,at,uv,loose=1){
  const out=[],spots=[],dat=real.datum??0,tl=real.treeline;let q=9001;const R=()=>(q=q*16807%2147483647)/2147483647
  for(const [i,p] of sheets.entries()){
    const tag=(i*.6180339)%1*613,big=p.d<600?1:p.d<1500?1.4:1.9
    const S=unit([p.D[2],0,-p.D[0]]),U=cross(p.D,S),g=mesh[i],W=(p.w-1)*p.step,H=(p.h-1)*p.step,G=hypot(p.D[0],p.D[2]),A=(p.d<700?2.9:4.4)*loose
    const of=(M,a,b)=>{const u=min(p.w-1.001,max(0,a/p.step)),v=min(p.h-1.001,max(0,b/p.step)),x=floor(u),y=floor(v),s=u-x,t=v-y,k=y*p.w+x;return (M[k]*(1-s)+M[k+1]*s)*(1-t)+(M[k+p.w]*(1-s)+M[k+p.w+1]*s)*t}
    for(let b=0;b<H;b+=A)for(let a=0;a<W;a+=A){
      if(!a)yield
      const s=a+(R()-.5)*A*.95,t=b+(R()-.5)*A*.95,k1=R(),k2=R(),k3=R();if(s<0||t<0||s>W||t>H)continue
      const e=p.E[round(t/p.step)*p.w+round(s/p.step)];if(!(e&16)||(e&15)<3)continue
      const r=of(p.R,s,t),dx=(of(p.R,s+2,t)-of(p.R,s-2,t))/4,dy=(of(p.R,s,t+2)-of(p.R,s,t-2))/4,plan=max(0,-dy*G+p.D[1]),up=plan/hypot(1,dx,dy)
      const wy=(of(p.R,s,t+9)-of(p.R,s,t-9))/18,broad=max(0,-wy*G+p.D[1])/hypot(1,wy)
      const x=p.O[0]+S[0]*s+U[0]*t+p.D[0]*r,y=p.O[1]+U[1]*t+p.D[1]*r,z=p.O[2]+S[2]*s+U[2]*t+p.D[2]*r
      const c=landCover(x,z),cls=c&15,E=y+dat;let cover=cls===0||cls===5||cls===7?.35+.65*(c>>4)/15:.12
      // (at a lake the wood goes down to the water, whatever the map calls its last ten metres)
      if(cover<.7&&cls!==1&&cls!==6&&[[14,0],[-14,0],[0,14],[0,-14]].some(([a,b])=>(landCover(x+a,z+b)&15)===4))cover=.8
      if(tl)cover*=1-min(1,max(0,(E-tl-20)/80))
      // the wood where the slope is one, thinner the steeper it is
      const wood=min(1,A*A*plan/36)*min(1,max(0,(up-.43)/.16)),ledge=broad<.66&&up>.52?.42*min(1,(up-.52)/.14):0
      // (in the Catskills every band of shale is a shelf with its own row of trees)
      const shelf=ROCK.beds&&up>.22?overgrown(s,t,s+tag,t+tag,r,p.O,p.D,big)*min(1,A*A/34)*min(1,(up-.22)/.2):0
      let tall=1;if(k1<max(wood*(ROCK.beds?min(1,.25+shelf*4):1),shelf)*cover){if(broad<.6)tall=(ROCK.beds?.5:.45)+.4*k2}else if(k3<ledge*cover)tall=.22+.36*k2;else continue
      // (the far wood has its own seats where the ground lies as it was)
      if(sink(x,z)<.9&&up>.6)continue
      const u=min(g.w-1,round(s/g.m)),v=min(g.h-1,round(t/g.m));let cf=conifer(x,z);if(cf<0)cf=E>950?.85:.3
      spots.push(x,y,z);out.push(p.O[0]+S[0]*s+U[0]*t,p.O[1]+U[1]*t,p.O[2]+S[2]*s+U[2]*t,at[i][0]+u+4096*(at[i][1]+v),...p.D,E,cf,tall,.82+.3*k3,min(4095,floor((uv[i][0]+s*uv[i][2])*4096))+4096*min(4095,floor((uv[i][1]+t*uv[i][2])*4096)))
    }
  }
  return [out,spots]
}
// Rectangles on shelves; null if they do not fit.
function shelves(list,N,pad){
  const order=list.map((q,i)=>i).sort((a,b)=>list[b][1]-list[a][1]),out=[];let x=pad,y=pad,row=0
  for(const i of order){
    const w=list[i][0]+pad,h=list[i][1]+pad;if(w+pad>N)return null
    if(x+w>N){x=pad;y+=row;row=0}
    if(y+h>N)return null
    out[i]=[x,y];x+=w;row=max(row,h)
  }
  return out
}
const unit=v=>{const l=hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

async function sheetsOf(){
  const got=await binary(`./real/${real.id}.balze.bin`);if(!got.ok)throw Error('HTTP '+got.status)
  const raw=await new Response((await got.blob()).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
  const n=new DataView(raw).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n))),b=new Uint8Array(raw,4+n)
  let all=0;for(const q of head.sheets)all+=q.w*q.h
  let k=0;for(const q of head.sheets){
    const m=q.w*q.h,R=q.R=new Float32Array(m),I=new Int32Array(m);q.E=b.slice(2*all+k,2*all+k+m) // (the lowest four bits: metres to the end; 16: its own land)
    for(let i=0;i<m;i++){const z=b[k+i]|b[all+k+i]<<8,x=i%q.w,y=i/q.w|0;I[i]=((z>>>1^-(z&1))<<16>>16)+(x&&y?I[i-1]+I[i-q.w]-I[i-q.w-1]:x?I[i-1]:y?I[i-q.w]:0);R[i]=I[i]*.1}
    // (a waterfall has its own rock: the sheet ends round it as it ends elsewhere)
    const S=unit([q.D[2],0,-q.D[0]]),U=cross(q.D,S)
    for(let i=0;i<m;i++){if(!(q.E[i]&15))continue;const a=i%q.w*q.step,e=(i/q.w|0)*q.step,c=clear(q.O[0]+S[0]*a+U[0]*e+q.D[0]*R[i],q.O[2]+S[2]*a+U[2]*e+q.D[2]*R[i]);if(c<1)q.E[i]=c?q.E[i]&16|min(q.E[i]&15,ceil(8*c)):0}
    k+=m;frei(I)
  }
  frei(raw);return head.sheets
}
const target=(w,h,type,format,mips)=>{
  const t=new T.WebGLRenderTarget(w,h,{type,format,depthBuffer:false,generateMipmaps:false,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter,colorSpace:T.NoColorSpace})
  t.texture.wrapS=t.texture.wrapT=T.ClampToEdgeWrapping;return t
}

// All faces as one mesh with levels (fascio.js): the heights come back from the card once, and of a million triangles a tenth is drawn. The shading
// lies in the pictures, so nobody sees the difference. Null where the card does not hand them out: then every corner reads its height as before.
function* fitta(r,rete,M,sheets,mesh,at,uvOf){ // (in pieces: primo.js)
  const gl=r.getContext(),z=new Float32Array(4*M*M),back=r.getRenderTarget()
  r.setRenderTarget(rete);while(gl.getError()&&!gl.isContextLost());gl.readPixels(0,0,M,M,gl.RGBA,gl.FLOAT,z);const bad=gl.getError();r.setRenderTarget(back)
  if(bad)return null
  const alt=new Float32Array(M*M);for(let k=0;k<alt.length;k++)alt[k]=z[4*k];frei(z)
  const pos=new Elenco(Float32Array),st=new Elenco(Float32Array),uv=new Elenco(Uint16Array),dir=new Elenco(Int16Array),idx=new Elenco(Uint32Array),pieces=[];let points=0
  for(const [i,q] of sheets.entries()){
    yield
    const g=mesh[i],n=g.w*g.h,H=new Float32Array(n),S=unit([q.D[2],0,-q.D[0]]),U=cross(q.D,S),[u0,v0,k]=uvOf[i],tag=(i*.6180339)%1,D16=q.D.map(x=>round(x*32767))
    for(let b=0;b<g.h;b++)for(let a=0;a<g.w;a++){const h=alt[(at[i][1]+b)*M+at[i][0]+a];H[b*g.w+a]=h<9e3?h:NaN}
    const spot=(a,b,h)=>[0,1,2].map(e=>q.O[e]+S[e]*a*g.m+U[e]*b*g.m+q.D[e]*h),near=new Float32Array(n)
    // (a camera behind the car stands up to 12 m nearer than the road)
    for(let k=0;k<n;k++){if(!(k&4095))yield;const h=H[k];if(h===h){const a=k%g.w,b=k/g.w|0;near[k]=max(15,distante(q.O[0]+S[0]*a*g.m+U[0]*b*g.m+q.D[0]*h,q.O[2]+S[2]*a*g.m+U[2]*b*g.m+q.D[2]*h)-12)}}
    const own=new Int32Array(2*n).fill(-1)
    for(const {levels} of yield* schiarisci({w:g.w,h:g.h,z:H,cell:g.m,near})){
      yield
      const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
      const out=levels.map(({e,idx:l})=>{const start=idx.length
        for(const id of l){
          let v=own[id]
          if(v<0){
            v=own[id]=points++;const s=id%n,a=s%g.w,b=s/g.w|0,p=spot(a,b,H[s]-(id>=n?min(3,.4+near[s]*.002):0))
            pos.push(p[0],p[1],p[2]);st.push(a*g.m,b*g.m);uv.push(round((u0+a*g.m*k)*65535),round((v0+b*g.m*k)*65535));dir.push(D16[0],D16[1],D16[2],tag*32767)
          }
          for(let e=0;e<3;e++){const c=pos.a[3*v+e];lo[e]=min(lo[e],c);hi[e]=max(hi[e],c)}
          idx.push(v)
        }
        return {e,start,count:idx.length-start}})
      pieces.push({x:.5*(lo[0]+hi[0]),y:.5*(lo[1]+hi[1]),z:.5*(lo[2]+hi[2]),r:.5*hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])+2,levels:out,
        spots:[[.5*(lo[0]+hi[0]),.5*(lo[2]+hi[2]),.5*hypot(hi[0]-lo[0],hi[2]-lo[2])+1,hi[1]+1]]})
    }
    frei(H,near,own)
  }
  if(!pieces.length)return null
  yield
  const g=new T.BufferGeometry(),I=idx.fine();g.userData.sola=true;g.setAttribute('position',new T.BufferAttribute(pos.fine(),3));g.setAttribute('posto',new T.BufferAttribute(st.fine(),2))
  g.setAttribute('foglio',new T.BufferAttribute(uv.fine(),2,true));g.setAttribute('verso',new T.BufferAttribute(dir.fine(),4,true));yield;g.setIndex(new T.BufferAttribute(points>65535?I:Uint16Array.from(I),1))
  return {geometry:g,pieces,points,triangles:pieces.reduce((s,p)=>s+p.levels[0].count/3,0),foot:q=>alt[floor(q/4096)*M+q%4096],alt}
}

// light: what every shader of the game shares (a test page brings a small one).
export function loadBalze(u,{light=common,saggio=false}={}){
  if(!live&&!saggio||!real||typeof document==='undefined')return null
  const root=new T.Group();root.name='Balze'
  let sheets=null,bosco=null
  // How many of the trees on the faces are drawn: seven of eight at Cinematic, six of ten at Medium (fidelity.js, plants).
  const woods=[],thin=plants=>{for(const m of woods)m.geometry.instanceCount=ceil(m.userData.n*(.4+.475*plants))}
  const ready=sheetsOf().then(s=>{sheets=s}).catch(e=>console.warn('Rock faces missing:',e.message??e))
  const tex={rete:{value:null},pelle:{value:null},tinta:{value:null},ore:{value:null},trama:{value:null},prato:{value:null}}
  // Works everything out and builds the meshes. view: the preset (fidelity.js). rest: resolves once all the others are built; what this one takes
  // over from them (their uniforms, the land that hides) is complete only then, the painting before it can go on beside them.
  async function prepare(r,view,rest){
    await ready;if(!sheets?.length)return
    const px=/[?&]test=1/.test(location.search)?16e6:view?.pixels??16e6,N=min(r.capabilities.maxTextureSize,lite?1024:px>=6e6?4096:px>=4e6?3072:2048),fineMesh=(lite?3:px>=14e6?1:px>=6e6?1.25:px>=4e6?1.6:2.2)*.0085
    // (a card that cannot filter whole floats takes halves: heights to six centimetres)
    const gl=r.getContext(),F=r.extensions.has('EXT_color_buffer_float')&&r.extensions.has('OES_texture_float_linear')?T.FloatType:T.HalfFloatType
    // --- where everything goes ---
    // Texels grow with the distance to the road, but slower than it: the far walls are small and cost little.
    const want=q=>max(.05,(max(q.d,36)/40)**.55),span=q=>[(q.w-1)*q.step,(q.h-1)*q.step]
    let lo=.01,hi=8,place
    for(let n=0;n<16;n++){const k=Math.sqrt(lo*hi),p=shelves(sheets.map(q=>span(q).map(s=>4*ceil(s/(want(q)*k)/4)+8)),N,4);if(p){hi=k;place=p}else lo=k}
    const cells=k=>sheets.map(q=>{const m=min(q.step*1.5,max(.34,max(q.d,40)*fineMesh*k)),[a,b]=span(q);return {m,w:floor(a/m)+1,h:floor(b/m)+1}})
    // (Storm King has twice as much rock beside the road as the others: it gets the same number of triangles)
    const rock=sheets.map(q=>{let n=0;for(const e of q.E)if(e)n++;return n/q.E.length}),most=lite?1e6:7e6*min(1,px/14e6)
    let mesh=cells(1);for(let k=1,n=0;n<6;n++){const all=mesh.reduce((s,g,i)=>s+2.3*g.w*g.h*rock[i],0);if(all<most)break;k*=Math.sqrt(all/most)*1.02;mesh=cells(k)}
    let M=512,at;while(!(at=shelves(mesh.map(q=>[q.w,q.h]),M,0))&&M<r.capabilities.maxTextureSize)M=ceil(M*1.12/64)*64
    let G=256,gat;while(!(gat=shelves(sheets.map(q=>[q.w,q.h]),G,0)))G+=64
    const grid=new Float32Array(2*G*G);sheets.forEach((q,i)=>{for(let j=0;j<q.h;j++)for(let k=0;k<q.w;k++){const o=2*((gat[i][1]+j)*G+gat[i][0]+k);grid[o]=q.R[j*q.w+k];grid[o+1]=q.E[j*q.w+k]&15}})
    const grezzo=new T.DataTexture(grid,G,G,T.RGFormat,T.FloatType);grezzo.needsUpdate=true
    // --- the programs ---
    const suns=roadSuns(real.id,real.rot),order=['journey','afternoon','sunset'].map(k=>suns[k]??suns.afternoon).map(s=>[Math.sin(s.az)*Math.cos(s.el),Math.sin(s.el),-Math.cos(s.az)*Math.cos(s.el)])
    const piano=target(N/4,N/4,F,T.RGBAFormat),alto=target(N,N,F,T.RedFormat),rete=target(M,M,F,T.RedFormat),pelle=target(N,N,T.UnsignedByteType,T.RGBAFormat,true),tinta=target(N,N,T.UnsignedByteType,T.RGBAFormat,true),ore=target(N/2,N/2,T.UnsignedByteType,T.RGBAFormat,true),[trama,prato]=[0,1].map(()=>target(lite?512:1024,lite?512:1024,T.UnsignedByteType,T.RGBAFormat,true))
    rete.texture.minFilter=rete.texture.magFilter=T.NearestFilter;for(const t of [trama,prato])t.texture.wrapS=t.texture.wrapT=T.RepeatWrapping
    const top=r.capabilities.getMaxAnisotropy();for(const t of [pelle,tinta,ore,trama,prato])t.texture.anisotropy=min(top,lite?2:8)
    const one={uAt:{value:new T.Vector2()},uTexel:{value:1},uFine:{value:1},uO:{value:new T.Vector3()},uD:{value:new T.Vector3()},uFar:{value:0},uTag:{value:0},uGrid:{value:new T.Vector4()},uStep:{value:2},grezzo:{value:grezzo},
      piano:{value:piano.texture},uPlan:{value:new T.Vector4()},alto:{value:alto.texture},pelle:{value:pelle.texture},fields:u.fields,uSize:{value:new T.Vector2(N,N)},uSun:{value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]},uHalf:{value:2},uFrom:{value:new T.Vector2()},uN:{value:trama.width}}
    const program=(name,fragmentShader)=>new T.ShaderMaterial({name:'Balze • '+name,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader,uniforms:one,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false})
    const steps=[['survey',pianoFrag,piano,.25],['shape',altoFrag,alto,1],['mesh',reteFrag,rete,0],['slope',pelleFrag,pelle,1],['colour',tintaFrag,tinta,1],['hours',oreFrag,ore,.5]].map(([n,f,t,k])=>[program(n,f),t,k]),tile=program('tile',tramaFrag),lawn=program('undergrowth',pratoFrag)
    const scene=new T.Scene(),camera=new T.Camera(),quad=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)));quad.frustumCulled=false;scene.add(quad)
    const back=r.getRenderTarget(),auto=r.autoClear
    if(r.compileAsync){const g=new T.Group();for(const m of [...steps.map(s=>s[0]),tile,lawn]){const q=quad.clone();q.material=m;g.add(q)}r.setRenderTarget(pelle);const p=r.compileAsync(g,camera);r.setRenderTarget(back);await p}
    const mips=t=>{r.state.bindTexture(gl.TEXTURE_2D,r.properties.get(t.texture).__webglTexture);gl.generateMipmap(gl.TEXTURE_2D);r.state.unbindTexture()}
    const paint=(m,t)=>{quad.material=m;r.setRenderTarget(t);r.render(scene,camera)}
    r.autoClear=false
    paint(tile,trama);mips(trama);paint(lawn,prato);mips(prato)
    for(const t of [piano,alto,rete,pelle,tinta,ore]){r.setRenderTarget(t);r.clear()}
    let work=0
    for(const [mat,t,k] of steps){
      for(let i=0;i<sheets.length;i++){
        const q=sheets[i],[w,h]=span(q),fine=want(q)*hi,[x,y]=place[i],W=4*ceil(w/fine/4)+8,H=4*ceil(h/fine/4)+8,g=mesh[i],D=q.D,S=unit([D[2],0,-D[0]]),U=cross(D,S)
        one.uFine.value=fine;one.uO.value.set(...q.O);one.uD.value.set(...D);one.uFar.value=q.d;one.uTag.value=(i*.6180339)%1;one.uStep.value=q.step
        one.uGrid.value.set(gat[i][0],gat[i][1],q.w,q.h)
        // (four texels of rim round every sheet, or the small pictures mix neighbours)
        const sx=x+4,sy=y+4;one.uPlan.value.set(sx/N,sy/N,1/(fine*N),1/(fine*N))
        order.forEach((s,n)=>one.uSun.value[n].set(dot(s,S),dot(s,U),dot(s,D)))
        let vp
        if(k){one.uAt.value.set(sx*(k===.5?1:k),sy*(k===.5?1:k));one.uTexel.value=k===.5?fine:fine/k;vp=[x*k,y*k,W*k,H*k]}
        else{one.uAt.value.set(at[i][0],at[i][1]);one.uTexel.value=g.m;one.uFrom.value.set(sx,sy);vp=[at[i][0],at[i][1],g.w,g.h]}
        t.viewport.set(...vp);t.scissor.set(...vp);t.scissorTest=true
        paint(mat,t)
        // (a slow card must not think the page hangs)
        if((work+=vp[2]*vp[3])>24e6){work=0;gl.flush();await new Promise(done=>setTimeout(done,0));r.autoClear=false}
      }
      t.viewport.set(0,0,t.width,t.height);t.scissor.set(0,0,t.width,t.height);t.scissorTest=false
      if(t.texture.minFilter===T.LinearMipmapLinearFilter)mips(t)
    }
    r.setRenderTarget(back);r.autoClear=auto
    for(const m of [...steps.map(s=>s[0]),tile,lawn])m.dispose()
    piano.dispose();alto.dispose();grezzo.dispose();frei(grid);quad.geometry.dispose()
    tex.rete.value=rete.texture;tex.pelle.value=pelle.texture;tex.tinta.value=tinta.texture;tex.ore.value=ore.texture;tex.trama.value=trama.texture;tex.prato.value=prato.texture
    if(lite&&sottile)await attesa(gl) // (or the page stands still until the card has painted all of that)
    const uvOf=sheets.map((q,i)=>[(place[i][0]+4)/N,(place[i][1]+4)/N,1/(want(q)*hi*N)]),few=lite&&sottile&&await fette(fitta(r,rete,M,sheets,mesh,at,uvOf))
    await rest
    const uniforms={...u,balzeRete:tex.rete,balzePelle:tex.pelle,balzeTinta:tex.tinta,balzeOre:tex.ore,balzeTrama:tex.trama,balzePrato:tex.prato}
    if(few){
      const m=new Fascio(few.geometry,new T.ShaderMaterial({name:'Balze',vertexShader:vertexFitto,fragmentShader:light+fragment,uniforms}),few.pieces);m.name='Balze • face';m.layers.set(7);m.renderOrder=7.5;m.land=orizzonte();root.add(snello(m))
      rete.dispose();tex.rete.value=null
      root.userData.note=`${sheets.length} sheets, ${few.pieces.length} pieces, ${few.points} corners, ${(few.triangles/1e6).toFixed(2)} M triangles at the finest, pictures ${N}, mesh ${M}`
      // The wood on them. The light of the three suns on each tree comes from the picture of the hours, the mean of four of its points.
      const F=campo(u.fields?.value)
      if(F){
        const n=ore.width,px8=new Uint8Array(4*n*n);r.readRenderTargetPixels(ore,0,0,n,n,px8)
        const shade=q=>{const x=min(n-2,floor((q%4096+.5)/4096*n)&~1),y=min(n-2,floor((floor(q/4096)+.5)/4096*n)&~1);let v=0;for(let e=2;e>=0;e--)v=v*16+round((px8[4*(y*n+x)+e]+px8[4*(y*n+x+1)+e]+px8[4*((y+1)*n+x)+e]+px8[4*((y+1)*n+x+1)+e])/68);return v}
        const [list]=await fette(seats(sheets,mesh,at,uvOf,apparecchio.ledges));bosco=await fette(rupestri(list,few.foot,shade,F));frei(px8)
        root.userData.note+=`, ${bosco.reduce((s,t)=>s+t.n,0)} trees in ${bosco.length} tiles`
      }
      frei(...sheets.flatMap(q=>[q.R,q.E]),few.alt);sheets=few.foot=few.alt=null // (heights that nobody asks for again)
      return
    }
    // --- meshes: squares of 32 cells, those without rock left out ---
    const C=32,pos=[],idx=[];for(let j=0;j<=C;j++)for(let i=0;i<=C;i++)pos.push(i,j,0)
    for(let j=0;j<C;j++)for(let i=0;i<C;i++){const a=j*(C+1)+i,b=a+1,c=a+C+1,d=c+1;if((i^j)&1)idx.push(a,b,d,a,d,c);else idx.push(a,b,c,b,d,c)}
    const position=new T.Float32BufferAttribute(pos,3),index=new T.Uint16BufferAttribute(idx,1),groups=new Map()
    let tris=0
    sheets.forEach((q,i)=>{
      const g=mesh[i],fine=want(q)*hi,[x,y]=place[i],S=unit([q.D[2],0,-q.D[0]]),U=cross(q.D,S)
      const world=(a,b,h)=>[0,1,2].map(n=>q.O[n]+S[n]*a+U[n]*b+q.D[n]*h)
      for(let b=0;b<g.h-1;b+=C)for(let a=0;a<g.w-1;a+=C){
        const i0=max(0,floor(a*g.m/q.step)-1),i1=min(q.w-1,ceil((a+C)*g.m/q.step)+1),j0=max(0,floor(b*g.m/q.step)-1),j1=min(q.h-1,ceil((b+C)*g.m/q.step)+1);let on=0,lo=1e9,up=-1e9
        for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++){const e=j*q.w+k;if(q.E[e]>0){on++;lo=min(lo,q.R[e]);up=max(up,q.R[e])}}
        if(!on)continue
        const mid=world(min(a+C/2,g.w-1)*g.m,min(b+C/2,g.h-1)*g.m,.5*(lo+up)),rad=hypot(C*g.m*.72,.5*(up-lo)+4)
        const key=floor(mid[0]/170)+','+floor(mid[2]/170);if(!groups.has(key))groups.set(key,[])
        groups.get(key).push({mid,rad,v:[...q.O,g.m,...q.D,(i*.6180339)%1,at[i][0],at[i][1],a,b,(x+4)/N,(y+4)/N,1/(fine*N),0,g.w-1,g.h-1,0,0]});tris+=C*C*2
      }
    })
    const material=new T.ShaderMaterial({name:'Balze',vertexShader:vertex,fragmentShader:light+fragment,uniforms,defines:saggio?{SAGGIO:1}:{}})
    for(const list of groups.values()){
      const g=new T.InstancedBufferGeometry();g.setAttribute('position',position);g.setIndex(index)
      const data=new T.InstancedInterleavedBuffer(new Float32Array(list.flatMap(p=>p.v)),20,1);['qO','qD','qAt','qUv','qEnd'].forEach((n,k)=>g.setAttribute(n,new T.InterleavedBufferAttribute(data,4,4*k)))
      g.instanceCount=list.length
      const c=[0,1,2].map(n=>list.reduce((s,p)=>s+p.mid[n],0)/list.length);g.boundingSphere=new T.Sphere(new T.Vector3(...c),max(...list.map(p=>hypot(p.mid[0]-c[0],p.mid[1]-c[1],p.mid[2]-c[2])+p.rad)))
      const m=new T.Mesh(g,material);m.name='Balze • face';m.layers.set(7);m.renderOrder=7.5; // (after the trees that hide most of it)
      m.matrixAutoUpdate=false;root.add(m)
    }
    if(!saggio&&!lite){
      const [list,spots]=await fette(seats(sheets,mesh,at,uvOf)),squares=new Map(),wood=farWoodMaterial(u,woodVertex,{balzeRete:tex.rete,balzeOre:tex.ore})
      const card=new T.Float32BufferAttribute([-.5,.2,0,.5,.2,0,.5,1,0,-.5,1,0],3),two=new T.Uint16BufferAttribute([0,1,2,0,2,3],1)
      // (in squares of 240 m: those behind the car are left out, and the near ones, drawn first, hide the far ones)
      const Q=px>=14e6?240:400;for(let i=0;i<list.length;i+=12){const k=floor(spots[i/4]/Q)+','+floor(spots[i/4+2]/Q);if(!squares.has(k))squares.set(k,[]);squares.get(k).push(i)}
      for(const l of squares.values()){
        l.sort((a,b)=>hash(a/12,3.7)-hash(b/12,3.7)) // (the lower presets draw only the first part of each square)
        const g=new T.InstancedBufferGeometry(),b=new T.Box3(),p=new T.Vector3(),data=new T.InstancedInterleavedBuffer(new Float32Array(l.flatMap(i=>list.slice(i,i+12))),12,1)
        for(const i of l)b.expandByPoint(p.fromArray(spots,i/4))
        g.setAttribute('position',card);g.setIndex(two);['post','way','lot'].forEach((k,i)=>g.setAttribute(k,new T.InterleavedBufferAttribute(data,4,4*i)))
        g.instanceCount=l.length;g.boundingSphere=b.expandByScalar(26).getBoundingSphere(new T.Sphere())
        const m=new T.Mesh(g,wood);m.name='Balze • trees';m.layers.set(7);m.renderOrder=6.4;m.matrixAutoUpdate=false;m.userData.n=l.length;woods.push(m);root.add(m)
      }
      root.userData.trees=list.length/12;thin(view?.plants??1)
    }
    root.userData.note=`${sheets.length} sheets, ${groups.size} groups, ${(tris/1e6).toFixed(2)} M triangles, pictures ${N}, finest texel ${(min(...sheets.map(q=>want(q)*hi))*100).toFixed(0)} cm, mesh ${M}, ${root.userData.trees??0} trees`
    frei(...sheets.flatMap(q=>[q.R,q.E]));sheets=null
  }
  return {root,ready,prepare,thin,get bosco(){return bosco}} // (bosco: the light game's trees on the rock, tiles for lontano.js)
}

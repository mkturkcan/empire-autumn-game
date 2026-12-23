// Platz • what is paved beside the real roads: side streets, drives, lots, forecourts, walks, painted bars. The meshes of
// real-buildings.js ("Drives and pads") had one leg of the big house shader; this is a material of their own with the grain, the
// tones and the light of the road (manto.js), so that a street and the road it leaves are of one stuff.
//
// Codes in info.x as in real-casa.js: up to 31 concrete, 32 paint on the pavement, 39 gravel, 40 asphalt, 57 brick.
// Strips carry the paint flag (tint.a): wuv.x is the way to the nearer edge in metres, wuv.y runs along, info.z is the half width
// in 5 cm steps, 255 a lot, info.y how far off the main road's own edge lies, 40 to a metre from -1.6 m on (real-viali.js, stendi).
// Where a street meets the road it ends in one sawn and tarred joint beside the edge line; gravel is dragged out over it.
// The edge is no line: it breaks off, and what lies beyond is the real ground, not a green rim painted on the strip.
import * as T from 'three'
import {common} from './light.js'
import {granaGLSL,mantoUniforms,ageGLSL} from './manto.js'
import {SPAN} from './route.js'
import {lite,strewn} from './leggero.js'
import {luceGLSL,faldeGLSL,imboccoGLSL} from './neve.js'
import {solchiGLSL,posti,fermi} from './solchi.js'
import {scanTexture} from './scan.js'
const sparse=(!lite||strewn)&&!/[?&]foglie=0/.test(globalThis.location?.search??'')

const vertex=/*glsl*/`
attribute vec4 nrm,tint,info;
attribute vec2 wuv;
varying vec3 P,N;
varying vec2 U,W;
varying vec4 Ct,I;
${lite?'uniform vec3 bCentro;\n':''}void main(){
  vec3 pos=position;vec2 at=mod(modelMatrix[3].xz,400.);
  ${lite?'if(nrm.w>.06){pos-=modelMatrix[3].xyz-bCentro;at=modelMatrix[3].xz-bCentro.xz;}':''} // (quartiere.js: a corner of the arrays the whole road shares; their mesh rides along with the camera)
  P=(modelMatrix*vec4(pos,1.)).xyz;N=nrm.xyz;U=wuv;Ct=tint;I=info;
  // Where the grain lies: metres in this cell, small numbers, so that no stone trembles ten kilometres out.
  W=pos.xz+at;
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(pos,1.));
}`
const fragment=/*glsl*/`
#define SPAN_ ${SPAN.toFixed(4)}
varying vec3 P,N;
varying vec2 U,W;
varying vec4 Ct,I;
uniform float rain,damp;
uniform sampler2D mirrorMap,snowMap;uniform mat4 mirrorVP;uniform vec4 mirrorPlane;
`+luceGLSL+faldeGLSL+imboccoGLSL+solchiGLSL+/*glsl*/`
float foglia=0.;
vec4 zolla(vec2 c){return texture2D(fields,mat2(.89,.456,-.456,.89)*(c*vec2(1.1,.8))+.41);} // (as on the road, neve.js)
// October on the ground: single fallen leaves of 7 to 9 cm, dens of all 14 cm cells holding one.
void foglie(float dens,inout vec3 alb,inout vec3 nr,inout float rough){
  vec2 q=W/.14,c=floor(q),f=q-c-.5;float fl=(fwidth(W.x)+fwidth(W.y))/.14,h=hash21(c+17.3),a=h*44.,k=hash21(c+2.9);
  f+=.2*(vec2(hash21(c+3.1),hash21(c+7.7))-.5);f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;
  float t=atan(f.y,f.x),r=k<.5?.25+.075*cos(t*5.)+.03*cos(t*10.):.27,on=step(hash21(c+9.3),dens)*(1.-smoothstep(r-.02-.4*fl,r+.02+.4*fl,length(f*vec2(1.,k<.5?1.05:1.7))));
  vec3 col=k<.22?vec3(.42,.25,.03):k<.42?vec3(.36,.1,.02):k<.7?vec3(.24,.11,.035):vec3(.27,.19,.08);
  float w=mix(on,dens*.17,smoothstep(.6,1.8,fl));
  w*=${sparse?'max(rainCloud,smoothstep(44.,60.,length(cameraPosition-P)))':'1.'}; // (near by real ones lie there, foglie.js)
  foglia=w;alb=mix(alb,col*(.6+.6*h),w);rough=mix(rough,.8,w);nr=normalize(nr+vec3(hash21(c+4.4)-.5,0.,hash21(c+8.8)-.5)*.7*on);
}
void main(){
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  vec3 v=cameraPosition-P;float range=length(v);v/=max(range,.001);
  float code=floor(I.x+.5),seed=I.w;vec3 tint=Ct.rgb;
  bool strip=Ct.a>.45,lot=I.z>254.5;
  float e=strip?U.x:9.,hw=lot?9.:I.z*.05,meet=strip&&!lot&&I.y>1.5?I.y/40.-1.6+.23*SPAN_:6.; // metres to the edge, half width, to the joint with the road
  vec2 gx=dFdx(W),gy=dFdy(W);float px=max(.0012,.5*(length(gx)+length(gy))),near=1.-smoothstep(5.,10.,range);
  vec4 a1=texture2D(fields,W*.83),a2_=texture2D(fields,W*.11+.2),a3=texture2D(fields,W*.021+.6),a4=texture2D(fields,W*3.7);
  vec3 alb=tint;float rough=.9,ao=1.,gloss=0.,thirst=1.,loose=0.;vec3 nr=n;vec2 tilt=vec2(0.);
  float own=fract(tint.g*37.7+seed*.137),mud=0.; // every street and drive has a history of its own
  if(code==40.){
    // ---- asphalt
    float age=.3+.65*own,seg=0.,sh_=.5;bool lane=!strip&&tint.r<.6; // a parking lane is a piece of the road (cordoli.js: wuv.y is its station)
    if(lane)age=mantoAge(U.y,seg,sh_);
    float old=smoothstep(.45,.95,age),drive=strip&&!lot?1.-smoothstep(1.7,2.1,hw):0.;
    if(strip){
      // The edge crumbles: fingers of a hand's width, now and then a bite.
      float rag=(lot?.3:.05)+(lot?.42:.13)*(a1.r-.4)+(lot?.26:.2)*(a2_.g-.5)*(.4+age)+.04*(a4.g-.5);
      if(e<rag||meet<.016*(a4.r-.5))discard;
      ao*=mix(1.,smoothstep(-.01,.07,e-rag),near);
      mud=1.-smoothstep(.02,.5+.3*a1.b,e-rag);
    }
    Grana G=grana(W,gx,gy,vec3(v.x,v.z,v.y),near);
    float hS=clamp(.4+(G.high-.614)*1.1,0.,1.),L=dot(G.hue,vec3(.3,.59,.11)),bared=mix(.4,1.,smoothstep(.05,.8,age));
    float tone=mix(.066,.12,smoothstep(0.,.8,age))*(1.+.22*(a3.r-.5)+.18*(a2_.b-.5)+.12*(a1.g-.5));
    // Wheels: two tracks up a drive, two a lane on a street; oil where cars stand.
    float across=hw-e,t1=strip&&!lot?mix(exp(-sq((across-hw*.5-.72)*2.6))+exp(-sq((across-hw*.5+.72)*2.6)),exp(-sq((across-.74)*3.2)),drive):0.;
    tone*=1.+(.02+.1*age)*(t1-.3*step(.01,t1));
    tone*=1.-.35*smoothstep(.6,.74,a2_.r*.6+a1.a*.45)*(lot||drive>.5?1.:.5);
    alb=max(mix(vec3(1.),mix(vec3(L),G.hue,.8),bared),.12)*tone*mix(vec3(.985,1.,1.02),vec3(1.025,1.,.965),old);
    ao*=mix(1.,G.ao*1.12,.8);rough=clamp(G.rough+.12,.6,1.);tilt=G.tilt*mix(.75,1.05,age);
    // Cracks: some streets have had them sealed, others not.
    float sealed=step(.5,fract(own*7.3)),crack=0.,tar=0.,rim=.009*(a4.b-.5),want=.3+.26*old+.12*age-.6*(1.-smoothstep(.12,.38,age));
    float far_=.055*smoothstep(-.03,.12,a2_.g+.35*(a3.b-.5)-want);
    if(far_<.05){float c=lunga(W.yx*vec2(1.,-1.)+own*7.,gx.yx*vec2(1.,-1.),gy.yx*vec2(1.,-1.))+far_,b=.013+.01*a1.r+rim;tar=sealed*riga(c+.003,b,px);crack=(1.-.8*sealed)*riga(c+.002,.003,px);}
    // The net comes in from the edge, where nothing holds the pavement.
    float net=smoothstep(.45,.62,a2_.a*.7+.3*a3.g+.3*mud-.25+.35*old);
    if(net>.01&&strip){float c=maglia(W,gx,gy)+.03*(1.-net);crack=max(crack,riga(c+.002,.004,px));alb*=1.-.1*net;}
    if(meet<.2)tar=max(tar,riga(abs(meet-.012),.02+.022*a1.b+rim,px));
    tar*=1.-.5*smoothstep(.36,.6,hS+.4*(a4.g-.5));
    alb=mix(alb,vec3(.011,.0105,.01),crack*.9);alb=mix(alb,vec3(.021,.0208,.0212)+.012*a1.g,tar*.95);rough=mix(rough,.7,tar);gloss=.3*tar;tilt*=1.-.9*tar;
    // County and state roads carry a double yellow line of their own, up to a metre from the stop bar.
    if(strip&&!lot&&tint.b>.98){float y=riga(abs(abs(across)-.1),.05,px)*smoothstep(3.17,3.2,meet),worn_=smoothstep(.2,.55,1.02-hS*.95+.55*(a4.g-.5));alb=mix(alb,vec3(.5,.31,.045)*(.9+.1*L),y*worn_);}
    // Earth and sand creep in from the edge and lie in the pits.
    alb=mix(alb,mix(vec3(.13,.108,.075),vec3(.185,.166,.138),a1.g)*(.6+.8*a4.r),mud*smoothstep(.75,.25,hS+.5*(a1.a-.5))*.85);rough=mix(rough,.95,mud*.5);
    foglie(.03+.22*smoothstep(.52,.8,a2_.b)+.3*(1.-smoothstep(.1,1.,e)),alb,nr,rough);
  }else if(code==39.){
    // ---- crushed stone of 1 to 4 cm in its fines, packed and paler under the wheels, grass up the middle of a drive
    if(strip){
      float rag=.1+.4*(a1.r-.5)+.5*(a2_.g-.5)+.1*(a4.g-.5);
      if(e<rag)discard;
      mud=1.-smoothstep(.0,.55,e-rag);
    }
    float over=smoothstep(.12,-.06,meet+.3*(a1.r-.5)); // out on the asphalt: single stones, fewer and fewer
    Grana G=grana(W*1.37,gx*1.37,gy*1.37,vec3(v.x,v.z,v.y),0.);
    float L=dot(G.hue,vec3(.3,.59,.11)),across=hw-e,t1=strip&&!lot&&hw<2.3?exp(-sq((across-.76)*2.4)):.5;
    alb=(strip?vec3(.235,.225,.205):tint*.8)*mix(vec3(1.),mix(vec3(L),G.hue,.5),.8)*(.7+.35*a1.g+.25*a2_.b)*(.86+.24*t1);rough=.96;ao*=G.ao;tilt=G.tilt*.9;loose=1.;
    float k=1.-smoothstep(.9,3.4,(fwidth(W.x)+fwidth(W.y))*19.);
    if(k>0.){
      vec2 q=W*19.,c=floor(q),f=q-c,o=vec2(0.);float b=9.,id=0.,few=(.14+.5*smoothstep(.35,.7,a3.g+.3*(a2_.r-.5)))*(1.2-.75*t1);few=mix(few,.62+.38*smoothstep(0.,-1.15,meet+.5*(a1.r-.5)),over);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),m=c+g;float a=hash21(m+7.3),t=a*6.3,r=.13+.42*fract(a*31.7);vec2 s=g+.5+.9*(vec2(hash21(m),hash21(m+31.7))-.5)-f;
        s=vec2(cos(t)*s.x-sin(t)*s.y,sin(t)*s.x+cos(t)*s.y);float d=mix(length(s*vec2(1.,1.35)),max(abs(s.x),abs(s.y)*1.3)+.28*abs(s.x+s.y),.45)-r+step(fract(a*57.),few)*9.;if(d<b){b=d;o=g+.5-f;id=a;}}
      float st=smoothstep(.05,-.05,b);if(over>.5&&st*k<.4)discard;
      alb=mix(alb*mix(1.,.62,smoothstep(.16,.0,b)*(1.-st)*k),vec3(.215,.21,.2)*(.55+1.1*fract(id*91.))*mix(vec3(1.05,1.,.93),vec3(.93,1.,1.07),fract(id*7.))*(.8+.25*L),st*k);
      tilt=mix(tilt,-o*1.1+(vec2(fract(id*13.),fract(id*29.))-.5)*.7,st*k);
    }
    else if(over>.5)discard;
    if(strip&&!lot&&hw<2.3)mud=max(mud,(1.-smoothstep(.1,.42,across+.45*(a1.g-.5)))*smoothstep(.36,.6,a2_.r));
    // (dead leaves, soil, a little moss; the blades are geometry)
    alb=mix(alb,mix(vec3(.075,.068,.034),vec3(.125,.094,.056),a1.b)*(.45+1.1*a4.g),mud*(1.-smoothstep(.55,.8,a4.r))*.9);
    foglie(.05+.28*smoothstep(.52,.8,a2_.b)+.34*(1.-smoothstep(.1,1.,e)),alb,nr,rough);
  }else if(code==57.){
    // ---- brick paving (cordoli.js): 20 x 10 cm in running bond, U.x along the kerb, sand and moss in the joints
    vec2 z=vec2(.205,.104),q=U/z,p=fwidth(U)+1e-4;float r=floor(q.y);q.x+=.5*mod(r,2.);vec2 c=mod(vec2(floor(q.x),r),97.),g=(.5-abs(fract(q)-.5))*z;
    vec2 J=(1.-smoothstep(vec2(.0025),.0045+p,g))*min(vec2(1.),.012/p);float j=max(J.x,J.y),fine=1.-smoothstep(.35,1.2,p.y/z.y),h=mix(.5,hash21(c+3.7),fine),h2=hash21(c+51.3);
    alb=tint*mix(vec3(.62,.6,.62),vec3(1.4,1.3,1.22),h)*(.7+.6*a4.r)*(.85+.3*a1.r);
    alb=mix(alb,vec3(.075,.045,.036),step(.84,h2)*.75*fine);
    alb=mix(alb,mix(vec3(.075,.065,.05),vec3(.035,.05,.016),smoothstep(.45,.6,a1.g)),j*.85);
    ao*=1.-.25*j;rough=.84+.1*a4.g;tilt=((vec2(hash21(c+9.1),hash21(c+23.9))-.5)*.09+(a4.rb-.5)*.16)*fine;
  }else if(code<31.5){
    // ---- concrete: slabs of five feet, a tooled joint between them, broomed across; each has set by itself
    vec3 body=vec3(.262,.255,.236);
    float slab=floor(U.x/1.524),jx=(.5-abs(fract(U.x/1.524)-.5))*1.524,h=hash21(vec2(mod(slab,509.),seed+floor(tint.r*50.))),py=max(.0012,fwidth(U.x));
    Grana G=grana(W,gx,gy,vec3(v.x,v.z,v.y),0.);float L=dot(G.hue,vec3(.3,.59,.11));
    alb=body*mix(1.,L,.3)*(.86+.28*h)*(1.+.3*(a2_.r-.5)+.24*(a1.g-.5))*mix(vec3(1.),vec3(1.03,1.,.95),a3.g);
    float sweep=texture2D(fields,vec2(U.x*19.,U.y*.9)).r-.5,fine=1.-smoothstep(.0015,.005,py);
    alb*=1.+.2*sweep*fine;tilt=G.tilt*.3+(vec2(h,fract(h*17.))-.5)*.05;rough=.93;ao*=mix(1.,G.ao,.35);
    // Joints; one in six is an expansion joint, wider and black. Some slabs are cracked, from joint to joint.
    float wide=step(.5,1.-min(1.,mod(slab,6.))),joint=max(riga(jx,.004,py),0.),crack=0.;
    if(wide>.5&&fract(U.x/1.524)<.5)joint=max(joint,riga(jx,.009,py));
    if(fract(h*7.7)<.24&&px<.03){vec2 w=traversa(U.y*2.1-1.6,floor(h*911.),px);float c=(fract(U.x/1.524)-.5)*1.524-w.x*1.5-(U.y-.9)*(fract(h*31.)-.5)*1.3;crack=riga(abs(c),.0015+.0035*w.y,py);}
    // Dirt gathers in both and moss after it; leaves have left their brown prints, somebody dropped his gum.
    float dirt=max(1.-smoothstep(.0,.05+.05*a1.r,jx),0.)*.4;
    alb=mix(alb,mix(vec3(.05,.045,.036),vec3(.04,.05,.02),smoothstep(.45,.65,a2_.g)),max(joint,crack)*.88);
    alb*=1.-.35*dirt*(.5+a1.g);
    alb*=mix(vec3(1.),vec3(.72,.62,.5),smoothstep(.6,.78,a1.a*.6+a2_.b*.45)*.6);
    alb*=1.-.45*smoothstep(.71,.76,texture2D(fields,W*1.31+.4).g)*fine;
    foglie(.02+.16*smoothstep(.5,.75,a2_.b),alb,nr,rough);
  }else{
    // ---- paint on the pavement: worn off the tips of the stones, thinnest in the wheel tracks
    Grana G=grana(W,gx,gy,vec3(v.x,v.z,v.y),0.);
    float hS=clamp(.4+(G.high-.614)*1.1,0.,1.),L=dot(G.hue,vec3(.3,.59,.11)),wheel=exp(-sq((abs(U.x-1.7)-.8)*2.4))*step(.3,fwidth(U.y)*0.+1.);
    float thin=.34+.3*own+.16*wheel,keep=smoothstep(thin-.16,thin+.16,1.02-hS*.95+.6*(.6*a1.g+.4*a4.g-.5));
    float in_=min(1.,min(U.x,U.y)/max(px,.004)); // (its edges follow the stones)
    alb=mix(vec3(.1)*max(L,.2),min(tint*.8,vec3(.56,.55,.52))*(.9+.1*L),keep*(.35+.65*in_));
    ao*=mix(1.,G.ao*1.12,.6);rough=.8;tilt=G.tilt*(1.-.5*keep);
  }
  float flat_=smoothstep(.93,.985,n.y),wet=max(rain,.6*mistLift);
  wet=max(wet,.95*smoothstep(.3,.9,damp)*(1.-snowCover)*flat_);
  nr=normalize(nr+vec3(tilt.x,0.,tilt.y)*near_(range));
  if(wet>.01){
    float soak=wet*(.75+.5*(a2_.g-.5)),stone=code<31.5?.8:1.;
    alb*=mix(1.,.42,soak*mix(1.,.55,loose)*stone);rough=mix(rough,.3,soak*mix(.7,.25,loose));
  }
  float snow=snowCover*smoothstep(.2,.5,n.y),luce=1.;vec3 neveN=n,sporco=vec3(1.);vec2 rollo=vec2(0.);
  if(snow>.01){
    // The snow of the road it leaves: the same crumbs, layers and light (neve.js, surface.js, ricca.js), its depth in centimetres by use. A street has its
    // four tracks, a drive the two of one household; a lot lies nearly whole, but for the ways of the cars that stand on it (solchi.js); on a walk one has
    // gone behind the other. What the plough has pushed to the rim lies there as a low ridge; at the joint with the road all is brown from the wheels.
    const mat2 storto=mat2(.96,.28,-.28,.96);
    vec2 q=storto*W*.5,qx=storto*gx*.5,qy=storto*gy*.5,verso=sun.xz*inversesqrt(max(dot(sun.xz,sun.xz),1e-6)),rel=vec2(0.);
    float p=.7*length(abs(gx)+abs(gy)),qui=1.-smoothstep(25.,80.,range),grana_=dot(textureGrad(snowMap,q,qx,qy).rgb,vec3(.3,.59,.11))-.19;
    vec4 dune=texture2D(fields,W*.19+.3),z9=zolla(W);
    float w=texture2D(fields,W*.061+.13).g*.46+texture2D(fields,mat2(.8,-.6,.6,.8)*W*.173+.4).r*.34+texture2D(fields,mat2(.28,.96,-.96,.28)*W*.67+.7).b*.2;
    float uso=1.1*(w-.5),porta=1.-smoothstep(.3,2.4,meet),orma=0.,solco=9.,coperto=0.,cresta=0.;
    if(strip&&!lot){
      float a=hw-e,via=smoothstep(1.9,2.4,hw);solco=abs(mix(a,abs(a-hw*.5),via)-.74+.16*(a1.a-.5)+.24*(dune.r-.5));
      uso+=mix(.47,.8,via)*exp(-solco*solco*mix(11.,7.,via))+.3*porta;
      uso*=smoothstep(.02,.5,e+.5*porta-.2*(a1.r-.5));
    }else if(lot||code>31.5&&code<56.){
      if(range<90.)solco=solchi(P.xz,.7*(a1.a-.5)+.5*(dune.r-.5),coperto);
      uso+=.4*smoothstep(.56,.8,a2_.a)+.25*porta+.52*exp(-solco*solco*26.)*(1.-smoothstep(60.,90.,range));
    }else{
      uso+=.26*exp(-sq((U.y-.85)*2.4));
      float passo=floor(U.x/.36),h=hash21(vec2(mod(passo,701.),seed+3.7));
      vec2 f=vec2(U.x-(passo+.42+.16*h)*.36,U.y-.85-.11*(mod(passo,2.)*2.-1.)-.3*(dune.g-.5)-.05*h);
      orma=(1.-smoothstep(.7,1.08,length(f/vec2(.152,.056))))*(1.-smoothstep(.012,.035,px));
    }
    float cm=11.*(.47-uso)+4.*(z9.b-.5)+8.*clamp(grana_,-.14,.26)+2.4*(.3+1.4*dune.g)*exp(-sq((solco-.3)*9.))-5.*coperto,fango=.7*sat(porta+.8*exp(-solco*solco*9.))*(.35+1.1*smoothstep(.3,.7,dune.g));
    if(porta>0.){vec2 m=imbocco(P.xz,grana_+.19);cm=mix(cm,m.x,porta);fango=mix(fango,m.y,porta);solco=mix(solco,.45,porta);}
    if(strip&&e<2.4&&(lot||hw>1.6)){
      // (its slope from its section: which way the rim lies, out in the world, the metres to it say)
      float m=e-.6-.6*(a2_.g-.5),gobba=(.05+.22*smoothstep(.36,.66,a3.g+.4*(a2_.r-.5)))*(1.-porta)*exp(-m*m*7.);cresta=smoothstep(.03,.12,gobba);
      vec3 c1=cross(dFdy(P),n),c2=cross(n,dFdx(P)),ge=c1*dFdx(U.x)+c2*dFdy(U.x);
      cm+=60.*gobba;rel=ge.xz*(inversesqrt(max(dot(ge,ge),1e-14))*14.*m*gobba);
    }
    float copre=smoothstep(-.2-22.*p,.35+30.*p,cm),spessa=smoothstep(.1,2.6,cm),fondo=smoothstep(.7,3.4,cm);
    // toward the sun, from the same crumbs and lumps a step farther on
    float k=1.5+fondo,s=max(.0035,.4*p*k),kk=max(.025,1.5*max(p,.055*fondo));
    float salto=dot(textureGrad(snowMap,q+storto*verso*s,qx*k,qy*k).rgb-textureGrad(snowMap,q,qx*k,qy*k).rgb,vec3(.3,.59,.11))/(2.*s)*(.8-.4*fondo);
    rel-=verso*clamp(.05*salto+.04*(zolla(W+verso*kk).b-z9.b)/kk,-.85,.85)*smoothstep(-.3,.8,cm);
    rel+=falde(P.xz,verso,p)*fondo;
    rel*=qui;neveN=normalize(n+vec3(rel.x,0.,rel.y));rollo=vec2(dot(rel,vec2(-verso.y,verso.x)),-dot(rel,verso));
    float bagnata=(1.-copre)*max(1.-smoothstep(.12,.3,solco),smoothstep(-2.2,-.1,cm))*(1.-coperto);
    sporco=mix(vec3(.43,.45,.49),vec3(1.),spessa)*mix(vec3(1.),vec3(.6,.54,.46),fango*(1.-cresta*(1.-porta)))
      *mix(1.,.9,smoothstep(.02,.42,uso))*(1.-.2*orma)*(.9+.3*grana_);
    alb*=1.-.56*bagnata;rough=mix(rough,.35,.7*bagnata);gloss=max(gloss*(1.-copre),.5*bagnata);
    snow*=copre;luce=1.-.3*orma;
  }
  // ---- the light of the road
  float wood=sat(max(forest,.7*rainCloud));
  vec3 amb=ambientLight(nr,P)*ao*mix(1.,.8,wood);
  float grey=dot(amb,vec3(.2126,.7152,.0722));
  amb=mix(amb,grey*mix(vec3(1.),vec3(.93,1.,1.12),dusk),mix(.55,.8,dusk)*smoothstep(0.,.35,(amb.r-amb.b)/max(grey,1e-4)));
  float sh=surfaceLight(P,n),ns=dot(n,sun),micro=mix(1.,clamp(dot(nr,sun)/max(ns,.03),0.,2.2),.8);
  vec3 c=alb*(amb+keyLight*(.1+.92*max(0.,ns))*sh*micro);
  vec3 hw_=normalize(v+sun);float nh=sat(dot(nr,hw_)),nl=max(dot(nr,sun),0.),nv=max(dot(nr,v),.06),k2=sq(sq(max(rough,.12))),dg=nh*nh*(k2-1.)+1.;
  c+=keyLight*k2/(3.1416*dg*dg)*(.04+.96*pow(1.-sat(dot(v,hw_)),5.))*.5*nl/max(.02,nl*sqrt(nv*nv*(1.-k2)+k2)+nv*sqrt(nl*nl*(1.-k2)+k2))*ao*mix(.42,1.,max(gloss,wet))*sh*(1.-snow);
  float graze=pow(1.-sat(dot(n,v)),5.);
  vec3 ahead=fogTint(normalize(vec3(-v.x,.05,-v.z)))*(1.-.45*wood)+crownGlow*vec3(.8,1.,1.2)*.5*wood;
  c+=ahead*graze*mix(.02,.046,1.-smoothstep(.1,.42,sun.y))*ao*(1.-wet)*(1.-snow);
  if(snow>.01)c=mix(c,neveLit(P,neveN,sh,luce,0.,rollo)*sporco,snow);
  float film=wet*flat_*(1.-smoothstep(.05,.4,snowCover));
  if(film>.02){
    // [pioggia] A film of water, and pools where the pavement has settled and lies level: the street stands in them.
    float bitume=step(38.5,code)*step(code,40.5),calm=1.-smoothstep(0.,.4,rain),low=smoothstep(mix(.5,.53,calm)+.1*(1.-bitume),mix(.58,.61,calm)+.1*(1.-bitume),texture2D(fields,W*.083+.2).g*.6+a1.r*.3+a2_.g*.1)*smoothstep(mix(.994,.986,calm),mix(.9988,.996,calm),n.y);
    film*=mix(1.,low,loose);
    vec3 lay=normalize(mix(nr,n,.75+.25*low)),S=reflect(-v,lay);S.y=max(S.y,.02);
    float f5=pow(1.-sat(dot(lay,v)),5.),off=dot(mirrorPlane.xyz,P)-mirrorPlane.w;
    vec3 seen=mix(fogTint(S)*mix(1.,.45,wood),bounce*mix(1.1,.6,wood),smoothstep(.1,.6,S.y));
    vec4 m4=mirrorVP*vec4(P-mirrorPlane.xyz*off,1.);vec2 m=m4.xy/max(m4.w,.01)*.5+.5;
    m+=(lay.xz-n.xz)*.05+(texture2D(fields,W*1.7+clock*vec2(.23,.31)).rg-.5)*.012*rain*low;
    float there=mirrorPlane.w==0.?0.:smoothstep(0.,.05,min(min(m.x,m.y+.02),min(1.-m.x,1.-m.y)))*(1.-smoothstep(mix(.12,.06,low),mix(.3,.14,low),abs(off)/max(range,3.)));
    // (between the pools the film only covers the stones: a rough, drawn-out picture. Too sharp and everywhere, the lot was a brown pond)
    if(there>0.){float w=.0012+mix(.02,mix(.005,.0065,calm),bitume)*(1.-low),long_=mix(mix(.22,mix(.085,.1,calm),bitume),.006,low);seen=mix(seen,textureGrad(mirrorMap,clamp(m,.002,.998),vec2(w,0.),vec2(0.,long_)).rgb,there);}
    c=mix(c*(1.-film*mix(.1,.35,low)),seen,min(.9,film*mix(.045+mix(.3,mix(.7,.45,calm),bitume)*f5,.1+mix(.9,1.35,calm)*f5,low))*(1.-.85*foglia)*(1.-smoothstep(90.,240.,range)));
  }
  gl_FragColor=vec4(aerial(c,P),1.);
}`
// uniforms: those of the houses (real-casa.js), u: those of the whole picture
export function platzMaterial(uniforms,u){
  mantoUniforms(u);u.snowMap??={value:scanTexture('asphalt_snow').map}
  for(const k of ['mantoColour','mantoDetail','crepe','snowMap'])uniforms[k]=u[k]
  uniforms.posti={value:posti};uniforms.fermi={value:fermi}
  return new T.ShaderMaterial({name:'Real drives and pads',vertexShader:vertex,fragmentShader:common+granaGLSL+ageGLSL+'float near_(float r){return 1.-.85*smoothstep(30.,110.,r);}\n'+fragment,uniforms,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
}

// Frangia • draws the torn edge of the forest floor over the rock cuts with the
// roots that hang from it (orlo.js) and the blown-over trees (ribalta.js). The
// worker builds one mesh of all that to 80 m of road (tela.js). Main view only
// (layer 7), no pass of its own.
import * as T from 'three'
import {real} from './route.js'
import {lite} from './leggero.js'
import {common} from './light.js'
import {groundUniforms} from './terreno.js'
import {foliageMaps} from './vegetation.js'
import {cortecciaUniforms,cortecciaGLSL} from './corteccia.js'

const vertex=/*glsl*/`
attribute vec4 dati;
uniform vec4 frangiaPixel;
varying vec3 P,N;
varying vec2 vUv;
varying vec4 vD;
varying float vThin;
void main(){
  P=position;N=normal;vUv=uv;vD=dati*vec4(1.,.0039216,.0003137,.0039216);
  float dist=length(P-cameraPosition),w=1.1*frangiaPixel.x*dist;
  // Finer than a pixel a root gets no thinner, it gets fainter.
  vThin=1.;
  if(dati.x>1.5&&dati.x<2.5){float r=max(vD.z,.0008);vThin=min(1.,2.*r/w)*(1.-smoothstep(.55,1.,dist/((vD.z>.0125?115.:47.)*frangiaPixel.y)));P+=normal*max(0.,.5*w-r);}
  if(dati.x>2.5&&dati.x<3.5)vThin=1.-smoothstep(15.,25.,dist/frangiaPixel.y);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=common+cortecciaUniforms+/*glsl*/`
#define NEVE(r,g,b) vec3(.755,.857,1.)
uniform highp sampler2DArray groundMap,groundNormal,groundArm;
uniform float groundGain[10];
uniform float groundReady;
uniform vec2 canopySample;
varying vec3 P,N;
varying vec2 vUv;
varying vec4 vD;
varying float vThin;
${cortecciaGLSL}
vec4 suolo(vec2 q,float layer){return vec4(texture(groundMap,vec3(q,layer)).rgb*groundGain[int(layer)],texture(groundArm,vec3(q,layer)).b);}
// (on the front of the mat the floor goes on as if it were folded down)
float giro;
vec4 posa(float k,float layer){return mix(suolo(vec2(vUv.x,vUv.y)*.5*k,layer),suolo(P.xz*.5*k,layer),giro);}
void main(){
  vec3 n=normalize(N),V=cameraPosition-P;float dist=length(V);V/=dist;
  if(!gl_FrontFacing&&vD.x>2.5)n=-n;
  float open=vD.y,tone=vD.w,grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x*7.);
  vec4 f=texture2D(fields,vec2(P.x+P.z,P.y)*.9),g=texture2D(fields,P.xz*.37+P.y*.11);
  vec3 c;float gloss=.25;
  if(vD.x>4.5&&vD.x<5.5){
    // What stands in the hole after rain: a dark mirror with leaves on it, gone when it is dry.
    float full=damp*(1.-snowCover)-.55+.5*(f.r-.5);if(full<=0.||dist>70.)discard;
    vec3 r=reflect(-V,vec3(0.,1.,0.));float fr=.02+.98*pow(1.-sat(V.y),5.);
    c=vec3(.012,.009,.006)*ambientLight(vec3(0.,1.,0.),P)+mist*(.35+.65*sat(r.y))*fr*.8;
    float on=smoothstep(.62,.7,g.g*.5+f.b*.5);
    if(on>.01&&groundReady>.5){vec4 l=suolo(P.xz*.5,1.);c=mix(c,l.rgb*.6*(ambientLight(vec3(0.,1.,0.),P)+keyLight*sat(sun.y)*surfaceLight(P,vec3(0.,1.,0.))),on*smoothstep(.5,.62,l.a));}
    gl_FragColor=vec4(aerial(c,P),1.);return;
  }
  if(vD.x>3.5&&vD.x<4.5){
    gl_FragColor=vec4(aerial(scorza(P,n,vUv,floor(vD.z*125.),tone,.55,open,1.,0.),P),1.);return;
  }
  if(vD.x>5.5){
    // A stone: grey like the rock below, a few rusty, soil still sticks to it.
    c=mix(vec3(.062,.056,.047),vec3(.15,.137,.116),fract(tone*7.3))*(.6+.8*f.g);c=mix(c,c*vec3(1.25,.95,.68),step(.78,tone));
    c=mix(c,vec3(.055,.042,.031)*(.6+.8*f.a),.9*smoothstep(.36,.56,g.r*.45+f.b*.55+.12*n.y));
    n=normalize(n+(f.rgb-.5)*.3);gloss=.4;
  }else if(vD.x>2.5){
    // Hair roots: threads of their own length, two layers of them.
    float a=0.,len=max(vD.z/.08,.05);
    for(int k=0;k<2;k++){
      float q=float(k),x=vUv.x*(k==0?46.:83.)+q*17.3+(.55+.5*q)*sin(vUv.y*4.1+vUv.x*(7.+5.*q))+.8*(f.r-.5)*vUv.y,id=floor(x),h=fract(sin(id*12.9898+q*4.1)*43758.5453),l=.2+.8*h*h,w=(k==0?.085:.07)*(1.-.75*vUv.y/l),e=fwidth(x);
      float t=sat((w+.5*e-abs(fract(x)-.5))/max(e,.001))*step(vUv.y,l)*min(1.,2.*w/max(e,.02)+.15);
      a=max(a,t);
    }
    a*=vThin;
    if(a<=grain*.98+.01)discard;
    c=mix(vec3(.085,.056,.036),vec3(.21,.145,.09),f.g);open*=.8-.25*(1.-vUv.y);
  }else if(vD.x>1.5){
    if(vThin<=grain*.98+.01)discard;
    // Roots: grey brown, in rings and shallow furrows, reddish where they are fresh.
    vec4 r=texture2D(fields,vec2(vUv.x*2.,vUv.y*3.1+tone*9.)),s=texture2D(fields,vec2(vUv.x*3.+tone*7.,vUv.y*.7));
    c=mix(vec3(.066,.051,.039),vec3(.15,.12,.09),sat(.25+.5*tone+.9*(r.g-.5)));
    c=mix(c,vec3(.19,.112,.07),.3*smoothstep(.62,.8,g.g+.2*tone));
    c*=.7+.6*s.r;
    // (the thick ones have bark: thin scales, the scan of the spruce, mirrored so that no seam shows)
    float dick=smoothstep(.009,.018,vD.z)*(1.-smoothstep(9.,16.,dist));
    if(dick>.01){
      vec2 bw=vec2(abs(vUv.x*2.-1.)*3.9*vD.z+tone*7.,vUv.y*1.25);vec4 bk=texture(barkC,vec3(bw,6.)),bn=texture(barkN,vec3(bw,6.));
      float Lb=dot(bk.rgb,vec3(.3,.59,.11));c=mix(c,vec3(.86,.71,.57)*Lb*(.7+.5*tone)*(.55+.6*bk.a),.75*dick);
      n=normalize(n+((bn.y-.5)*vec3(0.,1.,0.)+(bn.x-.5)*cross(n,vec3(0.,1.,0.)))*1.3*dick);
    }
    // soil still sticks to them
    c=mix(c,vec3(.06,.046,.034)*(.7+.6*f.r),.6*smoothstep(.46,.62,g.b*.6+f.a*.4));
    n=normalize(n+vec3(0.,1.,0.)*(r.r-.5)*.5+cross(n,vec3(0.,1.,0.))*(s.g-.5)*.7);
    // moss on the upper side of the thick ones
    c=mix(c,vec3(.055,.075,.022)*(.6+.9*r.b),smoothstep(.4,.8,n.y+1.1*(g.r-.5)+.4*(f.b-.5)-.35*tone)*smoothstep(.008,.02,vD.z)*.75*(1.-snowCover));
    gloss=.5;
  }else{
    // The mat. Above it is the floor of this forest, laid by the same rule (terreno.js).
    float sod=1.-vD.x;
    // (thrown-up soil round a hole runs out into the litter in crumbs)
    if(vD.z>.0116&&1.-smoothstep(.95,1.62,vD.z*25.)<.12+.8*sat(.5+1.5*(f.g-.5)+1.3*(g.b-.5)))discard;
    vec2 w=vec2(vUv.x,P.y)*.9;giro=smoothstep(.45,.8,abs(n.y));
    vec4 leaf=mix(posa(1.,1.),posa(1.,0.),smoothstep(.35,.65,g.b)),moss=posa(1.4,3.),earth=mix(suolo(w,2.),suolo(P.xz*.9,2.),giro);
    float green=smoothstep(.42,.62,g.r*.55+f.g*.45+.22*smoothstep(.95,.35,n.y)*sod-.02);
    vec4 top=mix(leaf,vec4(moss.rgb*vec3(.8,1.,.62),moss.a),green);
    // Behind it dark soil, held by a felt of roots, small stones in it.
    // (under a thrown tree the sandy ground from half a metre down, grey to rust)
    vec3 soil=mix(mix(earth.rgb*vec3(.42,.34,.27),vec3(.05,.034,.022),.45),dot(earth.rgb,vec3(.3,.59,.11))*mix(vec3(.6,.51,.41),vec3(.72,.55,.38),smoothstep(.45,.6,g.g))+.006,smoothstep(.6,.85,tone+.2*(g.b-.5)));
    vec2 cell=vec2(vUv.x*11.,vUv.y*13.);vec2 ci=floor(cell),cf=fract(cell)-.5;float hs=hash21(ci+3.),rr=.16+.3*fract(hs*7.3);
    // (small ones in the soil: no two of one size, none of them round)
    vec2 cp=(cf-(vec2(fract(hs*31.),fract(hs*57.))-.5)*.5)/vec2(1.,.55+.45*fract(hs*13.));rr*=.35+.8*fract(hs*19.);
    float an=atan(cp.y,cp.x);rr*=1.+.24*sin(2.*an+hs*50.)+.16*sin(3.*an+hs*170.)+.1*sin(5.*an+hs*390.);
    float st=smoothstep(rr,rr*.72,length(cp))*step(.68,hs);
    float felt=texture2D(fields,vec2(vUv.x*5.3+.5*f.r,vUv.y*.9)).g;
    soil*=.62+.8*felt;soil=mix(soil,vec3(.16,.125,.095)*smoothstep(.55,.75,felt),.55*smoothstep(.55,.7,felt));
    soil=mix(soil,mix(vec3(.1,.092,.08),vec3(.2,.185,.16),fract(hs*91.))*(.7+.5*f.g),st);
    float zolle=smoothstep(.55,.8,tone)*(1.-sod);vec4 z1=texture2D(fields,vec2(P.x+P.z,P.y)*2.7+.3),z2=texture2D(fields,vec2(P.x-P.z,P.y)*6.1);
    soil*=mix(1.,.35+.9*z1.r+.5*z2.g,zolle);
    n=normalize(n+st*vec3(cp.x*1.2,-cp.y,cp.x*.6)+(f.rgb-.5)*.45+zolle*((z1.rgb-.5)*1.3+(z2.rgb-.5)*.8));
    float edge=smoothstep(.35,.65,sod+.55*(f.g-.5)+.3*(f.a-.5));
    c=mix(soil,top.rgb*(.55+.45*top.a),edge);
    open*=mix(.75,1.,edge)*(.75+.35*mix(felt,top.a,edge));gloss=.12;
  }
  if(groundReady<.5&&vD.x<1.5)c=vec3(.09,.065,.04);
  // Rain soaks in: darker, and a wet shine on wood and hair.
  float wet=damp*(1.-snowCover);
  c*=1.-.45*wet;
  shadeLite=dist>14.;
  float sh=surfaceLight(P,n),ao=open*(.4+.6*open);
  vec3 col=c*(ambientLight(n,P)*ao+keyLight*(sat(dot(n,sun)*.85+.1))*sh*mix(.55,1.,open));
  col+=wet*gloss*ao*(mist*.16*pow(1.-sat(dot(n,V)),4.)+keyLight*.22*pow(sat(dot(n,normalize(sun+V))),40.)*sh);
  if(snowCover>.01){
    float lie=smoothstep(.3,.55,n.y+.2*(f.r-.5))*(vD.x>2.5?0.:1.);
    vec3 s=vec3(.755,.857,1.)*(ambientLight(n,P)*1.25*ao+keyLight*(sat(dot(n,sun))+.12)*sh);
    col=mix(col,s,lie*snowCover*.95);
  }
  gl_FragColor=vec4(aerial(col,P),1.);
}`
// (metres of one pixel a metre away, and how far the thin ones reach: half as far in a small picture)
const PIXEL={value:new T.Vector4(.0005,1,0,0)}
export function frangiaMaterial(u){
  if(!real||lite)return null
  groundUniforms(u)
  const m=new T.ShaderMaterial({name:'Frangia',vertexShader:vertex,fragmentShader:fragment,uniforms:{...u,...foliageMaps(),frangiaPixel:PIXEL},side:T.DoubleSide})
  m.userData.mesh=p=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p.position,3));g.setAttribute('normal',new T.BufferAttribute(p.normal,4,true));g.setAttribute('uv',new T.BufferAttribute(p.uv,2));g.setAttribute('dati',new T.BufferAttribute(p.dati,4))
    g.setIndex(new T.BufferAttribute(p.index,1));g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(p.center),p.radius)
    const o=new T.Mesh(g,m),c=g.boundingSphere;o.name='frangia';o.layers.set(7);o.renderOrder=7.05;o.matrixAutoUpdate=false;o.userData.own=true
    // What is finer than a pixel at this distance has faded out by then: not drawn.
    o.onBeforeRender=(r,s,cam)=>{
      const e=cam.position,d=Math.hypot(e.x-c.center.x,e.y-c.center.y,e.z-c.center.z)-c.radius
      const high=Math.max(1,r.getRenderTarget()?.height||1080),f=PIXEL.value.y=Math.min(1,Math.max(.5,high/1440))
      PIXEL.value.x=2*Math.tan(cam.fov*Math.PI/360)/high
      const k=d<25*f?3:d<47*f?2:d<115*f?1:d<300*f?0:-1,n=k<0?0:p.ends[k];if(g.drawRange.count!==n)g.setDrawRange(0,n)
    }
    return o
  }
  return m
}

// Crosta • how the rock walls of rupe.js are drawn. The scans of this road's
// stone lie on the wall by the way each face looks (out, along the road, up),
// turned and shifted for every block, so none of their pattern repeats across a
// joint. The mesh brings what a scan cannot know: how much sky a spot sees, how
// far the next open crack is, where the water runs. No other module draws rock
// within forty metres of the road.
import * as T from 'three'
import {real,routeName} from './route.js'
import {lite,rich,lavish} from './leggero.js'
import {common} from './light.js'
import {poseGLSL,luceGLSL} from './neve.js'
import {groundUniforms} from './terreno.js'
import {PIETRA,pietraGLSL} from './litica.js'
import {gira} from './capofila.js'
import {crostaRicca,granaGLSL,veloGLSL} from './ricca.js'
import {stille} from './stille.js'

export const crostaVertex=/*glsl*/`
uniform highp sampler2DArray groundMap,groundNormal;
uniform float groundReady;
attribute vec4 norma,pelle,segno;
attribute vec4 passo,norma2,pelle2,segno2;attribute vec2 uv2;uniform vec2 passi; // the same corner on the next coarser mesh (rupe.js, verso), and how far this wall is on its way there
varying vec3 P,mark;
varying vec4 N,skin;
varying vec2 coord;
${lite&&!rich?'':'varying vec3 gaze;'}
flat varying float block;
flat varying vec3 mean0,mean1;
flat varying vec4 tilt;
invariant gl_Position;
void main(){
  // (the scans count as light and dark of this road's own stone: colour over
  // the colour of the whole picture, which is its last level)
  mean0=mean1=vec3(1.);tilt=vec4(0.);
  if(groundReady>.5){
    // (and one of them leans: its slope over all of it is none of the rock's)
    ${lite&&!rich?'':'tilt=vec4(textureLod(groundNormal,vec3(.5,.5,10.),16.).xy,textureLod(groundNormal,vec3(.5,.5,11.),16.).xy)*2.-1.;'}
    mean0=1./max(vec3(.004),textureLod(groundMap,vec3(.5,.5,10.),16.).rgb);mean1=1./max(vec3(.004),textureLod(groundMap,vec3(.5,.5,11.),16.).rgb);}
  float k=passo.w<.25?passi.x:passo.w<.75?passi.y:0.;vec4 sg=mix(segno,segno2,k);
  P=position+passo.xyz*(8.*k);N=mix(norma,norma2,k);coord=uv+uv2*(8.*k);skin=mix(pelle,pelle2,k);
  mark=vec3(sg.y*2.0079-1.,sg.z,sg.w*8.-.64);block=segno.x;
  ${lite&&!rich?'':'gaze=P-cameraPosition;'}
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const BEDS=PIETRA.kind==='sandstone',CUT=routeName==='ny218'||routeName==='ny73'||routeName==='ny86'||routeName==='ny9n'
const f=x=>x.toFixed(3)
// (above the trees the wind clears every ledge, and lichen grows instead of moss)
const ALP=real?.treeline?`(1.-.88*smoothstep(${f(real.treeline-real.datum-24)},${f(real.treeline-real.datum+8)},P.y))`:'1.'
export const crostaFragment=/*glsl*/`
uniform highp sampler2DArray groundMap,groundNormal;
uniform float groundReady,damp,odometer,groundGain[10];
uniform vec2 terrainReach,canopySample;
uniform float trapasso;
varying vec3 P,mark;
varying vec4 N,skin;
varying vec2 coord;
varying vec3 gaze;
flat varying float block;
flat varying vec3 mean0,mean1;
flat varying vec4 tilt;
${pietraGLSL}${poseGLSL}${luceGLSL}${veloGLSL}${granaGLSL}// One scan, turned by R, as colour over its mean with height, and its slope
// turned back into the plane of the face.
vec4 scan(vec2 q,vec2 dx,vec2 dy,mat2 R,float k,vec2 o,float layer,vec3 mean,out vec2 slope){
  vec3 at=vec3(R*q*k+o,layer);
  vec2 a=R*dx*k,b=R*dy*k;
  vec4 c=textureGrad(groundMap,at,a,b);
  slope=(textureGrad(groundNormal,at,a,b).xy*2.-1.-(layer>10.5?tilt.zw:tilt.xy))*R; // (v*R is the transpose: back again)
  return vec4(c.rgb*mean,c.a);
}
const vec3 LUM=vec3(.3,.59,.11);
void main(){
  float delta=coord.y-odometer,reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68){
    float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);
    if(smoothstep(.878,.992,reach)>phase)discard;
  }
  vec3 n=safeNorm(N.xyz);
  vec3 out3=vec3(N.w,0.,mark.x),way=vec3(mark.x,0.,-N.w);
  float ao=skin.x,crack=skin.z*1.2;
  if(passId>.5){
    // reflections and the light probe: the plain stone
    vec3 c=mix(${`vec3(${PIETRA.worn.map(f).join()})`},${`vec3(${PIETRA.dark.map(f).join()})`},.35+.5*skin.w)*(.7+.5*block);
    c=mix(c,vec3(.085,.08,.045),smoothstep(.6,.85,n.y)*.8);
    c=mix(c,vec3(.75,.8,.88),snowCover*smoothstep(.3,.7,n.y));
    c*=ambientLight(n,P)*ao*ao+keyLight*sat(dot(n,sun))*surfaceLight(P,n);
    gl_FragColor=vec4(aerial(c,P),1.);
    return;
  }
  vec3 ray=cameraPosition-P;
  float dist=length(ray);
  vec3 view=ray/dist;
  // --- the scans on the face ---
  // (by the way the surface really lies there: on a narrow ledge the rounded
  // normal still looks out, and the scan was drawn out into a rope)
  vec3 flat3=safeNorm(cross(dFdx(gaze),dFdy(gaze))*1.e6);if(dot(flat3,n)<0.)flat3=-flat3; // (times a million, or it is far too short near by: below the floor of safeNorm())
  vec3 m3=mix(n,flat3,smoothstep(.06,.3,1.-dot(flat3,n)));
  vec3 w=abs(vec3(dot(m3,way),m3.y,dot(m3,out3)));
  vec3 k=w*w;k*=k*w;k/=k.x+k.y+k.z;
  vec3 q=vec3(coord.y,P.y,coord.x),qx=dFdx(q),qy=dFdy(q);
  vec4 h=fract(block*vec4(17.31,41.7,5.93,71.9)+vec4(.11,.37,.71,.53));
  float turn=${BEDS?'(step(.5,h.x)*3.14159+.05*(h.y-.5))':'h.x*6.28318'};
  mat2 R=mat2(cos(turn),sin(turn),-sin(turn),cos(turn)),R2=mat2(R[0].x*.809-R[0].y*.588,R[0].y*.809+R[0].x*.588,R[1].x*.809-R[1].y*.588,R[1].y*.809+R[1].x*.588);
  ${BEDS?'R2=mat2(1.,0.,0.,1.);':''}
  // two ways a face may look at once: the stronger, and the next where it counts
  int one=k.z>=k.x&&k.z>=k.y?2:k.y>=k.x?1:0;
  float top=one==2?k.z:one==1?k.y:k.x;
  int two=one==2?(k.x>k.y?0:1):one==1?(k.x>k.z?0:2):(k.z>k.y?2:1);
  float next=two==2?k.z:two==1?k.y:k.x;
  next=smoothstep(.12,.5,next/(top+next));
  float pick=step(${BEDS?'.5':'.62'},h.y),near=1.-smoothstep(9.,26.,dist);
  float layA=mix(10.,11.,pick),layB=21.-layA;
  vec3 meA=mix(mean0,mean1,pick),meB=mix(mean1,mean0,pick);
  vec4 tone=vec4(0.);
  vec3 bend=vec3(0.);
  float sum=0.;
  // Seen along the wall, as every wall ahead of the car is, a flat picture is drawn
  // out to combed hair. In nature its relief breaks that up: there the look follows
  // the heights of the scan, a hand deep, to the bump it meets.
  vec3 slip=vec3(0.);
  float facing=dot(view,m3),depth=(1.-smoothstep(.32,.62,facing))*(1.-smoothstep(45.,75.,dist))*${BEDS?'.06':'.08'};
  if(groundReady>.5&&depth>.002){
    vec3 go=(view/max(facing,.14)-m3)*depth,e1=one==0?out3:way,e2=one==1?out3:vec3(0.,1.,0.);
    vec2 u=one==2?q.xy:one==1?q.xz:q.zy,ux=one==2?qx.xy:one==1?qx.xz:qx.zy,uy=one==2?qy.xy:one==1?qy.xz:qy.zy,ud=vec2(dot(go,e1),dot(go,e2));
    float ks=.13+.05*h.w,lod=log2(float(textureSize(groundMap,0).x)*ks*sqrt(length(ux)*length(uy))+1e-5)+.5,t=1.,was=0.;
    for(int i=0;i<7;i++){
      float gap=t-textureLod(groundMap,vec3(R2*(u+ud*(t-.5))*ks+h.zw*9.,layB),lod).a;
      if(gap<0.){t-=.1429*gap/(was-gap+.001);break;}
      was=gap;t-=.1429;
    }
    slip=go*(t-.5);
  }
  // And from there to the first knob of rock (ricca.js, crostaRicca): the grain itself was a hair as long as it was flat.
  float vero=max(facing,dot(view,flat3)),punto=dist*length(dFdx(view)),quer=groundReady>.5?smoothstep(.12,.24,vero)*(1.-smoothstep(.4,.66,vero))*(1.-smoothstep(60.,90.,dist)):0.;
  if(quer>.01){
    vec3 e1=one==0?out3:way,e2=one==1?out3:vec3(0.,1.,0.);vec2 u=one==2?q.xy:one==1?q.xz:q.zy,v=vec2(dot(view,e1),dot(view,e2));
    float lp=log2(max(1.,300.*punto)),l0=floor(lp),lf=smoothstep(.2,.8,lp-l0),cella=.02*exp2(l0),k=0.;
    if(lf<1.)k=(1.-lf)*grana(u,v,vero,cella);if(lf>0.)k+=lf*grana(u,v,vero,2.*cella);
    slip+=(e1*v.x+e2*v.y)*k*quer;
  }
  if(groundReady>.5){
    for(int i=0;i<2;i++){
      float share=i==0?1.-.5*next:.5*next;
      if(i==1&&next<.02)break;
      int a=i==0?one:two;
      vec2 u=a==2?q.xy:a==1?q.xz:q.zy,ux=a==2?qx.xy:a==1?qx.xz:qx.zy,uy=a==2?qy.xy:a==1?qy.xz:qy.zy;
      vec3 e1=a==0?out3:way,e2=a==1?out3:vec3(0.,1.,0.);
      u+=vec2(dot(slip,e1),dot(slip,e2));
      vec2 s1,s2,s3=vec2(0.);
      vec4 c1=scan(u,ux,uy,R,.43+.16*h.z,h.xy*9.,layA,meA,s1);
      vec4 c2=scan(u,ux,uy,R2,.13+.05*h.w,h.zw*9.,layB,meB,s2);
      vec4 c=vec4(c1.rgb*mix(1.,dot(c2.rgb,LUM),.6),mix(c1.a,c2.a,.4));
      if(near>.01){
        // close by the grain itself
        vec4 c3=scan(u,ux,uy,R2,1.7,h.wz*5.,10.,mean0,s3);
        c.rgb*=mix(1.,dot(c3.rgb,LUM),.45*near);c.a=mix(c.a,c3.a,.25*near);s3*=near;
      }
      vec2 s=s1*.95+s2*1.15+s3*.5;
      tone+=c*share;bend+=(e1*s.x+e2*s.y)*share;sum+=share;
    }
    tone/=sum;bend/=sum;
  }else tone=vec4(1.,1.,1.,.5);
  tone.rgb=min(tone.rgb,vec3(3.));
  // --- water, cracks, soil ---
  vec4 slow=texture2D(fields,vec2(coord.y*.071,P.y*.063)+.31),flaw=texture2D(fields,vec2(coord.y*.77+coord.x*.4,P.y*.81));
  // (along the wall and into it: on the side of a buttress the way along the road
  // stands still, and every streak was drawn out to a plank)
  float side=coord.y+.83*coord.x;
  // (and it finds its way: the streaks bend, gather here and leave a stretch dry
  // there, run out below and break over every rough spot; ruled ones were a bar code)
  vec4 run=texture2D(fields,vec2(side*.61+.17*slow.r+.05*flaw.g,P.y*.034)),thin=texture2D(fields,vec2(side*2.9+.35*slow.g+.12*flaw.r,P.y*.13));
  // (what hangs over stays dry: rain runs off its edge)
  float water=sat((skin.w*1.35+(run.g-.5)*1.3+(thin.r-.5)*.9+(slow.b-.5)*1.5+(tone.a-.5)*.7-.44)*1.45)*smoothstep(.05,.3,skin.w)*(1.-smoothstep(.45,.8,n.y))*smoothstep(-.7,-.2,n.y);
  float cavity=tone.a;
  // (one shade for a whole ${BEDS?'bed':'buttress'}, and a little of its own for every block)
  float shades=block*255.+.5,great=floor(shades/16.),small=fract(shades/16.);
  vec3 col=pietra(tone.rgb,P,n,(great+.5)/16.,cavity,water)*(.9+.2*small);
  vec3 sheen=pietraSkin;
  ${BEDS?`if(great<2.5){
    // shale: a stack of thin leaves, crumbling, hollowed out under the beds
    vec2 sq0=vec2(coord.y*.31+.3*h.x,P.y*2.3+.12*slow.r),sq1=vec2(coord.y*1.7,P.y*6.1+.2*slow.g);
    float l0=texture2D(fields,sq0).r,l1=texture2D(fields,sq1).g,m0=texture2D(fields,sq0+vec2(0.,.022)).r,m1=texture2D(fields,sq1+vec2(0.,.05)).g;
    float leaf=.6*l0+.4*l1;
    bend+=vec3(0.,1.,0.)*clamp((leaf-.6*m0-.4*m1)*4.5,-.9,.9)*(1.-smoothstep(25.,60.,dist));
    // (two bands in three are the red mud of the old rivers, the third is grey)
    col=mix(col,${`vec3(${(PIETRA.red??PIETRA.dark).map(f).join()})`}*(.25+4.6*dot(col,LUM)),great<1.5?.85:.1);
    col*=mix(.42,1.2,smoothstep(.3,.68,leaf));cavity=min(cavity,smoothstep(.25,.6,leaf));
  }`:''}
  ${BEDS?'':`// gneiss is banded: a fine drawn-out grain, the same way through all blocks
  float band=texture2D(fields,vec2(coord.y*.21+P.y*.12+coord.x*.1,P.y*1.35-coord.y*.52+coord.x*.4)).b;
  col*=1.+${PIETRA.kind==='anorthosite'?'.16':'.42'}*(band-.5);`}
  ${BEDS?`// (beds part along a plane that weathers back in a soft dark hollow, open for
  // a while and closed again; nothing between them is as black as a painted line)
  float wide=.001+.017*sq(sat(2.3*(.75*slow.b+.25*flaw.g)-.7));`
  :`// (a joint is a narrow shadow with sharp edges, a finger wide at most)
  float wide=.0015+.02*sq(sat(2.2*(.75*slow.b+.25*flaw.g)-.55));`}
  // (finer than a pixel it is only a little darkness, and nothing far away)
  vec3 gx=dFdx(gaze),gy=dFdy(gaze);
  float cx=dFdx(crack),cy=dFdy(crack),px=max(abs(cx)+abs(cy),.6*length(gx)),rift=crack+.02*(tone.a-.45)+.012*(flaw.r-.5);
  float line=(1.-smoothstep(wide-px*.6,wide+px*.7,rift))*sat(1.4*wide/max(px,.0008))*(1.-smoothstep(35.,90.,dist))*${BEDS?'.75':'.95'};
  // (where several corners of the mesh lie in the joint its number is nought over a whole cell, and there stood a black board a foot wide. That is a cleft: the rock
  // goes on in it, in the shade, with earth here and there, and the joint runs along its edges)
  float cleft=(1.-smoothstep(.1,.4,(abs(cx)+abs(cy))/max(length(gx)+length(gy),1e-5)))*(1.-smoothstep(.01,.05,crack));line*=1.-cleft;
  // its edges are broken: the stone rounds down into it, one side of the joint
  // takes the light and the other lies in shade
  // Snow lies in the joints and bridges them wherever the slab beside them holds it: they ran on black through the cover, at the foot and on the shoulders.
  // (asked of the way the stone lies there, not of the side of the joint, which is steep)
  float colma=snowCover>.001?snowCover*(1.-smoothstep(.05,.14,crack))*smoothstep(.2,.5,n.y+.2*(tone.a-.5)+.16*(flaw.b-.5)):0.;
  line*=1.-colma;cleft*=1.-colma;
  if(crack<.09&&dist<40.&&colma<.95){
    vec3 r1=cross(gy,n),r2=cross(n,gx);float det=dot(gx,r1);
    vec3 into=(r1*cx+r2*cy)*sign(det)/max(abs(det),1e-7);
    bend-=into*min(1.,1./max(length(into),.001))*(1.-smoothstep(wide*.5,wide+.028+.03*flaw.b,rift))*(.35+.75*sat(wide*70.))*(1.-smoothstep(20.,40.,dist))*(1.-colma);
  }
  col*=1.-.68*line;ao*=1.-.6*line;
  col=mix(col*(1.-.42*cleft),vec3(.095,.078,.056)*(.35+1.3*tone.a),.45*cleft*smoothstep(.52,.72,flaw.g+.7*(tone.a-.5)));ao*=1.-.28*(1.-smoothstep(0.,.07,crack))*(1.-smoothstep(20.,60.,dist));ao=mix(ao,max(ao,.8),colma);
  ${CUT?`// half pipes of the holes drilled for the blast, on a clean face here and there
  // (each shows between two broken ends, and has gone deeper into the rock or less)
  float pitch=.75+.35*h.w,hole=coord.y/pitch+h.x*3.,hi=floor(hole),h1=hash21(vec2(hi,floor(block*255.)+.5)),h2=hash21(vec2(hi+7.3,floor(block*255.)+3.5));
  float hx=(fract(hole)-.5+.3*(h2-.5))*pitch+.03*(h1-.5)*mark.z,along=(mark.z-2.8*h1+.5)/(1.+2.6*h2*h2)+.22*(slow.g-.5)+.16*(thin.b-.5);
  float bore=step(h.y,.1)*step(.35,h2)*smoothstep(.9,.97,w.z)*smoothstep(.3,.2,abs(m3.y))*(1.-smoothstep(.02,.026,abs(hx)))*smoothstep(0.,.04,along)*(1.-smoothstep(.75,.95,along))*(.3+.7*fract(h1*7.));
  bend+=way*(-hx/.029)*bore;ao*=1.-.3*bore;col*=1.-.12*bore;`:''}
  float up=smoothstep(.42,.8,n.y+.25*(tone.a-.5)),shade=1.-sat(dot(n,sun)+.3);
  // soil, needles and moss wherever something can lie (their patches lie flat:
  // the streaks of a wall drew a comb on every ledge)
  vec4 flat1=texture2D(fields,P.xz*.37+P.y*.11),flat2=texture2D(fields,P.xz*1.9+.4);
  // (only where it cannot slide, less than some thirty degrees by the true
  // triangle, and in drifts with bare stone between them)
  float drift=texture2D(fields,P.xz*.061+P.y*.023).g;
  float level=min(m3.y,flat3.y)+.05*(tone.a-.5),bed=smoothstep(.82,.92,level)*smoothstep(.42,.62,flat1.a*.45+flat2.a*.3+.7*(drift-.5)+.12+.3*(1.-ao));
  float foot=1.-smoothstep(.1,1.1,mark.z+.5*(thin.g-.5)+.5*(slow.b-.5));
  // (earth and leaves have drifted against it: rupe.js, toe)
  bed=max(bed,(1.-smoothstep(.1,.5,mark.z+.5*(flat1.g-.5)))*smoothstep(.79,.88,level));
  bed*=${ALP};
  // (moss wants shade: on a ledge that lies in the sun a trace of it, none on a sunny face)
  float green=sat(smoothstep(.5,.78,.55*up+.42*flat1.r+.3*flat2.b+.07*water+.3*shade*(1.-ao)+.22*foot-.12*sheen.x-.18-.34*sat(dot(n,sun)))*${ALP}*${f(PIETRA.kind==='sandstone'?1:.8)});
  vec3 nr=safeNorm(n+bend*1.25);
  float rough=.86-.2*sheen.x;
  if(groundReady>.5&&green+bed>.01){
    // (laid on the way the face looks: seen from above it ran down a steep one in stripes)
    vec2 mu=one==2?q.xy:one==1?P.xz+slip.xz:q.zy,mx=one==2?qx.xy:one==1?dFdx(P.xz):qx.zy,my=one==2?qy.xy:one==1?dFdy(P.xz):qy.zy;
    vec4 mf=textureGrad(groundMap,vec3(mu*.62,3.),mx*.62,my*.62);
    float ml=dot(mf.rgb,vec3(.3,.59,.11));
    float m=smoothstep(.2,.62,green*(.5+.9*mf.a)+.25*(1.-cavity)*green);
    // (olive, and brown where it has dried: October)
    col=mix(col,mix(vec3(.043,.047,.022),vec3(.11,.115,.054),smoothstep(.06,.34,ml))*mix(vec3(1.12,1.,.86),vec3(.92,1.,.86),smoothstep(.35,.65,flat2.r))*(.55+.9*mf.a),m);
    nr=safeNorm(mix(nr,n,.5*m));rough=mix(rough,.95,m);
    // what lies on a ledge: this year's leaves, old ones, grit with a few of them
    int lies=flat1.b+.3*(flat2.r-.5)>.56?4:flat1.g>.5?7:0;
    vec3 lp=vec3(mu*.5+.3*h.xy,float(lies));
    vec4 lf=textureGrad(groundMap,lp,mx*.5,my*.5);
    vec3 lc=lf.rgb*groundGain[lies];
    lc=mix(vec3(dot(lc,LUM)),lc,.62);
    lc*=mix(vec3(.55,.49,.43),vec3(1.12,1.,.86),smoothstep(.3,.62,.6*flat2.g+.4*flat1.a))*(.6+.8*lf.a);
    // (down in the ditch they are dark and rotten, like what lies there)
    lc*=mix(vec3(.5,.47,.45),vec3(1.),smoothstep(-.05,.6,mark.z+.5*(flat2.r-.5)+.3*(flat1.g-.5)));
    float b=smoothstep(.35,.65,bed*(.6+.8*lf.a))*(1.-snowCover);
    col=mix(col,lc,b);rough=mix(rough,.92,b);water*=1.-b;
    if(b>.02){vec2 s=textureGrad(groundNormal,lp,mx*.5,my*.5).xy*2.-1.;nr=safeNorm(mix(nr,safeNorm(n+(one==1?vec3(s.x,0.,s.y):way*s.x+vec3(0.,s.y,0.))*.9),b));}
  }
  // splashed earth at the foot, and damp that climbs out of the ditch
  col=mix(col,col*vec3(.5,.43,.36),foot*.75);
  // --- light ---
  float cave=mix(.42,1.,smoothstep(.06,.6,cavity));
  ao=(.13+.87*ao*sqrt(ao))*mix(cave,1.,.35*sheen.x);
  // (by the same rule as on the slopes around it: neve.js)
  // (its noise by the way the face looks: seen from above it drew a comb on every wall)
  float snow=snowCover>.001?posa(one==1?P:vec3(coord.y+coord.x*.8,0.,P.y),n,clamp(nr.y-n.y+.5*(tone.a-.5),-.5,.5),skin.y,0.,.62):0.;
  // (and on every small step of a rough face a little of it, whatever the wind did)
  if(snowCover>.001)snow=max(snow,snowCover*.85*smoothstep(.3,.58,nr.y+.3*(tone.a-.5)+.2*(flaw.b-.5))*smoothstep(.25,.75,skin.y)*smoothstep(-.1,.15,n.y));
  snow=max(snow,.94*colma);
  // [pioggia] Rain: the stone drinks, so the whole face is darker by two fifths and deeper in colour, undersides last.
  // Water runs first in the joints and in hand-wide streaks from them; there it is darker still, and smooth.
  float fell=damp*(1.-snow)*mix(.35,1.,smoothstep(-.5,-.05,n.y)),runs=0.;
  if(fell>.02&&dist<90.){
    vec2 at=vec2(coord.y*.41+.16*(slow.b-.5),P.y*.027);
    runs=smoothstep(.47,.6,texture2D(fields,at).g*.62+texture2D(fields,at*vec2(3.3,2.1)+.37).r*.38+.22*(skin.w-.35))*smoothstep(.97,.6,n.y);
    runs=max(runs,(1.-smoothstep(.01,.08,crack))*(.35+.65*sat(skin.w)))*fell;
    nr=safeNorm(mix(nr,n,.55*runs));
  }
  float wet=sat(fell*(.74+.26*skin.y)+water*.85*(1.-snow));
  col=max(vec3(0.),mix(vec3(dot(col,LUM)),col,1.+.35*fell))*mix(1.,${BEDS?'.38':'.29'},wet*(1.-.5*water))*(1.-.38*runs);

  float lit=surfaceLight(P+n*(.02+.04*(1.-sat(dot(n,sun)))),n);
  float diff=sat(dot(nr,sun))*smoothstep(-.18,.06,dot(n,sun))*mix(cave,1.,.5);
  vec3 light=ambientLight(nr,P)*ao*mix(.72+.28*skin.y,1.,.2)+keyLight*(diff+.03*ao)*lit;
  // (grain finer than a pixel scatters the light: without that every damp block sparkled)
  vec3 g1=dFdx(nr),g2=dFdy(nr);
  float r=min(1.,sqrt(sq(mix(rough,mix(.3,.14,runs),wet*.8))+min(.45,dot(g1,g1)+dot(g2,g2))));
  vec3 half3=safeNorm(sun+view);
  float gloss=min(mix(.35,1.2,runs),pow(sat(dot(nr,half3)),mix(90.,6.,r))*mix(.5,.03,r)*(1.+1.5*runs)*mix(1.,mix(.12,1.,runs),fell));
  // (a film on rough grain throws the sun every way: only where water runs is there a mirror. With the full lobe a low
  // sun that the wall sends to the eye gave back more than the wetness took away, and the rock looked dry; and under a
  // grey sky the streaks shone brighter than the stone, like whitewash: running water is darker than what it runs over)
  // (what the film mirrors: ricca.js, velo())
  vec3 amb=ambientLight(nr,P)*ao,nf=safeNorm(mix(nr,n,.5*wet));
  col=col*light+keyLight*gloss*lit*diff+mix(amb*.012*(.25+pow(1.-sat(dot(nf,view)),5.)),velo(view,nf,r,amb),wet);
  // (a tread is no table: the snow on it lies in swells, and thins out grey toward its rim)
  if(snow>.004){vec2 onda=((flat1.rb-.5)*.75+(flat2.rb-.5)*.42)*smoothstep(.55,.85,n.y);col=mix(col,neveLuce(P,safeNorm(mix(nr,n,.6)+vec3(onda.x,0.,onda.y)),lit,mix(ao,1.,.3)*mix(.5,1.,skin.y)*(1.+.5*(flat1.g-.5)*smoothstep(.55,.85,n.y))),snow);}
  gl_FragColor=vec4(aerial(col,P),1.);
}`

// The light game: one scan by the side a face looks to, two looks at the noise,
// the same stone, cracks, streaks and moss in plain colours.
const v3=a=>`vec3(${a.map(f).join()})`
export const crostaLieve=/*glsl*/`
uniform highp sampler2DArray groundMap;
uniform float groundReady,damp,odometer;
uniform vec2 terrainReach,canopySample;
uniform float trapasso;
varying vec3 P,mark;
varying vec4 N,skin;
varying vec2 coord;
flat varying float block;
flat varying vec3 mean0,mean1;
${poseGLSL}
void main(){
  float delta=coord.y-odometer,reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68&&smoothstep(.878,.992,reach)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso))discard;
  vec3 n=safeNorm(N.xyz),out3=vec3(N.w,0.,mark.x),way=vec3(mark.x,0.,-N.w);
  float shades=block*255.+.5,great=floor(shades/16.);
  vec3 h=fract(great*vec3(.37,.71,.53)+vec3(.11,.37,.71));
  vec4 a=texture2D(fields,vec2(coord.y*.041,P.y*.063)+h.xy);
  float old=smoothstep(${f(PIETRA.recent-.14)},${f(PIETRA.recent+.16)},.6*h.x+.44*a.r);
  vec3 c=mix(${v3(PIETRA.fresh)},${v3(PIETRA.worn)},old);
  ${PIETRA.red?`c=mix(c,${v3(PIETRA.red)},step(.76,h.z));`:''}
  c=mix(c,${v3(PIETRA.dark)},sat(smoothstep(.46,.74,a.g+.3*(h.y-.5))*(.3+.55*old)))*(.8+.4*fract(shades/16.));
  float ao=skin.x,up=smoothstep(.45,.8,n.y),snow=snowCover>.001?posa(P,n,0.,skin.y,0.,.75):0.;
  if(passId<.5){
    vec3 w=abs(vec3(dot(n,way),n.y,dot(n,out3)));
    vec2 q=w.z>=w.x&&w.z>=w.y?coord.yy:w.y>=w.x?coord.yx:coord.xy;
    if(w.y<max(w.x,w.z))q.y=P.y;
    bool two=h.y>.62;
    vec4 s=vec4(1.,1.,1.,.5);
    if(groundReady>.5){
      // (a picture of two metres, over and over, lay on a far wall like the scales of a fish: from thirty metres on it is seven metres wide, and every block has a piece and a turn of its own)
      vec2 qx=dFdx(q),qy=dFdy(q);float far=smoothstep(16.,32.,length(P-cameraPosition));vec4 v=vec4(0.);
      if(far<1.)s=textureGrad(groundMap,vec3(q*.5+h.xz*9.,two?11.:10.),qx*.5,qy*.5);
      if(far>0.){
        vec4 r=fract(block*vec4(17.31,41.7,5.93,71.9)+vec4(.11,.37,.71,.53));float turn=${BEDS?'step(.5,r.x)*3.14159':'r.x*6.28318'};mat2 R=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(.13+.05*r.w);
        v=textureGrad(groundMap,vec3(R*q+r.zw*9.,two?11.:10.),R*qx,R*qy);
      }
      s=mix(s,v,far)*vec4(two?mean1:mean0,1.);
    }
    float g=dot(s.rgb,vec3(.3,.59,.11));
    c*=mix(vec3(g),s.rgb,${f(PIETRA.keep)})*mix(.6,1.,smoothstep(.1,.6,s.a));
    vec4 b=texture2D(fields,vec2(coord.y*.83,P.y*.021));
    c=mix(c,${v3(PIETRA.rust)}*(.4+.7*g),${f(PIETRA.rusty*.7)}*smoothstep(.55,.8,b.b*.6+a.a*.5));
    c=mix(c,${v3(PIETRA.stain)}*(.5+g),.8*sat((skin.w*1.5+(b.g-.5)*2.-.34)*1.7)*(1.-up)*smoothstep(.05,.3,skin.w));
    float px=max(fwidth(skin.z)*1.2,.0012*length(P-cameraPosition));
    c*=1.-.65*(1.-smoothstep(.012,.02+px,skin.z*1.2))*min(1.,.02/px);
    c=mix(c,mix(vec3(.068,.07,.034),vec3(.12,.088,.056),step(.5,b.a))*(.5+.7*s.a),${ALP}*smoothstep(.74,.88,n.y)*smoothstep(.35,.6,a.a+.3*(1.-ao)));
    ao*=mix(.5,1.,smoothstep(.06,.5,s.a));
  }
  c=mix(c*mix(1.,.6,damp),vec3(.75,.8,.88),snow);
  // (and what a sunlit wall throws back into its own recesses, as in crostaRicca)
  float lit=sat(dot(n,sun))*surfaceLight(P,n),volta=passId<.5?sat(1.3*dot(coord.x>0.?-out3:out3,sun)+.15)*(1.-rainCloud)*(1.-.8*lit):0.;vec3 light=ambientLight(n,P)*ao*sqrt(ao)+keyLight*lit;
  if(volta>.06)light+=keyLight*${v3(PIETRA.worn)}*volta*staticShadow(P+(coord.x>0.?-out3:out3)*1.7+vec3(0.,.4,0.))*(.34+.5*(1.-skin.x));
  c*=light;
  gl_FragColor=vec4(aerial(c,P),1.);
}`
export function crostaMaterial(u){
  if(!real)return null
  groundUniforms(u);u.passi??={value:new T.Vector2()}
  const m=new T.ShaderMaterial({vertexShader:crostaVertex,fragmentShader:common+(rich?crostaRicca:lite?crostaLieve:crostaFragment),uniforms:u,side:T.DoubleSide})
  m.name='Rock';m.userData.mesh=packet=>crostaMesh(packet,m,u)
  return m
}
// Up to so many metres from a chunk its whole mesh is drawn, up to so many more
// every second row and column, then every fourth: by how far the preset shows
// the road (terrainReach: 774 m on Low, 1490 m on Cinematic). Over the last metres before a change the corners slide onto the coarser mesh (rupe.js, verso),
// a whole wall at a time: it used to jump, in one picture, by up to a third of white.
// (the form is made in a function of its own: a wall draws with a little function that lives as long as the wall, and what the maker's helpers have hold of would live as long.
// So every wall kept all of its lists in the page, 20 MB on the cliffs of NY-218, though they had long been on the card)
function forma(packet){
  const g=new T.BufferGeometry(),n=new T.BufferAttribute(packet.normal,4,true)
  g.setAttribute('position',new T.BufferAttribute(packet.position,3));g.setAttribute('normal',n);g.setAttribute('norma',n)
  g.setAttribute('uv',new T.BufferAttribute(packet.uv,2));g.setAttribute('pelle',new T.BufferAttribute(packet.pelle,4,true));g.setAttribute('segno',new T.BufferAttribute(packet.segno,4,true))
  const N=packet.position.length/3,more=(k,K,n)=>g.setAttribute(k,new T.BufferAttribute(packet[k]??new K(n*N),n,true)) // (what only stands in for a wall, generale.js, has none: same layout all the same)
  more('passo',Int16Array,4);more('norma2',Int8Array,4);more('pelle2',Uint8Array,4);more('segno2',Uint8Array,4);more('uv2',Int16Array,2)
  g.setIndex(new T.BufferAttribute(gira(packet.index),1)) // (the corner that names the block comes first)
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(packet.center),packet.radius)
  return g
}
export function crostaMesh(packet,material,u){
  const eye=u.eyePos,span=u.terrainReach,g=forma(packet),m=new T.Mesh(g,material),{lod}=packet,c=g.boundingSphere
  m.name='rock';m.renderOrder=7;m.userData.own=true;m.userData.lod=lod // (which part of the index is which level: rullo.js)
  const level=k=>{if(g.drawRange.start!==lod[2*k]||g.drawRange.count!==lod[2*k+1])g.setDrawRange(lod[2*k],lod[2*k+1])}
  let near=0
  m.onBeforeRender=(r,s,camera,_,mat)=>{
    // (shadows by the mesh that is on the screen, the wide one by the coarsest)
    if(camera.isOrthographicCamera)return level(camera.right-camera.left>300?2:near)
    const e=eye.value,d=Math.hypot(e.x-c.center.x,e.y-c.center.y,e.z-c.center.z)-c.radius,k=Math.min(1,Math.max(0,(span.value.x-774)/716))
    const a=lavish?112+60*k:lite?23+60*k:28+105*k,b=lavish?285+120*k:lite?115+120*k:115+230*k,ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),x=d<a?ease((d-a)/Math.max(12,.28*a)+1):0,y=d>=a&&d<b?ease((d-b)/(.25*b)+1):0,p=u.passi.value
    // (the driver's mirrors, and all of the light game's: the wall farther behind instead of one full of corners that nobody can see in there, specchietto.js)
    near=d<a?u.passId?.value>(lite?.5:1.2)&&u.passId.value<2?1:0:d<b?1:2;level(near)
    // (most walls are far from any change, then nothing is sent. Asked is the material this wall is drawn with: one that stands whole wears another, pieno.js,
    // with the same values but a program of its own, and that one never heard of it: the fine mesh came in one picture, 55 m before the car)
    const sent=mat.userData.passi??=[0,0];p.set(x,y);if(sent[0]!==x||sent[1]!==y){sent[0]=x;sent[1]=y;mat.uniformsNeedUpdate=true}
  }
  const drops=packet.stille&&stille(packet.stille);if(drops)m.add(drops)
  return m
}

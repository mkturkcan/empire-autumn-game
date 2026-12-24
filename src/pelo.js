// Pelo • what every open water of the real roads has in common: how the
// wind lies on it, what it mirrors and how the sun breaks on it (acqua.js
// draws the lakes with it, torrente.js the rivers).
//
// The water of the Hudson River School is no style but optics: a lake in the
// lee is a mirror with a slope of half a degree, so the far shore stands in it
// upside down, sharp from side to side and drawn out from top to bottom. A
// breath of wind above a metre and a half a second raises ripples, and from
// there the mirror shows the sky over the hill instead: the bright and dark
// bands. A pixel therefore looks at a handful of its facets, each with its own
// reflectance, its own share of the view and its own place in the last frame.
import {real} from './route.js'
import {ondeGLSL,TELE} from './onde.js'
import {ventoGLSL} from './vento.js'

const n=v=>v.toFixed(7)
// How the calm streets lie (strade.js): along the stream of the Hudson, on the
// lakes along the wind; the smaller the water, the finer. A tile runs down the
// wind a whole number of times while the clock turns over.
const via={ny218:{axis:'vec2(.29,.957)',size:1},ny9n:{size:.8}}[real?.id]||{size:.42}
const strada=(q,x,y,ox,oy,wind=0)=>{const m=`vec2(${n(1/(x*via.size))},${n(1/(y*via.size))})`;return `textureGrad(ondeTele,vec3(${q}*${m}+vec2(${ox}${wind?`-${Math.round(wind*2048/(x*via.size))}.*e`:''},${oy}),3.),${q}x*${m},${q}y*${m})`}
export const peloGLSL=ondeGLSL+ventoGLSL+/*glsl*/`
uniform sampler2D acquaHist,acquaOnda,acquaBed,acquaRing,acquaStones,acquaRiva;
uniform mat4 acquaVP;
uniform vec4 acquaLens;   // the last frame: near, far, valid
uniform vec4 acquaRect;   // bed survey: centre xz, 1 / extent
uniform vec4 windGust;    // pioggia: xz direction, speed m/s, gust 0..1
uniform vec4 acquaMare;   // this water at this hour: mean square slope in the lull, where a breeze begins (acquaBreeze), what it raises, long waves
uniform vec2 acquaFine;   // facets a pixel looks at, steps of a mirrored ray
uniform vec3 acquaVia;     // the sun on the water: exposure, shoulder of the path far out, of the single suns close by
uniform vec2 acquaCorre;  // how far the current has carried the surface
uniform vec3 acquaSigma;  // extinction of the water column, 1 / m
uniform float rain,damp,acquaMist;
uniform vec4 acquaNavi[3]; // vessels under way: x, z, heading, speed m/s
float acquaGrain(){
  return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fract(clock*7.31)+shadeSpin);
}
// The still tile, for patterns that ride a brook (torrente.js).
void acquaWave(vec2 q,float L,vec2 drift,float amp,inout vec2 s,inout float var){
  vec4 a=texture2D(acquaOnda,q/L-drift*(clock/2048.));
  s+=a.xy*amp;
  var+=amp*amp*.5*max(0.,a.z+a.w-dot(a.xy,a.xy));
}
// Wind on the spot as a share of the mean wind. Gusts come down on the water in
// patches of fifty to three hundred metres, steep where the front runs into the
// calm, frayed where they die away behind; between them it lies like glass, and
// smooth streets run through all of it (strade.js). foot: the pixel's footprint
// on the water (log2 m).
float acquaBreeze(vec2 p,float foot){
  vec2 w=windGust.xy,q=vec2(dot(p,w),dot(p,vec2(-w.y,w.x)));
  float e=clock/2048.;
#ifdef LEGGERO
  vec4 a=texture2D(fields,q*vec2(1./360.,1./900.)-vec2(24.,0.)*e+.11);
  return mix(.05,1.4,smoothstep(acquaMare.y-.02,acquaMare.y+.16,.6*a.g+.4*a.r+.03*windGust.w+.07*rainCloud));
#else
  vec2 qx=dFdx(q),qy=dFdy(q),k=${via.axis||'w'},c=p-acquaCorre,s=vec2(dot(c,k),dot(c,vec2(-k.y,k.x))),sx=dFdx(s),sy=dFdy(s);
  float big=${strada('q',2650,1130,.37,.61,3.6)}.g,paw=${strada('q',1500,900,.2,.7,4.3)}.b,fray=${strada('q',310,150,.1,.3,3.)}.a;
  float lane=max(${strada('s',1500,430,'0.','0.')}.r,.85*${strada('s',2650,1130,.37,.61)}.r);
  // The gust that bends the trees on the shore has crossed the lake before (vento.js). Far
  // out a pixel holds several of them: their mean.
  float gust=mix(ventoGust(ventoSheet(ventoTL(p),0.,0.,16.).z)-.3,0.,smoothstep(3.,5.5,foot));
  float x=.5*big+.5*paw+(fray-.5)*.3+.5*gust+.12*rainCloud,blow=smoothstep(acquaMare.y-.15,acquaMare.y+.13,x);
  return mix(.05,.5+1.1*paw*smoothstep(.2,.7,big+.3*paw),blow)*(1.-.93*lane*(1.-.5*blow*paw));
#endif
}
#ifndef LEGGERO
// One tile and its turned, larger twin: no eye finds the seam or the repeat.
void ondata(float layer,vec2 q,vec2 dx,vec2 dy,float L,float m,mat2 M,inout vec2 s,inout float var){
  // (Too far to see a wave: only its roughness is left.)
  if(min(dot(dx,dx),dot(dy,dy))>.06*L*L){var+=.5*m;return;}
  float a=sqrt(.5*m),i=1./L,j=.786*i;
  vec4 x=textureGrad(ondeTele,vec3(q*i,layer),dx*i,dy*i),y=textureGrad(ondeTele,vec3(M*q*j+.37,layer),M*dx*j,M*dy*j);
  s+=a*(x.xy+y.xy*M);
  var+=.25*m*(max(0.,x.z+x.w-dot(x.xy,x.xy))+max(0.,y.z+y.w-dot(y.xy,y.xy)));
}
// xy slope of the water, z variance per axis of the waves the pixel cannot
// resolve. reach: how long the waves may grow here.
#endif
vec3 acquaWaves(vec2 p,float breeze,float reach){
#ifdef LEGGERO
  // (the light game: two looks at the still tile, no waves that run by themselves)
  vec2 o=windGust.xy,k=vec2(dot(p,o),dot(p,vec2(-o.y,o.x))),e=vec2(0.);
  float V=windGust.z*breeze,h=smoothstep(.6,2.3,V)*acquaMare.z,m=1.2e-6;
  // (farther off from a coarser picture of them: what a ripple does there goes into the roughness. Each of its own they were a grain over the whole mirror.)
  float b=1.7*smoothstep(12.,60.,length(cameraPosition.xz-p)),t=clock/2048.;
  vec2 A=sqrt(vec2(reach*(.8*acquaMare.x+.0007*V*acquaMare.z)+.1*acquaMare.x,.5*acquaMare.x+(.0014+.0025*V)*h));
  vec4 x=texture2D(acquaOnda,k/23.-vec2(110.,6.)*t,b),y=texture2D(acquaOnda,k*mat2(.94,.342,-.342,.94)/3.7-vec2(390.,-20.)*t,b);
  e=x.xy*A.x+y.xy*A.y;
  m+=.5*(A.x*A.x*max(0.,x.z+x.w-dot(x.xy,x.xy))+A.y*A.y*max(0.,y.z+y.w-dot(y.xy,y.xy)));
  return vec3(o*e.x+vec2(-o.y,o.x)*e.y,m);
#else
  p-=acquaCorre;
  vec2 w=windGust.xy,q=vec2(dot(p,w),dot(p,vec2(-w.y,w.x))),dx=dFdx(q)*1.25,dy=dFdy(q)*1.25,s=vec2(0.);
  float U=windGust.z*breeze,hiss=smoothstep(.6,2.3,U)*acquaMare.z,lull=acquaMare.x,var=1.2e-6;
  ondata(0.,q,dx,dy,${n(TELE[0])},reach*(.8*lull+.0007*U*acquaMare.z),mat2(.9397,.342,-.342,.9397),s,var);
  ondata(1.,q,dx,dy,${n(TELE[1])},.45*lull+(.0006+.0010*U)*hiss,mat2(.9063,-.4226,.4226,.9063),s,var);
  ondata(2.,q,dx,dy,${n(TELE[2])},.12*lull+(.0009+.0015*U)*hiss,mat2(.8829,.4695,-.4695,.8829),s,var);
#ifdef PLANE
  // A long low swell on the wide waters, the last of the wind and the ships.
  vec4 z=textureGrad(ondeTele,vec3(mat2(.8,.6,-.6,.8)*q/137.+.21,0.),dx/137.,dy/137.);
  s+=.0125*reach*z.xy*mat2(.8,.6,-.6,.8);
#endif
  return vec3(w*s.x+vec2(-w.y,w.x)*s.y,var);
#endif
}
float acquaDist(float a){
  float q=a*a*.3156167;
  return acquaLens.y/(q*(acquaLens.y-acquaLens.x)/acquaLens.x+1.);
}
// Sky and surveyed horizon in direction d, for rays that leave the frame.
vec3 acquaSky(vec3 d){
  vec3 c=skyRadiance(d),haze=fogTint(d);
  float o=max(cloudShape.w,rainCloud);
  c=mix(c,haze,exp(-d.y*26.)*.5);
  c=mix(c,haze*.96,o*.85);
  if(passId<.5&&d.y>.01){vec4 k=nubiAt(d);c=c*k.a+k.rgb;}
  vec4 ring=texture2D(acquaRing,vec2(atan(d.x,-d.z)*itau+.5,.5));
  float e=d.y*inversesqrt(max(1.e-5,1.-d.y*d.y));
  float hill=1.-smoothstep(ring.x-.012,ring.x+.012,e);
  if(hill>.001){
    vec2 q=vec2(atan(d.x,-d.z)*9.,e*14.);
    vec3 wood=mix(vec3(.27,.13,.05),vec3(.3,.21,.07),textureLod(fields,q,4.).g);
    wood=mix(wood,vec3(.06,.075,.045),smoothstep(.5,.62,textureLod(fields,q*.43+.3,4.).b));
    if(snowCover>.01)wood=mix(wood,vec3(.42,.42,.45),.75*snowCover);
    wood*=bounce*.8+keyLight*(.16+.3*sat(.5-.5*dot(normalize(d.xz),normalize(sun.xz))));
    c=mix(c,mix(wood,haze,1.-exp(-ring.y*.00045*(1.+7.*rainCloud))),hill);
  }
  return min(c,vec3(9.));
}
#ifndef LEGGERO
// How far a ray from P (A in the clip space of the last frame) runs along
// itself (B per metre) until something stands in its way; 7000: the sky. On
// screen it is a straight line from the pixel to its vanishing point, and at
// the fraction t of that line its depth is A.w/(1-t). Short steps first: what
// stands in the water touches its own image, the far shore is large.
float acquaMarch(vec4 A,vec4 B,float near,float grain){
  if(B.w<.04)return 7000.;
  vec2 a=A.xy/A.w*.5+.5,d=B.xy/B.w*.5+.5-a;
  d+=vec2(1.e-6)*(step(0.,d)*2.-1.);
  vec2 lim=(mix(vec2(.002),vec2(.998),step(0.,d))-a)/d;
  float end=clamp(min(lim.x,lim.y),0.,1.),t0=0.,t1=end;
  bool hit=false;
  for(float i=0.;i<24.;i++){
    if(i>=acquaFine.y)break;
    float k=min(1.,(i+.3+.7*grain)/(acquaFine.y-.7)),t=end*k*(.35+.65*k),D=acquaDist(textureLod(acquaHist,a+d*t,0.).a);
    if(D>near&&D<acquaLens.y*.97&&A.w>D*(1.-t)*1.004){t1=t;hit=true;break;}
    t0=t;
  }
  if(!hit)return 7000.;
  for(int i=0;i<4;i++){
    float t=.5*(t0+t1),D=acquaDist(textureLod(acquaHist,a+d*t,0.).a);
    if(D>near&&A.w>D*(1.-t)*1.004)t1=t;else t0=t;
  }
  return min(A.w*t1/max(B.w*(1.-t1),1.e-4),7000.);
}
// The light the facets of this pixel throw at the eye (rgb, their reflectance
// in it already) and their mean reflectance (a). slope: what is resolved of
// the waves; var: per axis, the rest.
// Facets that lean toward the eye look higher, so all of them together see one
// upright strip of the view, drawn out from top to bottom. On screen that strip
// is a line from the pixel up to the sky. What stands along it hides, seen from
// the water, everything below its own elevation: each step that rises above the
// horizon so far fills just the facets between the two, by the normal law of
// the slopes. First a coarse walk that finds where the strip lies, then a fine
// one through it.
float acquaPhi(float z){z=clamp(z,-6.,6.);return 1./(1.+exp(-z*(1.5976+.07056*z*z)));}
vec4 acquaSpecchio(vec3 P,vec3 v,vec2 slope,float var,float grain){
  float l=inversesqrt(max(1.e-6,dot(v.xz,v.xz))),g=v.y*l,tv=atan(g),cs=inversesqrt(1.+g*g),sig=sqrt(var);
  vec2 w=v.xz*l,c=vec2(-w.y,w.x);
  // Tilt of the surface toward the eye and across.
  float ta=max(-dot(slope,w),-.9*g),tc=-dot(slope,c),lean=ta+.8*var/(sig+max(.004,g+ta));
  vec3 n0=normalize(vec3(w.x*lean+c.x*tc,1.,w.y*lean+c.y*tc)),R=reflect(-v,n0);
  R.y=abs(R.y)+.0004;R=normalize(R);
  vec4 A=acquaVP*vec4(P,1.);
  if(passId>.5||acquaLens.z<.5||A.w<.3){
    float f=.02+.98*pow(1.-clamp(dot(v,n0),.004,1.),5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5));
    return vec4(acquaSky(R)*f,f);
  }
  vec2 o=R.xz*inversesqrt(max(1.e-6,dot(R.xz,R.xz)));
  vec4 W=acquaVP*vec4(o.x,0.,o.y,0.),U=acquaVP[1];
  float reach=min(1.3,tv+2.*atan(ta+2.6*sig)),B0=max(W.w,.02);
  float et=min(tan(reach),U.w<0.?-.8*B0/U.w:40.),eLo=tan(max(.0004,tv+2.*atan(max(ta-2.3*sig,-.98*g)))),eHi=tan(min(1.28,tv+2.*atan(ta+2.3*sig)));
  vec4 B=W+U*et;
  vec2 p0=A.xy/A.w,d=B.xy/max(B.w,.02)-p0;
  d+=vec2(1.e-5)*(step(0.,d)*2.-1.);
  vec2 lim=((step(0.,d)*2.-1.)*vec2(1.2,.997)-p0)/d;
  float end=clamp(min(lim.x,lim.y),0.,1.),near=A.w*1.006,det=W.w*U.y-U.w*W.y;
  det=abs(det)<1.e-4?1.e-4:det;
  // (metres out from P and up from the water, of what a step finds at depth D)
  vec4 S=vec4(U.y,-U.w,-W.y,W.w)/det;
  float t0=0.,t1=end,N1=acquaFine.x,N2=acquaFine.y;
  bool over=false;
  if(end>0.)for(float i=0.;i<16.;i++){
    if(i>=N1)break;
    float k=(i+.25+.75*grain)/N1,t=end*k*(.45+.55*k);
    vec2 m=p0+d*t;
    float D=acquaDist(textureLod(acquaHist,clamp(m*.5+.5,.002,.998),0.).a);
    if(D<near)continue;
    vec2 q=vec2(D-A.w,m.y*D-A.y),h=vec2(dot(S.xy,q),dot(S.zw,q));
    if(h.x<=0.)continue;
    float e=h.y/h.x;
    if(e>eHi){t1=t;break;}
    if(!over){if(e<eLo)t0=t;else over=true;}
  }
  vec3 sum=vec3(0.),last=vec3(0.);
  float seen=0.,F=0.,ap=-g,fp=acquaPhi((-g-ta)/sig),got=0.;
  if(end>0.)for(float i=0.;i<24.;i++){
    if(i>=N2)break;
    float t=mix(t0,t1,(i+.1+.9*grain)/N2);
    vec2 m=p0+d*t;
    vec4 H=textureLod(acquaHist,clamp(m*.5+.5,.002,.998),0.);
    float D=acquaDist(H.a);
    if(D<near)continue;
    vec2 q=vec2(D-A.w,m.y*D-A.y),h=vec2(dot(S.xy,q),dot(S.zw,q));
    if(h.x<=0.)continue;
    float ai=tan(.5*(atan(h.y/h.x)-tv));
    // (the disc of the sun has its own path on the water, acquaSole)
    vec3 col=H.rgb*min(1.,2.6/max(.01,max(H.r,max(H.g,H.b))));
    if(got<.5)last=col;
    if(ai>ap){
      float fi=acquaPhi((ai-ta)/sig),am=clamp(.5*(ai+ap),ta-1.4*sig,ta+1.4*sig),z=max(0.,g+am),x=1.-min(1.,z*cs),y=x*x,p=z*(fi-fp),r=p*(.02+.98*y*y*x);
      sum+=r*.5*(col+last);F+=r;seen+=p;
      ap=ai;fp=fi;
    }
    last=col;got=1.;
  }
  // Above the frame, or with all of the strip hidden by what stands before it:
  // the sky, and the hills as surveyed.
  float rest=1.-fp;
  if(rest>.002){
    float am=max(ap,ta+sig*(1.1*rest+1.9*(1.-rest))),z=max(1.e-4,g+max(ta-.3*sig,min(am,ta+2.2*sig))),x=1.-min(1.,z*cs),y=x*x,p=z*rest,r=p*(.02+.98*y*y*x);
    vec3 col=last;
    if(got<.5||end<.999&&t1>=end){
      float th=min(1.45,tv+2.*atan(got<.5?lean:am));
      col=acquaSky(vec3(o.x*cos(th),sin(max(.0004,th)),o.y*cos(th)));
    }
    sum+=r*col;F+=r;seen+=p;
  }
  return vec4(sum,F)/max(seen,1.e-6);
}
#else
// A look at the last frame where the ray meets the far shore as it was surveyed (round acquaGiro, some metres off the eye). Taken as surveyed from the
// eye itself the shore stood too near or too far: a straight seam lay across the lake, and the mirror slid and jumped as the car went by.
uniform vec3 acquaGiro;
vec4 acquaSpecchio(vec3 P,vec3 v,vec2 slope,float var,float grain){
  float l=inversesqrt(max(1.e-6,dot(v.xz,v.xz))),g=v.y*l,sig=sqrt(var);
  vec2 w=v.xz*l,c=vec2(-w.y,w.x);
  float ta=max(-dot(slope,w),-.9*g),tc=-dot(slope,c),lean=ta+.8*var/(sig+max(.004,g+ta));
  vec3 n0=normalize(vec3(w.x*lean+c.x*tc,1.,w.y*lean+c.y*tc)),R=reflect(-v,n0);
  R.y=abs(R.y)+.0004;
  float f=.02+.98*pow(1.-clamp(dot(v,n0),.004,1.),5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5));
  float flat_=inversesqrt(max(1.e-6,dot(R.xz,R.xz))),s=0.,X_=0.,near=0.,far_=0.,F=0.,was=0.;
  vec2 o=R.xz*flat_,X=P.xz-acquaGiro.xz,q=o;
  X_=length(X);
  // Between two of the 128 bearings the shore may jump from a headland to the far side of the lake. Halfway lies nothing: taken as a mean, two pale bows
  // stood in the calm water.
  vec4 ring,next;
  for(int i=0;i<2;i++){
    float u=(atan(q.x+1.e-5,-q.y)*itau+.5)*128.-.5,j=floor(u);was=s-length(X+o*s);
    F=u-j;
    ring=texelFetch(acquaRing,ivec2(int(j)&127,0),0);next=texelFetch(acquaRing,ivec2((int(j)+1)&127,0),0);
    near=max(6.,was+(ring.z>0.&&ring.z*1.15+6.>X_?ring.z:ring.y));far_=max(6.,was+(next.z>0.&&next.z*1.15+6.>X_?next.z:next.y));
    if(max(near,far_)<1.8*min(near,far_))near=far_=mix(near,far_,F);
    s=F<.5?near:far_;
    q=X+o*s;
  }
  // The survey only says where to look first: a little way up the nearer shore of the two bearings. What the last frame shows in that place stands nearer or farther
  // off, a beach before it or the hills behind a headland: then the ray goes there and looks again. And where it shows the water itself, that shore lies behind this
  // water, or ends beside it: on to the far bank. (With one look the far bank ended in the river with a straight upright edge, and the water behind a spit mirrored
  // itself, a grey block a bearing wide, ny218 4500. A few metres in the survey turned the image of a beach into forest from one frame to the next, ny73 4526.)
  vec4 A=acquaVP*vec4(P,1.);
  float here=0.,own=A.w,a=(min(near,far_)+.04*X_+4.)*flat_,b=max(max(near,far_),was+max(ring.w,next.w));
  b=(b+.04*(X_+b)+4.)*flat_;
  ring=mix(ring,next,F);
  vec3 sum=vec3(0.);
#ifdef RICCO
  // (four looks up and down, as the facets of a pixel stand: the shore hangs in the water in long strokes)
  for(float i=0.;i<4.;i++){
    float u=(i+grain)*.5-1.;
    vec3 r=vec3(R.x,abs(R.y+u*(1.5+u*u)*sig)+.0004,R.z);
#else
  {
    vec3 r=R;
#endif
    vec4 B=acquaVP*vec4(r,0.),C,H,S=vec4(0.);
    vec2 m,z;
    float D,t=a,k=0.,K=0.;bool wet=false;
    for(int j=0;j<4;j++){
      C=A+B*t;m=C.xy/max(C.w,.01)*.5+.5;z=clamp(m,.002,.998);
      H=textureLod(acquaHist,z,0.);D=acquaDist(H.a);
      wet=mix(cameraPosition.y,P.y+r.y*t,D/C.w)-P.y<(D>1.01*C.w?1.5:.35);
      // (past the edge of the frame the shore goes on much as it ends there; the sky is known better)
      float e=step(.3,C.w)*(1.-smoothstep(0.,D>acquaLens.y*.97?.06:.3,max(abs(m.x-z.x),abs(m.y-z.y))));
      k=wet?0.:step(own,D)*e;
      if(!wet&&D>.8*own){S=vec4(min(H.rgb,vec3(9.)),D);K=e;}
      if(j>2||B.w<.02||D<own||!wet&&abs(D-C.w)<.03*C.w)break;
      float q=min((D-own)/B.w,2e4);
      t=wet?t<.99*b?b:max(q,1.3*t):q;
    }
    // Where the ray meets the bank a hand above the water, or goes under the crown of a tree that stands at the water, the looks end at the water; and what lies behind
    // that tree no picture shows. What the last look saw of that same shore will do. (The haze stood there: a pale line along every shore, a pale block under each fir, ny73 5500.)
    if(k<=0.&&abs(D-S.w)>.35*D)K=0.;
    sum+=S.rgb*K;here+=K;
  }
  sum/=max(here,.001);
#ifdef RICCO
  here*=.25;
#endif
  here*=acquaLens.z*step(passId,.5);
  // Outside of it: the wood of the hill, with as much air before it as there is, over it the sky.
  vec3 haze=fogTint(R),far=haze;
  if(here<.99){
    float e=R.y*flat_;
    if(e>ring.x-.02)far=mix(skyRadiance(R),haze,exp(-R.y*12.));
    // (the wood on that slope upside down: dark firs, the coloured crowns between them, darkest at the foot. In one tone the lake behind the car was a brown field)
    vec2 qs=vec2(atan(R.x,-R.z),e*.35);vec4 ks=textureLod(fields,qs*vec2(7.,5.),2.),kt=textureLod(fields,qs*vec2(31.,9.)+.37,1.);
    vec3 selva=mix(vec3(.052,.066,.036),mix(vec3(.3,.15,.045),vec3(.27,.2,.07),kt.b),smoothstep(.47,.6,.6*ks.g+.4*kt.g))*(.45+1.1*kt.r)*mix(.6,1.1,sat(e/max(ring.x,.05)));
    far=mix(far,mix(mix(selva,vec3(.42,.42,.45),.75*snowCover)*(bounce*.8+keyLight*.3),haze,(1.-exp(-ring.y*.00045*(1.+7.*rainCloud)))*(passId>.5?.3:1.)),1.-smoothstep(ring.x-.02,ring.x+.02,e)); // (in a mirror of the car it is the wood close by: with the air of the far hills the lake lay there like grey card)
  }
  return vec4(mix(far,sum,here)*f,f);
}
#endif
// The plain mirror along R, for running water. spread: half angle (rad) of the
// facets' scatter in elevation.
vec3 acquaMirror(vec3 P,vec3 R,float spread,float grain){
#ifdef LEGGERO
  vec4 C=acquaVP*vec4(P+R*26.,1.);
  vec2 m=C.xy/max(C.w,.01)*.5+.5,z=clamp(m,.002,.998);
  vec4 H=textureLod(acquaHist,z,0.);
  float here=acquaLens.z*step(.3,C.w)*step(passId,.5)*step((acquaVP*vec4(P,1.)).w,acquaDist(H.a))*(1.-smoothstep(0.,.1,max(abs(m.x-z.x),abs(m.y-z.y))));
  // (In the mirrors of the car there is no last picture to look into. Flat over the water that was the haze alone: the lake behind lay there like a sheet of grey card.)
  return mix(mix(fogTint(R),skyRadiance(R),passId>.5?.9:sat(R.y*2.)),min(H.rgb,vec3(9.)),here);
#else
  if(passId>.5||acquaLens.z<.5)return acquaSky(R);
  vec4 A=acquaVP*vec4(P,1.);
  if(A.w<.3)return acquaSky(R);
  float near=A.w*1.01,far=acquaLens.y*.97,s=acquaMarch(A,acquaVP*vec4(R,0.),near,grain),got=0.;
  vec3 sum=vec3(0.);
  for(int k=0;k<4;k++){
    float o=(float(k)+grain)*.5-1.;
    vec3 Q=R;Q.y+=o*(.75+.5*o*o)*spread;Q.y=abs(Q.y)+.0004;
    vec4 C=A+acquaVP*vec4(Q*s,0.);
    if(C.w<.3)continue;
    vec2 m=C.xy/C.w*.5+.5,z=clamp(m,.002,.998);
    vec4 h=textureLod(acquaHist,z,0.);
    float D=acquaDist(h.a),w=step(near,D)*(1.-smoothstep(0.,D>far?.06:.3,max(abs(m.x-z.x),abs(m.y-z.y))));
    sum+=w*min(h.rgb,vec3(9.));got+=w;
  }
  if(got<3.99)sum+=(4.-got)*acquaSky(R);
  return sum*.25;
#endif
}
// Column depth under P from the survey of the drawn ground.
float acquaDepth(vec3 P){
  if(acquaRect.z<=0.)return 8.;
  vec2 b=vec2(P.x-acquaRect.x,acquaRect.y-P.z)*acquaRect.z+.5;
  if(max(abs(b.x-.5),abs(b.y-.5))>.498)return 8.;
  return min(8.,P.y-texture2D(acquaBed,b).r);
}
float acquaGlint(vec3 v,vec2 slope,float var){
  vec3 h=normalize(v+sun);
  if(h.y<.1)return 0.;
  vec2 z=-h.xz/h.y-slope;
  float p=exp(-.5*dot(z,z)/var)/(6.2832*var);
  float F=.02+.98*pow(1.-sat(dot(v,h)),5.);
  return p*F*.7854/(h.y*h.y*h.y*h.y*max(v.y,.045));
}
// The same light, but as it comes: from single facets that stand right for the
// blink of an eye. On a square metre of ripples some hundreds do so at a time
// (as many as the slope law gives, times how strongly the water is curved), on
// calm water a few. Near by one sees each of them, far out a pixel holds so
// many that they add up to a path of light. p: metres on the water, dx and dy
// how far a pixel reaches there.
float acquaSole(vec3 v,vec2 slope,float var,float hiss,vec2 p,vec2 dx,vec2 dy){
  float L=acquaGlint(v,slope,var);
  if(L<.004)return 0.;
#ifdef LEGGERO
  return acquaVia.y*1.6*(1.-exp(-L*acquaVia.x/(acquaVia.y*1.6)));
#else
  vec3 h=normalize(v+sun);
  vec2 z=-h.xz/h.y-slope;
  float many=mix(30.,420.,hiss)*exp(-.5*dot(z,z)/var),far=0.;
  float lod=log2(max(sqrt(abs(dx.x*dy.y-dx.y*dy.x))*1.4,.012)),j=floor(lod),sum=0.;
  p=mod(p,1024.);
  for(int i=0;i<2;i++){
    float c=exp2(j+float(i)),k=many*c*c,w=i==0?1.-(lod-j):lod-j;
    float calm=max(smoothstep(.7,9.,k),smoothstep(.5,1.4,c)),f=1.;
    if(calm<1.){
      vec2 id=floor(p/c);
      float r=hash21(id+13.7*float(i)),t=clock*(1.6+2.4*r)+r*37.,on=min(1.,k);
      f=step(hash21(id*1.31+floor(t)*7.17),on)/on*(1.-cos(6.2832*fract(t)));
      f=mix(f,1.,calm);
    }
    sum+=w*f;far+=w*calm;
  }
  // (the sun is ten thousand times the sky: film would show a white slab. The
  // shoulder keeps its colour and the dark strokes that cross it.)
  // Only what flares up in it gets to white.
  float x=L*sum*acquaVia.x,top=mix(acquaVia.z,acquaVia.y,far);
  return top*(1.-exp(-x/top))+acquaVia.z*.45*far*(1.-exp(-max(0.,x-5.)*.035));
#endif
}
// Fallen leaves on the surface: rgb colour, a coverage.
vec4 acquaLeaves(vec2 p,float crowd,float range){
  if(crowd<.004||range>130.)return vec4(0.);
  vec2 q=p*3.1,c=floor(q);
  float h=hash21(c+.71);
  if(h>crowd)return vec4(0.);
  vec2 f=fract(q)-.5-(vec2(hash21(c+3.1),hash21(c+8.2))-.5)*.5;
  float a=h*391.;
  f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;
  float k=hash21(c+5.3);
  float w=1.-smoothstep(.75,1.,length(f*vec2(1.,1.5+k))/(.2+.12*k)+.18*sin(atan(f.y,f.x)*5.));
  vec3 hue=k<.28?vec3(.42,.09,.03):k<.62?vec3(.5,.24,.045):k<.88?vec3(.46,.36,.08):vec3(.22,.14,.07);
  return vec4(hue,w*(1.-smoothstep(70.,130.,range)));
}
`
// Light the air lays on the water itself. The mirrored picture comes out of the
// last frame, with all the air between the eye and the far shore in it: a
// second helping over it was what turned every lake flat and grey. Only the
// morning mist, which lies on the water, still stands before it.
export const velaGLSL=/*glsl*/`
vec3 acquaVela(vec3 c,vec3 P,float range,vec3 v){
  if(groundMist.z<=0.)return c;
  // (what lies far out is in the picture of the far shore as well)
  vec4 m=mistOver(P,range,-v,groveAt(P).z,mix(.35,1.,ridgeSun(P)));
  return mix(c,m.rgb,m.a*mix(1.,.6,smoothstep(60.,420.,range)));
}
`
export const onReal=!!real

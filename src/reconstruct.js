// From the scene, drawn on a lattice that moves by fractions of a pixel, to a steady
// picture on the display's own pixels, finer or coarser than the scene.
//
// Each frame gives every display pixel the scene samples around it, weighed by their
// distance to its centre. They join what earlier frames have gathered for this spot of
// the road, fetched from where it stood a frame ago. A second small target remembers how
// much has been gathered (r), how restless the spot is (g), its nearest depth (b) and
// whether it was the player's car (a, with the way the unrest goes, see `verso`): a place
// that has just come into view starts from the current frame alone instead of dragging along somebody else's colour.
//
// What keeps it sharp: the picture stands on the pixel grid (it used to tremble with the
// lattice, by a third of a pixel). The history is fetched with a bicubic filter, not a
// bilinear one. The depth is taken exactly at the centre of the pixel. And the history is
// short. Measured against the true picture of the same moment (NY-73 at 56 mph), every
// frame more than one or two makes it worse: each fetch between two pixels costs fine
// detail, what comes nearer was smaller and coarser before, and leaves and their shadows
// have moved on with the wind.
// A twig thinner than a pixel is drawn a pixel wide and says in the alpha how much of it
// that really is (vegetation.js FILI): so much of its colour counts, the rest is what the
// samples beside it show. Drawn as it is, the samples hit it here and missed it there: a
// row of dots, others in every frame.
// What keeps it calm: light is compressed before it is averaged, so that one glint does
// not flash, the history is held to the colours of the nine samples around, and an edge
// moves with what stands in front of it.
import {lite,prati,rich} from './leggero.js'
// Noise or a real change? Beside the mean size of the differences between past and present stands their mean with the sign (a: .17 the world, .83 the player's
// car, up to .16 more or less for "all brighter" or "all darker"). A thin line, a leaf, a fleck of sun that is hit in this picture and missed in the next one goes
// to and fro, its mean is nothing: there the past may stray far beyond the colours of now, and from 30 m on it lasts longer. A shadow that wanders on, a lamp
// that comes on goes one way: it is followed as before. At 56 mph and .6 of the points the far road glimmers less than half as much too much, the flecks of sun
// on it are lines again instead of rows of dots, and no detail is lost.
const verso=/*glsl*/`
  float verso(vec4 was){float turn=(was.a-(was.a>.5?.83:.17))/.16;return (1.-smoothstep(.35,.8,abs(turn)))*smoothstep(.01,.04,was.g);}
  // the unrest (x, in shares of the whole range: squash() ends at 1/g, and eight bits lost what was below a twelfth of that) and its way (y, -1 to 1) with what this picture adds
  vec2 unrest(vec4 was,float step_){
    float turn=clamp((was.a-(was.a>.5?.83:.17))/.16,-1.,1.),d=clamp(step_,-1.,1.),r=mix(was.g,abs(d),.12);
    return vec2(r,clamp(mix(turn*was.g,d,.12)/max(r,.002),-1.,1.));
  }
`
const full=verso+/*glsl*/`
  layout(location=1) out highp vec4 memo;
  uniform sampler2D memory;
  // Width of the kernel (1/px²), longest history in motion and at rest (frames), and how
  // fast it shortens with what comes towards the camera.
  uniform vec4 resolving;
  uniform float dentro; // 1 in the cockpit view: only there the marks below .1 are the cabin's (the outside of the player's car carries .04 as well)
  uniform vec2 viewExtent,viewShift;
  uniform int carCount;
  uniform vec4 carAt[6];    // cars on the road from the eye, one over the radius squared
  uniform mat4 carFlow[6];  // and the way of each since the last frame
  vec3 squash(vec3 c,float g){return c/(1.+max(c.r,max(c.g,c.b))*g);}
  vec3 release(vec3 c,float g){c=max(c,vec3(0.));return c/max(1.-max(c.r,max(c.g,c.b))*g,.002);}
  vec3 toYcc(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*(c.r-c.b),.5*c.g-.25*(c.r+c.b));}
  vec3 toRgb(vec3 y){float t=y.x-y.z;return vec3(t+y.y,y.x+y.z,t-y.y);}
  float slope(float a,float b){return abs(a)<abs(b)?a:b;}
  // Leaves write into the scene's alpha, from 2 up, how far the wind has moved them since
  // the last frame (heights of the picture; the code is the bits of the half float, the
  // share of the sun for graffio.js sits in it as well).
  vec2 leafWay(float a){
    int i=(int(packHalf2x16(vec2(a,0.))&0xffffu)-0x4000)%5041;
    return vec2(i/71-35,i%71-35)*.00017*vec2(displayPixel.x/displayPixel.y,1.);
  }
  // A cubic filter in five bilinear taps; the corners are left out and made up for.
  // A little steeper than Catmull-Rom: it gives back what the kernel below takes.
  vec3 history(vec2 at){
    vec2 dx=displayPixel,p=at/dx-.5,f=fract(p),u=(floor(p)+.5)*dx,one=1.-f;
    vec2 a=-.75*f*one*one,b=-.75*one*f*f,body=1.-a-b;
    vec2 center=u+dx*(1.25*one*one*one-2.25*one*one+1.)/body;
    vec3 v=textureLod(accumulated,center,0.).rgb*body.x*body.y;
    v+=textureLod(accumulated,vec2(u.x-dx.x,center.y),0.).rgb*a.x*body.y;
    v+=textureLod(accumulated,vec2(u.x+2.*dx.x,center.y),0.).rgb*b.x*body.y;
    v+=textureLod(accumulated,vec2(center.x,u.y-dx.y),0.).rgb*a.y*body.x;
    v+=textureLod(accumulated,vec2(center.x,u.y+2.*dx.y),0.).rgb*b.y*body.x;
    return finite(v/(1.-(a.x+b.x)*(a.y+b.y)));
  }
  float thin(float a){return a>1.9735&&a<1.9995?clamp((a-1.975)*43.478,0.,1.):1.;}
  vec4 resolveScene(){
    vec2 live=1./px,q=(uv0-jitter.xy)*live;
    ivec2 c=ivec2(floor(q)),last=ivec2(live+.5)-1;
    vec2 f=q-vec2(c)-.5;
    float grow=px.x/displayPixel.x,g=exposureGain()*1.6,lone=sat((grow-1.)*8.),soft=min(mix(3.6,2.8,lone),resolving.x*grow*grow);
    vec3 sum=vec3(0.),broad=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.),back=vec3(0.);
    float all=0.,sure=0.,round=0.,lack=0.,lost=0.,free=0.,zb=0.,zn=2.,tag=1.,own=1.,zz[9],tags[9];
    for(int k=0;k<9;k++){
      ivec2 o=ivec2(k%3,k/3)-1,p=clamp(c+o,ivec2(0),last);
      vec4 s=texelFetch(mainColor,p,0);
      float z=texelFetch(zBuffer,p,0).r;
      vec3 t=toYcc(squash(radiance(s.rgb),g));
      vec2 d=vec2(o)-f;
      float r=dot(d,d),w=exp(-resolving.x*r*grow*grow);
      sure+=w;w+=.02*exp(-2.*r); // far from every sample the nearest one still counts
      float b=exp(-soft*r);
      float c=thin(s.a);
      if(c<1.){lack+=w*(1.-c);lost+=b*(1.-c);}else{back+=t;free++;zb=max(zb,z);}
      broad+=t*b*c;round+=b;
      sum+=t*w*c;all+=w;m1+=t;m2+=t*t;lo=min(lo,t);hi=max(hi,t);
      zz[k]=z;tags[k]=s.a;
      if(k==4)own=s.a;
      if(z<zn){zn=z;tag=s.a;}
    }
    if(lack>0.){if(free>0.)back/=free;else back=m1/9.;}
    vec3 now=(sum+back*lack)/all;
    broad=(broad+back*lost)/round;
    float zc=zz[4],code=encodeDepth(free>0.&&thin(own)<.6?zb:zc);
    if(sampleMix>0.){
      // Standing still: the plain mean of all samples so far.
      vec3 prior=toYcc(squash(radiance(texture2D(accumulated,uv0).rgb),g));
      memo=vec4(0.);
      return vec4(release(toRgb(mix(now,prior,sampleMix)),g),code);
    }
    // An edge moves with what stands in front. Elsewhere the depth is wanted exactly at
    // the centre of the pixel: on a plane it is linear in the picture.
    bool edge=1.-zn>(1.-zc)*1.06;
    float z=edge?zn:min(1.,zc+slope(zz[5]-zc,zc-zz[3])*f.x+slope(zz[7]-zc,zc-zz[1])*f.y);
    float kind=edge?tag:own,body=kind<.39?1.:0.;
    bool pool=isPool(kind);  // standing water: optics.js
    vec4 clip=toClip(uv0-jitter.xy,z);
    vec4 prev=z>=1.?skyFlow*clip:body>0.?(abs(kind-.06)<.01?wheelFlow:bodyFlow)*clip:worldFlow*(pool?poolClip(uv0-jitter.xy,z):clip);
    if(kind>=.39&&kind<.93&&carCount>0){
      // Another car: it moves on by itself. Parked ones find no match and stand still.
      vec3 p=vec3((clip.xy+viewShift)*viewExtent,-1.)*lensClip.x/max(1e-6,1.-z+z*lensClip.x/lensClip.y);
      float best=1.;
      for(int i=0;i<6;i++){
        if(i>=carCount)break;
        vec3 d=p-carAt[i].xyz;
        float e=dot(d,d)*carAt[i].w;
        if(e<best){best=e;prev=carFlow[i]*clip;}
      }
    }
    float iw=1./max(1e-5,prev.w),n=0.;
    vec2 old=.5+prev.xy*.5*iw+jitter.zw;
    if(kind>=2.){
      // A drop, a flake or a wire drawn half transparent over a leaf scrambles the code:
      // of all samples the shortest way is the one to trust.
      vec2 way=leafWay(kind);
      for(int k=0;k<9;k++)if(tags[k]>=2.){vec2 m=leafWay(tags[k]);if(dot(m,m)<dot(way,way))way=m;}
      old+=way;
    }
    vec3 kept=now;vec2 way=vec2(0.);
    if(carry>0.&&old.x>0.&&old.y>0.&&old.x<1.&&old.y<1.){
      vec4 was=texture2D(memory,old);
      kept=toYcc(squash(history(old),g));
      float calm=1.-smoothstep(0.,.5,length((old-uv0)/displayPixel)),nearing=max(0.,prev.w-1.),there=sqrt(encodeDepth(pool?z:prev.z*iw*.5+.5)),noisy=verso(was),longer=noisy*(1.-smoothstep(.39,.47,there));
      n=min(was.r*was.r*16.,min(mix(resolving.y*(1.+.5*longer),resolving.z,calm),1./max(nearing*resolving.w*(1.-.2*longer),1e-3)));
      // Not the same thing that stood there: the car that has just driven on, or a
      // surface at another distance.
      n*=1.-smoothstep(.1,.6,abs(smoothstep(.38,.62,was.a)-body));
      n*=1.-.9*smoothstep(.015,.045,abs(was.b-there)/max(there,.05));
      bool seat=kind<.1&&dentro>.5,glass=seat&&kind<.03,hand=seat&&kind>.07;if(glass){n=min(n,.7);calm=0.;}if(hand){n=min(n,1.);calm=0.;}else if(seat&&!glass)n*=1.-.85*(smoothstep(.01,.04,was.g)-noisy); // (a mirror in the cabin: the glass stands, the road in it runs)
      vec3 mean=m1/9.,dev=sqrt(max(m2/9.-mean*mean,vec3(0.)))*1.25;
      // A wire thinner than a sample is hit only in some frames and must not go out in the
      // others: while the picture stands, the colours may stray as far as they did lately.
      vec3 a=max(mean-dev,lo),b=min(mean+dev,hi);
      float stray=was.g*.5/g*(glass||hand||zn>=1.?0.:max(calm,(seat?1.:2.)*noisy));a.x-=stray;b.x+=stray;
      way=unrest(was,(now.x-kept.x)*2.*g);
      vec3 mid=.5*(a+b),v=kept-mid,far=abs(v)/(.5*(b-a)+.002);
      float over=max(far.x,max(far.y,far.z));
      if(over>1.)kept=mid+v/over;
      n*=1.-(seat&&!glass?.9:.5)*smoothstep(1.3,4.,over);
    }
    float w=sure*resolving.x*grow*grow/3.14159265;  // one on the average
    // A frame that stands alone (the first after a cut, what has just come out from behind
    // a trunk, a computer that draws six pictures a second) is an enlargement: every pixel
    // takes the broad mean of the samples round it. With the narrow kernel the pixel next to
    // a sample took that whole and its neighbour the mean of nine: a raster of dots.
    lone*=1.-smoothstep(0.,.5*resolving.y,n);
    now=mix(now,broad,lone);w=mix(w,.5,lone);
    memo=vec4(sqrt(min(1.,(max(n,0.)+w)/16.)),way.x,sqrt(encodeDepth(min(zn,1.))),mix(.17,.83,body)+.16*way.y);
    return vec4(release(toRgb(mix(kept,now,n<=0.?1.:w/max(w+n,1e-4))),g),code);
  }
`
// The same for the light game, short: five samples instead of nine, weights from three
// powers, the colours held within the range of the five instead of their spread, no way of
// the leaves. On the pictures of a drive it is as close to the still as the long one
// at a third of its price on graphics built into a processor.
const short=verso+/*glsl*/`
  layout(location=1) out highp vec4 memo;
  uniform sampler2D memory;
  uniform vec4 resolving;
  uniform float dentro; // (1 in the cockpit view)
  uniform vec2 viewExtent,viewShift;
  uniform int carCount;
  uniform vec4 carAt[6];
  uniform mat4 carFlow[6];
  vec3 squash(vec3 c,float g){return c/(1.+max(max(c.r,0.),max(c.g,c.b))*g);}
  vec3 release(vec3 c,float g){c=max(c,vec3(0.));return c/max(1.-max(c.r,max(c.g,c.b))*g,.002);}
  float slope(float a,float b){return abs(a)<abs(b)?a:b;}
${prati?`  // How far the wind has moved a leaf since the last picture, in shares of the picture. The trees of a strong Mac write it into the alpha, from 2 up (fogliaVia, fronda-ricca.js). Without it
  // six pictures that did not fit lay one over the other, and every crown was drawn out into streaks, ten points long at 60 km/h.
  vec2 leafWay(float a){int i=(int(packHalf2x16(vec2(a,0.))&0xffffu)-0x4000)%3025;vec2 s=vec2(i/55-27,i%55-27)/27.;return s*abs(s)*.0025*vec2(displayPixel.x/displayPixel.y,1.);}
`:''}  // A sample that is no number has no say (min() alone made the brightest white of it), w says whether it counts.
  bool guasto(float x){return ((floatBitsToUint(x)|uint(floatBitsToInt(px.x)>>31))&0x7f800000u)==0x7f800000u;} // no number, or an endless one (px: never below zero, and no compiler knows it, optics.js)
  float chiara(vec3 c){return max(dot(c,vec3(.3,.6,.1)),1e-4);}
  vec4 buono(vec4 s){return guasto(s.r+s.g+s.b)?vec4(0.):vec4(s.rgb,1.);}
  // ---- A frame that stands alone ----
  // At 60 mph and thirty pictures a second all that stands within thirty metres is drawn from one picture, and the scene has fewer points than the screen. The mean of the
  // five nearest samples left a net of fine dark lines over leaves, grass and rock: a point between four samples saw three of them.
${rich?`  // Twelve samples now, as FSR 1 does it, written anew for light that is compressed: which way does an edge run here, and how clear is it? Along it the kernel is drawn out,
  // across it stays short, and nothing leaves the range of the four samples around. On recorded drives of a phone a sixth more detail is kept at the same error.
  float chiaro(vec3 c){return dot(c,vec3(.25,.5,.25));}
  void bordo(inout vec3 way,float w,float up,float left,float mid,float right,float down){
    float x=right-left,y=down-up,u=min(abs(x)/max(max(abs(right-mid),abs(mid-left)),1e-5),1.),v=min(abs(y)/max(max(abs(down-mid),abs(mid-up)),1e-5),1.);
    way+=vec3(x,y,u*u+v*v)*w;
  }
  void tocco(inout vec4 sum,vec2 o,vec2 dir,vec2 reach,float lobe,vec3 c){
    vec2 v=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*reach;float d=min(dot(v,v),1./lobe),b=.4*d-1.,a=lobe*d-1.,w=(1.5625*b*b-.5625)*a*a;
    sum+=vec4(c,1.)*w;
  }
  vec3 solo(vec2 q,ivec2 last,float g){
    vec2 at=q-.5;ivec2 i=ivec2(floor(at));vec2 p=at-vec2(i);
    #define PRESO(x,y) squash(texelFetch(mainColor,clamp(i+ivec2(x,y),ivec2(0),last),0).rgb,g)
    vec3 b=PRESO(0,-1),c=PRESO(1,-1),e=PRESO(-1,0),f=PRESO(0,0),h=PRESO(1,0),k=PRESO(2,0),l=PRESO(-1,1),m=PRESO(0,1),n=PRESO(1,1),o=PRESO(2,1),r=PRESO(0,2),s=PRESO(1,2);
    float F=chiaro(f),H=chiaro(h),M=chiaro(m),N=chiaro(n);vec3 way=vec3(0.);
    bordo(way,(1.-p.x)*(1.-p.y),chiaro(b),chiaro(e),F,H,M);bordo(way,p.x*(1.-p.y),chiaro(c),F,H,chiaro(k),N);
    bordo(way,(1.-p.x)*p.y,F,chiaro(l),M,N,chiaro(r));bordo(way,p.x*p.y,H,M,N,chiaro(o),chiaro(s));
    float d=dot(way.xy,way.xy),clear=.25*way.z*way.z;vec2 dir=d<1e-10?vec2(1.,0.):way.xy*inversesqrt(d);
    vec2 reach=vec2(1.+(1./max(abs(dir.x),abs(dir.y))-1.)*clear,1.-.5*clear);float lobe=.5-.29*clear;vec4 sum=vec4(0.);
    tocco(sum,vec2(0.,-1.)-p,dir,reach,lobe,b);tocco(sum,vec2(1.,-1.)-p,dir,reach,lobe,c);tocco(sum,vec2(-1.,0.)-p,dir,reach,lobe,e);tocco(sum,-p,dir,reach,lobe,f);
    tocco(sum,vec2(1.,0.)-p,dir,reach,lobe,h);tocco(sum,vec2(2.,0.)-p,dir,reach,lobe,k);tocco(sum,vec2(-1.,1.)-p,dir,reach,lobe,l);tocco(sum,vec2(0.,1.)-p,dir,reach,lobe,m);
    tocco(sum,vec2(1.,1.)-p,dir,reach,lobe,n);tocco(sum,vec2(2.,1.)-p,dir,reach,lobe,o);tocco(sum,vec2(0.,2.)-p,dir,reach,lobe,r);tocco(sum,vec2(1.,2.)-p,dir,reach,lobe,s);
    return clamp(sum.rgb/sum.a,min(min(f,h),min(m,n)),max(max(f,h),max(m,n)));
  }
`:'  // (weak PCs: the fourth of the samples around, a tenth of a millisecond.)\n'}  vec4 resolveScene(){
    vec2 live=1./px,q=(uv0-jitter.xy)*live;
    ivec2 last=ivec2(live+.5)-1,c=clamp(ivec2(floor(q)),ivec2(0),last),p0=max(c-1,ivec2(0)),p1=min(c+1,last);
    vec2 f=q-vec2(c)-.5;
    float grow=px.x/displayPixel.x,g=gain0*1.6,k=resolving.x*grow*grow;
    vec4 s0=texelFetch(mainColor,c,0),s1=texelFetch(mainColor,ivec2(p0.x,c.y),0),s2=texelFetch(mainColor,ivec2(p1.x,c.y),0),
      s3=texelFetch(mainColor,ivec2(c.x,p0.y),0),s4=texelFetch(mainColor,ivec2(c.x,p1.y),0);
    float z0=texelFetch(zBuffer,c,0).r;
    vec4 zs=vec4(texelFetch(zBuffer,ivec2(p0.x,c.y),0).r,texelFetch(zBuffer,ivec2(p1.x,c.y),0).r,texelFetch(zBuffer,ivec2(c.x,p0.y),0).r,texelFetch(zBuffer,ivec2(c.x,p1.y),0).r);
    // (One look for all five: next to never is one of them broken. Its neighbours stand in for it then.)
    if(guasto(dot(s0.rgb+s1.rgb+s2.rgb+s3.rgb+s4.rgb,vec3(1.)))){
      vec4 a=buono(s0),b=buono(s1),d=buono(s2),e=buono(s3),h=buono(s4),m=a+b+d+e+h;
      m.rgb/=max(m.a,1.);
      s0.rgb=mix(m.rgb,a.rgb,a.a);s1.rgb=mix(m.rgb,b.rgb,b.a);s2.rgb=mix(m.rgb,d.rgb,d.a);s3.rgb=mix(m.rgb,e.rgb,e.a);s4.rgb=mix(m.rgb,h.rgb,h.a);
    }
    vec2 luci;{float a=chiara(s0.rgb),b=chiara(s1.rgb),d=chiara(s2.rgb),e=chiara(s3.rgb),h=chiara(s4.rgb);luci=vec2(min(a,min(min(b,d),min(e,h))),max(a,max(max(b,d),max(e,h))));}
    s0.rgb=squash(s0.rgb,g);s1.rgb=squash(s1.rgb,g);s2.rgb=squash(s2.rgb,g);s3.rgb=squash(s3.rgb,g);s4.rgb=squash(s4.rgb,g);
    float code=encodeDepth(z0);
    if(sampleMix>0.){
      memo=vec4(0.);
      // (By the distance to the point of the screen, as while driving: an even cross was a blur over every picture at rest, on a small scene over two points and more.)
      vec2 a=exp(2.*k*f);vec4 w5=exp(-k)*vec4(1./a.x,a.x,1./a.y,a.y);
      vec3 now=(s0.rgb+s1.rgb*w5.x+s2.rgb*w5.y+s3.rgb*w5.z+s4.rgb*w5.w)/(1.+w5.x+w5.y+w5.z+w5.w);
      return vec4(release(mix(now,squash(radiance(texture2D(accumulated,uv0).rgb),g),sampleMix),g),code);
    }
    float zn=z0,tag=s0.a;
    if(zs.x<zn){zn=zs.x;tag=s1.a;}
    if(zs.y<zn){zn=zs.y;tag=s2.a;}
    if(zs.z<zn){zn=zs.z;tag=s3.a;}
    if(zs.w<zn){zn=zs.w;tag=s4.a;}
    bool edge=1.-zn>(1.-z0)*1.06;
    float z=edge?zn:min(1.,z0+slope(zs.y-z0,z0-zs.x)*f.x+slope(zs.w-z0,z0-zs.z)*f.y),kind=edge||tag<.39?tag:s0.a;
    // Round the player's car lies a rim where the nearest of the five samples is the car in one picture and not in the next, for each picture is taken from another place within the
    // point. With every change the past was dropped, and a row of beads ran along the roof. Now such a point stays with what it was before.
    bool fuori=false;
    if(edge&&carry>0.&&kind<.39&&s0.a>.39){
      vec4 b=bodyFlow*toClip(uv0-jitter.xy,zn);
      if(texture2D(memory,.5+.5*b.xy/max(1e-5,b.w)+jitter.zw).a<.5){fuori=true;edge=false;kind=s0.a;zn=z0;z=min(1.,z0+slope(zs.y-z0,z0-zs.x)*f.x+slope(zs.w-z0,z0-zs.z)*f.y);}
    }
    // (Where the scene has several samples in a point, ?ms=4, the outline of the car carries a mean of its mark and the mark of what is behind it, .28 to .76: it goes with the car.)
    if(!fuori&&kind>.27&&kind<.93){float low=min(min(s1.a,s2.a),min(s3.a,s4.a));if(low>.03&&low<.27)kind=low;}
    float body=kind<.39?1.:0.;
    bool pool=isPool(kind);
    vec4 clip=toClip(uv0-jitter.xy,z),prev;
    if(body>0.)prev=(abs(kind-.06)<.01?wheelFlow:bodyFlow)*clip;
    else{
      prev=worldFlow*(pool?poolClip(uv0-jitter.xy,z):clip);
      if(kind<.93&&carCount>0){
        vec3 p=vec3((clip.xy+viewShift)*viewExtent,-1.)*lensClip.x/max(1e-6,1.-z+z*lensClip.x/lensClip.y);
        float best=1.;
        for(int i=0;i<6;i++){
          if(i>=carCount)break;
          vec3 d=p-carAt[i].xyz;
          float e=dot(d,d)*carAt[i].w;
          if(e<best){best=e;prev=carFlow[i]*clip;}
        }
      }
    }
    float iw=1./max(1e-5,prev.w),n=0.;
    vec2 old=.5+prev.xy*.5*iw+jitter.zw;
${prati?`    if(kind>=2.){
      // (What is drawn half transparent over a leaf may scramble its number: of the two samples that count, the shorter way.)
      vec2 way=leafWay(kind);float two=edge?s0.a:tag;
      if(two>=2.&&two!=kind){vec2 w2=leafWay(two);if(dot(w2,w2)<dot(way,way))way=w2;}
      old+=way;
    }
`:''}    vec2 go=(old-uv0)/displayPixel;
    vec3 kept=s0.rgb;float even=0.,same=0.,sole=0.;vec2 way=vec2(0.);
    if(carry>0.&&old.x>0.&&old.y>0.&&old.x<1.&&old.y<1.){
      vec4 was=texture2D(memory,old);
      // A cubic filter in five bilinear taps, as in the long one.
      vec2 dx=displayPixel,p=old/dx-.5,h=fract(p),u=(p-h+.5)*dx,one=1.-h,a=-.75*h*one*one,b=-.75*one*h*h,body2=1.-a-b;
      vec2 mid=u+dx*(1.25*one*one*one-2.25*one*one+1.)/body2;
      vec4 r4=vec4(a.x,b.x,a.y,b.y)*body2.yyxx;
      float m0=body2.x*body2.y;
      vec3 h0=textureLod(accumulated,mid,0.).rgb,h1=textureLod(accumulated,vec2(u.x-dx.x,mid.y),0.).rgb,h2=textureLod(accumulated,vec2(u.x+2.*dx.x,mid.y),0.).rgb,
        h3=textureLod(accumulated,vec2(mid.x,u.y-dx.y),0.).rgb,h4=textureLod(accumulated,vec2(mid.x,u.y+2.*dx.y),0.).rgb;
      kept=(h0*m0+h1*r4.x+h2*r4.y+h3*r4.z+h4*r4.w)/(m0+r4.x+r4.y+r4.z+r4.w);
      if(body>0.){
        // Has the light on the car changed (from shade into sun)? Then all points around were darker than the darkest of now, or brighter than the brightest, and it is followed at
        // once. A gap between two panels, a letter, a slat that this picture has missed is only one dark point among bright ones: it stays.
        float a=chiara(h0),b=chiara(h1),d=chiara(h2),e=chiara(h3),h=chiara(h4);
        sole=max(smoothstep(1.02,1.06,luci.x/max(a,max(max(b,d),max(e,h)))),smoothstep(1.02,1.06,min(a,min(min(b,d),min(e,h)))/luci.y));
      }
      bool torn=guasto(kept.r+kept.g+kept.b); // (never keep what is broken: this place starts anew)
      kept=torn?s0.rgb:squash(max(kept,vec3(0.)),g);
      float calm=sat(1.-4.*dot(go,go)),there=sqrt(encodeDepth(pool?z:prev.z*iw*.5+.5)),near=smoothstep(.42,.5,there),noisy=verso(was),longer=noisy*(1.-smoothstep(.39,.47,there));
      // How many pictures. In motion five or six where the scene is drawn small, three at full size: with half of that every leaf sparkled, with more it gets
      // soft. Within 10 m half as many (all from 30 m on): there the grain of the road is wide enough on the screen, it only slides, and six readings one
      // through the other wore it away. What stands still and was there before gathers all sixteen: from 23 m on that is what moves less than half a point (crowns
      // glimmered by a tenth more without it while the car crept), within 11 m less than a tenth (grass by the road got soft). The player's car hardly
      // moves in the picture, but always by more than a point a frame: judged by that it was drawn anew from three pictures, with steps on every edge.
      // Eight now, whatever it does.
      float other=sat(abs(was.b-there)/max(there,.05)*33.-.5),quiet=sat(1.-mix(4.,100.,near)*dot(go,go))*(1.-other)*(1.-body);
      n=torn?0.:min(was.r*was.r*16.,min(mix(max(min(resolving.y*(2.-smoothstep(.39,.52,there)),6.)*(1.+.7*longer),8.*body),mix(resolving.z,15.5,quiet),calm),1./max((prev.w-1.)*resolving.w*(1.-.3*longer),1e-3)));
      n*=sat(1.2-2.*abs(smoothstep(.38,.62,was.a)-body))*(1.-.9*other);
      // A mirror in the cabin (cockpit.js, alpha .02): the glass stands, the road in it runs. Of the past only what the five samples of now allow, and little of it:
      // with eight pictures and room to stray every post of a rail drew a row of ghosts behind it.
      // (Only in the cockpit view: the outside of the player's car has the mark .04 too, and by the rules of the cabin every gap of its panels was a row of dashes.)
      bool seat=kind<.1&&dentro>.5,glass=seat&&kind<.03,hand=seat&&kind>.07;if(glass)n=min(n,.5);
      // The cabin (alpha below .1, cockpit.js): the head turns, needles and digits change, hands bend. No ghost there is worth more than an edge that never stirs: what the
      // samples of now do not allow goes at once, and of the hands one picture stays.
      if(hand)n=min(n,1.);
      else if(seat&&!glass)n*=1.-.85*(smoothstep(.01,.04,was.g)-noisy);else n*=1.-.9*sole; // (what changes one way only: a new digit was a torn one for eight pictures)
      vec3 lo=min(s0.rgb,min(min(s1.rgb,s2.rgb),min(s3.rgb,s4.rgb))),hi=max(s0.rgb,max(max(s1.rgb,s2.rgb),max(s3.rgb,s4.rgb)));
      // (Thin things on the car miss all five samples in most pictures: letters, slats. Over bare sky nothing of the past but what is there now: twigs, flakes and the dots of the
      // screen's rim drew trails.)
      float stray=glass||hand||zn>=1.?0.:was.g*.5/g*(max(max(calm,(seat?1.:2.)*noisy),(seat?.35:.85)*body)+3.*quiet);
      vec3 held=clamp(kept,lo-stray,hi+stray);
      way=unrest(was,(s0.g-kept.g)*2.*g);
      vec3 off=abs(kept-held),wide=hi-lo;
      // (On the car it is a reflection that has wandered on: away with more of the old one, and all five samples count alike. Else the points beside a sample
      // followed at once and those between did not, a raster over the whole paint.)
      float over=sat(.74*max(off.r,max(off.g,off.b))/(max(wide.r,max(wide.g,wide.b))+.01)-.11);
      n*=1.-(seat&&!glass?1.:.5+.3*body)*over;even=glass?1.:body*smoothstep(0.,.3,over);
      // (same: smooth paint, where the five hardly differ. They count alike there, and every picture as much as the next: a light that wanders over it was seen at once beside a
      // sample and later between two, a cloth of fine squares over the whole car, nine tenths of a level to four.)
      if(!seat)same=body*(1.-smoothstep(.03,.09,max(wide.r,max(wide.g,wide.b))*g));
      kept=held;
    }
    // A frame that stands alone is an enlargement: a broad kernel for it, a narrow one where
    // the history fills the gaps. exp(-kk|o-f|²) for the cross, over the weight in the middle.
    float lone=sat((grow-1.)*8.)*max(max(even,same),1.-smoothstep(0.,${rich?'1.2':'.5'}*resolving.y,n)),kk=mix(k,min(k,2.8),lone),b=exp(-kk);
    vec2 e=exp(2.*kk*f);
    vec4 w4=b*vec4(1./e.x,e.x,1./e.y,e.y);
    float all=1.+w4.x+w4.y+w4.z+w4.w,w=mix(all*exp(-k*dot(f,f))*k/3.14159265,.5+.5*same,lone);
    vec3 now=(s0.rgb+s1.rgb*w4.x+s2.rgb*w4.y+s3.rgb*w4.z+s4.rgb*w4.w)/all;
    if(lone>0.){
${rich?'      vec3 up=solo(q,last,g);':`      vec2 t=abs(f);vec3 d=squash(texelFetch(mainColor,ivec2(f.x<0.?p0.x:p1.x,f.y<0.?p0.y:p1.y),0).rgb,g),up=mix(mix(s0.rgb,f.x<0.?s1.rgb:s2.rgb,t.x),mix(f.y<0.?s3.rgb:s4.rgb,d,t.x),t.y);`}
      if(!guasto(up.r+up.g+up.b))now=mix(now,up,lone);
    }
    memo=vec4(sqrt(min(1.,(n+w)/16.)),way.x,sqrt(encodeDepth(zn)),mix(.17,.83,body)+.16*way.y);
    return vec4(release(mix(kept,now,n<=0.?1.:w/max(w+n,1e-4)),g),code);
  }
`
export const reconstruct=lite?short:full
// Size of the canvas and the history: the display's own pixels, so that the browser has
// nothing left to stretch (it does that with the plainest of filters, and the picture was
// soft on every screen larger than the scene). On the presets for weaker cards the two
// passes that run at this size, resolve and film, keep to a number of pixels.
export function outputExtent(w,h,dispW,dispH,view){
  // The light game: as many as this chip has time for (fidelity.js output). None at all on the weakest, there the canvas is as large as the scene.
  if(view.lite&&!view.output)return w<dispW?[w,h]:[dispW,dispH]
  const k=Math.sqrt((view.lite?Math.max(view.output,Math.min(w*h,dispW*dispH)):view.pixels<3e6?3.7e6:Infinity)/(dispW*dispH))
  return k>.98?[dispW,dispH]:[Math.round(dispW*k),Math.round(dispH*k)]
}

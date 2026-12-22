// From the scene, drawn on a lattice that moves by fractions of a pixel, to a steady
// picture on the display's own pixels, finer or coarser than the scene.
//
// Each frame gives every display pixel the scene samples around it, weighed by their
// distance to its centre. They join what earlier frames have gathered for this spot of
// the road, fetched from where it stood a frame ago. A second small target remembers how
// much has been gathered (r), how restless the spot is (g), its nearest depth (b) and
// whether it was the player's car (a): a place that has just come into view starts from
// the current frame alone instead of dragging along somebody else's colour.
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
import {lite} from './leggero.js'
const full=/*glsl*/`
  layout(location=1) out highp vec4 memo;
  uniform sampler2D memory;
  // Width of the kernel (1/px²), longest history in motion and at rest (frames), and how
  // fast it shortens with what comes towards the camera.
  uniform vec4 resolving;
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
    vec4 prev=z>=1.?skyFlow*clip:body>0.?bodyFlow*clip:worldFlow*(pool?poolClip(uv0-jitter.xy,z):clip);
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
    float iw=1./max(1e-5,prev.w),n=0.,rest=0.;
    vec2 old=.5+prev.xy*.5*iw+jitter.zw;
    if(kind>=2.){
      // A drop, a flake or a wire drawn half transparent over a leaf scrambles the code:
      // of all samples the shortest way is the one to trust.
      vec2 way=leafWay(kind);
      for(int k=0;k<9;k++)if(tags[k]>=2.){vec2 m=leafWay(tags[k]);if(dot(m,m)<dot(way,way))way=m;}
      old+=way;
    }
    vec3 kept=now;
    if(carry>0.&&old.x>0.&&old.y>0.&&old.x<1.&&old.y<1.){
      vec4 was=texture2D(memory,old);
      kept=toYcc(squash(history(old),g));
      float calm=1.-smoothstep(0.,.5,length((old-uv0)/displayPixel)),nearing=max(0.,prev.w-1.);
      n=min(was.r*was.r*16.,min(mix(resolving.y,resolving.z,calm),1./max(nearing*resolving.w,1e-3)));
      // Not the same thing that stood there: the car that has just driven on, or a
      // surface at another distance.
      n*=1.-smoothstep(.1,.6,abs(was.a-body));
      float there=sqrt(encodeDepth(pool?z:prev.z*iw*.5+.5));
      n*=1.-.9*smoothstep(.015,.045,abs(was.b-there)/max(there,.05));
      vec3 mean=m1/9.,dev=sqrt(max(m2/9.-mean*mean,vec3(0.)))*1.25;
      // A wire thinner than a sample is hit only in some frames and must not go out in the
      // others: while the picture stands, the colours may stray as far as they did lately.
      vec3 a=max(mean-dev,lo),b=min(mean+dev,hi);
      a.x-=was.g*calm;b.x+=was.g*calm;
      rest=was.g+(min(abs(now.x-kept.x),.5)-was.g)*.12;
      vec3 mid=.5*(a+b),v=kept-mid,far=abs(v)/(.5*(b-a)+.002);
      float over=max(far.x,max(far.y,far.z));
      if(over>1.)kept=mid+v/over;
      n*=1.-.5*smoothstep(1.3,4.,over);
    }
    float w=sure*resolving.x*grow*grow/3.14159265;  // one on the average
    // A frame that stands alone (the first after a cut, what has just come out from behind
    // a trunk, a computer that draws six pictures a second) is an enlargement: every pixel
    // takes the broad mean of the samples round it. With the narrow kernel the pixel next to
    // a sample took that whole and its neighbour the mean of nine: a raster of dots.
    lone*=1.-smoothstep(0.,.5*resolving.y,n);
    now=mix(now,broad,lone);w=mix(w,.5,lone);
    memo=vec4(sqrt(min(1.,(max(n,0.)+w)/16.)),rest,sqrt(encodeDepth(min(zn,1.))),body);
    return vec4(release(toRgb(mix(kept,now,n<=0.?1.:w/max(w+n,1e-4))),g),code);
  }
`
// The same for the light game, short: five samples instead of nine, weights from three
// powers, the colours held within the range of the five instead of their spread, no way of
// the leaves. On the pictures of a drive it is as close to the still as the long one
// at a third of its price on graphics built into a processor.
const short=/*glsl*/`
  layout(location=1) out highp vec4 memo;
  uniform sampler2D memory;
  uniform vec4 resolving;
  uniform vec2 viewExtent,viewShift;
  uniform int carCount;
  uniform vec4 carAt[6];
  uniform mat4 carFlow[6];
  vec3 squash(vec3 c,float g){return c/(1.+max(max(c.r,0.),max(c.g,c.b))*g);}
  vec3 release(vec3 c,float g){c=max(c,vec3(0.));return c/max(1.-max(c.r,max(c.g,c.b))*g,.002);}
  float slope(float a,float b){return abs(a)<abs(b)?a:b;}
  // A sample that is no number has no say (min() alone made the brightest white of it), w says whether it counts.
  bool guasto(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;} // no number, or an endless one
  vec4 buono(vec4 s){return guasto(s.r+s.g+s.b)?vec4(0.):vec4(s.rgb,1.);}
  vec4 resolveScene(){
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
    s0.rgb=squash(s0.rgb,g);s1.rgb=squash(s1.rgb,g);s2.rgb=squash(s2.rgb,g);s3.rgb=squash(s3.rgb,g);s4.rgb=squash(s4.rgb,g);
    float code=encodeDepth(z0);
    if(sampleMix>0.){
      memo=vec4(0.);
      vec3 now=(s0.rgb*2.+s1.rgb+s2.rgb+s3.rgb+s4.rgb)/6.;
      return vec4(release(mix(now,squash(radiance(texture2D(accumulated,uv0).rgb),g),sampleMix),g),code);
    }
    float zn=z0,tag=s0.a;
    if(zs.x<zn){zn=zs.x;tag=s1.a;}
    if(zs.y<zn){zn=zs.y;tag=s2.a;}
    if(zs.z<zn){zn=zs.z;tag=s3.a;}
    if(zs.w<zn){zn=zs.w;tag=s4.a;}
    bool edge=1.-zn>(1.-z0)*1.06;
    float z=edge?zn:min(1.,z0+slope(zs.y-z0,z0-zs.x)*f.x+slope(zs.w-z0,z0-zs.z)*f.y),kind=edge?tag:s0.a,body=kind<.39?1.:0.;
    bool pool=isPool(kind);
    vec4 clip=toClip(uv0-jitter.xy,z),prev;
    if(body>0.)prev=bodyFlow*clip;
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
    float iw=1./max(1e-5,prev.w),n=0.,rest=0.;
    vec2 old=.5+prev.xy*.5*iw+jitter.zw,go=(old-uv0)/displayPixel;
    vec3 kept=s0.rgb;float even=0.;
    if(carry>0.&&old.x>0.&&old.y>0.&&old.x<1.&&old.y<1.){
      vec4 was=texture2D(memory,old);
      // A cubic filter in five bilinear taps, as in the long one.
      vec2 dx=displayPixel,p=old/dx-.5,h=fract(p),u=(p-h+.5)*dx,one=1.-h,a=-.75*h*one*one,b=-.75*one*h*h,body2=1.-a-b;
      vec2 mid=u+dx*(1.25*one*one*one-2.25*one*one+1.)/body2;
      vec4 r4=vec4(a.x,b.x,a.y,b.y)*body2.yyxx;
      float m0=body2.x*body2.y;
      kept=textureLod(accumulated,mid,0.).rgb*m0+textureLod(accumulated,vec2(u.x-dx.x,mid.y),0.).rgb*r4.x+textureLod(accumulated,vec2(u.x+2.*dx.x,mid.y),0.).rgb*r4.y
        +textureLod(accumulated,vec2(mid.x,u.y-dx.y),0.).rgb*r4.z+textureLod(accumulated,vec2(mid.x,u.y+2.*dx.y),0.).rgb*r4.w;
      kept/=m0+r4.x+r4.y+r4.z+r4.w;
      bool torn=guasto(kept.r+kept.g+kept.b); // (never keep what is broken: this place starts anew)
      kept=torn?s0.rgb:squash(max(kept,vec3(0.)),g);
      float calm=sat(1.-4.*dot(go,go)),there=sqrt(encodeDepth(pool?z:prev.z*iw*.5+.5));
      // How many pictures. In motion five or six where the scene is drawn small, three at full size: with half of that every leaf sparkled, with more it gets
      // soft. What stands still and was there before gathers all sixteen. The player's car hardly moves in the picture, but always by more than a point a
      // frame: judged by that it was drawn anew from three pictures, with steps on every edge. Eight now, whatever it does.
      float other=sat(abs(was.b-there)/max(there,.05)*33.-.5),quiet=calm*(1.-other)*(1.-body);
      n=torn?0.:min(was.r*was.r*16.,min(mix(max(min(resolving.y*2.,6.),8.*body),mix(resolving.z,15.5,quiet),calm),1./max((prev.w-1.)*resolving.w,1e-3)));
      n*=sat(1.2-2.*abs(was.a-body))*(1.-.9*other);
      vec3 lo=min(s0.rgb,min(min(s1.rgb,s2.rgb),min(s3.rgb,s4.rgb))),hi=max(s0.rgb,max(max(s1.rgb,s2.rgb),max(s3.rgb,s4.rgb)));
      float stray=was.g*(calm+3.*quiet);
      vec3 held=clamp(kept,lo-stray,hi+stray);
      rest=mix(was.g,min(abs(s0.g-kept.g),.5),.12);
      vec3 off=abs(kept-held),wide=hi-lo;
      // (On the car it is a reflection that has wandered on: away with more of the old one, and all five samples count alike. Else the points beside a sample
      // followed at once and those between did not, a raster over the whole paint.)
      float over=sat(.74*max(off.r,max(off.g,off.b))/(max(wide.r,max(wide.g,wide.b))+.01)-.11);
      n*=1.-(.5+.3*body)*over;even=body*smoothstep(0.,.3,over);
      kept=held;
    }
    // A frame that stands alone is an enlargement: a broad kernel for it, a narrow one where
    // the history fills the gaps. exp(-kk|o-f|²) for the cross, over the weight in the middle.
    float lone=sat((grow-1.)*8.)*max(even,1.-smoothstep(0.,.5*resolving.y,n)),kk=mix(k,min(k,2.8),lone),b=exp(-kk);
    vec2 e=exp(2.*kk*f);
    vec4 w4=b*vec4(1./e.x,e.x,1./e.y,e.y);
    float all=1.+w4.x+w4.y+w4.z+w4.w,w=mix(all*exp(-k*dot(f,f))*k/3.14159265,.5,lone);
    vec3 now=(s0.rgb+s1.rgb*w4.x+s2.rgb*w4.y+s3.rgb*w4.z+s4.rgb*w4.w)/all;
    memo=vec4(sqrt(min(1.,(n+w)/16.)),rest,sqrt(encodeDepth(zn)),body);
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

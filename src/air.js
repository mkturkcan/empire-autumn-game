// Screen-space near-field occlusion and light scattered through the actual
// canopy. The rays end at the first visible surface. No baked screen masks.
import {real} from './route.js'
import {raggiGLSL} from './raggi.js'
import {veloGLSL} from './velo.js'
// The shade under and behind a car travels with the car. Fetched from where the ROAD was a picture ago it lay there once more for every picture that had gone by, a
// picture's way farther back each: dark bands across the shadow behind the bumper. So the ground near a car asks for the car's way (luce.js too).
// reach: how far beyond the car, as a share of the sphere round it (carHere the player's own, carAt the cars near by: optics.js).
export const seguito=/*glsl*/`  uniform int carCount;uniform vec4 carAt[6],carHere;uniform mat4 carFlow[6];uniform vec3 carUp;
  vec4 seguito(vec4 prev,vec4 clip,vec3 p,float reach){
    vec3 d=p-carHere.xyz;
    float best=reach*reach,e=dot(d,d)*carHere.w;
    if(e<best&&abs(dot(d,carUp))<.3){best=e;prev=bodyFlow*clip;}
    for(int i=0;i<6;i++){
      if(i>=carCount)break;
      d=p-carAt[i].xyz;e=dot(d,d)*carAt[i].w;
      if(e<best&&abs(dot(d,carUp))<.3){best=e;prev=carFlow[i]*clip;}
    }
    return prev;
  }
`
export const airPass=veloGLSL+/*glsl*/`
  uniform mat4 viewToLight,viewToPreviousLight;
  uniform sampler2DShadow shadeDepth,shadeLast;
  uniform float shadeHistory;
  uniform vec2 shadeRoll; // (rullo.js)
  uniform sampler2D previousAir;
  uniform vec3 lightView;
  uniform vec2 airPixel,viewExtent,viewShift;
  uniform float clipNear,clipFar,weatherRain,framePhase,sunTrace;
${seguito}  float meters(float z){
    return clipNear/(1.-z+z*clipNear/clipFar);
  }
  vec3 at(vec2 st){
    float z=meters(textureLod(zBuffer,st,0.).r);
    return vec3((st*2.-1.+viewShift)*viewExtent,-1.)*z;
  }
  float bleed=0.;
  float cavity(vec3 p,float seed){
    vec2 h=px*1.36;
    vec3 r=at(uv0+vec2(h.x,0.))-p;
    vec3 l=p-at(uv0-vec2(h.x,0.));
    vec3 t=at(uv0+vec2(0.,h.y))-p;
    vec3 b=p-at(uv0-vec2(0.,h.y));
    vec3 dx=abs(r.z)<abs(l.z)?r:l;
    vec3 dy=abs(t.z)<abs(b.z)?t:b;
    vec3 n=normalize(cross(dx,dy));
    n*=sign(dot(n,-p));
    float radius=clamp(-p.z*.146,.23,1.51);
    float amplitude=0.;
    float first=seed*6.2831853;
    vec2 u=vec2(cos(first),sin(first));
    float span=min(.055,.524*radius/(-p.z*viewExtent.y));
    vec2 axis=vec2(span/aspect,span);
    vec2 minUV=px*.7;
    // Rotate by the golden angle. More samples close to the contact point.
    int probes=airQuality<.69?6:airQuality<.87?8:10;
    float stride=10./float(probes);
    for(int i=0;i<probes;i++){
      float stepLen=.059+.086*(float(i)+.5)*stride;
      vec2 uv=uv0+axis*u*(stepLen*stepLen+.045);
      vec3 a=at(clamp(uv,minUV,1.-minUV))-p;
      float sq=dot(a,a)+.0001;
      float hemi=max(0.,(dot(n,a)-.005)*inversesqrt(sq)-.088);
      float near=1.-smoothstep(.05,1.,sq/(radius*radius));
      amplitude+=hemi*near;
      // One bounce: bright sunlit leaves, litter and asphalt facing this
      // point lend it their light (orange glow on trunks and the car body).
      // Every other probe: half the colour fetches, same expected value.
      if(mod(float(i),2.)<.5){
        vec3 lit=texture2D(mainColor,clamp(uv,minUV,1.-minUV)).rgb;
        float give=max(0.,dot(lit,vec3(.3,.55,.15))-.12);
        bleed+=2.*give*(hemi+.15)*(1.-smoothstep(.05,1.4,sq/(radius*radius)));
      }
      u=vec2(-.73737*u.x-.67549*u.y,.67549*u.x-.73737*u.y);
    }
    bleed=sat(bleed*.5*stride)*(1.-smoothstep(20.,55.,-p.z));
    return sat(amplitude*.246*stride)*(1.-smoothstep(27.,67.,-p.z));
  }
  // D3D11 translates a shadow lookup to a comparison sampler. Fixed
  // groups let the driver evaluate each group with a single uniform path
  // and avoid derivatives inside a loop with a variable trip count.
  float scatterAt(sampler2DShadow atlas,vec3 p,float index,float stride){
    vec2 edge=abs(p.xy-.5);
    float window=1.-smoothstep(.423,.49,max(edge.x,edge.y));
    return textureLod(atlas,vec3(p.xy+shadeRoll,p.z),0.)*window*(1.0115-.023*(index+.5)*stride);
  }
  float fourShafts(sampler2DShadow atlas,vec3 p,vec3 stepRay,float index,float stride){
    return scatterAt(atlas,p,                 index,   stride)+
           scatterAt(atlas,p+stepRay,         index+1.,stride)+
           scatterAt(atlas,p+stepRay*2.,      index+2.,stride)+
           scatterAt(atlas,p+stepRay*3.,      index+3.,stride);
  }
  float lightPath(sampler2DShadow atlas,mat4 transform,vec3 ray,float seed,int probes){
    float stride=22./float(probes);
    vec3 stepRay=mat3(transform)*ray/float(probes);
    vec3 p=transform[3].xyz*.5+.5+stepRay*seed;
    float sum=fourShafts(atlas,p,stepRay,0.,stride);
    sum+=scatterAt(atlas,p+stepRay*4.,4.,stride)+scatterAt(atlas,p+stepRay*5.,5.,stride);
    if(probes>=10)sum+=fourShafts(atlas,p+stepRay*6.,stepRay,6.,stride);
    if(probes>=14)sum+=fourShafts(atlas,p+stepRay*10.,stepRay,10.,stride);
    if(probes>=18)sum+=fourShafts(atlas,p+stepRay*14.,stepRay,14.,stride);
    if(probes>=22)sum+=fourShafts(atlas,p+stepRay*18.,stepRay,18.,stride);
    return sum*stride;
  }
  float shafts(vec3 viewRay,float farMeter,float seed){
    float len=min(74.,farMeter);
    float facing=dot(viewRay,lightView);
    if(len<2.||inside>.92||weatherRain>.945||facing<-.67)return 0.;
    vec3 ray=viewRay*(.5*len);
    // The scattering integral must follow the same two light maps as
    // the road. Changing the light projection instantly left a flash in
    // the sky every 20 metres. The two sets of taps now share one budget.
    int probes=airQuality<.69?10:airQuality<.84?14:airQuality<.93?18:22;
    float weight=shadeHistory;
    float sum;
    if(weight<=.001){
      sum=lightPath(shadeDepth,viewToLight,ray,seed,probes);
    }else if(weight>=.999){
      sum=lightPath(shadeLast,viewToPreviousLight,ray,seed,probes);
    }else{
      int now=probes,prior=probes;
      // Always split one budget between the two maps: a constant cost
      // per pixel (doubling it during a light-map change made 5-7 ms spikes).
      {
        // Preserve the full step count on the dominant atlas at
          // either limit. The minor map contributes six taps there.
          int steps=(probes-6)/4;
        int n=int(floor(float(steps)*(1.-weight)+.5));
        now=6+4*n;
        prior=6+4*(steps-n);
      }
      float direct=lightPath(shadeDepth,viewToLight,ray,seed,now);
      // Stagger only in the overlap. Both endpoints use exactly
        // the sequence of the adjacent single-map frames.
        float shift=2.*weight*(1.-weight);
        float before=lightPath(shadeLast,viewToPreviousLight,ray,fract(seed+shift),prior);
      sum=mix(direct,before,weight);
    }
    // Lit fraction of the path times its single-scattering opacity: the
    // in-scatter of a 30 m sunlit gap stays a veil (~.2), never a wall of
    // light, and it saturates the way real haze does instead of linearly.
    // Shafts read where the path is broken into light and shadow; a path
    // lit end to end is only a faint uniform glow (it would just milk the
    // backlit crowns), so the mixed paths carry the energy.
    float lit=sat(sum/22.);
    float energy=lit*(1.-exp(-len*.0068))*(.2+3.6*lit*(1.-lit));
    // Henyey-Greenstein (g .7) normalised to 1 toward the sun, over a small
    // isotropic floor: shafts blaze against a low sun and all but vanish
    // across and away from it, instead of a milky veil everywhere.
    float hg=.0283/pow(1.49-1.4*facing,1.5);
    float falloff=.08+1.7*hg;
    return sat(energy*falloff*(1.-.83*inside));
  }
${real?raggiGLSL:''}
  // Screen-space contact shadow: a short march toward the sun through the
  // depth buffer catches what the shadow atlases are too coarse for (tyres
  // on asphalt, rail posts, grass blades at the road edge).
  float contact(vec3 p,float seed){
    float bias=.012+-p.z*.0016;
    for(int i=0;i<10;i++){
      float k=(float(i)+seed)/10.,t=.025+.95*k*k;
      vec3 q=p+lightView*t;
      vec2 st=((q.xy/-q.z)/viewExtent-viewShift+1.)*.5;
      if(st.x<0.||st.y<0.||st.x>1.||st.y>1.)break;
      float dz=-q.z-meters(textureLod(zBuffer,st,0.).r);
      if(dz>bias&&dz<.3+.3*t)return 1.-smoothstep(18.,34.,-p.z);
    }
    return 0.;
  }
  void main(){
    float z=texture2D(zBuffer,uv0).r;
    float linear=meters(z);
    vec3 positionVS=vec3((uv0*2.-1.+viewShift)*viewExtent,-1.)*linear;
    float seed=fract(noise(gl_FragCoord.xy)+framePhase*.625+fract(floor(framePhase*.125)*.618034)*.125); // (eight even turns, then eight between them)
    float ao=0.;
    if(linear<67.&&airQuality>.57)ao=cavity(positionVS,seed);
    if(sunTrace<.5&&linear<34.&&airQuality>.57&&lightView.y>.02&&weatherRain<.6){
      float lit=smoothstep(.12,.45,dot(texture2D(mainColor,uv0).rgb,vec3(.3,.59,.11)));
      ao=max(ao,.5*lit*contact(positionVS,seed));
    }
    // Thin bars in a row (a porch, a picket fence: marked .95, real-casa.js) are finer than a point of this small picture. What it found between them
    // is no shade, and in the large picture it lay over them as grey wool. So next to none around them.
    if(ao>.01){
      ao*=libero(positionVS); // (steam is bright and has no depth: the shadows between the leaves behind it lay on it as black dots)
      ivec2 q=ivec2(uv0*vec2(textureSize(mainColor,0)));
      float bar=step(abs(texelFetch(mainColor,q,0).a-.95),.006)+step(abs(texelFetch(mainColor,q+ivec2(-2,1),0).a-.95),.006)+step(abs(texelFetch(mainColor,q+ivec2(2,-1),0).a-.95),.006)
        +step(abs(texelFetch(mainColor,q+ivec2(-4,-1),0).a-.95),.006)+step(abs(texelFetch(mainColor,q+ivec2(4,1),0).a-.95),.006);
      ao*=1.-.88*min(1.,bar);
    }
    float fog=${real?'raggi':'shafts'}(normalize(positionVS),length(positionVS),seed);
    float depth=encodeDepth(z);
    vec3 now=vec3(ao,fog,bleed);
    if(carry>0.){
      vec4 clip=toClip(uv0,z);
      float tag=texture2D(mainColor,uv0).a;
      vec4 prev=z>=1.?skyFlow*clip:worldFlow*clip;
      if(tag<.39)prev=(abs(tag-.06)<.01?wheelFlow:bodyFlow)*clip;
      else if(z<1.)prev=seguito(prev,clip,positionVS,1.);
      vec2 thenUV=prev.xy/max(.00001,prev.w)*.5+.5;
      vec4 before=texture2D(previousAir,thenUV);
      float delta=abs(encodeDepth(prev.z/max(.00001,prev.w)*.5+.5)-before.z);
      float history=carry*(1.-smoothstep(.003,.026,delta));
      vec2 edge=min(thenUV,1.-thenUV);
      history*=smoothstep(.001,.024,min(edge.x,edge.y));
      // In a still every sample counts alike: with the newest one ahead an eighth of the pattern of the few probes stayed, as fine ribs on smooth paint. And while
      // driving the player's car remembers longer than the world, on it nothing moves past anything.
      bool still=sampleMix>0.,own=tag<.39;
      now=mix(now,still?before.xyw:clamp(before.xyw,now-(own?.6:.28),now+(own?.6:.28)),history*(still?vec3(1.):own?vec3(1.18,.9,1.18):vec3(.88,.717,.88)));
    }
    gl_FragColor=vec4(now.xy,depth,now.z);
  }
`
export const applyAir=/*glsl*/`
  uniform sampler2D localAir;
  uniform vec2 airPixel;
  uniform float weatherRain;
  vec4 airTap(vec2 uv,float z){
    vec4 m=texture2D(localAir,uv);
    float delta=abs(m.z-z)/(.011+.049*z);
    float weight=1./(1.+delta*delta*3.1);
    return vec4(m.xyw,1.)*weight;
  }
  // x: contact occlusion, y: in-scattered light, z: one-bounce warmth.
  vec3 nearby(vec2 uv,float depth){
    vec2 tap=airPixel*.698;
    vec4 samples=airTap(uv,depth)*1.324;
    if(airQuality<.69){
      samples+=airTap(uv+tap*vec2(.88,.52),depth);
      samples+=airTap(uv-tap*vec2(.88,.52),depth);
    }else{
      samples+=airTap(uv+vec2(tap.x,tap.y),depth);
      samples+=airTap(uv+vec2(-tap.x,tap.y),depth);
      samples+=airTap(uv+vec2(-tap.x,-tap.y),depth);
      samples+=airTap(uv+vec2(tap.x,-tap.y),depth);
    }
    return samples.xyz/(.057+samples.w);
  }
`

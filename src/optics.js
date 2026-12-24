import * as T from 'three'
import {airPass,applyAir} from './air.js'
import {veliUniforms} from './velo.js'
import {reconstruct} from './reconstruct.js'
import {clamp,mix,real,smooth} from './route.js'
import {filmGLSL,filmSet} from './pellicola.js'
import {raggiUniforms,aimRays} from './raggi.js'
import {sciaGLSL,exposure} from './scia.js'
import {gainGLSL} from './sopra.js'
// The light game has a short last pass and looks its film up in a table.
import {lite,machine} from './leggero.js'
import {cortoGLSL,cortoFrame,cortoUniforms} from './corto.js'
import {Lastra,lookUp} from './lastra.js'
// The full game: light that goes from one thing to the next, and what a lens does with strong light.
import {Luce} from './luce.js'
import {Bagliore} from './bagliore.js'
import {p3,largoGLSL} from './largo.js'
// Pioggia: lens/windscreen drops and rain sheets in the film pass.
import {lensGLSL,lensUniforms,veloGLSL} from './pioggia.js'

// A small jitter cycle decorrelates the wires, leaf tips and the long LED strips.
// Positions are in fractions of a pixel. Neither the physics nor the HUD jitters.
// A centred eight-tap grid. Rotation keeps one sample per octant and
// one sample per row and column, avoiding structure in the wire fences.
const offsets=[[1,-3],[-1,3],[5,1],[-3,-5],[-5,5],[7,-7],[-7,-1],[3,7]].map(p=>p.map(x=>x/16))
// Below full size a display pixel waits longer for a sample of its own: more places, from
// Halton's sequence, about their common centre.
const halton=(i,b)=>{let f=1,r=0;for(;i;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r}
const finer=[12,16,24,32].map(n=>{
  const p=Array.from({length:n},(_,i)=>[halton(i+1,2),halton(i+1,3)]),m=[0,1].map(a=>p.reduce((s,q)=>s+q[a],0)/n)
  return p.map(q=>[q[0]-m[0],q[1]-m[1]])
})
// Complementary opacity tests on the proxy and its geometry must share a
// phase. Only a stationary integrated image varies the leaf threshold.
const coverage=[[0,0],[.5,.063],[.25,-.063],[.75,.132],[.375,-.196],[.875,.196],[.125,-.132],[.625,0]]
const V2=T.Vector2,V3=T.Vector3,M=T.Matrix4
const debugMode=typeof location!=='undefined'?new URLSearchParams(location.search).get('optics'):null
const brief=real&&lite&&!debugMode
// What is one number for the whole picture is worked out at the three corners of the
// triangle, not at eight million pixels: the exposure (scene units to exposed scene-linear,
// mid grey ~.18: the fixed one times the adapted gain of the metering), and for the film
// how much of the sun's disc is seen.
const corners=film=>/*glsl*/`
  varying vec2 uv0;
  varying float gain0;
  uniform sampler2D meter;
  uniform float exposure,autoKey,keyShift,autoStrength,autoLow,autoHigh,dusk;
${real?gainGLSL:''}${film?/*glsl*/`  varying float seen0;
  uniform vec3 lightUV;
  uniform float weatherRain,inside;
`:''}  void main(){
    uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);
    vec3 seen=textureLod(meter,vec2(.5),0.).rgb; // (b: how much of the sun's place is open, glides over a quarter of a second)
    // In the shade of a mountain the upper stop lies three quarters of a stop higher: the eye opens
    // to the road, however bright the far shore is. Where sun lies on it, it does not.
    gain0=exposure*${real?'gainOf(seen.rg)':'clamp(exp((autoKey-.2*dusk-seen.r)*autoStrength),autoLow,autoHigh)'};
${film?/*glsl*/`    seen0=0.;
    if(lightUV.z>.2){
      vec2 edge=min(lightUV.xy,1.-lightUV.xy);
      seen0=seen.b*clamp(min(edge.x,edge.y)*12.+.3,0.,1.)*(1.-weatherRain)*(1.-inside)${real?'':'*(1.-.6*dusk)'};
    }
`:''}  }
`
const vert=corners(false)
// (nessuno() on a Mac: one isnan() switches fast math off for a whole program there. So the bits alone, and endless counts as broken too. The sign of px is
// always 0; the compiler cannot know that and reason the test away, as light.js does it. Only for what was read from a picture: the light meter tests sums of its own.)
const common=/*glsl*/`
  varying vec2 uv0;
  uniform sampler2D mainColor,zBuffer,accumulated,bright,veil;
  uniform mat4 worldFlow,bodyFlow,skyFlow,wheelFlow;
  uniform vec2 px,smallPixel,displayPixel,sceneScale;
  uniform vec4 jitter;
  uniform float dusk,elapsed,carry,shutter,aspect,woods,inside,sampleMix,airQuality,wetAir;
  uniform vec3 lightUV,sunHue;
  uniform float dawn;
  // Real roads: the mist that carries the sunbeams, here, 55 and 110 m on
  // (bruma.js), and how thick it stands after rain.
  uniform vec3 bruma;
  uniform float mistLift;
  // One beam may lighten the picture by about an eighth of white, no more. After rain
  // they are stronger, but where many lie behind each other they ran together to a
  // white curtain: from a quarter of white on the sum grows no further.
  float beamKnee(float y){
    // (The misty morning may show its light: up to a third.)
    float most=mix(mix(.13,.33,dawn),.17,smoothstep(.5,1.,dusk));
    y=max(y,0.);
    return mix(most*(1.-exp(-y/most)),y/sqrt(1.+11.*y*y),smoothstep(.3,.7,mistLift));
  }
  // The colour of the haze in the sun. After rain it is nearly neutral: thick golden
  // haze in front of dark firs turned to brown dust. Before red and orange leaves it
  // stays gold, cream made them pink. The low sun is gold to orange everywhere, and the
  // single beams of a dry day have the colour of the sun too. In front of dark firs
  // they are weaker: a gray bar hid the branches there.
  varying float gain0;
  float exposureGain(){return gain0;}
  vec3 veilTone(vec3 behind,vec3 tint){
    float leaf=smoothstep(.2,.55,(behind.r-behind.g)/max(behind.r,1e-3)),low=smoothstep(.5,1.,dusk),dry=(1.-smoothstep(.3,.7,mistLift))*(1.-low);
    vec3 day=mix(mix(vec3(1.),tint,mix(.55,.35,dawn)),tint*mix(vec3(1.),tint,.6),max(leaf,dry*(1.-.3*dawn)));
    float before=mix(1.,mix(.6,1.,smoothstep(.02,.2,dot(behind,vec3(.3,.59,.11))*exposureGain())),dry*(1.-dawn));
    return mix(day,tint*mix(vec3(1.),tint,.45),low)*mix(.64,.74,low)*before;
  }
  uniform vec4 aperture;
  uniform vec2 lensClip;
  // Camera response: exposure, white balance and film parameters.
  uniform vec3 whiteBalance;
  uniform float exposure,filmContrast,saturation,knee,vignette,filmGrain;
  // Auto exposure: log-average scene luminance, adapted over ~1 s.
  uniform sampler2D meter,meterHistory;
  uniform float meterRate,autoKey,keyShift,autoStrength,autoLow,autoHigh;
  float noise(vec2 p){return fract(52.982*.999*fract(dot(p,vec2(.06711056,.00583715))));}
  float lum(vec3 c){return dot(c,vec3(.31,.565,.125));}
  // Half-float scene: a NaN/Inf from any material must not enter the
  // history, where the neighbourhood clamp would grow it into a black block.
  // isnan() may be compiled away on D3D11, max/min hand a NaN on where fast math is
  // on (a Mac, in programs without isnan()): the bits of the number are the portable guard.
  bool nessuno(float x){return ${machine.mac?'((floatBitsToUint(x)|uint(floatBitsToInt(px.x)>>31))&0x7fffffffu)>=0x7f800000u':`isnan(x)${lite?'||(floatBitsToUint(x)&0x7fffffffu)>0x7f800000u':''}`};}
  vec3 finite(vec3 c){c=vec3(nessuno(c.r)?0.:c.r,nessuno(c.g)?0.:c.g,nessuno(c.b)?0.:c.b);return min(max(c,vec3(0.)),vec3(6.e4));}
  vec3 radiance(vec3 c){return clamp(finite(c),0.,12.);}
  float sat(float a){return clamp(a,0.,1.);}
  // Dynamic resolution renders into the lower-left w x h of a fixed target.
  // Every scene read goes through here: clamp to the live rectangle, then scale.
  vec2 inScene(vec2 p){return clamp(p,.5*px,1.-.5*px)*sceneScale;}
  vec4 toClip(vec2 uv,float z){return vec4(uv*2.-1.,z*2.-1.,1.);}
  float encodeDepth(float v){return min(1.,sqrt(max(0.,1.-v))*1.78);}
`
// The frame joins the history (reconstruct.js). Only photographs with an open
// aperture go another way: they are the mean of many views through the lens.
const joins=/*glsl*/`
  // [pioggia] Standing water has the tag .94 (surface.js). What it shows stands far behind
  // the road, so its history is where that picture was a frame ago, not where the
  // asphalt was: tied to the road, every mirrored trunk was smeared along it.
  uniform float clipNear,clipFar;
  bool isPool(float a){return abs(a-.94)<.004;}
  vec4 poolClip(vec2 uv,float z){
    float f=clipNear/clipFar,D=clipNear/max(1e-6,1.-z+z*f)+34.;
    return toClip(uv,(1.-clipNear/D)/(1.-f));
  }
  ${reconstruct}
`
const iris=/*glsl*/`
  // A single off-axis view stands for a patch of the iris. Integrate
  // its area as well as its centre or a bright diamond repeats at each
  // of the 16–24 sampled camera positions. Each patch has zero width
  // on the focus plane. Neighbouring in-focus surfaces keep their edges.
  vec3 irisCell(vec3 c,float depth){
    float signedRadius=(1.-depth)*aperture.x+aperture.y;
    float r=abs(signedRadius);
    if(r<=.57)return c;
    vec2 stepSize=px*min(r,17.);
    vec2 direction=aperture.zw;
    vec3 sum=c*c;
    float coverage=1.;
    for(int i=1;i<=16;i++){
      float radial=float(i)/16.;
      vec2 uv=uv0+stepSize*direction*sqrt(radial);
      float delta=(depth-textureLod(zBuffer,uv,0.).x)*aperture.x;
      float weight=(1.-.786*radial)*(1.-smoothstep(.31,1.05,abs(delta)/r));
      vec3 tap=radiance(textureLod(mainColor,uv,0.).rgb);
      sum+=tap*tap*weight;
      coverage+=weight;
      direction=mat2(-.737369,.67549,-.67549,-.737369)*direction;
    }
    return sqrt(max(sum/coverage,vec3(0.)));
  }
  void main(){
    if(aperture.x<=0.){gl_FragColor=resolveScene();return;}
    {
      memo=vec4(0.);
      vec4 raw=texture2D(mainColor,uv0);
      raw.rgb=finite(raw.rgb);
      float depth=texture2D(zBuffer,uv0).r;
      if(raw.a>1.9735&&raw.a<1.9995){
        // A twig thinner than its pixel (reconstruct.js thin).
        vec4 back=vec4(0.);
        for(int k=0;k<8;k++){vec4 s=texture2D(mainColor,uv0+(vec2((k<4?k:k+1)%3,(k<4?k:k+1)/3)-1.)*px);if(s.a<1.9735||s.a>1.9995)back+=vec4(finite(s.rgb),1.);}
        if(back.a>0.)raw.rgb=mix(back.rgb/back.a,raw.rgb,clamp((raw.a-1.975)*43.478,0.,1.));
      }
      float linear=encodeDepth(depth);
      vec3 sampleRGB=irisCell(raw.rgb,depth);
      // Accumulate contact and volumetric light in each shifted view.
      // Applying the last sample's occlusion to the entire exposure put a
      // second sharply outlined tree over an otherwise defocused sky.
      vec3 medium=nearby(uv0,linear);
      sampleRGB*=1.-medium.x*.57;
      float volume=${real?'beamKnee(medium.y)*(.112+.78*woods)*(1.-.25*dusk+.4*dawn)':'medium.y*(.092+.682*woods)*(1.-.614*dusk)'};
      volume*=(1.-smoothstep(.397,.764,linear))*(1.-weatherRain)*smoothstep(.004,.008,abs(raw.a-.97));
      vec3 tint=sunHue;
      sampleRGB=${real?'sampleRGB+veilTone(sampleRGB,tint)*volume':'mix(sampleRGB,tint*1.481,volume)'};
      // (The distance is a mean as well: the showers of pioggia.js lie over the finished exposure, and with the last sample's distance
      // they drew its trees into the blur, sharp as a knife.)
      float away=linear;
      if(sampleMix>0.){
        vec3 prevRGB=finite(texture2D(accumulated,uv0).rgb);
        away=mix(away,clamp(texture2D(accumulated,uv0).a,0.,1.),sampleMix);
        sampleRGB=sqrt(mix(sampleRGB*sampleRGB,prevRGB*prevRGB,sampleMix));
      }
      gl_FragColor=vec4(sampleRGB,away);
    }
  }
`
// Bilinear taps cover a 4x4 footprint. Keep both brake light energy and a
// separate sky transmission mask for the low-resolution scattering pass.
const isolate=/*glsl*/`
  vec4 tap(vec2 p,float gain){
    vec3 raw=finite(texture2D(mainColor,p).rgb);
    vec3 c=clamp(raw,0.,3.);
    // (vernice.js marks a lit lamp in alpha: .04 the player, .78 the others, .116 more where it burns)
    float tag=texelFetch(mainColor,ivec2(p*vec2(textureSize(mainColor,0))),0).a,burns=step(min(abs(tag-.156),abs(tag-.896)),.012);
    // Bloom threshold in exposed units: only what is well past the white of
    // a sunlit card (sun disc, glints, lamps) scatters in the lens. The sky
    // and cloud tops do not glow.
    vec3 e=min(raw*gain,vec3(48.));
    float white=smoothstep(1.1,3.6,lum(e));
    // Sunlit maple leaves and oxidised stone share the hue of warm
    // incandescent light. Only a narrow red tail or reflector should
    // scatter additional red into the adjoining pixels.
    // (On a real road the paint of a car never does: an orange one in the last sun lay
    // under a red haze, with red lines in its gaps. Else only what is as red as a lamp.)
    float deep=${real?'step(.95,max(tag,burns))*(1.-smoothstep(mix(.05,.164,burns),mix(.1,.47,burns),c.g/max(.001,c.r)))':'1.-smoothstep(.164,.47,c.g/max(.001,c.r))'};
    float red=smoothstep(.666,.987,c.r)*smoothstep(.356,.71,c.r-c.g)*deep;
    float open=smoothstep(.9834,.99977,texture2D(zBuffer,p).r);
    // Sun-lit, backlit canopy high in the frame also seeds the shafts, so a
    // closed crown with the sun behind it still streaks through the air.
    float crown=(1.-open)*smoothstep(.72,1.5,lum(c))*smoothstep(.5,.8,p.y)*woods;
    return vec4(e*white+vec3(1.,.049,.016)*red*1.72*gain,max(open*smoothstep(.333,.937,lum(c)),.45*crown));
  }
  void main(){
    vec2 t=px*.986;
    float g=exposureGain();
    gl_FragColor=.25*(tap(uv0-t,g)+tap(uv0+t,g)+tap(uv0+vec2(-t.x,t.y),g)+tap(uv0+vec2(t.x,-t.y),g));
  }
`
const scatter=/*glsl*/`
${(brief?'  uniform vec4 corto[5];\n':'')+veloGLSL}  // Lamps of lumi.js in view space (xyz, size) and their colour (rgb).
  uniform int haloCount;
${brief?'':'  uniform vec3 kino;\n'}  uniform vec4 haloAt[12],haloTone[12];
  uniform vec2 viewExtent,viewShift;
  uniform float haloAir;
  // Light a lamp scatters into this pixel's ray up to the first surface:
  // the integral of 1/r2 along a line is an angle over the distance.
  vec3 halos(vec2 uv){
    float a=textureLod(zBuffer,uv,0.).r;
    float far=lensClip.x/max(1e-6,1.-a+a*lensClip.x/lensClip.y);
    vec3 ray=vec3((uv*2.-1.+viewShift)*viewExtent,-1.);
    float stretch=length(ray);ray/=stretch;far*=stretch;
    vec3 sum=vec3(0.);
    for(int i=0;i<12;i++){
      if(i>=haloCount)break;
      vec3 at=haloAt[i].xyz;
      float t=dot(at,ray),h=2.*sqrt(max(0.,dot(at,at)-t*t))+haloAt[i].w; // drops throw light forward, so the halo keeps close to its lamp
      float angle=atan((far-t)/h)+atan(t/h);
      sum+=haloTone[i].rgb*max(0.,angle)/(h*(1.+h*.5))*exp(-max(0.,length(at)-40.)*.012);
    }
    return sum*haloAir;
  }
  void main(){
    vec2 h=vec2(smallPixel.x,0.),v=vec2(0.,smallPixel.y),uv=uv0;
    vec3 c=texture2D(bright,uv).rgb*.134;
    c+=.106*(texture2D(bright,uv+h*1.62).rgb+texture2D(bright,uv-h*1.62).rgb+
       texture2D(bright,uv+v*1.62).rgb+texture2D(bright,uv-v*1.62).rgb);
    c+=.077*(texture2D(bright,uv+(h+v)*1.45).rgb+texture2D(bright,uv-(h+v)*1.45).rgb+
       texture2D(bright,uv+(h-v)*1.45).rgb+texture2D(bright,uv-(h-v)*1.45).rgb);
    c+=.0335*(texture2D(bright,uv+h*4.).rgb+texture2D(bright,uv-h*4.).rgb+
       texture2D(bright,uv+v*4.).rgb+texture2D(bright,uv-v*4.).rgb);
    float acc=0.;
    vec2 ray=lightUV.xy-uv;
    float distance2=dot(ray*vec2(aspect,1.),ray*vec2(aspect,1.));
    if(lightUV.z>.3&&distance2<1.6){
      // Four neighbours start a quarter of a step apart and share their mean below: four times the steps for nothing. (Each with a start of its own, the grain
      // of the rays stood on the rear window against the low sun as a pattern of dots, for this picture has a quarter of the screen's points and is read once.)
      ivec2 four=ivec2(gl_FragCoord.xy);
      float t0=(float((four.x&1)+2*(four.y&1))+noise(vec2(four>>1)+.5))*.25-.5;
      int steps=airQuality<.746?10:airQuality<.87?14:18;
      float stride=18./float(steps);
      vec2 stepRay=ray/float(steps);
      vec2 sampleAt=uv+stepRay*(.63+t0);
      for(int i=0;i<steps;i++){
        float f=1.01-(float(i)+.5)*stride*.02;
        // A low sun often stands just above the frame. Taps past the edge
        // reuse the border row (the canopy there continues upward) and
        // fade out over a fifth of the screen.
        vec2 over=max(-sampleAt,sampleAt-1.);
        float mask=clamp(1.-max(over.x,over.y)*5.,0.,1.);
        acc+=textureLod(bright,clamp(sampleAt,smallPixel,1.-smallPixel),0.).a*f*mask;
        sampleAt+=stepRay;
      }
      acc*=.068*stride*(1.-smoothstep(.18,1.6,distance2));
      // Under a closed canopy the few gaps near the sun carry weak streaks:
      // lift them in forest, saturating so open clearings do not wash out.
      acc*=(1.+1.3*woods)/(1.+1.3*woods*clamp(acc*2.5,0.,1.));
    }
    acc-=dFdx(acc)*(float(int(gl_FragCoord.x)&1)-.5);acc-=dFdy(acc)*(float(int(gl_FragCoord.y)&1)-.5);
${brief?'':'    if(kino.y>0.)c*=smoothstep(.45,.75,(c.r-c.g)/max(c.r,1e-4));\n'}    if(haloCount>0)c+=halos(uv)*exposureGain()*10.75;
${brief?/*glsl*/`    // The light game adds up here, once for some thirty pixels of the screen, what its last pass (corto.js) lays over the picture: bloom, the glow
    // round what is bright, red lamps, and the warm rim the film draws round a glint.
    vec3 glow=texture2D(bright,uv).rgb/gain0;c/=gain0;
    c=vec3(1.,.968,.932)*(corto[4].w*c+.052*glow)+vec3(1.,.046,.009)*(.7*max(0.,c.r-8.*c.g)+.5*max(0.,glow.r-8.*glow.g))+vec3(.0475,.019,.008)*min(max(glow-.04,vec3(0.)),vec3(1.2));
`:''}    tenda=rainLens.w>.004?velo(uv):vec4(0.); // (the showers: pioggia.js)
    gl_FragColor=vec4(c,acc);
  }
`
// A centre-weighted log-average over a 16x9 grid of the resolved frame,
// blended with the previous value: a slow, eye-like adaptation.
// (what this pass adds up itself is no number read from a picture: there isnan() stays, on a Mac too. It draws one point.)
const rotto=machine.mac?'rotto':'nessuno'
const metering=/*glsl*/`
${machine.mac?'  bool rotto(float x){return isnan(x)||(floatBitsToUint(x)&0x7fffffffu)>=0x7f800000u;}\n':''}  uniform float weatherRain,vistaRate,cabina; // (the other passes declare it in their own head)
  // Does one see the sun's bit of sky there? Bright land beyond a kilometre counts as
  // open for the shafts, but the low sun must not burn through a snowy mountain.
  // Nineteen places over three degrees: behind a crown the glare breathes with the gaps between the twigs. (Five within the disc, asked anew
  // for each picture, switched the whole veil on and off from one picture to the next.)
  float vista(){
    if(lightUV.z<=.2)return 0.;
    float sum=0.;
    for(int i=0;i<19;i++){
      float n=float(i),r=i==0?0.:i<7?.0055:.0155,a=i<7?n*1.0472:n*.5236+.26;
      vec2 p=clamp(lightUV.xy+vec2(cos(a)/aspect,sin(a))*r,.002,.998);
      vec4 s=textureLod(accumulated,p,0.);
      sum+=(i<7?1.:.5)*smoothstep(.333,.937,lum(s.rgb))*${real?'(1.-smoothstep(.0012,.0026,s.a))':'smoothstep(.9834,.99977,textureLod(zBuffer,p,0.).r)'};
    }
    return sum/13.;
  }
  void main(){
    float s=0.,w=0.,ground=0.,sunny=0.;
    vec2 j=vec2(noise(vec2(elapsed*61.,3.)),noise(vec2(7.,elapsed*43.)))-.5;
    for(int y=0;y<9;y++)for(int x=0;x<16;x++){
      vec2 uv=(vec2(float(x),float(y))+.5+j)/vec2(16.,9.);
      vec2 o=(uv-vec2(.5,.45))*vec2(1.,1.4);
      float k=1.-.7*sat(dot(o,o)*2.6);
      // Expose for the subject, as a camera would: favour the lower two
      // thirds and nearly ignore open sky (history alpha ~0 at the far plane).
      vec4 a=textureLod(accumulated,uv,0.);
      k*=mix(.3,1.,1.-smoothstep(.58,.86,uv.y))*mix(.12,1.,smoothstep(.004,.03,a.a));
      // (What is nearer than two metres is the cabin, black for the most part: it counts as if it were gray, so that nobody opens the shutter for it.
      // cabina: how much brighter; 9 for hide and plastic, less for a cab of painted sheet, cockpit.js.)
      s+=log(max(lum(a.rgb)*(1.+cabina*smoothstep(.55,.68,a.a)),.004))*k;w+=k;
      // How much of the ground from 9 to 70 m ahead lies in the sun (grass, leaves and
      // asphalt have .05 there and more, in the shade a third of it).
      if(uv.y<.62&&a.a>.095&&a.a<.27){ground++;sunny+=smoothstep(.035,.055,lum(a.rgb));}
    }
    // (g: how far the upper stop may open. Slower than the gain, 5 s: at 70 mph the
    // shadows of single trees must not make the picture breathe.)
    vec2 now=vec2(s/w,ground>3.?(1.-smoothstep(.1,.42,sunny/ground))*(1.-.6*weatherRain):0.),last=texture2D(meterHistory,vec2(.5)).rg;
    if(${rotto}(now.r+now.g))now=vec2(autoKey,0.); // (a broken exposure would never come right again)
    float open=vista(),was=texture2D(meterHistory,vec2(.5)).b;
    if(${rotto}(open))open=0.;
    if(meterRate<1.&&!${rotto}(was))open=mix(was,open,vistaRate);
    gl_FragColor=vec4(meterRate>=1.||last.r==0.||${rotto}(last.r+last.g)?now:mix(last,now,vec2(meterRate,1.-pow(1.-meterRate,.54))),open,1.);
  }
`
const final=largoGLSL+/*glsl*/`
  // Debug taps (?optics=scene|veil|exposed and Optics.probe): stage values.
  vec3 dbgScene=vec3(0.),dbgVeil=vec3(0.),dbgExposed=vec3(0.);
  float dbgAdapted=1.;
  vec4 dbgParts=vec4(0.);
  // Exposure spans a fixed fraction of a second. Only the landscape and
  // asphalt streak past the car. Dynamic objects keep their own silhouettes.
`+sciaGLSL+(real?filmGLSL:'')+/*glsl*/`
  varying float seen0; // how much of the sun's disc is seen
${brief?'':'  uniform sampler2D lente;uniform vec2 lentePixel;uniform vec3 kino;\n'}  vec3 develop(vec2 uv){
    uv=lensBend(uv); // pioggia: refraction through drops on the lens
    vec4 sm=texture2D(accumulated,uv);
    vec3 c=sm.rgb;
    vec2 sceneUV=uv-jitter.xy;
    vec3 medium=aperture.x>0.?vec3(0.):nearby(sceneUV,sm.a);
    // The shutter (scia.js) for the ground that races past; what stands sharp gets the
    // last touch of sharpness instead.
    float mask=texture2D(mainColor,sceneUV).a;
    vec2 run=streak(uv,sm.a,sceneUV,mask);
    float whole=1.-smoothstep(.35,1.6,length(run));
    if(whole<1.)c=smear(uv,sm,run);
    if(whole>0.)c=mix(c,crisp(uv,sm.rgb,.62+.81*max(0.,1.-displayPixel.y/px.y)),whole);
    c=lensShade(rainSheets(c,uv,sm.a),uv); // pioggia
    vec2 off=uv-.5;
    float vig=dot(off,off);
    // No colour error of the lens: red and blue three pixels apart at the borders were
    // the first thing that looked soft on a large screen.
    vec2 p=smallPixel*.81;
    vec4 aura=texture2D(veil,uv);
    if(airQuality>.756){
      aura=aura*.4+(texture2D(veil,uv+p)+texture2D(veil,uv-p)+
        texture2D(veil,uv+vec2(-p.x,p.y))+texture2D(veil,uv+vec2(p.x,-p.y)))*.15;
    }
    vec3 glow=texture2D(bright,uv).rgb;
    // The bright pass is in exposed units: back to scene units here.
    float gainNow=exposureGain();
    aura.rgb/=gainNow;glow/=gainNow;
    // Red lamps only: the near-white sun and glints must not ring red.
    // (nor sunlit orange paint, which is at .15 to .25)
    float lightRed=max(0.,aura.r-aura.g)*(1.-smoothstep(${real?'.08,.15':'.3,.6'},aura.g/max(aura.r,1e-4)));
    float hot=max(0.,glow.r-glow.g)*(1.-smoothstep(${real?'.08,.15':'.3,.6'},glow.g/max(glow.r,1e-4)));
    vec2 ray=(uv-lightUV.xy)*vec2(aspect,1.);
    float d=length(ray);
    dbgScene=c;
    // Real roads: in the shade all light comes from the sky, so corners, feet
    // of walls and the ground under cars go darker there than in the sun.
    c*=1.-medium.x*${real?'mix(.94,.7,smoothstep(.07,.24,lum(c)*gainNow))'+(brief?'':'*(1.-.7*kino.x)'):'(.68+.08*woods)'};
    // Bounce light from sunlit autumn surfaces nearby: warm, dimmer in rain.
    // Not on the player's car: its paint mirrors those surfaces already, and
    // the extra tint turned silver and white into cream.
    c*=1.+medium.z*mix(vec3(.62,.4,.2),vec3(.3,.3,.3),weatherRain)*(1.-inside)*(1.-.4*dusk)*step(.39,mask)${brief?'':'*(1.-kino.x)'};
    // Wet air after rain holds a visible mist; overcast rain or snow has
    // no direct sun and therefore no shafts at all.
    float fog=(.165+.29*woods)*(1.-inside)*(.72+.28*dusk)*(1.-smoothstep(.3,.62,weatherRain))*(1.+.75*wetAir*(1.-weatherRain)+.6*dawn);
    vec3 sunTint=sunHue;
    float air=1.-smoothstep(.002,.392,sm.a);
    // Clear dry afternoon air carries little scattering haze: keep the shafts
    // for forest and dusk air, not a white wedge around the sun.
    // In forest the shafts must also cross the trunks and crowns in front.
    float beams=aura.a*(mix(.23,.62,woods)+(.77-.39*woods)*air)*fog*mix(.3,1.,max(dusk,woods*(1.-air)));
    float backlight=smoothstep(.525,.877,lum(c))*air;
    beams*=1.-.782*backlight;
    // Structured cloud: radial streaks smeared across open sky read as a
    // filter artefact. Keep the shafts on what stands in front of the sky.
    // On open sky the radial blur of an all-open mask is a flat wash: keep
    // only the forward lobe close to the sun.
    beams*=1.-air*(1.-.75*exp(-d*4.));
    // On real roads a high sun lights clear October air: less of a veil.
    float volume=${real?'beamKnee(medium.y)*(.112+.78*woods)*(1.-.25*dusk+.4*dawn)':'medium.y*(.112+.78*woods)*(1.-.25*dusk+.8*dawn)'};
    // The real skyline (real-far.js, alpha .97) already carries its own
    // aerial perspective: no screen-space veil or shafts on top of it.
    // (Near by, .97 is only the edge pixel of a falling leaf: black dots in the rays.)
    float farGrid=(1.-smoothstep(.004,.008,abs(mask-.97)))${real?'*(1.-smoothstep(.028,.042,sm.a))':''};
    beams*=(1.-farGrid)${real?'*.4':''};
    volume*=(1.-farGrid)*(1.-smoothstep(.397,.764,sm.a))*(1.-smoothstep(.3,.62,weatherRain))*(1.+.6*wetAir*(1.-weatherRain));
    // The shafts integrate at most 74 m of air. The sky table and aerial()
    // already hold the whole path's in-scatter: on open sky, and on terrain
    // past a few hundred metres, the 74 m term would only add milk. Keep
    // the forest's light through crown gaps against the sky.
    volume*=mix(mix(.25,1.,smoothstep(.045,.11,sm.a)),.35*woods*woods*exp(-d*3.5),1.-smoothstep(.0003,.003,sm.a));
    // Forward scattering: the shadow-mapped shafts under the canopy grow
    // toward a sun within ~25 degrees of view, even when the frame itself
    // shows no sky gap to streak from.
`+(real?'':/*glsl*/`    volume=min(volume*(1.+1.6*woods*exp(-d*2.6)*smoothstep(.75,.92,lightUV.z)),volume+.06);
`)+/*glsl*/`
    // The in-scattered veil is near-white gold, not the saturated sun tint.
    vec3 veilTint=${real?'veilTone(c,sunTint)':'mix(vec3(lum(sunTint)),sunTint,.65)'};
    dbgParts=vec4(volume,beams*(.3+exp(-d*3.35)*1.11),lum(.093*aura.rgb+.052*glow),medium.x);
    // In-scatter adds golden light. (On real roads no more than that: a beam that also
    // took some of what is behind it stood dark before a bright crown.)
    c=c${real?'':'*(1.-.5*volume)'}+veilTint*volume${real?'':'*.8'};
    // Real roads by day: streaks only close to the sun, and little veiling glare
    // from the clouds, both lay on the whole picture.
    c+=veilTint*beams*${real?'1.36*mix(.6,1.,dusk)*(.3*dusk':'(.3'}+exp(-d*3.35)*1.11);
    c+=vec3(1.,.968,.932)*(${real?'mix(.035,.093,max(dusk,weatherRain))':'.093'}*aura.rgb+.052*glow${brief?'':'*(1.-step(1e-4,kino.y))'})*(1.-.581*backlight);
${brief?'':`    if(kino.y>0.){
      vec2 q=lentePixel*.7;
      c=mix(c,(textureLod(lente,uv+q,0.).rgb+textureLod(lente,uv-q,0.).rgb+textureLod(lente,uv+vec2(-q.x,q.y),0.).rgb+textureLod(lente,uv+vec2(q.x,-q.y),0.).rgb)*.25,kino.y);
    }
`}    c+=vec3(1.,.046,.009)*(.482*lightRed+.347*hot);
    // Film halation: a faint warm-red bloom spreads from bright speculars
    // (glints on chrome, wet asphalt, the sun) through the emulsion.
    c+=vec3(.95,.38,.16)*.05*min(max(glow-.04,vec3(0.)),vec3(1.2))*(1.-.5*backlight);
    c+=vec3(.17,.18,.146)*hot*max(.0,c.r-.6);
    // Lens glare from the solar disc itself: a tight veiling aureole and a
    // faint horizontal streak, scaled by how much of the disc is unoccluded
    // sky in the bright pass (trees and cloud cut it).
    float seen=seen0;
    if(seen>0.){
      float streak=exp(-abs(ray.y)*260.)*exp(-abs(ray.x)*5.);
      // Glare in scene units, so it scales with the sun, not the exposure:
      // a bright core a few disc radii wide and a broad, faint veil.
      // Six-bladed iris: diffraction spikes from the polygonal stop, thin
      // and fading as 1/r, slowly turning with the view so they never sit
      // as a fixed overlay.
      float ang=atan(ray.y,ray.x)*3.+.35;
      float spike=pow(abs(cos(ang)),180.)*(.035/(d*40.+1.))*(1.-smoothstep(.02,.35,d));
`+(real?/*glsl*/`      // A sun just above the hills is still a thousand times brighter than the sky:
      // on film it is no neat disc, it burns out three degrees round it and spills
      // over the edge of the hill. In a wood it only flickers, so less there.
      float low=smoothstep(.5,1.,dusk)*(1.-.7*woods);
      c+=sunTint*seen*(mix(.45*(1.-.6*dusk),23.,low)*exp(-d*mix(30.,24.,low))+mix(.1*(1.-.6*dusk),.57,low)*exp(-d*mix(7.,6.,low))+(1.-.6*dusk)*(.06*streak+spike*(1.-.5*woods)));
`:/*glsl*/`      c+=sunTint*seen*(.45*exp(-d*30.)+.1*exp(-d*7.)+.06*streak+spike*(1.-.5*woods));
`)+/*glsl*/`
    }
    dbgVeil=c-dbgScene;
    float adapted=gain0/max(exposure,1e-6);
    dbgAdapted=adapted;
    c=max(c,vec3(0.))*gain0*whiteBalance;
    dbgExposed=c;
`+(real?/*glsl*/`    // Scene-linear from here (mid grey ~.18): colour, vignette, film.
    // (mask: leaves carry 2 and more there, and past sixty metres most of what glows is leaves)
    c=film(filmColour(c)*(1.033-vignette*vig),step(mask,1.99)*smoothstep(.1,.145,sm.a));
`:/*glsl*/`    // Scene-linear from here (mid grey ~.18). Saturation and vignette act on
    // linear light; the tone curve maps luminance and keeps the hue.
    c=mix(vec3(lum(c)),c,saturation*(1.006-.091*weatherRain));
    c*=1.033-vignette*vig;
    // Filmic curve on luminance: almost linear through the shade (open
    // shade keeps its detail), slope .87 at black, a long shoulder that
    // reaches white only far above the sky, so cloud tops and the sky
    // beside the sun keep gradient. filmContrast steepens the midtones.
    float y=max(lum(c),1e-6);
    float x=y*pow(y/.18,filmContrast-1.);
    float t=x*(.8015*x+.8745)/(x*(.7978*x+.8582)+1.);
    c*=t/y;
    // A channel past white desaturates toward it, as film does, only near
    // the clip: blue sky keeps its saturation.
    float peak=max(c.r,max(c.g,c.b));
    if(peak>1.){
      float l=min(lum(c),.98);
      c=min(mix(vec3(l),c,(1.-l)/max(.001,peak-l)),vec3(1.));
    }
`)+/*glsl*/`    // Display encoding (sRGB transfer).
    c=max(c,vec3(0.));
${p3?'    c=largo(min(c,vec3(1.)));\n':''}    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    // Fine moving grain, strongest in the midtones, plus the static dither.
    float gy=lum(c);
    float g=noise(gl_FragCoord.xy+fract(elapsed*7.31)*vec2(127.,61.))+noise(gl_FragCoord.yx*1.37+fract(elapsed*3.17)*vec2(43.,97.))-1.;
    c+=filmGrain*g*(.35+gy*(1.-gy)*2.6);
    c+=.0045*(noise(gl_FragCoord.xy)-.5);
    return c;
  }
`
// False colour for ?optics=: log2 luminance in 1-EV bands, 0 EV (=1.0) white.
const debugMain=mode=>/*glsl*/`
  vec3 evColour(float y){
    float ev=clamp(log2(max(y,1e-4))+6.,0.,8.);
    vec3 band[9];band[0]=vec3(.1,0.,.2);band[1]=vec3(.2,0.,.6);band[2]=vec3(0.,.2,.9);band[3]=vec3(0.,.6,.7);
    band[4]=vec3(0.,.7,.2);band[5]=vec3(.6,.8,0.);band[6]=vec3(1.,.7,0.);band[7]=vec3(1.,.2,0.);band[8]=vec3(1.);
    int i=int(floor(ev));float f=fract(ev);
    vec3 a=band[i],b=band[min(i+1,8)];
    return mix(a,b,f*.25)*(1.-.4*step(.95,f));
  }
  void main(){
    vec3 o=develop(uv0);
    ${mode==='scene'?'o=evColour(lum(dbgScene));':mode==='exposed'?'o=evColour(lum(dbgExposed));':mode==='veil'?'o=dbgVeil*4.;':''}
    gl_FragColor=vec4(o,1.);
  }
`
const finalMain=/*glsl*/`void main(){gl_FragColor=vec4(develop(uv0),1.);}`
// Optics.probe: one column per probe point, rows: scene, veil, exposed, out, (adapted, meter, depth, tag).
const probeMain=/*glsl*/`
  uniform vec2 probeAt[16];
  void main(){
    int i=int(gl_FragCoord.x),row=int(gl_FragCoord.y);
    vec2 at=probeAt[0];
    for(int k=0;k<16;k++)if(k==i)at=probeAt[k];
    vec3 o=develop(at);
    vec4 r=row==0?vec4(dbgScene,dbgParts.x):row==1?vec4(dbgVeil,dbgParts.y):row==2?vec4(dbgExposed,dbgParts.z):row==3?vec4(o,dbgParts.w):
      vec4(dbgAdapted,texture2D(meter,vec2(.5)).r,texture2D(accumulated,at).a,texture2D(mainColor,at-jitter.xy).a);
    gl_FragColor=r;
  }
`

// Route every mainColor/zBuffer lookup through inScene(), so the scene
// target can stay allocated at its largest size while the viewport changes.
export function scenic(src){
  const re=/\b(texture2D|textureLod|texture)\(\s*(mainColor|zBuffer)\s*,/g
  let out='',last=0,m
  while((m=re.exec(src))){
    let i=re.lastIndex,depth=0
    const start=i
    for(;i<src.length;i++){
      const ch=src[i]
      if(ch==='(')depth++
      else if(ch===')'){if(depth===0)break;depth--}
      else if(ch===','&&depth===0)break
    }
    out+=src.slice(last,start)+'inScene('+src.slice(start,i)+')'
    last=i
  }
  return out+src.slice(last)
}
function surface(hdr=false){
  return new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType})
}
// The resolved picture (half float, depth code in alpha) and what the resolve remembers of each pixel.
function memory(){
  const t=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,stencilBuffer:false,type:T.HalfFloatType})
  t.textures[1].type=T.UnsignedByteType
  return t
}
export class Optics{
  constructor(target,u){
    this.previous=memory()
    this.current=memory()
    this.localAir=surface()
    this.previousAir=surface()
    this.light=surface(true)
    this.scatter=memory();this.scatter.textures[1].type=T.HalfFloatType // (the second picture: the showers in the distance, pioggia.js)
    this.projection=new M()
    this.oldVP=new M()
    this.skyRay=new M()
    this.oldBody=new M()
    this.tmp=new M()
    this.valid=false
    this.cycle=0
    const unit=value=>({value})
    this.u={memory:unit(this.previous.textures[1]),resolving:unit(new T.Vector4(3.6,8,20,1.25)),carCount:unit(0),carHere:unit(new T.Vector4()),carUp:unit(new V3(0,1,0)),carAt:unit(Array.from({length:6},()=>new T.Vector4())),carFlow:unit(Array.from({length:6},()=>new M())),mainColor:unit(target.texture),zBuffer:unit(target.depthTexture),accumulated:unit(this.previous.texture),
      px:unit(new V2()),sceneScale:unit(new V2(1,1)),displayPixel:unit(new V2()),jitter:unit(new T.Vector4(0,0,0,0)),smallPixel:unit(new V2()),worldFlow:unit(new M()),bodyFlow:unit(new M()),wheelFlow:unit(new M()),skyFlow:unit(new M()),
      localAir:unit(this.localAir.texture),previousAir:unit(this.previousAir.texture),airPixel:unit(new V2()),
      clipNear:unit(.2),clipFar:unit(6600),viewExtent:unit(new V2()),lightView:unit(new V3()),viewToLight:unit(new M()),
      shadeDepth:u.shadeDepth,shadeLast:u.shadeLast,shadeHistory:u.shadeHistory,shadeRoll:u.shadeRoll??unit(new V2()),viewToPreviousLight:unit(new M()),
      weatherRain:u.rainCloud,wetAir:u.damp??unit(0),framePhase:unit(0),dentro:unit(0),airQuality:unit(1),viewShift:unit(new V2()),canopySample:u.canopySample??unit(new V2()),
      bright:unit(this.light.texture),veil:unit(this.scatter.texture),dusk:u.dusk,elapsed:u.clock,inside:u.under,
      aperture:unit(new T.Vector4()),lensClip:unit(new V2(.2,6600)),sampleMix:unit(0),carry:unit(0),shutter:unit(0),woods:u.forest,aspect:unit(1),lightUV:unit(new V3()),sunHue:unit(new V3(1,.82,.562)),dawn:u.dawn??unit(0),
      haloCount:unit(0),haloAt:unit(Array.from({length:12},()=>new T.Vector4())),haloTone:unit(Array.from({length:12},()=>new T.Vector4())),haloAir:unit(0),
      exposure:unit(real?.585:.45),whiteBalance:unit(new V3(1,1,1)),filmContrast:unit(1.22),saturation:unit(real?filmSet.saturation:1.3),
      knee:unit(.70),vignette:unit(.30),filmGrain:unit(0),
      lente:unit(null),lentePixel:unit(new V2()),kino:unit(new V3()),
      cabina:u.cabina??=unit(9),meter:unit(null),meterHistory:unit(null),meterRate:unit(1),vistaRate:unit(1),autoKey:unit(-1.31),keyShift:unit(0),snowCover:u.snowCover??unit(0),autoStrength:unit(.75),autoLow:unit(.8),autoHigh:unit(real?5.6:3)}
    Object.assign(this.u,lensUniforms,veliUniforms) // pioggia; the smoke of a crash
    if(real)Object.assign(this.u,raggiUniforms(u))
    // Partial adaptation (strength .75, as the eye): snowfields stay
    // brighter and deep forest darker than the metered mean, instead of
    // every scene settling on the same grey.
    // Real roads get .38 EV more than the old one: a daylight picture then
    // averages .15 to .21 on screen, as photographs of such roads do.
    // Two 1x1 half-float cells ping-pong the adapted log luminance.
    const cell=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false,type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.meters=[cell(),cell()]
    this.u.meter.value=this.meters[0].texture
    this.u.meterHistory.value=this.meters[1].texture
    this.sun=u.sun.value;this.key=u.keyLight
    this.shadowVP=u.shadeVP.value
    this.lastShadowVP=u.shadeLastVP?.value??this.shadowVP
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    // (the short pass twice: the code for rain on the lens and sheets in the air makes it a
    // third slower on a small chip, on a dry day too)
    if(brief)this.u.corto=cortoUniforms.corto
    this.u.cortina.value=this.scatter.textures[1]
    const last=brief?lookUp+cortoGLSL+finalMain:applyAir+lensGLSL+final+(debugMode?debugMain(debugMode):finalMain)
    const all=[brief?joins+'void main(){gl_FragColor=resolveScene();}':applyAir+joins+iris,isolate,scatter,last,airPass,...brief?[lensGLSL+last]:[]].map((glsl,i)=>{
      const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:this.u,defines:i===5?{PIOGGIA:1}:{},
        vertexShader:i===3||i===5?corners(true):vert,fragmentShader:scenic(common+glsl)})
      const pass=new T.Mesh(geometry,mat)
      pass.frustumCulled=false
      return pass
    })
    this.passes=all.slice(0,5);this.wetFilm=all[5]
    // (photographs with an open aperture: a program of its own in the light game, made when the first one is taken)
    if(brief)this.lens=()=>{const m=all[0].material.clone();m.uniforms=this.u;m.fragmentShader=scenic(common+applyAir+joins+iris);const p=new T.Mesh(geometry,m);p.frustumCulled=false;return p}
    if(brief)this.plate=new Lastra(this.u,vert,common+'uniform float weatherRain;'+filmGLSL,geometry)
    this.meterPass=new T.Mesh(geometry,new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:this.u,
      vertexShader:vert,fragmentShader:scenic(common+metering)}))
    this.meterPass.frustumCulled=false
    this.meterTime=undefined
    this.tools=real&&!brief?{common,vert,scenic,geometry,raw:target.texture}:null;this.sceneLight=u
  }
  resize(w,h,quality=1,outW=w,outH=h,W=w,H=h){
    // Effect buffers follow the allocated (largest) size, not the live
    // viewport, so a dynamic-resolution step never reallocates them.
    this.u.sceneScale.value.set(w/W,h/H)
    const scale=quality>1.2?1.54:quality>1.05?1.94:quality>=.96?2.45:quality>=.75?2.95:3.47
    // At most 1920 px wide (Strada: 2560): the bilateral upsample in applyAir hides it,
    // and the cost no longer grows with Cinematic supersampling.
    const airScale=Math.max(scale,W/(real?1920:2560))
    const aw=Math.max(2,Math.ceil(W/airScale)),ah=Math.max(2,Math.ceil(H/airScale))
    this.u.airQuality.value=quality
    this.u.airPixel.value.set(1/aw,1/ah)
    this.localAir.setSize(aw,ah);this.previousAir.setSize(aw,ah)
    const stride=quality>1.2?2.85:quality>1.05?3.46:4
    const sw=Math.max(2,Math.ceil(W/stride)),sh=Math.max(2,Math.ceil(H/stride))
    this.u.px.value.set(1/w,1/h)
    this.u.displayPixel.value.set(1/outW,1/outH)
    this.u.jitter.value.set(0,0,0,0)
    // The smaller the scene, the more places the lattice has and the more frames count:
    // both measured against true pictures of a drive (reconstruct.js).
    const small=outH/h,need=8*small**2
    this.places=need<10?offsets:finer.find(p=>p.length>=need-2)??finer[finer.length-1]
    // (The light game takes a broader kernel, the broader the fewer points there are. With 3.6 its hard leaf edges stood as single dots: a twentieth less
    // error and flicker, a tenth less of what is not there at all, at 55, 67, 75 and 100 % of the screen's side)
    this.u.resolving.value.set(lite?3/Math.max(1,small)**.6:3.6,clamp(1.5*small**1.4,.8,4),8,clamp(57/small,30,80))
    this.u.smallPixel.value.set(1/sw,1/sh)
    // History lives on the display grid; a viewport-only scale step keeps it.
    const moved=this.previous.width!==outW||this.previous.height!==outH
    for(const a of [this.previous,this.current])a.setSize(outW,outH)
    for(const a of [this.light,this.scatter])a.setSize(sw,sh)
    if(moved)this.valid=false
    if(this.tools){
      // The light goes round the things in a picture of 1920 points at the most.
      const on=this.lume=this.kino&&quality>=.96,lw=Math.min(1920,Math.ceil(W/2))
      if(on){this.luce??=new Luce(this,this.sceneLight,this.tools);this.luce.resize(lw,Math.ceil(lw*H/W))}
      this.luce?.set(on?1:0)
      if(this.kino){this.bagliore??=new Bagliore(this,this.tools);this.bagliore.resize(outW,outH);this.u.lentePixel.value.set(4/outW,4/outH)}
    }
  }
  // (what warmup.js links before the start with all the others)
  extra(){const l=this.luce,b=this.bagliore;return [l?.gather,l?.source,l?.calm,b?.first,b?.down,b?.up].filter(Boolean)}
  // Both together: ?kino=0 or game.optics.kino=false and a new size leave them out.
  kino=!/[?&]kino=0\b/.test(globalThis.location?.search??'')
  // Nearest lamps (lumi.js) for the halos: world to view, once a frame.
  lampHalos(cam){
    const u=this.u,h=this.lumi?.halos,level=this.lumi?.u.lumiRect.value.w??0,n=level>.004?h.count.value:0
    const wet=Math.max(u.weatherRain.value,.6*u.wetAir.value,.5*u.dawn.value)
    u.haloCount.value=n;u.haloAir.value=level*(.008+.034*wet)
    let near=0
    for(let i=0;i<n;i++){
      const a=h.at.value[i],v=(this.lampV??=new V3()).set(a.x,a.y,a.z).applyMatrix4(cam.matrixWorldInverse)
      near+=1-smooth(25,80,v.length())
      u.haloAt.value[i].set(v.x,v.y,v.z,a.w);u.haloTone.value[i].copy(h.tone.value[i])
    }
    // What the meter should aim at. A dry sunset a little darker than the day. In rain
    // with a low sun there is no sun to look at and the grass went black: half a stop
    // more, but not among lamps and lit windows (near: how many), they carry the picture
    // themselves. The road is a third of what the meter sees and darker than the wood:
    // without the last term it would lift everything else.
    if(real){
      const snow=u.snowCover.value,rain=u.weatherRain.value,wet=Math.max(rain,Math.min(1,u.wetAir.value)),a=u.dusk.value
      const lift=(1-snow)*(u.keyLift?.value??.42)*rain*clamp((a-.3)/.7,0,1)*Math.max(0,1-near/4)
      u.keyShift.value=-.12*a+lift-.13*(1-snow)*(1-.5*wet)
      u.autoHigh.value=5.6*Math.exp(lift*u.autoStrength.value) // there the gain stands at its upper stop
    }
  }
  // Where in its pixel this frame samples the scene. A refined still may take any number
  // of samples: a sequence that is even after every one of them.
  lattice(k,still){
    if(still)return [(k*.7548776662+.5)%1-.5,(k*.569840291+.5)%1-.5]
    const list=this.places??offsets
    return list[k%list.length]
  }
  // Compute reprojection on the CPU in double precision. This is important
  // for the last few kilometres where the global coordinates are large.
  expose(cam,car,time,reset,still,motion,sample=0,lens=null){
    const u=this.u,dt=time-this.time
    // (The way of everything since the last frame is exact for any step of time: a pause
    // of a third of a second is no cut.)
    const continuous=this.valid&&!reset&&dt>0&&dt<.34&&!still
    this.time=time
    u.aspect.value=cam.aspect
    this.lampHalos(cam)
    if(this.tools){
      // (y: the share of the light the lens spreads. In rain and haze less: there the air does it, and the black of a wet rock went grey.
      // x: how much luce.js takes over from the contact shade of air.js. A closed sky lights from everywhere: a third less of the one, more of the other.)
      const wet=Math.max(u.weatherRain.value,u.snowCover.value),air=Math.max(u.weatherRain.value,.6*u.wetAir.value,u.dawn.value)
      u.kino.value.set(this.lume?1-.55*wet:0,this.bagliore&&this.kino?.05+.02*u.dusk.value-.025*air:0,0)
      this.luce?.set(this.lume?1-.34*wet:0)
    }
    // Colour of the light the air scatters: the sun's own on a real road.
    const k=real&&this.key?.value,a=u.dusk.value
    if(k)u.sunHue.value.copy(k).divideScalar(Math.max(k.x,1e-3))
    else u.sunHue.value.set(1,mix(.82,.497,a),mix(.562,.238,a))
    const v=u.lightUV.value.copy(this.sun).transformDirection(cam.matrixWorldInverse)
    u.lightView.value.copy(v)
    u.clipNear.value=cam.near;u.clipFar.value=cam.far
    u.lensClip.value.set(cam.near,cam.far)
    u.viewExtent.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
    u.viewToLight.value.multiplyMatrices(this.shadowVP,cam.matrixWorld)
    u.viewToPreviousLight.value.multiplyMatrices(this.lastShadowVP,cam.matrixWorld)
    if(real)aimRays(u,cam,car,time)
    // In a perspective depth buffer reciprocal distance is affine in z.
    // Approximate a tapered equal-area aperture cell without reconstructing
    // positions in world coordinates near the end of the road.
    if(still&&lens?.radius>0){
      const size=.164*lens.radius/(u.px.value.y*u.viewExtent.value.y)
      const phase=sample*1.019
      u.aperture.value.set(size*(1/cam.near-1/cam.far),size*(1/cam.far-1/lens.focus),Math.cos(phase),Math.sin(phase))
    }else u.aperture.value.set(0,0,0,0)
    u.sampleMix.value=sample/(sample+1)
    u.framePhase.value=continuous?this.cycle%32:sample
    u.canopySample.value.fromArray(coverage[sample%coverage.length])
    if(still&&sample>7)u.canopySample.value.x+=(sample>>3)*.618034%1/8 // (from the ninth on between the dots of the first eight, lens.js)
    const jitter=u.jitter.value
    jitter.set(0,0,jitter.x,jitter.y)
    if(!still||sample>0){
      const xy=this.lattice(still?sample:this.cycle++,still)
      const e=cam.projectionMatrix.elements
      jitter.x=xy[0]*u.px.value.x;jitter.y=xy[1]*u.px.value.y
      e[8]+=xy[0]*2*u.px.value.x
      e[9]+=xy[1]*2*u.px.value.y
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    }
    // The asymmetric frustum in the garage and finish view must also
    // displace AO, shaft origins and light glints. Include the TAA shift.
    u.viewShift.value.set(cam.projectionMatrix.elements[8],cam.projectionMatrix.elements[9])
    const proximity=-v.z
    v.applyMatrix4(cam.projectionMatrix)
    v.set(v.x*.5+.5,v.y*.5+.5,proximity)
    const vp=this.projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const inv=this.tmp.copy(vp).invert()
    u.carry.value=continuous?clamp(.798-3.23*Math.max(0,dt-1/60),.46,.798):u.sampleMix.value
    u.shutter.value=continuous&&motion?clamp(exposure(dt)/dt,.01,.3):0
    // Eye-like adaptation: 2.7 s time constant while driving, instant
    // after a cut, in photo mode and in still captures. (At 1.5 s it went by a quarter
    // of a stop a second where NY-73 dives into the wood at 70 mph, and one saw it.)
    u.meterRate.value=continuous?1-Math.exp(-dt/2.7):1
    u.vistaRate.value=continuous?1-Math.exp(-dt/.1):1
    // Sky is a direction, not a point attached to the far plane. Drop
    // both view translations and retain only rotation, FOV and TAA phase.
    const ray=this.skyRay.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse)
    const m=ray.elements
    m[3]=m[7]=m[11]=m[15]=0
    u.skyFlow.value.multiplyMatrices(this.oldVP,ray)
    u.worldFlow.value.multiplyMatrices(this.oldVP,inv)
    // (The shell with all that hangs on it, the cockpit too, rolls, dives and lifts on its springs inside the car. With the car's own way its past lay a
    // little beside it, and letters and slats never came to rest.)
    const own=(car.shell??car).matrixWorld
    u.bodyFlow.value.copy(own).invert().multiply(inv).premultiply(this.oldBody).premultiply(this.oldVP)
    // (The steering wheel turns in the cabin: its own way, cockpit.js ruota, alpha .06. With the way of the shell its spokes stood twice, half transparent.)
    u.dentro.value=this.posto?.root.visible?1:0 // (reconstruct.js)
    const giro=this.posto?.root.visible?this.posto.ruota:null
    if(giro)u.wheelFlow.value.copy(giro).multiply(inv).premultiply(this.oldVP);else u.wheelFlow.value.copy(u.bodyFlow.value)
    this.follow(cam,inv)
    {const r=(car.shell?.geometry?.boundingSphere?.radius??2.7)+.9,v=this.carV.setFromMatrixPosition(car.matrixWorld).applyMatrix4(cam.matrixWorldInverse);u.carHere.value.set(v.x,v.y,v.z,1/(r*r));const e=car.matrixWorld.elements;u.carUp.value.set(e[4],e[5],e[6]).transformDirection(cam.matrixWorldInverse)}
    // (how fast the camera goes, metres a second, evened out over some ten pictures: corto.js)
    if(brief){const e=cam.matrixWorld.elements,o=this.stood??=new V3(e[12],e[13],e[14]),v=continuous?Math.hypot(e[12]-o.x,e[13]-o.y,e[14]-o.z)/dt:0;o.set(e[12],e[13],e[14]);this.pace=continuous?mix(this.pace||0,Math.min(v,99),.1):0;cortoFrame(u,this.pace)}
    this.oldVP.copy(vp);this.oldBody.copy(own)
    this.valid=!still
  }
  // The nearest cars on the road (renderer.js: this.cars): where each of them stood a
  // frame ago. Taken for part of the landscape, a car ahead was drawn from the wrong
  // place of the history in every frame, rough and with a trail.
  follow(cam,inv){
    const {carAt,carFlow,carCount}=this.u,was=this.carWas??=new WeakMap(),v=this.carV??=new V3()
    let n=0
    for(const car of this.cars??[]){
      if(n>=6)break
      if(!car)continue // (a car of the far line has no body, fila.js)
      const now=car.matrixWorld,old=was.get(car)
      if(!old){was.set(car,now.clone());continue}
      carFlow.value[n].copy(now).invert().premultiply(old).multiply(inv).premultiply(this.oldVP)
      const r=(car.shell?.geometry?.boundingSphere?.radius??2.7)+.5
      v.setFromMatrixPosition(now).applyMatrix4(cam.matrixWorldInverse)
      carAt.value[n++].set(v.x,v.y,v.z,1/(r*r))
      old.copy(now)
    }
    carCount.value=n
  }
  // Debug: stage values of the last frame at up to 16 screen points (uv 0..1,
  // y up). Rows: scene before post, veil/glare added, exposed (pre curve),
  // display output, and [adapted gain, metered log lum, depth code, tag].
  probe(r,points){
    if(!this.probePass){
      this.u.probeAt={value:Array.from({length:16},()=>new V2())}
      this.probePass=new T.Mesh(this.passes[0].geometry,new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:this.u,
        vertexShader:corners(true),fragmentShader:scenic(common+applyAir+lensGLSL+final+probeMain)}))
      this.probePass.frustumCulled=false
      this.probeTarget=new T.WebGLRenderTarget(16,5,{depthBuffer:false,stencilBuffer:false,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    }
    points.slice(0,16).forEach((p,i)=>this.u.probeAt.value[i].set(p[0],p[1]))
    this.u.accumulated.value=this.previous.texture
    r.setRenderTarget(this.probeTarget);r.render(this.probePass,this.camera);r.setRenderTarget(null)
    const px=new Float32Array(16*5*4)
    r.readRenderTargetPixels(this.probeTarget,0,0,16,5,px)
    const row=(j,i)=>Array.from(px.slice(4*(j*16+i),4*(j*16+i)+3)).map(v=>+v.toFixed(4))
    const Y=c=>+(.31*c[0]+.565*c[1]+.125*c[2]).toFixed(4)
    return points.slice(0,16).map((p,i)=>{const s=row(0,i),e=row(2,i),o=row(3,i),m=Array.from(px.slice(4*(64+i),4*(64+i)+4))
      const part=j=>+px[4*(j*16+i)+3].toFixed(4)
      return {at:p,volume:part(0),beams:part(1),bloom:part(2),ao:part(3),scene:s,Yscene:Y(s),veil:row(1,i),Yveil:Y(row(1,i)),exposed:e,Yexp:Y(e),out:o,adapted:+m[0].toFixed(3),meter:+m[1].toFixed(3),depth:+m[2].toFixed(4),tag:+m[3].toFixed(3)}})
  }
  // The last pass of this moment: in the light game with the rain's code only where it does something.
  get film(){
    const u=this.u
    return this.wetFilm&&(u.lensRain.value.x>0||u.rainLens.value.w+u.steamTone.value.w>.004)?this.wetFilm:this.passes[3]
  }
  // hold: the picture is finished but for its way to the screen; show() does that in a turn of its own (main.js).
  finish(r,hold=false){
    const [drive,isolate,scatter,,air]=this.passes,filter=brief&&this.u.aperture.value.x>0?this.photo??=this.lens():drive
    this.plate?.update(r,this.camera)
    this.u.previousAir.value=this.previousAir.texture
    r.setRenderTarget(this.localAir);r.render(air,this.camera)
    this.u.localAir.value=this.localAir.texture
    this.u.accumulated.value=this.previous.texture
    this.u.memory.value=this.previous.textures[1]
    r.setRenderTarget(this.current);r.render(filter,this.camera)
    // Meter the resolved frame into the spare cell, then make it current.
    const [cellNow,cellLast]=this.meters
    this.u.accumulated.value=this.current.texture
    this.u.meterHistory.value=cellNow.texture
    r.setRenderTarget(cellLast);r.render(this.meterPass,this.camera)
    this.meters=[cellLast,cellNow]
    this.u.meter.value=cellLast.texture
    this.u.accumulated.value=this.previous.texture
    // Defocused headlamps should not grow a sharp second image at the
    // last lens position. Extract glare from the integrated exposure.
    const main=this.u.mainColor.value
    const live=(this.liveScale??=new V2()).copy(this.u.sceneScale.value)
    if(this.u.aperture.value.x>0){this.u.mainColor.value=this.current.texture;this.u.sceneScale.value.set(1,1)}
    r.setRenderTarget(this.light);r.render(isolate,this.camera)
    this.u.mainColor.value=main;this.u.sceneScale.value.copy(live)
    r.setRenderTarget(this.scatter);r.render(scatter,this.camera)
    if(this.u.kino.value.y>0)this.u.lente.value=this.bagliore.draw(r,this.current.texture,this.current.width,this.current.height)
    this.u.accumulated.value=this.current.texture;this.u.memory.value=this.current.textures[1]??null // (the last pass may ask how far a point has settled)
    if(!hold)this.show(r)
    const tmp=this.previousAir
    this.previousAir=this.localAir;this.localAir=tmp
    const prev=this.previous
    this.previous=this.current;this.current=prev
  }
  // over: what lies on the finished picture in the same pass (rain and spray of the light game, sopra.js)
  show(r){r.setRenderTarget(null);r.render(this.film,this.camera);this.over?.paint(r)}
}

// Scia: the shutter of the driving camera, and the last touch of sharpness.
//
// A game at 60 pictures a second needs no long exposure: the eye follows the road
// ahead, the signs and the trunks, and a smear there is only a loss. So the shutter
// is a short one (about 1/600 s, a tenth of a picture), what moves less than a
// pixel or two in that time stays untouched, and only the ground that races past
// close to the car draws a short streak, as on a photograph from a moving car.
// The taps lie less than two pixels apart, so they need no noise to hide them:
// the old smear showed the pattern of its samples as a cross hatch on the grass.
//
// Needs from the caller (optics.js): accumulated (colour, depth code in alpha),
// mainColor (tag in alpha), worldFlow, jitter, displayPixel, shutter, sat(),
// toClip(), exposureGain().
import {real} from './route.js'
import {rich} from './leggero.js'

// (Seconds; a machine that draws thirty pictures a second leaves the shutter open for half as long again: there the ground jumps by a metre from one picture to the next.)
export const exposure=dt=>.0017*Math.min(1.5,Math.sqrt(Math.max(1,dt*60)))
const longest=.0085 // share of the picture's height
const strisce=/*glsl*/`
  // Way of the picture during the exposure at this pixel, in display pixels.
  // Cars, the driver's hands and the sky have none: they are followed or stand still.
  vec2 streak(vec2 uv,float code,vec2 sceneUV,float tag){
    if(shutter<=0.||code<=.03||tag<=.955)return vec2(0.);
    vec4 q=worldFlow*toClip(sceneUV,1.-code*code*.3156167);
    if(q.w<=.001)return vec2(0.);
    vec2 go=(uv-q.xy/q.w*.5-.5-jitter.zw)/displayPixel*shutter;
    float len=length(go);
    // Nothing below a pixel and a half, and a soft end, so that it never becomes a smear.
    float most=${longest.toFixed(4)}/displayPixel.y,run=max(0.,len-1.5);
    run/=1.+run/most;
    return go*(run/max(len,1e-4));
  }
  vec3 smear(vec2 uv,vec4 own,vec2 go){
    float len=length(go);
    if(len<.35)return own.rgb;
    // Taps out to one and a half times the own half length: something nearer that
    // passes in front has a longer streak and may reach this pixel.
    float n=min(10.,ceil(len*.85)+1.);
    vec4 sum=vec4(own.rgb,1.);
    vec2 way=go*displayPixel*1.5;
    for(float i=0.;i<10.;i++){
      if(i>=n)break;
      float t=(i+.5)/n-.5;
      vec2 at=uv+way*t;
      vec4 a=textureLod(accumulated,at,0.);
      // Length of a streak goes with one over the distance, the depth code with its root.
      float reach=a.a/max(own.a,1e-3);reach*=reach;
      float w=abs(t)*3.<=(reach>1.12?min(reach,1.5):1.)?1.:0.;
      // The car stands still in the picture: none of it may leak into the road beside it.
      w*=step(.955,textureLod(mainColor,at-jitter.xy,0.).a);
      sum+=vec4(a.rgb,1.)*w;
    }
    return mix(own.rgb,sum.rgb/sum.a,smoothstep(.35,1.6,len));
  }
`
// The light game with the rich materials (corto.js) has its own sharpening. Plain, on weak chips, nothing smears.
export const strisciaGLSL=rich?strisce:''
export const sciaGLSL=strisce+/*glsl*/`  // Contrast-adaptive sharpening of the resolved frame. Fine texture gets more,
  // a strong edge (a wire or a branch before the sky) next to nothing, and no
  // value may leave the range of its neighbours by more than a few percent of it:
  // no bright rim along the ridge, no dark one round the clouds.
  vec3 crisp(vec2 uv,vec3 c,float amount){
    vec2 h=vec2(displayPixel.x,0.),v=vec2(0.,displayPixel.y);
    float g=exposureGain()*1.6;
    vec3 n=texture2D(accumulated,uv+v).rgb,s=texture2D(accumulated,uv-v).rgb,e=texture2D(accumulated,uv+h).rgb,w=texture2D(accumulated,uv-h).rgb;
    vec3 C=c/(1.+c*g);
    n/=1.+n*g;s/=1.+s*g;e/=1.+e*g;w/=1.+w*g;
    vec3 lo=min(C,min(min(n,s),min(e,w))),hi=max(C,max(max(n,s),max(e,w))),span=hi-lo;
    float contrast=max(span.r,max(span.g,span.b))*g;
    float k=amount*mix(1.,.16,smoothstep(.12,.5,contrast));
    vec3 o=C+(C-(n+s+e+w)*.25)*k;
    vec3 room=span*mix(.3,.02,smoothstep(.1,.42,contrast));
    o=clamp(o,max(lo-room,vec3(0.)),min(hi+room,vec3(.995)/g));
    return o/max(1.-o*g,vec3(1e-3));
  }
`

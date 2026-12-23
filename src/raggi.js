import * as T from 'three'
import {asset} from './asset.js'
import {brumaAt,roadAhead} from './bruma.js'
// Raggi (rays): the light that hangs in the air of a real road.
//
// A beam is nothing by itself: it is air with something in it, lit where the sun comes
// through and dark where it does not. So the way from the eye to what it sees is walked
// in steps, and both sun maps are asked at each: every beam comes from a gap in the
// crowns that is there, passes between the trunks and ends on the patch of sun it
// throws. (Beams of their own, drawn as a picture of holes or one by one, stood like
// smoke and pale fingers before black firs, with an end in the middle of nothing.)
//
// Clear October air has nothing to show: on a dry afternoon and in the evening there
// are no beams at all, and nothing is computed. They belong to the misty morning, and
// faintly to the steam after rain, where crowns are and no ridge takes the sun (baked
// maps of light.js), as strong as the mist of the place (bruma.js). They only add
// light, and the last two metres above the road stay clear.
export const raggiGLSL=/*glsl*/`
  uniform sampler2DArray terrainLightMap;
  uniform sampler2DShadow shadeFar;
  uniform mat4 viewToFar,viewToWorld;
  uniform vec4 terrainLightRect;
  uniform vec3 upView,roadView,sunPick;
  uniform vec2 terrainLightSize,lightTile;
  uniform float shadeFarPixel,eyeOver;
  uniform vec2 shadeFarRoll; // (rullo.js)
  // Crowns within 25 m, and the sun over the ridges.
  float crowns(vec3 p){
    vec2 t=((p.xz-terrainLightRect.xy)/terrainLightRect.z+.5)/terrainLightSize;
    t=clamp(t,.5/terrainLightSize,1.-.5/terrainLightSize);
    vec2 g=textureLod(terrainLightMap,vec3(t*lightTile,3.),0.).rg;
    return smoothstep(.02,.16,g.x+g.y)*smoothstep(.4375,.5625,dot(textureLod(terrainLightMap,vec3(t*lightTile,1.),0.).rgb,sunPick));
  }
  // Is the air at this place in the sun? Near map, then the far one.
  float sunlit(vec3 now,vec3 last,vec3 far,float pick){
    bool old=pick<shadeHistory;
    vec3 q=old?last:now;
    vec2 e=abs(q.xy-.5);
    if(max(e.x,e.y)<.47)return old?textureLod(shadeLast,q,0.):textureLod(shadeDepth,vec3(q.xy+shadeRoll,q.z),0.);
    e=abs(far.xy-.5);
    return shadeFarPixel>0.&&max(e.x,e.y)<.49&&far.z<1.?textureLod(shadeFar,vec3(far.xy+shadeFarRoll,far.z-.0006),0.):1.;
  }
  float raggi(vec3 v,float far,float seed){
    float mu=dot(v,lightView);
    if(bruma.x+bruma.y+bruma.z<.003||airQuality<.75||far<3.||inside>.92||weatherRain>.945||mu<-.5)return 0.;
    float rise=dot(v,upView),lift=dot(v,roadView),reach=min(110.,far),deep=reach/110.,sum=0.;
    vec3 eye=viewToWorld[3].xyz,way=mat3(viewToWorld)*v*reach;
    float c0=crowns(eye)*bruma.x,c1=crowns(eye+way*.5)*mix(bruma.x,bruma.y,deep);
    float c2=crowns(eye+way)*mix(mix(bruma.x,bruma.y,min(1.,deep*2.)),bruma.z,max(0.,deep*2.-1.));
    vec3 n0=viewToLight[3].xyz*.5+.5,n1=mat3(viewToLight)*v*.5;
    vec3 l0=viewToPreviousLight[3].xyz*.5+.5,l1=mat3(viewToPreviousLight)*v*.5;
    vec3 f0=viewToFar[3].xyz*.5+.5,f1=mat3(viewToFar)*v*.5;
    int steps=airQuality<.87?20:28;
    float share=1./float(steps);
    for(int i=0;i<28;i++){
      if(i>=steps)break;
      // Short steps near the eye, long ones far away. Thickest over the ground, but none
      // on the ground itself and none between the camera and the car it follows.
      float k=(float(i)+seed)*share,t=reach*k*(.3+.7*k),z=2.*t/reach;
      float haze=(.3+1.4*k)*exp(-max(0.,eyeOver+rise*t)*.11-t*.012)*smoothstep(4.,20.,t)*smoothstep(.1,2.4,eyeOver+lift*t);
      sum+=haze*(z<1.?mix(c0,c1,z):mix(c1,c2,z-1.))*sunlit(n0+n1*t,l0+l1*t,f0+f1*t,fract(seed*5.1+float(i)*.754877));
    }
    // Mist throws light on, mostly forward: strongest toward the sun, a third of that
    // across it. Straight at the sun it would only be a white spot.
    float phase=(.15+.15/pow(1.25-mu,1.5))*(1.-.5*smoothstep(.95,.9985,mu));
    // (Out before the cut at -.5 above, which drew a straight edge through the picture.)
    return min(.62,1.-exp(-.03*sum*reach*share*phase))*smoothstep(-.5,-.15,mu)*(1.-.83*inside);
  }
`
// Everything raggiGLSL reads. u: the light rig's uniforms, shared by reference.
export function raggiUniforms(u){
  const M=()=>({value:new T.Matrix4()}),V=()=>({value:new T.Vector3(0,1,0)})
  return {viewToFar:M(),viewToWorld:M(),upView:V(),roadView:V(),eyeOver:{value:1.5},bruma:{value:new T.Vector3(1,1,1)},mistLift:u.mistLift||{value:0},sunTrace:u.sunTrace||{value:0},
    shadeFar:u.shadeFar,shadeFarRoll:u.shadeFarRoll||{value:new T.Vector2()},shadeFarVP:u.shadeFarVP,shadeFarPixel:u.shadeFarPixel,sunWorld:u.sun,sunPick:u.sunPick,lightTile:u.lightTile,
    terrainLightMap:u.terrainLightMap,terrainLightRect:u.terrainLightRect,terrainLightSize:u.terrainLightSize}
}
// Once a frame.
export function aimRays(u,cam,car){
  const e=cam.matrixWorld.elements,c=car.matrixWorld.elements,view=cam.matrixWorldInverse
  // The road's own slope: its plane through the car, for the clear air over it.
  const up=u.roadView.value.set(c[4],c[5],c[6]).normalize()
  u.eyeOver.value=(e[12]-c[12])*up.x+(e[13]-c[13])*up.y+(e[14]-c[14])*up.z
  up.transformDirection(view)
  brumaAt(cam,u.sunWorld.value,u.mistLift.value,u.bruma.value)
  // What the air holds: the mist of the morning, a third of it after rain, else nothing.
  u.bruma.value.multiplyScalar(u.sunPick.value.x>.5?1:.36*u.mistLift.value)
  u.upView.value.set(0,1,0).transformDirection(view)
  u.viewToWorld.value.copy(cam.matrixWorld)
  u.viewToFar.value.multiplyMatrices(u.shadeFarVP.value,cam.matrixWorld)
}

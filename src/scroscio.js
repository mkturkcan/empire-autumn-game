import * as T from 'three'
import {lite} from './leggero.js'

// Scroscio: the light that water in the air throws toward the eye. Falling drops, splashes (rovescio.js), the plumes behind the wheels (pennacchio.js) and the mist
// of contact-trails.js all ask here.
//
// The lamps of a car in water that flies (contact-trails.js asks too).
export const lampade=/*glsl*/`
  // Head lamps on a drop: the beam before a car with its cut-off; far more of it
  // comes through a drop that hangs between the lamp and the eye.
  float beam(vec3 q,vec3 axis,vec3 toEye){
    float f=dot(q.xz,axis.xz)-2.1,x=dot(q.xz,vec2(-axis.z,axis.x))/(.8+.32*max(f,0.)),y=q.y-.64;
    if(f<0.)return 0.;
    float on=smoothstep(0.,1.5,f)*exp(-x*x)*(1.-smoothstep(-.05,.3+.035*f,y))/(1.+f*f*.006);
    float through=max(0.,dot(normalize(q-vec3(0.,.64,0.)),toEye));
    through*=through;through*=through;
    return on*(.35+5.*through*through);
  }
  // Tail and brake lamps: red, close behind the car.
  float ember(vec3 q,vec3 axis){
    q+=axis*2.25-vec3(0.,.78,0.);
    float r2=dot(q,q);
    return max(0.,-dot(q,axis))*inversesqrt(r2+1e-4)/(.22+r2);
  }
`
// Light that a drop at p throws on toward the eye, for one that covers the pixel.
export const dropLight=/*glsl*/`
  uniform float canopy,lampsOn,brakePower;
  uniform vec3 playerPos,playerDir,sun,keyLight,bounce;
  uniform vec4 cars[6],lampOutput[7],wetLampAt[8];
  uniform vec3 axes[6],wetLampTone[8];
  uniform int wetLampCount;
  float sq(float x){return x*x;}
  uvec4 pcg4d(uvec4 v){
    v=v*1664525u+1013904223u;
    v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
    v^=v>>16u;
    v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
    return v;
  }
  vec4 dice(int a,int b,int c){return vec4(pcg4d(uvec4(uint(a),uint(b),uint(c),77u)))*(1./4294967296.);}
  ${lampade}
  vec3 dropLight(vec3 p,vec3 toEye){
    // Against a sun that looks in under the cloud every drop glows. Clear water: it takes little
    // of the colour of that sun (what it takes shows at its edge, see the fragments).
    float to=max(0.,-dot(toEye,sun)),to4=to*to*to*to;
    vec3 lit=mix(vec3(dot(keyLight,vec3(.3,.59,.11))),keyLight,.38)*(.08+.36*to4+2.*to4*to4*to4)*(1.-.55*canopy);
    // Lamps are strong at dusk; under a day sky, even a dark one, a drop hardly shows them.
    float dim=min(1.3,.21/(.05+dot(bounce,vec3(.3,.59,.11))));
    if(lampsOn+brakePower>.01){
      lit+=vec3(1.,.93,.8)*(beam(p-playerPos,playerDir,toEye)*(lampOutput[0].x+lampOutput[0].y)*lampsOn*1.5*dim);
      lit+=vec3(1.,.06,.025)*(ember(p-playerPos,playerDir)*(lampOutput[0].z+lampOutput[0].w)*(.04+.22*lampsOn+.8*brakePower)*dim);
      ${lite?'':/*glsl*/`for(int i=0;i<6;i++){
        vec3 q=p-cars[i].xyz;
        if(dot(q,q)>2500.)continue;
        lit+=vec3(1.,.93,.8)*(beam(q,axes[i],toEye)*(lampOutput[i+1].x+lampOutput[i+1].y)*lampsOn*1.5*dim);
        lit+=vec3(1.,.06,.025)*(ember(q,axes[i])*(lampOutput[i+1].z+lampOutput[i+1].w)*(.04+.22*lampsOn+.8*cars[i].w)*dim);
      }`}
    }
    ${lite?'':/*glsl*/`for(int i=0;i<wetLampCount;i++){
      vec3 q=wetLampAt[i].xyz-p;
      lit+=wetLampTone[i]*(wetLampAt[i].w*.5/(1.2+dot(q,q)));
    }`}
    return lit;
  }
`
// The uniforms dropLight() reads that another module may not have made yet.
export function dropUniforms(u){
  u.wetLampAt??={value:Array.from({length:8},()=>new T.Vector4())}
  u.wetLampTone??={value:Array.from({length:8},()=>new T.Vector3())}
  u.wetLampCount??={value:0}
  u.brakePower??={value:0}
  u.runPace??={value:0}
  u.rainShow??={value:34}
  return {...u,canopy:u.forest}
}

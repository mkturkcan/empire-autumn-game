// Veli: where smoke, steam and dust of a crash stand, told in a few balls.
//
// The fine contact shadows (graffio.js) and the wide ones (air.js) are drawn after the scene, from its depth, and smoke has none. They laid the dark between the
// leaves and the blades of grass BEHIND a cloud onto the cloud: every steaming wreck before a wood was peppered with black dots. Some fifty puffs are too many
// to ask at every point of the picture. Eight balls round them are enough: the shadows fade where the smoke gets thick, nobody sees where exactly.
import {Vector4} from 'three'
const {exp,sqrt,max,min}=Math
export const VELI=8
// One set for all passes: the balls as the eye sees them with their radius, how much each hides, how many there are.
export const veliUniforms={fumo:{value:Array.from({length:VELI},()=>new Vector4(0,0,0,1))},folto:{value:new Float32Array(VELI)},fumi:{value:0}}
// The mist that the wheels throw up on a wet road hides them as well (contact-trails.js, velare): flat domes over the road, places in the world with their radius.
export const scie=Array.from({length:5},()=>({x:0,y:0,z:0,r:1,hide:0}))
// How much of a shadow at p (metres from the eye) still shows: all of it in clear air, nothing behind thick smoke.
export const veloGLSL=/*glsl*/`
  uniform vec4 fumo[8];
  uniform float folto[8];
  uniform int fumi;
  float libero(vec3 p){
    float o=1.,far=length(p);
    vec3 way=p/far;
    for(int i=0;i<8;i++){
      if(i>=fumi)break;
      o*=1.-folto[i]*(1.-smoothstep(.45,1.1,length(fumo[i].xyz-way*clamp(dot(fumo[i].xyz,way),0.,far))/fumo[i].w));
    }
    return o;
  }
`
export class Veli{
  constructor(camera=null){
    this.palle=Array.from({length:VELI},()=>({x:0,y:0,z:0,r:0,mass:0}));this.n=0
    this.camera=camera
  }
  // The batch of the puffs as it goes to the card: 16 numbers each, [0..2] the place, [3] the radius, [6] height over width, [8] how much one hides.
  raccogli(a,count){
    const balls=this.palle;this.n=0
    for(let k=0;k<count;k++){
      const i=16*k,o=a[i+8];if(!(o>.02))continue
      const x=a[i],y=a[i+1],z=a[i+2],r=a[i+3]*sqrt(max(1,a[i+6]));if(!(r>.03))continue
      let best=null,near=1e9
      for(let j=0;j<this.n;j++){const b=balls[j],d=sqrt((x-b.x)**2+(y-b.y)**2+(z-b.z)**2),grown=max(b.r,max(r,.5*(d+b.r+r)));if(grown<near){near=grown;best=b}}
      // (a new one while there is room and the old ones would have to grow beyond a car's width for it)
      if(!best||near>max(1.3,1.5*r)&&this.n<VELI){const b=balls[this.n++];b.x=x;b.y=y;b.z=z;b.r=r;b.mass=o*r*r;continue}
      const d=sqrt((x-best.x)**2+(y-best.y)**2+(z-best.z)**2)
      if(d+r>best.r){
        if(d+best.r<=r){best.x=x;best.y=y;best.z=z;best.r=r}
        else{const R=.5*(d+best.r+r),t=(R-best.r)/max(d,1e-6);best.x+=(x-best.x)*t;best.y+=(y-best.y)*t;best.z+=(z-best.z)*t;best.r=R}
      }
      best.mass+=o*r*r
    }
    return this.n
  }
  // As the camera of this picture sees them. A cloud is brighter than the shade behind it, so the shadows have to go long before it is thick.
  mostra(){const u=veliUniforms;u.fumi.value=this.vista(u.fumo.value,u.folto.value)}
  vista(place,thick){
    const e=this.camera?.matrixWorldInverse.elements;if(!e)return 0
    let n=0
    for(let j=0;j<this.n+scie.length&&n<VELI;j++){
      const b=j<this.n?this.palle[j]:scie[j-this.n],z=e[2]*b.x+e[6]*b.y+e[10]*b.z+e[14];if(z>b.r||z<-60||b.hide<.02)continue // behind the eye, or beyond the last contact shadow
      place[n].set(e[0]*b.x+e[4]*b.y+e[8]*b.z+e[12],e[1]*b.x+e[5]*b.y+e[9]*b.z+e[13],z,b.r)
      thick[n++]=b.hide??min(1,1.08*(1-exp(-6*b.mass/(b.r*b.r))))
    }
    return n
  }
}

// Lastra: the film of the light game, developed once. What the film makes of a colour
// (pellicola.js: a dozen powers and as many soft steps) costs a graphics chip inside a
// processor more than the rest of the last pass, and it only depends on the colour and on
// a few numbers of the day. So it is worked out for 32 x 32 x 32 colours, side by side in
// one small picture, and every pixel looks its colour up there. Two rows: leaves in the
// sun, which may burn, below, everything else above.
import * as T from 'three'
import {p3,largoGLSL} from './largo.js'
const N=32,W=N*N,f=x=>x.toFixed(10)
// Equal steps for the eye from black to far beyond white: the root of c/(c+.6).
export const lookUp=/*glsl*/`
  uniform sampler2D plate;
  vec3 plateAt(vec3 s,float row){
    float k=min(floor(s.b),${N-2}.);
    vec2 at=vec2((s.r+.5+k*${N}.)*${f(1/W)},(s.g+.5+row)*${f(1/N/2)});
    return mix(textureLod(plate,at,0.).rgb,textureLod(plate,at+vec2(${f(1/N)},0.),0.).rgb,s.b-k);
  }
  vec3 developed(vec3 c,float paint){
    vec3 s=sqrt(c/(c+.6))*${N-1}.;
    vec3 o=plateAt(s,paint>.5?${N}.:0.);
    if(paint>.02&&paint<.98)o=mix(o,plateAt(s,paint>.5?0.:${N}.),paint>.5?1.-paint:paint);
    return o;
  }
`
export class Lastra{
  constructor(u,vertexShader,film,geometry){
    this.u=u;this.at=[NaN]
    this.target=new T.WebGLRenderTarget(W,2*N,{depthBuffer:false,stencilBuffer:false,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
    u.plate={value:this.target.texture}
    this.pass=new T.Mesh(geometry,new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:u,vertexShader,fragmentShader:film+largoGLSL+/*glsl*/`
      void main(){
        vec2 p=floor(gl_FragCoord.xy);
        float paint=step(${N}.,p.y);
        // (the last step goes from 9 to 18 and not to 60: between a corner that white and its neighbours lay the colours of a red lamp, and the middle of
        // every glint of the sun was a flat grey disc of 246 in a ring of 255)
        vec3 s=vec3(mod(p.x,${N}.),p.y-paint*${N}.,floor(p.x/${N}.))/${N-1}.;s*=s;
        vec3 c=max(film(filmColour(min(.6*s/max(1.-s,vec3(1e-4)),vec3(18.))),paint),vec3(0.));
${p3?'        c=largo(min(c,vec3(1.)));\n':''}        gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);
      }`}))
    this.pass.frustumCulled=false
  }
  // Once more only when the day has changed what the film does with a colour.
  update(r,camera){
    const {u,at}=this,now=[u.dusk.value,u.weatherRain.value,u.saturation.value,u.filmContrast.value]
    if(now.every((v,i)=>Math.abs(v-at[i])<.004))return
    this.at=now
    const was=r.getRenderTarget()
    r.setRenderTarget(this.target);r.render(this.pass,camera);r.setRenderTarget(was)
  }
}

import * as T from 'three'
import {seats,fianchi} from './lamp-field.js'

// Rain about the cars (made and driven by pioggia.js, real roads only): the
// glow of their lamps in the wet air, and the drops that burst on the
// player's bodywork. Street lamps have their halos from lumi.js, the wet road
// draws the lamps' columns in surface.js.
const quad=()=>{
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,2,3,0])
  return g
}

const glowVertex=/*glsl*/`
  uniform vec4 cars[6],lampOutput[7],lampSeats[7],lampSides[7];
  uniform vec3 axes[6],playerPos,playerDir,roadUp;
  uniform float lampsOn,brakePower,rain,rainCloud,damp,under,dusk;
  attribute vec3 slot; // car (0 the player's), end, side
  varying vec3 tone;
  varying vec2 at;
  varying float ground;
  void main(){
    int i=int(slot.x+.5),n=max(0,i-1);
    vec4 body=i==0?vec4(playerPos,brakePower):cars[n];
    vec3 axis=i==0?playerDir:axes[n];
    // The road climbs and leans: on a slope of 7 % the lamps in front stand 13 cm higher
    // than on level ground. (The cars near by stand on nearly the same slope.)
    vec3 su=distance(body.xyz,playerPos)<40.?roadUp:vec3(0.,1.,0.);
    axis=normalize(axis-su*dot(axis,su));
    bool nose=slot.y>0.;
    vec4 seat=lampSeats[i],side=lampSides[i];
    vec3 lamp=body.xyz+axis*(nose?seat.x:-seat.z)+su*(nose?seat.y:seat.w)+cross(axis,su)*(nose?side.x:side.y)*slot.z;
    vec3 ray=cameraPosition-lamp;
    float far=length(ray);ray/=far;
    vec4 bulbs=lampOutput[i];
    float bulb=nose?(slot.z<0.?bulbs.x:bulbs.y):(slot.z<0.?bulbs.z:bulbs.w);
    // Close by a lit lamp has a narrow hem and no more: as wide as the front of the car its glow took the black out of the grille and the red out of the paint.
    // Only from afar, where the lamp itself is a point, the wet air round it shows. By day there is next to nothing of it to see.
    float via=i==0?0.:smoothstep(14.,70.,far),reach=mix(nose?side.z:side.w,nose?1.8:1.15,via);
    float power=bulb*(nose?1.4*lampsOn:.3*lampsOn+.55*body.w);
    // Lamps throw one way: from the side there is little to scatter.
    power*=smoothstep(.1,.85,dot(ray,nose?axis:-axis))*(.9*rain+.12*damp)*(1.-under);
    power*=exp(-far*.006*rainCloud)*(1.-smoothstep(180.,260.,far))*mix(.24,1.,via)*mix(.06,.35,dusk);
    tone=(nose?vec3(1.6,1.49,1.28):vec3(1.,.07,.03))*power;
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    // A little toward the eye, clear of the lamp's own panel.
    vec3 p=lamp+ray*min(.35,far*.2)+(right*position.x+up*position.y)*reach;
    at=position.xy;ground=dot(p-body.xyz,su);
    gl_Position=power>.002?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
  }
`
const glowFragment=/*glsl*/`
  varying vec3 tone;
  varying vec2 at;
  varying float ground;
  void main(){
    // Light scattered once along a sight line falls with its distance from
    // the lamp: a bright core and little on the bodywork around it.
    float r=length(at);
    if(r>=1.)discard;
    gl_FragColor=vec4(tone*(1./(r*12.+.25)-.0816)*.2552*smoothstep(.14,.64,ground),0.);
  }
`
export class LampGlow{
  constructor(scene,u){
    const g=quad(),slots=[]
    for(let i=0;i<7;i++)for(const e of [-1,1])for(const s of [-1,1])slots.push(i,e,s)
    g.setAttribute('slot',new T.InstancedBufferAttribute(new Float32Array(slots),3))
    g.instanceCount=slots.length/3
    this.u=u;u.lampSeats={value:seats};u.lampSides={value:fianchi}
    const m=new T.ShaderMaterial({vertexShader:glowVertex,fragmentShader:glowFragment,uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.name='Lamp glow in the rain';mesh.layers.set(2);mesh.frustumCulled=false;mesh.renderOrder=205;mesh.visible=false
    scene.add(mesh)
  }
  update(){
    const u=this.u
    this.mesh.visible=(u.rain.value>.02||u.damp.value>.3&&u.snowCover.value<.05)&&u.lampsOn.value+u.brakePower.value>.01
  }
}

const drumVertex=/*glsl*/`
  uniform float clock,rain,under;
  uniform mat4 body;
  attribute vec4 spot; // on the shell, phase
  attribute vec3 skin;
  varying vec2 uv0;
  varying float fade,age,pick;
  float h(float n){return fract(sin(n)*43758.5453);}
  void main(){
    float period=.3+.45*h(spot.w*91.7),t=clock/period+spot.w*17.;
    float cycle=floor(t),life=fract(t);
    age=life/.22;pick=spot.w+cycle*.37;
    vec3 stray=(vec3(h(cycle*12.9898+spot.w*57.3),.5,h(cycle*78.233+spot.w*91.7))-.5)*.09;
    vec3 P=(body*vec4(spot.xyz+stray-skin*dot(stray,skin),1.)).xyz,up=normalize(mat3(body)*skin);
    vec3 rel=P-cameraPosition;
    float dist=length(rel),live=step(life,.22)*step(spot.w,rain*(1.-under));
    float size=max(.006+.009*h(spot.w*7.3+cycle),dist*.0009);
    vec3 right=normalize(cross(up,rel)),along=cross(up,right);
    P+=(right*position.x+along*position.y)*size+up*.004;
    fade=(1.-smoothstep(9.,20.,dist))*live*1.2;
    gl_Position=live>.5?projectionMatrix*viewMatrix*vec4(P,1.):vec4(2.,2.,2.,1.);
    uv0=position.xy;
  }
`
// Each drop opens a ring in the film on the paint and throws up a bright bead.
const drumFragment=/*glsl*/`
  uniform vec3 bounce;
  varying vec2 uv0;
  varying float fade,age,pick;
  void main(){
    float r=length(uv0),k=(r-.2-.7*age)*7.,bead=max(0.,1.-age*2.2);
    float a=(exp(-k*k)*(1.-age)*.4+exp(-r*r*30.)*bead*.45)*(1.-smoothstep(.85,1.,r));
    gl_FragColor=vec4(bounce*1.1,min(.4,a*fade*.6));
  }
`
// Places on the shell that the sky can see, spread by the rain they catch.
function shelter(geo,count,rnd){
  const p=geo.attributes.position.array,q=geo.attributes.normal.array,ix=geo.index.array,tris=ix.length/3
  const top=new Float32Array(24*48).fill(-1),found=[],cell=(x,z)=>Math.min(23,Math.max(0,(x+1.2)*10|0))*48+Math.min(47,Math.max(0,(z+2.4)*10|0))
  for(let k=0;k<9000;k++){
    const t=(rnd()*tris|0)*3,a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3,ny=(q[a+1]+q[b+1]+q[c+1])/98301
    if(ny<.35)continue
    let s=rnd(),v=rnd();if(s+v>1){s=1-s;v=1-v}
    const at=j=>p[a+j]+(p[b+j]-p[a+j])*s+(p[c+j]-p[a+j])*v,x=at(0),y=at(1),z=at(2)
    const catches=Math.abs((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]))
    const i=cell(x,z);top[i]=Math.max(top[i],y)
    found.push({x,y,z,i,catches,n:[q[a]/32767,q[a+1]/32767,q[a+2]/32767]})
  }
  const open=found.filter(f=>f.y>top[f.i]-.07),sums=[]
  let sum=0
  for(const f of open)sums.push(sum+=f.catches)
  const spot=new Float32Array(count*4),skin=new Float32Array(count*3)
  for(let k=0;k<count&&open.length;k++){
    const want=rnd()*sum;let lo=0,hi=open.length-1
    while(lo<hi){const m=lo+hi>>1;if(sums[m]<want)lo=m+1;else hi=m}
    const f=open[lo];spot.set([f.x,f.y,f.z,rnd()],k*4);skin.set(f.n,k*3)
  }
  return {spot,skin}
}
export class Drumming{
  constructor(scene,u,rnd){
    this.rnd=rnd;this.count=620
    const g=this.geometry=quad()
    this.uniforms={clock:u.clock,rain:u.rain,under:u.under,bounce:u.bounce,body:{value:new T.Matrix4()}}
    const m=new T.ShaderMaterial({vertexShader:drumVertex,fragmentShader:drumFragment,uniforms:this.uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.name='Rain on the bodywork';mesh.layers.set(2);mesh.frustumCulled=false;mesh.renderOrder=204;mesh.visible=false
    scene.add(mesh)
  }
  update(rain,car,inside){
    const body=car?.data?.body
    this.mesh.visible=rain>.02&&!inside&&!!body?.index&&car.visible!==false // (a camera without the car saw its rings hang in the air)
    if(!this.mesh.visible)return
    if(this.of!==body){
      this.of=body
      const {spot,skin}=shelter(body,this.count,this.rnd),g=this.geometry
      for(const [n,a,k] of [['spot',spot,4],['skin',skin,3]]){
        if(g.attributes[n]){g.attributes[n].array.set(a);g.attributes[n].needsUpdate=true}
        else g.setAttribute(n,new T.InstancedBufferAttribute(a,k))
      }
      g.instanceCount=this.count
    }
    // Shared, so it is this frame's: three moves the car just before it draws.
    this.uniforms.body.value=car.shell.matrixWorld
  }
}

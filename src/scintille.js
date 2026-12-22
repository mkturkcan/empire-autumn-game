// Scintille • the sheet of sparks of steel that rubs along steel. A car along a
// guard rail throws a thousand a second: they leave the line of contact with a part
// of its speed, fan out over the road, cool from yellow to red, bounce once and go
// out. Each is written down once; the vertex shader works out where it is now and
// where it was when the shutter opened, and draws the way between as a streak.
import * as T from 'three'
import {colpo} from './colpo.js'

const {abs,floor,max,min,random:rnd}=Math
const STRIDE=16
const vertex=/*glsl*/`
  attribute vec4 via,moto,piano,seme;  // place and birth; speed and life; ground and height; radius, light, drag, seed
  uniform float ora,posa;              // clock; how long the shutter is open (shorter in slow motion)
  uniform vec3 passo;                  // speed of the camera: a streak is what the lens sees
  varying vec2 uv0;
  varying vec2 fuoco;
  vec3 dove(float t){
    vec3 n=piano.xyz;float vn=dot(moto.xyz,n),h0=max(0.,piano.w),k=seme.z,g=9.81;
    vec3 vt=moto.xyz-vn*n;
    float t1=(vn+sqrt(vn*vn+2.*g*h0))/g,x=(1.-exp(-k*min(t,t1)))/k,h=h0+vn*t-.5*g*t*t;
    if(t>t1){
      float w=(g*t1-vn)*.42,s=t-t1,T0=2.*w/g;
      x+=.66*exp(-k*t1)*(1.-exp(-k*s))/k;h=s<T0?w*s-.5*g*s*s:0.;
    }
    return via.xyz+vt*x+n*(h-h0);
  }
  void main(){
    float t=ora-via.w,life=moto.w;
    if(t<0.||t>life){gl_Position=vec4(0.,0.,2.,1.);return;}
    float shutter=(.012+.012*seme.w)*posa;
    vec3 a=(viewMatrix*vec4(dove(t),1.)).xyz,b=(viewMatrix*vec4(dove(max(0.,t-shutter))+passo*min(t,shutter),1.)).xyz;
    vec2 delta=b.xy-a.xy*(b.z/min(a.z,-.001));
    float size=max(seme.x,-.00125*a.z),len=length(delta);
    vec2 tangent=len>.0001?delta/len:vec2(0.,-1.),normal=vec2(tangent.y,-tangent.x);
    vec3 p=mix(a,b,.5+.5*position.y);
    p.xy+=size*(position.y*tangent*.6+position.x*normal*(1.-position.y*.3));
    uv0=position.xy;
    float old=t/life;
    fuoco=vec2(1.-smoothstep(.12,.95,old),seme.y*(1.-smoothstep(.55,1.,old))*smoothstep(.2,.9,-a.z)*max(.35,seme.x/size));
    gl_Position=projectionMatrix*vec4(p,1.);
  }
`
const fragment=/*glsl*/`
  varying vec2 uv0;
  varying vec2 fuoco;
  void main(){
    float u=uv0.x*uv0.x,v=.5+.5*uv0.y,cap=smoothstep(0.,.08,v)*(1.-smoothstep(.7,1.,v));
    float core=exp(-14.*u)*cap,halo=(1.-u)*(1.-u)*.16*cap;
    // (steel cools from yellow to orange and is out before it gets red: red streaks look like lamps)
    vec3 hot=mix(vec3(.5,.13,.016),vec3(1.,.6,.2),fuoco.x);
    gl_FragColor=vec4((hot*(core*2.+halo)+vec3(.5,.42,.3)*fuoco.x*fuoco.x*fuoco.x*core)*(1.-.72*v)*fuoco.y,1.);
  }
`
export class Scintille{
  constructor(u,capacity=2200){
    this.capacity=capacity;this.data=new Float32Array(STRIDE*capacity)
    for(let i=0;i<capacity;i++)this.data[i*STRIDE+3]=-1e6
    const g=new T.InstancedBufferGeometry(),b=this.buffer=new T.InstancedInterleavedBuffer(this.data,STRIDE);b.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));g.setIndex([0,1,2,2,3,0])
    ;['via','moto','piano','seme'].forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(b,4,4*i)))
    g.instanceCount=0;this.ora={value:0};this.passo={value:new T.Vector3()};this.da=new T.Vector3();this.quando=-1
    // additive; the alpha of the scene carries a motion tag and stays untouched
    this.material=new T.ShaderMaterial({name:'Sheet of sparks',uniforms:{ora:this.ora,passo:this.passo,posa:this.posa={value:1}},vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    this.mesh=new T.Mesh(g,this.material);this.mesh.name='Sheet of sparks';this.mesh.layers.set(4);this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=121
    this.mesh.onBeforeRender=(renderer,scene,camera)=>{
      this.posa.value=max(.32,min(1,colpo.rate));const t=this.ora.value,dt=t-this.quando;if(!camera.isPerspectiveCamera||dt===0)return
      const e=camera.matrixWorld.elements,p=this.passo.value
      if(dt>0&&dt<.1){p.set(e[12]-this.da.x,e[13]-this.da.y,e[14]-this.da.z).multiplyScalar(1/dt);if(p.lengthSq()>1e4)p.set(0,0,0)}else p.set(0,0,0)
      this.da.set(e[12],e[13],e[14]);this.quando=t
    }
    this.head=this.used=0;this.last=-1e6;this.share=1
  }
  clear(){this.last=-1e6;this.head=this.used=0;this.mesh.visible=false;this.mesh.geometry.instanceCount=0}
  // count sparks from the line p + dir*0..-long, thrown with the part of the speed slip (m/s, along dir) that steel
  // keeps, out along n and up along up. o: a point of the ground. fan: how far they spread.
  getto(time,count,p,dir,slip,long,n,up,o,fan=1,light=1){
    const a=this.data;count=min(this.capacity>>1,Math.round(count*this.share));if(count<1)return
    const from=this.head
    for(let i=0;i<count;i++){
      const j=this.head*STRIDE;this.head=(this.head+1)%this.capacity
      const back=long*rnd()*rnd(),y=(rnd()-.5)*.26,near=.05*(rnd()-.35),keep=slip*(.16+.66*rnd()),out=fan*(.4+4.6*rnd()*rnd()),lift=fan*(rnd()*3.6-.7),side=(rnd()-.5)*1.6*fan
      const x=p.x-dir.x*back+n.x*near+up.x*y,h=p.y-dir.y*back+n.y*near+up.y*y,z=p.z-dir.z*back+n.z*near+up.z*y
      a[j]=x;a[j+1]=h;a[j+2]=z;a[j+3]=time-rnd()*.016
      a[j+4]=dir.x*(keep+side)+n.x*out+up.x*lift;a[j+5]=dir.y*(keep+side)+n.y*out+up.y*lift;a[j+6]=dir.z*(keep+side)+n.z*out+up.z*lift;a[j+7]=.2+.85*rnd()*rnd()
      a[j+8]=up.x;a[j+9]=up.y;a[j+10]=up.z;a[j+11]=max(.004,(x-o.x)*up.x+(h-o.y)*up.y+(z-o.z)*up.z)
      a[j+12]=.0024+.0052*rnd()**3;a[j+13]=light*(1.6+5.4*rnd()*rnd());a[j+14]=.7+1.6*rnd();a[j+15]=rnd()
    }
    const b=this.buffer
    if(from+count<=this.capacity)b.addUpdateRange(from*STRIDE,count*STRIDE)
    else{b.addUpdateRange(from*STRIDE,(this.capacity-from)*STRIDE);b.addUpdateRange(0,this.head*STRIDE)}
    b.needsUpdate=true
    this.used=min(this.capacity,max(this.used,from+count>this.capacity?this.capacity:this.head));this.mesh.geometry.instanceCount=this.used
    this.last=time;this.mesh.visible=true
  }
  update(time){this.ora.value=time;if(this.mesh.visible&&(time-this.last>1.2||time<this.last-1))this.clear()}
  dispose(){this.mesh.geometry.dispose();this.material.dispose();this.mesh.removeFromParent()}
}
export {abs,floor}

// Vetri • the hundreds of small things a crash throws about and that keep
// tinkling after it: dice of safety glass, lamp plastic, lacquer flakes, stone
// grit, splinters, clods and leaves. Each is written down once, with the place
// and the speed it starts with. Its whole life, the arc, the bounces on the
// plane of the ground, the slide, the rest, is worked out in the vertex shader:
// nothing runs per frame, and they stay lying on the road for a while.
import * as T from 'three'

const {floor,max,min,random:rnd}=Math
const STRIDE=20,LIFE=46
// kind: how it bounces (e), how it slides (f), how the air slows it (k), how fast
// it falls (g), metres of half its width and how much they differ, how thick it is
// against its width (.05: a leaf, cut out in its outline), how it shines, how long it is
export const generi={
  vetro:{e:.42,f:.8,k:.22,g:9.81,r:.0065,v:.6,flat:.8,shine:1},
  lente:{e:.34,f:.74,k:.4,g:9.81,r:.011,v:1.3,flat:.2,shine:.8,lungo:1.5},
  vernice:{e:.18,f:.6,k:1.7,g:9.2,r:.009,v:1.4,flat:.1,shine:.5,lungo:1.4},
  plastica:{e:.28,f:.68,k:.5,g:9.81,r:.016,v:1.7,flat:.2,shine:.22,lungo:1.8},
  pietra:{e:.22,f:.62,k:.12,g:9.81,r:.013,v:2,flat:.85,shine:0},
  scheggia:{e:.2,f:.6,k:.7,g:9.81,r:.011,v:1.9,flat:.4,shine:.03,lungo:6},
  terra:{e:.06,f:.4,k:.5,g:9.81,r:.021,v:1.8,flat:.75,shine:0},
  foglia:{e:.02,f:.2,k:2.4,g:1.5,r:.042,v:.6,flat:.05,shine:.04},
  zucca:{e:.08,f:.5,k:.3,g:9.81,r:.034,v:1.5,flat:.45,shine:.12,lungo:1.3},
  paglia:{e:.04,f:.3,k:2.6,g:2.6,r:.0085,v:1.3,flat:.4,shine:.05,lungo:32},
  // (below 0: it is gone where it lands)
  acqua:{e:-.01,f:0,k:.25,g:9.81,r:.008,v:1.6,flat:.8,shine:1}
}
const vertex=/*glsl*/`
  attribute vec4 via,moto,piano,tinta,modo;
  uniform float ora;
  varying vec3 vDelta,vTinta,vForma;
  varying float vLuce,vGiro;
  vec3 gira(vec3 p,vec3 a,float w){float c=cos(w),s=sin(w);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
  void main(){
    float t=ora-via.w,vita=${LIFE.toFixed(1)}-12.*tinta.w;
    if(t<0.||t>vita){gl_Position=vec4(0.,0.,2.,1.);return;}
    vec3 n=piano.xyz;
    float g=modo.x,e=modo.y,k=modo.w,seed=tinta.w,f=fract(modo.z),q=floor(modo.z),lungo=floor(q*.01)*.1,piatto=(q-1000.*lungo)*.05;
    float vn=dot(moto.xyz,n),h0=max(0.,piano.w),r=abs(moto.w);
    vec3 vt=moto.xyz-vn*n;
    // first arc
    float t1=(vn+sqrt(vn*vn+2.*g*h0))/g,w1=g*t1-vn,h,x,moving=1.;
    if(e<0.&&t>t1){gl_Position=vec4(0.,0.,2.,1.);return;}
    float reach=(1.-exp(-k*min(t,t1)))/k;
    if(t<t1){h=h0+vn*t-.5*g*t*t;x=reach;}
    else{
      // the bounces: each e times as fast as the last one, a row with a sum
      float tau=t-t1,T0=2.*w1*e/g,S=T0/(1.-e),left=1.-tau/S,keep=exp(-k*t1)*f;
      if(left>.002){
        float m=floor(log(left)/log(e)),em=pow(e,m),fm=pow(f,m);
        float dt=tau-T0*(1.-em)/(1.-e);
        h=max(0.,w1*e*em*dt-.5*g*dt*dt);
        x=reach+keep*(T0*(1.-em*fm)/(1.-e*f)+fm*dt);
      }else{h=0.;x=reach+keep*T0/(1.-e*f);}
      // and the slide at the end
      float slip=max(0.,tau-S*.5);
      x+=keep*.16*(1.-exp(-slip*4.));
      moving=clamp(left,0.,1.);
    }
    vec3 at=via.xyz+vt*x+n*(h-h0);
    vec3 eye=at-cameraPosition;float far=length(eye);
    // never smaller than a pixel or so: a die of glass is a glint, not nothing
    float size=max(r,far*.00062)*(1.-smoothstep(vita-3.,vita,t));
    vec3 a=normalize(vec3(fract(seed*17.3)-.5,fract(seed*41.7)-.5,fract(seed*73.1)-.47));
    float spin=(6.+30.*fract(seed*91.7))*(1.-exp(-1.1*min(t,t1+2.*w1*e/g/(1.-e)*.8)))/1.1;
    vec3 form=vec3(position.x*lungo,position.y*piatto*1.2,position.z),p=form*size;
    vForma=vec3(position.xz,piatto<.075?1.:0.);
    p=gira(p,a,spin+6.28*fract(seed*57.3));
    // at rest it lies on its broad side
    if(moving<.35){
      vec3 u=normalize(cross(n,vec3(a.z,.1,a.x)+.001)),v=cross(n,u);
      vec3 lie=(u*form.x+n*(form.y+.12)+v*form.z)*size;
      p=mix(lie,p,moving/.35);
    }
    at+=p+n*size*.2;
    vDelta=at-cameraPosition;
    vTinta=abs(tinta.xyz);vLuce=sign(moto.w)>0.?1.:0.;vGiro=seed;
    gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  }
`
const fragment=/*glsl*/`
  uniform vec3 sun,keyLight,bounce;
  uniform float under;
  varying vec3 vDelta,vTinta,vForma;
  varying float vLuce,vGiro;
  void main(){
    vec3 tint=vTinta;float leaf=vForma.z;
    if(leaf>.5){
      // a maple leaf: five lobes with teeth, a stem in the notch, lighter veins
      vec2 q=vForma.xy;float r=length(q),w=atan(q.y,q.x),lobe=abs(cos(2.5*w));
      float edge=(.34+.5*pow(lobe,.8))*(1.+.09*cos(15.*w))*(.92+.08*cos(w));
      if(r>edge&&(q.x>0.||abs(q.y)>.04||r>.97))discard;
      tint*=.7+.3*smoothstep(.07,.0,abs(sin(2.5*w))*r)+.22*r;
    }
    vec3 N=normalize(cross(dFdx(vDelta),dFdy(vDelta))),V=normalize(-vDelta);
    if(dot(N,V)<0.)N=-N;
    vec3 key=keyLight*(1.-under*.95);
    float lam=max(0.,dot(N,sun)),back=max(0.,-dot(N,sun));
    vec3 c=tint*(bounce*(.62+.4*N.y)+key*(lam+(.3+.35*leaf)*back));
    if(vLuce>.5){
      // What breaks is curved like a shell: the sun stands in it as a spot that runs. Flat, a
      // whole face lit up at once and looked like a scrap of paper.
      vec3 T=normalize(cross(N,vec3(.31,.2,.93))),M=normalize(N+(T*vForma.x+cross(N,T)*vForma.y)*.45),H=normalize(V+sun);
      float s=max(0.,dot(M,H)),rim=1.-abs(dot(M,V));
      c+=bounce*vec3(.5,.62,.7)*(.1+.8*rim*rim*rim);
      c+=key*(.3*pow(s,24.)+5.*pow(s,240.));
    }
    gl_FragColor=vec4(c,.78);
  }
`
// A crooked little block: eight corners pulled about, twelve faces.
const corner=[-1,-1,-1, 1,-.8,-1, .9,.8,-.9, -.8,1,-1, -1,-1,.8, .8,-1,1, 1,.9,.7, -1,.7,1]
const faces=[0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 2,3,7,2,7,6, 1,2,6,1,6,5, 0,4,7,0,7,3]

export class Vetri{
  constructor(u,capacity=1400,material=null){
    this.capacity=capacity
    this.data=new Float32Array(STRIDE*capacity)
    // born long ago: nothing shows
    for(let i=0;i<capacity;i++)this.data[i*STRIDE+3]=-1e6
    const g=new T.InstancedBufferGeometry(),b=this.buffer=new T.InstancedInterleavedBuffer(this.data,STRIDE)
    b.setUsage(T.DynamicDrawUsage)
    // the three axes are half length, half thickness, half width
    const p=new Float32Array(corner);for(let i=1;i<p.length;i+=3)p[i]*=.42
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(faces)
    ;['via','moto','piano','tinta','modo'].forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(b,4,4*i)))
    g.instanceCount=0
    this.ora=material?material.uniforms.ora:{value:0}
    this.material=material??new T.ShaderMaterial({name:'Glass and grit',uniforms:{sun:u.sun,keyLight:u.keyLight,bounce:u.bounce,under:u.under,ora:this.ora},
      vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
    this.mesh=new T.Mesh(g,this.material)
    this.mesh.name='Glass and grit';this.mesh.layers.set(4);this.mesh.frustumCulled=false;this.mesh.visible=false
    this.head=0;this.used=0;this.last=-1e6;this.share=1
  }
  // A second store of pieces with the same look, for what comes in streams and must not
  // push the glass of the crash out of the first one.
  altro(capacity){return new Vetri(null,capacity,this.material)}
  clear(){
    this.last=-1e6;this.head=0;this.mesh.visible=false;this.mesh.geometry.instanceCount=0;this.used=0
  }
  // count pieces of a kind from a place p (Vector3), spread (m) about, with the
  // speed v (Vector3) and a random part of width m/s and lift m/s, over the plane
  // through o with the normal n. tint: [r,g,b] or a list of them.
  butta(time,kind,count,p,spread,v,wild,lift,o,n,tint,scale=1){
    const q=generi[kind],a=this.data
    count=min(this.capacity>>1,Math.round(count*this.share))
    if(count<1)return
    const from=this.head
    for(let i=0;i<count;i++){
      const j=this.head*STRIDE;this.head=(this.head+1)%this.capacity
      const x=p.x+(rnd()-.5)*spread,y=p.y+(rnd()-.5)*spread*.6,z=p.z+(rnd()-.5)*spread
      const c=Array.isArray(tint[0])?tint[floor(rnd()*tint.length)]:tint,m=.75+.5*rnd(),keep=.35+.75*rnd()
      a[j]=x;a[j+1]=y;a[j+2]=z;a[j+3]=time-rnd()*.012
      const w=rnd()*rnd()*1.6+.12,t=rnd()*6.2832,s=wild*w
      a[j+4]=v.x*keep+Math.cos(t)*s;a[j+5]=v.y*keep+lift*(rnd()*1.15-.12);a[j+6]=v.z*keep+Math.sin(t)*s
      const r=q.r*(.55+q.v*rnd()*rnd())*scale
      a[j+7]=q.shine>.3?r:-r
      a[j+8]=n.x;a[j+9]=n.y;a[j+10]=n.z
      a[j+11]=max(.004,(x-o.x)*n.x+(y-o.y)*n.y+(z-o.z)*n.z)
      a[j+12]=c[0]*m;a[j+13]=c[1]*m;a[j+14]=c[2]*m;a[j+15]=rnd()
      a[j+16]=q.g;a[j+17]=q.e*(.8+.4*rnd());a[j+18]=min(.95,q.f)+Math.round(q.flat*20)+100*Math.round((q.lungo||1)*(q.lungo>9?.55+.9*rnd():1)*10);a[j+19]=q.k
    }
    const b=this.buffer
    if(from+count<=this.capacity)b.addUpdateRange(from*STRIDE,count*STRIDE)
    else{b.addUpdateRange(from*STRIDE,(this.capacity-from)*STRIDE);b.addUpdateRange(0,this.head*STRIDE)}
    b.needsUpdate=true
    this.used=min(this.capacity,max(this.used,from+count>this.capacity?this.capacity:this.head))
    this.mesh.geometry.instanceCount=this.used
    this.last=time;this.mesh.visible=true
  }
  update(time){
    this.ora.value=time
    if(this.mesh.visible&&(time-this.last>LIFE+1||time<this.last-1))this.clear()
  }
  dispose(){this.mesh.geometry.dispose();this.material.dispose();this.mesh.removeFromParent()}
}

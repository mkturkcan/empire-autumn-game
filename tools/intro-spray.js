// What flies through the air of the opening film: water that a wheel throws out of a puddle, snow in front of a plow and behind a car, glass that hangs in
// the light. The game's own drops are made for sixty pictures a second and stand far from the lens; here they pass it at arm's length, in slow motion, and
// every picture is drawn many times. So: up to 49152 pieces, each with its own path (gravity and the drag of the air, solved in the shader), its own turn and
// its own light. Only for the film (tools/intro-stage.js); the game does not load this.
//   const S=new Spray(game)          S.throw(kind,{at,v,size,life,drag,birth})          S.clear()
// kinds: 0 drop, 1 shred of a sheet of water, 2 powder of snow, 3 crumb of snow, 4 splinter of glass, 5 steam or dust
import * as T from 'three'
const COUNT=49152
export const DROP=0,SHRED=1,POWDER=2,CRUMB=3,GLASS=4,STEAM=5
const vertex=/*glsl*/`
  attribute vec4 from,go,look;attribute vec2 more; // place and birth; speed and life; size, kind, seed, drag; light of lamps, spin
  uniform float now,step1,pixel;uniform vec3 sun,keyLight,bounce,eyePos,gale;uniform vec4 lamp[2];uniform vec3 lampTint;
  varying vec2 q;flat varying vec4 light;varying vec3 n0,n1,to;flat varying float kind,seed,lit;varying float back;
  float h(float x){return fract(sin(x*91.17+3.7)*43758.5453);}
  void main(){
    float t=now-from.w;kind=look.y;seed=look.z;
    if(t<0.||t>=go.w||go.w<=0.){gl_Position=vec4(3.,3.,3.,1.);return;}
    float life=t/go.w,k=max(.02,look.w),e=exp(-k*t),fall=kind==2.||kind==5.?.35:9.81;
    vec3 wind=gale*(kind==2.||kind==5.?1.:.25);
    // The air slows it down to the speed of the wind; what is left of the fall is its terminal speed.
    vec3 c=from.xyz+wind*(t-(1.-e)/k)+(go.xyz)*(1.-e)/k;c.y-=fall*(t/k-(1.-e)/(k*k));
    vec3 v=wind+(go.xyz-wind)*e;v.y-=fall*(1.-e)/k;
    if(kind==2.||kind==5.){float a=seed*40.+t*2.1;c+=vec3(sin(a),.6*sin(a*1.3+1.),cos(a*.8))*look.x*.5*life;}
    float size=look.x;
    if(kind==2.)size*=.55+3.4*sqrt(life);if(kind==5.)size*=1.+4.5*life;
    vec4 P=viewMatrix*vec4(c,1.);float D=max(.02,-P.z),least=pixel*D;
    to=normalize(eyePos-c);
    vec2 p=position.xy;q=p;float alpha=1.;
    if(kind==4.||kind==3.){
      // A piece that turns: its own axes in the world.
      float s=seed*6.2832,w=more.y*t+seed*17.;vec3 a=normalize(vec3(h(seed)-.5,h(seed+1.)-.5,h(seed+2.)-.5)+1e-3),b=normalize(cross(a,vec3(.31,.83,.47))),d=cross(a,b);
      vec3 x=b*cos(w)+d*sin(w),y=a;if(kind==4.){float f=w*.37+s;vec3 z=cross(x,y);y=normalize(y*cos(f)+z*sin(f));}
      n0=normalize(cross(x,y));n1=x;float big=max(size,least*1.2);alpha=min(1.,size*size/(big*big));
      vec2 r=kind==4.?p*vec2(1.,.45+.5*h(seed+5.)):p;vec3 off=(x*r.x+y*r.y)*big,way=v*step1;float run=length(way);P=viewMatrix*vec4(c+off+way*.5*sign(dot(off,way)),1.);alpha*=big*2./(big*2.+run);
    }else{
      // Round pieces look at the lens and are drawn out along their way while one sample is open.
      vec3 run=mat3(viewMatrix)*v*step1;vec3 B=P.xyz+run;vec2 along=B.xy/max(.02,-B.z)-P.xy/D;float len=length(along)*D,big=max(size,least);
      along=len>1e-5?normalize(along):vec2(0.,1.);alpha=min(1.,size*size/(big*big))*(kind<2.?big*2./(big*2.+len):1.);
      vec2 side=vec2(along.y,-along.x),stretch=kind==1.?vec2(.42,1.7):vec2(1.);
      P.xy+=side*p.x*big*stretch.x+along*(p.y*big*stretch.y+p.y*.5*len);n0=vec3(side,0.);n1=vec3(along,0.);
    }
    gl_Position=projectionMatrix*P;
    // Light: from the sky and the ground, from the sun, most of all from a sun behind it.
    back=max(0.,dot(-to,sun));
    float scatter=kind==2.||kind==5.?.6+1.9*pow(back,4.):kind==3.?.5+1.1*pow(back,3.):1.;
    bool snow=kind==2.||kind==3.;vec3 c0=bounce*(snow?1.02:.8)*(snow?.62+.38*min(1.,more.x):1.)+keyLight*.16*scatter*(snow?more.x:1.);
    for(int i=0;i<2;i++){vec3 L=lamp[i].xyz-c;float r2=dot(L,L);c0+=lampTint*lamp[i].w/(.06+r2)*exp(-.15*sqrt(r2));}
    float fade=kind==2.||kind==5.?.34*smoothstep(0.,.12,life)*(1.-life)*(1.-life):1.-smoothstep(.8,1.,life);
    lit=more.x;light=vec4(c0,alpha*fade);
  }`
const fragment=/*glsl*/`
  uniform vec3 sun,keyLight,bounce;uniform sampler2D fields;
  varying vec2 q;flat varying vec4 light;varying vec3 n0,n1,to;flat varying float kind,seed,lit;varying float back;
  void main(){
    float r=length(q);vec3 c;float a=light.a;
    if(kind<2.){
      // Water: a small lens. It shows the sky below and the ground above, a dark rim, and the sun as a point.
      if(r>1.)discard;float z=sqrt(1.-r*r),up=dot(q,vec2(n0.y,n1.y));
      float turned=smoothstep(-.75,.75,-up),rim=pow(1.-z,3.);
      c=mix(bounce*.22,bounce*1.75+keyLight*.05,turned)*(1.-.55*rim)+bounce*rim*.9;
      c+=keyLight*(1.8*pow(back,6.)*smoothstep(.95,.2,r)+7.*pow(back,24.)*smoothstep(.6,0.,r));
      vec2 g=q-vec2(-.32,.42);c+=keyLight*2.6*exp(-dot(g,g)*70.);
      a*=(kind==1.?.5:.82)*smoothstep(1.,.82,r)*(.45+.55*max(rim*1.6,turned));
    }else if(kind==2.||kind==5.){
      vec4 f=texture2D(fields,q*.11+vec2(seed*7.1,seed*3.3));float s=max(0.,1.-r*r);s*=s*mix(.12,1.9,smoothstep(.3,.7,f.r*.6+f.b*.4));
      c=light.rgb;a*=s;
    }else if(kind==3.){
      // A crumb: lit where it is turned to the light, and light goes through its thin edge.
      float w=atan(q.y,q.x),e=.74+.16*sin(w*3.+seed*31.)+.1*sin(w*5.+seed*57.);if(r>e)discard;
      vec3 n=normalize(n0*sqrt(max(0.,1.-r*r/(e*e)))+n1*q.x+cross(n0,n1)*q.y);if(dot(n,to)<0.)n=-n;
      c=light.rgb*(.62+.38*n.y)+keyLight*lit*(.2*max(0.,dot(n,sun))+.12*pow(r/e,3.)*back);a*=smoothstep(e,e*.86,r);
    }else{
      // Glass: hardly there, a green edge, and for a moment the whole sun.
      vec2 u=abs(q);float cut=max(u.x+.35*q.y*sin(seed*40.),u.y+.4*q.x*cos(seed*23.));if(cut>.8)discard;
      vec3 n=normalize(n0);if(dot(n,to)<0.)n=-n;float f=.04+.96*pow(1.-max(0.,dot(n,to)),5.);vec3 m=reflect(-to,n);
      float edge=smoothstep(.62,.8,cut),spark=pow(max(0.,dot(m,sun)),420.)*60.+pow(max(0.,dot(-to,normalize(sun+n*.18))),260.)*16.;
      c=mix(bounce*.35,bounce*1.7,m.y*.5+.5)*(f*3.+.12)+vec3(.55,.95,.82)*bounce*edge*.8+keyLight*spark;a*=clamp(.16+f*1.6+edge*.6+spark,0.,1.);
    }
    if(a<.002)discard;
    gl_FragColor=vec4(kind==2.||kind==3.?c:c*lit,a);
  }`
export class Spray{
  constructor(g){
    this.g=g;const geo=new T.InstancedBufferGeometry(),v=n=>new T.InstancedBufferAttribute(new Float32Array(COUNT*n),n).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));geo.setIndex([0,1,2,0,2,3])
    this.from=v(4);this.go=v(4);this.look=v(4);this.more=v(2);geo.setAttribute('from',this.from);geo.setAttribute('go',this.go);geo.setAttribute('look',this.look);geo.setAttribute('more',this.more);geo.instanceCount=COUNT
    const u=g.u,own=(k,d)=>u[k]??{value:d}
    this.u={now:{value:0},step1:{value:1/1200},pixel:{value:.0004},gale:{value:new T.Vector3()},lamp:{value:[new T.Vector4(),new T.Vector4()]},lampTint:{value:new T.Vector3(1,.05,.03)},
      sun:own('sun',new T.Vector3(0,.5,-1)),keyLight:own('keyLight',new T.Vector3(3,2.6,2)),bounce:own('bounce',new T.Vector3(.4,.45,.5)),eyePos:own('eyePos',new T.Vector3()),fields:own('fields',null)}
    this.mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms:this.u,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide,
      // (the alpha of the picture says what a surface is, optics.js: leave it alone)
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=192;this.mesh.layers.set(7);this.mesh.name='Film spray';g.scene.add(this.mesh);this.at=0;this.dirty=false
  }
  throw(kind,at,vx,vy,vz,{size=.004,life=1,drag=1,birth=0,seed=0,glow=1,spin=9}={}){
    const i=this.at;this.at=(i+1)%COUNT
    this.from.setXYZW(i,at.x,at.y,at.z,birth);this.go.setXYZW(i,vx,vy,vz,life);this.look.setXYZW(i,size,kind,seed,drag);this.more.setXY(i,glow,spin);this.dirty=true
  }
  // Before each drawing. step: seconds of the drive between two samples of a picture; height: lines of the picture.
  update(now,step,cam,height){
    this.u.now.value=now;this.u.step1.value=step;this.u.pixel.value=1/(cam.projectionMatrix.elements[5]*height*.5)*.55
    if(this.dirty){for(const a of [this.from,this.go,this.look,this.more])a.needsUpdate=true;this.dirty=false}
  }
  clear(){this.go.array.fill(0);this.go.needsUpdate=true;this.at=0;this.u.gale.value.set(0,0,0);for(const l of this.u.lamp.value)l.set(0,0,0,0)}
  free(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}

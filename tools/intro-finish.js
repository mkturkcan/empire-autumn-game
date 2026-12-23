// The finishing of the opening film, on the card, right after each picture (tools/intro-stage.js):
//   the gaps between the sub-pictures → the film curve of the game → a painter's eye → letters → light that spills in the emulsion → the grade of the shot → grain and gate.
// The painter: an anisotropic Kuwahara filter (Kyprianidis and others, 2009/2010). Every point takes the mean of the calmest of eight sectors round it, the
// sectors stretched along the edge that runs there. Its size follows what the eye should do: nothing at all on the hero of the shot, full at the borders
// and in what lies out of focus.
import * as T from 'three'
const vs='varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const head=`precision highp float;varying vec2 uv0;float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 lin(vec3 c){return mix(c/12.92,pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 enc(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`
const {min}=Math
const half=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,...o})
// What a shot may set; the grade is in light that the screen shows (0..1).
export const plain={fill:1.7,heaven:1,shade:0,close:0,deep:.1,paint:7,eye:[.5,.5,.3,.34],border:1,soft:1,hero:1,ev:0,contrast:1.06,pivot:.4,sat:1,lift:[0,0,0],shadow:[1,1,1],light:[1,1,1],tone:0,halation:.5,bloom:.35,grain:.045,weave:1,vignette:.25,black:0,crisp:.25,fade:1,hueA:null,hueB:null,pull:0}
export class Finish{
  constructor(r,g){
    this.r=r;this.g=g
    const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));this.quad=q
    this.eye=new T.OrthographicCamera(-1,1,1,-1,.1,10)
    const u=v=>({value:v}),V2=T.Vector2,V3=T.Vector3,V4=T.Vector4
    this.dev=half(4,4);this.whole=half(4,4);this.swept=half(4,4);this.half1=half(4,4);this.half2=half(4,4);this.paint=half(4,4);this.comp=half(4,4);this.chain=Array.from({length:7},()=>half(4,4));this.up=Array.from({length:6},()=>half(4,4))
    this.tensor=this.pass(`uniform sampler2D map;uniform vec2 px;
      vec3 s(float x,float y){return texture2D(map,uv0+vec2(x,y)*px).rgb;}
      void main(){vec3 a=s(-1.,-1.),b=s(0.,-1.),c=s(1.,-1.),d=s(-1.,0.),e=s(1.,0.),f=s(-1.,1.),g=s(0.,1.),h=s(1.,1.);
      vec3 X=(c+2.*e+h-a-2.*d-f)*.25,Y=(f+2.*g+h-a-2.*b-c)*.25;gl_FragColor=vec4(dot(X,X),dot(Y,Y),dot(X,Y),1.);}`,{map:u(null),px:u(new V2())})
    // What moves is the mean of N pictures, one step apart. Each point there takes the mean over one step along its way (flow: Film.track), so the steps close to one
    // smooth streak; what stands still neither gives nor takes.
    this.drag=this.pass(`uniform sampler2D map,flow;uniform vec2 unit;uniform float tall;
      void main(){vec4 own=texture2D(map,uv0),F=texture2D(flow,uv0);vec2 v=F.z>1e-12?F.xy/F.z:vec2(0.);float l=length(v),L=l*tall;if(L<.6){gl_FragColor=own;return;}
      float n=min(48.,ceil(L)+1.);vec3 s=vec3(0.);float w=0.;for(int i=0;i<48;i++){float f=float(i);if(f>=n)break;vec2 at=uv0+v*unit*((f+.5)/n-.5);vec4 q=texture2D(flow,at);float k=q.z>1e-12?length(q.xy/q.z):0.,g=.02+smoothstep(.2,.65,k/l);s+=max(texture2D(map,at).rgb,vec3(0.))*g;w+=g;}
      gl_FragColor=vec4(mix(own.rgb,s/w,smoothstep(.6,1.2,L)),own.a);}`,{map:u(null),flow:u(null),unit:u(new V2()),tall:u(1)})
    // What lies out of focus is the mean of N pictures from N places on the lens: a lamp would be N dots. Each point there takes the mean of a small disc, as
    // wide as the gaps between them; what is sharp neither gives nor takes. (In the light of the scene, before the curve.) heaven: a gray filter over the sky alone,
    // so that clouds near the sun keep their drawing.
    this.fill=this.pass(`uniform sampler2D map,info;uniform vec2 px,tanHalf;uniform float k,heaven;uniform vec3 eyeR,eyeU,eyeF;uniform vec4 waveAt[4],waveUp[4];uniform vec2 waveOf[4];uniform int waves;
      // Rings on the water of the road (Film.rings): where a point of the picture lies on the plane of the water, how the surface tilts there, and which other
      // point of the world the tilted mirror shows instead. at: from the eye to the place; w: seconds since; up.w: strength; of: length of a wave.
      vec2 stirred(vec2 uv){
        vec3 D=normalize(eyeF+eyeR*(uv.x*2.-1.)*tanHalf.x+eyeU*(uv.y*2.-1.)*tanHalf.y),D1=D;
        for(int i=0;i<4;i++){if(i>=waves)break;vec3 up=waveUp[i].xyz;float dn=dot(D,up);if(dn>-.002)continue;
          vec3 q=D*(dot(waveAt[i].xyz,up)/dn)-waveAt[i].xyz;float r=length(q),age=waveAt[i].w,span=waveOf[i].x,front=(.16+3.2*span)*age+.02,x=(r-front*.7)/(.3*front+span);
          float tilt=waveUp[i].w*exp(-x*x-age*waveOf[i].y)*smoothstep(.03,.06,r)/(1.+3.*r)*cos(6.2832*(r-front*.82)/(span*(1.+.25*age)));
          vec3 del=q/max(r,1e-4)*tilt;D1+=2.*dot(D,del)*up-2.*dn*del;}
        float z=dot(D1,eyeF);return z>.05?vec2(dot(D1,eyeR)/tanHalf.x,dot(D1,eyeU)/tanHalf.y)/z*.5+.5:uv;}
      void main(){vec2 uv1=waves>0?clamp(stirred(uv0),vec2(.001),vec2(.999)):uv0;vec4 own=texture2D(map,uv1);own.rgb*=mix(1.,heaven,1.-smoothstep(.0012,.0026,own.a));float c=min(texture2D(info,uv1).x*k,40.);if(c<.7){gl_FragColor=own;return;}
      vec3 s=own.rgb;float w=1.;
      for(int i=1;i<64;i++){float f=float(i),a=f*2.399963,x=sqrt(f/63.5);vec2 at=uv1+vec2(cos(a),sin(a))*x*c*px;float g=smoothstep(.3,.8,texture2D(info,at).x*k/c)*(1.-.72*x*x);vec4 q=texture2D(map,at);s+=max(q.rgb,vec3(0.))*mix(1.,heaven,1.-smoothstep(.0012,.0026,q.a))*g;w+=g;}
      gl_FragColor=vec4(mix(own.rgb,s/w,smoothstep(.7,1.4,c)),own.a);}`,{map:u(null),info:u(null),px:u(new V2()),k:u(0),heaven:u(1),tanHalf:u(new V2(1,1)),eyeR:u(new V3()),eyeU:u(new V3()),eyeF:u(new V3()),waveAt:{value:Array.from({length:4},()=>new V4())},waveUp:{value:Array.from({length:4},()=>new V4())},waveOf:{value:Array.from({length:4},()=>new V2())},waves:u(0)})
    this.blur=this.pass(`uniform sampler2D map;uniform vec2 px;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);s+=texture2D(map,uv0+float(i)*px)*g;w+=g;}gl_FragColor=s/w;}`,{map:u(null),px:u(new V2())})
    this.akf=this.pass(`uniform sampler2D map,flow,info,mean;uniform vec2 px;uniform vec4 look;uniform float size,border,soft,hero,aspect,shade;
      void main(){
        vec3 own=texture2D(map,uv0).rgb;vec4 I=texture2D(info,uv0);
        vec2 e=(uv0-look.xy)/look.zw;float far=smoothstep(.8,1.9,length(e))*border,blurred=smoothstep(1.2,7.,I.x)*soft;
        float dark=(1.-smoothstep(.10,.34,max(lum(texture2D(mean,uv0).rgb),.85*lum(own))))*shade*(1.-.6*I.y);float m=clamp(max(max(far,blurred)-I.y*hero*(1.-blurred),dark),0.,1.),R=size*m;
        if(R<.9){gl_FragColor=vec4(own,m);return;}
        vec3 g=texture2D(flow,uv0).xyz;float root=sqrt(max(0.,(g.y-g.x)*(g.y-g.x)+4.*g.z*g.z)),l1=.5*(g.x+g.y+root),l2=.5*(g.x+g.y-root);
        vec2 v=vec2(l1-g.x,-g.z),t=length(v)>1e-7?normalize(v):vec2(0.,1.);float phi=-atan(t.y,t.x),A=l1+l2>1e-7?(l1-l2)/(l1+l2):0.;
        float a=R*clamp(1.+A,.1,2.),b=R*clamp(1./(1.+A),.1,2.),cs=cos(phi),sn=sin(phi);
        mat2 SR=mat2(.5/a,0.,0.,.5/b)*mat2(cs,-sn,sn,cs);
        float mx=sqrt(a*a*cs*cs+b*b*sn*sn),my=sqrt(a*a*sn*sn+b*b*cs*cs),step1=max(1.,R/7.);
        int nx=int(mx/step1),ny=int(my/step1);
        float zeta=2./max(R/step1,2.),z0=.58,sz=sin(z0),eta=(zeta+cos(z0))/(sz*sz);
        vec4 M[8];vec3 S[8];for(int k=0;k<8;k++){M[k]=vec4(0.);S[k]=vec3(0.);}
        for(int y=-ny;y<=ny;y++)for(int x=-nx;x<=nx;x++){
          vec2 at=vec2(float(x),float(y))*step1,p=SR*at;if(dot(p,p)>.25)continue;
          vec3 c=texture2D(map,uv0+at*px).rgb;float w[8],sum=0.,z,vx=zeta-eta*p.x*p.x,vy=zeta-eta*p.y*p.y;
          z=max(0.,p.y+vx);w[0]=z*z;z=max(0.,-p.x+vy);w[2]=z*z;z=max(0.,-p.y+vx);w[4]=z*z;z=max(0.,p.x+vy);w[6]=z*z;
          vec2 q=.7071068*vec2(p.x-p.y,p.x+p.y);vx=zeta-eta*q.x*q.x;vy=zeta-eta*q.y*q.y;
          z=max(0.,q.y+vx);w[1]=z*z;z=max(0.,-q.x+vy);w[3]=z*z;z=max(0.,-q.y+vx);w[5]=z*z;z=max(0.,q.x+vy);w[7]=z*z;
          for(int k=0;k<8;k++)sum+=w[k];float G=exp(-3.125*dot(p,p))/max(sum,1e-6);
          for(int k=0;k<8;k++){float wk=w[k]*G;M[k]+=vec4(c*wk,wk);S[k]+=c*c*wk;}
        }
        vec4 o=vec4(0.);for(int k=0;k<8;k++){float W=max(M[k].w,1e-6);vec3 mean=M[k].rgb/W,va=abs(S[k]/W-mean*mean);float s2=va.r+va.g+va.b,wk=1./(1.+pow(1600.*s2,2.));o+=vec4(mean*wk,wk);}
        gl_FragColor=vec4(mix(own,o.rgb/max(o.a,1e-6),smoothstep(.9,2.2,R)),m);
      }`,{map:u(null),flow:u(null),info:u(null),mean:u(null),shade:u(0),px:u(new V2()),look:u(new V4()),size:u(8),border:u(1),soft:u(1),hero:u(1),aspect:u(1.78)})
    // Letters: `behind` is hidden by what stands nearer than the plane of the shot, `over` lies on everything. Then all goes on in linear light.
    this.set=this.pass(`uniform sampler2D map,info,behind,over,card;uniform vec2 on;uniform vec3 cover;uniform float lit,aspect;uniform vec3 air;uniform vec4 winA[6],winB[6];uniform int wins;
      void main(){vec3 c=lin(texture2D(map,uv0).rgb);
      // The air of the shot, then the windows of the colourist: soft ellipses that lift, cool or hold back a part of the picture.
      c=mix(air,c,clamp(texture2D(info,uv0).a,0.,1.));
      // The picture of the front page comes in under the letters.
      if(cover.z>0.)c=mix(c,lin(texture2D(card,(uv0-.5)*cover.xy+.5).rgb),cover.z);
      for(int i=0;i<6;i++){if(i>=wins)break;vec2 d=(uv0-winA[i].xy)*vec2(aspect,1.)/winA[i].zw;c*=mix(vec3(1.),winB[i].rgb,exp(-dot(d,d)*winB[i].w));}
      if(on.x>0.){vec4 t=texture2D(behind,uv0);float a=t.a*(1.-texture2D(info,uv0).z);vec3 k=lin(t.rgb/max(t.a,1e-4));c=mix(c,k*mix(1.,.35+1.3*lum(c),lit)*on.x,a);}
      if(on.y>0.){vec4 t=texture2D(over,uv0);c=mix(c,lin(t.rgb/max(t.a,1e-4))*on.y,t.a);}
      gl_FragColor=vec4(c,1.);}`,{map:u(null),info:u(null),behind:u(null),over:u(null),card:u(null),cover:u(new V3(1,1,0)),on:u(new V2()),lit:u(0),aspect:u(1.78),air:u(new V3()),winA:{value:Array.from({length:6},()=>new V4())},winB:{value:Array.from({length:6},()=>new V4())},wins:u(0)})
    // What is brighter than white in the scene, and white letters, spill.
    this.hot=this.pass(`uniform sampler2D scene,comp,meter,info;uniform float cap;uniform float exposure,autoKey,keyShift,autoStrength,autoLow,autoHigh;
      void main(){vec3 seen=texture2D(meter,vec2(.5)).rgb;float gain=exposure*clamp(exp((autoKey+keyShift-seen.r)*autoStrength),autoLow,autoHigh)*(1.+.7*seen.g);
      vec3 c=min(max(texture2D(scene,uv0).rgb,vec3(0.))*gain,vec3(cap))*clamp(texture2D(info,uv0).a,0.,1.),k=texture2D(comp,uv0).rgb;float y=max(c.r,max(c.g,c.b));
      vec3 h=c*max(0.,y-1.1)/max(y,1e-4);h=h/(1.+lum(h)*.05);float w=max(k.r,max(k.g,k.b));gl_FragColor=vec4(max(h,k*smoothstep(.93,1.25,w)*.9),1.);}`,
      {scene:u(null),comp:u(null),meter:u(null),info:u(null),cap:u(24),exposure:u(1),autoKey:u(0),keyShift:u(0),autoStrength:u(0),autoLow:u(1),autoHigh:u(1)})
    this.down=this.pass(`uniform sampler2D map;uniform vec2 px;void main(){vec4 s=texture2D(map,uv0)*4.;s+=texture2D(map,uv0+px*vec2(1.,1.))+texture2D(map,uv0+px*vec2(-1.,1.))+texture2D(map,uv0+px*vec2(1.,-1.))+texture2D(map,uv0+px*vec2(-1.,-1.));gl_FragColor=s/8.;}`,{map:u(null),px:u(new V2())})
    this.rise=this.pass(`uniform sampler2D map,add;uniform vec2 px;uniform float w;void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture2D(map,uv0+vec2(float(x),float(y))*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(mix(texture2D(add,uv0).rgb,s/16.,w),1.);}`,{map:u(null),add:u(null),px:u(new V2()),w:u(.5)})
    this.last=this.pass(`uniform sampler2D comp,tight,wide,info;uniform vec2 px;uniform vec4 gate,look;uniform vec3 lift,shadow,light,hueA,hueB;uniform float ev,contrast,pivot,sat,tone,halation,bloom,grain,frame,vignette,black,crisp,fade,pull,aspect,scale,close,deep;
      float bell(vec2 p){return h21(p)+h21(p+17.13)+h21(p+41.7)+h21(p+73.9)-2.;}
      float grainAt(vec2 p){p/=scale;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 s=vec2(frame*13.37,frame*7.91);return mix(mix(bell(i+s),bell(i+s+vec2(1.,0.)),f.x),mix(bell(i+s+vec2(0.,1.)),bell(i+s+vec2(1.,1.)),f.x),f.y);}
      vec3 hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.),p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)),q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}
      void main(){
        vec2 c0=uv0-.5;float cs=cos(gate.z),sn=sin(gate.z);c0=vec2(c0.x*aspect*cs-c0.y*sn,(c0.x*aspect*sn+c0.y*cs));c0.x/=aspect;vec2 uv=c0*gate.w+.5+gate.xy;
        vec3 c=texture2D(comp,uv).rgb;
        if(crisp>0.){vec3 n=(texture2D(comp,uv+vec2(px.x,0.)).rgb+texture2D(comp,uv-vec2(px.x,0.)).rgb+texture2D(comp,uv+vec2(0.,px.y)).rgb+texture2D(comp,uv-vec2(0.,px.y)).rgb)*.25;vec3 d=c-n;c+=clamp(d,-.06,.06)*crisp*(1.-smoothstep(1.,4.,texture2D(info,uv).x));}
        vec3 near=texture2D(tight,uv).rgb,far=texture2D(wide,uv).rgb;
        // (light that comes back from the base of the film has passed the blue and the green layer already: it is red, then orange)
        c+=(near*vec3(1.,.30,.10)*.55+far*vec3(1.,.42,.17)*.5)*halation+far*vec3(1.,.93,.84)*bloom*.55;
        c*=exp2(ev);
        float v=dot((uv0-.5)*vec2(1.,.82),(uv0-.5)*vec2(1.,.82));c*=1.-vignette*smoothstep(.06,.46,v);
        // From here on in the values of the screen.
        c=max(c,vec3(0.));float hi=max(c.r,max(c.g,c.b));c=hi>.8?c*(.8+.2*(1.-exp(-(hi-.8)/.2)))/hi+max(0.,hi-1.)*.12*vec3(1.):c;c=enc(min(c,vec3(1.)));
        // An S round the pivot that never reaches the ends: no colour burns out, none drowns.
        vec3 lo=pivot*pow(c/pivot,vec3(contrast)),up=1.-(1.-pivot)*pow(max(1.-c,vec3(0.))/(1.-pivot),vec3(contrast));c=mix(lo,up,step(vec3(pivot),c));
        // The shade closes to a few large shapes: its values draw together round one dark tone.
        float l=lum(c),shut=close*(1.-smoothstep(.13,.42,l)),to=mix(l,deep,shut*.62);c*=to/max(l,.004);c=mix(vec3(to),c,smoothstep(.0,.05,l));
        // Two colours carry a shot: the shadows lean to one, the lights to the other.
        l=lum(c);vec3 two=mix(shadow/max(lum(shadow),.01),light/max(lum(light),.01),smoothstep(.12,.78,l));c=mix(c,c*two,tone*(1.-.75*smoothstep(.8,1.,l)));
        l=lum(c);c=mix(vec3(l),c,sat);
        if(pull>0.){vec3 h=hsv(max(c,vec3(0.)));vec3 aim=abs(fract(h.x-hueA.x+.5)-.5)<abs(fract(h.x-hueB.x+.5)-.5)?hueA:hueB;vec3 p=clamp(abs(fract(aim.x+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.),w=h.z*mix(vec3(1.),p,h.y);w*=lum(c)/max(lum(w),1e-3);c=mix(c,w,pull*smoothstep(.06,.3,h.y));}
        c=c*(1.-lift)+lift;
        l=clamp(lum(c),0.,1.);float amount=grain*(.28+1.25*sqrt(l)*(1.-l)*1.35);vec2 at=gl_FragCoord.xy;
        float g0=grainAt(at);c+=amount*(vec3(g0)*.8+.32*vec3(grainAt(at+211.),grainAt(at+517.),grainAt(at+809.)));
        c*=fade;c+=(h21(at+frame)-.5)/255.;gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }`,{comp:u(null),tight:u(null),wide:u(null),info:u(null),px:u(new V2()),gate:u(new V4(0,0,0,1)),look:u(new V4()),lift:u(new V3()),shadow:u(new V3(1,1,1)),light:u(new V3(1,1,1)),hueA:u(new V3()),hueB:u(new V3()),
      ev:u(0),contrast:u(1),pivot:u(.4),sat:u(1),tone:u(0),halation:u(1),bloom:u(1),grain:u(0),frame:u(0),vignette:u(0),black:u(0),crisp:u(0),fade:u(1),pull:u(0),aspect:u(1.78),scale:u(2),close:u(0),deep:u(.1)})
    this.plate=false // (true: no grain yet, it comes with the size of the file, tools/intro.mjs cut)
    this.sheets=[0,1].map(()=>{const c=new OffscreenCanvas(4,4),t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.premultiplyAlpha=true;return {c,x:c.getContext('2d'),t}})
  }
  free(){for(const t of [this.dev,this.whole,this.half1,this.half2,this.paint,this.comp,...this.chain,...this.up])t.dispose();for(const s of this.sheets)s.t.dispose()}
  pass(fs,uniforms){const m=new T.Mesh(this.quad,new T.ShaderMaterial({vertexShader:vs,fragmentShader:head+fs,uniforms,depthTest:false,depthWrite:false}));m.frustumCulled=false;return m}
  draw(mesh,to,set={}){for(const k in set){const u=mesh.material.uniforms[k];if(u.value?.fromArray&&Array.isArray(set[k]))u.value.fromArray(set[k]);else u.value=set[k]}this.r.setRenderTarget(to);this.r.render(mesh,this.eye)}
  size(W,H){
    if(this.W===W&&this.H===H)return
    this.W=W;this.H=H;for(const t of [this.dev,this.paint,this.comp])t.setSize(W,H);for(const t of [this.half1,this.half2])t.setSize(W>>1,H>>1)
    this.chain.forEach((t,i)=>t.setSize(Math.max(2,W>>i+1),Math.max(2,H>>i+1)));this.up.forEach((t,i)=>t.setSize(Math.max(2,W>>i+1),Math.max(2,H>>i+1)))
    for(const s of this.sheets){s.c.width=W;s.c.height=H;s.t.dispose()}
  }
  // One sheet of letters: paint(x,t,W,H) draws on a clear canvas of the size of the picture.
  letters(i,paint,t,stage){const s=this.sheets[i],{W,H}=this;s.x.setTransform(1,0,0,1,0,0);s.x.clearRect(0,0,W,H);s.x.save();const on=paint(s.x,t,W,H,stage);s.x.restore();s.t.needsUpdate=true;return on===false?0:1}
  // win: [{at:[x,y] of the picture from its lower left corner, or a point of the world, r:[width,height] in heights of the picture, gain:[r,g,b], hard}]
  windows(list=[],camera){const m=this.set.material.uniforms;list.slice(0,6).forEach((w,i)=>{let p=w.at;if(p.isVector3){const q=p.clone().project(camera);p=[q.x*.5+.5,q.y*.5+.5]}m.winA.value[i].set(p[0],p[1],...w.r);m.winB.value[i].set(...w.gain,w.hard??1.4)});return {wins:Math.min(6,list.length)}}
  run({film:o,info,flow,t,shot,frame,camera,stage}){
    const {r}=this,W=r.domElement.width,H=r.domElement.height,f={...plain,...(typeof shot.fin==='function'?shot.fin(t,stage):shot.fin)},s=H/1080,px=[1/W,1/H]
    this.size(W,H);this.f=f
    // The game's own lens and film: glare, drops on the lens, curve. On a target of ours instead of the screen.
    const seen=o.u.accumulated,first=seen.value,{width:w0,height:h0}=first.image;let mean=first
    if(flow&&f.drag!==0){if(this.swept.width!==w0||this.swept.height!==h0)this.swept.setSize(w0,h0);this.draw(this.drag,this.swept,{map:first,flow,unit:[.01*h0/w0,.01],tall:.01*h0});mean=seen.value=this.swept.texture}
    const waves=stage?.waves?.slice(0,4)??[]
    if(waves.length){
      const u=this.fill.material.uniforms,c=stage.steady??camera,m=c.matrixWorld.elements,eye=c.position;u.eyeR.value.set(m[0],m[1],m[2]);u.eyeU.value.set(m[4],m[5],m[6]);u.eyeF.value.set(-m[8],-m[9],-m[10])
      const h=Math.tan(c.fov*Math.PI/360);u.tanHalf.value.set(h*W/H,h);waves.forEach((w,i)=>{u.waveAt.value[i].set(w.at.x-eye.x,w.at.y-eye.y,w.at.z-eye.z,w.age);u.waveUp.value[i].set(w.up.x,w.up.y,w.up.z,w.much);u.waveOf.value[i].set(w.long,w.fade??1.1)})
    }
    if(f.fill>0||waves.length){if(this.whole.width!==w0||this.whole.height!==h0)this.whole.setSize(w0,h0);this.draw(this.fill,this.whole,{map:mean,info,px:[1/w0,1/h0],k:h0/1080*f.fill/Math.sqrt(stage?.count||stage?.N||24),heaven:1,waves:waves.length});seen.value=this.whole.texture}
    r.setRenderTarget(this.dev);r.render(o.film,o.camera);seen.value=first
    let from=this.dev
    if(f.paint>0){
      this.draw(this.tensor,this.half1,{map:from.texture,px:[2/W,2/H]});this.draw(this.blur,this.half2,{map:this.half1.texture,px:[2/W,0]});this.draw(this.blur,this.half1,{map:this.half2.texture,px:[0,2/H]})
      // (how bright it is round a point: the picture, five times halved)
      for(let i=0;i<5;i++)this.draw(this.down,this.chain[i],{map:i?this.chain[i-1].texture:from.texture,px:i?[1/this.chain[i-1].width,1/this.chain[i-1].height]:px})
      this.draw(this.akf,this.paint,{map:from.texture,flow:this.half1.texture,info,mean:this.chain[4].texture,shade:f.shade,px,look:f.eye,size:f.paint*s,border:f.border,soft:f.soft,hero:f.hero,aspect:W/H});from=this.paint
    }
    const behind=shot.behind?this.letters(0,shot.behind,t,stage):0,over=shot.over?this.letters(1,shot.over,t,stage):0,card=this.card,mixed=card&&shot.plate?shot.plate.mix(t):0
    this.draw(this.set,this.comp,{map:from.texture,info,behind:this.sheets[0].t,over:this.sheets[1].t,on:[behind*(f.type??1),over*(f.type??1)],lit:f.lit??0,aspect:W/H,air:f.air??[0,0,0],card,cover:card?[min(1,W/H/(card.image.width/card.image.height)),min(1,card.image.width/card.image.height/(W/H)),mixed]:[1,1,0],...this.windows(f.win,camera)})
    const u=o.u,cu=(k)=>u[k].value
    this.draw(this.hot,this.chain[0],{scene:f.fill>0||waves.length?this.whole.texture:mean,comp:this.comp.texture,info,cap:f.cap??24,meter:cu('meter'),exposure:cu('exposure'),autoKey:cu('autoKey'),keyShift:cu('keyShift'),autoStrength:cu('autoStrength'),autoLow:cu('autoLow'),autoHigh:cu('autoHigh')})
    const C=this.chain,U=this.up
    for(let i=1;i<C.length;i++)this.draw(this.down,C[i],{map:C[i-1].texture,px:[1/C[i-1].width,1/C[i-1].height]})
    let last=C[C.length-1];for(let i=U.length-1;i>=1;i--){this.draw(this.rise,U[i],{map:last.texture,add:C[i].texture,px:[1/last.width,1/last.height],w:i>2?.55:.52});last=U[i]}
    // Two sizes of glow: the tight one from the third step down, the wide one from the whole ladder.
    this.draw(this.rise,U[0],{map:C[3].texture,add:C[2].texture,px:[1/C[3].width,1/C[3].height],w:.55})
    const n=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return (x-Math.floor(x))*2-1},w=f.weave*.00042
    this.draw(this.last,shot.to??null,{comp:this.comp.texture,tight:U[0].texture,wide:U[1].texture,info,px,gate:[w*(.7*Math.sin(t*2.1)+.55*n(frame,1)),w*1.6*(.6*Math.sin(t*1.7+1)+.6*n(frame,2)),w*.35*n(Math.floor(frame/3),3),1/1.0035],look:f.eye,
      lift:f.lift,shadow:f.shadow,light:f.light,hueA:f.hueA??[0,0,0],hueB:f.hueB??[0,0,0],pull:f.pull,ev:f.ev,contrast:f.contrast,pivot:f.pivot,sat:f.sat,tone:f.tone,halation:f.halation,bloom:f.bloom,grain:this.plate?0:f.grain,frame,vignette:f.vignette,black:f.black,crisp:f.crisp,fade:f.fade,close:f.close,deep:f.deep,aspect:W/H,scale:Math.max(1,.85*s)})
  }
}

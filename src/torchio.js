// Torchio: the press for phones and tablets. A page there may take some hundred megabytes and is thrown out when it takes more, and the light game alone had
// 460 MB of finished pictures on the card. Every graphics chip in a phone reads pictures as blocks of 4 by 4 points (ASTC, 16 bytes each): a quarter of the memory,
// the same number of points, and less to fetch for each look. The card makes the blocks itself, right after a picture has arrived there:
//   const t=torchio(renderer)      // null where the chip does not read such blocks
//   t.take(texture)                // from now on the texture lies there in blocks; false: it is not a picture for this
// Nobody has to say which pictures are fit for it: each one is compared with what went in, and what comes out too far off (data in four channels that have nothing
// to do with each other) or wrong (a driver that takes the blocks and shows something else) stays as it was.
// A block here is one of three: a line of 16 tones through its colours; one of 8 through colour and alpha; or two lines of 4, where one channel goes its own way
// (height beside a colour, the second slope beside the first). Ends in 192 or 48 steps.
import * as T from 'three'
import {macchina,head} from './pressa.js'

export const fragment=head+/*glsl*/`
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D src;
uniform ivec2 size;
uniform int from[16];
// Bounds the compiler cannot see: it keeps the loops instead of writing them out.
uniform int levels,wide,many,rounds,parts;
uniform bool srgb;
uniform int slopes; // 1: a normal map, 2: nobody reads more than its first two channels
out uvec4 o;
vec4 c[16];
uvec4 B;int at;
// The next n bits of the block.
void put(uint v,int n){int w=at>>5,s=at&31;B[w]|=v<<uint(s);if(s+n>32)B[w+1]|=v>>uint(32-s);at+=n;}
// Five digits to the base of three in one byte, the way the format wants them.
uint trits(uint a,uint b,uint c,uint d,uint e){
  uint C=c==2u?(b==2u?12u|a:3u|a<<2|b<<4):c<<4|b<<2|a;
  return e==2u?(d==2u?(C&3u)|28u|(C>>2)<<5:C|96u|d<<7):C|d<<5|e<<7;
}
uint v[8];
uint digit(int i,int count,int n){return i<count?v[i]>>uint(n):0u;}
void ends(int count,int n){
  uint low=(1u<<uint(n))-1u;
  for(int i=0;i<count;i+=5){
    uint t=trits(digit(i,count,n),digit(i+1,count,n),digit(i+2,count,n),digit(i+3,count,n),digit(i+4,count,n));
    put(v[i]&low,n);put(t&3u,2);
    if(i+1<count){put(v[i+1]&low,n);put(t>>2&3u,2);}
    if(i+2<count){put(v[i+2]&low,n);put(t>>4&1u,1);}
    if(i+3<count){put(v[i+3]&low,n);put(t>>5&3u,2);}
    if(i+4<count){put(v[i+4]&low,n);put(t>>7,1);}
  }
}
uint turned(uint x){
  x=(x>>1&0x55555555u)|(x&0x55555555u)<<1;x=(x>>2&0x33333333u)|(x&0x33333333u)<<2;x=(x>>4&0x0f0f0f0fu)|(x&0x0f0f0f0fu)<<4;
  x=(x>>8&0x00ff00ffu)|(x&0x00ff00ffu)<<8;return x>>16|x<<16;
}
// An end on the grid of the format: its code, and the value that the card makes of it. The upper half mirrors the lower one.
vec4 snap(vec4 x,bool fine,out vec4 code){
  vec4 up=step(127.5,x),y,h,d;x=floor(mix(x,255.-x,up)+.5);
  if(fine){h=floor(x/4.);d=min(x-4.*h,2.);y=4.*h+d;code=d*64.+h*2.+up;}
  else{vec4 i=min(floor(x*.18548+.5),23.);h=floor(i/3.);d=i-3.*h;y=floor((22.*d+65.*h)/4.);code=d*16.+h*2.+up;}
  return mix(y,255.-y,up);
}
// ca, cb: the codes of both ends; a, b: their values; k: 4 bits for each texel's tone.
struct Line{vec4 ca,cb,a,b;uvec2 k;float err;};
// The line that comes closest to the texels: along its main axis first, then moved by least squares for the tones each texel has picked. w: what each channel counts.
Line fit(vec4 w,int bits,bool fine){
  Line best;best.ca=best.cb=best.a=best.b=vec4(0.);best.k=uvec2(0u);best.err=1e9;
  float N=float((1<<bits)-1),each=bits==4?4.:bits==3?9.:21.;vec4 m=vec4(0.);
  for(int i=0;i<many;i++)m+=c[i];
  m/=16.;
  mat4 M=mat4(0.);
  for(int i=0;i<many;i++){vec4 d=(c[i]-m)*w;M+=outerProduct(d,d);}
  vec4 x=M[0];float top=M[0][0];
  if(M[1][1]>top){top=M[1][1];x=M[1];}
  if(M[2][2]>top){top=M[2][2];x=M[2];}
  if(M[3][3]>top)x=M[3];
  for(int i=0;i<rounds*2;i++){x/=max(1e-5,max(max(abs(x.x),abs(x.y)),max(abs(x.z),abs(x.w))));x=M*x;}
  float l=dot(x,x),lo=0.,hi=0.;
  if(l>1e-9){x/=sqrt(l);for(int i=0;i<many;i++){float t=dot((c[i]-m)*w,x);lo=min(lo,t);hi=max(hi,t);}}
  // (back from the weighed channels to the true ones)
  x/=max(w,vec4(1e-3));x*=step(vec4(1e-3),w);
  vec4 a=m+x*lo,b=m+x*hi;
  for(int r=0;r<rounds;r++){
    vec4 ca,cb,va=snap(clamp(a,0.,255.),fine,ca),vb=snap(clamp(b,0.,255.),fine,cb),d=(vb-va)*w,X=vec4(0.),Y=vec4(0.);
    float dd=dot(d,d),err=0.,aa=0.,ab=0.,bb=0.;uvec2 k=uvec2(0u);
    for(int i=0;i<many;i++){
      float q=dd>0.?clamp(floor(dot((c[i]-va)*w,d)/dd*N+.5),0.,N):0.,s=q*each+(bits==4?floor(q/4.):0.);
      s=(s>32.?s+1.:s)/64.;
      vec4 e=(mix(va,vb,s)-c[i])*w;
      err+=dot(e,e);
      aa+=(1.-s)*(1.-s);ab+=(1.-s)*s;bb+=s*s;X+=(1.-s)*c[i];Y+=s*c[i];
      if(i<8)k.x|=uint(q)<<uint(4*i);else k.y|=uint(q)<<uint(4*i-32);
    }
    if(err<best.err){best.ca=ca;best.cb=cb;best.a=va;best.b=vb;best.k=k;best.err=err;}
    float det=aa*bb-ab*ab;
    if(err<1.||abs(det)<1e-3)break;
    a=(bb*X-ab*Y)/det;b=(aa*Y-ab*X)/det;
  }
  return best;
}
uint tone(uvec2 k,int i){return (i<8?k.x>>uint(4*i):k.y>>uint(4*i-32))&15u;}
void main(){
  int n=int(gl_FragCoord.y)*wide+int(gl_FragCoord.x),l=0;
  for(int i=1;i<levels;i++)if(n>=from[i])l=i;
  ivec2 s=max(size>>l,ivec2(1)),blocks=(s+3)>>2;
  n-=from[l];
  if(n>=blocks.x*blocks.y){o=uvec4(0u);return;}
  ivec2 home=ivec2(n%blocks.x,n/blocks.x)*4;
  bool cut=false;
  for(int i=0;i<many;i++){
    vec4 t=texelFetch(src,min(home+ivec2(i&3,i>>2),s-1),l);
    if(srgb)t.rgb=mix(1.055*pow(max(t.rgb,vec3(1e-6)),vec3(1./2.4))-.055,t.rgb*12.92,lessThan(t.rgb,vec3(.0031308)));
    c[i]=floor(t*255.+.5);if(c[i].a<254.5)cut=true;
  }
  if(slopes==2)cut=false;
  vec4 w=slopes==2?vec4(1.,1.,0.,0.):vec4(1.,1.,slopes==1?.4:1.,cut?slopes==1?.6:1.:0.);
  int bits=cut?3:4,plane=-1;
  Line one=fit(w,bits,true),two=one;
  // (a tone and a half off on the average: is there a channel that goes its own way?)
  float err=one.err;
  if(err>110.)for(int i=0;i<parts;i++)if(w[i]>0.){
    vec4 own=vec4(0.);own[i]=w[i];
    Line p=fit(w-own,2,false),q=fit(own,2,false);
    if(p.err+q.err<err){
      err=p.err+q.err;plane=i;one=p;two=q;
      one.ca[i]=q.ca[i];one.cb[i]=q.cb[i];one.a[i]=q.a[i];one.b[i]=q.b[i];
    }
  }
  if(plane>=0)bits=2;
  // The brighter end comes second, or the format takes the ends for something else.
  bool turn=dot(one.a.rgb,vec3(1.))>dot(one.b.rgb,vec3(1.));
  uvec4 a=uvec4(turn?one.cb:one.ca),b=uvec4(turn?one.ca:one.cb);
  for(int i=0;i<4;i++){v[2*i]=a[i];v[2*i+1]=b[i];}
  B=uvec4(0u);at=0;
  uint flip=turn?(1u<<uint(bits))-1u:0u;
  for(int i=0;i<many;i++){put(tone(one.k,i)^flip,bits);if(plane>=0)put(tone(two.k,i)^flip,2);}
  uvec4 tones=uvec4(turned(B.w),turned(B.z),turned(B.y),turned(B.x));
  B=uvec4(0u);at=0;
  put(plane>=0?0x442u:cut?0x53u:0x242u,11);put(0u,2);put(plane>=0||cut?12u:8u,4);
  ends(plane>=0||cut?8:6,plane>=0?4:6);
  if(plane>=0)put(uint(plane),2);
  o=B|tones;
}`

// What the press gives back must look like what went in: 64 by 64 points spread over the picture and its half (and over the layers of a pack), as numbers from 0 to 255.
// (slopes may be a little farther off: an eye sees colours, of a slope it sees only what the light makes of it)
// pack: 0 a picture, 1 a pack of them, 2 a single layer beside its place in a pack.
const SPOTS=64,FAR=7.2,STEEP=9
const verify=pack=>head+`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
uniform ${pack===1?'sampler2DArray':'sampler2D'} src;uniform ${pack?'sampler2DArray':'sampler2D'} made;
uniform ivec3 size;uniform int layer;
uniform bool srgb;
out vec4 o;
vec3 code(vec3 c){return srgb?mix(1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,c*12.92,lessThan(c,vec3(.0031308))):c;}
void main(){
  ivec2 n=ivec2(gl_FragCoord.xy);int k=n.y*${SPOTS}+n.x,l=k&1;ivec2 s=max(size.xy>>l,ivec2(1));
  // (a walk that meets every place in a block and every part of the picture)
  ivec2 p=ivec2(fract(vec2(k)*vec2(.7548777,.5698403))*vec2(s));
  ${pack?'ivec3 q=ivec3(p,'+(pack>1?'layer':'k%size.z')+');':'ivec2 q=p;'}
  vec4 a=texelFetch(src,${pack>1?'p':'q'},l),b=texelFetch(made,q,l);
  o=vec4(min(abs(code(a.rgb)-code(b.rgb))*4.,1.),a.a<.998||b.a<.998?min(abs(a.a-b.a)*4.,1.):0.);
}`
const plain=head+'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'

export function torchio(renderer){
  const gl=renderer?.getContext?.(),ext=gl?.getExtension?.('WEBGL_compressed_texture_astc')
  if(!ext||typeof WebGL2RenderingContext==='undefined'||!renderer.properties)return null
  const G=WebGL2RenderingContext.prototype,T2=gl.TEXTURE_2D,T3=gl.TEXTURE_2D_ARRAY,formats={linear:ext.COMPRESSED_RGBA_ASTC_4x4_KHR,srgb:ext.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR}
  const press=macchina(gl,{formats,blocks:fragment}),aniso=gl.getExtension('EXT_texture_filter_anisotropic'),keep=['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','TEXTURE_WRAP_S','TEXTURE_WRAP_T','TEXTURE_WRAP_R','TEXTURE_MIN_LOD','TEXTURE_MAX_LOD','TEXTURE_BASE_LEVEL','TEXTURE_MAX_LEVEL']
  const done=new WeakMap(),me={count:0,halved:0,before:0,after:0,ms:0,bad:'',left:[],worst:0},eyes=[]
  let fb=null,dock=null,dockKey=''
  // The size of a picture as it lies on the card.
  const shape=t=>{const i=t.image,w=i?.naturalWidth||i?.videoWidth||i?.width||0,h=i?.naturalHeight||i?.videoHeight||i?.height||0;return [w,h,t.isDataArrayTexture||t.isArrayTexture?i?.depth||0:0]}
  // A finished picture with all its smaller ones, four bytes a point. (What is drawn into, looked up point by point or changed all the time stays as it is.)
  const fits=t=>{
    if(!t?.isTexture||done.has(t)||t.isRenderTargetTexture||t.isDepthTexture||t.isCubeTexture||t.isData3DTexture||t.isVideoTexture||t.isCompressedTexture||t.userData?.exact)return null
    if(!t.generateMipmaps||t.format!==T.RGBAFormat||t.type!==T.UnsignedByteType||t.internalFormat||!(t.minFilter===T.LinearMipmapLinearFilter||t.minFilter===T.LinearMipmapNearestFilter))return null
    const [w,h,d]=shape(t);return w*h<16384||w%4||h%4?null:[w,h,d]
  }
  // How far off the worst channel is, on the average (root of the mean square, 0 to 255).
  const px=new Uint8Array(SPOTS*SPOTS*4)
  const check=(src,made,w,h,d,srgb,two,layer=-1)=>{
    const kind=layer>=0?2:d?1:0,eye=eyes[kind]??=(()=>{
      const p=gl.createProgram(),add=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o)}
      add(gl.VERTEX_SHADER,plain);add(gl.FRAGMENT_SHADER,verify(kind));gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)){me.bad='no eye: '+gl.getProgramInfoLog(p);return {}}
      const at=n=>gl.getUniformLocation(p,n);return {p,src:at('src'),made:at('made'),size:at('size'),srgb:at('srgb'),layer:at('layer')}
    })()
    if(!eye.p)return 255
    const target=d?T3:T2
    if(!eyes.sheet){
      eyes.sheet=gl.createTexture();eyes.fb=gl.createFramebuffer();eyes.vao=gl.createVertexArray()
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T2,eyes.sheet);G.texStorage2D.call(gl,T2,1,gl.RGBA8,SPOTS,SPOTS)
      gl.bindFramebuffer(gl.FRAMEBUFFER,eyes.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,eyes.sheet,0)
    }else gl.bindFramebuffer(gl.FRAMEBUFFER,eyes.fb)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(target,made);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(kind>1?T2:target,src)
    for(const k of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST])gl.disable(k)
    gl.colorMask(true,true,true,true);gl.viewport(0,0,SPOTS,SPOTS);gl.useProgram(eye.p);gl.bindVertexArray(eyes.vao)
    gl.uniform1i(eye.src,0);gl.uniform1i(eye.made,1);gl.uniform3i(eye.size,w,h,d||1);gl.uniform1i(eye.srgb,srgb?1:0);gl.uniform1i(eye.layer,Math.max(0,layer))
    gl.drawArrays(gl.TRIANGLES,0,3);px.fill(255);gl.readPixels(0,0,SPOTS,SPOTS,gl.RGBA,gl.UNSIGNED_BYTE,px)
    const sum=[0,0,0,0];for(let i=0;i<px.length;i++)sum[i&3]+=(px[i]/4)**2
    return Math.sqrt(Math.max(...two?sum.slice(0,2):sum)/(SPOTS*SPOTS))
  }
  // Work space on the card: one plain picture with all its levels.
  const table=(kind,w,h,levels)=>{
    const key=[kind,w,h].join()
    if(dockKey===key){gl.bindTexture(T2,dock);return dock}
    if(dock)gl.deleteTexture(dock);dock=gl.createTexture();dockKey=key;gl.bindTexture(T2,dock);G.texStorage2D.call(gl,T2,levels,kind,w,h)
    gl.texParameteri(T2,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST);gl.texParameteri(T2,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return dock
  }
  // One layer of a pack with all its levels, as a picture of its own.
  const lay=(old,kind,w,h,levels,z)=>{
    table(kind,w,h,levels)
    fb??=gl.createFramebuffer();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
    for(let l=0;l<levels;l++){gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,old,l,z);gl.copyTexSubImage2D(T2,l,0,0,0,0,Math.max(1,w>>l),Math.max(1,h>>l))}
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,null,0);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    return dock
  }
  function make(t,p,[w,h,d]){
    const old=p.__webglTexture,target=d?T3:T2,srgb=t.colorSpace===T.SRGBColorSpace,kind=srgb?formats.srgb:formats.linear,levels=Math.floor(Math.log2(Math.max(w,h)))+1,slopes=t.userData?.due?2:/normal|nor(_gl|_dx)?\b|-n\b/i.test(t.name||'')?1:0
    const fresh=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,old)
    const was=keep.map(k=>gl.getTexParameter(target,gl[k])),many=aniso?gl.getTexParameter(target,aniso.TEXTURE_MAX_ANISOTROPY_EXT):0
    gl.bindTexture(target,fresh)
    if(d)G.texStorage3D.call(gl,T3,levels,kind,w,h,d);else G.texStorage2D.call(gl,T2,levels,kind,w,h)
    keep.forEach((k,i)=>{if(was[i]!=null)k.endsWith('LOD')?gl.texParameterf(target,gl[k],was[i]):gl.texParameteri(target,gl[k],was[i])});if(many>1)gl.texParameterf(target,aniso.TEXTURE_MAX_ANISOTROPY_EXT,many)
    let ok=true
    for(let z=0;z<(d||1)&&ok;z++){
      const from=d?lay(old,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,w,h,levels,z):old
      gl.activeTexture(gl.TEXTURE0)
      ok=press.print(from,kind,w,h,levels,[0,0,1,1],(l,b,c,size,at)=>{
        gl.bindTexture(target,fresh)
        if(d)G.compressedTexSubImage3D.call(gl,T3,l,0,0,z,b,c,1,kind,size,at);else G.compressedTexSubImage2D.call(gl,T2,l,0,0,b,c,kind,size,at)
      },{slopes})
    }
    if(ok){
      const off=check(old,fresh,w,h,d,srgb,slopes>1),much=slopes?STEEP:FAR;me.worst=Math.max(me.worst,off>much?0:off)
      if(off>much){ok=false;done.set(t,true);me.left.push((t.name||t.image?.src?.split('/').pop()||w+'x'+h)+' '+off.toFixed(1));if(me.left.length>5&&!me.count)me.bad='nothing comes out right: '+me.left.join(', ')}
    }
    if(!ok){gl.deleteTexture(fresh);return !me.bad&&done.has(t)&&halve(t,p,old,w,h,d,srgb,was,many)}
    p.__webglTexture=fresh;gl.deleteTexture(old);return 1
  }
  // Data in four channels that have nothing to do with each other: such a picture keeps its bytes and gives up its largest size instead, where that is more than a
  // phone shows (from 768 on; its scene has 1,000 to 1,500 points across). The smaller ones are there already.
  function halve(t,p,old,w,h,d,srgb,was,many){
    if(d||Math.min(w,h)<768)return false
    const levels=Math.floor(Math.log2(Math.max(w,h))),fresh=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T2,fresh)
    G.texStorage2D.call(gl,T2,levels,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,w>>1,h>>1)
    keep.forEach((k,i)=>{if(was[i]!=null)k.endsWith('LOD')?gl.texParameterf(T2,gl[k],was[i]):gl.texParameteri(T2,gl[k],was[i])});if(many>1)gl.texParameterf(T2,aniso.TEXTURE_MAX_ANISOTROPY_EXT,many)
    fb??=gl.createFramebuffer();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
    let ok=true
    for(let l=0;l<levels&&ok;l++){
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,old,l+1);ok=gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
      if(ok)gl.copyTexSubImage2D(T2,l,0,0,0,0,Math.max(1,w>>l+1),Math.max(1,h>>l+1))
    }
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,null,0);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    if(!ok){gl.deleteTexture(fresh);return false}
    p.__webglTexture=fresh;gl.deleteTexture(old);me.halved++;return 1
  }
  me.take=t=>{
    const f=!me.bad&&fits(t);if(!f)return false
    const p=renderer.properties.get(t);if(!p.__webglTexture||p.__version!==t.version||gl.isContextLost())return false
    const t0=performance.now(),back=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();let ok=false
    try{ok=make(t,p,f)}catch(e){me.bad=String(e)}
    renderer.resetState();renderer.setRenderTarget(back,face,level)
    me.ms+=performance.now()-t0
    if(!ok){if(me.bad)console.warn('torchio',me.bad);return false}
    const all=f[0]*f[1]*(f[2]||1)*16/3;me.count++;me.before+=all;me.after+=all/4;done.set(t,true)
    // Somebody paints it anew after all: it comes back as a plain picture. (What has given its points away, sgombero.js, never does: there nothing more is sent.)
    t.generateMipmaps=false
    if(t.source.dataReady)Object.defineProperty(t,'needsUpdate',{configurable:true,set(on){if(!on)return;delete t.needsUpdate;t.generateMipmaps=true;done.delete(t);t.dispose();t.userData.exact=true;t.needsUpdate=true}})
    return true
  }
  // Everything here draws and binds for itself: three.js is told afterwards.
  const apart=f=>{
    const t0=performance.now(),back=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    try{return f()}catch(e){me.bad=String(e)}finally{renderer.resetState();renderer.setRenderTarget(back,face,level);me.ms+=performance.now()-t0}
  }
  // A pack whose layers go up one at a time, each as soon as it is there, and lie in blocks at once: all of them together were 120 MB of the page before the first
  // went up, and as much again on the card until they were pressed.  srgb: colours; slopes: as in make().
  //   const p=t.pila(w,h,layers,{srgb,slopes});p.strato(z,bytes) …;p.fine(texture)      null, false: not here, all of it the old way
  me.pila=(w,h,d,{srgb=false,slopes=0}={})=>{
    if(me.bad||gl.isContextLost()||w%4||h%4||w*h<16384)return null
    const kind=srgb?formats.srgb:formats.linear,base=srgb?gl.SRGB8_ALPHA8:gl.RGBA8,levels=Math.floor(Math.log2(Math.max(w,h)))+1;let fresh=null,laid=0
    const strato=(z,bytes)=>!me.bad&&!!apart(()=>{
      if(!fresh){fresh=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T3,fresh);G.texStorage3D.call(gl,T3,levels,kind,w,h,d);gl.texParameteri(T3,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST);gl.texParameteri(T3,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
      gl.activeTexture(gl.TEXTURE0);const from=table(base,w,h,levels)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
      for(const k of ['ROW_LENGTH','IMAGE_HEIGHT','SKIP_PIXELS','SKIP_ROWS','SKIP_IMAGES'])gl.pixelStorei(gl['UNPACK_'+k],0)
      G.texSubImage2D.call(gl,T2,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);gl.generateMipmap(T2)
      const ok=press.print(from,kind,w,h,levels,[0,0,1,1],(l,b,c,size,at)=>{gl.bindTexture(T3,fresh);G.compressedTexSubImage3D.call(gl,T3,l,0,0,z,b,c,1,kind,size,at)},{slopes})
      if(!ok){me.bad='no pack';return false}
      const off=check(from,fresh,w,h,d,srgb,slopes>1,z),much=slopes?STEEP:FAR;me.worst=Math.max(me.worst,off>much?0:off)
      // (the very first one shows whether this card reads what it has made. Later ones are pictures that are known to be fit for it.)
      if(off>much){me.left.push('layer '+z+' of '+d+' '+off.toFixed(1));if(!laid){me.bad='wrong blocks: '+off.toFixed(1);return false}}
      laid++;return true
    })
    const fine=t=>!!apart(()=>{
      // (three.js sets the texture up with a single point; then its place is taken by the one that is full)
      t.image={data:new Uint8Array(4),width:1,height:1,depth:1};t.source.dataReady=true;t.onUpdate=null;t.needsUpdate=true;renderer.initTexture(t)
      const p=renderer.properties.get(t),old=p.__webglTexture;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T3,old)
      const was=keep.map(k=>gl.getTexParameter(T3,gl[k])),many=aniso?gl.getTexParameter(T3,aniso.TEXTURE_MAX_ANISOTROPY_EXT):0;gl.bindTexture(T3,fresh)
      keep.forEach((k,i)=>{if(was[i]!=null)k.endsWith('LOD')?gl.texParameterf(T3,gl[k],was[i]):gl.texParameteri(T3,gl[k],was[i])});if(many>1)gl.texParameterf(T3,aniso.TEXTURE_MAX_ANISOTROPY_EXT,many)
      p.__webglTexture=fresh;gl.deleteTexture(old);t.image={data:null,width:w,height:h,depth:d};t.source.dataReady=false;t.generateMipmaps=false;done.set(t,true)
      const all=w*h*d*16/3;me.count++;me.before+=all;me.after+=all/4;return true
    })
    const via=()=>{if(fresh)gl.deleteTexture(fresh);fresh=null}
    return {strato,fine,via}
  }
  // The work space goes back to the card.
  me.rest=()=>{
    press.rest();if(dock)gl.deleteTexture(dock);dock=null;dockKey='';if(fb)gl.deleteFramebuffer(fb);fb=null
    if(eyes.sheet){gl.deleteTexture(eyes.sheet);gl.deleteFramebuffer(eyes.fb);gl.deleteVertexArray(eyes.vao);eyes.sheet=null}
  }
  return me
}

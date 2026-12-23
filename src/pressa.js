// The press. Scanned pictures go onto the card as BC7 blocks: a quarter of the memory
// (3.3 GB of a real road's 5 GB of textures) and shorter ways for every fetch. The card
// makes the blocks itself while the page loads, so nothing new has to be stored:
//   const p=pressa(gl)                      // null where the driver has no BC7
//   p.print(dock,kind,w,h,levels,view,send) // dock: RGBA8 or SRGB8_ALPHA8 with all its mip levels
// One line of 16 tones through each block (mode 6), or two lines of 8 through its two best
// parts (mode 1) where that comes closer. Alpha counts only where the picture has any.
// Slopes (normal maps of which only x and y are read) become BC5: 8 tones for each of the two,
// 6 dB closer than BC7 comes to them.
const shapes=[0xcccc,0x8888,0xeeee,0xecc8,0xc880,0xfeec,0xfec8,0xec80,0xc800,0xffec,0xfe80,0xe800,0xffe8,0xff00,0xfff0,0xf000,
  0xf710,0x008e,0x7100,0x08ce,0x008c,0x7310,0x3100,0x8cce,0x088c,0x3110,0x6666,0x366c,0x17e8,0x0ff0,0x718e,0x399c,
  0xaaaa,0xf0f0,0x5a5a,0x33cc,0x3c3c,0x55aa,0x9696,0xa55a,0x73ce,0x13c8,0x324c,0x3bdc,0x6996,0xc33c,0x9966,0x0660,
  0x0272,0x04e4,0x4e40,0x2720,0xc936,0x936c,0x39c6,0x639c,0x9336,0x9cc6,0x817e,0xe718,0xccf0,0x0fcc,0x7744,0xee22]
const anchors=[15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,2,8,2,2,8,8,15,2,8,2,2,8,8,2,2,
  15,15,6,8,2,8,15,15,2,8,2,2,2,15,15,6,6,2,6,8,15,15,2,2,15,15,15,15,15,2,2,15]
export const head='#version 300 es\n'
const vertex=head+'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'
const fragment=head+/*glsl*/`
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D src;
uniform ivec2 size;
uniform int from[16];
// Bounds the compiler cannot see: it keeps the loops instead of writing them out.
uniform int levels,wide,many,rounds,parts;
uniform bool srgb;
out uvec4 o;
const float W4[16]=float[16](0.,4.,9.,13.,17.,21.,26.,30.,34.,38.,43.,47.,51.,55.,60.,64.);
const float W3[8]=float[8](0.,9.,18.,27.,37.,46.,55.,64.);
const uint SHAPE[64]=uint[64](${shapes.map(s=>s+'u').join()});
const int ANCHOR[64]=int[64](${anchors.join()});
vec4 c[16];
bool has(uint set,int i){return ((set>>uint(i))&1u)==1u;}
// Endpoints on the grid of the mode: 7 bits and a parity bit each (mode 6), or 6 bits
// and one parity bit for the pair, stretched from 7 to 8 bits (mode 1).
void snap(bool six,vec4 w,vec4 a,vec4 b,out vec4 qa,out vec4 qb,out vec2 p,out vec4 va,out vec4 vb){
  float least=1e9;
  if(six){
    vec4 a0=clamp(floor(a*.5+.5),0.,127.),a1=clamp(floor(a*.5),0.,127.),b0=clamp(floor(b*.5+.5),0.,127.),b1=clamp(floor(b*.5),0.,127.);
    vec4 ea=a0*2.-a,fa=a1*2.+1.-a,eb=b0*2.-b,fb=b1*2.+1.-b;
    p=vec2(dot(fa*w,fa)<dot(ea*w,ea)?1.:0.,dot(fb*w,fb)<dot(eb*w,eb)?1.:0.);
    qa=p.x>.5?a1:a0;qb=p.y>.5?b1:b0;va=qa*2.+p.x;vb=qb*2.+p.y;
  }else for(int i=0;i<2;i++){
    float q=float(i);
    vec4 x=clamp(floor((a*(127./255.)-q)*.5+.5),0.,63.),y=clamp(floor((b*(127./255.)-q)*.5+.5),0.,63.),u=x*2.+q,v=y*2.+q;
    u=u*2.+floor(u/64.);v=v*2.+floor(v/64.);
    float e=dot((u-a)*w,u-a)+dot((v-b)*w,v-b);
    if(e<least){least=e;qa=x;qb=y;p=vec2(q);va=u;vb=v;}
  }
}
struct Line{vec4 a,b;vec2 p;uvec2 k;float err;};
// The line that comes closest to the texels of a set: along its main axis first, then
// moved by least squares for the tones each texel has picked. k holds 4 bits a texel.
Line fit(uint set,bool six,vec4 w){
  Line best;best.a=best.b=vec4(0.);best.p=vec2(0.);best.k=uvec2(0u);best.err=1e9;
  float N=six?15.:7.,n=0.;vec4 m=vec4(0.);
  for(int i=0;i<many;i++)if(has(set,i)){m+=c[i];n++;}
  m/=max(n,1.);
  mat4 M=mat4(0.);
  for(int i=0;i<many;i++)if(has(set,i)){vec4 d=(c[i]-m)*w;M+=outerProduct(d,d);}
  vec4 v=M[0];float top=M[0][0];
  if(M[1][1]>top){top=M[1][1];v=M[1];}
  if(M[2][2]>top){top=M[2][2];v=M[2];}
  if(M[3][3]>top)v=M[3];
  for(int i=0;i<rounds*2;i++){v/=max(1e-5,max(max(abs(v.x),abs(v.y)),max(abs(v.z),abs(v.w))));v=M*v;}
  float l=dot(v,v),lo=0.,hi=0.;
  if(l>1e-9){v/=sqrt(l);for(int i=0;i<many;i++)if(has(set,i)){float t=dot((c[i]-m)*w,v);lo=min(lo,t);hi=max(hi,t);}}
  vec4 a=m+v*lo,b=m+v*hi;
  for(int r=0;r<rounds;r++){
    vec4 qa,qb,va,vb;vec2 p;
    snap(six,w,clamp(a,0.,255.),clamp(b,0.,255.),qa,qb,p,va,vb);
    vec4 d=(vb-va)*w,X=vec4(0.),Y=vec4(0.);
    float dd=dot(d,d),err=0.,aa=0.,ab=0.,bb=0.;uvec2 k=uvec2(0u);
    for(int i=0;i<many;i++)if(has(set,i)){
      float q=dd>0.?clamp(floor(dot(c[i]-va,d)/dd*N+.5),0.,N):0.,s=six?W4[int(q)]:W3[int(q)];
      vec4 e=(floor((va*(64.-s)+vb*s+32.)/64.)-c[i])*w;
      err+=dot(e,e);s/=64.;
      aa+=(1.-s)*(1.-s);ab+=(1.-s)*s;bb+=s*s;X+=(1.-s)*c[i];Y+=s*c[i];
      if(i<8)k.x|=uint(q)<<uint(4*i);else k.y|=uint(q)<<uint(4*i-32);
    }
    if(err<best.err){best.a=qa;best.b=qb;best.p=p;best.k=k;best.err=err;}
    float det=aa*bb-ab*ab;
    if(err<1.||abs(det)<1e-3)break;
    a=(bb*X-ab*Y)/det;b=(aa*Y-ab*X)/det;
  }
  return best;
}
// What a set leaves beside its best line, from its sums: count, x, x², products.
float stray(float n,vec3 s,vec3 d,vec3 u){
  if(n<2.)return 0.;
  d-=s*s/n;u-=s.xxy*s.yzz/n;
  vec3 A=vec3(d.x,u.x,u.y),B=vec3(u.x,d.y,u.z),C=vec3(u.y,u.z,d.z),x=d.x>max(d.y,d.z)?A:d.y>d.z?B:C,v=x;
  for(int i=0;i<3;i++){v=x/max(1e-4,max(abs(x.x),max(abs(x.y),abs(x.z))));x=vec3(dot(A,v),dot(B,v),dot(C,v));}
  return max(0.,d.x+d.y+d.z-dot(v,x)/max(1e-6,dot(v,v)));
}
uint tone(uvec2 k,int i){return (i<8?k.x>>uint(4*i):k.y>>uint(4*i-32))&15u;}
void main(){
  int n=int(gl_FragCoord.y)*wide+int(gl_FragCoord.x),l=0;
  for(int i=1;i<levels;i++)if(n>=from[i])l=i;
  ivec2 s=max(size>>l,ivec2(1)),blocks=(s+3)>>2;
  n-=from[l];
  if(n>=blocks.x*blocks.y){o=uvec4(0u);return;}
  ivec2 at=ivec2(n%blocks.x,n/blocks.x)*4;
  for(int i=0;i<many;i++){
    vec4 t=texelFetch(src,min(at+ivec2(i&3,i>>2),s-1),l);
    if(srgb)t.rgb=mix(1.055*pow(max(t.rgb,vec3(1e-6)),vec3(1./2.4))-.055,t.rgb*12.92,lessThan(t.rgb,vec3(.0031308)));
    c[i]=floor(t*255.+.5);
  }
  // The last level is the mean of the picture: opaque scans leave their alpha out.
  bool cut=texelFetch(src,ivec2(0),levels-1).a<.998;
  vec4 w=cut?vec4(1.):vec4(1.,1.,1.,0.);
  Line one=fit(0xffffu,true,w);
  if(!cut&&one.err>16.){
    vec3 m=c[5].rgb,S=vec3(0.),D=vec3(0.),U=vec3(0.);float least=1e9;int part=0;
    for(int i=0;i<many;i++){vec3 x=c[i].rgb-m;S+=x;D+=x*x;U+=x.xxy*x.yzz;}
    for(int j=0;j<parts;j++){
      uint set=SHAPE[j];float k=0.;vec3 a=vec3(0.),d=vec3(0.),u=vec3(0.);
      for(int i=0;i<many;i++)if(has(set,i)){vec3 x=c[i].rgb-m;k++;a+=x;d+=x*x;u+=x.xxy*x.yzz;}
      float e=stray(k,a,d,u)+stray(16.-k,S-a,D-d,U-u);
      if(e<least){least=e;part=j;}
    }
    if(least<one.err){
      uint set=SHAPE[part];int far=ANCHOR[part];
      Line p=fit(set^0xffffu,false,w),q=fit(set,false,w);
      if(p.err+q.err<one.err){
        // The first texel of each part has one bit less: its tone must lie in the lower half.
        bool turnP=(tone(p.k,0)&4u)!=0u,turnQ=(tone(q.k,far)&4u)!=0u;
        uvec4 a=uvec4(turnP?p.b:p.a),b=uvec4(turnP?p.a:p.b),e=uvec4(turnQ?q.b:q.a),f=uvec4(turnQ?q.a:q.b);
        o.x=2u|uint(part)<<2|a.r<<8|b.r<<14|e.r<<20|f.r<<26;
        o.y=a.g|b.g<<6|e.g<<12|f.g<<18|a.b<<24|b.b<<30;
        o.z=b.b>>2|e.b<<4|f.b<<10|uint(p.p.x)<<16|uint(q.p.x)<<17;
        o.w=0u;
        int bit=18;
        for(int i=0;i<many;i++){
          bool second=has(set,i);
          uint k=tone(second?q.k:p.k,i);
          if(second?turnQ:turnP)k=7u-k;
          if(bit<32){o.z|=k<<uint(bit);if(bit>29)o.w|=k>>uint(32-bit);}else o.w|=k<<uint(bit-32);
          bit+=i==0||i==far?2:3;
        }
        return;
      }
    }
  }
  bool turn=(one.k.x&8u)!=0u;
  uvec4 a=uvec4(turn?one.b:one.a),b=uvec4(turn?one.a:one.b);uvec2 p=uvec2(turn?one.p.yx:one.p),k=turn?~one.k:one.k;
  if(!cut)a.a=b.a=127u;
  o=uvec4(64u|a.r<<7|b.r<<14|a.g<<21|b.g<<28,b.g>>4|a.b<<3|b.b<<10|a.a<<17|b.a<<24|p.x<<31,p.y|(k.x&7u)<<1|(k.x&~15u),k.y);
}`
const slopes=head+/*glsl*/`
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D src;
uniform ivec2 size;
uniform int from[16];
uniform int levels,wide,many,rounds;
out uvec4 o;
vec2 c[16];
// Both ends in 8 bits, the larger first, and three bits for each texel: 0 and 1 are the ends, 2 to 7 lie between.
uvec2 channel(int j){
  float lo=255.,hi=0.,least=1e9;
  for(int i=0;i<many;i++){lo=min(lo,c[i][j]);hi=max(hi,c[i][j]);}
  uvec2 best=uvec2(0u);
  for(int r=0;r<rounds;r++){
    lo=clamp(floor(lo+.5),0.,255.);hi=clamp(floor(hi+.5),0.,255.);
    uvec2 k=uvec2(uint(hi)|uint(lo)<<8,0u);
    float err=0.,aa=0.,ab=0.,bb=0.,X=0.,Y=0.,span=hi-lo;
    for(int i=0;i<many;i++){
      float q=span>0.?clamp(floor((hi-c[i][j])/span*7.+.5),0.,7.):0.,t=q/7.,e=hi-span*t-c[i][j];
      uint n=q<.5?0u:q>6.5?1u:uint(q)+1u;
      int bit=16+3*i;
      if(bit<32){k.x|=n<<uint(bit);if(bit>29)k.y|=n>>uint(32-bit);}else k.y|=n<<uint(bit-32);
      err+=e*e;aa+=(1.-t)*(1.-t);ab+=(1.-t)*t;bb+=t*t;X+=(1.-t)*c[i][j];Y+=t*c[i][j];
    }
    if(err<least){least=err;best=k;}
    float det=aa*bb-ab*ab;
    if(err<.5||abs(det)<1e-3)break;
    hi=(bb*X-ab*Y)/det;lo=(aa*Y-ab*X)/det;
    if(lo>=hi)break;
  }
  return best;
}
void main(){
  int n=int(gl_FragCoord.y)*wide+int(gl_FragCoord.x),l=0;
  for(int i=1;i<levels;i++)if(n>=from[i])l=i;
  ivec2 s=max(size>>l,ivec2(1)),blocks=(s+3)>>2;
  n-=from[l];
  if(n>=blocks.x*blocks.y){o=uvec4(0u);return;}
  ivec2 at=ivec2(n%blocks.x,n/blocks.x)*4;
  for(int i=0;i<many;i++)c[i]=texelFetch(src,min(at+ivec2(i&3,i>>2),s-1),l).rg*255.;
  o=uvec4(channel(0),channel(1));
}`
export function pressa(gl){
  const ext=gl.getExtension?.('EXT_texture_compression_bptc'),two=ext&&gl.getExtension('EXT_texture_compression_rgtc')
  if(!ext||!gl.readPixels||!gl.createVertexArray)return null
  return macchina(gl,{formats:{linear:ext.COMPRESSED_RGBA_BPTC_UNORM_EXT,srgb:ext.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT,slope:two?.COMPRESSED_RED_GREEN_RGTC2_EXT??0},blocks:fragment,pairs:slopes})
}
// The machine without its stamp. blocks: the program that makes 16 bytes of 4 by 4 points; pairs: another one for formats.slope. (torchio.js has the stamp for phones.)
export function macchina(gl,{formats,blocks:first,pairs:second}){
  const build=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);return s}
  const link=source=>{
    const program=gl.createProgram(),shaders=[build(gl.VERTEX_SHADER,vertex),build(gl.FRAGMENT_SHADER,source)]
    for(const s of shaders)gl.attachShader(program,s)
    gl.linkProgram(program)
    return {program,shaders,at:null,broken:false}
  }
  const blocks=link(first),pairs=formats.slope?link(second):null
  const vao=gl.createVertexArray(),fb=gl.createFramebuffer(),WIDE=1024
  let pbo=gl.createBuffer(),sheet=null,tall=0,room=0
  const toggles=[gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.RASTERIZER_DISCARD]
  // The first look at a program waits until the driver has built it.
  const fit=p=>{
    if(!p||p.at||p.broken)return !!p?.at
    const {program,shaders}=p
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){p.broken=true;console.warn('pressa',gl.getShaderInfoLog(shaders[1])||gl.getProgramInfoLog(program));return false}
    p.at={};for(const n of ['src','size','from','levels','wide','many','rounds','parts','srgb','slopes'])p.at[n]=gl.getUniformLocation(program,n)
    return true
  }
  return {formats,
    get broken(){return !fit(blocks)||!!pairs&&!fit(pairs)},
    // view: what gl.viewport was last called with. Every state goes back to what it was: three.js remembers it.
    // kind: one of the formats above.
    print(dock,kind,w,h,levels,view,send,{slopes=false}={}){
      const p=kind===formats.slope?pairs:blocks,from=[0],T2=gl.TEXTURE_2D
      if(!fit(p))return false
      const {program,at}=p
      for(let l=0;l<levels;l++)from.push(from[l]+((Math.max(1,w>>l)+3)>>2)*((Math.max(1,h>>l)+3)>>2))
      const high=Math.ceil(from[levels]/WIDE),bytes=WIDE*high*16
      const was={program:gl.getParameter(gl.CURRENT_PROGRAM),vao:gl.getParameter(gl.VERTEX_ARRAY_BINDING),draw:gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),
        read:gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),two:gl.getParameter(gl.TEXTURE_BINDING_2D),mask:gl.getParameter(gl.COLOR_WRITEMASK),on:toggles.filter(t=>gl.isEnabled(t))}
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
      if(high>tall){
        if(sheet)gl.deleteTexture(sheet)
        gl.bindTexture(T2,sheet=gl.createTexture());gl.texStorage2D(T2,1,gl.RGBA32UI,WIDE,tall=high)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,sheet,0)
      }
      for(const t of was.on)gl.disable(t)
      gl.colorMask(true,true,true,true);gl.viewport(0,0,WIDE,high)
      gl.useProgram(program);gl.bindVertexArray(vao);gl.bindTexture(T2,dock)
      gl.uniform1i(at.src,gl.getParameter(gl.ACTIVE_TEXTURE)-gl.TEXTURE0);gl.uniform2i(at.size,w,h);gl.uniform1iv(at.from,Int32Array.from({length:16},(_,i)=>from[Math.min(i,levels)]))
      gl.uniform1i(at.levels,levels);gl.uniform1i(at.wide,WIDE);gl.uniform1i(at.many,16);gl.uniform1i(at.rounds,4);gl.uniform1i(at.parts,second?64:4)
      gl.uniform1i(at.srgb,kind===formats.srgb?1:0);if(at.slopes)gl.uniform1i(at.slopes,+slopes)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo)
      if(bytes>room)gl.bufferData(gl.PIXEL_PACK_BUFFER,room=bytes,gl.STREAM_COPY)
      gl.readPixels(0,0,WIDE,high,gl.RGBA_INTEGER,gl.UNSIGNED_INT,0)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      gl.useProgram(was.program);gl.bindVertexArray(was.vao);gl.bindTexture(T2,was.two)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,was.draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,was.read)
      for(const t of was.on)gl.enable(t)
      gl.colorMask(...was.mask);gl.viewport(...view)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo)
      for(let l=0;l<levels;l++)send(l,Math.max(1,w>>l),Math.max(1,h>>l),(from[l+1]-from[l])*16,from[l]*16)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null)
      return true
    },
    // Give the working memory back; the next picture takes it again.
    rest(){if(sheet)gl.deleteTexture(sheet);sheet=null;tall=0;if(room){gl.deleteBuffer(pbo);pbo=gl.createBuffer();room=0}}
  }
}

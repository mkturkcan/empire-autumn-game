// Falda • how things are laid on a slope, and what a slope is made of between
// the angle where leaves slide off and the angle where rock.js takes over.
//
// 1. piano: the plane a scan is laid on. Read off the map (from above) a steep
//    bank draws every leaf out into a brush stroke; three world planes blended
//    still stretch 1.7 times and lie over each other like wet paint. Here every
//    point takes ONE plane, the nearest of 26 (the faces, edges and corners of a
//    cube): never more than 30 degrees off, so a scan keeps its scale to a
//    seventh, and one sample does where three were blended. The border between
//    two planes strays with the noise, where leaves and stones end anyway.
// 2. scarpa: broken ground. A wooded slope of 35 to 50 degrees is neither a leaf
//    bed nor a rock face: ribs and corners of the bedrock and stones the ice left
//    stand out of dark earth, moss and roots hold on to them, leaves lie in what
//    is level behind them. The scan aerial_rocks_02 (layer 6 of the ground array)
//    has just that, with its true heights; the colour of the stone is the road's.
export const RIBS=6.2 // metres one tile of the ribs covers
export const pianoGLSL=/*glsl*/`
vec3 pT=vec3(1.,0.,0.),pU=vec3(0.,0.,1.),pD=vec3(0.,1.,0.); // along the contour, up the slope, out of the ground
void piano(vec3 n,float j){
  vec3 a=abs(n);float m=max(a.x,max(a.y,a.z));
  vec3 d=sign(n)*step(vec3(.414*m),a+j*step(a,vec3(m*.999)));
  if(dot(d.xz,d.xz)<.5){pT=vec3(1.,0.,0.);pU=vec3(0.,0.,1.);pD=vec3(0.,1.,0.);return;}
  pD=normalize(d);pT=normalize(vec3(-pD.z,0.,pD.x));pU=normalize(vec3(0.,1.,0.)-pD*pD.y);
}
`
// ribs: rgb the scan, a its height; dn what it adds to the normal; stone 1 on
// bare rock, 0 on moss and earth; pit how deep a point lies below what is
// around it. shift: how far parallax moves everything that lies on it (metres).
export const scarpaGLSL=/*glsl*/`
#define KR ${(1/RIBS).toFixed(5)}
vec4 scarpa(vec2 g,vec2 gx,vec2 gy,vec3 V,float dist,out vec2 shift,out vec3 dn,out float stone,out float pit){
  vec2 u=g*KR,dx=gx*KR,dy=gy*KR,jj=jM<.5?jA:jB;
  shift=vec2(0.);dn=vec3(0.);
  float deep=.062*(1.-smoothstep(17.,30.,dist))*groundReady;
  if(deep>.003){
    // near, the ribs stand a forearm out of the earth
    vec2 dir=-vec2(dot(V,pT),dot(V,pU))/max(dot(V,pD),.34)*deep,w=u;
    float level=1.,st=dist<9.?.1:.167,h=textureGrad(groundMap,vec3(w+jj,6.),dx,dy).a,was=h,over=0.;
    for(int i=0;i<10;i++){
      if(h>=level||level<=0.)break;
      over=level-h;was=h;level-=st;w+=dir*st;
      h=textureGrad(groundMap,vec3(w+jj,6.),dx,dy).a;
    }
    float under=max(h-level,0.);w-=dir*st*under/max(under+over,1e-3)*step(level,.999);
    shift=(w-u)*${RIBS.toFixed(2)};u=w;
  }
  vec4 q=lay(6.,u,dx,dy);
  stone=smoothstep(.3,.56,q.b/max(q.g,.004));
  pit=textureLod(groundMap,vec3(u+jj,6.),6.).a-q.a;
  if(dist<120.){
    vec2 m=textureGrad(groundNormal,vec3(u+jj,6.),dx,dy).xy*2.-1.;
    dn=(pT*m.x+pU*m.y)*(1.-smoothstep(70.,120.,dist));
  }
  return q;
}
`

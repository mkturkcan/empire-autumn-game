// Ciuffi (tufts) • the grass of the light game (leggero.js): a card of two triangles stands for a tuft, its blades are
// cut out by a few lines in the pixel. The blades of prato.js cost a built-in graphics chip 13 ms a frame, whatever
// their number of pixels: four million runs of a long vertex program. Here it is some thirty thousand of a short one.
// Where tufts stand, how high and how dry they are comes from the same maps (survey and habitat, prato.js); their
// colour is that of the turf painted below them (lieve.js), so nothing shows where they end.
import * as T from 'three'
import {common} from './light.js'
import {Quadro} from './stima.js'
import {PAVE} from './route.js'

const REACH=44,D0=6,RHO=170,CARDS=24,SIZE=4,CAP=2100 // metres, metres, cards per square metre up to D0, cards of a slice, patch (m), slices
const vertex=common+/*glsl*/`
attribute vec4 tile;
uniform sampler2D capM,mapA,mapB,mapE;
uniform vec4 frame,windGust;
uniform float damp;
varying vec3 vCol,vP;
varying vec4 vT; // across the card -1..1, height 0..1, a number of its own, share of straw
varying float vN; // blades side by side: more of them in tall grass, or they are spikes as broad as a hand
uvec3 mescola(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
void via(){gl_Position=vec4(3.,3.,3.,1.);vCol=vP=vec3(0.);vT=vec4(0.);vN=1.;}
void main(){
  int b=gl_VertexID>>2,idx=b+int(tile.w)*${CARDS};
  vec2 k=vec2(float(gl_VertexID&1)*2.-1.,float((gl_VertexID>>1)&1));
  vec3 r=vec3(mescola(uvec3(uvec2(ivec2(floor(tile.xy/tile.z+.5))+32768),uint(idx))))*(1./4294967296.);
  vec2 root=tile.xy+r.xy*tile.z,tv=root-cameraPosition.xz;
  float dist=length(tv),rank=(float(idx)+.5)/(tile.z*tile.z);
  float want=${RHO.toFixed(1)}*min(1.,sq(${D0.toFixed(1)}/dist))*(1.-smoothstep(${(REACH*.72).toFixed(1)},${REACH.toFixed(1)},dist));
  if(rank>=want){via();return;}
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.49){via();return;}
  vec4 A=textureLod(mapA,uv,0.);
  // (A thin stand is fewer tufts, a tall one fewer still: each shows more of itself.)
  want*=min(1.,1.3*A.r)*mix(1.,.55,smoothstep(.15,.6,A.g*1.6));
  if(rank>=want){via();return;}
  float grow=smoothstep(0.,.35,1.-rank/want),hc=A.g*1.6,L=hc*mix(.85,1.45,r.z)*mix(.5,1.,grow),deep=.13*snowCover;
  if(L<deep+.03){via();return;}
  // As they get fewer they get broader: the ground stays covered.
  float W=mix(.075,.15,fract(r.z*7.3))*mix(1.,1.5,smoothstep(.12,.5,hc))*max(1.,dist/${D0.toFixed(1)})*grow;
  vec2 sv=normalize(vec2(-tv.y,tv.x)+tv*(fract(r.z*13.7)-.5)*1.1)*W,at=root+sv*k.x;
  vec2 ub=vec2(at.x-frame.x,frame.y-at.y)*frame.z+.5;
  // (a card that reaches out over the pavement, 0 in g, stops short of it, and one that has its foot on it does not grow: fili.js)
  vec2 G=textureLod(capM,ub,0.).rg;
  if(G.y<${(PAVE*16).toFixed(1)}){k.x*=.12;at=root+sv*k.x;G=textureLod(capM,uv,0.).rg;if(G.y<${(PAVE*16).toFixed(1)}){via();return;}}
  float y0=G.x-.015;
  // One wind for all: it leans with the gust and swings.
  float blow=min(1.,windGust.z*.09)*(.55+.6*windGust.w),sway=sin(clock*2.3-dot(root,windGust.xy)*.42+r.x*2.);
  vec2 lean=(r.xy-.5)*.5+windGust.xy*blow*(.5+.5*sway);
  vec3 P=vec3(at.x,y0,at.y)+vec3(lean.x,1.-.35*dot(lean,lean),lean.y)*L*k.y;
  vec4 B=textureLod(mapB,uv,0.);
  // (no turf below, no grass: on the paved shoulder stood black tufts, sown by the edge of the map)
  if(B.r+B.g+B.b<.03){via();return;}
  // The turf below in one tone (lieve.js), a third of it what grows in this very place.
  vec4 fA=textureLod(fields,root*.0113+.31,2.),fB=textureLod(fields,root*.049+vec2(.53,.19),1.);
  vec4 cv=coverAt(root);float wood=cv.r*(1.-cv.g);
  vec3 col=mix(vec3(.17,.17,.07),vec3(.33,.27,.14),sat(.3+fB.r*.8+.5*(fA.r-.5)));
  col=mix(col,vec3(.13,.17,.055),.55*smoothstep(.5,.75,fB.a)+.5*cv.g);
  col=mix(col,vec3(.44,.35,.19),(1.-wood)*(1.-cv.g)*.55*smoothstep(.2,.5,hc));
  vec3 own=mix(B.rgb*B.rgb*.52,vec3(.34,.27,.15),B.a);
  col=mix(col,own,.5*(1.-.6*smoothstep(12.,34.,dist)))*mix(.72,1.05,r.y)*mix(1.,.6,damp);
  float tall=smoothstep(.16,.5,hc);vN=mix(1.,2.5,tall);
  col*=mix(vec3(1.),vec3(.9,.72,.74),tall);
  float vis=textureLod(mapE,uv,0.).g*cloudShade(P);
#ifdef RULLO
  // (On a slope along which the light runs every tuft stands in the shade of the one above it, and the ground is dark: tufts in full sun on it looked lit from within.)
  vec4 gG=texelFetch(capM,ivec2(uv*frame.w),0);
  vec3 mG=vec3(gG.b-8.*floor((gG.b+4.)*.125),0.,gG.a-4.*floor((gG.a+2.)*.25));mG.y=sqrt(max(1e-4,1.-dot(mG.xz,mG.xz)));
  vis*=smoothstep(-.1,.5,dot(mG,sun)/max(.05,sun.y));
#endif
  vec3 V=normalize(cameraPosition-P),amb=ambientLight(vec3(0.,1.,0.),P);
  // Upright blades: lit from above like the ground, and shining when the sun stands behind them.
  float through=pow(max(0.,-dot(V,sun)),3.);
  vCol=col*(amb+keyLight*vis*(.12+.78*sat(sun.y)+.3*sqrt(max(0.,1.-sun.y*sun.y))*(.35+through)));
  vCol=mix(vCol,(amb+keyLight*vis*.5)*vec3(.8,.83,.88),.75*snowCover*k.y);
  vP=P;vT=vec4(k.x,k.y,r.z*61.,B.a);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=common+/*glsl*/`
varying vec3 vCol,vP;
varying vec4 vT;
varying float vN;
void main(){
  // Two layers of blades: close together at the root, spread at the tips, each with its own height and bend.
  float y=vT.y,u=vT.x/(.5+.5*y),best=0.;vec2 h=vec2(.5);
  for(int i=0;i<2;i++){
    float q=u*(i==0?3.3:2.3)*vN+vT.z+float(i)*5.37,id=floor(q);
    vec2 r=fract(sin(vec2(id*12.99+vT.z,id*78.23-vT.z))*43758.5453);
    float top=.45+.55*r.x,x=fract(q)-.5+(r.y-.5)*.7*y*y,w=.36*(1.-y/top)+.05;
    if(y<top&&abs(x)<w&&abs(u)<1.&&best<.5){best=1.;h=r;}
  }
  if(best<.5)discard;
  vec3 col=vCol*mix(.5,1.22,smoothstep(0.,.75,y))*mix(.8,1.2,h.y);
  col*=mix(vec3(1.),vec3(1.22,1.02,.66),step(.72-.4*vT.w,h.x)*.8);
  gl_FragColor=vec4(aerial(col,vP),1.);
}`

export class Ciuffi{
  constructor(u,maps){
    const idx=[];for(let b=0;b<CARDS;b++){const o=b*4;idx.push(o,o+1,o+2,o+1,o+3,o+2)}
    const g=this.geometry=new T.InstancedBufferGeometry();g.setIndex(idx);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
    this.tile=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4);this.tile.setUsage(T.DynamicDrawUsage)
    g.setAttribute('tile',this.tile);g.instanceCount=0
    this.material=new T.ShaderMaterial({uniforms:{...u,...maps},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});this.material.name='Prato ciuffi'
    const m=this.mesh=new T.Mesh(g,this.material);m.name='Prato • ciuffi';m.frustumCulled=false;m.layers.set(7);m.renderOrder=3;m.matrixAutoUpdate=false
    this.patch=new Quadro(SIZE);this.seen={x:1e9,z:1e9,a:9,b:9,fov:0}
    // The most that may stand in a patch whose nearest point is q quarter metres off.
    this.share=Float32Array.from({length:REACH*4+8},(_,q)=>{const r=Math.max(.01,q*.25);return Math.min(1,(D0/r)**2)*(r<REACH?1:0)})
  }
  update(cam,eye){
    const e=cam.matrixWorld.elements,S=this.seen
    if(Math.abs(S.fov-cam.fov)<.005*cam.fov&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[10]-S.b)<.009)return
    S.fov=cam.fov;S.x=eye.x;S.z=eye.z;S.a=e[8];S.b=e[10]
    const fl=Math.max(.05,Math.hypot(e[8],e[10])),fx=-e[8]/fl,fz=-e[10]/fl,ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,h=SIZE*.5
    const steep=Math.abs(e[9])>.55,t=this.tile.array;let n=0
    for(let i=Math.floor((eye.x-REACH)/SIZE);i<=Math.floor((eye.x+REACH)/SIZE);i++)for(let j=Math.floor((eye.z-REACH)/SIZE);j<=Math.floor((eye.z+REACH)/SIZE);j++){
      const cx=(i+.5)*SIZE-eye.x,cz=(j+.5)*SIZE-eye.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>SIZE*.71+1)continue
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),w=this.share[Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4)*4|0]
      if(!w)continue
      const most=this.patch.at(i,j)&255;if(!most)continue
      const slices=Math.ceil(RHO*Math.min(1,1.3*most/255)*w*SIZE*SIZE/CARDS)
      for(let q=0;q<slices&&n<CAP;q++){const o=n++*4;t[o]=i*SIZE;t[o+1]=j*SIZE;t[o+2]=SIZE;t[o+3]=q}
    }
    this.count=n;this.geometry.instanceCount=n;this.mesh.visible=n>0
    if(n){this.tile.clearUpdateRanges();this.tile.addUpdateRange(0,n*4);this.tile.needsUpdate=true}
  }
}

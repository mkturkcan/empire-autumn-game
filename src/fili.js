// Fili (blades) • the grass of the light game on a strong Mac (`ricche`, leggero.js). As in ciuffi.js a card of two triangles stands for a tuft and the pixel
// cuts its blades out, but a blade is as broad as a real one, or two pixels where those are broader: cut out at a fixed share of the card they were spikes as
// wide as a thumb. Three layers of them on a card, each blade with its own height, bend and tone, green or dead for itself. The light is the mean of a stand of
// blades (fieldLight, prato.js), dark at the root, where neighbours take the sun. Where they get few the ground goes on with the same colours of the same maps in
// the same light and with tufts of its own (lieve.js, prateria), so nothing shows where they end.
import * as T from 'three'
import {common} from './light.js'
import {Quadro} from './stima.js'
import {PAVE} from './route.js'
import {ventoGLSL} from './vento.js'
import {apparecchio} from './leggero.js'

// metres, metres, cards per square metre up to D0, cards of a slice, patch (m), slices, layers of blades on a card; where they come in, tuft by tuft over six metres:
// where the real blades of lame.js get few (tall grass a little later than a lawn)
const REACH=46,D0=8,RHO=apparecchio.blades[4],CARDS=24,SIZE=4,CAP=5200,LAYERS=4,INIZIO=[apparecchio.blades[1],apparecchio.blades[1]+1]
const vertex=field=>common+'#define VENTO_PRATO 1\n'+ventoGLSL+field+/*glsl*/`
attribute vec4 tile;
uniform sampler2D capM,mapA,mapB,mapE;
uniform vec4 frame,windGust,erbaView;
uniform float damp;
varying vec3 vCol,vSecco,vAir; // light that comes back from a green blade, from a dead one, and the air before it
varying vec4 vT; // across the card -1..1, height 0..1, its number, share of dead blades
varying vec4 vN; // blades side by side, half of them; how far up the card their feet are strewn; tufts side by side, half of them, and as the fraction the tone of the foot; 1: the stand ends here, its feet are in sight
varying vec4 vF; // a leaf that hangs in the tuft: where it hangs, from there in leaf lengths; how red it is
uvec3 mescola(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
void via(){gl_Position=vec4(3.,3.,3.,1.);vCol=vSecco=vAir=vec3(0.);vT=vec4(0.);vN=vec4(1.,0.,1.,0.);vF=vec4(9.);}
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
  float inizio=mix(${INIZIO[0].toFixed(1)},${INIZIO[1].toFixed(1)},smoothstep(.12,.32,A.g*1.6));
  // (Short turf farther out than that is the ground's own grain: as cards a palm high and a metre wide it lay on a bank in streaks, like combed hair.)
  want*=min(1.,1.3*A.r)*mix(1.,.55,smoothstep(.15,.6,A.g*1.6))*smoothstep(inizio,inizio+6.,dist)*mix(1.-smoothstep(16.,26.,dist),1.,smoothstep(.12,.28,A.g*1.6));
  if(rank>=want){via();return;}
  float grow=smoothstep(0.,.35,1.-rank/want),hc=A.g*1.6,L=hc*mix(1.,1.65,r.z)*mix(.12,1.,grow),deep=snowCover*mix(.06,.13,fract(r.x*23.9));
  // (in snow it ends in single stalks, not along a line)
  if(L<deep+.03||snowCover>.01&&L-deep<.03+.24*fract(r.z*41.3)*fract(r.z*41.3)){via();return;}
  // As they get fewer they get broader: the ground stays covered.
  // riva: the stand ends here, half a metre on toward the eye, straight or to either side, there is much less (density times height). There a tuft is narrow, round and thin at its sides
  // (seen along a guard rail every card was a broom with a flat foot).
  vec2 verso=vec2(-tv.x,tv.y)*(frame.z/dist),lato=vec2(verso.y,-verso.x)*.45,ub=uv+verso*.35;
  vec2 v0=textureLod(mapA,uv+verso*.55,0.).rg,v1=textureLod(mapA,ub+lato,0.).rg,v2=textureLod(mapA,ub-lato,0.).rg;
  float riva=1.-smoothstep(.2,.65,min(v0.x*v0.y,min(v1.x*v1.y,v2.x*v2.y))/max(A.r*A.g,.004));
  float wide=max(1.,dist/${D0.toFixed(1)}),W=mix(.055,.12,fract(r.z*7.3))*mix(1.,1.5,smoothstep(.12,.5,hc))*mix(1.,.6,riva)*wide*mix(.7,1.,grow); // (it grows out of the ground at nearly its full width: small copies of tufts were combs of hair)
  vec2 sv=normalize(vec2(-tv.y,tv.x)+tv*(fract(r.z*13.7)-.5)*1.1)*W,at=root+sv*k.x;
  ub=vec2(at.x-frame.x,frame.y-at.y)*frame.z+.5;vec2 G=textureLod(capM,ub,0.).rg;
  // (a card that reaches out over the pavement, 0 in g, stops short of it: its foot stood on the road like a comb)
  if(G.y<${(PAVE*16).toFixed(1)}){k.x*=.12;at=root+sv*k.x;G=textureLod(capM,uv,0.).rg;if(G.y<${(PAVE*16).toFixed(1)}){via();return;}}
  float y0=G.x-.015-deep;
  // The wind as on the blades (lame.js): the tip of an arc stands half as far out as it is bent.
  vec4 air=ventoAt(root);float give=mix(.3,1.35,smoothstep(.06,.6,L))*mix(1.2,.8,r.y);
  vec2 lean=(r.xy-.5)*.5+.55*(ventoStalk(root,give,1.-smoothstep(.2,.45,hc),.05+.22*r.x)+air.zw*give*min(air.x*1.6,5.)*(.006+.05*air.y)*sin(clock*4.3-dot(root,ventoA.xy)*1.35-dot(root,vec2(-ventoA.y,ventoA.x))*.45-r.x*1.3));
  vec3 P=vec3(at.x,y0,at.y)+vec3(lean.x,1.-.35*dot(lean,lean),lean.y)*L*k.y;
  vec4 B=textureLod(mapB,uv,0.),E=textureLod(mapE,ub,0.); // (light at either side of the card: one tuft in the sun beside one in the shade were two boxes)
  // (no turf below, no grass: on the paved shoulder stood black tufts, sown by the edge of the map)
  if(B.r+B.g+B.b<.03){via();return;}
  // Its own colour (prato.js, bladeVertex): how much of a tuft has died back, and both colours of it.
  // (what makes one card differ from the next fades with its width: far out it is a row of tufts, and they differ among themselves, in the pixel. On a bank every card was a streak a metre long)
  float solo=1./wide,neve=smoothstep(.15,.6,snowCover),dry=mix(sat(max(B.a+(fract(r.x*17.1)-.5)*mix(.5,.85,smoothstep(.2,.45,hc))*mix(.4,1.,solo),.12)),.7,neve),h1=(1.+.4*(fract(r.x*7.31+r.y*3.7)-.5)*solo)*mix(1.,.86,snowCover);
  vec3 verde=soak(B.rgb*B.rgb*vec3(.4,.432,.38)*mix(vec3(.8,.92,1.06),vec3(1.34,1.12,.78),.5+(fract(r.x*5.7)-.5)*solo),0.,damp)*h1,secca=soak(strawTint(sat(A.b+(fract(r.y*9.1)-.5)*.3),fract(r.z*3.1)),1.,damp)*h1*mix(vec3(1.),vec3(.84,.82,.86),snowCover);
  float onda=ventoOnda(air.y,hc);verde*=onda;secca*=onda;
  // Light is taken up on its way down through the stand; clumps toward the sun cover what lies below their shadow line.
  // (The farther out, the flatter one looks, and the less one sees of the dark between the feet: there a card goes over into the ground without a dark hem.)
  float lontano=smoothstep(13.,26.,dist),stand=sat(A.r*(.55+hc*2.2))*(1.-k.y)*mix(1.,.3,lontano),sole=E.g*cloudShade(P);
  float vis=sole*exp(-.8*stand/max(.36,sun.y))*mix(.35,1.,smoothstep(-.12,.3,(k.y*L-E.r*1.6)/max(hc,.04)+.1));
  vec3 V=normalize(cameraPosition-P),amb=ambientLight(vec3(0.,1.,0.),P);
  vec3 qui=amb*mix(1.1,1.5,lontano)*exp(-1.2*stand),col=fieldLight(verde,0.,V,vis,qui,0.),arso=fieldLight(secca,1.,V,vis,qui,0.);
  // (in snow the green ones carry its colour: a load on their outer half, and all of them a collar of it round the foot)
  vec3 brina=vec3(.755,.857,1.)*(amb*mix(.75,1.,k.y)+keyLight*sole*mix(.12,.5,k.y));
  vAir=aerial(vec3(0.),P);vec3 clear=aerial(vec3(1.),P)-vAir;vCol=mix(col,brina,neve)*clear;vSecco=mix(arso,brina,neve*mix(.6,.2,k.y))*clear;
  vT=vec4(k,floor(r.z*4096.),dry);vN=vec4(max(2.2,.75*W/max(.0052*mix(1.,1.2,smoothstep(.15,.6,hc)),1.3*erbaView.x*dist)),min(.45,(.012+1.5*W*max(0.,cameraPosition.y-y0)/dist)/L),floor(min(30.,W/max(.055,5.*erbaView.x*dist)))+mix(mix(.36,.62,riva*smoothstep(.18,.42,hc)),.9,lontano),riva);
  // One tuft in some holds a fallen leaf, as many as lie around it.
  vec3 q=fract(r.zxy*vec3(331.7,173.3,97.1));
  vF=q.x<A.a*.9*(1.-snowCover)?vec4((vec2(k.x*W,k.y*L)-vec2((q.y-.5)*W,min(L,.4)*(.15+.5*q.z)))/.034,fract(q.y*7.7),1.):vec4(9.,9.,0.,0.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=/*glsl*/`
varying vec3 vCol,vSecco,vAir;
varying vec4 vT,vN;
varying vec4 vF;
uniform float snowCover,sunTrace;
float sat(float x){return clamp(x,0.,1.);}
void main(){
  // Layers of blades: close together at the root, spread at the tips, each blade with its own height, each layer with its own bend. A blade counts by the share of
  // the point it covers, never thinner than 1.2 points, and what no blade covers is the mean of the tuft in its own shade: cut out hard they glittered in every
  // picture (LAND, Dec 22: a third less change from frame to frame).
  float y=vT.y,u=vT.x/(.5+.5*y),yy=y*y,fu=max(fwidth(u),1e-4)*vN.x,fy=max(fwidth(y),1e-4),all=0.;vec3 sum=vec3(0.);
  // The tufts of a wide card, each with its own height, tone and share of dead blades.
  float zn=floor(vN.z),zx=u*zn+31.*fract(vT.z*.6180),zi=floor(zx),zf=zx-zi;zf=zf*zf*(3.-2.*zf);
  vec3 z0=fract(sin(vec3(zi*12.9898+vT.z*.731)+vec3(0.,2.1,4.7))*43758.5453),z1=fract(sin(vec3((zi+1.)*12.9898+vT.z*.731)+vec3(0.,2.1,4.7))*43758.5453),zolla=mix(vec3(.5),mix(z0,z1,zf),smoothstep(.5,3.,zn));
  float alta=mix(.5,1.08,smoothstep(.1,.85,zolla.x)),secchi=vT.w+.5*(zolla.z-.5);
  for(int i=0;i<${LAYERS};i++){
    float f=float(i),piega=(fract(vT.z*.6180+f*.382)-.5)*2.1+.24*sin(u*3.9+vT.z+f*2.1),n0=vN.x*(1.-.11*f),q=(u-piega*yy)*n0+f*5.37,id=floor(q);
    uint n=uint(int(id)+4096)*1664525u+uint(vT.z+.5)*1013904223u+uint(i)*2654435769u;n^=n>>15u;n*=739982445u;n^=n>>12u;n*=695872825u;n^=n>>15u;
    vec2 r=vec2(n&65535u,n>>16u)*(1./65535.);
    // Most blades are short, a few rise far above them; one in fourteen is a stem with a seed head.
    float p0=(id+.5-f*5.37)/n0,pp=vN.w*p0*p0,seme=step(.93,fract(r.x*37.3+r.y*11.9)),top=min(1.,mix(.34+.6*r.x*sqrt(r.x),.8+.2*r.x,seme)*(1.-.4*min(1.,pp))*mix(1.,alta,step(1.,zn))),v=y/top,x=q-id-.5+(r.y-.5)*.24,w=mix(max(0.,.32*(1.-v*v))*mix(.7,1.3,fract(r.y*5.9))+.05,.08+.24*smoothstep(.7,.8,v)*smoothstep(1.02,.86,v),seme),wide=max(w,.6*fu);
    // (A blade whose tip would lie beyond the side of the card is left out as a whole: the outline is blades, not a cut. Where the stand ends there are fewer and
    // lower ones toward the sides, and the feet stand on a round patch, the lowest of them rare.)
    if(abs(p0+piega*top*top)>1.||pp>.12+1.1*fract(r.y*91.7))continue;
    float a=sat((wide-abs(x))/fu+.5)*(w/wide)*sat((top-y)/fy+.5)*sat((y-vN.y*mix(fract(r.x*51.7),2.1*sqrt(fract(r.x*51.7))+2.2*pp,vN.w))/fy+.5)*(1.-all);
    if(a>.004){
      // Green or dead, blade by blade; the tip dies first. One side of the channel takes the light; a layer behind another stands in its shade.
      float own=fract(r.y*7.3+r.x*3.1),giro=fract(r.x*23.7);
      sum+=a*mix(vCol,vSecco,mix(max(max(step(r.y,secchi),seme),smoothstep(.55,1.,v)*giro),max(step(r.y,secchi),1.-smoothstep(.35,.8,v)),smoothstep(.15,.6,snowCover)))*mix(.55,1.45,own)*mix(1.,.72,seme*step(.7,v))*(1.-.2*f)*mix(fract(vN.z),1.42,smoothstep(.05,.9,y/alta))*mix(.66,1.34,zolla.y)*(1.+.26*clamp(x/w,-1.,1.)*(giro>.5?1.:-1.)*step(vN.x,30.));
      all+=a;if(all>.985)break;
    }
  }
  float fd=dot(vF.xy,vF.xy*vec2(1.,2.2))+.5*sin(vF.x*4.+vF.z*19.)*vF.y,lf=vF.w*sat((1.-fd)*4.);
  if(max(all*sat((1.-abs(u))*vN.x/fu+.5),lf)<.45)discard;
  sum=mix(sum+(1.-all)*mix(vCol,vSecco,vT.w)*.28,vSecco*(vF.z<.62?vec3(.62,.42,.3):vF.z<.86?vec3(1.15,.62,.27):vec3(1.2,.85,.34))*(.75+.5*step(0.,vF.x)),lf);
  gl_FragColor=vec4(sum+vAir,sunTrace>.5?.98:1.); // (.98: a card, it throws no contact shadow, graffio.js)
}`

export class Fili{
  // field: what prato.js knows about the light in a stand of grass (it cannot be imported: prato.js imports this module).
  constructor(u,maps,field){
    this.da=[u,maps,field] // (for the bench of the workshop, which builds it anew with a new text)
    const idx=[];for(let b=0;b<CARDS;b++){const o=b*4;idx.push(o,o+1,o+2,o+1,o+3,o+2)}
    const g=this.geometry=new T.InstancedBufferGeometry();g.setIndex(idx);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
    this.tile=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4);this.tile.setUsage(T.DynamicDrawUsage)
    g.setAttribute('tile',this.tile);g.instanceCount=0
    this.material=new T.ShaderMaterial({uniforms:{...u,...maps},vertexShader:vertex(field),fragmentShader:fragment,side:T.DoubleSide});this.material.name='Prato ciuffi'
    const m=this.mesh=new T.Mesh(g,this.material);m.name='Prato • ciuffi';m.frustumCulled=false;m.layers.set(7);m.renderOrder=3;m.matrixAutoUpdate=false
    this.patch=new Quadro(SIZE);this.seen={x:1e9,z:1e9,a:9,b:9,fov:0}
    // The most that may stand in a patch whose nearest point is q quarter metres off.
    this.share=Float32Array.from({length:REACH*4+8},(_,q)=>{const r=Math.max(.01,q*.25);const s=Math.min(1,Math.max(0,(r+SIZE*1.42+.8-INIZIO[0])/6));return Math.min(1,(D0/Math.max(r,INIZIO[0]))**2)*(r<REACH?1:0)*s*s*(3-2*s)})
  }
  // conta (lame.js) knows how dense the grass really stands.
  update(cam,eye,conta){
    const e=cam.matrixWorld.elements,S=this.seen,news=conta?.news??0
    if(S.news===news&&Math.abs(S.fov-cam.fov)<.005*cam.fov&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[10]-S.b)<.009)return
    S.news=news;S.fov=cam.fov;S.x=eye.x;S.z=eye.z;S.a=e[8];S.b=e[10]
    const fl=Math.max(.05,Math.hypot(e[8],e[10])),fx=-e[8]/fl,fz=-e[10]/fl,ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,h=SIZE*.5
    const steep=Math.abs(e[9])>.55,t=this.tile.array;let n=0
    for(let i=Math.floor((eye.x-REACH)/SIZE);i<=Math.floor((eye.x+REACH)/SIZE);i++)for(let j=Math.floor((eye.z-REACH)/SIZE);j<=Math.floor((eye.z+REACH)/SIZE);j++){
      const cx=(i+.5)*SIZE-eye.x,cz=(j+.5)*SIZE-eye.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>SIZE*.71+1)continue
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),w=this.share[Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4)*4|0]
      if(!w)continue
      let most=conta?conta.most(i,j,SIZE):-1;if(most>=0&&most>>8<19&&ox*ox+oz*oz>27*27)continue // (short turf: none so far out, see the vertex program)
      most=(most<0?this.patch.at(i,j):most)&255;if(!most)continue
      const slices=Math.ceil(RHO*Math.min(1,1.3*most/255)*w*SIZE*SIZE/CARDS)
      for(let q=0;q<slices&&n<CAP;q++){const o=n++*4;t[o]=i*SIZE;t[o+1]=j*SIZE;t[o+2]=SIZE;t[o+3]=q}
    }
    this.count=n;this.geometry.instanceCount=n;this.mesh.visible=n>0
    if(n){this.tile.clearUpdateRanges();this.tile.addUpdateRange(0,n*4);this.tile.needsUpdate=true}
  }
}

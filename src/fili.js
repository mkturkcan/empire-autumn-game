// Fili (blades) • the grass of the light game on a strong Mac (`ricche`, leggero.js). As in ciuffi.js a card of two triangles stands for a tuft and the pixel
// cuts its blades out, but a blade is as broad as a real one, or two pixels where those are broader: cut out at a fixed share of the card they were spikes as
// wide as a thumb. Three layers of them on a card, each blade with its own height, bend and tone, green or dead for itself. The light is the mean of a stand of
// blades (fieldLight, prato.js), dark at the root, where neighbours take the sun. Far out they take the tone of the turf painted below them (lieve.js), so
// nothing shows where they end.
import * as T from 'three'
import {common} from './light.js'
import {Quadro} from './stima.js'
import {PAVE} from './route.js'

// metres, metres, cards per square metre up to D0, cards of a slice, patch (m), slices, layers of blades on a card; where they come in, tuft by tuft over six metres:
// a lawn close by, where they lie among the real blades of lame.js, tall grass only where those end
const REACH=46,D0=8,RHO=250,CARDS=24,SIZE=4,CAP=5200,LAYERS=3,INIZIO=[8,14]
const vertex=field=>common+field+/*glsl*/`
attribute vec4 tile;
uniform sampler2D capM,mapA,mapB,mapE;
uniform vec4 frame,windGust,erbaView;
uniform float damp;
varying vec3 vCol,vSecco,vAir; // light that comes back from a green blade, from a dead one, and the air before it
varying vec4 vT; // across the card -1..1, height 0..1, its number, share of dead blades
varying vec2 vN; // blades side by side, half of them; how far up the card their feet are strewn
varying vec4 vF; // a leaf that hangs in the tuft: where it hangs, from there in leaf lengths; how red it is
uvec3 mescola(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
void via(){gl_Position=vec4(3.,3.,3.,1.);vCol=vSecco=vAir=vec3(0.);vT=vec4(0.);vN=vec2(1.,0.);vF=vec4(9.);}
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
  want*=min(1.,1.3*A.r)*mix(1.,.55,smoothstep(.15,.6,A.g*1.6))*smoothstep(inizio,inizio+6.,dist);
  if(rank>=want){via();return;}
  float grow=smoothstep(0.,.35,1.-rank/want),hc=A.g*1.6,L=hc*mix(1.,1.65,r.z)*mix(.12,1.,grow),deep=snowCover*mix(.06,.13,fract(r.x*23.9));
  // (in snow it ends in single stalks, not along a line)
  if(L<deep+.03||snowCover>.01&&L-deep<.03+.24*fract(r.z*41.3)*fract(r.z*41.3)){via();return;}
  // As they get fewer they get broader: the ground stays covered.
  float wide=max(1.,dist/${D0.toFixed(1)}),W=mix(.055,.12,fract(r.z*7.3))*mix(1.,1.5,smoothstep(.12,.5,hc))*wide*mix(.7,1.,grow); // (it grows out of the ground at nearly its full width: small copies of tufts were combs of hair)
  vec2 sv=normalize(vec2(-tv.y,tv.x)+tv*(fract(r.z*13.7)-.5)*1.1)*W,at=root+sv*k.x;
  vec2 ub=vec2(at.x-frame.x,frame.y-at.y)*frame.z+.5,G=textureLod(capM,ub,0.).rg;
  // (a card that reaches out over the pavement, 0 in g, stops short of it: its foot stood on the road like a comb)
  if(G.y<${(PAVE*16).toFixed(1)}){k.x*=.12;at=root+sv*k.x;G=textureLod(capM,uv,0.).rg;if(G.y<${(PAVE*16).toFixed(1)}){via();return;}}
  float y0=G.x-.015-deep;
  // One wind for all: it leans with the gust and swings.
  float blow=min(1.,windGust.z*.09)*(.55+.6*windGust.w),sway=sin(clock*2.3-dot(root,windGust.xy)*.42+r.x*2.);
  vec2 lean=(r.xy-.5)*.5+windGust.xy*blow*(.5+.5*sway);
  vec3 P=vec3(at.x,y0,at.y)+vec3(lean.x,1.-.35*dot(lean,lean),lean.y)*L*k.y;
  vec4 B=textureLod(mapB,uv,0.),E=textureLod(mapE,uv,0.);
  // (no turf below, no grass: on the paved shoulder stood black tufts, sown by the edge of the map)
  if(B.r+B.g+B.b<.03){via();return;}
  B.rgb/=max(.5,min(1.,G.y*${(1/(PAVE*32)).toFixed(5)})); // (at the edge the map mixes in the road, which has no colour)
  // Its own colour (prato.js, bladeVertex): how much of a tuft has died back, and both colours of it.
  float neve=smoothstep(.15,.6,snowCover),dry=mix(sat(max(B.a+(fract(r.x*17.1)-.5)*mix(.5,.85,smoothstep(.2,.45,hc)),.12)),.7,neve),h1=mix(.8,1.2,fract(r.x*7.31+r.y*3.7))*mix(1.,.6,snowCover);
  vec3 verde=soak(B.rgb*B.rgb*.4*mix(vec3(.8,.92,1.06),vec3(1.34,1.12,.78),fract(r.x*5.7)),0.,damp)*h1,secca=soak(strawTint(sat(A.b+(fract(r.y*9.1)-.5)*.3),fract(r.z*3.1)),1.,damp)*h1*mix(vec3(1.),vec3(.7,.66,.7),snowCover);
  // Light is taken up on its way down through the stand; clumps toward the sun cover what lies below their shadow line.
  float stand=sat(A.r*(.55+hc*2.2))*(1.-k.y),sole=E.g*cloudShade(P);
  float vis=sole*exp(-.8*stand/max(.36,sun.y))*mix(.35,1.,smoothstep(-.12,.3,(k.y*L-E.r*1.6)/max(hc,.04)+.1));
  vec3 V=normalize(cameraPosition-P),amb=ambientLight(vec3(0.,1.,0.),P);
  vec3 qui=amb*1.1*exp(-1.2*stand),col=fieldLight(verde,0.,V,vis,qui,0.),arso=fieldLight(secca,1.,V,vis,qui,0.);
  float away=smoothstep(${(REACH*.34).toFixed(1)},${(REACH*.93).toFixed(1)},dist);
  if(away>0.){
    // The turf below in one tone (lieve.js), a little of it what grows in this very place.
    vec4 fA=textureLod(fields,root*.0113+.31,2.),fB=textureLod(fields,root*.049+vec2(.53,.19),1.),cv=coverAt(root);float wood=cv.r*(1.-cv.g);
    vec3 turf=mix(vec3(.17,.17,.07),vec3(.33,.27,.14),sat(.3+fB.r*.8+.5*(fA.r-.5)));
    turf=mix(turf,vec3(.13,.17,.055),.55*smoothstep(.5,.75,fB.a)+.5*cv.g);
    turf=mix(turf,vec3(.44,.35,.19),(1.-wood)*(1.-cv.g)*.55*smoothstep(.2,.5,hc));
    turf=mix(turf,mix(B.rgb*B.rgb*.52,vec3(.34,.27,.15),B.a),.3)*mix(.72,1.05,r.y)*mix(1.,.6,damp)*mix(vec3(1.),vec3(.9,.72,.74),smoothstep(.16,.5,hc))*mix(.62,1.,k.y);
    turf*=amb+keyLight*sole*(.12+.78*sat(sun.y)+.3*sqrt(max(0.,1.-sun.y*sun.y))*(.35+pow(max(0.,-dot(V,sun)),3.)));
    col=mix(col,turf*.9,away);arso=mix(arso,turf*1.12,away);
  }
  // (in snow the green ones carry its colour: a load on their outer half, and all of them a collar of it round the foot)
  vec3 brina=vec3(.755,.857,1.)*(amb*mix(.75,1.,k.y)+keyLight*sole*mix(.12,.5,k.y));
  vAir=aerial(vec3(0.),P);vec3 clear=aerial(vec3(1.),P)-vAir;vCol=mix(col,brina,neve)*clear;vSecco=mix(arso,brina,neve*(1.-k.y)*.6)*clear;
  vT=vec4(k,floor(r.z*4096.),dry);vN=vec2(max(2.2,.75*W/max(.0052*mix(1.,1.4,smoothstep(.15,.6,hc)),1.75*erbaView.x*dist)),min(.45,(.012+1.5*W*max(0.,cameraPosition.y-y0)/dist)/L));
  // One tuft in some holds a fallen leaf, as many as lie around it.
  vec3 q=fract(r.zxy*vec3(331.7,173.3,97.1));
  vF=q.x<A.a*.9*(1.-snowCover)?vec4((vec2(k.x*W,k.y*L)-vec2((q.y-.5)*W,min(L,.4)*(.15+.5*q.z)))/.034,fract(q.y*7.7),1.):vec4(9.,9.,0.,0.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=/*glsl*/`
varying vec3 vCol,vSecco,vAir;
varying vec4 vT;
varying vec2 vN;
varying vec4 vF;
uniform float snowCover,sunTrace;
float sat(float x){return clamp(x,0.,1.);}
void main(){
  // Layers of blades: close together at the root, spread at the tips, each blade with its own height, each layer with its own bend. A blade counts by the share of
  // the point it covers, never thinner than 1.2 points, and what no blade covers is the mean of the tuft in its own shade: cut out hard they glittered in every
  // picture (LAND, Dec 22: a third less change from frame to frame).
  float y=vT.y,u=vT.x/(.5+.5*y),yy=y*y,fu=max(fwidth(u),1e-4)*vN.x,fy=max(fwidth(y),1e-4),all=0.;vec3 sum=vec3(0.);
  for(int i=0;i<${LAYERS};i++){
    float f=float(i),q=(u*(1.-.13*f)+(fract(vT.z*.6180+f*.382)-.5)*1.1*yy+.21*yy*sin(u*3.9+vT.z+f*2.1))*vN.x*(1.-.16*f)+f*5.37,id=floor(q);
    uint n=uint(int(id)+4096)*1664525u+uint(vT.z+.5)*1013904223u+uint(i)*2654435769u;n^=n>>15u;n*=739982445u;n^=n>>12u;n*=695872825u;n^=n>>15u;
    vec2 r=vec2(n&65535u,n>>16u)*(1./65535.);
    // Most blades are short, a few rise far above them; one in fourteen is a stem with a seed head.
    float seme=step(.93,fract(r.x*37.3+r.y*11.9)),top=mix(.34+.6*r.x*sqrt(r.x),.8+.2*r.x,seme),v=y/top,x=q-id-.5+(r.y-.5)*.24,w=mix(max(0.,.44*(1.-v*v))+.05,.1+.26*smoothstep(.7,.8,v)*smoothstep(1.02,.86,v),seme),wide=max(w,.6*fu);
    float a=sat((wide-abs(x))/fu+.5)*(w/wide)*sat((top-y)/fy+.5)*sat((y-vN.y*fract(r.x*51.7))/fy+.5)*(1.-all);
    if(a>.004){
      // Green or dead, blade by blade; the tip dies first. One side of the channel takes the light; a layer behind another stands in its shade.
      float own=fract(r.y*7.3+r.x*3.1),giro=fract(r.x*23.7);
      sum+=a*mix(vCol,vSecco,mix(max(max(step(r.y,vT.w),seme),smoothstep(.55,1.,v)*giro),max(step(r.y,vT.w),1.-smoothstep(.35,.8,v)),smoothstep(.15,.6,snowCover)))*mix(.55,1.45,own)*mix(1.,.72,seme*step(.7,v))*(1.-.2*f)*mix(.32,1.26,smoothstep(.05,.9,y))*(1.+.26*clamp(x/w,-1.,1.)*(giro>.5?1.:-1.)*step(vN.x,30.));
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
    if(S.news===news&&S.fov===cam.fov&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[10]-S.b)<.009)return
    S.news=news;S.fov=cam.fov;S.x=eye.x;S.z=eye.z;S.a=e[8];S.b=e[10]
    const fl=Math.max(.05,Math.hypot(e[8],e[10])),fx=-e[8]/fl,fz=-e[10]/fl,ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,h=SIZE*.5
    const steep=Math.abs(e[9])>.55,t=this.tile.array;let n=0
    for(let i=Math.floor((eye.x-REACH)/SIZE);i<=Math.floor((eye.x+REACH)/SIZE);i++)for(let j=Math.floor((eye.z-REACH)/SIZE);j<=Math.floor((eye.z+REACH)/SIZE);j++){
      const cx=(i+.5)*SIZE-eye.x,cz=(j+.5)*SIZE-eye.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>SIZE*.71+1)continue
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),w=this.share[Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4)*4|0]
      if(!w)continue
      let most=conta?conta.most(i,j,SIZE):-1;if(most<0)most=this.patch.at(i,j)&255;if(!most)continue
      const slices=Math.ceil(RHO*Math.min(1,1.3*most/255)*w*SIZE*SIZE/CARDS)
      for(let q=0;q<slices&&n<CAP;q++){const o=n++*4;t[o]=i*SIZE;t[o+1]=j*SIZE;t[o+2]=SIZE;t[o+3]=q}
    }
    this.count=n;this.geometry.instanceCount=n;this.mesh.visible=n>0
    if(n){this.tile.clearUpdateRanges();this.tile.addUpdateRange(0,n*4);this.tile.needsUpdate=true}
  }
}

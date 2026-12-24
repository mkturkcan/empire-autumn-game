// Lame (blades) • real blades of grass near the camera in the light game of a strong Mac (`prati`, leggero.js). Habitat maps, tufts and colours are those of the full
// game (prato.js), the program is a fraction as long: seven corners a blade close by, four farther out (a lozenge, bent in the middle), three where it is a point wide (one triangle), all light worked out at the corners. The pixel does nothing,
// and nothing is cut out of it (an Apple chip loses its early depth test by `discard`). Where a blade would be much thinner than a pixel the cards of fili.js take
// over, tuft by tuft, over the last six metres.
import * as T from 'three'
import {common} from './light.js'
import {Quadro} from './stima.js'
import {PAVE} from './route.js'
import {ventoGLSL} from './vento.js'
import {strewn,apparecchio} from './leggero.js'

// side of a patch (m); blades per square metre out to D0 (m), from there on fewer with the square of the distance; where they end; blades of a slice; from where four
// corners do and three; slices of either kind; tufts per square metre; corners a picture may have: on a wide lawn (ny218 6500: 1.23 million) the
// farther patches get fewer blades, a little broader ones, and what lies at one's feet stays
const [RHO,FROM,UNTIL,MOST]=apparecchio.blades,SIZE=1,D0=7.2,OUT=[FROM,UNTIL],SLICE=64,CLOSE=[5,7.5].map(v=>v*Math.sqrt(apparecchio.fine)),CAP=[2600,5000,6000],TUFTS=64
const f=(x,n=2)=>x.toFixed(n)
// How broad a blade is at least, against a point of the picture: where the picture has fewer rows a point is a finger broad, and there blades may be a little slimmer than one.
const SNELLE=apparecchio.fine<1?.86:.94
// more: fieldGLSL and wakeGLSL of prato.js (it imports this module, so it hands them over).
const vertex=more=>common+'#define VENTO_PRATO 1\n'+ventoGLSL+more+/*glsl*/`
attribute vec4 tile; // corner x z, corners a blade (7, 4, 3), slice and as its fraction the densest spot of the patch
uniform sampler2D capM,mapA,mapB,mapD,mapE,leafM;
uniform vec4 frame,windGust,erbaView;
uniform float damp,rain,folto;
varying vec4 vCol;
uvec3 mescola(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
void via(){gl_Position=vec4(3.,3.,3.,1.);vCol=vec4(0.);}
void main(){
  float size=${f(SIZE)},area=size*size,most=fract(tile.w)*1.0101;
  bool due=tile.z<5.,una=tile.z<3.5;
  int m=int(tile.z+.5),b=gl_VertexID/m,k=gl_VertexID-b*m,idx=b+int(tile.w)*${SLICE};
  float side=una?k==0?-1.:k==1?1.:0.:due?k==1?-1.:k==2?1.:0.:k==6?0.:float(k&1)*2.-1.,t=una?k==0?0.:k==2?1.:.42:due?k==0?0.:k==3?1.:.26:float(k>>1)*.33334; // (.26: broadest near its root. With the broadest place in the middle a short blade was a small leaf)
  // Grass grows in tufts: blade n of a patch is leaf n/T of tuft n%T. So with the distance every tuft loses leaves and none goes as a whole.
  int nt=max(1,int(area*${TUFTS}.*min(1.,1.25*sqrt(most))+.5)),tu=idx%nt;
  uvec2 cell=uvec2(ivec2(floor(tile.xy/size+.5))+32768);
  vec3 r0=vec3(mescola(uvec3(cell,uint(idx))))*(1./4294967296.),h0=vec3(mescola(uvec3(cell,uint(tu)+1048576u)))*(1./4294967296.);
  vec3 r1=fract(r0.yzx*vec3(71.31,113.93,57.77)),r2=fract(r0.zxy*vec3(37.17,91.33,143.91));
  float rank=(float(idx)+.5)/area,ang=r0.z*6.2832,rim=sqrt(r0.x),stray=1.15/sqrt(min(${TUFTS}.,(float(tu)+.5)/area));
  vec2 away=vec2(cos(ang),sin(ang)),root=tile.xy+fract(vec2(.7548776662,.5698402910)*float(tu)+vec2(cell)*vec2(.618034,.381966)+(h0.xy-.5)*stray/size)*size+away*rim*.085,tv=root-cameraPosition.xz;
  float dist=length(tv),fall=sq(${f(D0)}/dist),want=${f(RHO,1)}*most*min(1.,folto*fall)*(1.-smoothstep(${f(OUT[0])},${f(OUT[1])},dist));
  if(rank>=want){via();return;}
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.49){via();return;}
  vec4 A=textureLod(mapA,uv,0.);
  // Thin ground carries fewer tufts, not thinner ones: half of the thinning falls on whole tufts.
  float hc=A.g*1.6,part=sqrt(min(1.,A.r/max(most,.004)));
  want*=part*smoothstep(0.,.22,part*1.25-h0.y);
  if(rank>=want||hc<.02){via();return;}
  vec4 G=textureLod(capM,uv,0.);
  // (g: metres from the middle of the road in 1/32, 0 on the road itself: half of it is where the edge runs between two texels)
  if(G.g<${f(PAVE*16,1)}&&A.r<.05){via();return;} // (but for the weeds in the gravel beside the slab: prato.js sows them)
  vec4 B=textureLod(mapB,uv,0.),D=textureLod(mapD,uv,0.),E=textureLod(mapE,uv,0.);
  vec2 ln=D.rg*2.-1.;
  float cut=D.a,tall=smoothstep(.2,.45,hc),h1=fract(h0.x*7.31+h0.z*3.7),grow=smoothstep(0.,.45,1.-rank/want);
  // The first few of every square metre are fallen leaves that hang between the blades, the next ones stems with a seed head: both outlast the rest far out.
  float russet=smoothstep(.6,.78,A.b)*tall,leaves=mix(90.,45.,tall)*A.a*(1.-snowCover)${strewn?'*smoothstep(12.,26.,dist)':''}; // (close by lie the leaves of foglie.js, if they are on)
  bool foglia=rank<leaves,culm=!foglia&&rank<leaves+mix(9.,48.,russet)*tall;
  float dry=max(step(r1.y,sat(max(B.a+(h0.z-.5)*mix(.5,.85,tall),.05))),step(.3,snowCover));
  // Length: most blades reach the top of the stand, a skirt of short ones. New ones come up from below.
  float L=hc*mix(mix(.55,1.3,sqrt(r1.x))*mix(.82,1.2,h1),mix(.85,1.6,r1.x)*mix(.8,1.25,h1),cut)*mix(.35,1.,grow);
  if(culm){L=max(L,hc)*1.25;if(due&&side!=0.&&t>.1)t=.8;}
  // In snow a tuft stands six to thirteen centimetres deep in it, and the stand ends in single stalks, not along a line.
  float deep=snowCover*mix(.06,.13,h0.x);
  if(snowCover>.01&&L-deep<.03+.3*r1.z*r1.z){via();return;}
  // Half its width. One tuft in four has broad leaves (fescue, orchard grass), one in four hairs.
  float W=mix(.0026,.0022,cut)*mix(.62,1.,smoothstep(.025,.09,L))*mix(.75,1.3,r2.y)*(h1<.27?1.4:h1>.74?.7:1.);
  W=min(W,mix(.0036,.0027,max(dry,snowCover))); // (a dead one rolls up: flat and a finger broad it was a leaf of agave)
  // How it bends, one vector in radians: outward from its tuft, with the lie of the stand, with the wind, away from a car that comes by, and flat where a wheel has gone.
  // The wind is the one air of the world (vento.js), as in the full game: a blade is a damped spring, leans with the front that goes over it, a moment late, and swings back
  // past its rest when that is through; ripples of a few metres run along on top, and each blade trembles for itself.
  float aw=ang+(r2.z-.5)*2.6;
  vec2 rad=vec2(cos(aw),sin(aw)),K=ln*(.5+r1.z)*mix(1.3,.9,cut)+rad*mix(.12,1.05,r1.z*r1.z)+away*rim*mix(.75,.5,cut);
  if(culm)K*=.35;
  vec4 air=ventoAt(root);
  float gale=min(air.x*1.6,5.),give=mix(.3,1.35,smoothstep(.06,.6,L))*mix(1.25,.75,r2.y)*(culm?.55:1.),ph=dot(root,ventoA.xy)*1.35+dot(root,vec2(-ventoA.y,ventoA.x))*.45+r2.y*1.3;
  // (One bend for all corners of a blade. With a share of it that grew toward the tip a blade that hardly bends had another direction at every corner, and under a load of snow or rain it
  // bends that way in earnest: it stood there three fingers broad, like a leaf of agave.)
  K+=ventoStalk(root,give,1.-tall,.05+.22*r2.y)+give*gale*(air.zw*((.006+.05*air.y)*sin(clock*4.3-ph)+.02*(.3+air.y)*sin(clock*9.1+r1.x*40.))+vec2(-air.w,air.z)*.035*sin(clock*2.9+r0.z*20.+ph));
  vec2 push=wake(root,playerPos.xz,playerDir.xz,erbaWake.z);
  for(int i=0;i<6;i++)if(cars[i].x<9000.)push+=wake(root,cars[i].xz,axes[i].xz,17.)*.8;
  K+=push*2.2;
  vec3 run=orma(root);
  if(run.z>0.){K=mix(K,run.xy*(1.35+.9*r1.y)+rad*.45,run.z);L*=1.-.22*run.z;}
  float load=.7*rain+.8*snowCover+.2*damp,kap=length(K);
  vec2 dir=kap>1e-3?K/kap:rad;
  kap=min(kap*(1.+.4*load)+load*mix(.85,.22,cut),2.6)+.05;
  if(foglia){L=mix(.055,.1,r1.x);W=.4*L;kap=.7+.6*r1.y;}
  // It stands first and arches over in its upper half: a curve from upright to where the tip of an arc of that bend lies. (One triangle cannot arch, it would only get
  // broad: on the way to there every blade straightens, its tip stays where it is.)
  vec2 su=foglia?vec2(1.,.35-.7*r2.x):vec2(.12*kap,1.),cima=foglia?vec2(1.,-.1):vec2(1.-cos(kap),sin(kap))/kap,xy=mix(su*t+(cima-su)*t*t,cima*t,smoothstep(${f(CLOSE[0])},${f(CLOSE[1])},dist))*L,tn=su+2.*t*(cima-su);
  if(foglia)xy.y+=hc*mix(mix(.4,.02,tall),mix(.95,.4,tall),r2.y);
  vec3 tang=normalize(vec3(dir.x*tn.x,tn.y,dir.y*tn.x));
  float tw=(r2.y-.5)*1.7+(r1.z-.25)*1.6*t,c=cos(tw),s=sin(tw);
  vec3 S=vec3(-dir.y*c-dir.x*s,foglia?.5*(r2.z-.5):0.,dir.x*c-dir.y*s);
  S=normalize(S-tang*dot(S,tang));
  vec3 N=cross(S,tang),sv=vec3(-tv.y,0.,tv.x)/max(dist,.01);
  // Seen on edge a blade is less than a pixel: it turns a little to the eye, a good deal farther out.
  vec3 Q=normalize(mix(S,dot(S,sv)<0.?-sv:sv,foglia?0.:mix(.3,.9,smoothstep(3.,12.,dist))));
  // Parallel-sided, then tapering to a point; the stem thin with a spindle on top (not where one corner has to do for both: there it was a lance); the leaf oval. Never under a pixel.
  float prof=t>.99?0.:foglia?t<.01?.25:t<.4?1.:.8:culm?t<.6?.4:due?.8:1.7:t<.01?una?1.:.75:t<.6?1.:.7;
  xy.y-=deep;
  // A blade that is drawn broader than it grows stands for several (molte: their share). They face all ways, so it has their mean colour and their mean light (below);
  // with those of one single blade a meadow was a bed of small bright and dark leaves, like clover.
  float least=(una?${f(.98*SNELLE)}:due?${f(.8*SNELLE)}:${f(.56*SNELLE)})*inversesqrt(min(1.,folto*fall)/min(1.,fall))*erbaView.x*dist,w=max(W*prof*(una?1.6:due?1.3:1.),least*(t>.99?0.:mix(1.,.8,t))),molte=foglia||culm?0.:sat(1.-W/max(least,1e-5));
  vec3 P=vec3(root.x+dir.x*xy.x,G.r-.012+xy.y,root.y+dir.y*xy.x)+Q*w*side;
  // Colour: that of the tuft; blades of one tuft differ little.
  float tone=mix(.76,1.24,h1)*mix(.86,1.14,r2.z);
  vec3 live=B.rgb*B.rgb*.4*mix(vec3(.72,.9,1.12),vec3(1.34,1.12,.78),h0.x),straw=strawTint(sat(A.b+(h0.y-.5)*.3),r1.z);
  // Even in a green lawn one blade in seven has turned yellow; the sheath is pale at the root, the tip dies first.
  live=mix(live,vec3(.21,.185,.05),.75*step(fract(r1.y*7.93),.25*h0.z*h0.z+.07));
  // (of a mown lawn it stays green but for the cut itself; where a blade has four corners the colour of the last one reaches down to its middle: half of it)
  float sere=dry>.5||culm?1.:max(smoothstep(.55,1.,t)*smoothstep(.4,.95,r1.z)*(1.-.75*cut),.3*cut*step(.99,t))*(due?.45:.8);
  vec3 rho=mix(live*mix(due?vec3(1.12,1.06,1.):vec3(1.35,1.18,1.),vec3(1.),min(1.,t*3.)),straw,sere)*tone;
  rho=mix(rho,mix(live,straw,sat(B.a))*mix(.88,1.12,h1),${f(apparecchio.fine<1?.8:.6)}*molte);
  if(culm&&t>.6)rho=mix(mix(vec3(.38,.31,.19),vec3(.27,.19,.11),h0.y),vec3(.4,.31,.22),russet)*tone;
  if(foglia){vec4 lv=textureLod(leafM,uv,0.);rho=mix(lv.a>.02?lv.rgb/lv.a:vec3(.36,.21,.07),vec3(.21,.115,.06),r2.x<.6?.9:.25*r2.y)*mix(.6,1.3,r1.y);sere=.35;}
  rho*=mix(vec3(1.),vec3(.68,.64,.65),snowCover*step(.5,sere)); // (what looks out of the snow is last summer's, grey and brown)
  rho=soak(rho,sere,damp)*(1.+.3*damp*t*t*(1.-sere));
  // Farther out a front shows as a pale wave, as on the tufts and the ground behind them (fili.js, lieve.js).
  rho*=mix(1.,ventoOnda(air.y,hc),smoothstep(4.,14.,dist));
  // Light is taken up on its way down through the stand, the more the lower the sun; clumps toward the sun cover everything below their shadow line.
  float high=xy.y/max(hc,.02),stand=sat(A.r*(.55+hc*2.2)),low=1.-min(1.,high),ao=exp(-1.55*stand*low);
  float vis=E.g*cloudShade(P)*autoShade(P)*exp(-.8*stand*low/max(.36,sun.y))*mix(.3,1.,smoothstep(-.12,.3,(xy.y-E.r*1.6)/max(hc,.04)+.1));
  // A tuft is a small dome: one flank in the sun, one in its own shade.
  vec3 dome=normalize(vec3(ln.x*.8*(1.-cut)+away.x*rim*.6,1.,ln.y*.8*(1.-cut)+away.y*rim*.6));
  vis*=mix(1.,(sat(dot(dome,sun))+.2)/(sun.y+.2),.6);
  vec3 V=normalize(cameraPosition-P),nf=dot(N,V)<0.?-N:N;
  nf=normalize(nf+S*side*.5); // folded along the midrib: one half takes the light, the other the shade
  vec3 amb=ambientLight(normalize(nf*.6+vec3(0.,.75,0.)),P)*ao,kl=keyLight*vis,H=normalize(sun+V);
  float nl=dot(nf,sun),fr=.04+.96*pow(1.-max(0.,dot(V,H)),5.);
  // (a green blade with the sun behind it is the brightest thing in a meadow; measured beside the best picture of the full game, ny218 6500)
  float front=sat(nl*.88+.12),back=sat(-nl),gloss=pow(sat(abs(dot(nf,H))),22.);
  if(molte>.02){ // (four that stand crosswise: as many with the sun before as behind them)
    vec2 a=vec2(nf.x*sun.x+nf.z*sun.z,nf.x*sun.z-nf.z*sun.x),b=vec2(nf.x*H.x+nf.z*H.z,nf.x*H.z-nf.z*H.x);float u=nf.y*sun.y,o=nf.y*H.y;
    vec4 q=vec4(u+a,u-a),g=abs(vec4(o+b,o-b));g*=g;g*=g;g*=g;g*=g;
    front=mix(front,dot(clamp(q*.88+.12,0.,1.),vec4(.25)),.85*molte);back=mix(back,dot(clamp(-q,0.,1.),vec4(.25)),.85*molte);gloss=mix(gloss,dot(g,vec4(.25)),.85*molte);
  }
  vec3 sole=kl*(rho*front+through(rho,sere)*mix(vec3(1.24,1.38,1.15),vec3(1.1),sere)*back+fr*gloss*mix(.55,.9,damp)*(1.-.6*rainCloud));
  vec3 col=rho*amb+sole+amb*damp*(1.-snowCover)*.3*pow(1.-abs(dot(nf,V)),5.)*t*step(.35,r2.y);
  // A collar of snow round its foot, in the shade of the hollow there, a load on the outer half of one blade in three, rime on all.
  if(snowCover>.01)col=mix(col,vec3(.755,.857,1.)*(ambientLight(vec3(0.,1.,0.),P)*mix(.75,1.,t)+keyLight*E.g*cloudShade(P)*mix(.12,.5,t)),snowCover*max(max(.85*smoothstep(.05,-.02,xy.y),.15),.75*step(r2.y,.34)*smoothstep(.4,.9,t)));
  // (1.: no share of the sun for the fine contact shadows, graffio.js. Their walk begins somewhere else at every point, and on a blade one or two points wide that was a
  // string of light and dark pearls; the foot in the shade of the stand comes from ao and vis.)
  vCol=vec4(aerial(col,P),1.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment='varying vec4 vCol;\nvoid main(){gl_FragColor=vCol;}'

// The corners of a blade follow from their number alone; the triangles are the same for every slice.
function fetta(m){
  const idx=[];if(m===3)for(let b=0;b<SLICE*3;b++)idx.push(b);else if(m===4)for(let b=0;b<SLICE;b++){const o=b*4;idx.push(o,o+1,o+2,o+1,o+3,o+2)}else for(let b=0;b<SLICE;b++){const o=b*m;for(let r=0;r<(m>>1)-1;r++){const a=o+2*r;idx.push(a,a+1,a+2,a+1,a+3,a+2)}idx.push(o+m-3,o+m-2,o+m-1)}
  const g=new T.InstancedBufferGeometry();g.setIndex(idx);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9);return g
}
// What the card knows and the processor does not: how dense the grass really stands on every patch. Asked after every survey (each sixteen metres of the way); until the
// answer is here the estimate of stima.js holds, which sends seven blades in eight for nothing.
// Taking the answer must not hold up the page. By the book one copies into a buffer, sets a fence, and reads the buffer once the fence has passed. But Chrome (159, Dec 2026)
// lets that last step wait for everything sent SINCE the fence as well, whatever the buffer was made for: with the card as the brake that was two or three pictures, every
// sixteen metres. So the numbers are taken between two pictures, and only when nothing is outstanding: the fence moves on to the end of each picture until one has passed
// before the next begins. Where the card is never through in time, the map is taken all the same five metres on, but only some ms after the last command of a picture: by then the
// browser's graphics process has passed all of them on, and need not wait for the card either. Where it does wait (twice more than 6 ms), never again. Without an answer the last
// map holds as far as it reaches (it is true for its ground for good), then the estimate.
class Conta{
  constructor(){this.known=new Map();this.map=this.order=null;this.epoch=this.done=this.news=this.slow=0}
  ask(r,near,eye){
    const gl=r?.getContext?.(),o=this.order,m=this.map;if(!gl?.fenceSync||gl.isContextLost()||!near.epoch)return
    if(o?.e===near.epoch){
      o.late=Math.hypot(eye.x-near.center.x,eye.z-near.center.z)>5
      if(++o.n===6&&m&&Math.hypot(m.f[0]-o.f[0],m.f[1]-o.f[1])<40)this.epoch=o.e // (the stalks, steli.js, wait for this number before they choose anew: after a tenth of a second they make do with the last map)
      this.after(o);return
    }
    if(o)this.leave(o)
    if(this.done===near.epoch)return
    const s=near.size,fb=r.properties.get(near.bake).__webglFramebuffer,now=r.getRenderTarget();if(!fb)return
    const buf=gl.createBuffer();r.state.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.readBuffer(gl.COLOR_ATTACHMENT0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.bufferData(gl.PIXEL_PACK_BUFFER,s*s*4,gl.STREAM_READ);gl.readPixels(0,0,s,s,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    r.state.bindFramebuffer(gl.FRAMEBUFFER,now?r.properties.get(now).__webglFramebuffer:null)
    this.after(this.order={gl,buf,s,e:near.epoch,f:near.frame.toArray(),n:0,late:false,sync:null,at:0,timer:0})
  }
  // The fence at the end of this picture: a promise runs when the whole of it has been sent.
  after(o){
    clearTimeout(o.timer);const {gl}=o
    Promise.resolve().then(()=>{if(this.order!==o)return;if(o.sync)gl.deleteSync(o.sync);o.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();o.at=performance.now();clearTimeout(o.timer);o.timer=setTimeout(()=>this.look(o),1)})
  }
  look(o){
    if(this.order!==o)return
    const {gl}=o,w=gl.clientWaitSync(o.sync,0,0),busy=w===gl.TIMEOUT_EXPIRED,t=performance.now();if(busy&&!(o.late&&this.slow<2&&t-o.at>4)){o.timer=setTimeout(()=>this.look(o),1);return}
    if(w!==gl.WAIT_FAILED&&!gl.isContextLost()){
      const px=this.spare??new Uint8Array(o.s*o.s*4)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,o.buf);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,px);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);if(busy&&performance.now()-t>6)this.slow++
      this.spare=this.map?.px??null;this.map={px,s:o.s,f:o.f};this.done=o.e;this.known.clear();this.news++ // (the same ground gives the same number again; what had not arrived the last time is there now)
    }
    this.epoch=o.e;this.leave(o)
  }
  leave(o){clearTimeout(o.timer);if(o.sync)o.gl.deleteSync(o.sync);o.gl.deleteBuffer(o.buf);if(this.order===o)this.order=null}
  // The densest spot of a patch of this size, 0..255, and times 256 the tallest (160 cm is 255); -1: not known.
  most(i,j,SIZE){
    const k=(i*65536+j)*8+SIZE,a=this.known.get(k);if(a!==undefined)return a
    const m=this.map;if(!m)return -1
    const {px,s,f}=m,x=(i*SIZE-f[0])*f[2]*s+.5*s,y=(f[1]-(j+1)*SIZE)*f[2]*s+.5*s,n=SIZE*f[2]*s,x0=Math.floor(x-.5),y0=Math.floor(y-.5),x1=Math.ceil(x+n+.5),y1=Math.ceil(y+n+.5)
    if(x0<0||y0<0||x1>s||y1>s)return -1
    let v=0,h=0;for(let b=y0;b<y1;b++)for(let a=x0;a<x1;a++){const o=4*(b*s+a);if(px[o]>v)v=px[o];if(px[o+1]>h)h=px[o+1]}
    this.known.set(k,v|=h<<8);return v
  }
}
export class Lame{
  constructor(u,maps,more){
    this.da=[u,maps,more] // (for the bench of the workshop, which builds it anew with a new text)
    this.root=new T.Group();this.root.name='Prato • lame'
    this.folto={value:1};this.goal=1 // share of the full density beyond D0, and where it is going
    this.material=new T.ShaderMaterial({uniforms:{...u,...maps,folto:this.folto},vertexShader:vertex(more),fragmentShader:fragment,side:T.DoubleSide});this.material.name='Prato lame'
    this.draws=[7,4,3].map((c,k)=>{
      const g=fetta(c),tile=new T.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4);tile.setUsage(T.DynamicDrawUsage);g.setAttribute('tile',tile);g.instanceCount=0
      const m=new T.Mesh(g,this.material);m.name='Prato • lame '+c;m.frustumCulled=false;m.layers.set(7);m.renderOrder=2.9+k*.05;m.matrixAutoUpdate=false;this.root.add(m)
      return {m,tile,c,cap:CAP[k],n:0}
    })
    this.patch=new Quadro(SIZE);this.conta=new Conta();this.seen={x:1e9,z:1e9,a:9,b:9,fov:0}
    // The most that may stand in a patch whose nearest point is q quarter metres off.
    this.share=Float32Array.from({length:OUT[1]*4+8},(_,q)=>{const r=Math.max(.01,q*.25),s=Math.min(1,Math.max(0,(r-OUT[0])/(OUT[1]-OUT[0])));return 1-s*s*(3-2*s)})
    this.fall=Float32Array.from({length:OUT[1]*4+8},(_,q)=>(D0/Math.max(.01,q*.25))**2)
  }
  // r, near: the renderer and the fine survey of prato.js.
  update(cam,eye,r,near){
    const e=cam.matrixWorld.elements,S=this.seen,R=OUT[1],C=this.conta;C.ask(r,near,eye)
    // (it goes there an eighth of the way per picture: no blade comes or goes at once)
    const F=this.folto,calm=Math.abs(F.value-this.goal)<.012;if(!calm)F.value+=(this.goal-F.value)*.12
    if(calm&&S.news===C.news&&Math.abs(S.fov-cam.fov)<.005*cam.fov&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[10]-S.b)<.009)return
    S.news=C.news;S.fov=cam.fov;S.x=eye.x;S.z=eye.z;S.a=e[8];S.b=e[10]
    const fl=Math.max(.05,Math.hypot(e[8],e[10])),fx=-e[8]/fl,fz=-e[10]/fl,ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,h=SIZE*.5,steep=Math.abs(e[9])>.55
    for(const d of this.draws)d.n=0
    let fix=0,far=0
    for(let i=Math.floor((eye.x-R)/SIZE);i<=Math.floor((eye.x+R)/SIZE);i++)for(let j=Math.floor((eye.z-R)/SIZE);j<=Math.floor((eye.z+R)/SIZE);j++){
      const cx=(i+.5)*SIZE-eye.x,cz=(j+.5)*SIZE-eye.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>SIZE*.71+.8)continue
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),near=Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4),w=this.share[near*4|0]
      if(!w)continue
      let most=C.most(i,j,SIZE);most=(most<0?this.patch.at(i,j):most)&255;if(!most)continue
      const all=RHO*most/255*w*SIZE*SIZE/SLICE,q1=this.fall[near*4|0],slices=Math.ceil(all*Math.min(1,F.value*q1)),d=this.draws[near<CLOSE[0]?0:near<CLOSE[1]?1:2],a=d.tile.array;if(F.value*q1<1)far+=Math.ceil(all*Math.min(1,q1))*d.c;else fix+=slices*d.c
      for(let q=0;q<slices&&d.n<d.cap;q++){const o=d.n++*4;a[o]=i*SIZE;a[o+1]=j*SIZE;a[o+2]=d.c;a[o+3]=q+most*.003882} // (the densest spot of the patch as the fraction)
    }
    this.verts=SLICE*this.draws.reduce((s,d)=>s+d.n*d.c,0);this.goal=Math.min(1,Math.max(.4,(MOST/SLICE-fix)/Math.max(1,far)))
    for(const d of this.draws){
      d.m.geometry.instanceCount=d.n;d.m.visible=d.n>0
      if(d.n){d.tile.clearUpdateRanges();d.tile.addUpdateRange(0,d.n*4);d.tile.needsUpdate=true}
    }
  }
}

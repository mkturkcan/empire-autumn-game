// Real roads: the forest on the far slopes, crown by crown. Behind the planted
// corridor (scatter.js, 150 m either side) every mapped canopy cell to 4 km
// (in groups of three to four crowns to 6.4 km) carries single trees: camera-facing cards of the far-crown atlas
// (chiome.png), shaded by the same code as the trees at the roadside, so a
// mountainside has sunlit and shaded crowns, spires on the cold ridges and
// colour by elevation, aspect and stand instead of a painted slope.
// Nothing is stored per tree. A tile of 196 seats is instanced over the slope;
// the vertex shader reads height, canopy, conifer share and distance to the
// road and grows, picks and colours each tree from its world position.
import * as T from 'three'
import {real,realCover,landCover,conifer,roadPoint,groundPoint,LENGTH,CHUNK} from './route.js'
import {farWoodMaterial} from './vegetation.js'
import {ribbon} from './crinale.js'
import * as Far from './real-far.js'
import {cuts} from './verge-ground.js'
import {sink} from './balze.js'
import {mix,mixGLSL} from './miscela.js'
import {versanteGLSL,seggioGLSL} from './versante.js' // which tree stands where on a far slope (GROUND)
import {lite} from './leggero.js'
import {built} from './vicinanza.js'
import {ventoGLSL,ramaGLSL} from './vento.js'
import {Semina,campo,TILE,SIDE} from './semina.js'
import {PASSO,FITTO,MOLTI,ISOLE,filaVert,altaFila} from './fila.js'
import {RING} from './rupestri.js'
import {base64} from './base64.js'
import {frei} from './frei.js'

const {sin,cos,floor,ceil,min,max,round,sqrt}=Math
// (Math.hypot leaves its numbers on the heap: 200 KB a frame from here alone)
const hypot=(a,b)=>sqrt(a*a+b*b)
// (the light game: a crown is 3 pixels at 900 m there, and every seat runs through the vertex program whether a tree stands on it or not)
const NEAR=lite?900:1700,FAR=lite?2600:4000,LAST=lite?4600:6400,CELL=25,ROAD=500
export const RINGS=[NEAR,FAR,LAST]
const flora=mix??{beech:0,aspen:0,bare:[0,0]} // (none on the fictional road)
const decode=s=>new Int16Array(base64(s).buffer)

const vertex=/*glsl*/`
attribute vec4 seat;
attribute vec3 plot;
uniform highp sampler2D farHeight,farWood;
uniform sampler2D vieta; // r: a rock face hides the ground (it brings its own trees), g: water
uniform vec4 vietaMap;
uniform vec4 farGrid,farMap;
uniform sampler2D fields;
uniform vec3 sun;
uniform float snowCover,odometer,dusk;
uniform vec4 woodRange;
uniform float woodRear;
uniform vec2 terrainReach;
uniform float basso; // 1: the young wood between the trees (within 700 m)
varying vec3 P,N,Vcolor;
varying vec2 coord;
varying vec4 vMode,vTree;
varying float keep,fallCode,vGiro;
#ifdef RAMI2
uniform float clock;
varying vec2 vAria;
${ventoGLSL}${ramaGLSL}
#endif
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${mixGLSL}${versanteGLSL}${seggioGLSL}${filaVert}
// the two triangles of the skyline mesh (real-far.js), so no tree floats
float landAt(vec2 xz,float gone,out vec2 slope){
  vec2 g=clamp((xz-farGrid.xy)/farGrid.z,vec2(0.),vec2(textureSize(farHeight,0))-1.001);
  ivec2 i=ivec2(floor(g));vec2 f=g-vec2(i);
  // r with the near hillsides, g once they have dissolved (terrainReach)
  vec4 q=vec4(1.-gone,gone,0.,0.);
  float a=dot(texelFetch(farHeight,i,0),q),b=dot(texelFetch(farHeight,i+ivec2(1,0),0),q),c=dot(texelFetch(farHeight,i+ivec2(0,1),0),q),d=dot(texelFetch(farHeight,i+ivec2(1,1),0),q);
  slope=vec2(0.);
  if(min(min(a,b),min(c,d))<-5000.)return -9999.;
  slope=vec2(b-a+d-c,c-a+d-b)*.5/farGrid.z;
  return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);
}
void main(){
  gl_Position=vec4(3.,3.,3.,1.);
  float th=h1(plot.xy*.0137+.31);
  vec2 o=th<.25?seat.xy:th<.5?vec2(-seat.y,seat.x):th<.75?-seat.xy:vec2(seat.y,-seat.x);
  // (it stands in the gaps the big ones leave)
  vec2 xz=plot.xy+o*plot.z+basso*vec2(3.4,-3.1);
  bool nuovo=prova3.x>.5;
  if(nuovo)xz+=raduna(xz);
  vec2 to=cameraPosition.xz-xz;
  float dist=length(to);
  // each coarser ring takes over from the finer one without a seam
  float grow=plot.z<1.5?1.-smoothstep(${NEAR-260}.,${NEAR-40}.,dist):plot.z<3.?smoothstep(${NEAR-320}.,${NEAR-100}.,dist)*(1.-smoothstep(${FAR-700}.,${FAR-100}.,dist)):smoothstep(${FAR-760}.,${FAR-160}.,dist)*(1.-smoothstep(${LAST-900}.,${LAST-100}.,dist));
  if(basso>.5)grow*=1.-smoothstep(520.,700.,dist);
  if(grow<.02)return;
  vec4 w=textureLod(farWood,(xz-farMap.xy)/farMap.z/vec2(textureSize(farWood,0)),0.);
  float s1=h1(xz*.73+1.7),s2=h1(xz*.61+9.2),s3=h1(xz*.57+4.4),s4=h1(xz*.67+6.1);
  // planted corridor: only where the road's own forest is drawn
  float road=w.r*${ROAD}.,delta=w.g*${LENGTH.toFixed(1)}-odometer;
  // There they leave as the planted ones come (vegetation.js: the same two
  // distances) and in the dots those leave open: switched off at once, 40 % of
  // the wood beside the road was gone from one frame to the next.
  keep=1.;
  if(road<13.)return;
  if(farMap.w<.5&&road<146.+6.*s1){
    float edge=delta<0.?woodRear:woodRange.w;
    keep=max(smoothstep(.824*woodRange.w,woodRange.w,dist),smoothstep(.866*edge,edge,abs(delta)));
    if(keep<.001${real?.treeline?'&&(plot.z>1.5||dist<70.)':''})return;
  }
  if(w.b<.12)return;
  ${real?.treeline?'':'if(s1>smoothstep(.05,.75,w.b)*.96)return;'}
  vec2 no=textureLod(vieta,(xz-vietaMap.xy)*vietaMap.zw,0.).rg;
  if(no.r>.5)return;
  vec2 slope;
  float y=landAt(xz,smoothstep(.84,.98,abs(delta)/(delta>0.?terrainReach.x:terrainReach.y)),slope);
  // (open water, a basin at zero height, exists on two roads. Elsewhere zero is
  // only the road's own level: the whole valley below Whiteface stood bare)
  if(y<${real?.water!=null?'.6':'-5000.'})return;
  // (the wood goes down to the water: only where the ground is level as a lake it ends)
  if(no.g>.4&&dot(slope,slope)<.004)return;
  // The ground itself wears the closed wood (versante.js, bosco), and the single trees stand
  // out of it. Past 2 km they leave one by one, each at a distance of its own, and of the
  // coarsest ring only those stay that stand before the sky or before a farther hill.
  // (Without them from 1.1 km on, the head of a mountain 1.5 km away was a painted meadow.)
  float tolto=!nuovo?0.:plot.z>3.?1.:smoothstep(0.,140.,dist-1900.-640.*s2);
  bool ciglio=tolto>0.;
  if(ciglio){
    vec2 via=-to/dist,none;float cy=cameraPosition.y,top=(y+10.-cy)/dist;
    if((landAt(xz+via*45.,1.,none)+13.-cy)/(dist+45.)>top||(landAt(xz+via*110.,1.,none)+13.-cy)/(dist+110.)>top){grow*=1.-tolto;if(grow<.02)return;}
  }
  // slides and slabs (highlandColour): the steep faces carry no trees
  float ny=inversesqrt(1.+dot(slope,slope));
  // (on the 20 m survey mesh soil ends sooner: the rule of real-far.js bareGLSL)
  if(h1(xz*.53+2.9)<${Far.farLand?'smoothstep(.33,.45,(1.-ny)*(nuovo?.75:1.)+.2*(textureLod(fields,xz*.0113+.31,0.).r-.5))':'smoothstep(.46,.62,1.-ny+.3*(textureLod(fields,xz*.00564,0.).b-.5))'})return;
  float E=y+${(real?.datum??0).toFixed(1)};
  ${real?.treeline?`{vec4 f=textureLod(fields,xz*${ISOLE[0]}+${ISOLE[1]},0.);if(mix(s1,1.-smoothstep(${ISOLE[2]},${ISOLE[3]},.55*f.r+.45*f.b),smoothstep(${(real.treeline-90).toFixed(1)},${(real.treeline+10).toFixed(1)},E))>smoothstep(.05,.75,w.b)*.96)return;}`:''}
  // north faces and heights are colder: hemlock and fir, bare birch
  float north=dot(slope,vec2(${(-Math.sin(real?.rot??0)).toFixed(3)},${(-Math.cos(real?.rot??0)).toFixed(3)}))*-1.;
  vec4 na=textureLod(fields,xz*.00213+vec2(.31,.17),0.),nb=textureLod(fields,xz*.0071+vec2(.71,.43),0.);
  float cold=E+260.*clamp(north,-.6,.6);
  // species, stage and tone of the stand, the same for the ground beyond (popolo, versante.js)
  Bosco b;float luce=dot(vec3(-slope.x,1.,-slope.y)*ny,sun);
  if(nuovo){b=popolo(xz,E,north,conca(xz,y),w.a);na=b.na;nb=b.nb;cold=b.cold;}
  // Even a cell mapped evergreen holds a quarter of hardwoods, in groves along
  // the gullies: gold low down, bare grey birch on the heights.
  float pine=.05+.8*smoothstep(.3,1.12,w.a+.9*(na.b-.5)+.5*(nb.a-.5)+.3*smoothstep(640.,1080.,cold));
  // (hemlocks keep company: dark groves of 60 to 90 m, a tenth of the slope)
  pine=max(pine,.78*smoothstep(.66,.73,na.r));
  if(E>1000.)pine=mix(pine,1.,smoothstep(1000.,1150.,E));
  if(nuovo)pine=b.pine;
  bool con=s2<mix(pine,.55*pine+.12,basso);
  // Woods grow in stands: half the trees take species and stage from theirs.
  vec2 cell=floor((xz+90.*(na.rg-.5))/64.);
  float own=step(.5,fract(s2*53.1)),r=mix(h1(cell*1.31+7.7),s4,step(.45,fract(s1*41.3)));
  if(nuovo){cell=b.cell;own=step(.68,fract(s2*53.1));r=mix(vh(cell*1.31+7.7),s4,step(.72,fract(s1*41.3)));}
  float slot=con?(E>850.||s3<.45?4.:3.):cold>880.||nuovo&&fract(s4*77.)<.8*b.band||${flora.alto?`fract(s4*31.7)<${flora.alto[2].toFixed(2)}*smoothstep(${flora.alto[0].toFixed(1)},${flora.alto[1].toFixed(1)},cold)`:'false'}?2.:kindOf(mix(h1(cell*1.17+2.3),s3,own));
  // colour classes as scatter.js fallCode, whole stands leaning one way
  float s=fract(s3*17.3),t=fract(s2*23.7);
  if(nuovo){s=mix(vh(cell*2.13+.7),s,.45);t=mix(vh(cell*1.93+4.1),t,.5);}
  // south faces are dry and further along, wet north ones hold their green
  vec4 stage=stageOf(slot,r);
  float h=max(.03,mix(stage.x,stage.y,s)-.12*smoothstep(.55,.8,na.g)*(1.-.4*stage.x)),brown=min(1.,mix(stage.z,stage.w,t)+.25*clamp(-north*1.4-.1,0.,1.));
  if(cold>880.)h=max(h,.27+.12*s);
  // (by mid October the high hardwoods stand bare, the valleys hold their gold)
  float level=fract(s4*47.)<mix(${flora.bare[0].toFixed(3)},${flora.bare[1].toFixed(3)},smoothstep(700.,960.,cold))?7.:min(6.,floor(brown*8.));
  fallCode=con?0.:(level+h*.98)/8.*.45;
  float alt=slot<.5?step(fract(s1*31.7),${flora.beech.toFixed(2)}):slot<1.5?step(.66,h):step(fract(s1*31.7),${flora.aspen.toFixed(2)});
  vec2 size=slot<.5?vec2(17.37,19.37):slot<1.5?vec2(18.54,19.09):slot<2.5?vec2(16.42,22.58):slot<3.5?vec2(11.125,22.224):vec2(8.6,16.827);
  // Old crowns tower over young ones, partly stand by stand. A slope where all
  // are of one size, each with the same bright rim, looked like upholstery.
  float big=mix(h1(cell*1.77+5.1),fract(s1*91.7+s3*57.3),.65);
  float scale=(E<820.?(con?.76:.66)+(con?.6:slot>1.5?.6:.8)*pow(big,1.6):mix(.95,.55,smoothstep(820.,1150.,E))+.2*s2)*mix(.7,1.,smoothstep(.02,.4,grow));
  ${real?.treeline?`scale*=(1.-.55*smoothstep(${(real.treeline-200).toFixed(1)},${(real.treeline+30).toFixed(1)},E))*(1.-.5*smoothstep(${(real.treeline).toFixed(1)},${(real.treeline+90).toFixed(1)},E));`:''}
  // (from saplings of 4 m to half the height of the wood)
  if(basso>.5)scale=(.2+.34*big)*(con?1.15:1.)*(E<820.?1.:mix(1.,.7,smoothstep(820.,1150.,E)));
  scale*=grow;
  // the coarse ring stands for two or three crowns with one
  // (a closed stand: crowns of 6 to 9 m on tall stems, not lawn trees)
  // (no two alike: a slope of birches cut from one stencil is a row of candles)
  float s5=fract(s1*7.31),s6=fract(s4*91.3),lean=(fract(s3*37.7)-.5)*(con?.05:slot>1.5?.26:.12),side=s6<.5?-1.:1.;
  vec2 wide=(con?vec2(slot>3.5?1.05+.4*s1:.7+.25*s1,.85+.3*s5):slot>1.5?vec2(.62+.5*s1,.72+.5*s5):
    // (oak and maple in a closed stand: taller than wide, no lawn trees)
    vec2(.42+.3*s1,.92+.4*s5))*(plot.z<1.5?vec2(1.):plot.z<3.?vec2(1.45,1.08):vec2(2.3,1.2));
  // (the closed fir wood of the heights: rows of several, fila.js)
  float folla=0.,quadro=size.x*scale*(.86+.3*s1)*(plot.z<1.5?1.:plot.z<3.?1.25:1.9);
  if(con&&slot>3.5&&E>850.&&pine>.7&&basso<.5)folla=clamp(ceil(${(FITTO*TILE/SIDE/PASSO).toFixed(3)}*plot.z/quadro),3.,${MOLTI}.);
  ${real?.treeline?`if(keep<.999){${altaFila}if(keep<.001)return;}
  `:''}// egg, vase or cone out of one picture: every crown has its own taper
  if(folla<.5)wide.x*=1.+(position.y-.55)*(con?.3*(s5-.5):slot>1.5?.1+1.1*s6:1.1*s6-.45);
  vec2 toward=to/max(dist,1.),right=vec2(toward.y,-toward.x);
  bool bare=fallCode>.0004&&(level>6.5||snowCover>.3&&fract(s1*37.)>(slot<.5?.6:slot<1.5?.5:.36));
  float pineTree=con&&slot<3.5&&basso<.5?step(.7,fract(s3*61.7)):0.;
  float tile=con&&slot<3.5?12.+floor(s4*1.999)+2.*pineTree:floor(s4*3.999)+4.*slot;
  vec2 uv=vec2(position.x*side+.5,position.y);
  coord=(vec2(mod(tile,4.),7.-slot-(bare?5.:0.))+uv*.987+.0065)*vec2(.25,.125);
  if(basso>.5&&!con)wide.x*=1.25;
  // a closed wood shows no trunks: start the card at the crown base
  float drop=dist*dist*7.85e-8;
#ifdef RAMI2
  // the needle rows hold eight trees each, half as wide; a white pine is drawn a fifth
  // taller than it is painted (aghi.js)
  if(con){float q=floor(fract(s4*17.3)*3.999);if(basso>.5)q=2.*floor(q*.5);if(slot>3.5&&s1>=.50013&&q<.5)q=basso>.5?2.:1.+floor(fract(s4*29.7)*2.999);coord.x=(q+4.*(slot<3.5?pineTree:step(.50013,s1))+uv.x*.987+.0065)*.125;if(slot<3.5)scale*=1.+.2*pineTree;}
#endif
  // (nor do these stand on poles: some crowns reach down to their neighbours' foot, the
  // young ones to the ground)
  float giu=con?0.:(basso>.5?.2:.17*s6*step(slot,1.5))*size.y;
  // (on a skyline a tree stands behind the tops of those before it: only its crown shows, or it was an avenue of lollipops)
  if(ciglio)giu=max(giu,tolto*(.3+.22*s5)*size.y*wide.y);
  P=vec3(xz.x,y-drop-(1.6+giu)*scale,xz.y)+vec3(right.x,0.,right.y)*(position.x*size.x*scale*wide.x+lean*position.y*size.y*scale)+vec3(0.,(position.y*size.y-.84)*scale*wide.y,0.);
  N=vec3(toward.x,.1,toward.y);
  if(folla>.5){
    float su=dot(slope,right),w=quadro*(1.+(folla-1.)*${PASSO}),tall=size.y*scale*wide.y;
    P=vec3(xz.x+right.x*position.x*w,y-drop-1.6*scale+(position.y*size.y-.84)*scale*wide.y+su*position.x*w,xz.y+right.y*position.x*w);
    coord=vec2(2.+(position.x+.5)*w/quadro*.125,position.y*.125);tile=filaPasso(folla,(dot(slope,toward)-(cameraPosition.y-y)/dist)/tall)+.25;N.y=su*quadro/tall;
  }
  // crowns differ in lightness more than in hue
  Vcolor=vec3(con?.68+.5*fract(s4*13.7):.52+.66*fract(s4*13.7));
  // (a stand has its tone, a tree a little of its own; the hill does the rest)
  if(nuovo){float tono=mix(vh(cell*2.7+8.8),fract(s4*13.7),.5);Vcolor=vec3((con?.72+.42*tono:.62+.46*tono)*mix(.68,1.1,smoothstep(-.12,.62,luce))*(1.-.22*b.gola));}
  // (the small ones stand deeper in their neighbours' shade)
  vMode=vec4(5.,position.y+.34*(big-.45),side,tile);
  vTree=vec4(slot<2.5?slot*2.+alt:slot+3.+2.*pineTree,9.*scale,clamp((position.y-.24)/.76,0.,1.),s1);
  vGiro=1.;
#ifdef RAMI2
  {
    // it leans in the gust like the trees at the road, and grows pale (vento.js)
    float H=(size.y-.84)*wide.y,naked=bare?1.:0.;vec4 air;vec3 land=ventoThere(xz);
    P.xz+=ventoStem(xz,H*scale,vTree.x,s1,naked,land,air)*ventoBow((position.y*size.y-.84)*wide.y/H).x;
    vAria=vec2(ventoPale(air,land,naked),0.);
  }
#endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`

// The ground a crown stands on is the one the driver sees. The skyline grid is
// sunk 15 to 30 m within 900 m of the road, so that it never shows through the
// near terrain (tools/real-far.mjs): trees planted on it there stood below the
// hillside and left a bare band behind the roadside wood. So the grid is read
// at half its step and the ridge ribbon laid over it, triangle by triangle.
function overlay(out,{x0,z0,step,w,h},{pos,rows,columns,drop}){
  const tri=(a,b,c)=>{
    const ax=(pos[a*3]-x0)/step,az=(pos[a*3+2]-z0)/step,bx=(pos[b*3]-x0)/step,bz=(pos[b*3+2]-z0)/step,cx=(pos[c*3]-x0)/step,cz=(pos[c*3+2]-z0)/step
    const D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(Math.abs(D)<1e-9)return
    for(let j=max(0,ceil(min(az,bz,cz)));j<=min(h-1,floor(max(az,bz,cz)));j++)for(let i=max(0,ceil(min(ax,bx,cx)));i<=min(w-1,floor(max(ax,bx,cx)));i++){
      const s=((i-ax)*(cz-az)-(cx-ax)*(j-az))/D,t=((bx-ax)*(j-az)-(i-ax)*(bz-az))/D
      if(s<-1e-6||t<-1e-6||s+t>1+1e-6)continue
      const y=pos[a*3+1]+(pos[b*3+1]-pos[a*3+1])*s+(pos[c*3+1]-pos[a*3+1])*t-drop,k=j*w+i
      if(y>out[k])out[k]=y
    }
  }
  for(let i=1;i<rows;i++)for(let c=1;c<columns;c++){const k=i*columns+c,a=k-columns-1;tri(a,a+1,k-1);tri(a+1,k,k-1)}
}
export function crownGround(g,v,rib,sides=[]){
  const w=g.w*2-1,h=g.h*2-1,step=g.step/2,out=new Float32Array(w*h),at=(i,j)=>{const q=v[j*g.w+i];return q===-32768?NaN:q/10}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    // edge midpoints and, in the middle, the diagonal of the mesh's own triangles
    const a=i>>1,b=j>>1,y=i&1?j&1?(at(a+1,b)+at(a,b+1))/2:(at(a,b)+at(a+1,b))/2:j&1?(at(a,b)+at(a,b+1))/2:at(a,b)
    out[j*w+i]=Number.isNaN(y)?-9999:y
  }
  const lay=(out,sheet)=>overlay(out,{x0:g.x0,z0:g.z0,step,w,h},sheet)
  if(rib)lay(out,rib)
  // second layer: with the hillsides beside the car, drawn only that far
  const near=out.slice();for(const s of sides)lay(near,s)
  return {w,h,step,hgt:out,near}
}
// Which tiles can show a tree at all? For every tile the lowest ground (what it
// hides for certain), the highest (what may look over a ridge) and whether any
// forest grows on it. Heights are those of crownGround: hgt never lies above
// the drawn land, near never below it.
export class Horizon{
  constructor(top,box,size,wooded){
    this.size=size;this.i0=floor(box[0]/size);this.j0=floor(box[1]/size)
    const w=this.w=floor(box[2]/size)-this.i0+1,h=this.h=floor(box[3]/size)-this.j0+1
    this.low=new Float32Array(w*h).fill(1e9);this.high=new Float32Array(w*h).fill(-1e9);this.wood=new Uint8Array(w*h)
    for(let j=0;j<top.h;j++)for(let i=0;i<top.w;i++){
      const x=box[0]+i*top.step,z=box[1]+j*top.step,a=top.hgt[j*top.w+i],b=top.near[j*top.w+i],f=wooded(x,z)?1:0
      // the land inside a tile hangs on the nodes just outside it as well
      const p0=max(0,floor((x-top.step)/size)-this.i0),p1=min(w-1,floor((x+top.step)/size)-this.i0),q0=max(0,floor((z-top.step)/size)-this.j0),q1=min(h-1,floor((z+top.step)/size)-this.j0)
      for(let q=q0;q<=q1;q++)for(let p=p0;p<=p1;p++){
        const k=q*w+p
        if(a<this.low[k])this.low[k]=a
        if(b>this.high[k])this.high[k]=b
        if(f)this.wood[k]=1
      }
    }
  }
  at(x,z){const i=floor(x/this.size)-this.i0,j=floor(z/this.size)-this.j0;return i<0||j<0||i>=this.w||j>=this.h?-1:j*this.w+i}
}
const BINS=720,TREE=30
// tiles: [x,z,distance,size,horizon], nearest first; returns those that may show.
export function inSight(tiles,x,y,z,sky=new Float32Array(BINS)){
  sky.fill(-1e9)
  const out=[],wait=[];let q=0
  for(const t of tiles){
    const [tx,tz,,size,map]=t,k=map.at(tx,tz);if(k<0)continue
    const r=hypot(tx-x,tz-z),az=Math.atan2(tz-z,tx-x),bin=BINS/(2*Math.PI)
    // only land that lies wholly in front may hide it
    while(q<wait.length&&wait[q][0]<r-size*.75){
      const [,a,half,s]=wait[q++]
      for(let b=ceil((a-half)*bin);b<floor((a+half)*bin);b++){const i=((b%BINS)+BINS)%BINS;if(s>sky[i])sky[i]=s}
    }
    if(map.low[k]>-5000&&map.low[k]<1e8&&r>size){
      const h=map.low[k]-2-y
      wait.push([r+size*.71,az,Math.asin(min(1,.49*size/r)),h>0?h/(r+size*.5):h/max(1,r-size*.5)])
    }
    const rock=t[6];if(!map.wood[k]&&!rock)continue
    if(r<size*2){out.push(t);continue}
    const h=(rock?.hi??map.high[k]+TREE)-y,s=h>0?h/(r-size*.71):h/(r+size*.71),half=Math.asin(min(1,.72*size/r))
    let open=false
    for(let b=floor((az-half)*bin);b<=ceil((az+half)*bin)&&!open;b++)open=s>=sky[((b%BINS)+BINS)%BINS]
    if(open)out.push(t)
  }
  return out
}
// Canopy 0..1 and conifer share of a place at elevation E (m above the sea).
function stand(x,z,E){
  const land=Far.farLand,tl=real.treeline,c=landCover(x,z),cls=c&15
  let cover=(cls===0||cls===5||cls===7)?(c>>4)/15:0
  // Whiteface: closed stunted fir under the thin mapped canopy, and dwarf fir in the lee of the rocks for another hundred metres above the line. Above the line
  // it stands in islands (fila.js). The ground asks by the same heights: crinale.js, woodCover().
  if(tl&&E>900){const k=min(1,max(0,(E-tl-10)/110));cover=max(cover,.8)*(1-k*k*(3-2*k))}
  // lakes, bogs and wet meadows of the survey
  if(land?.water||land?.open){
    const i=round((x-land.x0)/land.step),j=round((z-land.z0)/land.step),q=j*land.w+i
    if(i>=0&&j>=0&&i<land.w&&j<land.h&&(land.water?.[q]===1||land.open?.[q]>127))cover=0
  }
  let cf=conifer(x,z);if(cf<0)cf=E>950?.85:.3
  return [cover,cf]
}
// Where no crown may stand, to ten metres: water, and ground that lies lower than it is
// seen because a rock face stands before it (balze.js). In the cover map, 25 m coarse, the
// zeros of a lake or a face ate a strip of its own width out of the wood all along it.
function vietato(){
  const c=realCover,w=c?.w??1,h=c?.h??1,px=new Uint8Array(2*w*h)
  if(c)for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=2){px[k]=sink(c.x0+(i+.5)*c.step,c.z0+(j+.5)*c.step)>1?255:0;px[k+1]=(c.v[k>>1]&15)===4?255:0}
  const t=new T.DataTexture(px,w,h,T.RGFormat);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;t.name='Lontano • no wood'
  return {map:t,at:c?new T.Vector4(c.x0,c.z0,1/(c.step*w),1/(c.step*h)):new T.Vector4(1e9,1e9,0,0)}
}
const heights=(two,w,h)=>{
  const t=new T.DataTexture(two,w,h,T.RGFormat,T.FloatType)
  t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;t.name='Lontano • height';return t
}
const canopyMap=(px,w,h)=>{
  const t=new T.DataTexture(px,w,h,T.RGBAFormat)
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;t.name='Lontano • canopy';return t
}
// Beyond the survey mesh the land is a grid of 200 m (real-far.js). A map of
// its own at a quarter of that step is cut along the same triangles, so the
// crowns stand on the hills that are drawn.
export function outland(){
  const land=Far.farLand,o=real?.skyline?.outer;if(!land||!o)return null
  const step=o.step/4,out=LAST-FAR,from=(p,q)=>q+max(0,floor((p-q)/o.step))*o.step
  const x0=from(land.x0-out,o.x0),z0=from(land.z0-out,o.z0)
  const w=floor((min(o.x0+(o.w-1)*o.step,land.x0+(land.w-1)*land.step+out)-x0)/step)+1,h=floor((min(o.z0+(o.h-1)*o.step,land.z0+(land.h-1)*land.step+out)-z0)/step)+1
  const hgt=new Float32Array(w*h),px=new Uint8Array(w*h*4),two=new Float32Array(2*w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)hgt[j*w+i]=Far.farAt(x0+i*step,z0+j*step)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,y=hgt[k];let d=0
    for(const [a,b] of [[2,0],[-2,0],[0,2],[0,-2]])d=max(d,Math.abs(y-hgt[min(h-1,max(0,j+b))*w+min(w-1,max(0,i+a))]))
    const [cover,cf]=stand(x0+(i+.5)*step,z0+(j+.5)*step,y+(real.datum??0))
    // (level over 200 m: a lake)
    two[2*k]=two[2*k+1]=y;px[k*4]=255;px[k*4+2]=d<.15?0:round(255*cover);px[k*4+3]=round(255*cf)
  }
  const box=[x0,z0,x0+(w-1)*step,z0+(h-1)*step],at=(v,n)=>min(n-1,max(0,floor(v/step)))
  const wooded=(x,z)=>px[(at(z-z0,h)*w+at(x-x0,w))*4+2]>=30
  return {height:heights(two,w,h),wood:canopyMap(px,w,h),x0,z0,step,cell:step,box,sight:new Horizon({w,h,step,hgt,near:hgt},box,TILE*4,wooded)}
}
function maps(){
  // the outer rows of the hillside packets (rilievo.js), left and right
  const outer=cuts.filter(x=>x>85),n=1+floor(LENGTH/10),sides=[-1,1].map(s=>{
    const pos=new Float32Array(3*n*outer.length)
    for(let i=0,k=0;i<n;i++)for(const x of outer){const p=groundPoint(i*10,s*x);pos[k++]=p.x;pos[k++]=p.y;pos[k++]=p.z}
    return {pos,rows:n,columns:outer.length,drop:.2}
  })
  // One survey mesh (real-far.js farLand) carries the far crowns; until it is
  // there the 50 m skyline grid with the ridge ribbon over it.
  const land=Far.farLand,g=land??real.skyline.inner
  let top
  if(land){const {x0,z0,step,w,h,y}=land,near=y.slice();for(const s of sides)overlay(near,{x0,z0,step,w,h},s);top={w,h,step,hgt:y,near}}
  else top=crownGround(g,decode(g.data),ribbon,sides)
  const hgt=top.near
  const w=ceil((g.w-1)*g.step/CELL),h=ceil((g.h-1)*g.step/CELL),px=new Uint8Array(w*h*4)
  const near=new Float32Array(w*h).fill(1e9),dat=real.datum??0,shore=new Uint8Array(w*h)
  // distance to the road and the station there, splatted along the centreline
  const reach=ceil(ROAD/CELL)+1
  // (the road is drawn before the start and past the finish too: from 0 to LENGTH only, three firs
  // stood on the last 80 m of Whiteface, one on the yellow line)
  const da=max(-1600,built[0]*CHUNK),fino=min(LENGTH+1600,(built[1]+1)*CHUNK)
  for(let d=da;d<=fino;d+=8){
    const p=roadPoint(d),ci=(p.x-g.x0)/CELL-.5,cj=(p.z-g.z0)/CELL-.5
    for(let j=max(0,round(cj)-reach);j<=min(h-1,round(cj)+reach);j++)for(let i=max(0,round(ci)-reach);i<=min(w-1,round(ci)+reach);i++){
      const r=hypot(i-ci,j-cj)*CELL,k=j*w+i
      if(r<near[k]){near[k]=r;px[k*4+1]=round(255*min(1,max(0,d/LENGTH)))}
    }
  }
  // Where the corridor plants: out to 150 m from the road, whichever way it heads (scatter.js, place).
  const planted=near.map(r=>r<=146?1:0)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,x=g.x0+(i+.5)*CELL,z=g.z0+(j+.5)*CELL
    const y=hgt[min(top.h-1,round((z-g.z0)/top.step))*top.w+min(top.w-1,round((x-g.x0)/top.step))],E=y+dat
    const [cover,cf]=stand(x,z,E)
    px[k*4]=round(255*min(1,(planted[k]?min(near[k],138):max(near[k],156))/ROAD));px[k*4+2]=round(255*cover);px[k*4+3]=round(255*cf)
    const c=landCover(x,z)&15;shore[k]=(c===1||c===6?0:2)|([[0,0],[9,9],[-9,9],[9,-9],[-9,-9]].some(([a,b])=>(landCover(x+a,z+b)&15)===4)?1:0)
  }
  // a cell at the water takes the wood of its neighbours (vietato keeps the water free)
  const full=px.slice()
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i;if(!(shore[k]&2)||full[k*4+2]>110)continue
    let wet=0,n=0,s=0,cf=0
    for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const q=k+b*w+a;wet|=shore[q]&1;if(full[q*4+2]>110){n++;s+=full[q*4+2];cf+=full[q*4+3]}}
    if(wet&&n>1){px[k*4+2]=s/n;px[k*4+3]=cf/n}
  }
  const two=new Float32Array(2*hgt.length);for(let k=0;k<hgt.length;k++){two[2*k]=top.near[k];two[2*k+1]=top.hgt[k]}
  const box=[g.x0,g.z0,g.x0+(g.w-1)*g.step,g.z0+(g.h-1)*g.step]
  const forest=(x,z)=>{const i=min(w-1,max(0,floor((x-g.x0)/CELL))),j=min(h-1,max(0,floor((z-g.z0)/CELL)));for(let b=max(0,j-1);b<=min(h-1,j+1);b++)for(let a=max(0,i-1);a<=min(w-1,i+1);a++)if(px[(b*w+a)*4+2]>=30)return true;return false}
  const sight=[TILE,TILE*2].map(s=>new Horizon(top,box,s,forest))
  frei(near,planted,shore,full,land&&top.near,...sides.map(s=>s.pos))
  return {height:heights(two,top.w,top.h),wood:canopyMap(px,w,h),x0:g.x0,z0:g.z0,step:top.step,cell:CELL,box,sight}
}

export class Lontano{
  // carta: the card program of the light game (carte.js). With it the trees are worked out here, tile by tile, and only those that stand and may be seen go
  // to the card, nearest first, in one draw.
  constructor(u,carta=null){
    const land=maps(),far=outland(),no=vietato()
    // jittered seats: rows of trees never line up from any side
    let q=7331;const R=()=>(q=q*16807%2147483647)/2147483647
    const pos=[],seat=[],idx=[]
    for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
      const x=((i+.5+(R()-.5)*.95)/SIDE-.5)*TILE,z=((j+.5+(R()-.5)*.95)/SIDE-.5)*TILE,a=R(),b=R(),k=pos.length/3
      for(const [cx,cy] of [[-.5,.2],[.5,.2],[.5,1],[-.5,1]]){pos.push(cx,cy,0);seat.push(x,z,a,b)}
      idx.push(k,k+1,k+2,k,k+2,k+3)
    }
    if(carta)this.sow(u,carta,land,far,no,seat.filter((_,i)=>i%16<4))
    const place=new T.Float32BufferAttribute(pos,3),seats=new T.Float32BufferAttribute(seat,4),index=new T.Uint16BufferAttribute(idx,1)
    const draw=(name,cap,{height,wood,x0,z0,step,cell},low=false)=>{
      const geo=new T.InstancedBufferGeometry()
      geo.setAttribute('position',place);geo.setAttribute('seat',seats);geo.setIndex(index)
      geo.setAttribute('plot',new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage));geo.instanceCount=0
      const m=new T.Mesh(geo,farWoodMaterial(u,vertex,{farHeight:{value:height},farWood:{value:wood},
        farGrid:{value:new T.Vector4(x0,z0,step,0)},farMap:{value:new T.Vector4(x0,z0,cell,0)},basso:{value:low?1:0},vieta:{value:no.map},vietaMap:{value:no.at}}))
      m.name=name;m.layers.set(7);m.frustumCulled=false;m.renderOrder=6.5
      return m
    }
    if(!carta){
    this.root=draw('Lontano • far crowns',3000,land);this.draws=[this.root]
    this.draws.push(far?draw('Lontano • beyond the survey',700,far):null)
    // young wood closes the foot of the stands on the slopes one looks at (not in the light game)
    this.draws.push(lite?null:draw('Lontano • young wood',320,land,true))
    for(const m of this.draws)if(m&&m!==this.root)this.root.add(m)
    }
    this.sky=new Float32Array(BINS)
    // tile offsets around the eye, nearest first
    const ring=(size,from,to)=>{const l=[],n=ceil(to/size)+1;for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const r=hypot(i,j)*size;if(r<to+size&&r>from-size*1.5)l.push([i,j,r])}return l.sort((a,b)=>a[2]-b[2])}
    this.rings=[[TILE,1,ring(TILE,0,NEAR),land.sight[0],land.box],[TILE*2,2,ring(TILE*2,NEAR-320,FAR),land.sight[1],land.box]]
    if(far)this.rings.push([TILE*4,4,ring(TILE*4,FAR-760,LAST),far.sight,far.box])
    this.eye=[1e9,0];this.dir=[0,0]
  }
  update(camera){
    if(!camera||this.lay&&!this.beds&&!this.lay())return
    const e=camera.matrixWorld.elements,x=e[12],y=e[13],z=e[14],l=hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l
    const went=hypot(x-this.eye[0],z-this.eye[1]),same=fx*this.dir[0]+fz*this.dir[1]
    const stays=went<(this.beds?3:9)&&same>.9994
    if(!this.again&&stays){this.laid=false;return}
    // Late tiles are worked out between two lists, two milliseconds of them a picture, and the list is made once more when the last one is there; if all of them
    // stand at the rim, where trees have no size yet, with the next three metres. (It was made anew in every picture until then, 4 ms, and the wood at the road
    // before it. That took all the time there was for new tiles, so where many trees stand they never came and it went on: 41 times a second at whiteface, Dec 22)
    if(stays&&this.beds){
      for(const end=performance.now()+2;this.late.length;){this.tile(this.late.shift());if(performance.now()>end)break}
      if(++this.turns<(this.late.length||!this.near?14:0)){this.laid=false;return}
    }
    // The wood at the road is laid into riparo.js before the slopes behind it are asked. On a drive that is the work of one picture and the slopes are that of
    // the next: both together made the longest pictures of ny218. If the last picture made the list of the road anyway, that one will do, so the two take turns
    // and neither is made twice. After a jump or a cut nothing waits.
    if(this.beds&&this.first){
      const o=this.riparo.open,soon=went<7&&same>.998
      if(!o||hypot(x-o.x,z-o.z)>(this.laid?3.2:1.6)||fx*o.a+fz*o.b<(this.laid?.999:.9997)){
        this.first(camera)
        if(soon&&!this.laid){this.laid=true;return}
      }
    }
    this.laid=this.again=false;this.eye=[x,z];this.dir=[fx,fz]
    const half=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+.07,c=cos(half),s=sin(half),seen=[]
    for(const [size,scale,list,map,box] of this.rings){
      const ox=floor(x/size)*size+size*.5,oz=floor(z/size)*size+size*.5,pad=size*.75
      for(const [i,j] of list){
        const px=ox+i*size,pz=oz+j*size
        if(px<box[0]||pz<box[1]||px>box[2]||pz>box[3])continue
        const dx=px-x,dz=pz-z,f=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx)
        if(side*c-f*s>pad||f<-pad)continue
        seen.push([px,pz,hypot(px-x,pz-z),size,map,scale])
      }
    }
    for(const q of this.rupi){
      const dx=q.x-x,dz=q.z-z,f=dx*fx+dz*fz,pad=TILE*.75,r=hypot(dx,dz)
      if(r<LAST&&Math.abs(dx*fz-dz*fx)*c-f*s<=pad&&f>=-pad)seen.push([q.x,q.z,r,TILE,this.rings[0][3],RING,q])
    }
    seen.sort((a,b)=>a[2]-b[2])
    if(this.beds)return this.spread(inSight(seen,x,y,z,this.sky),x,y,z,fx,fz,c,s)
    const n=[0,0,0],put=(q,t)=>{const m=this.draws[q];if(!m)return;const a=m.geometry.attributes.plot.array,k=n[q]*3;if(k>=a.length)return;a[k]=t[0];a[k+1]=t[1];a[k+2]=t[5];n[q]++}
    for(const t of inSight(seen,x,y,z,this.sky)){
      put(t[5]>3?1:0,t)
      if(t[2]<770&&t[5]<1.5)put(2,t)
    }
    this.draws.forEach((m,q)=>{
      if(!m)return
      const p=m.geometry.attributes.plot;m.geometry.instanceCount=n[q];if(!n[q])return
      p.clearUpdateRanges();p.addUpdateRange(0,n[q]*3);p.needsUpdate=true
    })
  }
  rupi=[] // the tiles of the big rock faces (rupestri.js)
  // ---- the light game
  sow(u,carta,land,far,no,seats){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.5,.2,0,.5,.2,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3])
    const m=this.root=new T.InstancedMesh(g,carta,1);m.name='Lontano • far crowns';m.layers.set(7);m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.renderOrder=6.5;m.count=0
    this.draws=[m];this.room(12000)
    this.u=u;this.sown=new Map();this.beds=null;this.lay=()=>{const f=campo(u.fields?.value);if(!f)return false;this.beds=[new Semina(land,no,seats,f),far&&new Semina(far,no,seats,f)];return true}
    this.lay() // (now, while the picture is still in main memory: semina.js campo)
  }
  room(n){
    const m=this.root;m.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(16*n),16);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
    for(const a of [m.instanceMatrix,m.instanceColor])a.setUsage(T.DynamicDrawUsage)
  }
  // list: the tiles that may show, nearest first. A tile is worked out when it is first wanted; on a drive two or three come into reach in a second, at the rim
  // where trees have no size yet, so a few milliseconds a time are enough.
  spread(list,x,y,z,fx,fz,c,s){
    const S=this.sown,cut=!S.size||hypot(x-(this.from?.[0]??1e9),z-(this.from?.[1]??1e9))>120,snow=(this.u.snowCover?.value??0)>.5,m=this.root
    this.from=[x,z];this.late=[];this.near=false;this.turns=0;let n=0,room=cut?1e9:1.5;const R=this.first?this.riparo:null;if(R)R.open=null
    for(const t of list){
      const [px,pz,r,size,,ring,own]=t,key=px*4+ring*.25+pz*1e6;let q=own??S.get(key)
      if(!q){
        if(room<0){this.late.push(t);if(r<(ring>3?LAST-225:ring>1?FAR-175:NEAR-65))this.near=true;continue}
        const t0=performance.now();q=this.tile(t);room-=performance.now()-t0
      }
      if(!q.n)continue
      // (all of it behind the wood at the road: asked where its nearest edge lies)
      if(R&&r>size*1.5){const k=1-size*.71/r;if(R.hides(x+(px-x)*k,q.lo-2,z+(pz-z)*k,q.hi-q.lo+4,size*1.42))continue}
      if((n+q.n)*16>m.instanceMatrix.array.length){const a=m.instanceMatrix.array,b=m.instanceColor.array;this.room(ceil((n+q.n)*1.4));m.instanceMatrix.array.set(a.subarray(0,n*16));m.instanceColor.array.set(b.subarray(0,n*3))}
      const M=m.instanceMatrix.array,C=m.instanceColor.array,dx=px-x,dz=pz-z,pad=size*.75,f=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx),deep=r+pad>1900&&!snow&&!own
      if(!R&&!deep&&side*c-f*s<-pad&&f>pad){M.set(q.M,n*16);C.set(q.C,n*3);n+=q.n;continue}
      for(let i=0;i<q.n;i++){
        const o=i*16,ax=q.M[o+12]-x,az=q.M[o+14]-z,af=ax*fx+az*fz
        if(Math.abs(ax*fz-az*fx)*c-af*s>16||af<-16)continue
        if(R){
          const tall=(q.M[o+4]-.84)*q.M[o+5]*q.M[o+10];if(R.hides(q.M[o+12],q.M[o+13]-1,q.M[o+14],tall+3,q.M[o]*q.M[o+10]))continue
          const d=hypot(ax,az),kind=(q.M[o+7]&127)>>3 // (it hides others where it stands in full, and not where the planted wood of the road passes on to it)
          if(q.M[o+15]>5e5&&(ring<2?d<NEAR-260:ring<3?d>NEAR-100&&d<FAR-700:d>FAR-160&&d<LAST-900)&&(kind>5||!snow&&q.M[o+7]<256))R.stands(kind>5)
        }
        let left=1,sink=0
        if(deep){
          // Past 1.9 km the ground itself wears the wood; of the cards only those stay that stand before the sky or a farther hill (lontano.js main, ciglio)
          const d=hypot(ax,az),k=min(1,max(0,(d-1900-640*q.X[2*i])/140)),gone=ring>3?1:k*k*(3-2*k)
          if(gone>0){
            const bed=ring>3?this.beds[1]:this.beds[0],top=(q.M[o+13]+q.M[o+8]+10-y)/d,vx=ax/d,vz=az/d
            if((bed.high(q.M[o+12]+vx*45,q.M[o+14]+vz*45)+13-y)/(d+45)>top||(bed.high(q.M[o+12]+vx*110,q.M[o+14]+vz*110)+13-y)/(d+110)>top){left=1-gone;if(left<.05)continue}
            sink=1.6+gone*(q.X[2*i+1]-1.6)
          }
        }
        for(let e=0;e<16;e++)M[n*16+e]=q.M[o+e]
        if(left<1)M[n*16+10]*=left;if(sink>M[n*16+6])M[n*16+6]=sink
        C[n*3]=q.C[3*i];C[n*3+1]=q.C[3*i+1];C[n*3+2]=q.C[3*i+2];n++
      }
    }
    if(S.size>1500)for(const [k,q] of S)if(hypot(q.x-x,q.z-z)>q.reach+800)S.delete(k)
    m.count=n;for(const [a,k] of [[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,n*k);a.needsUpdate=n>0}
    this.again=this.late.length>0 // (update() has them worked out)
  }
  // One tile, once: its trees, its place, its lowest foot and highest tip.
  tile([px,pz,,,,ring]){
    const q=(ring>3?this.beds[1]:this.beds[0]).sow(px,pz,ring);q.x=px;q.z=pz;q.reach=ring>3?LAST:ring>1?FAR:NEAR;q.lo=1e9;q.hi=-1e9
    for(let i=0;i<q.n;i++){const o=i*16,a=q.M[o+13];if(a<q.lo)q.lo=a;const b=a+(q.M[o+4]-.84)*q.M[o+5]*q.M[o+10];if(b>q.hi)q.hi=b}
    this.sown.set(px*4+ring*.25+pz*1e6,q);return q
  }
}

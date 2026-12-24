// Real routes: past the chunks beside the road the ground is the survey
// itself, one mesh of its 20 m grid to some 4.4 km from the road under the
// shader of the near ground (pendio.js), so a summit across the valley, or
// the next leg of the road above, is made of the same rock and woods as the
// one we stand on. Chunks that are loaded hide it (vertex shader). Then a
// coarse grid of 200 m cells to 10 km (tools/real-far.mjs).
import * as T from 'three'
import {real,landCover,conifer,mix,smooth,noise,farHeight} from './route.js'
import {TAKE,raster,toRoad,distante} from './vicinanza.js'
import {pendioFrag,lontanoVertex,SINK} from './pendio.js'
import {lite,snello} from './leggero.js'
import {lontanoLieve} from './lieve.js'
import {relay} from './staffetta.js'
import {farSunGLSL,farGroundGLSL,montiUniforms} from './monti.js'
import {fallHueGLSL} from './bosco.js'
import {common} from './light.js'
import {alpineFar} from './alpine.js'
import {highland,forestUniforms} from './crinale.js'
import {sink} from './balze.js'
import {schiarisci,Fascio,sottile,BLOCK} from './fascio.js'
import {Elenco} from './elenco.js'
import {intera} from './primo.js'
import {Orizzonte} from './orizzonte.js'
import {sgombera} from './sgombero.js'
import {base64} from './base64.js'
import {frei,nur} from './frei.js'

export {bareGLSL} from './pendio.js'

const decode=s=>new Int16Array(base64(s).buffer)
// Standing water: the survey is hydro-flattened, a lake is one height to the
// centimetre. Patches of equal samples with their rim; least counts the inner ones.
function lakes(y,w,h,least,mapped=null){
  const flat=new Uint8Array(w*h),water=new Uint8Array(w*h)
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i,v=y[k];let n=0
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++)if(y[k+q*w+p]===v)n++
    if(n===9)flat[k]=1
  }
  const seen=new Uint8Array(w*h)
  for(let s=0;s<w*h;s++){
    if(!flat[s]||seen[s])continue
    const group=[s];seen[s]=1;let wet=0,known=0
    for(let g=0;g<group.length;g++){
      const k=group[g],c=mapped?.(k)??-1
      if(c>=0){known++;if(c===4)wet++}
      for(const q of [k-1,k+1,k-w,k+w])if(flat[q]&&!seen[q]&&y[q]===y[k]){seen[q]=1;group.push(q)}
    }
    // where the land cover is mapped it has the last word
    if(known>group.length/2?wet<known*.4:group.length<least)continue
    for(const k of group)for(let q=-1;q<2;q++)for(let p=-1;p<2;p++)if(y[k+q*w+p]===y[k])water[k+q*w+p]=1
  }
  return {flat,water}
}
// Its shore runs between the grid points: the mask, softened twice, is water
// above one half (as it was, the shore went in steps of one cell).
function shore(water,w,h){
  let a=Float32Array.from(water),b=new Float32Array(w*h)
  for(let n=0;n<2;n++){
    for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
      const k=j*w+i;if(!a[k]&&!a[k-1]&&!a[k+1]&&!a[k-w]&&!a[k+w]){b[k]=0;continue}
      b[k]=(4*a[k]+2*(a[k-1]+a[k+1]+a[k-w]+a[k+w])+a[k-w-1]+a[k-w+1]+a[k+w-1]+a[k+w+1])/16
    }
    ;[a,b]=[b,a]
  }
  frei(b);return a
}
// The coarse grid and the frame where the fine one hands over to it: the
// outermost lines of its lattice inside the survey (the lattices share their
// lines), so the two meet edge to edge.
const coarse=real?.skyline&&real.far?(()=>{
  const g=real.skyline.outer,f=real.far,v=decode(g.data),y=new Float32Array(v.length),s=g.step
  for(let k=0;k<v.length;k++)y[k]=v[k]===-32768?0:v[k]/10
  const up=(p,o)=>Math.ceil((p-o)/s)*s+o,down=(p,o)=>Math.floor((p-o)/s)*s+o
  return {...g,v,y,...lakes(v,g.w,g.h,2),rim:[up(f.x0,g.x0),up(f.z0,g.z0),down(f.x0+(f.w-1)*f.step,g.x0),down(f.z0+(f.h-1)*f.step,g.z0)]}
})():null
// Height of a grid mesh at a point (the two triangles of a cell).
const onGrid=({x0,z0,step,w,h,y},x,z)=>{
  const u=Math.min(w-1.001,Math.max(0,(x-x0)/step)),v=Math.min(h-1.001,Math.max(0,(z-z0)/step)),i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,k=j*w+i
  const a=y[k],b=y[k+1],c=y[k+w],d=y[k+w+1]
  return s+t<1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t)
}
// Slope of a grid at a vertex, over its neighbours.
const slopeAt=({step,w,h,y},i,j)=>{
  const k=j*w+i,l=i?k-1:k,r=i<w-1?k+1:k,o=j?k-w:k,q=j<h-1?k+w:k
  return [(y[r]-y[l])/((r-l)*step),(y[q]-y[o])/((q-o)/w*step)]
}
// The far ground as heights on its grid, for whatever stands on it (the far
// crowns, lontano.js): y in game metres, water and open where nothing grows
// that the land cover map does not know (it ends 1.5 km from the road): lakes
// and the flat wet ground beside them.
export const farLand=real?.far?(()=>{
  const {x0,z0,step,w,h}=real.far,n=w*h,y=new Float32Array(n),c=real.cover
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)y[j*w+i]=farHeight(x0+i*step,z0+j*step)
  const out=k=>{const x=x0+k%w*step,z=z0+(k/w|0)*step;return x<c.x0||z<c.z0||x>=c.x0+c.w*c.step||z>=c.z0+c.h*c.step}
  const {flat,water}=lakes(y,w,h,6,k=>out(k)?-1:landCover(x0+k%w*step,z0+(k/w|0)*step)&15),open=new Uint8Array(n)
  // Bog and wet meadow: level to a metre or two over 120 m, in patches.
  for(let j=3;j<h-3;j++)for(let i=3;i<w-3;i++){
    const k=j*w+i;if(water[k]||y[k]<.3||!out(k))continue
    let d=0;for(const q of [-3,3,-3*w,3*w])d=Math.max(d,Math.abs(y[k+q]-y[k]))
    const x=x0+i*step,z=z0+j*step,wet=1-smooth(.8,2.5,d)
    if(wet>0)open[k]=Math.round(255*wet*smooth(-.05,.2,noise(x*.0031+7,z*.0031)+.4*noise(x*.011,z*.011+3)))
  }
  // the last 300 m bend onto the coarse grid
  if(coarse)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=x0+i*step,z=z0+j*step,e=Math.min(x-coarse.rim[0],z-coarse.rim[1],coarse.rim[2]-x,coarse.rim[3]-z)
    if(e<300)y[j*w+i]=mix(onGrid(coarse,x,z),y[j*w+i],smooth(0,300,e))
  }
  // behind the rock faces of the mountains the ground steps back (balze.js)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)y[j*w+i]-=sink(x0+i*step,z0+j*step)
  return {x0,z0,step,w,h,y,flat,water,open}
})():null
// What the land hides, one view for all who ask (orizzonte.js). Its camera is set by the renderer. Null on the invented road.
let view=null
export const orizzonte=()=>view??=farLand?new Orizzonte(farLand):null
// Height of the drawn far ground at a point, lakes at their level.
export const farAt=(x,z)=>onGrid(coarse&&(x<coarse.rim[0]||z<coarse.rim[1]||x>coarse.rim[2]||z>coarse.rim[3])?coarse:farLand,x,z)
// The light game: both grids as one mesh of few triangles in one draw (fascio.js). Slope and lakes come out of a small picture with one point for
// each point of the grids, so the shading stays that of the full mesh wherever the triangles are large, and a corner hands on nothing but its place.
const lieVertex=/*glsl*/`
uniform vec2 terrainReach;
uniform float odometer;
varying vec3 P;
attribute float survey,via;
void main(){
  vec3 p=position;
  float along=survey-odometer,reach=abs(along)/(along<0.?terrainReach.y:terrainReach.x),l=abs(via);
  p.y-=(1.-smoothstep(.72,.87,reach))*(${SINK.map(([m,a,b])=>`${m}.*(1.-smoothstep(${a}.,${b}.,l))`).join('+')})+.5*(1.-smoothstep(.95,1.05,reach))*(1.-smoothstep(150.,170.,l));
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}`
const lieHead=/varying vec3 P,N;\s*varying vec4 vFar;/,lieMain='void main(){',lieFragment=/*glsl*/`
varying vec3 P;
uniform sampler2D farLie;
uniform vec4 farFine,farWide,farSize; // corner, points a metre, first point in the picture; points of the fine grid, one over the size of the picture
// (slope in x and z, lake, and how deep the point lies in a hollow: 8 steps a metre, 128 is level)
vec4 lie(){
  vec2 q=(P.xz-farFine.xy)*farFine.z;
  if(q!=clamp(q,vec2(0.),farSize.xy))q=(P.xz-farWide.xy)*farWide.z+vec2(farWide.w,0.);
  return textureLod(farLie,(q+.5)*farSize.zw,0.);
}`
// A triangle without what lies inside a rectangle: cut along its four sides, so that two surfaces meet and do not overlap.
function outside(t,[xa,za,xb,zb]){
  const clip=(p,k,at,s)=>{const o=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=s*(a[k]-at),v=s*(b[k]-at);if(u>=0)o.push(a);if(u*v<0){const f=u/(u-v);o.push(a.map((e,q)=>e+(b[q]-e)*f))}}return o}
  const mid=clip(clip(t,0,xa,1),0,xb,-1)
  return [clip(t,0,xa,-1),clip(t,0,xb,1),clip(mid,2,za,-1),clip(mid,2,zb,1)].filter(p=>p.length>2)
}
function* farLean(u,whole){
  if(!lieHead.test(lontanoLieve)||!lontanoLieve.includes(lieMain))return null
  const {x0,z0,step,w,h,y,flat,water}=farLand,g=coarse,B=BLOCK,R=raster(),sea=real.water!=null,{rim}=g,lake=shore(water,w,h),wideLake=shore(g.water,g.w,g.h)
  // Whole blocks, a little past the frame where the wide grid takes over: there the fine one lies on it.
  const W0=Math.round((rim[2]-rim[0])/step),H0=Math.round((rim[3]-rim[1])/step),nx=Math.ceil(W0/B),nz=Math.ceil(H0/B),W=nx*B+1,H=nz*B+1
  const oi=Math.round((rim[0]-x0)/step)-(nx*B-W0>>1),oj=Math.round((rim[1]-z0)/step)-(nz*B-H0>>1),X0=x0+oi*step,Z0=z0+oj*step,X1=X0+(W-1)*step,Z1=Z0+(H-1)*step
  if(X0<g.x0||Z0<g.z0||X1>g.x0+(g.w-1)*g.step||Z1>g.z0+(g.h-1)*g.step)return null
  yield
  const low=Float32Array.from(g.y,(v,k)=>v-(g.water[k]?g.flat[k]?4:.6:0)),bed={...g,y:low},wide=g.w*g.h,sl=new Float32Array(2*wide)
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++)sl.set(slopeAt(g,i,j),2*(j*g.w+i))
  const blend=(A,n,q,x,z)=>{const a=Math.min(g.w-1.001,Math.max(0,(x-g.x0)/g.step)),b=Math.min(g.h-1.001,Math.max(0,(z-g.z0)/g.step)),i=Math.floor(a),j=Math.floor(b),s=a-i,t=b-j,k=j*g.w+i,v=o=>A[n*o+q];return (v(k)*(1-s)+v(k+1)*s)*(1-t)+(v(k+g.w)*(1-s)+v(k+g.w+1)*s)*t}
  // the picture: slope and lakes, the wide grid to the right of the fine one
  const cavo=(A,w,h,i,j,o,e)=>i<o||j<o||i>=w-o||j>=h-o?128:Math.round(Math.min(255,Math.max(0,128+8*e*((A[(j-o)*w+i]+A[(j+o)*w+i]+A[j*w+i-o]+A[j*w+i+o])/4-A[j*w+i])))),piega=Math.max(1,Math.round(40/step))
  const PW=W+1+g.w,PH=Math.max(H,g.h),pic=new Uint8Array(4*PW*PH),dot=(k,gx,gz,l,o)=>{const e=127/Math.hypot(gx,1,gz);pic[k]=Math.round(128-gx*e);pic[k+1]=Math.round(128-gz*e);pic[k+2]=Math.round(255*l);pic[k+3]=o}
  const n=W*H,z=new Float32Array(n),near=new Float32Array(n),pins=new Uint8Array(n),by=new Map(),t={}
  for(let j=0;j<H;j++){if(!(j&3))yield;for(let i=0;i<W;i++){
    const k=j*W+i,x=X0+i*step,q=Z0+j*step,a=i+oi,b=j+oj,own=x>=rim[0]&&q>=rim[1]&&x<=rim[2]&&q<=rim[3],o=b*w+a
    near[k]=Math.max(20,distante(x,q)-12)
    if(own){
      z[k]=y[o]-(water[o]?flat[o]?4:.6:0);dot(4*(j*PW+i),...slopeAt(farLand,a,b),lake[o],cavo(y,w,h,a,b,piega,1))
      if(R.away[o]<TAKE+30){pins[k]=1;toRoad(x,q,t);by.set(k,[t.d,t.l])}
      if(sea&&y[o]<-1){let on=0;for(let e=-1;e<2;e++)for(let c=-1;c<2;c++)if(a+c>=0&&b+e>=0&&a+c<w&&b+e<h&&y[o+e*w+c]>=-1)on=1;if(!on)z[k]=NaN}
    }else{z[k]=onGrid(bed,x,q);dot(4*(j*PW+i),blend(sl,2,0,x,q),blend(sl,2,1,x,q),blend(wideLake,1,0,x,q),128)}
  }}
  for(let k=0;k<wide;k++)dot(4*((k/g.w|0)*PW+W+1+k%g.w),sl[2*k],sl[2*k+1],wideLake[k],cavo(g.y,g.w,g.h,k%g.w,k/g.w|0,1,.25))
  const pos=new Elenco(Float32Array),road=new Elenco(Float32Array),idx=new Elenco(Uint32Array),pieces=[],own=new Int32Array(2*n).fill(-1),blocks=yield* schiarisci({w:W,h:H,z,cell:step,pin:k=>pins[k]===1,near,flip:true})
  const vert=(x,h,q,d=-1e5,l=1e3)=>{pos.push(x,h,q);road.push(d,l);return pos.length/3-1}
  const ball=(from,levels)=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let k=from;k<idx.length;k++)for(let e=0;e<3;e++){const v=pos.a[3*idx.a[k]+e];if(v<lo[e])lo[e]=v;if(v>hi[e])hi[e]=v}
    return {x:.5*(lo[0]+hi[0]),y:.5*(lo[1]+hi[1])-25,z:.5*(lo[2]+hi[2]),r:.5*Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])+40,levels}}
  // (the finest level of every piece first, one after another: whoever draws the mesh by itself, filo.js, gets the whole land once)
  const put=list=>{const start=idx.length;for(const id of list){let v=own[id];if(v<0){const k=id%n,i=k%W,j=k/W|0,s=by.get(k)??[],deep=id>=n?Math.max(2,Math.min(12,near[k]*.004)):0;v=own[id]=vert(X0+i*step,z[k]-deep,Z0+j*step,...s)}idx.push(v)}return {start,count:idx.length-start}}
  const spots=(h,w_,H_,x_,z_,s,i0,j0,n_,c)=>{const o=[];for(let j=j0;j<Math.min(H_-1,j0+n_);j+=c)for(let i=i0;i<Math.min(w_-1,i0+n_);i+=c){let t=-1e9;for(let q=j;q<=Math.min(H_-1,j+c);q++)for(let p=i;p<=Math.min(w_-1,i+c);p++)if(h[q*w_+p]>t)t=h[q*w_+p];if(t>-1e8)o.push([x_+(i+c/2)*s,z_+(j+c/2)*s,c*s*.71,t+3])}return o}
  for(const b of blocks){yield;const from=idx.length;b.fine=put(b.levels[0].idx);b.ball={...ball(from),spots:spots(z,W,H,X0,Z0,step,b.i,b.j,B,8)}}
  // the wide grid, 3.2 km to a piece
  const at=new Int32Array(wide).fill(-1),node=k=>at[k]<0?at[k]=vert(g.x0+k%g.w*g.step,low[k],g.z0+(k/g.w|0)*g.step):at[k],frame=[X0+12,Z0+12,X1-12,Z1-12]
  for(let j0=1;j0<g.h;j0+=16)for(let i0=1;i0<g.w;i0+=16){
    yield
    const start=idx.length
    for(let j=j0;j<Math.min(g.h,j0+16);j++)for(let i=i0;i<Math.min(g.w,i0+16);i++){
      const a=(j-1)*g.w+i-1,b=a+1,c=a+g.w,d=c+1,xa=g.x0+(i-1)*g.step,za=g.z0+(j-1)*g.step,xb=xa+g.step,zb=za+g.step
      if(g.v[a]===-32768||g.v[b]===-32768||g.v[c]===-32768||g.v[d]===-32768)continue
      if(xa>=frame[0]&&xb<=frame[2]&&za>=frame[1]&&zb<=frame[3])continue
      if(xb<=frame[0]||xa>=frame[2]||zb<=frame[1]||za>=frame[3]){for(const k of [a,c,b,b,c,d])idx.push(node(k));continue}
      for(const tri of [[a,c,b],[b,c,d]])for(const p of outside(tri.map(k=>[g.x0+k%g.w*g.step,low[k],g.z0+(k/g.w|0)*g.step]),frame)){const v=p.map(q=>vert(...q));for(let k=2;k<v.length;k++)idx.push(v[0],v[k-1],v[k])}
    }
    if(idx.length>start)pieces.push({...ball(start,[{e:0,start,count:idx.length-start}]),spots:spots(low,g.w,g.h,g.x0,g.z0,g.step,i0-1,j0-1,16,4)})
  }
  const finest=idx.length
  for(const b of blocks){yield;pieces.push({...b.ball,levels:b.levels.map(({e,idx:l},k)=>({e,...k?put(l):b.fine}))})}
  yield
  const geo=new T.BufferGeometry();geo.userData.sola=true;geo.setAttribute('position',new T.BufferAttribute(pos.fine(),3))
  const pair=new T.InterleavedBuffer(road.fine(),2);geo.setAttribute('survey',new T.InterleavedBufferAttribute(pair,1,0));geo.setAttribute('via',new T.InterleavedBufferAttribute(pair,1,1))
  yield;geo.setIndex(new T.BufferAttribute(idx.fine(),1));geo.setDrawRange(0,finest);frei(low,sl,z,near,pins,own,at,lake,wideLake);nur(pic);yield
  const tex=new T.DataTexture(pic,PW,PH,T.RGBAFormat,T.UnsignedByteType);tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.name='Skyline • slope and lakes';tex.needsUpdate=true;sgombera(tex)
  Object.assign(u,{farLie:{value:tex},farFine:{value:new T.Vector4(X0,Z0,1/step,0)},farWide:{value:new T.Vector4(g.x0,g.z0,1/g.step,W+1)},farSize:{value:new T.Vector4(W-1,H-1,1/PW,1/PH)}})
  const mat=new T.ShaderMaterial({name:'Skyline • survey ground',vertexShader:lieVertex,fragmentShader:common+lontanoLieve.replace(lieHead,()=>lieFragment).replace(lieMain,()=>lieMain+'\n  vec4 lie_=lie(),vFar=vec4(lie_.z,(lie_.w-.502)*32.,0.,0.);vec3 N=vec3(lie_.x*2.00787-1.00393,0.,lie_.y*2.00787-1.00393);N.y=sqrt(max(.0025,1.-dot(N,N)));'),uniforms:u,defines:sea?{LONTANO:1,BASIN:1}:{LONTANO:1}})
  const m=new Fascio(geo,mat,pieces),root=new T.Group();m.name='Skyline • 20 m';m.layers.set(7);m.renderOrder=8;m.userData.part=true;m.userData.whole=whole;m.land=orizzonte()
  root.name='Skyline • survey';root.add(snello(m));root.userData.note=`${pieces.length} pieces, ${pos.length/3} corners, ${(finest/3e3).toFixed(0)} k triangles at the finest`
  return root
}
function farMesh(u){
  const {x0,z0,step,w,h,y,flat,water,open}=farLand,n=w*h,R=raster(),lake=shore(water,w,h)
  const pos=new Float32Array(3*n),nor=new Float32Array(3*n),via=new Float32Array(3*n),survey=new Float32Array(n).fill(-1e5),piega=new Float32Array(n),t={},o=Math.max(1,Math.round(40/step))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,[gx,gz]=slopeAt(farLand,i,j),e=Math.hypot(gx,1,gz)
    pos[3*k]=x0+i*step;pos[3*k+2]=z0+j*step
    // under a lake that has its own sheet of water (acqua.js) lies its bed
    // (its rim a little, or the two would lie in one plane there)
    pos[3*k+1]=y[k]-(water[k]?flat[k]?4:.6:0)
    nor[3*k]=-gx/e;nor[3*k+1]=1/e;nor[3*k+2]=-gz/e
    via[3*k]=1e3;via[3*k+1]=lake[k];via[3*k+2]=open[k]/255
    // how deep it lies in a hollow of 40 m: what the wood of the far slopes goes by (versante.js)
    if(i>=o&&j>=o&&i<w-o&&j<h-o)piega[k]=(y[k-o]+y[k+o]+y[k-o*w]+y[k+o*w])/4-y[k]
    if(R.away[k]<TAKE+30){
      toRoad(pos[3*k],pos[3*k+2],t);survey[k]=t.d;via[3*k]=t.l
    }
  }
  frei(lake)
  // In tiles of 640 m (light game 1280 m) that the camera can leave out. In one piece all 856,000 triangles of ny23a went through the vertex program every frame.
  const sea=real.water!=null,rim=coarse?.rim,tiles=new Map(),side=lite?6:5
  for(let j=1;j<h;j++)for(let i=1;i<w;i++){
    const a=(j-1)*w+i-1,b=a+1,c=a+w,d=c+1,x=x0+(i-.5)*step,z=z0+(j-.5)*step
    if(rim&&(x<rim[0]||z<rim[1]||x>rim[2]||z>rim[3]))continue
    if(sea&&y[a]<-1&&y[b]<-1&&y[c]<-1&&y[d]<-1)continue
    const at=((j-1)>>side)*1024+((i-1)>>side);let idx=tiles.get(at);if(!idx)tiles.set(at,idx=[])
    idx.push(a,c,b,b,c,d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(nor,3))
  geo.setAttribute('via',new T.BufferAttribute(via,3))
  geo.setAttribute('survey',new T.BufferAttribute(survey,1))
  geo.setAttribute('piega',new T.BufferAttribute(piega,1))
  const mat=new T.ShaderMaterial({name:'Skyline • survey ground',vertexShader:lontanoVertex,fragmentShader:common+(lite?lontanoLieve:pendioFrag),uniforms:u,defines:sea?{LONTANO:1,BASIN:1}:{LONTANO:1}})
  if(relay&&!lite)mat.userData.corta=common+lontanoLieve
  const root=new T.Group(),box=new T.Box3(),p=new T.Vector3();root.name='Skyline • survey'
  // Near tiles first: a hill then hides those behind it before their dear shading runs (every 120 m, good for the next frame).
  const eye={x:1e9,z:0},sort=(r,s,c)=>{
    const e=c.matrixWorld.elements;if(c.isOrthographicCamera||Math.abs(e[12]-eye.x)+Math.abs(e[14]-eye.z)<120)return
    eye.x=e[12];eye.z=e[14]
    for(const m of root.children){const q=m.geometry.boundingSphere.center;m.renderOrder=8+Math.min(.9,Math.hypot(q.x-eye.x,q.z-eye.z)/2e4)}
  }
  for(const idx of tiles.values()){
    const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k])
    g.setIndex(new T.BufferAttribute(new Uint32Array(idx),1))
    box.makeEmpty();for(const k of idx)box.expandByPoint(p.fromArray(pos,3*k))
    g.boundingSphere=box.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=60;g.boundingBox=box.clone()
    const m=new T.Mesh(g,mat);m.name='Skyline • 20 m';m.layers.set(7);m.onBeforeRender=sort
    // after the trees and chunks that hide most of it
    m.renderOrder=8;m.matrixAutoUpdate=false;root.add(m)
  }
  // in one piece for the export (export-real.js), never drawn
  for(const m of root.children)m.userData.part=true
  root.children[0].userData.whole=()=>{const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(new T.BufferAttribute(Uint32Array.from([...tiles.values()].flat()),1));const m=new T.Mesh(g,mat);m.name='Skyline • 20 m';return m}
  return root
}
const vertex=/*glsl*/`
attribute float lake;
varying vec3 P,N;
varying float H,L;
void main(){
  vec3 p=position;H=p.y;L=lake;
  // the earth's curvature: about 8 m of drop at 10 km
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;N=normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`
const fragment=common+alpineFar+/*glsl*/`
uniform sampler2D schist;
varying vec3 P,N;
varying float H,L;
`+highland+farSunGLSL+farGroundGLSL+/*glsl*/`
void main(){
  // open water (the Hudson, Lake George) is the basin plane at y=0, drawn
  // by the sky pass behind everything: never cover it (as surface.js does)
  #ifdef BASIN
  if(H<.3)discard;
  #endif
  vec3 n=normalize(N);
  misura(P);
  vec3 v=P-cameraPosition;
  float dist=length(v);
  if(L>.3&&L+.36*(texture2D(fields,P.xz*.0007).r-.5)>.5){
    // a lake holds the sky low over its far shore
    vec3 d=v/dist;
    float f=.02+.98*pow(1.-sat(-d.y),5.);
    gl_FragColor=vec4(aerial(mix(vec3(.012,.02,.022)*(bounce+keyLight*.12),fogTint(vec3(d.x,-d.y,d.z)),f),P),.97);
    return;
  }
  float remote=smoothstep(2000.,4500.,dist);
  vec3 ground=remote<1.?highlandColour(P,n):vec3(0.);
  if(remote>0.)ground=mix(ground,farGround(P,n,min(ridgeSun(P),farLight(P))),remote);
  vec4 tl=terrainLight(P);
  ground*=mix(1.,.55+.45*tl.y,tl.w);
  // the same aerial perspective as the near terrain (surface.js), so the
  // seam where the near hills end does not show; alpha .97 marks the far
  // grid for optics.js, which adds no screen-space veil on top of it
  gl_FragColor=vec4(aerial(ground,P),.97);
}
`
function coarseMesh(mat){
  const g=coarse,{v,y,rim,flat,water}=g,pos=new Float32Array(g.w*g.h*3),nor=new Float32Array(g.w*g.h*3),idx=[]
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++){
    const k=j*g.w+i,[gx,gz]=slopeAt(g,i,j),e=Math.hypot(gx,1,gz)
    // (a sheet of water at the true level may lie on top)
    pos[3*k]=g.x0+i*g.step;pos[3*k+1]=y[k]-(water[k]?flat[k]?4:.6:0);pos[3*k+2]=g.z0+j*g.step
    nor[3*k]=-gx/e;nor[3*k+1]=1/e;nor[3*k+2]=-gz/e
  }
  for(let j=1;j<g.h;j++)for(let i=1;i<g.w;i++){
    const a=(j-1)*g.w+i-1,b=a+1,c=a+g.w,d=c+1,x=g.x0+(i-.5)*g.step,z=g.z0+(j-.5)*g.step
    if(x>rim[0]&&x<rim[2]&&z>rim[1]&&z<rim[3])continue
    if(v[a]===-32768||v[b]===-32768||v[c]===-32768||v[d]===-32768)continue
    idx.push(a,c,b,b,c,d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('lake',new T.BufferAttribute(shore(water,g.w,g.h),1))
  geo.setIndex(g.w*g.h>65535?new T.Uint32BufferAttribute(idx,1):new T.Uint16BufferAttribute(idx,1))
  geo.setAttribute('normal',new T.BufferAttribute(nor,3))
  const m=new T.Mesh(geo,mat);m.name='Skyline • 200 m';m.layers.set(7);m.frustumCulled=false
  return m
}
// Crest forest. A wooded ridge against the sky (or against the next range)
// is serrated by the tips of single trees; the grids alone draw a smooth,
// faceted line. Convex crest vertices of both grids are joined into crest
// segments and a strip of baked crown cards (tools/impostors.mjs) follows
// each: fir and spruce spires by the measured conifer share, autumn hardwood
// crowns otherwise, shorter with elevation, none above the treeline or off
// the mapped forest. A few hundred thousand camera-facing quads.
const crestVertex=/*glsl*/`
attribute vec4 site;
attribute vec2 kind,lie;
varying vec2 vUv;
varying vec3 P;
varying vec2 vKind;
varying vec3 vLie;
void main(){
  vec3 b=site.xyz;
  vec2 r=b.xz-cameraPosition.xz;
  float dist=length(r);
  // the instanced crowns (lontano.js) own the first four kilometres
  float grow=smoothstep(3300.,3900.,dist)*(1.-smoothstep(6100.,6500.,dist));
  if(grow<.01){gl_Position=vec4(3.,3.,3.,1.);return;}
  b.y-=dot(r,r)*7.85e-8;
  vec2 toward=-r/max(dist,1.);
  vec2 right=vec2(toward.y,-toward.x);
  float h=site.w*grow,w=h*(kind.x>3.5?.5:kind.x>2.5?.52:kind.x>1.5?.75:.92);
  vec3 p=b+vec3(right.x,0.,right.y)*(position.x*w)+vec3(0.,position.y*h*1.05-.06*h,0.);
  vUv=vec2(position.x+.5,position.y);vKind=kind;vLie=vec3(lie,b.y);P=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`
const crestFragment=common+alpineFar+/*glsl*/`
uniform sampler2D schist;
`+highland+farSunGLSL+farGroundGLSL+/*glsl*/`
uniform sampler2D crestAtlas;
varying vec2 vUv;
varying vec3 P;
varying vec2 vKind;
varying vec3 vLie;
void main(){
  float tile=vKind.x*4.+floor(fract(vKind.y*7.31)*4.);
  vec2 grid=vec2(mod(tile,4.),4.-floor(tile*.25));
  vec4 t=texture2D(crestAtlas,(grid+vUv*.987+.0065)*vec2(.25,.2),-.4);
  float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  if(t.a<.45+.2*aHash)discard;
  // It wears the lit colour of the wood around it (the ground shader's own):
  // with a light of its own a crest shone pale out of a slope in shadow. The
  // card adds the outline, the relief of the crown and a hue.
  vec3 foot=vec3(P.x,vLie.z,P.z),g=normalize(vec3(-vLie.x,1.,-vLie.y));
  misura(foot);
  float remote=smoothstep(2000.,4500.,length(foot-cameraPosition));
  vec4 tl=terrainLight(foot);
  vec3 lit=remote<1.?highlandColour(foot,g)*mix(1.,.55+.45*tl.y,tl.w):vec3(0.);
  if(remote>0.)lit=mix(lit,farGround(foot,g,min(ridgeSun(foot),farLight(foot))),remote);
  float y=dot(t.rgb,vec3(.3,.59,.11)),h=fract(vKind.y*13.7);
  vec3 hue=vec3(.72,.92,.86);
  if(vKind.x>2.5)y*=11.;
  else{y*=5.;hue=autumnHue(h<.45?.28+.3*h:h<.75?.5+.3*(h-.45):.7+.8*(h-.75));hue=mix(vec3(1.),hue/max(.02,dot(hue,vec3(.3,.59,.11))),.4*(1.-snowCover))*(.85+.4*fract(vKind.y*41.3));}
  lit*=hue*(.5+.5*y)*(.72+.4*vUv.y);
  gl_FragColor=vec4(aerial(lit,P),.97);
}
`
function crestCards(s,hole){
  const out=[]
  let seed=7919
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const tl=real.treeline,dat=real.datum??0
  for(const [g,thr,spacing,jit,skip] of [[s.inner,2.2,4.2,9,null],[s.outer,7,6.5,24,hole]]){
    // (the samples only say where a crest may run: heights off the drawn ground)
    const v=decode(g.data),W=g.w,H=g.h,at=farAt
    const Y=(i,j)=>v[j*W+i]===-32768?NaN:farAt(g.x0+i*g.step,g.z0+j*g.step)
    const crest=new Uint8Array(W*H)
    for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
      const y=Y(i,j),n=Y(i-1,j)+Y(i+1,j)+Y(i,j-1)+Y(i,j+1)
      if(y>.3&&y-n/4>thr)crest[j*W+i]=1
    }
    for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
      if(!crest[j*W+i])continue
      for(const [di,dj] of [[1,0],[0,1],[1,1],[1,-1]]){
        if(!crest[(j+dj)*W+i+di])continue
        const x0=g.x0+i*g.step,z0=g.z0+j*g.step,x1=x0+di*g.step,z1=z0+dj*g.step
        const len=Math.hypot(x1-x0,z1-z0),nx=-(z1-z0)/len,nz=(x1-x0)/len
        for(let k=0,m=Math.ceil(len/spacing);k<m;k++){
          const t=(k+rnd())/m,o=(rnd()+rnd()-1)*jit
          const x=x0+(x1-x0)*t+nx*o,z=z0+(z1-z0)*t+nz*o
          if(skip&&x>skip.x0&&x<skip.x1&&z>skip.z0&&z<skip.z1)continue
          const y=at(x,z)
          if(!(y>.3))continue
          const c=landCover(x,z),cls=c&15,E=y+dat
          if(tl&&E>tl+50)continue
          const wood=cls===0||cls===5||cls===7&&tl&&E<tl+10||tl&&E>900&&E<tl-20
          if(!wood||(c>>4)<5&&!(tl&&E>900))continue
          let cf=conifer(x,z);if(cf<0)cf=E>950?.85:.3
          const r=rnd(),q=rnd()
          const kind=q<cf?(rnd()<.6?4:3):Math.floor(rnd()*3)
          const h=(E<820?15+7*r:mix(15,6,smooth(820,1300,E))+3*r)*(tl?1-.5*smooth(tl-150,tl+40,E):1)
          out.push(x,y-.4,z,h,kind,rnd(),(at(x+20,z)-at(x-20,z))/40,(at(x,z+20)-at(x,z-20))/40)
        }
      }
    }
  }
  return out
}
let crestTex=null
function crestMesh(u){
  const s=real.skyline,i=s.inner
  // the inner grid owns its whole extent; outer crest cards only outside it
  const cards=crestCards(s,{x0:i.x0,z0:i.z0,x1:i.x0+(i.w-1)*i.step,z1:i.z0+(i.h-1)*i.step})
  const n=cards.length/8
  if(!n)return null
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const site=new Float32Array(4*n),kind=new Float32Array(2*n),lie=new Float32Array(2*n)
  for(let k=0;k<n;k++){for(let q=0;q<4;q++)site[4*k+q]=cards[8*k+q];for(let q=0;q<2;q++){kind[2*k+q]=cards[8*k+4+q];lie[2*k+q]=cards[8*k+6+q]}}
  geo.setAttribute('site',new T.InstancedBufferAttribute(site,4))
  geo.setAttribute('kind',new T.InstancedBufferAttribute(kind,2))
  geo.setAttribute('lie',new T.InstancedBufferAttribute(lie,2))
  geo.instanceCount=n
  if(!crestTex&&typeof document!=='undefined'){
    crestTex=new T.TextureLoader().load('./surface/impostors.png',undefined,undefined,()=>{})
    crestTex.colorSpace=T.NoColorSpace;crestTex.wrapS=crestTex.wrapT=T.ClampToEdgeWrapping
    crestTex.minFilter=T.LinearMipmapLinearFilter;crestTex.magFilter=T.LinearFilter;crestTex.anisotropy=4
    crestTex.name='Crest forest • impostors'
  }
  u.crestAtlas??={value:crestTex}
  const mat=new T.ShaderMaterial({vertexShader:crestVertex,fragmentShader:crestFragment,uniforms:u,side:T.DoubleSide})
  const m=new T.Mesh(geo,mat);m.name=`Skyline • crest forest (${n})`;m.layers.set(7);m.frustumCulled=false
  return m
}
export const loadRealFar=u=>intera(erigiLontano(u))
export function* erigiLontano(u){ // (in pieces: primo.js)
  const s=real?.skyline
  if(!s||typeof atob==='undefined')return null
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:forestUniforms(u),defines:real.water!=null?{BASIN:1}:{}})
  montiUniforms(u)
  const root=new T.Group();root.name='Real skyline'
  const lean=lite&&sottile&&coarse&&(yield* farLean(u,()=>farMesh(u).children[0].userData.whole()))
  if(lean)root.add(lean);else root.add(farMesh(u),coarseMesh(mat))
  // (the light game: a tree there is one point of its picture)
  const crest=lite?null:crestMesh(u)
  if(crest)root.add(crest)
  return root
}

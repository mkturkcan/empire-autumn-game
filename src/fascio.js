// Fascio • ground on a square grid as few triangles, and many pieces of it as one draw.
// The rock faces and the far land were drawn with every point of their survey: 1.5 of the 3.4 million triangles of a picture, most of them
// smaller than three pixels, in 190 draws. What such a triangle adds is less than half a pixel: the shading comes out of pictures anyway.
//   const blocks=sfoltisci({w,h,z,cell,...})      a grid of heights → blocks of 64 x 64 cells, each at several levels (right triangles cut in halves until
//                                                 no point of the grid lies farther off than the level allows; neighbours of one level fit without a gap)
//   const mesh=new Fascio(geometry,material,pieces)   all of them in one index buffer, one call per view (WEBGL_multi_draw): it leaves out what the camera
//                                                 does not see and takes for each piece the coarsest level that is still true to a part of a pixel
// Where two levels meet, a skirt hangs down behind the edge. A change of level moves nothing by more than that part of a pixel, so nothing pops.
import * as T from 'three'
import {intera} from './primo.js'
import {apparecchio} from './leggero.js'
import {frei} from './frei.js'

const {abs,min,max,ceil,hypot}=Math
export const BLOCK=64
// ?maglia=0: everything as it was, to compare.
export const sottile=typeof document!=='undefined'&&!/[?&]maglia=0/.test(globalThis.location?.search??'')
// How far a surface may lie off its place, as a share of the distance: about .6 of a pixel in a picture of 1440 lines. (A phone draws half as many lines.)
export const SCARTO=4e-4*(apparecchio.scarto??1)

// Which way the diagonal of a square of s cells runs: through the middle of the square it was cut from.
const corner=(B,i,j,s,d)=>s===B/2?[i-s,(i-s)/B+(j-s)/B&1?j+s:j-s]:[((i+s)/d&1)?i+s:i-s,((j+s)/d&1)?j+s:j-s]
// The error of every point: how far the middle of an edge lies off the line between its ends (own), or whatever hangs on that edge in finer cuts.
function* errori(w,h,B,own){
  const E=new Float32Array(w*h),at=(x,y)=>x<0||y<0||x>=w||y>=h?0:E[y*w+x]
  for(let s=1;s<B;s*=2){
    const d=2*s,q=s/2
    for(let j=0,o=0;j<h;j+=s,o^=1){
      if(!(j&31))yield
      for(let i=o?0:s;i<w;i+=d){
        let e=o?own(i,j,i,j-s,i,j+s,s):own(i,j,i-s,j,i+s,j,s)
        if(s>1)e=max(e,at(i-q,j-q),at(i+q,j-q),at(i-q,j+q),at(i+q,j+q))
        E[j*w+i]=e
      }
    }
    for(let j=s;j<h;j+=d){
      if(!(j-s&31))yield
      for(let i=s;i<w;i+=d){
        const [cx,cy]=corner(B,i,j,s,d)
        E[j*w+i]=max(own(i,j,cx,cy,2*i-cx,2*j-cy,s),at(i-s,j),at(i+s,j),at(i,j-s),at(i,j+s))
      }
    }
  }
  return E
}
// One block, cut until no point is farther off than e. put gets the corners of each triangle.
function taglia(w,h,B,X,x0,y0,e,put){
  const x1=x0+B,y1=y0+B
  const split=(ax,ay,bx,by,cx,cy)=>{
    const mx=ax+bx>>1,my=ay+by>>1
    if(abs(ax-cx)+abs(ay-cy)>1&&(ax+bx&1)===0&&(ay+by&1)===0){
      // (a middle past the end of the grid has no error of its own: go on as long as a corner lies inside)
      const k=mx<w&&my<h?X[my*w+mx]:ax<w&&ay<h||bx<w&&by<h||cx<w&&cy<h?1e9:0
      if(k>e){split(cx,cy,ax,ay,mx,my);split(bx,by,cx,cy,mx,my);return}
    }
    put(ax,ay,bx,by,cx,cy)
  }
  if(x0/B+y0/B&1){split(x1,y0,x0,y1,x0,y0);split(x0,y1,x1,y0,x1,y1)}
  else{split(x1,y1,x0,y0,x1,y0);split(x0,y0,x1,y1,x0,y1)}
}
// A sheet of w x h points as a whole, one list of triangles for each limit. off(k,a,b): how far point k lies off the line from a to b, in whatever
// unit the limits have; 1e9 where the point has to stay (an edge that something else is sewn to).
export function dirada(w,h,off,limits,B=16){
  const out=(x,y)=>x<0||y<0||x>=w||y>=h,E=intera(errori(w,h,B,(i,j,ai,aj,bi,bj)=>out(ai,aj)||out(bi,bj)?1e9:off(j*w+i,aj*w+ai,bj*w+bi)))
  const lists=limits.map(e=>{
    const l=[];for(let y=0;y<h-1;y+=B)for(let x=0;x<w-1;x+=B)taglia(w,h,B,E,x,y,e,(ax,ay,bx,by,cx,cy)=>{if(!out(ax,ay)&&!out(bx,by)&&!out(cx,cy))l.push(ay*w+ax,by*w+bx,cy*w+cx)})
    return l})
  frei(E);return lists
}

// From how many metres on each of the coarser levels is good.
const FROM=[260,420,680,1100,1800,2900,4700,7600,12500]
// z: heights, NaN where there is no ground. cell: metres between two points. near[k]: metres from there to the road, the nearest a camera comes; the
// finest level is true from everywhere on it. pin(k): this point stays in all levels for less than pinned metres. rim: what a cell at the end of the
// ground counts, in cells. flip: the triangles look the other way.
// Returns [{i,j,levels:[{e,idx}]}]: e metres off at most, idx points of the grid; w*h more: the same point, lowered.
export const sfoltisci=o=>intera(schiarisci(o))
// (in pieces: primo.js)
export function* schiarisci({w,h,z,cell,near,pin=null,pinned=1800,rim=.6,flip=false,B=BLOCK,scarto=SCARTO}){
  const n=w*h,lone=k=>z[k]!==z[k],out=(x,y)=>x<0||y<0||x>=w||y>=h||lone(y*w+x)
  const errors=(weight,pin)=>errori(w,h,B,(i,j,ai,aj,bi,bj,s)=>{
    const k=j*w+i,a=out(ai,aj),b=out(bi,bj),m=lone(k)
    if(pin?.(k))return 1e9
    if(a||b||m)return a&&b&&m?0:rim*s*cell*weight(k)
    return abs(z[k]-.5*(z[aj*w+ai]+z[bj*w+bi]))*weight(k)
  })
  const free=yield* errors(()=>1,null),E=pin?(yield* errors(()=>1,pin)):free,Q=yield* errors(k=>1/max(near[k],1),pin),blocks=[]
  const cut=(X,x0,y0,e)=>{
    const l=[],x1=x0+B,y1=y0+B
    const wall=(ax,ay,bx,by)=>{ // the edge of the block: a skirt outward
      if(!(ax===bx&&(ax===x0||ax===x1)||ay===by&&(ay===y0||ay===y1)))return
      const p=ay*w+ax,q=by*w+bx;flip?l.push(p,q,p+n,q,q+n,p+n):l.push(p,p+n,q,q,p+n,q+n)
    }
    taglia(w,h,B,X,x0,y0,e,(ax,ay,bx,by,cx,cy)=>{
      if(out(ax,ay)||out(bx,by)||out(cx,cy))return
      const a=ay*w+ax,b=by*w+bx,c=cy*w+cx
      flip?l.push(a,c,b):l.push(a,b,c)
      wall(ax,ay,bx,by);wall(bx,by,cx,cy);wall(cx,cy,ax,ay)
    })
    return l
  }
  for(let y=0;y<h-1;y+=B)for(let x=0;x<w-1;x+=B){
    let close=1e9;for(let j=y;j<=min(h-1,y+B);j++)for(let i=x;i<=min(w-1,x+B);i++)if(!lone(j*w+i))close=min(close,near[j*w+i])
    if(close>1e8)continue
    yield
    const levels=[];let was=1e9
    const put=(e,idx)=>{if(idx.length&&idx.length<apparecchio.thin*was){levels.push({e,idx});was=idx.length}}
    put(0,cut(Q,x,y,scarto))
    for(const d of FROM)if(d>1.2*close)put(scarto*d,cut(d<pinned?E:free,x,y,scarto*d))
    if(levels.length)blocks.push({i:x,j:y,levels})
  }
  frei(free,E,Q);return blocks
}

// pieces: [{x,y,z,r,levels:[{e,start,count}],spots}], a sphere round each, finest level first, start and count in indices. With land (orizzonte.js)
// a piece also stays out while the land hides all its spots: [x,z,r,top], areas of r metres and the height they reach.
const box=new T.Frustum(),vp=new T.Matrix4()
export class Fascio extends T.Mesh{
  constructor(geometry,material,pieces){
    super(geometry,material)
    const n=pieces.length,m=pieces.reduce((s,p)=>max(s,p.levels.length),1)
    // what three.js asks of a mesh that is drawn in many pieces (WebGLRenderer, renderMultiDraw)
    this.isBatchedMesh=true;this.colorTexture=null;this._matricesTexture=this._indirectTexture=this._colorsTexture=null
    this._multiDrawInstances=null;this._multiDrawStarts=new Int32Array(n);this._multiDrawCounts=new Int32Array(n);this._multiDrawCount=0
    this.frustumCulled=false;this.matrixAutoUpdate=false
    this.pieces=pieces;this.m=m
    this.ball=new Float32Array(4*n);this.lod=new Float64Array(3*m*n).fill(1e30)
    this.size=geometry.index.array.BYTES_PER_ELEMENT
    this.order=Uint16Array.from(pieces,(p,i)=>i);this.eye={x:1e9,y:0,z:0};this.away=new Float32Array(n);this.land=null;this.veil=new Uint8Array(n);this.seen=-1
    pieces.forEach((p,i)=>{this.ball.set([p.x,p.y,p.z,p.r],4*i);p.levels.forEach((l,k)=>this.lod.set([l.e,l.start*this.size,l.count],3*(m*i+k)))})
    const all=new T.Sphere().makeEmpty(),one=new T.Sphere();for(const p of pieces)all.union(one.set(one.center.set(p.x,p.y,p.z),p.r));geometry.boundingSphere=all
  }
  // Once for every view, right before the draw.
  onBeforeRender(r,scene,camera){
    const c=camera.matrixWorld.elements,x=c[12],y=c[13],z=c[14],{ball,lod,m,order,away,eye,_multiDrawStarts:S,_multiDrawCounts:C}=this,N=order.length
    const P=box.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),T.WebGLCoordinateSystem,camera.reversedDepth).planes
    // Near ones first: a hill then hides what lies behind it before that is shaded. (Good for the next 60 m. fixed: the order of the pieces is meant so, monti.js.)
    if(!this.fixed&&abs(x-eye.x)+abs(y-eye.y)+abs(z-eye.z)>60){
      eye.x=x;eye.y=y;eye.z=z
      for(let i=0;i<N;i++)away[i]=hypot(ball[4*i]-x,ball[4*i+1]-y,ball[4*i+2]-z)-ball[4*i+3]
      order.sort((a,b)=>away[a]-away[b])
    }
    const land=this.land,veil=land?.holds(camera)?this.veil:null
    if(veil&&this.seen!==land.count){this.seen=land.count;for(let i=0;i<N;i++){const q=this.pieces[i].spots;let k=0;if(q)while(k<q.length&&land.hidden(q[k][0],q[k][1],q[k][2],q[k][3]))k++;veil[i]=q&&k===q.length?1:0}}
    // A narrower lens shows more: 51 degrees and 1440 lines are what SCARTO was made for.
    const lens=2.1/max(.5,camera.projectionMatrix.elements[5])*(this.loose??1)
    let n=0
    for(let q=0;q<N;q++){
      const i=order[q];if(veil?.[i])continue
      const o=4*i,a=ball[o],b=ball[o+1],d=ball[o+2],r=ball[o+3]
      let k=0;for(;k<6;k++){const p=P[k],v=p.normal;if(v.x*a+v.y*b+v.z*d+p.constant<-r)break}
      if(k<6)continue
      const far=max(0,hypot(a-x,b-y,d-z)-r)*SCARTO*lens
      let l=3*m*i;for(let k=1;k<m&&lod[l+3]<=far;k++)l+=3
      S[n]=lod[l+1];C[n++]=lod[l+2]
    }
    this._multiDrawCount=n
  }
}

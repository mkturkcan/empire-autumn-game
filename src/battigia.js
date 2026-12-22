// Battigia • the foreshore of Lake George (and any road whose main water is
// one level sheet). The line where the drawn hill meets the water is cut out
// of the streamed ground meshes, triangle by triangle, so it is exact. From
// it come
//   the stones: riprap in front of lawns and docks, cobbles and boulders on
//     the wild stretches, half of them standing in the water;
//   a map of the distance from the shore, 1 m cells, for the shoal of pale
//     sand and the little waves that run up it (acqua.js).
import * as T from 'three'
import {otherRoad,landCover,PAVE} from './route.js'
import {farLand} from './real-far.js'
import {TAKE,toRoad} from './vicinanza.js'

const hash=(a,b=0,c=0)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-Math.floor(v)}
const SPAN=1024,REACH=20
const vertex=/*glsl*/`
attribute vec4 seg;
uniform vec4 rect;
varying vec2 p;flat varying vec4 S;
void main(){
  vec2 d=seg.zw-seg.xy;float l=max(length(d),.001);d/=l;
  p=seg.xy+d*mix(-20.,l+20.,position.x)+vec2(-d.y,d.x)*position.y*20.;
  S=seg;
  vec2 q=(p-rect.xy)*rect.z*2.;
  gl_Position=vec4(q.x,-q.y,0.,1.);
}
`
const fragment=/*glsl*/`
varying vec2 p;flat varying vec4 S;
void main(){
  vec2 d=S.zw-S.xy;float t=clamp(dot(p-S.xy,d)/max(dot(d,d),1.e-6),0.,1.);
  gl_FragColor=vec4(length(p-S.xy-d*t),0.,0.,1.);
}
`
export class Battigia{
  constructor(level=0){
    this.level=level;this.by=new Map();this.stones=[];this.far=[];this.cells=new Map()
    this.target=new T.WebGLRenderTarget(SPAN,SPAN,{type:T.HalfFloatType,format:T.RedFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false})
    this.target.texture.name='Battigia • distance from the shore'
    this.rect={value:new T.Vector4(0,0,1/SPAN,0)}
    const g=this.quad=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3])
    // One buffer for good: the shore of the thirty streamed chunks at most.
    this.seg=new T.InstancedBufferAttribute(new Float32Array(4*9000),4).setUsage(T.DynamicDrawUsage);g.setAttribute('seg',this.seg)
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({name:'Battigia • distance',vertexShader:vertex,fragmentShader:fragment,uniforms:{rect:this.rect},side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.MinEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor}))
    this.mesh.frustumCulled=false
    this.scene=new T.Scene();this.scene.add(this.mesh);this.cam=new T.Camera()
  }
  // Segments ax, az, bx, bz of the waterline in one ground mesh, land on the
  // left, and the slope of the bank there.
  cut(mesh){
    const g=mesh.geometry,p=g.attributes.position.array,ix=g.index.array,e=mesh.matrixWorld.elements,L=this.level-e[13],n=Math.min(ix.length,g.drawRange.count===Infinity?ix.length:g.drawRange.count),out=[]
    for(let i=0;i<n;i+=3){
      const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2],ya=p[a+1]-L,yb=p[b+1]-L,yc=p[c+1]-L,s=(ya>0)+(yb>0)+(yc>0)
      if(s===0||s===3)continue
      // u: the corner alone on its side of the water
      const lone=s===1?(ya>0?a:yb>0?b:c):(ya<=0?a:yb<=0?b:c),v=lone===a?b:lone===b?c:a,w=lone===a?c:lone===b?a:b
      const y=p[lone+1]-L,t=y/(y-(p[v+1]-L)),r=y/(y-(p[w+1]-L))
      let ax=p[lone]+(p[v]-p[lone])*t+e[12],az=p[lone+2]+(p[v+2]-p[lone+2])*t+e[14],bx=p[lone]+(p[w]-p[lone])*r+e[12],bz=p[lone+2]+(p[w+2]-p[lone+2])*r+e[14]
      const l=Math.hypot(bx-ax,bz-az);if(l<.02)continue
      // gradient of the triangle: which way is land, and how steep
      const x1=p[b]-p[a],z1=p[b+2]-p[a+2],x2=p[c]-p[a],z2=p[c+2]-p[a+2],D=x1*z2-x2*z1;if(Math.abs(D)<1e-6)continue
      const gx=((yb-ya)*z2-(yc-ya)*z1)/D,gz=((yc-ya)*x1-(yb-ya)*x2)/D
      out.push([ax,az,bx,bz,gx,gz,Math.hypot(gx,gz)])
    }
    return out
  }
  // More than TAKE metres from the road lies the 20 m ground of real-far.js:
  // its waterline round the eye, cell by cell, each worked out only once.
  wide(X,Z){
    if(!farLand)return []
    const {x0,z0,step,w,h,y,water,flat}=farLand,R=280,out=[],t={},H=k=>y[k]-(water[k]?flat[k]?4:.6:0)-this.level
    const i0=Math.max(1,Math.floor((X-R-x0)/step)),i1=Math.min(w-1,Math.ceil((X+R-x0)/step)),j0=Math.max(1,Math.floor((Z-R-z0)/step)),j1=Math.min(h-1,Math.ceil((Z+R-z0)/step))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const a=(j-1)*w+i-1,done=this.cells.get(a);if(done!==undefined){if(done)out.push(done);continue}
      const v=[H(a),H(a+1),H(a+w),H(a+w+1)],s=(v[0]>0)+(v[1]>0)+(v[2]>0)+(v[3]>0),lines=[];this.cells.set(a,null);if(!s||s===4)continue
      toRoad(x0+(i-.5)*step,z0+(j-.5)*step,t);if(t.r<TAKE+6)continue
      for(const T_ of [[0,2,1],[1,2,3]]){
        const s=T_.filter(e=>v[e]>0).length;if(!s||s===3)continue
        const lone=T_.find(e=>(v[e]>0)===(s===1)),two=T_.filter(e=>e!==lone),x=e=>x0+(i-1+(e&1))*step,z=e=>z0+(j-1+(e>>1))*step,cut=e=>{const f=v[lone]/(v[lone]-v[e]);return [x(lone)+(x(e)-x(lone))*f,z(lone)+(z(e)-z(lone))*f]}
        const [ax,az]=cut(two[0]),[bx,bz]=cut(two[1]);if(Math.hypot(bx-ax,bz-az)<.1)continue
        // gradient of the triangle: one leg along x, one along z
        const gx=(T_[0]===0?v[1]-v[0]:v[3]-v[2])/step,gz=(T_[0]===0?v[2]-v[0]:v[3]-v[1])/step
        lines.push([ax,az,bx,bz,gx,gz,Math.hypot(gx,gz)])
      }
      if(lines.length){const e={lines,stones:this.sow(lines,1.7)};this.cells.set(a,e);out.push(e)}
    }
    return out
  }
  sow(lines,band=1){
    const out=[]
    for(const [ax,az,bx,bz,gx,gz,m] of lines){
      if(m<.02)continue
      const l=Math.hypot(bx-ax,bz-az),nx=gx/m,nz=gz/m,k=Math.round(ax*7),j=Math.round(az*7),slope=Math.min(m,1.1)
      const cv=landCover(ax+nx*5,az+nz*5)&15,kept=cv===1||cv===6
      const patch=.5+.5*Math.sin(ax*.043+az*.031)*Math.cos(az*.052-ax*.017),n=l*(kept?3.8:1.4+3.6*patch)
      for(let q=0;q<n;q++){
        if(q>n-1&&hash(k,j,q+3)>n-q)break
        const t=hash(k,j,q*7+11),f=hash(k,j,q*5+17),h=hash(k,j,q*3+29)
        // Riprap: hand-sized to knee-high, in a band a metre and a half wide.
        const r=kept?.16+.24*f+.2*f*f*f:.1+.22*f+(.3+.5*patch)*f*f*f*f,o=(h-.45)*(kept?1.6:2.3)*band
        const x=ax+(bx-ax)*t+nx*o,z=az+(bz-az)*t+nz*o
        if(otherRoad(x,z,-1e9,0,60).dist<PAVE+1.5+r)continue
        out.push(x,this.level+(o>0?o*slope:Math.max(o*slope,-.1-r*.32)),z,r,.5+.5*hash(k,j,q+41),nx,nz,0)
      }
    }
    return new Float32Array(out)
  }
  // Follows the streamed chunks; true when the shore round the eye changed.
  update(game,rect){
    const live=new Set();let fresh=false
    for(const g of game.chunks.values())for(const o of g.children)if(o.name==='hill'){
      live.add(o);if(this.by.has(o))continue
      const lines=this.cut(o);this.by.set(o,{lines,stones:this.sow(lines)});fresh=true
    }
    for(const o of this.by.keys())if(!live.has(o)){this.by.delete(o);fresh=true}
    const moved=rect.x!==this.rect.value.x||rect.y!==this.rect.value.y
    if(!fresh&&!moved)return false
    this.rect.value.copy(rect)
    if(moved)this.far=this.wide(rect.x,rect.y)
    let n=0;const a=this.seg.array
    for(const {lines} of [...this.by.values(),...this.far])for(const l of lines)if(n<a.length&&Math.abs(l[0]-rect.x)<SPAN/2+30&&Math.abs(l[1]-rect.y)<SPAN/2+30){a[n]=l[0];a[n+1]=l[1];a[n+2]=l[2];a[n+3]=l[3];n+=4}
    this.quad.instanceCount=n/4;this.seg.clearUpdateRanges();this.seg.addUpdateRange(0,n);this.seg.needsUpdate=true
    const r=game.r,back=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear,gl=r.getContext()
    r.setRenderTarget(this.target);gl.clearBufferfv(gl.COLOR,0,[60,0,0,1]);r.autoClear=false
    if(n)r.render(this.scene,this.cam)
    r.autoClear=auto;r.setRenderTarget(back);r.setClearColor(color,alpha)
    this.stones=[...this.by.values(),...this.far].map(s=>s.stones)
    return true
  }
}

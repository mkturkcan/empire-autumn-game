// Cespugli • what roots in the earth over the ends of the ledges beside a fall:
// young birches that lean out to the light, and low blueberry bushes, red by
// October. Real stems, twigs and single leaves, one mesh per fall, planted
// from the solved rock of salto.js. They move with the wind of pioggia.js.
import * as T from 'three'
import {ventoGLSL} from './vento.js'
import {Elenco,posto,corto} from './elenco.js'

const {abs,min,max,floor,hypot,sqrt,sin,cos}=Math
const hash=(a,b=0,c=0)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-floor(v)}
const clamp=(v,a,b)=>v<a?a:v>b?b:v

// Sixty-one attitudes a leaf can hang in: its normal and the two ways across it.
const HANG=new Float32Array(61*9)
for(let k=0;k<61;k++){
  const a=6.2832*hash(k,1),e=.35+.9*hash(k,2),g=6.2832*hash(k,3),x=cos(a)*sin(e),y=cos(e),z=sin(a)*sin(e),m=hypot(x,y),ux=y/m,uy=-x/m,wx=-z*uy,wy=z*ux,wz=x*uy-y*ux,c=cos(g),s=sin(g)
  HANG.set([x,y,z,ux*c+wx*s,uy*c+wy*s,wz*s,wx*c-ux*s,wy*c-uy*s,wz*c],9*k)
}
const RIM=[-.5,0,.05,.36,.55,0,.05,-.36]

// S: a fall as salto() returns it. far(x,z): metres from the nearest road. From
// there the plants are seen: the farther, the fewer and larger the leaves.
const BUSH=[[[.36,.05,.025],[.42,.1,.03],[.3,.035,.03]],[[.44,.26,.05],[.37,.2,.04],[.3,.19,.05]],[[.055,.085,.028],[.075,.1,.03],[.05,.065,.024]]]
export function cespugli(S,far=()=>20){
  const {at,X,Z,DX,DZ,TT,E,front,ends,K,NT,wide,half,seed,ground}=S,ix=new Elenco(Uint32Array)
  const place=(s,t)=>[at(X,s)-at(DZ,s)*t,at(Z,s)+at(DX,s)*t]
  let cap=8192,nv=0,p=new Float32Array(3*cap),n=new Int8Array(4*cap),c=new Uint16Array(4*cap)
  const put=(x,y,z,nx,ny,nz,r,g,b,sway)=>{
    if(nv===cap){cap*=2;const q=[p,n,c].map(a=>posto(a,2*a.length));[p,n,c]=q}
    const i=3*nv,j=4*nv;p[i]=x;p[i+1]=y;p[i+2]=z;n[j]=127*nx;n[j+1]=127*ny;n[j+2]=127*nz
    c[j]=59577*min(1.1,r);c[j+1]=59577*min(1.1,g);c[j+2]=59577*min(1.1,b);c[j+3]=59577*min(1.1,sway);return nv++
  }
  // A stem through the points of a line, thinning from r0 to r1.
  const stem=(L,r0,r1,rgb,sway,M=4)=>{
    let last=-1
    for(let i=0;i<L.length;i++){
      const q=L[i],a=L[max(0,i-1)],b=L[min(L.length-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l
      const m=hypot(dx,dz),ux=m<.05?1:-dz/m,uz=m<.05?0:dx/m,wx=dy*uz,wy=dz*ux-dx*uz,wz=-dy*ux,f=i/(L.length-1),r=r0+(r1-r0)*f,from=nv
      for(let k=0;k<M;k++){const A=6.2832*k/M,C=cos(A),Q=sin(A),x=ux*C+wx*Q,y=wy*Q,z=uz*C+wz*Q,t=rgb(f,k);put(q[0]+x*r,q[1]+y*r,q[2]+z*r,x,y,z,t[0],t[1],t[2],sway*f*f)}
      if(last>=0)for(let k=0;k<M;k++){const k1=(k+1)%M;ix.push(last+k,last+k1,from+k,from+k,last+k1,from+k1)}
      last=from
    }
  }
  const leaf=(x,y,z,size,r,g,b,sway,h)=>{
    const o=9*floor(61*hash(h,1)),v=nv
    for(let k=0;k<8;k+=2){const a=RIM[k]*size,b_=RIM[k+1]*size;put(x+HANG[o+3]*a+HANG[o+6]*b_,y+HANG[o+4]*a+HANG[o+7]*b_,z+HANG[o+5]*a+HANG[o+8]*b_,HANG[o],HANG[o+1],HANG[o+2],r,g,b,sway)}
    ix.push(v,v+1,v+2,v,v+2,v+3)
  }
  const plant=(x,y,z,dx,dz,kind,h,size=1)=>{
    const fine=clamp(20/far(x,z),.28,1),big=fine**-.45,birch=kind===0,H=(birch?1.9+2.3*hash(h,4):.55+.75*hash(h,4))*size,many=birch?1+floor(2.4*hash(h,5)):5+floor(4*hash(h,5)),a0=6.2832*hash(h,6)
    const hue=birch?[[.5,.33,.045],[.55,.4,.07],[.42,.25,.04]]:
      // blueberry in its red, witch hazel, and laurel that stays green
      BUSH[hash(h,14)<.45?0:hash(h,14)<.72?1:2]
    for(let m=0;m<many;m++){
      const q=h*7.7+m*3.1,a=a0+m*2.4,lean=birch?.1+.16*hash(q,7):.3+.5*hash(q,7),L=[],tall=H*(.75+.25*hash(q,8)),N=birch?8:4
      // Out over the fall, where the light is.
      for(let i=0;i<=N;i++){const f=i/N,o=tall*(lean*f+(birch?.24:.1)*f*f);L.push([x+cos(a)*o*.55+dx*o*.8+.03*sin(q+i*1.9),y-.12+tall*f*(1-.1*f),z+sin(a)*o*.55+dz*o*.8+.03*cos(q*1.3+i*2.3)])}
      stem(L,birch?.011*H+.004:.006,.003,birch?(f,k)=>hash(q,floor(f*9),k)<.2?[.06,.05,.045]:[.5,.48,.44]:()=>[.09,.05,.035],birch?1:.4)
      const twigs=birch?9+floor(6*hash(q,9)):4
      for(let i=0;i<twigs;i++){
        const f=birch?.26+.72*(i+hash(q,i))/twigs:.4+.6*(i+.5)/twigs,g=f*N,j=min(N-1,floor(g)),b=[0,1,2].map(e=>L[j][e]+(L[j+1][e]-L[j][e])*(g-j)),A=2.4*i+6.28*hash(q,3),len=birch?H*(.34-.22*f)*(.7+.6*hash(q,i,2)):H*.24,tip=[b[0]+cos(A)*len,b[1]+len*(birch?.45:.3),b[2]+sin(A)*len],mid=[0,1,2].map(e=>(b[e]+tip[e])/2+(e===1?len*.07:0)),sway=(birch?1:.4)*(f*f+.12)
        stem(fine>.6?[b,mid,tip]:[b,tip],birch?.0045:.003,.0015,()=>birch?[.12,.07,.05]:[.1,.05,.035],sway,fine>.6?4:3)
        const count=Math.round((birch?27:17)*fine),tone=hue[floor(2.999*hash(q,i,11))];let R=floor(1e9*hash(q,i,5))
        const rnd=()=>(R=Math.imul(R,1664525)+1013904223>>>0)/4294967296
        for(let e=0;e<count;e++){
          const k=.18+.86*rnd(),r=len*(birch?.3:.4)*sqrt(rnd()),th=6.2832*rnd(),lit=.75+.5*rnd()
          leaf(b[0]+(tip[0]-b[0])*k+cos(th)*r,b[1]+(tip[1]-b[1])*k+(rnd()-.6)*len*.34,b[2]+(tip[2]-b[2])*k+sin(th)*r,(birch?.068+.045*rnd():.044+.03*rnd())*big,tone[0]*lit,tone[1]*lit,tone[2]*lit,sway+.03,R%9973)
        }
      }
    }
  }
  // Down both sides, one plant every metre or two of height, where the last
  // blocks go under.
  let count=0
  for(const i of [0,1])for(let k=2,y=E[1];k<K-1;k++){
    if(E[k]>y)continue
    const h=hash(k,seed+i,91);y=E[k]-(.7+1.5*h)
    const s_=i?1:-1,t=s_*min(wide-.2,abs(ends[k]?.[i]??half)-.5+1.7*hash(k,seed+i,92)),j=clamp(Math.round((t/wide+1)*.5*(NT-1)),0,NT-1),s=max(0,front[k][j]-.25-.5*hash(k,seed+i,93)),[x,z]=place(s,t),g=ground(x,z)
    if(g<-900||far(x,z)<8)continue
    // It stands on the tread or in the earth, whichever is higher.
    const top=S.settle(k,j,x,z,E[k]);if(top-g>1.1)continue
    const w=at(DX,s),v=at(DZ,s),kind=hash(k,seed+i,94)<.42?0:1
    plant(x,max(g,top-.04),z,.55*w+.45*s_*v,.55*v-.45*s_*w,kind,k*1.7+i*57+seed);count++
    // Bushes come in company.
    if(kind)for(let e=0;e<2;e++){const a=t+s_*(.2+.9*hash(k,e,95)),b=max(0,s-.6+1.4*hash(k,e,96)),[X1,Z1]=place(b,a),G1=ground(X1,Z1);if(G1>-900&&far(X1,Z1)>=8)plant(X1,G1,Z1,.5*w,.5*v,1,k*2.9+e*13+i*71)}
  }
  // And one before the corner of every block that still ends square in the air:
  // no straight side is left to see.
  for(const i of [0,1])for(let k=1,px=1e9,pz=0,py=0;k<K-1;k++){
    const s_=i?1:-1,e=abs(ends[k]?.[i]??0),col=t=>clamp(Math.round((t/wide+1)*.5*(NT-1)),0,NT-1);if(!e)continue
    let j=col(s_*e);while(abs(TT(j))>half*.9&&S.sunk[k][j]>.4)j-=s_
    const t=TT(j),s=front[k][j],[a,b]=place(s,t),top=S.settle(k,j,a,b,E[k]),u=t+s_*(.1+.35*hash(k,seed+i,102)),v=s+.1+.4*hash(k,seed+i,103),[x,z]=place(v,u),g=ground(x,z)
    if(g<-900||far(x,z)<8)continue
    let y=g;for(let m=k+1;m<K;m++)if(front[m][col(u)]>v){y=max(g,S.settle(m,col(u),x,z,E[m]));break}
    if(top-y<.45||hypot(x-px,z-pz,(y-py)*.8)<.75)continue
    plant(x,y-.03,z,.5*at(DX,s)-.35*s_*at(DZ,s),.5*at(DZ,s)+.35*s_*at(DX,s),1,k*3.3+i*19+seed,clamp((top-y)*1.15,.8,1.7));count++;px=x;pz=z;py=y
  }
  const o=new T.BufferGeometry()
  // (normals in bytes, colour and sway in 16 bits of 0..1.1)
  o.setAttribute('position',new T.BufferAttribute(posto(p,3*nv),3));o.setAttribute('normal',new T.BufferAttribute(posto(n,4*nv),4,true));o.setAttribute('foglia',new T.BufferAttribute(posto(c,4*nv),4,true))
  o.setIndex(new T.BufferAttribute(corto(ix.fine(),nv),1));if(nv)o.computeBoundingSphere()
  o.userData.plants=count;o.userData.sola=true // (nobody else has these lists: scarico.js)
  return o
}
const vertex=/*glsl*/`
attribute vec4 foglia;
uniform float clock;uniform vec4 windGust;
${ventoGLSL}
varying vec3 P,N,C;
void main(){
  vec4 leaf=foglia*1.1;
  vec3 w=(modelMatrix*vec4(position,1.)).xyz;
  // [vento] bush by bush with the gusts of the wood; behind the falls it is quieter
  w+=.7*ventoShrub(w.xz,sqrt(leaf.w),.4);
  P=w;N=normal;C=leaf.rgb;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
const fragment=/*glsl*/`
varying vec3 P,N,C;
uniform float damp;
void main(){
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  vec3 v=normalize(cameraPosition-P);
  shadeLite=true;
  float sh=surfaceLight(P+n*.05,n),d=dot(n,sun),thin=step(2.,C.r/max(C.b,.001));
  vec3 col=C*mix(1.,.72,damp*thin);
  // Leaves let the light through: yellow against the sun.
  vec3 lit=col*(ambientLight(normalize(n+vec3(0.,.5,0.)),P)*.9+keyLight*sh*(sat(d)*.8+thin*(.16+.5*sat(-d))));
  lit+=keyLight*sh*.03*thin*pow(sat(dot(reflect(-v,n),sun)),12.);
  lit=mix(lit,vec3(.8,.83,.88)*(bounce+keyLight*sh*max(sun.y,0.)),snowCover*.7*smoothstep(.3,.8,n.y));
  gl_FragColor=vec4(aerial(lit,P),1.);
}
`
export const cespugliMaterial=(uniforms,common)=>new T.ShaderMaterial({name:'Cespugli • birches and bushes',uniforms,vertexShader:vertex,fragmentShader:common+fragment,side:T.DoubleSide})

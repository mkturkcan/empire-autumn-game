// Tronco • trees that a flood has carried over a waterfall and that lie there
// across the ledges, stripped of their bark, wet where the water runs over them.
//
// The scanned trunk of legna.js (Poly Haven, CC0); it is laid over the solved
// rock (salto.js): each end asks the bed it rests on.
import * as T from 'three'
import {scanModel} from './scan.js'

const {hypot,min,max,round,PI}=Math
// Where the rock of the fall stands at s metres down the creek, t metres across.
const top=(S,s,t)=>{const j=min(S.NT-1,max(0,round((t/S.wide+1)*.5*(S.NT-1))));for(let k=S.first;k<S.K;k++)if(S.front[k][j]>s)return S.plane(k,j);return S.plane(S.K-1,j)}
// how: [height of the ledge the upper end lies on, metres across, the same for the lower end, radius]
export function posa(S,[ya,ta,yb,tb,R]){
  const end=(y,t,back)=>{
    const j=min(S.NT-1,max(0,round((t/S.wide+1)*.5*(S.NT-1))));let k=S.first
    for(let i=S.first;i<S.K;i++)if(S.front[i][j]-(i?S.front[i-1][j]:0)>.8&&Math.abs(S.plane(i,j)-y)<Math.abs(S.plane(k,j)-y))k=i
    const s=S.front[k][j]-back
    return new T.Vector3(S.at(S.X,s)-S.at(S.DZ,s)*t,S.plane(k,j)+R*.8,S.at(S.Z,s)+S.at(S.DX,s)*t)
  }
  const a=end(ya,ta,.35),b=end(yb,tb,.6),d=b.clone().sub(a),L=d.length();d.divideScalar(L)
  return {a:a.addScaledVector(d,-.9),b:b.addScaledVector(d,.7),d,L:L+1.6,R}
}
const vertex=/*glsl*/`
attribute vec2 bagno;
varying vec3 P,N;varying vec2 q,W;
void main(){P=position;N=normal;q=uv;W=bagno;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);}
`
const fragment=/*glsl*/`
uniform sampler2D woodMap,woodNormal;uniform float damp,rain;
varying vec3 P,N;varying vec2 q,W;
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);if(dot(n,v)<0.)n=-n;
  vec3 a=dFdx(P),b=dFdy(P);vec2 c=dFdx(q),d=dFdy(q);
  vec3 t=a*d.y-b*c.y,u=b*c.x-a*d.x,m=texture2D(woodNormal,q).xyz*2.-1.;
  float k=inversesqrt(max(1.e-12,max(dot(t,t),dot(u,u))));
  vec3 g=normalize(t*k*m.x+u*k*m.y+n*m.z);
  vec4 f=texture2D(fields,P.xz*.71+P.y*.37),f2=texture2D(fields,P.xz*3.1+P.y*2.3);
  vec3 col=texture2D(woodMap,q).rgb;
  // Bleached grey where it is dry, nearly black where the water runs over it.
  col=mix(col,dot(col,vec3(.36,.5,.14))*vec3(1.14,1.08,1.),.55)*2.3;
  float wet=max(smoothstep(.15,.75,W.x+.5*(f.g-.5)),max(rain,.7*damp));
  col*=mix(1.,.42,wet);
  float moss=smoothstep(.5,.8,.62*n.y+.7*(f.a-.35)+.2*(f2.g-.5))*(1.-.5*wet)*(1.-snowCover);
  col=mix(col,mix(vec3(.045,.066,.014),vec3(.12,.145,.03),f2.r),moss*.8);
  float snow=snowCover*smoothstep(.35,.7,g.y+.2*(f.g-.5));
  col=mix(col,vec3(.8,.83,.88),snow);
  float sh=surfaceLight(P,n),nl=sat(dot(g,sun));
  vec3 lit=col*(ambientLight(g,P)*mix(.45,1.,smoothstep(-.8,.4,n.y))+keyLight*nl*sh);
  vec3 R=reflect(-v,g);
  lit+=wet*(1.-snow)*(bounce*(.03+.3*pow(1.-sat(dot(g,v)),4.))*(.25+.75*sat(R.y))+keyLight*sh*pow(sat(dot(R,sun)),90.)*1.2);
  gl_FragColor=vec4(aerial(lit,P),1.);
}
`
// where: the laid trunks of one fall; wetAt(p) 0..1: how much water runs there. done(mesh) once the scan is here.
export function tronchi(where,wetAt,shared,common,done){
  scanModel('dead_tree_trunk').then(({geometry,material})=>{
    const src=geometry.clone();src.computeBoundingBox();let s=src.boundingBox.getSize(new T.Vector3())
    if(s.z>s.x){src.rotateY(PI/2);src.computeBoundingBox();s=src.boundingBox.getSize(new T.Vector3())}
    const c=src.boundingBox.getCenter(new T.Vector3());src.translate(-c.x,-c.y,-c.z)
    const mat=new T.ShaderMaterial({name:'Tronco',uniforms:{...shared,woodMap:{value:material.map},woodNormal:{value:material.normalMap}},vertexShader:vertex,fragmentShader:common+fragment,side:T.DoubleSide})
    for(const {a,b,d,L,R} of where){
      const g=src.clone(),r=R*4/(s.y+s.z),X=d,Z=new T.Vector3().crossVectors(X,new T.Vector3(0,1,0)).normalize(),Y=new T.Vector3().crossVectors(Z,X),m=new T.Matrix4().makeBasis(X.clone().multiplyScalar(L/s.x),Y.multiplyScalar(r),Z.multiplyScalar(r)).setPosition(a.clone().add(b).multiplyScalar(.5))
      {
        // No pole: it tapers, sags between its ends, swings aside, and the top has
        // broken off slantwise.
        const p=g.attributes.position,N=g.attributes.normal,h=s.x/2,k1=.5+.5*Math.sin(L*7.3),sag=.035+.03*k1,swing=(k1>.5?1:-1)*(.03+.035*Math.sin(L*3.1)**2)
        for(let i=0;i<p.count;i++){
          let x=p.getX(i)/h,y=p.getY(i),z=p.getZ(i);const thin=.62-.42*x+.1*Math.sin(x*9+L)*(.5+.5*x)
          if(x>.86)x=.86+(x-.86)*max(.1,.55+.9*y/s.y+.5*z/s.z)
          y*=thin;z*=thin
          const kx=L/s.x/r
          p.setXYZ(i,x*h,y+kx*s.x*(-sag*(1-x*x)+.012*Math.sin(x*5.1+L)),z+kx*s.x*(swing*(x*x-.4)+.014*Math.sin(x*6.7+2*L)))
          N.setX(i,N.getX(i)+kx*(sag*x*4)*N.getY(i)*-.5)
        }
      }
      g.applyMatrix4(m);const p=g.attributes.position,w=new Float32Array(2*p.count),q=new T.Vector3()
      for(let i=0;i<p.count;i++)w[2*i]=wetAt(q.fromBufferAttribute(p,i))
      for(const n of Object.keys(g.attributes))if(!['position','normal','uv'].includes(n))g.deleteAttribute(n)
      g.setAttribute('bagno',new T.BufferAttribute(w,2));g.computeBoundingSphere()
      done(new T.Mesh(g,mat))
    }
  }).catch(e=>console.warn('tronco',String(e)))
}
export {top as rockTop}

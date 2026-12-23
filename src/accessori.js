import * as T from 'three'
import {models,modelOf} from './fleet.js'

// What people bolt to their cars: rack, roof box, skis, bikes, a bar of lamps,
// a tow hitch, mud flaps. Every piece is measured onto the body it goes on, as
// a mesh in the shell's own frame that is drawn with the car's own material, so
// it takes the car's light, dirt and rain and no program is ever linked for it.
// One mesh per body and choice, built once and shared by all cars that wear it.

// Materials of vernice.js.
const GLOSS=2,PLASTIC=3,METAL=4,CHROME=5,RUBBER=6,WHITE=11,BLUE=12,RED=16,STEEL=17,DARK=19
const {PI,cos,sin,abs,sign,min,max,hypot,pow}=Math
const mix=(a,b,t)=>a+(b-a)*t

class Pezzo{
  constructor(){this.p=[];this.n=[];this.f=[];this.i=[]}
  v(p,n,m,o=255){const l=hypot(...n)||1;this.p.push(...p);this.n.push(n[0]/l,n[1]/l,n[2]/l);this.f.push(m,o);return this.f.length/2-1}
  // Superellipsoid: e 1 an egg, .2 a box with small radii. bend: moves points afterwards.
  uovo(c,h,m,{e=.3,ey=e,nu=16,nv=8,bend,occ=255}={}){
    const f=(w,k)=>sign(w)*pow(abs(w),k),at=(u,v)=>{const q=[h[0]*f(cos(v),ey)*f(cos(u),e),h[1]*f(sin(v),ey),h[2]*f(cos(v),ey)*f(sin(u),e)];return bend?bend(q):q}
    const base=this.f.length/2
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=-PI+2*PI*i/nu,v=-PI/2+PI*j/nv,q=at(u,v)
      const n=[f(cos(v),2-ey)*f(cos(u),2-e)/h[0],f(sin(v),2-ey)/h[1],f(cos(v),2-ey)*f(sin(u),2-e)/h[2]]
      this.v([c[0]+q[0],c[1]+q[1],c[2]+q[2]],n,m,occ)
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=base+j*(nu+1)+i,b=a+nu+1;this.i.push(a,b,b+1,a,b+1,a+1)}
    return this
  }
  // A tube along points; r a radius or [across, up].
  tubo(pts,r,m,{seg=8,closed=false,occ=255}={}){
    const [ra,rb]=Array.isArray(r)?r:[r,r],n=pts.length,base=this.f.length/2
    let up=[0,1,0]
    for(let k=0;k<n;k++){
      const a=pts[closed?(k-1+n)%n:max(0,k-1)],b=pts[closed?(k+1)%n:min(n-1,k+1)]
      let t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];const l=hypot(...t)||1;t=t.map(v=>v/l)
      if(abs(t[1])>.95&&k===0)up=[1,0,0]
      let s=[t[1]*up[2]-t[2]*up[1],t[2]*up[0]-t[0]*up[2],t[0]*up[1]-t[1]*up[0]];const w=hypot(...s)||1;s=s.map(v=>v/w)
      const q=[s[1]*t[2]-s[2]*t[1],s[2]*t[0]-s[0]*t[2],s[0]*t[1]-s[1]*t[0]];if(!Array.isArray(r))up=q
      for(let j=0;j<=seg;j++){const g=2*PI*j/seg,x=cos(g),y=sin(g);this.v([0,1,2].map(d=>pts[k][d]+s[d]*x*ra+q[d]*y*rb),[0,1,2].map(d=>s[d]*x/ra+q[d]*y/rb),m,occ)}
    }
    const W=seg+1
    for(let k=0;k<(closed?n:n-1);k++)for(let j=0;j<seg;j++){const a=base+k*W+j,b=base+((k+1)%n)*W+j;this.i.push(a,b,b+1,a,b+1,a+1)}
    if(!closed)for(const [k,d] of [[0,-1],[n-1,1]]){
      const a=pts[d<0?1:n-2],b=pts[k],t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],c=this.v(b,t,m,occ),o=this.f.length/2
      for(let j=0;j<=seg;j++){const q=(base+k*W+j)*3;this.v([this.p[q],this.p[q+1],this.p[q+2]],t,m,occ)}
      for(let j=0;j<seg;j++)d>0?this.i.push(c,o+j,o+j+1):this.i.push(c,o+j+1,o+j)
    }
    return this
  }
  // A flat plate with thickness from an outline [[a,b],...] at the place that at(a,b,side) names.
  piatto(out,at,m,occ=255){
    for(const s of [1,-1]){
      const P=out.map(([a,b])=>at(a,b,s)),A=P[0],B=P[1],C=P[P.length>>1],u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],w=[C[0]-A[0],C[1]-A[1],C[2]-A[2]]
      const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]].map(v=>v*s),o=this.f.length/2
      for(const q of P)this.v(q,n,m,occ)
      for(let k=1;k<P.length-1;k++)s>0?this.i.push(o,o+k,o+k+1):this.i.push(o,o+k+1,o+k)
    }
    return this
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3))
    g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.n),3))
    g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(this.f),2))
    const F=new Int8Array(this.f.length*2);for(let k=3;k<F.length;k+=4)F[k]=127 // no lamp near
    g.setAttribute('faro',new T.BufferAttribute(F,4,true))
    g.setIndex(new T.BufferAttribute(new Uint32Array(this.i),1));g.computeBoundingSphere()
    return g
  }
}
// The top of the body as a height map of 5 cm cells, right half.
const misure=new Map()
function misura(data){
  const key=modelOf(data.model).file+(data.lite?'l':'');let m=misure.get(key);if(m)return m
  const {position,normal,finish}=data.body.attributes,p=position.array,c=.05,H=new Map()
  let alto=0
  for(let k=0;k<position.count;k++){
    if(normal.getY(k)<.35||finish.array[2*k]===7||finish.array[2*k]===12)continue
    const x=Math.round(abs(p[3*k])/c),z=Math.round(p[3*k+2]/c),q=x*1e4+z+500,y=p[3*k+1]
    if(!(H.get(q)>=y))H.set(q,y)
    if(x<3)alto=max(alto,y)
  }
  // Coarse panels have few vertices: ask the neighbours too, then a plane through what there is.
  const top=(x,z)=>{
    let w=0,s=0
    for(let i=-4;i<=4;i++)for(let j=-6;j<=6;j++){
      const X=Math.round(abs(x)/c)+i,Z=Math.round(z/c)+j,y=H.get(abs(X)*1e4+Z+500);if(!(y>alto-.4))continue
      const g=1/(.02+(X*c-abs(x))**2+(Z*c-z)**2)**2;w+=g;s+=g*y
    }
    return w?s/w:0
  }
  let z0=9,z1=-9;for(const [q,y] of H){const z=(q%1e4-500)*c;if(q<2e4&&y>alto-.075){z0=min(z0,z);z1=max(z1,z)}}
  // Half width at which the roof turns down into the door frames.
  const zm=(z0+z1)/2;let largo=.4;for(let x=.4;x<.8;x+=.02)if(top(x,zm)>top(0,zm)-.13)largo=x
  m={alto,z0,z1,top,largo};misure.set(key,m);return m
}
const pick=(z0,z1,a,b)=>[mix(z0,z1,a),mix(z0,z1,b)]
function barre(P,m,file){
  const lungo=m.z1-m.z0,[a,b]=lungo>1.6?[m.z0+.22,m.z0+min(1.35,lungo-.35)]:pick(m.z0,m.z1,.12,.86),w=min(.62,m.largo-.03),y=max(m.top(0,a),m.top(0,b))+.075
  for(const z of [a,b]){
    P.tubo([[-w-.07,y,z],[-w/2,y+.006,z],[0,y+.008,z],[w/2,y+.006,z],[w+.07,y,z]],[.034,.0125],METAL,{seg:12})
    for(const s of [-1,1]){
      const t=m.top(w,z)
      P.uovo([s*(w+.004),(y+t)/2-.004,z],[.03,(y-t)/2+.012,.05],PLASTIC,{e:.45,nu:12,nv:6,bend:q=>[q[0]+s*.012*(q[1]<0?-q[1]*8:0),q[1],q[2]]})
      P.uovo([s*(w+.036),t-.012,z],[.007,.034,.034],DARK,{e:.3,nu:8,nv:4})
    }
  }
  return {a,b,y:y+.014,w}
}
function cassone(P,B){
  // Two metres of glossy shell, low at the nose, on the right of the bars.
  const zc=(B.a+B.b)/2+.06,L=1.02,x=.17,bend=q=>{const u=q[2]/L,k=u<0?1-.34*pow(-u,2.6):1-.1*u*u;return [q[0]*(1-.2*pow(abs(u),3)),q[1]>0?q[1]*k:q[1]*(1-.45*u*u),q[2]]}
  P.uovo([x,B.y+.185,zc],[.39,.18,L],GLOSS,{e:.42,ey:.62,nu:44,nv:16,bend})
  P.tubo(Array.from({length:40},(_,k)=>{const g=2*PI*k/40,f=(w,e)=>sign(w)*pow(abs(w),e),q=bend([.394*f(cos(g),.42),0,(L+.004)*f(sin(g),.42)]);return [x+q[0],B.y+.172,zc+q[2]]}),.0045,DARK,{seg:5,closed:true})
  for(const z of [B.a,B.b])for(const s of [-1,1])P.uovo([x+s*.2,B.y+.006,z],[.04,.014,.05],PLASTIC,{nu:8,nv:4})
}
function sci(P,B){
  const zc=(B.a+B.b)/2
  for(const [k,x,m] of [[0,-.5,RED],[1,-.36,WHITE],[2,-.2,BLUE],[3,-.06,DARK]]){
    // A pair, base to base, tips and tails apart.
    for(const s of [-1,1]){
      const pts=[];for(let i=0;i<=16;i++){const u=i/16*2-1,z=zc+u*(.86-.03*k)+.05,arco=.012+.02*pow(abs(u),6)+(u<-.8?.055*pow((-u-.8)/.2,2):0);pts.push([x,B.y+.05+s*arco,z])}
      P.tubo(pts,[.0355,.006],m,{seg:8})
    }
    if(k<2)P.tubo([[x+.066,B.y+.05,zc-.6],[x+.066,B.y+.052,zc+.58]],.007,METAL,{seg:6})
  }
  for(const z of [B.a,B.b])for(const y of [.016,.096])P.uovo([-.28,B.y+y,z],[.34,.016,.022],PLASTIC,{e:.3,nu:16,nv:4})
}
function bici(P,x,y,z,m,giro=1){
  // Road or trail bike, 1.0 m between the axles, standing on its wheels; the nose toward giro.
  const at=(u,v,w=0)=>[x+w,y+v,z+giro*u],R=.345,cerchio=(u,r,t,mat,seg)=>P.tubo(Array.from({length:28},(_,k)=>at(u+r*cos(2*PI*k/28),R+r*sin(2*PI*k/28))),t,mat,{seg,closed:true})
  for(const u of [-.5,.52]){
    cerchio(u,R-.018,.0185,RUBBER,6);cerchio(u,R-.046,[.009,.012],DARK,5)
    for(let k=0;k<14;k++){const g=2*PI*k/14;P.tubo([at(u,R,k%2?.018:-.018),at(u+(R-.05)*cos(g),R+(R-.05)*sin(g))],.0013,METAL,{seg:3})}
    P.tubo([at(u,R,-.05),at(u,R,.05)],.014,DARK,{seg:6})
  }
  const bb=[-.09,.3],sella=[-.26,.78],testa=[.33,.83],nodo=[.36,.7],r=(a,b,t,mat=m,w0=0,w1=0)=>P.tubo([at(a[0],a[1],w0),at(b[0],b[1],w1)],t,mat,{seg:7})
  r(bb,sella,.016);r([-.235,.73],testa,.0165);r(bb,nodo,.02);r(testa,nodo,.021)
  for(const s of [-1,1]){r(bb,[-.5,R],.009,m,s*.03,s*.06);r([-.235,.72],[-.5,R],.008,m,s*.012,s*.06);r([.375,.67],[.52,R],.012,DARK,s*.035,s*.055)}
  r(sella,[-.29,.9],.0135,DARK);P.uovo(at(-.29,.915),[.062,.02,.13],PLASTIC,{e:.8,nu:12,nv:6})
  r(testa,[.315,.92],.016,DARK);P.tubo([at(.36,.94,-.35),at(.33,.925,-.12),at(.32,.92),at(.33,.925,.12),at(.36,.94,.35)],.0125,DARK,{seg:6})
  for(const s of [-1,1])P.tubo([at(.36,.94,s*.23),at(.366,.942,s*.36)],.0165,RUBBER,{seg:6})
  P.tubo(Array.from({length:18},(_,k)=>at(bb[0]+.082*cos(2*PI*k/18),bb[1]+.082*sin(2*PI*k/18),.045)),[.003,.006],DARK,{seg:4,closed:true})
  for(const s of [-1,1]){P.tubo([at(bb[0],bb[1],s*.06),at(bb[0]+s*.12,bb[1]-s*.12,s*.075)],.008,METAL,{seg:5});P.uovo(at(bb[0]+s*.12,bb[1]-s*.12,s*.115),[.045,.009,.035],DARK,{nu:8,nv:4})}
}
function fari(P,m){
  // A bar of six lamps over the windscreen.
  const z=m.z0+.09,y=m.top(0,z)+.06,w=min(.52,m.largo-.08)
  P.tubo([[-w-.05,y-.03,z+.03],[0,y-.022,z+.03],[w+.05,y-.03,z+.03]],.013,PLASTIC)
  for(const s of [-1,1])P.uovo([s*(w+.02),(y-.03+m.top(w,z))/2,z+.04],[.016,.045,.03],PLASTIC,{nu:8,nv:4})
  for(let k=0;k<6;k++){
    const x=mix(-w+.07,w-.07,k/5),c=[x,y+.028,z]
    P.uovo([c[0],c[1],c[2]+.018],[.062,.062,.04],PLASTIC,{e:.95,ey:.95,nu:16,nv:8})
    P.tubo([[x,c[1],z-.02],[x,c[1],z-.024]],.054,CHROME,{seg:18});P.tubo(Array.from({length:20},(_,i)=>[x+.056*cos(2*PI*i/20),c[1]+.056*sin(2*PI*i/20),z-.022]),.006,GLOSS,{seg:5,closed:true})
    P.tubo([[x-.05,c[1],z-.03],[x+.05,c[1],z-.03]],.0025,GLOSS,{seg:4});P.tubo([[x,c[1]-.05,z-.03],[x,c[1]+.05,z-.03]],.0025,GLOSS,{seg:4})
  }
}
// Height of the rear bumper's underside in the middle.
function coda(data){
  const p=data.body.attributes.position.array;let z=-9,y=9
  for(let i=0;i<p.length;i+=3)if(abs(p[i])<.3&&p[i+2]>data.rear+.3){z=max(z,p[i+2])}
  for(let i=0;i<p.length;i+=3)if(abs(p[i])<.3&&p[i+2]>z-.16)y=min(y,p[i+1])
  return {z,y}
}
function gancio(P,data){
  const {z,y}=coda(data),h=Math.max(.34,y-.032)
  P.tubo([[-.42,h,z-.3],[.42,h,z-.3]],[.03,.03],DARK,{seg:4});P.tubo([[0,h,z-.32],[0,h,z-.02]],.036,DARK,{seg:4})
  P.tubo([[0,h,z-.06],[0,h,z+.05],[0,h-.012,z+.1],[0,h-.012,z+.17]],[.03,.02],DARK,{seg:8})
  P.tubo([[0,h,z+.12],[0,h+.045,z+.12]],.013,CHROME,{seg:8});P.uovo([0,h+.066,z+.12],[.025,.025,.025],CHROME,{e:1,nu:14,nv:8})
  P.tubo([[.055,h,z-.035],[-.055,h,z-.035]],.008,METAL,{seg:6})
  P.uovo([.1,h+.02,z-.03],[.028,.022,.012],PLASTIC,{nu:8,nv:4}) // socket for the trailer's lamps
}
function paraspruzzi(P,data){
  for(const front of [true,false])for(const s of [-1,1]){
    const r=front?data.frontRadius:data.radius,z=(front?data.front:data.rear)+r+.035,x=s*(front?data.offsetFront??data.offset:data.offset),y0=max(.1,r*.42),y1=r*1.12
    P.piatto([[-.125,y1],[.125,y1],[.13,y0+.03],[.11,y0],[-.11,y0],[-.13,y0+.03]],(a,b,k)=>[x+a,b,z+.03*(y1-b)/(y1-y0)+k*.003],RUBBER,190)
  }
}
const basse=new Set(['0','1','2','rally','volta','fast69','hyper','roadster','trillium','berlina','breakneck']) // the low ones
// Which pieces fit a body.
export function partsFor(i){
  const f=models[i]?.file,truck=f==='pickup'||f==='hauler'||f==='crew',low=basse.has(f)
  const sat=!['bus','trooper','plow','fire','hyper','roadster','shale'].includes(f)
  if(f==='ridge')return {rack:false,box:false,skis:false,bikes:false,lamps:false,hitch:true,flaps:true} // (it has a rack and lamps of its own up there)
  if(f==='farm')return {rack:false,box:false,skis:false,bikes:false,lamps:false,hitch:true,flaps:false}
  return {rack:sat&&i!==1,box:sat&&i!==1,skis:sat&&i!==1,bikes:sat&&!low&&!truck,lamps:sat&&!low&&f!=='coupe'&&f!=='sedan',hitch:sat&&!low&&f!=='coupe',flaps:sat&&!low}
}
const fatti=new Map()
export function partsGeometry(data,o={}){
  const fit=partsFor(data.model),on=k=>!!(o[k]&&fit[k]),list=['rack','box','skis','bikes','lamps','hitch','flaps'].filter(on)
  if(!list.length)return null
  const key=modelOf(data.model).file+(data.lite?'l:':':')+list.join();if(fatti.has(key))return fatti.get(key)
  const P=new Pezzo(),m=misura(data)
  if(list.some(k=>k==='rack'||k==='box'||k==='skis'||k==='bikes')){
    const B=barre(P,m)
    if(on('box'))cassone(P,B)
    if(on('skis')&&!on('bikes'))sci(P,B)
    if(on('bikes')){const xs=on('box')?[-.42]:[-.34,.22];xs.forEach((x,k)=>{
      P.tubo([[x,B.y+.01,B.a-.28],[x,B.y+.01,B.b+.3]],[.03,.012],PLASTIC);bici(P,x,B.y+.018,(B.a+B.b)/2,k?BLUE:RED,k?1:-1)})}
  }
  if(on('lamps'))fari(P,m)
  if(on('hitch'))gancio(P,data)
  if(on('flaps'))paraspruzzi(P,data)
  const g=P.geometry();fatti.set(key,g);return g
}
// Hang them on a car (Motor.setParts). Call it when the car is made, never while driving.
export function vesti(car,o){
  const g=partsGeometry(car.data,o)
  if(car.parts?.geometry===g)return car
  if(car.parts){car.parts.removeFromParent();car.parts=null}
  if(!g)return car
  const m=car.parts=new T.Mesh(g,car.material);m.name='Accessori';m.layers.mask=car.shell.layers.mask;m.renderOrder=car.shell.renderOrder
  car.shell.add(m)
  return car
}

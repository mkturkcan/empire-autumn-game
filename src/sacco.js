// Sacco • the cabin after a hard blow: the cover of the wheel split open and a limp bag hanging out of it, a larger one out of the dash on the passenger's side,
// the inside mirror down on the dash, the dice of a side window on sill and dash, one line on the screen of an electric car. Everything wears the paint of
// the cabin itself (cockpit.js), so there is no program, no layout of corners and no way of blending of its own. The shapes are made in small slices as soon as
// somebody sits in a car; a blow only shows them, and the repair (R, or the car set back after a crash) takes them away again. Nothing of it costs anything
// before the first hard blow. Real roads only.
import * as T from 'three'
import {clamp,smooth} from './route.js'
import {colpo} from './colpo.js'
import {label} from './instrument-type.js'

const {abs,cos,exp,floor,hypot,max,min,pow,sin,sqrt,tan,tanh,PI}=Math
const V=T.Vector3,mix=(a,b,t)=>a+(b-a)*t
const ozio=f=>typeof requestIdleCallback==='function'?requestIdleCallback(f,{timeout:400}):setTimeout(f,30)
// From how much on (m/s along the car) the bags go off, and from how much the mirror comes down. A real crash (colpo.js) opens them, too.
export const SCOPPIO=8,CADE=13
// Cars from before the bag: the wedge of 1982, the coupe of 1969, the farm truck, the pumper, the open two-seater. Bus and plow never had one.
const senza=/^(2|fast69|farm|fire|roadster|bus|plow)$/
export const elettrica=file=>/^(volta|trillium|shale|keuka)$/.test(file)
export const sacchi=file=>!senza.test(file)
// The one free row in the table of what the cabin is made of (sellaio.js, stoffe): the cloth of the bags, off-white, without any gloss.
const TELA=27,tela=[.83,.84,.825,9,.03,.95,0,24],NERO=78
// Soft crests, sharp valleys: how cloth hangs. And creases that wander, sharp ones: how it lies when it has been packed for years. Mean about 0 both.
const onda=x=>abs(cos(x))*1.57-1
const caso=(i,j)=>{const h=sin(i*127.1+j*311.7)*43758.5453;return h-floor(h)}
function piega(x,y){const i=floor(x),j=floor(y),a=smooth(0,1,x-i),b=smooth(0,1,y-j);return .65-4*abs(mix(mix(caso(i,j),caso(i+1,j),a),mix(caso(i,j+1),caso(i+1,j+1),a),b)-.5)}

// Corners and triangles of one piece, in the layout of the cabin.
class Foglio{
  constructor(phi=0){this.p=[];this.n=[];this.u=[];this.f=[];this.l=[];this.i=[];this.c=cos(phi);this.s=sin(phi)}
  get quanti(){return this.p.length/3}
  // Light at a corner that looks along (a,b,c): what looks up and forward sees the windscreen, what looks at the seat only the side windows and the pane behind.
  // (The numbers are those that tools/cabina/luce.mjs has measured on gloves, rim and dash.) forte: the place, 1 in the open. phi: how the piece leans in the car.
  corner(x,y,z,a,b,c,u,v,m,occ,mark=0,forte=1){
    this.p.push(x,y,z);this.n.push(a*127,b*127,c*127);this.u.push(u,v);this.f.push(m,occ,mark)
    const B=b*this.c-c*this.s,C=b*this.s+c*this.c,k=forte*mix(.55,1,occ)*127,su=.62*k*smooth(-.15,.9,.8*B-.6*C),re=.31*k*(.35+.65*max(0,-.25*a+.35*B+.9*C))
    const ly=.8*su+.45*re,lz=.86*re-.6*su,l=min(1,126/(hypot(.25*re,ly,lz)||1));this.l.push(-.25*re*l,ly*l,lz*l,.088*127*(.5+.5*occ));return this.quanti-1
  }
  // A sheet of rows of corners [x,y,z,u,v,occ]; its normals come from the sheet itself.
  griglia(rows,m,mark,forte,gira=1){
    const R=rows.length,C=rows[0].length,o=this.quanti
    for(let j=0;j<R;j++)for(let i=0;i<C;i++){
      const q=rows[j][i],[a,b,c]=normale(rows,j,i,gira);this.corner(q[0],q[1],q[2],a,b,c,q[3],q[4],m,q[5],mark,forte)
      if(i&&j){const k=o+j*C+i;this.i.push(k-C-1,k-C,k-1,k-C,k,k-1)}
    }
    return o
  }
  // A flat board through four corners, both sides, with a thickness.
  asse(A,B,C,D,d,m,occ,mark,forte){
    const e1=new V().subVectors(B,A),e2=new V().subVectors(D,A),n=e1.cross(e2).normalize(),up=[A,B,C,D],down=up.map(q=>q.clone().addScaledVector(n,-d))
    const face=(q,k)=>{const o=this.quanti;q.forEach((r,j)=>this.corner(r.x,r.y,r.z,k.x,k.y,k.z,r.x+(j>1?.1:0),r.y+r.z,m,occ,mark,forte));this.i.push(o,o+1,o+2,o,o+2,o+3)}
    face(up,n);face(down.slice().reverse(),n.clone().negate())
    for(let j=0;j<4;j++){const a=up[j],b=up[(j+1)%4],c=down[(j+1)%4],q=down[j],k=new V().subVectors(b,a).cross(n).normalize();face([a,q,c,b],k)}
  }
  chiudi(name,vivo=false){
    const g=new T.BufferGeometry();g.name=name
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(this.n),3,true));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.u),2))
    g.setAttribute('finish',new T.BufferAttribute(new Float32Array(this.f),3));g.setAttribute('luce',new T.BufferAttribute(new Int8Array(this.l),4,true));g.setIndex(new T.BufferAttribute(new Uint16Array(this.i),1))
    if(vivo)for(const k of ['position','normal','luce'])g.attributes[k].setUsage(T.DynamicDrawUsage)
    g.boundingSphere=new T.Sphere(new V(),4);return g
  }
}
const e1=new V(),e2=new V()
function normale(rows,j,i,gira){
  const R=rows.length-1,C=rows[0].length-1,a=rows[max(0,j-1)][i],b=rows[min(R,j+1)][i],c=rows[j][max(0,i-1)],d=rows[j][min(C,i+1)]
  e1.set(d[0]-c[0],d[1]-c[1],d[2]-c[2]);e2.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);e1.cross(e2).multiplyScalar(-gira);const l=e1.length();return l>1e-9?[e1.x/l,e1.y/l,e1.z/l]:[0,0,gira]
}
// The rows of a sheet: t from where it comes out (0) to its hem (1), a seam as two rows close to a low one.
const passi=(n,seam,from=0)=>{const t=Array.from({length:n+1},(_,j)=>from+(1-from)*j/n);if(seam)t.push(seam-.006,seam,seam+.006);return t.sort((a,b)=>a-b)}
// One sheet in both states, on the same corners, some rows a slice. (Full it is one layer of nylon before a bright screen: light comes through.)
function* strato(o,T,C,limp,full,forte=1,gira=1){
  const a=[],b=[];for(let j=0;j<T.length;j++){const x=[],y=[];for(let i=0;i<=C;i++){x.push(limp(2*i/C-1,T[j]));y.push(full(2*i/C-1,T[j]))}a.push(x);b.push(y);if(j%12===11)yield}
  yield;o.vuota.griglia(a,TELA,0,forte,gira);yield;o.piena.griglia(b,TELA,0,1.5*forte,gira);for(const t of T)o.righe.push([C+1,(t-T[0])/(1-T[0])]);yield
}
// A line through points [y,z] as a table at equal steps.
function passo(pts,alto,n=64){
  const c=new T.CatmullRomCurve3(pts.map(([y,z])=>new V(0,y,z)),false,'centripetal'),raw=c.getPoints(3*n).map(p=>[alto?max(p.y,alto(p.z)):p.y,p.z]),way=[0],out=[]
  for(let i=1;i<raw.length;i++)way.push(way[i-1]+hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]))
  const L=way.at(-1);for(let i=0,k=0;i<=n;i++){const l=L*i/n;while(k<raw.length-2&&way[k+1]<l)k++;const h=clamp((l-way[k])/(way[k+1]-way[k]||1),0,1);out.push([mix(raw[k][0],raw[k+1][0],h),mix(raw[k][1],raw[k+1][1],h)])}
  out.lungo=L;return out
}
// Place and direction at t.
const luogo=[0,0,0,0]
function presso(via,t){const g=clamp(t,0,1)*63.99,k=g|0,h=g-k,a=via[k],b=via[k+1],dy=b[0]-a[0],dz=b[1]-a[1],d=hypot(dy,dz)||1;luogo[0]=mix(a[0],b[0],h);luogo[1]=mix(a[1],b[1],h);luogo[2]=dy/d;luogo[3]=dz/d;return luogo}
// How the cloth stands off its line at a place, in metres: folds that run down from where it hangs, creases across them. u, v: metres on the cloth.
const mosso=(s,t,u,v,S,k)=>smooth(.03,.3,t)*(.0115*onda(s*5.3+.6*sin(t*3+S)+S)+.0045*onda(s*11.7-2.1*t+S*2.3))*k+.012*(.3+.7*smooth(.08,.3,t))*piega(u*12+S*7,v*9+3*S)+.0062*piega(u*27-S*5,v*22+S)+.0025*sin(t*52+4*s+2*sin(s*6+S))*(1-smooth(.1,.3,t))
const ombra=d=>clamp(.76+d*17,.34,1)
// Faint soot round the two vents, where the gas has gone out: a, b how far beside the middle and down the cloth they are.
const fumo=(u,v,a,b)=>{const r=hypot(abs(u)-a,v-b);return 1-.5*exp(-r*r/6e-4)-.35*exp(-(((r-.013)/.004)**2))}

// ---- the bag of the wheel, in the frame of the column: x right, y up in the plane of the wheel, z towards the driver ----
// A sack hangs from the hub: it stands up a little over the torn cover, lies over the lower half of the rim and falls plumb from there.
// q: hub (z of the pad), R (the rim's outer edge), giu (the lean of the plumb line), fronte (how far the wheel stands out, by the distance from its middle).
function vieVolante(q){
  return [0,.5,1].map(a=>{
    const X=a*q.W,b=1-a*a,h=q.hub,Z=q.fronte(q.R-.02),yr=-sqrt(max(9e-4,(q.R-.004)**2-X*X)),l=.175*(1-.32*a*a),c=1/hypot(1,q.giu),e=[yr-.017,Z-.006]
    return passo([[.012,h+.002],[.022+.032*b,h+.030],[.014+.046*b,h+.058],[-.012+.03*b,h+.078-.012*a],[mix(-.014,yr,.5),max(h,Z-.004)+.052-.012*a],[mix(-.014,yr,.84),Z+.026],[yr-.001,Z+.009],e,[e[0]-.5*l*c,e[1]-.5*l*c*q.giu],[e[0]-l*c,e[1]-l*c*q.giu]])
  })
}
function molle(q,s,t,S,dietro=0){
  const a=abs(s),la=(1-a)*(1-2*a),lb=4*a*(1-a),lc=a*(2*a-1),w=.04+.05*smooth(.02,.12,t)+(q.W-.09)*smooth(.15,.6,t)-.022*smooth(.8,1,t);let y=0,z=0,dy=0,dz=0
  q.vie.forEach((via,k)=>{const l=k?k>1?lc:lb:la,p=presso(via,t);y+=l*p[0];z+=l*p[1];dy+=l*p[2];dz+=l*p[3]})
  const n=hypot(dy,dz)||1,u=s*w,v=t*.55,d=mosso(s,t,u,v,S,1)*(.35+.65*smooth(0,.12,t)),seam=dietro?0:.003*exp(-(((t-.9)/.004)**2)),c=dietro?.003+.034*sin(PI*clamp((t-.72)/.28,0,1))*sqrt(max(0,1-s*s)):0
  // (the line runs down: across it, towards the driver, lies (-dz,dy) turned by a quarter)
  const off=d*(1-.85*smooth(.93,1,t))-seam-c;let x=u+.006*sin(s*4+t*9+S)*smooth(.1,.4,t);y+=off*dz/n+.012*sin(s*2.3+2*S)*(1-t)*smooth(0,.1,t);z-=off*dy/n;z+=.009*sin(s*3.1+S)*smooth(.05,.2,t)*(1-smooth(.4,.7,t))
  const floor_=q.fronte(hypot(x,y));if(!dietro&&t>.06)z=max(z,floor_+.0035)
  return [x,y,z,u,v,ombra(d)*mix(.2,1,smooth(.015,.1,t))*(1-.55*seam/.003)*(dietro?1:fumo(u,v,.058,.145))]
}
// Full: a cushion as wide as the wheel, a dimple in the middle where the strap holds it.
function pieno(q,s,t,dietro=0){
  const b=1-2*t,u=s*sqrt(1-b*b/2),v=b*sqrt(1-s*s/2),r2=min(1,u*u+v*v)
  return [.30*u,.285*v-.01,q.hub+.06+(dietro?-.05*sqrt(1-r2):.165*pow(1-r2,.55)-.03*exp(-r2/.05)),.3*u,.3*v,1]
}
// ---- the one of the passenger, in the frame of the cabin: up out of its slot, over the edge of the dash and down before it ----
function strada(q){
  const o=.011,h=q.bordo,pts=[[q.ys-.004,q.zs],[q.ys+.036,q.zs+.016],[q.ys+.034,q.zs+.046]]
  h.forEach(([z,y],i)=>{const [z0,y0]=h[max(0,i-1)],[z1,y1]=h[min(h.length-1,i+1)],l=hypot(z1-z0,y1-y0)||1;if(z>q.zs+.075&&(i===h.length-1||hypot(z-pts.at(-1)[1],y-pts.at(-1)[0])>.03))pts.push([y+o*(z1-z0)/l+(i===h.length-1?0:.002),z+o*(y0-y1)/l])})
  const [y,z]=pts.at(-1);return passo([...pts,[y-.045,z+.018],[y-.15,z+.026],[y-.285,z+.02]])
}
// The outline of a dash from above over the width of the bag: only its foremost points, as a cloth drawn tight over it would touch them. [z,y], from the screen to
// the seat. (Not from further ahead: there the hide of the later cars climbs to their own screen, senzaMuso in cockpit.js.)
function* contorno(g,x){
  const P=g.attributes.position.array,F=g.attributes.finish.array,top=new Float32Array(150).fill(-1)
  for(let i=0;i<P.length;i+=3){if(i%60000===59997)yield;const z=P[i+2],y=P[i+1];if(z>-.72&&z<-.2&&y>.52&&y<1&&abs(P[i]-x)<.21&&F[i]!==22){const k=(z+.95)*200|0;if(y>top[k])top[k]=y}}
  const h=[];for(let k=0;k<150;k++)if(top[k]>0){const p=[-.95+k*.005+.0025,top[k]];while(h.length>1&&(h.at(-1)[0]-h.at(-2)[0])*(p[1]-h.at(-2)[1])>=(h.at(-1)[1]-h.at(-2)[1])*(p[0]-h.at(-2)[0]))h.pop();h.push(p)}
  return h
}
function molle2(q,s,t,S,dietro=0){
  const w=.125+.088*smooth(.06,.6,t)-.03*smooth(.8,1,t),g=t*(1-.2*s*s*smooth(.5,1,t)),p=presso(q.via,g),u=s*w,v=t*q.via.lungo,d=mosso(s,t,u,v,S,1.25)*(.4+.6*smooth(0,.15,t)),c=clamp((t-.45)/.55,0,1),seam=dietro?0:.003*exp(-(((t-.9)/.004)**2))
  // (over the dash it lies on it, further down it hangs free)
  const off=max(d,-.02+.016*smooth(.02,-.02,p[1]-q.ze))*(1-.85*smooth(.93,1,t))-seam+.012*sin(PI*c)-(dietro?.003+.046*sin(PI*c)*sqrt(max(0,1-s*s)):0)
  const y=p[0]+off*p[3],z=p[1]-off*p[2],x=q.x+u+.008*sin(s*4+t*8+S)*smooth(.15,.5,t)
  return [x,y,z,u,v,ombra(d)*mix(.25,1,smooth(.01,.09,t))*(1-.55*seam/.003)*(dietro?1:fumo(u,v,.075,.2))]
}
// Full it stands over the dash and leans against the windscreen, between it and whoever sits there.
function pieno2(q,s,t,dietro=0){
  const b=1-2*t,u=s*sqrt(1-b*b/2),v=b*sqrt(1-s*s/2),r2=min(1,u*u+v*v),c=sqrt(1-r2)
  return [q.x+.28*u,q.ys+.115+.235*v+(dietro?-.10*c*c:.02*c),q.zs+.16+.05*v+(dietro?-.155:.2)*c,.28*u,.24*v,1]
}

export class Sacco{
  constructor({root,column,wheel,trim,units,gauges,sunMap}){
    Object.assign(this,{root,column,wheel,trim,units,gauges,sunMap})
    units.stoffe.value.set(tela,8*TELA)
    this.forme=new Map() // by the shape of the cabin (cockpit.js): what has been made for it
    this.vista=this.allora=-9;this.nuda()
  }
  nuda(){this.dal=null;this.specchio=null;this.vetri=0;this.giro=this.vg=this.beccheggio=this.vb=this.ultimo=0;this.prima=null;this.mostrati=null;this.fermo=this.pieno=false}
  get attivo(){return this.dal!==null||this.specchio!==null||this.vetri>0}
  // A blow as the solver reports it (main.js, by way of cockpit.impact). Everything else happens in update.
  impact(hit){
    if(!hit?.point||hit.scrape||hit.soft)return
    const dv=hit.deltaV??(hit.force||0)*13.41,n=hit.normal,avanti=dv*max(0,-(n?.[2]??0)),grave=!!hit.critical||colpo.grave
    if(avanti>=SCOPPIO||grave&&avanti>=.35*dv&&dv>4)this.scoppia=true
    if(dv>=CADE||grave&&dv>6)this.giu=true
    this.allora=this.vista // (when somebody last looked out of this cabin: whoever sits down later finds it all fallen already)
  }
  repair(){
    this.scoppia=this.giu=false
    if(!this.attivo&&!this.mostrati)return
    const f=this.mostrati;if(f){for(const m of [f.volante,f.coperchio,f.passeggero,f.specchio?.mesh,f.dadi?.mesh])m?.removeFromParent();this.specchioSu(f);if(this.dal!==null&&f.volante)this.ombre(f,false)}
    this.gauges.avviso=null;this.nuda()
  }
  // What a cabin needs, a slice of work a call; the same cabin comes back as it was made.
  forma(shape,file){
    let f=this.forme.get(shape)
    if(!f){
      if(this.forme.size>2)for(const [k,o] of this.forme)if(o!==this.mostrati){for(const m of [o.volante,o.coperchio,o.passeggero,o.specchio?.mesh,o.dadi?.mesh])m?.geometry.dispose();this.forme.delete(k);break}
      this.forme.set(shape,f={file,opera:costruisci(this,shape,file)});f.opera.next()
      // It goes on between the pictures as well, whatever camera is on: whoever crashes with the camera outside and then sits down finds the bags hanging there.
      const next=()=>{if(!f.opera||this.forme.get(shape)!==f)return;this.lavora(f,2);ozio(next)};ozio(next);return f
    }
    if(f.opera)this.lavora(f,this.scoppia||this.giu?6:0) // (one slice a picture, and more as soon as a blow waits for them)
    return f
  }
  lavora(f,ms){const t=performance.now();do if(f.opera.next().done)f.opera=null;while(f.opera&&performance.now()-t<ms)}
  // How far the full bag pushes the hands off the rim, 0 to 1 (cockpit.js may ask).
  get spinta(){if(this.dal===null||!this.mostrati?.volante)return 0;const t=(this.prima??this.dal)-this.dal;return smooth(0,.05,t)*(1-smooth(.18,.62,t))}
  // They stand in the light of the cabin as well (cabin-light.js draws what hangs in its scene): one more body for each, no program.
  ombre(f,on){
    const luce=this.sunMap;if(!luce)return
    for(const m of [f.volante,f.passeggero])if(m){
      let o=m.userData.ombra;if(on&&!o){o=m.userData.ombra=new T.Mesh(m.geometry,luce.scene.children[0].material);o.matrixAutoUpdate=o.matrixWorldAutoUpdate=o.frustumCulled=false}
      if(on)luce.scene.add(o);else o?.removeFromParent()
    }
    luce.active=false
  }
  veste(g,name,where){const m=new T.Mesh(g,this.trim);m.name=name;m.layers.set(2);m.frustumCulled=false;m.renderOrder=where;return m}
  // Once a picture, after the cabin has been put in its place. s: the drive, car: the car one sits in.
  update(s,car,shape,file){
    const f=this.forma(shape,file)
    if(this.mostrati&&this.mostrati!==f)this.repair()
    if(this.attivo&&s.time<this.vista-.5)this.repair() // (a new drive)
    const panel=car.panelDamage,fa=s.time-this.allora,da=s.time-(fa>=0&&fa<.3?0:1);this.vista=s.time // (fa below 0: that look was in an earlier drive)
    if(!f.opera&&(this.scoppia||this.giu)){
      if(this.scoppia&&this.dal===null&&sacchi(file)){this.dal=da;this.fermo=this.pieno=false;this.mostrati=f;this.column.add(f.volante);this.wheel.add(f.coperchio);if(f.passeggero)this.root.add(f.passeggero);this.ombre(f,true)}
      if(this.scoppia&&elettrica(file)){this.gauges.avviso=['CRASH','HIGH VOLTAGE OFF','CALL SERVICE'];this.mostrati=f;this.dal??=da}
      if(this.giu&&this.specchio===null&&f.specchio){this.specchio=da;this.mostrati=f;this.specchioGiu(f)}
      this.scoppia=this.giu=false
    }
    // The dice of a side window: as many as the pane has broken into (damage-glass.js keeps the load of every pane, the doors are 2 and 3).
    const scars=panel?.glass.active?panel.glass.scars:null
    if(scars&&!f.opera&&f.dadi){
      const a=(max(scars[2].w,scars[6].w)>=.39?1:0)+(max(scars[3].w,scars[7].w)>=.39?2:0)+(max(scars[0].w,scars[4].w)>=.777?4:0)
      if(a!==this.vetri&&a){this.vetri=a;this.mostrati=f;f.dadi.scegli(a);if(!f.dadi.mesh.parent)this.root.add(f.dadi.mesh)}
    }
    if(!this.attivo)return
    const dt=clamp(s.time-(this.prima??s.time),0,.05);this.prima=s.time
    if(this.dal!==null&&f.volante.parent){
      this.gonfia(f,s.time-this.dal)
      // It is sewn to the hub and turns with it, but the cloth slips back over the rim; and it swings with the car.
      const a=this.wheel.rotation.z,goal=.62*tanh(a*.75)-clamp(s.ay||0,-9,9)*.016,n=max(1,Math.ceil(dt/.012)),h=dt/n,lean=clamp(-(s.ax||0),-12,12)*.011
      for(let i=0;i<n;i++){this.vg+=((goal-this.giro)*95-this.vg*9)*h;this.giro+=this.vg*h;this.vb+=((lean-this.beccheggio)*110-this.vb*8)*h;this.beccheggio+=this.vb*h}
      this.giro=clamp(this.giro,-1.1,1.1);f.volante.rotation.set(clamp(this.beccheggio,-.12,.008),0,this.giro)
      // (its shadow goes with it; the map is drawn again while it falls, and when it has swung a little)
      const o=f.volante.userData.ombra;if(o&&(!this.fermo||abs(this.giro-this.ultimo)>.03||s.time-this.dal<.8)){this.ultimo=this.giro;f.volante.updateMatrix();this.column.updateMatrix();o.matrixWorld.multiplyMatrices(this.column.matrix,f.volante.matrix);this.sunMap.active=false}
    }
    if(this.specchio!==null)f.specchio.cade(s.time-this.specchio)
  }
  // 0 to 35 ms it fills, until a tenth of a second it stands, then it falls together from above within half a second and lies still.
  gonfia(f,t){
    if(this.fermo||t>.035&&t<.08&&this.pieno)return
    const via=t>=.72,su=t<.035?sqrt(max(0,t)/.035):1;this.pieno=su===1&&t<.08
    for(const m of [f.volante,f.passeggero]){
      if(!m)continue
      const {P0,P1,N0,N1,L0,L1,righe,da:[x0,y0,z0]}=m.userData,{position:p,normal:n,luce:c}=m.geometry.attributes,A=p.array,B=n.array,C=c.array
      let at=0,q=0
      for(const [count,tt] of righe){
        // (a row further down follows later; while it falls the cloth flutters)
        const k=via?1:smooth(.08+.16*tt,.38+.26*tt,t),h=1-k,trema=k>0&&k<1?.048*sin(t*61+tt*9)*k*h:0
        for(let e=at+3*count;at<e;at+=3,q+=4){
          A[at]=(x0+(P0[at]-x0)*su)*h+P1[at]*k;A[at+1]=(y0+(P0[at+1]-y0)*su)*h+P1[at+1]*k;A[at+2]=(z0+(P0[at+2]-z0)*su)*h+P1[at+2]*k+trema
          const x=N0[at]*h+N1[at]*k,y=N0[at+1]*h+N1[at+1]*k,z=N0[at+2]*h+N1[at+2]*k,l=127/(sqrt(x*x+y*y+z*z)||1);B[at]=x*l;B[at+1]=y*l;B[at+2]=z*l
          C[q]=L0[q]*h+L1[q]*k;C[q+1]=L0[q+1]*h+L1[q+1]*k;C[q+2]=L0[q+2]*h+L1[q+2]*k
        }
      }
      p.needsUpdate=n.needsUpdate=c.needsUpdate=true
    }
    this.fermo=via
  }
  // The mirror leaves the list of the cabin, and gets its place back.
  specchioGiu(f){const q=f.specchio;for(const {g,at,was} of q.liste){const a=g.index.array;for(let k=0;k<at.length;k++)a[at[k]]=was[3*((k/3)|0)];g.index.clearUpdateRanges();g.index.needsUpdate=true}q.giu=true;this.root.add(q.mesh)}
  specchioSu(f){const q=f.specchio;if(!q?.giu)return;for(const {g,at,was} of q.liste){const a=g.index.array;for(let k=0;k<at.length;k++)a[at[k]]=was[k];g.index.clearUpdateRanges();g.index.needsUpdate=true}q.giu=false}
}

// How high the things lie in this cabin: over a grid of three centimetres the highest sheet that looks upwards, below y 1.02 and inside the doors.
const CELLA=.03,GX=60,GZ=44,X0=-.9,Z0=-1.02
function* quote(g){
  const P=g.attributes.position.array,F=g.attributes.finish.array,I=g.index.array,out=new Float32Array(GX*GZ).fill(-1)
  for(let t=0;t<I.length;t+=3){
    if(t%9000===8997)yield
    const A=3*I[t],B=3*I[t+1],C=3*I[t+2],m=F[A];if(P[A+1]>1.02||P[B+1]>1.02||P[C+1]>1.02||m===22||m>=45&&m<=57)continue
    const ux=P[B]-P[A],uy=P[B+1]-P[A+1],uz=P[B+2]-P[A+2],vx=P[C]-P[A],vy=P[C+1]-P[A+1],vz=P[C+2]-P[A+2],ny=uz*vx-ux*vz,l=hypot(uy*vz-uz*vy,ny,ux*vy-uy*vx);if(!(abs(ny)>.5*l))continue
    const x0=min(P[A],P[B],P[C]),x1=max(P[A],P[B],P[C]),z0=min(P[A+2],P[B+2],P[C+2]),z1=max(P[A+2],P[B+2],P[C+2]),a0=max(0,Math.ceil((x0-X0)/CELLA-.5)),a1=min(GX-1,floor((x1-X0)/CELLA-.5)),b0=max(0,Math.ceil((z0-Z0)/CELLA-.5)),b1=min(GZ-1,floor((z1-Z0)/CELLA-.5))
    for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){
      const x=X0+(a+.5)*CELLA-P[A],z=Z0+(b+.5)*CELLA-P[A+2],d=ux*vz-uz*vx,p=(x*vz-z*vx)/d,q=(ux*z-uz*x)/d;if(p<-1e-4||q<-1e-4||p+q>1.0001)continue
      const y=P[A+1]+p*uy+q*vy;if(y>out[b*GX+a])out[b*GX+a]=y
    }
  }
  return (x,z)=>{const a=floor((x-X0)/CELLA),b=floor((z-Z0)/CELLA);return a<0||b<0||a>=GX||b>=GZ?-1:out[b*GX+a]}
}
// Two states of one piece on the same corners, and the rows in which it falls.
function duplice(piena,vuota,righe,da,name){
  const g=vuota.chiudi(name,true),a=piena.chiudi(name),d={P0:a.attributes.position.array,N0:a.attributes.normal.array,P1:g.attributes.position.array.slice(),N1:g.attributes.normal.array.slice(),L0:a.attributes.luce.array,L1:g.attributes.luce.array.slice(),righe,da};a.dispose();return {g,d}
}
function* costruisci(sacco,shape,file){
  const f=sacco.forme.get(shape)??{},S=1.3+(file.length*1.7+file.charCodeAt(0)*.37)%5 // (no two cars fold alike)
  yield
  const alto=yield* quote(shape.cabin);yield
  if(sacchi(file)){
    // ---- the wheel ----
    const w=shape.wheel.attributes.position.array,wf=shape.wheel.attributes.finish.array,prof=new Float32Array(40).fill(-1);let hub=-1,k=0,R=0
    for(let i=0;i<w.length;i+=3){const d=hypot(w[i],w[i+1]);if(d<.045&&w[i+2]>hub)hub=w[i+2];if(d<.32){const j=d*125|0;if(w[i+2]>prof[j])prof[j]=w[i+2]}if(d>R&&d<.32)R=d}
    for(let j=1;j<39;j++)if(prof[j]<0)prof[j]=max(prof[j],min(prof[j-1],prof[j+1])) // (a gap between two rows of corners)
    const q={hub,R,W:.86*R,giu:tan(min(.7,abs(shape.phi))),fronte:d=>{const j=d*125-.5,i=max(0,floor(j));return i>38?-1:max(prof[i],prof[i+1])}};q.vie=vieVolante(q);yield
    const o={vuota:new Foglio(shape.phi),piena:new Foglio(shape.phi),righe:[]}
    yield* strato(o,passi(66,.9),48,(s,t)=>molle(q,s,t,S),(s,t)=>pieno(q,s,t),1.2)
    yield* strato(o,passi(10,0,.72),30,(s,t)=>molle(q,s,t,S,1),(s,t)=>pieno(q,s,(t-.72)/.28,1),.8,-1)
    {const {g,d}=duplice(o.piena,o.vuota,o.righe,[0,0,hub+.01],'Spent bag of the wheel');f.volante=sacco.veste(g,g.name,-15);f.volante.userData=d}
    yield
    // The pad of the hub has torn along its seam: two flaps stand off to the sides, between them the dark box it came out of.
    let pad=1;const conta={};for(let i=0;i<w.length;i+=3)if(hypot(w[i],w[i+1])<.05&&w[i+2]>hub-.02&&![22,58,64,74,76,77,79].includes(wf[i])){const n=conta[wf[i]]=(conta[wf[i]]??0)+1;if(n>k){k=n;pad=wf[i]}}
    const c=new Foglio(),z=hub+.0035,H=.034,W=.043
    c.asse(new V(-W,-H,z),new V(W,-H,z),new V(W,H,z),new V(-W,H,z),.003,NERO,.25,20,.5)
    for(const s of [-1,1]){
      // each flap has folded back over the spoke; its torn edge is not straight
      let a=new V(s*W,-H,z),b=new V(s*W,H,z)
      for(let j=1;j<=4;j++){const l=.0118,w=[.3,.72,1.05,1.24][j-1]+.08*s*sin(S),c0=new V(a.x+s*l*sin(w),-H+.0012*j+(j===4?.003*sin(S*3):0),a.z+l*cos(w)),d0=new V(c0.x,H-.0012*j-(j===4?.004*cos(S*2):0),c0.z);s>0?c.asse(a,b,d0,c0,.0028,pad,.8,20,.9):c.asse(b,a,c0,d0,.0028,pad,.8,20,.9);a=c0;b=d0}
    }
    f.coperchio=sacco.veste(c.chiudi('Torn cover of the wheel'),'Torn cover of the wheel',-15);yield
    // ---- the passenger's side ----
    const x=.392,bordo=yield* contorno(shape.cabin,x);yield
    if(bordo.length>2){
      const top=zz=>max(alto(x-.12,zz),alto(x-.04,zz),alto(x+.04,zz),alto(x+.12,zz),.5),su=bordo.reduce((m,p)=>max(m,p[1]),0),ultimo=bordo.at(-1)
      // (the slot: eleven centimetres before the edge of the top, which is not the foremost point where a shelf stands out below it)
      const q={x,bordo,ze:ultimo[0],ye:ultimo[1],zs:bordo.filter(p=>p[1]>su-.07).at(-1)[0]-.11,ys:0,alto:top};q.ys=top(q.zs);q.via=strada(q);yield
      const o={vuota:new Foglio(),piena:new Foglio(),righe:[]}
      yield* strato(o,passi(66,.9),52,(s,t)=>molle2(q,s,t,S+.8),(s,t)=>pieno2(q,s,t),1.2)
      yield* strato(o,passi(10,0,.45),30,(s,t)=>molle2(q,s,t,S+.8,1),(s,t)=>pieno2(q,s,(t-.45)/.55,1),.7,-1)
      // The lid of its box lies open towards the screen; the box is dark. Both stand where they are in either state.
      for(const e of [o.vuota,o.piena]){
        const n=e.quanti,y=q.ys+.004,zs=q.zs,yy=top(zs-.1)+.006
        e.asse(new V(x-.13,y,zs+.03),new V(x+.13,y,zs+.03),new V(x+.13,y,zs-.025),new V(x-.13,y,zs-.025),.003,NERO,.2,0,.5)
        e.asse(new V(x-.128,y+.004,zs-.028),new V(x+.128,y+.004,zs-.028),new V(x+.124,yy+.012,zs-.09),new V(x-.125,yy+.009,zs-.093),.0035,35,.9,0,.9)
        if(e===o.vuota)o.righe.push([e.quanti-n,0])
      }
      const {g,d}=duplice(o.piena,o.vuota,o.righe,[x,q.ys+.01,q.zs],'Spent bag of the dash');f.passeggero=sacco.veste(g,g.name,-14);f.passeggero.userData=d;f.passeggero.userData.q=q
      yield
    }
  }
  yield* specchio(sacco,f,shape,alto,S);yield
  yield* dadi(sacco,f,alto,S)
}
// The inside mirror: the loose body in the cabin that holds its glass (24), with what is inside its box; the arm stays on the screen. It drops on the dash,
// hops once and lies there on its back. Its glass mirrors what is really above it then: polished metal instead of the picture of the road behind.
function* specchio(sacco,f,shape,alto,S){
  const g=shape.cabin,P=g.attributes.position.array,F=g.attributes.finish.array,I=g.index.array,id=new Map(),capi=[],tri=[],trova=x=>{while(capi[x]!==x)x=capi[x]=capi[capi[x]];return x}
  for(let t=0;t<I.length;t+=3){
    if(t%12000===11997)yield
    const v=[I[t],I[t+1],I[t+2]];if(v.some(i=>P[3*i+1]<1.04||abs(P[3*i])>.36||P[3*i+2]>.1||P[3*i+2]<-.95))continue
    const n=v.map(i=>{const k=((Math.round(P[3*i]*2e3)+1e3)*4e3+Math.round(P[3*i+1]*2e3))*4e3+Math.round(P[3*i+2]*2e3)+2e3;let c=id.get(k);if(c===undefined){c=capi.length;capi.push(c);id.set(k,c)}return c})
    for(const j of [1,2]){const a=trova(n[0]),b=trova(n[j]);if(a!==b)capi[b]=a}
    tri.push([n[0],t])
  }
  yield
  const pezzi=new Map();for(const [n,t] of tri){const r=trova(n);let p=pezzi.get(r);if(!p)pezzi.set(r,p={t:[],vetro:0,lo:[9,9,9],hi:[-9,-9,-9]});p.t.push(t);for(let j=0;j<3;j++){const v=I[t+j];if(F[3*v]===24)p.vetro++;for(let q=0;q<3;q++){p.lo[q]=min(p.lo[q],P[3*v+q]);p.hi[q]=max(p.hi[q],P[3*v+q])}}}
  const primo=[...pezzi.values()].filter(p=>p.vetro).sort((a,b)=>b.t.length-a.t.length)[0];if(!primo)return
  const largo=primo.t.length>50?.016:.036,via=[...pezzi.values()].filter(p=>p.lo.every((v,q)=>v>primo.lo[q]-largo)&&p.hi.every((v,q)=>v<primo.hi[q]+largo)).flatMap(p=>p.t),lo=[9,9,9],hi=[-9,-9,-9]
  const nome=new Map(),o=new Foglio(),N=g.attributes.normal.array,U=g.attributes.uv.array
  for(const t of via)for(let j=0;j<3;j++){
    const v=I[t+j];let k=nome.get(v)
    if(k===undefined){
      nome.set(v,k=o.quanti);const m=F[3*v];for(let q=0;q<3;q++){lo[q]=min(lo[q],P[3*v+q]);hi[q]=max(hi[q],P[3*v+q])}
      o.p.push(P[3*v],P[3*v+1],P[3*v+2]);o.n.push(N[3*v],N[3*v+1],N[3*v+2]);o.u.push(U[2*v],U[2*v+1]);o.f.push(m===24?7:m,F[3*v+1],0);o.l.push(0,.4*127,-.1*127,.08*127)
    }
    o.i.push(k)
  }
  const c=lo.map((v,q)=>(v+hi[q])/2);for(let k=0;k<o.p.length;k++)o.p[k]-=c[k%3]
  // where it comes to lie: forward of where it hung, towards the foot of the screen, where the dash is even and where it stands lowest before the eye
  const eye=shape.cab?.eye??[-.345,1.105,.18];let best=null,least=9
  for(const obliquo of [.34,.05])for(let z=-.6;z>-.88;z-=.02)for(const x of [-.04,0,.04,.08,.12,.16,.2,.24,.28]){
    const row=[],all=[];for(const b of [-.032,0,.032]){let m=0;for(const a of [-.1,-.05,0,.05,.1]){const h=alto(x+a,z+b-obliquo*a);all.push(h);m+=h/5}row.push(m)}
    if(min(...all)<.6||max(...all)>1.05)continue
    const m=(row[2]-row[0])/.064,h=(row[0]+row[1]+row[2])/3;let rough=0;all.forEach((y,i)=>{rough=max(rough,y-h-m*(floor(i/5)-1)*.032)})
    // (not on the hood of a screen: behind that the dash lies much lower)
    const high=(h+rough+.045-eye[1])/(eye[2]-z)+1.2*rough+.3*max(0,x-.2)+(obliquo<.1?.04:0);let giu=0;for(const a of [-.08,0,.08])for(const b of [.06,.08,.1]){const y=alto(x+a,z-b);if(y>.6)giu=max(giu,h-y)}if(high<least-1e-4&&abs(m)<.7&&giu<.06){least=high;best=[x,h+rough,z,m,obliquo]}
  }
  if(!best){const y=alto(.3,-.3);best=[.3,y>.05&&y<.5?y:.24,-.3,0,.34]} // (no room there: it has gone on to the floor before the passenger's seat)
  crepe(o,S)
  const mesh=sacco.veste(o.chiudi('Fallen mirror'),'Fallen mirror',-14),from=new V(...c),to=new V(best[0],best[1]+.023,best[2]) /* (what is left of its joint hides in the dash) */,qa=new T.Quaternion(),qb=new T.Quaternion().setFromEuler(new T.Euler(-1.28-Math.atan(best[3]),best[4],.09,'YXZ')),fall=sqrt(max(.02,2*(from.y-to.y)/9.81))
  // both lists of triangles that show it: that of the cabin and that of its depth (cockpit.js makes the second one when it dresses)
  // (the same order there, without two kinds of glass)
  via.sort((a,b)=>a-b);const liste=[{g,at:via.flatMap(t=>[t,t+1,t+2])}],d=shape.depth?.[0];yield
  if(d&&d.index!==g.index){
    const J=d.index.array,at=[];for(let t=0,k=0,weg=0;k<via.length;t+=3){const m=F[3*I[t+2]],no=m===22||m===53;if(t===via[k]){const q=t-weg;if(!no&&J[q]===I[t]&&J[q+1]===I[t+1]&&J[q+2]===I[t+2])at.push(q,q+1,q+2);k++}if(no)weg+=3}
    liste.push({g:d,at});yield
  }
  for(const l of liste)l.was=l.at.map(k=>l.g.index.array[k])
  f.specchio={mesh,liste,giu:false,to,cade(t){
    if(this.fatto===t)return;this.fatto=t
    const a=clamp(t/fall,0,1),b=clamp((t-fall)/.16,0,1)
    mesh.position.lerpVectors(from,to,a);mesh.position.y=t<fall?from.y-4.905*t*t:to.y+.05*b*(1-b)*4*(1-b)
    mesh.quaternion.slerpQuaternions(qa,qb,t<fall?a*.8:.8+.2*b)
  }}
}
// Its glass has cracked: black lines from one corner, a hair over the glass, and a piece that is gone.
function crepe(o,S){
  const at=[],m=new V(),n=new V();for(let k=0;k<o.quanti;k++)if(o.f[3*k]===7){at.push(k);m.x+=o.p[3*k];m.y+=o.p[3*k+1];m.z+=o.p[3*k+2];n.x+=o.n[3*k];n.y+=o.n[3*k+1];n.z+=o.n[3*k+2]}
  if(!at.length)return
  m.multiplyScalar(1/at.length);n.normalize();const u=new V(1,0,0).addScaledVector(n,-n.x).normalize(),v=new V().crossVectors(n,u),q=new V();let U=0,W=0;for(const k of at){q.set(o.p[3*k],o.p[3*k+1],o.p[3*k+2]).sub(m);U=max(U,abs(q.dot(u)));W=max(W,abs(q.dot(v)))}
  U-=.004;W-=.0035;const da=[-.42*U,-.35*W],P=(a,b)=>new V().copy(m).addScaledVector(u,a).addScaledVector(v,b).addScaledVector(n,.0006),dentro=(a,b)=>[clamp(a,-U,U),clamp(b,-W,W)]
  const tratto=(a,b,w)=>{const d=hypot(b[0]-a[0],b[1]-a[1]);if(d<.002)return;const x=-(b[1]-a[1])/d*w,y=(b[0]-a[0])/d*w,k=o.quanti;for(const [p,r] of [[a,1],[b,.7],[b,-.7],[a,-1]]){const c=P(p[0]+x*r,p[1]+y*r);o.corner(c.x,c.y,c.z,n.x,n.y,n.z,0,0,NERO,.2,0,.4)}o.i.push(k,k+1,k+2,k,k+2,k+3)}
  const raggi=[];for(let i=0;i<9;i++){let w=i*.698+.3*sin(S*3+i*2.1),p=da;const way=[da];for(let j=0;j<4;j++){w+=.35*sin(S*5+i*3.7+j*1.9);const l=(.3+.25*j)*W;const c=dentro(p[0]+l*cos(w),p[1]+l*sin(w));tratto(p,c,.00075-.0001*j);p=c;way.push(c)}tratto(p,dentro(p[0]+U*cos(w),p[1]+U*sin(w)),.0004);raggi.push(way)}
  for(let i=0;i<9;i++)for(const j of [1,2+i%2])tratto(raggi[i][j],raggi[(i+1)%9][j],.0004)
  const [a,b]=[raggi[2],raggi[3]],k=o.quanti;for(const p of [a[1],a[2],a[3],b[3],b[2],b[1]]){const c=P(p[0],p[1]);o.corner(c.x,c.y,c.z,n.x,n.y,n.z,0,0,NERO,.5,0,.6)}for(let i=2;i<6;i++)o.i.push(k,k+i-1,k+i)
}
// The dice of tempered glass: little blocks of two to five millimetres, most of them like polished metal, some dark and glossy, as broken glass looks in the light.
function* dadi(sacco,f,alto,S){
  let seed=S*1e3|0;const r=()=>{seed=seed*1664525+1013904223|0;return (seed>>>0)/4294967296},parti=[[],[],[]] // left door, right door, screen
  const metti=(k,x,z,n)=>{for(let j=0;j<n;j++){const X=x+(r()-.5)*.1,Z=z+(r()-.5)*.09,y=alto(X,Z);if(y>.55&&y<1.02)parti[k].push([X,y,Z])}}
  for(const s of [-1,1]){
    // along the sill, below the pane, and thinner towards the middle
    for(let z=-.5;z<.12;z+=.045){let x=0,h=-1;for(let q=.62;q<.84;q+=.03){const y=alto(s*q,z);if(y>h+.01){h=y;x=q}}if(h>.6)metti(s<0?0:1,s*x,z,5+(r()<.4))}
    for(let j=0;j<34;j++)metti(s<0?0:1,s*(.30+.42*sqrt(r())),-.62+.16*(r()-.5),1)
  }
  for(let j=0;j<54;j++)metti(2,-.6+1.2*r(),-.74-.14*r(),1)
  yield
  const o=new Foglio(),fine=[],a=new V(),q=new T.Quaternion(),e=new T.Euler(),corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],faces=[[7,6,2,3],[4,5,6,7],[1,0,3,2],[5,1,2,6],[0,4,7,3]],normals=[[0,1,0],[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]]
  for(const p of parti){
    const from=o.i.length
    for(const [x,y,z] of p.slice(0,110)){
      const h=.0012+.0016*r()*r(),mat=r()<.7?7:5,k=[h*(1+.5*r()),h*(.7+.5*r()),h*(1+.5*r())],c=corners.map(q=>[q[0]*(.8+.4*r()),q[1]*(.8+.4*r()),q[2]*(.8+.4*r())])
      q.setFromEuler(e.set((r()-.5)*.8,6.3*r(),(r()-.5)*.8))
      faces.forEach((g,i)=>{const at=o.quanti,n=a.set(...normals[i]).applyQuaternion(q).clone();for(const j of g){a.set(c[j][0]*k[0],c[j][1]*k[1],c[j][2]*k[2]).applyQuaternion(q);o.corner(x+a.x,y+k[1]*.9+a.y,z+a.z,n.x,n.y,n.z,a.x,a.z,mat,.9,0,1.05)}o.i.push(at,at+1,at+2,at,at+2,at+3)})
    }
    fine.push([from,o.i.length-from]);yield
  }
  if(!o.i.length)return
  const g=o.chiudi('Dice of glass'),all=g.index.array.slice(),mesh=sacco.veste(g,g.name,-14)
  // which panes have gone, one bit each: only their dice are drawn
  f.dadi={mesh,quanti:fine.map(q=>q[1]/30),scegli(a){let n=0;for(let k=0;k<3;k++)if(a&1<<k){g.index.array.set(all.subarray(fine[k][0],fine[k][0]+fine[k][1]),n);n+=fine[k][1]}g.setDrawRange(0,n);g.index.needsUpdate=true}}
}
// The warning on the screen of an electric car, where the brakes' temperatures and the distance stood (cockpit-dials.js, 960 by 360): the hub hides the middle
// of the lower edge from the driver, the rim the upper one.
export function avvisa(c,[title,...lines]){
  c.fillStyle='#07090b';c.fillRect(118,128,140,148);c.fillStyle='#f2a21c';c.fillRect(118,128,3,148)
  c.beginPath();c.moveTo(130,166);c.lineTo(146,138);c.lineTo(162,166);c.closePath();c.fill();c.fillStyle='#07090b';c.fillRect(144.4,147,3.2,9.5);c.fillRect(144.4,159,3.2,3.2)
  label(c,title,170,153,25,'#f7b63f',640,'left','',86);lines.forEach((t,i)=>label(c,t,130,196+30*i,18.5,'#f3e2c0',560,'left','',124))
}

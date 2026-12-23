// Birilli • skittles: what stands beside a real road and gives way. Mailboxes,
// signs, hydrants, picnic tables, fence bays, bales, pumpkins. forme.js has found
// them in the drawn meshes; when a car tears one off, its own triangles leave the
// mesh and fly on as a body with its weight and size, boards one by one, and what
// is soft bursts into what it is made of. Nothing runs until something breaks.
import * as T from 'three'
import {advance,ballistic,release} from './debris.js'
import {clamp,smooth} from './route.js'
import {foglie as autunno} from './schianto.js'
import {centro} from './quartiere.js'

const {abs,ceil,hypot,max,min,random:rnd}=Math
const V=T.Vector3,Q=T.Quaternion,MOST=30
const p0=new V(),v0=new V(),o0=new V(),up=new V(0,1,0),X=new V(1,0,0)
const arancio=[[.55,.16,.012],[.62,.21,.018],[.46,.12,.01],[.66,.42,.12],[.6,.48,.22]],stoppie=[[.46,.36,.16],[.55,.45,.22],[.38,.28,.11],[.3,.24,.1]]
const assi=[[.5,.37,.22],[.62,.48,.3],[.34,.24,.14]],petali=[[.62,.05,.12],[.8,.42,.05],[.72,.62,.1],[.5,.08,.32],[.12,.2,.05]],foglie=[[.12,.2,.05],[.2,.24,.06],[.5,.14,.04],[.16,.24,.07]]
const bianco=[[.86,.85,.8],[.8,.78,.7],[.7,.75,.82]],acqua=[[.8,.88,.92],[.7,.8,.86]]

// The triangles [a,b) of a mesh as a geometry of their own around the point c (world).
export function ritaglia(pezzi,c){
  const first=pezzi[0].mesh.geometry,names=Object.keys(first.attributes),parts=[]
  let nv=0,ni=0
  for(const {mesh,a,b,da} of pezzi){
    const g=mesh.geometry;if(mesh.material!==pezzi[0].mesh.material&&names.some(k=>!g.attributes[k]))continue
    const idx=g.index.array;let lo=1e9,hi=-1;for(let t=a;t<b;t++){const i=idx[t];if(i<lo)lo=i;if(i>hi)hi=i}
    if(hi<0)continue
    parts.push({mesh,a,b,da,lo,n:hi-lo+1,at:nv});nv+=hi-lo+1;ni+=b-a
  }
  if(!nv||nv>24000)return null
  const out=new T.BufferGeometry(),index=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let k=0
  for(const name of names){
    const s=first.attributes[name],w=s.itemSize,a=new s.array.constructor(nv*w)
    for(const p of parts){const v=p.mesh.geometry.attributes[name];if(v&&v.itemSize===w)a.set(v.array.subarray(p.lo*w,(p.lo+p.n)*w),p.at*w)}
    if(name==='nrm')for(let i=3;i<a.length;i+=4)a[i]=0 // (what flies is no level of detail any more, cambio.js)
    out.setAttribute(name,new T.BufferAttribute(a,w,s.normalized))
  }
  const pos=out.attributes.position.array
  for(const p of parts){
    const e=p.da??p.mesh.matrixWorld.elements,idx=p.mesh.geometry.index.array
    for(let i=p.at*3;i<(p.at+p.n)*3;i+=3){pos[i]+=e[12]-c.x;pos[i+1]+=e[13]-c.y;pos[i+2]+=e[14]-c.z}
    for(let t=p.a;t<p.b;t++)index[k++]=idx[t]-p.lo+p.at
  }
  out.setIndex(new T.BufferAttribute(index,1));return out
}
// Boards and posts one by one: triangles that follow each other and touch.
function assicelle(q){
  const out=[],grosso=q.pezzi.filter(p=>p.mesh.name==='detail')
  for(const {mesh,a,b} of grosso.length?grosso:q.pezzi.filter(p=>!p.da)){ // (the finer levels show the same boards again)
    const g=mesh.geometry,pos=g.attributes.position.array,idx=g.index.array;let r=null
    for(let t=a;t<b;t+=3){
      const i=idx[t]*3,j=idx[t+1]*3,k=idx[t+2]*3,x0=min(pos[i],pos[j],pos[k]),x1=max(pos[i],pos[j],pos[k]),y0=min(pos[i+1],pos[j+1],pos[k+1]),y1=max(pos[i+1],pos[j+1],pos[k+1]),z0=min(pos[i+2],pos[j+2],pos[k+2]),z1=max(pos[i+2],pos[j+2],pos[k+2]),e=.004
      if(!r||r.n>=12||x0>r.x1+e||x1<r.x0-e||y0>r.y1+e||y1<r.y0-e||z0>r.z1+e||z1<r.z0-e){r={mesh,a:t,b:t,n:0,x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9};out.push(r)}
      r.x0=min(r.x0,x0);r.x1=max(r.x1,x1);r.y0=min(r.y0,y0);r.y1=max(r.y1,y1);r.z0=min(r.z0,z0);r.z1=max(r.z1,z1);r.b=t+3;r.n++
    }
  }
  return out
}

// The triangles of a thing that are neither straw, leaves nor pumpkin.
function resti(o){
  const out=[]
  for(const {mesh,a,b,da} of o.pezzi){
    const g=mesh.geometry,i=g.attributes.info?.array,x=g.index.array;let r=null;if(!i)continue
    for(let t=a;t<b;t+=3){const c=i[x[t]*4];if(c===50||c===46||c===47)r=null;else if(r)r.b=t+3;else out.push(r={mesh,a:t,b:t+3,da})}
  }
  return out
}

export class Birilli{
  constructor(fx,solidi){
    this.fx=fx;this.solidi=solidi;this.attesa=[];this.volanti=[];this.rotti=[];this.getti=[]
    solidi.rompe=(o,s,hit)=>this.rompe(o,s,hit)
  }
  get mosso(){return this.attesa.length+this.getti.length>0||this.volanti.some(b=>!b.settled)}
  // From the physics step: the thing is off. It is drawn as such in the next frame.
  rompe(o,s,hit){
    const t=s.time
    // a heap of raked leaves goes up into the air, once, and is flat afterwards
    if(o.tipo==='mucchio'){
      if(hit.v<2.2)return
      o.gone=true;this.attesa.push({o,hit,soft:true});s.event?.('smash',{kind:'mucchio',what:'foglie',speed:hit.v,mass:3,x:this.pan(hit)});return
    }
    if(o.kind==='tree'||o.soffice||o.kind==='rock'){
      // saplings and shrubs whip back; they cost speed and give leaves
      if(t-(o.t??-9)<.35)return
      o.t=t;this.attesa.push({o,hit,soft:true});s.event?.('smash',{kind:o.tipo??o.kind,what:o.kind==='rock'?'pietra':'foglie',speed:hit.v,mass:4,x:this.pan(hit)});return
    }
    o.gone=true
    this.attesa.push({o,hit});s.event?.('smash',{kind:o.tipo??o.kind,what:o.what,speed:hit.v,mass:min(400,o.m),x:this.pan(hit)})
  }
  pan(hit){return clamp((hit.body?.[0]??0)*.6,-.8,.8)}
  // The third level (minuta, real-buildings.js), what one sees from the pavement only, is not read by forme.js: what of it lies in the box of a thing goes with it.
  finezze(o){
    if(o.fine||!o.pezzi)return;o.fine=true
    const w=this.fx.world,L=this.minuti??=((w?.realBuildings??w?.luoghi)?.userData.meshes??[]).filter(m=>m.name==='Close fittings'||m.name==='close'),r=(o.r??hypot(o.hx,o.hz))+.14
    for(const mesh of L){
      const g=mesh.geometry,pos=g.attributes.position.array,idx=g.index.array,q=mesh.ball,m=mesh.matrixWorld.elements,da=q?{12:centro.x,13:centro.y,14:centro.z}:{12:m[12],13:m[13],14:m[14]}
      const cerca=(a,b)=>{let i0=-1;for(let t=a;t<=b;t+=3){let si=false
        if(t<b){const i=idx[t]*3,x=pos[i]+da[12]-o.x,z=pos[i+2]+da[14]-o.z,y=pos[i+1]+da[13];si=x*x+z*z<r*r&&y>o.y0-.2&&y<o.y1+.2&&(!o.hx||abs(x*o.c+z*o.s)<o.hx+.14&&abs(z*o.c-x*o.s)<o.hz+.14)}
        if(si&&i0<0)i0=t;else if(!si&&i0>=0){o.pezzi.push({mesh,a:i0,b:t,da});i0=-1}}}
      if(q)for(let i=0;i<mesh.r.length;i++){if(hypot(q[4*i]-o.x,q[4*i+2]-o.z)<q[4*i+3]+r)cerca(mesh.at[i],mesh.at[i+1])}
      else{const s=g.boundingSphere;if(s&&hypot(s.center.x+da[12]-o.x,s.center.z+da[14]-o.z)<s.radius+r)cerca(0,idx.length)}
    }
  }
  // Out of the merged mesh; kept so that a new start puts it back.
  togli(o){
    const old=[]
    for(const {mesh,a,b} of o.pezzi??[]){const i=mesh.geometry.index;if(!i)continue;old.push({mesh,a,was:i.array.slice(a,b)});i.array.fill(i.array[a],a,b);i.addUpdateRange(a,b-a);i.needsUpdate=true}
    this.rotti.push({o,old})
  }
  lancia(pezzi,o,hit,k){
    // one body: middle, outline, weight
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9
    for(const {mesh,a,b,da} of pezzi){const g=mesh.geometry,pos=g.attributes.position.array,idx=g.index.array,e=da??mesh.matrixWorld.elements;for(let t=a;t<b;t++){const i=idx[t]*3,x=pos[i]+e[12],y=pos[i+1]+e[13],z=pos[i+2]+e[14];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}}
    if(!(x1>=x0))return
    const c=new V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),g=ritaglia(pezzi,c);if(!g)return
    const hx=(x1-x0)/2,hy=(y1-y0)/2,hz=(z1-z0)/2,src=pezzi[0].mesh,mesh=new T.Mesh(g,src.material)
    mesh.name='Knocked over • '+(o.tipo??o.kind);mesh.onBeforeRender=src.onBeforeRender;mesh.layers.mask=src.layers.mask;mesh.frustumCulled=false;mesh.position.copy(c)
    const contour=[];for(const a of [-1,1])for(const b of [-1,1])for(const d of [-1,1])contour.push(a*hx,b*hy,d*hz)
    const v=hit.v,share=1/(1+o.m/1500),R=max(.12,hypot(hx,hy,hz)),b={...ballistic(),q:new Q(),axis:new V(),contour:new Float32Array(contour),
      width:hx,length:hz,thickness:hy,gravity:9.81,drag:clamp(.9*R*R*4/max(1,o.m*k),.05,.9),elastic:o.what==='gomma'||o.what==='plastica'?.42:.26,friction:.55,finish:.3,life:1e9,age:0,big:true,mesh,
      chip:{at:new V(),normal:new V(),tangent:new V(),left:o.what==='ferro'?6:0,power:0,ready:.05}}
    b.p.copy(c)
    // which way it is thin: there it lies down flat in the end
    const ox=o.hx?min(hx,o.hx):hx,oz=o.hx?min(hz,o.hz):hz;if(hy>min(ox,oz))b.piatto=o.hx?(o.hx<o.hz?new V(o.c,0,o.s):new V(-o.s,0,o.c)):hx<hz?new V(1,0,0):new V(0,0,1)
    // The bumper meets it low: the foot is kicked along, the top turns back over the bonnet.
    // Struck far from its middle it turns more and flies less, as a rod does: a lamp post tips over, a mailbox goes ahead.
    const low=c.y-(hit.y??c.y),light=smooth(120,4,o.m*k),k2=R*R/3+.02,share2=share/(1+low*low/k2)
    b.v.set(hit.vx,0,hit.vz).multiplyScalar(share2*(.9+.42*light+.14*rnd()))
    b.v.x+=hit.nx*v*.12*light+(rnd()-.5)*(1+.1*v);b.v.z+=hit.nz*v*.12*light+(rnd()-.5)*(1+.1*v)
    b.v.y=(.7+.17*v*(.35+.65*light))*(.7+.7*rnd())
    const h=hypot(b.v.x,b.v.z)||1;b.axis.set(-b.v.z/h,(rnd()-.5)*.7,b.v.x/h).normalize()
    b.spin=clamp(v*share2*low/k2,-11,11)*(.75+.4*rnd())+(rnd()-.5)*(1+2*light)
    release(b,this.fx.distance??0,false)
    this.fx.stay.add(mesh);this.volanti.push(b)
    if(this.volanti.length>MOST){const q=this.volanti.shift();q.mesh.removeFromParent();q.mesh.geometry.dispose()}
  }
  mostra({o,hit,soft},s){
    const fx=this.fx,q=fx.vetri,time=fx.time,v=hit.v,f=smooth(2,26,v),g=o.g??o.y0,butta=(kind,n,spread,k,wild,lift,tint,scale=1)=>q.butta(time,kind,n,p0,spread,v0.set(hit.vx,hit.vy*.2,hit.vz).multiplyScalar(k),wild,lift,o0,up,tint,scale)
    p0.set(hit.x,max(g+.25,hit.y),hit.z);o0.set(hit.x,g+.01,hit.z)
    // the car wears it, a little
    if(!soft&&!hit.altri&&o.m>2.5&&v>5)fx.impact({point:hit.body,normal:[hit.nx,0,hit.nz],...this.nelCorpo(hit,s),deltaV:clamp(hit.dv*1.6,.5,5.5),speed:s.vel,closing:v,side:Math.sign(hit.body?.[0]||1),what:o.what,smash:true,solid:o,normalImpulse:hit.j,tangentImpulse:0,slipSpeed:0,energyJ:.5*o.m*v*v,critical:false})
    if(soft){
      if(o.kind==='rock'){butta('pietra',8+20*f,.3,.3,1.6,1.6,[[.4,.38,.35],[.3,.29,.27]]);return}
      if(o.tipo==='mucchio'){
        const r=o.r??hypot(o.hx,o.hz),n=clamp(1.1*r,.4,1.5);p0.set(o.x,g+.2,o.z);o0.set(o.x,g+.01,o.z)
        butta('foglia',(190+320*f)*n,1.7*r,.36,2.2+3*f,2.3+3.4*f,autunno);butta('foglia',(90+90*f)*n,1.5*r,.12,1.3+f,1+1.5*f,autunno,.9) // (these only tumble over)
        this.spiana(o,r);return
      }
      p0.y+=.35;butta('foglia',24+120*f,1.1,.45,2.2+2*f,1.6+1.6*f,foglie);return
    }
    const whole=1
    if(o.what==='zucca'){
      p0.set(o.x,(o.y0+o.y1)/2,o.z);const n=clamp(o.m/6,.5,3)
      butta('zucca',(26+34*f)*n,.32,.55,2.4+5*f,2+4.4*f,arancio);butta('zucca',(40*f+16)*n,.2,.62,3+6*f,2.4+5*f,[[.85,.66,.3],[.88,.75,.42]],.4)
      return
    }
    if(o.what==='paglia'){
      p0.set(o.x,(o.y0+o.y1)/2,o.z);const n=clamp(o.m/14,.6,2)
      butta('paglia',(230+330*f)*n,.9,.42,2.4+4*f,2+3.4*f,stoppie);this.nuvola(p0,s,.5+.5*f)
      // corn stalks go apart; what they were tied to, a lamp post, a fence, falls over in one piece. A bale stays a bale.
      if(o.tipo!=='balla'){const r=resti(o);if(r.length)this.lancia(r,{...o,what:'ferro',m:max(30,o.m)},hit,1);return}
      if(o.m<9&&v>9)return
    }else if(o.what==='fiore'){p0.set(o.x,(o.y0+o.y1)/2,o.z);butta('foglia',40+90*f,.4,.5,2.4+3*f,2+3*f,petali,.7);butta('pietra',14+16*f,.3,.5,2+3*f,1.4+2*f,[[.42,.16,.08],[.5,.21,.11]]);butta('terra',16+20*f,.3,.4,1.8,1.4,[[.06,.04,.03]]);return}
    else if(o.what==='legno')butta('scheggia',14+44*f,.5,.45,2+4.4*f,1.6+3*f,assi)
    else if(o.what==='vetro'){p0.set(o.x,(o.y0+o.y1)/2,o.z);butta('vetro',90+130*f,1,.4,1.8+3.4*f,1+2*f,[[.12,.16,.15],[.2,.25,.24]]);butta('scheggia',8+14*f,.8,.4,2+3*f,1.2+2*f,bianco)}
    else if(o.what==='pietra')butta('pietra',20+50*f,.4,.3,2+3*f,1.6+2.4*f,[[.42,.4,.37],[.33,.31,.29]])
    if(o.tipo==='cassetta'){p0.y+=.6;butta('foglia',9+10*f,.3,.5,2.4,2.6+1.6*f,bianco,1.5)} // the mail
    if(o.tipo==='idrante')this.getti.push({x:o.x,z:o.z,y:g+.06,from:time,to:time+11,debt:0})
    // clods where the post stood
    if(o.hold>120){p0.set(o.x,g+.05,o.z);butta('terra',10+30*f,.25,.25,1.6+2*f,1.4+2.4*f,[[.13,.085,.05],[.19,.13,.075],[.09,.065,.04]])}
    if(o.what==='legno'&&(o.tipo==='recinto'||o.tipo==='mobile'||o.m>40)){
      const list=assicelle(o).filter(e=>max(e.x1-e.x0,e.y1-e.y0,e.z1-e.z0)>.3).sort((a,b)=>(b.x1-b.x0+b.y1-b.y0+b.z1-b.z0)-(a.x1-a.x0+a.y1-a.y0+a.z1-a.z0)),n=min(list.length,v>7?7:4)
      if(n>1){for(let i=0;i<n;i++)this.lancia([list[i]],o,hit,1/n);return}
    }
    this.lancia(o.pezzi,o,hit,whole)
  }
  // What is left of a heap: its core goes, its skin and the leaves on it (real-siepi.js) lie down on the ground.
  spiana(o,r){
    this.togli(o);const rotto=this.rotti.at(-1),R=(1.5*r+.2)**2,g=o.g??o.y0
    for(const {mesh} of this.fx.fonti?.()??[]){
      const h=mesh.userData.siepi??=mesh.children.find(m=>m.name==='Shrubs and hedges')??0;if(!h)continue
      const G=h.geometry,b=G.boundingSphere,e=h.matrixWorld.elements,x=o.x-e[12],z=o.z-e[14];if(hypot(b.center.x-x,b.center.z-z)>b.radius+2)continue
      const at=G.attributes.position,p=at.array,uv=G.attributes.uv.array,kind=G.attributes.info.array,w=G.attributes.info.itemSize,y0=g-e[13];let from=-1,to=0
      // (skin: U round 40; the leaves on it do not bend in the wind. A heap lies in one piece in the buffer)
      for(let i=0,j=0;i<p.length&&(from<0||i<to+9000);i+=3,j++){
        const u=p[i]-x,v=p[i+2]-z;if(u*u+v*v>R||uv[2*j]<30&&kind[w*j+1]>16)continue
        const y=p[i+1]-y0;if(y<.03||y>.8)continue
        if(from<0){from=i;rotto.piano={at,from,was:null,all:p.slice(i,min(p.length,i+30000))}}
        to=i+3;p[i+1]-=(y-.03)*.88
      }
      if(from<0)continue
      const m=rotto.piano;m.was=m.all.slice(0,to-from);m.all=null
      at.addUpdateRange(from,to-from);at.needsUpdate=true;return
    }
  }
  // The world normal of a blow in the frame of the car.
  nelCorpo(hit,s){const b=s.volo;if(!b)return {};const n=p1.set(hit.nx,hit.ny||0,hit.nz).applyQuaternion(q1.copy(b.q).conjugate());return {normal:[n.x,n.y,n.z]}}
  nuvola(at,s,k){
    const fx=this.fx;for(let i=0;i<3;i++){const c=fx.cloud(at,v0.set((rnd()-.5)*3+s.lat*.1,1+rnd()*1.4,(rnd()-.5)*3),.5+.5*rnd()*k,1.1+rnd(),0,-1,.22*k,false,.03*i);c.gravity=-.1;c.drag=2.2;c.kind='polvere'}
  }
  step(s,dt,field){
    // (first cut out of the mesh what flies, then empty the place: the other way round everything that broke was gone)
    if(this.attesa.length){for(const e of this.attesa){if(!e.soft)this.finezze(e.o);this.mostra(e,s);if(!e.soft)this.togli(e.o)}this.attesa.length=0}
    if(dt<=0)return
    for(const b of this.volanti){
      if(b.settled)continue
      b.age+=dt;advance(b,dt,field)
      if(b.age>=b.life||b.age>12)b.settled=true
      b.mesh.quaternion.copy(b.q);b.mesh.position.copy(b.p)
    }
    // a hydrant that lost its head: a column of water for some seconds
    for(let i=this.getti.length-1;i>=0;i--){
      const w=this.getti[i],age=this.fx.time-w.from,k=smooth(0,.25,age)*(1-smooth(6,11,age));if(age>11||age<0){this.getti.splice(i,1);continue}
      if(!this.spruzzo){this.spruzzo=this.fx.vetri.altro(700);this.fx.stay.add(this.spruzzo.mesh)}
      w.debt+=dt*34;let n=0
      while(w.debt>=1){
        w.debt--;n++
        p0.set(w.x+(rnd()-.5)*.12,w.y,w.z+(rnd()-.5)*.12);v0.set((rnd()-.5)*1.1,(7.5+2.5*rnd())*k,(rnd()-.5)*1.1)
        const c=this.fx.cloud(p0,v0,.3+.3*rnd(),.9+.5*rnd(),0,0,.3*k);c.gravity=6.5;c.drag=.5;c.kind='acqua'
      }
      w.gocce=(w.gocce||0)+dt*400*k
      if(w.gocce>=1){p0.set(w.x,w.y,w.z);this.spruzzo.butta(this.fx.time,'acqua',Math.floor(w.gocce),p0,.14,v0.set(0,8.6*k,0),1.7,1.4,o0.set(w.x,w.y-.05,w.z),up,acqua);w.gocce%=1}
    }
    this.spruzzo?.update(this.fx.time)
  }
  restore(){
    for(const b of this.volanti){b.mesh.removeFromParent();b.mesh.geometry.dispose()}
    for(const {o,old,piano} of this.rotti){o.gone=false;if(piano?.was){const {at,from,was}=piano;at.array.set(was,from);at.addUpdateRange(from,was.length);at.needsUpdate=true}for(const {mesh,a,was} of old){const i=mesh.geometry.index;if(!i)continue;i.array.set(was,a);i.addUpdateRange(a,was.length);i.needsUpdate=true}}
    this.spruzzo?.clear()
    this.volanti.length=this.rotti.length=this.attesa.length=this.getti.length=0
  }
}
const p1=new V(),q1=new Q()
export {X,abs,ceil}

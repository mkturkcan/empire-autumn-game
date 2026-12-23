// Schianto • what a crash on a real road throws about, by what was hit. Steel on
// steel sparks where it scrapes, lamps and windows burst into dice, a stone wall
// gives dust and grit, a tree splinters and drops its leaves, the ground flies
// up as clods. No petrol fireball: the radiator goes, steam stands over the
// bonnet and the coolant runs out on the road. Fire comes rarely, small and late.
import * as T from 'three'
import {smooth,TAU} from './route.js'

const {abs,cos,hypot,min,round,sin}=Math
const V=T.Vector3
const p=new V(),v=new V(),w=new V(),o=new V()
const chiaro=[.085,.1,.1],ambra=[.11,.032,.003],rosso=[.09,.004,.004],nero=[.018,.019,.021],argento=[.09,.093,.1]
// a splinter of paint shows its colour on one side and the primer on the other. (Squared: a dark green stays
// dark in the sun; a plain share of it lay on the road as mint.)
const lacca=c=>[[c.r*c.r*.75,c.g*c.g*.75,c.b*c.b*.75],[c.r*c.r*.42,c.g*c.g*.42,c.b*c.b*.42],nero,[.085,.083,.08],[.05,.05,.052]]
const sasso=[[.42,.4,.37],[.33,.31,.29],[.52,.49,.44]],legno=[[.42,.3,.17],[.33,.225,.125],[.17,.115,.07],[.1,.075,.055]],zolla=[[.13,.085,.05],[.19,.13,.075],[.09,.065,.04],[.16,.15,.05]]
export const foglie=[[.36,.095,.018],[.43,.2,.025],[.3,.04,.018],[.44,.31,.05],[.2,.095,.035]]

// Dust in the colour of the ground or the stone (crash-shaders.js reads a soot
// below zero as dust: -1 earth, -2 stone, -3 the white powder of an airbag).
export function polvere(fx,at,base,n,along,up,kind,strength,count,wall=false){
  const r=fx.rng;count=Math.ceil(count*(fx.quota??1))
  for(let i=0;i<count;i++){
    const a=r()*TAU,out=(1.2+4.2*strength)*(.3+r())
    p.copy(at).addScaledVector(along,(r()-.5)*(.5+strength)).addScaledVector(up,.1+r()*.3).addScaledVector(n,-r()*.25)
    v.copy(base).multiplyScalar(.1+.3*r()).addScaledVector(along,cos(a)*out).addScaledVector(n,-abs(sin(a))*out*.55).addScaledVector(up,.5+r()*(1+1.6*strength))
    const c=fx.cloud(p,v,(.42+.85*r())*(.55+.75*strength),1.1+1.5*r()+strength,0,kind,(.2+.3*strength)*(.7+.5*r()),false,r()*.06)
    c.gravity=-.12;c.drag=2.3;c.kind='polvere';if(wall)piano(c,at,n)
  }
}
// Glass dust: what is left of a pane or a lamp when the dice are out of it. A few small white puffs, thrown out with them, gone in less than a second.
export function polline(fx,at,base,n,count,opacity,wide){
  const r=fx.rng;count=Math.ceil(count*(fx.quota??1))
  for(let i=0;i<count&&fx.plumes.active.length<fx.plumes.capacity-8;i++){
    p.copy(at);p.x+=(r()-.5)*wide;p.y+=(r()-.5)*.3;p.z+=(r()-.5)*wide
    v.copy(base).multiplyScalar(.45+.2*r()).addScaledVector(n,.5+1.4*r());v.y+=.3+.7*r()
    const c=fx.cloud(p,v,.2+.26*r(),.45+.45*r(),0,-3,opacity*(.6+.6*r()),false,r()*.03);c.gravity=.4;c.drag=3.1;c.kind='polvere'
  }
}
// The face of a rail or a wall through the point at, n into it: dust thins out towards it.
function piano(c,at,n){c.piano=true;c.qx=-n.x;c.qz=-n.z;c.qa=Math.atan2(-n.z,-n.x);c.qo=at.x*c.qx+at.z*c.qz}
function dietro(e,k){return w.copy(e.v).multiplyScalar(k)}

export function schianto(fx,e,hit,f,dv,otherE){
  const {n,along,u}=e,g=fx.ground,time=fx.time,q=fx.vetri,r=fx.rng,force=smooth(1.5,20,dv),end=abs(f.nz),slide=hit.scrape?1:0
  const paint=e.car.params.paintRGB.value,scaglie=lacca(paint),colore=scaglie[1],what=hit.what??(hit.traffic?'auto':'ferro')
  o.copy(g.origin)
  const lancia=(kind,count,spread,speed,wild,lift,tint,scale)=>{p.copy(e.p).addScaledVector(n,-.06);q.butta(time,kind,count,p,spread,speed,wild,lift,o,g.up,tint,scale)}
  if(dv>1.6&&!hit.ground){
    lancia('vernice',(6+46*force)*(slide?1.4:1),.7,dietro(e,.45),1.6+5*force,1+2.4*force,[...scaglie,argento])
    if(dv>3.6)lancia('plastica',8+60*force,.9,dietro(e,.5),1.8+6*force,1.2+3*force,[nero,nero,nero,colore])
    // lamps stand at the corners of the car
    if(end>.4&&dv>3){
      const lamps=f.pz<0?[chiaro,chiaro,chiaro,ambra]:[rosso,rosso,chiaro,ambra]
      lancia('lente',14+90*force,.9,dietro(e,.55),2.2+6.4*force,1.6+3*force,lamps)
    }
  }
  if(otherE&&dv>3){
    const c=otherE.car.params.paintRGB.value;p.copy(e.p)
    q.butta(time,'vernice',6+30*force,p,.8,w.copy(otherE.v).multiplyScalar(.45),1.6+5*force,1+2.4*force,o,g.up,lacca(c))
    q.butta(time,'lente',10+50*force,p,.9,w.copy(otherE.v).multiplyScalar(.5),2.2+6*force,1.6+3*force,o,g.up,abs(otherE.contact.nz)>.4?otherE.contact.pz<0?[chiaro,ambra]:[rosso,rosso,ambra]:[chiaro,nero])
  }
  if(dv>6.5&&end>.4&&!hit.ground)polline(fx,e.p,e.v,n,1+3*force,.1+.12*force,.9)
  if(what==='pietra'){
    lancia('pietra',14+80*force,.5,dietro(e,.3),2+5*force,1.6+3.4*force,sasso)
    polvere(fx,e.p,e.v,n,along,u,-2.2,force,round(2+7*force),true)
  }else if(what==='legno'){
    lancia('scheggia',8+46*force,.45,dietro(e,.35),2+5*force,1.4+3*force,legno)
    polvere(fx,e.p,e.v,n,along,u,-1,force*.7,round(1+4*force))
    // the tree shakes: what hangs loose in October comes down
    if(hit.solid?.kind==='tree'&&dv>3){
      p.copy(e.p).addScaledVector(u,3.4+2*r()).addScaledVector(n,.4)
      q.butta(time,'foglia',50+190*force,p,4.6,v.set(0,0,0),2.2,.9,o,g.up,foglie)
      p.y+=2.4;q.butta(time+.25,'foglia',30+120*force,p,6,v,2.2,.5,o,g.up,foglie)
    }
  }else if(hit.ground){
    const hard=what==='road'
    if(hard){lancia('vernice',6+30*force,.6,dietro(e,.7),1.4+2*force,.8+1.4*force,[colore,nero])}
    else{
      lancia(what==='rock'?'pietra':'terra',20+110*force,.9,dietro(e,.5),1.6+4*force,1.4+4.6*force,what==='rock'?sasso:zolla)
      lancia('foglia',16+80*force,1.6,dietro(e,.35),2.4+2*force,1.8+2*force,foglie)
      polvere(fx,e.p,e.v,n,along,u,-1,force,round(2+6*force))
    }
  }else if(what==='auto'&&dv>5||what==='ferro'&&dv>6)polvere(fx,e.p,e.v,n,along,u,-2,force*.5,round(1+3*force),what==='ferro'&&!hit.traffic)
  // Leaves lie at the edge of every road in October.
  if(!hit.ground&&dv>5){p.copy(e.p).addScaledVector(u,-.35);q.butta(time,'foglia',12+50*force,p,1.8,dietro(e,.3),3+3*force,1.4+1.8*force,o,g.up,foglie)}
  // The radiator: a hiss of steam from the crushed front, then a dark pool.
  if(f.pz< -1.2&&f.nz< -.35&&dv>8.5&&!hit.ground)fx.acqua={left:9+22*force,first:3+4*force,power:smooth(7,20,dv),px:f.px*.4,pz:f.pz+.5,debt:0,pool:null}
  // Powder of the airbags drifts out of the cabin.
  if(dv>14&&!hit.ground)for(let i=0;i<3;i++){
    p.set((i-1)*.5,1.02,-.05+.2*r()).applyMatrix4(e.car.shell.matrixWorld)
    const c=fx.cloud(p,v.copy(e.v).multiplyScalar(.2).addScaledVector(u,.35),.34+.2*r(),1.5+r(),0,-3,.16,false,.05+.06*i);c.gravity=-.1;c.drag=2;c.kind='polvere'
  }
}

// Along a rail or a wall: a line of sparks low over the road, or dust and grit.
export function striscio(fx,e,s,dt){
  const hit=s.contact,what=hit.what??(hit.traffic?'auto':'ferro'),speed=min(45,hypot(s.vel,s.sideVel)),k=s.scrape*min(.05,dt)*speed
  const debt=fx.striscia=(fx.striscia||0)+k,q=fx.vetri,g=fx.ground;o.copy(g.origin)
  if(debt<.12)return
  fx.striscia=0
  const paint=e.car.params.paintRGB.value
  p.copy(e.p)
  if(what==='pietra'){
    q.butta(fx.time,'pietra',2+debt*7,p,.3,dietro(e,.5),1.6,1.6,o,g.up,sasso)
    polvere(fx,e.p,e.v,e.n,e.along,e.u,-2.2,.22,1,true)
  }else if(what==='legno')q.butta(fx.time,'scheggia',2+debt*6,p,.3,dietro(e,.5),1.4,1.5,o,g.up,legno)
  else if(hit.ground&&what!=='road'){q.butta(fx.time,'terra',4+debt*16,p,.5,dietro(e,.5),1.6,2.2,o,g.up,zolla);q.butta(fx.time,'foglia',2+debt*7,p,.8,dietro(e,.35),1.8,1.6,o,g.up,foglie);polvere(fx,e.p,e.v,e.n,e.along,e.u,-1,.3,1)}
  q.butta(fx.time,'vernice',1+debt*3,p,.3,dietro(e,.6),1.2,1,o,g.up,[...lacca(paint),argento])
  // the lacquer goes up as dust, and the wind of the car takes the leaves along the foot of the rail
  if(what!=='pietra'&&!hit.ground){
    fx.polverina=(fx.polverina||0)+debt
    if(fx.polverina>.55){
      fx.polverina=0;const r=fx.rng
      p.copy(e.p).addScaledVector(e.u,-.05+.2*r());v.copy(e.v).multiplyScalar(.28+.3*r()).addScaledVector(e.u,.5+.9*r()).addScaledVector(e.n,-.5-.8*r())
      const c=fx.cloud(p,v,.26+.32*r(),.8+.8*r(),0,-2,.13+.08*r());c.gravity=-.12;c.drag=2.6;c.kind='polvere';if(!hit.traffic)piano(c,e.p,e.n)
    }
    p.copy(o).addScaledVector(e.n,.35);q.butta(fx.time,'foglia',1+debt*9,p,1.3,dietro(e,.34),2,1.9,o,g.up,foglie)
  }
}

// Steam from the split radiator, and the pool under it once the car stands.
const testa=new V(),giu=new V()
export function radiatore(fx,car,s,dt){
  const a=fx.acqua;if(!a||dt<=0)return
  a.left-=dt;a.first=(a.first??a.left)-dt
  // It blows off for some seconds and then goes on simmering: a thin plume over the wreck.
  const r=fx.rng,moving=smooth(3,22,abs(s.vel||0)),fade=smooth(0,4,a.left)*(.34+.66*smooth(0,2.5,a.first))
  car.shell.updateWorldMatrix(true,false)
  testa.set(a.px,.62,a.pz).applyMatrix4(car.shell.matrixWorld)
  // Two kinds: thin jets out of the gap of the bonnet, and the veils they turn into, which the wind draws out.
  // (a car that still rolls leaves a trail: many thin long veils. Few thick ones hung over the road as single balls.)
  a.debt+=dt*(19+30*moving)*(.4+.6*a.power)*(.25+.75*fade)*(a.left>0?1:0)*(fx.quota??1)
  while(a.debt>=1){
    a.debt--
    const jet=r()<.4*smooth(0,1.5,a.first),out=(r()-.5)*1.1
    p.copy(testa).addScaledVector(giu.setFromMatrixColumn(car.shell.matrixWorld,0),out);p.y+=r()*.12
    v.set((r()-.5)*.9,(jet?2.5+1.7*r():1+r())*(.6+.4*a.power),(r()-.5)*.9).addScaledVector(giu,out*.8)
    const c=fx.cloud(p,v,(jet?.2+.16*r():.42+.4*r())*(.75+.45*a.power),(jet?.55+.4*r():1.5+1.1*r())*(1-.4*moving),0,0,((jet?.27:.12)+.11*a.power)*(1-.6*moving)*fade)
    c.gravity=-1.25;c.drag=1.6;c.kind='vapore';c.aspect=(jet?2+r():1.35+.9*r())*(1-.62*moving);if(moving>.05)c.radius*=1+.9*moving;c.spin*=.25;c.angle*=.5
    // its soot below -4 says steam, and behind the point which way the wind draws it (crash-shaders.js)
    c.soot=-4-(Math.atan2(c.wx,c.wz)/TAU+1)%1*.99
  }
  if(!a.pool&&abs(s.vel||0)<4&&(!s.volo||s.volo.grounded>2)){
    giu.copy(testa);fx.ground.locate(giu,s.d)
    const g=fx.ground
    if(g.road)fx.pozze.push(a.pool={origin:g.origin.clone(),east:g.east.clone(),north:g.north.clone(),l:g.l,size:.12,most:.5+.55*a.power,born:fx.time})
    if(fx.pozze.length>3)fx.pozze.shift()
    a.pool??={size:9,most:0}
  }
  if(a.left<=0)fx.acqua=null
}
// Pools of coolant grow for some seconds and dry in a minute (ground batch).
export function pozze(fx,data,i){
  for(let k=fx.pozze.length-1;k>=0;k--){
    const q=fx.pozze[k],age=fx.time-q.born
    if(age>70||age<0){fx.pozze.splice(k,1);continue}
    const size=q.most*(1-.82*Math.exp(-age*.34)),dark=.8*(1-smooth(48,70,age))*smooth(0,.8,age)
    q.origin.toArray(data,i);data[i+1]+=.007;data[i+3]=size
    q.east.toArray(data,i+4);data[i+7]=size*1.35
    q.north.toArray(data,i+8);data[i+11]=q.l*0
    data[i+12]=0;data[i+13]=dark;i+=14
  }
  return i
}

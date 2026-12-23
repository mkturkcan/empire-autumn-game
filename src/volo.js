// Volo • what the wind takes off the trees of the real roads: leaves, twigs in a
// storm, loads of snow in winter (Scrollo, below). The gust that bends a crown
// (vento.js) also tears leaves off it: off that tree, in that moment, few in light
// air, many in a squall. They take the way of the air they are in, slower the
// deeper they get under the crowns; a maple or oak leaf rocks and glides, birch and
// beech tumble about their long axis. They come down on the ground as it is
// drawn (prato.js), are swept along it for a while and lie still. And of those that
// lie on a dry road the front of a gust takes some along: they run, hop and roll a
// few metres before it (run_).
//
// The processor throws a leaf once: where from, when, and three points of its way
// through the air, for the wind to come is known. All the rest is a function of
// the clock on the card, so a picture can be taken at any moment and nothing jumps.
import * as T from 'three'
import {common} from './light.js'
import {real,roadPoint,PAVE} from './route.js'
import {foldedBlade} from './leaf-blade.js'
import {sagome,aria,LARGHE} from './foglie.js'
import {vento,ventoGLSL} from './vento.js'
import {luceGLSL} from './neve.js'

const {sin,cos,sqrt,hypot,min,max,floor,abs,exp,PI}=Math,CAP=6000,REACH=78,WORDS=16
const HALF=[17,17.4,20.3] // heights of the crowns: oak and beech, maples, birch and aspen
// how many leaves at most, by the budget for plants (fidelity.js)
const quota=plants=>{const p=min(1,plants);return min(CAP,max(120,2600*p+3400*max(0,2*p-1)))} // (a light game keeps its few)
// pigments, linear: maples run from olive through gold and orange to scarlet
const ACERO=[[.3,.25,.05],[.5,.33,.045],[.52,.19,.03],[.34,.035,.02]],ORO=[.5,.35,.055],QUERCIA=[.27,.125,.05],FAGGIO=[.43,.25,.075]
function dice(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// the ground as it is drawn: the fine survey round the car, the wide one behind it
const suoloGLSL=/*glsl*/`
uniform vec4 frame,frameF;
uniform sampler2D capN,capF;
float suolo(vec2 p,float none){
  vec2 f=vec2(p.x-frameF.x,frameF.y-p.y)*frameF.z+.5;
  if(max(abs(f.x-.5),abs(f.y-.5))>.495)return none;
  // (g below 1: the road, or nothing at all where the height is 0 too, prato.js)
  vec4 a=textureLod(capF,f,0.);float y=a.g<1.&&a.r==0.?none:a.r;
  vec2 q=vec2(p.x-frame.x,frame.y-p.y)*frame.z+.5;float rim=max(abs(q.x-.5),abs(q.y-.5));
  if(rim<.49){vec4 g=textureLod(capN,q,0.);if(g.g>=1.||g.r!=0.)y=mix(g.r,y,smoothstep(.45,.49,rim));}
  return y;
}
`
const vertex=/*glsl*/`
attribute vec4 nato,sorte,via,tinta;
${ventoGLSL}
${suoloGLSL}
varying vec3 P,C,N;
varying vec3 blade;
const float LARGO[8]=float[8](${LARGHE.map(x=>x.toFixed(3)).join()});
void main(){
  gl_Position=vec4(3.,3.,3.,1.);P=C=N=blade=vec3(0.);
  // nato: place and moment it let go; sorte: seconds in the air, metres per second
  // it sinks, chance, size; via: its way after a half and the whole of that time;
  // tinta: pigment and outline
  float age=mod(ventoNow()-nato.w+1024.,2048.)-1024.,life=sorte.x,s=sorte.z;
  float lie=life+3.+9.*fract(s*7.7);
  if(age<=0.||age>=lie+1.5)return;
  float k=min(1.,age/life);
  // (it takes a moment until the air has it)
  float w=max(0.,age-.3*(1.-exp(-age*3.3)))/max(age,1e-3)*k;
  vec2 way=via.xy*(4.*w*(1.-w))+via.zw*(w*(2.*w-1.));
  float ph=6.2831853*fract(s*91.7),f=.7+.6*fract(s*5.13),q=6.2831853*f*age+ph,wild=1.-k;
  vec2 to=vec2(cos(ph*3.),sin(ph*3.));
  bool rolls=fract(s*17.3)<(tinta.w>1.5&&tinta.w<3.5?.75:.25);
  vec3 p=nato.xyz+vec3(way.x,-sorte.y*age,way.y);
  // a strong gust lifts every other one first: it comes down farther off
  if(sorte.y>0.&&tinta.w<7.5){float run=length(via.zw)/life;p.y+=min(5.5,.05*run*run)*max(0.,2.*fract(s*31.7)-.7)*sin(3.1416*k);}
  p.xz+=to*(rolls?.12*sin(q*.6):(.14+.2*fract(s*9.7))*sin(q))+vec2(sin(.83*age+ph*5.),sin(1.17*age+ph*7.))*(.45*min(1.,age*.5));
  p.y+=rolls?0.:.07*cos(2.*q);
  bool elica=tinta.w>13.5;if(elica){rolls=true;p.xz=nato.xz+way+to*.06*sin(q*.6);} // a maple key
  float floor_=suolo(p.xz,nato.y-40.),h=p.y-floor_,down;
  if(sorte.y<0.){rolls=true;h=-sorte.y*abs(sin(q*.8))*(1.-k*k);p.y=floor_+h;} // it runs over the road in hops
  down=smoothstep(sorte.y<0.?.1:.3,.02,h);
  p.y=max(p.y,floor_+.012);
  float d=distance(p,cameraPosition),size=sorte.w*smoothstep(0.,.25,age)*(1.-smoothstep(lie,lie+1.5,age))*(1.-smoothstep(${(REACH*.72).toFixed(1)},${REACH.toFixed(1)},d))*smoothstep(.35,.9,d);
  if(size<.004)return;
  // Attitude: rocking it stands steep at the ends of its swing, rolling it goes over
  // and over. Lying on the ground it is flat.
  float yaw=ph*2.+age*(rolls?.5:1.3)*(fract(s*3.3)-.5)*2.5*(1.-down);
  vec3 l=vec3(cos(yaw),0.,sin(yaw)),up=vec3(0.,1.,0.),side=cross(l,up),n;
  float a=rolls?6.2831853*(1.6+1.9*fract(s*23.1))*age+ph:1.15*cos(q);
  n=rolls?up*cos(a)+side*sin(a):normalize(up*cos(a)+vec3(to.x,0.,to.y)*sin(a));
  n=normalize(mix(n,up,down));if(dot(n,n)<.5)n=up;
  l=normalize(l-n*dot(l,n)+1e-4);side=cross(n,l);
  vec3 o=position;o.y*=mix(1.4,.35,down);
  if(elica){
    // it spins about its nut, the wing a little raised, and that is what holds it up
    float g=(fract(s*3.3)<.5?33.:-33.)*(.8+.4*fract(s*23.1))*min(age,life)+ph;
    l=normalize(vec3(cos(g),.3*(1.-down),sin(g)));side=normalize(cross(l,up));n=cross(side,l);o.z+=.36;o.y*=.3;
  }
  P=p+(side*o.x+n*o.y+l*o.z)*size;
  N=normalize(side*normal.x+n*normal.y+l*normal.z);
  C=tinta.rgb;blade=vec3(((uv.x-.5)*LARGO[min(7,int(tinta.w))]*1.4286+tinta.w+.5)/8.,(uv.y+.3)/1.4,down>.99&&age>life?1.:0.);
  if(tinta.w>7.5)blade.xy=vec2(tinta.w-6.+uv.x*.999,uv.y);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
// Leaves are cut out as in foglie.js. A twig is three shoots with a leaf each, a
// maple key a nut with one papery wing, straight in front, round behind.
const fragment=common+aria.replace(`vec4 a=texture2D(sagome,blade.xy);`,`vec4 a;bool legno=false;
  if(blade.x>1.5){
    float kind=floor(blade.x)-2.,e=1e3;vec2 q=vec2(fract(blade.x)-.5,blade.y);a=vec4(0.);
    if(kind>5.5){
      float x=q.x+.15,w=.36*smoothstep(.04,.6,q.y)*sqrt(max(0.,1.-sq(max(0.,(q.y-.6)/.38)))),nut=length((q-vec2(-.06,.13))/vec2(.13,.12));
      e=1.;legno=nut<1.;a=vec4(legno||x>0.&&x<w?1.:0.,x<.03?1.:.7*smoothstep(.3,.5,abs(fract(q.y*11.-x*9.)-.5)),1.,1.);
    }else for(int i=0;i<3;i++){
      float j=float(i),y0=.12+.2*j,g=j<.5?1.05:j<1.5?-.85:.18;vec2 d=vec2(sin(g),cos(g)),r=q-vec2(0.,y0);
      r.x-=.05*sin(q.y*7.);float along=clamp(dot(r,d),0.,.2);e=min(e,length(r-d*along)-.006);
      r-=d*.16;r=vec2(r.x*d.y-r.y*d.x,dot(r,d))/(.36-.05*j);
      if(abs(r.x)<.69&&r.y>-.28&&r.y<1.08){vec4 b=textureLod(sagome,vec2((r.x/1.4+kind+.5)/8.,(r.y+.3)/1.4),1.);if(b.r>a.r)a=b;}
    }
    if(kind<5.5){q.x-=.05*sin(q.y*7.);e=min(e,abs(q.x)-.011*(1.1-q.y)+step(.72,q.y));}
    if(e<0.&&a.r<.5){legno=true;a=vec4(1.,0.,1.,1.);}
  }else a=texture2D(sagome,blade.xy);`)
  .replace(`vec3 rho=C*(.74+.52*t.r);`,`vec3 rho=(legno?vec3(.085,.066,.05):C)*(.74+.52*t.r);`)

// The trees within reach, looked up twice a second. The best picture draws crowns out to 230 m: of the thousands
// in the lists one in ten stands near enough, and drawing lots among all of them left the air empty.
const vicini=(o,ids,S,c,now)=>{
  if(abs(now-o.t)<.5&&hypot(c.x-o.x,c.z-o.z)<8)return
  const L=o.list,R=(REACH+8)**2;let m=0;o.t=now;o.x=c.x;o.z=c.z
  for(let j=0;j<ids.length;j++)for(let i=0,q=12,s=S[ids[j]],e=s.instanceMatrix.array;i<s.count&&m<L.length;i++,q+=16)if((e[q]-c.x)**2+(e[q+2]-c.z)**2<R)L[m++]=j<<20|i
  o.many=m
}
export class Volo{
  // near, far: maps and frames of the two ground surveys (prato.js); nature: its trees
  constructor(u,near,far,nature){
    this.u=u;this.nature=nature
    const b=foldedBlade(1),g=new T.InstancedBufferGeometry();g.setIndex(b.index);for(const k of ['position','normal','uv'])g.setAttribute(k,b.attributes[k])
    this.data=new Float32Array(CAP*WORDS);this.data.fill(-1e6)
    const I=this.buffer=new T.InstancedInterleavedBuffer(this.data,WORDS,1);I.setUsage(T.DynamicDrawUsage)
    ;['nato','sorte','via','tinta'].forEach((k,i)=>g.setAttribute(k,new T.InterleavedBufferAttribute(I,4,4*i)))
    g.instanceCount=0
    const m=this.mesh=new T.Mesh(g,new T.ShaderMaterial({name:'Volo',vertexShader:'uniform float clock;'+vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{...u,sagome:{value:sagome()},capN:near.capM,capF:far.capM,frame:near.frame,frameF:far.frame}}))
    m.name='Volo • leaves in the air';m.frustumCulled=false;m.matrixAutoUpdate=false;m.layers.set(7);m.renderOrder=12
    this.end=new Float32Array(CAP).fill(-1);this.cursor=0;this.r=dice(1);this.last=-1;this.cx=this.cz=this.trees=0;this.range={start:0,count:0}
    this.focus=new T.Vector3();this.spot=new T.Vector3();this.owedRun=0;this.near={list:new Uint32Array(4096),many:0,t:-1e9,x:0,z:0}
  }
  // One leaf into place i, from a tree that has been drawn; false if the air there is too quiet.
  // fresh: any tree, any age (a cut); away: only trees that have just come in sight.
  throw_(i,now,cam,dry,fresh,away){
    const r=this.r,S=this.nature.sets,ids=Volo.ids,V=this.near;if(!V.many)return false
    const g=V.list[floor(r()*V.many)],k=g>>>20,n=g&1048575;if(n>=S[ids[k]].count)return false // (the lists are sorted anew while one drives)
    const e=S[ids[k]].instanceMatrix.array,o=16*n,slot=ids[k]%18,x=e[o+12],y=e[o+13],z=e[o+14],sc=hypot(e[o+4],e[o+5],e[o+6]);let code=e[o+11]
    if(code>.5)code--
    if(code*17.7778>=7)return false // (its leaves are down already)
    const H=HALF[slot]*sc,sink=(slot===0?1.35:slot===1?1.15:.92)*(.8+.45*r())*(1+.5*(1-dry)),up=.38+.55*r(),h=H*up,R=(slot===2?.13:.27)*H*sqrt(r())*(1.15-.6*abs(up-.6)),t=2*PI*r(),x0=x+R*cos(t),z0=z+R*sin(t),life=h/sink
    // Close to the eye a leaf starts on its tree; farther out it may be on its way.
    const far=hypot(x0-cam.x,z0-cam.z);if(away&&far<44||far>REACH)return false
    const back=fresh||away?r()*(life+7):0,t0=now-back
    const a=vento.at(x0,z0,false,-back),U=a.speed
    // (at the height of the fall 12 m/s tear off four hundred a second within sight, two or three from every tree,
    // 6 m/s sixty, 3 m/s ten)
    if(r()>.6*min(1.3,max(0,(U-1.2)/15))**2.4*(.6+.4*dry)+.003)return false
    // the way: in the crown the full wind, near the ground a third of it
    let px=0,pz=0,mx=0,mz=0
    for(let j=0;j<4;j++){const q=vento.at(x0+px,z0+pz,false,-back+life*(j+.5)/4),v=q.speed*(.68-.36*(j+.5)/4)*life/4;px+=q.x*v;pz+=q.z*v;if(j===1){mx=px;mz=pz}}
    // (only what comes by in front of the car)
    const fx=this.focus.x-x0,fz=this.focus.z-z0,w=min(1,max(0,(fx*px+fz*pz)/(px*px+pz*pz+1e-6)));if(hypot(px*w-fx,pz*w-fz)>this.mid&&r()>.12)return false
    const D=this.data,c=i*WORDS,hue=min(1,max(0,code)*17.7778%1/.98),alt=r()
    D[c]=x0;D[c+1]=y+h;D[c+2]=z0;D[c+3]=(t0+2048)%2048
    D[c+4]=life+(r()<.35?3*r():0);D[c+5]=sink;D[c+6]=this.chance(U);D[c+7]=(slot===2?.068:slot===1?.106:.112)*(.75+.5*r())
    D[c+8]=mx;D[c+9]=mz;D[c+10]=px;D[c+11]=pz
    let q,kind
    if(slot===1){const f=hue*2.999,j=floor(f),A=ACERO[j],B=ACERO[j+1];q=A.map((v,m)=>v+(B[m]-v)*(f-j));kind=hue>.66?1:0}
    else if(slot===0){const beech=alt<.4;q=beech?FAGGIO:QUERCIA;kind=beech?3:4}
    else{q=ORO;kind=alt<.35?5:2}
    // a squall breaks twigs off as well: they fall faster and go over and over
    if(U>10&&r()<.005*(U-9)){kind=8+[4,3,0,1,2,5][slot*2+(alt<.5?0:1)];D[c+7]=.3+.3*r();D[c+5]=sink*2.4;D[c+4]=life/2.4;for(let j=8;j<12;j++)D[c+j]*=.5}
    // and what is left of the keys on the maples
    else if(slot===1&&r()<.07){kind=14;q=[.37,.24,.115];D[c+7]=.042*(.85+.3*r());D[c+5]=1.05+.35*r();D[c+4]=h/D[c+5]}
    const l=.78+.4*r();D[c+12]=q[0]*l;D[c+13]=q[1]*l*(.92+.16*r());D[c+14]=q[2]*l;D[c+15]=kind
    this.end[i]=t0+D[c+4]+this.lies(D[c+6]);return true
  }
  // The number of a leaf, and by it how long it lies there before its place goes to
  // the next one (the vertex shader has the same formula). In a storm that is soon.
  chance(U){const r=this.r;return (floor(r()*7)+r()*(U>14?.12:1))/7.7}
  lies(s){return 4.7+9*(s*7.7%1)}
  // Is leaf i still where one could see it?
  near_(i,now,c){
    const D=this.data,o=i*WORDS,e=min(1,max(0,(now-D[o+3])/D[o+4])),x=D[o]+D[o+8]*4*e*(1-e)+D[o+10]*e*(2*e-1)-c.x,z=D[o+2]+D[o+9]*4*e*(1-e)+D[o+11]*e*(2*e-1)-c.z
    return x*x+z*z<REACH*REACH*.9
  }
  // One that lay on the road, d metres from the start
  run_(i,now,d,dry){
    const r=this.r,p=roadPoint(d,(r()*2-1)*(PAVE+.9),0,this.spot),a=vento.at(p.x,p.z),U=.55*a.speed // (a hand above the road)
    if(!(r()<min(1,max(0,(U-3)/3.6))**1.5*dry))return false
    const life=1.3+2.4*r(),turn=(r()-.5)*.5,v=U*(.3+.35*r())*life,x=(a.x-a.z*turn)*v,z=(a.z+a.x*turn)*v,D=this.data,c=i*WORDS,f=r(),k=f<.32?0:f<.55?1:f<.75?2:f<.88?3:f<.95?5:4,q=k<2?ACERO[floor(r()*3.99)]:k===3?FAGGIO:k===4?QUERCIA:ORO,l=.55+.45*r()
    D[c]=p.x;D[c+1]=p.y+.02;D[c+2]=p.z;D[c+3]=now%2048;D[c+4]=life;D[c+5]=-.05-.3*r()*r()*min(1.6,U/6);D[c+6]=this.chance(U);D[c+7]=(k===2||k===5?.062:.094)*(.75+.5*r())
    D[c+8]=x*.62;D[c+9]=z*.62;D[c+10]=x;D[c+11]=z;D[c+12]=q[0]*l;D[c+13]=q[1]*l;D[c+14]=q[2]*l;D[c+15]=k
    this.end[i]=now+life+this.lies(D[c+6]);return true
  }
  // s: state of the drive; plants: budget 0..1.1; rain, snow on the ground, wetness as they are drawn
  update(cam,s,plants,rain,snow,wet){
    const N=floor(quota(plants)),now=vento.hold??vento.clock,c=cam.position,u=this.u,on=vento.on>0&&vento.hold==null&&(snow||0)<.35 // (a held wind has nothing in the air: tools compare two pictures)
    this.mesh.visible=on;if(!on)return
    cam.getWorldDirection(this.focus);this.focus.multiplyScalar(24).add(c)
    let trees=0;for(const k of Volo.ids)trees+=this.nature.sets[k].count
    // (a still stands at time 0: there the place decides, and the trees that arrive one by one)
    const dt=now-this.last,gone=hypot(c.x-this.cx,c.z-this.cz),cut=dt<0||dt>.6||N!==this.n||gone>40||dt===0&&abs(trees-this.trees)>.15*this.trees+4,run=cut||!(dt>0)?0:min(60,gone/dt);this.cx=c.x;this.cz=c.z
    if(cut){this.trees=trees;this.owed=this.owedFar=this.owedRun=0;this.r=dice(floor(c.x*7.3)^floor(c.z*3.1)^floor(now*60));this.end.fill(-1);this.cursor=0;this.data.fill(-1e6);this.n=N;this.near.t=-1e9}
    vicini(this.near,Volo.ids,this.nature.sets,c,now)
    this.last=now;this.mesh.geometry.instanceCount=N
    // The places stand in a ring, the oldest leaf next.
    const dry=1-min(1,(rain||0)*1.4),D=this.data,share=N/CAP,gale=min(1,max(0,(vento.speed-12)/10)),from=this.cursor;let put=0,near=0,tries=0,skip=0
    this.mid=44-20*min(1,max(0,(vento.speed-6)/12)) // (the harder it blows the closer they pass: far off they are specks among the crowns)
    if(cut)tries=floor((8000+20000*gale)*share)
    else{
      // (driving, new trees come in sight all the time whose leaves have long been flying)
      this.owed=min(200,this.owed+dt*(1650+8000*gale)*share);this.owedFar=min(90,this.owedFar+dt*run*150*share)
      near=floor(this.owed);const far=floor(this.owedFar);this.owed-=near;this.owedFar-=far;tries=near+far
    }
    for(let j=0;j<tries&&put<N;j++){
      const i=this.cursor
      // (one that flies or lies in sight keeps its place, what the storm has blown out of sight gives it up)
      if(this.end[i]>now&&this.near_(i,now,c)){if(skip++>300)break;this.cursor=(i+1)%N;put++;if(this.cursor===0)break;j--;continue}
      if(this.throw_(i,now,c,dry,cut,!cut&&j>=near)){this.cursor=(i+1)%N;put++;if(this.cursor===0&&!cut)break}
    }
    if(!cut){
      const loose=dry*(1-.85*min(1,wet||0));this.owedRun=min(9,this.owedRun+dt*75*share)
      for(;this.owedRun>=1;this.owedRun--){
        const i=this.cursor;if(i<from||this.end[i]>now&&this.near_(i,now,c))break
        if(this.run_(i,now,s.d-6+58*this.r()**1.3,loose)){this.cursor=(i+1)%N;put++;if(this.cursor===0)break}
      }
    }
    if(!put&&!cut)return
    const I=this.buffer,R=this.range;I.updateRanges.length=0
    if(!cut){R.start=from*WORDS;R.count=put*WORDS;I.updateRanges.push(R)}
    I.needsUpdate=true
  }
}
Volo.ids=[0,1,2,18,19,20]

// Snow lies loose on the boughs until a gust shakes the tree. Then one bough lets go,
// hits the next below, and a veil of clods and dust sinks past the stem and drifts off. What is fine as
// flour stays in the air: a cloud that grows, glows in the sun and goes with the wind (via.w below 0).
const PUFFS=560,PW=8,ALTO={0:17,1:17.4,2:20.3,3:21,4:16}
const veloV=/*glsl*/`
uniform float clock;
attribute vec4 nato,via;
${ventoGLSL}
${suoloGLSL}
varying vec3 P;
varying vec2 vQ;
flat varying vec3 vS;
void main(){
  gl_Position=vec4(3.,3.,3.,1.);P=vec3(0.);vQ=vec2(0.);vS=vec3(0.);
  // nato: where from and when; via: its drift, seconds until it is down, size
  float age=mod(ventoNow()-nato.w+1024.,2048.)-1024.,life=via.z;
  if(age<=0.||age>=life)return;
  float k=age/life,s=fract(nato.x*7.13+nato.z*3.71);bool farina=via.w<0.;
  vec3 c=nato.xyz+vec3(via.x,0.,via.y)*(farina?k*(1.15-.15*k):k*(.4+.6*k));
  c.y-=farina?.5*age+.5*(1.-exp(-age*1.6)):2.3*(age-.45*(1.-exp(-age/.45)));
  float r=abs(via.w)*(farina?.3+.9*pow(k,.6):.24+.95*sqrt(k)),d=distance(c,cameraPosition);
  c.y=max(c.y,suolo(c.xz,c.y-9.)+.2*r);
  if(d<1.6)return;
  mat3 v=transpose(mat3(viewMatrix));
  vQ=position.xy*2.;
  P=c+(v[0]*vQ.x+v[1]*vQ.y*1.25)*r;
  float seen=1.-smoothstep(${(REACH*.75).toFixed(1)},${REACH.toFixed(1)},d);
  vS=farina?vec3(s*91.,.55*(1.-exp(-age*6.))*pow(1.-k,1.5)*seen*smoothstep(1.6,6.,d),-r):vec3(s*91.,(1.-smoothstep(.45,1.,k))*(.3+.5*smoothstep(0.,.08,k))*seen,r*26.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const veloF=common+luceGLSL+/*glsl*/`
varying vec3 P;
varying vec2 vQ;
flat varying vec3 vS;
void main(){
  if(vS.z<0.){
    // powder: no grain to be seen, only how much of what is behind it is veiled
    float R=1.-dot(vQ,vQ);if(R<=0.)discard;
    // (Its grain lies in its own plane, turned for each. Taken from the place in the world and pushed along by the height, it was the same slanting stripes in
    // every cloud, and a gust in a whole wood of firs drew a hatching over the picture.)
    float T=vS.x;vec2 G=mat2(cos(T),sin(T),-sin(T),cos(T))*vQ*-vS.z;
    float n=.6*texture2D(fields,G*.085+T*vec2(.37,.71)).r+.4*texture2D(fields,G*.29-T*vec2(.53,.19)).g;
    float a=vS.y*R*smoothstep(.3,.72,n+.3*R-.12);
    if(a<.004)discard;
    shadeLite=true;
    // (light goes through it: it glows on the side of the sun as well as against it)
    vec3 v=normalize(P-cameraPosition);
    gl_FragColor=vec4(aerial(neveLuce(P,vec3(0.,1.,0.),staticShadow(P),.95)*(1.+.7*pow(max(0.,dot(v,sun)),6.)),P),a);return;
  }
  // clods of 1 to 3 cm, thinner towards the rim and with time; far off fewer and
  // drawn larger, so that none is smaller than a pixel
  float px=fwidth(vQ.y)*vS.z,far=max(1.,px*2.4),R=dot(vQ,vQ);
  float turn=vS.x*7.;vec2 g=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*vQ*vS.z/far;g.x+=43.7*fract(sin(floor(g.y)*12.9898+vS.x)*437.585); // (every veil turned, every row shifted, or they stand in files)
  vec2 id=floor(g),f=fract(g)-.5;
  vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9)))+vS.x)*43758.5453);
  R=max(0.,1.-R);if(h.z>vS.y*R*(.35+1.3*R))discard;
  f-=(h.xy-.5)*vec2(.6,.45);f.y*=.72;
  float e=.11+.2*fract(h.z*37.7);
  if(dot(f,f)>e*e)discard;
  shadeLite=true;
  vec3 c=neveLuce(P,vec3(0.,1.,0.),staticShadow(P),.85);
  gl_FragColor=vec4(aerial(c,P),1.);
}`
export class Scrollo{
  constructor(u,near,far,nature){
    this.nature=nature
    const b=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();g.setIndex(b.index);g.setAttribute('position',b.attributes.position)
    this.data=new Float32Array(PUFFS*PW)
    const I=this.buffer=new T.InstancedInterleavedBuffer(this.data,PW,1);I.setUsage(T.DynamicDrawUsage)
    g.setAttribute('nato',new T.InterleavedBufferAttribute(I,4,0));g.setAttribute('via',new T.InterleavedBufferAttribute(I,4,4));g.instanceCount=PUFFS
    const m=this.mesh=new T.Mesh(g,new T.ShaderMaterial({name:'Scrollo',vertexShader:veloV,fragmentShader:veloF,side:T.DoubleSide,
      // (blended in colour only: the alpha of the picture belongs to what stands behind, light.js sunTag, vento.js leafTag)
      transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
      uniforms:{...u,capN:near.capM,capF:far.capM,frame:near.frame,frameF:far.frame}}))
    m.name='Volo • snow off the boughs';m.frustumCulled=false;m.matrixAutoUpdate=false;m.layers.set(7);m.renderOrder=12;m.visible=false
    this.cursor=0;this.last=-1;this.r=dice(2);this.cx=this.cz=this.owed=0;this.near={list:new Uint32Array(4096),many:0,t:-1e9,x:0,z:0}
  }
  update(cam,s,plants,snow){
    const on=this.mesh.visible=vento.on>0&&vento.hold==null&&(snow||0)>.35&&plants>.3;if(!on)return
    const now=vento.clock,c=cam.position,dt=now-this.last,cut=dt<0||dt>.6||hypot(c.x-this.cx,c.z-this.cz)>40,S=this.nature.sets,ids=Scrollo.ids,D=this.data
    this.last=now;this.cx=c.x;this.cz=c.z
    if(cut){this.r=dice(floor(c.x*5.1)^floor(c.z*9.7)^floor(now*60));this.cursor=0;this.owed=0;D.fill(0);for(let i=0;i<PUFFS;i++)D[i*PW+3]=-900;this.near.t=-1e9}
    const r=this.r,V=this.near;vicini(V,ids,S,c,now)
    this.owed=cut?80:min(8,this.owed+dt*34);let put=0
    for(;this.owed>=1&&V.many;this.owed--){
      const g=V.list[floor(r()*V.many)],k=g>>>20,n=g&1048575;if(n>=S[ids[k]].count)continue
      const e=S[ids[k]].instanceMatrix.array,o=16*n,slot=ids[k]%18,x=e[o+12],z=e[o+14]
      if(slot<3&&r()>.3||hypot(x-c.x,z-c.z)>REACH)continue // (a bare crown holds little)
      const back=cut?3.5*r():0,U=vento.at(x,z,false,-back).speed,was=vento.at(x,z,false,-back-1.4).speed
      // it goes in the front of the gust; what the gust has left behind holds on
      // (and never every tree at once: a strong front emptied all of them within sight, and one drove into a white wall)
      if(r()>.34*min(1,max(0,(U-2.4)/7))**1.6*(U>was?1:.22)+.002)continue
      const H=ALTO[slot]*hypot(e[o+4],e[o+5],e[o+6]),az=2*PI*r(),m=5+floor(r()*6)
      let up=.55+.4*r()
      for(let j=0;j<m&&put<PUFFS;j++,put++){
        const i=this.cursor*PW;this.cursor=(this.cursor+1)%PUFFS
        const h=H*up,R=slot<3?.16*H*r():(.17*H*(1-up)+.25)*(.45+.55*r()),a=az+(r()-.5)*1.1,t0=now-back+j*.16+.1*r(),x0=x+R*cos(a),z0=z+R*sin(a),life=min(7,h/2.3+.5),dust=j%2===1,stay=dust?min(9,3.5+4*r()):life,w=vento.at(x0,z0,!dust,-back).speed*(dust?.5:.62)*stay,q=vento.a
        D[i]=x0;D[i+1]=e[o+13]+h;D[i+2]=z0;D[i+3]=(t0+2048)%2048;D[i+4]=q.x*w;D[i+5]=q.z*w;D[i+6]=stay;D[i+7]=(dust?-(1.1+1.5*r()):.45+.75*r())*(slot<3?.6:1)
        up=max(.2,up-.05-.08*r())
      }
    }
    if(put||cut)this.buffer.needsUpdate=true
  }
}
Scrollo.ids=[3,4,21,22,0,1,2,18,19,20]

// Ossa (bones) • the skeleton of a hand, in numbers. Right hand, millimetres, in the frame of its palm: x to the side of the thumb, y out of the back of the
// hand, z to the finger tips; the origin is where the wrist turns (the head of the capitate). The left hand is the mirror image.
//
// Lengths of the bones: Buryanov and Kotiuk 2010 (X-rays of 66 adults), the metacarpals together with a CT study of 50 men and 50 women (PMC11436343); from bone to
// joint: every joint turns about a point in the head of the bone before it, so the way from joint to joint is a few millimetres longer for a phalanx and
// shorter for a metacarpal. Scale: hand of 193 mm for a man, 175 for a woman (medians of ANSUR II).
const {sin,cos,sqrt,hypot,min,max,abs,atan2,acos,PI}=Math
export const rad=PI/180
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
export const qrot=(q,v)=>{const [x,y,z,w]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return [v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a]}
export const qinv=q=>[-q[0],-q[1],-q[2],q[3]]
export const qaxis=(x,y,z,a)=>{const s=sin(a*.5);return [x*s,y*s,z*s,cos(a*.5)]}
export const qnorm=q=>{const l=hypot(...q)||1;return q.map(v=>v/l)}
// From a frame of three unit vectors (columns).
export function qframe(x,y,z){
  const m00=x[0],m10=x[1],m20=x[2],m01=y[0],m11=y[1],m21=y[2],m02=z[0],m12=z[1],m22=z[2],t=m00+m11+m22
  let q
  if(t>0){const s=.5/sqrt(t+1);q=[(m21-m12)*s,(m02-m20)*s,(m10-m01)*s,.25/s]}
  else if(m00>m11&&m00>m22){const s=2*sqrt(1+m00-m11-m22);q=[.25*s,(m01+m10)/s,(m02+m20)/s,(m21-m12)/s]}
  else if(m11>m22){const s=2*sqrt(1+m11-m00-m22);q=[(m01+m10)/s,.25*s,(m12+m21)/s,(m02-m20)/s]}
  else{const s=2*sqrt(1+m22-m00-m11);q=[(m02+m20)/s,(m12+m21)/s,.25*s,(m10-m01)/s]}
  return qnorm(q)
}
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]

// thumb, index, middle, ring, little
const uomo={
  meta:[46.3,67.5,65.5,58,54],prox:[31.6,39.8,44.6,41.4,32.7],media:[0,22.4,26.3,25.7,18.1],dist:[21.7,15.8,17.4,17.3,16],punta:[3.9,3.8,4,4,3.7],
  testa:[6.5,7.7,7.7,7.2,6.8],trocla:[4.7,4.7,4.8,4.6,4],ultima:[0,3.3,3.4,3.3,2.9], // from the middle of the joint to the end of the bone: metacarpal, proximal, middle phalanx
  k:1.02,largo:1
}
// (a woman's hand is not a smaller man's: shorter by a tenth, narrower by an eighth)
const donna={...uomo,k:.925,largo:.875}
export const corpi={uomo,donna}
// Where the metacarpals begin (at the carpus) and how far each is rolled about its own length: the palm is an arch, and bent fingers meet towards the wrist.
const base=[[20,-10,9],[12.5,-1,17.5],[0,0,21],[-10,-1,20.5],[-21,-4,16.8]],verso=[null,[10,-.5,60.5],[0,0,59],[-10,-.5,50.8],[-17.2,-1,44.8]],rollio=[0,-4,0,3,9],dritto=[0,3.5,0,-4,-9] // (dritto: which way each finger points when nobody spreads it; not the way of its metacarpal, which stands wider)
// Bones in the order of the shader: 0 palm, 1 and 2 metacarpals of ring and little finger, 3 to 5 thumb, 6 to 8 index, 9 to 11 middle, 12 to 14 ring, 15 to 17 little finger, 18 forearm
export const nomi=['palmo','m4','m5','p1','p2','p3','i1','i2','i3','m1','m2','m3','a1','a2','a3','g1','g2','g3','braccio']
export const padre=[-1,0,0,0,3,4,0,6,7,0,9,10,1,12,13,2,15,16,0]
// A posture: angles in degrees. cup: how far the ring and little metacarpal come forward; dita: per finger knuckle (bend, spread to the thumb), middle joint, end joint;
// pollice: direction of its metacarpal (out of the plane of the palm, away from the index), its roll, second joint (bend, sideways), end joint; polso: wrist (up, to the little finger).
export const riposo={cup:[3,7],dita:[[22,3,32,16],[26,0,35,18],[29,-2,37,19],[31,-6,35,19]],pollice:[34,33,18,12,0,16],polso:[12,4]}
export const copia=p=>({cup:[...p.cup],dita:p.dita.map(d=>[...d]),pollice:[...p.pollice],polso:[...p.polso]})
export function mescola(a,b,t){const m=(x,y)=>x+(y-x)*t;return {cup:a.cup.map((v,i)=>m(v,b.cup[i])),dita:a.dita.map((d,i)=>d.map((v,j)=>m(v,b.dita[i][j]))),pollice:a.pollice.map((v,i)=>m(v,b.pollice[i])),polso:a.polso.map((v,i)=>m(v,b.polso[i]))}}

// What does not change: the length from joint to joint, in millimetres.
export function misure(c=uomo){
  const k=c.k,m=c.meta.map((v,i)=>(v-c.testa[i]+(i?0:1))*k),p=c.prox.map((v,i)=>(v+c.testa[i]+.5-c.trocla[i])*k)
  const q=c.media.map((v,i)=>i?(v+c.trocla[i]+.5-c.ultima[i])*k:0),d=c.dist.map((v,i)=>(v+.5+(i?c.ultima[i]:c.trocla[i]))*k)
  return {k,largo:c.largo,meta:m,prox:p,media:q,dist:d,punta:c.punta.map(v=>v*k),base:base.map(b=>b.map((v,j)=>v*(j===2?k:c.largo*k)))}
}
// All bones of a posture in the frame of the palm: {q: orientation, o: where the bone begins} each, z along the bone.
export function scheletro(posa,M=misure()){
  const B=new Array(19),I=[0,0,0,1]
  B[0]={q:I,o:[0,0,0]}
  const mc=[],sede=[]
  for(let f=1;f<5;f++){
    const z=norm([verso[f][0]*M.largo,verso[f][1],verso[f][2]]),r=rollio[f]*rad,up=[-sin(r),cos(r),0],x=norm(cross(up,z)),y=cross(z,x)
    const zn=norm([sin(dritto[f]*rad),z[1],cos(dritto[f]*rad)]),xn=norm(cross(up,zn)),yn=cross(zn,xn),g=qframe(x,y,z)
    // (sede: how the socket of the first joint sits on its metacarpal)
    sede[f]=qmul(qinv(g),qframe(xn,yn,zn));mc[f]={q:f>2?qmul(g,qaxis(1,0,0,posa.cup[f-3]*rad)):g,o:M.base[f]}
  }
  B[1]=mc[3];B[2]=mc[4]
  for(let f=1;f<5;f++){
    const [a,s,b,c]=posa.dita[f-1],o=add(mc[f].o,qrot(mc[f].q,[0,0,M.meta[f]]))
    const q1=qmul(qmul(qmul(mc[f].q,sede[f]),qaxis(0,1,0,s*rad)),qaxis(1,0,0,a*rad)),o2=add(o,qrot(q1,[0,0,M.prox[f]])),q2=qmul(q1,qaxis(1,0,0,b*rad)),o3=add(o2,qrot(q2,[0,0,M.media[f]])),q3=qmul(q2,qaxis(1,0,0,c*rad))
    const i=3+3*f;B[i]={q:q1,o};B[i+1]={q:q2,o:o2};B[i+2]={q:q3,o:o3}
  }
  // The thumb stands across: pronated by about a right angle against the fingers. fuori lifts it out of the plane of the palm, via moves it away from the index.
  const [fuori,via,giro,m,ms,ip]=posa.pollice,zt=norm([sin(via*rad)*cos(fuori*rad),-sin(fuori*rad),cos(via*rad)*cos(fuori*rad)]),u=[cos(giro*rad),sin(giro*rad),0]
  const yt=norm(add(u,zt,-dot(u,zt))),xt=cross(yt,zt),q0=qframe(xt,yt,zt),o1=add(M.base[0],zt,M.meta[0]),q1=qmul(qmul(q0,qaxis(0,1,0,ms*rad)),qaxis(1,0,0,m*rad)),o2=add(o1,qrot(q1,[0,0,M.prox[0]])),q2=qmul(q1,qaxis(1,0,0,ip*rad))
  B[3]={q:q0,o:M.base[0]};B[4]={q:q1,o:o1};B[5]={q:q2,o:o2}
  // The forearm: z from the elbow to the hand. Wrist bent up (extension) and to the side of the little finger, seen from the palm.
  const [su,lato]=posa.polso
  B[18]={q:qmul(qaxis(0,1,0,lato*rad),qaxis(1,0,0,su*rad)),o:[0,0,0]}
  B.mc=mc
  return B
}
// Ends of the bones: for drawing, for the lengths, for the tips.
export function punte(B,M=misure()){
  const e=(i,l)=>add(B[i].o,qrot(B[i].q,[0,0,l]))
  return {dita:[1,2,3,4].map(f=>[B.mc[f].o,B[3+3*f].o,B[4+3*f].o,B[5+3*f].o,e(5+3*f,M.dist[f]+M.punta[f])]),pollice:[B[3].o,B[4].o,B[5].o,e(5,M.dist[0]+M.punta[0])]}
}
// The arm of a man of 1.75 m, millimetres (Drillis and Contini 1966: .186 and .146 of the height).
export const braccia={sopra:325,avanti:256}
// The two ends at the elbow: forearm and upper arm turn about the same hinge. gomito, spalla: places, f: from the elbow to the hand. → orientations, the hinge is their x.
export function snodo(gomito,spalla,f){const u=norm(sub(gomito,spalla)),n=norm(cross(u,f));return {avanti:qframe(n,cross(f,n),f),sopra:qframe(n,cross(u,n),u),u,n}}
// The arm in the posture in which the sleeve is made: the hand on the rim of the first car, the shoulder behind it.
export function cucito(p,B,spalla=[190,-57,545]){const f=qrot(qmul(p.q,B[18].q),[0,0,1]),e=add(p.o,f,-braccia.avanti),s=add(e,norm(sub(spalla,e)),braccia.sopra);return {e,s,f,...snodo(e,s,f)}}
// Where is the elbow? On a circle round the line from the shoulder to the wrist. Of all its places the one where the wrist bends least (a hand that grips is bent up by about
// 15 degrees) and the elbow is not lifted without need. spalla, polso: places; q: how the palm lies. Right arm, x outwards, y up, z to the driver.
export function gomito(spalla,polso,q,prima=null){
  const {sopra,avanti}=braccia,i=qinv(q);let to=sub(polso,spalla),L=len(to);const u=to.map(v=>v/L),reach=sopra+avanti-6
  if(L>reach){spalla=add(spalla,u,L-reach);L=reach} // (the shoulder comes along)
  const a=(sopra*sopra-avanti*avanti+L*L)/(2*L),h=sqrt(max(0,sopra*sopra-a*a)),c=add(spalla,u,a),giu=norm(add([.25,-1,0],u,-dot([.25,-1,0],u))),lato=cross(giu,u) // (lato: to the outside for a right arm)
  const at=t=>{
    const e=add(add(c,giu,h*cos(t)),lato,h*sin(t)),f=norm(sub(polso,e)),l=qrot(i,f),su=Math.asin(max(-1,min(1,-l[1])))/rad,la=atan2(l[0],l[2])/rad
    const k=max(0,abs(su-2)-33)+max(0,abs(la)-25);return {t,e,f,su,la,c:((su-15)/24)**2+((la-10)/14)**2+(t/(t>0?.95:1.5))**2+k*k*.05+(prima==null?0:((t-prima)/2)**2)}
  }
  let best=null;for(let k=-9;k<=20;k++){const g=at(k*.11);if(!best||g.c<best.c)best=g}
  for(let d=.055;d>.002;d*=.5)for(const s of [-1,1]){const g=at(best.t+s*d);if(g.c<best.c)best=g}
  return best
}
// The solved grip (tools/cabina/presa.mjs) on every rim of the game. r: radius of its section, R: of the wheel; q, o: how the palm lies at three o'clock, millimetres, frame of the wheel.
export const prese={
  corsa:{r:17,R:171,q:[0.70949,0.66041,0.13381,-0.20632],o:[206.97,-21.99,45.86],posa:{cup:[-0.18,-1.16],dita:[[52.53,0.09,69.69,42.26],[78.32,-5.36,75.3,39.41],[80.73,-3.98,70.84,39.18],[80.85,3.97,51.48,33.4]],pollice:[34.86,38.6,-5.81,1.36,1.84,13.88],polso:[3.33,11.66]}},
  falco:{r:17,R:166,q:[0.71242,0.65951,0.1189,-0.20823],o:[202.74,-20.03,44.29],posa:{cup:[-0.02,-1.37],dita:[[56.07,-1,69.27,41.83],[80.93,-4.97,73.77,39.69],[82.64,-3.51,69.99,39.48],[82.6,3.91,50.37,33.56]],pollice:[35.24,39.87,-6.4,2.02,2.59,14.39],polso:[2.3,12.71]}},
  strale:{r:15.5,R:178,q:[0.71319,0.65567,0.11993,-0.21695],o:[214.46,-21.15,45.47],posa:{cup:[-0.13,-1.39],dita:[[53.39,-0.74,73.62,43.55],[79.87,-5.23,79.32,39.34],[82.18,-3.72,75.53,38.98],[82.77,3.66,55.32,34.83]],pollice:[33.74,36.52,-6.09,1.11,1.68,13.1],polso:[1.85,11.86]}},
  ridge:{r:17,R:200,q:[0.70914,0.6605,0.14831,-0.19713],o:[234.54,-22.89,47.23],posa:{cup:[-0.12,-1.28],dita:[[51.67,-0.36,70.52,41.76],[77.48,-5.42,75.44,39.27],[79.95,-4.05,71.23,39.25],[80.49,3.96,52.12,33.91]],pollice:[33.73,38.53,-3.55,0.55,1.77,13.29],polso:[5.03,11.24]}},
  bus:{r:18,R:235,q:[0.70722,0.66206,0.16233,-0.18754],o:[268.86,-23.84,47.94],posa:{cup:[-0.01,-1.4],dita:[[50.59,-0.83,69.06,40.44],[76.04,-5.49,72.87,39.03],[78.35,-4.24,68.96,38.76],[79.21,4.11,50,33.64]],pollice:[33.05,39.77,-1.11,0.65,2.26,13.13],polso:[6.62,10.94]}},
  farm:{r:11.2,R:215,q:[0.6683,0.70105,0.24881,0.00214],o:[220.7,-4.56,59.43],posa:{cup:[-0.07,-2.56],dita:[[74.89,-4.22,84.25,40.78],[90.35,-2.75,88.5,41.72],[88.46,-1.19,88.32,43.84],[86.13,3.59,70.01,40.46]],pollice:[27.15,50.56,-3.69,-2.59,6.82,-2],polso:[22.97,23.18]}},
  fire:{r:11.2,R:235,q:[0.67832,0.70006,0.22213,-0.02114],o:[245.06,-4.18,58.86],posa:{cup:[-0.02,-2.67],dita:[[74.77,-4.11,84.55,40.51],[90.47,-2.65,88.31,41.76],[88.48,-1.04,88.32,43.84],[85.88,3.65,70.18,40.66]],pollice:[23.1,48.24,15.63,-2.15,9.91,8.49],polso:[19.97,22.49]}},
  trillium:{r:17,R:178,q:[0.70914,0.66063,0.13941,-0.2031],o:[213.41,-22.3,46.3],posa:{cup:[-0.17,-1.17],dita:[[52.3,-0.03,69.92,42.14],[78.11,-5.38,75.33,39.38],[80.59,-4,70.9,39.22],[80.86,3.97,51.61,33.54]],pollice:[34.49,38.65,-4.87,1.19,1.83,13.7],polso:[3.95,11.47]}},
  suv:{r:17,R:185,q:[0.70983,0.6597,0.13901,-0.20397],o:[220.56,-22.48,46.31],posa:{cup:[-0.15,-1.22],dita:[[52.05,-0.21,70.11,42],[77.86,-5.4,75.38,39.35],[80.33,-4.02,71.04,39.22],[80.67,3.97,51.81,33.67]],pollice:[34.31,38.49,-4.78,1.06,1.77,13.51],polso:[3.91,11.42]}},
  crew:{r:17,R:190,q:[0.7086,0.6612,0.14767,-0.19724],o:[224.53,-22.7,47.11],posa:{cup:[-0.15,-1.22],dita:[[51.93,-0.15,70.24,41.93],[77.72,-5.4,75.41,39.32],[80.22,-4.04,71.09,39.23],[80.66,3.96,51.92,33.75]],pollice:[33.96,38.65,-3.75,0.75,1.85,13.49],polso:[4.93,11.3]}},
  wagon:{r:17,R:185,q:[0.70983,0.6597,0.13901,-0.20397],o:[220.56,-22.48,46.31],posa:{cup:[-0.15,-1.22],dita:[[52.05,-0.21,70.11,42],[77.86,-5.4,75.38,39.35],[80.33,-4.02,71.04,39.22],[80.67,3.97,51.81,33.67]],pollice:[34.31,38.49,-4.78,1.06,1.77,13.51],polso:[3.91,11.42]}},
  berlina:{r:17,R:184,q:[0.70986,0.6597,0.13825,-0.20443],o:[219.64,-22.43,46.25],posa:{cup:[-0.15,-1.21],dita:[[52.07,-0.19,70.09,42.05],[77.9,-5.39,75.38,39.33],[80.36,-4.02,71.02,39.22],[80.68,3.97,51.79,33.65]],pollice:[34.35,38.49,-4.87,1.07,1.77,13.53],polso:[3.82,11.44]}},
  keuka:{r:17,R:178,q:[0.70914,0.66063,0.13941,-0.2031],o:[213.41,-22.3,46.3],posa:{cup:[-0.17,-1.17],dita:[[52.3,-0.03,69.92,42.14],[78.11,-5.38,75.33,39.38],[80.59,-4,70.9,39.22],[80.86,3.97,51.61,33.54]],pollice:[34.49,38.65,-4.87,1.19,1.83,13.7],polso:[3.95,11.47]}},
}
// The same hand with the fingers open and apart: in this shape the glove is cut (tools/cabina/mano.mjs).
export const aperta={cup:[0,3],dita:[[16,10,22,12],[17,2,24,13],[18,-7,25,13],[20,-17,24,13]],pollice:[34,46,10,6,0,8],polso:[0,0]}
// Ease of the wrist on each wheel (tools/cabina/agio.mjs): [roll round the section of the rim, swivel on it, elbow round the line from shoulder to wrist] in degrees, from 130 below
// to 130 above three o'clock in steps of 10.
export const agi={
  corsa:[[-17,-13.2,-62.8],[-16.7,-13.2,-62.8],[-16.2,-12.8,-62.8],[-15.1,-11.8,-62.8],[-13.7,-10,-62.8],[-12.5,-8.2,-62.7],[-11.5,-6.7,-61.4],[-10.3,-5.4,-57],[-9.2,-4.2,-48.8],[-8.1,-3.1,-38.2],[-7.2,-2.1,-26.9],[-6.6,-1.3,-15.3],[-6.2,-0.7,-4],[-6,-0.3,6.6],[-6,0,16.5],[-6.2,0.3,25.8],[-6.8,0.6,34.1],[-7.8,0.9,40.9],[-9.3,1.1,45.6],[-11.2,1.1,47.9],[-13.6,0.7,48],[-16.2,0.1,46.3],[-18.8,-0.9,44.3],[-21.5,-2,44.4],[-24,-3,47.2],[-26.3,-3.9,51.7],[-28.5,-4.8,56.9]],
  falco:[[-19.5,-13.2,-62.8],[-18.9,-13,-62.8],[-17.3,-12.5,-62.8],[-15.3,-11.4,-62.8],[-13.7,-9.6,-62.8],[-12.5,-7.9,-62.6],[-11.5,-6.4,-61.1],[-10.3,-5.1,-56.5],[-9.2,-3.9,-48.1],[-8.1,-2.8,-37.4],[-7.2,-1.8,-25.9],[-6.6,-1,-14.3],[-6.2,-0.4,-2.9],[-6,0,7.7],[-6,0.3,17.7],[-6.2,0.6,27.1],[-6.8,0.9,35.6],[-7.8,1.1,42.4],[-9.3,1.2,47.1],[-11.2,1.1,49.2],[-13.6,0.7,48.6],[-16.2,0.1,46],[-18.8,-0.8,43.5],[-21.5,-1.8,43.3],[-24,-2.7,45.9],[-26.3,-3.6,50.4],[-28.5,-4.5,55.5]],
  strale:[[-18,-13.2,-62.8],[-18,-13.2,-62.8],[-17.5,-12.8,-62.8],[-16.2,-11.8,-62.8],[-14.8,-10,-62.8],[-13.5,-8.2,-62.6],[-12.5,-6.7,-61.2],[-11.5,-5.4,-56.8],[-10.5,-4.2,-48.5],[-9.5,-3.1,-37.8],[-8.7,-2.1,-26.3],[-8.1,-1.3,-14.7],[-7.7,-0.7,-3.2],[-7.5,-0.3,7.5],[-7.5,0,17.5],[-7.7,0.3,26.8],[-8.3,0.6,35.2],[-9.3,0.8,41.9],[-10.8,0.9,46.4],[-12.7,0.8,48.4],[-15,0.4,47.7],[-17.5,-0.2,45.2],[-20,-1.1,43],[-22.5,-2.1,43.6],[-25,-3,46.9],[-27.3,-3.9,51.7],[-29.5,-4.8,56.9]],
  ridge:[[-12,-14.7,-62.8],[-9.9,-13.5,-62.8],[-8.3,-12,-62.8],[-7,-10,-62.8],[-6,-7.8,-62.8],[-4.8,-5.9,-62.4],[-3.5,-4.3,-59.8],[-2,-3,-53.2],[-0.5,-1.9,-42.7],[0.8,-0.9,-30.2],[1.9,-0.1,-17],[2.8,0.5,-3.8],[3.3,0.9,8.9],[3.4,1.1,20.7],[3.3,1.3,31.7],[2.9,1.4,41.9],[2.1,1.6,50.9],[0.7,1.7,58.5],[-1.3,1.8,63.9],[-3.9,1.8,66.3],[-7.3,1.5,64.9],[-11,0.9,60],[-14.6,0,54.5],[-17.9,-1.2,52],[-21,-2.4,53.8],[-24,-3.6,58.6],[-27,-4.8,64.4]],
  bus:[[-8.5,-15,-62.8],[-7.8,-14.2,-62.8],[-7.6,-13.5,-62.8],[-8.3,-13.1,-62.8],[-9.7,-12.6,-62.8],[-11.5,-11.5,-62.8],[-13.3,-9.9,-61.9],[-14.6,-8.4,-58.4],[-15,-7,-51.2],[-15,-6,-41.6],[-15,-5.3,-31.1],[-15,-4.8,-20.7],[-14.9,-4.5,-11.2],[-14.8,-4.2,-3.3],[-15.1,-3.9,2.9],[-15.7,-3.6,8],[-16.6,-3.3,12.5],[-17.7,-3,16.7],[-19,-2.8,20.8],[-20.5,-2.7,24.9],[-22,-2.8,29.4],[-23.7,-3.1,34.2],[-25.5,-3.6,39.5],[-27.3,-4.2,45.4],[-29,-4.9,51.6],[-30.5,-5.7,58.1],[-32,-6.6,64.6]],
  farm:[[4.5,-12.9,-62.8],[4.4,-10,-62.8],[3.7,-7.3,-62.8],[2.4,-4.7,-62.8],[0.7,-2.2,-62.8],[-1.9,0.2,-62.8],[-5.8,2.2,-62.8],[-10.4,3.8,-62.8],[-15,4.8,-62.8],[-19.3,5.2,-62.8],[-23.2,5,-62.8],[-26.3,4.4,-62.8],[-28.5,3.7,-62.8],[-29.8,3.2,-62.3],[-30.7,2.8,-60.1],[-31.5,2.4,-55],[-32.5,2.1,-47.5],[-33.5,1.8,-38.4],[-34.3,1.5,-28.1],[-35,1.3,-16.5],[-35.5,1.1,-3.8],[-35.8,0.9,9.2],[-36,0.5,21.8],[-36,0,33.7],[-36,-0.7,44.1],[-36,-1.5,52.8],[-36,-2.4,60.1]],
  fire:[[-5,-12.9,-62.8],[-2.2,-11.1,-62.8],[0.5,-9.3,-62.8],[2.9,-7.4,-62.8],[5,-5.7,-62.8],[7,-4,-62.1],[9.2,-2.6,-58.2],[11.3,-1.3,-49.4],[13.3,-0.3,-37.1],[14.8,0.5,-23.3],[15.8,1.1,-9.2],[16.4,1.5,4.5],[16.8,1.8,17.3],[16.9,2,28.9],[16.8,2.2,39.3],[16.1,2.4,48.1],[14.7,2.7,54.7],[12.7,2.9,57.7],[10,2.9,55.1],[6.6,2.7,46.5],[2.6,2.1,36.4],[-1.5,1.4,30.7],[-5.5,0.6,30.3],[-9.3,-0.3,32.9],[-12.8,-1.2,36.9],[-16,-2.1,41.7],[-19,-3,46.9]],
  trillium:[[-14.5,-14.4,-62.8],[-13.6,-13.7,-62.8],[-12.3,-12.7,-62.8],[-10.8,-11.1,-62.8],[-9.5,-9.1,-62.8],[-8.5,-7.1,-62.5],[-7.5,-5.4,-60.7],[-6.3,-4.0,-55.4],[-5.2,-2.8,-46.3],[-4.1,-1.8,-34.8],[-3.2,-1.0,-22.6],[-2.6,-0.3,-10.2],[-2.2,0.2,1.8],[-2.1,0.5,12.9],[-2.2,0.7,23.1],[-2.8,0.9,32.3],[-3.8,1.1,40.0],[-5.3,1.2,45.6],[-7.3,1.1,48.4],[-9.7,0.8,47.8],[-12.5,0.2,44.5],[-15.5,-0.6,41.4],[-18.3,-1.5,41.5],[-21.0,-2.4,44.9],[-23.5,-3.3,49.9],[-26.0,-4.2,55.7],[-28.5,-5.1,61.6]],
  suv:[[-13.0,-14.1,-62.8],[-11.2,-13.3,-62.8],[-9.7,-12.1,-62.8],[-8.5,-10.2,-62.8],[-7.5,-8.1,-62.8],[-6.3,-6.2,-62.4],[-5.0,-4.6,-60.1],[-3.5,-3.3,-53.9],[-2.0,-2.2,-43.9],[-0.5,-1.2,-31.7],[0.8,-0.4,-18.8],[1.8,0.2,-5.8],[2.3,0.6,6.7],[2.5,0.9,18.5],[2.5,1.1,29.6],[2.3,1.3,40.1],[1.8,1.5,49.6],[0.7,1.7,57.8],[-0.9,1.8,64.2],[-3.3,1.8,68.2],[-6.3,1.7,69.0],[-9.7,1.3,66.3],[-13.5,0.6,61.6],[-17.1,-0.4,57.3],[-20.4,-1.7,56.0],[-23.5,-3.0,58.5],[-26.5,-4.2,63.2]],
  crew:[[-12.0,-13.5,-62.8],[-10.7,-13.0,-62.8],[-9.5,-11.9,-62.8],[-8.5,-10.1,-62.8],[-7.5,-8.0,-62.8],[-6.3,-6.1,-62.5],[-4.9,-4.6,-60.2],[-3.3,-3.3,-54.2],[-1.7,-2.2,-44.3],[-0.1,-1.2,-32.1],[1.3,-0.4,-19.2],[2.3,0.3,-6.2],[2.9,0.8,6.4],[3.3,1.1,18.4],[3.5,1.3,30.0],[3.5,1.5,41.0],[3.3,1.7,51.2],[2.6,1.9,60.4],[1.2,2.0,68.3],[-0.8,2.1,74.5],[-3.3,2.1,78.4],[-6.3,2.0,79.2],[-9.7,1.6,76.9],[-13.5,0.9,73.1],[-17.4,-0.2,69.8],[-21.1,-1.6,67.2],[-24.5,-3.3,64.6]],
  wagon:[[-13.0,-14.1,-62.8],[-11.2,-13.3,-62.8],[-9.7,-12.1,-62.8],[-8.5,-10.2,-62.8],[-7.5,-8.1,-62.8],[-6.3,-6.2,-62.4],[-5.0,-4.6,-60.1],[-3.5,-3.3,-53.9],[-2.0,-2.2,-43.9],[-0.5,-1.2,-31.7],[0.8,-0.4,-18.8],[1.8,0.2,-5.7],[2.3,0.6,6.8],[2.5,0.9,18.6],[2.5,1.1,29.7],[2.3,1.3,40.1],[1.7,1.4,49.6],[0.6,1.6,57.7],[-1.3,1.7,63.9],[-3.8,1.8,67.6],[-6.8,1.7,68.0],[-10.2,1.3,65.2],[-14.0,0.5,60.3],[-17.6,-0.6,56.2],[-20.9,-2.0,55.2],[-24.0,-3.3,57.9],[-27.0,-4.5,62.8]],
  berlina:[[-13.0,-14.1,-62.8],[-11.2,-13.3,-62.8],[-9.7,-12.1,-62.8],[-8.5,-10.2,-62.8],[-7.5,-8.1,-62.8],[-6.3,-6.2,-62.4],[-5.0,-4.6,-60.1],[-3.5,-3.3,-53.9],[-2.0,-2.2,-43.9],[-0.7,-1.2,-31.9],[0.4,-0.4,-19.0],[1.3,0.2,-6.0],[1.8,0.6,6.5],[2.0,0.9,18.2],[2.0,1.1,29.2],[1.8,1.3,39.6],[1.2,1.4,49.0],[0.1,1.6,57.0],[-1.8,1.7,63.0],[-4.3,1.8,66.3],[-7.2,1.7,66.3],[-10.6,1.2,63.1],[-14.1,0.4,58.0],[-17.7,-0.8,54.1],[-20.9,-2.1,54.0],[-24.0,-3.3,57.6],[-27.0,-4.5,62.8]],
  keuka:[[-16.5,-14.7,-62.8],[-13.9,-13.7,-62.8],[-11.9,-12.5,-62.8],[-10.6,-10.9,-62.8],[-9.5,-9.0,-62.8],[-8.5,-7.1,-62.5],[-7.5,-5.4,-60.7],[-6.3,-4.0,-55.4],[-5.0,-2.8,-46.2],[-3.7,-1.8,-34.7],[-2.7,-1.0,-22.3],[-2.1,-0.3,-9.9],[-1.7,0.2,2.1],[-1.6,0.6,13.2],[-1.7,0.9,23.6],[-2.1,1.1,33.2],[-2.8,1.2,41.7],[-3.9,1.2,48.4],[-5.8,1.2,52.4],[-8.3,1.1,53.1],[-11.2,0.6,50.7],[-14.3,-0.1,46.9],[-17.4,-1.1,44.6],[-20.3,-2.1,45.8],[-23.0,-3.0,50.0],[-25.5,-4.0,55.4],[-28.0,-5.1,61.1]],
}

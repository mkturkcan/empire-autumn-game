// Ossatura • what stands behind the panels of a car: the arched crash beam on its
// two crush cans, radiator and condenser with bent fins, the lamp buckets, chassis
// legs and inner wings in the car's own colour, engine under its cover with hoses,
// airbox, battery and loom, the tray underneath; behind, beam, silencer and boot
// floor; behind a door, seats and dashboard. It comes into being when the first
// panel opens (scocca.js), one draw per wrecked car, and is cut fine enough to be
// pushed together. Real roads only.
import * as T from 'three'

const V=T.Vector3,{PI,abs,cos,max,min,sin,hypot}=Math
// Finishes: 3 black plastic, 4 bare metal, 5 the car's colour without its lacquer, 6 fins, 7 rubber, 8 milky plastic,
// 9 mirror of a lamp, 10 scorched steel, 18 grey plastic. +64: round, keeps its own normal; all else takes the normal
// from its bent surface, so a crushed sheet is lit as it lies.
// A generator: a millisecond of work between two yields, so that it can be made while driving.
export function* ossa(box,front,rear,truck){
  const p=[],n=[],f=[],i=[],lift=truck?.24:0,z0=box.z0,z1=box.z1,w=box.x
  // How much sky a part sees in there: all of it at the open end, a quarter deep inside.
  const aria=z=>255*max(.26,1-1.15*max(0,min(z-z0,z1-z)-.16))
  const punto=(x,y,z,a,b,c,m)=>{p.push(x,y+lift,z);n.push(a*32767,b*32767,c*32767);f.push(m,aria(z));return p.length/3-1}
  const lato=(A,B,C,D,m)=>{
    const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=D[0]-A[0],vy=D[1]-A[1],vz=D[2]-A[2]
    let a=uy*vz-uz*vy,b=uz*vx-ux*vz,c=ux*vy-uy*vx;const l=hypot(a,b,c)||1;a/=l;b/=l;c/=l
    const o=punto(...A,a,b,c,m);punto(...B,a,b,c,m);punto(...C,a,b,c,m);punto(...D,a,b,c,m);i.push(o,o+1,o+2,o,o+2,o+3)
  }
  // A sheet through rows of points.
  const lamiera=(rows,m)=>{for(let a=0;a<rows.length-1;a++)for(let b=0;b<rows[a].length-1;b++)lato(rows[a][b],rows[a][b+1],rows[a+1][b+1],rows[a+1][b],m)}
  // A box section with broken edges along a line: beams, legs, housings. hw across, hh up.
  const trave=(path,hw,hh,m,e=.22)=>{
    const c=min(hw,hh)*e,ring=[[hw-c,hh],[hw,hh-c],[hw,c-hh],[hw-c,-hh],[c-hw,-hh],[-hw,c-hh],[-hw,hh-c],[c-hw,hh],[hw-c,hh]],rows=[]
    path.forEach((q,k)=>{
      const a=path[max(0,k-1)],b=path[min(path.length-1,k+1)],d=new V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const r=abs(d.y)>.8?new V(1,0,0):new V(0,1,0).cross(d).normalize(),u=d.clone().cross(r).normalize()
      rows.push(ring.map(([x,y])=>[q[0]+r.x*x+u.x*y,q[1]+r.y*x+u.y*y,q[2]+r.z*x+u.z*y]))
    })
    lamiera(rows,m)
    for(const r of [rows[0],rows.at(-1)]){lato(r[7],r[0],r[3],r[4],m);lato(r[0],r[1],r[2],r[3],m);lato(r[4],r[5],r[6],r[7],m)}
  }
  const cassa=(x,y,z,a,b,c,m,cuts=1,e=.22)=>trave(Array.from({length:cuts+1},(_,k)=>[x,y,z-c+2*c*k/cuts]),a,b,m,e)
  const unisci=(g,m)=>{const P=g.attributes.position,N=g.attributes.normal,o=p.length/3;for(let k=0;k<P.count;k++)punto(P.getX(k),P.getY(k),P.getZ(k),N.getX(k),N.getY(k),N.getZ(k),m);for(const k of g.index.array)i.push(o+k)}
  const tubo=(q,r,m,seg=6*q.length,round=7)=>unisci(new T.TubeGeometry(new T.CatmullRomCurve3(q.map(a=>new V(...a))),seg,r,round,false),m+64)
  const rullo=(x,y,z,r,h,axis,m,sides=16)=>{const g=new T.CylinderGeometry(r,r,h,sides,1);if(axis==='x')g.rotateZ(PI/2);if(axis==='z')g.rotateX(PI/2);g.translate(x,y,z);unisci(g,m+64)}
  const riga=(k,f)=>Array.from({length:k+1},(_,j)=>f(j/k,j))
  const lati=f=>{f(-1);f(1)}

  // ---- the nose ----
  const arco=u=>z0+.15+.1*u*u
  trave(riga(14,t=>[(2*t-1)*w*.76,.5,arco(2*t-1)]),.022,.058,4,.3)
  for(const y of [-.026,.026])trave(riga(14,t=>[(2*t-1)*w*.75,.5+y,arco(2*t-1)-.024]),.009,.015,4,.4) // its two ridges
  trave(riga(10,t=>[(2*t-1)*w*.64,.5+.008*sin(t*23),arco(2*t-1)-.056]),.022,.04,3,.5) // foam that takes the small knocks
  lati(s=>{
    const a=arco(.5)
    trave(riga(4,t=>[s*w*.5,.5,a+.03+t*.13]),.048,.052,4);trave([[s*w*.5,.5,a+.155],[s*w*.5,.5,a+.17]],.075,.075,4,.1) // crush can on its plate
    trave(riga(10,t=>[s*w*(.5-.05*t*t),.5-.12*t*t,a+.17+t*(front+.5-a-.17)]),.042,.058,5)                                  // chassis leg
    cassa(s*w*.72,.61,z0+.36,.12,.07,.09,3,2)                                                                          // lamp bucket
    for(const [x,r] of [[.66,.043],[.79,.036]]){const g=new T.SphereGeometry(r,14,6,0,2*PI,0,PI*.42);g.rotateX(PI/2);g.scale(1,1,-1);g.translate(s*w*x,.62,z0+.29-r*.2);unisci(g,73)}
    trave(riga(8,t=>[s*w*(.66+.1*sin(t*2)),.8-.05*(1-t),z0+.36+t*(front+.55-z0-.36)]),.03,.03,5)                          // upper rail of the inner wing
    lamiera(riga(9,t=>{const z=z0+.44+t*(front+.5-z0-.44),b=max(0,1-((z-front)/.36)**2);return [[s*w*.52,.55,z],[s*w*(.55+.0*b),.62+.05*b,z],[s*w*(.6-.02*b),.72+.05*b,z],[s*w*.66,.785,z]]}),5)
    rullo(s*w*.6,.73,front+.02,.088,.16,'y',5);rullo(s*w*.6,.815,front+.02,.05,.012,'y',4);rullo(s*w*.6,.825,front+.02,.016,.03,'y',4,8)  // strut tower
    lamiera(riga(14,t=>{const a=-.35+t*(PI+.7),R=.39;return [.56,.68,.8,.87].map((x,k)=>[s*w*x,.33+R*sin(a)*(k===3?.985:1),front+R*cos(a)*(k===3?.985:1)])}),3) // liner of the arch
    rullo(s*w*.27,.55,z0+.265,.043,.03,'z',3)                                                                          // horn
    // cables of the lamps, torn out of their clips
    tubo([[s*w*.6,.7,z0+.36],[s*w*.68,.62,z0+.27],[s*w*.64,.5,z0+.21],[s*w*.7,.4,z0+.24]],.006,7,18,5)
  })
  yield
  const nucleo=(z,x,y0,y1,m,c)=>lamiera(riga(9,t=>riga(16,q=>[(2*q-1)*x,y0+(y1-y0)*t,z+c*(1-(2*q-1)**2)])),m)
  nucleo(z0+.305,w*.5,.3,.66,6,-.012);nucleo(z0+.272,w*.46,.34,.62,6,-.01)     // radiator, condenser before it
  lati(s=>trave(riga(5,t=>[s*w*.525,.28+.4*t,z0+.31]),.026,.022,3))
  for(const y of [.29,.675])trave(riga(12,t=>[(2*t-1)*w*.56,y,z0+.31]),.026,.017,3)
  trave(riga(12,t=>[(2*t-1)*w*.66,.735+.02*(1-(2*t-1)**2),z0+.33]),.034,.014,5)   // panel that carries the bonnet catch
  cassa(0,.735,z0+.3,.03,.03,.014,4);tubo([[.02,.75,z0+.33],[.2,.77,z0+.36],[.5,.78,z0+.42],[w*.6,.8,z0+.6]],.004,7,14,4)
  lamiera(riga(9,t=>riga(8,q=>[(2*q-1)*w*.64,.2+.012*sin(q*17+t*5),z0+.12+t*(front+.3-z0-.12)])),3) // tray
  yield
  // engine
  const e=front+.04
  cassa(0,.43,e,.2,.13,.27,10,2);cassa(0,.615,e,.24,.05,.28,3,3,.4)
  for(let k=-3;k<=3;k++)cassa(k*.055,.668,e+.02,.011,.008,.2,18,1,.4)
  lati(s=>tubo([[s*.24,.56,e-.2],[s*.29,.5,e],[s*.27,.42,e+.22]],.034,10,12,8))
  rullo(0,.47,e-.32,.1,.03,'z',4,18);rullo(.13,.56,e-.32,.045,.03,'z',10,14);rullo(-.14,.4,e-.32,.06,.03,'z',10,14)
  cassa(.47,.56,front+.13,.12,.09,.15,3,2,.3);tubo([[.42,.62,front-.03],[.34,.66,front-.2],[.2,.65,front-.27],[.08,.64,front-.2]],.036,7,22,10)
  cassa(-.46,.55,front+.17,.095,.09,.13,18,1,.12);cassa(-.46,.645,front+.17,.09,.008,.12,3);for(const z of [-.07,.07])rullo(-.46,.66,front+.17+z,.011,.025,'y',4,8)
  cassa(-.47,.61,front-.17,.075,.07,.08,8,1,.5);rullo(-.47,.69,front-.17,.026,.024,'y',3,12)
  yield
  tubo([[.27,.62,z0+.33],[.27,.68,z0+.46],[.2,.66,front-.36],[.12,.6,front-.26]],.021,7,20);tubo([[-.3,.35,z0+.33],[-.32,.33,z0+.5],[-.2,.36,front-.35],[-.1,.4,front-.27]],.021,7,20)
  tubo([[-.33,.6,z0+.3],[-.4,.63,z0+.45],[-.43,.64,front-.2],[-.3,.66,front+.3]],.0075,4,20,6);tubo([[-.36,.57,z0+.3],[-.44,.6,z0+.45],[-.47,.7,front-.05],[-.32,.7,front+.32]],.005,4,20,5)
  tubo([[-w*.55,.76,z0+.4],[-.3,.73,z0+.36],[0,.71,z0+.38],[.3,.74,z0+.36],[w*.55,.75,z0+.42]],.011,7,26,6)
  tubo([[-.18,.38,z0+.24],[-.05,.3,z0+.2],[.1,.27,z0+.17],[.2,.33,z0+.22]],.007,7,16,5)
  tubo([[-w*.6,.835,front+.02],[-.2,.85,front+.1],[.2,.85,front+.1],[w*.6,.835,front+.02]],.013,4,16,8)      // brace between the towers

  yield
  // ---- the tail ----
  const coda=u=>z1-.13-.09*u*u
  trave(riga(12,t=>[(2*t-1)*w*.74,.5,coda(2*t-1)]),.02,.052,4,.3)
  trave(riga(8,t=>[(2*t-1)*w*.6,.5+.008*sin(t*23),coda(2*t-1)+.04]),.018,.036,3,.5)
  lati(s=>{
    trave(riga(3,t=>[s*w*.5,.49,coda(.5)-.02-t*.12]),.045,.05,4);trave(riga(5,t=>[s*w*.5,.49-.08*t,coda(.5)-.14-t*.5]),.045,.055,5)
    cassa(s*w*.72,.68,z1-.24,.12,.07,.07,3);tubo([[s*.3,.3,z1-.44],[s*.42,.29,z1-.3],[s*.46,.29,z1-.12]],.029,4,10,12)
    lamiera(riga(4,t=>[[s*w*.74,.44,z1-.3-.6*t],[s*w*.77,.62,z1-.3-.6*t],[s*w*.72,.8,z1-.32-.6*t]]),3)
    tubo([[s*w*.62,.72,z1-.28],[s*w*.7,.62,z1-.19],[s*w*.62,.5,z1-.13],[s*w*.68,.42,z1-.16]],.006,7,16,5)
  })
  trave(riga(10,t=>[(2*t-1)*w*.72,.66,z1-.25]),.02,.035,5)
  rullo(0,.3,z1-.44,.088,.56,'x',10,18)
  lamiera(riga(5,t=>riga(8,q=>[(2*q-1)*w*.74,.43+.006*sin(q*19+t*7),z1-.24-t*.72])),3)
  lamiera(riga(3,t=>riga(8,q=>[(2*q-1)*w*.74,.43+.38*t,z1-.96])),3)

  yield
  // ---- the cabin behind a door ----
  cassa(0,.27,.1,w*.78,.02,.95,3,2);cassa(0,.4,.1,.1,.11,.7,3,2);trave(riga(6,t=>[(2*t-1)*w*.7,.78+.03*sin(t*6),-.62]),.16,.13,3,.5)
  lati(s=>{cassa(s*.38,.44,.12,.24,.08,.26,18,2,.6);trave([[s*.38,.5,.36],[s*.38,.8,.43],[s*.38,1.06,.5]],.22,.055,18,.7);trave([[s*.38,1.07,.5],[s*.38,1.2,.52]],.12,.045,18,.7)})

  yield
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(n),3,true));g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(f),2));g.setIndex(i)
  return g
}
const vert=/*glsl*/`
  attribute vec2 finish;
  varying vec3 vN,vL,vV;
  varying vec2 vM;
  void main(){vec4 q=modelViewMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vL=position;vV=-(q.xyz*mat3(viewMatrix));vM=finish;gl_Position=projectionMatrix*q;}
`
// Lit by the sky and by what sun gets in: grime, oil and scuffs instead of clean surfaces.
const frag=/*glsl*/`
  uniform vec3 sun,keyLight,bounce,paintRGB;
  uniform float under,surfaceTag,scoperto;
  varying vec3 vN,vL,vV;
  varying vec2 vM;
  float dado(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float nube(vec3 p){
    vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec2 e=vec2(0.,1.);
    return mix(mix(mix(dado(i),dado(i+e.yxx),f.x),mix(dado(i+e.xyx),dado(i+e.yyx),f.x),f.y),mix(mix(dado(i+e.xxy),dado(i+e.yxy),f.x),mix(dado(i+e.xyy),dado(i+e.yyy),f.x),f.y),f.z);
  }
  void main(){
    float m=floor(vM.x+.5),tondo=step(63.5,m);m-=64.*tondo;
    vec3 V=normalize(vV),N=normalize(mix(cross(dFdx(vV),dFdy(vV)),vN,tondo)+1e-7*V);if(dot(N,V)<0.)N=-N;
    float g=nube(vL*26.),h=nube(vL*vec3(150.,60.,150.)),aria=mix(vM.y/255.,max(vM.y/255.,.8),scoperto*smoothstep(.45,.75,vL.y));
    vec3 base=vec3(.0105);float metallo=0.,liscio=26.,lucido=.035;
    if(m==4.){base=vec3(.062,.063,.066)*(.6+.7*h);metallo=.55;liscio=38.;lucido=.2;}
    else if(m==5.){base=paintRGB*paintRGB*.5+.004;liscio=60.;lucido=.03;} // (no clear coat in here, dust on it; a share of the colour itself shone mint green)
    else if(m==6.){
      // fins in rows between flat tubes; where something leaned on them they lie over and shine
      float px=max(fwidth(vL.x),fwidth(vL.y)),r=abs(fract(vL.y*105.)-.5),riga=mix(smoothstep(.36,.42,r),.2,smoothstep(.0025,.006,px));
      float lame=mix(.5+.5*sin(vL.x*2600.+9.*nube(vL*vec3(60.,105.,60.))),.5,smoothstep(.0006,.0018,px));
      base=mix(vec3(.013)*(.5+lame),vec3(.045),riga)*mix(.7,2.1,smoothstep(.55,.8,nube(vL*vec3(17.,9.,17.))));metallo=.35;lucido=.09;
    }
    else if(m==7.){base=vec3(.0075);lucido=.03;liscio=14.;}
    else if(m==8.){base=vec3(.29,.28,.235);lucido=.05;}
    else if(m==9.){base=vec3(.12);metallo=1.;liscio=90.;lucido=.9;}
    else if(m==10.){base=mix(vec3(.05,.046,.042),vec3(.062,.036,.021),smoothstep(.35,.7,g));metallo=.2;lucido=.08;}
    else if(m==18.)base=vec3(.02,.0205,.022);
    // road dirt from below, a film of dust on what looks up
    float terra=smoothstep(.62,.2,vL.y)*(.35+.5*g)+.3*smoothstep(.3,1.,N.y)*g;
    base=mix(base*(.72+.5*g),vec3(.026,.022,.018),.45*min(1.,terra)*(1.-.6*metallo));
    lucido*=1.-.6*min(1.,terra);
    vec3 cielo=bounce*(1.05+.6*N.y)*aria,luce=keyLight*(1.-under*.95)*smoothstep(.2,.75,aria),H=normalize(V+sun),R=reflect(-V,N);
    float l=max(0.,dot(N,sun)),F=pow(1.-max(0.,dot(N,V)),5.);
    vec3 tinta=mix(vec3(1.),base*7.,metallo*.7);
    vec3 c=base*(cielo+luce*l)*(1.-.5*metallo);
    c+=tinta*bounce*aria*(lucido+F*.22)*(1.1+.9*smoothstep(-.15,.5,R.y))+tinta*luce*lucido*(.35*liscio/16.)*pow(max(0.,dot(N,H)),liscio);
    gl_FragColor=vec4(c,surfaceTag);
  }
`
export function telaio(u){
  const v={scoperto:{value:0}};for(const k of ['sun','keyLight','bounce','under','surfaceTag','paintRGB'])v[k]=u[k]??{value:k==='surfaceTag'?.78:k==='under'?0:new T.Color(.05,.05,.05)}
  return new T.ShaderMaterial({name:'Under the panels',uniforms:v,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
}
// For the warm-up: a scrap of it that is linked with the rest and never drawn.
export function provino(u){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(9),3,true));g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(6),2));g.setIndex([0,1,2])
  const m=new T.Mesh(g,telaio(u));m.name='Under the panels';m.visible=false;return m
}

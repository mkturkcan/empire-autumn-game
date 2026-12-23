// Pieghe • how the end of a car is pushed together, said twice: piegata for the corners of the body (damage-core.js, in the worker), piegheGLSL for every dot of
// the picture (damage.js). The corners stand some three centimetres apart, and an edge between two flat sheets of steel is much sharper than that: the second
// one draws it as sharp as the picture can show, and knows where the ridges run, for there the lacquer splits. Keep the two alike (tests/pieghe.test.js).
//   The bumper goes back nearly as it was, bent to a flat V round the point that was hit. Behind it the sheet is folded: the wing caves in behind the lamp and
//   stands out in sharp ridges with soft valleys between them, two or three down to the door; the bonnet has one high crease right across. In between the metal
//   stays smooth. (It was crumpled all over like foil, and nothing looked like steel.)
// No imports: the worker takes this file as it is.
const {abs,floor,hypot,max,min,sign,sin,sqrt}=Math
const clamp=(x,a,b)=>max(a,min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const LARGA=.31,T0=.08,T1=.25,T2=.6,T3=.98,TUTTO=(T2+T3-T0-T1)/2                 // a fold of the wing (m); where along the zone the sheet gives way
const salita=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return (b-a)*(u*u*u-u*u*u*u/2)+max(0,t-b)} // the integral of smooth(a,b,t)
const tondo=(d,r)=>d<r?.5*(d*d/r+r):d                                                 // (no sharper than the mesh can follow; the paint draws the edge)
const cresta=d=>{const q=1-d;return q*(.3+.7*q)}                                    // 1 on the ridge (d 0), 0 in the valley (d 1): sharp above, soft below
const vicina=x=>2*abs(x-floor(x+.5))
const giro=(y,x)=>{const g=x/(abs(x)+abs(y)+1e-5);return y<0?3+g:1-g}                // once round is 4, without a jump (an arc tangent is five thousand letters on a Mac)
// The shift of one point, in out: x, y, z, how much the sheet is squeezed there, and how near the crease of a fold it lies (0..1).
//   q: D how far in, centro, largo, alto what hit it, obl its slant, px where, seed. s -1 nose, 1 tail; L the zone; deck the height of the lid; e how far behind the end
export function piegata(q,s,L,deck,ox,oy,e,out){
  const S=q.seed,t=max(0,e/L)
  // what is beside or above the thing that hit is only dragged along
  const u=max(0,abs(ox-q.centro)-q.largo)/.46,v=max(0,oy-q.alto)/.42
  let p=(1-.66*smooth(0,1.25,u))*(1-.42*smooth(0,1.1,v))*(1-.5*min(1,abs(ox-q.px)/1.5))
  if(q.obl)p*=max(.2,1-max(0,abs(ox-q.px)-.1)*q.obl/(q.D+.12))
  p*=1+.05*sin(ox*2.3+S)
  const D=min(q.D*p*1.2,L*.6),c0=D/(L*TUTTO),c=clamp(c0*(smooth(T0,T1,t)-smooth(T2,T3,t)),0,.97),corsa=D-L*c0*(salita(T0,T1,t)-salita(T2,T3,t))
  const force=smooth(.05,.3,D),lift=sqrt(1-(1-c)*(1-c))                               // the sheet keeps its length: what it loses in length it gains in height
  const side=smooth(.52,.8,abs(ox)),top=smooth(deck-.27,deck-.07,oy),faccia=1-smooth(.1,.26,e)
  // the wings: a valley behind the lamp, a ridge before the wheel, one above it, slanting as the metal likes
  const w=(e-.36+.2*(oy-.62)+.05*sin(ox*3.1+S))/LARGA+.5+.12*sin(S*3.7),d=vicina(w),ridge=cresta(tondo(d,.1)),amp=.7+.3*sin(floor(w+.5)*12.9898+S)
  // the bonnet: one crease across, not quite straight, and from it slanting ones down to its corners
  const ec=L*(.43+.035*sin(S*5.1)+.06*ox)+.012*sin(ox*5.3+S),dt=min(1,abs(e-ec)/(e<ec?.36*L:.44*L)),tent=cresta(tondo(dt,.07)),mx=ox-.45*q.px
  const d3=vicina((e-ec)*2.1+abs(mx)*1.9+.12*sin(ox*6.1+e*3.7+S)+S*.7),raggi=cresta(tondo(d3,.12))-.4
  // where something struck: creases that run out from that place, and small dents close to it
  const X=ox-q.px,Y=oy-.55,far=hypot(X,Y),d1=vicina(giro(Y,X)*1.75+S+.5*sin(far*4)),raggio=smooth(.06,.3,far)*(1-smooth(.75,1.5,far)),presso=1-smooth(.5,1.3,far)
  const d2=vicina(oy*2.6-ox*1.3+.5*sin(ox*3.7+S)+S*1.7),botta=(cresta(tondo(d1,.16))-.4)*raggio+.55*(cresta(tondo(d2,.16))-.4)*presso
  // close to the folds and where the sheet is squeezed most it is crumpled finer
  const g1=ox*4.1+oy*3.3+e*5.2+.45*sin(oy*6.1-e*4.3+S*2)+S,g2=oy*4.7-ox*3.6+e*3.9+.45*sin(ox*5.3+e*5.1+S)+S*1.7,stretta=max(smooth(.45,.85,c),.7*faccia*(1-smooth(.2,.8,far)))*(.65+.35*sin(floor(g1+.5)*7.3+floor(g2+.5)*4.1+S))
  const fino=(cresta(tondo(vicina(g1),.25))*cresta(tondo(vicina(g2),.25))*1.6-.3)*stretta,ala=side*(1-.55*top)
  out[0]=sign(ox)*ala*(lift*force*(LARGA*.5*amp*(ridge-.36)+.018*fino)+.05*force*faccia*botta)
  out[1]=top*lift*force*(.17*tent+.05*raggi*(1-.5*tent)+.017*fino)-(1-top)*.05*force*(1-t)*(1-t)
  out[2]=-s*(corsa+faccia*force*(.085*botta+.018*fino))
  const near=1-smooth(0,.24,d),crest=max(1-smooth(0,.14,dt),.7*(1-smooth(0,.2,d3)))*top,urto=faccia*max((1-smooth(0,.26,d1))*raggio,.8*(1-smooth(0,.24,d2))*presso)
  out[3]=.75*c*force
  out[4]=max(max(near*ala*amp*smooth(.15,.6,lift),crest*smooth(.1,.5,lift)),.8*urto)*force
}

// What the paint has to know, for the nose and for the tail: how far in, middle and half width of what struck, its upper edge; slant, place, seed, length of the
// zone; height of the lid, where the end stood, and two numbers that hang on the seed alone. (Flat lists of two vec4 each.)
export const piegheUniforms=()=>({capo1:{value:new Float32Array(8)},capo2:{value:new Float32Array(8)},capo3:{value:new Float32Array(8)}})
// segni: what the solver has folded nose and tail with (DentSolver.segni), or nothing: a sound car.
export function piegaDi(u,segni){
  for(const n of [0,1]){
    const a=segni?.[n],p=u.capo1.value,q=u.capo2.value,r=u.capo3.value
    if(!a){p[4*n]=0;continue}
    for(let i=0;i<4;i++){p[4*n+i]=a[i];q[4*n+i]=a[4+i]}
    r[4*n]=a[8];r[4*n+1]=a[9];r[4*n+2]=.5+.12*sin(a[6]*3.7);r[4*n+3]=.43+.035*sin(a[6]*5.1)
  }
}
export const piegheGLSL=/*glsl*/`
  uniform vec4 capo1[2],capo2[2],capo3[2];
  float riga;  // how far the next ridge is (m); a weak one never comes near
  float fondo; // how deep in a valley (0..1)
  // (four folds at a time; on a Mac every letter of this program is waited for)
  vec4 cresta(vec4 d,vec4 r){d=1.-mix(d,.5*(d*d/r+r),step(d,r));return d*(.3+.7*d);}
  vec4 vicina(vec4 x){return 2.*abs(x-floor(x+.5));}
  float salita(float a,float b,float t){float u=clamp((t-a)/(b-a),0.,1.);return (b-a)*(u*u*u-u*u*u*u/2.)+max(0.,t-b);}
  float giro(float y,float x){float g=x/(abs(x)+abs(y)+1e-5);return y<0.?3.+g:1.-g;}
  // (k: how sharp, 1 as the corners have it)
  vec3 spinta(int n,vec3 o,float k){
    vec4 q=capo1[n],r=capo2[n],z=capo3[n];
    float s=n==0?-1.:1.,S=r.z,L=r.w,x=o.x,y=o.y,e=(z.y-o.z)*s,t=max(0.,e/L),X=x-r.y,Y=y-.55,far=length(vec2(X,Y));
    vec4 a=sin(vec4(2.3,3.1,5.3,3.7)*x+S),b=sin(vec4(x*6.1+e*3.7,y*6.1-e*4.3+S,x*5.3+e*5.1,far*4.-S)+S),f=smoothstep(vec4(.06,.75,.5,.2),vec4(.3,1.5,1.3,.8),vec4(far));
    vec2 u=1.-vec2(.66,.42)*smoothstep(vec2(0.),vec2(.575,.462),vec2(abs(x-q.y)-q.z,y-q.w));
    float p=u.x*u.y*(1.-.5*min(1.,abs(X)/1.5))*(1.+.05*a.x);
    if(r.x>0.)p*=max(.2,1.-max(0.,abs(X)-.1)*r.x/(q.x+.12));
    float D=min(q.x*p*1.2,L*.6),c=D/(L*.625),corsa=D-L*c*(salita(.08,.25,t)-salita(.6,.98,t));
    c=clamp(c*(smoothstep(.08,.25,t)-smoothstep(.6,.98,t)),0.,.97);
    vec4 g=smoothstep(vec4(.05,.52,z.x-.27,.1),vec4(.3,.8,z.x-.07,.26),vec4(D,abs(x),y,e));
    float force=g.x,top=g.z,faccia=1.-g.w,ala=g.y*(1.-.55*top),lift=sqrt(c*(2.-c)),raggio=f.x*(1.-f.y),presso=1.-f.z,w=(e-.36+.2*(y-.62)+.05*a.y)/.31+z.z,ec=L*(z.w+.06*x)+.012*a.z,l=abs(e-ec),amp=.7+.3*sin(floor(w+.5)*12.9898+S);
    vec4 d=vicina(vec4(w,(e-ec)*2.1+abs(x-.45*r.y)*1.9+.12*b.x+S*.7,giro(Y,X)*1.75+S+.5*b.w,y*2.6-x*1.3+.5*a.w+S*1.7)),C=cresta(d,vec4(.1,.12,.16,.16)*k);
    vec4 h=vec4(x*4.1+y*3.3+e*5.2+.45*b.y+S,y*4.7-x*3.6+e*3.9+.45*b.z+S*1.7,0.,0.);
    float stretta=max(smoothstep(.45,.85,c),.7*faccia*(1.-f.w))*(.65+.35*sin(dot(floor(h.xy+.5),vec2(7.3,4.1))+S));
    h=vicina(h);h.z=min(1.,l/(e<ec?.36*L:.44*L));vec4 H=cresta(h,vec4(.25,.25,.07,1.)*k);
    float fino=(H.x*H.y*1.6-.3)*stretta,botta=(C.z-.4)*raggio+.55*(C.w-.4)*presso;
    vec4 v=vec4(.155,.177,.45*far,.172)*d-.02*force*vec4(ala*amp*smoothstep(.15,.6,lift),.72*top*smoothstep(.1,.5,lift),.95*faccia*raggio,.75*faccia*presso);
    riga=.02+min(min(min(v.x,v.y),min(v.z,v.w)),min(l-.02*top*smoothstep(.1,.5,lift)*force,min(h.x*.068,h.y*.071)-.01*stretta*force));
    C=1.-C;fondo=force*clamp(ala*lift*amp*C.x*C.x+faccia*(.5*C.z*raggio+.4*C.w*presso)+top*lift*(.55-.55*H.z)*C.y,0.,1.);
    return vec3(sign(x)*ala*(lift*force*(.155*amp*(.64-C.x)+.018*fino)+.05*force*faccia*botta),
      top*lift*force*(.17*H.z+.05*(.6-C.y)*(1.-.5*H.z)+.017*fino)-(1.-top)*.05*force*(1.-t)*(1.-t),-s*(corsa+faccia*force*(.085*botta+.018*fino)));
  }
  // The normal of the folded sheet in the car's own frame. o: the dot on the sound body, n: its normal there, px: how much of the body one dot covers (m).
  // quanto: how much of it counts there.
  vec3 piegato(vec3 o,vec3 n,float px,out float quanto){
    quanto=0.;riga=9.;fondo=0.;int c=o.z<0.?0:1;if(capo1[c].x<.03)return n;
    float e=(capo3[c].y-o.z)*(c==0?-1.:1.);if(e>capo2[c].w)return n;
    float k=clamp(px*130.,.12,1.),h=max(.003,px);
    vec3 a=normalize(cross(abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),n)),b=cross(n,a),A[3];
    // (one call in a loop: a compiler that writes every function out where it is called would do this one three times. The dot itself comes last, it leaves riga and fondo.)
    for(int i=0;i<3;i++)A[i]=spinta(c,o+h*(i==0?a:i==1?b:vec3(0.)),k);
    quanto=1.-smoothstep(.8,1.,e/capo2[c].w);
    return normalize(cross(a+(A[0]-A[2])/h,b+(A[1]-A[2])/h));
  }
`

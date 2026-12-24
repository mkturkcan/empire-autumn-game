// The needle trees of the real roads: hemlock, white pine, balsam fir, red spruce.
// What their mesh (conifere.js), their pictures (tools/foglie-aghi.mjs), their far
// cards (tools/chiome.mjs) and their shaders (vegetation.js) have in common.
//
// A tree is a stem with boughs, a bough one of a few patterns (ramo), cut to its
// length from the tip. Near by, a bough is 10 to 100 single shoots; farther off it
// is one picture of exactly those shoots. Both are flattened sprays that turn about
// their own axis to the eye, as wide as a body of that cross-section looks from
// there (spiga): no card is ever seen edge-on and nothing flips.
import {clamp,mix,add,dot,cross,len,norm,rot,UP,random} from './chioma-base.js'
import {META,FINE} from './cambio.js'
const {sin,cos,abs,min,max,pow,floor,hypot,round}=Math
// How much more than on a valley road the snow holds to the boughs: a little everywhere, a lot where rime grows on Whiteface.
const CARICO=(globalThis.__route??new URLSearchParams(globalThis.location?.search??'').get('route'))==='whiteface'?.3:.14
// (Whiteface: from 830 m on the load grows, at 1160 m a tree is more white than green)
export const PESO=CARICO>.2?'(.3+.4*smoothstep(150.,480.,P.y))':CARICO.toFixed(2)

// row, col: first of four atlas cells: 0, 1 shoots, 2, 3 boughs (hemlock and pine one
// pattern in each, fir and spruce two in one). shoot, bough: metres
// of one picture; flat: thickness of a shoot and of a bough against its width;
// corto: what is left of the length of a shoot that points at the eye. alta: half the
// height of a bough seen from the side, as its picture shows it (tools/foglie-aghi.mjs).
export const specie=[
  {nome:'hemlock',row:3,col:0,shoot:[.9,.225],bough:[4.2,2.1],flat:[.62,.55],alta:.57,corto:.42,H:20.5},
  {nome:'pine',row:3,col:4,shoot:[.36,.36],bough:[4.4,2.2],flat:[.92,.42],alta:.5,corto:.86,H:20.5},
  {nome:'fir',row:4,col:0,shoot:[.64,.16],bough:[2.4,1.2],flat:[.8,.46],alta:.29,corto:.42,H:14.92}]
// Sixteen trees from three sets of boughs, four of a kind: 0 hemlock 4 pine 8 balsam fir
// 12 Norway spruce on a lawn, 13 red spruce. Width at the foot | unevenness of the boughs | how they hang | share of
// missing ones | turn about the stem | more on one side | metres of stem whose boughs are
// dead | a bite out of the crown, where a neighbour stood or fell: height, half height
// (shares of the tree), side, depth.
export const forme=[
  [1,.2,0,.04,1.2,.1,2.6,.5,.2,1,0],[.84,.32,.012,.12,1.2,.24,5.6,.46,.13,2.2,.6],
  [1.08,.2,.006,.07,1.3,.2,1.4,.3,.12,4.1,.45],[.72,.36,.016,.18,1.3,.18,6.8,.64,.1,.4,.7],
  [1,.26,0,.05,1.3,.16,7,.5,.2,1,0],[.84,.34,-.004,.14,1.3,.3,8.6,.7,.12,3.3,.65],
  [1.12,.3,.004,.1,1.3,.4,8.2,.55,.12,5.2,.55],[1,.36,0,.18,1.3,.2,10,.78,.09,1.9,.5],
  [.84,.12,-.012,.02,.5,.06,.5,.5,.2,1,0],[1.06,.2,0,.05,.6,.12,1.3,.42,.12,2.4,.45],
  [.7,.2,-.008,.07,.5,.16,2.6,.6,.1,5.3,.5],[1.18,.28,.012,.13,.7,.28,3.6,.4,.16,.7,.65],
  [1.3,.13,.03,.015,.5,.07,.7,.5,.2,1,0],[.98,.34,.055,.12,.9,.28,3.4,.52,.13,3.7,.6],
  [1.3,.24,.04,.08,.8,.2,1,.34,.12,1.6,.4],[.86,.4,.06,.18,1,.34,4.6,.7,.1,5,.65]]
// (small numbers: the same in the 32 bits of the shader)
export const chi=(id,s)=>{let p=id*.1031+s*.11369+.137;p-=floor(p);p*=p+33.33;p*=p+p;return p-floor(p)}
const fr=x=>x-floor(x),sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// (mis: its size. The open crown of an old pine, its few long limbs, the bare foot of an old
// hemlock: at a third of the height that is a torn sprig. What is young is a dense cone)
// (code: SOLO is a spruce that grew up in the open, on a green, in a garden: planted, green
// to the ground, its side twigs hanging from the boughs like curtains. Only those are form 12)
export const SOLO=-.0004
export const varieta=(slot,pick,mis=1,code=0)=>{
  if(slot===4&&abs(code-SOLO)<5e-5)return 12
  let q=floor(fr(pick*17.3)*3.999);if(mis<.5)q&=2;const base=slot===3?(mis<.5||fr(pick*53.7)<.7?0:4):pick<.50013?8:12
  return base===12&&!q?(mis<.5?14:13+floor(fr(pick*29.7)*2.999)):base+q
}
export const alto=v=>v<8?20.5:14.92
// White pines stand above the wood: everything over breast height is drawn out by a fifth.
export const PINO=.2
const erge=(y,v)=>v>3&&v<8?y+PINO*max(0,y-1.3):y
export const gira=(p,a)=>[p[0]*cos(a)-p[2]*sin(a),p[1],p[0]*sin(a)+p[2]*cos(a)]
// s: the number of the tree, from which every bough has its own turn, length and droop
export function porta(p0,id,v,s=v,morto=false){
  const [wide,rough,droop,,turn,bias,,by,bh,ba,bs]=forme[v],p=gira(p0,(chi(id,s)-.5)*turn),t=clamp(p[1]/alto(v)),arm=max(1e-4,hypot(p[0],p[2])),w=v*1.9
  let f=mix(wide,1,t*t)*(v===12?mix(.66,1,sm(0,.2,t)):1)*(1+rough*(2*chi(id,s+8)-1)+bias*(p[0]*cos(w)+p[2]*sin(w))/arm)
  f*=1-bs*(1-sm(.4,1,abs(t-by)/bh))*sm(-.1,.6,(p[0]*cos(ba)+p[2]*sin(ba))/arm)
  // a dead bough: mostly broken off short, hanging, no two at the same slope
  if(morto)f*=.1+.95*chi(id,s+32)**2
  return [p[0]*f,p[1]-droop*arm*arm*(1-.6*t)+arm*((chi(id,s+16)-.5)*(morto?.8:v>3&&v<8?.34:.16)-(morto?.16:0)),p[2]*f]
}
// the top shoot of a hemlock hangs over
export const cima=p=>{const e=max(0,(p[1]-18.3)/2.2);return [p[0]+.6*e*e,p[1]-.35*e*e,p[2]]}
// Side twigs of a spruce in the open hang straight down from the bough and its forks, long
// and limp, those near the tip less; what carries the bough on stays with it. o along the
// twig, n its upper side (both of length 1), h its socket, k a number of its own.
export function pende(o,n,h,k){
  const r=hypot(h[0],h[2])||1,x=h[0]/r,z=h[2]/r,l=hypot(o[0],o[2])||1,g=(1-sm(.74,.95,(o[0]*x+o[2]*z)/l))*sm(.12,.5,r)*(.66+.3*k)
  const d=norm([o[0]*(1-g),o[1]*(1-g)-g,o[2]*(1-g)]),m=[n[0]*(1-g)+x*g,n[1]*(1-g),n[2]*(1-g)+z*g]
  return {o:d,n:norm(add(m,d,-dot(m,d))),l:1+.6*g}
}
export function spiga(o,n,e,sg,flat,corto,giu=false){
  const L=len(o)||1e-6,a=o.map(x=>x/L),w=len(n)||1e-6,nn=n.map(x=>x/w),b=cross(a,nn);let s=cross(a,e);const l=len(s);s=l>1e-4?s.map(x=>x/l):b
  // (giu: the picture of a whole bough with curtains: most of it hangs below the wood,
  // and its twigs, which point on along the bough, hang plumb: the lower edge moves back)
  const w0=w*hypot(dot(s,b),flat*dot(s,nn)),sotto=giu&&sg*s[1]<0,ws=w0*(giu?mix(1,sotto?TENDA[0]:TENDA[1],abs(s[1])):1),u=cross(e,s),k=L*max(0,corto-l),q=sotto?TENDA[2]*w0*abs(s[1]):0
  return [0,1,2].map(i=>o[i]+s[i]*sg*ws+u[i]*k-a[i]*q)
}
// how far below and above its wood the picture of a bough with curtains reaches
const TENDA=[3,.55,.8]
// metres of dead stem on this tree
const morta=(v,s)=>forme[v][6]*(.65+.7*fr(s*.377))
// The whole mesh as the shader places it: tree space, form v, seen from eye (a point)
// or, with far, from the direction eye. s: number of the tree, cut: height at which its
// top broke off. eye may also be a function (axis, upper side, vertex) that gives the side a
// spray turns to: the export has no eye. Returns {pos, gone, shift (in u of the atlas), nor}.
export function posa(g,slot,v,eye,far=false,s=v,cut=99){
  const A=n=>g.attributes[n].array,pos=A('position').slice(),nor=A('normal').slice(),info=A('info'),lato=A('lato'),asse=A('asse'),vento=A('vento'),n=pos.length/3,gone=new Uint8Array(n),kk=v<4?0:v<8?1:2,k=specie[kk],D=morta(v,s)
  for(let i=0;i<n;i++){
    const p=[pos[i*3],pos[i*3+1],pos[i*3+2]],x=info[i*4],card=x>1.5,id=floor(vento[i*4+2]+1e-4)
    if(!card&&info[i*4+3]<1e-4){if(p[1]>cut)p[1]=cut+min(p[1]-cut,.3);const q=v<4?cima(p):p;pos.set([q[0],erge(q[1],v),q[2]],i*3);continue}
    if(slot===3&&(id>199)!==(v>3)){gone[i]=1;continue}
    const c=card?round((x-(x>2?2.4:1.8))*100):0,sg=(c&1)*2-1,tipo=c>>1,capo=id<1||id>299,y=quota(kk,id),dead=!capo&&(y<D||chi(id,s+40)<.03)
    if(capo?cut<98:y>cut||chi(id,s+24)<(dead?.3:forme[v][3])){gone[i]=1;continue}
    if(card&&(tipo===1?!dead:dead)||tipo===2&&v<12){gone[i]=1;continue}
    const o0=[lato[i*3],lato[i*3+1],lato[i*3+2]],h0=[p[0]-o0[0],p[1]-o0[1],p[2]-o0[2]],a=id?(chi(id,s)-.5)*forme[v][4]:0
    let h=id?porta(h0,id,v,s,dead):h0
    if(!card){const q=porta(p,id,v,s,dead),r=v<4?cima(q):q;pos.set([r[0],erge(r[1],v),r[2]],i*3);continue}
    let o;if(x<2){const q=id?porta(p,id,v,s,dead):p;o=add(q,h,-1)}else o=gira(o0,a)
    if(v<4)h=cima(h);h=[h[0],erge(h[1],v),h[2]]
    let N=gira([asse[i*3],asse[i*3+1],asse[i*3+2]],a)
    if(v===12&&id&&!tipo&&x>2){const L=len(o)||1e-6,W=len(N)||1e-6,t=pende(o.map(q=>q/L),N.map(q=>q/W),h,fr(vento[i*4+3]*7.31));o=t.o.map(q=>q*L*t.l);N=t.n.map(q=>q*W)}
    const e=eye.call?eye(norm(o),norm(N),i):far?eye:norm(add(eye,h,-1)),f=tipo?1:k.flat[x<2?1:0]
    // (a hand in front of the wood it grows from)
    pos.set(add(add(h,spiga(o,N,e,sg,f,x<2?.3:tipo?.4:k.corto,v===12&&x<2)),e,x<2?0:.018),i*3)
    nor.set(gira([nor[i*3],nor[i*3+1],nor[i*3+2]],a),i*3)
  }
  return {pos,gone,nor,shift:v>11?.125:0}
}

// ---------------------------------------------------------------- the boughs
// Pattern j of a bough at full length. Frame: x out along the bough, 0 at its tip,
// y up, z to the side. shoots {p socket, d axis, n upper side, l, q picture, f mirrored};
// legni: side branches that show their wood {a, b, ra, rb}.
export function ramo(k,j){
  // (fronde: the side branches with all that sits on them, for the small sprays of the middle distance)
  const s=specie[k],R=random(9001+k*131+j*17),el=[],legni=[],fronde=[],L=s.bough[0],ultimo=l=>fronde.push({...el[el.length-1],l})
  const put=(p,d,l,roll,lift=0)=>{const dd=norm(d);let n=norm(add(add(UP,dd,-dot(UP,dd)),[0,0,1],lift));n=rot(n,dd,(R()-.5)*2*roll);el.push({p,d:dd,n,l:min(l,s.shoot[0]*.97),q:floor(R()*(k===2?3:6)),f:R()<.5?1:-1})}
  let sd=R()<.5?1:-1
  if(k===2){
    // shoots one behind the other along the bough, then side twigs left and right
    for(let a=.24;a<L*.92;a+=a<.3?.26:.38){put([-a,.012,0],[1,0,0],a<.3?.27:.53,.3);el[el.length-1].dritto=true}
    for(let a=.07;a<L*.95;a+=(.066+.034*min(1,a))*(.65+.7*R())){
      sd=R()<.18?sd:-sd
      const l=clamp((.075+.46*pow(a,.86))*(.68+.56*R()),.1,.62)*(a>1.4?1-.4*(a-1.4):1),an=(1.02-.22*min(1,a))*(.82+.36*R()),d=norm([cos(an),(R()-.6)*.42,sd*sin(an)]),p=[-a,(R()-.5)*.02,0]
      put(p,d,l,.5);ultimo(l)
      if(l>.3)for(let u=.26+.1*R(),q=R()<.5?1:-1;u<.8;u+=.25*(.8+.4*R())){q=-q;put(add(p,d,l*u),add(rot(d,UP,q*(.6+.5*R())),UP,(R()-.6)*.5),(l*(1-u)*.8+.09)*(.7+.6*R()),.6)}
    }
  }else if(k===0){
    for(let a=.4;a<L*.74;a+=a<.5?.36:.56){put([-a,.01,0],[1,0,0],a<.5?.42:.8,.25);el[el.length-1].dritto=true}
    for(let a=.1;a<L*.93;a+=(.1+.06*min(1,a/1.4))*(.65+.7*R())){
      sd=R()<.2?sd:-sd
      const l=clamp((.15+.52*pow(a,.75))*(.66+.6*R()),.16,1.2)*(a>2.4?1-.32*(a-2.4):1),an=(1.02-.18*min(1,a/2))*(.8+.4*R()),d=norm([cos(an),-.12-.5*R(),sd*sin(an)]),p=[-a,0,0],l1=min(l,.84)
      put(add(p,d,l-l1),add(d,UP,-.1),l1,.3);ultimo(l);fronde[fronde.length-1].p=p
      if(l-l1>.06)legni.push({a:p,b:add(p,d,l-l1+.1),ra:.0075,rb:.005})
      if(l>.36)for(let u=.2+.1*R(),q=R()<.5?1:-1;u<.86;u+=.2*(.7+.6*R())){q=-q;put(add(p,d,l*u),add(rot(d,UP,q*(.62+.5*R())),UP,-.2-.5*R()),(l*(1-u)*.72+.13)*(.7+.6*R()),.6)}
    }
  }else{
    // white pine: a long bare limb. What it grew in one year forks in a whorl at its end,
    // and only the last two or three years carry needles: so there are soft clumps at the
    // ends of the side branches, some standing up, some lying, with bare wood and sky between.
    const plume=(p,d,l)=>put(p,add(add(d,UP,.3+.55*R()),[R()-.5,R()-.5,R()-.5],.75),l,1.5)
    const ciuffo=(p,d,l,n)=>{for(let i=0;i<n;i++)plume(add(p,d,l*(i+.2+.6*R())/n),d,.3+.06*R())}
    ciuffo([-.62,.01,0],[1,.05,0],.46,6)
    for(let a=.36,n=0;a<L*.78;a+=.34+.14*R()+.07*a,n++)for(const side of [1,-1]){
      if(n&&R()<.13)continue
      const l=clamp((.24+.52*a)*(.62+.6*R()),.22,1.25)*(a>2.4?1-.3*(a-2.4):1),an=.92*(.7+.6*R()),d=norm([cos(an),-.08+.36*R(),side*sin(an)]),p=[-a-.1*R(),0,0],v=min(l,.5)
      legni.push({a:p,b:add(p,d,l*.94),ra:.006+.007*l,rb:.003});fronde.push({p,d,n:norm(add(add(UP,d,-dot(UP,d)),[0,0,1],.5*sin(a*37))),l:l*1.12,f:n&1?1:-1})
      ciuffo(add(p,d,l-v),d,v,max(2,round(v/.095)))
      if(l>.36)for(const q of [1,-1]){
        const u=.4+.32*R(),d2=norm(add(rot(d,UP,q*(.55+.45*R())),UP,.3*R())),l2=.2+.3*(1-u)*l+.1*R(),p2=add(p,d,l*u)
        legni.push({a:p2,b:add(p2,d2,l2),ra:.005,rb:.003});ciuffo(add(p2,d2,l2*.25),d2,l2*.75,3)
      }
    }
  }
  fronde.push({p:[-.17*L,.01,0],d:[1,0,0],n:UP,l:.17*L,f:1})
  return {el,legni,fronde,L}
}

// Every bough of a mesh, lowest first, numbered: 1.. (pine 200..); q its line, five
// spans from the stem to the tip. moncone: what is left of a limb that fell long ago.
const r1=(slot,y)=>slot===3?.3*pow(clamp(1-(y+.6)/21.1),.9)+.011:.19*pow(clamp(1-(y+.6)/15.52),.9)+.011
export const fusto=r1
export function impalcatura(k){
  const slot=k===2?4:3,H=specie[k].H,R=random(6607+k*7919),out=[]
  const bough=(y,az,L,e0,sag,su,cross0=0,moncone=false)=>{
    const d=[cos(az),0,sin(az)],b=[-d[2],0,d[0]],c=1/hypot(1,e0),r=r1(slot,y)*.7,bend=(R()-.5)*.24,q=[]
    for(let i=0;i<=5;i++){const t=i/5,x=r+L*t*c,z=bend*L*t*t;q.push([d[0]*x+b[0]*z,max(.22,y+L*c*(e0*t-sag*2*t*(1-t)-cross0*pow(t,2.2)+su*t*t*t)),d[2]*x+b[2]*z])}
    out.push({y,az,L,q,j:R()<.5?0:1,m:R()<.5?1:-1,top:y/H,sh:.9+.2*R(),moncone})
  }
  let az=R()*6
  if(k===2)for(let y=.36;y<H-.5;y+=.31*(.8+.4*R())){
    const u=(y-.36)/(H-.36),n=max(4,round(5.9-1.9*u+(R()-.5)*1.3)),t0=R()*6.283,base=1.93*pow(1-u,.9)
    for(let i=0;i<=n;i++){const weak=i===n,L=(base*(R()<.12?.62:.8+.36*R())+.17)*(weak?.6:1);bough(y+(weak?.16:(R()-.5)*.1),t0+(i+(weak?.5:0))/n*6.283+(R()-.5)*.5,L,mix(-.3,.8,pow(u,1.5))+(R()-.5)*.24,.26*(1-u),.18*(1-.6*u))}
  }
  if(k===0){
    for(let y=.9;y<2.1;y+=.3+.3*R())bough(y,R()*6.283,.1+.45*R()*R(),(R()-.4)*.5,0,0,0,true)
    for(let y=2.1;y<H-.5;y+=mix(.175,.135,(y-2.1)/18.4)*(.7+.6*R())){
      const u=(y-2.1)/(H-2.1);az+=2.4+(R()-.5)*.9
      bough(y,az,min(4.1,4.4*pow(1-u,.82)*(R()<.25?.4+.3*R():.68+.46*R())+.22),mix(.1,.75,u*u)+(R()-.5)*.2,0,0,mix(.42,.3,u))
    }
  }
  if(k===1){
    for(let y=1.6;y<6.8;y+=.3+.55*R())bough(y,R()*6.283,.1+.5*R()*R(),(R()-.3)*.5,0,0,0,true)
    // tiers of a few long level limbs with the sky between them, longest above the middle:
    // the crown of an old one is a stack of plates, flat at the top
    for(let y=7;y<H-.5;y+=mix(1.3,.8,(y-7)/13)*(.75+.5*R())){
      const u=(y-7)/(H-7),n=max(3,round(4.3-.6*u+(R()-.5)*1.8)),t0=R()*6.283,top=mix(3.1,4.1,sm(0,.5,u))*pow(max(0,1-pow(u,3.4)),.75)+.45
      for(let i=0;i<n;i++)bough(y+(R()-.5)*.34,t0+i/n*6.283+(R()-.5)*.7,min(4.25,top*(.62+.55*R())),mix(.04,.3,u*u)+(R()-.5)*.2,.1,.2)
    }
  }
  out.sort((a,b)=>a.y-b.y);out.forEach((b,i)=>{b.id=(k===1?200:1)+i})
  return out
}
export const palchi=[0,1,2].map(impalcatura)
// height of the bough with this number, for the shader a cubic through all of them
const quote=palchi.map(l=>{
  const n=l.length,i0=l[0].id,M=[0,1,2,3].map(()=>Array(5).fill(0))
  for(const b of l){const x=(b.id-i0)/n,q=[1,x,x*x,x*x*x];for(let i=0;i<4;i++){for(let j=0;j<4;j++)M[i][j]+=q[i]*q[j];M[i][4]+=q[i]*b.y}}
  for(let i=0;i<4;i++){const d=M[i][i];for(let j=i;j<5;j++)M[i][j]/=d;for(let r=0;r<4;r++)if(r!==i){const f=M[r][i];for(let j=i;j<5;j++)M[r][j]-=f*M[i][j]}}
  return {i0,n,c:M.map(r=>r[4])}
})
export function quota(k,id){const {i0,n,c}=quote[k],x=(id-i0)/n;return c[0]+x*(c[1]+x*(c[2]+x*c[3]))}

// ---------------------------------------------------------------- vertex side
// The number of a shoot within its bough: the near trees carry it, and so does the picture of
// the whole bough (tools/foglie-aghi.mjs, foglie-n.png A). From one level to the next every
// shoot leaves the near tree when it appears in the picture, whole, one after the other.
export const numero=i=>(floor((i+1)*.6180339887%1*250)+2.5)/255
const turno='float turno(float n,float z,float pick){return fract(n+floor(z*200.+.5)*.377+pick*91.);}'
const tab=(name,f)=>'const vec4 '+name+'[16]=vec4[16]('+forme.map(r=>'vec4('+f(r).map(x=>x.toFixed(4)).join(',')+')').join(',')+');'
export const aghiVert=/*glsl*/`
// The needle trees (aghi.js: keep in step with porta, spiga, posa there).
${tab('formaA',r=>r.slice(0,4))}
${tab('formaB',r=>[r[4],r[5],r[6],0])}
${tab('formaC',r=>r.slice(7,11))}
uniform vec4 fronde; // cambio.js
uniform float rado; // how much wider each shoot is where fewer are drawn (conifere.js dirada)
vec3 faccia; // the upper side of this spray, for the wind
${turno}
float chi(float id,float s){float p=fract(id*.1031+s*.11369+.137);p*=p+33.33;p*=p+p;return fract(p);}
int varieta(float slot,float pick,float mis){
  if(slot>3.5&&abs(fallCode-(${SOLO}))<.00005)return 12;
  int q=int(floor(fract(pick*17.3)*3.999));if(mis<.5)q=q/2*2;
  if(slot>3.5&&pick>=.50013&&q==0)q=mis<.5?2:1+int(floor(fract(pick*29.7)*2.999));
  return (slot<3.5?(mis<.5||fract(pick*53.7)<.7?0:4):pick<.50013?8:12)+q;
}
// one in fourteen has lost its top, of the dead ones every second
float rotto(float slot,float pick){return fract(pick*43.1)<(fallCode*17.7778>=7.?.5:.045)?(slot<3.5?20.5:14.92)*(.55+.36*fract(pick*91.3)):99.;}
float quota(int v,float id){
  ${quote.map((q,k)=>(k<2?'if(v<'+(k*4+4)+')':'')+'{float x=(id-'+q.i0+'.)/'+q.n+'.;return '+q.c[0].toFixed(4)+'+x*('+q.c[1].toFixed(4)+'+x*('+q.c[2].toFixed(4)+'+x*'+(q.c[3]<0?'('+q.c[3].toFixed(4)+')':q.c[3].toFixed(4))+'));}').join('\n  ')}
}
// z: four numbers of this bough on this tree (turn, length, droop, length when dead)
vec4 sorte(float id,float s){return vec4(chi(id,s),chi(id,s+8.),chi(id,s+16.),chi(id,s+32.));}
// Metres along the sun until out of the tree's own crown: there its needles ask the shadow map,
// their own shade they have from the exposure. p, s: point and sun in the space of the tree, its
// width and height taken out. (With an ellipsoid of one width for all, the outer curtains of a wide
// spruce stood between that point and the sun: black near by, light as soon as it was a card.)
float uscita(vec3 p,vec3 s,float slot){
  vec3 c=vec3(0.,slot>3.5?4.5:slot<3.2?7.:14.,0.),r=slot>3.5?vec3(3.6,11.2,3.6):slot<3.2?vec3(5.7,14.5,5.7):vec3(7.,12.5,7.),o=(p-c)/r,d=s/r;
  float a=dot(d,d),b=dot(o,d),q=b*b-a*(dot(o,o)-1.);
  return q<0.?0.:max(0.,(-b+sqrt(q))/a);
}
float uscita(vec3 p,vec3 s,float wide,float high,float slot){vec3 g=vec3(wide,high,wide);return uscita(p/g,s/g,slot);}
float carico=0.; // how far snow bends the boughs down, per metre squared of their reach
vec3 porta(vec3 p,int v,vec4 z,vec2 cs,float morto,float qui){
  p.xz=vec2(p.x*cs.x-p.z*cs.y,p.x*cs.y+p.z*cs.x);
  vec4 A=formaA[v],C=formaC[v];float t=clamp(p.y/(v<8?20.5:14.92),0.,1.),arm=max(1e-4,length(p.xz)),w=float(v)*1.9;
  float f=mix(A.x,1.,t*t)*(v==12?mix(.66,1.,smoothstep(0.,.2,t)):1.)*(1.+A.y*(2.*z.y-1.)+formaB[v].y*dot(p.xz,vec2(cos(w),sin(w)))/arm);
  f*=1.-C.w*(1.-smoothstep(.4,1.,abs(t-C.x)/C.y))*smoothstep(-.1,.6,dot(p.xz,vec2(cos(C.z),sin(C.z)))/arm);
  // a dead bough: mostly broken off short, hanging, no two at the same slope
  f*=mix(1.,.1+.95*z.w*z.w,morto)*qui;
  return vec3(p.x*f,p.y-((A.z+carico)*arm*arm*(1.-.6*t)-arm*((z.z-.5)*mix(v>3&&v<8?.34:.16,.8,morto)-.16*morto))*qui,p.z*f);
}
vec2 stortura; // which way storm and snow have bent the leader of this tree, and how far
vec3 cima(vec3 p,int v){
  if(v>7){float e=max(0.,p.y-10.8)/4.1;p.xz+=stortura*e*e;p.y-=.45*length(stortura)*e*e*e;}
  if(v<4){float e=max(0.,(p.y-18.3)/2.2);p+=vec3(.6,-.35,0.)*e*e;}
  else if(v<8)p.y+=${PINO.toFixed(3)}*max(0.,p.y-1.3); // white pines stand above the wood
  return p;
}
#ifndef PRESTO
#define PRESTO(d,mis) (d)
#endif
// A vertex in its place, from tree space to tree space; cam: the eye there, mis: size of
// the tree. False: this bough, or this species, is not on this tree.
bool ago(inout vec3 p,out vec3 hub,inout vec3 nrm,float slot,float pick,bool card,vec3 cam,float mis){
  hub=p-lato;faccia=vec3(0.,1.,0.);
  int v=varieta(slot,pick,mis);float cut=rotto(slot,pick);
  // Where the far card takes over, this tree has to be the one that was painted on it.
  // Until then its boughs go over, slowly, into the lengths and gaps of that tree.
  float m=0.,mt=0.,sv=float(v); // mt: the same for the tips, over a longer way, because there the boughs change by more
  #ifndef DEPTH
  if(passId<.5){float lontano=PRESTO(length(playerPos.xz-instanceMatrix[3].xz),mis)/woodRange.y;m=smoothstep(.5,.97,lontano);mt=clamp((lontano-.3)/.67,0.,1.);}
  #endif
  carico=.028*snowCover*(1.-mt)*(.6+.8*fract(pick*41.3));
  float r0=fract(pick*67.7),r1=6.283*fract(pick*23.9);stortura=(1.-mt)*1.00*r0*r0*r0*vec2(cos(r1),sin(r1));
  if(!card&&info.w<.0001){
    // (splinters where the top was)
    if(p.y>cut){float an=atan(p.z,p.x);p.y=cut+min(p.y-cut,(.5+.42*sin(an+pick*70.)+.2*sin(an*3.+pick*40.)+.14*sin(an*7.+pick*90.))*min(1.4,length(p.xz)*8.));}
    // (the crown is the mirror image on every second tree, its leader has to bend the same way)
    float lat=fract(pick*31.9)<.5?-1.:1.;p.x*=lat;p=cima(p,v);p.x*=lat;return true;
  }
  float id=floor(vento.z+.0001),s=pick*61.;
  if(v<8&&(id>199.5)!=(v>3))return false;
  int c=card?int(floor((info.x-(info.x>2.?2.4:1.8))*100.+.5)):0,tipo=c/2;float sg=float(c-2*tipo)*2.-1.;
  bool capo=id<.5||id>299.5,folto=info.x<2.;
  float y=quota(v,id);
  if(capo?cut<98.:y>cut||tipo==2&&v<12)return false;
  vec4 z=sorte(id,s);float morto=0.,qui=1.,parte=1.,lungo=1.,sottile=1.; // dead, there at all, share of this picture on it, length and width of its sprays
  if(!capo){
    // (young ones are green to the ground)
    morto=y<formaB[v].z*(.65+.7*fract(s*.377))*mix(.25,1.,smoothstep(.25,.6,mis))||chi(id,s+40.)<.03?1.:0.;
    qui=step(morto>.5?.3:formaA[v].w,chi(id,s+24.));
    if(m>0.){
      float m1=y<formaB[v].z*(.65+.7*fract(sv*.377))||chi(id,sv+40.)<.03?1.:0.;
      qui=mix(qui,step(m1>.5?.3:formaA[v].w,chi(id,sv+24.)),m);morto=mix(morto,m1,m);z=mix(z,sorte(id,sv),m);
    }
    // Toward the top no two boughs are alike: many stop short, a few reach out, here and there one is missing and the sky shows through. (All of one length
    // they made a post with a saw's edge against the sky.) None of it is on the painted card: it is gone (mt) where that takes over.
    float punte=(1.-morto)*smoothstep(.35,.85,y/(v<8?20.5:14.92))*(v>3&&v<8?.5:1.)*mix(.45,1.,smoothstep(.3,.8,mis)),caso=2.*z.y-1.;
    if(chi(id,s+48.)<0.20*punte)qui*=mt;
    punte*=1.-mt;z.y=.5+.5*caso*(1.+punte*(caso<0.?1.6:.6));
    lungo=1.+punte*caso*(caso<0.?0.95*(1.-.25*caso*caso):0.55);sottile=1.-0.36*punte;
    if(card)parte=tipo==1?morto:1.-morto;
    if(qui<.02||parte<.02)return false;
    // (side twigs of a dead bough: every second one has broken off, no two boughs alike)
    if(!card&&morto>.5&&vento.w>=1.&&chi(id+floor(vento.w)*3.7,s+3.)<.5)return false;
  }
#ifdef RICCO
  float cede=1.; // how much of its width a shoot has that is just coming or going
#endif
#ifndef DEPTH
  if(card&&!folto&&passId<.5&&abs(keep)<.99999){
#ifdef RICCO
    // (the near tree loses those with the highest numbers first, the same on every one, so that they stand at the end of its lists: cambio.js resta. Beyond META a
    // grown tree has the lower half of the numbers, a small one fewer from the start)
    float gg=clamp(.6/mis,1.,2.6),n=fract(vento.w)*max(2.,gg*gg/.65);n=keep<0.?turno(fract(vento.w),info.z,pick):1.-(n>1.?n-1.:n);
#else
    float n=turno(fract(vento.w),info.z,pick);
#endif
#ifdef RICCO
    cede=clamp((abs(keep)*1.4-(keep<0.?n:1.-n))*2.5,0.,1.);if(cede<.001)return false;
#else
    if(keep<0.?n>=-keep:1.-n>=keep)return false;
#endif
  }
#endif
  // every second tree is the mirror image
  float lat=fract(pick*31.9)<.5?-1.:1.;cam.x*=lat;
  float a=id>.5?(z.x-.5)*formaB[v].x:0.;vec2 cs=vec2(cos(a),sin(a));
  vec3 h=id>.5?porta(hub,v,z,cs,morto,qui):hub;
  nrm.xz=vec2(nrm.x*cs.x-nrm.z*cs.y,nrm.x*cs.y+nrm.z*cs.x);
  if(!card)p=cima(porta(p,v,z,cs,morto,qui),v);
  else{
    vec3 o=folto?(id>.5?porta(p,v,z,cs,morto,qui):p)-h:vec3(lato.x*cs.x-lato.z*cs.y,lato.y,lato.x*cs.y+lato.z*cs.x);
    vec3 n=vec3(asse.x*cs.x-asse.z*cs.y,asse.y,asse.x*cs.y+asse.z*cs.x);
    h=cima(h,v);
    float L=max(length(o),1e-6),w=max(length(n),1e-6),cade=0.;o/=L;n/=w;L*=folto?1.:lungo;w*=sottile;
#ifdef RICCO
    // (conifere.js: near by a bough is a dozen small sprays, .25, farther off its one ribbon, .5: from one to the other by their width, bough by bough)
    if(folto&&vento.w>.2){
#ifdef DEPTH
      if(vento.w<.4)return false;
#else
      float via=passId<.5?smoothstep(0.,1.,(length(playerPos.xz-instanceMatrix[3].xz)/max(.2,mis)-(v<8?fronde.x:fronde.y)+${(20*FINE).toFixed(2)}-${(6*FINE).toFixed(2)}*fract(id*.618+pick*7.))/${(27*FINE).toFixed(2)}):1.;
      w*=vento.w<.4?1.-via:via;if(w<1e-4)return false;
#endif
    }
#ifndef DEPTH
    // (From the shoots to the boughs and from these to the card each bough grows and shrinks in its turn. Whole ones, from one frame to the next, were what one
    // saw moving in every crown.)
    if(folto&&passId<.5&&abs(keep)<.99999){w*=smoothstep(0.,1.,clamp(abs(keep)*2.-fract(id*.618+pick*7.3),0.,1.));keep=1.;if(w<1e-4)return false;}
#endif
#endif
    parte*=qui;L*=folto?1.:parte;w*=parte;
    if(!folto){
      // A small tree has fewer shoots, not smaller ones: a needle keeps its size.
      float g=clamp(.6/mis,1.,2.6);
#if defined(RICCO)&&!defined(DEPTH)
      if(g>1.&&fract(vento.w)>.65/(g*g))return false; // (by their number: the list of a small tree ends there, cambio.js quanti)
      w*=cede;
#else
      if(g>1.&&fract(fract(vento.w)*7.31+id*.137+s)>1.3/(g*g))return false;
#endif
      L*=g*(1.+.2*rado);w*=g*(1.+rado);
#if defined(RICCO)&&!defined(DEPTH)
      // (cambio.js META: every second shoot gets thinner and thinner and is gone, its neighbour takes over its width)
      if(passId<.5){float via=mis<.6?1.:smoothstep(${META[0].toFixed(1)},${META[1].toFixed(1)},length(playerPos.xz-instanceMatrix[3].xz)/(v<8?fronde.z:fronde.w));w*=fract(vento.w)>.5?1.-via:1.+.5*via;if(w<1e-4)return false;}
#endif
      if(v==12&&tipo==0&&id>.5){
        // (pende)
        float R=max(length(h.xz),1e-4);vec2 x=h.xz/R;
        float giu=(1.-smoothstep(.74,.95,dot(o.xz,x)/max(length(o.xz),1e-4)))*smoothstep(.12,.5,R)*(.66+.3*fract(vento.w*7.31));
        o=normalize(mix(o,vec3(0.,-1.,0.),giu));n=mix(n,vec3(x.x,0.,x.y),giu);n=normalize(n-o*dot(n,o));L*=1.+.6*giu;cade=giu;
      }
    }
    float piatto=tipo>0?1.:folto?(v<4?${specie[0].flat[1]}:v<8?${specie[1].flat[1]}:${specie[2].flat[1]}):(v<4?${specie[0].flat[0]}:v<8?${specie[1].flat[0]}:${specie[2].flat[0]});
    float corto=folto?.3:tipo>0?.4:v<4?${specie[0].corto}:v<8?${specie[1].corto}:${specie[2].corto};
    vec3 e=normalize(cam-h),b=cross(o,n),r=cross(o,e);float l=length(r);r=l>1e-4?r/l:b;
    float ws=w*length(vec2(dot(r,b),piatto*dot(r,n)));
    float giu=0.;
    if(v==12&&folto){if(sg*r.y<0.)giu=${TENDA[2].toFixed(2)}*ws*abs(r.y);ws*=mix(1.,sg*r.y<0.?${TENDA[0].toFixed(2)}:${TENDA[1].toFixed(2)},abs(r.y));}
    // (a hand in front of the wood it grows from)
    p=h+o*(L-giu)+r*(sg*ws)+cross(e,r)*(L*max(0.,corto-l))+e*(folto?0.:.018);
    vFusto=vec3(dot(n,e),sg,cade>.02?2.+cade:clamp(folto&&abs(vento.w-.25)>.1?r.y*sg*ws:p.y-h.y,-1.5,1.5));faccia=n; // (for the snow: metres above the twig it grows from; above 2: how far it hangs)
    if(v>11)coord.x+=.125;
  }
  hub=h;
  p.x*=lat;hub.x*=lat;nrm.x*=lat;faccia.x*=lat;
  return true;
}
`

// ---------------------------------------------------------------- fragment side
export const aghiGLSL=/*glsl*/`
${turno}
// Needles, linear reflectance. Late October: the green of red spruce is dark and a little
// yellow, balsam fir bluer, hemlock deep, pine soft and grey green; this year's shoots a
// shade lighter; within the crown last year's and older needles go olive, then brown.
// (all of them olive on the table: the sky, the air and the film make them bluer than the eye
// expects of a tree in a golden wood)
vec3 aghiTinta(float kind,float giovane,float expo,float secco,float tree){
  vec3 old=kind<.5?vec3(.032,.044,.017):kind<1.5?vec3(.046,.058,.024):kind<2.5?vec3(.029,.04,.018):vec3(.032,.039,.016);
  vec3 tip=kind<.5?vec3(.066,.088,.029):kind<1.5?vec3(.08,.098,.038):kind<2.5?vec3(.058,.078,.032):vec3(.061,.073,.029);
  vec3 c=mix(old,tip,giovane*(.5+.6*expo));
  // no two trees agree: some bluer, some yellower and thin
  float t=fract(tree*7.7);c*=mix(vec3(.93,1.,1.1),vec3(1.13,1.02,.86),t);
  // the bloom: a skin of wax, blue grey
  c+=vec3(.007,.0095,.0085)*(kind<.5?.3:kind<2.5&&kind>1.5?.8:1.)*expo*(.4+.6*giovane);
  return mix(c,vec3(.058,.038,.024),secco);
}
// Whole boughs and far cards against the single shoots of the near tree: measured with the
// sun in front, behind, beside and gone, until all three have the same area and light.
// x light between the needles, y turned to the eye, z light of the sky, w cover
const vec4 FOLTO[5]=vec4[5](vec4(1.810,0.395,0.870,1.660),vec4(1.220,0.150,1.010,1.700),vec4(2.700,0.070,0.880,1.700),vec4(2.830,0.075,0.890,1.080),vec4(2.830,0.075,0.860,1.230));
// how much less light between its needles a bough gets when it is small on the picture
const vec4 LONTANO=vec4(.07,.12,.3,.3);
const vec4 CARTA[5]=vec4[5](vec4(0.350,0.600,1.310,1.220),vec4(0.350,0.600,1.220,1.030),vec4(0.350,0.600,1.200,1.200),vec4(0.350,0.600,1.130,1.430),vec4(0.350,0.600,1.300,1.330));
// The same for the light of the sun, by where it stands: x beside the tree, y behind the eye more
// than against it, z both more than beside (a real spray has its lit needles in front of its dark
// ones, a picture not). Rows: hemlock, pine, fir, spruce, spruce on a lawn.
const vec3 SOLEF[5]=vec3[5](vec3(0.730,0.006,0.020),vec3(0.600,-0.012,0.013),vec3(0.750,-0.017,0.033),vec3(0.710,0.000,0.027),vec3(0.830,0.127,-0.067));
const vec3 SOLEC[5]=vec3[5](vec3(0.960,0.110,0.247),vec3(0.870,-0.121,0.114),vec3(0.980,-0.110,0.341),vec3(0.830,-0.046,0.321),vec3(1.010,0.081,0.428));
// The bole inside the crown: boughs and twigs all round it leave it a few flecks of sun
// (hemlock and pine share one mesh, so its own light knows too little of either).
float fustoOmbra(float sp,float a,float su){
  float v=sp<6.5?mix(1.,.2,smoothstep(.09,.2,su)):sp<7.5?mix(1.,.5,smoothstep(.34,.44,su)):sat(.06+1.7*(a-.3));
#ifndef FARWOOD
  v=raggio(v,0.,max(length(dFdx(P)),length(dFdy(P)))*322.);
#endif
  return v;
}
// A brush of needles is a bundle of thin round rods: light runs round them, so the shaded
// side is never quite black and the sunlit one never flat. They are waxed: under the sun
// and against the sky they shine grey.
vec3 aghiLuce(vec3 c,float a,vec3 nb,vec3 nl,float inner,float sh,vec3 V,float fade,float cielo,float chiave){
  vec3 luce=keyLight*chiave;
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float mean=sv;
#ifndef FARWOOD
  float px=max(length(dFdx(P)),length(dFdy(P)))*322.; // (outside, so that what is too small for it skips it)
  if(fade<.996)sv=raggio(sv,fade,px);
#endif
  float sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1)),ndl=dot(nl,sun),nv=max(.06,dot(nl,V));
  float lit=sv*sh*mix(.1,1.,smoothstep(.06,.75,inner));
  float over=sunShaft(-V),wet=damp*rainCloud*(1.-snowCover);
  vec3 key=luce*c*lit*(.18+.92*sat(.22+.78*ndl)+vec3(1.1,1.12,.68)*(.18*sat(dot(-V,sun))+1.1*over));
  vec3 inside=luce*c*sh*(.035+.12*mean+.07*a)*(.3+.7*inner);
  // In the shade it is the sky alone that gives a bough its form: from above and from the
  // open side, the needles that look up are three times as bright as those below.
  float su=.5+.5*nl.y;
  // (At the edge of a wood there is more: a wider sky, and what sunlit ground and the crowns
  // opposite throw back, about .15 of the sun. Within, the wood shuts both out.)
  vec3 wood=groveAt(P);float within=1.-exp(-1.6*(wood.x+1.2*wood.y));
  vec3 amb=(bounce*vec3(.95,1.04,1.03)*(1.7*(.1+1.05*sky)*(.42+1.75*su*su)*mix(1.75,1.05,within)+.35*(1.-within))+keyLight*mix(vec3(.15,.155,.105),vec3(.085,.06,.03),within)*(1.-.3*nl.y))*c*(.2+.95*inner)*cielo;
  vec3 h=normalize(sun+V);float nh=sat(dot(nl,h)),fr=.03+.32*pow(1.-nv,4.);
  vec3 gloss=luce*lit*(.02+.05*wet)*pow(nh,mix(7.,26.,wet))*(1.+4.*pow(1.-sat(dot(V,h)),4.))
    +mix(bounce,mist,.4)*fr*sky*(.2+.8*inner)*(.11+.35*wet)*(.6+.4*nl.y);
  return key+inside+amb+gloss;
}
`
export const neveAghiGLSL=/*glsl*/`
// Snow does not keep to the single spray. It lies over the whole top of a bough as one long cushion, a hand thick, thicker out near the tip, broken off here and there; the ends
// of the shoots look out at its sides, and on the needles between lies powder. How high a point stands over the twig (alto, metres, from the vertex stage; above 2: how far it
// hangs) says where the top and the foot of the cushion are, the same for all sprays side by side: so its light runs over them without a seam. (Before, every spray had a white
// rim of its own: a thousand hard chips of one size, near black between them, and against a white slope the dark ones alone were left, as dots.)
// neveCima: how high in its cushion a point lies, 1 on top, 0 at its foot; nevePolvere: powder on the needles
float neveCima=1.,nevePolvere=0.;
// (Written short on purpose, numbers that end soon included: the translated text of a tree's program is near the length that is proven on Macs.)
#ifdef FARWOOD
#define RAMO vec3(1.,0.,.06)
#else
#define RAMO vFusto
#endif
vec2 neveSu(vec2 c1,vec2 c2,vec3 e1,vec3 e2,vec3 F){ // the way up in the picture, as long as the cushion is thick
  vec3 r1=cross(e2,F),r2=cross(F,e1);float q=dot(e1,r1);
  vec2 s=(r1.y*c1+r2.y*c2)*(q/max(q*q,1e-24)*${CARICO>.2?.05:.0375});return s*min(1.,.018/max(length(s),1e-6));
}
// How much of it a point can hold: by its height over the twig (what hangs holds next to nothing), its slope (y), the noise of the place (u), the load of the road, more out at
// the tips and from above. The wind sweeps the leader and the last whorls: they carry little.
float neveQuota(float y,float u){return min(min(8.*RAMO.z,1.125),3.5-1.75*RAMO.z)-1.5*smoothstep(.6875,1.,vTree.z)+.75*y+1.75*u+1.125*${PESO}+.75*vMode.y+.375*RAMO.x-1.125;}
// How far it closes the gaps between the needles and stands above them. The depth program cuts by this, so every program that cuts needles asks it here.
float neveColmo(vec2 uv,vec2 s,float y,float lod,float u){
  return smoothstep(-.125,.6875,neveQuota(y,u))*smoothstep(.3125,.625,textureLod(foglie,uv-s,max(1.75,lod+.25)).a+.375*u)*smoothstep(.03125,.15625,textureLod(foglie,uv,max(3.,lod+1.5)).a);
}
// s: neveSu, T: which way the needles look, g: light and dark of the picture, ago: its cover
float neveCuscino(vec2 uv,vec2 s,vec3 T,float u,float g,float ago,float lod){
  lod=max(2.5,lod+.625);g-=.5;
  // (its foot winds along the bough and has gaps)
  float giu=textureLod(foglie,uv-s,lod).a,su=textureLod(foglie,uv+s,lod).a,x=neveQuota(T.y,u)+.75*(giu-su)+1.5*textureLod(fields,P.xz*.375+P.y*vec2(.125,.1875),0.).b-.8125;
  neveCima=smoothstep(-.1875,2.25,x+.5*(giu-su)+.375*g);
  nevePolvere=(.28125+.4375*smoothstep(-1.375,.3125,x))*sat(.5+.5*T.y+1.125*g);
  return max(smoothstep(-.3125,.625,x+.75*g)*smoothstep(.125,.4375,.8125*giu+.1875*su+.25*u),(1.-smoothstep(.0625,.1875,ago))*smoothstep(-.625,0.,x)); // (where the picture has no needle one sees nothing but snow)
}
#define NEVETONO(g) (mix(vec3(.296875,.375,.59375),vec3(.796875,.828125,.96875),neveCima)*(.875+.25*(g)))
// Snow on a painted crown. Boughs hold it in pads, one above the other from the top to the foot, dark gaps between. The picture does not say where a bough
// is, so they are laid by height and droop, wandering and torn by noise, and they end shoot by shoot (seed: the number of the leaf); where they get too
// small to see, their mean stays. The middle holds most: the wind sweeps the leader, and the foot stands among its neighbours. (By the way the dome of the card looks up alone: white tops,
// bare feet and a ruler's edge between them close beside the road, and on the far slopes of Whiteface a curtain of white candles, paler than the ground they stood on.)
float neveRami(vec2 uv,bool small,float pick,float lod,float seed){
  vec2 h=vec2(fract(uv.x*8.)-.5,fract(uv.y*8.)),t=h*vec2(1.,2.)*(small?8.5:11.);
  vec4 n=textureLod(fields,t*vec2(.07,.06)+pick*vec2(7.5,3.125),lod+1.625); // (three times as fine as the crown itself)
  // The mean over the point, in closed form (w: half a point, in pads; I: the area under the rise of a pad). Every pad ends in a hard rim, and where one is only
  // two or three points high the rims of a whole wood flickered while the car crept by: twice as much as the same picture with its points averaged.
  float f=(t.y+.5625*abs(t.x)+1.75*(n.r-.5))*1.5625+pick*5.,w=max(.02,.04*exp2(lod)),b=clamp(1.125*n.g-.5625,-.5,.125)+.875*seed-.4375*smoothstep(.6875,1.,h.y)-${CARICO>.2?.5625:.59375}; // (the noise may take a pad away, but not close the gap to the next)
  vec4 u=vec4(fract(f+w),fract(f-w),1.,0.)+b,k=clamp((u-.34375)*2.5,0.,1.),I=.40625*k*k*k*(1.-.5*k)+max(vec4(0.),u-.75);
  neveCima=mix(smoothstep(.3,.9375,fract(f)+.40625*(seed-.5)),.59375,smoothstep(1.75,3.75,lod));
  return sat(((I.z-I.w)*(floor(f+w)-floor(f-w))+I.x-I.y)/(2.*w));
}
`
// (rows of far firs, fila.js: they need the picture under its own name)
export const aghiFrag=/*glsl*/`
  {
    bool far=LONTANA,folto=!far&&vMode.x<1.95;
    float reach=length(cameraPosition-P),away=smoothstep(130.,480.,reach);
    float kind=vTree.x<6.5?0.:vTree.x>7.5?1.:vTree.w<.50013?2.:3.;
    int riga=abs(fallCode-(${SOLO}))<.00005?4:int(kind);
    vec4 pari=far?CARTA[riga]:folto?FOLTO[riga]:vec4(1.);
    vec2 tc=coord*(far?vec2(2048.,4096.):vec2(4096.,2560.));
    vec4 fa=far?texture2D(treeline,coord,-.5):texture2D(foglie,coord,-.5);
#ifdef FARWOOD
    vec2 qui=coord;float alto=vMode.y,lato=vMode.z;
    if(coord.x>1.5){float y;fa=fila((coord-vec2(2.,0.))*8.,floor(vMode.w),N.y,vTree.w,texelLod(tc),qui,y,lato);alto+=y-coord.y*8.;}
#else
#define qui coord
#define alto vMode.y
#endif
    // (the smaller a spray is on the picture, the more of what shows is its bright rim, a
    // shoot like a bough: measured from 20 to 110 m, so no tree grows paler as it recedes)
    if(folto){float lt=smoothstep(2.2,4.1,texelLod(tc));pari.w*=1.-.4*lt;pari.x*=1.-LONTANO[int(kind)]*lt;}
    else if(!far)pari.x=1.-.2*smoothstep(2.3,5.,texelLod(tc));
    fa.a*=pari.w;
    float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
    if(passId>.5&&passId<1.5)aHash=0.;
    vec3 V=normalize(cameraPosition-P),faceN=normalize(cross(dFdx(P),dFdy(P)));
    faceN*=dot(faceN,V)<0.?-1.:1.;
    float lod=texelLod(tc),pad=0.;
#ifndef FARWOOD
    // Across the spray, -1 to 1, and its round body: which way the needles there look.
    float ax=far?0.:vFusto.y;
    vec3 across=vec3(0.);
    if(!far){vec3 q1=dFdx(P),q2=dFdy(P);float g1=dFdx(vFusto.y),g2=dFdy(vFusto.y);across=safeNorm(cross(q2,faceN)*g1+cross(faceN,q1)*g2);across*=dot(q1*g1+q2*g2,across)<0.?-1.:1.;}
    vec3 tondo=safeNorm(faceN*sqrt(max(.05,1.-ax*ax*.9))+across*ax*.95);
    if(snowCover>.01&&!far&&vMode.x<2.415){
      float u=textureLod(fields,P.xz*1.1+P.y*vec2(.6,.8),0.).g-.5;
#ifndef PREPASS
      pad=snowCover*neveCuscino(coord,neveSu(dFdx(coord),dFdy(coord),dFdx(P),dFdy(P),faceN),tondo,u,fa.g,fa.a,lod);
#endif
      fa.a=max(fa.a,snowCover*neveColmo(coord,neveSu(dFdx(coord),dFdy(coord),dFdx(P),dFdy(P),faceN),faceN.y,lod,u));
    }
#endif
    float edge=leafCut(fa.a,lod,aHash,1.);
    float wood=smoothstep(.5,.62,fa.b),seed=fa.r;
#ifndef EQUAL
    if(edge<0.)discard;
    // (from one level to the next shoot by shoot; those of the near trees go in the vertex
    // stage; the bare limb in the picture comes before the real one has gone)
    if(folto&&abs(keep)<.99999&&pezzo(fa.b>.55?.3:turno(textureLod(foglieN,coord,max(0.,texelLod(tc)-.5)).a,vMode.z,vTree.w)))discard;
#endif
    // a dead tree: the needles are gone
    if(fallCode*17.7778>=7.&&wood<.5)discard;
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    vec4 fb=far?coord.x>1.5?textureLod(impostorN,qui,max(0.,lod-.5)):texture2D(impostorN,coord,-.5):texture2D(foglieN,coord,-.5);
    float a,inner;vec3 nb,nl;
    if(far){
      vec3 tn=fb.xyz*2.-1.;vec2 fw=normalize(N.xz);a=fb.a;
#ifdef FARWOOD
      tn.x*=lato; // mirrored crowns (lontano.js)
#endif
      nb=safeNorm(vec3(fw.y*tn.x+fw.x*tn.z,tn.y,-fw.x*tn.x+fw.y*tn.z));
      a=min(1.,a*1.18)*mix(1.,mix(.05,1.,smoothstep(.3,.9,alto)),away);inner=pari.x*mix(1.,mix(.25,1.,smoothstep(.25,.85,alto)),away);
      nl=safeNorm(nb+V*pari.y);
    }else{
      // (a bough has its light on its axis, but what one sees of it are the shoots on this
      // side, which stand in front: they open more to the eye)
      nb=normalize(N);if(folto)nb=normalize(nb+V*pari.y);a=vMode.y;inner=min(1.,fb.b*pari.x);
#ifndef FARWOOD
      vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 du1=dFdx(coord),du2=dFdy(coord);
      vec3 r1=cross(dp2,faceN),r2=cross(faceN,dp1),Tg=r1*du1.x+r2*du2.x,Bg=r1*du1.y+r2*du2.y;
      float sc=inversesqrt(max(1e-24,max(dot(Tg,Tg),dot(Bg,Bg))));
      nl=normalize(tondo*.62+nb*.5+(Tg*(fb.r-.5)+Bg*(fb.g-.5))*sc*1.5);
      // a bough seen from below shows its shaded side
      inner*=mix(.5,1.,smoothstep(-.75,.35,vFusto.x));
#else
      nl=nb;
#endif
    }
    float expo=smoothstep(.0,.7,a);
    float cell=hash21(floor(P.xz*4.3)+floor(P.y*5.1));
    float secco=.85*(1.-smoothstep(.04,.27,a))*smoothstep(.2,.6,cell)+.07*fract(seed*17.3);
    vec3 c=aghiTinta(kind,seed,expo,secco,vTree.w);
    if(far)c*=mix(vec3(1.),vec3(.95,.93,.8),away);
    float al=2.*fa.g;
    c*=mix(al*.55,al*1.08,sat(al));
    // twigs brown, beard lichen pale grey green (painted as light wood)
    c=mix(c,mix(vec3(.09,.08,.068)*(.5+fa.g*1.3)*(far?mix(.42,.95,smoothstep(.3,.7,a)):1.),vec3(.2,.225,.175)*(.35+fa.g*.9),smoothstep(.56,.72,fa.g)),wood);
    if(snowCover>.01){
      if(far)pad=snowCover*neveRami(qui,kind==1.,vTree.w,lod,seed)*mix(.6,1.,sat(a+3.*a*(1.-a)*nb.y));
      if(!far){c=mix(c,vec3(.36,.385,.42)*(.45+1.1*fa.g),snowCover*nevePolvere*(1.-wood));
      c=mix(c,NEVETONO(fa.g),pad*.95);inner=mix(inner,.72+.28*inner,pad);}
      else{c=mix(c,vec3(.79,.825,.97)*mix(vec3(.7,.76,.86),vec3(1.),smoothstep(.1,.7,inner+.2))*mix(vec3(.5,.6,.78),vec3(1.),neveCima),pad*.93);inner=mix(inner,.3+.7*inner,pad);}
    }
    shadeLite=true;
    float sh=surfaceLight(P+sun*vTree.y,vec3(0.,.6,0.));
    float near=far?0.:1.-smoothstep(2.2,4.,lod);
#ifndef FARWOOD
    if(!far)nl=normalize(mix(nl,safeNorm(tondo*.55+vec3(0.,1.5*neveCima-.45,0.)),pad));
#endif
    vec3 sole=far?SOLEC[riga]:folto?SOLEF[riga]:vec3(1.,0.,0.);float verso=dot(V,sun);
    col=aghiLuce(c,a,nb,nl,inner,sh,V,1.-near,pari.z,sole.x+verso*(sole.y+verso*sole.z));
    // Snow on the ground sends the light up again: the shaded side of a bough is a cold grey green then, not black.
    if(snowCover>.01)col+=c*(1.-pad)*snowCover*(bounce*vec3(.84,1.,1.2)*(.8-.25*nl.y)+keyLight*.02)*(far?(.25+.75*inner)*(.4+.6*a):(.5+.5*inner)*(.65+.35*a));
    col+=c*airToward*(.45*dusk*dusk*smoothstep(.2,.95,vTree.z)*(.4+.6*sat(.5+.5*dot(nb,normalize(vec3(sun.x,.3,sun.z)))))*(.35+.65*inner));
    float soak=damp*rainCloud*(1.-snowCover);
    col*=1.-.2*soak*(1.-pad);
    if(pad>.01)col=mix(col,dot(col,vec3(.3,.59,.11))*vec3(.92,.98,1.08),.6*min(1.,pad)*(1.-.75*sh*(1.-rainCloud)));
    if(far){col=mix(col,bounce*.5,.15*smoothstep(350.,1900.,reach));col*=1.-.26*smoothstep(2600.,4200.,reach);}
#ifndef FARWOOD
    if(snowCover>.01)col*=mix(vec3(1.),dot(Vcolor,vec3(.3,.59,.11))/max(Vcolor,vec3(1e-3)),snowCover);
#endif
  }
`

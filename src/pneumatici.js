import {BufferAttribute,BufferGeometry} from 'three'
import {lite as street,lavish} from './leggero.js'
import {modelOf} from './fleet.js'
import {wheelProfile} from './rolling.js'
import {posto} from './elenco.js'
import {frei} from './frei.js'

// Tires for every vehicle. The packets bring wheels from many hands; whatever is rubber on them comes off when a packet is read (motor.js), and a tire of one of
// seven kinds goes on, fitted to the flange that this rim has. It stays one mesh per wheel, so nothing is drawn more often. Frame of a wheel: x outboard, hub at the
// origin. All of it is finish 6: that is what flex.js bends and what the paint takes for rubber (gomma in rolling.js). Two more numbers of a corner, in `faro`:
// x, 0 to -1, how near the next fine cut is (-1: in it, 0: two centimetres off); y, raised letters: -.5 black, -1 white.
const {PI,cos,sin,min,max,abs,hypot,pow,round,floor,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t,sat=v=>min(1,max(0,v)),smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}

// Letters as strokes: glyph, width, then points of four digits each.
const ALFABETO='A69000035996900 13335633,B690000009950996587656550520052 50526938691553000000,C6969815499159900810018150054006918,D690000009945996974692545000000,E646400000000996499 00505450,F61000000996199 00505150,G696981549915990081001815005400691869454045,H6900000099 69006999 00506950,I1206000699,J6161996118480014000018,K6700000099 64990242 22596700,L59009900005900,M8300000099423083998300,N690000009969006999,O693500540069186981549915990081001815003500,P690000009951996985695951460046,Q693500540069186981549915990081001815003500 42267100,R690000009950996785676150480048 35486900,S67658351991599008300651552524767346716520014000016,T6900996999 35993500,U69009900181500540069186999,V69009935006999,W9400992400477770009499,X6900006999 00996900,Y69009935486999 35483500,Z650099659900006500,0693500540069186981549915990081001815003500,134007926992600,2670279159952996783676100006700,3670285169951996585656550522452 505267386715520015000015,4695300539900286928,567619906990355515767426716510014000014,667638550991599008100161500520067166742525515550042,767009967992500,8673452145203650387169951996487646553523452 14520038001415005200671467385352,967041418005200671867835299159900830057154452446757,-4000504050,/4400004499,.1605001100'
const glifi=new Map(ALFABETO.split(',').map(g=>[g[0],[+g.slice(1,3)/99,g.slice(3).split(' ').map(s=>s.match(/.{4}/g).map(q=>[+q.slice(0,2)/99,+q.slice(2)/99]))]]))

// A kind of tire. Measures across are shares of half its width, all others metres.
//   piano where the crown ends and the shoulder begins, cala how much lower it is there, spalla how deep the shoulder comes down, largo how wide its foot stands, quadro
//   under 1: a square shoulder. passo a pitch of the tread, alto the depth of its grooves. coste its ribs: u the lines across (past 1 they run down the wall), f how far each
//   is turned round the wheel (in pitches), w how wide the cut between two blocks is there (mm, 0: closed), tagli fine cuts [place in the block, from line, to line],
//   fase where the first one begins, alterna: every other block that much longer. Each rib stands on both sides, turned by half a circle, unless it lies in the middle.
const TIPI={
  sport:{piano:.80,cala:.0040,spalla:.021,largo:.992,passo:.0335,alto:.0074,bordo:.0062,anelli:[.80,.70],coste:[
    {u:[-.135,0,.135],f:[.16,0,-.16],w:[1.5,0,1.5],tagli:[[.5,0,1]]},
    {u:[.205,.30,.40,.488],f:[0,.13,.24,.32],w:[3.0,2.2,0,0],tagli:[[.5,1,3]],fase:.3},
    {u:[.552,.66,.80,.90,1],f:[.02,.10,.18,.22,.22],w:[0,2.4,3.6,3.8,3.8],tagli:[[.5,0,2]],fase:.1}]},
  // Version of 1982: a high wall, five ribs with short notches.
  alta:{piano:.80,cala:.0050,spalla:.026,largo:.985,passo:.0310,alto:.0078,bordo:.0030,anelli:[.86,.80,.34,.28],coste:[
    {u:[-.14,-.05,.05,.14],f:[.12,.05,-.05,-.12],w:[3.4,0,0,3.4]},
    {u:[.205,.29,.41,.495],f:[0,.10,.24,.32],w:[3.6,0,0,3.6],fase:.5},
    {u:[.555,.64,.78,.90,1],f:[0,.05,.12,.16,.16],w:[3.2,1.4,2.8,3.4,3.4],fase:.2}]},
  // 1969: bias belted, five ribs, white letters.
  bianca:{piano:.78,cala:.0055,spalla:.027,largo:.975,passo:.0300,alto:.0078,bordo:.0026,anelli:[.90,.16],lettere:-1,coste:[
    {u:[-.13,0,.13],f:[.22,0,.22],w:[2.6,0,2.6]},
    {u:[.20,.33,.46],f:[.22,0,.22],w:[2.6,0,2.6],fase:.5},
    {u:[.53,.62,.76,.90,1],f:[.22,.05,.05,.05,.05],w:[2.6,0,2.4,3.4,3.4]}]},
  quattro:{piano:.80,cala:.0045,spalla:.024,largo:.988,passo:.0350,alto:.0080,bordo:.0048,anelli:[.82,.75,.26],coste:[
    {u:[-.15,-.05,.05,.15],f:[.10,-.06,.06,-.10],w:[2.4,2.4,2.4,2.4],tagli:[[.36,0,3],[.68,0,3]]},
    {u:[.225,.32,.42,.52],f:[.02,.16,.10,.24],w:[2.6,2.6,2.6,2.6],tagli:[[.36,0,3],[.68,0,3]],fase:.4},
    {u:[.595,.68,.80,.91,1.03],f:[.0,.12,.10,.16,.16],w:[3.2,3.2,4.2,4.8,4.8],tagli:[[.36,0,2],[.68,0,2]],fase:.15}]},
  terra:{piano:.80,cala:.0060,spalla:.030,largo:.985,quadro:.80,passo:.0560,alto:.0120,bordo:.0040,anelli:[.40,.30],coste:[
    {u:[.055,.20,.33,.475],f:[.0,.26,.14,.40],w:[8.5,8.5,8.5,8.5],tagli:[[.36,0,2],[.68,1,3]],alterna:.035,fase:.25},
    {u:[.585,.70,.80,.90,1,1.12],f:[.10,.18,.18,.18,.18,.18],w:[10,11,12,13,13,14],tagli:[[.5,0,3]],alterna:.045}]},
  // The front of a truck: five ribs all round, their edges nicked.
  righe:{minuta:[['REGROOVABLE',PI/4],['LOAD RANGE H',-PI/4],['STEEL CORD RADIAL',3*PI/4],['MADE IN NEW YORK',-3*PI/4]],piano:.88,cala:.0035,spalla:.017,largo:.965,quadro:.72,passo:.0420,alto:.0135,bordo:.0020,anelli:[.90,.84,.40,.33],coste:[
    {u:[-.115,-.075,.075,.115],f:[0,0,0,0],w:[0,0,0,0],tagli:[[.5,0,0],[.5,3,3]]},
    {u:[.215,.255,.395,.435],f:[0,0,0,0],w:[0,0,0,0],tagli:[[.5,0,0],[.5,3,3]],fase:.5},
    {u:[.535,.575,.72,.88,1],f:[0,0,0,0,0],w:[0,0,0,0,0],tagli:[[.5,0,0]],fase:.25}]},
  // Its rear: lugs that pull.
  traino:{piano:.88,cala:.0040,spalla:.017,largo:.965,quadro:.72,passo:.0700,alto:.0190,bordo:.0020,anelli:[.90,.84,.40,.33],coste:[
    {u:[-.21,-.07,.07,.21],f:[.12,-.04,.04,-.12],w:[11,9,9,11],tagli:[[.5,0,3]]},
    {u:[.31,.46,.62,.78,.88,1],f:[.0,.12,.20,.24,.24,.24],w:[13,15,17,19,20,20],tagli:[[.5,0,2]],fase:.5}]},
  // A farm truck of 1950: narrow ribs and a white wall.
  sottile:{piano:.76,cala:.0060,spalla:.026,largo:.970,passo:.0260,alto:.0085,bordo:.0016,anelli:[.90],fascia:[.24,.66],coste:[
    {u:[-.12,0,.12],f:[.18,0,.18],w:[1.6,0,1.6]},
    {u:[.205,.325,.445],f:[.18,0,.18],w:[1.6,0,1.6],fase:.5},
    {u:[.53,.64,.76,.90,1],f:[.18,.05,.05,.05,.05],w:[1.6,0,1.8,2.6,2.6]}]},
}
// Which vehicle stands on what: kind, name and size on the wall (makers of our own), kind of the pairs at the back of a truck.
const SCARPE={
  0:['sport','KAATER NOTCH','295/35 ZR19'],1:['sport','KAATER NOTCH','295/35 ZR20'],2:['alta','KAATER GT-V','255/50 VR16'],
  coupe:['sport','KAATER GT-S','285/35 ZR20'],roadster:['sport','KAATER GT-S','225/40 ZR18'],breakneck:['sport','KAATER GT-S','255/35 ZR20'],hyper:['sport','KAATER NOTCH','295/35 ZR19'],volta:['sport','KAATER E-MOTION','255/40 R19'],rally:['sport','KAATER RALLYE','225/40 R18'],
  hauler:['terra','KAATER TRAIL','305/60 R20'],summit:['quattro','KAATER SPORT','295/35 R22'],trooper:['quattro','KAATER PURSUIT','235/55 R18'],trillium:['quattro','KAATER E-TOUR','235/40 R19'],keuka:['quattro','KAATER CROSSWAY','255/40 R20'],
  suv:['quattro','KAATER CROSSWAY','235/50 R19'],wagon:['quattro','KAATER CROSSWAY','225/55 R18'],berlina:['quattro','KAATER E-TOUR','235/40 R19'],
  fast69:['bianca','KAATER','GT-70'],ridge:['terra','CATSKILL TRAIL','285/70 R17'],shale:['terra','KAATER TRAIL','285/65 R20'],crew:['terra','CATSKILL TRAIL','275/65 R20'],pickup:['terra','CATSKILL TRAIL','275/65 R20'],4:['terra','CATSKILL TRAIL','265/70 R17'],
  plow:['righe','CATSKILL HAULER','11 R22.5','traino'],bus:['righe','CATSKILL HAULER','11 R22.5','traino'],fire:['righe','CATSKILL CORD','8.25-20 10 PLY','traino'],farm:['sottile','CATSKILL CORD','6.00-16 6 PLY'],
}

// Grows as it is filled. A corner: across, radius, angle; normal across, outward, round; open sky 0 to 1; the two numbers of faro.
class Getto{
  constructor(n=16384){this.k=0;this.t=0;this.posto=n;this.p=new Float32Array(3*n);this.n=new Int16Array(3*n);this.f=new Uint8Array(2*n);this.a=new Int8Array(4*n);this.i=new Uint32Array(6*n)}
  cresci(){this.posto*=2;for(const q of ['p','n','f','a'])this[q]=posto(this[q],2*this[q].length)}
  v(x,r,q,a,b,c,o,cut=0,ink=0,fondo=0){
    if(this.k===this.posto)this.cresci()
    const k=this.k++,i=3*k,C=cos(q),S=sin(q),l=32767/(sqrt(a*a+b*b+c*c)||1),{p,n,f,a:w}=this
    p[i]=x;p[i+1]=r*C;p[i+2]=r*S;n[i]=a*l;n[i+1]=(b*C-c*S)*l;n[i+2]=(b*S+c*C)*l
    f[2*k]=6;f[2*k+1]=round(sat(o)*255);w[4*k]=-round(sat(cut)*127);w[4*k+1]=round(ink*127);w[4*k+2]=min(127,round(fondo*7874));w[4*k+3]=127
    return k
  }
  // (wound so that it looks the way its corners do)
  tri(a,b,c){
    const {p,n}=this,A=3*a,B=3*b,D=3*c,ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[D]-p[A],vy=p[D+1]-p[A+1],vz=p[D+2]-p[A+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(nx*nx+ny*ny+nz*nz<1e-18)return
    if(this.t+3>this.i.length)this.i=posto(this.i,2*this.i.length)
    const giro=nx*(n[A]+n[B]+n[D])+ny*(n[A+1]+n[B+1]+n[D+1])+nz*(n[A+2]+n[B+2]+n[D+2])<0
    this.i[this.t++]=a;this.i[this.t++]=giro?c:b;this.i[this.t++]=giro?b:c
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  // Turned about the axle: rows [across, radius, open sky, cut, ink, cut to the next row, depth of the gap to the next row, a normal of its own]; corners sharper than `spigolo` stay edges.
  tornio(rows,seg,{spigolo=.55,fase=0}={}){
    const n=rows.length,T=[];for(let j=0;j<n-1;j++){const a=rows[j],b=rows[j+1],l=hypot(b[0]-a[0],b[1]-a[1])||1;T.push([-(b[1]-a[1])/l,(b[0]-a[0])/l])}
    const lim=cos(spigolo),L=[]
    for(let j=0;j<n-1;j++)for(const e of [0,1]){
      const k=j+e,o=e?T[j+1]:T[j-1],w=T[j],q=rows[k],liscio=o&&w[0]*o[0]+w[1]*o[1]>lim&&(rows[j][4]||0)===(rows[j+1][4]||0)
      L.push([q[0],q[1],q[7]??(liscio?w[0]+o[0]:w[0]),q[8]??(liscio?w[1]+o[1]:w[1]),q[2]??1,(e?rows[j][5]:null)??q[3]??0,rows[j][4]??0,rows[j][5]&&q[6]||0])}
    const m=L.length,base=this.k
    for(let s=0;s<=seg;s++){const q=fase+2*PI*s/seg;for(const [x,r,a,b,o,c,i,d] of L)this.v(x,r,q,a,b,0,o,c,i,d)}
    for(let s=0;s<seg;s++)for(let j=0;j<m;j+=2)this.quad(base+s*m+j,base+s*m+j+1,base+(s+1)*m+j+1,base+(s+1)*m+j)
    // Where a floor that rises at speed meets one that stays: a wall, no higher than nothing until then.
    if(this.i.length<this.t+seg*m*3){const b=new Uint32Array(2*this.i.length);b.set(this.i);this.i=b}
    for(let j=1;j<m-1;j+=2){const alto=L[j][7],dopo=L[j+1][7];if(!alto===!dopo)continue
      for(let s=0;s<seg;s++){const a=base+s*m+j,b=a+1,c=b+m,d=a+m;for(const k of [a,d,c,a,c,b])this.i[this.t++]=k}}
  }
}
// The outline of a tire on its rim. at(u): a point of the tread with its normal, muro(r): the wall at a radius. rf, xf: top of the rim's flange.
function sagoma(T,{R,hw,rf,xf}){
  const us=T.piano,xs=us*hw,xe=hw*T.largo,e=T.quadro??1,rs=R-T.cala-T.spalla,piede=rf+.004,H=rs-piede
  const muro=r=>{const h=sat((r-piede)/H);return h>.5?hw-(hw-xe)*(2*h-1)**2:xf+(hw-xf)*(1-(1-2*h)**2)}
  const punto=v=>{
    if(v<=us)return [v*hw,R-T.cala*pow(v/us,2.2)]
    if(v>1){const r=rs-(v-1)*hw;return [muro(r),r]}
    const a=(v-us)/(1-us)*PI/2;return [xs+(xe-xs)*pow(sin(a),e),R-T.cala-T.spalla*(1-pow(cos(a),e))]
  }
  const at=u=>{const v=abs(u),s=u<0?-1:1,[x,r]=punto(v),a=punto(max(0,v-.012)),b=punto(v+.012),nx=v<.012?0:a[1]-b[1],nr=b[0]-a[0],l=hypot(nx,nr)||1;return {x:s*x,r,nx:s*nx/l,nr:nr/l}}
  return {at,muro,rs,piede,H}
}
const larghezza=T=>max(...T.coste.map(c=>c.u[c.u.length-1]))
// The tread: blocks standing on a floor that runs all round.
function battistrada(G,T,S,R,livello){
  const fine=livello>1,magro=livello<1&&T.passo<.045,U=larghezza(T),fondo=u=>T.alto*(1-.97*smooth(.90,U,abs(u))),N=2*round(PI*R/T.passo),P=2*PI/N
  // (three lengths of block in an order that never repeats soon: one length all round would sing)
  const L=Array.from({length:N},(_,k)=>1+.11*[0,1,0,-1,1,-1,0,-1,1,0,1,-1,-1,1][(k*5+(k>>3))%14]),tot=L.reduce((a,b)=>a+b),Q=[0];for(const l of L)Q.push(Q[Q.length-1]+l*2*PI/tot)
  const giri=T.coste.flatMap(c=>c.u[0]<0?[[c,1]]:[[c,1],[c,-1]])
  for(const [c0,s] of giri){
    // (light game: one line less across the wider ribs; on a weak computer only the shoulder has real blocks, the cuts of the ribs between are drawn)
    const l0=c0.u.length-1,liscia=magro&&c0.u[l0]<.95,passo=liscia?2:1,solo=t=>Object.fromEntries(['u','f','w'].map(k=>[k,c0[k].filter(t)]))
    const c=fine?c0:liscia?{...c0,...solo((_,i)=>!i||i===l0),w:[0,0],alterna:0,tagli:[[0,0,1],[1,0,1]]}:l0<3?c0:{...c0,...solo((_,i)=>i!==1&&(!magro||i!==l0-1))},n=c.u.length,chiusa=c.w.every(w=>!w),tagli=fine||liscia?c.tagli??[]:[],t=new Set([0,1])
    for(const [p] of tagli)t.add(p);const ts=[...t].sort((a,b)=>a-b);if(tagli.length>1)for(let i=0;i<ts.length-1;i++)if(ts[i]>0&&ts[i+1]<1)t.add((ts[i]+ts[i+1])/2)
    if(T.passo>.05&&!tagli.length||liscia)t.add(.5)
    const t_=[...t].sort((a,b)=>a-b),m=t_.length,fuori=c.u[n-1]>.95,interna=c.u[0]>=0
    for(let k=0;k<N;k+=passo){
      const q0=Q[k]+(c.fase??0)*P*s+(s<0?.5*P:0),q1=q0+Q[k+passo]-Q[k],alt=c.alterna&&k&1?c.alterna:0,cima=[],base=[]
      for(let i=0;i<n;i++){
        // (every other block is a little longer: outward at the shoulder, both ways further in)
        const u=(c.u[i]+(i===n-1?alt*(fuori?-1:1):i===0&&interna?(fuori?alt:-alt*.6):0))*s,h=S.at(u),d=fondo(u),w=c.w[i]/2000/R,a=q0+c.f[i]*P*s+w,b=q1+c.f[i]*P*s-w,lungo=(b-a)*R,riga=[],giu=[]
        for(let j=0;j<m;j++){
          const q=a+(b-a)*t_[j];let v=1;for(const [p,da,al] of tagli)if(i>=da&&i<=al)v=min(v,abs(t_[j]-p)*lungo/.020)
          // (the edges are worn round: their corners look a little outward)
          const tq=chiusa?0:j===0?-.17:j===m-1?.17:0,tx=i===0&&interna||i===0?-.15*s:i===n-1&&!fuori?.15*s:0
          riga.push({q,k:G.v(h.x,h.r,q,h.nx+tx,h.nr,tq,1,1-v)});giu.push([h.x-h.nx*d,h.r-h.nr*d,h])
        }
        cima.push(riga);base.push(giu)
      }
      for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++)G.quad(cima[i][j].k,cima[i+1][j].k,cima[i+1][j+1].k,cima[i][j+1].k)
      const parete=(A,B,a,b,nx,nq,cut)=>{ // from the edge A-B down to the floor
        const nr=.12,x=(p,q,o)=>G.v(p[0],p[1],q,nx,nr,nq,o,cut);G.quad(x(A[2],a,.8),x(B[2],b,.8),x(B,b,.30),x(A,a,.30))}
      const su=(i,j)=>{const g=base[i][j];return [g[0],g[1],[g[2].x,g[2].r]]}
      if(!chiusa)for(let i=0;i<n-1;i++)if(c.w[i]||c.w[i+1])for(const j of [0,m-1])parete(su(i,j),su(i+1,j),cima[i][j].q,cima[i+1][j].q,0,j?1:-1,1)
      for(const i of [0,n-1])if(!(i&&fuori))for(let j=0;j<m-1;j++)parete(su(i,j),su(i,j+1),cima[i][j].q,cima[i][j+1].q,(i?1:-1)*s,0,0)
    }
  }
  // The floor between them. Rows under a rib belong to its cuts, the others are the grooves all round, which stay sharp at any speed.
  const zone=giri.filter(([c])=>c.w.some(w=>w)&&!(magro&&c.u[c.u.length-1]<.95)).map(([c,s])=>{const a=(c.u[0]-(c.alterna??0)*.6)*s,b=c.u[c.u.length-1]*s;return [min(a,b),max(a,b)]}),linee=[...new Set([...giri.flatMap(([c,s])=>c.u.filter((u,i)=>!i||i===c.u.length-1||u>=T.piano).map(u=>+(u*s).toFixed(4))),0])].sort((a,b)=>a-b).filter((u,i,l)=>!i||u-l[i-1]>.012)
  const righe=linee.map((u,i)=>{const h=S.at(u),d=fondo(u),m=(u+(linee[i+1]??u))/2,cut=i===linee.length-1||zone.some(([a,b])=>m>a&&m<b)?1:0;return [h.x-h.nx*d,h.r-h.nr*d,(cut?.24:.40)+.5*(1-d/T.alto),cut,0,cut,d,h.nx,h.nr]})
  const orlo=s=>{const h=S.at(U*s);return [h.x,h.r,.8,1,0,1,0,h.nx,h.nr]};G.tornio([orlo(-1),...righe,orlo(1)],fine?96:magro?48:64)
}
// A wall from the foot of the tread down behind the flange. faccia: the side one sees, with its guard round the rim, its rings and its band.
function fianco(G,T,S,U,{rf,xf},s,faccia,livello){
  const {at,muro,piede,H}=S,fine=livello>1,magro=livello<1,anelli=magro?[]:T.anelli,a=at(U),b=faccia?T.bordo:T.bordo*.5,pts=[]
  const su=(r,o=0,sky=1,ink=0)=>pts.push([muro(r)+o,r,sky,0,ink])
  pts.push([a.x,a.r,.9,0,0]);const alto=a.r
  const passi=faccia?fine?[.92,.80,.66,.52,.40]:magro?[.80,.45]:[.86,.60,.38]:[.55],extra=[]
  for(const h of passi)extra.push([piede+H*h,0])
  if(faccia)for(const h of anelli){const r=piede+H*h;if(fine)extra.push([r+.0019,0],[r+.0008,.0011],[r-.0008,.0011],[r-.0019,0]);else extra.push([r+.0019,0],[r,.0012],[r-.0019,0])}
  let fascia=null;if(faccia&&T.fascia){fascia=T.fascia.map(h=>piede+H*h);const [g,k]=fascia;extra.push([k+.0014,0],[k,.0016],[(g+k)/2,.0022],[g,.0016],[g-.0014,0])}
  const lista=extra.filter(([r,o])=>r<alto-.003&&r>rf+.0205&&(o||!anelli.some(h=>faccia&&abs(piede+H*h-r)<.0035))).sort((p,q)=>q[0]-p[0])
  // (between the two upper rings runs a milled band)
  const [m0,m1]=faccia&&anelli[1]>.5?anelli.map(h=>piede+H*h):[0,1]
  for(const [r,o] of lista)su(r,o,1,fascia&&r>fascia[0]&&r<=fascia[1]+1e-6?-1:r<m0-.0015&&r>m1+.0021?-.25:0)
  for(const [h,k,o] of !faccia?[[.012,.6,1],[.004,0,.6]]:fine?[[.0195,0,.85],[.0165,.25,.85],[.0125,1,1],[.0085,1,1],[.0062,.5,.8],[.004,0,.6]]:[[.0190,0,.85],[.0125,1,1],[.0085,1,1],[.004,0,.6]])su(rf+h,b*k,o)
  pts.push([xf-.0035,rf+.0010,.35,0,0],[xf-.006,rf-.003,.2,0,0],[xf-.014,rf-.012,.1,0,0])
  G.tornio(s>0?pts:pts.map(([x,...q])=>[-x,...q]).reverse(),faccia?fine?120:magro?64:96:fine?64:magro?32:48)
}
// Raised words on the wall, round the hub: h high, their middle at the radius rc and the angle q0.
function scrivi(G,S,testo,h,rc,q0,{peso=.115,largo=1.12,passo=.32,ink=-.5,t=.0012,fine=true}={}){
  const w=[...testo].map(c=>(glifi.get(c)?.[0]??.42)*largo);let x=-(w.reduce((a,b)=>a+b+passo,-passo))/2
  const k=peso*h,p=(X,Y,z)=>{const r=rc+Y;return [S.muro(r)+z,r,-(q0+X/rc)]}
  ;[...testo].forEach((c,i)=>{
    for(const s of glifi.get(c)?.[1]??[]){
      const P=s.map(([a,b])=>[(x+a*largo)*h,(b-.5)*h]),n=P.length,chiuso=hypot(P[0][0]-P[n-1][0],P[0][1]-P[n-1][1])<1e-6
      const dir=j=>{const a=P[j],b=P[j+1],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]}
      const O=P.map((_,j)=>{const a=j?dir(j-1):chiuso?dir(n-2):dir(0),b=j<n-1?dir(j):chiuso?dir(0):dir(n-2),m=[a[0]+b[0],a[1]+b[1]],q=(m[0]*m[0]+m[1]*m[1])/2;return q>.35?[m[0]/q,m[1]/q]:b})
      const riga=(o0,z0,o1,z1,nn,sky)=>{let old=null;for(let j=0;j<n;j++){const v=(o,z)=>{const [X,r,q]=p(P[j][0]+O[j][0]*o*k,P[j][1]+O[j][1]*o*k,z),l=nn*(o>0?1:-1);return G.v(X,r,q,nn?.6:1,nn?O[j][1]*l:0,nn?-O[j][0]*l:0,sky,0,ink)},a=v(o0,z0),b=v(o1,z1);if(old)G.quad(old[0],old[1],b,a);old=[a,b]}}
      if(fine){riga(-1,-.0003,-.74,t,1,.75);riga(-.74,t,.74,t,0,1);riga(.74,t,1,-.0003,1,.75)}else riga(-.9,t,.9,t,0,1)
    }
    x+=w[i]+passo})
}
// What is on the wheel now, and what of it is rubber.
function misura(g,L){
  const p=g.attributes.position.array,f=g.attributes.finish.array,n=p.length/3,r=new Float32Array(n);let lo=9,hi=-9,R=0,rf=0
  for(let i=0;i<n;i++){r[i]=hypot(p[3*i+1],p[3*i+2]);if(f[2*i]===6&&r[i]>L-.02){lo=min(lo,p[3*i]);hi=max(hi,p[3*i]);R=max(R,r[i])}}
  if(!R)return null
  const duro=i=>f[2*i]!==6&&r[i]>L-.02&&r[i]<L+.0185&&!(f[2*i]===3&&r[i]>L+.008)
  for(let i=0;i<n;i++)if(duro(i))rf=max(rf,r[i])
  if(rf<L-.004)rf=L+.001
  const centri=hi>.2?[(hi-.0)/1,0]:null,coppia=hi>.2,ruote=[]
  if(coppia){let a=9;for(let i=0;i<n;i++)if(f[2*i]===6&&p[3*i]>0&&r[i]>L)a=min(a,p[3*i]);const c=(a+hi)/2;ruote.push({c,hw:(hi-a)/2},{c:-c,hw:(hi-a)/2,dentro:true})}else ruote.push({c:0,hw:max(hi,-lo)})
  let xf=0;for(let i=0;i<n;i++)if(duro(i)&&r[i]>rf-.007)xf=max(xf,p[3*i])
  const o=ruote[0].hw;xf-=ruote[0].c;if(!(xf>.72*o&&xf<=o))xf=o*.93
  return {r,R,rf,xf,ruote,gomma:i=>f[2*i]===6?r[i]>L-.02:r[i]>rf+.004}
}
let quale=null // (for pictures and tests: the kind and the level of everything)
export const prova=v=>{quale=v}
function calzata(g,{file,L,data,dietro}){
  const m=misura(g,L);if(!m)return g
  const [tipo,nome,taglia,coda]=SCARPE[file]??['quattro','KAATER CROSSWAY','225/55 R17'],T=TIPI[quale?.tipo??(dietro&&coda||tipo)]
  const {position,normal,finish,index}=Object.assign({index:g.index},g.attributes),p=position.array,n=normal.array,f=finish.array,I=index.array,tieni=[];let tolti=0
  for(let t=0;t<I.length;t+=3){if(m.gomma(I[t])&&m.gomma(I[t+1])&&m.gomma(I[t+2]))tolti++;else tieni.push(I[t],I[t+1],I[t+2])}
  const livello=quale?.livello??(!street?2:lavish?1:.5),G=new Getto(26000)
  for(const {c,hw,dentro} of m.ruote){
    const k0=G.k,q={R:data.radius,hw,rf:m.rf,xf:m.xf},S=sagoma(T,q),U=larghezza(T),fuori=!dentro
    const fine=livello>1;battistrada(G,T,S,data.radius,livello);fianco(G,T,S,U,q,1,fuori,livello);fianco(G,T,S,U,q,-1,false,livello)
    if(fuori){
      const libero=S.at(U).r-(m.rf+.022),grande=T.lettere===-1,h=grande?min(.030,libero*.52):min(.0205,libero*.46),rc=m.rf+.022+libero*(grande?.50:.47),ink=T.lettere??-.5
      if(T.fascia){const a=S.piede+S.H*T.fascia[1],hh=min(.012,(S.at(U).r-a)*.4);for(const [t,q] of [[nome,0],[taglia,PI]])scrivi(G,S,t,hh,(a+S.at(U).r)/2-.002,q,{fine})}
      else for(const [t,q,k] of grande?[[nome+' '+taglia,0,1],[nome+' '+taglia,PI,1]]:[[nome,0,1],[nome,PI,1],[taglia,PI/2,.86],[taglia,-PI/2,.86]])scrivi(G,S,t,h*k,rc,q,{ink,peso:grande?.15:.115,fine})
      // (small print. No arrow for the way it turns: one wheel serves both sides of the car, on the left it would point backward)
      if(fine&&!T.fascia)for(const [t,q] of T.minuta??(grande?[['TUBELESS',PI/2],['BIAS BELTED',-PI/2]]:[['OUTSIDE',PI/4],['TUBELESS RADIAL',-PI/4],['TREADWEAR 220',3*PI/4],['MADE IN NEW YORK',-3*PI/4]]))scrivi(G,S,t,min(.0068,h*.36),rc,q,{peso:.14,t:.0007,passo:.38,fine:false})
    }
    if(c)for(let k=k0;k<G.k;k++)G.p[3*k]+=c
  }
  // Kept corners first, close together, then the new ones.
  const map=new Int32Array(p.length/3).fill(-1);let a=0;for(const i of tieni)if(map[i]<0)map[i]=a++
  const V=a+G.k,P=new Float32Array(3*V),K=new Int16Array(3*V),F=new Uint8Array(2*V),A=new Int8Array(4*V),J=new Uint32Array(tieni.length+G.t)
  for(let i=0;i<map.length;i++){const k=map[i];if(k<0)continue;for(let j=0;j<3;j++){P[3*k+j]=p[3*i+j];K[3*k+j]=n[3*i+j]}F[2*k]=f[2*i];F[2*k+1]=f[2*i+1];A[4*k+3]=127}
  P.set(G.p.subarray(0,3*G.k),3*a);K.set(G.n.subarray(0,3*G.k),3*a);F.set(G.f.subarray(0,2*G.k),2*a);A.set(G.a.subarray(0,4*G.k),4*a)
  for(let i=0;i<tieni.length;i++)J[i]=map[tieni[i]];for(let i=0;i<G.t;i++)J[tieni.length+i]=G.i[i]+a
  const o=new BufferGeometry();o.setAttribute('position',new BufferAttribute(P,3));o.setAttribute('normal',new BufferAttribute(K,3,true));o.setAttribute('finish',new BufferAttribute(F,2));o.setAttribute('faro',new BufferAttribute(A,4,true));o.setIndex(new BufferAttribute(J,1))
  frei(G.p,G.n,G.f,G.a,G.i,map)
  o.computeBoundingSphere();o.name='Wheel on a tire of the kind '+(quale?.tipo??tipo);o.gomma={tolti,messi:G.t/3,corner:G.k}
  return o
}
export function calza(data){
  if(data.lite)return data // (the traffic, the rivals and what is parked keep the plain tires of their packets: nobody comes near enough, and they arrive while somebody drives)
  const file=modelOf(data.model).file,[L]=wheelProfile(data.model)
  for(const [k,dietro] of [['wheel',false],['wheelRear',true]])if(data[k])data[k]=calzata(data[k],{file,L,data,dietro})
  return data
}

// Rubber in the paint of a car (vernice.js, both games), before the light falls on it: nearly black, satin on the wall, dull and grey-brown where it has run over a road.
// The mesh has tread, rings and letters; here come the fine cuts of the blocks, the milled band, dust, water and snow. px: metres a pixel, acqua: how wet.
export const gommaGLSL=/*glsl*/`
#ifndef COACH_SKIN
void gomma(inout vec3 base,inout float rough,inout vec3 N,inout float occ,float px,float acqua){
  float r=length(vLocal.yz),R=wheelFinish.y,passa=smoothstep(.004,.05,vWheel.x),c=-vFaro.x,ink=-vFaro.y,h=vWheel.y/R,giro=atan(vLocal.z,vLocal.y);
  vec3 su=vec3(0.,vLocal.yz/r),S=normalize(mat3(modelMatrix)*su),T=normalize(mat3(modelMatrix)*vec3(0.,-su.z,su.y));
  float pista=smoothstep(R-.026,R-.012,r),cima=pista*step(.7,occ)*smoothstep(.6,.9,dot(normalize(vFace),su));
  // (the grooves round the tread stay sharp however fast it turns, whatever runs across it becomes its own average within a pitch)
  float tondo=passa*pista*(occ<.75&&c<.5?0.:1.),riga=cima*(1.-passa)*(1.-smoothstep(.0004,.0007+px,(1.-c)*.02))*min(1.,.0011/px);
  vec4 k=texture2D(fields,vec2(giro*.95+plateInfo.x*.013,vLocal.x*2.7+r*2.));
  base=mix(vec3(.027,.0273,.028),vec3(.032,.0312,.030)+vec3(.040,.0355,.029)*smoothstep(.25,.75,k.g),cima*(1.-.35*tondo));
  base+=vec3(.014,.0126,.0105)*(1.-cima)*smoothstep(.45,.8,k.r)*(1.-acqua);
  rough=mix(.43,.62,cima);
  if(ink>.75){base=mix(vec3(.50,.49,.45)*(.75+.35*k.g),vec3(.13),passa);rough=.5;}
  else if(ink>.3){base=mix(vec3(.031),base,passa);rough=.31;}
  else if(ink>.1)N=normalize(N+T*(fract(giro*r*200.)<.5?.38:-.38)*(1.-passa)*(1.-smoothstep(.25,.7,px*200.)));
  occ=mix(occ,.8,tondo)*(1.-.75*riga);
  N=normalize(N-T*dot(N,T)*max(tondo,passa*step(.3,ink))+S*tondo*step(occ,.75)*.2);
  float fondo=pista*(1.-smoothstep(.3,.75,occ))+.2*tondo;
  base*=(1.-.4*fondo)*(1.-.45*acqua);rough=mix(rough,.21,.85*acqua);
  // Water stands in the grooves and shows the sky; on a winter road it is snow, pressed hard.
  float pieno=min(1.,fondo)*acqua*(1.-snowCover);rough=mix(rough,.07,pieno);occ=mix(occ,.8,.5*pieno);
  float neve=snowCover*sat(fondo*smoothstep(.2,.45,k.g+.25*k.b)+(1.-pista)*.2*smoothstep(.4,.8,.6*k.g+.4*k.b)+.16*cima*k.r);
  base=mix(base,vec3(.70,.73,.76),neve);rough=mix(rough,.9,neve);occ=mix(occ,.85,.7*neve);
  // The road below and the arch above take the light away, and that stays where it is while the wheel turns.
  occ*=(.66+.34*smoothstep(-1.,-.5,h))*(1.-(.25+.45*pista)*smoothstep(.3,.95,h));
}
#endif
`

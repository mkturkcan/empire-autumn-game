// Cabina • the upright cab of the plow, the school bus and the off-roader, and the old one of orchard truck and pumper (antica). The three interiors of art/cockpit.py are sports cars: a low dash under a screen that
// lies down, a small steep wheel. Here one plan with the measures of each car makes a dash like a shelf, a binnacle that stands on it, a big flat wheel, posts,
// doors and a tall screen. Built when such a car is chosen, in the materials of cockpit.js (finish: material, occlusion, role), from the car's own measures.
// The dials with their needles, the map, the blades of the wipers and the pane with its rain are those of the packet: the blades and the pane are laid
// onto the new screen (cockpit-weather.js, lastra), so that they still wipe what the rain fills.
// No page and no renderer in here: tools/cabina bakes the light of the windows from it as well.
import * as T from 'three'
import {instrumentGlyphs} from './instrument-type.js'

const {abs,cos,hypot,max,min,sin,sqrt,tan,acos,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
// All in metres in the frame of the car: x right, y up, z aft.
//   eye     where the driver looks from
//   W       half width inside; sill: lower edge of the side windows; floor; back: z of the wall behind the driver
//   screen  foot and top edge of the pane: y, z, half width; bow: how far its middle stands ahead of its ends
//   dash    height of the shelf, z of its rear edge
//   dial    the instruments: how far ahead of the eye, how far below it. hub: the same for the wheel, its lean against the upright, its radius
export const cabine={
  bus:{eye:[-.60,2.12,-2.47],W:1.13,sill:1.66,floor:1.0,back:-1.55,screen:[[1.70,-3.40,1.08],[2.86,-3.13,1.04]],bow:.10,dash:[1.665,-3.09],dial:[.70,.375],hub:[.53,.455],lean:.66,R:.235,head:.17,
    glass:{l:[-3.16,-2.20,2.62],r:[-3.24,-2.60,2.62]},mirrors:[[-1.40,1.957,-3.517,.148,.528],[1.40,1.957,-3.517,.148,.528]]},
  plow:{eye:[-.55,2.12,-.88],W:1.09,sill:1.74,floor:1.12,back:-.50,screen:[[1.73,-1.61,1.02],[2.49,-1.42,.98]],bow:.07,dash:[1.69,-1.425],dial:[.62,.355],hub:[.47,.43],lean:.62,R:.235,head:.15,
    glass:{l:[-1.40,-.70,2.40],r:[-1.40,-.70,2.40]},mirrors:[[-1.30,2.045,-1.444,.141,.321],[1.30,2.045,-1.444,.141,.321]]},
  ridge:{eye:[-.37,1.50,.06],W:.77,sill:1.17,floor:.56,back:.42,screen:[[1.20,-.645,.70],[1.71,-.475,.67]],bow:.03,dash:[1.175,-.475],dial:[.60,.285],hub:[.44,.315],lean:.42,R:.200,head:.13,
    glass:{l:[-.46,.26,1.67],r:[-.46,.26,1.67]},mirrors:[[-1.0445,1.3255,-.436,.098,.166],[1.0445,1.3255,-.436,.098,.166]]},
  // (round mirrors: the last number is their radius)
  farm:{antica:1,eye:[-.37,1.43,.08],W:.78,sill:1.25,floor:.55,back:.64,screen:[[1.268,-.61,.64],[1.572,-.445,.57]],bow:.075,dash:[1.225,-.43],dial:[.51,.305],hub:[.385,.365],lean:.6,R:.215,head:.12,
    glass:{l:[-.386,.372,1.566],r:[-.386,.372,1.566]},mirrors:[[-1.0,1.30,-.392,.058],[1.0,1.30,-.392,.058]]},
  fire:{antica:1,eye:[-.42,1.91,-.32],W:.87,sill:1.705,floor:.91,back:.31,screen:[[1.725,-1.115,.73],[2.072,-.927,.65]],bow:.085,dash:[1.677,-.91],dial:[.585,.33],hub:[.43,.42],lean:.6,R:.235,head:.11,
    glass:{l:[-.86,.004,2.065],r:[-.86,.004,2.065]},mirrors:[[-1.14,1.762,-.867,.066],[1.14,1.762,-.867,.066]]}
}
const AXIS=[-.345,.806,-.583],TILT=.348 // where the program turns the needles (cockpit.js): the cab stands round this point, the eye moves instead
export const origine=c=>[c.eye[0]-AXIS[0],c.eye[1]-c.dial[1]-AXIS[1],c.eye[2]-c.dial[0]-AXIS[2]]
// For update() in cockpit.js: offset of the root, place of the eye in it, and the pane for the wipers.
export function posto(file){
  const c=cabine[file];if(!c)return null
  const o=origine(c),[[y0,z0,w0],[y1,z1,w1]]=c.screen
  return {root:o,eye:c.eye.map((v,i)=>v-o[i]),look:c.head,wide:c.R-.171,lastra:[[-o[0],y0-o[1],z0-o[2],w0],[y1-o[1],z1-o[2],w1,c.bow]]}
}
// The same sum as rail() in cockpit-weather.js.
export const lastra=(L,x,y)=>{const u=x/.815,t=y/.974,[[xc,y0,z0,w0],[y1,z1,w1,bow]]=L;return [xc+u*mix(w0,w1,t),mix(y0,y1,t),mix(z0,z1,t)-bow*(1-u*u)]}
export const base=(x,y)=>{const u=x/.815,t=y/.974,w=.815-.197*t,k=sin(PI*t);return [u*w,mix(.773+.058*u*u,1.331-.061*u*u,t)+.009*k,-(mix(1.02-.409*u*u,.19-.18*u*u,t)+.029*k)]}

const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
export class Pezza{
  constructor(){this.p=[];this.n=[];this.t=[];this.f=[];this.i=[]}
  v(p,n,t,m,o,r=0){this.p.push(...p);this.n.push(...unit(n));this.t.push(...t);this.f.push(m,o,r);return this.p.length/3-1}
  tri(a,b,c){this.i.push(a,b,c)}
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  // A net of points with a normal each: rows of {p,n}; the measures of the hide run along both ways in metres.
  net(rows,m,o,wrap=0){
    let t=0;const ids=rows.map((row,i)=>{if(i)t+=hypot(...add(row[0].p,rows[i-1][0].p,-1));let s=0;return row.map((q,j)=>{if(j)s+=hypot(...add(q.p,row[j-1].p,-1));return this.v(q.p,q.n,[s+wrap,t],m,typeof o==='function'?o(q.p,q.n):o)})})
    for(let i=1;i<ids.length;i++)for(let j=1;j<ids[i].length;j++)this.quad(ids[i-1][j-1],ids[i-1][j],ids[i][j],ids[i][j-1])
  }
  // An outline (smussa) in the plane A,B, drawn along C from c0 to c1. close: lids with a bevel of b. passi: in so many pieces (the light sits in the corners:
  // a sheet that has some only at the two doors is as dark in the middle as there).
  sweep(path,O,A,B,C,c0,c1,m,o,{close=0,b=.004,loop=false,passi=1}={}){
    const at=(q,c,k=0)=>add(add(add(O,A,q.a-q.na*k),B,q.b-q.nb*k),C,c),nor=q=>add(add([0,0,0],A,q.na),B,q.nb),P=loop?[...path,path[0]]:path
    const e0=close?c0+b:c0,e1=close?c1-b:c1,rows=Array.from({length:passi+1},(_,i)=>[i<passi?e0+(e1-e0)*i/passi:e1,0]).map(([c,k])=>P.map(q=>({p:at(q,c,k),n:nor(q)})))
    this.net(rows,m,o)
    if(!close)return
    for(const [c,s,on] of [[c0,1,close&1],[c1,-1,close&2]])if(on){
      const rim=[P.map(q=>({p:at(q,c+s*b),n:nor(q)})),P.map(q=>({p:at(q,c,b),n:add(nor(q),C,-s)}))];this.net(s<0?rim:rim.reverse(),m,o)
      let ma=0,mb=0;for(const q of path){ma+=q.a/path.length;mb+=q.b/path.length}
      const n=C.map(v=>-v*s),mid=this.v(add(add(add(O,A,ma),B,mb),C,c),n,[0,0],m,typeof o==='function'?o(O,n):o),ring=P.map(q=>this.v(at(q,c,b),n,[q.a-ma,q.b-mb],m,typeof o==='function'?o(O,n):o))
      for(let i=1;i<ring.length;i++)s<0?this.tri(mid,ring[i-1],ring[i]):this.tri(mid,ring[i],ring[i-1])
    }
  }
  // A block with rounded edges: centre, half sizes, axes.
  block(c,[x,y,z],r,m,o,[A,B,C]=[[1,0,0],[0,1,0],[0,0,1]],b=min(r,.006)){
    this.sweep(smussa([[-x,-y],[x,-y],[x,y],[-x,y]],r,true),c,A,B,C,-z,z,m,o,{close:3,b,loop:true})
  }
  tube(pts,r,m,o,n=10,closed=false){
    const N=pts.length,rows=[];let up=[0,1,0]
    for(let i=0;i<N+(closed?1:0);i++){
      const a=pts[closed?(i-1+N)%N:max(0,i-1)],b=pts[closed?(i+1)%N:min(N-1,i+1)],p=pts[i%N],d=unit(add(b,a,-1))
      if(abs(up[0]*d[0]+up[1]*d[1]+up[2]*d[2])>.95)up=[d[1],d[2],d[0]]
      const s=unit(cross(d,up)),t=unit(cross(s,d)),R=typeof r==='function'?r(i/(N-1)):r;up=t
      rows.push(Array.from({length:n+1},(_,k)=>{const w=k/n*2*PI,q=add(add([0,0,0],s,cos(w)),t,sin(w));return {p:add(p,q,R),n:q}}))
    }
    this.net(rows,m,o)
  }
  disc(c,A,B,r,m,o,n=24,uv=null){
    const N=cross(A,B),mid=this.v(c,N,uv?[.5,.5]:[0,0],m,o),ring=Array.from({length:n+1},(_,k)=>{const w=k/n*2*PI;return this.v(add(add(c,A,r*cos(w)),B,r*sin(w)),N,uv?[.5+.5*cos(w),.5+.5*sin(w)]:[r*cos(w),r*sin(w)],m,o)})
    for(let i=1;i<=n;i++)this.tri(mid,ring[i-1],ring[i])
  }
  // A card with the picture of an atlas from (u0,v0) to (u1,v1).
  card(c,A,B,x,y,m,o,[u0,v0,u1,v1]=[0,0,1,1],n=cross(A,B)){
    const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>this.v(add(add(c,A,a*x),B,b*y),n,[a<0?u0:u1,b<0?v0:v1],m,o));this.quad(...q)
  }
  // Triangles of the packet, moved: keep(centre, material, role), at(p) gives the new place, turn(n) the new normal.
  copy(g,keep,at=p=>p,turn=n=>n,uvOf=null){
    const P=g.attributes.position.array,N=g.attributes.normal.array,U=g.attributes.uv.array,F=g.attributes.finish.array,I=g.index.array,seen=new Map()
    for(let k=0;k<I.length;k+=3){
      const c=[0,1,2].map(j=>(P[3*I[k]+j]+P[3*I[k+1]+j]+P[3*I[k+2]+j])/3),q=I[k]
      if(!keep(c,F[3*q],F[3*q+2]))continue
      for(let j=0;j<3;j++){
        const v=I[k+j];let id=seen.get(v)
        if(id===undefined){const p=[P[3*v],P[3*v+1],P[3*v+2]],t=[U[2*v],U[2*v+1]];id=this.v(at(p,t),turn([N[3*v],N[3*v+1],N[3*v+2]]),t,F[3*v],F[3*v+1],F[3*v+2]);seen.set(v,id)}
        this.i.push(id)
      }
    }
  }
  shift(o,from=0){for(let i=3*from;i<this.p.length;i+=3)for(let j=0;j<3;j++)this.p[i+j]-=o[j]}
  get size(){return this.p.length/3}
  // Corners in between on large plain sheets, at most d metres apart. The light of the windows is kept at the corners (luce.mjs, sellaio.js), and the four of a
  // dashboard lie buried in the doors: the whole sheet was black. Every long edge is halved by itself, so both triangles beside it agree and no gap opens.
  fitta(d){
    const mid=new Map(),{p,n,t,f}=this,long=(a,b)=>hypot(p[3*a]-p[3*b],p[3*a+1]-p[3*b+1],p[3*a+2]-p[3*b+2])>d
    const half=(a,b)=>{
      const k=a<b?a*65536+b:b*65536+a;let v=mid.get(k)
      if(v===undefined){const e=[0,1,2],q=e.map(j=>n[3*a+j]+n[3*b+j]);v=this.v(e.map(j=>(p[3*a+j]+p[3*b+j])/2),hypot(...q)>.01?q:[n[3*a],n[3*a+1],n[3*a+2]],[(t[2*a]+t[2*b])/2,(t[2*a+1]+t[2*b+1])/2],f[3*a],(f[3*a+1]+f[3*b+1])/2,f[3*a+2]);mid.set(k,v)}
      return v
    }
    for(let more=true;more;){
      more=false;const was=this.i,out=this.i=[]
      for(let k=0;k<was.length;k+=3){
        let [a,b,c]=[was[k],was[k+1],was[k+2]],l=[long(a,b),long(b,c),long(c,a)];const many=l[0]+l[1]+l[2]
        if(!many){out.push(a,b,c);continue}
        more=true
        // turn it until the first edge is long, and with two of them the last one short
        while(!l[0]||many===2&&l[2]){[a,b,c]=[b,c,a];l=[l[1],l[2],l[0]]}
        const x=half(a,b);if(many===1){out.push(a,x,c,x,b,c);continue}
        const y=half(b,c);if(many===2){out.push(x,b,y,a,x,y,a,y,c);continue}
        const z=half(c,a);out.push(a,x,z,x,b,y,z,y,c,x,y,z)
      }
    }
    return this
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3))
    g.setAttribute('normal',new T.BufferAttribute(new Int8Array(this.n.map(v=>Math.round(v*127))),3,true))
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.t),2))
    g.setAttribute('finish',new T.BufferAttribute(new Float32Array(this.f),3))
    g.setIndex(new T.BufferAttribute(new Uint16Array(this.i),1));return g
  }
}
// A line of corners [a,b] made round by r: points with the normal of the sheet, so that a flat face stays flat to the light and only the edge shines.
// The normal points to the right of the way (outward for an outline that runs against the clock).
export function smussa(pts,r=.006,loop=false,steps=4){
  const N=pts.length,out=[],dir=(i,j)=>{const a=pts[(i+N)%N],b=pts[(j+N)%N],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [x/l,y/l,l]}
  const put=(p,n)=>out.push({a:p[0],b:p[1],na:n[0],nb:n[1]})
  for(let i=0;i<N;i++){
    const p=pts[i],R=p[2]??r
    if(!loop&&(i===0||i===N-1)){const d=i?dir(i-1,i):dir(i,i+1);put(p,[d[1],-d[0]]);continue}
    const u=dir(i-1,i),v=dir(i,i+1),c=max(-1,min(1,u[0]*v[0]+u[1]*v[1])),th=acos(c),n0=[u[1],-u[0]],n1=[v[1],-v[0]]
    if(th<.02||R<=0){put(p,n0);if(th>=.02)put(p,n1);continue}
    const t=min(R*tan(th/2),.47*u[2],.47*v[2]),rr=t/tan(th/2),side=u[0]*v[1]-u[1]*v[0]>0?1:-1,a=[p[0]-u[0]*t,p[1]-u[1]*t],o=[a[0]-n0[0]*rr*side,a[1]-n0[1]*rr*side]
    for(let k=0;k<=steps;k++){const w=side*th*k/steps,q=[n0[0]*cos(w)-n0[1]*sin(w),n0[0]*sin(w)+n0[1]*cos(w)];put([o[0]+q[0]*rr*side,o[1]+q[1]*rr*side],q)}
  }
  return out
}
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]

// donor: one of the packet's interiors (unpackCockpits), for dials, map, blades and pane. Gives the same four parts.
export function cabina(file,donor){
  const c=cabine[file];if(!c)return null
  if(c.antica)return antica(file,donor)
  const {W,sill,floor,back,R}=c,[ex,ey,ez]=c.eye,[[y0,z0,w0],[y1,z1,w1]]=c.screen,[yd,zd]=c.dash,o=origine(c),truck=file!=='ridge',bus=file==='bus'
  const G=new Pezza(),L=posto(file).lastra
  // Light falls in through the panes: what looks up or stands high gets it, what lies under the shelf does not. (tools/cabina measures it properly.)
  const luce=(p,n)=>{const h=max(0,min(1,(p[1]-floor)/(yd-floor))),u=unit(n)[1];return max(.12,min(1,.18+.55*h+.27*max(0,u)*h+(p[1]>yd+.02?.12:0)))}
  // ---- the shelf and the face under it, right across
  const foot=y0-.012,face=[[-(z0+.0),foot],[-(z0+.09),yd-.004,.02],[-zd,yd,.034],[-(zd+.035),yd-.10,.02],[-(zd+.01),yd-.33,.03],[-(zd-.10),floor+.2,.05],[-(zd-.30),floor+.02]]
  const row=face.map(([a,b,r])=>[a,b,r]);G.sweep(smussa(row,.02),[0,0,0],[0,0,-1],Y,X,-W,W,35,luce)
  // a seam of darker plastic along the edge of the shelf, a rail to hold on to for the passenger
  G.block([(ex+.80+W)/2,yd-.055,zd+.028],[(W-ex-.80)/2-.05,.012,.009],.006,64,.8)
  // demister slots along the foot of the screen
  for(let k=0;k<(truck?6:4);k++){const n=truck?6:4,x=mix(-w0+.18,w0-.18,k/(n-1)),z=z0+.075-c.bow*(1-(x/w0)**2)*.6;G.block([x,yd-.001,z],[.11,.0035,.014],.003,78,.5);for(let j=-4;j<=4;j++)G.block([x+j*.022,yd+.002,z],[.0022,.0025,.012],.001,16,.7)}
  // ---- the binnacle: a panel round the card of the dials, a hood over it, its flanks down into the shelf
  const A=X,B=[0,cos(TILT),-sin(TILT)],N=[0,sin(TILT),cos(TILT)],D=add(o,AXIS),bw=truck?.335:.27,bh=.118,low=-.115
  const quadro=(x,yb,yt,r)=>smussa([[-x,yb],[x,yb],[x,yt],[-x,yt]],r,true)
  {
    const inner=quadro(.203,-.078,.078,.020),outer=quadro(bw,low,bh,.045),at=(q,n)=>add(add(add(D,A,q.a),B,q.b),N,n)
    const ring=(p,a,q,b,m,occ,n)=>G.net([[...p,p[0]].map(v=>({p:at(v,a),n:n(v)})),[...q,q[0]].map(v=>({p:at(v,b),n:n(v)}))],m,occ)
    ring(inner,.000,inner.map(v=>({...v,a:v.a+v.na*.008,b:v.b+v.nb*.008})),.020,3,.45,v=>add(add([0,0,0],A,-v.na),B,-v.nb))
    ring(inner.map(v=>({...v,a:v.a+v.na*.008,b:v.b+v.nb*.008})),.020,outer,.020,1,.72,()=>N)
    // the flanks, forward and down
    ring(outer,.020,outer.map(v=>({...v,a:v.a*1.03,b:min(v.b,.10)-.02})),-.15,35,.8,v=>add(add(add([0,0,0],A,v.na),B,v.nb),N,.05))
    // the hood: a sheet with a thick edge that shades the glass; its two legs go down into the shelf, and their front edge leans back on the way (they ended in the air, 4 cm above it)
    const h0=smussa([[-bw-.006,low-.03],[-bw-.006,bh+.012,.052],[bw+.006,bh+.012,.052],[bw+.006,low-.03]],.052),e=.012,q0=h0[0],q1=h0[h0.length-1]
    const h=[q0,{...q0,b:-.08},{...q0,b:-.02},...h0.slice(1,-1),{...q1,b:-.02},{...q1,b:-.08},q1],davanti=v=>.075-.34*max(0,-.02-v.b),fuori=(v,s)=>add(add([0,0,0],A,s*v.na),B,s*v.nb)
    G.net([h.map(v=>({p:at(v,-.13),n:fuori(v,-1)})),h.map(v=>({p:at(v,davanti(v)),n:fuori(v,-1)}))],35,(p,n)=>n[1]>0?1:.6)
    const under=h.map(v=>({a:v.a+v.na*e,b:v.b+v.nb*e,na:v.na,nb:v.nb}));G.net([under.map(v=>({p:at(v,.021),n:fuori(v,1)})),under.map(v=>({p:at(v,davanti(v)),n:fuori(v,1)}))],3,.4)
    G.net([h.map(v=>({p:at(v,davanti(v)),n:N})),under.map(v=>({p:at(v,davanti(v)),n:N}))],35,.9)
  }
  G.block(add(D,N,-.022),[.215,.088,.008],.02,3,.3,[A,B,N],.002) // (nobody looks through beside the dials)
  // ---- to the right of the wheel: a panel turned to the driver, with the map, switches and knobs
  const yaw=.36,pc=[ex+bw+.235,yd+(truck?.035:.005),zd+.035],PA=[cos(yaw),0,sin(yaw)],PN0=[-sin(yaw),0,cos(yaw)],pt=.22,PB=add(add([0,0,0],Y,cos(pt)),PN0,-sin(pt)),PN=add(add([0,0,0],PN0,cos(pt)),Y,sin(pt)),pan=(x,y,n=0)=>add(add(add(pc,PA,x),PB,y),PN,n),ax=[PA,PB,PN]
  G.block(pan(0,-.03,-.045),[.172,.150,.05],.022,1,.8,ax,.008)
  G.block(pan(0,.045,.004),[.126,.066,.008],.010,63,.8,ax,.003)
  G.card(pan(0,.045,.0128),PA,PB,.112,.054,21,1)
  for(let r=0;r<2;r++)for(let k=0;k<6;k++){const p=pan(-.118+k*.047,-.055-r*.047,.006);G.block(p,[.0175,.0165,.0035],.003,3,.7,ax,.0015);G.block(add(add(p,PN,.004),PB,r?-.003:.003),[.0145,.0135,.004],.004,k===0&&!r&&truck?77:k===1&&!r&&truck?28:63,.9,ax,.002)}
  for(let k=0;k<3;k++){const p=pan(-.085+k*.085,-.147,.006);G.sweep(giro(.021),p,PA,PB,PN,0,.018,k?1:64,.85,{close:2,b:.003,loop:true});G.block(add(add(p,PN,.019),PB,.011),[.0016,.006,.001],.0008,34,.9,ax,.0004)}
  // ---- round vents at both ends, square ones on the face
  const vent=(x,y,z,r)=>{G.sweep(giro(r+.012),[x,y,z],X,Y,Z,-.02,.010,3,.75,{close:0,loop:true});const h=giro(r);G.net([[...giro(r+.012),giro(r+.012)[0]].map(q=>({p:[x+q.a,y+q.b,z+.010],n:Z})),[...h,h[0]].map(q=>({p:[x+q.a,y+q.b,z+.006],n:[q.na*-.5,q.nb*-.5,1]}))],1,.85);G.disc([x,y,z-.012],X,Y,r,78,.3);for(let j=-2;j<=2;j++){const w=sqrt(max(0,r*r-(j*r*.38)**2));G.block([x,y+j*r*.38,z-.003],[w,.0016,.009],.0012,16,.6)}}
  for(const x of truck?[-W+.13,W-.14,W-.42]:[-W+.12,W-.13])vent(x,yd-.085,zd+.036,truck?.043:.037)
  // ---- glove box, handle and marker plates in front of the passenger
  const gx=(ex+bw+.50+W)/2,gw=max(.12,(W-(ex+bw+.50))/2-.05)
  G.block([gx,yd-.205,zd+.024],[gw,.075,.010],.012,1,.55);G.block([gx,yd-.155,zd+.036],[.05,.010,.006],.004,64,.7)
  // ---- the column, its two levers
  const H=[ex,ey-c.hub[1],ez-c.hub[0]],HN=[0,sin(c.lean),cos(c.lean)],HB=[0,cos(c.lean),-sin(c.lean)]
  const down=k=>add(H,HN,-k);G.tube([down(.055),down(.12),down(.21),down(.36),down(.55)],t=>mix(.040,.056,min(1,t*2)),1,.5,16)
  G.block(down(.13),[.060,.050,.055],.022,1,.55,[X,HB,HN],.01)
  for(const s of [-1,1]){const p=add(down(.105),X,s*.05);G.tube([p,add(add(p,X,s*.055),HB,.006),add(add(add(p,X,s*.115),HB,.022),HN,.014),add(add(add(p,X,s*.165),HB,.036),HN,.020)],t=>mix(.006,.0095,t),3,.75,8);G.block(add(add(add(p,X,s*.172),HB,.038),HN,.021),[.016,.010,.010],.006,1,.8,[X,HB,HN],.004)}
  // ---- posts beside the screen, the beam over it, what holds the pane
  const spigolo=(a,b,w,d,m,occ)=>{const dir=unit(add(b,a,-1)),s=unit(cross(dir,Z)),t=cross(s,dir),l=hypot(...add(b,a,-1));G.sweep(smussa([[-w,-d],[w,-d],[w,d],[-w,d]],.014,true),a,s,t,dir,-.02,l+.02,m,occ,{loop:true})}
  const post=truck?1:15
  for(const s of [-1,1]){
    const a=lastra(L,s*.815,0),b=lastra(L,s*.815,.974);for(const p of [a,b])for(let j=0;j<3;j++)p[j]+=o[j]
    spigolo([a[0]+s*.025,a[1]-.05,a[2]+.035],[b[0]+s*.025,b[1]+.05,b[2]+.035],truck?.034:.030,truck?.050:.042,post,.8)
  }
  const over=c.glass.l[2]
  G.sweep(smussa([[-(z1-.02),y1+.02],[-(z1-.0),y1-.028,.015],[-(z1+.10),y1-.014,.03],[-(z1+.13),y1+.10,.03]],.02).map(q=>({...q,na:-q.na,nb:-q.nb})),[0,0,0],[0,0,-1],Y,X,-W,W,truck?1:2,.6)
  // ---- sides: door panel, sill, frame of the window, the post behind the driver
  for(const s of [-1,1]){
    const [za,zb,yt]=s<0?c.glass.l:c.glass.r,x=s*W,front=max(zd-.25,z0+.03),fold=bus&&s>0
    const lato=(ya,yb,a,b,depth,m,occ,r=.02)=>G.block([x+s*(.045-depth/2),(ya+yb)/2,(a+b)/2],[(b-a)/2,(yb-ya)/2,depth/2+.045],r,m,occ,[[0,0,-s],Y,[s,0,0]],.008)
    if(fold){
      // the folding door: two leaves of glass in frames of aluminium, rubber between them, the steps in the dark
      for(const z of [za,mix(za,zb,.5)-.028,mix(za,zb,.5)+.028,zb])G.block([x+.03,mix(floor-.4,yt,.5),z],[.022,(yt-floor+.4)/2,.022],.006,64,.7)
      for(const y of [floor-.3,sill-.24,yt])G.block([x+.03,y,mix(za,zb,.5)],[.020,.026,(zb-za)/2],.006,64,.7)
      G.block([x+.034,mix(floor-.4,yt,.5),mix(za,zb,.5)],[.012,(yt-floor+.4)/2,.014],.004,17,.5)
      lato(floor-.3,yt+.05,zb+.02,back,.07,4,.6)
      // the lever that opens it, from the dash
      G.tube([[ex+.52,yd-.12,zd+.08],[ex+.56,yd-.10,zd+.20],[ex+.55,yd-.09,zd+.27]],.010,64,.8,10);G.tube([[ex+.55,yd-.09,zd+.26],[ex+.55,yd-.09,zd+.35]],t=>.015+.004*sin(t*PI),3,.9,12)
    }else{
      // (the hide of the door ends at the glass; what one sees beyond it is a lip of rubber and the painted edge of the door)
      G.block([x-s*.011,(floor+sill)/2,(front+back)/2],[(back-front)/2,(sill-floor)/2,.039],.02,59,p=>.25+.45*max(0,min(1,(p[1]-floor)/(sill-floor))),[[0,0,-s],Y,[s,0,0]],.008)
      G.block([x+s*.0325,sill+.006,(front+back)/2],[(back-front)/2,.0100,.0050],.004,17,.6,[[0,0,-s],Y,[s,0,0]],.002)
      G.sweep(smussa([[.036,sill+.011],[.070,sill+.006,.013],[.084,sill-.075],[.036,sill-.075]].reverse(),.004,true,5),[x,0,0],[s,0,0],Y,[0,0,s],s>0?front:-back,s>0?back:-front,18,.95,{loop:true,passi:8})
      G.block([x-s*.018,sill+.004,(front+back)/2],[(back-front)/2,.016,.046],.012,35,.95,[[0,0,-s],Y,[s,0,0]],.006) // the ledge under the glass
      G.block([x-s*.045,sill-.21,(za+zb)/2+.10],[.20,.028,.038],.02,59,.6,[[0,0,-s],Y,[s,0,0]],.008) // arm rest
      G.block([x-s*.022,sill-.10,za+.16],[.055,.016,.010],.008,64,.7,[[0,0,-s],Y,[s,0,0]],.004) // handle
      G.block([x-s*.020,sill-.33,(za+zb)/2],[(zb-za)/2-.03,.055,.018],.02,1,.4,[[0,0,-s],Y,[s,0,0]],.006) // pocket
    }
    G.block([x+s*.012,mix(sill,yt,.5),zb+.045],[.045,(yt-sill)/2+.05,.034],.014,post,.7,[[0,0,-s],Y,[s,0,0]],.008) // the post behind the window
    G.block([x+s*.012,yt+.045,(z1+.03+back)/2],[(back-z1-.03)/2,.045,.036],.016,truck?1:2,.6,[[0,0,-s],Y,[s,0,0]],.008) // the beam over it
    G.block([x+s*.012,mix(sill,yt,.5),za-.020],[.012,(yt-sill)/2,.010],.005,17,.6,[[0,0,-s],Y,[s,0,0]],.004) // rubber in front of it
  }
  // ---- roof, sun blinds, floor, the wall behind
  const top=max(over+.09,y1+.05),end=bus?back+1.4:back
  G.net([[-W,-.6*W,0,.6*W,W].map(x=>({p:[x,top-.05*(x/W)**2,z1+.05],n:[-.1*x,-1,0]})),[-W,-.6*W,0,.6*W,W].map(x=>({p:[x,top-.05*(x/W)**2,end],n:[-.1*x,-1,0]}))],2,.55)
  for(const s of truck?[-1]:[-1,1])G.block([s*abs(ex),y1+.004,z1+.135],[.19,.011,.085],.010,2,.7,[X,unit([0,1,-.42]),unit([0,.42,1])],.006)
  G.net([[-W,W].map(x=>({p:[x,floor,zd-.4],n:Y})),[-W,W].map(x=>({p:[x,floor,end],n:Y}))],bus?17:32,.2)
  if(bus){
    // the wall behind the driver with its window, and the first rows of seats
    for(const [x,w] of [[-W+.36,.36]])G.block([x,mix(floor,2.05,.5),back+.03],[w,(2.05-floor)/2,.018],.03,59,.45)
    for(let k=0;k<2;k++)for(const s of [-1,1])G.block([s*(W-.44),2.02-.36,back+.34+k*.81],[.40,.36,.055],.05,59,.42)
  }else if(truck){
    G.block([0,mix(floor,2.62,.5)-.3,back+.03],[W,(2.62-floor)/2-.3,.02],.02,2,.4)
    G.block([0,2.52,back+.03],[W,.10,.02],.02,2,.4)
    // between the seats: the box with the levers for blade and spreader
    const q=[ex+.47,yd-.40,ez-.30];G.block(q,[.13,.10,.20],.02,1,.5)
    for(const [dx,dz,m] of [[-.06,-.09,77],[.05,-.09,28],[-.06,.05,63],[.05,.05,63]]){const b=[q[0]+dx,q[1]+.10,q[2]+dz];G.tube([b,add(b,Y,.012)],t=>.026-.012*t,17,.6,12);G.tube([b,[b[0],b[1]+.12,b[2]+.018]],.005,64,.8,8);G.block([b[0],b[1]+.137,b[2]+.021],[.016,.021,.016],.014,m,.95,undefined,.008)}
  }else{
    for(const s of [-1,1])G.block([s*.36,1.13,back+.02],[.22,.30,.05],.05,59,.4)
    // between the seats: the lever
    G.block([0,yd-.36,zd+.30],[.11,.07,.30],.03,1,.45);G.tube([[0,yd-.30,zd+.16],[0,yd-.15,zd+.19]],.007,64,.8,8);G.block([0,yd-.13,zd+.195],[.022,.026,.022],.018,63,.95,undefined,.008)
    // the bar for the passenger's hand
    G.tube([[.16,yd-.05,zd+.055],[.18,yd-.05,zd+.09],[.60,yd-.05,zd+.09],[.62,yd-.05,zd+.055]],.013,3,.8,10)
  }
  // ---- outside mirrors: the glass alone, in front of the glass on the body's own arms (hood.js shows those)
  for(const [x,y,z,w,h] of c.mirrors){const s=x<0?-1:1,a=s*.20,MA=[cos(a),0,-sin(a)],MN=[sin(a),0,cos(a)];G.card([x,y,z],MA,Y,w/2,h/2,25,1,[0,0,1,1],MN)}
  G.shift(o)
  // ---- from the packet: the dials with their needles, the wiper blades laid onto this screen
  const src=donor.cabin
  G.copy(src,(p,m,r)=>m===20||r>=3&&r<=6)
  G.copy(src,(p,m)=>m>=40&&m<=43,(p,[u,v],)=>p,n=>n)
  {
    // (coordinates of a blade: along and across its arm)
    const F=G.f;for(let i=0;i<G.size;i++){
      const m=F[3*i];if(m<40||m>43)continue
      const driver=m===40||m===42,a=driver?.037:.012,ax=driver?[-.652,.012]:[-.042,.002],u=G.t[2*i],v=G.t[2*i+1],q=[ax[0]+cos(a)*u-sin(a)*v,ax[1]+sin(a)*u+cos(a)*v],was=base(...q),now=lastra(L,...q)
      for(let j=0;j<3;j++)G.p[3*i+j]+=now[j]-was[j]
    }
  }
  if(!truck)G.copy(src,([x,y,z],m)=>x>-.17&&x<.08&&y>1.215&&y<1.36&&z>-.30&&z<-.185&&m!==30&&m!==2,p=>[p[0]+.045-o[0]+.02,p[1]+y1-o[1]-1.335,p[2]+.03])
  // ---- the wheel
  const V=new Pezza(),n=72,tube=.0225,dish=truck?-.045:-.035
  V.tube(Array.from({length:n},(_,k)=>{const w=k/n*2*PI;return [R*cos(w),R*sin(w),0]}),tube,80,(p,q)=>.62+.38*max(0,unit(q)[2]),16,true)
  const spokes=truck?[.42,PI-.42,PI+.42,-.42]:[0,PI,-PI/2]
  for(const w of spokes){
    const d=[cos(w),sin(w),0],s=[-sin(w),cos(w),0],a=add([0,0,dish],d,.05),b=add([0,0,-.004],d,R-.012),dir=unit(add(b,a,-1)),l=hypot(...add(b,a,-1)),up=cross(dir,s),ow=truck?.017:.021
    V.sweep(smussa([[-ow,-.007],[ow,-.007],[ow,.007],[-ow,.007]],.006,true),a,s,up,dir,0,l,truck?1:64,.75,{loop:true})
  }
  V.block([0,0,dish+.004],truck?[.085,.062,.020]:[.074,.058,.022],.036,0,.85,undefined,.012)
  V.sweep(giro(truck?.030:.026,40),[0,0,dish+.024],X,Y,Z,0,.004,63,.95,{close:2,b:.0015,loop:true})
  V.sweep(giro(.05),[0,0,dish-.03],X,Y,Z,-.03,.02,1,.5,{loop:true})
  // ---- the panes
  const K=new Pezza(),gn=unit([0,z1-z0,-(y1-y0)]).map(v=>-v)
  K.copy(donor.glass,(p,m)=>m===26,(p,[u,v])=>lastra(L,(u-.5)*1.63,v*.974),()=>gn)
  const from=K.size
  for(const s of [-1,1]){const [za,zb,yt]=s<0?c.glass.l:c.glass.r,x=s*(W+.018),ya=bus&&s>0?sill-.22:sill;K.card([x,mix(ya,yt,.5),mix(za,zb,.5)],[0,0,1],Y,(zb-za)/2,(yt-ya)/2,27,1,[0,0,1,1],[-s,0,0])}
  K.shift(o,from)
  return {x:H[0]-o[0],y:H[1]-o[1],z:H[2]-o[2],phi:-c.lean,cabin:G.geometry(),wheel:V.geometry(),glass:K.geometry(),gloves:null}
}
// ---- The cab of 1950: one face of painted sheet right across, leaning back as the dials do, with everything screwed onto it; two flat panes with a post between
// them, a thin ivory wheel, a bench, doors of bare sheet with a crank. Nothing is padded, nothing is covered.
function antica(file,donor){
  const c=cabine[file],{W,sill,floor,back,R}=c,[ex,ey,ez]=c.eye,[[y0,z0,w0],[y1,z1,w1]]=c.screen,yd=c.dash[0],o=origine(c),fire=file==='fire'
  const G=new Pezza(),L=posto(file).lastra,A=X,B=[0,cos(TILT),-sin(TILT)],N=[0,sin(TILT),cos(TILT)],D=add(o,AXIS),ax=[A,B,N]
  // A place on the face: x across the cab, y along the sheet from the middle of the dials, n out of it.
  const at=(x,y,n=0)=>add(add([x,D[1],D[2]],B,y),N,n),luce=(p,n)=>{const h=max(0,min(1,(p[1]-floor)/(yd-floor))),u=unit(n)[1];return max(.12,min(1,.24+.55*h+.21*max(0,u)*h))}
  const flip=q=>({...q,na:-q.na,nb:-q.nb}),pane=(x,y)=>add(lastra(L,x,y),o),bar=(a,b,w,d,m,occ,round=.6)=>{const dir=unit(add(b,a,-1)),s=unit(cross(dir,Z)),t=cross(s,dir),l=hypot(...add(b,a,-1));G.sweep(smussa([[-w,-d],[w,-d],[w,d],[-w,d]],min(w,d)*round,true),a,s,t,dir,-.004,l+.004,m,occ,{loop:true})}
  // Where hands, knees, sleeves and a bunch of keys have rubbed for seventy years, 0 to 1 at every corner: painted sheet has no other use for its uv (sellaio.js, lamiera).
  const segni=[],logoro=new Map(),usura=(from,f)=>{for(let i=from;i<G.size;i++)logoro.set(i,f([G.p[3*i],G.p[3*i+1],G.p[3*i+2]]))},campana=(x,r)=>Math.exp(-(x*x)/(r*r))
  const palla=(c,[x,y,z],m,occ)=>G.net(Array.from({length:11},(_,i)=>{const b=PI*i/10;return Array.from({length:19},(_,k)=>{const a=-2*PI*k/18,n=[sin(b)*cos(a),cos(b),sin(b)*sin(a)];return {p:add(c,[n[0]*x,n[1]*y,n[2]*z]),n}})}),m,occ)
  // A screw with a domed head, its slot as it happened to stop.
  let quale=0;const vite=(p,A,B,r=.0042)=>{const N=cross(A,B),w=1.7*++quale,a=add(add([0,0,0],A,cos(w)),B,sin(w));G.sweep(giro(r,12),p,A,B,N,-.0008,r*.42,64,.9,{close:2,b:r*.36,loop:true});G.card(add(p,N,r*.42+.0001),a,cross(N,a),r*.7,.0005,63,.7,[0,0,0,0],N)}
  const fitto=(q,d)=>q.flatMap((v,i)=>{const w=q[i+1];if(!w)return [v];const n=max(1,Math.ceil(hypot(w.a-v.a,w.b-v.b)/d));return Array.from({length:n},(_,k)=>({a:mix(v.a,w.a,k/n),b:mix(v.b,w.b,k/n),na:mix(v.na,w.na,k/n),nb:mix(v.nb,w.nb,k/n)}))})
  // A lid of sheet: rings from its rim inwards, so that the wear can sit on the rim and round the button. f(way from the rim, x, y): the wear there.
  const cura=fire?.52:1,coperchio=(cx,cy,hx,hy,r,n0,n1,occ,f)=>{
    const l=smussa([[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]],r,true,5),giro_=fitto([...l,l[0]],.018),from=G.size,D_=[[0,n0,1,0],[0,n1-.0020,1,.15],[.0007,n1-.0006,.7,.7],[.0022,n1,.12,1],[.006,n1,0,1],[.012,n1,0,1],[.021,n1,0,1],[.034,n1,0,1],[hy,n1,0,1]].filter((v,i,a)=>i===a.length-1||v[0]<hy-.003)
    const rows=D_.map(([d,n,k,m])=>giro_.map(q=>{const e=min(d,r),a=max(-(hx-d),min(hx-d,q.a-q.na*e)),b=max(-(hy-d),min(hy-d,q.b-q.nb*e));return {p:at(cx+a,cy+b,n),n:aside(q,k,m),a,b}}));G.net(rows,35,occ)
    let i=from;rows.forEach((row,j)=>row.forEach(q=>logoro.set(i++,cura*f(D_[j][0],cx+q.a,cy+q.b))))
  }
  // ---- from the foot of the panes to the edge (on the pumper in black crackle, so that no red shines in the glass), down the face, under it, and the wall to the engine
  const T=at(0,(yd-D[1])/B[1],-.006),U=at(0,-.150,-.006),sheet=smussa([[-(z0-c.bow-.012),y0-.010],[-(z0+.03),y0-.016,.05],[-T[2],T[1],.032],[-U[2],U[1],.024],[-(U[2]-.055),U[1]-.018,.015],[-(U[2]-.17),U[1]-.008]],.02,false,6)
  const alto=G.size;G.sweep(sheet.slice(0,9),[0,0,0],[0,0,-1],Y,X,-W,W,fire?1:35,luce,{passi:14});const bordo=G.size
  const faccia=G.size;G.sweep(fitto(sheet.slice(8,22),.022),[0,0,0],[0,0,-1],Y,X,-W,W,35,luce,{passi:Math.round(2*W/.022)});const oltre=G.size
  G.sweep(sheet.slice(21),[0,0,0],[0,0,-1],Y,X,-W,W,35,luce,{passi:14})
  if(fire)G.block([0,sheet[8].b+.0002,-sheet[8].a-.002],[W,.0011,.0022],.0009,64,.9)
  G.block([0,(U[1]+floor)/2,U[2]-.18],[W,(U[1]-floor)/2,.010],.004,3,.22)
  G.block(at(0,-.137,-.003),[W-.03,.0032,.003],.002,64,.85,ax,.001) // a bright line along the lower edge
  // ---- two slots blow warm air at the panes
  for(const s of [-1,1]){
    const u=s*.47,q=pane(u*.815,0),k=2*c.bow*u/w0,a=unit([1,0,k]),b=cross(Y,a),p=[q[0],y0-.0128,q[2]+.043]
    G.block(p,[.125,.0092,.0030],.0088,fire?64:35,.95,[a,b,Y],.0015);G.block(add(p,Y,.0008),[.117,.0048,.0026],.0044,78,.3,[a,b,Y],.0004);for(let j=-3;j<=3;j++)G.block(add(add(p,a,j*.031),Y,.0010),[.0012,.0050,.0026],.0008,fire?64:35,.8,[a,b,Y],.0004)
    for(const e of [-1,1])vite(add(add(p,a,e*.137),Y,-.0006),a,b,.0036)
  }
  // ---- the dials: a frame of chrome, the card of the packet in it
  const on=(q,n)=>add(add(add(D,A,q.a),B,q.b),N,n),grow=(q,k)=>q.map(v=>({...v,a:v.a+v.na*k,b:v.b+v.nb*k}))
  const ring=(p,a,q,b,m,occ,n)=>G.net([[...p,p[0]].map(v=>({p:on(v,a),n:n(v)})),[...q,q[0]].map(v=>({p:on(v,b),n:n(v)}))],m,occ)
  const q0=smussa([[-.200,-.074],[.200,-.074],[.200,.074],[-.200,.074]],.030,true,7),aside=(v,k,n)=>add(add(add([0,0,0],A,v.na*k),B,v.nb*k),N,n)
  ring(q0,.0006,grow(q0,.003),.010,3,.6,v=>aside(v,-1,.1));ring(grow(q0,.003),.010,grow(q0,.008),.014,64,.9,v=>aside(v,-.6,1));ring(grow(q0,.008),.014,grow(q0,.014),.010,64,.95,v=>aside(v,.6,1));ring(grow(q0,.014),.010,grow(q0,.017),-.006,64,.8,v=>aside(v,1,.2))
  for(const s of [-1,1])for(const t of [-1,1]){vite(at(ex+s*.2115,t*.0855,-.0052),A,B,.0044);segni.push([ex+s*.2115,t*.0855,.012,.62])}
  // ---- knobs one pulls, each on a bright rosette, with its letter; a word under it
  const pomo=(x,y,r,m,lettera='',nome='',forte=.62)=>{
    const p=at(x,y,-.006);G.sweep(giro(r*1.25,18),p,A,B,N,0,.0035,64,.85,{close:2,b:.0014,loop:true});G.sweep(giro(r*.5,12),p,A,B,N,0,.012,64,.7,{loop:true});G.sweep(giro(r,20),p,A,B,N,.010,.010+r*1.05,m,.95,{close:3,b:r*.3,loop:true});segni.push([x,y-.004,r+.013,forte])
    if(lettera)scritta(G,lettera,add(p,N,.0102+r*1.05),A,B,r*.86,.00055,m===63?80:63)
  }
  ;(fire?[[-.22,'P'],[-.11,'H'],[.11,'C'],[.22,'T']]:[[-.2,'L'],[-.1,'W'],[.1,'C'],[.2,'T']]).forEach(([x,l],i)=>pomo(ex+x,-.112,.0115,fire?80:63,l,'',i===(fire?1:0)?.92:.6))
  // ---- the lock with its keys on a leather tag, between the dials and the middle; the keys have swung against the paint for years
  const chiave=(x,y)=>{
    const p=at(x,y,-.006),a=unit(add(add([0,0,0],A,.5),B,.86)),b=cross(a,N),q=add(p,N,.030);G.sweep(giro(.0165,24),p,A,B,N,0,.005,64,.9,{close:2,b:.002,loop:true});G.sweep(giro(.0085,16),p,A,B,N,.004,.0095,64,.9,{close:2,b:.0012,loop:true})
    G.block(add(p,N,.016),[.0042,.0105,.0010],.0008,58,.9,[a,N,b],.0004);G.sweep(giro(.0108,20),q,a,N,b,-.0011,.0011,58,.95,{close:3,b:.0005,loop:true})
    const r=add(add(q,Y,-.0125),Z,.003);G.tube(Array.from({length:18},(_,k)=>{const w=k/18*2*PI;return add(add(r,a,.0115*cos(w)),Y,.0115*sin(w))}),.0008,64,.9,6,true)
    const v=add(add(r,Y,-.0105),Z,-.004),t=unit([.16,1,-.12]),s=unit(cross(t,[.2,0,1])),n=cross(s,t);G.block(add(v,t,-.024),[.0115,.0225,.0019],.0095,14,.85,[s,t,n],.0011);const t2=unit([-.45,1,-.1]),s2=unit(cross(t2,Z));G.block(add(v,t2,-.017),[.0036,.0155,.0009],.0016,58,.9,[s2,t2,cross(s2,t2)],.0003)
    segni.push([x,y,.026,.78],[x+.004,y-.062,.030,.86],[x-.012,y-.040,.018,.7])
  }
  // ---- in the middle: the loudspeaker behind bright bars, or what a pumper has to know: pressure in the hose, vacuum in the suction
  const gauge=(x,y,r,turn,n,major,words,unita,z=-.006)=>{
    const p=at(x,y,z);G.sweep(giro(r+.007,36),p,A,B,N,0,.013,64,.85,{loop:true})
    const a=giro(r+.007,36),m=giro(r+.003,36),b=giro(r,36),w=(q,n)=>add(add(add(p,A,q.a),B,q.b),N,n),anello=(p,h,q,k,m,occ,n)=>G.net([[...p,p[0]].map(v=>({p:w(v,h),n:n(v)})),[...q,q[0]].map(v=>({p:w(v,k),n:n(v)}))],m,occ)
    anello(a,.013,m,.0165,64,.95,q=>aside(q,.75,1));anello(m,.0165,b,.013,64,.9,q=>aside(q,-.75,1));anello(b,.013,b,.004,3,.5,q=>aside(q,-1,.1))
    G.disc(add(p,N,.005),A,B,r,34,.9,36);const su=(u,l,h=.0056)=>add(add(add(p,A,u[0]*l),B,u[1]*l),N,h),dir=u=>add(add([0,0,0],A,u[0]),B,u[1])
    for(let k=0;k<=n;k++){const t=-2.2+k*4.4/n,u=[sin(t),cos(t)],g=k%major===0;G.card(su(u,r*(g?.85:.885)),dir([u[1],-u[0]]),dir(u),g?.0011:.0006,r*(g?.085:.05),63,.95,[0,0,0,0],N);if(g)scritta(G,words[k/major],su(u,r*.63),A,B,r*.135,.00046,63)}
    scritta(G,unita,su([0,1],-r*.42),A,B,r*.088,.00036,63)
    const u=[sin(turn),cos(turn)];G.block(su(u,r*.30,.0085),[.0013,r*.50,.0006],.0004,77,.95,[dir([u[1],-u[0]]),dir(u),N],.0002);G.sweep(giro(.0058,16),add(p,N,.005),A,B,N,0,.006,63,.9,{close:2,b:.002,loop:true})
  }
  const xm=fire?.045:.065
  if(fire){
    // a plate of brushed metal, screwed onto the red sheet: two gauges, the lamp that says the pump is in gear, three switches and two knobs
    const hx=.152,hy=.0885,yp=-.0035,su=(x,y,n=0)=>at(xm+x,yp+y,n-.0008);G.block(at(xm,yp,-.0045),[hx,hy,.0035],.009,6,.92,ax,.0010)
    for(const [s,t] of [[-1,-1],[1,-1],[-1,1],[0,1],[1,1]])vite(su(s*(hx-.0095),t*(hy-.0095),-.0002),A,B,.0042)
    gauge(xm-.070,.026,.0465,-2.2,20,5,['0','100','200','300','400'],'PSI',-.001);gauge(xm+.070,.026,.0465,-2.2,15,5,['0','10','20','30'],'IN. HG',-.001)
    scritta(G,'PUMP PRESSURE',su(-.070,-.0385),A,B,.0046,.00042,63);scritta(G,'SUCTION',su(.070,-.0385),A,B,.0046,.00042,63);scritta(G,'IN GEAR',su(0,.0585),A,B,.0034,.00034,63)
    {const p=su(0,.0400);G.sweep(giro(.0098,20),p,A,B,N,0,.0045,64,.9,{close:2,b:.0018,loop:true});G.sweep(giro(.0070,18),p,A,B,N,.0035,.0085,77,.95,{close:2,b:.0032,loop:true})}
    ;[['LIGHTS',-.052],['SIREN',0],['BEACON',.052]].forEach(([t,x],k)=>{
      const p=su(x,-.0555),g=k===1?-.55:.55,d=unit(add(add([0,0,0],N,1),B,g));G.sweep(giro(.0082,6),p,A,B,N,0,.0030,64,.9,{close:2,b:.0008,loop:true});G.sweep(giro(.0055,14),p,A,B,N,.002,.0055,64,.9,{close:2,b:.001,loop:true});G.tube([add(p,N,.004),add(add(p,N,.004),d,.009),add(add(p,N,.004),d,.0175)],t=>.0017+.0013*t,64,.95,10);G.sweep(giro(.0030,10),add(add(p,N,.004),d,.0172),A,unit(cross(d,A)),d,0,.0022,64,.95,{close:2,b:.0012,loop:true})
      scritta(G,t,su(x,-.0735),A,B,.0036,.00036,63)
    })
    pomo(xm-.112,-.060,.0135,77,'','',.3);pomo(xm+.112,-.060,.0135,80,'','',.3);scritta(G,'PRIMER',su(-.112,-.0775),A,B,.0036,.00036,63);scritta(G,'THROTTLE',su(.112,-.0775),A,B,.0036,.00036,63)
    chiave(xm-.200,.030)
  }else{
    G.block(at(xm,.010,-.004),[.118,.064,.006],.014,64,.85,ax,.003);G.block(at(xm,.010,.0016),[.108,.054,.0010],.008,78,.4,ax,.0004)
    for(let k=-6;k<=6;k++)G.block(at(xm+k*.0163,.010,.0045),[.0030,.053,.0032],.0014,64,.9,ax,.001)
    G.block(at(xm,.010,.0085),[.034,.0125,.003],.006,63,.95,ax,.0015);scritta(G,'HALF-TON',at(xm,.010,.0117),A,B,.0075,.0006,80);for(const s of [-1,1])for(const t of [-1,1])vite(at(xm+s*.1128,.010+t*.0588,.0021),A,B,.0034)
    pomo(xm-.082,-.092,.012,63,'V');pomo(xm+.082,-.092,.012,63,'H')
    coperchio(xm,-.090,.047,.0185,.005,-.006,0,.92,(d,x)=>(d<.001?.68:d<.004?.42:.14)+.22*campana(x-xm,.024));G.block(at(xm,-.1035,.0015),[.020,.0021,.0045],.0018,64,.95,ax,.001);segni.push([xm,-.115,.030,.50]) // (the ashtray, shut)
    chiave(xm-.170,.004)
  }
  // ---- the box for gloves and maps, with its button and the name of the car
  {const a=xm+.175,b=W-.075,gx=(a+b)/2,gw=(b-a)/2;G.block(at(gx,.002,-.0062),[gw+.0025,.0685,.003],.014,16,.3,ax,.001);coperchio(gx,.002,gw,.066,.012,-.008,.0025,.9,(d,x,y)=>max((d<.001?.66:d<.004?.44:d<.009?.26:.10)+.16*campana(x-(gx-gw),.03)+.14*campana(x-gx,.09)*campana(y-.068,.02),.80*campana(hypot(x-gx,y-.044),.021)));pomo(gx,.046,.008,64,'','',.5)
    if(fire){G.block(at(gx,-.012,.0030),[.074,.0235,.0010],.004,58,.9,ax,.0004);['PUMPER','500 GALLONS PER MINUTE','DO NOT EXCEED 50 MILES PER HOUR'].forEach((t,k)=>scritta(G,t,at(gx,[-.0005,-.0135,-.0245][k],.0042),A,B,[.0078,.0042,.0036][k],[.0007,.0004,.00034][k],63));for(const s of [-1,1])vite(at(gx+s*.069,-.012,.0040),A,B,.0026)}
    else{scritta(G,'HALF-TON',at(gx,-.014,.0026),A,B,.0125,.0011,64,.0014);G.block(at(gx,-.030,.0032),[gw*.55,.0018,.0012],.0008,64,.9,ax,.0004)}}
  // ---- the heater hangs under it
  {const h=[xm+.16,U[1]-.115,U[2]-.075];G.block(h,[.125,.078,.070],.026,1,.4);for(let k=-5;k<=5;k++)G.block([h[0]+k*.019,h[1],h[2]+.071],[.0035,.055,.003],.0015,64,.5)}
  // ---- the column in its clamp, the switch for the indicators that somebody added later, the lever in the floor
  const H=[ex,ey-c.hub[1],ez-c.hub[0]],HN=[0,sin(c.lean),cos(c.lean)],HB=[0,cos(c.lean),-sin(c.lean)],down=k=>add(H,HN,-k)
  G.tube([down(.050),down(.16),down(.40),down(.70)],.0205,35,.6,16);G.block(down(.155),[.030,.034,.014],.012,35,.7,[X,HB,HN],.004)
  G.sweep(giro(.027,20),down(.115),X,HB,HN,0,.040,64,.8,{close:3,b:.004,loop:true})
  {const p=add(down(.095),X,-.026);G.tube([p,add(add(p,X,-.05),HB,.008),add(add(p,X,-.105),HB,.020)],.0030,64,.85,8);G.block(add(add(p,X,-.111),HB,.0215),[.0095,.0075,.0075],.007,63,.9,[X,HB,HN],.003)}
  {const z=c.dash[1]+.07,p=[.03,ey-.60,z+.13];G.tube([[.02,floor,z],[.024,mix(floor,p[1],.5),z+.05],p],.0065,64,.6,10);palla(p,[.0195,.0215,.0195],fire?63:80,.8);G.block([.02,floor+.03,z],[.07,.045,.07],.04,17,.35)}
  // ---- posts of bent sheet beside the two panes, no wider than they were, the strip between the panes, the beam above, all held by screws one can see
  const verso=(p,dir)=>{const e=add(c.eye,p,-1);return unit(add(e,dir,-(e[0]*dir[0]+e[1]*dir[1]+e[2]*dir[2])))}
  for(const s of [-1,1]){
    const a=pane(s*.815,0),b=pane(s*.815,.974),p=add(a,[s*.0145,-.05,.022]),q=add(b,[s*.0145,.05,.022]);bar(p,q,.0185,.022,15,.8,.97);bar(add(a,[-s*.003,0,.004]),add(b,[-s*.003,0,.004]),.0055,.005,17,.7)
    {const d=unit(add(q,p,-1)),e=verso(add(p,q).map(v=>v/2),d),side=cross(d,e);for(const t of [.24,.52,.80])vite(add(p.map((v,j)=>mix(v,q[j],t)),e,.0196),side,cross(e,side),.0036)}
    bar(add(a,[0,.002,.004]),add(pane(0,0),[0,.002,.004]),.005,.006,17,.7);bar(add(b,[0,-.004,.004]),add(pane(0,.974),[0,-.004,.004]),.005,.006,17,.6)
  }
  bar(add(pane(0,0),[0,-.02,.012]),add(pane(0,.974),[0,.02,.012]),.0108,.0105,15,.9,.9);bar(add(pane(0,0),[0,-.01,.003]),add(pane(0,.974),[0,.01,.003]),.0165,.0030,17,.8)
  {const p=pane(0,0),q=pane(0,.974),d=unit(add(q,p,-1)),e=[0,-d[2],d[1]],k=e[2]<0?-1:1,n=e.map(v=>v*k);for(const t of [.13,.86])vite(add(add(p.map((v,j)=>mix(v,q[j],t)),[0,0,.012]),n,.0103),X,cross(n,X),.0036)}
  G.sweep(smussa([[-(z1-c.bow-.015),y1+.012],[-(z1-.012),y1-.010,.014],[-(z1+.085),y1-.002,.03],[-(z1+.115),y1+.09,.03]],.02).map(flip),[0,0,0],[0,0,-1],Y,X,-W,W,15,.65,{passi:12})
  {const n=unit([0,-1,.082]);for(let k=-3;k<=3;k++)vite([k*(w1-.05)/3+(k?0:.03),y1-.0052,z1+.045],X,cross(n,X),.0038)}
  // ---- doors: sheet, a pressed field, crank and handle, a small wing that turns in front of the glass
  for(const s of [-1,1]){
    const [za,zb,yt]=s<0?c.glass.l:c.glass.r,x=s*W,front=U[2]-.20,F=[[0,0,-s],Y,[s,0,0]],zc=(za+zb)/2
    G.block([x+s*.040,(floor+sill)/2-.03,(front+back)/2],[(back-front)/2,(sill-floor)/2+.01,.045],.02,4,p=>.25+.5*max(0,min(1,(p[1]-floor)/(sill-floor))),F,.008)
    {const rows=[0,.2,.4,.6,.8,1].map(k=>{const y=mix(floor+.03,sill-.045,k);return [0,.2,.4,.6,.8,1].map(q=>({p:[x-s*.0062,y,mix(front+.02,back-.02,q)],n:[-s,0,0]}))});G.net(s<0?rows:rows.map(r=>r.reverse()),4,p=>.25+.5*max(0,min(1,(p[1]-floor)/(sill-floor))))}
    // (the edge under the glass: a sleeve has lain there on every fine day)
    {const f=G.size,k=s<0?1:.55;G.sweep(smussa([[-.052,-.024],[.052,-.024],[.052,.024],[-.052,.024]],.017,true,5),[x+s*.028,sill-.012,0],[s,0,0],Y,[0,0,s],s>0?front:-back,s>0?back:-front,35,.95,{close:3,b:.006,loop:true,passi:Math.ceil((back-front)/.035)});usura(f,p=>cura*k*max(.86*campana(p[2]-(ez-.10),.14)*max(0,min(1,(p[1]-sill+.022)/.022)),.34))}
    G.block([x-s*.004,sill-.33,zc],[(zb-za)/2-.04,.13,.007],.03,4,.55,F,.004);G.block([x-s*.011,sill-.33,zc],[(zb-za)/2-.075,.095,.004],.02,1,.5,F,.002)
    const p=[x-s*.008,sill-.135,zc+.07];G.sweep(giro(.020,18),p,F[0],Y,[-s,0,0],0,.010,64,.8,{close:2,b:.004,loop:true});G.block(add(p,[-s*.014,-.026,.030]),[.041,.0065,.0045],.004,64,.8,[unit([0,-.65,.76]),unit([0,.76,.65]),[s,0,0]],.002);G.sweep(giro(.0095,14),add(p,[-s*.014,-.050,.058]),F[0],Y,[-s,0,0],0,.026,fire?63:80,.9,{close:2,b:.004,loop:true})
    G.block([x-s*.012,sill-.095,za+.17],[.047,.0065,.0065],.005,64,.8,F,.002)
    // the frame of the door is painted sheet with rubber in it, the post of the wing a thin bright one
    const zw=mix(za,zb,.33),post=(z,w,d,m,dx=0)=>bar([x+s*(.010+dx),sill-.01,z],[x+s*(dx-.010),yt+.02,z],w,d,m,.8,.95);post(za-.010,.0085,.0095,15);post(za+.0005,.0022,.0065,17,.002);post(zw,.0048,.0062,64);post(zw+.0062,.0020,.0052,17,.001)
    G.block([x+s*.004,mix(sill,yt,.5),zb+.045],[.045,(yt-sill)/2+.06,.036],.018,35,.75,F,.010);G.block([x+s*.004,yt+.040,(z1+back)/2],[(back-z1)/2,.040,.040],.018,35,.6,F,.008)
  }
  // ---- roof of pressed board, the blind with its bound edge, the little mirror, the wall behind with its window, the bench, the mat
  const top=max(c.glass.l[2]+.085,y1+.075),wide=[-W,-.6*W,0,.6*W,W],arch=x=>top-.05*(x/W)**2
  G.net([z1+.05,mix(z1,back,.5),back].map((z,i)=>wide.map(x=>({p:[x,arch(x)+(i===1?.018:0),z],n:[-.1*x,-1,0]}))),2,.55)
  {const p=[ex,y1+.014,z1+.128],q=unit([0,.42,1]),n=unit([0,-1,.42]),v=smussa([[-.176,-.066],[.176,-.066],[.176,.066],[-.176,.066]],.026,true,5);G.block(p,[.176,.066,.0075],.026,2,.75,[X,q,n],.003);G.tube(v.map(e=>add(add(p,X,e.a),q,e.b)),.0088,1,.8,8,true)
    G.tube([[ex-.205,y1+.036,z1+.064],[ex+.205,y1+.036,z1+.064]],.0042,64,.8,8);for(const s of [-1,1])G.block([ex+s*.207,y1+.030,z1+.060],[.008,.015,.010],.005,64,.8,undefined,.002)}
  {const p=[.0,y1-.030,z1-.012],d=unit(add(c.eye,p,-1)),MN=unit(add(d,[0,.02,1])),MA=unit(cross(Y,MN)),MB=cross(MN,MA);G.block(add(p,MN,-.007),[.088,.0235,.006],.014,64,.8,[MA,MB,MN],.003);G.card(p,MA,MB,.0825,.0185,24,1,[0,0,1,1],MN);G.tube([add(p,MN,-.013),[0,y1+.014,z1+.01]],.0045,64,.8,8)}
  const yf=ey-.13,yg=min(top-.075,yf+.27),wf=W*.58
  G.block([0,(floor+yf)/2,back+.02],[W,(yf-floor)/2,.02],.015,4,.4);G.block([0,(yg+top)/2,back+.02],[W,(top-yg)/2,.02],.01,35,.4);for(const s of [-1,1])G.block([s*(W+wf)/2,(yf+yg)/2,back+.02],[(W-wf)/2,(yg-yf)/2+.01,.02],.01,35,.4)
  G.block([0,ey-.80,ez+.02],[W-.07,.080,.27],.055,59,.5,undefined,.02);G.block([0,ey-.47,ez+.285],[W-.07,.27,.060],.05,59,.5,[X,unit([0,1,.2]),unit([0,-.2,1])],.02)
  G.net([U[2]-.2,back].map(z=>[-W-.03,W+.03].map(x=>({p:[x,floor,z],n:Y}))),17,.2)
  if(fire){ // the box with the switches for lamps, siren and searchlight hangs from the roof
    const b=[ex+.36,y1+.014,z1+.10];G.block(b,[.070,.022,.045],.008,1,.6);for(let k=-1;k<=1;k++){const p=add(b,[k*.042,-.006,.045]);G.sweep(giro(.0075,12),p,X,Y,Z,0,.004,64,.9,{close:2,b:.001,loop:true});G.tube([p,add(p,[0,-.011,.018])],.0024,64,.9,8);G.sweep(giro(.0052,12),add(p,[0,.016,0]),X,Y,Z,0,.004,k?28:77,.95,{close:2,b:.002,loop:true})}
  }
  for(const [x,y,z,r] of c.mirrors){ // (the glass lies flat in its rim; its normal is that of a mirror somebody has set for this driver: a little outward and down)
    const n=unit(add(unit(add(c.eye,[x,y,z],-1)),unit([x<0?-.17:.17,-.05,1]))),from=G.size;G.disc([x,y,z+.003],X,Y,r-.004,25,1,28);for(let i=from;i<G.size;i++)for(let j=0;j<3;j++)G.n[3*i+j]=n[j]
  }
  // the wear of the face: round everything that is touched, along its lower edge, and on the roll where one holds on
  for(let i=faccia;i<oltre;i++){
    const p=[G.p[3*i],G.p[3*i+1],G.p[3*i+2]],d=add(p,D,-1),y=d[1]*B[1]+d[2]*B[2];let w=.40*campana(y+.150,.016)+.20*campana(p[0]-ex,.26)*campana(y+.150,.022)
    for(const [sx,sy,r,k] of segni)w=max(w,k*campana(hypot(p[0]-sx,y-sy),r))
    logoro.set(i,cura*max(w,campana(y-.092,.020)*max(.50*campana(p[0]-(ex+.30),.12),.52*campana(p[0]-.46,.10),.24)))
  }
  // (and the paint bleaches towards the glass, where the sun has stood every noon)
  for(let i=0;i<G.size;i++){const m=G.f[3*i];if(m===35||m===4||m===15){G.t[2*i]=logoro.get(i)??0;G.t[2*i+1]=i>=alto&&i<bordo?max(0,min(1,(-G.p[3*i+2]+T[2]+.012)/(T[2]-z0))):0}}
  G.shift(o);copie(G,donor,L)
  // ---- the wheel: ivory, no thicker than a finger, three spokes, the horn in the middle
  const V=new Pezza(),n=84,dish=-.040
  V.tube(Array.from({length:n},(_,k)=>{const w=k/n*2*PI;return [R*cos(w),R*sin(w),0]}),.0112,80,(p,q)=>.66+.34*max(0,unit(q)[2]),14,true)
  for(const w of [0,PI,-PI/2]){
    const d=[cos(w),sin(w),0],s=[-sin(w),cos(w),0]
    for(const k of fire?[0]:[-1,0,1]){const a=add(add([0,0,dish],d,.032),s,k*.0085),b=add(add([0,0,-.001],d,R-.004),s,k*.0125),m=add(add(a,b),[0,0,-.006]).map(v=>v/2);V.tube([a,m,b],fire?t=>.0098-.0022*sin(t*PI):.0026,fire?80:64,.8,fire?12:8)}
  }
  V.sweep(giro(.042,30),[0,0,dish],X,Y,Z,-.028,.014,80,.85,{close:2,b:.010,loop:true});V.sweep(giro(.0275,28),[0,0,dish+.014],X,Y,Z,0,.009,64,.95,{close:2,b:.0045,loop:true});V.sweep(giro(.017,24),[0,0,dish+.023],X,Y,Z,0,.0012,fire?77:63,.95,{close:2,b:.0006,loop:true})
  const K=new Pezza(),gn=unit([0,z1-z0,-(y1-y0)]).map(v=>-v)
  K.copy(donor.glass,(p,m)=>m===26,(p,[u,v])=>lastra(L,(u-.5)*1.63,v*.974),()=>gn);const from=K.size
  for(const s of [-1,1]){const [za,zb,yt]=s<0?c.glass.l:c.glass.r;K.card([s*(W+.012),mix(sill,yt,.5),mix(za,zb,.5)],[0,0,1],Y,(zb-za)/2,(yt-sill)/2,27,1,[0,0,1,1],[-s,0,0])}
  K.shift(o,from)
  return {x:H[0]-o[0],y:H[1]-o[1],z:H[2]-o[2],phi:-c.lean,cabin:G.geometry(),wheel:V.geometry(),glass:K.geometry(),gloves:null}
}
// Words on a sheet: the centre lines of the letters the instruments have (instrument-type.js) as strips. P: the middle of the word, A along it, B up; h: a capital;
// s: half the width of a stroke; alto: how far the metal stands out in the middle of the stroke (0: painted, or cut and filled).
const tratti=new Map()
function lettera(c){
  let r=tratti.get(c);if(r)return r
  const [wide,path]=instrumentGlyphs().standard[c]??[44,''],q=path.match(/[A-Z]|-?[\d.]+/g)??[],lines=[];let l=null,k='',i=0;const n=()=>+q[i++]
  while(i<q.length){
    if(/[A-Z]/.test(q[i])){k=q[i++];if(k==='Z'){l.push(l[0]);continue}}
    if(k==='M')lines.push(l=[[n(),n()]]);else if(k==='L')l.push([n(),n()])
    else{const a=l[l.length-1],b=[n(),n()],c=[n(),n()],d=[n(),n()];for(let j=1;j<=4;j++){const t=j/4,u=1-t;l.push([0,1].map(e=>u*u*u*a[e]+3*u*u*t*b[e]+3*u*t*t*c[e]+t*t*t*d[e]))}}
  }
  tratti.set(c,r=[wide,lines]);return r
}
export function scritta(G,text,P,A,B,h,s,m,alto=0,occ=.95){
  const N=cross(A,B),u=h/100,all=[...text].map(lettera),gap=27;let x=-(all.reduce((t,g)=>t+g[0]+gap,-gap))/2
  for(const [wide,lines] of all){
    for(const l of lines){
      const p=l.map(([a,b])=>add(add(P,A,(x+a)*u),B,(50-b)*u)),e=p.slice(1).map((q,i)=>unit(add(q,p[i],-1))),d=p.map((_,i)=>{const a=e[max(0,i-1)],b=e[min(e.length-1,i)],m=unit(add(a,b));return cross(N,m).map(v=>v/max(.55,m[0]*a[0]+m[1]*a[1]+m[2]*a[2]))})
      const row=(k,z,t)=>p.map((q,i)=>({p:add(add(q,d[i],k*s),N,z),n:add(add([0,0,0],N,1),d[i],t)}));G.net(alto?[row(-1,0,-1.3),row(0,alto,0),row(1,0,1.3)]:[row(-1,0,0),row(1,0,0)],m,occ)
    }
    x+=wide+gap
  }
}
// From the packet: the dials with their needles, and the wiper blades laid onto this screen.
function copie(G,donor,L){
  G.copy(donor.cabin,(p,m,r)=>m===20||r>=3&&r<=6);const first=G.size;G.copy(donor.cabin,(p,m)=>m>=40&&m<=43)
  const F=G.f;for(let i=first;i<G.size;i++){
    const m=F[3*i],driver=m===40||m===42,a=driver?.037:.012,ax=driver?[-.652,.012]:[-.042,.002],u=G.t[2*i],v=G.t[2*i+1],q=[ax[0]+cos(a)*u-sin(a)*v,ax[1]+sin(a)*u+cos(a)*v],was=base(...q),now=lastra(L,...q)
    for(let j=0;j<3;j++)G.p[3*i+j]+=now[j]-was[j]
  }
}
// A round outline.
export function giro(r,n=20){return Array.from({length:n},(_,k)=>{const w=k/n*2*PI;return {a:r*cos(w),b:r*sin(w),na:cos(w),nb:sin(w)}})}

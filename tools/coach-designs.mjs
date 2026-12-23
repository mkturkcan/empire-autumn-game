// Vehicle designs for tools/garage.mjs, built with tools/coach.mjs.
// Dimensions follow typical North American vehicles of each class.
// All badges are plain geometric emblems of fictional marques.
import {Mesh,grid,curve,poly,loft,rbox,tube,panel,mirrorFrom,flankX,deform,wheel,occlusion,section,smoothstep,mix,endShrink,skin,sideX,plan,prober,sweep,outline,rrect,featureAt,VIA} from './coach.mjs'
const {abs,sqrt,max,min,PI,cos,sin,hypot,pow,atan2}=Math

function planWidth(knots,nose,tail,[rxN,rzN],[rxT,rzT]){
  const base=curve(knots)
  return z=>{
    let w=base(z)
    if(z<nose+rzN){const d=min(1,(nose+rzN-z)/rzN);w-=rxN*(1-sqrt(max(0,1-d*d)))}
    if(z>tail-rzT){const d=min(1,(z-(tail-rzT))/rzT);w-=rxT*(1-sqrt(max(0,1-d*d)))}
    return w
  }
}
// Station where the plan outline reaches half width x, from the nose (end
// -1) or the tail (end 1), and the plan angle of the face there.
function faceAt(S,x,end){
  x=abs(x)
  const z0=end<0?S.nose:S.tail
  let z=z0
  for(let k=0;k<200&&S.W(z)<x;k++)z-=end*.005
  return z
}
function faceAngle(S,x,end){return Math.atan((faceAt(S,x+.08,end)-faceAt(S,x-.08,end))/.16)}
const inside=(z,list)=>list.some(([a,b])=>z>a&&z<b)

// A fascia band swept along the real end outline (plan width less the end
// rounding), wrapping round the corners onto the flanks for `wrap` metres:
// valances, splitters, diffusers and bumper steps that follow the face.
// prof: [[y, out]] from bottom to top; out is the offset beyond the skin.
function fascia(mesh,S,end,prof,m,{wrap=.3,inset=0}={}){
  const e=end<0?S.nose:S.tail,dir=end<0?-1:1
  const half=z=>S.W(z)-endShrink(S,z)
  const pts=[]
  for(let k=0;k<=14;k++){const z=e-dir*wrap*(1-k/14)**1.5;pts.push([half(z)-inset,z])}
  const x0=half(e)-inset
  for(let k=1;k<=16;k++)pts.push([x0*(1-k/16),e])
  const rows=[]
  for(let i=0;i<pts.length;i++){
    const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)]
    let nx=(b[1]-a[1])*dir,nz=-(b[0]-a[0])*dir
    const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l
    if(i===pts.length-1){nx=0;nz=dir}
    rows.push(prof.map(([y,o])=>[pts[i][0]+nx*o,y,pts[i][1]+nz*o]))
  }
  const from=mesh.count,nu=rows.length,nv=prof.length
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const A=rows[max(0,i-1)][j],B=rows[min(nu-1,i+1)][j],C=rows[i][max(0,j-1)],D=rows[i][min(nv-1,j+1)]
    const tu=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],tv=[D[0]-C[0],D[1]-C[1],D[2]-C[2]]
    let n=[tu[1]*tv[2]-tu[2]*tv[1],tu[2]*tv[0]-tu[0]*tv[2],tu[0]*tv[1]-tu[1]*tv[0]]
    if(n[0]*rows[i][j][0]+n[2]*(rows[i][j][2]-(e-dir*.5))*1<0)n=n.map(v=>-v)
    mesh.vert(rows[i][j],n,m)
  }
  for(let i=0;i<nu-1;i++)for(let j=0;j<nv-1;j++){
    const a=from+i*nv+j
    if(dir>0)mesh.idx.push(a,a+nv+1,a+nv,a,a+1,a+nv+1)
    else mesh.idx.push(a,a+nv,a+nv+1,a,a+nv+1,a+1)
  }
  mirrorFrom(mesh,from)
}
// Materials of the lofted car body.
function carMaterials(S){
  return (tag,zm,c)=>{
    const gh=zm>S.cowl&&zm<S.deck
    switch(tag){
      case 'under':case 'tub':case 'liner':return 3
      case 'lip':return 0
      case 'skin':case 'lower':{
        if(c.gapPair&&c.y<S.belt(zm)-.03&&c.y>S.bot(zm)+.08&&inside(zm,S.doorSpan??[[-9,9]]))return 3
        if(S.rocker&&c.y<S.bot(zm)+S.rocker)return 2
        return 0
      }
      case 'shoulder':case 'ledge':return 0
      case 'gap':return gh?S.trim:3
      case 'trim':return gh?S.trim:0
      case 'glass':
        if(!gh)return 0
        if(S.glassTop&&c.y>S.glassTop&&zm>S.wsTop)return 0
        if(inside(zm,S.windows))return 1
        return inside(zm,S.black??[])?2:S.pillar??0
      case 'frame':return gh?2:0
      case 'edge':return 0
      case 'roof':
        if(c.gapPair)return 3
        if(c.line)return 3
        // With S.pillarRows the glass edge follows a roof row, so it runs as a
        // clean line instead of stepping across rows.
        // S.backEnd: the backlight stops short of the deck (motor.js shades
        // window glass as a tinted pane only ahead of z 1.69).
        if((zm>S.cowl&&zm<S.wsTop)||(S.backlight!==false&&zm>S.roofEnd&&zm<(S.backEnd??S.deck)))
          return (S.pillarRows!=null?c.rk>=(zm>S.roofEnd?S.backRows??S.pillarRows:S.pillarRows):abs(c.x)<S.glassHalf(zm))?1:0
        return S.roofMat??0
    }
    return 0
  }
}
// Registration plate assembly: dark backing, white enamel, blue end bands.
// The shader repaints a New York plate over it (src/motor.js).
function plate(mesh,y,z,dir){
  const d=dir
  rbox(mesh,[0,y,z],[.17,.088,.012],3,{e:.2,seg:[8,6]})
  panel(mesh,[-.21,y-.054,z+d*.013],[.21,y-.054,z+d*.013],[.21,y+.054,z+d*.013],[-.21,y+.054,z+d*.013],11)
  for(const s of [-1,1])panel(mesh,[s*.21,y-.054,z+d*.0135],[s*.258,y-.054,z+d*.0135],[s*.258,y+.054,z+d*.0135],[s*.21,y+.054,z+d*.0135],12)
}
function badge(mesh,c,size,dir){
  rbox(mesh,[c[0],c[1],c[2]],[size,size,.006],5,{e:.5,seg:[8,6],rot:[0,0,PI/4]})
  rbox(mesh,[c[0],c[1],c[2]+dir*.004],[size*.55,size*.55,.004],2,{e:.5,seg:[8,6],rot:[0,0,PI/4]})
}
// Side mirror (stalk, painted housing, glass facing aft) per side.
function mirrors(mesh,{x,y,z,body=0}){
  const parts=[]
  for(const s of [-1,1]){
    const from=mesh.count
    tube(mesh,[s*(x-.06),y-.02,z],[s*(x+.02),y,z+.01],.018,2,{seg:8})
    const housing=mesh.count
    rbox(mesh,[s*(x+.1),y+.03,z+.03],[.1,.065,.05],(p,n)=>n[2]>.6?1:body,{e:.35,seg:[14,10]})
    parts.push({from,housing,to:mesh.count})
  }
  return parts
}
function handles(mesh,S,list,y,m=5){
  for(const z of list)for(const s of [-1,1]){
    const x=flankX(S,z,y)
    rbox(mesh,[s*(x+.004),y,z],[.012,.014,.07],m,{e:.4,seg:[10,6]})
  }
}
// ------------------------------------------------------------------ assembly
function endMap(S){
  const zoneN=.5,zoneT=.45
  return (x,y,z,o=[0,0,0])=>{
    let dz=0
    const n=smoothstep(S.nose+zoneN,S.nose,z),t=smoothstep(S.tail-zoneT,S.tail,z)
    dz+=n*S.noseRake*(y-.45)-t*(S.tailRake??0)*(y-.55)
    // Shark nose: the upper face leans forward over the grille.
    if(S.lean)dz-=n*S.lean.d*smoothstep(S.lean.y0,S.lean.y1,y)
    // Plan bow: the centre of each end face stands proud of its corners.
    const w=min(1,abs(x)/(S.W(z)||1))
    dz-=n*(S.noseBow??0)*(1-w*w)-t*(S.tailBow??0)*(1-w*w)
    // Round the end faces in profile: the face recedes above and below
    // the bumper line, so the ends read as rounded covers, not slabs.
    for(const [e,dir] of [[S.noseShape,-1],[S.tailShape,1]]){
      if(!e)continue
      const end=dir<0?S.nose:S.tail,u=(z-end)*dir/e.zone+1
      if(u<=0)continue
      const q=(y-e.ym)/(y>e.ym?e.up:e.down)
      dz-=dir*e.c*min(1,q*q)*min(1,u)**2
    }
    // Tail sculpt: the lamp band sits in a recess under an overhanging
    // ducktail lip, and the bumper below steps out again.
    if(S.tailSculpt&&t>0){
      const T=S.tailSculpt,tt=smoothstep(S.tail-.12,S.tail,z),ax=1-smoothstep(T.x0,T.x1,abs(x))
      const lx=1-smoothstep(T.lx0,T.lx1,abs(x))
      dz-=tt*T.recess*ax*smoothstep(T.y0-.04,T.y0+.02,y)*(1-smoothstep(T.y1-.03,T.y1+.02,y))
      dz+=tt*T.lip*lx*smoothstep(T.y1+.005,T.y1+.05,y)
      dz+=tt*T.step*(1-smoothstep(T.yb-.04,T.yb+.02,y))*smoothstep(.2,.28,y)
    }
    o[0]=x;o[1]=y;o[2]=z+dz;return o
  }
}
function deformEnds(mesh,S,from=0){deform(mesh,endMap(S),from)}
// Plates go on after the ends are shaped, upright on the finished face.
function plates(mesh,S,front,rear){
  const f=endMap(S)
  if(front!=null)plate(mesh,front,f(0,front,S.nose)[2]-.008,-1)
  if(rear!=null)plate(mesh,rear,f(0,rear,S.tail)[2]+.008,1)
}
function finish(mesh,wheelMesh,{axles,track,R}){
  // Occlusion including the four wheels.
  const wheels=new Mesh()
  for(const z of axles)for(const s of [-1,1]){
    const base=wheels.count
    for(let k=0;k<wheelMesh.count;k++)wheels.vert([s*(track+wheelMesh.pos[k*3]),wheelMesh.pos[k*3+1]+R,wheelMesh.pos[k*3+2]+z],[0,1,0],0)
    for(const i of wheelMesh.idx)wheels.idx.push(i+base)
    wheels.mat.fill(0,base)
  }
  occlusion(mesh,{extra:[wheels]})
  occlusion(wheelMesh,{ground:false,reach:.4,cell:.02,rays:24})
}
function shapesOf(mesh,S,mir,{roof,lip,hatch}){
  const hs=mir[1],b=mesh.bounds(hs.housing,hs.to)
  return {
    cabin:{roof,lip,glass:S.cowl,cowl:S.top(S.cowl),start:S.wsTop,end:Math.min(S.roofEnd,S.tail),hatch,shoulder:3.4},
    housing:[+(b.lo[0]-.004).toFixed(3),+(b.lo[1]-.004).toFixed(3),+(b.hi[1]+.004).toFixed(3),+(b.lo[2]-.004).toFixed(3),+(b.hi[2]+.004).toFixed(3)],
    glass:[+(S.belt(0)+.02).toFixed(3),+(S.wsTop+.05).toFixed(3),+(S.roofEnd-.05).toFixed(3),1.1,.4]
  }
}
// ------------------------------------------------------------------ school bus
// Conventional (hooded) school bus: 10.4 x 2.44 x 3.1 m, 5.9 m wheelbase.
function busSpec(){
  const nose=-5.25,tail=5.15,R=.52,cowl=-3.42
  const S={kind:'car',nose,tail,axles:[-4.02,1.9],R,arch:[R+.07,R+.08],archY:[R,R],tub:.95,trim:2,step:.06}
  const hood=.98,body=1.22
  S.W=z=>{
    if(z<cowl-.06){const d=Math.max(0,(nose+.25-z)/.25);return hood-.08*(1-sqrt(max(0,1-d*d)))}
    if(z<cowl+.06)return mix(hood,body,smoothstep(cowl-.06,cowl+.06,z))
    const d=Math.max(0,(z-(tail-.12))/.12);return body-.04*(1-sqrt(max(0,1-d*d)))
  }
  S.bot=z=>z<cowl?.6:z<tail-.6?.5:mix(.5,.66,(z-tail+.6)/.6)
  S.glassTop=2.42
  S.belt=poly([[nose,1.32],[cowl-.1,1.5],[cowl+.1,1.74],[tail,1.74]],.05)
  S.top=poly([[nose,1.4],[cowl-.15,1.6],[cowl,1.62],[cowl+.28,2.98],[cowl+.6,3.06],[tail-.3,3.06],[tail,2.98]],.06)
  S.edge=z=>S.top(z)-.07
  S.ins=z=>z<cowl?.02:.035;S.tumble=.03
  S.cowl=cowl;S.wsTop=cowl+.3;S.roofEnd=9;S.deck=tail+1
  const w=[]
  for(let z=cowl+.95;z<tail-.6;z+=.81)w.push([z,z+.7])
  S.windows=[[cowl+.32,cowl+.85],...w];S.black=[[cowl,cowl+.32]]
  S.gaps=[];S.doorSpan=[]
  S.lines=[cowl-.9]
  S.features=[cowl,S.wsTop,...S.windows.flat()]
  S.creases=[cowl]
  S.glassHalf=()=>1.12
  S.backlight=false
  S.noseRake=.0;S.tailRake=0
  S.noseShape={c:.06,ym:.95,up:.5,down:.4,zone:.25}
  return S
}
function busParts(mesh,S){
  const {nose,tail,cowl}=S,f=nose-.004,B=1.22
  // Grille, headlamps, black bumper with crossing arm.
  rbox(mesh,[0,1.05,f-.005],[.42,.26,.03],5,{e:.18,seg:[16,10]})
  rbox(mesh,[0,1.05,f-.025],[.38,.22,.02],3,{e:.15,seg:[14,8]})
  for(let k=0;k<8;k++)rbox(mesh,[0,.86+k*.054,f-.04],[.36,.008,.01],5,{e:.3,seg:[8,4]})
  badge(mesh,[0,1.36,f-.05],.04,-1)
  for(const s of [-1,1]){
    rbox(mesh,[s*.7,1.12,f+.06],[.16,.12,.05],2,{e:.4,seg:[12,10]})
    rbox(mesh,[s*.7,1.12,f+.0],[.09,.09,.02],4,{e:1,seg:[12,10]})
    rbox(mesh,[s*.7,1.12,f-.012],[.05,.05,.01],10,{e:1,seg:[10,8]})
    rbox(mesh,[s*.88,.95,f+.08],[.04,.04,.02],13,{e:1,seg:[8,6]})
    // Big cross-view mirrors on stalks ahead of the windscreen.
    tube(mesh,[s*.9,1.62,cowl-.2],[s*1.08,2.0,cowl-.55],.016,2,{seg:8})
    rbox(mesh,[s*1.1,2.0,cowl-.56],[.09,.09,.06],2,{e:1,seg:[12,8]})
  }
  rbox(mesh,[0,.62,f-.08],[B-.02,.1,.1],2,{e:.2,seg:[24,10]})
  tube(mesh,[.95,.66,f-.19],[.15,.66,f-.19],.02,5,{seg:8})
  plate(mesh,.82,f-.03,-1)
  // Split windscreen: centre post.
  rbox(mesh,[0,2.3,cowl+.15],[.025,.7,.02],2,{e:.3,seg:[6,10],rot:[.2,0,0]})
  // Main mirrors at the cab sides.
  const mir=mirrors(mesh,{x:B-.02,y:1.95,z:cowl+.35,body:2})
  // Rub rails along the body, roof warning lamps front and rear.
  for(const y of [.98,1.32,1.66])for(const s of [-1,1]){
    const x=s*(B+.004)
    rbox(mesh,[x,y,(cowl+.1+tail-.1)/2],[.012,.022,(tail-cowl-.2)/2],2,{e:.3,seg:[8,6]})
  }
  for(const [z,dir] of [[cowl+.33,-1],[tail-.05,1]])for(const s of [-1,1]){
    rbox(mesh,[s*.82,2.82,z+dir*.02],[.075,.075,.04],7,{e:1,seg:[12,8]})
    rbox(mesh,[s*.55,2.82,z+dir*.02],[.075,.075,.04],13,{e:1,seg:[12,8]})
  }
  // Stop arm on the driver side, folded against the body.
  rbox(mesh,[-B-.03,1.6,cowl+1.1],[.012,.2,.2],7,{e:.6,seg:[8,8]})
  // Rear: emergency door with window, round lamps, bumper.
  const t=tail+.004
  rbox(mesh,[0,1.65,t-.004],[.45,.95,.01],0,{e:.12,seg:[12,16]})
  rbox(mesh,[0,2.25,t+.004],[.38,.3,.008],1,{e:.15,seg:[10,8]})
  rbox(mesh,[0,1.5,t+.006],[.05,.02,.01],5,{e:.3,seg:[6,4]})
  for(const s of [-1,1]){
    for(const [y,m] of [[1.3,9],[1.12,8],[.94,10]])rbox(mesh,[s*.95,y,t+.01],[.075,.075,.02],m,{e:1,seg:[12,8]})
    rbox(mesh,[s*.95,1.12,t-.01],[.11,.3,.03],2,{e:.3,seg:[8,10]})
  }
  rbox(mesh,[0,.66,t+.06],[B-.02,.1,.08],2,{e:.2,seg:[24,10]})
  plate(mesh,.95,t+.02,1)
  for(const s of [-1,1])tube(mesh,[s*.05,S.top(cowl)+.04,cowl+.08],[s*.95,S.top(cowl)+.1,cowl+.02],.012,2,{seg:6})
  return mir
}
export function bus(){
  const S=busSpec()
  const mesh=new Mesh()
  loft(mesh,S,carMaterials(S))
  const mir=busParts(mesh,S)
  deformEnds(mesh,S)
  const track=1.0,width=.29,rim=.286
  const wm=wheel({R:S.R,rim,width,style:'steel',lite:true})
  finish(mesh,wm,{axles:S.axles,track,R:S.R})
  const shapes=shapesOf(mesh,S,mir,{roof:3.06,lip:1.5,hatch:2.9})
  shapes.cabin.end=S.tail
  shapes.glass[2]=+(S.tail-.05).toFixed(3)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.tail],shapes,rim:[rim,width/2,8]}
}

// ================================================================== skin designs
// Bodies built with skin() (tools/coach.mjs): one smooth lofted surface per
// body with recessed openings, real shut grooves and parts set into it.
const norm3=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
// Convex polygon distance (exact), minus r for rounded corners.
function polyd(pts,r=0){
  return (x,y)=>{
    let d=Infinity,s=1
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const [ax,ay]=pts[j],[bx,by]=pts[i],ex=bx-ax,ey=by-ay,wx=x-ax,wy=y-ay
      const t=max(0,min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey))),dx=wx-ex*t,dy=wy-ey*t
      d=min(d,dx*dx+dy*dy)
      const c1=y>=ay,c2=y<by,c3=ex*wy>ey*wx
      if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s
    }
    return s*sqrt(d)-r
  }
}
function skinMats(S){
  // The black strip under the side windows ends with the last of them; run on
  // round the foot of the pillar it broke up into wedges.
  return (tag,c)=>{
    const beyond=VIA&&S.leggera&&S.stripEnd!=null?S.stripEnd:9
    const {z,y,gh}=c,gs=gh>.5
    switch(tag){
      case 'floor':case 'tub':case 'liner':return 3
      case 'lip':{
        if(VIA&&S.leggera&&S.clad)return 18
        if(S.axles.some((za,k)=>abs(z-za)<S.arch[k]+.002))return S.clad?18:0
        return S.rockerMat??0
      }
      case 'side':
        if(S.cladRows&&c.sk<S.cladRows)return 18
        if(S.cladAt&&S.cladAt(z,y))return 18
        if(S.rocker&&y<S.bot(z)+S.rocker&&z>S.axles[0]+S.arch[0]&&z<S.axles.at(-1)-S.arch.at(-1))return S.rockerMat??2
        return 0
      case 'shoulder':case 'ledge':return 0
      case 'gap':return gs&&!(z>beyond)?S.trim:0
      case 'trim':return gs?z>beyond?0:S.trim:VIA&&S.leggera||z<(S.fugaDa??-9)?0:3
      case 'glass':
        if(!gs)return 0
        if(inside(z,S.windows))return 1
        if(inside(z,S.black??[]))return 2
        return S.pillar??0
      case 'frame':return gs&&!(z>beyond)?2:0
      case 'drip':return gs?S.roofMat??0:0
      case 'pillar':case 'roof':{
        const ws=z>S.cowl&&z<S.wsTop,bl=S.backlight!==false&&z>S.roofEnd&&z<(S.backEnd??S.deck)
        if(ws||bl){if(tag==='pillar')return ws?S.aPillar??0:S.roofMat??0;return c.rk===S.rowsN.pillar?2:1}
        return gs?S.roofMat??0:0
      }
    }
    return 0
  }
}
// Probes onto the finished body.
function probes(mesh,body){
  // The undisplaced, uncut surface: parts sit relative to the skin line.
  const hit=prober(body.ghost)
  return {
    front:(x,y)=>hit(2,x,y,1),rear:(x,y)=>hit(2,x,y,-1),
    side:(z,y)=>hit(0,y,z,-1),top:(x,z)=>hit(1,x,z,-1),hit}
}
const lift=(h,o)=>h&&{p:h.p.map((v,i)=>v+h.n[i]*o),n:h.n}
function pathOn(probe,pts,o=0){return pts.map(([a,b])=>lift(probe(a,b),o)).filter(Boolean)}
// Parametric surface: f(u,v) -> point, u round (closed if closeU), v across.
// Quads take matQ(u,v) at their centre; vertices split where ids change.
function psurf(mesh,nu,nv,f,matQ,{closeU=true,flip=false}={}){
  const G=[]
  for(let i=0;i<=nu;i++){G[i]=[];for(let j=0;j<=nv;j++)G[i][j]=f(closeU&&i===nu?0:i/nu,j/nv)}
  const N=G.map((r,i)=>r.map((p,j)=>{
    const a=G[closeU?(i-1+nu)%nu:max(0,i-1)][j],b=G[closeU?(i+1)%nu:min(nu,i+1)][j]
    const c=G[i][max(0,j-1)],d=G[i][min(nv,j+1)]
    const du=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],dv=[d[0]-c[0],d[1]-c[1],d[2]-c[2]]
    let n=[du[1]*dv[2]-du[2]*dv[1],du[2]*dv[0]-du[0]*dv[2],du[0]*dv[1]-du[1]*dv[0]]
    return flip?n.map(v=>-v):n
  }))
  const ids=new Map(),from=mesh.count
  const vid=(i,j,m)=>{const k=i*4096+j+'/'+m;let v=ids.get(k);if(v===undefined){v=mesh.vert(G[i][j],N[i][j],m);ids.set(k,v)}return v}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const m=matQ((i+.5)/nu,(j+.5)/nv)
    if(m<0)continue
    const a=vid(i,j,m),b=vid(i+1,j,m),c=vid(i+1,j+1,m),d=vid(i,j+1,m)
    flip?mesh.idx.push(a,c,b,a,d,c):mesh.idx.push(a,b,c,a,c,d)
  }
  return from
}
// Door mirror: a D-plan housing (round nose, flat glass face aft) on a
// blade arm from the door at the belt, behind the A-pillar foot.
function doorMirrors(mesh,S,P,{z,y,w=.115,h=.07,d=.055,body=0,out=.07,arm=2,dritto=false}){
  const parts=[]
  if(dritto){
    for(const s of [-1,1]){
      const from=mesh.count,hd=P.side(z+.03,y-.03),xd=hd?hd.p[0]:S.W(z),cx=s*(xd+out+w),cz=z+.02,cy=y+.03
      for(const k of [-.05,.045])rbox(mesh,[s*(xd+out*.5),cy+k,cz],[out*.5+.03,.013,.028],arm,{e:.45,seg:[8,6]})
      const housing=mesh.count
      rbox(mesh,[cx,cy,cz],[w,h,d],body,{e:.32,ey:.34,seg:[20,12]})
      rbox(mesh,[cx,cy,cz+d-.006],[w*.93,h*.94,.01],2,{e:.24,ey:.3,seg:[16,8]})
      rbox(mesh,[cx,cy+h*.2,cz+d+.0015],[w*.85,h*.64,.004],1,{e:.18,ey:.2,seg:[16,6]});rbox(mesh,[cx,cy-h*.68,cz+d+.0015],[w*.8,h*.2,.004],1,{e:.18,ey:.2,seg:[12,6]})
      parts.push({from,housing,to:mesh.count})
    }
    return parts
  }
  for(const s of [-1,1]){
    const from=mesh.count
    const hd=P.side(z+.03,y-.03),xd=hd?hd.p[0]:S.W(z)
    const cx=xd+out+w,cy=y+.012,cz=z+.03
    // Arm: a tapered blade.
    rbox(mesh,[s*(xd+out*.5+.012),cy-.022,cz+.012],[out*.5+.02,.012,.032],arm,{e:.5,ey:.6,seg:[12,8]})
    const housing=mesh.count
    psurf(mesh,28,16,(u,v)=>{
      const q=2*PI*u,ex=cos(q),ez=sin(q)
      const V=VIA?sin(PI*(v-.5)):-1+2*v,sv=pow(max(0,1-pow(abs(V),2.4)),1/2.4)
      let lx=w*Math.sign(ex)*pow(abs(ex),.55),lz=ez>0?d*.55*pow(ez,.18):d*ez
      const in_=lx<0?-lx/w*(VIA?sv:1):0,inner=1-.28*in_
      const yy=V*h*inner+(lx<0?VIA?.006*min(1,4*in_):.006:0)
      return [s*(cx+lx*sv),cy+yy-.004*lx/w,cz+lz*sv-.012*(lx/w)]
    },(u,v)=>{
      const q=2*PI*u,ez=sin(q),V=VIA?sin(PI*(v-.5)):-1+2*v
      return ez>.55&&abs(V)<.78&&abs(cos(q))<.9?1:ez>.3&&abs(V)<.86?2:body
    },{flip:s<0})
    parts.push({from,housing,to:mesh.count})
  }
  return parts
}
// Whatever stands in a lamp ends behind the skin of the car: a wing falls away at
// its outer end, and seen from the other side the last bowl stood in the air.
function rientra(mesh,from,P,sotto=.003,fondo=.0245){
  // (its depth is squeezed as a whole between skin and floor, so nothing in it changes places)
  const z=[];let lo=9,hi=-9
  for(let k=from;k<mesh.count;k++){
    let x=mesh.pos[k*3],h;const y=mesh.pos[k*3+1]
    for(let n=0;n<40&&!(h=P.front(x,y));n++)x*=.995
    mesh.pos[k*3]=x;const d=h?mesh.pos[k*3+2]-h.p[2]:0;z.push(h?[d,h.p[2]]:null);if(h){lo=min(lo,d);hi=max(hi,d)}
  }
  const v=hi-lo>fondo-sotto?(fondo-sotto)/(hi-lo):1,giu=v<1?sotto:max(sotto,lo)
  z.forEach((q,k)=>{if(q)mesh.pos[(from+k)*3+2]=q[1]+giu+(q[0]-lo)*v})
}
// The mirror of a sports car: low and long, lofted from the door outwards. A
// crease runs round it, paint above, gloss black below, the indicator in the
// crease; the nose is round, the face with the glass flat, the tip swept back.
function specchietto(mesh,S,P,{z,y,w=.118,h=.054,d=.066,out=.06,body=0}){
  const parts=[],PIEGA=-.3
  for(const s of [-1,1]){
    const from=mesh.count,hd=P.side(z+.03,y-.03),xd=hd?hd.p[0]:S.W(z),cx=xd+out+w,cy=y+.004,cz=z+.03
    rbox(mesh,[s*(xd+out*.5+.014),cy-.034,cz+.006],[out*.5+.03,.0075,.027],2,{e:.5,ey:.7,seg:[14,8]})
    const housing=mesh.count,at=(u,v)=>{
      const q=2*PI*u,ey=cos(q),ez=sin(q),V=sin(PI*(v-.5)),o=(V+1)/2,sc=pow(max(0,1-pow(abs(V),V<0?2.6:3.4)),V<0?1/2.6:1/3.4)
      const alto=h*(1-.2*pow(o,1.6))*sc,lz=ez>0?d*.36*pow(ez,.15):-d*(1-.18*o)*pow(-ez,.92)
      return [s*(cx+w*V),cy+alto*(Math.sign(ey)*pow(abs(ey),.66)-.2*max(0,-ez))+.008*o,cz+lz*sc+.026*o*o]
    }
    psurf(mesh,40,22,at,(u,v)=>{const q=2*PI*u,V=sin(PI*(v-.5));return sin(q)>.5&&abs(cos(q))<.8&&abs(V)<.93?1:sin(q)>.18?2:cos(q)<PIEGA?2:body},{flip:s<0})
    const u=1-Math.acos(PIEGA)/(2*PI),riga=[];for(let k=0;k<=18;k++){const v=.4+.53*k/18,p=at(u,v),a=at(u-.02,v),b=at(u+.02,v),n=[0,-(b[2]-a[2]),b[1]-a[1]],l=hypot(...n)*(n[2]>0?-1:1);riga.push({p:[p[0],p[1]+n[1]/l*.0008,p[2]+n[2]/l*.0008],n:n.map(c=>c/l)})}
    sweep(mesh,riga,tubeProf(.0021,6),13,{flip:s<0})
    parts.push({from,housing,to:mesh.count})
  }
  return parts
}
// Grooved flush handle: a dark cup with a body-colour pull over it.
function pulls(mesh,S,P,list,y,m=0){
  for(const z of list){
    const h=P.side(z,y)
    if(!h)continue
    for(const s of [-1,1])rbox(mesh,[s*(h.p[0]+.002),y+.001,z],[.006,.011,.068],m,{e:.35,ey:.5,seg:[12,6]})
  }
}
// Closed bead round a recess: profile across the rim.
function bezel(mesh,probe,sd,cx,cy,m,{inset=.006,o=.002,wid=.009,n=96,mirror=true,clip}={}){
  let pts=outline((x,y)=>sd(x,y)+inset,cx,cy,n)
  if(clip)pts=pts.map(([x,y])=>[min(x,clip),y])
  const prof=[[-.008,-wid],[0,-wid*.8],[.002,-wid*.3],[.002,wid*.3],[0,wid*.8],[-.008,wid]]
  for(const s of mirror?[1,-1]:[1]){
    const path=pathOn(probe,(s<0?[...pts].reverse():pts).map(([x,y])=>[s*x,y]),o)
    if(path.length>8)sweep(mesh,path,prof,m,{closed:true})
  }
}
// Strip along an open 2D polyline on a face (light guides, slats, lips).
function strip(mesh,probe,pts,prof,m,{mirror=true,o=0}={}){
  for(const s of mirror?[1,-1]:[1]){
    const path=pathOn(probe,pts.map(([x,y])=>[s*x,y]),o)
    if(path.length>1)sweep(mesh,path,prof,m,{flip:s<0})
  }
}
const lineXY=(a,b,n=24)=>Array.from({length:n+1},(_,k)=>[mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])
const tubeProf=(r,k=8)=>Array.from({length:k+1},(_,i)=>{const q=PI*2*i/k;return [r*cos(q),r*sin(q)]})
const barProf=(t,h)=>[[0,-h],[t,-h],[t+.001,0],[t,h],[0,h]]
function skinFinish(mesh,wm,{axles,track,R},body){
  const wheels=new Mesh()
  for(const z of axles)for(const s of [-1,1]){
    const base=wheels.count
    for(let k=0;k<wm.count;k++)wheels.vert([s*(track+wm.pos[k*3]),wm.pos[k*3+1]+R,wm.pos[k*3+2]+z],[0,1,0],0)
    for(const i of wm.idx)wheels.idx.push(i+base)
  }
  occlusion(mesh,{extra:[wheels],cell:.03,rays:64,reach:.9,soft:true})
  occlusion(wm,{ground:false,reach:.4,cell:.02,rays:24})
}
function skinShapes(mesh,S,mir,{roof,lip,hatch}){
  const hs=mir[1],b=mesh.bounds(hs.housing,hs.to)
  return {
    cabin:{roof,lip,glass:S.cowl,cowl:S.top(S.cowl),start:S.wsTop,end:min(S.roofEnd,S.tail),hatch,shoulder:3.4},
    housing:[+(b.lo[0]-.004).toFixed(3),+(b.lo[1]-.004).toFixed(3),+(b.hi[1]+.004).toFixed(3),+(b.lo[2]-.004).toFixed(3),+(b.hi[2]+.004).toFixed(3)],
    glass:[+(S.belt(0)+.02).toFixed(3),+(S.wsTop+.05).toFixed(3),+(S.roofEnd-.05).toFixed(3),1.1,.4]
  }
}
const wipers=(mesh,S,len=.6)=>{for(const s of [-1,1])tube(mesh,[s*.04,S.top(S.cowl)+.018,S.cowl+.07],[s*len,S.top(S.cowl)+.04,S.cowl+.025],.007,2,{seg:6})}

// ------------------------------------------------------------------ Stallion GT
// Front-engined V8 fastback: long bonnet with a power dome and extractor
// vents, shark-nose face with a trapezoid grille, slim LED lamps, split
// lower intake; cabin set back; wide rear haunches; fastback to a short
// ducktail deck over a full-width lamp band and a diffuser.
// 4.77 x 1.94 x 1.37 m, 2.72 m wheelbase (src/chassis.js setup 3).
export function stallionSpec(){
  // Short front overhang (.96 m), long rear deck overhang over a wide
  // haunch; the cabin sits back with a long roof falling into a fastback.
  const nose=-2.26,tail=2.44,R=.366,RF=.354
  const S={nose,tail,axles:[-1.3,1.42],R,arch:[RF+.03,R+.032],archY:[RF+.004,R+.004],tub:.66,trim:2,
    step:.028,endStep:.013,rows:{below:12,above:12,shoulder:8,glass:6,pillar:3,roof:12},
    endF:{len:.54,n:2.9},endR:{len:.44,n:3}}
  // Plan: pinched at the doors, haunches 6 cm wider than the front wings.
  S.W=curve([[nose,.86],[-2.0,.915],[-1.3,.94],[-.7,.925],[0,.918],[.6,.94],[1.1,.975],[1.42,.982],[1.9,.968],[tail,.935]])
  S.bot=curve([[nose,.17],[-2.0,.15],[-1.65,.145],[1.75,.15],[2.1,.2],[tail,.22]])
  S.yM=curve([[nose,.46],[-1.3,.53],[0,.58],[1.42,.62],[tail,.66]])
  S.belt=curve([[nose,.655],[-2.0,.735],[-1.3,.795],[-.55,.845],[.2,.875],[.9,.91],[1.5,.955],[2.1,.975],[tail,.97]])
  S.top=curve([[nose,.685],[-2.0,.79],[-1.3,.855],[-.6,.9],[-.52,.915],[-.3,1.065],[0,1.225],[.25,1.325],[.5,1.36],[.75,1.355],[1.0,1.315],
    [1.3,1.235],[1.55,1.15],[1.8,1.075],[2.1,1.04],[2.32,1.048],[tail,1.052]])
  S.shH=.1;S.shW=.065;S.tuck=.065;S.tuckP=2.4;S.lean=z=>mix(.035,.055,smoothstep(0,1.4,z))
  S.tents=[{y:curve([[nose,.6],[-1.3,.655],[0,.705],[1.0,.745],[tail,.765]]),d:.01,w:.15,r:.0025},
    {y:.42,d:-.02,w:.17,r:.02,z:[-.95,-.6,.85,1.05]}]
  S.flare=[{d:.03,r0:.02,r1:.38,y1:1.2,fy:.2},{d:.058,r0:.02,r1:.62,sy:.85,y1:1.2,fy:.2}]
  S.ins=.045;S.crown=z=>mix(.05,.035,smoothstep(1.0,1.6,z));S.tumble=.22;S.glassBow=.016;S.lidP=2.2
  S.cowl=-.55;S.wsTop=.27;S.roofEnd=.95;S.deck=1.8;S.backEnd=1.69;S.pillarS=.1
  // Long side glass: door drop glass and a quarter light that runs back
  // along the fastback to a point over the rear axle.
  S.windows=[[-.44,.54],[.62,1.26]];S.black=[[-.55,-.44],[.54,.62]]
  S.slants=[[.54,-.1,.12],[.62,-.1,.12],[1.26,-1.05,.24]]
  S.gaps=[{z:-.68,y0:.21,y1:z=>S.belt(z)-.004,part:'side'},{z:.6,y0:.21,y1:z=>S.belt(z)-.004,part:'side'},
    {z:1.79,y0:z=>S.belt(z)+.01,y1:2,part:'lid'}]
  S.features=[S.cowl,S.wsTop,S.roofEnd,S.deck,S.backEnd,-.44,.54,.62,1.26]
  S.creases=[S.cowl,S.backEnd]
  S.rocker=.07;S.rockerMat=2
  // Low nose: the lamp line leads, the bumper tucks under to a splitter and
  // the bonnet edge rolls back over the lamps. Plan crown from endF.
  S.noseZ={zone:.6,bow:.035,f:curve([[.08,.13],[.16,.09],[.26,.055],[.38,.03],[.5,.008],[.58,-.006],[.63,-.012],[.66,-.002],[.7,.06],[.76,.19]])}
  S.tailZ={zone:.45,bow:.025,f:poly([[.12,.13],[.21,.07],[.3,.04],[.4,.022],[.43,.0],[.47,.014],[.6,.012],[.8,0],[.85,.014],[.95,.006],[1.0,-.014],[1.06,.03]],.006)}
  const F=[nose-.2,nose+.5],B=[tail-.45,tail+.2]
  // Wide slim upper grille between the lamps, a big lower intake with
  // corner ducts, slim lamps wrapping round the corners.
  S.grille=polyd([[0,.5],[.5,.5],[.56,.6],[0,.6]],.014)
  S.lowerIntake=polyd([[0,.22],[.54,.22],[.62,.43],[0,.43]],.022)
  S.duct=polyd([[.7,.25],[.77,.25],[.79,.43],[.73,.45]],.012)
  S.sfogo=polyd([[.3,-1.86],[.4,-1.84],[.41,-1.66],[.31,-1.68]],.008)
  S.lamp=polyd([[.53,.585],[.8,.598],[.86,.652],[.55,.642]],.007)
  S.tailLamp=polyd([[.38,.865],[.85,.86],[.872,.938],[.4,.942]],.008)
  S.diffuser=polyd([[0,.215],[.8,.215],[.86,.37],[0,.37]],.012)
  S.recesses=[
    {axis:'-z',z:F,sd:S.grille,depth:.045,e:.012,mat:19,c:[0,.55]},
    {axis:'-z',z:F,sd:S.lowerIntake,depth:.05,e:.014,mat:19,c:[.25,.32]},
    {axis:'-z',z:F,sd:S.duct,depth:.04,e:.01,mat:19,c:[.745,.34]},
    {axis:'-z',z:F,sd:S.lamp,depth:.026,e:.007,mat:2,c:[.7,.62]},
    {axis:'z',z:B,sd:S.tailLamp,depth:.012,e:.006,mat:8,c:[.62,.9],floor:8},
    {axis:'z',z:B,sd:polyd([[0,.893],[.4,.893],[.4,.912],[0,.912]],.004),depth:.008,e:.004,mat:7,c:[0,.9025],floor:7},
    {axis:'z',z:B,sd:S.diffuser,depth:.03,e:.012,mat:2,c:[0,.29],floor:2},
    {axis:'z',z:B,sd:polyd([[0,.47],[.19,.47],[.19,.63],[0,.63]],.012),depth:.015,e:.008,c:[0,.55],wall:0,floor:0},
    // Power dome down the bonnet centre, extractor vents either side.
    {axis:'y',z:[-2.2,-.6],sd:polyd([[0,-2.0],[.26,-1.95],[.3,-.8],[0,-.75]],.12),depth:-.026,e:.16,add:true,facing:n=>(n[1]-.5)*4},
    {axis:'y',z:[-2.2,-.6],sd:S.sfogo,depth:.03,e:.006,mat:19,c:[.355,-1.76],facing:n=>(n[1]-.5)*4},
    {axis:'x',z:[.2,.5],sd:rrect(.37,.79,.075,.014,.012),depth:.01,e:.006,mat:2,c:[.37,.79],facing:n=>(abs(n[0])-.6)*4},
    // Fuel filler door on the left rear haunch.
    {axis:'x',z:[1.7,2.05],sd:rrect(1.88,.79,.07,.07,.03),depth:.004,e:.003,facing:n=>(-n[0]-.6)*4},
  ]
  return S
}
function stallionParts(mesh,S,P,lite){
  const {nose,tail}=S
  // Upper grille: three gloss blades across the slot, badge in the middle.
  for(let k=0;k<3;k++){const y=.525+k*.025;strip(mesh,P.front,lineXY([0,y],[.5+.6*(y-.5),y],lite?8:20),barProf(.012,.0035),2,{o:-.004})}
  const b=P.front(0,.55);if(b)badge(mesh,[0,.55,b.p[2]-.012],.026,-1)
  // Lower intake: five slim blades across the mouth, thin ribs behind them, a
  // black edge all round. (A yellow bar lay in the ribs and came out in pieces.)
  for(let k=0;k<5;k++){const y=.248+k*.0385,x=.53+.08*(y-.22)/.21;strip(mesh,P.front,lineXY([0,y],[x,y],lite?12:30),barProf(.018,.0034),2,{o:-.024})}
  for(let k=0;k<9;k++){const x=.06+k*.06;strip(mesh,P.front,lineXY([x,.232],[x,.42],6),barProf(.01,.0018),3,{o:-.034})}
  bezel(mesh,P.front,(x,y)=>S.lowerIntake(abs(x),y),0,.32,2,{mirror:false,inset:.002,o:.0015,wid:.007,n:lite?120:260})
  bezel(mesh,P.front,S.duct,.745,.34,2,{inset:.002,o:.0015,wid:.005,n:lite?48:96})
  // Bonnet vents: louvres that rise towards the screen, in a black frame. The
  // power dome lifts the panel here, so they follow the finished sheet: a smooth
  // surface through its heights round about, the cut edge itself is ragged.
  const sopra=prober(mesh),base=(x,z)=>[1,x-.355,z+1.76,(x-.355)*(x-.355),(z+1.76)*(z+1.76),(x-.355)*(z+1.76)]
  for(const s of [-1,1]){
    const M=Array.from({length:6},()=>Array(7).fill(0))
    for(let i=-4;i<=4;i++)for(let j=-6;j<=6;j++){
      const x=.355+i*.02,z=-1.76+j*.021,d=S.sfogo(x,z);if(d<.012)continue
      const h=sopra(1,s*x,z,-1);if(!h)continue
      const q=base(x,z);for(let r=0;r<6;r++){for(let c=0;c<6;c++)M[r][c]+=q[r]*q[c];M[r][6]+=q[r]*h.p[1]}
    }
    for(let c=0;c<6;c++){let r=c;for(let k=c+1;k<6;k++)if(abs(M[k][c])>abs(M[r][c]))r=k;[M[c],M[r]]=[M[r],M[c]];for(let k=0;k<6;k++)if(k!==c){const w=M[k][c]/M[c][c];for(let j=c;j<7;j++)M[k][j]-=w*M[c][j]}}
    const alto=(x,z)=>base(x,z).reduce((n,q,r)=>n+q*M[r][6]/M[r][r],0),giro=outline((x,z)=>S.sfogo(x,z)-.003,.355,-1.76,lite?48:96).map(([x,z])=>({p:[s*x,alto(x,z),z],n:[0,1,0]}))
    sweep(mesh,s>0?giro:giro.reverse(),[[-.012,-.0065],[.0025,-.0055],[.0048,-.002],[.0048,.002],[.0025,.0055],[-.012,.0065]],2,{closed:true})
    const fondo=Array.from({length:8},(_,i)=>Array.from({length:4},(_,j)=>{const z=-1.856+i*.0274,x=.2985+.01*(z+1.856)/.19+j*.036;return [s*x,alto(x,z)+.0015,z]})),su=cross3(sub3(fondo[1][0],fondo[0][0]),sub3(fondo[0][1],fondo[0][0]))[1]>0
    grid(mesh,su?fondo:fondo.map(r=>[...r].reverse()),Array.from({length:7},()=>Array(3).fill(19)),Array.from({length:7},()=>Array(3).fill(1)),{mirror:false})
    for(let k=0;k<6;k++){const z=-1.836+k*.0307,x=.352+.0017*k,p=alto(x,z),storto=Math.atan((alto(x+.05,z)-alto(x-.05,z))/.1)*s,lungo=Math.atan((alto(x,z+.05)-alto(x,z-.05))/.1);rbox(mesh,[s*x,p+.0042,z],[.0505,.0019,.0185],2,{e:.35,ey:.5,seg:[12,8],rot:[-.3-lungo,0,storto]})}
  }
  // Corner ducts: two slats each.
  for(const y of [.31,.37])strip(mesh,P.front,lineXY([.705,y],[.775,y+.004],4),barProf(.01,.0025),2,{o:-.008})
  // Headlamps: LED light guide along the top edge, two projector cups and
  // an amber indicator strip along the bottom, all inside the pocket.
  strip(mesh,P.front,lineXY([.56,.632],[.85,.645],lite?10:24),tubeProf(.004),10,{o:-.011})
  strip(mesh,P.front,lineXY([.6,.596],[.8,.606],lite?8:16),barProf(.005,.0025),13,{o:-.013})
  for(const s of [-1,1])for(const x of [.64,.73]){
    const h=P.front(s*x,.616)
    if(!h)continue
    // The wing falls away at its outer end: the bowls lean back with it (they
    // kept a straight row and stood in the air beside the car).
    const da=mesh.count,p=P.front(s*(x-.034),.616),q=P.front(s*(x+.034),.616),piega=p&&q?(q.p[2]-p.p[2])/.068:0,z=h.p[2]+.007
    if(!lite){coppa(mesh,[s*x,.6175,z],.04,.0165,.019,4,28);rbox(mesh,[s*x,.6175,z-.004],[.0145,.0125,.008],5,{e:1,seg:[24,12]});rbox(mesh,[s*x,.6175,z-.009],[.0122,.0102,.009],1,{e:1,seg:[24,14]})}
    else{rbox(mesh,[s*x,.616,z+.011],[.022,.014,.011],5,{e:1,seg:[16,10]});rbox(mesh,[s*x,.616,z+.002],[.015,.0095,.006],1,{e:1,seg:[14,8]})}
    for(let k=da;k<mesh.count;k++)mesh.pos[k*3+2]+=piega*(abs(mesh.pos[k*3])-x)
    rientra(mesh,da,P)
  }
  // Splitter along the bottom of the face.
  const split=[]
  for(let k=-24;k<=24;k++)split.push([.8*k/24,.19]) // (in one piece: the mirrored half lay a centimetre higher)
  strip(mesh,P.front,split,[[-.02,-.012],[.04,-.012],[.045,-.004],[.04,.002],[-.02,.002]],2,{mirror:false})
  // Rear: a red lens over each lamp (recess floor), a light guide round its
  // rim, two darker blades inside and the centre band.
  const tl=outline((x,y)=>S.tailLamp(x,y)+.01,.62,.9,lite?48:96)
  for(const s of [1,-1]){
    const path=pathOn(P.rear,tl.map(([x,y])=>[s*x,y]),.003)
    if(path.length>8)sweep(mesh,path,tubeProf(.0045),9,{closed:true,flip:s<0})
  }
  for(const x of [.52,.64,.76])strip(mesh,P.rear,lineXY([x,.874],[x+.006,.93],4),barProf(.006,.004),7,{o:-.004})
  strip(mesh,P.rear,lineXY([.44,.902],[.84,.9],lite?8:16),tubeProf(.0028),9,{o:-.004})
  strip(mesh,P.rear,lineXY([0,.9025],[.4,.9025],lite?6:16),tubeProf(.003),9,{o:.002})
  for(const x of [-.3,-.18,-.06,.06,.18,.3]){
    strip(mesh,P.rear,lineXY([x,.22],[x*.95,.3],4),barProf(.03,.003),2,{mirror:false,o:-.03})
  }
  for(const s of [-1,1]){const h=P.rear(s*.8,.41);if(h)rbox(mesh,[s*.8,.41,h.p[2]+.001],[.05,.008,.004],7,{e:.4,seg:[8,4]})}
  for(const s of [-1,1])for(const x of [.575,.645]){
    const h=P.rear(s*x,.29),zt=h?h.p[2]-.01:tail-.03
    tube(mesh,[s*x,.29,zt-.28],[s*x,.29,zt],.032,5,{seg:20})
    tube(mesh,[s*x,.29,zt-.26],[s*x,.29,zt+.002],.026,3,{seg:20})
  }
  const tb=P.rear(0,.96);if(tb)badge(mesh,[0,.96,tb.p[2]+.006],.028,1)
  // Ducktail lip spoiler in body colour.
  pulls(mesh,S,P,[.37],.79)
  const mir=specchietto(mesh,S,P,{z:-.43,y:S.belt(-.43)+.066})
  wipers(mesh,S,.58)
  // Shark-fin antenna.
  const za=1.0,ya=S.top(za)
  rbox(mesh,[0,ya+.028,za],[.026,.03,.07],2,{e:.6,ey:.7,seg:[14,10],rot:[-.25,0,0]})
  return mir
}
export function stallion({lite=false}={}){
  const S=stallionSpec()
  S.stripEnd=1.3
  const mesh=new Mesh()
  const body=skin(mesh,S,{density:lite?.5:1,mats:skinMats(S)})
  insets(mesh,S,body,lite)
  const P=probes(mesh,body)
  const mir=stallionParts(mesh,S,P,lite)
  const fp=P.front(0,.3),rp=P.rear(0,.55)
  if(fp)plate(mesh,.3,fp.p[2]-.006,-1)
  if(rp)plate(mesh,.55,rp.p[2]+.004,1)
  const track=.85,width=.255,rim=.254
  const wm=wheel({R:S.R,rim,width,style:VIA&&lite?'lega':'twin',spokes:VIA&&lite?10:5,lite})
  skinFinish(mesh,wm,{axles:S.axles,track,R:S.R},body)
  const shapes=skinShapes(mesh,S,mir,{roof:1.355,lip:S.belt(S.cowl)-.02,hatch:1.06})
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.tail],shapes,rim:[rim,width/2,5],calipers:true}
}

// ------------------------------------------------------------------ dressing
// Shared front and rear dressing from a small table per design.
//   grille {sd, c, bezel, bars:[y0,y1,n,xAt(y)] | studs:{...}, o}
//   lamps  {sd, c, drl:[[x,y],...], proj:[[x,y],...], amber:[[x,y],...]}
//   holes  [{sd, c, bezel}]   plate y   badge y
// A reflector: plane facets that run in from a squarish rim to the lens in the
// middle. Each holds another piece of the road and the sky, which is what tells a
// lamp from a black window. c: middle on the floor of the housing, d: its depth.
function coppa(mesh,[x,y,z],hx,hy,d,m=4,N=12){
  const at=(q,k,dz)=>{const c=cos(q),t=sin(q),e=(abs(c)**5+abs(t)**5)**-.2;return [x+c*mix(1,e,k)*hx*k,y+t*mix(1,e,k)*hy*k,z-dz]}
  const rows=[[1.03,d+.001],[.97,d+.0035],[.93,d-.001],[.74,d*.42],[.52,d*.1],[.3,.001]]
  const G=[],M=[],P=rows.map(([k,dz])=>Array.from({length:N+1},(_,j)=>at(2*PI*j/N,k,dz)))
  for(let i=0;i<rows.length-1;i++){M.push(Array(N).fill(i<2?2:m));G.push(Array.from({length:N},(_,j)=>i<2?90+i:i>2?j+20:j))}
  const nz=cross3(sub3(P[3][0],P[2][1]),sub3(P[3][1],P[2][0]))[2]
  grid(mesh,nz>0?P:P.map(r=>[...r].reverse()),M,G,{mirror:false})
}
function dressFront(mesh,S,P,lite,D){
  const g=D.grille
  if(g){
    if(g.bars){const [y0,y1,n,xa]=g.bars;for(let k=0;k<n;k++){const y=mix(y0,y1,n>1?k/(n-1):.5);strip(mesh,P.front,lineXY([0,y],[xa(y),y],lite?8:20),barProf(g.depth??.012,g.thick??.0035),g.barMat??2,{o:-.004})}}
    if(g.cols){const [x0,x1,n,ya,yb]=g.cols;for(let k=0;k<n;k++){const x=mix(x0,x1,k/(n-1));strip(mesh,P.front,lineXY([x,ya],[x,yb],6),barProf(g.depth??.012,.003),g.barMat??2,{o:-.006})}}
    if(g.studs){
      const {x0,x1,y0,y1,dx,dy,r=.012}=g.studs
      for(let y=y0,row=0;y<=y1;y+=dy,row++)for(let x=x0+(row%2)*dx/2;x<=x1;x+=dx)for(const s of x<1e-6?[1]:[1,-1]){
        if(g.sd(abs(s*x),y)>-.012)continue
        const h=P.front(s*x,y);if(!h)continue
        rbox(mesh,[s*x,y,h.p[2]-.006],[r,r*.7,.01],g.barMat??2,{e:.9,ey:.9,seg:lite?[6,4]:[8,6],rot:[0,0,PI/4]})
      }
    }
    if(D.badge!=null){const b=P.front(0,D.badge);if(b)badge(mesh,[0,D.badge,b.p[2]-.014],.032,-1)}
    if(g.bezel!=null)bezel(mesh,P.front,g.sd,g.c[0],g.c[1],g.bezel,{inset:g.inset??.006,wid:g.wid??.009,n:lite?48:96})
  }
  for(const h of D.holes??[])if(h.bezel!=null)bezel(mesh,P.front,h.sd,h.c[0],h.c[1],h.bezel,{inset:h.inset??.007,wid:h.wid??.008,n:lite?48:96})
  for(const h of D.holes??[])if(h.fins){const [x0,x1,n,y0,y1]=h.fins;for(let k=0;k<n;k++){const x=mix(x0,x1,k/(n-1));strip(mesh,P.front,lineXY([x,y0],[x+.01,y1],6),barProf(.012,.0025),2,{o:-.008})}}
  const L=D.lamps
  if(L){
    const conche=L.coppe&&(VIA&&lite||L.piena)
    if(L.drl&&!conche)strip(mesh,P.front,L.drl,tubeProf(L.r??.0042),10,{o:-(L.depth??.028)*.45})
    if(L.amber)strip(mesh,P.front,L.amber,barProf(.006,.003),13,{o:-(L.depth??.028)*.5})
    if(conche){
      // A frame of light round the whole lamp, thin ribs across its outer end,
      // and every lens in a reflector of its own.
      const [cx,cy]=L.c,giro=outline((x,y)=>L.sd(x,y)+.013,cx,cy,lite?40:96)
      for(const s of [1,-1]){const path=pathOn(P.front,giro.map(([x,y])=>[s*x,y]),.012);if(path.length>8)sweep(mesh,path,tubeProf(.0055,lite?6:10),10,{closed:true,flip:s<0})}
      for(const [x,y,h] of L.coste??[])for(const s of [-1,1]){const q=P.front(s*x,y);if(q)rbox(mesh,[s*x,y,q.p[2]-.006],[.0022,h,.007],4,{e:.3,seg:[4,4]})}
    }
    for(const [x,y,r=.024] of L.proj??[])for(const s of [-1,1]){
      const h=P.front(s*x,y);if(!h)continue
      const da=mesh.count,p=P.front(s*(x-r),y),q=P.front(s*(x+r),y),piega=p&&q?(q.p[2]-p.p[2])/(2*r):0,posa=()=>{for(let k=da;k<mesh.count;k++)mesh.pos[k*3+2]+=piega*(abs(mesh.pos[k*3])-x);rientra(mesh,da,P)}
      if(conche){
        const [hx,hy]=L.coppe,k=lite?1:2;coppa(mesh,h.p,hx,hy,(L.depth??.028)*.72,4,12*k)
        rbox(mesh,[s*x,y,h.p[2]-.004],[r*.86,r*.86,.01],5,{e:1,seg:[12*k,6*k]});rbox(mesh,[s*x,y,h.p[2]-.01],[r*.7,r*.7,.012],1,{e:1,seg:[12*k,8*k]})
        posa();continue
      }
      rbox(mesh,[s*x,y,h.p[2]+.008],[r,r*.72,.012],5,{e:1,seg:lite?[10,6]:[16,10]})
      rbox(mesh,[s*x,y,h.p[2]-.002],[r*.66,r*.46,.006],1,{e:1,seg:lite?[10,6]:[14,8]})
      posa()
    }
  }
  if(D.plate!=null){const fp=P.front(0,D.plate);if(fp)plate(mesh,D.plate,fp.p[2]-.006,-1)}
}
function dressRear(mesh,S,P,lite,D){
  const L=D.lamps
  if(L){
    const tl=outline((x,y)=>L.sd(x,y)+(L.inset??.01),L.c[0],L.c[1],lite?48:96)
    for(const s of [1,-1]){
      const path=pathOn(P.rear,tl.map(([x,y])=>[s*x,y]),.003)
      if(path.length>8)sweep(mesh,path,tubeProf(.0045),9,{closed:true,flip:s<0})
    }
    for(const seg of L.bars??[])strip(mesh,P.rear,lineXY(seg[0],seg[1],lite?6:16),tubeProf(seg[2]??.003),seg[3]??9,{o:.002})
    // Inside the red lens: light guides, darker reflector blades.
    for(const [a,b,r=.0028] of L.guides??[])strip(mesh,P.rear,lineXY(a,b,lite?6:14),tubeProf(r),9,{o:-.004})
    for(const [a,b] of L.blades??[])strip(mesh,P.rear,lineXY(a,b,4),barProf(.006,.004),7,{o:-.004})
    for(const [x,y,hx,hy,m] of L.blocks??[])for(const s of [-1,1]){const h=P.rear(s*x,y);if(h)rbox(mesh,[s*x,y,h.p[2]+.001],[hx,hy,.004],m,{e:.4,seg:[8,6]})}
  }
  for(const [x,y,r] of D.pipes??[])for(const s of [-1,1]){
    tube(mesh,[s*x,y,S.tail-.32],[s*x,y,S.tail+(D.pipeOut??-.02)],r,5,{seg:lite?12:20})
    tube(mesh,[s*x,y,S.tail-.3],[s*x,y,S.tail+(D.pipeOut??-.02)+.004],r*.8,3,{seg:lite?12:20})
  }
  for(const x of D.fins??[])strip(mesh,P.rear,lineXY([x,D.finY[0]],[x*.92,D.finY[1]],4),barProf(.03,.003),2,{mirror:false,o:-.03})
  if(D.badge!=null){const b=P.rear(0,D.badge);if(b)badge(mesh,[0,D.badge,b.p[2]+.006],.028,1)}
  if(D.plate!=null){const rp=P.rear(0,D.plate);if(rp)plate(mesh,D.plate,rp.p[2]+.004,1)}
}
// Roof rails on two feet each side, following the crowned roof.
function roofRails(mesh,S,P,z0,z1,x,m=2){
  for(const s of [-1,1]){
    const path=[]
    for(let k=0;k<=16;k++){const z=mix(z0,z1,k/16),h=P.top(s*x,z);if(h)path.push({p:[h.p[0],h.p[1]+.045,h.p[2]],n:[0,1,0]})}
    if(path.length>2)sweep(mesh,path,[[-.018,-.012],[.006,-.012],[.012,-.006],[.012,.006],[.006,.012],[-.018,.012]],m,{flip:s<0})
    for(const z of [z0+.08,z1-.08]){const h=P.top(s*x,z);if(h)rbox(mesh,[s*x,h.p[1]+.022,z],[.016,.026,.05],m,{e:.4,seg:[8,6]})}
  }
}
const cladZone=(S,dx=.075,h=.13)=>(z,y)=>y<S.bot(z)+h||S.axles.some((za,k)=>hypot(z-za,y-S.archY[k])<S.arch[k]+dx&&y<S.belt(z)-.12)

// ------------------------------------------------------------------ sedan
// Mid-size four-door: crisp shoulder line lamp to lamp, scalloped doors,
// fastback roof onto a short deck with a lip, slim lamps over a big lower
// grille. 4.88 x 1.85 x 1.44 m, 2.85 m wheelbase.
function sedanSpec(){
  const nose=-2.42,tail=2.46,R=.35
  const S={nose,tail,axles:[-1.49,1.36],R,arch:[R+.042,R+.042],archY:[R+.004,R+.004],tub:.66,trim:2,
    step:.03,endStep:.014,rows:{below:10,above:10,shoulder:7,glass:6,pillar:3,roof:11},endF:{len:.52,n:2.9},endR:{len:.42,n:3}}
  S.W=curve([[nose,.86],[-2.0,.905],[-1.49,.918],[-.6,.92],[.4,.918],[1.36,.922],[2.0,.905],[tail,.87]])
  S.bot=curve([[nose,.24],[-2.1,.2],[-1.8,.17],[1.6,.17],[2.1,.22],[tail,.27]])
  S.yM=curve([[nose,.52],[0,.6],[tail,.66]])
  S.belt=curve([[nose,.72],[-2.1,.79],[-1.5,.85],[-.9,.905],[0,.95],[1.0,.98],[1.8,1.0],[tail,.99]])
  S.top=curve([[nose,.745],[-2.1,.82],[-1.5,.87],[-.95,.925],[-.88,.94],[-.6,1.1],[-.3,1.27],[0,1.385],[.3,1.44],[.65,1.43],[.9,1.385],
    [1.2,1.245],[1.5,1.095],[1.62,1.06],[2.0,1.045],[2.3,1.05],[tail,1.04]])
  S.shH=.09;S.shW=.06;S.tuck=.05;S.lean=.04;S.ins=.05;S.crown=.05;S.tumble=.24;S.glassBow=.015
  S.tents=[{y:curve([[nose,.68],[0,.82],[tail,.87]]),d:.005,w:.13,r:.0025},{y:.48,d:-.01,w:.15,r:.02,z:[-1.0,-.8,.9,1.0]}]
  S.flare=[{d:.012,r0:.02,r1:.3,y1:.75,fy:.12},{d:.016,r0:.02,r1:.36,y1:.85,fy:.15}]
  S.cowl=-.88;S.wsTop=-.05;S.roofEnd=.9;S.deck=1.6;S.backEnd=1.55;S.pillarS=.1
  S.windows=[[-.78,.24],[.33,.98]];S.black=[[-.88,-.78],[.24,.33]]
  S.slants=[[.24,-.12,.1],[.33,-.12,.1],[.98,-.75,.2]]
  const door=z=>S.belt(z)-.004
  S.gaps=[{z:-.97,y0:.2,y1:door,part:'side'},{z:.285,y0:.2,y1:door,part:'side'},{z:.99,y0:.2,y1:door,part:'side'},
    {z:1.6,y0:z=>S.belt(z)+.01,y1:2,part:'lid'}]
  S.features=[S.cowl,S.wsTop,S.roofEnd,S.deck,S.backEnd,-.78,.24,.33,.98]
  S.creases=[S.cowl,S.backEnd]
  S.rocker=.05;S.rockerMat=2;S.stripEnd=.98
  S.noseZ={zone:.5,bow:.03,f:poly([[.15,.1],[.24,.05],[.29,.035],[.33,.0],[.54,-.012],[.585,.012],[.6,.006],[.7,.0],[.735,.045],[.78,.13],[.84,.28]],.008)}
  S.tailZ={zone:.4,bow:.02,f:curve([[.15,.1],[.28,.04],[.4,.01],[.7,0],[.9,.01],[.98,0],[1.03,-.012],[1.06,.03]])}
  const F=[nose-.2,nose+.5],B=[tail-.42,tail+.2]
  S.dress={
    grille:{sd:polyd([[0,.3],[.42,.3],[.5,.52],[0,.52]],.02),c:[.2,.41],bezel:5,bars:[.33,.49,5,y=>.42+.36*(y-.3)]},
    holes:[{sd:polyd([[0,.6],[.355,.6],[.375,.655],[0,.655]],.008),c:[.15,.627],bezel:5,inset:.005,wid:.007},
      {sd:polyd([[.58,.29],[.74,.29],[.77,.4],[.6,.39]],.01),c:[.67,.34],bezel:2,fins:[.6,.72,4,.3,.385]}],
    lamps:{sd:polyd([[.39,.615],[.74,.625],[.8,.69],[.41,.685]],.008),c:[.6,.655],drl:lineXY([.41,.676],[.78,.684],20),
      proj:[[.52,.65,.022],[.62,.652,.022]],amber:lineXY([.45,.626],[.72,.634],12),coppe:[.046,.0235]},
    plate:.42,badge:.627,
    // Ends where the tail starts to turn into the flank: projected any further
    // round the corner, the outline runs along the side in a torn sliver.
    rear:{lamps:{sd:polyd([[.42,.865],[.795,.86],[.815,.94],[.46,.95]],.008),c:[.62,.9],bars:[[[0,.907],[.44,.907],.0035]],
        guides:[[[.48,.918],[.785,.912]],[[.5,.888],[.775,.884]]],blades:[[[.58,.87],[.585,.942]],[[.7,.868],[.705,.94]]]},
      plate:.6,badge:.98,pipes:[[.5,.3,.03]],fins:[]}
  }
  const d=S.dress
  S.recesses=[
    {axis:'-z',z:F,sd:d.grille.sd,depth:.05,e:.012,mat:19,c:[0,.41]},
    {axis:'-z',z:F,sd:d.holes[0].sd,depth:.03,e:.008,mat:19,c:[0,.627],wall:5},
    {axis:'-z',z:F,sd:d.holes[1].sd,depth:.035,e:.01,mat:19,c:[.67,.34]},
    {axis:'-z',z:F,sd:d.lamps.sd,depth:.028,e:.008,mat:2,c:[.6,.655]},
    {axis:'z',z:B,sd:d.rear.lamps.sd,depth:.01,e:.006,mat:8,c:[.62,.9],floor:8},
    {axis:'z',z:B,sd:polyd([[0,.9],[.44,.9],[.44,.914],[0,.914]],.003),depth:.006,e:.004,mat:7,c:[0,.907],floor:7},
    {axis:'z',z:B,sd:polyd([[0,.26],[.62,.26],[.66,.36],[0,.36]],.012),depth:.02,e:.01,mat:2,c:[0,.31],floor:2},
    {axis:'z',z:B,sd:polyd([[0,.52],[.19,.52],[.19,.68],[0,.68]],.012),depth:.012,e:.008,c:[0,.6],wall:0,floor:0},
    ...(VIA?[[.1,.87],[.82,.87]]:[[-.15,.87],[.88,.9]]).map(([z,y])=>({axis:'x',z:[z-.15,z+(z<.5?.15:.12)],sd:rrect(z,y,.072,.013,.012),depth:.009,e:.006,mat:2,c:[z,y],facing:n=>(abs(n[0])-.6)*4})),
  ]
  return S
}
export function sedan({trooper=false,lite=false}={}){
  const S=sedanSpec()
  const mesh=new Mesh()
  const body=skin(mesh,S,{density:lite?.54:1,mats:skinMats(S)})
  insets(mesh,S,body,lite)
  const P=probes(mesh,body)
  dressFront(mesh,S,P,lite,S.dress)
  dressRear(mesh,S,P,lite,S.dress.rear)
  pulls(mesh,S,P,VIA&&lite?[.1,.82]:[-.15,.88],S.belt(0)-.08,trooper?2:0)
  const mir=doorMirrors(mesh,S,P,{z:-.74,y:S.belt(-.74)+.07,body:trooper?2:0})
  wipers(mesh,S,.62)
  const za=VIA&&lite?.74:1.25,ya=S.top(za);rbox(mesh,[0,ya+.026,za],[.024,.028,.065],2,{e:.6,ey:.7,seg:[14,10],rot:[-.25,0,0]})
  if(trooper){
    // Push bar, roof light bar, A-pillar spotlight, trunk antenna.
    const nose=S.nose
    for(const s of [-1,1]){
      tube(mesh,[s*.34,.22,nose-.14],[s*.34,.74,nose-.14],.026,2,{seg:10})
      tube(mesh,[s*.34,.35,nose-.14],[s*.34,.35,nose+.14],.022,2,{seg:10})
    }
    tube(mesh,[-.36,.72,nose-.14],[.36,.72,nose-.14],.024,2,{seg:10})
    tube(mesh,[-.36,.48,nose-.145],[.36,.48,nose-.145],.024,2,{seg:10})
    const zb=.05,yb=S.top(zb)
    rbox(mesh,[0,yb+.035,zb],[.62,.035,.13],2,{e:.22,seg:[20,8]})
    for(let k=0;k<8;k++){const x=-.546+k*.156;rbox(mesh,[x,yb+.085,zb],[.07,.03,.115],x<0?7:12,{e:.22,seg:[10,6]})}
    for(const s of [-1,1])rbox(mesh,[s*.48,yb+.004,zb],[.05,.01,.1],2,{e:.3,seg:[8,4]})
    tube(mesh,[-.86,S.belt(-.7)+.06,-.75],[-.86,S.belt(-.7)+.1,-.75],.012,2,{seg:8})
    rbox(mesh,[-.86,S.belt(-.7)+.13,-.77],[.05,.04,.06],5,{e:1,seg:[12,8]})
    tube(mesh,[.1,S.top(2.0),2.0],[.1,S.top(2.0)+.45,2.06],[.006,.002],2,{seg:6})
  }
  const track=.8,width=.235,rim=trooper?.216:.241
  const wm=wheel({R:S.R,rim,width,style:trooper?(VIA&&lite?'acciaio':'steel'):VIA&&lite?'lega':'multi',spokes:trooper?8:10,lite})
  skinFinish(mesh,wm,{axles:S.axles,track,R:S.R},body)
  const shapes=skinShapes(mesh,S,mir,{roof:1.44,lip:.76,hatch:1.0})
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.tail],shapes,
    rim:[rim,width/2,trooper?8:10],stripe:trooper?[.74,-.15]:null,calipers:trooper&&.8}
}

// ------------------------------------------------------------------ inserts
// Clean openings over the recesses: a wall ring from the rim down to the
// floor and a floor patch, both following the analytic recess just proud of
// the body's own (lattice) cavity, so outlines stay crisp at any density.
// Feature fields: c [u,v] a point well inside, wall/floor materials.
function insets(mesh,S,body,lite){
  const G=prober(body.ghost)
  // The lip takes the finish it lies on: paint above, cladding below.
  const skinOf=prober(mesh,body.from,body.to)
  const castSkin={'-z':(a,b)=>skinOf(2,a,b,1),'z':(a,b)=>skinOf(2,a,b,-1),'x':(a,b)=>skinOf(0,b,a,-1),'y':(a,b)=>skinOf(1,a,b,-1)}
  const cast={'-z':(a,b)=>G(2,a,b,1),'z':(a,b)=>G(2,a,b,-1),'x':(a,b)=>G(0,b,a,-1),'y':(a,b)=>G(1,a,b,-1)}
  for(const f of S.recesses){
    if(f.add||!f.c)continue
    const e=f.e??.008,depth=f.depth,disp=t=>depth*(1-smoothstep(-e,0,t))
    const sd=f.axis==='x'?f.sd:(u,v)=>f.sd(abs(u),v)
    // A ray that passes the corner of the tail lands on the front door: the lip
    // of the lamp then ran across the side windows. Only hits near the opening count.
    const probe=(a,b)=>{const h=cast[f.axis](a,b);return h&&f.z&&(h.p[2]<f.z[0]-.02||h.p[2]>f.z[1]+.02)?null:h}
    const [cu,cv]=f.c,n=f.n??(lite?72:88)
    const rad=(dx,dy,t)=>{let lo=0,hi=1.6;for(let it=0;it<36;it++){const m=(lo+hi)/2;sd(cu+dx*m,cv+dy*m)<t?lo=m:hi=m}return lo}
    const lip=f.lip??.0012,lw=max(.006,f.lipW??.02),wallM=f.wall??2,floorM=f.floor??f.mat??19,lipM=f.lipMat??0
    // Rays spread evenly along the outline, with more of them in its corners.
    // Spread by angle, a lamp ten times as long as it is tall gets them all on
    // its flanks and loses its tips.
    const turnAt=(()=>{
      const M=1440,pt=[],w=[0]
      for(let k=0;k<=M;k++){const q=2*PI*k/M,r=rad(cos(q),sin(q),0);pt.push([cos(q)*r,sin(q)*r])}
      for(let k=1;k<=M;k++){
        const a=pt[k-1],b=pt[k],c=pt[k<M?k+1:1],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]]
        w.push(w[k-1]+hypot(...u)+.035*abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])))
      }
      const at=[]
      for(let i=0,k=0;i<n;i++){const s=w[M]*i/n;while(w[k+1]<s)k++;at.push(2*PI*(k+(s-w[k])/max(1e-9,w[k+1]-w[k]))/M)}
      return i=>at[i%n]
    })()
    // Lamps sit in a thin black seal; the rest of a lip is paint, or cladding.
    const seal=(VIA||!lite)&&[S.dress?.lamps?.sd,S.dress?.rear?.lamps?.sd,S.lamp,S.tailLamp].includes(f.sd)
    const ring=h=>!h?lipM:!VIA?h.mat:h.mat===18?18:h.mat===2&&h.p[1]<S.bot(h.p[2])+(abs(h.p[0])<.5?.045:.02)?2:0
    const others=VIA||!lite?S.recesses.filter(g=>g!==f&&g.c&&!g.add&&g.axis===f.axis):[]
    const NF=lite?3:5,rows=[{t:lw,o:.0005,m:lipM},{t:lw*.6,o:.0007,m:lipM},{t:lw*.25,o:.0008,m:lipM},{t:.0025,o:.0009,m:lipM}]
    for(const t of [.001,0,-e*.2,-e*.45,-e*.7,-e,-e-.002])rows.push({t,o:lip,d:disp(t),m:wallM})
    const nw=rows.length
    for(let k=1;k<=NF;k++)rows.push({t:-e-.002,v:k===NF?.012:1-k/(NF+.35),o:lip,d:depth,m:floorM,floor:true}) // down to a point: a gap in the middle shows the paint inside
    const grid=[],around=[]
    let ok=true
    for(let i=0;i<n;i++){
      const q=turnAt(i),dx=cos(q),dy=sin(q),col=[],rEdge=rad(dx,dy,-e-.002)
      let room=1
      for(const g of others)for(let k=1;k<=12;k++){const r=rad(dx,dy,lw*k/12);if(g.sd(abs(cu+dx*r),cv+dy*r)<.0015){room=min(room,(k-1)/12);break}}
      const giro=rad(dx,dy,lw+.004);around.push(ring(castSkin[f.axis](cu+dx*giro,cv+dy*giro)))
      for(const r of rows){
        const m=r.floor?rEdge*r.v:rad(dx,dy,room<1&&r.t>.0025?mix(.0025,r.t,room):r.t)
        let mm=m,h=probe(cu+dx*mm,cv+dy*mm)
        // Off the body's silhouette: pull the point in until it lands.
        for(let it=0;!h&&it<12;it++){mm*=.9;h=probe(cu+dx*mm,cv+dy*mm)}
        if(!h){ok=false;break}
        // Lip offset along the surface normal, depth straight along the axis.
        const A=f.axis==='-z'?[0,0,-1]:f.axis==='z'?[0,0,1]:f.axis==='y'?[0,1,0]:[Math.sign(h.p[0])||1,0,0]
        col.push(h.p.map((x,j)=>x+h.n[j]*r.o-A[j]*(r.d??0)))
      }
      if(!ok)break
      grid.push(col)
    }
    if(!ok){console.warn('inset failed',f.axis,f.c);continue}
    const nv=rows.length-1
    const matQ=(u,v)=>{const k=Math.min(nv,Math.floor(v*nv+1e-6)+1);if(seal&&k===3)return 2;return k<4&&around.length&&!f.lipMat?around[Math.floor(u*n+1e-6)%n]:rows[k].m}
    // Orientation: the floor normal must face out of the body.
    const mid=grid[0][nw+1],h0=probe(f.c[0],f.c[1])
    const a=grid[1][nw+1],b=grid[0][nw+2]
    const nn=cross3(sub3(a,mid),sub3(b,mid)),flip=h0?dot3(nn,h0.n)<0:false
    const copies=(f.axis==='x'||cu>1e-6)?[1,-1]:[1]
    for(const s of copies)psurf(mesh,n,nv,(u,v)=>{
      const p=grid[Math.round(u*n)%n][Math.round(v*nv)]
      return [s*p[0],p[1],p[2]]
    },matQ,{flip:s<0?!flip:flip})
  }
}
const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// ------------------------------------------------------------------ assembly
// Shared build for the skin classes: body, openings, dress, handles,
// mirrors, wipers, then the class's own extras, wheels and AO.
function assemble(S,lite,o){
  const mesh=new Mesh()
  const body=skin(mesh,S,{density:lite?o.lite??.66:1,mats:skinMats(S)})
  insets(mesh,S,body,lite)
  const P=probes(mesh,body)
  dressFront(mesh,S,P,lite,S.dress)
  dressRear(mesh,S,P,lite,S.dress.rear)
  pulls(mesh,S,P,o.handles,o.handleY??S.belt(0)-.08,o.handleMat??0)
  const mz=o.mirrorZ
  const mir=(o.basso?specchietto:doorMirrors)(mesh,S,P,{z:mz,y:S.belt(mz)+.07,body:o.mirrorMat??0,...o.mirror})
  wipers(mesh,S,o.wiper??.62)
  o.extra?.(mesh,P)
  const wm=wheel({R:S.R,rim:o.rim,width:o.width,style:VIA&&lite?(o.style==='alloy'?'truck':'lega'):o.style??'multi',spokes:o.spokes??10,lite})
  skinFinish(mesh,wm,{axles:S.axles,track:o.track,R:S.R},body)
  const shapes=skinShapes(mesh,S,mir,o.shape)
  return {body:mesh,wheel:wm,header:[o.track,o.RR??S.R,o.RF??S.R,S.axles[1],S.axles[0],S.tail],shapes,
    rim:[o.rim,o.width/2,o.spokes??10],stripe:o.stripe??null}
}
// Tailgate / hatch shut line drawn on the end face as a dark groove.
function rearShut(mesh,P,pts){if(!VIA)strip(mesh,P.rear,pts,barProf(.004,.0022),2,{o:-.0025})}

// ------------------------------------------------------------------ crossover
// Compact two-box crossover (Seneca): high hood and belt, upright face with a
// big studded grille between slim lamps, black wheel-arch cladding, floating
// roof (blacked pillars), roof rails, near-vertical hatch over a wide tailgate.
// 4.62 x 1.85 x 1.66 m, 2.64 m wheelbase. big: Summit GTS (3.02 m, wider,
// lower, 21" wheels, quad pipes) on the same lines.
export function crossoverSpec(big,lite=false){
  const k=big?1.06:1
  const nose=big?-2.46:-2.25,tail=big?2.479:2.37,R=big?.382:.362
  const axles=big?[-1.5,1.52]:[-1.34,1.3]
  const hi=big?-.05:0,wd=big?.03:0
  const S={nose,tail,axles,R,arch:big&&!lite?[R+.044,R+.05]:[R+.06,R+.06],archY:big&&!lite?[R,R+.006]:[R+.012,R+.012],tub:.66,trim:2,clad:!big,
    step:.032,endStep:.015,rows:{below:9,above:9,shoulder:7,glass:6,pillar:3,roof:11},endF:{len:.52,n:2.8},endR:{len:.4,n:3.1}}
  const [a0,a1]=axles
  S.W=curve([[nose,.85+wd],[a0-.5,.9+wd],[a0,.918+wd],[0,.915+wd],[a1,.925+wd],[a1+.5,.91+wd],[tail,.87+wd]])
  S.bot=curve([[nose,.3],[a0-.55,.28],[a0-.3,.25],[a1+.3,.25],[a1+.6,.33],[tail,.42]])
  S.yM=curve([[nose,.62],[0,.72],[tail,.78]])
  // Beltline rising toward the tail, a roof that falls away behind the
  // B-pillar into a raked hatch under the spoiler.
  S.belt=curve([[nose,.9+hi],[a0-.3,.95+hi],[-.95,.985+hi],[0,1.025+hi],[1.0,1.075+hi],[a1+.35,1.12+hi],[tail,1.12+hi]])
  const rT=1.66+hi*1.2
  S.top=curve([[nose,.99+hi],[a0-.4,1.04+hi],[a0+.2,1.075+hi],[-.95,1.095+hi],[-.88,1.11+hi],[-.62,1.31+hi],[-.36,1.5+hi*1.1],[-.14,1.61+hi*1.15],
    [.15,rT-.004],[.5,rT],[1.1,rT-.025],[1.6,rT-.06],[tail-.45,rT-.1],[tail-.38,rT-.14],[tail-.27,1.42+hi],[tail-.15,1.22+hi],[tail,1.16+hi]])
  S.shH=.1;S.shW=.065;S.tuck=.07;S.lean=.05;S.crown=.06;S.tumble=.24;S.glassBow=.014
  // The glasshouse narrows toward the tail (plan taper of the roof).
  S.ins=z=>mix(.045,.09,smoothstep(-.3,tail-.4,z))
  // Shoulder line, a sculpted lower door scallop and a rising crease
  // over it from the front door to the rear arch.
  S.tents=[{y:curve([[nose,.85],[0,.925],[tail,.99]]),d:.007,w:.14,r:.003},{y:.55,d:-.022,w:.15,r:.02,z:[a0+.35,a0+.5,a1-.5,a1-.35]},
    {y:curve([[a0,.64],[a1,.75]]),d:.008,w:.05,r:.002,z:[a0+.4,a0+.55,a1-.5,a1-.38]}]
  S.flare=[{d:.016,r0:.02,r1:.3,y1:.88,fy:.12},{d:.02,r0:.02,r1:.34,y1:.95,fy:.14}]
  S.cowl=-.88;S.wsTop=-.14;S.roofEnd=tail-.45;S.deck=tail-.15;S.backEnd=tail-.15;S.pillarS=.1
  const b=big?.12:.08
  S.windows=[[-.8,b-.06],[b+.04,a1-.42],[a1-.36,tail-.66]];S.black=[[b-.06,b+.04],[a1-.42,a1-.36]]
  S.pillar=2;S.roofMat=big?2:0;if(big)S.fugaDa=-1.29
  S.slants=[[b-.06,-.1,.1],[b+.04,-.1,.1],[tail-.66,-.55,.25]]
  const door=z=>S.belt(z)-.004
  S.gaps=[{z:-.95,y0:S.bot(-.95)+.12,y1:door,part:'side'},{z:b-.01,y0:S.bot(0)+.12,y1:door,part:'side'},{z:a1-.44,y0:S.bot(.8)+.12,y1:door,part:'side'}]
  S.features=[S.cowl,S.wsTop,S.roofEnd,S.deck,...S.windows.flat()]
  S.creases=[S.cowl]
  if(!big)S.cladRows=3
  else{S.rocker=.07;S.rockerMat=2}
  S.noseZ={zone:.55,bow:.03,f:poly([[.22,.17],[.3,.09],[.38,.04],[.46,.01],[.6,0],[.74,-.004],[.8,0],[.86,.03],[.9,.075],[.96,.15],[1.02,.24]],.01)}
  S.tailZ={zone:.42,bow:.025,f:poly([[.2,.16],[.3,.08],[.42,.03],[.5,0],[.64,0],[.68,.018],[.9,.028],[1.1,.06],[1.2,.13]],.008)}
  const F=[nose-.2,nose+.5],B=[tail-.42,tail+.2]
  // Face: slim lamps high under the bonnet edge, a tapered grille between
  // and below them, a bumper with a central intake, corner fog pods and a
  // satin skid plate.
  const gr=polyd([[0,.5],[.34,.5],[.43,.775],[0,.775]],.03)
  S.dress={
    grille:{sd:gr,c:[.2,.64],bars:[.535,.745,6,y=>.34+.33*(y-.5)],barMat:2,depth:.014,thick:.005,bezel:big?2:5,wid:.008},
    holes:[{sd:polyd([[.0,.34],[.32,.34],[.36,.45],[0,.45]],.02),c:[.15,.395],fins:[.04,.32,7,.355,.44]},
      {sd:polyd([[.54,.37],[.7,.38],[.73,.48],[.56,.47]],.015),c:[.635,.425],bezel:2}],
    // Both lamps end where the end panel turns into the flank; projected
    // further round, the skin tears along the outline.
    lamps:{sd:polyd([[.44,.79],[.76,.804],[.805,.873],[.46,.865]],.01),c:[.64,.835],drl:lineXY([.47,.856],[.79,.864],20),
      proj:lite?[[.56,.828,.022],[.66,.83,.022],[.76,.833,.02]]:[[.53,.831,.0205],[.622,.834,.0205],[.714,.838,.0205]],piena:true,coppe:lite?null:[.041,.0225],amber:lineXY([.5,.8],[.76,.81],12)},
    plate:.43,badge:.66,
    rear:{lamps:{sd:polyd([[.5,.97],[.785,.978],[.805,1.068],[.52,1.06]],.01),c:[.66,1.02],bars:[[[0,1.03],[.5,1.03],.0035]],blocks:[[.6,.5,.05,.01,7]],
        guides:[[[.54,1.045],[.78,1.05]],[[.55,1.0],[.77,1.004]]],blades:[[[.64,.98],[.645,1.06]],[[.74,.982],[.745,1.062]]]},
      plate:.76,badge:.9,pipes:big?[[.42,.36,.034],[.56,.36,.034]]:[],fins:[]}
  }
  if(big)S.dress.rear.pipeOut=-.052
  const d=S.dress
  S.recesses=[
    {axis:'-z',z:F,sd:gr,depth:.06,e:.014,mat:19,c:[0,.64]},
    {axis:'-z',z:F,sd:d.holes[0].sd,depth:.04,e:.012,mat:19,c:[0,.395]},
    {axis:'-z',z:F,sd:d.holes[1].sd,depth:.035,e:.01,mat:2,c:[.635,.425]},
    {axis:'-z',z:F,sd:d.lamps.sd,depth:.03,e:.008,mat:2,c:[.64,.835]},
    {axis:'z',z:B,sd:d.rear.lamps.sd,depth:.012,e:.006,mat:8,c:[.66,1.02],floor:8},
    {axis:'z',z:B,sd:polyd([[0,1.022],[.5,1.022],[.5,1.038],[0,1.038]],.003),depth:.006,e:.004,mat:7,c:[0,1.03],floor:7},
    {axis:'z',z:B,sd:polyd([[0,.68],[.19,.68],[.19,.84],[0,.84]],.012),depth:.014,e:.008,c:[0,.76],wall:0,floor:0},
    {axis:'z',z:B,sd:polyd([[0,.44],[.7,.44],[.76,.56],[0,.56]],.015),depth:.02,e:.01,mat:big?2:18,c:[0,.5],floor:big?2:18,wall:big?2:18},
  ]
  return S
}
export function crossover({big=false,lite=false}={}){
  const S=crossoverSpec(big,lite),a1=S.axles[1]
  return assemble(S,lite,{
    handles:VIA&&lite?[big?-.06:-.1,big?.98:.76]:[-.2,.82],handleY:S.belt(0)-.07,mirrorZ:-.72,...(big?{basso:true,mirror:{w:.12,h:.071,d:.074,out:.065}}:{}),wiper:.62,
    track:big?.903:.81,width:big?.26:.235,rim:big?.27:.24,style:big||VIA&&lite?'multi':'twin',spokes:big||VIA&&lite?10:5,
    RR:S.R,RF:big?.37:S.R,lite:.54,
    shape:{roof:1.66,lip:.9,hatch:1.14},
    extra:(mesh,P)=>{
      roofRails(mesh,S,P,-.2,a1+.45,.6,big?2:4)
      // Satin skid plate under the intake, fog lamps in the corner pods.
      strip(mesh,P.front,lineXY([0,.315],[.46,.315],lite?8:18),[[-.03,-.022],[.008,-.022],[.012,-.016],[.012,.016],[.008,.022],[-.03,.022]],4,{o:-.004})
      for(const s of [-1,1]){const h=P.front(s*.635,.425);if(h){rbox(mesh,[s*.635,.425,h.p[2]+.022],[.036,.022,.01],5,{e:1,seg:[14,8]});rbox(mesh,[s*.635,.425,h.p[2]+.014],[.028,.016,.006],1,{e:1,seg:[14,8]})}}
      const za=a1+.2,hf=P.top(0,za);if(hf)rbox(mesh,[0,hf.p[1]+.026,za],[.024,.028,.065],2,{e:.6,ey:.7,seg:[14,10],rot:[-.25,0,0]})
      // Valance under the bumper: it closes the slope of the floor pan, the
      // four pipes come through it and end flush with the bumper's edge.
      if(big){
        paraurti(mesh,{X:.7,Z:2.386,r:.09,back:.27,y:.36,dir:1},[[-.42,-.084],[-.030,-.062],[-.012,-.058],[-.002,-.048],[.004,.02],[.0,.046],[-.06,.050]],2)
        for(const x of [.42,.56])for(const s of [-1,1])tube(mesh,[s*x,.36,2.36],[s*x,.36,2.3945],.042,3,{seg:lite?12:24})
        for(const x of [0,.09,.18,.27])for(const s of x?[-1,1]:[1])rbox(mesh,[s*x,.338,2.374],[.005,.034,.05],2,{e:.3,seg:[6,4]})
      }
      // Hatch: roof spoiler over the backlight, wiper, shut lines.
      const zs=S.roofEnd,ys=S.top(zs)
      rbox(mesh,[0,ys+.012,zs+.03],[.66,.016,.09],big?2:0,{e:.5,ey:.6,seg:[24,8]})
      tube(mesh,[0,S.top(S.tail-.22)+.01,S.tail-.2],[.28,S.top(S.tail-.27)+.02,S.tail-.27],.006,2,{seg:6})
      rearShut(mesh,P,[[.62,1.12],[.64,.95],[.66,.64],[.4,.62],[0,.62]])
      rearShut(mesh,P,[[-.62,1.12],[-.64,.95],[-.66,.64],[-.4,.62],[0,.62]].map(([x,y])=>[x,y]))
    }})
}

// ------------------------------------------------------------------ pickup
// Full-size crew-cab pickup (Ironwood 1500): tall square face with a big
// grille spanning the lamps, power-dome hood, crisp shoulder from lamps to
// tail, crew cab with vertical back, 5.6 ft bed with rail caps and a tub
// liner, tailgate with a spoiler lip and handle. 5.88 x 2.03 x 1.96 m.
// sport: Granite TR — black grille and trim, fender flares, hood scoop.
export function pickupSpec(sport){const S=pickupBase(sport);return VIA?pickupVero(S,sport):S}
function pickupBase(sport){
  // Tall stance: 42 cm sills, a 1.32 m bonnet nose and a 1.4 m belt.
  const nose=-2.96,tail=2.92,R=sport?.43:.42,axles=[-1.95,1.75],[a0,a1]=axles
  const S={nose,tail,axles,R,arch:[R+.06,R+.06],archY:[R+.015,R+.015],tub:.7,trim:2,clad:sport,
    step:.036,endStep:.016,rows:{below:9,above:9,shoulder:6,glass:6,pillar:3,roof:10},endF:{len:.4,n:3.4},endR:{len:.3,n:3.6}}
  const w=sport?.03:0
  S.W=curve([[nose,.94+w],[a0-.55,.99+w],[a0,1.0+w],[0,.99],[a1,1.0+w],[tail,.99]])
  S.bot=curve([[nose,.5],[a0-.6,.44],[a0-.35,.42],[a1+.4,.42],[a1+.7,.48],[tail,.58]])
  S.yM=curve([[nose,.86],[0,.98],[tail,.98]])
  S.belt=curve([[nose,1.32],[a0,1.36],[-1.2,1.37],[0,1.39],[1.06,1.41],[tail,1.42]])
  const rT=1.985
  S.top=curve([[nose,1.41],[a0,1.47],[-1.4,1.49],[-1.27,1.49],[-1.2,1.51],[-.98,1.69],[-.76,1.86],[-.6,1.945],[-.3,rT],[.8,rT-.005],
    [.95,rT-.02],[1.025,1.91],[1.05,1.47],[1.08,1.445],[1.2,1.44],[tail-.1,1.44],[tail,1.435]])
  S.shH=.1;S.shW=.06;S.tuck=.07;S.lean=.03;S.ins=.07;S.crown=.05;S.tumble=.17;S.glassBow=.01
  S.lidP=4
  // Shoulder line lamp to tail, a scallop low on the doors, squared wheel
  // flares pushed out of the wings and the bed sides.
  S.tents=[{y:curve([[nose,1.14],[0,1.2],[tail,1.22]]),d:.008,w:.16,r:.004},{y:.8,d:-.016,w:.18,r:.03,z:[a0+.5,a0+.6,a1-.6,a1-.5]}]
  S.flare=sport?[{d:.05,r0:.02,r1:.38,y1:1.4,fy:.2},{d:.05,r0:.02,r1:.38,y1:1.4,fy:.2}]
    :[{d:.04,r0:.02,r1:.36,sy:.8,y1:1.4,fy:.2},{d:.04,r0:.02,r1:.36,sy:.8,y1:1.4,fy:.2}]
  S.cowl=-1.21;S.wsTop=-.56;S.roofEnd=1.0;S.deck=1.04;S.backEnd=1.04;S.pillarS=.1;S.backlight=false;S.ghRamp=.05
  S.windows=[[-1.12,-.03],[.07,.94]];S.black=[[-.03,.07]]
  S.pillar=0
  S.slants=[[-.03,-.06,.1],[.07,-.06,.1],[.94,-.1,.1]]
  const door=z=>S.belt(z)-.004
  S.gaps=[{z:-1.26,y0:S.bot(-1)+.14,y1:door,part:'side'},{z:.02,y0:S.bot(0)+.14,y1:door,part:'side'},{z:1.0,y0:S.bot(1)+.14,y1:door,part:'side'},
    {z:1.12,y0:S.bot(1.1)+.1,y1:2,part:'side'}]
  S.features=[S.cowl,S.wsTop,S.roofEnd,S.deck,1.06,...S.windows.flat(),1.12]
  S.creases=[S.cowl,S.roofEnd,S.deck]
  if(sport)S.cladRows=3
  else{S.rocker=.06;S.rockerMat=2}
  S.noseZ={zone:.45,bow:.02,f:poly([[.38,.16],[.48,.06],[.58,.02],[.68,0],[1.2,-.006],[1.3,0],[1.36,.02],[1.42,.06]],.01)}
  S.tailZ={zone:.32,bow:.02,f:poly([[.38,.12],[.5,.05],[.6,.02],[.68,0],[.74,0],[.76,.01],[1.03,.016],[1.08,.008],[1.33,.012],[1.38,0],[1.42,.04]],.006)}
  const F=[nose-.2,nose+.5],B=[tail-.36,tail+.2]
  const gr=polyd([[0,.8],[.54,.8],[.57,1.24],[0,1.24]],.03)
  S.dress={
    grille:{sd:gr,c:[.3,1.02],bars:sport?null:[.86,1.18,5,y=>.55+.06*(y-.8)],
      studs:sport?{x0:0,x1:.56,y0:.84,y1:1.2,dx:.06,dy:.045,r:.013}:null,barMat:sport?2:5,depth:.016,thick:.007,bezel:sport?2:5,wid:.012},
    holes:[{sd:polyd([[0,.54],[.42,.54],[.46,.67],[0,.67]],.02),c:[.2,.605],fins:[.05,.4,6,.555,.655]},
      {sd:polyd([[.64,.56],[.84,.58],[.86,.68],[.66,.68]],.015),c:[.75,.62],bezel:2}],
    lamps:{sd:polyd([[.6,1.04],[.88,1.07],[.92,1.25],[.61,1.25]],.014),c:[.75,1.16],drl:lineXY([.62,1.08],[.9,1.11],18),
      proj:[[.681,1.158,.032],[.79,1.163,.03]],piena:sport,amber:lineXY([.63,1.237],[.89,1.237],12),
      coppe:[.052,.066],coste:[[.856,1.165,.062],[.867,1.166,.062],[.878,1.167,.06],[.889,1.168,.058]]},
    plate:.605,badge:sport?null:1.03,
    // Tall tail lamp units on the bed corners: red lens, light guides, a
    // white reversing lamp in the middle.
    rear:{lamps:{sd:polyd([[.75,.88],[.9,.88],[.9,1.3],[.76,1.3]],.016),c:[.825,1.09],bars:[],
        blocks:[[.83,1.03,.045,.035,10]],guides:[[[.78,1.25],[.88,1.25]],[[.78,1.2],[.88,1.2]],[[.78,.93],[.88,.93]]],blades:[[[.78,1.11],[.88,1.11]],[[.78,.97],[.88,.97]]]},
      plate:null,badge:1.2,pipes:[[.6,.48,.045]],pipeOut:-.04,fins:[]}
  }
  const d=S.dress
  S.recesses=[
    {axis:'-z',z:F,sd:gr,depth:.07,e:.016,mat:19,c:[0,1.02]},
    {axis:'-z',z:F,sd:d.holes[0].sd,depth:.04,e:.012,mat:19,c:[0,.605]},
    {axis:'-z',z:F,sd:d.holes[1].sd,depth:.03,e:.01,mat:2,c:[.75,.62]},
    {axis:'-z',z:F,sd:d.lamps.sd,depth:.03,e:.008,mat:2,c:[.75,1.16]},
    {axis:'z',z:B,sd:d.rear.lamps.sd,depth:.014,e:.006,mat:8,c:[.825,1.09],floor:8},
    {axis:'z',z:B,sd:polyd([[0,1.25],[.11,1.25],[.11,1.3],[0,1.3]],.012),depth:.018,e:.008,mat:2,c:[0,1.275],floor:2},
    // Bed: a tub sunk into the deck behind the cab, liner floor.
    {axis:'y',z:[1.1,tail+.1],sd:polyd([[0,1.2],[.83,1.2],[.83,tail-.12],[0,tail-.12]],.02),depth:.5,e:.03,mat:3,c:[0,2.05],wall:0,floor:3,n:56,facing:n=>(n[1]-.85)*8},
  ]
  if(sport)S.recesses.push({axis:'y',z:[-2.4,-1.2],sd:polyd([[0,-2.2],[.22,-2.18],[.24,-1.6],[0,-1.6]],.03),depth:-.04,e:.03,add:true})
  else S.recesses.push({axis:'y',z:[-2.6,-1.3],sd:polyd([[0,-2.5],[.36,-2.48],[.4,-1.5],[0,-1.5]],.1),depth:-.022,e:.14,add:true,facing:n=>(n[1]-.5)*4})
  return S
}
// The same truck for the real roads (-via). Seen from ten metres the older one
// was a balloon: sides and shoulders in one soft curve, flares as wide as the
// doors, chrome sausages for bumpers, side glass to the very corner of the cab.
// What a real half-ton shows: flat sides between two hard creases, a narrow lip
// round openings that leave a hand of air over the tyre, a thick post at the
// back of the cab, corners of the bed with a small radius, bumpers as sheet metal.
function pickupVero(S,sport){
  const {nose,tail,axles:[a0,a1],R}=S
  S.arch=[R+.072,R+.078];S.archY=[R+.03,R+.034]
  S.W=curve([[nose,.945],[a0-.62,.985],[a0,.995],[-.9,.985],[.9,.985],[a1,.995],[tail,.985]])
  S.bot=curve([[nose,.5],[a0-.6,.46],[a0-.35,.45],[a1+.4,.45],[a1+.75,.53],[tail,.6]])
  S.endF={len:.34,n:4};S.endR={len:.15,n:3.4}
  S.shH=.062;S.shW=.04;S.tuck=.045;S.tuckP=2.6;S.lean=.016;S.crown=.042;S.tumble=.235;S.ins=.06
  S.tents=[{y:curve([[nose,1.13],[0,1.19],[tail,1.225]]),d:.013,w:.105,r:.002},
    {y:curve([[a0,.735],[a1,.775]]),d:-.02,w:.12,r:.006,z:[a0+.5,a0+.62,a1-.62,a1-.5]}]
  S.flare=[0,1].map(()=>sport?{d:.05,r0:.02,r1:.15,y1:1.36,fy:.2}:{d:.026,r0:.006,r1:.1,sy:.86,y1:1.3,fy:.16})
  S.windows=[[-1.12,-.055],[.065,.79]];S.black=[[-.055,.065]]
  S.slants=[[-.055,-.05,.1],[.065,-.05,.1],[.79,-.13,.14]]
  S.features=[S.cowl,S.wsTop,S.roofEnd,S.deck,1.06,...S.windows.flat(),1.12]
  S.rows={below:11,above:10,shoulder:6,glass:6,pillar:3,roof:10}
  // No small openings under the grille: the bumper is there. A pressed field
  // in the lower half of the tailgate.
  S.dress.holes=[];S.dress.rear.pipes=[]
  S.recesses=S.recesses.filter(f=>!(f.c&&f.axis==='-z'&&f.c[1]<.7))
  S.recesses.push({axis:'z',z:[tail-.3,tail+.2],sd:rrect(0,.9,.6,.11,.03),depth:.012,e:.018,add:true})
  return S
}
// A bumper as a sheet of metal: the profile runs round the corners of the plan
// (half width X, face at Z, corner radius r, returning 'back' metres).
function paraurti(mesh,{X,Z,r,back,y,dir},prof,m){
  const path=[],k=8,add=(x,z,nx,nz)=>path.push({p:[x,y,z],n:[nx,0,nz]})
  add(X,Z-dir*(r+back),1,0)
  for(let i=0;i<=k;i++){const q=PI/2*i/k;add(X-r+r*cos(q),Z-dir*r+dir*r*sin(q),cos(q),dir*sin(q))}
  for(const t of [.6,.2,-.2,-.6])add((X-r)*t,Z+dir*.012*(1-t*t),0,dir)
  for(let i=k;i>=0;i--){const q=PI/2*i/k;add(-X+r-r*cos(q),Z-dir*r+dir*r*sin(q),-cos(q),dir*sin(q))}
  add(-X,Z-dir*(r+back),-1,0)
  sweep(mesh,path,dir>0?prof:prof.map(([o,h])=>[o,-h]),m,{flip:dir<0})
}
// What hangs under a truck, black against the light road behind it.
function sottopianale(mesh,S){
  const a1=S.axles[1],R=S.R
  tube(mesh,[-.78,R,a1],[.78,R,a1],.05,19,{seg:8});rbox(mesh,[.06,R-.01,a1+.02],[.13,.15,.16],19,{e:.85,seg:[10,8]})
  for(const s of [-1,1]){
    rbox(mesh,[s*.56,R+.075,a1],[.032,.022,.62],19,{e:.3,seg:[8,6]});rbox(mesh,[s*.45,.53,.55],[.035,.055,2.25],19,{e:.2,seg:[8,4]})
    tube(mesh,[s*.62,R-.02,a1+.03],[s*.5,R+.36,a1+.22],.03,19,{seg:6})
  }
  rbox(mesh,[0,.47,2.4],[.37,.1,.37],6,{e:1,ey:.45,seg:[18,8]});rbox(mesh,[0,.4,2.4],[.2,.035,.2],19,{e:1,ey:.5,seg:[14,6]})
  tube(mesh,[.4,.44,.6],[.66,.44,2.45],.04,19,{seg:7});tube(mesh,[.66,.44,2.45],[.83,.42,2.62],.036,4,{seg:9});tube(mesh,[.826,.42,2.616],[.834,.42,2.624],.03,19,{seg:9})
}
// Front suspension, sump and skid plate: they stand between the front wheels,
// where the light road would show through.
function avantreno(mesh,S){
  const a0=S.axles[0],R=S.R
  rbox(mesh,[0,.43,a0+.05],[.45,.06,.12],19,{e:.25,seg:[14,6]});rbox(mesh,[.07,.41,a0+.01],[.13,.11,.14],19,{e:.9,seg:[10,8]})
  tube(mesh,[-.78,R,a0],[.78,R,a0],.027,19,{seg:7})
  rbox(mesh,[0,.41,a0-.40],[.43,.018,.27],19,{e:.15,ey:.4,seg:[12,4],rot:[.20,0,0]})
  rbox(mesh,[0,.50,a0+.72],[.19,.10,.55],19,{e:.4,seg:[10,6]})
  for(const s of [-1,1]){
    tube(mesh,[s*.40,.42,a0-.18],[s*.78,.33,a0-.015],.026,19,{seg:6});tube(mesh,[s*.40,.42,a0+.21],[s*.78,.33,a0+.015],.026,19,{seg:6})
    tube(mesh,[s*.68,.38,a0+.03],[s*.58,.86,a0+.05],.046,19,{seg:8});tube(mesh,[s*.30,.40,a0+.17],[s*.76,.40,a0+.13],.014,19,{seg:5})
  }
}
export function pickup({sport=false,lite=false}={}){
  const S=pickupSpec(sport)
  return assemble(S,lite,{
    handles:VIA&&lite?[-.14,.84]:[-.42,.62],handleY:S.belt(0)-.08,handleMat:sport?2:5,mirrorZ:-1.06,mirrorMat:sport?2:0,mirror:VIA?{w:.1,h:.128,d:.055,out:.12,dritto:true}:{w:.14,h:.1,d:.06,out:.1},wiper:.7,
    track:sport?.89:.865,width:sport?.29:.265,rim:sport?.25:.255,style:'alloy',spokes:6,
    RR:sport?.43:S.R,RF:sport?.415:S.R,lite:.54,
    shape:{roof:1.985,lip:1.3,hatch:1.44},
    extra:(mesh,P)=>{
      const tail=S.tail,bm=sport?2:5
      // Back glass on the vertical cab back, third brake lamp above it.
      if(VIA){
        // Nearly as wide as the cab, in a rubber seal, with the slider's two posts.
        rbox(mesh,[0,1.675,1.036],[.675,.18,.008],2,{e:.16,seg:[24,8]});rbox(mesh,[0,1.675,1.04],[.655,.162,.007],1,{e:.16,seg:[24,8]})
        for(const s of [-1,1])rbox(mesh,[s*.235,1.675,1.046],[.009,.158,.004],2,{e:.2,seg:[4,4]})
      }else{
      rbox(mesh,[0,1.7,1.034],[.6,.15,.006],2,{e:.25,seg:[16,8]})
      rbox(mesh,[0,1.7,1.036],[.57,.125,.006],1,{e:.25,seg:[16,8]})
      }
      rbox(mesh,[0,1.875,1.032],[.16,.012,.008],8,{e:.4,seg:[10,4]})
      // Tailgate: shut line, handle, top spoiler cap.
      rearShut(mesh,P,[[.71,1.4],[.715,.7],[.6,.69],[0,.69]])
      rearShut(mesh,P,[[-.71,1.4],[-.715,.7],[-.6,.69],[0,.69]])
      const hh=P.rear(0,1.275);if(hh)rbox(mesh,[0,1.275,hh.p[2]+.004],[.1,.022,.008],bm,{e:.5,seg:[12,6]})
      if(!VIA&&sport){sottopianale(mesh,S);avantreno(mesh,S)}
      if(VIA){
        rbox(mesh,[0,1.445,tail-.03],[.86,.012,.045],2,{e:.5,ey:.6,seg:[24,6]})
        for(const s of [-1,1])rbox(mesh,[s*.91,1.452,2.0],[.075,.01,.86],2,{e:.4,ey:.6,seg:[8,30]})
      }else{
        // Rail caps drawn over the bed sides and the tailgate: they follow the
        // metal and dive into it at their ends. The rails stand on them on feet.
        const cap=[[-.016,-.062],[.004,-.062],[.009,-.055],[.0105,0],[.009,.046],[.003,.054],[-.018,.057]]
        const drape=(pts,prof,s)=>{
          const path=pathOn(P.top,pts),n=path.length-1,m=prof.length-1;if(n<3)return
          const E=[.12,.75,1],end=i=>E[min(i,n+4-i)]??1,on=i=>path[max(0,min(n,i-2))]
          psurf(mesh,n+4,m,(u,v)=>{
            const i=Math.round(u*(n+4)),q=on(i),k=end(i),[o,h]=prof[Math.round(v*m)],a=path[max(0,min(n,i-2)-1)].p,b=path[min(n,max(0,i-2)+1)].p
            const t=norm3(sub3(b,a)),w=norm3(cross3(q.n,t)),shift=(i<2?i-2:i>n+2?i-n-2:0)*.009
            return q.p.map((x,j)=>x+q.n[j]*(o>0?o*k:o)+w[j]*h*(.8+.2*k)+t[j]*shift)
          },()=>2,{closeU:false,flip:s<0})
        }
        for(const s of [-1,1]){
          // The bed side draws in towards the tailgate: the cap keeps to its edge.
          const mid=z=>{const h=P.top(.84,z)?.p[1]??1.42;let lo=.7,hi=1.05;for(let i=0;i<16;i++){const m=(lo+hi)/2;(P.top(m,z)?.p[1]??0)>h-.024?lo=m:hi=m}return s*(lo-.062)}
          const at=z=>P.top(mid(z),z)?.p[1]??1.42,n=lite?9:30
          drape(Array.from({length:n+1},(_,k)=>{const z=mix(1.12,2.70,k/n);return [mid(z),z]}),cap,s)
          const rail=[[1.215,.004],[1.217,.040],[1.226,.060],[1.246,.074],[1.27,.078],[1.7,.080],[2.1,.080],[2.4,.079],[2.55,.078],[2.574,.074],[2.594,.060],[2.603,.040],[2.605,.004]]
          sweep(mesh,rail.map(([z,h])=>({p:[mid(z),at(z)+h,z],n:[1,0,0]})),tubeProf(.0125,lite?6:12),bm)
          for(const z of [1.215,1.91,2.605])rbox(mesh,[mid(z),at(z)+.013,z],[.021,.006,.034],bm,{e:.5,ey:.4,seg:lite?[6,4]:[12,6]})
          tube(mesh,[mid(1.91),at(1.91)+.01,1.91],[mid(1.91),at(1.91)+.08,1.91],.0105,bm,{seg:lite?6:12})
        }
        drape(Array.from({length:(lite?8:20)+1},(_,k)=>[mix(-.8,.8,k/(lite?8:20)),tail-.052]),[[-.02,-.034],[.004,-.034],[.010,-.026],[.0115,.0],[.009,.022],[-.004,.032],[-.03,.036]],1)
      }
      if(VIA){
        const Zf=S.nose-.035,Zr=tail+.065
        // Front: a pressed bar the height of a hand and a half, lamps let into it, a black apron below.
        paraurti(mesh,{X:.985,Z:Zf,r:.2,back:.16,y:.7,dir:-1},[[-.03,-.115],[-.004,-.115],[.012,-.098],[.018,-.02],[.012,.075],[-.004,.098],[-.03,.1]],bm)
        // (an air dam with a rolled lip, back to the wheel openings; hooks in their holes)
        paraurti(mesh,{X:.945,Z:Zf+.045,r:.2,back:.33,y:.52,dir:-1},[[-.05,-.066],[-.03,-.084],[.012,-.09],[.022,-.083],[.021,-.072],[.004,-.058],[.0,-.05],[.007,-.044],[.01,.0],[.004,.062]],3)
        for(const s of [-1,1]){
          rbox(mesh,[s*.42,.545,Zf+.036],[.085,.032,.006],19,{e:.3,seg:[14,6]})
          tube(mesh,[s*.4,.535,Zf+.06],[s*.4,.535,Zf+.012],.011,4,{seg:7});tube(mesh,[s*.4,.535,Zf+.016],[s*.445,.535,Zf+.016],.011,4,{seg:7})
          rbox(mesh,[s*.68,.55,Zf+.036],[.1,.026,.005],19,{e:.3,seg:[14,6]})
        }
        for(const s of [-1,1]){rbox(mesh,[s*.65,.7,Zf-.01],[.085,.045,.0165],3,{e:.25,seg:[12,6]});rbox(mesh,[s*.65,.7,Zf-.0255],[.052,.029,.0055],10,{e:.5,seg:[10,6]})}
        rbox(mesh,[0,.71,Zf-.012],[.3,.04,.012],3,{e:.2,seg:[14,6]})
        plate(mesh,.64,Zf-.03,-1)
        // Rear: bar with a step of ribbed plastic, the plate let into its middle, the hitch below.
        paraurti(mesh,{X:.975,Z:Zr,r:.13,back:.1,y:.645,dir:1},[[-.05,-.09],[-.008,-.088],[.008,-.07],[.014,.01],[.008,.066],[-.006,.08],[-.05,.082]],bm)
        rbox(mesh,[0,.728,Zr-.055],[.93,.008,.068],3,{e:.12,seg:[30,4]})
        rbox(mesh,[0,.645,Zr+.006],[.215,.074,.014],3,{e:.14,seg:[12,6]})
        plate(mesh,.64,Zr+.012,1)
        rbox(mesh,[0,.5,Zr-.1],[.42,.032,.032],19,{e:.15,seg:[10,4]});rbox(mesh,[0,.5,Zr-.02],[.036,.036,.07],19,{e:.15,seg:[8,4]})
        sottopianale(mesh,S)
      }else{
      // Front bumper bar wrapping the face below the grille.
      // (on the light bodies it runs on round the corner to the wheel opening)
      const angolo=.84,zc=VIA&&lite?P.front(angolo,.74)?.p[2]:null
      const giro=(t,y)=>{
        if(abs(t)<=angolo)return P.front(t,y)
        const h=P.side(zc+abs(t)-angolo,y),s=t<0?-1:1
        return h&&{...h,p:[s*h.p[0],h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]}
      }
      strip(mesh,zc==null?P.front:giro,zc==null?lineXY([0,.74],[.9,.74],lite?10:24):lineXY([0,.74],[angolo+S.axles[0]-S.arch[0]-.05-zc,.74],20),[[-.02,-.05],[.035,-.05],[.045,-.04],[.048,0],[.045,.04],[.035,.05],[-.02,.05]],bm,{o:-.004})
      // Rear bumper: chrome bar, rubber step pads on top, black valance.
      rbox(mesh,[0,.6,tail-.02],[.97,.095,.07],bm,{e:.3,ey:.45,seg:[32,10]})
      for(const x of VIA?[-.62,0,.62]:[-.7,0,.7])rbox(mesh,[x,.697,tail-.02],[x?.2:.24,.008,.062],2,{e:.4,seg:[10,6]})
      rbox(mesh,[0,.49,tail-.05],[VIA?.8:.9,.03,.06],2,{e:.4,seg:[24,6]})
      plate(mesh,.585,tail+.052,1)
      }
      // Front tow hooks and a skid plate for the sport.
      if(sport){
        // Hooks of bent bar, an open eye to the side, one end in the frame.
        for(const s of [-1,1]){
          const z0=S.nose+.075,eye=[[.47,.1],[.47,.02],[.473,-.012],[.485,-.034],[.503,-.043],[.521,-.036],[.531,-.018],[.53,.004]]
          sweep(mesh,eye.map(([x,z])=>({p:[s*x,.52,z0+z],n:[0,1,0]})),tubeProf(.0105,lite?6:10),lite?3:4)
          rbox(mesh,[s*.47,.52,z0+.09],[.03,.026,.03],3,{e:.3,seg:[8,6]})
        }
        rbox(mesh,[0,.48,S.nose+.18],[.5,.012,.2],4,{e:.3,seg:[16,8]})
      }
      // Running boards.
      for(const s of [-1,1])if(VIA){
        tube(mesh,[s*1.01,.4,-1.2],[s*1.01,.4,.98],.042,3,{seg:9})
        for(const z of [-.95,-.1,.75])rbox(mesh,[s*.9,.42,z],[.1,.018,.03],19,{e:.3,seg:[6,4]})
      }else rbox(mesh,[s*1.0,.55,-.15],[.07,.018,.95],2,{e:.4,ey:.5,seg:[8,30]})
      // Antenna.
      tube(mesh,[.78,1.36,-1.2],[.78,1.86,-1.16],[.005,.002],2,{seg:6})
    }})
}

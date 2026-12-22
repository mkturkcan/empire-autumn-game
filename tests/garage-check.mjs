// One road per process: can the lens of the garage get into a house or under the ground?
// The lens stays over the carriageway (view() in src/officina-pagina.js), where nothing stands.
globalThis.__route=process.argv[2]
const R=await import('../src/route.js'),{Vector3}=await import('three'),{posto}=await import('../src/officina-pagina.js')
const {hypot,max,min}=Math,at=posto,polys=(R.real.footprints??[]).map(f=>f.p??f.poly??f.ring??f).filter(p=>Array.isArray(p)&&Array.isArray(p[0]))
const away=(x,z,p)=>{
  let c=false,m=1e9
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[j],b=p[i],ux=b[0]-a[0],uz=b[1]-a[1],t=max(0,min(1,((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz||1)))
    m=min(m,hypot(x-a[0]-t*ux,z-a[1]-t*uz));if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c
  }
  return c?-m:m
}
let house=1e9,ground=-9,rise=0
for(let a=-12;a<=12;a++)for(let l=-(R.PAVE-.45);l<=R.PAVE-.45;l+=.95){
  const p=R.roadPoint(at.d+a,l,0,new Vector3())
  for(const q of polys)house=min(house,away(p.x,p.z,q))
  ground=max(ground,R.groundPoint(at.d+a,l,0).y-p.y)
}
// the road against the plane the car stands on, eleven metres each way
const P=(d,l)=>R.roadPoint(d,l,0,new Vector3()),o=P(at.d,at.l),T=P(at.d+1.35,at.l).sub(P(at.d-1.35,at.l)).normalize()
for(let a=-11;a<=11;a+=.5)rise=max(rise,P(at.d+a,at.l).y-o.y-T.y*a)
console.log(JSON.stringify({d:at.d,houses:polys.length,house:+house.toFixed(2),ground:+ground.toFixed(3),rise:+rise.toFixed(3),free:at.free??null}))

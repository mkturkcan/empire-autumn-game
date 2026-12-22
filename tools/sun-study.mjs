// Which hour suits which road? node tools/sun-study.mjs [id ...] [--all]
// Drives each real road start to finish under the true mid-October sun
// (src/meridiana.js) at every half hour and scores the light:
//   road   share of the road the terrain leaves in direct sun
//   pools  mean sun that also gets through the mapped trees (0..1): the
//          broken light on the asphalt, .2 to .7 reads as dapple and pools
//   slope  share of the hillsides in view (angular area) that are sunlit
//   ahead  0-30 degrees off the travel direction   side 30-100 (cinematic)
//   behind more than 140 degrees (flat, frontal light)
// Heights: the 20 m world grid; trees: the 10 m cover grid.
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {roads,sunOver,watch,skies} from '../src/meridiana.js'
const root=path.resolve(import.meta.dirname,'..'),deg=180/Math.PI
const args=process.argv.slice(2),ids=args.filter(a=>!a.startsWith('-'))
const HOURS=[7,7.25,7.5,7.75,8,8.25,8.5,8.75,9,9.5,10,10.5,11,12,13,13.5,14,14.5,15,15.25,15.5,16,16.25,16.4,16.5,16.55,16.6,16.7,16.8,16.9]
const dec=(s,T)=>{const b=Buffer.from(s,'base64');return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}
function study(id){
  const r=JSON.parse(readFileSync(path.join(root,'public/real',id+'.json'),'utf8'))
  const X=dec(r.X,Float32Array),Y=dec(r.Y,Float32Array),Z=dec(r.Z,Float32Array),n=X.length
  const f=r.far,v=dec(f.data,Int16Array),c=r.cover,cv=dec(c.data,Uint8Array)
  const H=(x,z)=>{
    const u=Math.min(f.w-1.001,Math.max(0,(x-f.x0)/f.step)),w=Math.min(f.h-1.001,Math.max(0,(z-f.z0)/f.step)),i=u|0,j=w|0,s=u-i,t=w-j,k=j*f.w+i
    return ((v[k]*(1-s)+v[k+1]*s)*(1-t)+(v[k+f.w]*(1-s)+v[k+f.w+1]*s)*t)*.25
  }
  const dens=(x,z)=>{const i=Math.floor((x-c.x0)/c.step),j=Math.floor((z-c.z0)/c.step);return i<0||j<0||i>=c.w||j>=c.h?.8:(cv[j*c.w+i]>>4)/15}
  // The far grid is above sea level minus the datum or not? Compare once.
  const mid=pad=>pad+(r.length>>1),off=[];for(let i=400;i<n-400;i+=40)off.push(Y[i]-H(X[i],Z[i]));off.sort((a,b)=>a-b);const lift=off[off.length>>1]
  const pts=[]
  for(let d=20;d<r.length-20;d+=30){const j=d+r.pre;if(j+5>=n)break
    pts.push({d,x:X[j],y:H(X[j],Z[j])+1.2,z:Z[j],a:Math.atan2(X[j+5]-X[j-5],-(Z[j+5]-Z[j-5]))})}
  // Hillsides in view: rays over +-32 degrees ahead, visible points by horizon.
  const seen=[]
  for(let k=0;k<pts.length;k+=3){const p=pts[k]
    for(let q=-32;q<=32;q+=4){const a=p.a+q/deg,sx=Math.sin(a),sz=-Math.cos(a);let top=-.12
      for(let D=60;D<4200;D*=1.12){const x=p.x+sx*D,z=p.z+sz*D
        if(x<f.x0+30||z<f.z0+30||x>f.x0+(f.w-3)*f.step||z>f.z0+(f.h-3)*f.step)break
        const e=Math.atan2(H(x,z)-p.y-1,D);if(e>top){seen.push([x,z,Math.min(.35,e-top)]);top=e}}}}
  const sunlit=(x,y,z,dx,dz,tanE,from)=>{
    for(let D=from;D<6000;D*=1.09){const h=H(x+dx*D,z+dz*D);if(h-y>D*tanE)return 0;if(D*tanE>1200)break}
    return 1
  }
  const rows=[]
  for(const h of HOURS){
    const s=sunOver(id,r.rot,h);if(s.el<.02)continue
    const dx=Math.sin(s.az),dz=-Math.cos(s.az),tanE=Math.tan(s.el)
    let road=0,pools=0,dapple=0,ahead=0,side=0,behind=0,good=0
    for(const p of pts){
      const lit=sunlit(p.x,p.y,p.z,dx,dz,tanE,30)
      // Crowns from 3 to 17 m, optical depth .11 per metre of full canopy;
      // the paved corridor itself (6 m to either side) has none.
      let tau=0
      for(let D=4;D<17/tanE&&D<400;D+=4){const y=D*tanE;if(y<2)continue
        const x=p.x+dx*D,z=p.z+dz*D,lat=Math.abs(-Math.cos(p.a)*D*dx-Math.sin(p.a)*D*dz)
        if(lat<7.5&&D<60)continue
        const g=H(x,z)-p.y,yy=y-g;if(yy<0||yy>17)continue
        tau+=dens(x,z)*.085*4/Math.cos(s.el)*(yy<4?.35:1)}
      const t=lit*Math.exp(-tau);road+=lit;pools+=t;if(t>.12&&t<.88)dapple++
      let rel=Math.abs(((s.az-p.a)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*deg
      if(rel<30)ahead++;else if(rel<=100)side++;if(rel>140)behind++
      if(rel>=20&&rel<=105)good+=lit
    }
    let ls=0,ws=0
    for(const [x,z,w] of seen){
      const e=20,nx=(H(x-e,z)-H(x+e,z))/(2*e),nz=(H(x,z-e)-H(x,z+e))/(2*e),l=Math.hypot(nx,1,nz)
      const nl=(nx*dx*Math.cos(s.el)+Math.sin(s.el)+nz*dz*Math.cos(s.el))/l
      ws+=w;if(nl>.03&&sunlit(x,H(x,z)+2,z,dx,dz,tanE,50))ls+=w*Math.min(1,.35+nl)
    }
    const N=pts.length,R={h,watch:watch(h,roads[id].lon),true:s.trueAz*deg,el:s.el*deg,road:road/N,pools:pools/N,dapple:dapple/N,slope:ls/ws,ahead:ahead/N,side:side/N,behind:behind/N}
    // Cinematic: sun ahead or to the side, on land that is lit, with a sun
    // low enough to rake (best under 30 degrees).
    R.score=(R.side+.7*R.ahead+.25*(1-R.side-R.ahead-R.behind))*(.35+.65*R.road)*(.45+.55*Math.min(1,R.slope/.45))*(.75+.25*Math.min(1,R.pools/.35))*(1-.35*Math.max(0,Math.min(1,(R.el-24)/16)))
    rows.push(R)
  }
  const pc=x=>(100*x).toFixed(0).padStart(4),clock=w=>String(Math.floor(w)).padStart(2,'0')+':'+String(Math.round(w%1*60)%60).padStart(2,'0')
  console.log(`\n${id}  bearing ${(((r.rot*deg)%360+360)%360).toFixed(0)}  ${r.length} m  grid lift ${lift.toFixed(1)}`)
  console.log(' solar  EDT    az   el  road pools dapple slope ahead side behind score')
  const chosen=Object.fromEntries(skies.map(k=>[roads[id][k],k]))
  for(const R of rows)console.log(` ${R.h.toFixed(2).padStart(5)} ${clock(R.watch)}  ${R.true.toFixed(0).padStart(3)} ${R.el.toFixed(1).padStart(4)} ${pc(R.road)}  ${pc(R.pools)}  ${pc(R.dapple)}  ${pc(R.slope)}  ${pc(R.ahead)} ${pc(R.side)}  ${pc(R.behind)}   ${R.score.toFixed(3)} ${chosen[R.h]?'<- '+chosen[R.h]:''}`)
  return rows
}
for(const id of ids.length?ids:Object.keys(roads))study(id)

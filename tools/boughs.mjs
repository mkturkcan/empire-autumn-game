// Do trees hang into the traffic? Every planted tree near a real road, with
// the crown that is drawn there (chioma.js), measured against the nearest road
// in space, so the other leg of a hairpin counts as well. No GPU, no browser.
// Usage: node tools/boughs.mjs [<road id> ...]      default: all six
//   A bough hangs into the traffic when any point of it is over the asphalt
//   below FREE, or when more than FEW points are below HIGH. A few leaf tips
//   between the two are above every car and the chase camera (2.1 m), though
//   the wide camera (3.3 m) may brush them: counted, not an error.
// Env: SCATTER=<file> another planting module (to prove that the check bites), JSON=1
// Not covered: sway in the wind (some centimetres), shrubs, and pines, which
// are measured as hemlocks: that is the worse case.
import {spawn} from 'node:child_process'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const HIGH=3.4,FREE=2.6,FEW=30,LOW=.25,INSIDE=.2 // m; INSIDE: this far over the edge line and more
const kinds=['oak','maple','birch','hemlock','fir'],roads=process.argv.slice(2)

async function measure(road){
  globalThis.__route=road
  const {roadPoint,PAVE,LENGTH,CHUNK}=await import('../src/route.js')
  const {scatter,STRIDE}=await import(process.env.SCATTER?pathToFileURL(path.resolve(process.env.SCATTER)):'../src/scatter.js')
  const {chioma}=await import('../src/chioma.js')
  const crowns=kinds.map((_,i)=>chioma(i).getAttribute('position'))
  // The centre line every 2 m, in cells of 8 m.
  const cell=8,grid=new Map(),key=(x,z)=>Math.floor(x/cell)*1e5+Math.floor(z/cell)
  for(let d=0;d<=LENGTH;d+=2){const p=roadPoint(d),k=key(p.x,p.z);(grid.get(k)??grid.set(k,[]).get(k)).push([p.x,p.y,p.z,d])}
  const nearest=(x,z,reach)=>{
    let best=null,far=reach*reach;const n=Math.ceil(reach/cell)
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const q of grid.get(key(x+i*cell,z+j*cell))||[]){const e=(q[0]-x)**2+(q[2]-z)**2;if(e<far){far=e;best=q}}
    return best&&[Math.sqrt(far),best]
  }
  let trees=0,tips=0,tip=99;const hanging=[]
  for(let c=0;c<Math.floor(LENGTH/CHUNK);c++){
    const a=scatter(c),rec=a.records??a
    for(let i=0;i<rec.length;i+=STRIDE){
      const id=rec[i+19];if(id>4)continue
      const m=rec.subarray(i,i+16),trunk=nearest(m[12],m[14],17);if(!trunk)continue
      trees++
      const g=crowns[id];let low=99,inside=0,n=0,at=0
      for(let step=5,v=0;v<g.count;v+=step){
        const x=g.getX(v),y=g.getY(v),z=g.getZ(v)
        const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14]
        const r=nearest(X,Z,PAVE);if(!r)continue
        const up=Y-r[1][1];if(up<LOW||up>HIGH)continue
        if(r[0]<PAVE-INSIDE){
          if(step>1){step=1;v=-1;n=0;continue}
          n++;low=Math.min(low,up);if(PAVE-r[0]>inside){inside=PAVE-r[0];at=r[1][3]}
        }
      }
      if(n&&low>=FREE&&n<=FEW){tips++;tip=Math.min(tip,low)}
      else if(n)hanging.push({d:at,points:n,kind:kinds[id],trunk:+trunk[0].toFixed(1),low:+low.toFixed(1),inside:+inside.toFixed(1)})
    }
  }
  hanging.sort((a,b)=>b.inside-a.inside)
  return {road,trees,tips,tip:tips?+tip.toFixed(1):null,hanging}
}

if(roads.length===1){
  const o=await measure(roads[0])
  if(process.env.JSON)console.log(JSON.stringify(o))
  else console.log(o.road.padEnd(10),`${o.trees} trees within 17 m, ${o.hanging.length} hang into the traffic;`,o.tips?`leaf tips of ${o.tips}, the lowest ${o.tip} m up`:'no leaf tips either',o.hanging.slice(0,6).map(t=>`| d${t.d} ${t.kind}, trunk ${t.trunk} m from the centre, from ${t.low} m up, ${t.inside} m in`).join(' '))
  if(o.hanging.length||!o.trees)process.exitCode=1
}else await Promise.all((roads.length?roads:['ny23a','whiteface','ny86','ny9n','ny73','ny218']).map(r=>new Promise(done=>spawn(process.execPath,[import.meta.filename,r],{stdio:'inherit'}).on('close',code=>{if(code)process.exitCode=1;done()}))))

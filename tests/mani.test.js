// The driver's hands (mani.js) and what he wears (sellaio.js, tessuti): movement and table only, no picture.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {makeMani,OSSA,PIEGHE} from '../src/mani.js'
import {prese,agi,misure,scheletro,add,qrot,rad} from '../src/ossa.js'
import {tessuti,sciogli,illumina} from '../src/sellaio.js'
import {models} from '../src/fleet.js'

const P=prese.corsa,B=scheletro(P.posa,misure()),{hypot,abs,max,PI}=Math
// The same sums as in the vertex program (cockpit.js, MANO): point p (metres, as the right hand was made; the left one mirrored) moved by bone j of hand k.
const porta=(u,p,j,k)=>{const b=4*(2*OSSA*k+2*j),[x,y,z,w,vx,vy,vz,vw]=u.slice(b,b+8),c=[y*p[2]-z*p[1]+w*p[0],z*p[0]-x*p[2]+w*p[1],x*p[1]-y*p[0]+w*p[2]],r=[p[0]+2*(y*c[2]-z*c[1]),p[1]+2*(z*c[0]-x*c[2]),p[2]+2*(x*c[1]-y*c[0])],cr=[y*vz-z*vy,z*vx-x*vz,x*vy-y*vx];return r.map((a,i)=>a+2*(w*[vx,vy,vz][i]-vw*[x,y,z][i]+cr[i]))}
const punto=(j,l)=>add(P.o,qrot(P.q,add(B[j].o,qrot(B[j].q,[0,0,l])))).map(v=>v/1000)
const punti=[[8,18],[11,18],[14,18],[17,18],[5,18],[0,0],[18,-200]].map(([j,l])=>[j,punto(j,l)])
const giro=(t,G,W)=>{const x=t<.5?0:t<.5+W?(t-.5)/W:t<1.1+W?1:t<1.1+2*W?1-(t-1.1-W)/W:0;return G*rad*x*x*(3-2*x)}

test('Through bends of 60, 120, 180 and 250 degrees one hand always holds the rim, no wrist breaks and nothing jumps',()=>{
  for(const [G,W] of [[60,1.2],[-60,.5],[120,.9],[-180,1.1],[250,1.4],[-250,1.6]]){
    const m=makeMani(),u=m.uniforms.ossa.value;let last=null,off=0
    for(let t=0;t<3+2*W;t+=1/60){
      m.posa({angolo:giro(t,G,W),tempo:t,vita:false});assert(!(m.mani[0].u>=0&&m.mani[1].u>=0),`both hands off at ${t.toFixed(2)} s of a bend of ${G}`)
      for(const h of m.mani)if(h.u<0){assert(abs(h.polso[0])<=35&&abs(h.polso[1])<=25,`wrist ${h.polso.map(v=>v.toFixed(0))} at ${t.toFixed(2)} s of ${G}`)}else off++
      const now=[0,1].flatMap(k=>punti.map(([j,p])=>porta(u,k?[-p[0],p[1],p[2]]:p,j,k)))
      if(last)now.forEach((a,i)=>assert(hypot(...a.map((v,c)=>v-last[i][c]))<.065,`point ${i} jumps at ${t.toFixed(2)} s of ${G}`))
      last=now
    }
    if(abs(G)<=60)assert.equal(off,0,'in a bend of 60 degrees the hands stay where they are')
    assert(m.mani.every(h=>h.casa&&h.u<0&&abs(h.th)<.02),`hands are home again after ${G}`)
  }
})
test('A hand off the rim is back on it within a quarter of a second, also when the wheel turns back on its way and in the finest steps of time',()=>{
  // (a film of the seat showed one that hung beside a wheel that was nearly straight again, for almost half a second)
  const vie=[[[0,0],[.3,0],[.62,150],[.70,150],[.95,8],[2.4,8]],[[0,0],[.3,0],[.55,-120],[.75,10],[1.0,-95],[1.2,0],[2.6,0]],[[0,0],[.3,0],[.6,95],[.68,40],[.9,20],[2.4,5]],[[0,0],[.3,0],[1.1,240],[1.9,-200],[2.5,0],[3.6,0]]]
  const at=(v,t)=>{let i=1;while(i<v.length-1&&v[i][0]<t)i++;const x=Math.min(1,Math.max(0,(t-v[i-1][0])/(v[i][0]-v[i-1][0])));return (v[i-1][1]+(v[i][1]-v[i-1][1])*x*x*(3-2*x))*rad}
  for(const dt of [1/60,1/24,1/960])for(const [n,v] of vie.entries())for(const s of [1,-1]){
    const m=makeMani(),via=[0,0];let volte=0
    for(let t=0;t<v.at(-1)[0];t+=dt){m.posa({angolo:s*at(v,t),tempo:t,vita:false});assert(!m.mani.every(h=>h.lift>.02),`both off, way ${n}`)
      m.mani.forEach((h,k)=>{if(h.lift>.05){if(!via[k])volte++;via[k]+=dt;assert(via[k]<=.25+dt+1e-6,`off for ${via[k].toFixed(3)} s at ${t.toFixed(2)} s of way ${n}, step ${dt.toFixed(4)}`)}else via[k]=0})}
    assert(volte>0||n===2,'way '+n+' makes a hand change its place');assert(m.mani.every(h=>h.u<0&&h.casa&&abs(h.phi)<.02),`home again after way ${n}, step ${dt.toFixed(4)}: `+m.mani.map(h=>[h.u,h.casa,h.phi.toFixed(2)]))
  }
})
test('A still picture shows a settled hand, whatever came before, and every bone is a clean turn',()=>{
  const a=makeMani(),b=makeMani()
  for(let t=0;t<2;t+=1/60)a.posa({angolo:2.6*Math.sin(t*3),tempo:t})
  for(const g of [0,.8,-2.1,3.4]){a.posa({angolo:g,tempo:50+g,vita:false});b.posa({angolo:g,tempo:9,vita:false});b.posa({angolo:g,tempo:90+g,vita:false})
    a.uniforms.ossa.value.forEach((v,i)=>assert(abs(v-b.uniforms.ossa.value[i])<1e-5,'wheel at '+g+', number '+i))}
  const u=a.uniforms.ossa.value;for(let i=0;i<u.length;i+=8){assert(abs(hypot(...u.slice(i,i+4))-1)<1e-5);assert(abs(u[i]*u[i+4]+u[i+1]*u[i+5]+u[i+2]*u[i+6]+u[i+3]*u[i+7])<1e-5)}
})
test('A pulled paddle brings two fingers behind it and only on its own side; an airbag throws both hands off',()=>{
  const m=makeMani(),u=m.uniforms.ossa.value,tip=k=>porta(u,k?[-punti[0][1][0],...punti[0][1].slice(1)]:punti[0][1],8,k),go=o=>{for(let i=0,t=(m.t=(m.t??0)+1);i<30;i++)m.posa({angolo:0,tempo:t+i/60,vita:false,...o});return [tip(0),tip(1)]}
  const rest=go({leve:{x:0,y:0}}),up=go({leve:{x:0,y:1}}),down=go({leve:{x:1,y:0}})
  assert(hypot(...up[0].map((v,i)=>v-rest[0][i]))>.02&&hypot(...up[1].map((v,i)=>v-rest[1][i]))<.002);assert(hypot(...down[1].map((v,i)=>v-rest[1][i]))>.02&&hypot(...down[0].map((v,i)=>v-rest[0][i]))<.002)
  assert(up[0][0]<.142&&up[0][0]>.10&&up[0][2]<-.03,'finger tip behind the paddle: '+up[0].map(v=>v.toFixed(3)))
  const polsi=()=>[0,1].map(k=>porta(u,k?[-punti[5][1][0],...punti[5][1].slice(1)]:punti[5][1],0,k));go({leve:{x:0,y:0}});const a=polsi();go({leve:{x:0,y:0},spinta:1});const b=polsi()
  for(const k of [0,1])assert(b[k][2]-a[k][2]>.07&&abs(b[k][0])-abs(a[k][0])>.05,'back to the driver and to the outside: '+b[k].map((v,i)=>(v-a[k][i]).toFixed(3)))
})
test('Sleeve, gloves and trim change with the car, whichever sat there before',()=>{
  const solo=models.map((m,i)=>tessuti(new Float32Array(648),m.base??0,0,null,m.file)),dopo=new Float32Array(648),panno=new Set()
  models.forEach((m,i)=>{for(const prima of [6,0,13,11,(i+1)%models.length]){tessuti(dopo,models[prima].base??0,0,null,models[prima].file);tessuti(dopo,m.base??0,0,null,m.file)
    // (rows that only some interiors use may keep the colours of the car before: this one never reads them. Sleeve, gloves, thread and outfit may not.)
    for(const riga of [45,46,47,48,52,69,70,71])for(let c=0;c<8;c++)assert.equal(dopo[8*riga+c],solo[i][8*riga+c],`${m.file} after ${models[prima].file}: row ${riga}`)}
    panno.add(solo[i][560])})
  assert(panno.size>=6,'six kinds of cloth: '+[...panno]);assert.notEqual(solo[models.findIndex(m=>m.file==='trillium')][560],solo[6][560])
})
test('Every rim with a grip of its own has its table of relief, and all numbers are finite',()=>{
  for(const k in prese){assert(agi[k]?.length===27,k);assert([...prese[k].q,...prese[k].o,prese[k].r,prese[k].R,...agi[k].flat()].every(Number.isFinite),k)}
})
test('The folds of the sleeves open and close with the elbow, each arm by itself and without a jump',()=>{
  assert(PIEGHE[0]<PIEGHE[1]&&PIEGHE[1]<PIEGHE[2])
  const m=makeMani(),v=m.uniforms.gomiti.value,now=()=>[v.x,v.y,v.z,v.w];let last=null,open=0
  m.posa({angolo:0,tempo:0,vita:false});assert(v.x===0&&v.z===0&&v.y>.7&&v.w>.7,'at rest both arms are bent: '+now().map(x=>x.toFixed(2)))
  for(const [G,W] of [[170,1.1],[-170,1.1]])for(let t=0;t<3+2*W;t+=1/60){
    m.posa({angolo:giro(t,G,W),tempo:t+(G<0?90:0),vita:false});const q=now()
    q.forEach((x,i)=>{assert(x>=0&&x<=(i%2?1.4:1.1),'number '+i+': '+x);if(last&&t>.1)assert(abs(x-last[i])<.35,`number ${i} jumps from ${last[i].toFixed(2)} to ${x.toFixed(2)} at ${t.toFixed(2)} s of ${G}`)})
    assert(!(q[0]>0&&q[1]>0)&&!(q[2]>0&&q[3]>0),'an arm cannot be straighter and more bent at the same time');open=max(open,q[0],q[2]);last=q
  }
  assert(open>.5,'an arm that reaches over the wheel is straighter: '+open.toFixed(2))
})
test('Only the sleeves know other postures; the left one is the mirror image of the right one',async()=>{
  const b=fs.readFileSync(new URL('../public/models/abitacolo.bin',import.meta.url)),d=await sciogli(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),m={gloves:{dispose(){}}};illumina([m],{MANO:d.MANO})
  const g=m.gloves.attributes,n=g.position.count/2,[a,c,e]=[0,1,2].map(j=>g['mossa'+j].array);let sleeve=0,moves=0,far=0
  for(let i=0;i<n;i++){
    const q=[...a.slice(4*i,4*i+4),...c.slice(4*i,4*i+4),...e.slice(4*i,4*i+4)],r=[...a.slice(4*(i+n),4*(i+n)+4),...c.slice(4*(i+n),4*(i+n)+4),...e.slice(4*(i+n),4*(i+n)+4)]
    if(g.finish.getX(i)!==69){if(q.some(x=>x))assert.fail('corner '+i+' of the glove moves with the elbow');continue}
    sleeve++;if(q.some(x=>x))moves++;far=max(far,...q.slice(0,6).map(abs));q.forEach((x,j)=>{if(r[j]!==(j%3?x:-x))assert.fail('corner '+i+', number '+j+': '+x+' and '+r[j])})
  }
  assert(sleeve>3000&&moves>.95*sleeve,sleeve+' corners, '+moves+' of them move');assert(far>40&&far<=127)
})

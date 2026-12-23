// Passeggio • what October does on the walks of a village and over its street: leaves raked into heaps at the kerb, a game in chalk, a tricycle left out, the banner of the feast.
// The pieces themselves: soglia.js. Here only: where. paese.js calls it when all the rest has its place, with its own helpers. STYLED, the survey knows none of it.
import {real,roadPoint,heading,towns,PAVE,SPAN} from './route.js'
import {frame,groundAt,sulViale,toDL} from './real-buildings.js'
import {lampioni} from './luoghi-dati.js'
import {suVia,signAt} from './sign-sites.js'
import {posato} from './lastrico.js'
import {hash} from './real-luoghi.js'

const {sin,cos,abs,hypot,max,min,sign}=Math,FACCIA=4.35*SPAN,TERGO=4.5*SPAN,PASSO=PAVE+.9,FUORI=PAVE+2.7
// the feast of the village, where its banner hangs, what stands on it
const FESTA={ny218:[330,['HARVEST FESTIVAL','SATURDAY & SUNDAY  10 TO 5  ·  ON THE GREEN'],2],ny9n:[4884,['FALL FOLIAGE WEEKEND','CRAFTS  ·  CIDER  ·  LIVE MUSIC  ·  RAIN OR SHINE'],1],ny23a:[11180,['APPLE CIDER DAYS','HAYRIDES  ·  PIE CONTEST  ·  FREE PARKING'],0],ny86:[300,['PUMPKIN WALK TONIGHT','500 LANTERNS  ·  6 TO 9 PM  ·  BRING A FRIEND'],3]}
export function* passeggio(Q,{metti,presso,quota,inclinata}){
  const Z=Q.presi??=[],preso=(x,z,r)=>Z.some(v=>hypot(v[0]-x,v[1]-z)<r+v[2])||Q.pali.some(v=>hypot(v[0]-x,v[1]-z)<r+.2)||Q.messi.some(v=>hypot(v[0]-x,v[1]-z)<r+.2)||lampioni.some(v=>hypot(v[2]-x,v[4]-z)<r+.3)
  // the frame at d, l metres out on side s, its front to the road, and the writers that go with the fall of the ground there: y at u and o metres from it
  const luogo=(d,s,l,y)=>{const p=roadPoint(d,s*l,0),a=heading(d);return {d,s,x:p.x,z:p.z,y,F:frame(p.x,p.z,sin(a),-cos(a),-s*cos(a),-s*sin(a))}}
  const disteso=(p,gu,go)=>inclinata(Q,p.x,p.z,p.F.tx*gu+p.F.nx*go,p.F.tz*gu+p.F.nz*go)
  const case_=Q.catasto.filter(c=>!/shop|barn|shed|garage/.test(c.type)&&towns.some(([a,b])=>c.d>a&&c.d<b)).sort((a,b)=>a.d-b.d)
  // ---- leaves at the kerb before one house in four (where no bags stand, paese.js): 3 to 4 m of them, on the strip between kerb and walk, or on the grass where there is no walk
  let ultima=-1e9
  for(const c of case_){if(hash(c.d*.71,14)<=.27||hash(c.d*.61,41)>.38||c.d-ultima<24)continue
    yield;const q=toDL(c.x,c.z);if(!q||abs(q.l)>34)continue
    const s=sign(q.l),l=3+1.2*hash(c.d,42),r=l/2+.2;let fatto=false
    const p=presso(q.d,s,TERGO+.6,r,7)
    if(p){const a=quota(p.d-1.4,s,TERGO+.6),b=quota(p.d+1.4,s,TERGO+.6);if(a&&b&&[-1,1].every(e=>quota(p.d+e*(l/2+.5),s,TERGO+.6)?.k>.97)&&abs(a.y+b.y-2*p.y)<.03&&[-1,-.5,0,.5,1].every(t=>{const g=roadPoint(p.d+t*l/2,s*(TERGO+.6),0);return !preso(g.x,g.z,.55)&&!suVia(g.x,g.z,1)})){metti(disteso(p,(b.y-a.y)/2.8,0),'andana',p,{l,w:.95,h:.36,orlo:[TERGO+.6-FACCIA,p.y-roadPoint(p.d,s*(FACCIA-.2),-.00117*(FACCIA/SPAN)**2).y]},r);fatto=true}}
    else if(!quota(q.d,s,PASSO+.5))for(let i=0;i<9&&!fatto;i++){const d=q.d+(i%2?1:-1)*((i+1)>>1)*1.5,o=PAVE+1.55,g=t=>{const v=roadPoint(d+t,s*o,0);return groundAt(v.x,v.z)},y=g(0),a=g(-1.5),b=g(1.5);if(y==null||a==null||b==null||abs(a+b-2*y)>.08||abs(b-a)>.36)continue
      if(![-1,-.5,0,.5,1].every(t=>{const v=roadPoint(d+t*l/2,s*o,0);return !preso(v.x,v.z,.7)&&!suVia(v.x,v.z,1)&&!posato(v.x,v.z,.6)&&!sulViale(v.x,v.z,.8)&&Q.free(v.x,v.z,.5)})||[-2,0,2].some(t=>signAt(2*Math.round(d/2)+t)?.side===s))continue
      const v=roadPoint(d,s*(o+.4),0),w=roadPoint(d,s*(o-.4),0),e=groundAt(v.x,v.z),f=groundAt(w.x,w.z);if(e==null||f==null||abs(e-f)>.2)continue
      const t=luogo(d,s,o,y);metti(disteso(t,(b-a)/3,(f-e)/.8),'andana',t,{l,w:1.15,h:.44,orlo:[1.05,0]},r);fatto=true}
    if(fatto)ultima=c.d}
  // ---- where children live: a game in chalk on the walk, and a tricycle at the edge of the lawn
  ultima=-1e9
  for(const c of case_){if(hash(c.d*.43,43)>.3||c.d-ultima<110)continue
    yield;const q=toDL(c.x,c.z);if(!q||abs(q.l)>34)continue
    const s=sign(q.l),o=PASSO+.92;if(!quota(q.d,s,o))continue
    for(let i=0;i<13;i++){const d=q.d+(i%2?1:-1)*((i+1)>>1)*1.2,h=[-2.2,-1.1,0,1.1,2.2].map(t=>quota(d+t,s,o));if(h.some(v=>!v||v.k<.995))continue
      const y=h[2].y,g=(h[4].y-h[0].y)/4.4,a=quota(d,s,o-.6),b=quota(d,s,o+.6);if(h.some((v,j)=>abs(v.y-y-g*(j-2)*1.1)>.0015))continue
      if([-1.9,-1,0,1,1.9].some(t=>{const v=roadPoint(d+t,s*o,0);return preso(v.x,v.z,.75)||suVia(v.x,v.z,1.2)||sulViale(v.x,v.z,.5)}))continue
      const p=luogo(d,s,o,y);metti(disteso(p,g,(a.y-b.y)/1.2),'gesso',p,{},.4);ultima=c.d
      for(const e of [2.9,-2.9,3.6,-3.6]){const l=FUORI-.62,v=roadPoint(d+e,s*l,0),k=quota(d+e,s,l);if(!k||k.k<.99||preso(v.x,v.z,.5)||suVia(v.x,v.z,1)||sulViale(v.x,v.z,.5))continue
        metti(Q,'triciclo',luogo(d+e,s,l,k.y),{},.45);break}
      break}}
  // ---- the banner of the feast over the street, once a village, between two posts behind the walks
  const f=FESTA[real.id];if(f)for(let i=0;i<200;i++){const d=f[0]+(i%2?1:-1)*((i+1)>>1)*2;if(!towns.some(([a,b])=>d>a+8&&d<b-8))continue
    const c=roadPoint(d,0,0),E=[-1,1].map(s=>[.35,.7,1.1,1.6,2.2].map(k=>{const l=FUORI+k,p=roadPoint(d,s*l,0);return {l,p,y:groundAt(p.x,p.z)}}).find(({p,y})=>y!=null&&abs(y-c.y)<.8&&Q.free(p.x,p.z,.4)&&!suVia(p.x,p.z,.7)&&!posato(p.x,p.z,.25)&&!sulViale(p.x,p.z,.6)&&!preso(p.x,p.z,.5)&&!Q.pali.some(v=>hypot(v[0]-p.x,v[1]-p.z)<5)&&!lampioni.some(v=>hypot(v[2]-p.x,v[4]-p.z)<5)));if(!E[0]||!E[1])continue
    yield;const a=heading(d),m=roadPoint(d,(E[1].l-E[0].l)/2,0),F=frame(m.x,m.z,cos(a),sin(a),sin(a),-cos(a)),span=E[0].l+E[1].l;metti(Q,'striscione',{d,s:1,x:m.x,z:m.z,y:c.y,F},{testo:f[1],tinta:f[2],span,w:min(8.2,span-5),ya:E[0].y,yb:E[1].y},0);for(const {p} of E)Z.push([p.x,p.z,.4]);break}
}

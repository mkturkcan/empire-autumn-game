// Cespo • the shrubs of the wood's edge for the light game of a strong Mac, in three forms: whips of maple as high as a man and higher (0), young beeches and
// oaks with their boughs in layers (1), low mounds of small leaves that turn red first (2). In the full game macchia.js grows there (every leaf a card of its own,
// every vertex reads five maps); here the first trunks stood on bare soil like posts. They are made of the boughs of the middle crowns, in their layout: so their
// programs draw them, depth first, with their light, rain, snow and wind, and no program more has to be compiled. Some boughs are bare, another third of them on
// every shrub (vegetation.js); a bare shrub (level 7 of its colour code) has only those. Where each stands says scatter.js (CESPO), how many are sent grove-view.js.
// (Never sent smaller than two thirds: below that vegetation.js takes a tree for a sapling and gives it another crown.)
import {kinds,clamp,add,cross,norm,UP,jit,random,builder,tube,card} from './chioma-base.js'
const {cos,sin,hypot,max}=Math
const LARGO=[1.1,.95,.75],ALTO=[1.9,2.9,.62]
export function cespo(form=0,seed=31+form*17){
  const row=[1,0,1][form],R=random(seed),out=builder(),k=kinds[row],wide=LARGO[form],tall=ALTO[form]
  // how much of the sky a point in it sees (little inside and near the ground), and where that lies
  const light=p=>{const h=max(0,p[1]),o=clamp(hypot(p[0],p[2])/wide),u=clamp(h/tall);return {a:.09+.56*clamp(.72*u+.5*o*o),b:norm([p[0],.08+.6*(h-.4*tall),p[2]])}}
  const boughs=[],stem=(pts,rad,dim)=>tube(out,{pts,rad,flex:pts.map((p,i)=>.1*i),order:3,vento:pts.map(()=>[0,0,0,.5])},3,row*.1,k,light,dim)
  if(form===1){
    // one thin stem, a little bent; the boughs lie flat, longest a third up, and the light falls between their layers
    const at=t=>[.16*t*t+.05*sin(t*5.),-.2+3.05*t,.1*sin(t*3.4)]
    stem([0,.36,.7,1].map(at),[.019,.014,.009,.004],.85)
    for(let i=0;i<12;i++){
      const t=.17+.8*(i+.6*R())/12,a=i*2.39996+R()*.8,o=[cos(a),0,sin(a)],last=i===11
      boughs.push({p:at(t),d:norm(add([o[0],last?1.5:.16+.3*R(),o[2]],jit(R,.16))),l:(last?.62:1.22-.72*max(0,t-.3)-.5*max(0,.3-t))*(.84+.3*R()),o,up:last?.4:1.5,bare:i===3||i===8})
    }
  }else if(form===2){
    // short stems from one foot, bent outward, and small boughs all over them
    for(let i=0;i<9;i++){
      const a=i*2.39996+R()*.9,o=[cos(a),0,sin(a)],H=.28+.3*R(),far=.2+.4*R(),at=t=>[o[0]*(.04+far*t),-.08+(H+.08)*(1.3*t-.3*t*t),o[2]*(.04+far*t)]
      stem([0,1].map(at),[.007,.003],.85)
      const side=cross(o,UP)
      for(const t of [.45,.97]){const s=R()<.5?1:-1;boughs.push({p:at(t),d:norm(add([o[0]*.7,.25+.5*R(),o[2]*.7],side,s*(.3+.7*R()))),l:.5+.2*R(),o,up:.9,bare:i===4&&t>.5})}
    }
  }else for(let i=0;i<7;i++){
    const a=i*2.39996+R()*.7,o=[cos(a),0,sin(a)],H=1+1*R(),far=.4+.52*R(),at=t=>[o[0]*(.05+far*t**1.4),-.14+(H+.14)*(1.22*t-.22*t*t),o[2]*(.05+far*t**1.4)]
    // (thinner above, a stem was less than a point wide from ten metres on, and before a pale trunk one saw rows of dots)
    stem([0,.5,1].map(at),[.0145,.0112,.0078],.85)
    // by turns to both sides, the lowest near the ground, the last goes on where the stem ends
    const side=cross(o,UP),m=4
    for(let j=0;j<m;j++){const t=j===m-1?.94:.14+.74*(j+.5*R())/m,s=j&1?1:-1,e=j===m-1?.15:.75+.4*R();boughs.push({p:at(t),d:norm(add([o[0]*(.55+.3*R()),j===m-1?.9:.05+.42*R()+.25*t,o[2]*(.55+.3*R())],side,s*e)),l:(j===m-1?.8:1.02)*(.82+.34*R()),o,up:.62,bare:j===1&&i%2===0||j===3&&i%3===1})}
  }
  for(const b of boughs){
    const c={p:b.p,d:b.d,long:b.l,wide:b.l*(.92+.14*R()),face:norm(add([b.o[0]*.85,b.up,b.o[2]*.85],jit(R,form===1?.3:.5))),cell:[row,R()<.5?2:3],kind:form===2?1.7:1.8,fold:.25+.35*R(),base:.7,sag:.16,shade:.9+.2*R(),dim:1,round:.3,vento:[0,0,0,.02+.96*R()],grumo:[0,.3*tall,0]}
    card(out,c,light,R)
    if(b.bare)card(out,{...c,kind:2.2,long:b.l*1.12,d:norm(add(b.d,[0,.5,0]))},light,R)
  }
  const g=out.geometry();g.userData.cespo=true
  return g
}

// Miscela • which trees stand on each real road and what they wear in the middle
// of October. One table for the trees beside the road (scatter.js), for the
// species within a slot (vegetation.js) and for the far slopes (lontano.js).
//   NY-218      Hudson Highlands: oak and hickory, late: olive, bronze, russet,
//               single red and orange maples, tulip trees yellow in the hollows
//   NY-23A, 9N  Catskills, Lake George: maple and beech at their peak, birch
//   NY-86, 73   Adirondacks: birch gold and red maple in dark spruce and fir,
//   Whiteface   bare grey crowns above some 800 m
import {real} from './route.js'

// A stage of colour: hue from, to (0 green .1 olive .2 lime .33 gold .5 orange
// .7 red 1 crimson) and brown from, to (0 fresh .. 1 russet, leathery).
const green=[.02,.1,0,.1],olive=[.1,.21,.2,.45],lime=[.13,.23,0,.05],gold=[.28,.38,0,.12],nut=[.3,.4,.3,.5],bronze=[.24,.4,.5,.8],russet=[.46,.64,.6,.97],amber=[.4,.5,.1,.35],orange=[.5,.64,0,.1],red=[.69,.98,0,.08]
// kinds: share of oak (with hickory, beech), maple, birch; beech, aspen: their
// share within the slot; bare: crowns already empty, low down and at 960 m.
// evergreen: [factor, more] on the mapped conifer share beside the road, where
// the map knows only the mixed wood.
const roads={
  ny218:{kinds:[.64,.24,.12],beech:.1,aspen:.3,bare:[.02,.02],
    oak:[[.2,green],[.3,olive],[.12,nut],[.22,bronze],[.16,russet]],maple:[[.27,red],[.27,orange],[.24,gold],[.12,lime],[.1,green]],birch:[[.6,gold],[.4,lime]]},
  ny23a:{kinds:[.22,.52,.26],beech:.62,aspen:.25,bare:[.05,.3],
    oak:[[.14,olive],[.36,bronze],[.18,nut],[.32,russet]],maple:[[.17,red],[.35,orange],[.24,gold],[.12,amber],[.12,lime]],birch:[[.74,gold],[.16,lime],[.1,amber]]},
  ny9n:{kinds:[.32,.42,.26],beech:.42,aspen:.25,bare:[.03,.2],
    oak:[[.12,green],[.22,olive],[.28,bronze],[.16,nut],[.22,russet]],maple:[[.18,red],[.32,orange],[.27,gold],[.09,amber],[.14,lime]],birch:[[.74,gold],[.2,lime],[.06,amber]]},
  ny86:{kinds:[.13,.38,.49],beech:.95,aspen:.4,bare:[.09,.62],
    oak:[[.45,bronze],[.35,russet],[.2,nut]],maple:[[.25,red],[.33,orange],[.24,gold],[.12,amber],[.06,lime]],birch:[[.8,gold],[.08,lime],[.12,amber]]}
}
// (the steep slopes above the Cascade Lakes and Pitchoff burned in 1903; birch and
// spruce came back: from here up the hardwoods are mostly birch)
roads.ny86.alto=[600,760,.75]
roads.ny73={...roads.ny86,evergreen:[1.25,.14],alto:[560,680,.85]}
roads.whiteface={...roads.ny86,kinds:[.04,.16,.8],bare:[.12,.62]}
export const mix=real?roads[real.id]??roads.ny23a:null
const slots=mix&&[mix.oak,mix.maple,mix.birch].map(l=>{const sum=l.reduce((a,s)=>a+s[0],0);let t=0;return l.map(([w,s],i)=>[i===l.length-1?1:t+=w/sum,s])})
// species of a hardwood: 0 oak or beech, 1 maple, 2 birch or aspen; r 0..1
export const kindOf=r=>r<mix.kinds[0]?0:r<mix.kinds[0]+mix.kinds[1]?1:2
// its colour: [hue, brown]; r picks the stage, s and t the place within it
export function stageOf(slot,r,s,t){const e=slots[slot].find(x=>r<=x[0])??slots[slot].at(-1),[a,b,c,d]=e[1];return [a+(b-a)*s,c+(d-c)*t]}
const f=x=>x.toFixed(4)
// The same two rules for shaders.
export const mixGLSL=mix?`
float kindOf(float r){return r<${f(mix.kinds[0])}?0.:r<${f(mix.kinds[0]+mix.kinds[1])}?1.:2.;}
vec4 stageOf(float slot,float r){
${slots.map((l,k)=>`  if(slot<${k}.5){${l.map(([t,s],i)=>`${i<l.length-1?`if(r<${f(t)})`:''}return vec4(${s.map(f).join()});`).join('')}}`).join('\n')}
  return vec4(.3,.4,0.,0.);
}
`:''

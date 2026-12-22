import test from 'node:test'
import assert from 'node:assert/strict'

// The navigation screen of a real road shows the country around it, not the
// fictional coast. Lake George lies right of NY-9N at Bolton Landing.
globalThis.__route='ny9n'
const inks=[]
globalThis.Path2D=class{constructor(){this.steps=0}moveTo(){this.steps++}lineTo(){this.steps++}rect(){this.steps++}closePath(){}addPath(p){this.steps+=p.steps}}
const context=canvas=>new Proxy({canvas},{
  get:(o,k)=>k in o?o[k]:k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='putImageData'?im=>{inks.push(im.data.slice())}:()=>({}),
  set:(o,k,v)=>{o[k]=v;return true}
})
globalThis.document={createElement:()=>{const c={width:0,height:0};c.getContext=()=>c.context??=context(c);return c}}
const {carta,north}=await import('../src/carta.js')
const {real,realCover,roadPoint,sidePoint,heading,landCover}=await import('../src/route.js')
const map=await carta()

test('Woods are green and the big water is where it was surveyed',()=>{
  assert.ok(map);assert.equal(north,-real.rot)
  const [ground]=inks,at=(d,l)=>{const p=sidePoint(d,l),i=Math.floor((p.x-realCover.x0)/10),j=Math.floor((p.z-realCover.z0)/10);return [...ground.slice((j*realCover.w+i)*4,(j*realCover.w+i)*4+3)]}
  let woods=0
  for(let d=200;d<8000;d+=200)for(const l of [-220,-140]){
    const p=sidePoint(d,l),c=landCover(p.x,p.z)
    if((c&15)!==0||(c>>4)<13)continue
    const [r,g,b]=at(d,l);woods+=g>r&&g>b?1:-1
  }
  assert.ok(woods>20,'green woods '+woods)
  const wet=l=>{const p=sidePoint(4900,l);return map.wet(p.x,p.z)}
  assert.equal(wet(600),true,'Lake George on the right');assert.equal(wet(-600),false,'land on the left')
})

test('The map is drawn once in tiles, and the lake is named on open water ahead',()=>{
  const c=context({width:768,height:384}),car=d=>roadPoint(d,1.8)
  let drawn=0;const tile=map.tile.bind(map);map.tile=(...a)=>{drawn++;return tile(...a)}
  map.paint(c,car(4900),heading(4900),301,174,.442)
  const first=drawn;assert.ok(first>=2&&first<16,'tiles '+first)
  for(let k=1;k<40;k++){const before=drawn;map.paint(c,car(4900+3*k),heading(4900+3*k),301,174,.442);assert.ok(drawn-before<=1,'one tile an update')}
  const spot=map.onWater(car(4900),heading(4900),301,174,.442,b=>b[0]>232&&b[2]<506&&b[1]>4&&b[3]<252)
  assert.ok(spot&&spot[0]>340,'name right of the road')
})

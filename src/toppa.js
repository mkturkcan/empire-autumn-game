// Toppa (patch) • before a player sees it, one look at the first picture: is there a point in it that no program has painted?
// Trees are drawn in two steps, first the depth, then the colour where the depth is EQUAL. For that two programs must put every corner in exactly the
// same place. They promise it (invariant, vegetation.js), and they do so on every card we could try. On a player's Mac trees turned white: the pale
// colour the picture was cleared with. So the game asks its picture. It is cleared in a colour that nothing has; where that is left, there is a hole. Then
// the trees go the short way, cut and painted in one step by the program of the mirrors (scoppia, guardia.js).
// For Macs and iPhones, once, behind the loading screen: one more picture and 24 looks at it. ?toppa=1 does it anywhere, ?toppa=0 nowhere.
import {scoppia,ricuci,rifiuti} from './guardia.js'
import {machine} from './leggero.js'

const how=/[?&]toppa=(\d)/.exec(globalThis.location?.search??'')?.[1],BANDS=24
export function buchi(g,draw){
  const r=g.r,gl=r.getContext(),t=g.mainTarget;let holes=0,broken=0
  g.vuoto=true;r.setClearColor(0xff00ff)
  try{draw()}finally{g.vuoto=false}
  const w=t.viewport.z,h=t.viewport.w,px=new Float32Array(w*8),back=r.getRenderTarget()
  r.setRenderTarget(t)
  // (with several samples in a pixel, contorni.js, the finished picture lies in the other of the two buffers: the one with the samples cannot be read)
  const done=r.properties?.get(t)?.__webglFramebuffer;if(done)r.state.bindFramebuffer(gl.FRAMEBUFFER,done)
  for(let k=0;k<BANDS;k++){ // pairs of rows, from the road up to the tree tops
    gl.readPixels(0,Math.floor(h*(.3+.62*(k+.5)/BANDS)),w,2,gl.RGBA,gl.FLOAT,px)
    for(let i=0;i<px.length;i+=4){const a=px[i],b=px[i+1],c=px[i+2];if(a!==a||b!==b||c!==c)broken++;else if(b<2e-3&&Math.abs(a-1)<2e-3&&Math.abs(c-1)<2e-3)holes++}
  }
  r.setRenderTarget(back)
  return {holes,broken,of:w*2*BANDS}
}
// draw(): one picture as it is. Gives back what was found, null where nobody asks.
export function toppa(g,draw,ask=how?how!=='0':machine.mac){
  if(!ask||g.r.getContext().isContextLost())return null
  const now=buchi(g,draw),out={now},given=[]
  if(now.holes>now.of*1e-4&&scoppia(g.nature,g.r,null,given)){
    out.then=buchi(g,draw)
    // Still open? Then something else is missing in the picture, a sky or a hill whose program does not run, and the trees are innocent. In one step they
    // cost more than twice as much for the whole session (61 and 145 ms on the small test card, Dec 22), so they go back to two.
    if(now.holes-out.then.holes<=now.of*1e-4){ricuci(given);out.back=1;rifiuti.push(`${now.holes} points of the picture stay open, not for the trees`)}
    else rifiuti.push(`depth and colour of the trees do not meet (${now.holes} points open, then ${out.then.holes})`)
    draw() // (once more in its own colours)
  }
  if(now.holes||now.broken)console.warn('toppa',JSON.stringify(out))
  globalThis.__stradaBootTrace?.('toppa',JSON.stringify(out))
  return out
}

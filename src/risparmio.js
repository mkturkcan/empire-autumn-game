// Risparmio (thrift). The chip of a Mac draws a picture tile by tile in a small memory of its own. What is in the picture already has to be fetched for
// that and what is new to be put away again, unless it is told that nobody wants it: 12 bytes for every point of the scene and 5 for the depth of the
// canvas, sixty or a hundred and twenty times a second. Chrome's Metal layer (ANGLE, src/libANGLE/renderer/metal/FrameBufferMtl.mm) knows two ways to tell it:
//   intero(r,t)   wipes a picture whole, although only a part of it is used (the scene, once the resolution has stepped down). Wiping a part fetches all
//                 of it, 1353; wiping all fetches nothing, 1416. True: it is done, draw without wiping again
//   scarta(r)     the depth of what was just drawn is not wanted any more, 1476. Last of all: whatever is drawn there afterwards fetches the picture again
// Both do nothing elsewhere: a card that draws straight into its memory gains nothing by it.
import {Color} from 'three'
import {machine} from './leggero.js'
const tone=new Color()
export function intero(r,t){
  if(!machine.metal||!t?.scissorTest)return false
  const {depth,color}=r.state.buffers
  t.scissorTest=false;r.setRenderTarget(t)
  r.setClearColor(r.getClearColor(tone),r.getClearAlpha());depth.setTest(true);depth.setMask(true);color.setMask(true)
  r.clear()
  t.scissorTest=true;r.setRenderTarget(t)
  return true
}
export function scarta(r){
  if(!machine.metal)return
  const gl=r.getContext();gl.invalidateFramebuffer(gl.FRAMEBUFFER,[r.getRenderTarget()?gl.DEPTH_ATTACHMENT:gl.DEPTH])
}

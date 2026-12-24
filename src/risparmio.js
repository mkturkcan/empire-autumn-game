// Risparmio (thrift). The chip of a Mac or an iPhone draws a picture tile by tile in a small memory of its own. What is in the picture already has to be fetched for
// that and what is new to be put away again, unless it is told that nobody wants it: 12 bytes for every point of the scene and 5 for the depth of the
// canvas, sixty or a hundred and twenty times a second. The Metal layer of Chrome and Safari (ANGLE, src/libANGLE/renderer/metal/FrameBufferMtl.mm) knows two ways to tell it:
//   intero(r,t)   wipes a picture whole, although only a part of it is used (the scene, once the resolution has stepped down). Wiping a part fetches all
//                 of it, 1353; wiping all fetches nothing, 1416. True: it is done, draw without wiping again
//   scarta(r)     the depth of what was just drawn is not wanted any more, 1476. Last of all: whatever is drawn there afterwards fetches the picture again
// Both do nothing elsewhere: a card that draws straight into its memory gains nothing by it.
//   liste(gl)     and so that nobody waits: before a list of corners (an index buffer) is drawn, the processor reads it (for the mark that ends a strip,
//                 VertexArrayMtl.mm 881), and it waits as long as the chip has a hand in it. If only a part of a list is new and the picture before is not
//                 finished yet, the chip copies the old rest over (BufferMtl.mm 734): everything drawn so far had to be done first, a stop of one picture
//                 or more. The earth at the foot of the walls did that 145 times in a kilometre of Whiteface. A whole list goes into fresh memory at once.
//                 The same with corners of which a piece is new that is no multiple of four bytes (847): parts that fall off a car.
import {Color} from 'three'
import {machine} from './leggero.js'
const tone=new Color()
export function intero(r,t){
  if(!machine.mac||!t?.scissorTest)return false
  const {depth,color}=r.state.buffers
  t.scissorTest=false;r.setRenderTarget(t)
  r.setClearColor(r.getClearColor(tone),r.getClearAlpha());depth.setTest(true);depth.setMask(true);color.setMask(true)
  r.clear()
  t.scissorTest=true;r.setRenderTarget(t)
  return true
}
export function liste(gl){
  if(!machine.mac)return
  const {ELEMENT_ARRAY_BUFFER:LIST,ARRAY_BUFFER:CORNERS,DYNAMIC_DRAW}=gl,sub=gl.bufferSubData
  gl.bufferSubData=function(kind,at,data,from=0,n=0){
    const b=data?.BYTES_PER_ELEMENT,end=n?from+n:data?.length
    // (three.js hands over the whole array and says which part of it is new)
    if(b&&at===from*b){
      if(kind===LIST)return gl.bufferData(kind,data,DYNAMIC_DRAW)
      if(kind===CORNERS&&(at%4||(end-from)*b%4)){
        const k=4/b,f=from-from%k,e=Math.min(data.length,Math.ceil(end/k)*k)
        return e*b%4?gl.bufferData(kind,data,DYNAMIC_DRAW):sub.call(gl,kind,f*b,data,f,e-f)
      }
    }
    return sub.apply(gl,arguments)
  }
}
export function scarta(r){
  if(!machine.mac)return
  const gl=r.getContext();gl.invalidateFramebuffer(gl.FRAMEBUFFER,[r.getRenderTarget()?gl.DEPTH_ATTACHMENT:gl.DEPTH])
}

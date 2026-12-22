// The edges of a car body (filo-spigoli.js), found beside the main thread.
import {spigoli} from './filo-spigoli.js'
// Left out: the cabin and the weave of the dark parts, a cloud of lines inside the car.
globalThis.onmessage=({data:{id,position,index,finish}})=>{
  let lines
  try{lines=spigoli(position,index,finish??new Uint8Array(position.length/3*2),{leave:[14,18]})}catch{lines=new Float32Array(0)}
  postMessage({id,lines},[lines.buffer])
}

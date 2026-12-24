import test from 'node:test'
import assert from 'node:assert/strict'
import {liste} from '../src/risparmio.js'
import {machine} from '../src/leggero.js'

const LIST=34963,CORNERS=34962
function chip(){
  const log=[],gl={ELEMENT_ARRAY_BUFFER:LIST,ARRAY_BUFFER:CORNERS,DYNAMIC_DRAW:35048,bufferData:(k,d)=>log.push(['whole',k,d.length]),bufferSubData:(...a)=>log.push(['part',...a.map(x=>x?.length??x)])}
  return {gl,log}
}
const mac=run=>{const was=machine.mac;machine.mac=1;try{run()}finally{machine.mac=was}} // (Chrome, Safari and an iPhone alike)

test('on a Mac a list of corners that changes is handed over whole, so nobody waits for the chip',()=>mac(()=>{
  const {gl,log}=chip(),list=new Uint16Array(300);liste(gl)
  gl.bufferSubData(LIST,0,list,0,90);gl.bufferSubData(LIST,24,list,12,90);gl.bufferSubData(LIST,0,list)
  assert.deepEqual(log,[['whole',LIST,300],['whole',LIST,300],['whole',LIST,300]])
}))
test('corners in pieces of four bytes go as they are, odd pieces grow to the next four, odd ends go whole',()=>mac(()=>{
  const {gl,log}=chip(),floats=new Float32Array(90),even=new Int16Array(40),odd=new Int16Array(41);liste(gl)
  gl.bufferSubData(CORNERS,12,floats,3,6);gl.bufferSubData(CORNERS,8,even,4,6);gl.bufferSubData(CORNERS,6,even,3,6);gl.bufferSubData(CORNERS,0,odd);gl.bufferSubData(CORNERS,60,odd,30,11)
  assert.deepEqual(log,[['part',CORNERS,12,90,3,6],['part',CORNERS,8,40,4,6],['part',CORNERS,4,40,2,8],['whole',CORNERS,41],['whole',CORNERS,41]])
}))
test('elsewhere nothing changes',()=>{
  const {gl}=chip(),was=gl.bufferSubData,own=machine.mac;machine.mac=0
  try{liste(gl);assert.equal(gl.bufferSubData,was)}finally{machine.mac=own}
})

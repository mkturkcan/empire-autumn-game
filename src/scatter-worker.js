import {scatter} from './scatter.js'
import {roadData} from './road.js'
import {CHUNK} from './route.js'
import {casters,soilTile} from './soil.js'
import {sottile} from './rupe.js'
import {senza} from './ribalta.js'
import {fuori} from './dentro.js'

const supports=new Map()
function keep(index,items){
  if(!supports.has(index))supports.set(index,casters(items))
  return supports.get(index)
}

if(typeof self!=='undefined')self.onmessage=({data:{kind,index,lite,grosso}})=>{
  if(kind==='lite'){sottile(grosso);senza(lite)} // (a worker cannot see which game the page plays)
  else if(kind==='soil'){
    const data=soilTile(index,k=>supports.get(k)??keep(k,fuori(scatter(k))))
    self.postMessage({kind,index,data},[data.pixels.buffer])
  }else if(kind==='grove'){
    const data=fuori(scatter(index))
    for(const k of supports.keys())if(Math.abs(k-index)>12)supports.delete(k)
    keep(index,data)
    self.postMessage({kind,index,data},[data.buffer])
  }else{
    const data=roadData(index*CHUNK)
    const buffers=[]
    for(const {packet} of data)for(const value of Object.values(packet)){
      if(ArrayBuffer.isView(value))buffers.push(value.buffer)
    }
    self.postMessage({kind,index,data},buffers)
  }
}

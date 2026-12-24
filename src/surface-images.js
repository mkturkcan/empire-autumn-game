import * as T from 'three'
import {asset} from './asset.js'
import {lite,lavish} from './leggero.js'
import {pacco} from './deposito.js'

// Half-size base mip on phones (halves, apparecchi.js). These are distant panoramas and the
// architecture atlases, all addressed in continuous UV coordinates.
// Leave road markings, near foliage, signage, paint and instruments alone.
const compact=new Set(['luce.webp','tramonto.webp','aretes.webp','treeline.webp',
  'villages.webp','stella.webp','bridges.webp','forte.webp','tunnels.webp'])

export function mipSize(file,w,h,small,maxSide){
  let shift=small&&compact.has(file)?1:0
  while(Math.max(w,h)/2**shift>maxSide&&shift<12)shift++
  return [Math.max(1,w>>shift),Math.max(1,h>>shift)]
}

const normal=new T.TextureLoader()
const path=file=>asset('./surface/'+file)
// Whoever wants the points of a picture for himself says so before it is asked for, lettori['name.png']=texture=>…, and gets them in the moment they are there. A moment
// later the picture lies on the card and nowhere else (arrivi.js).
export const lettori={}
export function materialImage(file,bank){
  // (itch.io edition: affina.js answers, every atlas starts at half size there)
  return (!bank||pacco||!compact.has(file)?normal.loadAsync(path(file)):bank.load(file)).then(t=>{lettori[file]?.(t);return t})
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,16))

// Do not use a 2D canvas as a conversion step. Several atlases store
// roughness or occlusion in alpha, independent of the RGB data.
// Retain the reduced source so WebGL can restore it after a context loss.
export class SurfaceImages {
  constructor(halves,index,maxSide,redraw,source=new T.ImageLoader()){
    this.halves=halves
    this.small=lite&&!lavish||halves&&index<=1
    this.maxSide=maxSide||8192
    this.redraw=redraw
    this.source=source
    this.items=[]
  }
  async sample(file,small){
    const original=await this.source.loadAsync(path(file))
    const {width:w,height:h}=original
    const [x,y]=mipSize(file,w,h,small,this.maxSide)
    if((x!==w||y!==h)&&typeof createImageBitmap==='function'){
      try{
        const resized=await createImageBitmap(original,{
          imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none',
          resizeWidth:x,resizeHeight:y,resizeQuality:'medium'
        })
        if(resized.width===x&&resized.height===y)return {image:resized,flipY:false}
        resized.close?.()
      }catch{}
    }
    return {image:original,flipY:true}
  }
  async load(file){
    const small=this.small
    const data=await this.sample(file,small)
    const texture=new T.Texture(data.image)
    texture.flipY=data.flipY
    texture.needsUpdate=true
    this.items.push({file,texture,small})
    return texture
  }
  select(index){
    const small=lite&&!lavish||this.halves&&index<=1
    if(small===this.small)return
    this.small=small
    // Scrubbing through presets must not enqueue full texture sets.
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>this.refresh(),550)
  }
  async refresh(){
    if(this.pending)return
    this.pending=true
    try{
      for(;;){
        const small=this.small
        for(const entry of this.items){
          if(small!==this.small)break
          if(entry.small===small)continue
          let data
          try{data=await this.sample(entry.file,small)}
          catch{continue} // Keep the resident version if connectivity drops.
          if(small!==this.small){data.image.close?.();break}
          const t=entry.texture,old=t.image
          t.dispose()
          t.image=data.image
          t.flipY=data.flipY
          t.needsUpdate=true
          entry.small=small
          old.close?.()
          this.redraw?.()
          await tick()
        }
        if(small===this.small)break
      }
    }finally{this.pending=false}
  }
}

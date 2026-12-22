// Controluce • the trees that cast into the near sun map.
// A circle round the car used to decide: inside it a tree cast with its mesh,
// outside with its far card. At every refresh of the map some trees went from
// the one to the other, and the pattern on the road changed 40 to 60 m ahead.
// Now the map decides: every tree whose crown reaches into it casts with the
// middle mesh, strip by strip. That is less to draw than the circle was, whose
// trees went into every strip (Cinematic, ny23a: 2.2 for 3.7 million triangles).
// On the lighter presets the cards cast alone, everywhere (vegetation.js, soloCarte).
import * as T from 'three'
import {STRIDE,crown} from './scatter.js'
import {CHUNK} from './route.js'
import {fit} from './grove-view.js'

export class Controluce{
  constructor(sets,landscape){
    this.landscape=landscape
    this.root=new T.Group()
    this.root.name='Controluce • casters'
    this.root.visible=false
    this.sets=[18,19,20,21,22].map(i=>{
      const host=sets[i],m=new T.InstancedMesh(host.geometry,host.material,1)
      m.count=0
      fit(m,512)
      m.instanceColor.array.fill(1)
      m.name=host.name+' caster'
      m.layers.mask=host.layers.mask
      m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false
      this.root.add(m)
      return m
    })
    this.stems=new WeakMap()
    this.found=[[],[],[],[],[]]
    this.need=new Uint32Array(5)
    this.cast=0
  }
  // Where the near trees of a chunk stand in its packet, and the box around them.
  grove(items){
    let g=this.stems.get(items)
    if(g)return g
    const at=[];let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
    for(let j=0;j<items.length;j+=STRIDE)if(items[j+19]<5){
      const x=items[j+12],y=items[j+13],z=items[j+14]
      at.push(j);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z)
    }
    g={at:Uint32Array.from(at),x:(x0+x1)/2,y:(y0+y1)/2+12,z:(z0+z1)/2,r:at.length?Math.hypot(x1-x0,y1-y0+24,z1-z0)/2+14:-1}
    this.stems.set(items,g)
    return g
  }
  // c: the camera of the map. a to b: the strip, in parts of its width. d: station of the map.
  aim(c,a,b,d){
    const e=c.matrixWorldInverse.elements,w=c.right-c.left,l=c.left+w*a,r=c.left+w*b,lo=c.bottom,hi=c.top,k0=Math.floor(d/CHUNK),{found,need}=this
    need.fill(0)
    for(let k=k0-3;k<=k0+6;k++){
      if(!this.landscape.grove.has(k))continue // never build a chunk for a shadow
      const items=this.landscape.get('grove',k),g=this.grove(items)
      if(g.r<0)continue
      const u=e[0]*g.x+e[4]*g.y+e[8]*g.z+e[12],v=e[1]*g.x+e[5]*g.y+e[9]*g.z+e[13]
      if(u+g.r<l||u-g.r>r||v+g.r<lo||v-g.r>hi)continue
      for(const j of g.at){
        const id=items[j+19],[wide,tall]=crown[id],half=.56*wide*Math.hypot(items[j],items[j+1],items[j+2])+.6
        const x=items[j+12],y=items[j+13],z=items[j+14],ux=items[j+4]*tall*1.06,uy=items[j+5]*tall*1.06,uz=items[j+6]*tall*1.06
        const u0=e[0]*x+e[4]*y+e[8]*z+e[12],u1=u0+e[0]*ux+e[4]*uy+e[8]*uz
        if(Math.max(u0,u1)+half<l||Math.min(u0,u1)-half>r)continue
        const v0=e[1]*x+e[5]*y+e[9]*z+e[13],v1=v0+e[1]*ux+e[5]*uy+e[9]*uz
        if(Math.max(v0,v1)+half<lo||Math.min(v0,v1)-half>hi)continue
        const list=found[id],n=need[id]++
        if(n<list.length){list[n].items=items;list[n].j=j}else list.push({items,j})
      }
    }
    this.cast=0
    for(let id=0;id<5;id++){
      const o=this.sets[id],n=need[id],list=found[id]
      if(fit(o,n))o.instanceColor.array.fill(1)
      const m=o.instanceMatrix.array
      for(let i=0;i<n;i++){const {items,j}=list[i];for(let q=0;q<16;q++)m[i*16+q]=items[j+q]}
      o.count=n;o.visible=n>0;this.cast+=n
      if(!n)continue
      const f=o.instanceMatrix;f.clearUpdateRanges();f.addUpdateRange(0,n*16);f.needsUpdate=true
    }
  }
}

import * as T from 'three'
import {meadowGeometry,meadowMaterial} from './meadow.js'
import {crownMesh,relaxSprays} from './nature-lod.js'
import {binary} from './asset.js'
import {profiles} from './fidelity.js'
import {CHUNK,roadPoint,heading,real} from './route.js'
import {STRIDE,CESPO} from './scatter.js'
import {rich,lavish,lite,apparecchio} from './leggero.js'
import {plantMaterials} from './vegetation.js'
import {cartaMaterial} from './carte.js'
import {rockMaterials} from './roccia.js'
import {arbor,scanConifers} from './arbor.js'
import {chioma as chiomaVecchia} from './chioma.js'
import {chioma as chiomaNuova} from './chioma2.js'
import {cespo} from './cespo.js'
import {prova} from './prova.js'
import {dirada} from './conifere.js'
import {parti} from './spartito.js'
const chioma=prova?chiomaNuova:chiomaVecchia
const specchiati=typeof location==='undefined'||!/[?&]specchio=0/.test(location.search) // (to compare: the wet road as of 03:00)
import {Lontano,RINGS} from './lontano.js'
import {Landscape} from './landscape.js'
import {Falesia} from './falesia.js'
import {Pietra} from './pietra.js'
import {Argine} from './argine.js'
import {StoneView} from './stone-view.js'
import {GroveView,fit} from './grove-view.js'
import {POCO,piccoli,FRONDA,AGHI,AMPIA,CESPI,ampio,folla} from './cambio.js'
import {Controluce} from './controluce.js'
import {Filare} from './filare.js'
import {Massi} from './masso.js'
import {bayStones} from './bay-stones.js'
import {fette} from './primo.js'

export async function habitatData(){
  const res=await binary('./models/pass.bin')
  const buf=await res.arrayBuffer(),scans=await scanConifers()
  let p=0
  const one=id=>{
    const [n,i]=new Uint32Array(buf,p,2);p+=8
    const v=new Float32Array(buf,p,n*12);p+=n*48
    const idx=new Uint32Array(buf,p,i);p+=i*4
    const g=new T.BufferGeometry()
    const f=new T.InterleavedBuffer(v,12)
    g.setAttribute('position',new T.InterleavedBufferAttribute(f,3,0))
    g.setAttribute('normal',new T.InterleavedBufferAttribute(f,3,3))
    g.setAttribute('uv',new T.InterleavedBufferAttribute(f,2,6))
    g.setAttribute('info',new T.InterleavedBufferAttribute(f,4,8))
    g.setIndex(new T.BufferAttribute(idx,1))
    if(id<5)relaxSprays(g,id>=3)
    g.computeBoundingSphere()
    return id<5?scans[id]||(real?chioma(id):arbor(id)):g
  }
  // (in pieces, primo.js: five crowns are a quarter of a second and more)
  return fette(function*(){const all=[];for(let id=0;id<11;id++){all.push(one(id));yield}return all}())
}
function growth(id){
  const pos=[],uv=[],info=[],idx=[]
  const cell=id-5
  const u0=cell%4*.25+.0007,v0=.75-Math.floor(cell/4)*.25+.0007
  const fern=id===11,litter=id===16,poster=id===17
  const planes=fern?7:litter||poster?1:id===12?2:3
  const spans=fern?5:poster?4:litter?1:2
  // Empty margins in the original botany atlas. Leave at least 14 texels
  // of transparent bleed before the foliage begins on each trimmed side.
  const half=fern?.37:litter?.417:.5
  const bottom=litter?.052:0
  const top=fern||poster?1:litter?.948:id===14||id===15?.837:.89
  for(let i=0;i<planes;i++){
    const a=fern?i*2.399:i/planes*Math.PI
    const u=Math.cos(a),v=Math.sin(a)
    for(let k=0;k<=spans;k++){
      const t=poster?[0,.15,.46,.74,1][k]:k===0?bottom:k===spans?top:k/spans,j=pos.length/3
      for(const x of [-half,half]){
        let w=x,h=t,reach=0
        if(fern){
          const c=i/planes
          h=t*(.723+.623*c)-t*t*(.606-.161*c)
          reach=t*(.831-.568*c)+t*t*.104
          w=x*.371
        }else if(litter){
          h=0;reach=t-.5
        }else if(!poster){
          reach=(i===0?-.18:i===1?.214:.024)*t*t
          w*=1-.137*t*t
          h*=1-i*.078
        }
        pos.push(u*w+v*reach,h,v*w-u*reach)
        if(poster)uv.push(.5+x,t)
        else uv.push(u0+(.5+x)*.2486,v0+t*.2486)
        const oc=litter?.917:fern?.517+.448*t:.369+t*.714
        info.push(poster?5:4,oc,1,litter||poster?0:t)
      }
      if(k)idx.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('info',new T.Float32BufferAttribute(info,4))
  geo.setIndex(idx);geo.computeVertexNormals()
  // Give intersecting sprays one rounded light field. A vertical leaf wall
  // should not flash between its front and back faces as the car passes.
  if(!fern&&!litter&&!poster){
    const normal=geo.attributes.normal
    for(let i=0;i<pos.length;i+=3)normal.setXYZ(i/3,pos[i],.069+pos[i+1]*.509,pos[i+2])
    geo.normalizeNormals()
  }
  return geo
}

function upload(attribute,count){
  if(count===0)return
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}
const names=['Oak','Maple','Birch','Fir','Cypress','Rock A','Rock B','Rock C','Rock D','Scree A','Scree B','Fern','Grass','Wildflower','Shrub','Spurge','Leaf litter','Tree line']
export class Nature {
  constructor(geos,u,landscape=new Landscape(),relief=null,strata=null,bankBeds=null){
    this.root=new T.Group()
    this.root.name='Passo | road forest'
    this.landscape=landscape
    Object.assign(this,plantMaterials(u))
    Object.assign(this,rockMaterials(this.mat.uniforms))
    // (the brush of the wood's edge takes the place of the crossed cards that no real road draws any more; ?cespugli=0 without it)
    this.brush=rich&&!!real&&!/[?&]cespugli=0/.test(globalThis.location?.search??'')
    for(let i=11;i<=17;i++)geos.push(i===14&&this.brush?cespo():growth(i))
    geos.push(...geos.slice(0,5).map(crownMesh),meadowGeometry(),...this.brush?[cespo(1),cespo(2)]:[]) // (24, 25: the other two forms of a shrub)
    this.meadow=meadowMaterial(u)
    this.sets=geos.map((geo,id)=>{
      const m=new T.InstancedMesh(geo,id===23?this.meadow:id>=5&&id<=10?this.rock:this.mat,id===17?1:256) // grown on demand (fit)
      m.count=0;m.frustumCulled=false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.setColorAt(0,new T.Color(1,1,1))
      m.instanceColor.setUsage(T.DynamicDrawUsage)
      m.name=id===23?'Verge • meadow':id>23?'Shrub '+(id-22):id>17?names[id-18]+' middle':names[id]
      m.renderOrder=id>=23?4:id<5?2:id<11?0:id===17?6:id>17?3:4
      m.layers.set(3)
      this.root.add(m)
      return m
    })
    this.filare=new Filare(this.sets[17])
    this.root.add(this.filare.root)
    this.need=new Uint32Array(this.sets.length)
    if(real){this.controluce=new Controluce(this.sets,landscape);this.root.add(this.controluce.root)}
    if(strata){
      this.pietra=new Pietra(strata,this.rock)
      this.root.add(this.pietra.root)
    }
    // (Bank plants of the invented road: green clods that stood until the scanned boulders had arrived. On the real roads grow the grasses of prato.js, from the first picture on.)
    if(bankBeds&&!real){
      this.banks=new Argine(bankBeds,u)
      this.root.add(this.banks.root)
    }
    if(relief){
      this.falesia=new Falesia(relief,this.crag,this.escarpmentDepth)
      this.root.add(this.falesia.root)
    }
    this.massi=new Massi(this.mat.uniforms)
    this.massi.onReady=()=>{this.last=-1e9}
    this.root.add(this.massi.root)
    this.stoneView=new StoneView(u.playerPos)
    // (in the light game as well: without the depth first the built-in graphics shaded every
    // hidden leaf, 154 ms instead of 55 for a picture)
    this.groveView=new GroveView(this.sets,u.playerPos,{depth:this.treePrepass,color:this.treeColor,parti:parti(this.treeParts)})
    if(real){
      // Far crowns lay their depth first, like the near ones (grove-view.js):
      // thousands of overlapping cards then shade each pixel once. The cards
      // live in static blocks now (sets[17] stays empty), so filare.js keeps
      // one depth twin per block.
      // The light game: the trees of the line that stand in view are one list, nearest first (filare.js), drawn by a pair of programs that know nothing but
      // cards (vegetation.js); the far slopes take one short program in one pass (carte.js), and neither shows what the wood at the road hides (riparo.js).
      // ?carte=0: as in the full game, 1: the line in one pass too, 2: the list, but the far slopes as before, 3: the pair on the blocks of the road.
      const how=this.carte?typeof location==='undefined'?'0':/[?&]carte=(\d)/.exec(location.search)?.[1]??'4':'0',lista=how!=='0'&&how!=='3'
      const carta=lista&&how!=='2'?cartaMaterial(this.mat.uniforms,...RINGS):null
      if(how==='1'){this.sets[17].material=this.carta=carta;this.filare.schiera(carta)}
      else if(lista)this.filare.schiera(this.carte.color,this.carte)
      this.filare.depth=this.carta?null:how!=='0'?{pre:this.carte.pre,color:this.carte.color}:{pre:this.treePrepass,color:this.treeParts?.carte||this.treeColor}
      if(real.skyline&&typeof document!=='undefined'){this.lontano=new Lontano(this.mat.uniforms,carta);this.root.add(this.lontano.root);if(carta){this.lontano.riparo=this.filare.riparo;this.lontano.first=c=>this.filare.gather(c,true)}}
      if(this.treeParts?.carte&&specchiati)this.mirrored(parti(this.treeParts))
    }
    this.last=-999
    this.density=1
    this.view=profiles[2]
    this.farRecords=new WeakMap()
    this.room(lite&&!lavish?24000:160000)
  }
  // Space for n plants of a survey; what is already in it stays.
  room(n){
    const a=new Float32Array(n*STRIDE),b=new Uint8Array(n)
    if(this.selection){a.set(this.selection);b.set(this.bucket)}
    this.selection=a;this.bucket=b
  }
  silhouettes(chunk){
    // Beyond the rock belt only trees are tall enough to reach the sky.
    // Peel those rows out once. They share lifetime with the worker
    // packet and never force traversal of the distant ground cover again.
    let rows=this.farRecords.get(chunk)
    if(rows)return rows
    let size=0
    for(let i=19;i<chunk.length;i+=STRIDE)if(chunk[i]===17)size+=STRIDE
    rows=new Float32Array(size)
    for(let i=0,k=0;i<chunk.length;i+=STRIDE){
      if(chunk[i+19]!==17)continue
      for(let j=0;j<STRIDE;j++)rows[k++]=chunk[i+j]
    }
    this.farRecords.set(chunk,rows)
    return rows
  }
  updateRelief(orbit){
    const cut=this.stoneView.active?this.stoneView:null
    const origin=cut?cut.eye:this.origin
    // Scanned flora and stones (masso.js, flora.js) replace the procedural
    // bank habitat: its strap grass, flake stones and root wedges.
    if(!this.massi.ready)this.banks?.populate(this,origin,this.fx,this.fz,this.aperture,orbit,cut)
    if(!this.massi.ready)this.pietra?.populate(this,origin,this.fx,this.fz,this.aperture,orbit,cut)
    this.falesia?.populate(this,origin,this.fx,this.fz,this.aperture,orbit,cut)
  }
  // Travel of the gust fronts, integrated like the grass's (prato.js).
  wind(){
    const u=this.mat.uniforms,w=u.windGust?.value,now=u.clock?.value??0,dt=Math.min(.1,Math.max(0,now-(this.blown??now)))
    this.blown=now
    if(u.trapasso)u.trapasso.value=dt>0?(u.trapasso.value+.618034)%1:0
    if(!w)return
    const p=u.windPath.value,v=dt*(2.5+1.2*w.z)
    p.x+=w.x*v;p.y+=w.y*v
  }
  // Real roads: the far crowns are baked from the same trees at 26 px/m, so
  // they take over where the screen falls to that density.
  get wood(){
    if(!real)return this.view
    // In snow the hardwoods are bare: a crown of twigs looks the same
    // from a card sooner, and drawn in full, see-through, it costs the most.
    const snow=(this.mat?.uniforms.snowCover?.value??0)>.3
    if(this.woodFor!==this.view||this.woodSnow!==snow){
      this.woodFor=this.view;this.woodSnow=snow
      if(piccoli.value.x)piccoli.value.y=snow?1:POCO
      if(this.mat)dirada(this.sets,this.view.plants??1,this.mat.uniforms) // fewer, wider shoots on the needle trees
      // (the light game: crowns with branches only to 25 m, they were half of its picture; on a strong Mac to 90, beyond 58 with half of the triangles
      // (grove-view.js): nearer than 50 m nothing in the middle of the picture may turn from a card into a tree)
      this.woodView={...this.view,limbs:this.view.limbs*(snow?.86:1),crown:Math.min(this.view.crown,this.view.lite&&real?this.view.rich?apparecchio.crowns[snow?1:0]:25:snow?120:150)}
    }
    return this.woodView
  }
  // Where trees of boughs and leaves give way to their cards. (rich: late and quickly, and as far out as the triangles of this place allow, cambio.js ampio)
  border(){const v=this.wood,k=v.rich?ampio.value:1;this.mat.uniforms.woodRange.value.set(v.limbs,v.crown*k*(v.rich?.8:.59),v.crown*k,v.forest)}
  populate(d,force=false,orbit=false,driver=false,camera=null){
    this.wind()
    this.lontano?.update(camera)
    this.eye=camera
    // grace: metres the renderer lets a survey wait when its frame is already full
    const rebuild=force||Math.abs(d-this.last)>=5.5+(this.grace||0)||!!orbit!==this.orbit||
      driver!==this.driver||this.lastDensity!==this.density||this.cachedView!==this.view
    const update=this.stoneView.begin(d,camera,orbit,rebuild)
    if(!rebuild){
      if(update){
        this.updateRelief(orbit)
        // The distant rocks remain in the shadow and reflection passes.
        // Refresh their main-view substitution flags after a lens change.
        if(this.falesia)for(let k=5;k<=10;k++){
          if(this.falesia.dirtyMask&(1<<(k-5)))upload(this.sets[k].instanceMatrix,this.sets[k].total)
        }
      }
      this.groveView.update(camera,this.wood,false,update&&!!this.falesia?.dirtyMask)
      this.border()
      return
    }
    this.last=d;this.orbit=!!orbit;this.driver=driver;this.lastDensity=this.density
    this.cachedView=this.view
    const view=this.wood
    const c=Math.floor(d/CHUNK),begin=c-(orbit?view.rear:real||driver?3:2)
    const end=c+Math.ceil((view.forest+14)/CHUNK)
    this.landscape.warm(c)
    const eye=roadPoint(d)
    const angle=heading(d),fx=Math.sin(angle),fz=-Math.cos(angle)
    const density=this.density
    const aperture=camera?Math.max(.92,Math.tan(camera.fov*Math.PI/360)*camera.aspect+.193):2.73
    this.mat.uniforms.woodAnchor.value.set(eye.x,eye.z)
    this.mat.uniforms.woodScale.value=density
    this.border()
    // (the rich form: as far as the lists may ask for before the next survey, grove-view.js affolla)
    const crown=view.crown*(view.rich?Math.min(AMPIA,ampio.value+.12):1),vicino=view.rich?Math.min(AMPIA,folla.value.y+.12):1
    // (through a hairpin one looks at trees whose station lies behind: they stay whole for 185 m)
    const rearTrees=orbit?view.back-10:real?218:driver?148:125
    this.mat.uniforms.woodRear.value=rearTrees
    this.meadow.uniforms.grassRange.value=density
    for(const o of this.sets){o.count=0;o.short=0;o.casters=0}
    let length=0
    this.massi.begin(view.stone+9)
    let selected=this.selection,bucket=this.bucket
    const push=(items,j,id,band,skip=0)=>{
      if(length>=bucket.length){this.room(2*length);selected=this.selection;bucket=this.bucket}
      const offset=length*STRIDE
      for(let r=0;r<STRIDE;r++)selected[offset+r]=items[j+r]
      if(skip)selected[offset+7]=skip
      selected[offset+19]=id
      bucket[length++]=band
    }
    for(let k=begin;k<=end;k++){
      // Past the stones only the tree line is left, and that is static (filare.js).
      if(k*CHUNK>d+view.stone+20||(k+1)*CHUNK<d-view.stone-20)continue
      const items=this.landscape.get('grove',k)
      for(let j=0;j<items.length;j+=STRIDE){
        const id=items[j+19]
        if(id===17)continue
        const dx=items[j+12]-eye.x,dz=items[j+14]-eye.z
        if(id>=CESPO&&id<CESPO+3){
          if(this.brush&&dx*dx+dz*dz<(CESPI[1]+9)**2&&(orbit||dz*fz+dx*fx>-14))push(items,j,id===CESPO?14:id-CESPO+23,0)
          continue
        }
        // Sottobosco, Pietra and Argine are culled independently.
        if(id>=24){
          // Pietra's exposed beds and scree become scanned stones too.
          if((id>=27&&id<=30||id===32)&&this.massi.ready){
            const r=Math.hypot(dx,dz)
            if(r<=view.stone+9&&(orbit||dz*fz+dx*fx>=-20))this.massi.take(items,j,id,r)
          }
          continue
        }
        const depth=dz*fz+dx*fx
        if(!orbit&&depth< -(driver&&id<=8?81:44)||id===14&&this.brush)continue
        const range=Math.sqrt(dx*dx+dz*dz)
        const offset=Math.abs(dx*fz-dz*fx)
        // The small understorey is not needed in a reflection or a cast
        // shadow. Discard only those patches safely outside the sight lines.
        if(!orbit&&id>=9&&id<=16&&id!==14&&offset>aperture*(depth+13)+7)continue
        let band=0
        if(id===23){
          if(range>29*density+6||!orbit&&(depth< -10||offset>aperture*(depth+12)+5))continue
        }else if(id<=4){
          if(range>crown+13)continue
          // Include the full reflection fade plus the movement between
          // population updates. A change of bucket has zero visible area.
          band=range<19*density+8.8?0:range<32*density?1:2
          if(!orbit&&depth< -32*density-6)continue
          // small trees leave the hero set sooner (vegetation.js reachLod)
          const reachLod=Math.min(1,Math.max(.32,Math.hypot(items[j+4],items[j+5],items[j+6])*2.6))
          const hero=(orbit||depth>-15&&offset<aperture*(depth+14)+14)&&range<(view.rich?vicino*(id>2?AGHI[1]:FRONDA[1]*reachLod):view.limbs*reachLod)+(view.rich?11:9)
          if(hero)push(items,j,id,band,2)
          push(items,j,id+18,band,hero?1:0)
          continue
        }else if(id<=8){
          if(range>view.stone+9||(!orbit&&depth<(driver?-81:-29)))continue
          // Loose boulders: scanned stones (masso.js) once loaded.
          if(this.massi.take(items,j,id,range))continue
          // The mirror's last ten metres are invisible even when the
          // survey packet is a full update interval behind the camera.
          band=range<53*density+9?0:range<88?1:2
          push(items,j,id,band)
          selected[(length-1)*STRIDE+3]=-view.stone
          continue
        }else if(id<=10){
          const span=36*view.verge
          if(range<=view.stone+9&&(orbit||depth>=-14)&&this.massi.take(items,j,id,range))continue
          if(range>span+9||!orbit&&depth< -14)continue
          push(items,j,id,band)
          selected[(length-1)*STRIDE+3]=-span
          continue
        }else{
          const span=(id===14?87:id===11?36:id===16?39:52)*view.verge
          if(depth< -18&&!orbit||range>span+9)continue
          push(items,j,id,band)
          selected[(length-1)*STRIDE+3]=span
          continue
        }
        push(items,j,id,band)
      }
    }
    this.filare.hold(begin,end,k=>this.landscape.get('grove',k),raw=>this.silhouettes(raw),eye)
    this.need.fill(0)
    for(let n=0;n<length;n++)this.need[selected[n*STRIDE+19]]++
    for(const [i,o] of this.sets.entries())if(i!==17)fit(o,this.need[i],o.pre)
    // A single GPU upload per species. Other passes draw only a near prefix.
    for(let pass=0;pass<3;pass++){
      for(let n=0;n<length;n++){
        if(bucket[n]!==pass)continue
        const j=n*STRIDE,o=this.sets[selected[j+19]]
        const at=o.count
        if(at>=o.instanceMatrix.count){this.overflow=o.name;continue}
        const m=o.instanceMatrix.array
        for(let r=0;r<16;r++)m[at*16+r]=selected[j+r]
        const col=o.instanceColor.array
        col[at*3]=selected[j+16];col[at*3+1]=selected[j+17];col[at*3+2]=selected[j+18]
        o.count++
      }
      if(!pass)for(const o of this.sets)o.short=o.count
      if(pass===1)for(const o of this.sets)o.casters=o.count
    }
    // Pull-off bay boulders: scanned stones at the apron edge.
    if(this.massi.ready)for(const a of bayStones()){const r=Math.hypot(a[12]-eye.x,a[14]-eye.z);if(r<=view.stone+9)this.massi.take(a,0,5,r)}
    this.massi.end()
    this.origin=eye;this.fx=fx;this.fz=fz;this.aperture=aperture
    this.updateRelief(orbit)
    for(const m of this.sets){
      m.total=m.count
      upload(m.instanceMatrix,m.count)
      upload(m.instanceColor,m.count)
    }
    this.groveView.update(camera,this.wood,true,update)
    this.border()
    if(this.mirrorView)this.mirrorView.active=false // (its list is older than the trees)
  }
  // The wet road is pass 1 with its camera. The sun maps are pass 3. With camera and plan of the near one the trees are
  // chosen by that map (controluce.js); else, and on the lighter presets, the cards
  // cast alone. Never both by distance: a shadow would jump where the car goes.
  // What the wet road and the paint of the car mirror: the middle trees and one shrub. As in the main view they lay
  // their depth first and wear the short programs of their kind. In the one long program, each leaf shaded that a
  // nearer one covers again, the trees in the wet road took 10 to 20 ms (at 4K their picture is as large as the
  // screen). No mesh wears that program any more, so nobody waits for its 20 seconds at the start either.
  mirrored(kinds){
    for(const [i,o] of this.sets.entries()){
      if(i===17)o.material=this.treeParts.carte
      if(i>4&&i<11||i===17||i===23)continue
      o.material=kinds(i,o.geometry)||this.treeColor
      if(i<18&&i!==14)continue
      const pre=o.pre=new T.InstancedMesh(o.geometry,this.treePrepass,1)
      pre.instanceMatrix=o.instanceMatrix;pre.instanceColor=o.instanceColor
      pre.name=o.name+' depth';pre.renderOrder=1.5;pre.layers.mask=o.layers.mask;pre.count=0
      pre.visible=pre.frustumCulled=pre.matrixAutoUpdate=pre.matrixWorldAutoUpdate=false
      this.root.add(pre)
    }
    // (and for the wet road only those that its camera sees: a third of the triangles)
    this.mirrorView=new GroveView(this.sets.map((o,i)=>i>17&&i<23?o:null),this.mat.uniforms.playerPos,{depth:this.treePrepass,color:this.treeColor,parti:kinds},true)
  }
  selectPass(pass,camera=null,plan=null){
    const own=this.controluce
    if(own){
      const mesh=own.root.visible=pass===3&&!!camera&&this.view.crown>90
      this.mat.uniforms.soloCarte.value=mesh?0:1
      if(mesh){const n=plan.parts,all=plan.first&&!plan.pending;own.aim(camera,all?0:plan.part/n,all?1:(plan.part+1)/n,plan.anchor)}
    }
    if(this.falesia)this.falesia.root.visible=pass===0
    if(this.pietra)this.pietra.root.visible=pass===0&&!this.massi.ready
    if(this.banks)this.banks.root.visible=pass===0&&!this.massi.ready
    for(let i=0;i<this.sets.length;i++){
      const o=this.sets[i]
      const short=i<9||i>17&&i<23||i===17&&(pass===2||real&&pass===1)
      o.count=pass===3?o.casters:pass&&short?o.short:o.total
      o.visible=o.count!==0&&(pass===0||i>=5&&i<9||i>=17&&i<23||pass===2&&i===14&&!this.brush)
      // a damp road and the car paint blur every branch: cards alone will do. Standing water
      // does not (riflessi.js): there the near trees are drawn as they are.
      if(real&&i>17&&i<23&&pass&&!(pass===1&&this.mat.uniforms.mirrorWood?.value>.5))o.visible=false
    }
    if(this.lontano)this.lontano.root.visible=pass===0
    if(!pass)this.filare.gather(this.eye)
    this.filare.select(pass)
    this.massi.select(pass)
    this.groveView.select(pass===0)
    if(this.mirrorView){
      const wet=pass===1&&!!camera&&this.mat.uniforms.mirrorWood?.value>.5
      if(wet)this.mirrorView.update(camera,this.wood,false)
      this.mirrorView.select(wet)
    }
    for(const o of this.sets)if(o.pre){o.pre.count=o.count;o.pre.visible=o.visible}
  }
}

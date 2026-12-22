// Tappeto • all that lies and grows under the trees of the real roads, in one
// place: shrubs and ferns (macchia.js), fallen leaves (foglie.js), fallen trunks
// (legna.js). They read the maps of the grass survey (prato.js) and lie on the
// ground as it is drawn.
import * as T from 'three'
import {lite} from './leggero.js'
import {Macchia} from './macchia.js'
import {Foglie} from './foglie.js'
import {Legna} from './legna.js'
import {Volo,Scrollo} from './volo.js'

// How far shrubs and leaves reach by preset (fidelity.js labels). How many there
// are says game.view.plants, the budget of everything that is scattered.
const LONTANO={Low:[.45,.35],Auto:[.8,.6],Medium:[.65,.5],High:[.85,.7],'X-High':[.92,.85],Ultra:[1,1],Cinematic:[1.1,1]}
const off=n=>typeof location!=='undefined'&&new RegExp('[?&]'+n+'=0').test(location.search)

export class Tappeto{
  // near, far: the maps of the two surveys and their frames; own: view and wind uniforms of prato.js
  constructor(u,near,far,own,wind,nature,understory){
    this.nature=nature;this.understory=understory
    this.root=new T.Group();this.root.name='Tappeto • shrubs, ferns, leaves'
    // ?macchia=0 and ?foglie=0 show the old plants and leaves, to compare looks and cost.
    // The light game has neither: each vertex reads several maps.
    this.bare=!off('macchia');this.swept=!off('foglie')
    if(this.bare&&!lite){this.macchia=new Macchia(u,near,far,own,wind,()=>nature?.landscape);this.root.add(this.macchia.root)}
    if(this.swept&&!lite){this.foglie=new Foglie(u,near,far,own);this.root.add(this.foglie.root)}
    if(!off('legna')&&!lite){this.legna=new Legna(u,near,far);this.root.add(this.legna.root);this.macchia?.casters.add(this.legna.casters)}
    // what the wind takes off the trees: leaves, twigs, snow (?volo=0: the old leaves of leaves.js)
    if(!off('volo')&&!lite&&nature?.sets){this.volo=new Volo(u,near,far,nature);this.scrollo=new Scrollo(u,near,far,nature);this.root.add(this.volo.mesh,this.scrollo.mesh)}
    this.frame=0;this.few=0
  }
  // What these replace: crossed cards of fern, flower and shrub (nature.js), scanned
  // ferns, shrubs, nettles and saplings (flora.js), leaves of the forest floor
  // (lettiera.js). Their models arrive over the first seconds, one by one. What
  // stays of the forest floor (logs, stumps, twigs, moss) keeps to the budget.
  retire(plants){
    const n=this.nature
    if(n?.sets&&this.bare)for(const i of [11,13,14,15]){
      const o=n.sets[i];if(o)o.layers.mask=0
      const s=n.groveView?.streams?.[i]
      if(s){s.mesh.layers.mask=0;if(s.pre)s.pre.layers.mask=0}
    }
    const old=[this.bare&&'Flora • (fern|shrub|nettle|sapling)|Felce$|Rovo$|Epilobio$',this.foglie&&'Lettiera • Foglie',this.legna?.ready&&'Lettiera • (Tronchi|Ceppi)'].filter(Boolean),re=old.length?new RegExp('^('+old.join('|')+')'):null
    ;(this.understory?.root||this.understory)?.traverse?.(o=>{
      if(!o.isMesh||!o.layers.mask)return
      if(re?.test(o.name)){o.layers.mask=0;return}
      const s=/^(Flora|Lettiera) •/.test(o.name)&&o.geometry.attributes.seed
      if(s)o.geometry.instanceCount=Math.round(s.count*plants)
    })
  }
  update(game,s){
    const [a,b]=LONTANO[game.view?.label]||LONTANO.High,plants=game.view?.plants??1
    if(this.frame++<1200||this.frame%60===0||plants!==this.few){this.few=plants;this.retire(plants)}
    this.macchia?.update(game.camera,s.d,plants,a)
    this.foglie?.update(game.camera,plants,b)
    this.legna?.update(game.camera,s.d,plants,a)
    const U=game.u;this.volo?.update(game.camera,s,plants,U.rain.value,U.snowCover.value,U.damp.value);this.scrollo?.update(game.camera,s,plants,U.snowCover.value)
    if(game.leaves){game.leaves.loose=!!this.foglie;game.leaves.volo=!!this.volo}
  }
  // Shrubs in the near sun map (renderer.js, shadow()).
  cast(r,c){if(this.macchia&&(this.macchia.dens||0)>.5)this.macchia.cast(r,c,this.legna?.any)}
}

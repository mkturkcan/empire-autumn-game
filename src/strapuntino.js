// Strapuntino (folding seat): a phone fetches the cockpit when somebody wants to sit in it, not before. Its shapes, dials, gloves, hides and programs took some thirty
// megabytes of the page and fifteen of the card from the first second on, on the machine that has the least to give (apparecchi.js: cabin).
// Until then this stands in its place and does nothing. Who chooses the seat sees the road over the bonnet until everything is there, one or two seconds.
import * as T from 'three'

export const HOOD=2,SEAT=4
export class Strapuntino{
  folded=true
  constructor(u,load){
    this.u=u;this.load=load
    this.root=new T.Group();this.root.name='Verona | driver compartment';this.root.visible=false
    this.depth=[];this.screens=[];this.depthEnabled=this.imperial=this.hands=false
    this.pivot=new T.Vector3();this.selector=new T.Vector3();this.ruota=new T.Matrix4()
    this.sunMap={scene:new T.Scene(),update(){}}
  }
  update(){}
  reflect(){}
  moveEye(){}
  repair(){}
  impact(){}
  // The real one in this one's place, with its programs linked and its first shapes made.
  open(g,s){
    if(this.lost)return
    return this.coming??=(async()=>{
      const c=await this.load(this.u),r=g.r,was=r.getRenderTarget()
      c.imperial=this.imperial;c.hands=this.hands
      r.setRenderTarget(g.mainTarget);const linked=r.compileAsync(c.root,g.camera,g.scene);r.setRenderTarget(was)
      await linked
      for(let i=0;i<9&&!c.prepara(s,g.car);i++)await new Promise(k=>setTimeout(k))
      c.imperial=this.imperial;c.hands=this.hands
      g.scene.remove(this.root);g.scene.add(c.root);g.cockpit=c;g.force=true;this.folded=false
    })().catch(e=>{console.warn('The cockpit did not come:',String(e));this.coming=null;this.lost=true})
  }
}

// Prua (the bow) • what the driver sees of his own car through the screen: bonnet, wings, arms of the mirrors, the blade of the plow. The three interiors of
// the packet have the bonnet of their sports car with them (cockpit.js); a car that came later shows its own sheet instead: the triangles of its body that
// lie ahead of the screen, drawn with the body's own points and paint, so that dents, snow, dirt and wet are the same as from outside.
import * as T from 'three'
import {models,shapes} from './fleet.js'
import {cabine} from './cabina.js'
import {piani} from './salotti.js'
import {vela} from './veli.js'

const {abs,max,min}=Math
// Foot of the screen in the middle (y, z), and how far aft beside it the wings are shown. The posts and the roof stay away: the interior has its own.
const piede={
  coupe:[.985,-.645],hauler:[1.378,-1.56],summit:[1.12,-1.045],trooper:[1.03,-.965],rally:[.965,-.95],volta:[.915,-1.02],fast69:[.925,-.655],ridge:[1.19,-.66],plow:[1.72,-1.63],bus:[1.69,-3.42],
  farm:[1.25,-.62],fire:[1.71,-1.13],hyper:[.765,-1.03],roadster:[.915,-.435],
  trillium:[.955,-1.045],shale:[1.348,-1.60],keuka:[1.073,-1.12],suv:[1.105,-1.03],crew:[1.372,-1.465],wagon:[1.02,-1.04],berlina:[.975,-1.10],breakneck:[.940,-.985]
}
// How far out beside the screen the wings and arms begin.
const lati={bus:1,plow:1,fire:.92,farm:.74}
// A screen that stands nearly as far ahead as the front axle: the wings run on beside it, whole, louvres and all, as far aft as this and below this height; ahead of
// it the sheet goes on to the edge of the glass, which bends back towards the posts.
// (third: in the middle nothing black above this height, or the tip of a wiper hangs in the air whose arm the hide covers.)
const ali={hyper:[-.70,.815,.79]}
// Bodies whose bonnet ends in a bend ahead of a well for the wipers: z of its rear edge in the middle, how much further aft it lies at its corner, x of the corner
// (tools/carrozze-*.mjs, pz); how far aft the wings run on beside it; below which height nothing is seen from the seat (half of all triangles); and from which x
// outwards nothing above a height is the wing's any more, but the mirror's; last, how far behind the edge a corner may lie (a cowl of painted sheet begins right behind the gap). (Not for a car with a salotto: that one brings its own cowl.)
export const orlo={shale:[-1.71,0,.78,-1.52,.9,.78,1.30],fast69:[-.742,.235,.70,-.48,.55,9,9,.003],volta:[-1.08,.262,.70,-.68,.55,.80,.92],keuka:[-1.163,.272,.755,-.87,.7],crew:[-1.518,.2105,.84,-1.30,.9],wagon:[-1.09,.194,.73,-.87,.6],berlina:[-1.145,.2288,.735,-.90,.6],breakneck:[-1.030,.2354,.715,-.79,.55],
  hauler:[-1.618,.242,.84,-1.365,.9],rally:[-1.018,.176,.722,-.80,.6],trooper:[-1,.235,.73,-.755,.6],coupe:[-.718,.24,.70,-.47,.55,.8,.94],summit:[-1.122,.262,.78,-.85,.7]}
export const conPrua=index=>!!piede[models[index]?.file]
const tagli=new WeakMap()
export function taglio(g,file){
  let t=tagli.get(g.index.array);if(t)return t
  const [y0,z0]=piede[file],P=g.attributes.position.array,F=g.attributes.finish.array,I=g.index.array,out=[],alto=file in lati,side=lati[file]??.70,arms=shapes[file]?.mirrorsAt
  for(let k=0;k<I.length;k+=3){
    let x=9,y=-9,z=-9,d=-9;const o=!piani[file]&&orlo[file];for(let j=0;j<3;j++){const v=3*I[k+j];x=min(x,abs(P[v]));y=max(y,P[v+1]);z=max(z,P[v+2]);if(o)d=max(d,P[v+2]-o[1]*(P[v]/o[2])**2)}
    const m=F[2*I[k]],ala=ali[file]
    if(o){if(m!==1&&(m===0||m===3||m===14||m===19||z<z0-.25||o[7]&&x<o[2])&&y>o[4]&&y<y0+.08&&z<o[3]&&(o[7]?x>o[2]||d<o[0]+o[7]:z<o[0]+o[1]*(x/o[2])**2+.03)&&!(x>o[5]&&y>o[6]))out.push(I[k],I[k+1],I[k+2]);continue}
    if(ala){if(m!==1&&(m===0||m===3||m===14||m===19||z<z0-.25)&&y<(m===3&&x<.45?ala[2]:ala[1])&&z<min(ala[0],max(z0+.085,z0+.085+1.15*(x-.45))))out.push(I[k],I[k+1],I[k+2]);continue}
    // A car whose interior has its own cowl, posts and mirrors: the well under the wipers, the outer mirrors and the ends of the wings beside the posts would stand there as torn pieces.
    const c=piani[file];if(c){
      // A salotto has the measures of its body: the sheet goes on to the foot of the glass, which comes aft towards the posts, and beside it as far as the posts. (Its outer mirrors are its own.)
      // (So are its wipers: what stands above the sheet before the glass is an arm or its joint.)
      const [[yf,zf,w]]=c.vetro;let fuori=m!==1&&!(z>c.specchi[2]-.13&&x>c.W+.07&&y>c.sill-.11)&&!((m===2||m===3||m===51)&&y>yf+.033&&z>zf-c.bow-.12);for(let j=0;j<3&&fuori;j++){const v=3*I[k+j];fuori=P[v+2]<zf-c.bow*(1-min(1,(P[v]/w)**2))-.010}
      if(fuori)out.push(I[k],I[k+1],I[k+2]);continue
    }
    if(!cabine[file]&&(x>.52&&m!==0&&z>z0-.5||x>.64&&z>z0-.3))continue
    if(cabine[file]?.antica&&x>.56&&y>1&&z>z0-.45&&!(m===5&&x>side+.05))continue // (the sheet beside the cab's own posts; the mirrors stay)
    if(z<z0-.015&&(m!==1||z<z0-.4)||x>side&&z<z0+(alto?.10:.42)&&y<y0-.03&&m!==1||arms&&x>side+.05&&z<max(z0+.02,arms[1])&&y<y0+.9&&m!==1)out.push(I[k],I[k+1],I[k+2])
  }
  t=new I.constructor(out);tagli.set(g.index.array,t);return t
}
export class Prua{
  constructor(scene){this.scene=scene;this.mesh=null}
  // on: the picture is taken from the seat.
  update(car,on){
    const m=this.mesh
    if(!on||!conPrua(car?.data?.model)){if(m)m.visible=false;return}
    const g=car.shell.geometry
    if(!m||m.userData.car!==car||m.userData.index!==g.index.array&&m.userData.count!==g.attributes.position.count){
      m?.removeFromParent();m?.geometry.dispose()
      const own=new T.BufferGeometry(),mesh=this.mesh=new T.Mesh(own,car.shell.material)
      own.setIndex(new T.BufferAttribute(taglio(car.data.body,models[car.data.model].file),1))
      mesh.name='Prua';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false
      mesh.userData={car,index:g.index.array,count:g.attributes.position.count}
      mesh.onBeforeRender=()=>{mesh.matrixWorld.copy(car.shell.matrixWorld)}
      this.scene.add(mesh)
    }
    const q=this.mesh
    // A dented car has another list of points and another paint (damage.js); the numbers of the triangles stay the same.
    if(q.userData.from!==g){q.userData.from=g;for(const [k,a] of Object.entries(g.attributes))q.geometry.setAttribute(k,a)}
    q.material=car.shell.material;q.layers.mask=car.shell.layers.mask;q.renderOrder=car.shell.renderOrder;q.visible=true
    vela(q,car)
  }
}

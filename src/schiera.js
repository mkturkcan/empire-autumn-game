// Schiera (line-up). The first frame of a race had to build the cars of the five
// opponents, put their wheels on and send all of it to the graphics card: the
// longest frame every player saw. They are built at the end of the loading bar
// now, and each is drawn once into a picture of 4 by 4 dots that nobody sees, so
// that its buffers and programs are there when the lights come on.
import {WebGLRenderTarget} from 'three'
import {raceGrid} from './race.js'

export function schiera(game,resting=()=>true){
  const r=game?.r
  if(!r?.render||!game.racer||!game.trafficData||!game.car?.position)return 0
  // Bodies that do not come with the start (fleet.js, tardi) are fetched, and this is done as soon as they are there.
  // (one after the other, and only while nobody is on the way: in the middle of a drive it would be a long frame)
  const late=raceGrid.filter(g=>g.order&&!game.trafficData[g.carId]),here=raceGrid.filter(g=>!late.includes(g))
  if(late.length&&game.lieve)(async()=>{
    for(const g of late){await game.lieve(g.carId);if(resting())one(game,[g])}
  })().catch(()=>{})
  return one(game,here)
}
function one(game,list){
  const r=game.r,film=new WebGLRenderTarget(4,4),back=r.getRenderTarget()
  let n=0
  try{
    for(const {name,order,tint,carId} of list){
      const car=order&&game.racer({name,order,tint,id:carId,variant:carId})
      if(!car)break
      // Where the player's car stands the lens sees it, whatever the picture is.
      car.position.copy(game.car.position);car.quaternion.copy(game.car.quaternion)
      r.setRenderTarget(film);r.render(car,game.camera);n++
    }
  }catch(e){console.warn('The opponents are built at the start instead:',e)}
  r.setRenderTarget(back);film.dispose()
  return n
}

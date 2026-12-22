// Schiera (line-up). The first frame of a race had to build the cars of the five
// opponents, put their wheels on and send all of it to the graphics card: the
// longest frame every player saw. They are built at the end of the loading bar
// now, and each is drawn once into a picture of 4 by 4 dots that nobody sees, so
// that its buffers and programs are there when the lights come on.
import {WebGLRenderTarget} from 'three'
import {raceGrid} from './race.js'

export function schiera(game){
  const r=game?.r
  if(!r?.render||!game.racer||!game.trafficData||!game.car?.position)return 0
  const film=new WebGLRenderTarget(4,4),back=r.getRenderTarget()
  let n=0
  try{
    for(const {name,order,tint,carId} of raceGrid){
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

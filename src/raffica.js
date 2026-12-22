// Raffica • the wind on the cars. In a storm the gusts that bend the trees (vento.js)
// lean on every car alike, the player's and his rivals': sideways, the more the faster
// one goes, and the nose gives way first. In a cutting there is little of it, on a
// bridge, along the lake and above the tree line a lot. What blows steadily the car is
// trimmed against; what a driver has to answer are the gusts.
import {vento} from './vento.js'
import {clamp,heading,roadPoint,smooth,tunnelShade} from './route.js'
import {Vector3} from 'three'

const {cos,exp,sin,tanh}=Math,p=new Vector3()
const K=.0027 // side force per kg from own speed times cross wind: half the air times 2.2 m² times 2.6, a car of 1300 kg

// m/s² to the right. cfg: the car (chassis.js), a tall one catches more.
export function raffica(s,dt,speed,cfg){
  // A look at the air twenty times a second, the spring of the body does the rest.
  if(!(s.windAt>s.time&&s.windAt<s.time+.2)){
    s.windAt=s.time+.05
    roadPoint(s.d,s.l,1,p)
    const a=vento.at(p.x,p.z),h=heading(s.d)+s.yaw
    s.windTo=15*tanh(a.speed*(a.x*cos(h)+a.z*sin(h))/20)*(1-tunnelShade(s.d))
    s.windMean??=s.windTo
  }
  s.windMean+=(s.windTo-s.windMean)*(1-exp(-dt/6))
  const push=K*(.55+.45*cfg.height/.465)*smooth(3,14,speed)*speed*(s.windTo-.7*s.windMean)
  s.wind=(s.wind||0)+(clamp(push,-1.4,1.4)-(s.wind||0))*(1-exp(-dt*7))
  return s.wind
}

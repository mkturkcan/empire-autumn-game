import * as T from 'three'

const {sin,cos,abs,exp}=Math
const c0=cos(.164),s0=sin(.164),c1=cos(.257),s1=sin(.257)
const heelSpan=Math.hypot(.171*(1-c0),.178*s0,.003*s0)
const indexSpan=Math.hypot(.171*(1-c1),.178*s1,.003*s1)

// Same neutral hoop curves as rim_center() in art/cockpit.py. Coordinates
// are in the rotating wheel's frame, with positive Z toward the driver.
function hoop(id,u,v,out){
  if(id===1){
    const height=v<0?.135:.149
    const r=(abs(u/.166)**3.52+abs(v/height)**3.52)**(-1/3.52)
    return out.set(r*u,r*v+(v<0?.008:.015)*v*v,.002*v)
  }
  let y=.178*v
  if(id===0&&y<-.126)y=-.126-(1-exp((y+.126)/.018))*.018
  return out.set((id===0?.171:.178)*u,y,(id===0?-.003:-.006)*v)
}

// The hand is one rigid piece, the forearm another one (the vertex program in cockpit.js). Steering turns the hand with the rim; the forearm leads back to an
// elbow that hangs between it and a shoulder: two bones of fixed length. In the frame of the wheel, right side: where the wrist turns and which way the
// forearm leaves it (tools/cabina/guanti.mjs), the shoulder of a driver behind it. Lengths of a man of 1.75 m (Drillis and Contini 1966: .186 and .146 of it).
export const wristAt=[.1965,-.046,.088],armWay=[.1998,-.7592,.6194]
const shoulder=[.19,-.057,.545],upper=.325,fore=.256
// Both hands stay about nine and three, in sight, with their forearms coming from below. They hold the rim in every bend of a road (the one that goes up
// for 17 degrees of the wheel, the one that goes down for 6); in a hairpin it runs through them, and neither goes farther than 32 or 11 degrees: below
// that it would leave the picture.
// high: a big wheel that stands low in the picture is held higher up, near ten and two; then there is less way up and more way down.
export function follow(angle,up,high=0){const a=Math.abs(angle),all=up?.56-.6*high:.2+.2*high,hold=.55*all,more=.45*all;return a<hold?angle:Math.sign(angle)*(hold+more*(1-Math.exp((hold-a)/more)))}
export function makeGrip(){
  const palms=[new T.Quaternion(),new T.Quaternion()]
  const axis=new T.Vector3(0,0,1),rotation=new T.Quaternion(),turn=new T.Quaternion()
  const wrists=[new T.Vector3(),new T.Vector3()]
  const sleeves=[new T.Quaternion(),new T.Quaternion()]
  const gripShade=new T.Vector4(1,1,1,1)
  const a=new T.Vector3(),b=new T.Vector3(),way=new T.Vector3(),to=new T.Vector3(),bend=new T.Quaternion()
  const centre=new T.Vector3(),heel=new T.Vector3()
  // Chord from the little finger to the index. It stays continuous through
  // a yoke corner even when a tangent at the palm centre would turn sharply.
  function chord(id,s,u,v,out){
    hoop(id,c0*u+s*s0*v,c0*v-s*s0*u,heel)
    hoop(id,c1*u-s*s1*v,c1*v+s*s1*u,out)
    if(id===0&&(heel.y<-.126||out.y<-.126)){
      // On the Corsa's flattened lower arc, equal angular intervals shorten
      // the fingers' contact span. Correct each end by its measured length
      // before fitting the palm, easing the change at the rounded shoulder.
      const t=T.MathUtils.smoothstep(-Math.min(heel.y,out.y),.126,.133)
      const lo=.164*(1+t*(heelSpan/heel.distanceTo(centre)-1))
      const hi=.257*(1+t*(indexSpan/out.distanceTo(centre)-1))
      const a=cos(lo),b=sin(lo),c=cos(hi),d=sin(hi)
      hoop(id,a*u+s*b*v,a*v-s*b*u,heel)
      hoop(id,c*u-s*d*v,c*v+s*d*u,out)
    }
    return out.sub(heel).normalize()
  }
  const rest=[0,1,2].map(id=>[-1,1].map(s=>{
    const tangent=chord(id,s,s,0,new T.Vector3())
    const arc=heel.x-hoop(id,s,0,centre).x
    return {tangent,arc}
  }))
  // wide: how much larger the wheel is than the one the hands were made for (cabina.js); high: how much higher than at nine and three they hold it.
  function pose(id,angle,wide=0,high=0){
    // Each hand follows the local direction of the rim, also on the flattened lower section of the Corsa.
    turn.setFromAxisAngle(axis,angle)
    for(let i=0;i<2;i++){
      const s=i?1:-1,theta=follow(angle,angle*s>0,high)+s*high,residual=theta-angle,c=cos(residual),q=sin(residual),u=s*c,v=s*q
      rotation.setFromAxisAngle(axis,theta)
      hoop(id,u,v,centre)
      gripShade.setComponent(i*2,centre.x)
      gripShade.setComponent(i*2+1,centre.y)
      if(residual===0){
        palms[i].copy(rotation);a.set(0,0,0)
      }else{
        const ref=rest[id][i]
        a.copy(ref.tangent).applyQuaternion(rotation)
        chord(id,s,u,v,b).applyQuaternion(turn)
        palms[i].setFromUnitVectors(a,b).multiply(rotation)
        // The chord fixes orientation. Round a tight corner or on a flat bottom the rim leaves the grip a little: the rigid hand shares the error
        // between its middle and its ends.
        a.set(1,0,0).applyQuaternion(palms[i])
        const curve=heel.sub(centre).applyQuaternion(turn).dot(a)-ref.arc
        a.multiplyScalar(T.MathUtils.clamp(curve*.5,-.005,.005))
      }
      // Rotate about the grip contact. Anchoring the wrist itself would
      // pull the fingertips off the rim during an overhand slide.
      const goal=wrists[i].set(s*.043,-.054,.074).applyQuaternion(palms[i])
      goal.add(a).add(centre.applyQuaternion(turn))
      if(wide)goal.addScaledVector(centre,wide/centre.length())
      // The elbow lies on a circle round the line from the wrist to the shoulder: at the place where the wrist bends least, a little lower if the hand is high.
      way.set(s*armWay[0],armWay[1],armWay[2]).applyQuaternion(palms[i])
      a.set(s*(wristAt[0]-.214),wristAt[1]+.054,wristAt[2]-.074).applyQuaternion(palms[i]).add(goal)
      to.set(s*shoulder[0],shoulder[1],shoulder[2]).sub(a)
      const far=Math.min(to.length(),upper+fore-.005),half=(fore*fore-upper*upper+far*far)/(2*far);to.normalize()
      b.copy(way).multiplyScalar(fore);b.y-=Math.max(0,a.y-wristAt[1]);b.addScaledVector(to,-b.dot(to)).normalize()
      b.multiplyScalar(Math.sqrt(Math.max(0,fore*fore-half*half))).addScaledVector(to,half).normalize()
      // Hand and forearm turn about the length of the arm together, as the two bones of a forearm do: the wrist only bends.
      sleeves[i].copy(bend.setFromUnitVectors(way,b)).multiply(palms[i])
      if(sleeves[i].dot(palms[i])<0)sleeves[i].set(-sleeves[i].x,-sleeves[i].y,-sleeves[i].z,-sleeves[i].w)
    }
  }
  function release(){gripShade.setScalar(1)}
  return {uniforms:{palms:{value:palms},sleeves:{value:sleeves},wrists:{value:wrists},gripShade:{value:gripShade}},pose,release}
}

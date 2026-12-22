// Franco (clearance). A road crew keeps the traffic envelope free of
// branches; without that, trees rooted on the slope below a real road pushed
// their crowns through the traffic at bonnet height.
// Widest bough per metre above the foot, species slots 0-4, measured on the
// meshes of chioma.js at natural size (the outermost vertex: tools/boughs.mjs
// counts every leaf tip).
// Slot 3 takes the wider of hemlock and the white pine grown from it: which of
// the two stands there is decided in the shader (pineForm, no bough below 7.7 m).
// Slot 4 takes the widest of the four fir habits (firForm); all rows include the
// sprays that have swung toward the eye (turned, dipped).
const reach=[
  [.6,.3,.3,.3,5.7,6.4,8,8.3,8.5,8.4,8.7,8.7,8.3,8.2,8.1,7.8,5.2],
  [.6,.3,.3,.3,4.4,5.4,5.8,6.9,7.8,8.5,8.7,8.3,8,7.1,6.7,5.3,3.1,2.1],
  [.5,.2,.2,.2,4.1,4.4,4.6,4.7,4.8,5,4.6,4.4,4.3,4.5,4.3,3.5,3.3,2.4,2.2,1.8,1.4],
  [5.4,5.2,4.8,5.2,5,4.8,4.5,4.1,4.1,3.7,4.9,5.6,5.7,6.2,6.3,7.1,6.6,6.5,4.4,3.3,2.6],
  [3.8,4.2,4.2,4.1,3.5,3.3,2.8,2.2,1.9,1.8,1.4,1.1,.8,.9,.4,.1]
]
export const GAUGE=3.7
// away: metres from the trunk to the edge line; drop: how far the foot lies
// below the road; lean: tilt toward the road (rad).
export function hangs(id,away,drop,girth,scale,lean=0){
  for(let up=.2;up<GAUGE;up+=.35){
    const y=drop+up,tip=y+lean*Math.max(0,away-lean*y) // a leaning crown brings its road side down
    if(y>0&&tip>0&&(reach[id][Math.floor(tip/scale)]??0)*girth+lean*y>away+.2)return true
  }
  return false
}

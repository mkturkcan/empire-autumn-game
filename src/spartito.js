// Spartito • wood, leaves and needles of one tree are drawn by programs of their own.
// In one program every pixel of a leaf also paid for needles, shrubs and bark: the shader
// compiler cannot jump over a branch that holds derivatives, it runs all of them and picks
// (4K, 110 trees: 3.3 ms for the colour in one program, .8 ms in parts, and half the time
// to compile). The meshes stay one: their index lists the
// wood first, then what grows on it, and two groups draw the two halves.
export function spartisci(geo){
  const info=geo.attributes.info,index=geo.index
  if(!info||!index)return false
  const a=index.array,card=i=>info.getX(a[i])>1.5
  let n=0,clean=true
  while(n<a.length&&!card(n))n+=3
  for(let i=n;i<a.length;i+=3)if(!card(i)){clean=false;break}
  if(!clean){
    // (in place and in their order: a list may be thinned from its end, conifere.js dirada)
    const wood=[],rest=[]
    for(let i=0;i<a.length;i+=3)(card(i)?rest:wood).push(a[i],a[i+1],a[i+2])
    a.set(wood);a.set(rest,n=wood.length);index.needsUpdate=true
  }
  geo.clearGroups();geo.addGroup(0,n,0);geo.addGroup(n,Infinity,1)
  return true
}
// The colours of the set id of nature.js: near trees 0 to 4, middle ones 18 to 22; slots 3
// and 4 bear needles; 11 to 16 shrubs and herbs. (Their depth stays one draw with one
// program: it costs the same, and the cut is short.)
export const parti=parts=>parts&&((id,geo)=>{
  if(parts.foglie===parts.aghi){ // (the light game of a strong Mac: two programs for everything; a mesh that has only one of the two halves is one draw)
    if(!spartisci(geo))return null
    const n=geo.groups[0].count
    return n?n<Math.min(geo.index.count,geo.drawRange.count)?[parts.legno,parts.foglie]:parts.legno:parts.foglie
  }
  if(geo.userData.cespo)return spartisci(geo)?[parts.legno,parts.foglie]:null // (cespo.js: boughs of the middle crowns)
  if(id>10&&id<17)return parts.cespugli
  const slot=id<5?id:id-18
  return slot<0||slot>4||!spartisci(geo)?null:[parts.legno,slot>2?parts.aghi:parts.foglie]
})

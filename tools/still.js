// Runs in a staged page (?test=1): shows a place, waits until nothing arrives any more, then refines the picture.
//   await still(d,style,view,orbit,l)   → {waited: ms, rounds}
// Landscape, trees, houses and textures come in from workers and files. Measured round by round on Dec 21: after the first picture of a place,
// which builds the land (1.5 to 2.3 s), later pictures differ from the final one only by the sampling lattice (it repeats every 8 pictures) and
// by what the wind moves. So this waits for the land's own word that all has arrived, for the files to fall silent, and for one round of the
// lattice, with plain pictures (2 drawings instead of 9): 2 to 4 s instead of 8.
performance.setResourceTimingBufferSize?.(50000)
window.still=async(d,style='afternoon',view=0,orbit=null,l=1.38,most=8000)=>{
  const g=window.game,t0=performance.now(),nap=ms=>new Promise(r=>setTimeout(r,ms)),files=()=>performance.getEntriesByType('resource').length
  const least=window.still.been?10:18;window.still.been=true
  let n=0,all=false,seen=-1,since=t0
  window.show(d,style,view,orbit,l,true)
  g.landscape.settled?.().then(()=>all=true);if(!g.landscape.settled)all=true
  while(performance.now()-t0<most){
    await nap(50);window.show(d,style,view,orbit,l,true);n++
    const f=files();if(f!==seen){seen=f;since=performance.now()}
    if(all&&n>=least&&performance.now()-since>450)break
  }
  window.show(d,style,view,orbit,l)
  return {waited:Math.round(performance.now()-t0),rounds:n}
}

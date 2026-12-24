// Frei ("free"): an array that is over is handed back at once. A browser takes back what nobody uses any more when it likes to: Safari lets it grow to as much again as is
// in use, so every megabyte on its way to the card counted twice, and a phone throws a page out for that. Whoever knows that an array will never be read again says so:
//   frei(array, buffer, …)         they are empty from here on, for everybody
//   nur(array, …)                  marks arrays that belong to one picture alone: sgombero.js empties them when the picture has gone up
const own=new WeakSet()
// (a view of a part is not the owner of the whole: a file in a pack, for one)
const list=x=>{const b=x?.buffer??x;return b instanceof ArrayBuffer&&b.byteLength&&(x===b||x.byteLength===b.byteLength)?b:null}
export function frei(...all){
  for(const x of all){
    const b=list(x);if(!b)continue
    try{if(b.transfer)b.transfer(0);else structuredClone(0,{transfer:[b]})}catch{} // (Safari before 17.4 has only the second)
  }
}
export const nur=(...all)=>{for(const x of all){const b=list(x);if(b)own.add(b)}}
export const freiNur=x=>{const b=list(x);if(b&&own.has(b))frei(b)}

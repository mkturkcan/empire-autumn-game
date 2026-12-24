// Elenco (list): arrays that grow, and leave nothing behind. While a road is built hundreds of meshes grow side by side. When one was full its corners moved into a new array
// twice as long, and the old one lay about until the browser cleared up: for the houses of NY-218 alone 155 MB were asked for that way. A plain list costs a page in Safari
// eight bytes for every number besides. Here the old place is handed back in the same moment (frei.js).
//   posto(a,n)        a with room for n numbers, what was in it included; a itself is empty from here on
//   new Elenco(K)     numbers of the kind K, one after the other: push(…), length, a[i]; fine() gives the array, exactly as long as the list, and ends it
//   corto(a,n)        a list of triangles over n corners, in half the room where the numbers fit
import {frei} from './frei.js'

export function posto(a,n){
  const K=a.constructor,b=a.buffer
  if(b.transfer)return new K(b.transfer(n*K.BYTES_PER_ELEMENT))
  const c=new K(n);c.set(n<a.length?a.subarray(0,n):a);frei(a);return c // (Safari before 17.4)
}
export const corto=(a,n)=>{if(n>65535)return a;const b=new Uint16Array(a);frei(a);return b}
export class Elenco{
  constructor(K){this.a=new K(0);this.length=0}
  push(){
    const n=arguments.length,at=this.length,end=at+n
    if(end>this.a.length)this.a=posto(this.a,Math.max(end,256,Math.ceil(this.a.length*1.5)))
    const a=this.a;for(let k=0;k<n;k++)a[at+k]=arguments[k]
    return this.length=end
  }
  fine(){const a=posto(this.a,this.length);this.a=null;return a}
}

// Capofila (first in the row): which corner of a triangle gives it its flat values, the block of a rock or the finish of a dial. GL takes the last one,
// Metal and Direct3D can only take the first. So on a Mac the browser's layer under WebGL rewrites the index list of everything with a flat value, in a
// compute job for every mesh and again for every level of it that is new, and on Windows it puts a geometry shader in between. Where the first corner
// counts neither is needed.
// All meshes but the rock have the same value at all three corners (looked up in the buffers, all of ny23a and the fictional road, Dec 22, 2026).
// rupe.js names a piece of rock by its last corner, so here its triangles begin with that one: the same triangles, seen from the same side.
let primo=false
export function capofila(gl){
  const e=gl?.getExtension?.('WEBGL_provoking_vertex')
  if(e?.provokingVertexWEBGL){
    e.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL??0x8E4D);primo=true
    gl.canvas?.addEventListener?.('webglcontextrestored',()=>capofila(gl),{once:true}) // (a context that comes back has forgotten it)
  }
  return primo
}
// (a packet that comes back into sight brings the list it had: turned once is enough)
const girati=new WeakSet()
export function gira(index){
  if(!primo||girati.has(index))return index
  girati.add(index)
  for(let i=2;i<index.length;i+=3){const c=index[i];index[i]=index[i-1];index[i-1]=index[i-2];index[i-2]=c}
  return index
}

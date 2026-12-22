// Dettaglio: how fine the textures of the light game are drawn on a strong Mac.
//
// The card picks the level of a texture for the points of the scene. But the picture is put together from many frames, each with its own place in the
// point (reconstruct.js), on a canvas with more points than the scene has (fidelity.js output). Bark, asphalt, stone and lettering must come in the detail
// of the finished picture, or it stays as soft as its smallest part. WebGL has no switch for that, only an extra argument of every lookup, so the argument is
// written into the programs on their way to the driver: nobody has to remember it, whoever writes a new one.
//
// How much: the logarithm of the scene's side over the picture's side, so that a texel is as fine as a point of the screen: 0 where both are the same, -.58 at two
// thirds, -.86 at 55 %. Against the true picture of the same moment (64 samples a point), NY-73 and NY-23A at 60 km/h, scene at 67 %: up to there a step
// finer brings the road 17 points more of its finest detail, past it 3 more and as much unrest again.
// It is a uniform, one for all: the text is the same on every such machine at every scale, so that the programs compiled ahead (anticipo.js) are the ones asked
// for. A program gets the new value when it is next chosen. (A uniform buffer would be converted anew for every program on Metal: 32 copies at most are kept.)
// ?nitido=0: without; ?nitido=-.9: always this much.
//
// Left alone: programs without LEGGERO in them (passes, maps baked at the start), lookups that name their level (textureLod, texelFetch), shadow maps, whole numbers.
const word=/\b(texture2D|texture|textureGrad)\s*\(/g
// Names of the samplers that can take a bias (comparison and integer ones cannot).
export function samplers(src){
  const good=new Set(),bad=new Set()
  for(const m of src.matchAll(/\b([iu]?sampler(?:2D|3D|Cube|2DArray)(?:Array)?(?:Shadow)?)\s+([A-Za-z_]\w*(?:\s*\[[^\]]*\])?(?:\s*,\s*[A-Za-z_]\w*(?:\s*\[[^\]]*\])?)*)/g)){
    const list=/^[iu]|Shadow/.test(m[1])?bad:good
    for(const n of m[2].split(','))list.add(n.trim().replace(/\s*\[.*$/,''))
  }
  for(const n of bad)good.delete(n)
  return good
}
// The program with the bias in every lookup: one more argument, or a sum where there is one already (leaves), or shorter ways for textureGrad.
// finezza: the levels to add, and two to that power.
export function refined(src){
  const spot=/precision\s+\w+\s+float\s*;[^\n]*\n/.exec(src)
  if(!spot||src.includes('finezza'))return src
  const known=samplers(src),put=[]
  let m
  word.lastIndex=0
  while((m=word.exec(src))){
    const start=word.lastIndex,cuts=[]
    let i=start,depth=0
    for(;i<src.length;i++){
      const ch=src[i]
      if(ch==='('||ch==='[')depth++
      else if(ch===')'||ch===']'){if(!depth)break;depth--}
      else if(ch===','&&!depth)cuts.push(i)
      else if(ch===';')i=src.length // not a call: a macro or something odd
    }
    if(i>=src.length||!cuts.length||!known.has(src.slice(start,cuts[0]).trim().replace(/\s*\[.*$/,'')))continue
    if(m[1]==='textureGrad'){if(cuts.length===3)put.push([cuts[1]+1,'('],[cuts[2],')*finezza.y'],[cuts[2]+1,'('],[i,')*finezza.y'])}
    else if(cuts.length===1)put.push([i,',finezza.x'])
    else if(cuts.length===2)put.push([cuts[1]+1,'finezza.x+('],[i,')'])
  }
  if(!put.length)return src
  // (lookups inside the arguments of another one have been found as well, so the places are not in order)
  put.push([spot.index+spot[0].length,'uniform highp vec2 finezza;\n'])
  put.sort((a,b)=>a[0]-b[0])
  let out='',last=0
  for(const [at,s] of put){out+=src.slice(last,at)+s;last=at}
  return out+src.slice(last)
}
// Before the first program of this context is compiled. Gives back the way to say what the scene is drawn with: its side over the side of the picture.
export function dettaglio(gl){
  const ask=typeof location==='undefined'?null:new URLSearchParams(location.search).get('nitido'),fixed=ask===null||ask===''?NaN:Number(ask)
  if(fixed===0)return ()=>{}
  const make=gl.createShader.bind(gl),send=gl.shaderSource.bind(gl),use=gl.useProgram,paints=new WeakSet(),homes=new WeakMap()
  gl.createShader=type=>{const s=make(type);if(s&&type===gl.FRAGMENT_SHADER)paints.add(s);return s}
  gl.shaderSource=(shader,src)=>send(shader,paints.has(shader)&&src.includes('#define LEGGERO')?refined(src):src)
  let level=fixed||-.58,now=null
  const give=p=>{
    let h=homes.get(p)
    if(h===undefined)homes.set(p,h={at:gl.getUniformLocation(p,'finezza'),level:NaN})
    if(h.at!==null&&h.level!==level){h.level=level;gl.uniform2f(h.at,level,2**level)}
  }
  gl.useProgram=p=>{use.call(gl,p);now=p;if(p)give(p)}
  return (side,more=0)=>{
    const l=fixed||Math.round(Math.min(0,Math.max(-1.25,Math.log2(side)))*64)/64+more
    if(l===level)return
    level=l
    if(now)give(now)
  }
}

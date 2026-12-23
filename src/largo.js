// Largo (wide): the screens of Macs, iPads and many new monitors show deeper reds and oranges than sRGB has names for (Display P3). Where the screen can, the
// canvas speaks P3 too. Every colour is translated and looks as it did; only strong red and orange, leaves in the sun, tail lights, the low sun, go on a
// quarter of the way to the edge of P3 (?p3=.5: half the way). Yellow, green, blue and skin stay where they are.
//   p3          whether this page does it: wherever the screen can (PROVED below), ?p3=0 never
//   largo(gl)   once, before the first picture
//   tono(r,g,b) a colour of the page's own style (sRGB, 0..1) as text for a shader that writes straight onto the canvas
//   largoGLSL   vec3 largo(vec3 c): linear sRGB (0..1) to linear P3; for the last step before the display encoding
const ask=typeof location==='undefined'?null:new URLSearchParams(location.search).get('p3')
// (a browser that has the property but not this space would keep silent, and the picture would be pale: a picture in memory takes the same names, and says so)
const can=typeof WebGL2RenderingContext!=='undefined'&&'drawingBufferColorSpace' in WebGL2RenderingContext.prototype&&(()=>{
  try{return new ImageData(1,1,{colorSpace:'display-p3'}).colorSpace==='display-p3'}catch{return false}
})()
const PROVED=true // (on by itself wherever the screen has P3; the whole page was compared on a P3 screen on Dec 22: within 1 of 255 but for strong red and orange)
export const p3=can&&ask!=='0'&&(!!Number(ask)||PROVED&&!!globalThis.matchMedia?.('(color-gamut: p3)').matches)
const way=Number(ask)>0&&Number(ask)<1?Number(ask):.25
export function largo(gl){if(p3)gl.drawingBufferColorSpace='display-p3'}
export const largoGLSL=p3?/*glsl*/`
  vec3 largo(vec3 c){
    vec3 p=vec3(.8224621*c.r+.1775380*c.g,.0331941*c.r+.9668058*c.g,.0170827*c.r+.0723974*c.g+.9105199*c.b);
    float top=max(c.r,1e-4),strong=smoothstep(.8,.97,1.-min(c.g,c.b)/top)*smoothstep(.5,.75,(c.r-c.g)/top)*smoothstep(-.12,0.,(c.g-c.b)/top);
    float less=${way.toFixed(3)}*strong*min(p.g,p.b);
    return (p-less)*(1.+less/max(p.r-less,1e-4)); // (as bright in its strongest part as before)
  }
`:''
export function tono(...c){
  if(p3){
    const [r,g,b]=c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    c=[.8224621*r+.177538*g,.0331941*r+.9668058*g,.0170827*r+.0723974*g+.9105199*b].map(v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)
  }
  return 'vec3('+c.map(v=>v.toFixed(4)).join(',')+')'
}

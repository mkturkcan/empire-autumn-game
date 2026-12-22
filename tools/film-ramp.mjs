// What does the film curve do to strong colours? Draws a ramp of red, leaf
// red, orange, yellow, sky blue, skin and grey from .05 to 8 times white
// through the game's own shader (src/pellicola.js), checks it and prints a table.
//   node tools/film-ramp.mjs [out.png]      env DUSK=1 for the golden hour
// Upper half of each band: the old curve (still used by the fictional road);
// lower half: the new one. Runs in software, needs no turn on the GPU.
import {chromium} from 'playwright'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {gpu} from './gpu.mjs'
const root=path.resolve(import.meta.dirname,'..')
const {filmGLSL,filmSet}=await import(pathToFileURL(path.join(root,'src/pellicola.js')).href)
const out=path.resolve(process.argv[2]||path.join(root,'temp/film-ramp.png')),DUSK=+(process.env.DUSK||0)
const rows=[['red',[1,0,0]],['leaf red',[.55,.06,.03]],['orange',[1,.38,.03]],['yellow',[1,.78,.06]],['sky blue',[.25,.5,1]],['skin',[.8,.5,.36]],['grey',[1,1,1]]]
const N=30,lo=.05,hi=8,k=i=>lo*Math.pow(hi/lo,i/(N-1))
const frag=`precision highp float;uniform vec2 size;
uniform float filmContrast,saturation,dusk,weatherRain,old;uniform vec3 tint[${rows.length}];
float lum(vec3 c){return dot(c,vec3(.31,.565,.125));}
float sat(float a){return clamp(a,0.,1.);}
${filmGLSL}
vec3 before(vec3 c){
  c=max(mix(vec3(lum(c)),c,1.3*1.006),vec3(0.));
  float y=max(lum(c),1e-6),x=y*pow(y/.18,filmContrast-1.),t=x*(.8015*x+.8745)/(x*(.7978*x+.8582)+1.);
  c*=t/y;float peak=max(c.r,max(c.g,c.b));
  if(peak>1.){float l=min(lum(c),.98);c=min(mix(vec3(l),c,(1.-l)/max(.001,peak-l)),vec3(1.));}
  return c;}
void main(){
  vec2 p=gl_FragCoord.xy/size;p.y=1.-p.y;
  float row=floor(p.y*${rows.length}.),v=fract(p.y*${rows.length}.),k=${lo.toFixed(3)}*pow(${(hi/lo).toFixed(1)},floor(p.x*${N}.)/${(N-1).toFixed(1)});
  vec3 c=vec3(0.);for(int i=0;i<${rows.length};i++)if(float(i)==row)c=tint[i];
  c/=max(c.r,max(c.g,c.b));c*=k;
  c=v<.5?before(c):film(filmColour(c),0.);
  gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);}`
const free=await gpu(),browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
let bad=0
try{
  const W=1500,H=560,page=await browser.newPage({viewport:{width:W,height:H}})
  await page.setContent(`<body style="margin:0;background:#000"><canvas width=${W} height=${H}></canvas>`)
  const px=await page.evaluate(({frag,rows,W,H,N,set,DUSK})=>{
    const gl=document.querySelector('canvas').getContext('webgl',{preserveDrawingBuffer:true}),sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
    const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);gl.useProgram(p)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
    const u=n=>gl.getUniformLocation(p,n);gl.uniform2f(u('size'),W,H);gl.uniform1f(u('filmContrast'),set.contrast);gl.uniform1f(u('saturation'),set.saturation);gl.uniform1f(u('dusk'),DUSK)
    gl.uniform3fv(u('tint'),new Float32Array(rows.flatMap(r=>r[1])));gl.viewport(0,0,W,H);gl.drawArrays(gl.TRIANGLES,0,3)
    const d=new Uint8Array(4),at=(i,r,v)=>{gl.readPixels(Math.floor((i+.5)/N*W),Math.floor(H-1-(r+v)/rows.length*H),1,1,gl.RGBA,gl.UNSIGNED_BYTE,d);return [d[0],d[1],d[2]]}
    return rows.map((_,r)=>Array.from({length:N},(_,i)=>[at(i,r,.25),at(i,r,.75)]))
  },{frag,rows,W,H,N,set:filmSet,DUSK})
  await page.screenshot({path:out})
  const hue=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;if(d<3)return NaN;const h=M===r?(g-b)/d:M===g?2+(b-r)/d:4+(r-g)/d;return (h*60+360)%360},satu=c=>{const M=Math.max(...c);return M?1-Math.min(...c)/M:0}
  const show=[0,8,12,15,18,21,24,27,29]
  console.log('times white'.padEnd(12)+show.map(i=>k(i).toFixed(2).padStart(15)).join(''))
  rows.forEach(([name],r)=>{
    for(const v of [0,1])console.log((v?'':name).padEnd(9)+(v?'new':'old')+show.map(i=>px[r][i][v].map(x=>String(x).padStart(4)).join('').padStart(15)).join(''))
    const c=px[r].map(q=>q[1])
    // Warm colours: blue never reaches green once it shows, hue only moves toward yellow.
    if(r<4)for(let i=1;i<N;i++){const h=hue(c[i]),h0=hue(c[i-1]);if(c[i][2]>c[i][1]&&c[i][2]>24||h>300){console.log('PINK',name,k(i).toFixed(2),c[i]);bad++}else if(c[i-1][0]>90&&h<h0-2.5){console.log('hue turns back',name,k(i).toFixed(2),h0.toFixed(0),h.toFixed(0));bad++}}
    for(let i=1;i<N;i++){if(Math.max(...c[i])<Math.max(...c[i-1])-2){console.log('darker',name,k(i).toFixed(2),c[i-1],c[i]);bad++}if(Math.max(...c[i])>200&&satu(c[i])>satu(c[i-1])+.03){console.log('saturation rises',name,k(i).toFixed(2));bad++}}
  })
  console.log(bad?bad+' problems':'ramp ok: no pink, hue moves only toward yellow, highlights lose saturation steadily');console.log(out)
}finally{await browser.close();free()}
process.exitCode=bad?1:0

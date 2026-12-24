import * as T from 'three'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

// Lettering for the cars of the real roads: number plates, the marque on the
// tail band, the State Police legend. Every character is a pen stroke of even
// weight around a condensed box 10 x 29 units, drawn once into an atlas at
// load, so a plate stays crisp from the chase camera (28 px a letter at 4K)
// to a garage close-up. R ink, G the same ink blurred (the embossed relief),
// B the blue landscape printed across the foot of the plate.
const size=1024,cell=[102,204],pad=14,box=[74,176],pen=21
// Strokes as [closed, x,y,r, x,y,r ...]: r rounds that corner.
const O=[1,0,0,5,10,0,5,10,29,5,0,29,5]
const strokes=[
  [O],
  [[0,1.4,5,0,5.6,0,0,5.6,29,0]],
  [[0,0,7.4,0,0,0,5,10,0,5,10,12,5,0,29,0,10.4,29,0]],
  [[0,0,6.6,0,0,0,5,10,0,5,10,13.7,4,3.6,13.7,0],[0,3.6,13.7,0,10,13.7,4,10,29,5,0,29,5,0,22.4,0]],
  [[0,7.6,29,0,7.6,0,0,-.4,20.4,0,11,20.4,0]],
  [[0,9.6,0,0,.6,0,0,.6,12.6,0,10,10.6,5,10,29,5,0,29,5,0,22.4,0]],
  [[1,0,11.6,5,10,11.6,5,10,29,5,0,29,5],[0,10,6.4,0,10,0,5,0,0,5,0,21,0]],
  [[0,-.4,0,0,10.2,0,0,3.8,29,0]],
  [[1,.6,0,4.4,9.4,0,4.4,9.4,13.4,4.4,.6,13.4,4.4],[1,0,13.4,5,10,13.4,5,10,29,5,0,29,5]],
  [[1,0,0,5,10,0,5,10,17.4,5,0,17.4,5],[0,0,22.6,0,0,29,5,10,29,5,10,8,0]],
  [[0,-.4,29,0,3.9,0,0,6.1,0,0,10.4,29,0],[0,1.4,20,0,8.6,20,0]],
  [[1,0,0,0,9.5,0,4.6,9.5,13.6,4.6,0,13.6,0],[1,0,13.6,0,10,13.6,5,10,29,5,0,29,0]],
  [[0,10,8,0,10,0,5,0,0,5,0,29,5,10,29,5,10,21,0]],
  [[1,0,0,0,10,0,5.4,10,29,5.4,0,29,0]],
  [[0,10,0,0,0,0,0,0,29,0,10,29,0],[0,0,14,0,8.2,14,0]],
  [[0,10,0,0,0,0,0,0,29,0],[0,0,14,0,8.2,14,0]],
  [[0,10,8,0,10,0,5,0,0,5,0,29,5,10,29,5,10,15.8,0,5.4,15.8,0]],
  [[0,0,0,0,0,29,0],[0,10,0,0,10,29,0],[0,0,14,0,10,14,0]],
  [[0,5,0,0,5,29,0]],
  [[0,9,0,0,9,29,4.6,0,29,4.6,0,21.4,0]],
  [[0,0,0,0,0,29,0],[0,10,0,0,.4,17.6,0],[0,3.7,11.6,0,10.4,29,0]],
  [[0,0,0,0,0,29,0,10,29,0]],
  [[0,0,29,0,0,0,0,5,17,0,10,0,0,10,29,0]],
  [[0,0,29,0,0,0,0,10,29,0,10,0,0]],
  [O],
  [[0,0,29,0,0,0,0,10,0,5,10,16,5,0,16,0]],
  [O,[0,5.6,22.4,0,11,30,0]],
  [[0,0,29,0,0,0,0,10,0,5,10,15.6,5,0,15.6,0],[0,5,15.6,0,10.4,29,0]],
  [[0,10,7.4,0,10,0,5,0,0,5,0,14,5,10,14.6,5,10,29,5,0,29,5,0,21.6,0]],
  [[0,-.4,0,0,10.4,0,0],[0,5,0,0,5,29,0]],
  [[0,0,0,0,0,29,5,10,29,5,10,0,0]],
  [[0,-.3,0,0,5,29,0,10.3,0,0]],
  [[0,-.4,0,0,2.4,29,0,5,9,0,7.6,29,0,10.4,0,0]],
  [[0,-.2,0,0,10.2,29,0],[0,10.2,0,0,-.2,29,0]],
  [[0,-.3,0,0,5,14.6,0,10.3,0,0],[0,5,14.6,0,5,29,0]],
  [[0,0,0,0,10,0,0,0,29,0,10.3,29,0]],
  [[0,2.2,14.6,0,7.8,14.6,0]],
  []
]
function trace(g,list,x,y,sx,sy,line){
  g.lineWidth=line;g.lineJoin='miter';g.miterLimit=3;g.lineCap='butt'
  for(const [closed,...p] of list){
    const n=p.length/3,at=i=>[p[3*(i%n)],p[3*(i%n)+1],p[3*(i%n)+2]]
    g.save();g.translate(x,y);g.scale(sx,sy);g.beginPath()
    if(closed){
      const a=at(n-1),b=at(0)
      g.moveTo((a[0]+b[0])/2,(a[1]+b[1])/2)
      for(let i=0;i<n;i++){const c=at(i),d=at(i+1);c[2]?g.arcTo(c[0],c[1],(c[0]+d[0])/2,(c[1]+d[1])/2,c[2]):g.lineTo(c[0],c[1])}
      g.closePath()
    }else{
      g.moveTo(p[0],p[1])
      for(let i=1;i<n;i++){const c=at(i),d=at(i+1);i<n-1&&c[2]?g.arcTo(c[0],c[1],d[0],d[1],c[2]):g.lineTo(c[0],c[1])}
    }
    g.restore();g.stroke()
  }
}
const index=c=>c===' '?37:c==='-'?36:c<='9'?+c:c.charCodeAt(0)-55
// The marque in wide capitals: six cells of 160 x 100 px under the glyphs.
const wide={top:836,w:160,h:100,box:[122,78],line:12.5}
function landscape(g){
  // Falls, mountains and a skyline over water, as a one-colour print.
  const w=size,h=size
  g.fillStyle='#000';g.fillRect(0,0,w,h)
  const ridge=(y,amp,seed,tone)=>{
    g.fillStyle=`rgb(${tone},${tone},${tone})`;g.beginPath();g.moveTo(0,h)
    for(let x=0;x<=w;x+=4){
      const s=x/w
      g.lineTo(x,y-amp*(.5+.5*Math.sin(s*7.3+seed))*(.55+.45*Math.sin(s*17.1+seed*2.7))-amp*.16*Math.abs(Math.sin(s*61+seed*5)))
    }
    g.lineTo(w,h);g.fill()
  }
  ridge(h*.7,h*.17,.4,58);ridge(h*.76,h*.13,2.2,104)
  g.fillStyle='#b4b4b4'
  for(let i=0;i<26;i++){
    const x=w*(.6+.36*(i/26)),b=h*(.05+.13*Math.abs(Math.sin(i*2.13+.7))*(1-Math.abs(i-13)/19))
    g.fillRect(x,h*.8-b,w*.0125,b)
  }
  g.fillRect(w*.8,h*.57,w*.004,h*.1)
  g.fillStyle='#8c8c8c';g.fillRect(0,h*.8,w,h*.013)
  for(let i=0;i<5;i++)g.fillRect(w*.02*i,h*(.835+i*.022),w*(1-.04*i),h*.005)
}
function blur(a,r){
  const b=new Float32Array(a.length),n=2*r+1
  for(let pass=0;pass<2;pass++){
    for(let y=0;y<size;y++){let s=0;for(let x=-r;x<size;x++){const i=y*size;if(x+r<size)s+=a[i+x+r];if(x-r-1>=0)s-=a[i+x-r-1];if(x>=0)b[i+x]=s/n}}
    for(let x=0;x<size;x++){let s=0;for(let y=-r;y<size;y++){if(y+r<size)s+=b[(y+r)*size+x];if(y-r-1>=0)s-=b[(y-r-1)*size+x];if(y>=0)a[y*size+x]=s/n}}
  }
  frei(b);return a
}
let atlas
export function letters(){
  if(atlas)return atlas
  const c=document.createElement('canvas');c.width=c.height=size
  const g=c.getContext('2d',{willReadFrequently:true})
  g.fillStyle='#000';g.fillRect(0,0,size,size);g.strokeStyle='#fff'
  const sx=(box[0]-pen)/10,sy=(box[1]-pen)/29
  strokes.forEach((s,i)=>trace(g,s,(i%10)*cell[0]+pad+pen/2,Math.floor(i/10)*cell[1]+pad+pen/2,sx,sy,pen))
  ;[...'THORNE'].forEach((ch,i)=>trace(g,strokes[index(ch)],i*wide.w+19+wide.line/2,wide.top+11+wide.line/2,
    (wide.box[0]-wide.line)/10,(wide.box[1]-wide.line)/29,wide.line))
  const ink=g.getImageData(0,0,size,size).data
  landscape(g)
  const art=g.getImageData(0,0,size,size).data
  const soft=new Float32Array(size*size),px=new Uint8Array(4*size*size)
  for(let i=0;i<soft.length;i++)soft[i]=ink[4*i]
  blur(soft,3)
  for(let i=0;i<soft.length;i++){px[4*i]=ink[4*i];px[4*i+1]=soft[i];px[4*i+2]=art[4*i];px[4*i+3]=255}
  frei(ink,art,soft);nur(px);c.width=c.height=0
  atlas=new T.DataTexture(px,size,size,T.RGBAFormat)
  atlas.name='Plate and badge lettering'
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter
  atlas.generateMipmaps=true;atlas.anisotropy=8;atlas.needsUpdate=true
  return sgombera(atlas)
}
const codes=s=>[...s].map(index).join(',')
export const lettering=/*glsl*/`
uniform vec4 plateRear,plateFront,plateInfo;
uniform sampler2D targhe;
// Text of the player's own, eight characters; the first below 0: none.
uniform vec4 targa[2];
// Screen derivatives of vLocal, taken once at the top of main(): the lines
// below run inside branches, where dFdx is undefined.
vec3 dLx,dLy;
const int LETTERS[23]=int[23](10,11,12,13,14,15,16,17,19,20,21,22,23,25,27,28,29,30,31,32,33,34,35);
const int STATE_NAME[8]=int[8](${codes('NEW YORK')});
const int MOTTO[9]=int[9](${codes('EXCELSIOR')});
const int TROOPER[13]=int[13](${codes('STATE TROOPER')});
int plateChar(int i,int code){
  if(targa[0].x>=0.)return int((i<4?targa[0][i]:targa[1][i-4])+.5)&63;
  if(i==3)return 36;
  if(i>3){
    int k=7-i,v=code;
    for(int j=0;j<3;j++)if(j<k)v/=10;
    return v-v/10*10;
  }
  uint h=uint(code)*2654435761u+0x9e3779b9u;
  h^=h>>15;h*=0x85ebca6bu;h^=h>>13;
  return LETTERS[int((h>>uint(5*i))%23u)];
}
// One line of text: q in metres from the line centre, u right and v up, gx
// and gy its screen derivatives. Returns ink and embossed height.
vec2 textLine(vec2 q,vec2 gx,vec2 gy,float height,float width,float pitch,int n,int which,int code){
  float x=q.x+.5*pitch*float(n);
  int k=int(floor(x/pitch));
  if(k<0||k>=n||abs(q.y)>.6*height)return vec2(0.);
  int ch=which==0?plateChar(k,code):which==1?STATE_NAME[k]:which==2?TROOPER[k]:MOTTO[k];
  vec2 c=vec2((x-float(k)*pitch-.5*(pitch-width))/width,.5-q.y/height);
  if(abs(c.x-.5)>.67)return vec2(0.);
  vec2 s=vec2(${box[0]}.,${box[1]}.)/1024./vec2(width,-height);
  vec2 at=(vec2(float(ch%10),float(ch/10))*vec2(${cell[0]}.,${cell[1]}.)+${pad}.+vec2(${box[0]}.,${box[1]}.)*c)/1024.;
  return textureGrad(targhe,at,gx*s,gy*s).rg;
}
// THORNE in spaced capitals; height and width of one letter in metres.
vec2 marque(vec2 q,vec2 gx,vec2 gy,float height,float width,float pitch){
  float x=q.x+3.*pitch;
  int k=int(floor(x/pitch));
  if(k<0||k>5)return vec2(0.);
  vec2 c=vec2((x-(float(k)+.5)*pitch)/width,-q.y/height);
  if(abs(c.x)>.62||abs(c.y)>.62)return vec2(0.);
  const vec2 b=vec2(${wide.box[0]}.,${wide.box[1]}.)/1024.;
  vec2 at=(vec2(float(k)*${wide.w}.+80.,${wide.top+wide.h/2}.))/1024.+b*c;
  return textureGrad(targhe,at,gx*b/vec2(width,-height),gy*b/vec2(width,-height)).rg;
}
// A New York plate over the European recess: white sheet with a printed blue
// landscape, a gold rule and embossed dark blue characters, held by two
// screws. Returns colour and 1 plate, 2 bracket, 3 screw; h is the relief.
// The packets have a wide plate with raised characters of its own. Slide each
// point along the line of sight (sguardo, in the car's frame) onto one plane,
// or the new lettering breaks up over the old when seen from the side.
vec3 sguardo=vec3(0.,0.,1.);
vec4 registration(vec3 p,int m,float px,out float h){
  h=0.;
  bool back=p.z>0.;
  vec4 r=back?plateRear:plateFront;
  if(r.z<.01)return vec4(0.);
  float depth=back?r.y-p.z:p.z-r.y;
  if(depth>.07||depth< -.035)return vec4(0.);
  if(abs(sguardo.z)>.2)p.xy+=sguardo.xy*((r.y-p.z)/sguardo.z);
  float s=back?1.:-1.;
  vec2 q=vec2(s*p.x,p.y-r.x);
  const vec2 half_=vec2(.152,.076);
  vec2 e=abs(q)-half_+.009;
  float outside=length(max(e,0.))+min(max(e.x,e.y),0.)-.009;
  if(outside>0.){
    bool bracket=abs(q.x)<r.z+.006&&abs(q.y)<r.w+.006&&depth<.03&&(m==3||m==4||m==11||m==12||m==13);
    return bracket?vec4(.012,.0125,.014,2.):vec4(0.);
  }
  float aa=max(px*.7,.0004);
  vec2 bolt=vec2(abs(q.x)-.0889,q.y-.0605);
  float d=length(bolt);
  if(d<.0056){h=.6*(1.-smoothstep(.003,.0056,d));return vec4(.5,.5,.49,3.);}
  vec2 gx=vec2(s*dLx.x,dLx.y),gy=vec2(s*dLy.x,dLy.y);
  int code=int(plateInfo.x);
  vec3 c=vec3(.79,.8,.79);
  vec2 k=1./vec2(.304,-.152);
  float art=textureGrad(targhe,vec2(.5+q.x*k.x,.5+q.y*k.y),gx*k,gy*k).b;
  c=mix(c,vec3(.16,.33,.6),art*.42);
  float rule=smoothstep(.0014+aa,.0014-aa,abs(q.y+.0535));
  c=mix(c,vec3(.74,.42,.05),rule);
  // Number, name and motto lie one above the other and never touch: one call, for the line at this height.
  int riga=0;vec3 passo=vec3(.071,.0318,.0352);vec2 da=vec2(targa[1].w>63.?.0176:0.,.0005);
  if(q.y>.045){riga=1;passo=vec3(.0165,.0098,.0148);da=vec2(0.,.0565);}
  if(q.y< -.05){riga=3;passo=vec3(.0095,.0056,.0125);da=vec2(0.,-.0632);}
  vec2 text=textLine(q-da,gx,gy,passo.x,passo.y,passo.z,8+riga/3,riga,code);
  c=mix(c,vec3(.012,.03,.13),text.x);if(riga>0)text.y=0.;
  // The pressed rim just inside the edge.
  float rim=smoothstep(.0022,.0008,abs(outside+.0042));
  h=max(text.y,rim*.7);
  c*=1.-.5*smoothstep(.0008+aa,0.,-outside);
  return vec4(c,1.);
}
// State Police livery: dark blue with a gold waist stripe and door legend.
vec3 trooperPaint(vec3 c,vec3 p,vec3 face,float px){
  float s=plateInfo.z;
  if(abs(face.x)<.5)return c;
  float aa=max(px,.002);
  float stripe=1.-smoothstep(.024-aa,.024+aa,abs(p.y-s));
  float pin=1.-smoothstep(.004-aa,.004+aa,abs(abs(p.y-s)-.034));
  c=mix(c,vec3(.78,.54,.12),max(stripe,pin*.85));
  float k=p.x>0.?-1.:1.;
  vec2 q=vec2(k*(p.z-plateInfo.w),p.y-s-.085);
  float ink=textLine(q,vec2(k*dLx.z,dLx.y),vec2(k*dLy.z,dLy.y),.056,.0265,.036,13,2,0).x;
  return mix(c,vec3(.8,.56,.14),ink);
}
`

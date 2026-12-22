// The gaps between the panels of the coach-built traffic cars, on the real
// roads. A gap is four millimetres wide: as a groove in the coarse lattice of
// a traffic car it caught the light, broke up into dashes round the nose and
// ran in steps. Here the paint shader works out, pixel by pixel, how far it is
// to the nearest gap; so is the edge of the black cladding. The packets with
// this name (public/models/<file>-via.car, VIA=1 node tools/garage.mjs) have
// no grooves of their own; the fictional road keeps its older ones.
//
// All in metres in the car's frame: x right, y up, z aft.
//   porte   z of the front door's leading edge, of the post, of the rear
//           door's trailing edge; height of the doors' lower edge
//   ruota   z and height of the rear hub, radius of the cut round it; belt line at z=0
//   cofano  bonnet: height of its front edge on the nose and half width there; z and half
//           width of its rear edge
//   baule   lid or tailgate: half width, lower edge, z where it begins on top (0: a
//           tailgate, cut on the tail only), how much its sides lean in above the belt
//   varie   rise of the belt line per metre; z of the gap between cab and bed (0: none; negative: a sliding door's); fuel
//           flap: z, height (left flank)
//   orlo    top edge of the cladding at the front, along the doors, at the rear; its radius
//           round the hubs (0: none)
//   coda    black quarter panel, rounded off at its foot: z and height of the centre, radius;
//           z of the front hub
//   abitacolo  belt line, front seat backs, rear bench, dashboard (src/abitacolo.js)
const sedan=[[-.97,.285,.985,.262],[1.36,.354,.452,.953],[.716,.66,-.945,.775],[.67,.712,1.625,0],[.041,0,1.72,.79],[0,0,0,0],[0,0,0,-1.49],[.965,.1,.98,-.6]]
const via={
  sedan,trooper:sedan,
  coupe:[[-.68,.6,.6,.21],[1.42,.366,.4,.866],[.672,.69,-.56,.78],[.66,.8,1.79,0],[.045,0,99,0],[0,0,0,0],[0,0,0,-1.3],[.87,.42,1.05,-.25]],
  crossover:[[-.95,.07,.91,.36],[1.3,.374,.492,1.03],[.892,.72,-.94,.8],[.66,.625,0,.24],[.05,0,1.62,.9],[.5,.468,.56,.478],[2.03,1.28,.16,-1.34],[1.05,.06,.9,-.62]],
  summit:[[-.95,.11,1.13,.36],[1.52,.394,.51,.985],[.892,.74,-.94,.83],[.68,.625,0,.24],[.05,0,1.85,.86],[0,0,0,0],[2.139,1.23,.16,-1.5],[1.0,.08,.95,-.62]],
  pickup:[[-1.26,.005,.95,.545],[1.75,.454,.6,1.385],[1.285,.84,-1.275,.86],[.716,.695,0,0],[.012,1.12,1.45,1.17],[0,0,0,0],[0,0,0,-1.95],[1.41,-.05,.82,-.95]],
  hauler:[[-1.26,.005,.95,.545],[1.75,.464,.61,1.385],[1.285,.86,-1.275,.88],[.716,.695,0,0],[.012,1.12,1.45,1.17],[0,0,0,0],[0,0,0,-1.95],[1.41,-.05,.82,-.95]],
}
// The wagon, the 4x4 and the van are older bodies; their packets only lose the
// strips that stood for gaps. The van's doors reach up to the roof.
via[3]=[[-.72,.375,1.2,.275],[1.338,.352,.47,1.035],[.8,.44,-.975,.655],[.6,.583,0,.25],[.04,0,99,0],[0,0,0,0],[0,0,0,0],[1.07,.12,1.02,-.62]]
via[4]=[[-.775,.378,1.325,.306],[1.453,.364,.513,1.11],[.945,.43,-1.125,.655],[.65,.512,0,.25],[.045,0,99,0],[0,0,0,0],[0,0,0,0],[1.2,.12,1.02,-.62]]
via[5]=[[-.69,.325,1.793,.287],[1.313,.346,.46,9],[.905,.43,-1,.655],[9,-9,0,0],[0,-.48,99,0],[0,0,0,0],[0,0,0,0],[1.07,.12,1.02,-.62]]
export const viaCars=new Set(Object.keys(via))
const none=Array.from({length:8},()=>[0,0,0,0])
export const fugheOf=file=>via[file]??none
export const fugheGLSL=/*glsl*/`
uniform vec4 fughe[8];
float riquadro(vec2 p,vec2 a,vec2 b,float r){vec2 q=abs(p-.5*(a+b))-.5*(b-a)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// Distance from the edge of the nearest gap; negative inside it. n: the panel's own normal.
float fuga(vec3 p,vec3 n){
  const float w=.0021;
  vec4 D=fughe[0],R=fughe[1],C=fughe[2],L=fughe[3],E=fughe[4];
  if(D.w<=0.)return 1.;
  vec3 a=abs(n);float d=1.;
  if(a.x>max(a.y*.8,a.z)){
    float belt=R.w+E.x*p.z;
    if(p.y<belt){
      float retro=max(riquadro(p.zy,vec2(D.y,D.w),vec2(D.z,9.),.045),R.z-length(vec2(min(p.z-R.x,0.),p.y-R.y)));
      d=min(abs(riquadro(p.zy,vec2(D.x,D.w),vec2(D.y,9.),.045)),abs(retro))-w;
      if(p.x<0.)d=min(d,abs(riquadro(p.zy,E.zw-vec2(.085,.075),E.zw+vec2(.085,.075),.03))-w*.7);
      if(E.y!=0.&&p.y>D.w-.03)d=min(d,abs(p.z-abs(E.y))-(E.y>0.?.0105:w));
    }else d=abs(p.z-D.y+.11*(p.y-belt))-w; // the post between the doors
  }
  if(p.z<C.z+.02&&(a.y>a.x*.7||a.z>a.x)&&p.y>C.x-.08){
    // Side edge, front edge, rear edge, each as a distance along the sheet.
    vec2 q=vec2(abs(p.x)-mix(C.w,C.y,sat((C.z-p.z)/1.3)),(C.x-p.y)/max(.15,sqrt(1.-a.y*a.y)))+.07;
    d=min(d,abs(max(length(max(q,0.))+min(max(q.x,q.y),0.)-.07,p.z-C.z))-w);
  }
  if(p.z>1.5&&a.x<max(a.y,a.z)){
    if(L.z>0.&&a.y>a.z)d=min(d,abs(riquadro(vec2(abs(p.x),p.z),vec2(-9.,L.z),vec2(L.x,9.),.05))-w);
    else if(a.z>.3){
      float x=abs(p.x)+L.w*max(0.,p.y-1.1);
      d=min(d,abs(riquadro(vec2(x,p.y),vec2(-9.,L.y),vec2(L.x,9.),.045))-w);
    }
  }
  return d;
}
// Material by place instead of by triangle: 18 cladding, 2 gloss black, 0 paint.
int panno(int m,vec3 p,vec3 n){
  vec4 O=fughe[5],Q=fughe[6],C=fughe[2];
  if(O.w>0.&&(m==0||m==18)&&p.y<1.){
    float hub=p.z<0.?Q.w:fughe[1].x,y=p.z<Q.w?O.x:p.z>fughe[1].x?O.z:O.y;
    m=p.y<y||length(p.zy-vec2(hub,fughe[1].y))<O.w?18:0;
  }
  if(Q.z>0.&&m==2&&p.z>Q.x&&p.y>Q.y-.19&&(p.y<Q.y-.12&&p.z>Q.x+.09||p.y<Q.y&&length(p.zy-Q.xy)>Q.z&&(abs(n.x)>.25||abs(p.x)>.585)))m=0;
  // The plastic tray under the wipers, between bonnet and windscreen, from
  // pillar to pillar, with its corners.
  if(C.w>0.&&p.z>C.z&&n.y>.5&&(m==0&&p.z<C.z+.09&&abs(p.x)<C.w-.125||m==2&&p.z<C.z+.06&&p.x*p.x>sq(C.w-.13)))m=18;
  return m;
}
`

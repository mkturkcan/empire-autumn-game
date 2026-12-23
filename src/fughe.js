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
  sedan,
  crossover:[[-.95,.07,.91,.36],[1.3,.374,.492,1.03],[.892,.72,-.94,.8],[.66,.625,0,.24],[.05,0,1.62,.9],[.5,.468,.56,.478],[2.03,1.28,.16,-1.34],[1.05,.06,.9,-.62]],
  pickup:[[-1.26,.005,.95,.545],[1.75,.454,.6,1.385],[1.285,.84,-1.275,.86],[.716,.695,0,0],[.012,1.12,1.45,1.17],[0,0,0,0],[0,0,0,-1.95],[1.41,-.05,.82,-.95]],
}
// The wagon, the 4x4 and the van are older bodies; their packets only lose the
// strips that stood for gaps. The van's doors reach up to the roof.
via[3]=[[-.72,.375,1.2,.275],[1.338,.352,.47,1.035],[.8,.44,-.975,.655],[.6,.583,0,.25],[.04,0,99,0],[0,0,0,0],[0,0,0,0],[1.07,.12,1.02,-.62]]
via[4]=[[-.775,.378,1.325,.306],[1.453,.364,.513,1.11],[.945,.43,-1.125,.655],[.65,.512,0,.25],[.045,0,99,0],[0,0,0,0],[0,0,0,0],[1.2,.12,1.02,-.62]]
via[5]=[[-.69,.325,1.793,.287],[1.313,.346,.46,9],[.905,.43,-1,.655],[9,-9,0,0],[0,-.48,99,0],[0,0,0,0],[0,0,0,0],[1.07,.12,1.02,-.62]]
// Cars whose gaps are cut into the mesh (tools/coach-designs.mjs): the paint draws none, the row says where the loose panels of a crash end
// (scocca.js) and where dash, seats and belt line lie. Off-roader, plow and bus have the borders of each panel in their shapes (fleet.js, pezzi).
const veri={
  trooper:[[-.885,.115,1.06,.235],[1.49,.374,.402,.960],[.708,.690,-1.0,.750],[.664,.520,1.812,0],[.030,0,1.72,.79],[0,0,0,0],[0,0,0,-1.56],[.975,.20,.98,-.46]],
  coupe:[[-.676,.660,.660,.262],[1.42,.364,.394,.927],[.735,.60,-.70,.74],[.590,.754,1.93,0],[.02,0,1.362,.898],[0,0,0,0],[0,0,0,-1.3],[.90,.42,1.05,-.25]],
  rally:[[-.8,.44,.44,.284],[1.28,.338,.4,.94],[.736,.62,-1.018,.735],[.645,.552,0,.4],[.036,0,99,0],[0,0,0,0],[0,0,0,-1.28],[.95,.40,1.05,-.62]],
  volta:[[-.985,.130,1.10,.268],[1.43,.362,.455,.912],[.702,.640,-1.062,.676],[.655,.520,2.070,0],[.025,0,1.721,.852],[0,0,0,0],[0,0,0,-1.5],[.915,.4,1.15,-.5]],
  fast69:[[-.524,.62,.62,.262],[1.38,.345,.412,.869],[.77,.694,-.66,.738],[.676,.845,1.742,0],[.018,0,99,0],[0,0,0,0],[0,0,0,-1.36],[.9,.55,1.15,-.15]],
  ridge:[[-.629,.2925,.2925,.613],[1.35,.415,.54,1.17],[1.105,.70,-.768,.70],[.7435,.66,0,0],[0,0,99,0],[0,0,0,0],[0,0,0,-1.4],[1.222,.36,1.16,-.42]],
  plow:[[-1.5165,-.648,-.648,.98],[2.05,.515,0,1.70],[1.45,.585,-1.65,.875],[1.1,1.24,0,0],[0,0,99,0],[0,0,0,0],[0,0,0,-2.25],[1.76,-.74,-.50,-1.36]],
  bus:[[-3.289,-2.565,-2.565,.64],[1.9,.52,.62,1.745],[1.45,.68,-3.447,.95],[.4365,.973,0,0],[0,0,99,0],[0,0,0,0],[0,0,0,-4.02],[1.8,-2.3,4.72,-3.12]],
  farm:[[-.462,.447,.447,.503],[1.45,.368,.452,1.24],[.795,.507,-.803,.555],[.648,.669,0,0],[0,0,99,0],[0,0,0,0],[0,0,0,-1.5],[1.24,.42,.6,-.5]],
  fire:[[-.947,.0896,.0896,.853],[1.92,.48,.585,1.694],[1.186,.578,-1.335,.633],[.4175,.7425,0,0],[0,0,99,0],[0,0,0,0],[0,0,0,-2.15],[1.694,.06,.264,-.99]],
  hyper:[[-.86,.45,.45,.25],[1.34,.362,.44,.79],[.70,.48,-1.02,.62],[.76,.80,1.875,0],[.03,0,99,0],[0,0,0,0],[0,0,0,-1.36],[.80,.24,.45,-.72]],
  roadster:[[-.575,.52,.52,.265],[1.17,.342,.42,.86],[.66,.56,-.45,.69],[.64,.64,1.08,0],[.03,0,1.18,.80],[0,0,0,0],[0,0,0,-1.28],[.88,.46,.64,-.20]],
  trillium:[[-.955,.118,1.03,.272],[1.435,.334,.45,.925],[.66,.47,-1.088,.7225],[.628,.652,1.945,0],[.042,0,1.749,.843],[0,0,0,0],[0,0,0,-1.44],[.945,.42,1.15,-.55]],
  shale:[[-1.13,-.02,1.02,.505],[1.82,.44,.565,1.110],[1.035,.90,-1.70,.72],[.792,.712,2.902,0],[.0345,1.00,1.392,1.038],[.70,.475,.68,.565],[0,0,0,-1.815],[1.15,.24,1.02,-.95]],
  keuka:[[-1.02,.125,1.24,.354],[1.445,.356,.445,1.036],[.765,.47,-1.163,.764],[.676,.640,2.356,0],[.042,0,1.819,.895],[.30,.322,.40,.440],[0,0,0,-1.445],[1.055,.50,1.20,-.60]],
  suv:[[-.826,.145,1.112,.264],[1.345,.384,.418,1.07],[.9465,.69,-1.03,.752],[.7,.7,0,0],[.035,0,1.592,.929],[.352,.404,.47,.494],[0,0,0,-1.345],[1.085,.17,1.1,-.5]],
  crew:[[-1.305,-.115,.990,.512],[1.8465,.436,.482,1.310],[1.166,.770,-1.518,.832],[.782,.846,0,0],[.008,1.144,1.318,1.072],[0,0,0,0],[0,0,0,-1.8465],[1.312,-.05,.66,-.97]],
  wagon:[[-.860,.120,1.120,.260],[1.373,.376,.408,1.019],[.787,.706,-1.090,.780],[.700,.628,0,0],[.030,0,1.640,.938],[.392,.402,.505,.488],[0,0,0,-1.373],[1.010,.17,1.12,-.50]],
  summit:[[-.893,.165,1.240,.250],[1.52,.391,.417,1.100],[.948,.690,-1.080,.800],[.706,.662,0,0],[.021,0,1.711,.971],[0,0,0,0],[0,0,0,-1.5],[1.10,.20,1.14,-.50]],
  hauler:[[-1.405,-.215,.890,.516],[1.75,.448,.496,1.322],[1.194,.772,-1.618,.840],[.782,.858,0,0],[.0085,1.049,1.326,1.090],[0,0,0,0],[0,0,0,-1.95],[1.328,-.15,.56,-1.07]],
  berlina:[[-.880,.155,1.095,.236],[1.412,.350,.374,.925],[.716,.664,-1.145,.768],[.668,.640,1.915,0],[.036,0,1.625,.884],[0,0,0,0],[0,0,0,-1.412],[.945,.14,1.00,-.56]],
  breakneck:[[-.755,.620,.620,.229],[1.4285,.352,.374,.888],[.693,.650,-1.030,.768],[.655,.628,1.890,0],[.046,0,1.424,.868],[0,0,0,0],[0,0,0,-1.4285],[.905,.30,.98,-.46]]
}
// Light bodies of the later cars without a cut in the sheet: there the paint draws the gaps after all. A crash wants the middle of the bonnet's rear edge, which
// is bent; the drawn line wants its rearmost place.
export const lisce=new Set(['coupe','hauler','trooper','summit','rally','volta','fast69','hyper','roadster'])
const cerniera={coupe:-.46,hauler:-1.376,trooper:-.79,summit:-0.86,rally:-.842,volta:-.836,fast69:-.507,hyper:-.89,roadster:-.36}
export const viaCars=new Set(Object.keys(via))
const none=Array.from({length:8},()=>[0,0,0,0])
export const fugheOf=file=>via[file]??none
// For everybody who asks where a panel ends, and not whether the paint has to draw it.
export const confini=file=>via[file]??veri[file]??none
export const disegnate=file=>confini(file).map((v,i)=>i===2&&file in cerniera?[v[0],v[1],cerniera[file],v[3]]:v)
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

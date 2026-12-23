// Small, per-car paint orders. All measurements in the graphics below are
// in metres in the car's undeformed Blender coordinates. No decal textures.
export const liveries=['Plain','Twin stripe','Targa','Tricolore']
export const finishes=['Gloss','Satin','Pearl']
export const rims=['Factory','Silver','Bronze','Graphite']
export const designOptions=[liveries,finishes,rims]
// The numerals are painted per cockpit base, so later cars repeat theirs.
export const raceNumbers=['24','68','82','24','24','24','12','44','88','69','31','18','60','50','52','77','16','33','66','22','64','75','46','91','38']
// Indexed by the starting slot, never by the live running order. The
// two Falcos and the two Corsas each have different stripe layouts.
const gridDesigns=[
  [0,0,0], // Ordinary road traffic
  [2,0,2], // Mercer, vermilion and gold
  [1,2,1], // Doyle, pearl with twin graphite stripes
  [3,0,2], // Walsh, green and tricolore
  [1,0,3], // Hayes, yellow and graphite
  [3,2,3], // Brennan, blue pearl and tricolore
]
export function gridDesign(grid){
  return Number.isInteger(grid)&&gridDesigns[grid]||gridDesigns[0]
}
export function designFor(saved){
  return designOptions.map((choices,i)=>{
    const choice=saved?.[i]
    return Number.isInteger(choice)&&choice>=0&&choice<choices.length?choice:0
  })
}
export function normalizedPaint(colours,i,value){
  return Number.isInteger(value)&&value>=0&&value<colours.length?value:i
}
export const liveryShader=/*glsl*/`
uniform vec4 coachFinish;
vec3 forgedRim(float tone){
  return tone<1.5?vec3(.438,.447,.457):tone<2.5?vec3(.517,.309,.137):vec3(.069,.073,.079);
}
float inkBand(float d,float mid,float halfWidth,float aa){
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d-mid));
}
#ifndef LITE
float numeralStroke(vec2 p,vec2 a,vec2 b){
  vec2 line=b-a;
  vec2 nearPt=a+clamp(dot(p-a,line)/dot(line,line),0.,1.)*line;
  return length(p-nearPt);
}
// Enamel racing plates, painted numerals with a slight slant.
float raceNumeral(vec2 p,float digit){
  p.x-=p.y*.152;
  if(digit==2.){
    vec2 k=p-vec2(0.,.041);
    float d=length(k);
    float c=abs(d-.038);
    if(k.y<0.&&k.x<0.)c=length(k+vec2(.038,0.));
    if(k.y<-.024)c=length(k-vec2(.029,-.024));
    float ramp=numeralStroke(p,vec2(.029,.017),vec2(-.039,-.069));
    float line=numeralStroke(p,vec2(-.039,-.069),vec2(.043,-.069));
    return min(c,min(ramp,line))-.0145;
  }
  if(digit==4.){
    float stem=numeralStroke(p,vec2(.023,-.076),vec2(.023,.073));
    float rise=numeralStroke(p,vec2(-.049,-.027),vec2(.016,.075));
    float line=numeralStroke(p,vec2(-.049,-.027),vec2(.044,-.027));
    return min(stem,min(rise,line))-.0145;
  }
  float ring=abs(length(p+vec2(0.,.035))-.041);
  if(digit==6.){
    float ramp=numeralStroke(p,vec2(-.034,-.012),vec2(.024,.073));
    return min(ring,ramp)-.014;
  }
  return min(ring,abs(length(p-vec2(0.,.041))-.036))-.014;
}
vec3 roundel(vec3 c,vec2 p,float aa){
  float r=length(p);
  if(r>.213+aa)return c;
  const vec3 ivory=vec3(.967,.933,.815);
  const vec3 ink=vec3(.036,.054,.071);
  float outer=1.-smoothstep(.203-aa,.203+aa,r);
  float rim=inkBand(r,.188,.005,aa);
  float id=coachFinish.w;
  float number=p.x<0.?(id<.5?2.:id<1.5?6.:8.):(id<.5?4.:id<1.5?8.:2.);
  p.x+=p.x<0.?.065:-.065;
  float printMask=1.-smoothstep(-aa,aa,raceNumeral(p,number));
  return mix(c,mix(ivory,ink,max(rim,printMask)),outer);
}
#endif
vec3 racingPaint(vec3 c,vec3 p){
  float aa=clamp(max(length(dFdx(p)),length(dFdy(p)))*.57,.00044,.073);
  const vec3 red=vec3(.876,.059,.014);
  const vec3 white=vec3(.944,.923,.848);
  const vec3 black=vec3(.023,.032,.048);
  const vec3 brass=vec3(.925,.653,.238);
  const vec3 green=vec3(.013,.427,.207);
  vec3 stripe=dot(c,vec3(.263,.656,.081))>.55?black:white;
  float x=abs(p.x),y=p.y,z=p.z;
  float livery=coachFinish.x;
  float rocker=y-.267-.036*smoothstep(-.7,.98,z);
  if(livery<1.5){
    float mask=max(inkBand(x,.099,.083,aa),inkBand(x,.209,.007,aa));
    mask=max(mask,inkBand(rocker,0.,.022,aa)*smoothstep(.703,.773,x));
    c=mix(c,stripe,mask);
  }else if(livery<2.5){
    float lane=abs(p.x-.234);
    c=mix(c,black,inkBand(lane,0.,.14,aa));
    c=mix(c,brass,max(inkBand(lane,.151,.006,aa),inkBand(p.x,.322,.018,aa)));
    if(x>.63){
      float slope=z-.372-.88*(y-.407);
      float side=smoothstep(.706,.808,x)*(1.-smoothstep(.91,1.08,y));
      float ribbon=max(inkBand(rocker,.021,.065,aa),inkBand(slope,.23,.15,aa)*smoothstep(-.055,.03,rocker));
      c=mix(c,black,ribbon*side);
      float pin=max(inkBand(slope,.021,.022,aa)*smoothstep(.061,.101,rocker),inkBand(rocker,.109,.007,aa));
      c=mix(c,brass,pin*side);
    }
    #ifndef LITE
      if(x>.742&&abs(z+.148)<.263)c=roundel(c,vec2(-sign(p.x)*(z+.148),y-.563),aa);
      if(z<-.98&&p.x<-.13&&y>.491)c=roundel(c,vec2(-p.x-.378,z+1.529)*1.107,aa);
    #endif
  }else{
    // One uninterrupted forty-five millimetre stripe per colour.
    float s=p.x;
    float w=.045;
    float mask=inkBand(s,0.,w*1.5,aa);
    if(x>.77){
      s=rocker-.013;
      w=.023;
      mask=inkBand(s,0.,w*1.5,aa)*smoothstep(.77,.85,x);
    }
    vec3 tricolor=mix(green,white,smoothstep(-w*.5-aa,-w*.5+aa,s));
    tricolor=mix(tricolor,red,smoothstep(w*.5-aa,w*.5+aa,s));
    c=mix(c,tricolor,mask);
  }
  return c;
}
`

// --- The garage (src/officina.js) on the paint ------------------------------------
// One block of uniforms holds a whole order, so no choice ever links a program:
// 0 design, start number (-1 none), number style, finish of the added parts
// 1 colour A, tyre      2 colour B, spare      3 lip colour, on
// 4 cabin trim, on      5 nose z, tail z, waist y, sill y
// 6 half width, roof y, front hub z, rear hub z
// 7 number on the door z, y; on the bonnet z, x        8 rim colour, sheen (-1 factory)
// 9 sill stripe above the sill, size of the door number, size of the bonnet number, height at which stripes end on the tail
// 10 clear of the tail lamp on the flank, height at which stripes end on the nose, spare
// Colours stand as in the hex text; main() turns the paint to light afterwards.
const zero=n=>Array.from({length:n},()=>[0,0,0,0])
export const emptyOrder=()=>{const d=zero(11);d[0][1]=-1;d[8][3]=-1;return d}
export const emptyPlate=()=>[[-1,-1,-1,-1],[-1,-1,-1,-1]]
export const officinaShader=/*glsl*/`
uniform vec4 disegno[11];
float fascia(float d,float mezza,float aa){return 1.-smoothstep(mezza-aa,mezza+aa,abs(d));}
float oltre(float d,float aa){return smoothstep(-aa,aa,d);}
// One character of the plate alphabet, sharpened when it is larger than its texels.
float segno(vec2 q,vec2 gx,vec2 gy,float h,float w,int ch){
  vec2 c=vec2(q.x/w+.5,.5-q.y/h);
  if(abs(c.x-.5)>.67||abs(c.y-.5)>.6)return 0.;
  vec2 s=vec2(74.,176.)/1024./vec2(w,-h);
  float v=textureGrad(targhe,(vec2(float(ch%10),float(ch/10))*vec2(102.,204.)+14.+vec2(74.,176.)*c)/1024.,gx*s,gy*s).r;
  float k=clamp(length(vec2(length(gx),length(gy)))*176./h*.5,.12,.5);
  return smoothstep(.5-k,.5+k,v);
}
// A start number of one or two figures, h high.
float numerale(vec2 q,vec2 gx,vec2 gy,float h,float grasso){
  int n=int(disegno[0].y+.5);
  float w=h*.5*grasso,passo=w*1.24;
  if(n>9){if(q.x>0.){q.x-=passo*.5;n=n%10;}else{q.x+=passo*.5;n=n/10;}} // (left of the middle the tens, right of it the ones: between them is only the margin of both)
  return segno(q,gx,gy,h,w,n);
}
const int SCRITTA[6]=int[6](14,22,25,18,27,14); // EMPIRE
float scritta(vec2 q,vec2 gx,vec2 gy,float h){
  float passo=h*.86,x=q.x+3.*passo;int k=int(floor(x/passo));
  if(k<0||k>5)return 0.;
  return segno(vec2(x-(float(k)+.5)*passo,q.y),gx,gy,h,h*.6,SCRITTA[k]);
}
float cella(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
// A maple leaf cut from foil, tip up, in -1..1: how far inside its outline.
float foglia(vec2 q){
  q.y+=.3;
  float stem=min(.028-abs(q.x+.12*q.y*q.y),min(q.y+.66,.05-q.y)),d=.36-length((q-vec2(0.,.2))*vec2(.9,1.));
  q.x=abs(q.x);
  for(int i=0;i<3;i++){
    float a=i==0?0.:i==1?.84:1.78,L=i==0?1.2:i==1?1.02:.62;
    vec2 e=vec2(sin(a),cos(a));
    float x=dot(q,e)/L,y=abs(q.x*e.y-q.y*e.x)/L;
    float w=x<.56?mix(.19,.27,smoothstep(.2,.56,x)):x<.74?mix(.27,.11,smoothstep(.56,.66,x))+.035*smoothstep(.66,.74,x):.145*(1.-x)/.26;
    if(x>0.&&x<1.)d=max(d,(w-y)*L);
  }
  return max(d,stem);
}
// Height of an invented hill country, for the contour lines. In space, not on
// the panels, so that a line runs on from the door over the roof.
float quota(vec3 p){
  p+=.31*sin(p.yzx*2.7+vec3(.4,1.9,3.1));
  return sin(p.x*2.1+.7)*sin(p.z*1.9)+.62*sin(p.y*3.4+p.z*2.6+1.3)*sin(p.x*3.1-p.z*1.3)+.3*sin(p.z*6.1+p.y*4.3)*sin(p.x*5.7+p.y*3.9+2.);
}
// Touring route shield, 1 inside, for q in -1..1.
float scudo(vec2 q){
  float w=.86-.16*smoothstep(.25,.95,q.y)+.10*smoothstep(-.1,-.75,-abs(q.y+.05)+.0);
  float top=.80+.10*cos(q.x*5.2)*step(abs(q.x),.62),foot=-.92+.62*pow(abs(q.x)/.86,2.2);
  return min(w-abs(q.x),min(top-q.y,q.y-foot));
}
vec3 veste(vec3 c,vec3 p,vec3 faccia){
  vec4 D=disegno[0];
  if(D.x<.5&&D.y<-.5)return racingPaint(c,p);
  vec3 n=normalize(faccia),A=disegno[1].rgb,B=disegno[2].rgb,mezzo=mix(A,B,.5);
  float aa=clamp(max(length(dLx),length(dLy))*.62,.0004,.08);
  float ax=abs(p.x),lato=smoothstep(.5,.62,abs(n.x)),sopra=1.-lato,s=p.x>0.?-1.:1.;
  lato*=step(0.,n.x*p.x); // the inside of a load bed stays plain
  vec4 M=disegno[5],K=disegno[6];
  float naso=M.x,coda_=M.y,cinta=M.z,soglia=M.w,u=(p.z-naso)/(coda_-naso),v=(p.y-soglia)/(cinta-soglia);
  int id=int(D.x+.5);
  // Stripes along the car end on the edge of the tail and of the nose, not on
  // lamps, plate and grille.
  float fine=1.-step(K.w,p.z)*step(p.y,disegno[9].w)-step(p.z,K.z)*step(p.y,disegno[10].y);
  if(id==1){ // twin stripes over bonnet, roof and tail
    c=mix(c,A,fascia(ax-.168,.104,aa)*step(ax,.45)*fine);
    c=mix(c,B,fascia(ax-.292,.0062,aa)*step(ax,.45)*fine);
  }else if(id==2){ // one broad stripe over the driver, a thin companion
    c=mix(c,A,fascia(p.x+.30,.165,aa)*step(ax,.62)*fine);
    c=mix(c,B,max(fascia(p.x+.097,.0165,aa),fascia(p.x+.503,.0062,aa)*step(ax,.62))*fine);
  }else if(id==3){ // three bands side by side
    float b=fascia(p.x,.168,aa)*fine;
    vec3 t=mix(mix(A,vec3(.93,.91,.85),oltre(p.x+.056,aa)),B,oltre(p.x-.056,aa));
    c=mix(c,t,b);
  }else if(id==4){ // lower stripe with the name cut out, a pin above
    float y=p.y-soglia-disegno[9].x-.022*u,f=step(K.z+.30,p.z)*step(p.z,K.w-.30);
    float band=fascia(y,.052,aa)*lato;
    vec2 q=vec2(s*(p.z-disegno[7].x-.02),y);
    band*=1.-scritta(q,vec2(s*dLx.z,dLx.y),vec2(s*dLy.z,dLy.y),.066);
    c=mix(c,A,band*f);
    c=mix(c,B,fascia(y-.073,.0065,aa)*lato*f);
  }else if(id==5){ // hockey stick: along the shoulder, up over the rear wheel
    float z0=K.w-.52,dz=max(0.,p.z-z0),y=p.y-(cinta-.135)-dz*dz*.62,h=mix(.008,.043,smoothstep(.12,.7,u));
    float in_=smoothstep(K.z-.38,K.z-.30,p.z);
    y/=sqrt(1.+sq(1.24*dz));
    c=mix(c,A,fascia(y,h,aa)*lato*in_);
    c=mix(c,B,fascia(y+h+.0135,.0055,aa)*lato*in_);
  }else if(id==6){ // sash, laid over the roof from sill to sill
    float d=(p.z-disegno[7].x-.12+(p.y-soglia-.35)*.95)*.725;
    c=mix(c,A,fascia(d,.165,aa));
    c=mix(c,B,max(fascia(d-.205,.017,aa),fascia(d+.205,.017,aa)));
  }else if(id==7){ // wedge: the lower half in A, rising to the tail
    float l=soglia+.06+(cinta-soglia+.10)*pow(clamp(u,0.,1.),1.35),d=(l-p.y)*.93;
    c=mix(c,A,oltre(d,aa));
    c=mix(c,B,fascia(d,.0125,aa));
  }else if(id==8){ // the seventies: three stripes that sweep up behind the door
    float z0=disegno[7].x+.18,dz=max(0.,p.z-z0),y=p.y-soglia-.20-.34*dz*dz;
    y/=sqrt(1.+sq(.68*dz));
    float alto=lato+sopra*smoothstep(z0+.2,z0+.8,p.z)*step(.5,ax);
    c=mix(c,A,fascia(y-.058,.0245,aa)*alto);
    c=mix(c,mezzo,fascia(y,.0245,aa)*alto);
    c=mix(c,B,fascia(y+.058,.0245,aa)*alto);
    c=mix(c,A,fascia(ax-.40,.0245,aa)*sopra*step(p.z,naso+1.3)*step(p.y,cinta));
    c=mix(c,mezzo,fascia(ax-.458,.0245,aa)*sopra*step(p.z,naso+1.3)*step(p.y,cinta));
    c=mix(c,B,fascia(ax-.516,.0245,aa)*sopra*step(p.z,naso+1.3)*step(p.y,cinta));
  }else if(id==9){ // fade in printed dots
    float t=smoothstep(.34,.97,u+.05*(v-.5));
    vec2 g=(abs(n.x)>.55?p.zy:abs(n.y)>abs(n.z)?p.xz:p.xy)/.026;g=mat2(.7071,.7071,-.7071,.7071)*g;
    float r=length(fract(g)-.5),e=aa/.026,dot_=t<.5?1.-smoothstep(-e,e,r-sqrt(t/3.1416)):0.;
    if(t>=.5){float k=length(fract(g+.5)-.5);dot_=smoothstep(-e,e,k-sqrt((1.-t)/3.1416));}
    c=mix(c,A,mix(dot_,t,smoothstep(.18,.55,e)));
  }else if(id==10){ // leaves, thicker towards the tail as if the wake had left them
    vec3 an=abs(n);
    vec2 g=an.x>max(an.y,an.z)?vec2(p.z,p.y+3.*step(0.,p.x)):an.y>an.z?p.xz+7.:vec2(p.x,p.y+11.);
    for(int k=0;k<3;k++){
      float cell=k==0?.262:k==1?.187:.131;
      vec2 h=g/cell+float(k)*.37,i=floor(h);
      float r=cella(i+float(k)*17.),a=6.2832*cella(i+3.1),size=cell*(.34+.13*cella(i+5.7));
      float dens=.05+.93*smoothstep(.12,.98,u+.10*(cella(i+9.)-.5));
      if(r>dens*(k==0?.72:.85))continue;
      vec2 q=(h-i-.5-.12*(vec2(cella(i+1.3),cella(i+7.9))-.5))*cell/size;
      q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
      float d=foglia(q*1.12),e=max(aa/size,.004),tono=cella(i+11.3);
      vec3 col=tono<.42?A:tono<.78?B:mix(mezzo*.62,A,.25);
      float vena=smoothstep(.014+e,.0,abs(q.x))*step(-.2,q.y)*(1.-smoothstep(.05,.2,e));
      c=mix(c,mix(col,col*.72,vena),smoothstep(-e,e,d));
    }
  }else if(id==11){ // contour lines, every fifth one heavier
    float h=quota(p)*7.5,hx=quota(p+dLx)*7.5-h,hy=quota(p+dLy)*7.5-h,w=max(length(vec2(hx,hy)),1.e-4);
    float per=length(vec2(length(dLx),length(dLy)))*.7071; // metres a pixel
    float k=floor(h+.5),d=abs(h-k)/w*per,grossa=step(abs(mod(k,5.)),.5);
    float line=fascia(d,mix(.0017,.0042,grossa),max(per*.6,.0004));
    float fade_=min(1.,mix(.0034,.0084,grossa)/max(per*1.2,1.e-5));
    c=mix(c,A,line*fade_*(1.-smoothstep(.5,1.4,w)));
  }else if(id==12){ // chequers that come loose towards the front
    float q=.074;vec2 g=vec2((coda_-disegno[10].x-p.z)/q,(cinta-.05-p.y)/q),i=floor(g);
    float keep=step(i.x,20.-3.*i.y-5.*cella(i+2.7))*step(0.,i.x)*step(0.,i.y)*step(i.y,3.5)*step(i.x*q,coda_-K.z-.40);
    vec2 b=abs(fract(g)-.5);float size=mix(.5,.30,smoothstep(8.,24.,i.x+2.*i.y));
    float sq_=(1.-smoothstep(size-aa/q,size+aa/q,max(b.x,b.y)));
    c=mix(c,A,sq_*keep*step(.5,mod(i.x+i.y,2.))*lato);
    vec2 r=vec2(p.x/q+.5,(p.z-naso-.42)/q),j=floor(r);b=abs(fract(r)-.5);
    c=mix(c,A,(1.-smoothstep(.5-aa/q,.5+aa/q,max(b.x,b.y)))*step(.5,mod(j.x+j.y,2.))*step(0.,j.y)*step(j.y,2.5)*sopra*step(p.y,cinta));
  }else if(id==13){ // coach line under the waist, heavy and fine
    float y=p.y-cinta+.088-.012*u,e=lato*smoothstep(naso+.36,naso+.56,p.z)*(1.-smoothstep(coda_-.44,coda_-.30,p.z));
    c=mix(c,A,max(fascia(y,.0065,aa),fascia(y+.0195,.0019,aa))*e*min(1.,.013/aa));
  }else if(id==14){ // leaning blocks in front of and behind the doors
    float d=(p.z+.55*(p.y-soglia))*.876,f=disegno[7].x*.876-.52,r=disegno[7].x*.876+.86;
    float a=max(oltre(f-d,aa),max(fascia(d-f-.075,.034,aa),fascia(d-f-.150,.017,aa)));
    float b=max(oltre(d-r,aa),max(fascia(d-r+.075,.034,aa),fascia(d-r+.150,.017,aa)));
    c=mix(c,A,a*lato);c=mix(c,B,b*lato);
    c=mix(c,A,sopra*oltre(ax-.46,aa)*step(p.y,cinta+.02)*oltre(disegno[7].x-.9-p.z,aa));
    c=mix(c,B,sopra*oltre(ax-.46,aa)*step(p.y,cinta+.25)*oltre(p.z-disegno[7].x-1.55,aa));
  }else if(id==15){ // route marker on door and bonnet
    vec2 q=lato>.5?vec2(s*(p.z-disegno[7].x),p.y-disegno[7].y):vec2(-p.x,p.z-disegno[7].z);
    float R=lato>.5?.205*disegno[9].y:.235*disegno[9].z,e=aa/R;q/=R;
    if((lato>.5||p.z<disegno[7].z+.4&&p.y<cinta+.1)&&max(abs(q.x),abs(q.y))<1.2){
      float quadro=1.-smoothstep(-e,e,max(abs(q.x),abs(q.y))-1.04),d=scudo(q);
      c=mix(c,B,quadro);
      c=mix(c,A,smoothstep(-e,e,d)*quadro);
      c=mix(c,B,fascia(d-.075,.018,e)*quadro);
    }
    c=mix(c,A,fascia(p.y-soglia-.05,.012,aa)*lato);
  }
  if(D.y>-.5){
    float stile=id==15?4.:D.z;
    bool porta=lato>.5&&n.x*p.x>0.&&p.y<cinta+.05,cofano_=lato<.5&&n.y>.6&&p.y<cinta+.14&&p.z<disegno[7].z+.42;
    if(stile>.5&&(porta||cofano_)){
      float R=porta?disegno[9].y:disegno[9].z;
      vec2 q=porta?vec2(s*(p.z-disegno[7].x),p.y-disegno[7].y):vec2(-p.x-(stile>3.5?0.:disegno[7].w),p.z-disegno[7].z); // reads from in front
      vec2 gx=porta?vec2(s*dLx.z,dLx.y):vec2(-dLx.x,dLx.z),gy=porta?vec2(s*dLy.z,dLy.y):vec2(-dLy.x,dLy.z);
      const vec3 avorio=vec3(.945,.93,.875),nero=vec3(.055,.06,.07);
      if(max(abs(q.x),abs(q.y))<.36){
        if(stile<1.5){ // roundel
          float r=length(q);
          c=mix(c,avorio,1.-smoothstep(.208*R-aa,.208*R+aa,r));
          c=mix(c,nero,fascia(r-.197*R,.0032,aa));
          c=mix(c,nero,numerale(q,gx,gy,.245*R,1.12));
        }else if(stile<2.5){ // board with the event's name along its foot
          vec2 e=abs(q)-vec2(.262,.205)*R+.022;float r=length(max(e,0.))+min(max(e.x,e.y),0.)-.022;
          c=mix(c,avorio,1.-smoothstep(-aa,aa,r));
          float piede=(1.-smoothstep(-aa,aa,q.y+.148*R))*(1.-smoothstep(-aa,aa,r));
          c=mix(c,A,piede);
          c=mix(c,dot(A,vec3(.3,.6,.1))>.5?nero:avorio,scritta(q+vec2(0.,.176*R),gx,gy,.036*R)*step(r,0.));
          c=mix(c,nero,numerale(q-vec2(0.,.030*R),gx,gy,.27*R,1.16));
          c=mix(c,nero,fascia(r+.0045,.003,aa));
        }else if(stile<3.5){ // bare figures with an edge
          float t=max(numerale(q+vec2(.0062,.0062),gx,gy,.33*R,1.12),max(numerale(q-vec2(.0062,.0062),gx,gy,.33*R,1.12),max(numerale(q+vec2(.0062,-.0062),gx,gy,.33*R,1.12),numerale(q-vec2(.0062,-.0062),gx,gy,.33*R,1.12))));
          // Where the figure would lie on its own colour, as on the sash, it turns light or dark there.
          vec3 F=mix(A,dot(A,vec3(.3,.59,.11))>.5?vec3(.07,.07,.08):vec3(.94,.92,.87),1.-smoothstep(.12,.3,distance(c,A)));
          c=mix(c,B,t);c=mix(c,F,numerale(q,gx,gy,.33*R,1.12));
        }else c=mix(c,B,numerale(q+vec2(0.,.012*R),gx,gy,(porta?.185:.21)*R,1.1));
      }
    }
  }
  return c;
}
// Materials of the garage's own meshes: wheels (21 face, 22 lip, 23 barrel, 24
// hardware) and added body parts (25, whose finish is a choice, and 26).
vec3 officinaMat(inout int m,inout float rough,inout float metal){
  if(m==25){
    float k=disegno[0].w;
    if(k>1.5){m=0;rough=.05;metal=0.;return paintRGB;}
    if(k>.5){m=14;rough=.16;metal=0.;return vec3(.02,.021,.024);}
    m=2;rough=.09;metal=0.;return vec3(.0095,.01,.0115);
  }
  if(m==26){rough=.58;metal=0.;return vec3(.017,.0175,.0185);}
  // (from 27 on: materia.js)
  float r=length(vLocal.yz);
  if(m==24){ // bolts and cap: the cap is black with a bright ring
    rough=.24;metal=1.;
    bool cap=r<.0245;
    if(cap){rough=.09;metal=0.;return vec3(.012);}
    return vec3(.42,.42,.415);
  }
  float s=disegno[8].w;
  vec3 c=s<-.5?vec3(.5,.51,.53):pow(max(disegno[8].rgb,vec3(.09)),vec3(2.2));
  float chiaro=dot(c,vec3(.3,.6,.1));
  // 0 bare polished metal, .5 satin lacquer with a little metal in it, 1 gloss.
  metal=s<-.5?1.:1.-smoothstep(.12,.62,s)*mix(.72,1.,smoothstep(.35,.7,chiaro))-.28*smoothstep(.62,.95,s);
  metal=clamp(metal,0.,1.);
  rough=s<-.5?.29:s<.5?mix(.13,.36,s*2.):mix(.36,.075,s*2.-1.);
  if(m==23){rough=.5;return c*.5;}
  if(m==22&&disegno[3].w>.5){metal=1.;rough=.1;return pow(max(disegno[3].rgb,vec3(.09)),vec3(2.2))*1.05;}
  if(m==22)rough=min(rough,.2);
  return c;
}
`

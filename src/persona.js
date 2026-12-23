// The people in the cars. Each is an outline of ellipsoids and limbs met by the
// line of sight, on glass pixels only: a skull with a jaw, a nose, brows and a
// mouth, hair cut round the ears, a neck that leans, a collar, sleeves that end
// on the wheel. Seen for a second at twenty metres that is what tells a driver
// from a skittle. Nobody in a closed car stands in full light: luceDentro().
export const personaGLSL=/*glsl*/`
// Nearest entry of a ray into an ellipsoid (c, half axes r) before t.
bool uovo(vec3 p,vec3 d,vec3 c,vec3 r,inout float t,inout vec3 n){
  vec3 o=(p-c)/r,e=d/r;float a=dot(e,e),b=dot(o,e),k=b*b-a*(dot(o,o)-1.);
  if(k<=0.)return false;
  float s=(-b-sqrt(k))/a;if(s<=0.||s>=t)return false;
  t=s;n=normalize((o+e*s)/r);return true;
}
// Into a limb from a to b, r thick.
bool arto(vec3 p,vec3 d,vec3 a,vec3 b,float r,inout float t,inout vec3 n){
  vec3 ba=b-a,oa=p-a;
  float bb=dot(ba,ba),bd=dot(ba,d),bo=dot(ba,oa),od=dot(d,oa),A=bb-bd*bd,B=bb*od-bo*bd,h=B*B-A*(bb*dot(oa,oa)-bo*bo-r*r*bb);
  if(h<0.)return false;
  float s=(-B-sqrt(h))/A,y=bo+s*bd;
  if(y<=0.||y>=bb){
    vec3 oc=y<=0.?oa:p-b;B=dot(d,oc);h=B*B-dot(oc,oc)+r*r;
    if(h<=0.)return false;s=-B-sqrt(h);y=y<=0.?0.:bb;
  }
  if(s<=0.||s>=t)return false;
  t=s;n=normalize(p+d*s-a-ba*(y/bb));return true;
}
// What falls on somebody behind glass, against the open air: most of it from the
// front through the windscreen, some from either side, none from the roof lining
// above; the lap lies in the dark. su: metres above the belt line.
float luceDentro(vec3 n,float su){
  float fronte=sat(.42+.58*dot(n,vec3(0.,.42,-.907)));
  return (.045+.62*fronte*fronte+.2*n.x*n.x)*(1.-.5*smoothstep(.55,1.,n.y))*(1.-.35*smoothstep(-.2,-.9,n.y))*mix(.1,1.,smoothstep(-.34,.1,su));
}
// Whoever sits with the middle of the head at H, facing -z, hands at L and R.
// chi: 0..1, another person for every number; capo: 0 as they come, 1 a cap and
// sunglasses, 2 a closed helmet. Returns 0 nothing, else 1, with the distance in
// t and the reflectance and normal there.
// Middle and half axes: shell and chin bar of a helmet; skull, the narrower face below and before it, a jaw from ear to chin; collar, shoulders.
const vec3 TESTA[14]=vec3[14](vec3(0.,.012,.004),vec3(.124,.137,.15),vec3(0.,-.072,-.052),vec3(.095,.062,.1),
  vec3(0.,.012,.008),vec3(.074,.096,.095),vec3(0.,-.036,-.027),vec3(.059,.08,.0655),vec3(0.,-.08,-.043),vec3(.039,.0365,.0415),
  vec3(0.,-.172,.052),vec3(.072,.03,.069),vec3(0.,-.19,.056),vec3(.108,.05,.082));
float persona(vec3 p,vec3 d,vec3 H,vec3 L,vec3 R,float chi,float capo,bool fine_,inout float t,out vec3 tinta,out vec3 n){
  float a=fract(chi*7.31),b=fract(chi*13.7),c=fract(chi*29.3),lungo=capo>.5?0.:step(.56,b),ber=capo>.5?step(capo,1.5):step(.8,c)*(1.-lungo),barba=capo>.5?1.:step(.62,fract(chi*41.3))*(1.-lungo);
  vec3 pelle=a<.72?mix(vec3(.31,.185,.125),vec3(.4,.26,.185),fract(chi*3.7)):mix(vec3(.085,.046,.03),vec3(.19,.105,.066),fract(chi*5.1));
  vec3 capelli=c<.3?vec3(.012,.009,.007):c<.6?vec3(.04,.023,.013):c<.8?vec3(.13,.083,.042):vec3(.2,.19,.18);
  vec3 giacca=b<.18?vec3(.025,.03,.045):b<.34?vec3(.12,.112,.105):b<.5?vec3(.03,.05,.035):b<.64?vec3(.13,.022,.02):b<.8?vec3(.045,.06,.1):vec3(.26,.25,.235);
  vec3 maglia=fract(chi*53.7)<.5?vec3(.33,.32,.3):giacca*.6;
  float hit=0.;tinta=vec3(0.);n=vec3(0.,1.,0.);
  // A box round the lot first: most lines of sight pass by.
  vec3 q0=H-vec3(0.,.24,.1),k=1./(d+vec3(1.e-5)),m=(q0-p)*k,w=abs(k)*vec3(.34,.42,.46),lo=m-w,hi=m+w;
  if(max(max(lo.x,lo.y),lo.z)>min(min(hi.x,hi.y),hi.z)||min(min(hi.x,hi.y),hi.z)<0.)return 0.;
  int primo=2,oltre_=5;if(capo>1.5){primo=0;oltre_=2;}
  for(int i=primo;i<oltre_;i++)if(uovo(p,d,H+TESTA[2*i],TESTA[2*i+1],t,n)){hit=1.;tinta=pelle;}
  if(capo>1.5){
    // Shell, chin bar and, let into the shell, a dark visor that holds the
    // sky; one broad stripe over the crown, a band of the same colour below.
    vec3 guscio=a<.25?vec3(.42,.42,.41):a<.5?vec3(.02,.021,.024):a<.75?vec3(.3,.03,.02):vec3(.035,.06,.15),riga=a<.25?vec3(.02,.05,.035):vec3(.45,.44,.42);
    if(hit>0.){
      vec3 q=p+d*t-H;float bocca=abs(q.y-.006+.1*q.z)-.036-.05*q.z,visiera=max(bocca,q.z+.012);
      tinta=mix(guscio,riga,max(smoothstep(.026,.023,abs(q.x))*step(-.02,q.y),smoothstep(.006,.004,abs(q.y+.085))));
      if(visiera<0.){vec3 r=d-2.*dot(d,n)*n;tinta=vec3(.004)+.1*vec3(.8,.92,1.05)*smoothstep(-.1,.5,r.y);}
      else tinta*=smoothstep(-.001,.004,visiera)*(.55+.45*smoothstep(-.13,-.05,q.y));
    }
  }else{
  if(fine_){
    float lj=sign(p.x+d.x*(H.z-p.z)/(abs(d.z)<.05?.05:d.z)-H.x);
    if(arto(p,d,H+vec3(0.,-.084,-.044),H+vec3(lj*.031,-.056,.0),.0262,t,n)){hit=1.;tinta=pelle;}
    vec3 s=n;
    if(arto(p,d,H+vec3(0.,.008,-.083),H+vec3(0.,-.026,-.0955),.0082,t,s)){hit=1.;tinta=pelle;n=normalize(s+.6*n);}
    if(uovo(p,d,H+vec3(0.,-.0285,-.0945),vec3(.0135,.0088,.011),t,n)){hit=1.;tinta=pelle*.97;}
    // One skin over all of them: the light runs on across the seams.
    if(hit>0.)n=normalize(n+1.5*normalize((p+d*t-H-vec3(0.,-.02,-.01))/vec3(.0052,.0088,.0072)));
    float lato=sign(p.x+d.x*t-H.x);
    if(uovo(p,d,H+vec3(lato*.0745,-.008,.014),vec3(.0085,.031,.019),t,n)){hit=1.;tinta=pelle*(.62+.38*smoothstep(.004,.014,length((p+d*t-H).yz-vec2(-.008,.012))));}
  }
  if(hit>0.){
    // Sockets, brows, mouth, the shade under nose and lip: soft, or the face is a mask.
    vec3 q=p+d*t-H;float volto=smoothstep(-.025,-.062,q.z),ax=abs(q.x),occ=1.;
    occ*=1.-.55*volto*exp(-sq((q.y-.008)/.012)-sq((ax-.031)/.017));
    occ*=1.-.3*volto*exp(-sq((q.y+.044)/.006)-sq(q.x/.016));
    occ*=1.-.35*smoothstep(-.08,-.125,q.y);
    tinta=mix(tinta,capelli+.02,volto*.7*exp(-sq((q.y-.0265+.12*abs(ax-.034))/.0042))*smoothstep(.055,.048,ax)*smoothstep(.009,.015,ax));
    tinta=mix(tinta,pelle*vec3(.6,.36,.33),volto*.7*exp(-sq((q.y+.0635)/.0052))*smoothstep(.027,.019,ax));
    tinta=mix(tinta,capelli*1.3+.012,.62*barba*volto*smoothstep(-.034,-.05,q.y)*(1.-exp(-sq((q.y+.0635)/.0062))*smoothstep(.024,.018,ax)));
    tinta*=occ;
    if(capo>.5||fract(chi*17.9)>.52){
      // Sunglasses: two lenses, a bridge, an arm back to the ear.
      vec2 l=abs(vec2(ax-.0325,q.y-.009))-vec2(.0195,.0115);
      float lente=length(max(l,0.))-.0085,ponte=max(ax-.012,abs(q.y-.0155)-.0022),asta=q.z>-.075?max(abs(q.y-.0165)-.0022,q.z-.012):1.;
      if(ax<.0665?min(lente,ponte)<0.&&q.z<-.03:asta<0.){tinta=vec3(.012);if(lente<0.&&ax<.0665)n=normalize(vec3(.25*n.x,.18,-1.));}
    }
  }
  }
  // Hair: a cap over the skull, its line high on the brow, in front of the ear
  // and low on the nape, cut out round the ear.
  float s=t;vec3 h=n;
  if(capo<1.5&&uovo(p,d,H+vec3(0.,.02+.006*lungo,.015+.01*lungo),vec3(.0815,.1,.1015)+lungo*vec3(.009,.008,.012),s,h)){
    vec3 q=p+d*s-H;
    float fronte=-.046-.42*(q.y-.05)+.012*sin(q.x*70.+chi*20.)*(1.-lungo),orlo=mix(-.062-.1*(q.z-.03),-.15,lungo);
    bool orecchio=length((q.yz-vec2(-.01,.012))*vec2(.82,1.))<.029&&lungo<.5;
    if((q.z>fronte&&q.y>orlo||q.y>.078)&&!orecchio){
      hit=1.;t=s;n=h;
      tinta=capelli*.95;
    }
  }
  if(lungo>.5&&uovo(p,d,H+vec3(0.,-.09,.05),vec3(.088,.125,.06),t,n)){hit=1.;tinta=capelli*(.7+.35*(sin((p+d*t-H).x*380.+chi*9.)*.5+.5));}
  if(ber>.5){
    vec3 stoffa_=capo>.5?vec3(.011,.014,.02):b<.3?vec3(.02,.03,.07):b<.45?vec3(.14,.016,.016):vec3(.05,.055,.05);
    s=t;if(uovo(p,d,H+vec3(0.,.042,.006),vec3(.086,.082,.106),s,h)&&(p+d*s).y>H.y+.043){hit=1.;t=s;n=h;tinta=stoffa_;}
    if(uovo(p,d,H+vec3(0.,.047,-.112),vec3(.066,.008,.06),t,n)){hit=1.;tinta=stoffa_*.8;}
  }
  // The neck leans forward out of the collar.
  if(arto(p,d,H+vec3(0.,-.075,.026),H+vec3(0.,-.18,.054),mix(.052,.046,lungo),t,n)){
    hit=1.;float y=(p.y+d.y*t)-H.y;tinta=capo>1.5?vec3(.016):pelle*mix(.85,.5,smoothstep(-.14,-.085,y));
  }
  vec3 stoffa=maglia*.8;for(int i=5;i<7;i++){if(uovo(p,d,H+TESTA[2*i],TESTA[2*i+1],t,n)){hit=1.;tinta=stoffa;}stoffa=giacca*.85;}
  bool panno=false;
  for(int i=0;i<2;i++){
    float l=i==0?-1.:1.;vec3 sp=H+vec3(l*.168,-.246,.052),go=i==0?mix(sp,L,.5)+vec3(-.06,-.125,.02):mix(sp,R,.5)+vec3(.06,-.125,.02),ma=i==0?L:R;
    vec3 da=H+vec3(l*.045,-.193,.055),a_=sp;float grosso=.054;
    for(int j=0;j<3;j++){if(arto(p,d,da,a_,grosso,t,n)){hit=1.;tinta=giacca;panno=true;}da=a_;a_=go;grosso=.051;if(j>0){a_=ma+vec3(0.,-.012,.055);grosso=.037;}}
    // A fist round the rim: back of the hand, a row of knuckles, thumb.
    if(uovo(p,d,ma+vec3(0.,-.004,.016),vec3(.026,.04,.034),t,n)){hit=1.;tinta=capo>1.5?vec3(.02):pelle*.9;panno=false;}
    if(fine_&&arto(p,d,ma+vec3(-l*.004,-.028,-.018),ma+vec3(-l*.004,.03,-.016),.0135,t,n)){hit=1.;float y=(p+d*t).y-ma.y;tinta=(capo>1.5?vec3(.02):pelle)*(.7+.22*smoothstep(-.9,.2,sin(y*330.)));panno=false;}
  }
  if(uovo(p,d,H+vec3(0.,-.4,.035),vec3(.178,.235,.12),t,n)){
    hit=1.;tinta=giacca;panno=true;vec3 q=p+d*t-H;
    // The belt across the chest.
    if(fine_&&n.z<0.){float fascia=smoothstep(.028,.024,abs(q.x*.8+(q.y+.36)*.55+.02));tinta=mix(tinta,vec3(.014),fascia);if(fascia>.5)panno=false;}
  }
  if(panno&&fine_){
    // Cloth hangs in folds.
    vec3 q=p+d*t-H;float f=sin(q.y*46.+q.x*21.+3.2*sin(q.x*19.+q.z*13.+chi*6.));
    tinta*=.86+.2*f;n=normalize(n+vec3(.08,.3,0.)*f);
  }
  return hit;
}
`

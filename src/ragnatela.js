// Ragnatela • the cracks of a windscreen, one sum for the seat (cockpit-weather.js) and for whoever stands outside (damage-glass.js). Laminated glass: rays that run from
// the point of the blow with little kinks, most of them short, a few to the edge; between them pieces of rings, close to each other at the point and fewer farther
// out; round the point a hand of crumbs. A crack is a third of a millimetre wide, one of its flanks throws the light to us, the other does not, and most of
// them only show when one looks for them. (It was a picture of 1152 dots across the screen, every crack two dots wide and white: a bare tree.)
// The seed of a star, from the place where it is: inside and outside show the same one.
export const semeDi=(x,y,z)=>Math.abs(Math.round(x*829)+Math.round(y*516)*3+Math.round(z*263)*7)%997
export const crepeGLSL=/*glsl*/`
  float seme1(float x){x=fract(x*.1031);x*=x+33.33;x*=x+x;return fract(x);}
  vec4 seme4(float x){vec4 p=fract(vec4(x)*vec4(.1031,.1030,.0973,.1099));p+=dot(p,p.wzxy+33.33);return fract((p.xxyz+p.yzzw)*p.zywx);}
  // how much of a dot px wide a line of half width w covers that passes at the distance d
  float tratto(float d,float w,float px){float h=max(w,.55*px);return clamp((h-abs(d))/px+.5,0.,1.)*min(1.,w/h);}
  // the two flanks of a crack: one throws the light, the other is dark
  void labbri(inout vec3 c,float s,float w,float lume,float px){c.x+=lume*tratto(s-.3*w,w,px);c.y+=(1.1-lume)*tratto(s+1.1*w,w,px);}
  // Crumbs, one cell a crumb: xy from its middle, z how much farther the next one's middle is, w its dice. k: where the middles may lie in their cells
  vec4 briciole(vec2 q,float seme,vec2 k){
    vec2 z=floor(q),f=q-z,o=vec2(0.);float d1=9.,d2=9.,g=0.;
    for(int i=0;i<9;i++){vec2 b=vec2(float(i%3-1),float(i/3-1));vec4 h=seme4(dot(z+b,vec2(1.,57.3))+seme);vec2 e=b+k.x+k.y*h.xy-f;float d=dot(e,e);if(d<d1){d2=d1;d1=d;g=h.z;o=e;}else d2=min(d2,d);}
    return vec4(o,sqrt(d2)-sqrt(d1),g);
  }
  // p: metres from the point of the blow; forza: 0..1; px: how much of the pane one dot of the picture covers (m); sole: which way the light comes from, on the pane.
  // x: what throws light, y: what is dark, z: crumbs and dust
  vec3 ragnatela(vec2 p,float forza,float seme,float px,vec2 sole){
    float r=length(p),campo=.10+1.25*forza*forza;if(r>campo||forza<=0.)return vec3(0.);
    float n=floor(12.+9.*forza),giro=atan(p.y,p.x),a=giro*.15915494*n+n,passo=6.2831853/n,id=floor(a);
    vec3 c=vec3(0.);float sin_=-1e3,des=1e3,ls=0.,ld=0.,hs=0.;
    for(int j=-1;j<=1;j++){
      float k=mod(id+float(j),n);vec4 h=seme4(k*17.3+seme);
      float mezzo=id+float(j)+.5+.6*(h.x-.5),lungo=campo*mix(.2,1.,h.y*h.y);
      if(mezzo<=a){if(mezzo>sin_){sin_=mezzo;ls=lungo;hs=k;}}else if(mezzo<des){des=mezzo;ld=lungo;}
      // it runs straight for a few centimetres, then a little aside
      float q=r*(8.+6.*h.y)+h.z*9.,b=k*3.7+seme,storta=(mix(seme1(floor(q)+b),seme1(floor(q)+1.+b),fract(q))-.5)*.022*min(1.,r*7.);
      float s=(a-mezzo)*passo*r-storta;
      // which of them throw the light: that hangs on how they stand to it, and on luck
      vec2 lato=vec2(-sin(giro),cos(giro));float lume=.2+.8*pow(abs(dot(lato,sole)),1.5)*smoothstep(.2,.8,h.w+.5*(seme1(floor(q)+b*1.7)-.5)),w=.0004*(1.-.65*r/lungo)*(.7+.6*forza);
      if(r<lungo)labbri(c,s,w,lume,px);
      // one fork on most of them
      float da=lungo*(.22+.35*h.z),oltre=r-da,lf=lungo*(.18+.3*h.w);
      if(oltre>0.&&oltre<lf&&h.w>.25){float s2=s-(h.x>.5?1.:-1.)*oltre*(.28+.5*h.z)+.004*sin(oltre*60.+h.y*9.);c.x+=.7*lume*tratto(s2,w*.8,px);c.y+=.6*(1.1-lume)*tratto(s2+1.6*w,w*.8,px);}
    }
    // Rings: chords from one ray to the next.
    float larga=(des-sin_)*passo,t=(a-sin_)/max(des-sin_,.01),su=log(max(r,.002)/.0085)/.3;
    for(int j=0;j<2;j++){
      float k=floor(su-.5)+float(j);if(k<0.)continue;
      vec4 h=seme4(hs*31.7+k*7.9+seme*1.3);
      float R=.0085*exp(.3*(k+.5+.55*(h.x-.5))),ro=R*(1.+.16*(h.y-.5)*(t-.5))*cos(.5*larga)/cos((t-.5)*larga);
      if(h.z>mix(.99,.13,smoothstep(.03,.12+.42*forza,R))||R>max(ls,ld)*.9)continue;
      vec2 verso=p/max(r,1e-4);float lume=.2+.8*pow(abs(dot(verso,sole)),1.5)*smoothstep(.25,.85,h.w),s=r-ro+min(.0012,.022*R)*sin(t*9.+h.w*6.),w=.00036*(.7+.6*forza);
      labbri(c,s,w,lume,px);
    }
    // The point itself: crushed to crumbs of two or three millimetres, dull with dust, dark gaps between them; splinters have left its edge.
    float R0=.006+.017*forza;
    if(r<3.*R0){
      vec4 z=briciole(p*390.,seme,vec2(.15,.7));
      float vedo=1.-smoothstep(.0008,.0022,px),bordo=1.-smoothstep(.02,.2+130.*px,z.z),dove=1.-smoothstep(.3*R0,R0*(1.2+1.3*seme1(floor(a*2.)+seme)*seme1(floor(r*170.)+floor(a*2.)*3.)),r);
      float g=mix(.33,z.w*z.w,vedo);bordo=mix(.3,bordo,vedo);
      c.z=dove*(.12+.75*g+.2*bordo*g);c.y=max(c.y,dove*bordo*(1.-g)*.8);
    }
    return c*vec3(1.-smoothstep(.75*campo,campo,r));
  }
  // Crumbs of tempered glass, one cell a crumb. xy: from its middle, z: 1 on the gap between two of them, w: its dice
  vec4 granelli(vec2 q){vec4 g=briciole(q,3.1,vec2(.13,.74));return vec4(g.xy,1.-smoothstep(.02,.14,g.z),g.w);}
`

// The bark of every tree, one text for trunk and limb (vegetation.js) and for
// the foot (radici.js), so that nothing changes where the two meets.
// Needs `common` of light.js and the uniforms below; no varyings.
//   sp    0 red oak 1 beech 2 sugar maple 3 red maple 4 paper birch 5 aspen
//         6 hemlock 7 white pine 8 balsam fir 9 red spruce
//   metri metres round the stem and up along it. Round: angle/2pi * turns*.8 with
//         turns = max(1, round(2 pi r/.8)), r the radius at 1.3 m in the world, so the
//         bark closes; angle 0 lies at -z of the tree, growing toward -x.
//   su    metres above the drawn ground, pick the hash of the tree
//   ao    how open the place is, vis share of sun apart from the shadow maps
// Moss, lichen, wet streaks and snow hang on P, N and su alone.
export const cortecciaUniforms=/*glsl*/`
uniform highp sampler2DArray barkC,barkN;
uniform float damp;
`
// How the light lies round a stem. In a wood little of it falls from straight above. A trunk by the road has it from the road, where the sky stands open and the crowns across it
// shine, two or three times as much as from the wood behind it; its two edges look along the wood, at its neighbours; farther in, under closed crowns, it is darker all round.
// (The glow of the leaves in groveLight() makes up for the sky that is lost to the last tenth: both sides of a trunk were alike, and every one was a board.)
//   g: the round normal, not that of the bark. V: to the eye. For everything but the sun; the mean is one. Stem, foot and painted tree (fronda-ricca.js) all take it from here.
export const tondoGLSL=/*glsl*/`
vec3 fustoTondo(vec3 P,vec3 g,vec3 V){
  vec3 o=vec3(g.x,0.,g.z)*14.,a=groveAt(P+o),b=groveAt(P-o);
  float la=sat(a.x+a.y),qua=sat(b.x+b.y),verso=1.4*(qua-la); // (the bright side gains less than the dark one loses, or a birch in the shade turns white)
  float k=exp(verso/(1.+2.*max(0.,verso)))*(1.07-.5*max(0.,.5*(la+qua)-.5))*mix(.5,1.,max(sqrt(sat(dot(g,V))),smoothstep(.35,.9,g.y))); // (what looks up, a root or the back of a limb, has the sky, however flat one sees it)
  k=mix(k,1.,.3*snowCover); // (a white floor lights it from all sides)
  return k*mix(vec3(.94,.985,1.07),vec3(1.05,1.,.93),sat(k*.8-.2));
}
`
// What the depth pass needs of it, too (fronda.js frondaFondo): where on the scan a point of a stem lies, and how deep the furrows are there.
export const scorzaBase=/*glsl*/`
float scorzaStrato(float sp){return sp<.5?0.:sp<1.5?1.:sp<2.5?2.:sp<3.5?3.:sp<5.5?4.:sp<6.5?5.:sp<7.5?7.:6.;}
// (fir and spruce wear thin small scales: a repeat of .4 m, the others .8)
#define SCORZAPER(sp) ((sp)>7.5?2.5:1.25)
// how deep the furrows are, metres
float scorzaFondo(float sp){return sp<.5?.022:sp<1.5?.002:sp<2.5?.02:sp<3.5?.01:sp<5.5?.004:sp<6.5?.022:sp<7.5?.03:.008;}
// The scan is .8 m high: on a bare bole the same knot stood four times one above the other. So every arm's length of it comes from another place, and where two meet
// one runs out over the other in a ragged line. x: which length, y: how far into it (0 to 1)
vec2 scorzaFila(vec2 metri,float per,vec4 mid){float c=metri.y*per*.83+.5*(mid.g-.5)+.3*(mid.r-.5);return vec2(floor(c),fract(c));}
vec2 scorzaPosto(float fila,float pick){vec3 q=fract(vec3(fila,floor(pick*89.),fila+7.)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);} // (whole numbers: a corner's number comes a little different to every point)
// the shared noise laid on an upright surface from its two sides (round the stem by
// angle it would need a seam)
vec4 velo(vec3 p,vec3 g,float f,float dist){
  vec2 w=g.xz*g.xz;w*=w;w/=w.x+w.y+1e-5;
  float l=max(0.,log2(dist*f*.23));
  return textureLod(fields,p.zy*f,l)*w.x+textureLod(fields,p.xy*f+.37,l)*w.y;
}
`
// (its notes stay here: the programs of the plants carry the text without them)
export const cortecciaGLSL=(tondoGLSL+scorzaBase+/*glsl*/`
#if !defined(LEGGERO)||defined(RICCO)
#define SCORZARICCA 1
#endif
// A stem is drawn with 16, 8 or 4 flat sides and lit as if it were round. Its shadow knew the flat sides only: one side of a trunk stood in the sun from edge to edge and the next in
// the shade, a squared post. So the shadow is asked for on the round surface that the sides cut off: where N, straight between two corners, has lost length, that much is missing.
vec3 fustoPieno(vec3 P,vec3 N,float r){float l=length(N);return P+N/max(l,1e-3)*(min(r,.6)*(1.-min(1.,l)));}
float ramoFine=0.; // how thin this branch is, .1 to .75: set by the caller
vec3 scorzaTinta=vec3(1.);
// A tree that died standing. Its bark comes off in plates, and those at the foot hold on longest. The wood below is smooth, grey brown, after some years silver; its grain winds a
// little round the stem, and drying has opened long cracks in it. Gives the skin that scorza() shall draw: its own, or where the wood is bare the smooth one of a beech.
// (The bark of a spruce, only made grey, was black as charcoal in the sun.)
float scorzaMorta(float sp,vec2 metri,float pick,float su){
  float vecchio=step(.62,fract(pick*27.3)),resta=texture2D(fields,metri*vec2(.5,.16)+pick*vec2(5.,9.)).g-.57-.1*vecchio+.4*exp(-1.2*max(0.,su));
  if(resta>0.){scorzaTinta=vec3(1.75,1.6,1.4);return sp;}
  vec2 w=vec2(metri.x+.1*metri.y,metri.y)+pick*vec2(7.,3.);
  float fibra=texture2D(fields,w*vec2(3.1,.13)).r+texture2D(fields,w*vec2(1.3,.07)+.4).g-1.,fessa=(1.-smoothstep(.012,.05,abs(texture2D(fields,w*vec2(1.7,.06)+.7).b-.5)))*(1.-smoothstep(.006,.03,fwidth(w.x)));
  scorzaTinta=mix(vec3(1.22,1.08,.93),vec3(1.5,1.46,1.44),vecchio)*(1.+1.1*fibra)*(1.-.6*fessa)*(1.-.45*smoothstep(-.03,0.,resta));
  return 1.;
}
vec3 scorza(vec3 P,vec3 N,vec2 metri,float sp,float pick,float su,float ao,float vis,float ramo){
  vec3 g=normalize(N),n=g,V=normalize(cameraPosition-P);
  float dist=length(cameraPosition-P);
  bool betulla=sp>3.5&&sp<4.5,pioppo=sp>4.5&&sp<5.5,conif=sp>5.5;
  float layer=scorzaStrato(sp),per=SCORZAPER(sp),fondo=scorzaFondo(sp);
  vec2 wood=metri*per+vec2(.317,.251)*floor(pick*89.);
  vec3 dpx=dFdx(P),dpy=dFdy(P);vec2 dtx=dFdx(wood),dty=dFdy(wood);
  vec3 r1=cross(dpy,g),r2=cross(g,dpx),Tb=r1*dtx.x+r2*dty.x,Bb=r1*dtx.y+r2*dty.y;
  float tbs=inversesqrt(max(1e-12,max(dot(Tb,Tb),dot(Bb,Bb))));Tb*=tbs;Bb*=tbs;
  float incavo=1.; // sun that the bark's own ridges let into its furrows
#if defined(LEGGERO)&&!defined(RICCO)
  vec4 slow=textureLod(fields,vec2(P.x+P.z,P.y)*.23,1.),mid=slow.gbar,fine=vec4(.5);
  vec4 tex=texture(barkC,vec3(wood,layer)),nm=texture(barkN,vec3(wood,layer));
#else
  // (a strong Mac has all three scales: with the slow one alone its bark had no crusts, no scars and no grain between a palm and a metre)
  vec4 slow=velo(P,g,.23,dist),mid=velo(P,g,1.17,dist),fine=dist<30.?velo(P,g,4.1,dist):vec4(.5);
  vec2 fila=scorzaFila(metri,per,mid),qui=wood+scorzaPosto(fila.x,pick),la=wood+scorzaPosto(fila.x-1.,pick);
  if(passId<.5&&dist<9.&&ramo<.5){
    // Close by the eye looks past the ridges into the furrows: six steps down along its ray, and one between the last two. The sun does not get in everywhere.
    float quanto=fondo*per*(1.-smoothstep(5.5,9.,dist)),d0=0.,d1=0.,h0=1.,h1=textureGrad(barkN,vec3(qui,layer),dtx,dty).a;
    vec2 way=vec2(dot(V,Tb),dot(V,Bb))/max(dot(V,g),.3)*quanto;
    for(int i=1;i<=6;i++){if(h1>=1.-d1)break;d0=d1;h0=h1;d1=float(i)*.16667;h1=textureGrad(barkN,vec3(qui-way*d1,layer),dtx,dty).a;}
    float sopra=max(0.,1.-d0-h0),giu=mix(d0,d1,clamp(sopra/max(1e-4,sopra+h1-1.+d1),0.,1.));
    qui-=way*giu;la-=way*giu;
    float alza=dot(sun,g);
    if(alza>0.&&giu>.05){
      way=vec2(dot(sun,Tb),dot(sun,Bb))/max(alza,.25)*quanto;
      for(int i=1;i<5;i++){float t=giu*float(i)*.25;incavo=min(incavo,1.-smoothstep(.02,.16,textureGrad(barkN,vec3(qui+way*t,layer),dtx,dty).a-1.+giu-t));}
    }
  }
  vec4 tex=textureGrad(barkC,vec3(qui,layer),dtx,dty),nm=textureGrad(barkN,vec3(qui,layer),dtx,dty);
  if(fila.y<.22){
    vec4 t2=textureGrad(barkC,vec3(la,layer),dtx,dty),n2=textureGrad(barkN,vec3(la,layer),dtx,dty);
    float u=1.-fila.y/.22,w=smoothstep(.3,.7,u+(n2.a-nm.a)*2.2*u*(1.-u));
    tex=mix(tex,t2,w);nm=mix(nm,n2,w);
  }
#endif
  vec3 tn=nm.xyz*2.-1.;
  float rilievo=(sp>.5&&sp<1.5?.45:sp>3.5&&sp<5.5?.6:sp>7.5?.9:1.2)*(1.-.5*ramo);
  n=normalize((Tb*tn.x+Bb*tn.y)*rilievo+g*max(.2,tn.z));
  vec3 c=tex.rgb;
  float Lb=dot(c,vec3(.3,.59,.11)),liscio=0.; // liscio: how smooth
  float lichene=sp<.5?.3:sp<1.5?.16:sp<3.5?.4:sp<5.5?.05:sp<6.5?.22:sp<7.5?.14:sp<8.5?.5:.3;
  if(sp<.5){
    // red oak: long flat ridges, paler than the furrows, grey
    c=mix(vec3(Lb)*vec3(1.02,1.,.95),c,.55);
  }else if(sp<1.5){
    // beech: smooth and light grey, with dark warts and old scars
    c=vec3(.27,.27,.255)*(.62+.38*Lb/.2)*mix(vec3(1.),c/max(Lb,.01),.2);
    // (blotches with soft edges, here many, there none: hard ones look like camouflage)
    c*=1.-(.06+.17*smoothstep(.3,.75,slow.b))*smoothstep(.02,.3,mid.g-.5+.35*(slow.r-.5)+.12*(fine.g-.5));
    c*=1.+.35*smoothstep(.02,.22,slow.g-.5);
#ifdef SCORZARICCA
    c*=(1.-.2*smoothstep(-.02,.16,slow.b-.5+.25*(mid.r-.5)))*(1.+.2*smoothstep(.0,.16,slow.a-.5+.3*(mid.b-.5)));
    // This skin keeps every scratch: short level scars, some bent like a brow (one thinner than a point of the picture gets paler, not thinner), and crusts of pale
    // lichen from a coin to a hand, with a sharp edge in a thin dark rim. Without them a big beech on a lawn was a pillar of poured concrete.
    if(dist<45.){
      float punto=max(.0012,dist*2.6e-4),vicino=1.-smoothstep(24.,45.,dist),q9=floor(pick*89.),row=floor(metri.y/.09);
      float u0=metri.x/.2+7.3*hash21(vec2(row,q9)),hs=hash21(vec2(floor(u0),row+31.*q9)),u=fract(u0)-.5,v=(fract(metri.y/.09)-.5)*.09-.05*(fract(hs*13.)-.5),mezzo=fract(hs*71.);mezzo=.012+.055*mezzo*mezzo;
      float grosso=.0012+.0026*fract(hs*23.),lar=max(grosso,punto);
      c*=1.-.5*step(hs,.4)*(1.-smoothstep(lar-.3*punto,lar+punto,abs(v+(fract(hs*37.)-.35)*u*u*.9+.006*(mid.r-.5))))*(1.-smoothstep(.6*mezzo,mezzo,abs(u*.2-(fract(hs*53.)-.5)*.06)))*grosso/lar*vicino*(1.-ramo);
      float m9=.95*(mid.b-.5)+.16*(fine.g-.5)+.5*(slow.a-.5)-.17,orlo=max(.02,4.*punto),dentro=smoothstep(0.,orlo,m9);
      c=mix(c,vec3(.375,.385,.34)*(.78+.44*fine.r),.55*dentro*vicino);
      c*=1.-(.2*(1.-dentro)*smoothstep(-.03-orlo,0.,m9)+.2*(fine.b-.5))*vicino;
    }
#endif
    liscio=1.;
  }else if(sp<2.5){
    c=mix(vec3(Lb)*vec3(1.02,1.,.95),c,.6);
  }else if(sp<3.5){
    c=mix(vec3(Lb)*vec3(1.01,1.,.98),c,.4);
    // red maple: smooth pale grey above, scaly below
    float su2=smoothstep(2.5,6.5,su+2.*(slow.r-.5));
    c=mix(c,vec3(.23,.225,.21)*(.7+.3*Lb/.13),.6*su2);liscio=.6*su2;
  }else if(sp<5.5){
    // white paper (birch) or greenish cream (aspen) round dark lenticels
    float paper=smoothstep(.5,1.,Lb/.1);
    // (chalk white with a trace of pink and grey)
    vec3 skin=betulla?mix(vec3(.426,.41,.399),vec3(.532,.513,.498),slow.g):mix(vec3(.345,.335,.25),vec3(.465,.45,.355),slow.g);
    c=mix(vec3(.06,.05,.045)*(1.+Lb*4.),skin*(.82+.3*Lb/.1),paper);
    // curling sheets show the salmon inner bark
    if(betulla)c=mix(c,vec3(.52,.33,.23),smoothstep(.76,.9,nm.a+.25*(slow.b-.5))*paper*.6);
    // black chevrons where branches have been, one or none to .7 m
    float row=floor(metri.y/.7),hc=hash21(vec2(row,floor(pick*89.)));
    vec2 q=(fract(vec2(metri.x/.8+hc*7.3,metri.y/.7))-.5)*vec2(.8,.7);
    float ax=abs(q.x),wide=.05+.09*fract(hc*17.);
    float mark=step(.4,hc)*(1.-ramo)*smoothstep(.012,-.012,abs(q.y+.6*ax+.03*(mid.r-.5))-.03*(1.-ax/wide)-.012*(mid.g-.5))*step(ax,wide);
    // the foot of an old stem is black and rough, in tongues
    float foot=1.-smoothstep(.0,.9,su-(betulla?.35:1.3)*fract(pick*7.7)-1.1*(slow.r-.5)-.5*(mid.b-.5));
    float dark=max(mark,foot*(.55+.45*smoothstep(.35,.6,mid.g)));
#ifdef SCORZARICCA
    if(betulla&&ramo<.5&&dist<45.){
      // Here and there a sheet of the paper has let go along a level line: its curl catches the light and throws a thin shadow, and under it lies the salmon inner bark.
      float ry=metri.y/.31+.35*(slow.g-.5)+.06*(mid.r-.5),rr=floor(ry),hr=hash21(vec2(rr,floor(pick*89.)+41.)),punto=max(.0015,dist*2.6e-4);
      float giu=(1.-fract(ry))*.31-.02-.2*fract(hr*31.),lx=(fract(metri.x/.8+hr*5.7)-.5)*.8,mez=.05+.22*fract(hr*17.),fine2=1.-smoothstep(.55*mez,mez,abs(lx)+.05*(mid.g-.5));
      float alta=(.004+.03*fract(hr*53.)*fract(hr*53.))*fine2*(.5+1.*mid.b),c9=step(hr,.5)*step(.02,fine2)*(1.-smoothstep(28.,45.,dist));
      c=mix(c,mix(vec3(.43,.33,.25),vec3(.5,.37,.28),fine.r)*(.75+.5*fine.g),c9*smoothstep(0.,punto,giu)*(1.-smoothstep(alta-punto,alta+punto+.3*alta,giu))*.72);
      c*=1.-c9*.62*smoothstep(-punto,punto,giu)*(1.-smoothstep(.003,.004+2.*punto,giu));
      c*=1.+c9*.22*smoothstep(-.006-2.*punto,-.003,giu)*(1.-smoothstep(-.001,punto,giu));
    }
    c=mix(c,vec3(.036,.032,.029)*(.6+.8*fine.g),.94*max(mark*(1.-.5*smoothstep(.45,.7,mid.b)),dark*.0));
#endif
    c=mix(c,vec3(.075,.066,.057)*(.5+.7*Lb/.1),.9*dark*(1.-mark));
    // only the thick limbs are white: thinner ones and twigs are red brown, of an aspen grey
    c=mix(c,(betulla?vec3(.098,.07,.057):vec3(.15,.145,.115))*(.6+.6*slow.g),ramo*smoothstep(.2,.44,ramoFine));
  }else if(sp<6.5){
    c=mix(vec3(Lb)*vec3(1.05,1.,.94),c,.42)*.92;     // hemlock: grey brown, cinnamon in the furrows
  }else if(sp<7.5){
    // white pine: dark grey blocks, upward smooth and greenish grey
    c=mix(vec3(Lb)*vec3(1.02,1.,.96),c,.36)*.82;
    float su2=smoothstep(7.,13.,su+3.*(slow.r-.5));
    c=mix(c,vec3(.1,.098,.082)*(.7+.3*Lb/.1),.7*su2);liscio=.7*su2;
  }else if(sp<8.5){
    c=mix(vec3(Lb)*vec3(1.,1.,.97),c,.22)*1.02;liscio=.3; // balsam fir: smooth, ash grey, blisters
  }else c=mix(vec3(Lb)*vec3(1.05,1.,.94),c,.36)*vec3(.78,.74,.7); // red spruce: thin scales, grey brown, a little red
  n=normalize(mix(n,g,liscio*.5));
#ifdef SCORZARICCA
  if(ramo<.5&&dist<60.){
    float q9=floor(pick*89.),h1=fract(q9*.7548+.13),h2=fract(q9*.5698+.41),h3=fract(q9*.8191+.27),lontano=1.-smoothstep(40.,60.,dist);
    // every tree has a tone of its own, and rain has washed dark paths down from its forks that stay for years
    c*=mix(vec3(1.)*mix(.8,1.2,h1)*mix(vec3(1.05,1.,.93),vec3(.96,1.,1.05),h2),vec3(1.),betulla||pioppo?.7:0.);
    float cola=velo(P*vec3(1.,.055,1.),g,.8,dist*.4).g;
    c*=1.-(.12+.3*h3)*smoothstep(.54,.68,cola)*smoothstep(1.,3.5,su+4.*(cola-.5))*(betulla?.3:1.)*lontano;
    // the damp side is green with algae from the ground to above a man, a film, no cushion
    float alga=smoothstep(.12,.6,.42+.42*dot(g.xz,vec2(-.42,-.907))+1.3*(slow.a-.5)+.4*(mid.g-.5)-.16*su)*(.35+.65*h3)*(1.-.7*snowCover)*(betulla?.4:1.);
    c*=mix(vec3(1.),vec3(.72,.83,.55),alga);
    if(sp<.5||sp>1.5&&sp<3.5){
      // Oak and maple by a road wear pale crusts as wide as a hand or a plate, on the ridges first; some trees are full of them.
      float m9=.95*(slow.g-.5)+.42*(mid.r-.5)+.14*(fine.g-.5)+.22*(nm.a-.5)-mix(.05,.3,sqrt(h2)),cr=smoothstep(0.,.09+.004*dist,m9);
      c=mix(c,mix(vec3(.3,.315,.275),vec3(.4,.4,.365),fine.r)*(.55+.6*nm.a),.55*cr*lontano);
    }
    if(sp>1.5&&sp<2.5){
      // An old sugar maple: long plates that let go along one side. Dark clefts between them, and the free edge stands off and is lit.
      vec3 stira=vec3(1.,.22,1.);float f0=velo(P*stira,g,.55,dist*.5).r-.5,f1=velo((P+cross(vec3(0.,1.,0.),g)*.012)*stira,g,.55,dist*.5).r-.5,lato9=(f1-f0)*9.;
      float cleft=1.-smoothstep(.004,.02+.0006*dist,abs(f0));
      c*=(1.-.55*cleft)*(1.+.5*clamp(lato9,-.5,.6)*(1.-cleft));n=normalize(n-cross(vec3(0.,1.,0.),g)*clamp(lato9,-.6,.6)*.7);
    }
    if(sp<3.5&&h1<.16){
      // a hard winter has split this one from the root to above a man: two lips along a dark seam
      float cima=2.2+3.*h3,x9=(fract(metri.x/.8*(1./max(1.,floor(2.+h2)))+h2)-.5)*.8*max(1.,floor(2.+h2))+.05*sin(metri.y*2.3+q9)+.02*(mid.g-.5),k9=(1.-smoothstep(.75*cima,cima,su))*smoothstep(.25,.5,su);
      float lar=.004+.006*k9+2.6e-4*dist;c*=1.-.8*k9*(1.-smoothstep(.4*lar,lar,abs(x9)));
      n=normalize(n+Tb*k9*1.1*sign(x9)*(smoothstep(.0,.02,abs(x9))-2.*smoothstep(.02,.05,abs(x9))+smoothstep(.05,.09,abs(x9))));
    }
    if(sp>1.5&&sp<6.5&&h3<.22&&dist<16.){
      // a sapsucker comes back to the same trunk: level rows of small holes, a finger apart
      vec2 b9=vec2(metri.x/.021,metri.y/.034+.5*sin(metri.x*3.+q9)+.4*(mid.r-.5));float r9=floor(b9.y),hb=hash21(vec2(r9,q9+5.)),hz=hash21(vec2(floor(metri.y/.55),q9+9.));b9.x+=hb*3.;
      float hp=hash21(vec2(floor(b9.x),r9+q9)),lung=(fract(metri.x/.8+hb*.3+hz)-.5)*.8;vec2 p9=(fract(b9)-.5)*vec2(.021,.034);
      float buco=step(.55,hz)*step(hb,.75)*step(hp,.86)*step(abs(lung),.06+.14*fract(hb*7.)),rag=.0034,lar=max(rag,dist*3.4e-4);
      c*=1.-.85*buco*(1.-smoothstep(.6*lar,1.2*lar,length(p9*vec2(1.,.8))))*rag/lar*(1.-smoothstep(12.,16.,dist));
    }
  }
#endif
  // Healed branch scars: a lip round a dark eye, now and then. (On the birches
  // the chevrons do it.)
#ifdef SCORZARICCA
  if(ramo<.5&&dist<60.&&(sp<3.5||conif)){
    float row=floor(metri.y/.9),hc=hash21(vec2(row,floor(pick*89.)+3.));
    if(hc>.55){
      // Where a branch has been: the bark has closed over it in folds, the last of them round a hollow with a crack. On a beech two lines run down from it like a brow.
      float grande=.034*(.7+1.3*fract(hc*23.));vec2 q=(fract(vec2(metri.x/.8+hc*9.1,metri.y/.9))-.5)*vec2(.8,.9)/(grande*vec2(1.,1.2));q+=(mid.rg-.5)*.7+(fine.rg-.5)*.5;
      float r=max(.05,length(q)),k9=1.-smoothstep(2.4,3.2,r),fold=1.05*exp(-5.*(r-1.15)*(r-1.15))+.5*exp(-9.*(r-1.85)*(r-1.85))+.25*exp(-9.*(r-2.5)*(r-2.5));
      float su9=-10.5*(r-1.15)*exp(-5.*(r-1.15)*(r-1.15))-9.*(r-1.85)*exp(-9.*(r-1.85)*(r-1.85))-4.5*(r-2.5)*exp(-9.*(r-2.5)*(r-2.5)),cavo=smoothstep(.95,.45,r);
      n=normalize(n-(Tb*q.x+Bb*q.y)/r*su9*.42*k9);
      c*=mix(1.,.62+.5*fold,.75*k9);c*=1.-.45*cavo;c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.03,1.,.95),.5*cavo);
      c*=1.-.8*smoothstep(.2,.08,abs(q.x+.25*(fine.b-.5)))*smoothstep(.85,.5,abs(q.y));
      if(sp>.5&&sp<1.5){float x9=abs(q.x),b9=q.y-2.1+.62*x9+.05*x9*x9;c*=1.-.5*exp(-b9*b9*18.)*(1.-smoothstep(2.8,4.6,x9));b9-=.75;c*=1.-.28*exp(-b9*b9*22.)*(1.-smoothstep(2.,3.6,x9));}
      // resin has run out of it and dried white
      if(conif&&hc>.8){
        float down=-q.y*grande,l=.12+.5*fract(hc*71.);
        c=mix(c,vec3(.33,.31,.27),.75*smoothstep(.011,.004,abs(q.x*grande+.008*sin(down*31.+hc*90.)+.02*(fine.r-.5)))*step(0.,down)*(1.-smoothstep(.5*l,l,down)));
      }
    }
  }
#else
  if(ramo<.5&&(sp<3.5||conif)){
    float row=floor(metri.y/.9),hc=hash21(vec2(row,floor(pick*89.)+3.));
    if(hc>.62){
      vec2 q=(fract(vec2(metri.x/.8+hc*9.1,metri.y/.9))-.5)*vec2(.8,.9)/(vec2(.036,.03)*(.7+1.1*fract(hc*23.)));
      float r=length(q)+.5*(mid.r-.5);
      float lip=smoothstep(1.7,1.15,r)*smoothstep(.6,.95,r),eye=smoothstep(.85,.6,r);
      n=normalize(n+(Tb*q.x+Bb*q.y)/max(r,.3)*(.8*lip*(r-1.1)*2.-.5*eye));
      c*=1.-.62*eye+.12*lip;
      // resin has run out of it and dried white
      if(conif&&hc>.8){
        float down=-q.y*.05,l=.12+.5*fract(hc*71.);
        c=mix(c,vec3(.33,.31,.27),.75*smoothstep(.011,.004,abs(q.x*.05+.008*sin(down*31.+hc*90.)+.02*(fine.r-.5)))*step(0.,down)*(1.-smoothstep(.5*l,l,down)));
      }
    }
  }
#endif
  // no bole is one colour from top to bottom
  c*=(.8+.42*slow.r)*scorzaTinta;
  // Crusts of lichen, coin to hand size, pale grey green, in some places many, in most few
  float crust=smoothstep(.0,.07,.85*(fine.b-.5)+.42*(mid.b-.5)+.34*(slow.a-.5)-.27+.32*lichene)*step(.3,su)*(1.-.5*ramo);
  c=mix(c,mix(vec3(.135,.155,.12),vec3(.215,.23,.19),fine.r)*(.7+.5*nm.a),.55*crust);
  // Moss climbs from the foot, highest on the damp side, in cushions and tongues;
  // it lies on the ridges first and thins out over a hand or two.
  float umido=dot(g.xz,vec2(-.42,-.907)),mt=fract(pick*13.7);
  float alto=(.16+2.3*mt*mt)*(.18+.82*sat(.42+.62*umido))*(sp>3.5&&sp<5.5?.35:conif?.55:1.);
  float dens=max(-1.2,1.-max(su,0.)/max(alto,.05));
  float moss=smoothstep(-.02,.42,dens-.42+1.7*(slow.b-.5)+1.1*(mid.g-.5)+.5*(nm.a-.5))*(1.-.75*snowCover)*(1.-ramo);
#ifndef LEGGERO
  if(moss>.01)
#endif
  {
    vec3 mc=texture(barkC,vec3(wood*1.7,8.)).rgb;float Lm=dot(mc,vec3(.3,.59,.11));
    c=mix(c,mix(Lm*vec3(1.,1.08,.5),mc,.35)*(.55+.75*mid.r),moss*.86);
    n=normalize(mix(n,g,.4*moss));
  }
  // conifer boughs: thin, dark, grey with lichen, not the brown of the bole
  if(ramo>.5)c=conif?mix(vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.03,1.,.94)*.98,vec3(.19,.21,.15)*(.6+.8*mid.b),(1.-snowCover)*.6*smoothstep(.52,.72,ao)*smoothstep(-.06,.12,slow.b-.5+.5*(mid.g-.5))):c*.88; // (grey green lichen on them)
  // the foot stands in splashed soil and in its own shade
  float contatto=ramo>.5?1.:mix(.42,1.,smoothstep(-.03,.24,su+.06*(mid.r-.5)));
  c*=mix(vec3(.72,.66,.6),vec3(1.),smoothstep(.0,.45,su+.35*(slow.g-.5)+ramo));
  // (dark between two roots and dark at the ground are one and the same shade, not one on top of the other)
  float luce=(.42+.5*tex.a)*min(ao,contatto)*(.5+.5*max(ao,contatto));
  // Rain runs wet over the whole weather side; elsewhere it comes down in streaks
  // out of the forks, and between them bark stays dry for hours.
  float soak=damp*mix(.7*step(.5,terrainLightRect.w),1.,rainCloud)*(1.-snowCover),wet=0.;
  if(soak>.01){
    float run=textureLod(fields,vec2(metri.x*1.25+.13*sin(metri.y*1.3+pick*30.),metri.y*.055+pick*5.),max(0.,log2(dist*.12))).g;
    wet=soak*smoothstep(.2,.62,.44+.4*dot(g.xz,vec2(-.887,-.462))+2.*(run-.5)+.35*(1.-smoothstep(.1,1.6,su))+.5*ramo);
    c*=1.-(.5+.2*(1.-tex.a))*wet*(sp>3.5&&sp<5.5?.8:1.); // (a wet birch is grey, no white pole)
    c=mix(c,c*c*7.+c*.2,.25*wet*(1.-moss)*(sp>3.5&&sp<5.5?0.:1.)); // wet wood is deeper in colour, too (white bark came out of this brighter than dry)
  }
  shadeLite=dist>14.; // soft shadow edges on bark within 14 m only
  float sh=surfaceLight(P,n)*vis*incavo;
#ifdef CONTATTO
  // (a stem is a prism of flat sides under a round light. Where the sun only grazes it the texels of the map stood along its edge as a ladder of bright and dark boxes, and the fine
  // contact walk, which begins inside the next side, filled them with dots.)
  float radente=smoothstep(-.02,.3,dot(g,sun));sh*=radente;sunHere*=radente;
  // Limbs hang between a stem and the sun, and their shade lies on it in slanting bars. The sun's map has the crowns as cards, eleven centimetres to a point: a limb is thinner than that.
  // But a straight limb and the way of the light span a plane, and that cuts the round stem in just such a bar. So we lay a few limbs of every tree in there, where they might be, two to
  // seven metres off: the farther, the softer the rim, and one thinner than its half shadow is only a breath.
  if(sh>.02&&ramo<.5&&dist<34.){
    vec2 di=normalize(sun.xz+1.e-5),lato=vec2(di.y,-di.x);float piano=sqrt(max(.05,1.-sun.y*sun.y));
    // across the light, metres: to the side of the stem's middle, and up
    float R=.26,x=dot(g.xz,lato)*R,y=su*piano-dot(g.xz,di)*R*sun.y,v=y*1.7+pick*53.,passo=floor(v),aperto=1.;
    for(int j=-1;j<2;j++){
      float k=passo+float(j),h=hash21(vec2(k,floor(pick*977.))),h2=fract(h*57.31),h3=fract(h*131.7),pende=2.2*h-1.1,half_=.008+.05*h2*h2,lontano=.012+.03*h3;
      float d=abs((v-k-.5-.6*(h3-.5))/1.7-pende*x)*inversesqrt(1.+pende*pende);
      aperto*=1.-min(1.,half_/lontano)*(1.-smoothstep(max(0.,half_-lontano),half_+lontano,d))*step(.22,fract(h*7.7));
    }
    sh*=mix(1.,.12+.98*aperto,1.-smoothstep(22.,34.,dist));
  }
#endif
  // Warm light bounced up from the sunlit litter keeps shaded and backlit
  // trunks from going black; the sunlit side reads warm.
  vec3 lift=bounce*(.16+.14*sat(.5-n.y))*vec3(1.1,.94,.76)*(1.-.5*snowCover)+bounce*.12*snowCover;
  vec3 giri=fustoTondo(P,g,V);
#ifdef CONTATTO
  // (the light game: its leaves take more from their own trunk, and the lit ground and the leaves around send some of it back)
  giri*=1.+.25*(1.-sat(1.8*sunHere))*(1.-rainCloud)*smoothstep(0.,.6,su);
#endif
  vec3 intorno=ambientLight(n,P)*giri;
  vec3 col=c*luce*(intorno+lift*giri+keyLight*vec3(1.06,1.,.9)*(sat(dot(n,sun))+.094)*sh);
  if(wet>.01){
    float fr=pow(1.-sat(dot(n,V)),4.);
    // (the sky that reaches this trunk: with the open one every wet stem in a closed wood had a rim of frost)
    col+=(intorno*(.03+.3*fr)*luce+keyLight*.12*pow(sat(dot(n,normalize(sun+V))),34.)*sh)*wet;
  }
  if(snowCover>.01){
    // Snow lies in a crisp ridge along the top of every limb and root (geometric
    // normal, so it follows the wood, not the furrows). On the trunk the wind has
    // plastered it into the bark of one side, in patches, more near the ground.
    // (a root has broad shoulders: lower down only its crown carries it)
    float low=1.-smoothstep(.35,.9,su),rag=.22*(tex.a-.5)+.3*(mid.r-.5)+.18*(slow.g-.5),ridge=smoothstep(mix(.2,.58,low),mix(.36,.8,low),g.y+rag)*smoothstep(.05,.4,ao);
    float wind=dot(g.xz,vec2(-.887,-.462)),steep=1.-smoothstep(.3,.6,abs(g.y));
    // (up in a crown of needles the boughs break the wind: pieces between them, no band from foot to tip)
    float stacchi=conif?smoothstep(1.,4.,su)*(1.-ramo):0.;
    float pl=smoothstep(.34,.66,(.72-.2*stacchi)*wind+(.75+1.1*stacchi)*(slow.g-.5)+.5*(mid.r-.5)-.45*(nm.a-.5)-.2*low-.1*stacchi)*steep;
    // the drift against its foot, a hand high, highest in the lee and on the storm side
    pl=max(pl,smoothstep(.1,-.02,su-.05-.09*abs(wind)-.16*(mid.r-.5)-.1*(slow.b-.5))*smoothstep(-.1,.3,g.y+.25+.4*abs(wind)));
    float lodge=max(ridge,pl*.85)*(1.-.4*ramo*(1.-ridge));
    vec3 g2=normalize(mix(n,g,mix(.4,.75,ridge)));lodge*=1.-.55*smoothstep(.35,.75,1.-nm.a)*(1.-ridge); // (blown against a stem it stays on the ridges, and shows them)
    vec3 snowC=NEVE(.9,.93,.98)*(ambientLight(g2,P)*1.25*giri+keyLight*(sat(dot(g2,sun))+.18)*sh)*mix(.75,1.,ao);
    col=mix(col,snowC,lodge*snowCover*.93);
  }
  return col;
}
vec3 corteccia(vec3 P,vec3 N,vec2 metri,float sp,float pick,float su,float ao,float vis){return scorza(P,N,metri,sp,pick,su,ao,vis,0.);}
`).replace(/^ *\/\/.*\n/gm,'')

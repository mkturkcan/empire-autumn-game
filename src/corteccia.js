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
export const cortecciaGLSL=/*glsl*/`
// the shared noise laid on an upright surface from its two sides (round the stem by
// angle it would need a seam)
vec4 velo(vec3 p,vec3 g,float f,float dist){
  vec2 w=g.xz*g.xz;w*=w;w/=w.x+w.y+1e-5;
  float l=max(0.,log2(dist*f*.23));
  return textureLod(fields,p.zy*f,l)*w.x+textureLod(fields,p.xy*f+.37,l)*w.y;
}
float ramoFine=0.; // how thin this branch is, .1 to .75: set by the caller
vec3 scorza(vec3 P,vec3 N,vec2 metri,float sp,float pick,float su,float ao,float vis,float ramo){
  vec3 g=normalize(N),n=g,V=normalize(cameraPosition-P);
  float dist=length(cameraPosition-P);
  bool betulla=sp>3.5&&sp<4.5,pioppo=sp>4.5&&sp<5.5,conif=sp>5.5;
  float layer=sp<.5?0.:sp<1.5?1.:sp<2.5?2.:sp<3.5?3.:sp<5.5?4.:sp<6.5?5.:sp<7.5?7.:6.;
  // (fir and spruce wear thin small scales: a repeat of .4 m, the others .8)
  float per=sp>7.5?2.5:1.25;
  vec2 wood=metri*per+vec2(.317,.251)*floor(pick*89.);
  vec3 dpx=dFdx(P),dpy=dFdy(P);vec2 dtx=dFdx(wood),dty=dFdy(wood);
  vec3 r1=cross(dpy,g),r2=cross(g,dpx),Tb=r1*dtx.x+r2*dty.x,Bb=r1*dtx.y+r2*dty.y;
  float tbs=inversesqrt(max(1e-12,max(dot(Tb,Tb),dot(Bb,Bb))));Tb*=tbs;Bb*=tbs;
  // how deep the furrows are, metres
  float fondo=sp<.5?.022:sp<1.5?.002:sp<2.5?.018:sp<3.5?.008:sp<5.5?.004:sp<6.5?.02:sp<7.5?.03:.008;
#ifndef LEGGERO
  if(passId<.5&&dist<7.){
    vec2 way=vec2(dot(V,Tb),dot(V,Bb))/max(dot(V,g),.35)*fondo*per*(1.-smoothstep(4.5,7.,dist))*(1.-ramo);
    float h0=texture(barkN,vec3(wood,layer)).a,h1=texture(barkN,vec3(wood+way*(h0-.5),layer)).a;
    wood+=way*(.5*(h0+h1)-.5);
  }
#endif
  vec4 tex=texture(barkC,vec3(wood,layer)),nm=texture(barkN,vec3(wood,layer));
  vec3 tn=nm.xyz*2.-1.;
  float rilievo=(sp>.5&&sp<1.5?.45:sp>3.5&&sp<5.5?.6:sp>7.5?.9:1.2)*(1.-.5*ramo);
  n=normalize((Tb*tn.x+Bb*tn.y)*rilievo+g*max(.2,tn.z));
#ifdef LEGGERO
  vec4 slow=textureLod(fields,vec2(P.x+P.z,P.y)*.23,1.),mid=slow.gbar,fine=vec4(.5);
#else
  vec4 slow=velo(P,g,.23,dist),mid=velo(P,g,1.17,dist),fine=dist<30.?velo(P,g,4.1,dist):vec4(.5);
#endif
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
    vec3 skin=betulla?mix(vec3(.56,.54,.525),vec3(.7,.675,.655),slow.g):mix(vec3(.345,.335,.25),vec3(.465,.45,.355),slow.g);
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
    c=mix(c,vec3(.075,.066,.057)*(.5+.7*Lb/.1),.9*dark);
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
  // Healed branch scars: a lip round a dark eye, now and then. (On the birches
  // the chevrons do it.)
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
  // no bole is one colour from top to bottom
  c*=.8+.42*slow.r;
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
  if(ramo>.5)c=conif?vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.04,1.,.93)*.8:c*.85;
  // the foot stands in splashed soil and in its own shade
  float contatto=ramo>.5?1.:mix(.42,1.,smoothstep(-.03,.24,su+.06*(mid.r-.5)));
  c*=mix(vec3(.72,.66,.6),vec3(1.),smoothstep(.0,.45,su+.35*(slow.g-.5)+ramo));
  float luce=(.42+.5*tex.a)*ao*contatto;
  // Rain runs wet over the whole weather side; elsewhere it comes down in streaks
  // out of the forks, and between them bark stays dry for hours.
  float soak=damp*mix(.7*step(.5,terrainLightRect.w),1.,rainCloud)*(1.-snowCover),wet=0.;
  if(soak>.01){
    float run=textureLod(fields,vec2(metri.x*1.25+.13*sin(metri.y*1.3+pick*30.),metri.y*.055+pick*5.),max(0.,log2(dist*.12))).g;
    wet=soak*smoothstep(.2,.62,.44+.4*dot(g.xz,vec2(-.887,-.462))+2.*(run-.5)+.35*(1.-smoothstep(.1,1.6,su))+.5*ramo);
    c*=1.-(.5+.2*(1.-tex.a))*wet*(sp>3.5&&sp<5.5?.45:1.);
    c=mix(c,c*c*7.+c*.2,.25*wet*(1.-moss)); // wet wood is deeper in colour, too
  }
  shadeLite=dist>14.; // soft shadow edges on bark within 14 m only
  float sh=surfaceLight(P,n)*vis;
  // Warm light bounced up from the sunlit litter keeps shaded and backlit
  // trunks from going black; the sunlit side reads warm.
  vec3 lift=bounce*(.16+.14*sat(.5-n.y))*vec3(1.1,.94,.76)*(1.-.5*snowCover)+bounce*.12*snowCover;
  vec3 col=c*luce*(ambientLight(n,P)+lift+keyLight*vec3(1.06,1.,.9)*(sat(dot(n,sun))+.094)*sh);
  if(wet>.01){
    float fr=pow(1.-sat(dot(n,V)),4.);
    // (the sky that reaches this trunk: with the open one every wet stem in a closed wood had a rim of frost)
    col+=(ambientLight(n,P)*(.03+.3*fr)*luce+keyLight*.12*pow(sat(dot(n,normalize(sun+V))),34.)*sh)*wet;
  }
  if(snowCover>.01){
    // Snow lies in a crisp ridge along the top of every limb and root (geometric
    // normal, so it follows the wood, not the furrows). On the trunk the wind has
    // plastered it into the bark of one side, in patches, more near the ground.
    // (a root has broad shoulders: lower down only its crown carries it)
    float low=1.-smoothstep(.35,.9,su),rag=.22*(tex.a-.5)+.3*(mid.r-.5)+.18*(slow.g-.5),ridge=smoothstep(mix(.2,.58,low),mix(.36,.8,low),g.y+rag)*smoothstep(.05,.4,ao);
    float wind=dot(g.xz,vec2(-.887,-.462)),steep=1.-smoothstep(.3,.6,abs(g.y));
    float pl=smoothstep(.34,.66,.72*wind+.75*(slow.g-.5)+.5*(mid.r-.5)-.45*(nm.a-.5)-.2*low)*steep;
    // the drift against its foot, a hand high, highest in the lee and on the storm side
    pl=max(pl,smoothstep(.1,-.02,su-.05-.09*abs(wind)-.16*(mid.r-.5)-.1*(slow.b-.5))*smoothstep(-.1,.3,g.y+.25+.4*abs(wind)));
    float lodge=max(ridge,pl*.85)*(1.-.4*ramo*(1.-ridge));
    vec3 g2=normalize(mix(n,g,.7));
    vec3 snowC=NEVE(.9,.93,.98)*(ambientLight(g2,P)*1.25+keyLight*(sat(dot(g2,sun))+.18)*sh)*mix(.75,1.,ao);
    col=mix(col,snowC,lodge*snowCover*.93);
  }
  return col;
}
vec3 corteccia(vec3 P,vec3 N,vec2 metri,float sp,float pick,float su,float ao,float vis){return scorza(P,N,metri,sp,pick,su,ao,vis,0.);}
`

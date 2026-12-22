// The signs of the real roads (sign-ny.js): sheeting that is lit by the place
// it stands in and throws the head lamps straight back, bare aluminium behind
// it, U-channel posts of galvanised steel with a hole every inch, brown timber.
// paint: metres on the plate (or on the post, down from its top) and a code:
//   0..0.42 the printed face (the number tells one plate from the next), 1 the
//   cut edge, 2 bolts and bars, 3 the back, 7 the channel, 8 timber.
export const foilFrag=/*glsl*/`
uniform sampler2D signs;
uniform float lampsOn,damp;
void main(){
  vec3 n=safeNorm(N),eye=cameraPosition-P;
  float far=length(eye);
  vec3 view=eye/far;
  float k=paint.z,nl=sat(dot(n,sun)),px=far*.0009;
  bool plate=k<.5||abs(k-3.)<.5;
  float span=212.*shadePixel*sqrt(1.-nl*nl);
  float bias=plate?clamp(span-.036-.034*nl,0.,.126):0.;
  float sh=surfaceLight(P+n*bias,n);
  if(plate)sh*=smoothstep(0.,.14,nl);
  vec3 amb=ambientLight(n,P),light=amb+keyLight*(.05+nl)*sh,c;
  float seed=k<.5?k*2.38:fract(sin(floor(P.x*.7)*12.9+floor(P.z*.7)*78.2)*4375.);
  vec3 half_=safeNorm(sun+view);
  float fres=pow(1.-sat(dot(n,view)),5.);
  if(k<.5){
    vec3 base=texture2D(signs,coord).rgb*.86;
    vec2 q=paint.xy;
    // No two plates have aged alike: bleached by the sun, a film of road dust
    // from below, algae on the shaded edge, runs of dirt under the rain.
    vec3 a=texture2D(fields,q*.71+vec2(seed*7.3,seed*3.1)).rgb,b=texture2D(fields,q*vec2(5.3,1.1)+seed*5.7).rgb;
    float old=.25+.75*seed,film=smoothstep(.42,.78,a.r+.22*old-q.y*.24)*(.35+.65*b.g);
    base=mix(base,mix(vec3(dot(base,vec3(.3,.59,.11))),base,.62)+.035,.32*old*a.g);
    base*=mix(vec3(1.),vec3(.74,.70,.61),film*(.5+.35*old));
    base*=1.-.16*old*smoothstep(.56,.74,b.b)*smoothstep(-.7,.3,.4-abs(q.y));
    base=mix(base,base*.7+vec3(.022,.028,.012),.5*old*smoothstep(.66,.86,a.b+.12*a.r-q.y*.2));
    c=base*(light+amb*.16);
    // the clear top film: a trace of the sky, a dull mirror of the sun
    c+=amb*(.018+.3*fres)*(1.-.6*film);
    c+=keyLight*sh*(.02+.05*damp)*pow(sat(dot(half_,n)),60.);
    // Head lamps come back the way they went (beamLight is the player's beam).
    vec3 to=P-playerPos;
    float along=dot(to,playerDir),across=length(to-playerDir*along);
    float beam=lampsOn*smoothstep(1.,9.,along)*(1.-smoothstep(70.,190.,along))*(1.-smoothstep(.12,.42,across/max(1.,along)));
    float back=pow(sat(dot(n,-normalize(to))),1.5);
    // ... and only there: who stands far from the car sees a plain plate.
    float torna=beam*back*smoothstep(.78,.95,dot(view,-normalize(to)))*lampGlow*2.6,chiaro=dot(amb,vec3(.3,.5,.2));
    // (held against the light around it: at dusk a plate that burns out cannot be read)
    c+=base*vec3(1.,.97,.9)*torna/(1.+torna/(.05+5.*chiaro+14.*chiaro*chiaro));
  }else if(k<7.5){
    // zinc and bare aluminium: grey, spangled, a soft reflection of what is behind the viewer
    vec2 q=k>6.5?paint.xy:paint.xy+seed;
    vec3 a=texture2D(fields,q*vec2(6.,k>6.5?1.3:4.)+seed*3.).rgb,b=texture2D(fields,q*vec2(1.7,.9)+seed*9.).rgb;
    vec3 zinc=k>6.5?vec3(.30,.315,.32):k>2.5?vec3(.215,.222,.23):k>1.5?vec3(.34,.35,.36):vec3(.46,.47,.48);
    zinc*=.8+.3*a.r;zinc=mix(zinc,zinc*vec3(.66,.6,.5),.55*smoothstep(.5,.8,b.r));
    if(k>6.5){
      zinc=mix(zinc,vec3(.17,.09,.045),.5*smoothstep(.66,.9,b.g+.3*a.b)*seed);
      float r=length(vec2(paint.x,mod(paint.y,.0254)-.0127)),w=max(.0011,px*.9);
      float hole=(1.-smoothstep(.0052-w,.0052+w,r))*(1.-smoothstep(.0035,.009,px));
      zinc=mix(zinc*mix(1.,.88,smoothstep(.0035,.009,px)*step(abs(paint.x),.017)),vec3(.012),hole);
    }
    else if(k>2.5){
      // The bare back: weathered sheet, dull from every side but the sun's own; coord says how far
      // from the middle the posts and bars lie, dirt and shade gather beside them.
      float palo=abs(abs(paint.x)-coord.x)-.04,sbarra=abs(abs(paint.y)-coord.y)-.02;
      zinc*=(1.-.5*exp(-max(palo,0.)*34.))*(1.-.42*exp(-max(sbarra,0.)*44.));
      zinc*=1.-.3*smoothstep(.45,.75,texture2D(fields,vec2(paint.x*7.+seed*5.,paint.y*.4+seed)).r);
      // the label that says when the plate was put up
      vec2 s=(paint.xy-vec2(.068,-.07))/vec2(.026,.019);
      float on=step(max(abs(s.x),abs(s.y)),1.),lontano=smoothstep(.0015,.005,px),rigo=floor(s.y*2.5+.5);
      float scritta=step(.42,fract(s.y*2.5+.5))*step(abs(s.x+.1),.42+.36*fract(rigo*.37+.2));
      zinc=mix(zinc,mix(vec3(.58,.58,.53),vec3(.05,.06,.09),mix(scritta*.8,.28,lontano)),on*.92);
    }
    c=zinc*light+keyLight*sh*.22*pow(sat(dot(half_,n)),24.)+amb*(.05+.3*fres)*(1.-a.g*.5);
  }else{
    vec3 a=texture2D(fields,vec2(paint.x*9.,paint.y*.6)+seed*4.).rgb;
    c=vec3(.082,.043,.022)*(.55+.9*a.r)*light;
  }
  if(snowCover>.01){
    // Snow lies along the top edges of plates and on the post caps; on faces
    // turned to the storm the wind has plastered it, thickest at the top.
    float cap=snowCover*smoothstep(.55,.85,n.y);
    if(terrainLightRect.w>.5){
      vec2 q=k<.5?paint.xy+seed:vec2(P.x+P.z,P.y);
      float drive=smoothstep(.1,.8,dot(n.xz,vec2(-.887,-.462)));
      float crust=texture2D(fields,q*vec2(.9,1.1)+.17).g*.7+texture2D(fields,q*4.3).r*.3+(k<.5?.2*smoothstep(0.,.6,paint.y):0.);
      cap=max(cap,snowCover*smoothstep(.56,.64,crust+.26*drive-.17));
    }
    c=mix(c,vec3(.86,.88,.92)*(amb+keyLight*(.12+nl)*sh),cap);
  }
  gl_FragColor=vec4(aerial(c,P),1.);
}`

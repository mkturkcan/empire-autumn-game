// Fronda ricca • the colour of leaves, needles and bark in the light game on a strong Mac (`rich`, leggero.js). The short program of fronda.js reads one
// picture for a leaf; every leaf of a bough had the same light, and a crown looked cut out of paper. Here each leaf has again what makes it a leaf: its own
// slope to sun and eye, its place in the spray (what lies deeper is darker), the shade of the leaves before it, and a veil of sky on its wax; a card has the
// painted leaf masses of its crown; bark is the bark of the full game (corteccia.js). Where a leaf is, the depth pass says (frondaFondo): nothing is cut here.
import {parita,aghiPari,head,close,scambio} from './fronda.js'
import {aghiGLSL} from './aghi.js'
import {cortecciaGLSL} from './corteccia.js'

// Colour factors of middle crowns and cards: those of the full game, because the light is that of the full game. The cover stays that of the depth pass.
const tavole=(()=>{
  const [a,b]=parita.replace(/^#ifdef LEGGERO\n/,'').split('#else'),righe=t=>[...t.match(/PARI\[12\]=vec4\[12\]\(([\s\S]*?)\);/)[1].matchAll(/vec4\(([^)]*)\)/g)].map(m=>m[1].split(','))
  try{const A=righe(a),B=righe(b);return b.replace(/#endif[\s\S]*$/,'').replace(/(PARI\[12\]=vec4\[12\]\()[\s\S]*?\);/,(_,h)=>h+'\n'+B.map((v,i)=>`vec4(${v[0]},${v[1]},${v[2]},${A[i][3]})`).join(',')+');')}catch{return parita}
})()
// (needles: tables and light of aghi.js as they are; the cover of the light game's depth pass under a name of its own)
const coperta=aghiPari.replace(/const vec4 LONTANO[^;]*;/,'').replace(/FOLTO/g,'COPREF').replace(/CARTA/g,'COPREC')
const testa=head.replace(parita,()=>tavole).replace(aghiPari,()=>coperta),aghi=aghiGLSL.slice(aghiGLSL.indexOf('const vec4 FOLTO[5]'))

const luceRicca=/*glsl*/`
const vec3 LUMA=vec3(.2126,.7152,.0722);
// The share of the sun as sunTag() (light.js) will read it. (Never all of it: a leaf in the shade of another still glows with what comes through that one.)
void soleQui(float q){q=clamp(1.-pow(max(1e-3,1.-q),QUOTA),0.,.8);skyHere=1.;sunHere=q/((1.-q)*max(1e-4,dot(keyLight,LUMA)));}
// Leaf on leaf (raggio, fogliame.js). The sun comes through a crown in flecks with the edges of leaves, not as a grey mean: a pattern of leaves thrown on each
// other lies across the rays, and a point is lit where its number is below the share of sun that gets there. The same light in all, but sharp.
float raggio(float sv,float fade,float px){
  vec3 r=normalize(vec3(-sun.z,0.,sun.x)),u=cross(r,sun);
  float s=dot(P,sun)*.9,lod=clamp(log2(max(px,1.))-RADO,0.,5.);vec2 q=vec2(dot(P,r),dot(P,u))*.72+floor(s)*vec2(.37,.61);
  vec3 f=textureLod(foglie,(vec2(5.,0.)+(32.+448.*fract(q))/512.)*vec2(.125,.2),lod).rgb;
  float t=.62*f.r+.38*f.g,w=.06+.1*lod;t=mix(t,smoothstep(.08,.92,t),.8);
  return mix(mix(sv,smoothstep(t-w,t+w,sv),.9),sv,max(fade,smoothstep(2.6,4.4,lod)));
}
// Light on leaves (leafLight, fogliame.js). f: what the crown before the leaf lets through (nelFolto, light.js), px: texels of the leaf pattern on a point.
vec3 luceRicca(vec3 rho,float a,vec3 nb,vec3 n,float inner,float tissue,float sh,vec3 V,float crisp,vec2 f,float px){
  float sv=sat(a+3.*a*(1.-a)*dot(nb,sun));sv=mix(sv,sv*sv*(3.-2.*sv),.7);
  float mean=sv,sky=sat(a+3.*a*(1.-a)*(.62*nb.y+.1));
  if(crisp>.004)sv=raggio(sv,1.-crisp,px);
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*(.9*tissue);
  float ns=dot(n,sun),face=mix(.5+.5*dot(V,sun),smoothstep(-.12,.12,ns*dot(n,V)),crisp),cosi=mix(mix(.5,abs(dot(nb,sun)),.35),abs(ns),crisp*.9);
  // deeper leaves of the spray stand in the shade of the outer ones
  float lit=sv*sh*mix(.12,1.,smoothstep(.1,.72,inner))*f.x,verso=sat(dot(-V,sun));
  vec3 key=keyLight*lit*cosi*mix(tau*(1.2+.7*sunShaft(-V)),rho,face);
  vec3 w=min(rho+tau,vec3(.96)),many=.55*w/(1.-.55*w);
  vec3 inside=keyLight*sh*(.5*mean+.2*a)*(.4+.6*inner)*.5*(1.+1.1*verso*verso)*(rho+tau)*(many+.1)*f.y;
  vec3 amb=(bounce*1.6*(rho*(.3+.85*sky)*(.85+.15*n.y)+tau*.35*sky)+keyLight*.09*(rho+.6*tau)*(.5+.5*sky))*(.25+.75*inner)*f.y;
  // the skin of a leaf is wax: a thin white veil of sky and sun, more at a glancing angle
  vec3 nf=dot(n,V)<0.?-n:n,h2=safeNorm(sun+V);float nv=max(.05,dot(nf,V)),nh=sat(dot(nf,h2)),wet=damp*rainCloud*(1.-snowCover);
  float fr=.035+.5*pow(max(0.,1.-nv),5.),k=mix(22.,60.,wet),shine=(k+8.)/25.*pow(max(nh,1e-3),k)*(.075+.9*pow(max(0.,1.-dot(V,h2)),5.));
  vec3 gloss=mix(bounce,mist,.4)*fr*(.35+.9*sat(.5+.5*nf.y))*sky*(.3+.7*inner)*(1.+1.6*wet)+keyLight*(shine*lit*sat(dot(nf,sun))*(1.+1.5*wet));
  vec3 cielo=amb*(1.+.75*many)+inside+gloss*tissue*(.35+.65*crisp);
  // (what of it is sun, the light among the leaves too: that much the fine contact shadows may take, graffio.js. A leaf that others shade already has
  // little to lose)
  soleQui(dot(key+.8*inside,LUMA)/max(1e-5,dot(key+cielo,LUMA)));
  return cielo+key;
}
`+aghi
// The crown (corona, fronda.js; the light of the full game). Leaves col.
const chioma=/*glsl*/`{
    bool far=TIPO>4.5,bare=!far&&TIPO>2.1,middle=!far&&TIPO<1.95,ago=vTree.x>5.5;
    float sp=vTree.x,reach=length(cameraPosition-P);
#ifdef FARWOOD
    float away=smoothstep(60.,330.,reach);
#else
    float away=smoothstep(130.,480.,reach);
#endif
    float kind=sp<6.5?0.:sp>7.5?1.:vTree.w<.50013?2.:3.;
    int specie=int(min(5.,sp)+.5),piano=far?2:middle?1:0;
    vec4 fa=far?texture2D(treeline,coord,-.5):texture2D(foglie,coord,-.5);
    // slope of the leaf, how open it lies in its spray; of a card: which way its leaf masses look, how open they are
    vec4 fb=far?texture2D(impostorN,coord,-.5):texture2D(foglieN,coord,-.5);
    if(fb.b+fb.a<.01)fb=vec4(.5,.5,.72,.5); // (not here yet)
    float lod=texelLod(coord*(far?vec2(2048.,ago?4096.:2560.):vec2(4096.,2560.))),grow=exp2(clamp(lod-1.7,0.,3.));
    if(bare&&!ago&&grow>1.){fa=ramo(coord,lod,grow);fa.a-=smoothstep(.8,1.2,fract(vMode.z*123.6)*grow);}
    vec2 du=dFdx(coord),dv=dFdy(coord);
    vec3 dP=dFdx(P),eP=dFdy(P),V=(cameraPosition-P)/max(reach,1e-3),F=cross(dP,eP);float wide=dot(F,F);F=wide>1e-24?F*inversesqrt(wide):V;F*=dot(F,V)<0.?-1.:1.;
    int riga=int(kind);vec4 pari=far?CARTA[riga]:middle?FOLTO[riga]:vec4(1.-.2*smoothstep(2.3,5.,lod),0.,1.,1.);
    float pad=0.,seed=fa.r;
    if(ago){
      if(middle)pari.x*=1.-LONTANO[riga]*smoothstep(2.2,4.1,lod);
      if(far)fa.a*=COPREC[riga].w;
      if(snowCover>.01&&!far){
        float u=textureLod(fields,P.xz*1.1+P.y*vec2(.6,.8),1.).g-.5,su=smoothstep(.05,.45,F.y+.75*u);
        // (torn by a finer grain: a flat spray that is white from rim to rim is a shard)
        float fine=textureLod(fields,P.xz*2.9+P.y*vec2(1.9,2.3),max(0.,lod-1.)).b-.5,body=textureLod(foglie,coord,max(2.6,lod+1.2)).a;
        pad=snowCover*max(smoothstep(-.12,.16,.8*body-.62+1.3*u+1.5*fine+.7*(fa.g-.5)+.3*(fa.a-.6)-.35*(1.-smoothstep(.25,.8,F.y)))*smoothstep(.04,.3,F.y+.4*u),.8*smoothstep(.72,.95,fa.r+.7*u+.9*fine+.25*F.y));
        fa.a=max(fa.a,snowCover*su*smoothstep(.3,.6,textureLod(foglie,coord,max(1.6,lod+.8)).a+.6*u));
      }
    }
    bool same=piano>0&&!ago&&snowCover<.5,fines=!ago&&(bare||far&&coord.y<.375);
    float wood=fines?1.:smoothstep(.5,.62,fa.b),near=far?0.:1.-smoothstep(2.2+RADO,4.+RADO,lod);
#ifndef EQUAL
    // (cards that lay their depth themselves; the lines of corona)
    float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5,slope=max(fwidth(fa.a),1e-4),edge=leafCut(fa.a,lod,aHash,ago?1.:0.),loss=ago?0.:max(.36*snowCover,.42*smoothstep(.3,1.,fract(vTree.w*9.17))*(.45+.55*vTree.z));
    if(same)edge+=(PARI[specie*2+piano-1].w-1.)/slope;
    if(fines){
      float k=clamp(lod-.5,0.,3.),g0=.3-.014*k-.03*snowCover,cov=smoothstep(g0,g0+.08-.007*k,fa.g)*smoothstep(.45-.017*k-.1*snowCover,.75-.033*k-.12*snowCover,fa.a);
      edge=(cov-.5)/max(fwidth(cov),.02)+aHash*.8;
    }
#ifdef FARWOOD
    if(!ago&&coord.y>.375){
      vec2 c=vec2(fract(coord.x*4.)-.5,fract(coord.y*8.));
      edge-=.8*smoothstep(.42,1.,length((c-vec2(0.,.62))*vec2(2.5,2.8)))*smoothstep(.6,.34,grumo(c*vec2(5.5,6.5)+vTree.w*vec2(71.,37.)))/slope;
    }
#endif
    edge-=loss*(far?.2:.32)/slope;
    if(edge<0.)discard;
    if(ago&&fallCode*17.7778>=7.&&wood<.5)discard;
#endif
    // --- which way the leaf looks ---
    float a=vMode.y,inner;vec3 nb=normalize(N),nl,tondo=F;
    if(far){
      vec3 tn=fb.xyz*2.-1.;vec2 fw=N.xz*inversesqrt(max(1e-8,dot(N.xz,N.xz)));
#ifdef FARWOOD
      tn.x*=vMode.z; // mirrored crowns (lontano.js)
#endif
      nb=safeNorm(vec3(fw.y*tn.x+fw.x*tn.z,tn.y,-fw.x*tn.x+fw.y*tn.z));
      // (the lower half of a crown stands in its neighbours' shade)
      a=min(1.,fb.a*1.18)*mix(1.,mix(.05,1.,smoothstep(.3,.9,vMode.y)),away);inner=.46*mix(1.,mix(.25,1.,smoothstep(.25,.85,vMode.y)),away);
      if(!ago&&sp<3.5)nb=safeNorm(nb-V*(dot(nb,V)*(sp>1.5?.95:.6)*smoothstep(-.1,.6,-dot(V,sun)))); // (against the light one sees the sunlit leaves of the other side as well)
      nl=nb;
    }else{
      // the picture's own axes on the card
      vec3 nk=ago?F:nb,r1=cross(eP,nk),r2=cross(nk,dP);
      vec3 Tg=r1*du.x+r2*dv.x,Bg=r1*du.y+r2*dv.y;float sc=inversesqrt(max(1e-24,max(dot(Tg,Tg),dot(Bg,Bg))));
      vec2 t2=(fb.rg-.5)*2.;
      if(ago){
        // (a bough has its light on its axis, but what one sees of it are the shoots on this side, which open more to the eye)
        if(middle)nb=normalize(nb+V*pari.y);
        inner=min(1.,fb.b*pari.x);
#ifndef FARWOOD
        // across the spray, -1 to 1, and its round body: which way the needles there look
        float ax=vFusto.y,g1=dFdx(vFusto.y),g2=dFdy(vFusto.y);vec3 across=safeNorm(r1*g1+r2*g2);across*=dot(dP*g1+eP*g2,across)<0.?-1.:1.;
        tondo=safeNorm(F*sqrt(max(.05,1.-ax*ax*.9))+across*ax*.95);
        inner*=mix(.5,1.,smoothstep(-.75,.35,vFusto.x)); // a bough seen from below shows its shaded side
#endif
        nl=safeNorm(tondo*.62+nb*.5+(Tg*t2.x+Bg*t2.y)*sc*.75);
      }else{
        // a blade has its own angle: the card's plane and the tilt drawn on it
        nl=safeNorm((Tg*t2.x+Bg*t2.y)*sc*1.25+mix(F*(dot(F,nb)<0.?-1.:1.),nb,.3)*sqrt(max(.06,1.-dot(t2,t2))));
        inner=middle?min(1.,fb.b*(sp<1.5?1.28:sp<2.5?1.6:sp<3.5?1.4:1.12)):fb.b;
      }
    }
    shadeLite=true;
    float sh=surfaceLight(P+sun*vTree.y,vec3(0.,.6,0.)),soak=damp*rainCloud*(1.-snowCover);
    float fuori=smoothstep(26.,44.,reach); // (nearer by the leaves shade each other in the picture itself, graffio.js)
    vec2 folto=mix(vec2(1.),nelFolto(P,vTree.y,FITTO),(far?.5:1.)*FOLTEZZA*mix(.4,1.,fuori))*COMPENSO;
    vec3 c;
    if(ago){
      if(far){inner*=pari.x/.46;nl=safeNorm(nb+V*pari.y);}
      float cell=hash21(floor(P.xz*4.3)+floor(P.y*5.1)),secco=.85*(1.-smoothstep(.04,.27,a))*smoothstep(.2,.6,cell)+.07*fract(seed*17.3),al=2.*fa.g;
      c=aghiTinta(kind,seed,smoothstep(0.,.7,a),secco,vTree.w);
      if(far)c*=mix(vec3(1.),vec3(.95,.93,.8),away);
      c*=mix(al*.55,al*1.08,sat(al));
      c=mix(c,mix(vec3(.09,.08,.068)*(.5+fa.g*1.3)*(far?mix(.42,.95,smoothstep(.3,.7,a)):1.),vec3(.2,.225,.175)*(.35+fa.g*.9),smoothstep(.56,.72,fa.g)),wood);
      if(snowCover>.01){
        if(far)pad=snowCover*neveRami(coord,sp>6.5&&sp<7.5,vTree.w,lod,seed)*mix(.6,1.,sat(a+3.*a*(1.-a)*nb.y));
        c=mix(c,vec3(.755,.857,1.)*mix(vec3(.7,.76,.86),vec3(1.),smoothstep(.1,.7,inner+.2))*neveTinta(.5),pad*.93);inner=mix(inner,.55+.45*inner,pad);if(!far)nl=safeNorm(mix(nl,safeNorm(tondo+vec3(0.,.5,0.)),pad));
      }
      vec3 sole=far?SOLEC[riga]:middle?SOLEF[riga]:vec3(1.,0.,0.);float verso=dot(V,sun);
      vec2 fitto=mix(vec2(1.),nelFolto(P,vTree.y,.3),mix(.12,.45,fuori));
      col=aghiLuce(c,a,nb,nl,inner*fitto.y,sh*fitto.x,V,1.-near,pari.z*fitto.y,sole.x+verso*(sole.y+verso*sole.z))*(1.-.2*soak*(1.-pad));
      sunHere*=.42*smoothstep(.05,.6,inner);
      if(snowCover>.01){
        // Snow on the ground sends the light up again: the shaded side of a bough is a cold grey green then, not black.
        col+=c*(1.-pad)*snowCover*(bounce*vec3(.84,1.,1.2)*(.8-.25*nl.y)+keyLight*.02)*(.25+.75*inner)*(.4+.6*a);
        col=mix(col,dot(col,vec3(.3,.59,.11))*vec3(.92,.98,1.08),.6*min(1.,pad)*(1.-.75*sh*(1.-rainCloud)));
      }
    }else{
      bool naked=fines;float shut=a,turned=0.;
      if(naked){a=mix(a,1.,far?mix(.72,.1,snowCover):mix(.5,.14,snowCover));inner=mix(inner,1.,far?mix(.6,.08,snowCover):mix(.4,.12,snowCover));folto=mix(folto,vec2(1.),.7);}
      if(!far)ramoTinta=fract(vMode.z*123.6);
      float zone=.5+.22*sin(P.x*.31+vTree.w*40.)*sin(P.z*.27+P.y*.4),expo=smoothstep(0.,.72,a);
      c=leafPigment(sp,fallCode,seed,min(1.,fa.b*2.5),expo,vTree.z,zone,vTree.w,near,turned);
      c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.2,1.04,.74),.26*mix(.5,step(dot(nl,V),0.),near)); // the back of a leaf is dull and paler
      if(far)c=mix(c,mix(dot(c,vec3(.3,.59,.11))*vec3(1.16,.98,.58),c,.72)*.9,away);
      if(snowCover>.01)c=mix(c,mix(vec3(.17,.08,.035),vec3(.28,.155,.075),fract(seed*29.3))*(.75+.5*seed),(sp<1.5?.85:far?.3:.2)*snowCover);
      if(snowCover>.01&&far)c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.14,1.,.88),.25*snowCover);
      // the outer, sunlit leaves are paler and yellower, those inside darker and purer in colour
      if(!naked)c*=mix(vec3(1.),mix(vec3(.86,.74,.6),vec3(1.05,1.14,1.1),(far?smoothstep(.12,.7,fb.a):smoothstep(.15,.8,fb.b))*mix(.6,1.,smoothstep(-.4,.6,dot(nb,sun)))),.6);
      c=min(c*(2.*fa.g)*(.9+.2*abs(vMode.z)*(far?1.:.5)),vec3(.55));
      c=mix(c,(naked?far?mix(vec3(.148,.126,.108),vec3(.088,.074,.066),snowCover):mix(vec3(.27,.228,.195),vec3(.092,.074,.062),snowCover):far?FUSTO[specie]:sp>3.5?vec3(.21,.17,.15):vec3(.17,.145,.125))*(.5+fa.g),wood);
      float tissue=1.-wood;
      if(snowCover>.01){
        float lies=naked?mix(shut,1.,far?.2:.6):a,clot=textureLod(fields,P.xz*.93+P.y*vec2(.61,.47),1.).g;
        float load=snowCover*(far?neveCiuffi(coord,naked,vTree.w,lod,seed)*mix(.4,1.,sat(lies+3.*lies*(1.-lies)*nb.y)):naked?smoothstep(.34,.62,(.35+.65*max(nl.y,F.y))*sat(lies+3.*lies*(1.-lies)*nb.y)*1.15+.7*(clot-.5)+.05):
          neveFoglie(coord,du,dv,dP,eP,F,nb,a,lod,fract(seed*13.7+vMode.z*61.)));
        c=mix(c,mix(vec3(.755,.857,1.),vec3(.72,.755,.79),rainCloud)*neveTinta(far&&!naked?fa.g:.5),load*(far?.78:.88));tissue*=1.-load;
      }
      float front=naked?0.:smoothstep(130.,420.,reach)*(1.-smoothstep(500.,1100.,reach))*smoothstep(-.34,-.12,dot(V,sun))*(1.-snowCover)*smoothstep(.4,1.3,dot(keyLight,vec3(.3,.59,.11)))*(1.-.45*smoothstep(250.,480.,reach));
      col=luceRicca(c,a,nb,nl,inner,tissue,sh,V,near,folto,max(length(dP),length(eP))*322.);
      if(same)col*=mix(PARI[specie*2+piano-1].rgb,vec3(1.),wood);
      if(front>0.){
        float open=(far?smoothstep(.12,.55,fb.a):smoothstep(.08,.55,fb.b))*mix(.7,1.,smoothstep(-.7,.3,nb.y)),lit=sh*smoothstep(0.,.5,a+3.*a*(1.-a)*dot(nb,sun)),deep=mix(.35,1.,smoothstep(.04,.2,dot(c,vec3(.3,.59,.11))));
        col*=mix(1.,mix(1.,mix(1.,mix(far?.3:.4,1.,open),deep),lit)/(1.+6.*dot(col,vec3(.3,.59,.11))/max(1e-3,dot(keyLight,vec3(.3,.59,.11)))),front);
      }
      float Lc=dot(col,vec3(.3,.59,.11));
      col=max(vec3(0.),mix(vec3(Lc),col,TINTA+.25*soak))*(1.-.12*soak);
    }
    col+=c*airToward*(.45*dusk*dusk*smoothstep(.2,.95,vTree.z)*(.4+.6*sat(.5+.5*dot(nb,normalize(vec3(sun.x,.3,sun.z)))))*(.35+.65*inner));
    if(far){col=mix(col,bounce*.5,.15*smoothstep(350.,1900.,reach));col*=1.-.26*smoothstep(2600.,4200.,reach);}
#ifndef FARWOOD
    if(snowCover>.01)col*=mix(vec3(1.),dot(Vcolor,vec3(.3,.59,.11))/max(Vcolor,vec3(1e-3)),snowCover);
#endif
  }`
// (FITTO: what a metre of leaves takes from the sun. FOLTEZZA: how much of that is asked on top of the openness that a corner brings. COMPENSO: the mean stays)
// RADO: the picture is put together from smaller ones with fewer points, 2.2 each way; what shows in the big one is one step finer than those say.
// QUOTA: how readily a leaf loses its light to the one before it. TINTA: colour, against a leaf that hangs alone.
const misure='#define CONTATTO 1\n#define FITTO .2\n#define FOLTEZZA .35\n#define COMPENSO vec2(1.35,1.)\n#define RADO 1.1\n#define QUOTA 1.2\n#define TINTA .985\n'
// The bark as the full game has it: no part of it is short of its light game's cuts.
const corteccia='#undef LEGGERO\n'+cortecciaGLSL+'\n#define LEGGERO 1\n'
export const frondaRicca=misure+testa+luceRicca+`#ifndef CARTE\n${corteccia}#endif\n`+/*glsl*/`
void main(){
  vec3 col=vec3(0.);
#ifndef EQUAL
`+scambio+/*glsl*/`#endif
#if defined(CARTE)
  ${chioma}
#else
  if(vMode.x>4.5||vMode.x>1.5&&vMode.x<2.5)${chioma}
  else if(vMode.x>1.5){
    // ferns and grass of the old kind
    vec4 leaf=texture2D(botany,coord,-.4);
    vec3 n=normalize(N);col=leaf.rgb*(ambientLight(n,P)+keyLight*(.25+.5*sat(dot(n,sun)))*surfaceLight(P,n));
  }else{
    float code=vMode.x,s2=floor(code*10.+.01),a2=step(.3,fract(code*10.+.01)),sp=code>.5?code>1.02?5.:4.:s2<2.5?s2*2.+a2:s2<3.5?6.+a2:step(.5,vTree.w)+8.;
    bool dead=fallCode*17.7778>=(s2>2.5&&code<.5?7.:7.984);
    ramoFine=vMode.w;
    foltoQui=nelFolto(P,vTree.y,sp>5.5?.4:mix(.28,.1,snowCover));shadeAloft=sat((vFusto.z-1.5)*.286); // (its own leaves shade trunk and limbs, and so do the boughs of its neighbours)
    col=scorza(P,N,coord,sp,vTree.w,vFusto.z,vMode.y*vMode.z,sp>5.5&&!dead?fustoOmbra(sp,vMode.y,vTree.z):1.,step(.01,vMode.w));
    // (shaded wood lives on what the lit ground and leaves around it send back; beside the full game it was black)
    col*=1.+.9*(1.-sat(1.8*sunHere))*(1.-rainCloud);
    // a standing dead tree: weathered wood, ash grey or, longer dead, silver
    if(dead){float due=step(.62,fract(vTree.w*27.3));col=mix(dot(col,vec3(.3,.59,.11))*mix(vec3(1.04,1.,.93),vec3(.98,1.,1.03),due),col,.3)*mix(1.,1.45,due);}
  }
#endif
${close}`
// The crowns of the far slopes (lontano.js): cards alone.
export const frondaRiccaLontana=misure+testa+luceRicca+/*glsl*/`
void main(){
  vec3 col=vec3(0.);
  if(keep<.9999&&1.-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso)>=keep)discard;
  ${chioma}
${close}`

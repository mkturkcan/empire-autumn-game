// Stoffe • what the salotti (salotti.js) are made of, for the program of the trim (sellaio.js, interno): seams, wood with open pores, woven cloth, stone, hide with fine holes, a line of light, a sheet of
// black glass over the pictures; and where their panes really are, for the sun and for everything that mirrors the sky. Strings only, no program of its own.
// Table (stoffe[], the places of the materials 20 to 22 that nothing else reads; salotti.js, pianta): 40 [1, line of light y, z, half width inside] 41 [screen x, y, z, size] 42 [side pane x, foot, top, -]
// 43 [its front edge z at the foot, slope, rear edge z, roof y] 44 [pane in the roof z from, to, half width, how much comes through] 45 [rear window y from, to, half width, z]
export const vani=/*glsl*/`
  uniform vec4 lastra[2];
  // How much of the sky a mirror along r sees from p; s: how wide it looks.
  float vani(vec3 p,vec3 r,float s){
    vec4 d=stoffe[42],e=stoffe[43],h=stoffe[44],q=stoffe[45];p.x-=lastra[0].x;
    float open=0.,g=(lastra[1].y-lastra[0].z)/(lastra[1].x-lastra[0].y),k=r.z-g*r.y,t;vec2 f;
    if(k<-.001){
      t=(lastra[0].z-.62*lastra[1].w+g*(p.y-lastra[0].y)-p.z)/k;f=p.xy+r.xy*t;
      if(t>0.)open=smoothstep(-s,s,min(min(f.y-lastra[0].y,lastra[1].x-f.y),mix(lastra[0].w,lastra[1].z,sat((f.y-lastra[0].y)/(lastra[1].x-lastra[0].y)))-abs(f.x))/(t+.05));
    }
    if(abs(r.x)>.001){t=(d.x-p.x*sign(r.x))/abs(r.x);f=p.yz+r.yz*t;if(t>0.)open=max(open,.94*smoothstep(-s,s,min(min(f.x-d.y,d.z-f.x),min(f.y-e.x-e.y*(f.x-d.y),e.z-f.y))/(t+.05)));}
    if(r.y>.001&&h.w>0.){t=(e.w-p.y)/r.y;f=p.xz+r.xz*t;open=max(open,h.w*smoothstep(-s,s,min(min(f.y-h.x,h.y-f.y),h.z-abs(f.x))/(t+.05)));}
    if(r.z>.001){t=(q.w-p.z)/r.z;f=p.xy+r.xy*t;open=max(open,.45*smoothstep(-s,s,min(min(f.y-q.x,q.y-f.y),q.z-abs(f.x))/(t+.05)));}
    return open;
  }
  // The sun comes through every pane alike (posts and roof stand in its shadow map), only the roof is dark glass.
  float sole(vec3 p,vec3 S){
    vec4 h=stoffe[44];if(S.y<.02||h.w<=0.)return 1.;
    vec2 f=p.xz+S.xz*(stoffe[43].w-p.y)/S.y;return f.y>h.x&&f.y<h.y&&abs(f.x-lastra[0].x)<h.z?h.w:1.;
  }
`
// In the chain of the kinds. base, f0, rough, N, R and nv belong to interno.
export const trame=/*glsl*/`else if(kind==12){ // two hides drawn together (salotti.js, cucito): st across the seam and along it
      vec2 c=cucitura(st.x,st.y,punto,false);
      float fuori=abs(st.x)-.0046,passo=abs(fract(st.y/.0047)-.5)*2.,lontano=smoothstep(.0008,.0022,punto);
      c.y=(1.-smoothstep(-punto,punto,abs(fuori)-.00046))*mix(1.-smoothstep(.90-punto*190.,.96+punto*190.,passo),.88,lontano);
      // Beside the thread the hide lies in small folds: every stitch pulls at it, the farther from the seam the less.
      float q=st.y*285.,forte=.55+.9*texture2D(hideMap,vec2(st.y*3.1,.37),-.5).a,via=abs(st.x)-.0012,pieno=smoothstep(0.,.0011,via)*exp(-max(0.,via)/.0031)*forte*(1.-smoothstep(.0006,.0019,punto));
      vec3 lx=cross(dFdy(ray),N),ly=cross(N,dFdx(ray)),lungo=lx*dFdx(st.y)+ly*dFdy(st.y);lungo*=inversesqrt(max(1.e-19,dot(lungo,lungo)));
      float onda=q+1.9*(texture2D(hideMap,vec2(st.y*7.3,step(0.,st.x)*.31+.11),-.5).a-.5)*6.;
      N=safeNorm(N+lungo*.30*cos(onda)*pieno);R=reflect(-V,N);nv=sat(dot(V,N));base*=1.-.16*pieno*(.5+.5*sin(onda));
      base=mix(base*(1.-.72*c.x),stoffe[96].rgb*mix(1.12-.62*passo*passo*passo,.93,lontano),c.y);rough=mix(rough,.72,c.y);
    }else if(kind==13){
      // Sawn along the trunk: hard and soft years as lines that wander a little, fibres, and open pores, short dark strokes along the grain that swallow the light.
      vec2 figura=textureLod(fields,p*vec2(.83,1.31),3.6).rg-.5;float y=p.y+.011*figura.x+.006*figura.y;
      float anno=texture2D(fields,vec2(p.x*.23,y*17.)).b-.5,anni=texture2D(fields,vec2(p.x*.41+.3,y*47.)).a-.5,fibra=texture2D(hideMap,vec2(p.x*1.9,y*58.),-.3).a-.5,poro=smoothstep(.10,.34,texture2D(hideMap,vec2(p.x*4.7+.31,y*117.),-.5).a-.5);
      base*=clamp(1.+1.25*anno+.75*anni+.55*fibra+.5*figura.y,.35,1.8);base.gb*=1.+.12*figura.x-.10*anno;base*=1.-.62*poro;f0*=1.-.75*poro;rough=clamp(rough+.16*fibra+.22*poro-.10*anno,.06,1.);
    }else if(kind==14){
      // Threads over and under, each a little different from the next; from further away only their cloudy mean.
      vec2 w=st/(.00115*modo.w),c=floor(w),q=fract(w);float su=mod(c.x+c.y,2.),vis=1.-smoothstep(.30,.95,length(fwidth(w))*.7);
      vec2 id=su>.5?vec2(c.x,floor(c.y*.125)):vec2(floor(c.x*.125),c.y+57.);float filo=fract(sin(dot(mod(id,vec2(289.)),vec2(12.9898,78.233)))*43758.5453),t=su>.5?q.x:q.y;
      base*=1.+vis*(.62*(filo-.5)+1.05*(t*(1.-t)*4.-.667))+.22*(texture2D(hideMap,st*5.3).a-.5)+.14*(texture2D(hideMap,st*23.).a-.5);
    }else if(kind==15){
      // Stone, honed: a cloudy ground, grains of three sizes, here and there a pale thread.
      vec2 nube=texture2D(fields,p*2.3).rg-.5;float seme=texture2D(hideMap,p*9.1,-.4).a-.5,grano=texture2D(hideMap,p.yx*31.+.4,-.4).a-.5,vena=1.-smoothstep(.0,.035,abs(texture2D(fields,p*vec2(1.3,2.1)+.17).b-.5));
      base*=clamp(1.+.55*nube.x+.8*seme+.75*grano,.3,1.9);base+=.05*vena*smoothstep(.0,.3,nube.y);rough=clamp(rough-.25*seme,.06,1.);
    }else if(kind==16){
      vec2 g=st/.0042;g.x+=.5*mod(floor(g.y),2.);float a=length(fract(g)-.5)*.0042,px=max(punto,1.e-5),buco=mix(1.-smoothstep(-px,px,a-.0007),.087,smoothstep(.0007,.0017,punto));
      base*=1.-.93*buco;f0*=1.-buco;
    }else if(kind==18){
      // Paper with a few lines of print, no word of it to be read.
      vec2 g=vec2(st.x*340.,st.y*172.),c=floor(g),r=fract(g);float vis=1.-smoothstep(.3,.9,max(fwidth(g.x),fwidth(g.y))),blocco=step(abs(st.x),.024)*step(abs(st.y),.031)*step(.5,mod(c.y,4.));
      float w=step(.26,fract(sin(dot(mod(c,vec2(97.)),vec2(12.9898,78.233)))*43758.5453))*smoothstep(.18,.32,r.y)*(1.-smoothstep(.62,.76,r.y))*smoothstep(0.,.14,r.x)*(1.-smoothstep(.80,.94,r.x));
      base*=1.-.80*blocco*mix(.24,w,vis);base*=.94+.12*texture2D(hideMap,st*9.).a;
    }`
// What the lamps of the room send to the trim at night: the pictures of the screen, and the line under the board, on the dash and in both doors.
export const lampade=/*glsl*/`
      vec3 daSchermo=stoffe[41].xyz-trimPos;float lontano=dot(daSchermo,daSchermo);
      col+=vec3(.62,.72,.82)*night*.0062*(base+.03)*sat(.25+.75*dot(localN,daSchermo)*inversesqrt(lontano+1.e-4))/(lontano+.03);
      float bordo=smoothstep(.40,.74,abs(trimPos.x)),fuga=.075*bordo*sqrt(bordo);
      vec2 a=vec2(stoffe[40].y-trimPos.y,stoffe[40].z+fuga-trimPos.z),b=vec2(stoffe[40].y+.012-trimPos.y,stoffe[40].w-.004-abs(trimPos.x-lastra[0].x));
      float la=length(a)+.004,lb=length(b)+.004,na=.18+.82*sat((localN.y*a.x+localN.z*a.y)/la),nb=.18+.82*sat((localN.y*b.x+sign(trimPos.x)*localN.x*b.y)/lb);
      col+=stoffe[62].rgb*(base+.012)*night*.0042*(na/la*smoothstep(-.10,-.02,trimPos.z-stoffe[40].z)*exp(-la*5.)+nb/lb*smoothstep(-.03,.06,trimPos.z-stoffe[40].z)*exp(-lb*5.));`

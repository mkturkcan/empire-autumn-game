// Player-only detailing, in metres in the original wheel master. Use the
// modelled embossing, drill ports and hard edges as masks. All coordinates
// rotate with the unsprung assembly except the light and fixed liner.
export const machining=/*glsl*/`
#ifndef LITE
uniform vec4 wheelWell;

vec3 archLiner(vec3 c,vec3 ambient){
  float x=abs(vLocal.x);
  if(x<.468||vLocal.y<.122||vLocal.y>.766)return c;
  bool front=vLocal.z<0.;
  float radius=front?wheelWell.z:wheelFinish.y;
  float z=vLocal.z-(front?wheelWell.x:wheelWell.y);
  float gap=length(vec2(z,max(0.,vLocal.y-radius)))-radius;
  // Follow the folded arch return and felt wheelhouse in the sprung
  // shell. Darken the recessed wall where it meets the undertray.
  float liner=1.-smoothstep(.018,.035,abs(gap-.0235));
  float edge=smoothstep(-.166,.149,x-wheelWell.w);
  float rib=inkBand(x-wheelWell.w,.066,.007,.004);
  return mix(c,c*(.32+.41*edge)+ambient*(.009+.027*edge+.022*rib),liner);
}

#ifndef COACH_SKIN
// Local tangent distance to the nearest repeated feature. The phase
// matches the authored wheel, where the lathe starts at local -Z.
float pitchOffset(float count,float phase,float r){
  float z=abs(vLocal.z)<.000001?.000001:-vLocal.z;
  float turn=(atan(vLocal.y,z)-phase)*.159154943;
  return (fract(turn*count+.5)-.5)*(6.283185307*r/count);
}

vec3 brakeSteel(vec3 c,int m,vec3 light,vec3 reflection,float r,float aa,float detail){
  float R=wheelFinish.x*.782,u=r/R;
  // The wear face picks up a broad anisotropic reflection of the sky.
  // It depends on height above the spindle, independent of wheel spin.
  float axis=sat(abs(vWheel.y)/r);
  float streak=axis*axis;
  float lap=smoothstep(.492,.581,u)*(1.-smoothstep(.902,.977,u));
  float broad=cos(r*392.)*(1.-smoothstep(.002,.0048,aa));
  float fine=cos(r*1594.)*(1.-smoothstep(.00045,.0013,aa));
  vec3 iron=vec3(.313,.296,.278)*light+reflection*.124;
  iron*=.815+.168*lap+.497*streak*streak+.052*broad+.045*fine;
  iron*=.32+.927*vFinish.y;
  if(m==17)iron=mix(c,iron,.739);
  // A small bevel catches the light on the four staggered rows of
  // drilled ports. At speed the openings average into the wear face.
  else if(detail>.001){
    vec2 row=u<.626?vec2(.571,0.):u<.729?vec2(.681,.081):
             u<.829?vec2(.777,.162):vec2(.881,.243);
    vec2 bore=vec2(pitchOffset(14.,row.y,r),r-R*row.x);
    float d=length(bore);
    float cut=1.-smoothstep(.0028-aa,.0036+aa,d);
    float glint=inkBand(d,.00396,.0008,aa)*sat(.65+bore.y*109.);
    iron=iron*(1.-.895*detail*cut)+light*(.169*detail*glint);
  }
  return iron;
}

void forgedParts(inout vec3 c,int m,vec3 ambient,vec3 reflection,float shade,float r,float aa){
  float lip=wheelFinish.x,width=wheelFinish.z;
  float R=lip*.782,x=vLocal.x;
  vec3 light=ambient+.16*keyLight*shade;
  float detail=(1.-smoothstep(.0011,.0058,aa))*(1.-smoothstep(.0007,.087,vWheel.x));
  if((m==17||m==3)&&x<.05){
    c=brakeSteel(c,m,light,reflection,r,aa,detail);
    return;
  }
  if(m==15){
    if(x>.02&&x<.044&&r>.967*R&&r<1.01*R){
      // Vent windows between the two iron plates, with narrow solid
      // cheek walls. The dark annulus persists at high angular speed.
      float slot=.723;
      if(detail>.001){
        float s=pitchOffset(36.,0.,r)+.32*(x-.033);
        slot=mix(slot,inkBand(s,0.,.061*R,aa),detail);
      }
      c=c*(1.-.819*slot*inkBand(x,.0325,.0058,aa))
         +light*.126*inkBand(abs(x-.0325),.008,.0015,aa);
      return;
    }
    if(x>.042&&x<.056&&r>.346*R&&r<.50*R&&detail>.001){
      // The brake bell is retained by ten shouldered bobbins.
      float d=length(vec2(pitchOffset(10.,.15,r),r-.432*R));
      c+=light*detail*(.311*inkBand(d,.0062,.0021,aa)-.09*inkBand(d,0.,.004,aa));
    }
    if(r>lip-.026&&x<width*.763)c*=.61;
  }
  if(m==17&&wheelFinish.w!=1.&&detail>.001){
    // Socket recesses in five lug screws, and in the 25 small screws
    // around the separate dish on the Strale. Leave the axle emblem lit.
    bool dish=x<.1;
    float core=dish?.19:.045;
    vec2 delta=abs(vec2(pitchOffset(dish?25.:5.,dish?0.:.62831853,r),r-core));
    float hex=max(delta.x,dot(delta,vec2(.5,.8660254)));
    float size=dish?.0027:.0043;
    c=c*(1.-.793*detail*inkBand(hex,0.,size,aa))
        +light*.349*detail*inkBand(hex,size+.0013,.0013,aa);
  }else if(m==16){
    float key=float(vLocal.y>0.)*inkBand(vLocal.z,0.,.0021,aa);
    c+=light*(vec3(.12,.012,.003)+.461*detail*key);
    c*=1.-.336*inkBand(r,.036,.0016,aa);
  }else if(r>lip-.018&&x>width*.874){
    float rim=inkBand(r,lip-.002,.0017,aa)-.73*inkBand(r,lip-.009,.0014,aa);
    c+=light*.19*rim*(1.-smoothstep(.002,.006,aa));
  }else if((m==4||m==13||m==17)&&r>.068){
    // Narrow turned grain on machined flats, filtered before it becomes
    // smaller than a pixel. The paint still colours the bevel beneath.
    float cut=cos(r*1397.)*(1.-smoothstep(.00045,.0015,aa));
    c+=light*(.078+.029*cut)*abs(vFace.x);
  }
  c=max(c,vec3(.002));
}
#endif
#endif
`

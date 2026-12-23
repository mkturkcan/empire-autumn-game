// Distanza • how the colour of a wood changes with the distance, one curve for all that draws it: the crowns beside the road (fogliame.js), the single ones far
// off (lontano.js) and the closed wood on the ground of the far slopes (versante.js). A leaf gives back a third of the light, a wood a sixth: crowns shade
// themselves and each other, and between the leaves stand twigs, bark and tops that are bare already. (Without it the valley under Whiteface was peach and pink,
// like paper.) Snow has colours of its own.
export const distanzaGLSL=/*glsl*/`
// What is left of the colour of a hardwood crown with the distance (pigment, before the light; dist in metres). Red first: between 40 and 190 m a scarlet crown turns rust brown (a bright red
// before blue sky and through blue air is pink), then all of them get darker and browner up to 2.6 km.
vec3 lontananza(vec3 c,float dist){
  float q=smoothstep(.42,.22,c.g/max(c.r,1e-4))*smoothstep(40.,190.,dist),k=smoothstep(120.,2600.,dist);
  c=mix(c,vec3(c.r*.64,max(c.g,.185*c.r),max(c.b,.055*c.r)),q);
  return mix(c,mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.25,1.,.4),.6)*.6,k);
}
vec3 lontananzaAghi(vec3 c,float dist){return c*mix(vec3(1.),vec3(.5,.6,.55),smoothstep(120.,2600.,dist));}
`

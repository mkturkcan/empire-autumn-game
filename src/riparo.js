// Riparo (cover) • which trees stand behind others so completely that nobody would miss them. A wood seen from its road is twenty and more cards deep, and the
// card (graphics) cut out and coloured every one of them: at ny23a 3000 m ten thousand trees for a picture that four rows close.
// So before the lists are written (filare.js, lontano.js) the crowns are laid, nearest first, into a coarse picture of the view that only counts: how many
// closed crowns stand before this spot? A tree whose whole outline lies where enough of them stand is left out. Only the closed middle of a crown counts,
// only cells it fills entirely, never a crown that is just coming or going, and leafless ones not at all, so what may show through a gap stays.
const {floor,ceil,min,max}=Math
const W=288,H=162,EDGE=1.12 // cells across and up, and how far beyond the picture they reach: the lists live for a metre or two and a degree
export class Riparo{
  constructor(){
    this.n=new Uint8Array(W*H);this.v=new Float32Array(16);this.enough=8 // in halves of a crown
    this.left=0 // how many were left out
    this.open=null // where it was laid from (filare.js) as long as nothing else has been put in
  }
  aim(cam){
    this.n.fill(0);this.v.set(cam.matrixWorldInverse.elements);const p=cam.projectionMatrix.elements
    this.px=p[0]*.5/EDGE*W;this.py=p[5]*.5/EDGE*H;this.left=0
  }
  // A tree with its foot at x y z, tall and wide in metres. Afterwards c is its middle column, r its lowest row, h and w its height and half its width in cells.
  hides(x,y,z,tall,wide){
    const v=this.v,d=-(v[2]*x+v[6]*y+v[10]*z+v[14]);this.d=d
    if(d<8)return false
    const k=1/d,c=this.c=(v[0]*x+v[4]*y+v[8]*z+v[12])*this.px*k+W*.5,r=this.r=(v[1]*x+v[5]*y+v[9]*z+v[13])*this.py*k+H*.5,h=this.h=tall*this.py*k,w=this.w=wide*.5*this.px*k
    const a=max(0,floor(c-w)),b=min(W-1,floor(c+w)),e=max(0,floor(r)),f=min(H-1,floor(r+h)),n=this.n,t=this.enough
    if(a>b||e>f)return false // (beside the picture: the lists decide that themselves)
    // from the top down: that is where one sees over the others
    for(let j=f;j>=e;j--)for(let i=a,o=j*W+a;i<=b;i++,o++)if(n[o]<t)return false
    this.left++;return true
  }
  // The tree asked for last stands here. needle: a cone, else a round crown on a bare stem; much: 2 closed, 1 thin.
  stands(needle,much=2){
    if(this.d<8)return
    const {c,r,h,w}=this
    if(needle){this.fill(c-w*.5,c+w*.5,r+h*.08,r+h*.42,much);this.fill(c-w*.3,c+w*.3,r+h*.42,r+h*.72,much)}
    else this.fill(c-w*.6,c+w*.6,r+h*.32,r+h*.86,much)
  }
  fill(x0,x1,y0,y1,much){
    const a=max(0,ceil(x0)),b=min(W,floor(x1)),e=max(0,ceil(y0)),f=min(H,floor(y1)),n=this.n
    for(let j=e;j<f;j++)for(let i=a,o=j*W+a;i<b;i++,o++)if(n[o]<200)n[o]+=much
  }
}

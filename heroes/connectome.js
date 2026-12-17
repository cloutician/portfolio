// Specimen coordinates are centred in a 600-unit square.
const TAU = 2*Math.PI;
const {sin,cos,exp,abs,sqrt} = Math;
const lime = '#c8ff37', cyan = '#69efd2', ice = '#75abff', blue = '#5578ff';
let seed = 731;
function rand() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
function line(ctx,path,ink,width,alpha=1) {
  ctx.strokeStyle=ink;
  ctx.lineWidth=width;
  ctx.globalAlpha=alpha;
  ctx.stroke(path);
}
function paint(ctx,path,ink,alpha=1) {
  ctx.fillStyle=ink;
  ctx.globalAlpha=alpha;
  ctx.fill(path);
}
function disc(path,x,y,r) {
  path.moveTo(x+r,y);
  path.arc(x,y,r,0,TAU);
}
function halo(ctx,x,y,r,ink,a) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink);
  g.addColorStop(.4,ink+'4d');
  g.addColorStop(1,ink+'00');
  ctx.globalAlpha=a;
  ctx.fillStyle=g;
  ctx.fillRect(x-r,y-r,r*2,r*2);
}
const cursor={x:0,y:0,mix:0};
function follow(ctx,size,x,y,inside,dt) {
  ctx.scale(size/600,size/600);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  const blend=1-exp(-dt*9);
  const strength=inside?Math.min(1,Math.max(0,(.78-Math.hypot(x,y))*5)):0;
  if(strength>0) {
    const k=cursor.mix<.01?1:blend;
    cursor.x+=(x*600-cursor.x)*k;
    cursor.y+=(y*600-cursor.y)*k;
  }
  cursor.mix+=(strength-cursor.mix)*blend;
  return cursor;
}

// Connectome | A stylised fly-brain map drawn from the supplied visual
// reference. The paths are illustrative geometry, not a tracing dataset.
const aqua='#69efd2', sky='#4c9aff', cobalt='#526fff', mint='#4cff9d';
const leaf='#a7fa39', spring='#c8ff37', chartreuse='#b3ff51', green='#91ef4a';
const pulses=[];
let atlas;
const pick=colours=>colours[Math.floor(rand()*colours.length)];
const noise=()=>rand()+rand()-1;

function drawAtlas(px){
  seed=237;
  pulses.length=0;
  const sheet=document.createElement('canvas');
  sheet.width=px;
  sheet.height=px*.6;
  const c=sheet.getContext('2d');
  c.scale(px/1200,px/1200);
  c.translate(0,-40);
  c.lineCap='round';
  c.lineJoin='round';
  // Jitter at three scales gives neighbouring axons independent courses.
  function fibre(sample,steps,ink,amount,alpha,weight=1){
    const path=new Path2D(), points=[];
    let dx=0,dy=0;
    for(let i=0;i<=steps;i++){
      const [x,y]=sample(i/steps);
      dx=dx*.78+noise()*amount;
      dy=dy*.78+noise()*amount;
      const xx=x+dx+noise()*amount*.61, yy=y+dy+noise()*amount*.61;
      path.lineTo(xx,yy);
      points.push(xx,yy);
    }
    line(c,path,ink,weight*(.48+rand()**2*.84),alpha);
    if(rand()<.22)pulses.push({path,points,ink,phase:rand(),speed:.06+.13*rand()});
  }
  for(const side of [-1,1]){
    // Work in one half of the frontal view and vary the dye independently.
    const left=side<0;
    const X=x=>600+side*(600-x);
    function tract(coords,n,spread,palette,rough=3,alpha=.48,weight=1){
      for(let i=0;i<n;i++){
        const v=coords.map(q=>q+noise()*spread);
        fibre(u=>{
          const a=1-u,b=3*u*a*a,d=3*u*u*a;
          return [X(v[0]*a**3+v[2]*b+v[4]*d+v[6]*u**3),
            v[1]*a**3+v[3]*b+v[5]*d+v[7]*u**3];
        },80,pick(palette),rough,alpha,weight);
      }
    }
    // Project looping processes within each tilted lobe. Most end near
    // the surface, giving the silhouette a fine, bright, irregular rim.
    function lobe(x,y,w,h,tilt,n,palette,rough=3,alpha=.57){
      const ca=cos(tilt),sa=sin(tilt);
      for(let k=0;k<n;k++){
        const a=rand()*TAU,b=rand()*TAU;
        const r=1-.78*rand()**2.3;
        const sweep=1.38+rand()*3.82;
        fibre(u=>{
          const theta=a+sweep*u;
          const d=cos(theta)*r;
          const e=sin(theta)*r*sin(b+u*2.9);
          const xx=w*(d+.061*sin(theta*4+b));
          const yy=h*(e+.035*cos(theta*5+a));
          return [X(x+ca*xx-sa*yy),y+sa*xx+ca*yy];
        },68,pick(palette),rough,alpha);
      }
    }
    // Optic lobes: an outer basket, an inner fan and the connecting neck.
    tract([213,365,283,452,372,525,419,416],72,62,[cobalt,sky,spring],4,.32);
    tract([222,637,315,648,403,505,440,492],48,32,[chartreuse,green,spring,cobalt],3,.44);
    lobe(184,472,110,175,-.25,86,left?[aqua,green,cobalt]:[aqua,aqua,spring],4,.67);
    lobe(202,480,83,165,-.32,104,left?[mint,sky,chartreuse,green]:[spring,leaf,aqua],4,.64);
    tract([212,317,142,391,64,524,248,650],43,35,left?[aqua,green,chartreuse,mint]:[aqua,spring,sky],5,.47);
    // Ventral loops across the midline. Leave the central opening unfilled.
    tract([325,494,434,554,477,491,603,583],64,38,[spring,cobalt,green,chartreuse],4,.44);
    tract([518,486,551,548,606,500,676,549],36,24,[mint,sky,cobalt,chartreuse],3);
    lobe(359,515,44,52,-.3,36,left?[chartreuse,sky,cobalt]:[leaf,mint,chartreuse],2);
    // Dorsal bridges and paired ascending fascicles.
    tract([249,291,304,181,441,173,486,308],45,55,left?[spring,spring,sky]:[cobalt,mint,sky],4,.46);
    tract([258,282,314,248,431,292,446,362],44,38,[sky,cobalt,mint],4);
    tract([382,290,427,235,390,159,468,150],38,18,left?[aqua,leaf,sky]:[sky,mint,cobalt],2);
    tract([349,303,437,250,517,295,601,284],92,51,left?[leaf,leaf,aqua,sky]:[sky,mint,cobalt],3,.55);
    tract([568,278,584,231,550,133,597,120],16,16,[green,aqua,mint],2,.62,1.5);
    tract([587,328,598,249,601,168,592,117],9,11,[aqua,mint,green],2,.68,2);
    lobe(326,415,83,91,-.58,108,left?[sky,sky,cobalt,mint]:[sky,chartreuse,chartreuse,cobalt],3,.53);
    lobe(371,383,51,78,.57,48,[aqua,mint,cobalt],2.5,.48);
    lobe(498,425,101,75,-.23,125,left?[sky,chartreuse,cobalt,chartreuse]:[aqua,mint,cobalt,chartreuse],3,.62);
    lobe(542,288,36,30,.25,21,left?[leaf,spring]:[cobalt,mint],2);
    tract([431,384,471,451,517,384,561,353],23,27,[green,sky,cobalt],3);
    // Sparse, long axons thread the finer masses together.
    tract([251,308,487,247,334,156,601,186],3,3,[chartreuse,green,mint],.85,.94,1.65);
    tract([244,300,352,330,390,254,441,379],3,4,[sky,aqua,mint],1,.97,1.7);
    tract([421,349,454,310,545,372,602,345],5,9,[chartreuse,sky,green],2,.82);
    tract([529,369,517,393,475,457,483,489],6,7,[green,mint,sky],1.7,.81);
    for(const [x,y] of [[252,276],[277,483],[450,373],[523,363],[567,358],[382,462],[497,532]]){
      const ink=pick([mint,spring,sky,green,aqua,chartreuse]);
      lobe(x,y,8,12,rand()*3,8,[ink],1.3,.85);
      tract([x,y,x+18,y+4,x+27,y+20,x+31,y+36],4,6,[ink],1.5,.95,1.75);
    }
    tract([601,586,580,602,528,600,536,671],3,4,[cobalt,mint,green],1.65,.9,2);
  }
  return sheet;
}
// Independently routed taps leave breathing room around the silhouette.
// Route positions are fixed, outside the seeded anatomical drawing.
const tracks=[];
function tap(x,y,dx,dy,bend,tail,count,ink,reach=null) {
  for(let j=0;j<count;j++){
    const u=x+j*16;
    const h=y+dy+j*Math.sign(bend*dy)*6;
    const v=h+Math.sign(dy)*abs(bend);
    const end=reach ?? v+Math.sign(dy)*tail*(1+.43*sin(x+j*4.5));
    const points=[[u,y+j*dx],[u,h],[u+bend,v],[u+bend,end]];
    const path=new Path2D(), pad=new Path2D();
    for(const [a,b] of points)path.lineTo(a,b);
    disc(pad,u,y+j*dx,2.35);
    disc(pad,...points[3],j===0?4.4:3.6);
    const spans=[0];
    for(let i=1;i<points.length;i++){
      spans.push(spans[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    }
    // Stagger neighbours so only a handful of lines carry a signal at once.
    const delay=(tracks.length*9%22)*.78;
    tracks.push({path,pad,points,spans,delay,ink,fade:null,long:reach!==null});
  }
}
tap(141,346,-4,-52,-35,47,2,ice);
tap(330,236,-7,-62,-55,54,3,cyan);
tap(407,181,0,-90,-55,0,1,ice,-122);
tap(541,275,0,-119,-36,47,1,cyan);
tap(716,183,0,-36,42,32,1,ice);
tap(895,257,4,-94,64,89,3,ice);
tap(987,343,0,-89,73,29,1,cyan);
tap(280,586,-5,92,-32,53,1,cyan);
tap(413,522,8,97,-63,87,3,ice);
tap(501,550,0,74,-36,25,1,cyan);
tap(761,537,0,116,72,0,1,ice,913);
tap(873,541,2,47,30,44,1,cyan);
tap(948,597,0,74,57,82,3,ice);
// A single outward pulse dissolves before the next transmission.
function transmit(ctx,track,t){
  const {spans,points,delay,ink}=track;
  const age=(t+delay)%(tracks.length*.78);
  const trip=1.7+spans[3]*.006;
  if(age>=trip)return;
  const phase=age/trip;
  const distance=spans[3]*phase;
  const k=distance<spans[1]?0:distance<spans[2]?1:2;
  const ratio=(distance-spans[k])/(spans[k+1]-spans[k]);
  const [a,b]=points[k],[c,d]=points[k+1];
  const x=a+(c-a)*ratio,y=b+(d-b)*ratio;
  const strength=.4*Math.min(1,phase*8,(1-phase)*4);
  const core=new Path2D();
  disc(core,x,y,2.65);
  halo(ctx,x,y,15,ink,.82*strength);
  paint(ctx,core,'#e3fffa',.94*strength);
}

function drawTracks(ctx,t,mx,my,presence) {
  for(const track of tracks) {
    const {path,pad,points,ink,long}=track;
    const [sx,sy]=points[0],[ex,ey]=points[3];
    let nearest=Infinity;
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1];
      const dx=points[j][0]-a,dy=points[j][1]-b;
      const u=Math.max(0,Math.min(1,((mx-a)*dx+(my-b)*dy)/(dx*dx+dy*dy)));
      nearest=Math.min(nearest,(mx-a-u*dx)**2+(my-b-u*dy)**2);
    }
    const hover=presence*exp(-nearest/6400);
    if(!track.fade){
      track.fade=ctx.createLinearGradient(sx,sy,ex,ey);
      track.fade.addColorStop(0,ink);
      track.fade.addColorStop(.55,ink+(long?'91':'bf'));
      track.fade.addColorStop(1,ink+(long?'12':'60'));
    }
    line(ctx,path,track.fade,1.45,.28+.48*hover);
    line(ctx,pad,ink,1.5,(long?.065:.21)+.4*hover);
    if(hover>.01){
      line(ctx,path,track.fade,5,.14*hover);
      halo(ctx,ex,ey,21,ink,hover*.42);
      halo(ctx,sx,sy,27,ink,hover*.42);
    }
    transmit(ctx,track,t);
  }
}

// A small rotating selection travels along the original, seeded fibres.
// Fade at the endpoints to keep the return trip invisible.
function spark(ctx,f,t){
  const phase=(t*f.speed*1.8+f.phase)%1;
  const fade=.60*Math.min(1,phase*9,(1-phase)*9);
  const pts=f.points,k=phase*(pts.length/2-1),i=2*Math.floor(k),v=k%1;
  const x=pts[i]+(pts[i+2]-pts[i])*v;
  const y=pts[i+1]+(pts[i+3]-pts[i+1])*v;
  halo(ctx,x,y,15,f.ink,.87*fade);
  const bead=new Path2D();
  disc(bead,x,y,2.75);
  paint(ctx,bead,'#f6fff1',fade);
}

export function drawField(ctx,size,t,x,y,dpr,inside,dt){
  const p=follow(ctx,size,x,y,inside,dt);
  if(!atlas)atlas=drawAtlas(1800);
  ctx.scale(.514,.514);
  ctx.save();
  ctx.translate(-600,-400);
  drawTracks(ctx,t,600+p.x/.514,400+p.y/.514,p.mix);
  ctx.restore();

  const angle=.018*sin(t*.53)+p.x*.00014*p.mix;
  ctx.rotate(angle);
  ctx.translate(-600,-400);
  const mx=600+(p.x*cos(angle)+p.y*sin(angle))/.514;
  const my=400+(p.y*cos(angle)-p.x*sin(angle))/.514;
  ctx.globalAlpha=1;
  ctx.drawImage(atlas,0,40,1200,720);
  ctx.globalCompositeOperation='lighter';
  if(p.mix>.01){
    for(const f of pulses){
      const pts=f.points;
      let distance=8600;
      for(let j=0;j<pts.length;j+=10)
        distance=Math.min(distance,(mx-pts[j])**2+(my-pts[j+1])**2);
      if(distance<8600)line(ctx,f.path,f.ink,2,.75*p.mix*(1-distance/8600));
    }
    halo(ctx,mx,my,129,ice,.21*p.mix);
  }
  for(let i=0;i<pulses.length;i+=24)spark(ctx,pulses[i],t);
}

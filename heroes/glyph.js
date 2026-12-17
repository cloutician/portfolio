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
  const blend=1-exp(-dt/.076);
  const strength=inside?Math.min(1,Math.max(0,(.78-Math.hypot(x,y))*5)):0;
  if(strength>0) {
    const k=cursor.mix<.01?1:blend;
    cursor.x+=(x*600-cursor.x)*k;
    cursor.y+=(y*600-cursor.y)*k;
  }
  cursor.mix+=(strength-cursor.mix)*blend;
  return cursor;
}

// Glyph | Exploded processor with an interposer, exposed die and socket.
// Depth offsets are applied after projection, so the edges stay vertical.
const goldPins=new Path2D(),leads=new Path2D(),solder=new Path2D(),traces=[];
for(let k=0;k<4;k++)for(let j=-11;j<=11;j++){
  const a=k*TAU/4,c=cos(a),s=sin(a);
  const xy=(x,y)=>[x*c-y*s,x*s+y*c];
  const y=j*11.6, u=y*.61;
  const leg=new Path2D();
  const lane=y+Math.sign(j)*12;
  const reach=sqrt(298*298-lane*lane)-rand()*37;
  for(const point of [[125,y],[158+abs(j)*2,y],[170+abs(j)*2,lane],[reach,lane]])leg.lineTo(...xy(...point));
  // Neighbouring tracks carry opposite traffic. Flip the starting direction
  // on each side to balance the odd number of tracks per edge.
  const phase=rand();
  traces.push({leg,phase,outward:(k+j)%2===0,speed:.38+.1*((phase*17)%1),
    length:reach-125+(j===0?0:12*(Math.SQRT2-1)),
    pin:xy(143,y),end:xy(reach,lane)});
  const pin=xy(143,y);
  disc(solder,...pin,2.55);
  goldPins.moveTo(...xy(119,y));goldPins.lineTo(...xy(137,y));
  leads.moveTo(...xy(121,y));leads.lineTo(...xy(114,y));
  leads.lineTo(...xy(114-abs(y-u),u));leads.lineTo(...xy(60,u));
}

// The die has three independent lanes on each axis.
const buses=[];
for(let axis=0;axis<2;axis++)for(let i=-1;i<=1;i++){
  const path=new Path2D(),offset=i*2.8;
  if(axis){path.moveTo(offset,-92);path.lineTo(offset,92);}
  else {path.moveTo(-92,offset);path.lineTo(92,offset);}
  const direction=(i+axis)%2===0?1:-1;
  buses.push({path,phase:rand()*75,speed:direction*(33+rand()*8)});
}
function square(r,d=9){
  const p=new Path2D();
  p.moveTo(-r+d,-r);p.lineTo(r-d,-r);p.lineTo(r,-r+d);p.lineTo(r,r-d);
  p.lineTo(r-d,r);p.lineTo(-r+d,r);p.lineTo(-r,r-d);p.lineTo(-r,-r+d);p.closePath();
  return p;
}
const block=square(99,4),carrier=square(136),socket=square(151,13),rim=square(111);
const cells=new Path2D(),arrays=new Path2D(),lanes=new Path2D(),specks=new Path2D();
for(const sx of [-1,1])for(const sy of [-1,1]){
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    const x=6+i*34,y=6+j*29;
    cells.rect(x*sx,y*sy,31*sx,26*sy);
    for(let v=0;v<5;v++){
      arrays.rect((x+2)*sx,(y+2+4.58*v)*sy,17*sx,2.98*sy);
      for(let u=0;u<3;u++)specks.rect((x+21+u*3.02)*sx,(y+2+v*4.58)*sy,2*sx,3*sy);
    }
  }
  for(let j=0;j<4;j++){
    const y=6+j*21.6;
    cells.rect(74*sx,y*sy,17*sx,19*sy);
    for(let a=0;a<5;a++)lanes.rect((75.5+a*2.93)*sx,(y+1.5)*sy,1.7*sx,16*sy);
  }
}
export function drawField(ctx,size,t,x,y,dpr,inside,dt){
  const p=follow(ctx,size,x,y,inside,dt);
  // Ambient motion is independent of input. Probe the circuitry in its local plane.
  const yaw=-.71+.09*sin(t*.53);
  const c=cos(yaw),s=sin(yaw),pitch=.59;
  const gap=43+4*sin(t*1.2);
  const probe=(h)=>{
    const v=(p.y-h)/pitch;
    return [c*p.x+s*v,c*v-s*p.x];
  };
  const at=(h,draw)=>{
    ctx.save();
    ctx.transform(c,pitch*s,-s,pitch*c,0,h);
    const ink=ctx.createLinearGradient(-98,-92,95,106);
    ink.addColorStop(0,lime);ink.addColorStop(.44,cyan);ink.addColorStop(1,ice);
    draw(ink);ctx.restore();
  };
  function plate(path,h,d,face,edge,metal){
    for(let j=d;j>0;j-=2)at(h+j,()=>{
      paint(ctx,path,edge);
      if(j===d||j===4)line(ctx,path,metal,1.32,.63);
    });
    at(h,()=>{paint(ctx,path,face);line(ctx,path,metal,1.6,.88);});
  }
  halo(ctx,0,6,250,blue,.15);
  at(gap+36,ink=>{
    const [px,py]=probe(gap+36);
    for(const f of traces){
      const v=(t*f.speed+f.phase)%1;
      line(ctx,f.leg,ink,1.36,.12+.3*sin(v*Math.PI));
      const [a,b]=f.pin,dx=f.end[0]-a,dy=f.end[1]-b;
      const along=Math.max(0,Math.min(1,((px-a)*dx+(py-b)*dy)/(dx*dx+dy*dy)));
      const distance2=(px-a-dx*along)**2+(py-b-dy*along)**2;
      const hot=p.mix*exp(-distance2/990);
      if(hot>.01){
        line(ctx,f.leg,ink,6,.24*hot);
        line(ctx,f.leg,'#e1ffbe',1.9,.98*hot);
        halo(ctx,...f.end,13,cyan,.76*hot);
      }
      ctx.setLineDash([8,192]);ctx.lineDashOffset=-(f.outward?v:1-v)*f.length;
      line(ctx,f.leg,ink,2,.83*sin(v*Math.PI));
      ctx.setLineDash([]);
    }
  });
  function columns(z1,z2,r,count,step,width,ink){
    const edges=new Path2D(),flash=new Path2D();
    for(let side=0;side<2;side++)for(let i=-count;i<=count;i++){
      const a=side?i*step:-r,b=side?r:i*step;
      const u=a*c-b*s,v=pitch*(a*s+b*c);
      edges.moveTo(u,v+z1);edges.lineTo(u,v+z2);
      if(i%2!==0)continue;
      const pin=i/2+side;
      const speed=.62+.07*sin(pin*3.8+r);
      const f=(t*speed+(i+14)*.157+side*.39+r*.137)%1;
      const travel=pin%2===0?f:1-f;
      disc(flash,u,v+z2+travel*(z1-z2),1.56);
    }
    line(ctx,edges,ink,width,width>2?.71:.31);paint(ctx,flash,'#eaffb9',.85);
  }
  columns(gap+36,gap+10,139,11,11.6,4.3,ice);
  plate(socket,gap,12,'#0b192c','#15253e',ice);
  at(gap,ink=>{
    paint(ctx,solder,ink,.86);
    line(ctx,leads,ink,1.25,.73);
    line(ctx,goldPins,ink,4,.84);
    line(ctx,rim,ink,1,.72);
  });
  columns(gap,-1,126,11,11.6,1.17,cyan);
  plate(carrier,-3,10,'#0d282b','#12404a',cyan);
  at(-3,ink=>{
    line(ctx,leads,ink,1.4,.68);
    line(ctx,goldPins,ink,4.83,.93);
    paint(ctx,rim,'#081a23');
    line(ctx,rim,ink,1.25);
    const bumps=new Path2D();
    for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++)disc(bumps,i*10,j*10,1.72);
    paint(ctx,bumps,ink,.71);
    if(p.mix>.01){
      ctx.clip(carrier);
      ctx.globalCompositeOperation='lighter';
      halo(ctx,...probe(-3),91,cyan,.43*p.mix);
    }
  });

  const top=-gap-38;
  columns(-4,top+15,99,10,9,1.14,lime);
  plate(rim,top+6,14,'#13222a','#193e47','#80bfbb');
  plate(block,top,6,'#07131b','#487977','#cafec0');
  at(top,ink=>{
    ctx.clip(block);
    paint(ctx,cells,ink,.19);
    line(ctx,cells,ink,.94,.88);
    paint(ctx,arrays,ink,.86);
    paint(ctx,specks,'#a8fff4',.68);
    paint(ctx,lanes,ink,.78);
    for(const bus of buses)line(ctx,bus.path,ink,1.04,.65);
    ctx.setLineDash([12,20,2,41]);
    for(const bus of buses){
      ctx.lineDashOffset=bus.phase-t*bus.speed;
      line(ctx,bus.path,'#e0ff9d',1.46,.96);
    }
    ctx.globalCompositeOperation='lighter';
    const u=.5+.33*sin(.78*t);
    const shine=ctx.createLinearGradient(-106,-70,104,72);
    shine.addColorStop(u-.16,'#b3f6ff00');
    shine.addColorStop(u,'#b3f6ff44');
    shine.addColorStop(u+.16,'#b3f6ff00');
    paint(ctx,block,shine);
    halo(ctx,50*cos(t*.91),54*sin(.83*t),52,lime,.2);
    if(p.mix>.01){
      const [px,py]=probe(top);
      const light=ctx.createRadialGradient(px,py,0,px,py,81);
      light.addColorStop(0,'#eeffaf');
      light.addColorStop(1,'#6fffc500');
      paint(ctx,cells,light,.5*p.mix);
      paint(ctx,arrays,light,.88*p.mix);
      line(ctx,cells,light,1.6,p.mix);
    }
  });
}

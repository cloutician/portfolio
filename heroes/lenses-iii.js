// Lenses III | A field of light between a fixed pair of optical elements.
// Cubic segments share one tangent at the waist, even as the focus moves.
const {sin,cos,exp,PI}=Math, tau=2*PI, aspect=.426;
const glass=new Map();

function glow(g,x,y,r,color,power){
  const ink=g.createRadialGradient(x,y,0,x,y,r);
  ink.addColorStop(0,color);
  ink.addColorStop(.26,color+'5a');
  ink.addColorStop(1,color+'00');
  g.globalAlpha=Math.min(1,power);
  g.fillStyle=ink;
  g.fillRect(x-r,y-r,2*r,2*r);
}
function lens(radius,depth,engraved){
  const sheet=document.createElement('canvas');
  const res=2.5, w=Math.ceil(radius*.72),h=Math.ceil(radius*1.23);
  sheet.width=2*w*res;sheet.height=2*h*res;
  const g=sheet.getContext('2d');
  g.translate(w*res,h*res);
  g.scale(res,res);
  const r=radius;
  function ring(offset,k,tint,weight,a=0,b=tau){
    g.beginPath();g.ellipse(offset,0,r*aspect*k,r*k,0,a,b);
    g.strokeStyle=tint;g.lineWidth=weight;g.stroke();
  }
  function grad(x1,y1,x2,y2,stops){
    const ink=g.createLinearGradient(x1*r,y1*r,x2*r,y2*r);
    stops.forEach(([k,col])=>ink.addColorStop(k,col));
    return ink;
  }
  const edge=grad(0,-1,0,1,[[0,'#d9ffff'],[.055,'#6297fb'],[.18,'#243f89'],[.32,'#74dded'],
    [.46,'#305191'],[.72,'#17275c'],[.9,'#4893ff'],[.98,'#94f3ff'],[1,'#f0ffff']]);
  const face=new Path2D();
  face.ellipse(0,0,r*aspect,r,0,0,tau);
  // The cut edge is visible on the far side of each optical element.
  for(let j=1;j<=depth;j++){
    g.globalAlpha=j===depth?.94:.34;
    ring(j,1,edge,1.05,-PI/2,PI/2);
  }
  g.globalAlpha=1;
  g.fillStyle=grad(-.3,-1,.35,1,[[0,'#ccfffff2'],[.04,'#648fffb3'],[.19,'#2355a94a'],
    [.42,'#07172f40'],[.61,'#09204325'],[.83,'#137cd05a'],[.94,'#5da2faa1'],[1,'#c1fbffd0']]);
  g.fill(face);
  g.save();
  g.clip(face);
  // A pair of softbox reflections follows the curved inner surface.
  g.globalCompositeOperation='lighter';
  for(let i=0;i<36;i++){
    const u=i/36;
    g.globalAlpha=.22*(1-u)**2;
    ring(.15*r+.23*r*u,1.07,'#68c5ff',r*.012,2.42,4.99);
    g.globalAlpha=.11*(1-u)**3;
    ring(-.11*r-.16*r*u,1.02,'#8aaaff',r*.011,-.42,1.24);
  }
  g.globalAlpha=.37;
  g.fillStyle=grad(-.27,-.28,.42,-.82,[[0,'#69caff00'],[.41,'#91cfff00'],[.42,'#9de4ff4d'],[.61,'#bbefff09'],[1,'#e6ffff00']]);
  g.fill(face);
  g.restore();
  ring(0,1,edge,1.53);
  ring(0,.974,'#a0dbff96',.66);
  ring(0,.886,'#86dfff5c',.62);
  ring(0,1,'#efffff',1.25,3.94,4.77);
  ring(0,1,'#bfffff',1.2,1.23,1.96);
  if(engraved){
    const at=-.061*r;
    ring(at,1.075,'#6eabfc82',.65);
    for(let i=0;i<160;i++){
      const a=tau*i/160,s=sin(a),c=aspect*cos(a);
      const major=i%10===0;
      const end=r*(major?1.156:i%5===0?1.132:1.101);
      g.beginPath();g.moveTo(at+c*r*1.075,s*r*1.075);g.lineTo(at+c*end,s*end);
      g.lineWidth=major?1.3:.7;
      g.strokeStyle=major?'#ecfffee0':'#89b9ff99';g.stroke();
    }
    ring(at,1.18,'#90baff80',.8,2.27,4.32);
    ring(at,1.18,'#b8ff72cc',1.4,2.62,3.11);
    ring(at,1.18,'#75cfff80',.8,-.81,.96);
  }
  return {sheet,w,h};
}
function optic(ctx,x,r,depth,engraved=false){
  if(!glass.has(r))glass.set(r,lens(r,depth,engraved));
  const {sheet,w,h}=glass.get(r);
  ctx.globalAlpha=1;
  ctx.drawImage(sheet,x-w,-h,w*2,h*2);
}

const cursor={x:0,y:0};
const left=-145,right=157;
function glassRim(g,x,r,col,side,t){
  g.save();
  g.globalCompositeOperation='lighter';
  g.translate(x,0);g.scale(aspect,1);
  const phi=side*.4+.23*sin(.44*t);
  for(const k of [-1,1]){
    const a=phi+k*PI/2;
    for(const [w,alpha,arc] of [[18,.08,.67],[6,.23,.44],[1.7,.94,.27]]){
      g.strokeStyle=col;g.lineWidth=w;g.globalAlpha=alpha;
      g.beginPath();g.arc(0,0,r,a-arc,a+arc);g.stroke();
    }
  }
  g.restore();
}

function spot(g,x,y,ink,power){
  glow(g,x,y,8,ink,.68*power);
  g.globalAlpha=power;g.fillStyle='#eefff6';
  g.beginPath();g.arc(x,y,1.25,0,tau);g.fill();
}
function cubic(a,b,c,d,u){
  const v=1-u;
  return v*v*v*a+3*u*v*(v*b+u*c)+u*u*u*d;
}
function threads(g,t,fx,fy){
  const dye=g.createLinearGradient(-303,0,310,0);
  for(const [k,col] of [[0,'#c4ff4300'],[.22,'#c9ff45a0'],[.37,'#baff44'],
    [.49,'#77ffda'],[.63,'#44dafa'],[.8,'#618bffcf'],[1,'#4e85ff00']])dye.addColorStop(k,col);
  g.save();
  g.globalCompositeOperation='lighter';
  g.lineCap='round';g.strokeStyle=dye;
  const twist=.79+.44*sin(t*.71)+cursor.y*.65;
  const phase=t*.38;
  for(let i=0;i<180;i++){
    const a=tau*i/180;
    const angle=a+.18*sin(phase+a*3);
    const ca=cos(angle),sa=sin(angle);
    const phi=angle+twist;
    const x0=left+aspect*135*ca,y0=135*sa;
    const x1=right-aspect*112*cos(phi),y1=-112*sin(phi);
    const z=cos(angle+.5*twist);
    const spread=sin(3*a+phase)*.22+.78;
    const x=fx+z*12,y=fy+z*17+sin(2*a-t*.7)*6;
    const dy=(-sin(angle+.5*twist)*1.31+.46*z)*spread;
    const b=(x-x0)*.28,d=(x1-x)*.28;
    const w=.5+.5*cos(6*a+.72*t);
    g.globalAlpha=.085+.31*w**5;
    g.lineWidth=.68+.36*w;
    g.beginPath();
    g.moveTo(x0,y0);
    g.bezierCurveTo(x0+b,y0,x-b,y-b*dy,x,y);
    g.bezierCurveTo(x+d,y+d*dy,x1-d,y1,x1,y1);
    g.stroke();
    if(i%6===0){
      g.globalAlpha=.39;
      g.beginPath();g.moveTo(-299,y0);g.lineTo(x0,y0);
      g.moveTo(x1,y1);g.lineTo(305,y1);g.stroke();
    }
    if(i%15===0){
      const f=(t*.204+i*.619)%1;
      const u=f<.5?f*2:f*2-1;
      const px=f<.5?cubic(x0,x0+b,x-b,x,u):cubic(x,x+d,x1-d,x1,u);
      const py=f<.5?cubic(y0,y0,y-b*dy,y,u):cubic(y,y+d*dy,y1,y1,u);
      spot(g,px,py,f<.5?'#ceff5d':'#7ddfff',sin(f*PI));
    }
  }
  g.restore();
}

export function drawField(g,size,t,x,y,dpr,inside,dt){
  const tilt=-.395,c=cos(tilt),s=sin(tilt);
  const smooth=1-exp(-dt*9);
  const gain=inside?1/Math.hypot(x,y,.32):0;
  cursor.x+=((x*c+y*s)*gain-cursor.x)*smooth;
  cursor.y+=((y*c-x*s)*gain-cursor.y)*smooth;
  const fx=9*sin(t*.59)+cursor.x*61,fy=9*cos(.74*t)+cursor.y*86;
  g.save();
  g.scale(size/600,size/600);
  g.translate(-2,-20);g.rotate(tilt);
  glow(g,left,0,173,'#99ff31',.105);
  glow(g,right,0,156,'#396dff',.29);
  glow(g,fx,fy,103,'#64ffdc',.19);
  optic(g,right,142,12,true);
  threads(g,t,fx,fy);
  optic(g,left,166,14,true);
  glassRim(g,left,135,'#beff57',1,t);
  glassRim(g,right,112,'#78dbff',-1,t);
  g.restore();
}

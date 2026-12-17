// Traces: a changing section through two overlapping fields. No image assets.
function smooth(a, b, value) {
  const u = Math.max(0, Math.min(1, (value - a)/(b - a)));
  return u*u*(3 - 2*u);
}

export function createSampler() {
  let time = 0, strength = 0, x = 0, y = 0;
  return (dx,dy,inside,dt,spread = 1) => {
    time += dt;
    const near = inside ? 1 - smooth(0.52,0.72,Math.hypot(dx/spread,dy)) : 0;
    strength += (near-strength)*(1-Math.exp(-dt*11));
    if (near) {
      x = dx;
      y = dy;
    }
    return { time, x, y, strength, spread };
  };
}

const vertex = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 origin, probe;
uniform float scale, clockTime, focus, dpr, spread;
out vec4 outColour;

const vec3 lime = vec3(0.77,1.0,0.20);
const vec3 cyan = vec3(0.24,0.93,0.88);
const vec3 ice = vec3(0.25,0.51,1.0);

float rule(float n, float w) {
  return clamp(0.5+w-abs(n)/max(fwidth(n),0.00001),0.0,min(1.0,2.0*w));
}

float falloff(vec2 p) {
  return exp(-dot(p,p));
}

mat2 turn(float a) {
  float s=sin(a), c=cos(a);
  return mat2(c,-s,s,c);
}

vec3 track(vec2 p, vec2 centre, float a, float radius, vec3 hue) {
  vec2 v = (p-centre)/vec2(1.0,0.62);
  vec2 head = vec2(cos(a),sin(a))*radius;
  vec2 delta = (v-head)*vec2(spread,0.62);
  float fade = smoothstep(0.6,1.0,dot(v,head)/(radius*radius));
  float trail = rule(length(v)-radius,0.38*dpr) * fade * step(v.y*head.x,v.x*head.y);
  vec2 tick = abs(delta)*scale/dpr;
  float bracket = rule(max(tick.x,tick.y)-6.0,0.42*dpr)*smoothstep(2.1,3.6,min(tick.x,tick.y));
  return hue*(0.24*trail + 0.52*bracket + falloff(delta*scale/dpr/1.8) + 0.12*falloff(delta*59.0));
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}

vec3 dust(vec2 p, float t, float cells) {
  vec2 pos = p*cells;
  vec2 cell = floor(pos);
  float seed = hash(cell);
  vec2 q = fract(pos) - 0.5 - 0.29*vec2(sin(seed*60.0+t),cos(seed*193.0-t));
  float pulse = 0.65+0.35*sin(t*2.0+seed*21.0);
  // Keep each grain inside its cell, even when the small-screen lens
  // compresses the points around its edge.
  float radius = min(0.15,(0.4+0.68*seed)*cells*dpr/scale);
  float grain = falloff(q/radius)*(1.0-smoothstep(0.16,0.21,length(q)));
  return mix(ice,lime,fract(seed*37.0))*grain*pulse*smoothstep(0.3,0.91,seed);
}

// A soft union allows a contour to divide and rejoin without a jump.
float merge(float a, float b, float width) {
  float h = max(0.0, 1.0-abs(a-b)/width);
  return min(a,b)-0.25*width*h*h;
}

float section(vec2 p, float t) {
  vec2 q = turn(-0.68+0.12*sin(t*0.31))*p;
  q += 0.016*sin(q.yx*17.0+vec2(0.7,-0.49)*t);
  q += 0.006*sin(q*29.0+q.yx*13.0+vec2(-0.42,0.51)*t);
  q.y += 0.043*sin(9.0*q.x+0.53*sin(0.47*t));
  float span = 0.181+0.052*sin(0.44*t-0.7);
  float left = length((q+vec2(span,0.012))*vec2(0.93,1.19))-0.215;
  float right = length((q-vec2(span+0.027,0.012))*vec2(1.04,1.23))-0.168;
  return merge(left,right,0.14);
}

// Thin traces fan out unevenly like consecutive outlines from a time lapse.
float contours(float edge, float pitch, float opacity) {
  float u = edge/pitch;
  float gap = max(fwidth(u),0.0001);
  float d = abs(fract(u+0.5)-0.5) / gap;
  float line = clamp(0.5+0.36*dpr-d,0.0,0.84);
  return line*(1.0-smoothstep(0.33,0.85,gap))*opacity;
}

void main() {
  float t = clockTime;
  vec2 screen = (gl_FragCoord.xy-origin)*vec2(1,-1)/scale;
  vec2 delta = screen-probe;
  float reach = length(delta)*scale/dpr;
  float reveal = focus*(1.0-smoothstep(30.0,55.0,reach));
  float light = focus*falloff(delta*6.3);
  vec2 p = screen-delta*(0.18*reveal+0.19*light);
  vec2 drift = vec2(sin(t*0.28),cos(t*0.32))*0.028;
  // Keep the lens, dust and grid in screen space, not specimen space.
  vec2 specimen = p / vec2(spread,1.0);
  vec2 q = specimen-drift;
  float edge = section(q,t);
  float dist = abs(edge);
  float phase = 9.0*q.y + 5.0*q.x - t*0.52;
  float pulse = 0.5+0.5*cos(phase+edge*38.0);
  float zone = smoothstep(-0.32,0.24,q.x-q.y*0.42+0.09*sin(phase*0.72));
  vec3 hue = mix(lime,ice,zone);
  float pitch = 0.0145 + 0.006*sin(phase*0.53 + t*0.27);
  float band = exp(-dist*17.0);
  float trails = contours(edge,pitch,band);
  float rim = rule(edge,0.42*dpr);
  vec3 ink = hue * (trails*(0.18+0.49*pulse) + rim*(0.24+0.33*pulse)
    + band*0.031 + 0.073*exp(-dist*135.0))*(0.80+light);

  // Wider blue ghost of the previous boundary, with a slower phase.
  float ghost = section(q+vec2(-0.041,0.054),t-2.5);
  ink += mix(ice,cyan,pulse) * contours(ghost,0.023,0.21*exp(-abs(ghost)*23.0));
  float tissue = 1.0-smoothstep(-0.035,0.035,edge);
  float specks = 0.04+0.57*band+0.17*tissue;
  vec2 grains = p - drift * vec2(spread,1.0);
  ink += dust(grains,t*0.35,53.0)*specks + dust(p+drift,t*0.27,19.0)*0.44;
  ink += 0.033*hue*tissue;
  ink += reveal * (dust(grains,t*0.17,94.0)*(0.60+0.29*tissue)
    + cyan*contours(edge,0.007,0.28));

  vec2 grid = p*10.0/(1.0+0.31*p.y);
  vec2 cell = abs(fract(grid+0.5)-0.5)/max(fwidth(grid),vec2(0.0001));
  float lines = clamp(0.5+0.23*dpr-min(cell.x,cell.y),0.0,1.0);
  float crosses = rule(min(cell.x,cell.y),0.42*dpr)*(1.0-smoothstep(1.7,3.3,max(cell.x,cell.y)/dpr));
  ink += ice*(0.045*lines+0.20*crosses);
  ink += track(specimen,vec2(-0.19,-0.16),2.6+t*0.17,0.237,lime);
  ink += track(specimen,vec2(0.14,-0.19),4.9+t*0.19,0.32,ice);
  ink += track(specimen,vec2(-0.146,0.19),1.92+t*0.19,0.263,cyan);
  ink += track(specimen,vec2(0.23,0.10),0.46+t*0.14,0.205,lime);
  ink *= 1.0-smoothstep(0.39,0.55,length(screen/vec2(spread,1.0)));
  ink *= 1.0-smoothstep(0.37,0.45,abs(screen.y));
  outColour = vec4(ink,max(ink.r,max(ink.g,ink.b)));
}`;

function compile(gl, type, code) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  return shader;
}

// Keep the renderer independent of the page and of the input device.
export function createGPU(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true, depth: false, antialias: false, failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  const vert = compile(gl, gl.VERTEX_SHADER, vertex);
  const frag = compile(gl, gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message);
  }
  gl.useProgram(program);

  const locations = {};
  for (const name of ["origin", "scale", "dpr", "clockTime", "focus", "probe", "spread"]) {
    locations[name] = gl.getUniformLocation(program, name);
  }

  return (size, x, y, dpr, sampler) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(locations.origin, x*dpr, canvas.height-y*dpr);
    gl.uniform1f(locations.scale, size*dpr);
    gl.uniform1f(locations.spread, sampler.spread);
    gl.uniform1f(locations.dpr, dpr);
    gl.uniform1f(locations.clockTime, sampler.time);
    gl.uniform1f(locations.focus, sampler.strength);
    gl.uniform2f(locations.probe, sampler.x, sampler.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// When GPU rendering is unavailable, use the same drifting contour motif.
function drawCanvas(canvas, size, x, y, dpr, sampler) {
  const c = canvas.getContext("2d");
  const t = sampler.time;
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();
  c.scale(dpr,dpr);
  c.translate(x,y);
  c.scale(size,size);
  const yaw = -0.68+0.12*Math.sin(t*0.31);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const span = 0.181+0.052*Math.sin(0.44*t-0.7);
  for (const side of [-1,1]) {
    c.strokeStyle = c.fillStyle = side < 0 ? "#c8ff37" : "#689bff";
    for (let k=-6; k<=6; k++) {
      c.beginPath();
      for (let i=0; i<=128; i++) {
        const a = i*Math.PI/64;
        const r = (side<0 ? 0.213 : 0.173) + 0.010*Math.sin(4*a+0.41*t)
          + 0.007*Math.cos(7*a-t*0.21)+k*(0.014+0.005*Math.cos(2*a+t*0.26));
        const u = side*span+r*Math.cos(a);
        const v = 0.82*r*Math.sin(a)-0.043*Math.sin(9*u+0.53*Math.sin(0.47*t));
        const px = (u*cos-v*sin+0.028*Math.sin(t*0.28))*sampler.spread;
        const py = u*sin+v*cos+0.028*Math.cos(t*0.32);
        const dx = px-sampler.x, dy = py-sampler.y;
        const zoom = sampler.strength*0.38*Math.exp(-(dx*dx+dy*dy)*87);
        c.lineTo(px+dx*zoom,py+dy*zoom);
        if (i%17===0 && k%3===0) {
          c.globalAlpha = 0.38;
          c.fillRect(px+dx*zoom,py+dy*zoom,1.3/size,1.3/size);
        }
      }
      c.globalAlpha = k===0 ? 0.68 : 0.28*Math.exp(-Math.abs(k)*0.28);
      c.lineWidth = (k===0 ? 1.15 : 0.76)/size;
      c.stroke();
    }
  }
  c.restore();
}

const sample = createSampler();
export function drawField(canvas, size, mouseX, mouseY, inside, dt, x, y, dpr, gpu, spread) {
  const sampler = sample(mouseX/size,mouseY/size,inside,dt,spread);
  if (gpu) gpu(size,x,y,dpr,sampler);
  else drawCanvas(canvas,size,x,y,dpr,sampler);
}

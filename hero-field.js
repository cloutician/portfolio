// Contours | a continuous height field for the animated isolines.
const side = 161;
const vertexCount = side * side;
const spacing = 1.44 / (side - 1);
const levels = 44;

function hill(x, z, width, depth, slope) {
  return Math.exp(-(((x + z * slope) / width) ** 2 + (z / depth) ** 2));
}

// Warp the ground, not individual contours: neighbouring lines always follow
// the same ridges. The original elevations never change during interaction.
export function makeRelief() {
  const ground = new Float32Array(vertexCount);
  const pigment = new Float32Array(vertexCount);
  let highest = 0;
  for (let i = 0; i < vertexCount; i++) {
    const x = (i % side - (side - 1) / 2) * spacing;
    const z = (Math.floor(i / side) - (side - 1) / 2) * spacing;
    const u = x + 0.024 * Math.sin(15 * z + 7 * x) + 0.014 * Math.sin(23 * z - 11 * x)
      + 0.004 * Math.sin(51 * z + 20 * x);
    const v = z + 0.027 * Math.sin(11 * x + 2) + 0.011 * Math.cos(24 * x + 12 * z)
      + 0.005 * Math.cos(41 * x - 21 * z);
    const centre = hill(u + 0.04, v + 0.10, 0.164, 0.183, 0.37);
    const west = hill(u + 0.37, v - 0.006, 0.132, 0.161, -0.27);
    const east = hill(u - 0.345, v, 0.14, 0.18, -0.38);
    const base = hill(u, v, 0.46, 0.315, 0.08);
    const shoulder = hill(u - 0.085, v - 0.158, 0.156, 0.135, -0.75);
    const spur = hill(u + 0.19, v + 0.21, 0.178, 0.1, -0.56);
    const rim = Math.max(0, Math.min(1, (0.66 - Math.hypot(u, v * 1.14)) * 5));
    ground[i] = rim * (0.32 * base + 0.6 * centre + 0.12 * centre ** 5
      + 0.49 * west + 0.34 * east + 0.23 * shoulder + 0.16 * spur);
    pigment[i] = Math.min(1, Math.max(0, 0.76 + 0.5 * centre + 0.42 * shoulder
      - 0.82 * west - 0.54 * east - 2.6 * (u * u + v * v)));
    highest = Math.max(highest, ground[i]);
  }
  for (let i = 0; i < vertexCount; i++) ground[i] /= highest;
  return { ground, pigment };
}

let relief;
let elapsed = 0;
let strength = 0;
let focusX = 0, focusY = 0;

// x, depth, elevation and colour weight. Keep projection shared between the
// GPU and the fallback, even during rapid changes of direction.
const surface = new Float32Array(vertexCount * 4);

function initialiseSurface() {
  relief = makeRelief();
  for (let i = 0; i < vertexCount; i++) {
    surface[4 * i + 2] = relief.ground[i];
    surface[4 * i + 3] = relief.pigment[i];
  }
}

function project(dt, x, y, inside) {
  elapsed += dt;
  // Only the animation clock steers the camera. Project from the original
  // grid on every frame so the probe can never alter the rocking motion.
  const yaw = -0.36 + 0.135 * Math.sin(elapsed * 0.28);
  const tilt = 0.62;
  const lift = 0.39;
  const cosine = Math.cos(yaw) * spacing, sine = Math.sin(yaw) * spacing;
  const half = (side - 1) / 2;
  let k = 0;
  for (let v = -half; v <= half; v++) {
    for (let u = -half; u <= half; u++, k += 4) {
      surface[k] = u * cosine - v * sine;
      surface[k + 1] = u * sine + v * cosine;
    }
  }

  const reach = Math.max(0, Math.min(1, (0.76 - Math.hypot(x, y)) * 5));
  const active = inside ? reach : 0;
  const previous = strength;
  strength += (active - strength) * (1 - Math.exp(-dt * 10));
  if (strength < 0.0001) strength = 0;
  if (active) {
    focusX = x;
    focusY = y;
  }
  if (strength || previous) {
    for (let i = 0; i < vertexCount; i++) {
      const h = relief.ground[i];
      const dx = surface[4 * i] - focusX;
      const dy = surface[4 * i + 1] * tilt + 0.117 - h * lift - focusY;
      const falloff = Math.max(0, 1 - 13 * (dx * dx + dy * dy));
      surface[4 * i + 2] = h + (0.21 - 0.11 * h) * strength * falloff ** 3 * Math.min(1, h * 15);
    }
  }
  return { surface, tilt, lift, focusX, focusY, strength, scan: (elapsed * 0.116 + 0.47) % 1 * 1.62 - 0.81 };
}

// Each fragment measures its distance to the nearest elevation in physical
// pixels. Fade subpixel contours into the slope instead of letting them moiré.
const vertexSource = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 samplePoint;
uniform vec2 viewport, origin, view;
uniform float scale;
out vec4 terrain;
out vec2 plane, projected;
void main() {
  plane = (vec2(gl_VertexID % ${side}, gl_VertexID / ${side}) - ${(side-1)/2}.0) * ${spacing};
  projected = vec2(samplePoint.x, 0.117 + samplePoint.y * view.x - samplePoint.z * view.y);
  vec2 pixel = origin + projected * scale;
  gl_Position = vec4(pixel / viewport * vec2(2,-2) + vec2(-1,1), -samplePoint.y * 0.8, 1);
  terrain = samplePoint;
}`;

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
in vec4 terrain;
in vec2 plane, projected;
uniform vec3 probe;
uniform float scan, dpr;
out vec4 colour;

float band(float coord, float halfWidth) {
  return clamp(halfWidth + 0.5 - abs(coord), 0.0, 1.0);
}
void main() {
  vec2 offset = projected - probe.xy;
  float glow = probe.z * exp(-dot(offset, offset) * 80.0);
  float h = terrain.z;
  float level = h * ${levels}.0;
  float slope = max(0.00001, length(vec2(dFdx(level), dFdy(level))));
  float delta = abs(fract(level + 0.5) - 0.5);
  float major = 1.0 - step(0.5, mod(floor(level + 0.5), 5.0));
  float ink = band(delta / slope, dpr * (0.39 + major * 0.23 + 0.24 * glow));
  float density = smoothstep(0.24, 0.78, slope * dpr);
  ink = mix(ink, 0.32, density);
  float t = terrain.w;
  vec3 cyan = vec3(0.19,0.92,0.87);
  vec3 hue = mix(vec3(0.20,0.49,1.0), cyan, smoothstep(0.0,0.48,t));
  hue = mix(hue,vec3(0.76,1.0,0.14),smoothstep(0.45,0.85,t));
  hue = mix(hue,vec3(0.95,1.0,0.73),smoothstep(0.76,1.0,h) * 0.82);
  float blade = terrain.x + terrain.y * 0.55 - scan;
  float light = exp(-abs(blade) * 24.0);
  float trace = exp(-abs(blade) * 540.0);
  float fade = smoothstep(0.012,0.16,h);
  float lightness = 0.30 + 0.47 * sqrt(h) + 0.26 * major;
  float bloom = exp(-delta / slope / (2.5 * dpr));
  float line = ink * lightness + 0.075 * bloom;
  vec3 relief = vec3(plane, h * 0.39);
  vec3 normal = normalize(cross(dFdy(relief), dFdx(relief)));
  float shade = smoothstep(-0.5, 1.0, dot(normal,vec3(-0.74,-0.27,0.63)));
  vec3 fill = vec3(0.014,0.025,0.036) + hue * (0.016 + shade * (0.07 + h * 0.10));
  vec3 surface = fill + hue * ((0.54 + 0.46 * fade) * line * (0.74 + 0.43 * shade)
    + light * (0.10 + line * 0.6));
  surface += vec3(0.74,1.0,0.83) * trace * 0.52;
  surface += glow * (hue * (0.11 + 0.39 * bloom) + vec3(0.76,1.0,0.74) * 0.48 * ink);
  float opacity = smoothstep(0.009,0.055,h);

  vec2 grid = plane * 12.0;
  vec2 cell = abs(fract(grid + 0.5) - 0.5) / max(fwidth(grid), vec2(0.0001));
  float rule = band(min(cell.x,cell.y), 0.33 * dpr);
  float vertex = band(max(cell.x,cell.y), 0.94 * dpr);
  float edge = 1.0 - smoothstep(0.4,0.71,length(terrain.xy));
  float ticks = edge * ((0.20 * rule + 0.49 * vertex) * (1.0 + light + 1.7 * glow) + trace * 0.35);
  vec4 base = vec4(vec3(0.32,0.57,0.85) * ticks, ticks);
  colour = mix(base,vec4(surface,1.0),opacity);
}`;

// Join consecutive strips with degenerate triangles. One depth-tested draw
// hides the far side of the hills without CPU sorting or backface outlines.
export function terrainIndices() {
  const indices = new Uint16Array((side - 1) * 2 * side + (side - 2) * 2);
  let n = 0;
  for (let j = 0; j < side - 1; j++) {
    if (j) {
      indices[n] = indices[n - 1];
      indices[n + 1] = j * side;
      n += 2;
    }
    for (let i = 0; i < side; i++) {
      indices[n++] = j * side + i;
      indices[n++] = (j + 1) * side + i;
    }
  }
  return indices;
}

function compile(gl, type, code) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  return shader;
}

// Keep the renderer independent of the page and of the input device.
export function createGPU(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true, depth: true, antialias: false, failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  const vert = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const frag = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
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
  for (const name of ["viewport", "origin", "scale", "view", "scan", "dpr", "probe"]) {
    locations[name] = gl.getUniformLocation(program, name);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, surface.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const indices = terrainIndices();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);

  return function render(size, x, y, dpr, view) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(locations.viewport, canvas.width, canvas.height);
    gl.uniform2f(locations.origin, x * dpr, y * dpr);
    gl.uniform2f(locations.view, view.tilt, view.lift);
    gl.uniform3f(locations.probe, view.focusX, view.focusY, view.strength);
    gl.uniform1f(locations.scale, size * dpr);
    gl.uniform1f(locations.scan, view.scan);
    gl.uniform1f(locations.dpr, dpr);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, view.surface);
    gl.drawElements(gl.TRIANGLE_STRIP, indices.length, gl.UNSIGNED_SHORT, 0);
  };
}

// With WebGL disabled, trace the same elevation crossings on the CPU.
function drawMap(canvas, size, x, y, dpr, view) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.translate(x, y + 0.117 * size);
  const colors = ["#5097ff", "#4be9db", "#c8ff37"];
  const paths = colors.map(() => new Path2D());
  function triangle(a, b, c) {
    if (surface[a+2] > surface[b+2]) [a,b] = [b,a];
    if (surface[b+2] > surface[c+2]) [b,c] = [c,b];
    if (surface[a+2] > surface[b+2]) [a,b] = [b,a];
    const lo = surface[a+2], hi = surface[c+2];
    for (let k = Math.floor(lo * levels) + 1; k <= hi * levels; k++) {
      const h = k / levels;
      const p = h <= surface[b+2] ? a : b;
      const q = p === a ? b : c;
      const u = (h - lo) / (hi - lo);
      const v = (h - surface[p+2]) / (surface[q+2] - surface[p+2]);
      const path = paths[Math.round(surface[a+3] * 2)];
      const px = (1-u) * surface[a] + u * surface[c];
      const pz = (1-u) * surface[a+1] + u * surface[c+1];
      const qx = (1-v) * surface[p] + v * surface[q];
      const qz = (1-v) * surface[p+1] + v * surface[q+1];
      path.moveTo(px * size, (pz * view.tilt - h * view.lift) * size);
      path.lineTo(qx * size, (qz * view.tilt - h * view.lift) * size);
    }
  }
  for (let j = 0; j < side - 1; j++) {
    for (let i = 0; i < side - 1; i++) {
      const k = (j * side + i) * 4;
      const next = k + 4 * side;
      triangle(k, next, k+4);
      triangle(next, k+4, next+4);
    }
  }
  ctx.lineCap = "round";
  ctx.lineWidth = 0.85;
  ctx.globalAlpha = 0.65;
  paths.forEach((path,i) => {
    ctx.strokeStyle = colors[i];
    ctx.stroke(path);
  });
  if (view.strength > 0.01) {
    const u = view.focusX * size, v = (view.focusY - 0.117) * size;
    const light = ctx.createRadialGradient(u, v, 0, u, v, size * 0.18);
    light.addColorStop(0, "#eaffac");
    light.addColorStop(1, "#67ffdf00");
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = view.strength * 0.78;
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.3;
    paths.forEach(path => ctx.stroke(path));
  }
  ctx.restore();
}

export function drawField(canvas, size, mouseX, mouseY, inside, dt, x, y, dpr, gpu) {
  if (!relief) initialiseSurface();
  const view = project(dt, mouseX / size, mouseY / size, inside);
  if (gpu) gpu(size, x, y, dpr, view);
  else drawMap(canvas, size, x, y, dpr, view);
}

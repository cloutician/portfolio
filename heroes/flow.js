// A flexible sheet of fine strands. The sheet and the travelling particles
// share a set of displaced vertices, so they never slide apart on hover.
const count = 144;
const columns = count + 1;
const start = -0.65;
const span = 1.65;
const lines = 54;
const nodes = lines * columns;
const px = new Float32Array(nodes);
const py = new Float32Array(nodes);
const lift = new Float32Array(columns);
const fold = new Float32Array(columns);
const curl = new Float32Array(columns);

export function createWake(n) {
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const vx = new Float32Array(n);
  const vy = new Float32Array(n);
  let decay, sine, cosine;

  // Exact damped-spring step in seconds. Once the pointer leaves, each
  // strand relaxes from its actual position and velocity, even mid-sweep.
  function begin(dt) {
    decay = Math.exp(-9 * dt);
    sine = Math.sin(9 * dt);
    cosine = Math.cos(9 * dt);
  }

  function bend(i, dx, dy, falloff) {
    const tx = (dx - 0.48 * dy) * falloff;
    const ty = (dy + 0.48 * dx) * falloff;
    const sx = x[i] - tx;
    const sy = y[i] - ty;
    x[i] = tx + decay * (sx * cosine + (sx + vx[i]) * sine);
    y[i] = ty + decay * (sy * cosine + (sy + vy[i]) * sine);
    vx[i] = decay * (vx[i] * (cosine - sine) - 2 * sx * sine);
    vy[i] = decay * (vy[i] * (cosine - sine) - 2 * sy * sine);
  }
  return { x, y, begin, bend };
}

const wake = createWake(nodes);
let elapsed = 0;

function surface(width, height, mouseX, mouseY, inside, dt) {
  wake.begin(dt);
  const reach = Math.max(72, Math.min(164, height * 0.4));
  const inverseReach = 1 / (reach * reach);
  const shoulder = height * 0.33;
  const margin = height * 0.145;
  const t = elapsed;
  for (let j = 0; j <= count; j++) {
    const u = start + span * j / count;
    const phase = 6.4 * u - 0.46 * t + 0.45 * Math.sin(0.83 * t + 2 * u);
    lift[j] = -0.23 * u - 0.108 * Math.sin(phase + 0.28)
      + 0.046 * Math.sin(11 * u - 0.53 * t);
    fold[j] = 0.185 * Math.sin(phase - 0.88) + 0.077 * Math.sin(3.1 * u + t * 0.52);
    curl[j] = 0.145 * Math.cos(phase + 0.39 * Math.cos(t * 0.43));
  }

  for (let row = 0; row < lines; row++) {
    const v = 2 * row / (lines - 1) - 1;
    const twist = Math.sin(2.9 * v + t * 0.31);
    const skew = Math.sin(v * 4.3 - t * 0.36);
    for (let j = 0; j <= count; j++) {
      const i = row * columns + j;
      const u = start + span * j / count;
      const x = u * width;
      const y = height * (lift[j] + v * fold[j] + curl[j] * twist
        + 0.036 * skew * Math.sin(u * 9 + v * 1.6 + t * 0.5));
      const dx = x - mouseX, dy = y - mouseY;
      const f = inside ? Math.max(0, 1 - (dx * dx + dy * dy) * inverseReach) : 0;
      // Leave enough spacing that the outer strands don't fold back over
      // one another, and ease tall crests away from the header and copy.
      wake.bend(i, dx, dy, f * f * 1.08);
      px[i] = x + wake.x[i];
      const displaced = y + wake.y[i];
      const extra = Math.abs(displaced) - shoulder;
      py[i] = extra <= 0 ? displaced
        : Math.sign(displaced) * (shoulder + margin * extra / (margin + extra));
    }
  }
}

function tint(ctx, width, colour) {
  const ink = ctx.createLinearGradient(-0.58 * width, 0, 0.97 * width, 0);
  ink.addColorStop(0, colour + "00");
  ink.addColorStop(0.18, colour + "a3");
  ink.addColorStop(0.43, colour);
  ink.addColorStop(0.68, colour + "d5");
  ink.addColorStop(1, colour + "00");
  return ink;
}

function drawSilk(ctx, width) {
  const ice = tint(ctx, width, "#4497ff");
  const mint = tint(ctx, width, "#50ebbb");
  const lime = tint(ctx, width, "#c8ff37");
  for (let row = 0; row < lines; row++) {
    const first = row * columns;
    ctx.beginPath();
    ctx.moveTo(px[first], py[first]);
    for (let j = first + 1; j < first + columns; j++) ctx.lineTo(px[j], py[j]);
    ctx.strokeStyle = row < 15 ? ice : row < 22 ? mint : lime;
    ctx.globalAlpha = row % 9 === 3 ? 0.48 : 0.16;
    ctx.lineWidth = row % 9 === 3 ? 1.05 : 0.7;
    ctx.stroke();
    if (row % 6 === 2) {
      ctx.globalAlpha = 0.032;
      ctx.lineWidth = 17;
      ctx.stroke();
    }
  }
}

// Seed once so a resize doesn't reshuffle the dust.
function makeDust() {
  let seed = 913;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: 1950 }, () => {
    const row = Math.floor(rand() * lines);
    const side = rand() * 2 - 1;
    return {
      first: row * columns,
      offset: rand(),
      speed: 0.014 + rand() * 0.052,
      spread: side ** 5,
      size: 0.65 + rand() ** 3 * 1.65,
      colour: row < 15 ? "#80cfff" : row < 22 ? "#79ffdd" : "#ddff73",
    };
  });
}
const dust = makeDust();

function drawDust(ctx, width, height, motes) {
  let used = 0;
  const limit = width < 420 ? 1080 : dust.length;
  for (let k = 0; k < limit; k++) {
    const p = dust[k];
    const column = count * ((p.offset + elapsed * p.speed) % 1);
    const i = p.first + Math.floor(column);
    const mix = column % 1;
    const x = px[i] + mix * (px[i + 1] - px[i]);
    const y = py[i] + mix * (py[i + 1] - py[i])
      + p.spread * height * (0.24 + 0.1 * Math.sin(0.45 * elapsed + column * 0.1));
    const edge = Math.min(1, (x / width + 0.57) * 4, (0.92 - x / width) * 3, (0.5 - Math.abs(y) / height) * 6);
    if (edge <= 0) continue;
    const energy = Math.min(1, (wake.x[i] ** 2 + wake.y[i] ** 2) / 850);
    const size = p.size * (1 + 0.55 * energy);
    const alpha = edge * (0.34 + 0.32 * Math.sin(elapsed * 1.3 + k) + 0.34 * energy)
      * (1 - 0.67 * Math.abs(p.spread));
    if (motes) {
      motes[used++] = x;
      motes[used++] = y;
      motes[used++] = size;
      motes[used++] = alpha;
      motes[used++] = p.first < 15 * columns ? 0 : p.first < 22 * columns ? 1 : 2;
    } else {
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = alpha;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
  return used;
}

export function drawField(canvas, width, height, mouseX, mouseY, inside, dt, x, y, dpr, gpu) {
  elapsed += dt;
  surface(width, height, mouseX, mouseY, inside, dt);
  if (gpu) return gpu(width, height, x, y, dpr);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  drawSilk(ctx, width);
  drawDust(ctx, width, height);
  ctx.restore();
}

// One instanced strip per strand. Adjacent samples give the screen-space
// normal at each joint. The particle pass uses one four-vertex quad per mote.
const vertexSource = `#version 300 es
precision highp float;
uniform highp sampler2D positions;
uniform vec2 viewport;
uniform vec2 origin;
uniform float width;
uniform float dpr;
uniform int pass;
layout(location = 0) in vec4 mote;
layout(location = 1) in float tint;
out vec4 ink;
out vec2 distancePx;
flat out vec2 halfSize;

vec2 point(int column, int row) {
  int last = textureSize(positions, 0).x - 1;
  return texelFetch(positions, ivec2(clamp(column, 0, last), row), 0).rg;
}

void main() {
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec2 p;
  if (pass == 2) {
    halfSize = vec2(0.5 * dpr * mote.z);
    distancePx = vec2(side, gl_VertexID < 2 ? -1.0 : 1.0) * (halfSize + 0.5);
    p = mote.xy * dpr + distancePx;
    vec3 rgb = tint < 1.0 ? vec3(128,207,255) : tint < 2.0 ? vec3(121,255,221) : vec3(221,255,115);
    ink = vec4(rgb / 255.0, mote.w);
  } else {
    bool glow = pass == 1;
    int row = glow ? gl_InstanceID * 6 + 2 : gl_InstanceID;
    int column = gl_VertexID / 2;
    vec2 centre = point(column, row);
    vec2 tangent = point(column + 1, row) - point(column - 1, row);
    vec2 normal = vec2(-tangent.y, tangent.x) / max(length(tangent), 0.0001);
    bool accent = row % 9 == 3;
    float stroke = glow ? 17.0 : accent ? 1.05 : 0.7;
    halfSize = vec2(0.5 * stroke * dpr, 1.0);
    distancePx = vec2(side * (halfSize.x + 0.5), 0.0);
    p = centre * dpr + normal * distancePx.x;
    vec3 rgb = row < 15 ? vec3(68,151,255) : row < 22 ? vec3(80,235,187) : vec3(200,255,55);
    float u = clamp((centre.x / width + 0.58) / 1.55, 0.0, 1.0);
    float fade = 0.639 * clamp(u / 0.18, 0.0, 1.0)
               + 0.361 * clamp((u - 0.18) / 0.25, 0.0, 1.0)
               - 0.165 * clamp((u - 0.43) / 0.25, 0.0, 1.0)
               - 0.835 * clamp((u - 0.68) / 0.32, 0.0, 1.0);
    ink = vec4(rgb / 255.0, fade * (glow ? 0.032 : accent ? 0.48 : 0.16));
  }
  gl_Position = vec4((p + origin * dpr) / viewport * vec2(2,-2) + vec2(-1,1), 0, 1);
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec4 ink;
in vec2 distancePx;
flat in vec2 halfSize;
out vec4 colour;
void main() {
  // Fractional pixel coverage keeps even subpixel filaments visible.
  vec2 coverage = clamp(halfSize + 0.5 - abs(distancePx), vec2(0), min(vec2(1), 2.0 * halfSize));
  float a = ink.a * coverage.x * coverage.y;
  colour = vec4(ink.rgb * a, a);
}`;

function compile(gl, type, code) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  return shader;
}

// The same simulation feeds Canvas 2D when accelerated WebGL is unavailable.
export function createGPU(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true, depth: false, antialias: false, failIfMajorPerformanceCaveat: true,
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
  const viewport = gl.getUniformLocation(program, "viewport");
  const origin = gl.getUniformLocation(program, "origin");
  const ratio = gl.getUniformLocation(program, "dpr");
  const extent = gl.getUniformLocation(program, "width");
  const pass = gl.getUniformLocation(program, "pass");

  const coords = new Float32Array(nodes * 2);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, columns, lines);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const motes = new Float32Array(dust.length * 5);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, motes.byteLength, gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  for (let index = 0; index <= 1; index++) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribDivisor(index, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  return function render(width, height, x, y, dpr) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(viewport, canvas.width, canvas.height);
    gl.uniform2f(origin, x, y);
    gl.uniform1f(ratio, dpr);
    gl.uniform1f(extent, width);
    for (let i = 0; i < nodes; i++) {
      coords[i * 2] = px[i];
      coords[i * 2 + 1] = py[i];
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, lines, gl.RG, gl.FLOAT, coords);
    const used = drawDust(null, width, height, motes);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, motes, 0, used);
    gl.uniform1i(pass, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, columns * 2, lines);
    gl.uniform1i(pass, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, columns * 2, lines / 6);
    gl.uniform1i(pass, 2);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / 5);
  };
}

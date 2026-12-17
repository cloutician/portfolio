import test from "node:test";
import assert from "node:assert/strict";
import { drawField, makeRelief, terrainIndices } from "../hero-field.js";

test("the terrain turns left and right at fixed tilt and height, independently of the probe", async () => {
  // Run a second, untouched instance on the same clock.
  const idle = await import("../hero-field.js?idle");
  let view, reference;
  const sample = (inside, x, y) => {
    idle.drawField(null, 500, 0, 0, false, 1 / 60, 250, 250, 1,
      (size, cx, cy, dpr, frame) => { reference = frame; });
    drawField(null, 500, x, y, inside, 1 / 60, 250, 250, 1,
      (size, cx, cy, dpr, frame) => { view = frame; });
  };
  sample(false, 0, 0);
  const initialX = view.surface[0];
  for (let i = 1; i <= 90; i++) {
    sample(i <= 30, i <= 30 ? 120 : -500, i <= 30 ? 80 : 500);
    assert.equal(view.tilt, 0.62);
    assert.equal(view.lift, 0.39);
    assert.equal(view.surface[0], reference.surface[0]);
    assert.equal(view.surface[1], reference.surface[1]);
    assert.equal(view.focusX, 0.24);
    assert.equal(view.focusY, 0.16);
    if (i === 30) {
      assert.ok(view.strength > 0.95);
      let maxLift = 0;
      const base = reference.surface;
      for (let j = 0; j < base.length; j += 4) {
        assert.equal(view.surface[j], base[j]);
        assert.equal(view.surface[j + 1], base[j + 1]);
        const distance = Math.hypot(base[j] - view.focusX,
          base[j + 1] * view.tilt + 0.117 - base[j + 2] * view.lift - view.focusY);
        const rise = view.surface[j + 2] - base[j + 2];
        if (distance > 0.28) assert.equal(rise, 0);
        maxLift = Math.max(maxLift, rise);
      }
      assert.ok(maxLift > 0.08);
    }
    if (i === 31) assert.ok(view.strength > 0.75 && view.strength < 0.95);
  }
  assert.equal(view.strength, 0);
  assert.notEqual(view.surface[0], initialX);
  assert.deepEqual(view.surface, reference.surface);
});

test("the terrain has three distinct peaks and bounded elevation and colour", () => {
  const { ground, pigment } = makeRelief();
  const width = Math.sqrt(ground.length);
  assert.ok(ground.every(h => h >= 0 && h <= 1));
  assert.ok(pigment.every(weight => weight >= 0 && weight <= 1));
  const neighbours = [-width-1, -width, -width+1, -1, 1, width-1, width, width+1];
  const peaks = ground.filter((h, i) => h > 0.5 && neighbours.every(d => h > ground[i+d]));
  assert.equal(peaks.length, 3);
  assert.equal(Math.max(...peaks), 1);
});

test("the terrain strip covers each cell without connecting across row boundaries", () => {
  const indices = terrainIndices();
  const width = Math.sqrt(makeRelief().ground.length);
  let triangles = 0;
  for (let i = 2; i < indices.length; i++) {
    const a = indices[i - 2], b = indices[i - 1], c = indices[i];
    if (a === b || a === c || b === c) continue;
    assert.equal(Math.max(a,b,c) - Math.min(a,b,c), width);
    triangles++;
  }
  assert.equal(triangles, 2 * (width - 1) ** 2);
});

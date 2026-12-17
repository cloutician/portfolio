import test from "node:test";
import assert from "node:assert/strict";
import { createWake } from "../heroes/flow.js";

test("a passing pointer bends nearby strands, then leaves a short fading wake", () => {
  const wake = createWake(2);
  const frame = () => wake.begin(1 / 60);
  for (let i = 0; i < 12; i++) {
    frame();
    wake.bend(0, 30, 0, 0.8);
    wake.bend(1, 250, 0, 0);
  }
  assert.ok(wake.x[0] > 10 && wake.y[0] > 0);
  assert.equal(wake.x[1], 0);
  assert.equal(wake.y[1], 0);
  frame();
  wake.bend(0, 30, 0, 0);
  assert.ok(wake.x[0] > 10);
  for (let i = 0; i < 60; i++) {
    frame();
    wake.bend(0, 0, 0, 0);
  }
  assert.ok(Math.hypot(wake.x[0], wake.y[0]) < 0.01);
});

test("the wake follows the same motion at 60 and 120 Hz, including mid-drag reversals", () => {
  const slow = createWake(1);
  const fast = createWake(1);
  for (let i = 0; i < 45; i++) {
    const x = i < 8 ? 20 : -30;
    slow.begin(1 / 60);
    slow.bend(0, x, 10, 0.7);
    fast.begin(1 / 120);
    fast.bend(0, x, 10, 0.7);
    fast.bend(0, x, 10, 0.7);
    assert.ok(Math.abs(slow.x[0] - fast.x[0]) < 0.0001);
    assert.ok(Math.abs(slow.y[0] - fast.y[0]) < 0.0001);
  }
});

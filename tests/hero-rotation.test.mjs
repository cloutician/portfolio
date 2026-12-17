import test from "node:test";
import assert from "node:assert/strict";
import { scheduledHeroIndex, heroes, heroFrame, heroPixelRatio } from "../hero-rotation.js";
import { createSampler } from "../hero-specimen.js";

test("Glyph and Connectome resolve fine details within a canvas pixel budget", () => {
  assert.equal(heroPixelRatio("connectome", 4, 280, 151), 4);
  assert.equal(heroPixelRatio("connectome", 4, 500, 500), Math.sqrt(10));
  assert.equal(heroPixelRatio("glyph", 3.75, 384, 268), 3.75);
  assert.equal(heroPixelRatio("glyph", 3.75, 412, 367), 3.75);
  assert.equal(heroPixelRatio("glyph", 1.5, 384, 268), 1.5);
  assert.equal(heroPixelRatio("glyph", 4, 500, 500), Math.sqrt(10));
  assert.equal(heroPixelRatio("glyph", 4, 1000, 1000), 2);
  assert.equal(heroPixelRatio("lenses-iii", 3.75, 384, 268), 2);
});

test("Connectome stays between the toolbar and job title on short and tall phones", () => {
  for (const [width, height, space] of [[320, 240, 111], [360, 240, 151], [390, 338, 338], [615, 344, 207]]) {
    const frame = heroFrame("connectome", width * 0.9, height, width, space);
    const centre = height / 2 + frame.offsetY;
    assert.equal(centre, space / 2);
    assert.ok(centre - frame.top >= 0 && centre + frame.bottom <= space);
    assert.ok(frame.size * 0.27 <= frame.top, "leave room for the rotating lobes");
    assert.ok(frame.size >= Math.min(width * 0.9, space * 1.7));
  }
});

test("stacked artwork clears the header and fits before the intro copy", () => {
  for (const [id, rise, drop] of [["glyph", 0.29, 0.41], ["contours-ii", 0.39, 0.43], ["lenses-iii", 0.39, 0.36]]) {
    for (const [width, height, space] of [[615, 344, 211], [390, 338, 338], [768, 456, 456]]) {
      const frame = heroFrame(id, width * 0.9, height, width, space);
      const centre = height / 2 + frame.offsetY;
      assert.equal(frame.offsetX, 0);
      assert.ok(centre - frame.size * rise >= 11.9);
      assert.ok(centre + frame.size * drop <= space);
    }
  }
});

test("Traces limits horizontal stretch and clears the intro", () => {
  for (const [width, height, space] of [[615, 344, 211], [390, 338, 338], [768, 456, 456]]) {
    const frame = heroFrame("traces", width * 0.9, height, width, space);
    const centre = height / 2 + frame.offsetY;
    assert.ok(centre - frame.size * 0.45 >= 0);
    assert.ok(centre + frame.size * 0.45 <= space);
    assert.ok(frame.spread >= 1 && frame.spread <= 1.20 + Number.EPSILON);
  }
  const sample = createSampler();
  const { spread } = heroFrame("traces", 554, 344, 615, 211);
  const probe = sample(0.45 * spread, 0, true, 0.5, spread);
  assert.ok(probe.strength > 0.99);
  assert.equal(probe.x, 0.45 * spread);
});

test("room above the text does not affect desktop or other heroes", () => {
  for (const { id } of heroes) {
    assert.deepEqual(heroFrame(id, 538, 668, 1280, 0), heroFrame(id, 538, 668, 1280));
    if (id === "flow-gpu") {
      assert.deepEqual(heroFrame(id, 554, 344, 615, 211), heroFrame(id, 554, 344, 615));
    }
  }
});

test("six ten-minute slots complete a cycle each hour, including at midnight", () => {
  const slots = Array.from({ length: 7 }, (_, i) =>
    heroes[scheduledHeroIndex(Date.UTC(2026, 11, 31, 23, i * 10))].id);
  assert.deepEqual(slots, [
    "connectome", "glyph", "lenses-iii", "contours-ii", "flow-gpu", "traces", "connectome",
  ]);
});

test("the hero changes only at ten-minute boundaries, even when London changes clocks", () => {
  for (const boundary of ["2026-03-29T01:00:00Z", "2026-10-25T01:00:00Z", "2026-12-17T11:30:00Z"]) {
    const t = Date.parse(boundary);
    assert.equal(scheduledHeroIndex(t), (scheduledHeroIndex(t - 1) + 1) % heroes.length);
    assert.equal(scheduledHeroIndex(t), scheduledHeroIndex(t + 599_999));
  }
});

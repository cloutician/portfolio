import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Selected projects shares the Languages & tools font size without mobile overrides', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const shared = css.match(/\.section-heading h2,\s*\.toolkit-heading h2\s*\{([^}]+)\}/);
  assert.ok(shared, 'Both headings must share one sizing rule');
  assert.match(shared[1], /font-size:\s*clamp\(2\.25rem, 4\.5vw, 4rem\)/);
  for (const rule of css.replace(shared[0], '').matchAll(/(?:^|\n)\s*\.(?:section|toolkit)-heading h2\s*\{([^}]+)\}/g)) {
    assert.doesNotMatch(rule[1], /font-size\s*:/, 'Individual or mobile rules must not override the shared size');
  }
});

test('Selected projects words wrap naturally rather than forcing separate lines', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.scramble-word\s*\{\s*display:\s*inline;/);
  assert.doesNotMatch(css, /#work-title\s+\.scramble-word\s*\{[^}]*display:\s*block/);
});

test('the contact heading uses the smaller section-heading scale', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const contact = css.match(/\.contact-section h2\s*\{([^}]+)\}/)?.[1];
  assert.match(contact, /font-size:\s*clamp\(2\.25rem, 4\.5vw, 4rem\)/);
});

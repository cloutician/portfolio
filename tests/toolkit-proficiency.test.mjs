import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const toolkit = html.slice(html.indexOf('<div class="toolkit-grid">'), html.indexOf('<section class="contact-section"'));

test('all toolkit proficiency colours match the supplied ratings, including Qt and Qt Creator', () => {
  const expected = {
    d: ['C++', 'Python', 'TensorFlow', 'OpenCV', 'Three.js', 'NumPy', 'Jupyter', 'AWS', 'Codex', 'JavaScript'],
    s: ['Kotlin', 'TypeScript', 'Java', 'SQL', 'scikit-learn', 'ONNX Runtime', 'Android', 'Node.js', 'pandas', 'Docker', 'PostgreSQL', 'Git', 'Android Studio', 'Cursor', 'Qt', 'Qt Creator', 'ilastik'],
    y: ['C#', 'PyTorch', 'Jetpack Compose', 'React', 'Matplotlib', 'CellProfiler', 'Google Cloud', 'Linux', 'Apache Spark', 'CMake', 'Unity'],
    r: ['CUDA', 'Fiji / ImageJ', 'Claude'],
  };
  const entries = [...toolkit.matchAll(/<li data-proficiency="([dsyr])">[\s\S]*?<\/li>/g)];
  assert.equal(entries.length, 41);
  assert.equal((toolkit.match(/<li\b/g) || []).length, entries.length, 'Every toolkit entry must have a rating');
  for (const [rating, names] of Object.entries(expected)) {
    const actual = entries.filter(match => match[1] === rating).map(match => match[0].match(/>([^<>]+)<\/li>$/)[1]);
    assert.deepEqual(actual.sort(), [...names].sort());
  }
});

test('Unity belongs to Development tools and has a local scalable icon', () => {
  const developmentTools = toolkit.slice(toolkit.indexOf('Development tools</h3>'));
  assert.match(developmentTools, /<li data-proficiency="y"><img src="\/assets\/toolkit\/unity\.svg"[^>]+>Unity<\/li>/);
  const icon = readFileSync(new URL('../public/assets/toolkit/unity.svg', import.meta.url), 'utf8');
  assert.match(icon, /viewBox="0 0 128 128"/);
});

test('the toolkit and legend share the approved palette and retain hover timing', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const colours = [...css.matchAll(/\.toolkit-tools > li\[data-proficiency="([dsyr])"\],\s*#toolkit-levels \[data-proficiency="\1"\]\s*\{\s*--toolkit-hover-background:\s*(#[\da-f]{6});/gi)];
  assert.deepEqual(Object.fromEntries(colours.map(([, rating, hex]) => [rating, hex.toUpperCase()])), {
    d: '#98DAB6', s: '#D8F5B6', y: '#FDE09A', r: '#FFBBB2',
  });
  const resting = css.match(/\.toolkit-tools > li \{([^}]+)\}/)[1];
  assert.match(resting, /transition: border-color 180ms ease, background-color 180ms ease/);
  assert.match(css, /\.toolkit-tools > li:hover \{[^}]+background: var\(--toolkit-hover-background\)/);
});

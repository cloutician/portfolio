// Keep each scene in its own chunk. The archive isn't part of the site.
export const heroes = [
  { id: "connectome", load: () => import("./heroes/connectome.js") },
  { id: "glyph", load: () => import("./heroes/glyph.js") },
  { id: "lenses-iii", load: () => import("./heroes/lenses-iii.js") },
  { id: "contours-ii", load: () => import("./hero-field.js") },
  { id: "flow-gpu", load: () => import("./heroes/flow.js") },
  { id: "traces", load: () => import("./hero-specimen.js") },
];

const heroIntervalMs = 10 * 60 * 1000;

export function scheduledHeroIndex(now = Date.now()) {
  return Math.floor(now / heroIntervalMs) % heroes.length;
}

// Resolve fine circuitry and fibres at phone density. Limit larger canvases
// to 2.5 megapixels without reducing the original 2x quality.
export function heroPixelRatio(id, pixelRatio, width, height) {
  if ((id !== "glyph" && id !== "connectome") || pixelRatio <= 2) return Math.min(pixelRatio, 2);
  return Math.min(pixelRatio, 4, Math.max(2, Math.sqrt(2_500_000 / (width * height))));
}

// The field can extend behind the heading. Fit the solid parts into the
// space above it, leaving only the outer traces and glow in the margins.
function stackedFrame(w, h, space, size, { rise, drop, inset = 12, edge, top = edge, bottom = edge }) {
  const artHeight = size * (rise + drop);
  const gap = Math.max(inset, (space - artHeight) * 0.34);
  const offsetY = gap + size * rise - h / 2;
  const offsetX = Math.max(0, Math.min(w / 2 - size * edge, (artHeight - space) * 1.6));
  return { size, offsetX, offsetY, left: size * edge, right: size * edge,
    top: size * top, bottom: size * bottom };
}

// Allocate only the visible part of each scene, including its faded edges.
export function heroFrame(id, w, h, width, spaceAboveCopy = h) {
  const stacked = w > width * 0.6;
  if (stacked && id === "connectome") {
    // The brain spans about half the specimen square vertically. Centre it
    // in the clear row, not the taller interaction field behind the heading.
    const space = Math.max(1, spaceAboveCopy);
    const size = Math.min(w * 1.02, space * 1.74);
    const edge = Math.min(size * 0.46, space / 2);
    return {
      size, offsetX: 0, offsetY: (space - h) / 2,
      left: size * 0.53, right: size * 0.53, top: edge, bottom: edge,
    };
  }
  if (id === "traces") {
    const room = stacked ? Math.max(spaceAboveCopy, Math.min(h * 0.54, w * 0.41)) : h;
    const shift = stacked ? Math.min(w * 0.25, (room - spaceAboveCopy) * 1.5) : 0;
    const size = Math.min(w * 1.13, room * 1.10);
    // Spread the specimen along the free axis without stretching the canvas.
    const span = Math.max(size, Math.min((w - 2 * shift) * 1.02, size * 1.20));
    return {
      size, spread: span / size, offsetX: stacked ? shift : w * 0.03, offsetY: (room - h) / 2,
      left: span * 0.55, right: span * 0.55, top: size * 0.46, bottom: size * 0.46,
    };
  }
  if (stacked && id === "glyph") {
    const size = Math.min(w * 1.05, Math.max(h * 0.70, spaceAboveCopy * 1.33));
    return stackedFrame(w, h, spaceAboveCopy, size,
      { rise: 0.29, drop: 0.41, inset: 14, edge: 0.52, top: 0.42 });
  }
  if (stacked && id === "lenses-iii") {
    const size = Math.min(w, h * 1.06, Math.max(h * 0.58, spaceAboveCopy * 1.16));
    return stackedFrame(w, h, spaceAboveCopy, size, { rise: 0.39, drop: 0.36, edge: 0.62 });
  }
  if (stacked && id === "contours-ii") {
    const size = Math.min(w * 0.79, Math.max(h * 0.60, spaceAboveCopy * 1.09));
    return stackedFrame(w, h, spaceAboveCopy, size,
      { rise: 0.39, drop: 0.43, edge: 0.73, top: 0.60, bottom: 0.66 });
  }
  if (id === "flow-gpu") {
    const height = Math.min(h * 0.91, w * 1.14);
    const edge = height / 2 + 10;
    return { size: w, height, left: w * 0.59 + 10, right: w * 0.98 + 10, top: edge, bottom: edge };
  }
  if (id === "contours-ii") {
    const size = Math.min(w * 0.875, h * 0.86);
    return { size, left: size * 0.73, right: size * 0.73, top: size * 0.60, bottom: size * 0.66 };
  }
  const size = Math.min(w, h) * 0.98;
  const edge = size * 0.62;
  return { size, left: edge, right: edge, top: edge, bottom: edge };
}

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

// Allocate only the visible part of each scene, including its faded edges.
export function heroFrame(id, w, h, width, spaceAboveCopy = h) {
  if (id === "traces") {
    const stacked = w > width * 0.6;
    const room = stacked ? Math.max(spaceAboveCopy, Math.min(h * 0.54, w * 0.41)) : h;
    const shift = stacked ? Math.min(w * 0.25, (room - spaceAboveCopy) * 1.5) : 0;
    const size = Math.min(w * 1.13, room * 1.10);
    // Spread the specimen along the free axis without stretching the canvas.
    const span = Math.max(size, Math.min((w - 2 * shift) * 1.06, size * 1.82));
    return {
      size, spread: span / size, offsetX: stacked ? shift : w * 0.03, offsetY: (room - h) / 2,
      left: span * 0.55, right: span * 0.55, top: size * 0.46, bottom: size * 0.46,
    };
  }
  if ((id === "glyph" || id === "contours-ii") && w > width * 0.6) {
    // The stacked field can extend behind the text. Fit the visible artwork
    // above the copy, allowing the faint outer grid into the margins.
    const chip = id === "glyph";
    const size = chip
      ? Math.min(w * 1.04, Math.max(h * 0.65, spaceAboveCopy * 1.27))
      : Math.min(w * 0.79, Math.max(h * 0.60, spaceAboveCopy * 1.09));
    const artHeight = size * (chip ? 0.70 : 0.82);
    const inset = Math.max(chip ? 16 : 12, (spaceAboveCopy - artHeight) * 0.34);
    // The chip rises 29% above its origin, the fully warped summit 39%.
    const offsetY = inset + size * (chip ? 0.29 : 0.39) - h / 2;
    // In a very short window, use the space beside the first name.
    const edge = size * (chip ? 0.52 : 0.73);
    const offsetX = Math.max(0, Math.min(w / 2 - edge, (artHeight - spaceAboveCopy) * 1.6));
    return { size, offsetX, offsetY, left: edge, right: edge,
      top: size * (chip ? 0.42 : 0.60), bottom: size * (chip ? 0.52 : 0.66) };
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

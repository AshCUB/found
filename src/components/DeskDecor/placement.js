// Where the envelope sits on the screen (see .envelope in Envelope.css), as shares of the screen, so decorations can
// be kept clear of the letter resting on the desk.
export function envelopeArea({ width, height }) {
  const envelopeWidth = Math.min(0.7 * width, 420, 0.55 * height);
  const w = envelopeWidth / width;
  const h = (envelopeWidth * 356) / 515 / height;
  return { left: 0.5 - w / 2, top: 0.5 - h / 2, width: w, height: h };
}

// Keeps a decoration's center far enough from the desk's edges that the whole decoration stays on the desk, and
// outside the letter's area. `half` is half the decoration's size as shares of the desk ({ x, y }). If it's inside
// the letter, it's pushed out to the nearest side it fits on; if it fits on none, it goes to `fallback`.
export function placeOnDesk(position, half, envelope, fallback) {
  const clampAxis = (value, h) => (h >= 0.5 ? 0.5 : Math.min(1 - h, Math.max(h, value)));
  const clamp = ({ x, y }) => ({ x: clampAxis(x, half.x), y: clampAxis(y, half.y) });
  const blocked = {
    left: envelope.left - half.x,
    right: envelope.left + envelope.width + half.x,
    top: envelope.top - half.y,
    bottom: envelope.top + envelope.height + half.y,
  };
  const overlaps = ({ x, y }) => x > blocked.left && x < blocked.right && y > blocked.top && y < blocked.bottom;
  const clamped = clamp(position);
  if (!overlaps(clamped)) return clamped;
  const candidates = [
    { ...clamped, x: blocked.left },
    { ...clamped, x: blocked.right },
    { ...clamped, y: blocked.top },
    { ...clamped, y: blocked.bottom },
  ]
    .map(clamp)
    .filter((spot) => !overlaps(spot));
  const distance = (spot) => Math.hypot(spot.x - clamped.x, spot.y - clamped.y);
  return candidates.sort((a, b) => distance(a) - distance(b))[0] ?? fallback ?? clamped;
}

export const halfSizeOf = (element, desk) => ({ x: element.offsetWidth / 2 / desk.width, y: element.offsetHeight / 2 / desk.height });

// Where the envelope sits on the screen (see .envelope in Envelope.css), as shares of the screen, so decorations can
// be kept clear of the letter resting on the desk.
export function envelopeArea({ width, height }) {
  const envelopeWidth = Math.min(0.7 * width, 420, 0.55 * height);
  const w = envelopeWidth / width;
  const h = (envelopeWidth * 356) / 515 / height;
  return { left: 0.5 - w / 2, top: 0.5 - h / 2, width: w, height: h };
}

// Keeps a decoration's center far enough from the desk's edges that the whole decoration stays on the desk, and
// outside the blocked areas (the letter, the pages' paper). `half` is half the decoration's size as shares of a screen
// ({ x, y }); `blockers` is an area or a list of them ({ left, top, width, height }); `bounds` is the desk's
// [left, right] edge in screens (the desk can be wider than one screen). If it's inside a blocked area, it's pushed
// out to the nearest side it fits on; if it fits on none, it goes to `fallback`.
export function placeOnDesk(position, half, blockers, fallback, [minX, maxX] = [0, 1]) {
  const clampAxis = (value, h, lo, hi) => (h * 2 >= hi - lo ? (lo + hi) / 2 : Math.min(hi - h, Math.max(lo + h, value)));
  const clamp = ({ x, y }) => ({ x: clampAxis(x, half.x, minX, maxX), y: clampAxis(y, half.y, 0, 1) });
  const blocked = (Array.isArray(blockers) ? blockers : [blockers]).map((area) => ({
    left: area.left - half.x,
    right: area.left + area.width + half.x,
    top: area.top - half.y,
    bottom: area.top + area.height + half.y,
  }));
  const overlaps = ({ x, y }) => blocked.some((b) => x > b.left && x < b.right && y > b.top && y < b.bottom);
  const clamped = clamp(position);
  if (!overlaps(clamped)) return clamped;
  const candidates = blocked
    .flatMap((b) => [
      { ...clamped, x: b.left },
      { ...clamped, x: b.right },
      { ...clamped, y: b.top },
      { ...clamped, y: b.bottom },
    ])
    .map(clamp)
    .filter((spot) => !overlaps(spot));
  const distance = (spot) => Math.hypot(spot.x - clamped.x, spot.y - clamped.y);
  return candidates.sort((a, b) => distance(a) - distance(b))[0] ?? fallback ?? clamped;
}

export const halfSizeOf = (element, desk) => ({ x: element.offsetWidth / 2 / desk.width, y: element.offsetHeight / 2 / desk.height });

// Romer, the mascot, drawn on a sticky note on the user's desk. Images are made by `npm run import-romer`.
//
// Each seasonal outfit is worn during a window of dates each year. Whenever several windows overlap, the user can pick
// any of them (plus the plain Romers, available all year) in the desk editor; by default he wears the outfit whose
// window is shortest, so a holiday wins over its season. A pick only lasts while the default stays the same: once the
// default changes, Romer switches to the new one.

export const stickyNoteImage = (color) => `images/desk/sticky-notes/${color}.webp`;
export const romerImage = (outfit) => `images/desk/romer/${outfit}.webp`;

export const STICKY_NOTE_COLORS = ['yellow', 'green', 'pink', 'orange', 'purple', 'teal', 'white'].map((id) => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  image: stickyNoteImage(id),
}));

export const DEFAULT_NOTE_COLOR = 'green';

const day = (year, month, date) => new Date(year, month - 1, date);
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

// Gregorian Easter Sunday (anonymous Gregorian algorithm).
function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return day(year, month, ((h + l - 7 * m + 114) % 31) + 1);
}

// The first day of the lunar new year; extend when the table runs out.
const CHINESE_NEW_YEAR = {
  2025: [1, 29], 2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23],
  2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8], 2036: [1, 28], 2037: [2, 15], 2038: [2, 4],
  2039: [1, 24], 2040: [2, 12],
};

// The evening the first Hanukkah candle is lit; extend when the table runs out.
const HANUKKAH = {
  2025: [12, 14], 2026: [12, 4], 2027: [12, 24], 2028: [12, 12], 2029: [12, 1], 2030: [12, 20], 2031: [12, 9],
  2032: [11, 27], 2033: [12, 16], 2034: [12, 6], 2035: [12, 25], 2036: [12, 13], 2037: [12, 2], 2038: [12, 21],
  2039: [12, 11], 2040: [11, 29],
};

const fromTable = (table, year, before, after) => {
  const date = table[year] && day(year, ...table[year]);
  return date && [addDays(date, -before), addDays(date, after)];
};

// `window(year)` gives the [first, last] day (inclusive) the outfit is worn around that year, or null if it isn't.
// A window may run into the next year (e.g. winter).
const OUTFITS = [
  { id: 'new-years-2027', name: "New Year's", window: (y) => (y === 2026 ? [day(y, 12, 31), day(y + 1, 1, 7)] : null) },
  { id: 'winter-hat', name: 'Winter hat', window: (y) => [day(y, 12, 1), day(y + 1, 3, 0)] },
  { id: 'winter-earmuffs', name: 'Winter earmuffs', window: (y) => [day(y, 12, 1), day(y + 1, 3, 0)] },
  { id: 'chinese-new-year', name: 'Lunar New Year', window: (y) => fromTable(CHINESE_NEW_YEAR, y, 7, 14) },
  { id: 'valentines', name: "Valentine's Day", window: (y) => [day(y, 2, 1), day(y, 2, 14)] },
  { id: 'st-patricks', name: "St. Patrick's Day", window: (y) => [day(y, 3, 1), day(y, 3, 17)] },
  { id: 'spring', name: 'Spring', window: (y) => [day(y, 3, 1), day(y, 5, 31)] },
  { id: 'easter', name: 'Easter', window: (y) => [addDays(easter(y), -14), addDays(easter(y), 1)] },
  { id: 'pride', name: 'Pride Month', window: (y) => [day(y, 6, 1), day(y, 6, 30)] },
  { id: 'summer', name: 'Summer', window: (y) => [day(y, 6, 1), day(y, 8, 31)] },
  { id: 'fourth-of-july', name: 'Fourth of July', window: (y) => [day(y, 6, 27), day(y, 7, 5)] },
  { id: 'fall', name: 'Fall', window: (y) => [day(y, 9, 1), day(y, 11, 30)] },
  { id: 'halloween', name: 'Halloween', window: (y) => [day(y, 10, 1), day(y, 10, 31)] },
  { id: 'thanksgiving', name: 'Thanksgiving', window: (y) => [day(y, 11, 1), day(y, 11, 30)] },
  { id: 'hanukkah', name: 'Hanukkah', window: (y) => fromTable(HANUKKAH, y, 3, 8) },
  { id: 'christmas', name: 'Christmas', window: (y) => [day(y, 12, 1), day(y, 12, 26)] },
];

const PLAIN_OUTFITS = [
  { id: 'original', name: 'Classic' },
  { id: 'og-shirt', name: 'Found shirt' },
];

const withImage = (outfit) => ({ id: outfit.id, name: outfit.name, image: romerImage(outfit.id) });

// The window the outfit is being worn in on `date` (checking windows that started last year too), or null.
function activeWindow(outfit, date) {
  const today = day(date.getFullYear(), date.getMonth() + 1, date.getDate());
  for (const year of [today.getFullYear() - 1, today.getFullYear()]) {
    const window = outfit.window(year);
    if (window && today >= window[0] && today <= window[1]) return window;
  }
  return null;
}

// In-season outfits first (default first, then by date order), then the plain ones.
export function availableOutfits(date = new Date()) {
  const seasonal = OUTFITS.map((outfit) => ({ outfit, window: activeWindow(outfit, date) }))
    .filter(({ window }) => window)
    .sort((a, b) => a.window[1] - a.window[0] - (b.window[1] - b.window[0]))
    .map(({ outfit }) => withImage(outfit));
  return [...seasonal, ...PLAIN_OUTFITS.map(withImage)];
}

export const defaultOutfit = (date = new Date()) => availableOutfits(date)[0];

// Romer's outfit on `date` for a saved note: the user's pick if it's in season and the default hasn't changed since
// they picked it, otherwise the default.
export function resolveOutfit(saved, date = new Date()) {
  const fallback = defaultOutfit(date);
  const pick = availableOutfits(date).find((outfit) => outfit.id === saved?.outfit);
  return pick && saved?.outfitDefault === fallback.id ? pick : fallback;
}

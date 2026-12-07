// Desk Decor Data
// The user's desk (Desk tab) and the backdrop behind their envelope: a desk material photo with up to
// MAX_DECORATIONS decorations placed on it.
//
// The catalog (deskDecorCatalog.json) and images are generated from the desk decor source folder by
// `npm run import-desk-decor` (see scripts/import-desk-decor.mjs). Ids are saved to user accounts, so never change or
// reuse an existing id (removing an item is safe: desks that used it fall back gracefully).
//
// Materials are all free. Decorations cost points by tier (deskDecorTiers.js); free ones are owned by everyone, the
// rest once bought (Supabase checks purchases and saved desks against supabase/desk_decor_prices.sql).
import catalog from './deskDecorCatalog.json';
import { TIER_PRICES } from './deskDecorTiers';
import { DEFAULT_NOTE_COLOR, STICKY_NOTE_COLORS, defaultOutfit, resolveOutfit } from './romer';

// Desk photos fill the screen behind the envelope, so portrait images work best.
export const deskMaterials = catalog.materials.map(({ id, name }) => ({
  id,
  name,
  image: `images/desk/materials/${id}.webp`,
}));

export const DEFAULT_MATERIAL_ID = 'dark-wood';

// Transparent images, seen from above. `size` is how wide the decoration is drawn, as a share of the desk's shorter
// side (so it looks the same size on any screen).
export const deskDecorations = catalog.decorations.map(({ id, name, description, category, tier, size }) => ({
  id,
  name,
  description,
  category,
  image: `images/desk/decorations/${id}.webp`,
  size,
  price: TIER_PRICES[tier],
}));

export const MAX_DECORATIONS = 4;
const DEFAULT_DECORATION_SIZE = 0.3;

// The desk runs on under the pages beside home: the streak page to its left and the profile page to its right. x is
// measured in screens from home's left edge (home is 0-1, the streak page -1-0, the profile page 1-2), y as a share of
// the screen's height, so desks saved before the desk was widened stay on home.
export const DESK_SPAN = [-1, 2];
export const HOME_SPAN = [0, 1];

// Where newly added decorations go: the corners of the screen being looked at, clear of the envelope in the middle.
// Positions are the decoration's center as a share of the screen's width (x) and height (y).
const PLACEMENT_SPOTS = [
  { x: 0.26, y: 0.2 },
  { x: 0.74, y: 0.22 },
  { x: 0.25, y: 0.82 },
  { x: 0.75, y: 0.84 },
];

// Romer's sticky note is always on the desk (on home only) and doesn't count toward MAX_DECORATIONS.
export const STICKY_NOTE_ID = 'sticky-note';
export const STICKY_NOTE_SIZE = 0.26;
const DEFAULT_STICKY_NOTE = { x: 0.76, y: 0.56, r: 12 };

export const findDeskMaterial = (id) => deskMaterials.find((material) => material.id === id);
export const findDeskDecoration = (id) => deskDecorations.find((decoration) => decoration.id === id);
export const decorationSize = (decoration) => decoration.size ?? DEFAULT_DECORATION_SIZE;

// Whether the user can place the decoration: it's free or they bought it (`ownedIds`: bought decoration ids).
export const isDecorationOwned = (decoration, ownedIds = []) => decoration.price === 0 || ownedIds.includes(decoration.id);

const clampTo = ([lo, hi], value) => (Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : (lo + hi) / 2);
const clamp01 = (value) => clampTo(HOME_SPAN, value);

// An angle in degrees, kept within 0-360 (0 for desks saved before decorations could be turned).
export const normalizeRotation = (value) => (Number.isFinite(value) ? ((value % 360) + 360) % 360 : 0);

// Turns a saved desk (or null for a new user) into one that's safe to show: unknown materials fall back to the default,
// decorations no longer in the catalog, not owned (see isDecorationOwned) or repeated are dropped, positions are kept
// on the desk, and at most MAX_DECORATIONS are kept. Shape: { materialId, decorations: [{ id, x, y, r }], note }, where r
// is how far the decoration is turned clockwise, in degrees. `note` is Romer's sticky note:
// { x, y, r, color, outfit, outfitDefault }, with `outfit` resolved for `date` (see resolveOutfit) and `outfitDefault`
// the default outfit on that date, saved alongside the user's pick.
export function normalizeDeskSetup(saved, ownedIds = [], date = new Date()) {
  const materialId = findDeskMaterial(saved?.materialId) ? saved.materialId : DEFAULT_MATERIAL_ID;
  const seen = new Set();
  const owned = (id) => {
    const decoration = findDeskDecoration(id);
    return decoration && isDecorationOwned(decoration, ownedIds);
  };
  const decorations = (Array.isArray(saved?.decorations) ? saved.decorations : [])
    .filter((placed) => placed && owned(placed.id) && !seen.has(placed.id) && seen.add(placed.id))
    .slice(0, MAX_DECORATIONS)
    .map(({ id, x, y, r }) => ({ id, x: clampTo(DESK_SPAN, x), y: clamp01(y), r: normalizeRotation(r) }));
  const savedNote = saved?.note && typeof saved.note === 'object' ? saved.note : {};
  const position = { ...DEFAULT_STICKY_NOTE, ...savedNote };
  const note = {
    x: clamp01(position.x),
    y: clamp01(position.y),
    r: normalizeRotation(position.r),
    color: STICKY_NOTE_COLORS.some((color) => color.id === savedNote.color) ? savedNote.color : DEFAULT_NOTE_COLOR,
    outfit: resolveOutfit(savedNote, date).id,
    outfitDefault: defaultOutfit(date).id,
  };
  return { materialId, decorations, note };
}

// The first placement spot on the screen starting `offsetX` screens from home's left edge that isn't already near a
// placed decoration (or that screen's center if all are taken).
export function nextPlacementSpot(decorations, offsetX = 0) {
  const spots = PLACEMENT_SPOTS.map((spot) => ({ ...spot, x: spot.x + offsetX }));
  const taken = (spot) => decorations.some((placed) => Math.hypot(placed.x - spot.x, placed.y - spot.y) < 0.1);
  return spots.find((spot) => !taken(spot)) ?? { x: offsetX + 0.5, y: 0.5 };
}

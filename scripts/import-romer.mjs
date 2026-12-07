#!/usr/bin/env node

/**
 * Romer + sticky note importer
 * Usage: npm run import-romer -- "<Romer folder>" "<sticky note folder>"
 *
 * Writes public/images/desk/romer/<outfit id>.webp and public/images/desk/sticky-notes/<color id>.webp.
 * File names are matched with ROMER_FILES / NOTE_FILES below; add an entry there (and in src/data/romer.js) for new art.
 * Every Romer is cropped to the same box (the union of their drawings), so he stays the same size in every outfit.
 */

import { existsSync, mkdirSync, readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public/images/desk');
const ROMER_WIDTH = 480;
const NOTE_WIDTH = 480;

const ROMER_FILES = {
  original: /original/i,
  'og-shirt': /OG with shirt/i,
  'new-years-2027': /New Years 2027/i,
  'winter-hat': /winter 1/i,
  'winter-earmuffs': /winter 2/i,
  'chinese-new-year': /Chinese New Year/i,
  valentines: /Valentines/i,
  'st-patricks': /St\.? ?Patricks/i,
  spring: /Spring/i,
  easter: /Easter/i,
  pride: /Pride/i,
  summer: /Summer/i,
  'fourth-of-july': /4th o[df] July/i,
  fall: /Fall/i,
  halloween: /Halloween/i,
  thanksgiving: /thanksgiving/i,
  hanukkah: /Han+uk+ah/i,
  christmas: /Christmas/i,
};

const NOTE_FILES = {
  yellow: /^yellow/i,
  green: /^green/i,
  pink: /^pink/i,
  orange: /^orang/i,
  purple: /^purple/i,
  teal: /^teal/i,
  white: /^white/i,
};

const [romerDir, noteDir] = process.argv.slice(2);

function match(dir, patterns) {
  const files = readdirSync(dir).filter((file) => /\.(png|webp)$/i.test(file));
  return Object.entries(patterns).map(([id, pattern]) => {
    const found = files.filter((file) => pattern.test(file));
    if (found.length !== 1) throw new Error(`${id}: expected one file in ${dir} matching ${pattern}, found ${found.length}`);
    return { id, path: join(dir, found[0]) };
  });
}

// Bounding box of the non-transparent pixels.
async function contentBox(path) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 8) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  return { left, top, right, bottom, width: info.width, height: info.height };
}

async function main() {
  if (!romerDir || !noteDir || !existsSync(romerDir) || !existsSync(noteDir)) {
    console.error('Usage: npm run import-romer -- "<Romer folder>" "<sticky note folder>"');
    process.exit(1);
  }
  const romers = match(romerDir, ROMER_FILES);
  const notes = match(noteDir, NOTE_FILES);

  const boxes = await Promise.all(romers.map(({ path }) => contentBox(path)));
  const pad = 8;
  const union = {
    left: Math.max(0, Math.min(...boxes.map((b) => b.left)) - pad),
    top: Math.max(0, Math.min(...boxes.map((b) => b.top)) - pad),
    right: Math.min(boxes[0].width - 1, Math.max(...boxes.map((b) => b.right)) + pad),
    bottom: Math.min(boxes[0].height - 1, Math.max(...boxes.map((b) => b.bottom)) + pad),
  };
  const crop = { left: union.left, top: union.top, width: union.right - union.left + 1, height: union.bottom - union.top + 1 };

  mkdirSync(join(OUT_DIR, 'romer'), { recursive: true });
  mkdirSync(join(OUT_DIR, 'sticky-notes'), { recursive: true });
  for (const { id, path } of romers) {
    await sharp(path).extract(crop).resize({ width: ROMER_WIDTH }).webp({ quality: 90, alphaQuality: 100 }).toFile(join(OUT_DIR, 'romer', `${id}.webp`));
    console.log(`  ✓ romer/${id}.webp`);
  }
  for (const { id, path } of notes) {
    await sharp(path).resize({ width: NOTE_WIDTH }).webp({ quality: 90, alphaQuality: 100 }).toFile(join(OUT_DIR, 'sticky-notes', `${id}.webp`));
    console.log(`  ✓ sticky-notes/${id}.webp`);
  }
  console.log(`\nRomer crop: ${crop.width}x${crop.height} (aspect ${(crop.width / crop.height).toFixed(3)})`);
}

main().catch((err) => {
  console.error('Fatal error:', err.message ?? err);
  process.exit(1);
});

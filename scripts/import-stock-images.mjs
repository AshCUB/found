#!/usr/bin/env node

/**
 * Stock image importer
 * Replaces list item images with the user's licensed stock photos. The source folder holds one folder per list, with
 * one folder per item inside (named like the list / item; `_` stands in for an apostrophe), each holding the photo:
 *   <source>/<List name>/<Item name>/<photo>.jpeg
 * Each match is resized and saved as WebP over the item's image (`item.image`), and its credit in
 * src/data/imageCredits.json is updated. Folders that don't match a list or item are reported and skipped.
 *
 * Usage: npm run import-stock-images -- "<source folder>"            (dry run: only reports the matches)
 *        npm run import-stock-images -- "<source folder>" --write
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'fs';
import { basename, dirname, extname, join } from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { focusLists } from '../src/data/focusLists.js';

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const CREDITS_FILE = join(ROOT_DIR, 'src/data/imageCredits.json');
const MAX_WIDTH = 800;
const QUALITY = 75;
const PHOTO_TYPES = ['.jpeg', '.jpg', '.png', '.webp'];

const [source, ...flags] = process.argv.slice(2);
const write = flags.includes('--write');
if (!source) {
  console.error('Usage: npm run import-stock-images -- "<source folder>" [--write]');
  process.exit(1);
}

// Folder names that don't resemble their item's name: '<list folder>/<item folder>' -> item id.
const FOLDER_ITEMS = {
  'Spring/Blooming': 'something-blooming',
  'Fourth of July/Patriotic white': 'patriotic-outfit',
};

const normalize = (name) =>
  name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[_'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const withoutParens = (name) => normalize(name.replace(/\s*\(.*?\)/g, ''));

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

// The candidate whose name matches `folder`: exactly, then ignoring parentheses, then allowing small typos (and a
// plural "s"), then by one name starting with the other. Returns [candidate, how] or [].
function match(folder, candidates, nameOf) {
  const tests = [
    ['exact', (c) => normalize(nameOf(c)) === normalize(folder)],
    ['no parens', (c) => withoutParens(nameOf(c)) === withoutParens(folder)],
    ['typo', (c) => distance(withoutParens(nameOf(c)), withoutParens(folder)) <= 2],
    ['prefix', (c) => {
      const [a, b] = [withoutParens(nameOf(c)), withoutParens(folder)];
      return a.startsWith(b) || b.startsWith(a);
    }],
  ];
  for (const [how, test] of tests) {
    const found = candidates.filter(test);
    if (found.length === 1) return [found[0], how];
  }
  return [];
}

const folders = (dir) => readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory());
// The photo in an item folder: the first JPEG (by name), else the first other image. Duplicates are reported.
function photoIn(dir) {
  const photos = readdirSync(dir)
    .filter((name) => PHOTO_TYPES.includes(extname(name).toLowerCase()))
    .sort((a, b) => PHOTO_TYPES.indexOf(extname(a).toLowerCase()) - PHOTO_TYPES.indexOf(extname(b).toLowerCase()) || a.localeCompare(b));
  return { photo: photos[0] && join(dir, photos[0]), others: photos.slice(1) };
}

const credits = JSON.parse(readFileSync(CREDITS_FILE, 'utf-8'));
const jobs = [];
const problems = [];

for (const listFolder of folders(source)) {
  const [list, listHow] = match(listFolder, focusLists, (l) => l.name);
  if (!list) {
    problems.push(`list folder "${listFolder}": no matching list`);
    continue;
  }
  if (listHow !== 'exact') console.log(`list "${listFolder}" -> ${list.name} (${listHow})`);
  const matched = new Map();
  for (const itemFolder of folders(join(source, listFolder))) {
    const mapped = list.items.find((i) => i.id === FOLDER_ITEMS[`${listFolder}/${itemFolder}`]);
    const [item, how] = mapped ? [mapped, 'mapped'] : match(itemFolder, list.items, (i) => i.name);
    if (!item) {
      problems.push(`${list.name} / "${itemFolder}": no matching item`);
      continue;
    }
    if (matched.has(item.id)) {
      problems.push(`${list.name} / "${itemFolder}": "${item.name}" already matched by "${matched.get(item.id)}"`);
      continue;
    }
    matched.set(item.id, itemFolder);
    const { photo, others } = photoIn(join(source, listFolder, itemFolder));
    if (!photo) {
      problems.push(`${list.name} / "${itemFolder}": no photo`);
      continue;
    }
    if (others.length) problems.push(`${list.name} / "${itemFolder}": using ${basename(photo)}, ignoring ${others.join(', ')}`);
    if (how !== 'exact') console.log(`  ${list.name} / "${itemFolder}" -> ${item.name} (${how})`);
    jobs.push({ list, item, photo });
  }
  const missing = list.items.filter((i) => !matched.has(i.id)).map((i) => i.name);
  if (missing.length) problems.push(`${list.name}: no photo for ${missing.join(', ')}`);
}

console.log(`\n${jobs.length} images matched.`);
if (problems.length) console.log(`\nNotes:\n${problems.map((p) => `  - ${p}`).join('\n')}`);

if (!write) {
  console.log('\nDry run: nothing written. Add --write to replace the images.');
  process.exit(0);
}

const vectorImages = [];
for (const { list, item, photo } of jobs) {
  // Vector artwork (shapes, colors…) can't hold a photo under the same name, so those get a .webp beside it.
  const image = extname(item.image) === '.webp' ? item.image : item.image.replace(/\.[^.]+$/, '.webp');
  if (image !== item.image) vectorImages.push(`${list.id}/${item.id}: ${item.image} -> ${image}`);
  const output = await sharp(photo).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY }).toBuffer();
  const target = join(ROOT_DIR, 'public', image);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, output);
  const key = Object.keys(credits).find((k) => credits[k].localPath === `/${image}`) ?? `stock-${list.id}-${item.id}`;
  credits[key] = {
    id: key,
    name: item.name,
    localPath: `/${image}`,
    source: 'adobe-stock',
    file: basename(photo),
    license: /Editorial_Use_Only/.test(photo) ? 'Adobe Stock (editorial use only)' : 'Adobe Stock (licensed)',
    importedAt: new Date().toISOString(),
  };
}
writeFileSync(CREDITS_FILE, JSON.stringify(credits, null, 2));
console.log(`\nWrote ${jobs.length} images.`);
if (vectorImages.length) console.log(`These items need their image path updated in focusLists.js:\n  ${vectorImages.join('\n  ')}`);

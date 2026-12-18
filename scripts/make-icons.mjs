// Renders public/icon.svg into the PNG / ICO icons the game uses.
//   node scripts/make-icons.mjs        (needs the Playwright dev dependency + Edge or Chrome)
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';

const svg = await readFile('public/icon.svg', 'utf8');
const browser = await chromium.launch({ channel: process.argv.includes('--chrome') ? 'chrome' : 'msedge' });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function png(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

const out = {
  'public/icon-512.png': 512,
  'public/icon-192.png': 192,
  'public/apple-touch-icon.png': 180,
  'public/favicon-32.png': 32,
};
for (const [file, size] of Object.entries(out)) { await writeFile(file, await png(size)); console.log('wrote', file); }

// Windows .ico (PNG-compressed entries: 16, 32, 48, 256)
const sizes = [16, 32, 48, 256];
const imgs = [];
for (const s of sizes) imgs.push(await png(s));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  head.writeUInt8(s >= 256 ? 0 : s, e); head.writeUInt8(s >= 256 ? 0 : s, e + 1);
  head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
await writeFile('public/favicon.ico', Buffer.concat([head, ...imgs]));
console.log('wrote public/favicon.ico');
await browser.close();

// Renders the native app icon and splash image from the same artwork as the PWA.
// Usage: node scripts/mobile-assets.mjs
import fs from 'node:fs';
import sharp from 'sharp';

const svg = fs.readFileSync('public/favicon.svg', 'utf8');
const out = 'mobile/assets';

// iOS icon: opaque, square, no rounded corners (iOS masks it).
await sharp(Buffer.from(svg)).resize(1024, 1024).flatten({ background: '#1b1c1f' }).png().toFile(`${out}/icon.png`);

// Splash: just the green check bubble on transparent, shown on the app's dark background.
const bubble = svg
  .replace(/<rect width="512" height="512"[^>]*\/>/, '')
  .replace(/<g stroke="#ffffff"[\s\S]*?<\/g>/, '')
  .replace(/<path d="M256 40v432"[^>]*\/>/, '');
await sharp(Buffer.from(bubble)).resize(1024, 1024).png().toFile(`${out}/splash-icon.png`);

console.log('wrote', `${out}/icon.png`, `${out}/splash-icon.png`);

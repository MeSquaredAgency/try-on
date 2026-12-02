// Generates the app icons and iOS launch screens. Run: npm run icons
import sharp from "sharp";
import { mkdir, rm } from "node:fs/promises";
import { SPLASH_SCREENS } from "../lib/brand.ts";

// Powder blue → periwinkle, a fine white hanger and a small sparkle.
const art = (scale = 1) => `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#c7def3"/>
      <stop offset="0.55" stop-color="#a9c6e8"/>
      <stop offset="1" stop-color="#a3a9e2"/>
    </linearGradient>
    <radialGradient id="shine" cx="0.25" cy="0.12" r="0.75">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <rect width="512" height="512" fill="url(#shine)"/>
  <g transform="translate(256 270) scale(${scale}) translate(-256 -270)" fill="none" stroke="#ffffff"
     stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
    <path d="M220 150a36 36 0 1 1 36 36v30"/>
    <path d="M256 216 96 330c-15 11-8 30 10 30h300c18 0 25-19 10-30L256 216z"/>
  </g>
  <path fill="#ffffff" transform="translate(${256 + 118 * scale} ${150 - 8 * scale}) scale(${1.9 * scale}) translate(-12 -12)"
        d="M12 2c.5 4.6 2.4 7.6 7.5 10-5.1 2.4-7 5.4-7.5 10-.5-4.6-2.4-7.6-7.5-10C9.6 9.6 11.5 6.6 12 2Z"/>`;

const icon = (scale) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${art(scale)}</svg>`);

await mkdir("public/icons", { recursive: true });
await sharp(icon(1)).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(icon(1)).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(icon(0.78)).resize(512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(icon(1)).resize(180).png().toFile("public/apple-touch-icon.png");

// Launch screens: the app's soft sky with the icon in the middle.
await rm("public/splash", { recursive: true, force: true });
await mkdir("public/splash", { recursive: true });
const iconPng = await sharp(icon(1)).resize(256).png().toBuffer();
for (const s of SPLASH_SCREENS) {
  const W = s.w * s.dpr;
  const H = s.h * s.dpr;
  const size = 96 * s.dpr;
  const radius = Math.round(size * 0.225);
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`);
  const rounded = await sharp(iconPng).resize(size).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="a" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 0) scale(${W * 0.9} ${H * 0.55})">
        <stop offset="0" stop-color="#d6e7f8"/><stop offset="1" stop-color="#d6e7f8" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="b" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(${W} ${H * 0.06}) scale(${W * 0.8} ${H * 0.45})">
        <stop offset="0" stop-color="#e2e1f7"/><stop offset="1" stop-color="#e2e1f7" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e6effa"/><stop offset="0.45" stop-color="#f3f7fc"/><stop offset="1" stop-color="#f3f7fc"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#base)"/>
    <rect width="100%" height="100%" fill="url(#a)"/>
    <rect width="100%" height="100%" fill="url(#b)"/>
  </svg>`);
  const shadow = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2}" height="${size * 2}">
    <defs><filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${size * 0.12}"/></filter></defs>
    <rect x="${size * 0.5}" y="${size * 0.62}" width="${size}" height="${size}" rx="${radius}" fill="#3d5f8a" fill-opacity="0.28" filter="url(#f)"/>
  </svg>`);
  await sharp(bg)
    .composite([
      { input: shadow, left: Math.round(W / 2 - size), top: Math.round(H * 0.44 - size) },
      { input: rounded, left: Math.round(W / 2 - size / 2), top: Math.round(H * 0.44 - size / 2) },
    ])
    .png({ compressionLevel: 9 })
    .toFile(`public/splash/${s.file}`);
}
console.log(`icons + ${SPLASH_SCREENS.length} launch screens written`);

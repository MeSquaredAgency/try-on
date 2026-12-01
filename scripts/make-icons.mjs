// Generates the app icons in public/ from an inline SVG. Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const hanger = (scale = 1) => `
  <g transform="translate(256 262) scale(${scale}) translate(-256 -262)" fill="none" stroke="#fff"
     stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
    <path d="M222 142a34 34 0 1 1 34 34v22"/>
    <path d="M256 198 104 306c-14 10-8 26 9 26h286c17 0 23-16 9-26L256 198z"/>
  </g>
  <path fill="#fff" d="M378 118l7 19 19 7-19 7-7 19-7-19-19-7 19-7z"/>`;

const svg = (scale, radius) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#bb5d46"/><stop offset="1" stop-color="#97442f"/>
  </linearGradient></defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  ${hanger(scale)}
</svg>`;

await mkdir("public/icons", { recursive: true });
const full = Buffer.from(svg(1, 0));
const maskable = Buffer.from(svg(0.78, 0));
await sharp(full).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(full).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(maskable).resize(512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(full).resize(180).png().toFile("public/apple-touch-icon.png");
console.log("icons written");

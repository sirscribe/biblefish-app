// Regenerates public/icons and public/og.png from public/brand.
// Needs @resvg/resvg-js available to Node (npm install --no-save @resvg/resvg-js).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const brand = resolve(web, "public/brand");
const icons = resolve(web, "public/icons");

function png(svg, file, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: true, defaultFontFamily: "Segoe UI" },
  });
  writeFileSync(resolve(icons, file), resvg.render().asPng());
}

const appIcon = readFileSync(resolve(brand, "biblefish_app-icon.svg"), "utf8");
png(appIcon, "icon-192.png", 192);
png(appIcon, "icon-512.png", 512);
png(appIcon, "apple-touch-icon.png", 180);
png(readFileSync(resolve(brand, "biblefish_app-icon-maskable.svg"), "utf8"), "icon-maskable-512.png", 512);

const lockup = readFileSync(resolve(brand, "biblefish_lockup_reversed.svg"), "utf8")
  .replace(/<\?xml[^>]*>/, "")
  .replace(/<svg[^>]*>/, "")
  .replace("</svg>", "");

const og = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0B1D30"/>
  <g transform="translate(72 168) scale(1.85)">${lockup}</g>
  <text x="72" y="400" fill="#F1F4F8" font-family="Segoe UI" font-size="44" font-weight="700">Fall in love with exploring the Bible.</text>
  <text x="72" y="458" fill="#8FA0B5" font-family="Segoe UI" font-size="24">The Bible is the destination. Biblefish is the trailhead.</text>
</svg>`;

const ogPng = new Resvg(og, {
  fitTo: { mode: "width", value: 1200 },
  font: { loadSystemFonts: true, defaultFontFamily: "Segoe UI" },
}).render().asPng();
writeFileSync(resolve(web, "public/og.png"), ogPng);
console.log("wrote icons and og.png");

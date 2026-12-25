import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUILTIN_CARDS } from "../extension/lib/scenes.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT = path.join(ROOT, "extension");
const DIST = path.join(ROOT, "dist");

// Run full test suite & static check before packaging.
execFileSync("npm", ["test"], { cwd: ROOT, stdio: "inherit" });
execFileSync("npm", ["run", "check"], { cwd: ROOT, stdio: "inherit" });

const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8"));
const zipName = `social-block-v${manifest.version}.zip`;
const outPath = path.join(DIST, zipName);

fs.mkdirSync(DIST, { recursive: true });
if (fs.existsSync(outPath)) {
  fs.unlinkSync(outPath);
}

execFileSync("zip", ["-r", outPath, ".", "-x", "*.DS_Store", "assets/cards/main-barbaad-raaz.jpg"], {
  cwd: EXT,
  stdio: "inherit"
});

// Existing 1.8.x installs can load the scenes through Settings → Import JSON.
// Embed the images so importing the pack never needs a remote image host.
const packPath = path.join(DIST, `social-block-scenes-v${manifest.version}.json`);
const cards = BUILTIN_CARDS.map((card) => {
  const bytes = fs.readFileSync(path.join(EXT, card.image));
  const mime = { ".webp": "webp", ".jpg": "jpeg", ".png": "png" }[path.extname(card.image)];
  if (!mime) throw new Error(`Unsupported image format: ${card.image}`);
  const image = `data:image/${mime};base64,${bytes.toString("base64")}`;
  if (image.length > 450_000) throw new Error(`Image too large to import: ${card.image}`);
  return { ...card, image, clue: `${card.title} · ${card.clue}` };
});
fs.writeFileSync(packPath, JSON.stringify({ name: "Social Block film scenes", version: 1, cards }));
console.log(`Saved importable scene pack to ${packPath}`);

const stats = fs.statSync(outPath);
console.log(`\nPackaged ${outPath} (${(stats.size / 1024).toFixed(1)} KB)`);

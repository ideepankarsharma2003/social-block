import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUILTIN_CARDS, DEFAULT_CARD_IMAGE } from "../extension/lib/deck.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT = path.join(ROOT, "extension");

function fail(msg) {
  console.error(`VERIFY FAILED: ${msg}`);
  process.exit(1);
}

// 1. Validate manifest.json and referenced assets
const manifestPath = path.join(EXT, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

if (manifest.manifest_version !== 3) {
  fail("manifest_version must be 3");
}

const filesToCheck = [
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  manifest.options_page,
  "content/timer-overlay.js",
  ...(manifest.web_accessible_resources?.flatMap((r) => r.resources) || []),
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
  DEFAULT_CARD_IMAGE,
  ...BUILTIN_CARDS.map((c) => c.image),
  ...BUILTIN_CARDS.map((c) => c.fallbackImage)
].filter(Boolean);

for (const rel of new Set(filesToCheck)) {
  const abs = path.join(EXT, rel);
  if (!fs.existsSync(abs)) {
    fail(`Missing referenced extension file: ${rel}`);
  }
}

// 2. Validate PNG icon signatures & exact dimensions
const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
for (const size of [16, 32, 48, 128]) {
  const iconPath = path.join(EXT, `assets/icons/icon${size}.png`);
  const buf = fs.readFileSync(iconPath);
  if (!buf.subarray(0, 8).equals(PNG_SIG)) {
    fail(`Invalid PNG signature in icon${size}.png`);
  }
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (w !== size || h !== size) {
    fail(`Expected icon${size}.png to be ${size}x${size}, got ${w}x${h}`);
  }
}

// 3. Validate card artwork assets (SVG, JPEG, PNG, WEBP)
const cardAssets = new Set(
  BUILTIN_CARDS.flatMap((c) => [c.image, c.fallbackImage]).filter(Boolean)
);
for (const rel of cardAssets) {
  const assetPath = path.join(EXT, rel);
  const buf = fs.readFileSync(assetPath);
  if (rel.endsWith(".svg")) {
    const svg = buf.toString("utf8");
    if (!svg.includes("<svg") || !svg.includes("</svg>")) {
      fail(`Malformed SVG in ${rel}`);
    }
    if (buf.length > 50_000) {
      fail(`SVG ${rel} exceeds 50 KB (${buf.length} bytes)`);
    }
  } else if (/\.jpe?g$/i.test(rel)) {
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
      fail(`Malformed JPEG header in ${rel}`);
    }
    if (buf.length > 500_000) {
      fail(`JPEG ${rel} exceeds 500 KB (${buf.length} bytes)`);
    }
  } else if (rel.endsWith(".webp")) {
    if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP" ||
        buf.readUInt32LE(4) + 8 !== buf.length || buf.length > 500_000) {
      fail(`Invalid or oversized WebP file: ${rel}`);
    }
  } else if (rel.endsWith(".png")) {
    if (!buf.subarray(0, 8).equals(PNG_SIG)) {
      fail(`Malformed PNG header in ${rel}`);
    }
    if (buf.length > 500_000) {
      fail(`PNG ${rel} exceeds 500 KB (${buf.length} bytes)`);
    }
  }
}

// 4. Syntax-check every JS file in extension/, tests/, and scripts/
function collectJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectJs(full));
    } else if (entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) {
      out.push(full);
    }
  }
  return out;
}

const jsFiles = [
  ...collectJs(EXT),
  ...collectJs(path.join(ROOT, "tests")),
  ...collectJs(path.join(ROOT, "scripts"))
];

for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}

// 5. Verify DOM IDs referenced by challenge.js, popup.js, options.js exist in HTML
for (const page of ["challenge", "popup", "options"]) {
  const html = fs.readFileSync(path.join(EXT, `${page}.html`), "utf8");
  const js = fs.readFileSync(path.join(EXT, `${page}.js`), "utf8");
  for (const match of js.matchAll(/getElementById\("([^"]+)"\)/g)) {
    const id = match[1];
    if (!html.includes(`id="${id}"`)) {
      fail(`DOM ID "${id}" referenced in ${page}.js is missing from ${page}.html`);
    }
  }
}

// 6. Verify every extension/lib export called in entry-point JS files is imported or declared
const libDir = path.join(EXT, "lib");
const libExports = new Set();
for (const entry of fs.readdirSync(libDir)) {
  if (!entry.endsWith(".js")) continue;
  const src = fs.readFileSync(path.join(libDir, entry), "utf8");
  for (const m of src.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/g)) {
    libExports.add(m[1]);
  }
}

for (const entryName of ["challenge.js", "popup.js", "options.js", "background.js"]) {
  const src = fs.readFileSync(path.join(EXT, entryName), "utf8");
  const importedNames = new Set();
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["']/g)) {
    for (const part of m[1].split(",")) {
      const alias = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (alias) importedNames.add(alias);
    }
  }
  const declaredNames = new Set();
  for (const m of src.matchAll(/(?:async\s+)?function\s+([A-Za-z0-9_$]+)/g)) {
    declaredNames.add(m[1]);
  }
  // Strip comments and string literals before scanning for bare calls
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');

  for (const fnName of libExports) {
    const callRe = new RegExp(`(?<![.\\w$])${fnName}\\s*\\(`);
    if (callRe.test(stripped) && !importedNames.has(fnName) && !declaredNames.has(fnName)) {
      fail(`"${fnName}()" is called in ${entryName} without being imported or declared`);
    }
  }
}

console.log(
  `Verified manifest, ${Object.keys(manifest.icons).length} PNG icons, ${cardAssets.size} card assets, ${jsFiles.length} JS/MJS files, DOM IDs, and imports.`
);

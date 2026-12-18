import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

const stats = fs.statSync(outPath);
console.log(`\nPackaged ${outPath} (${(stats.size / 1024).toFixed(1)} KB)`);

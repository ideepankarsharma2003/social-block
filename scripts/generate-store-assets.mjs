import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import zlib from "node:zlib";
import { BUILTIN_CARDS } from "../extension/lib/scenes.js";
import { BRAND_ICON_SVGS } from "../extension/lib/site-icons.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT_DIR = path.join(ROOT, "extension");
const OUT_DIR = path.join(ROOT, "dist", "store-assets");

const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const runBrowser = promisify(execFile);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json"
};

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function sampleShieldPixel(u, v) {
  const dx = Math.abs(u - 0.5);
  const topY = 0.08 + 0.04 * Math.pow(dx / 0.4, 2);

  let halfWidth;
  if (v < topY || v > 0.93) {
    return [0, 0, 0, 0];
  } else if (v <= 0.48) {
    halfWidth = 0.39;
  } else {
    const t = (v - 0.48) / (0.93 - 0.48);
    halfWidth = 0.39 * Math.cos(t * Math.PI * 0.5);
  }

  if (v < 0.19 && dx > 0.31) {
    if (Math.hypot(dx - 0.31, v - 0.19) > 0.08) {
      return [0, 0, 0, 0];
    }
  }

  if (dx > halfWidth) {
    return [0, 0, 0, 0];
  }

  const shade = (v - 0.08) / 0.85;
  let r = Math.round(20 - shade * 8);
  let g = Math.round(29 - shade * 11);
  let b = Math.round(16 - shade * 6);

  const rimThickness = 0.048;
  if (v > 0.93 - rimThickness * 1.4 || v < topY + rimThickness || dx > halfWidth - rimThickness) {
    r = 163;
    g = 230;
    b = 53;
  }

  const cx = 0.5;
  const cy = 0.49;
  const dist = Math.hypot(u - cx, v - cy);
  const outerR = 0.22;
  const innerR = 0.145;
  const slashDist = Math.abs((u - cx) - (v - cy)) / Math.SQRT2;
  if ((dist <= outerR && dist >= innerR) || (dist <= outerR - 0.01 && slashDist <= 0.036)) {
    r = 163;
    g = 230;
    b = 53;
  }

  return [r, g, b, 255];
}

function renderShieldPng(size) {
  const ss = 4;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const [r, g, b, a] = sampleShieldPixel(u, v);
          if (a > 0) {
            rSum += r;
            gSum += g;
            bSum += b;
            aSum += a;
          }
        }
      }
      const idx = (y * size + x) * 4;
      if (aSum > 0) {
        const covered = aSum / 255;
        rgba[idx] = Math.round(rSum / covered);
        rgba[idx + 1] = Math.round(gSum / covered);
        rgba[idx + 2] = Math.round(bSum / covered);
        rgba[idx + 3] = Math.round(aSum / (ss * ss));
      }
    }
  }
  return encodePng(size, size, rgba);
}

function renderGateScreenshotHtml() {
  const scene = BUILTIN_CARDS[0];
  const ig = BRAND_ICON_SVGS["instagram.com"];
  const x = BRAND_ICON_SVGS["x.com"];
  const yt = BRAND_ICON_SVGS["youtube.com"];
  const rd = BRAND_ICON_SVGS["reddit.com"];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Social Block — Gate Screenshot</title>
  <link rel="stylesheet" href="/challenge.css" />
  <style>
    * { animation: none !important; transition: none !important; }
    html, body { width: 1280px; height: 800px; overflow: hidden; }
    .page-shell { min-height: 800px; height: 800px; padding: 18px 24px; justify-content: center; }
    .voice-fill { width: 64%; }
    .voice-peak { left: 68%; opacity: 0.95; }
    .vbar:nth-child(4n+1) { height: 10px; background: #a3e635; }
    .vbar:nth-child(4n+2) { height: 16px; background: #a3e635; }
    .vbar:nth-child(4n+3) { height: 12px; background: #a3e635; }
    .vbar:nth-child(4n+4) { height: 7px; background: #a3e635; }
  </style>
</head>
<body>
  <div class="theater-bg"><div class="ambient-orb orb-1"></div><div class="ambient-orb orb-2"></div></div>
  <div class="page-shell">
    <header class="top-bar">
      <div class="brand-cluster">
        <img src="/assets/icons/icon32.png" alt="" class="brand-icon" width="22" height="22" />
        <span class="wordmark">social block</span>
        <span class="site-pill">instagram.com · blocked</span>
      </div>
      <div class="top-actions">
        <button type="button" class="ghost-btn">next scene ↻</button>
        <button type="button" class="ghost-btn">settings</button>
      </div>
    </header>

    <main class="gate-card">
      <section class="meme-stage">
        <div class="scene-info">${scene.title}<span class="scene-position">1 / ${BUILTIN_CARDS.length}</span></div>
        <div class="poster-frame">
          <img src="/${scene.image}" alt="" class="poster-img" />
          <div class="poster-vignette"></div>
          <div class="face-icon-stack">
            <div class="stack-icon-tile is-brand-tile" data-depth="3"><img src="${rd}" alt="" /></div>
            <div class="stack-icon-tile is-brand-tile" data-depth="2"><img src="${yt}" alt="" /></div>
            <div class="stack-icon-tile is-brand-tile" data-depth="1"><img src="${x}" alt="" /></div>
            <div class="stack-icon-tile is-brand-tile" data-depth="0"><img src="${ig}" alt="" /></div>
            <span class="stack-count-badge">4</span>
          </div>
        </div>
        <p class="setup-caption">${scene.setup}</p>
      </section>

      <div class="interaction-stage">
        <div class="stage-header">
          <h1 class="gate-heading">finish the dialogue before you open <span>instagram</span></h1>
          <p class="target-preview">https://www.instagram.com/reels/Cx9DemoReel/</p>
        </div>

        <div class="prompt-strip">
          <div class="dialogue-box">
            <p class="dialogue-blanks">${scene.blankDisplay}</p>
            <button type="button" class="hint-toggle">Show hint</button>
          </div>
          <div class="clue-box">
            <span class="clue-label">clue</span>
            <p class="clue-text">${scene.clue}</p>
          </div>
        </div>

        <div class="mode-switcher">
          <button type="button" class="mode-tab is-active is-ready">
            <span class="mode-dot"></span><span>speak (filmy mode)</span>
          </button>
          <button type="button" class="mode-tab"><span>type dialogue</span></button>
        </div>

        <section class="filmy-panel">
          <div class="filmy-panel-top">
            <span class="filmy-badge">filmy mode · on-device hi-IN</span>
            <span class="filmy-legend is-normal">13 min · 62%</span>
          </div>
          <div class="voice-bars is-live">
            <span class="vbar"></span><span class="vbar"></span><span class="vbar"></span><span class="vbar"></span>
            <span class="vbar"></span><span class="vbar"></span><span class="vbar"></span><span class="vbar"></span>
            <span class="vbar"></span><span class="vbar"></span><span class="vbar"></span><span class="vbar"></span>
            <span class="vbar"></span><span class="vbar"></span><span class="vbar"></span><span class="vbar"></span>
          </div>
          <div class="voice-meter-wrap" data-active-zone="normal">
            <div class="voice-track">
              <div class="voice-fill"></div>
              <div class="voice-peak is-visible"></div>
            </div>
            <div class="zone-labels">
              <span class="zlabel zlabel-min">min · 1m</span>
              <span class="zlabel zlabel-mid">~13m</span>
              <span class="zlabel zlabel-max">max · 20m</span>
            </div>
          </div>
          <button type="button" class="filmy-hold-btn is-recording">
            <span>listening… release</span>
            <kbd class="shortcut-kbd">Space</kbd>
          </button>
          <p class="filmy-transcript">heard: "${scene.answers[0]}"</p>
        </section>

        <section class="neighborly-section">
          <div class="or-divider"><span>or touch grass instead</span></div>
          <a href="#" class="neighborly-btn">
            <span class="neighborly-mark">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9.5"></circle>
                <circle cx="12" cy="8" r="1.4" fill="currentColor"></circle>
                <circle cx="8.5" cy="14.5" r="1.4" fill="currentColor"></circle>
                <circle cx="15.5" cy="14.5" r="1.4" fill="currentColor"></circle>
                <path d="M12 8L8.5 14.5h7L12 8z"></path>
              </svg>
            </span>
            <span class="neighborly-copy">
              <strong>find something to do nearby</strong>
              <small>yourneighborly.com · no account or data shared</small>
            </span>
            <span class="neighborly-arrow">↗</span>
          </a>
        </section>
      </div>
    </main>
  </div>
</body>
</html>`;
}

function renderPopupOverlayScreenshotHtml() {
  const ig = BRAND_ICON_SVGS["instagram.com"];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Social Block — Popup & Floating Timer</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: 1280px;
      height: 800px;
      overflow: hidden;
      background:
        radial-gradient(ellipse 75% 45% at 50% 0%, rgba(163, 230, 53, 0.11), transparent 65%),
        radial-gradient(circle at 82% 88%, rgba(163, 230, 53, 0.06), transparent 45%),
        #070807;
      color: #f4f4f5;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .showcase {
      width: 1280px;
      height: 800px;
      padding: 46px 56px;
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 44px;
      align-items: center;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 16px;
      align-items: center;
    }
    .kicker {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #bef264;
      background: rgba(163, 230, 53, 0.1);
      border: 1px solid rgba(163, 230, 53, 0.28);
      padding: 6px 14px;
      border-radius: 999px;
    }
    .kicker .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #a3e635;
    }
    .popup-frame {
      width: 360px;
      border-radius: 22px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 32px 80px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(163, 230, 53, 0.12);
      background: #070807;
    }
    .popup-inner { padding-bottom: 18px; background: radial-gradient(ellipse 90% 45% at 50% 0%, rgba(163, 230, 53, 0.08), transparent 65%), #070807; }
    .p-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 10px; }
    .p-brand { display: flex; align-items: center; gap: 8px; font-size: 14.5px; font-weight: 900; color: #fff; }
    .p-tabs { margin: 0 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 14px; background: #0d0e0d; border: 1px solid rgba(255,255,255,0.09); }
    .p-tab { padding: 8px; border-radius: 10px; font-size: 12.5px; font-weight: 700; color: #a1a1aa; display: flex; align-items: center; justify-content: center; gap: 6px; }
    .p-tab.active { background: #1b2217; color: #bef264; box-shadow: inset 0 0 0 1px rgba(163, 230, 53, 0.28); }
    .p-badge { font-size: 10.5px; font-weight: 800; padding: 1px 6px; border-radius: 999px; background: #a3e635; color: #13200f; }
    .p-body { padding: 16px 18px 0; display: flex; flex-direction: column; gap: 13px; }
    .hero { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 16px 12px; border-radius: 18px; background: linear-gradient(165deg, rgba(255,255,255,0.035), rgba(255,255,255,0.015)); border: 1px solid rgba(255,255,255,0.09); }
    .avatar { width: 50px; height: 50px; border-radius: 14px; overflow: hidden; margin-bottom: 10px; }
    .avatar img { width: 100%; height: 100%; display: block; }
    .dom { margin: 0 0 8px; font-size: 20px; font-weight: 900; color: #fff; }
    .stat { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; padding: 4px 11px; border-radius: 999px; background: rgba(163,230,53,0.12); border: 1px solid rgba(163,230,53,0.32); color: #bef264; }
    .stat::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: #a3e635; }
    .banner { display: flex; align-items: center; justify-content: space-between; background: rgba(163,230,53,0.08); border: 1px solid rgba(163,230,53,0.3); border-radius: 14px; padding: 10px 12px; }
    .lbl { font-size: 11px; color: #bef264; font-weight: 700; margin-bottom: 3px; }
    .lcd { font-family: ui-monospace, monospace; font-size: 18px; font-weight: 800; color: #fff; background: #0b0c0b; border: 1px solid rgba(255,255,255,0.1); padding: 3px 9px; border-radius: 8px; }
    .lock { background: #ef4444; color: #fff; font-size: 12.5px; font-weight: 700; padding: 8px 14px; border-radius: 999px; }
    .pill-soft { border-radius: 14px; padding: 11px 14px; font-size: 13.5px; font-weight: 800; background: rgba(163,230,53,0.1); border: 1px solid rgba(163,230,53,0.25); color: #bef264; text-align: center; }
    .pill-unblock { border-radius: 14px; padding: 11px 14px; font-size: 13.5px; font-weight: 700; background: rgba(24,24,27,0.85); border: 1px solid rgba(255,255,255,0.14); color: #d4d4d8; text-align: center; }

    .browser-mock {
      width: 100%;
      height: 590px;
      border-radius: 24px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: linear-gradient(165deg, rgba(22, 25, 22, 0.94), rgba(11, 12, 11, 0.98));
      box-shadow: 0 32px 85px rgba(0, 0, 0, 0.72);
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .b-top {
      height: 48px;
      padding: 0 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.025);
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .dots { display: flex; gap: 7px; }
    .dots span { width: 10px; height: 10px; border-radius: 50%; background: #27272a; }
    .urlbar {
      flex: 1;
      height: 30px;
      border-radius: 999px;
      background: #0b0c0b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      padding: 0 14px;
      font-family: ui-monospace, monospace;
      font-size: 12.5px;
      color: #a1a1aa;
    }
    .b-canvas {
      flex: 1;
      padding: 30px 36px;
      position: relative;
      display: grid;
      grid-template-columns: 1fr 220px;
      gap: 24px;
    }
    .feed-card {
      border-radius: 18px;
      border: 1px solid rgba(255, 255, 255, 0.07);
      background: rgba(255, 255, 255, 0.02);
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .f-row { display: flex; align-items: center; gap: 12px; }
    .f-av { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.08); }
    .f-line { height: 11px; border-radius: 6px; background: rgba(255,255,255,0.08); }
    .f-media { flex: 1; border-radius: 14px; background: linear-gradient(145deg, rgba(163,230,53,0.06), rgba(255,255,255,0.02)); border: 1px solid rgba(255,255,255,0.06); display: flex; align-items: center; justify-content: center; color: #52525b; font-size: 15px; font-weight: 700; }
    .side-col { display: flex; flex-direction: column; gap: 14px; padding-top: 64px; }
    .s-box { height: 76px; border-radius: 14px; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); }

    /* Real Shadow DOM floating countdown pill look */
    .floating-pill {
      position: absolute;
      top: 18px;
      right: 18px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px 8px 14px;
      border-radius: 999px;
      background: rgba(12, 14, 12, 0.94);
      border: 1.5px solid rgba(163, 230, 53, 0.55);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65), 0 0 22px rgba(163, 230, 53, 0.2);
    }
    .fp-dot { width: 8px; height: 8px; border-radius: 50%; background: #a3e635; box-shadow: 0 0 8px #a3e635; }
    .fp-time { font-family: ui-monospace, monospace; font-size: 14px; font-weight: 800; color: #bef264; font-variant-numeric: tabular-nums; }
    .fp-lock { border-radius: 999px; padding: 5px 12px; background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(239, 68, 68, 0.4); color: #fca5a5; font-size: 12px; font-weight: 700; }

    .caption-overlay {
      position: absolute;
      left: 36px;
      bottom: 26px;
      padding: 12px 16px;
      border-radius: 14px;
      background: rgba(7, 8, 7, 0.88);
      border: 1px solid rgba(163, 230, 53, 0.25);
    }
    .caption-overlay strong { display: block; font-size: 15px; color: #fff; margin-bottom: 2px; }
    .caption-overlay span { font-size: 13px; color: #a1a1aa; }
  </style>
</head>
<body>
  <div class="showcase">
    <div class="col">
      <div class="kicker"><span class="dot"></span> shared pass &amp; 1-click lock</div>
      <div class="popup-frame">
        <div class="popup-inner">
          <div class="p-head">
            <div class="p-brand"><img src="/assets/icons/icon32.png" width="22" height="22" alt="" /><span>social block</span></div>
            <span style="color:#a1a1aa;font-size:16px">⚙</span>
          </div>
          <div class="p-tabs">
            <div class="p-tab active">Block Sites</div>
            <div class="p-tab">Focus Mode <span class="p-badge">1</span></div>
          </div>
          <div class="p-body">
            <div class="hero">
              <div class="avatar"><img src="${ig}" alt="" /></div>
              <div class="dom">instagram.com</div>
              <div class="stat">Unlocked temporarily</div>
            </div>
            <div class="banner">
              <div><div class="lbl">Pass active</div><div class="lcd">23 : 42</div></div>
              <div class="lock">Lock now</div>
            </div>
            <div class="pill-soft">Change blocked sites</div>
            <div class="pill-unblock">Unblock current site</div>
          </div>
        </div>
      </div>
    </div>

    <div class="col" style="align-items: stretch;">
      <div class="kicker" style="align-self: flex-start;"><span class="dot"></span> live floating countdown on blocked sites</div>
      <div class="browser-mock">
        <div class="b-top">
          <div class="dots"><span></span><span></span><span></span></div>
          <div class="urlbar">https://www.instagram.com/reels/Cx9DemoReel/</div>
        </div>
        <div class="b-canvas">
          <div class="feed-card">
            <div class="f-row">
              <div class="f-av"></div>
              <div style="flex:1;display:flex;flex-direction:column;gap:7px;">
                <div class="f-line" style="width:42%;"></div>
                <div class="f-line" style="width:26%;opacity:0.55;"></div>
              </div>
            </div>
            <div class="f-media">unlocked for this pass · returns to the challenge at 00:00</div>
          </div>
          <div class="side-col">
            <div class="s-box"></div>
            <div class="s-box"></div>
            <div class="s-box"></div>
          </div>
          <div class="floating-pill">
            <span class="fp-dot"></span>
            <span class="fp-time">23:42 left</span>
            <span class="fp-lock">Lock</span>
          </div>
          <div class="caption-overlay">
            <strong>Always visible while your pass is active</strong>
            <span>Drag the timer · Lock early in one click · Open tabs for this site return to the challenge on expiry</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function renderSettingsScreenshotHtml() {
  const ig = BRAND_ICON_SVGS["instagram.com"];
  const x = BRAND_ICON_SVGS["x.com"];
  const yt = BRAND_ICON_SVGS["youtube.com"];
  const rd = BRAND_ICON_SVGS["reddit.com"];
  const tt = BRAND_ICON_SVGS["tiktok.com"];
  const fb = BRAND_ICON_SVGS["facebook.com"];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Social Block — Settings Screenshot</title>
  <link rel="stylesheet" href="/options.css" />
  <style>
    * { animation: none !important; transition: none !important; }
    html, body { width: 1280px; height: 800px; overflow: hidden; }
    .options-layout { max-width: 1120px; padding: 26px 28px; }
  </style>
</head>
<body>
  <div class="options-layout">
    <aside class="nav-rail">
      <div class="brand">
        <img src="/assets/icons/icon48.png" alt="" width="34" height="34" />
        <div><h1>Social Block</h1><p class="subtitle">Pause before the feed</p></div>
      </div>
      <nav class="options-nav">
        <a href="#" class="nav-link is-active">Blocked Sites</a>
        <a href="#" class="nav-link">Pass Duration</a>
        <a href="#" class="nav-link">Neighborly</a>
        <a href="#" class="nav-link">Filmy Mode</a>
        <a href="#" class="nav-link">Meme Deck</a>
        <a href="#" class="nav-link">Privacy</a>
      </nav>
      <a href="#" class="preview-gate-link">Preview gate ↗</a>
    </aside>

    <main class="options-shell">
      <section class="card">
        <h2>Blocked Sites</h2>
        <p class="section-desc">Navigations and direct links to these domains hit the meme gate until you earn a timed pass. Permissions are requested only for the sites you add.</p>
        <div class="inline-form">
          <input type="text" placeholder="Add domain (e.g. x.com, reddit.com)" readonly />
          <button type="button" class="btn-primary">Add site</button>
        </div>
        <div class="quick-chips">
          <span class="chip-label">Quick add:</span>
          <button type="button" class="chip-btn is-added"><span class="site-logo site-logo-sm is-brand"><img src="${x}" alt="" /></span><span>✓ x.com</span></button>
          <button type="button" class="chip-btn"><span class="site-logo site-logo-sm is-brand"><img src="${rd}" alt="" /></span><span>+ reddit.com</span></button>
          <button type="button" class="chip-btn is-added"><span class="site-logo site-logo-sm is-brand"><img src="${yt}" alt="" /></span><span>✓ youtube.com</span></button>
          <button type="button" class="chip-btn"><span class="site-logo site-logo-sm is-brand"><img src="${tt}" alt="" /></span><span>+ tiktok.com</span></button>
          <button type="button" class="chip-btn"><span class="site-logo site-logo-sm is-brand"><img src="${fb}" alt="" /></span><span>+ facebook.com</span></button>
        </div>
        <ul class="sites-list">
          <li class="site-row">
            <div class="site-row-left">
              <label class="switch"><input type="checkbox" checked /><span class="slider"></span></label>
              <span class="site-logo site-logo-md is-brand"><img src="${ig}" alt="" /></span>
              <span class="site-row-domain">instagram.com</span>
              <span class="perm-badge is-ok">access granted</span>
            </div>
            <div class="site-row-actions"><button type="button" class="btn-link-danger">Remove</button></div>
          </li>
          <li class="site-row">
            <div class="site-row-left">
              <label class="switch"><input type="checkbox" checked /><span class="slider"></span></label>
              <span class="site-logo site-logo-md is-brand"><img src="${x}" alt="" /></span>
              <span class="site-row-domain">x.com</span>
              <span class="perm-badge is-ok">access granted</span>
            </div>
            <div class="site-row-actions"><button type="button" class="btn-link-danger">Remove</button></div>
          </li>
          <li class="site-row">
            <div class="site-row-left">
              <label class="switch"><input type="checkbox" checked /><span class="slider"></span></label>
              <span class="site-logo site-logo-md is-brand"><img src="${yt}" alt="" /></span>
              <span class="site-row-domain">youtube.com</span>
              <span class="perm-badge is-ok">access granted</span>
            </div>
            <div class="site-row-actions"><button type="button" class="btn-link-danger">Remove</button></div>
          </li>
        </ul>
      </section>

      <section class="card">
        <h2>Pass Duration</h2>
        <p class="section-desc">How long a solved meme unlocks a site in this browser profile.</p>
        <div class="duration-row">
          <div class="preset-group">
            <button type="button" class="preset-btn">1 min (test)</button>
            <button type="button" class="preset-btn">10 min</button>
            <button type="button" class="preset-btn">20 min</button>
            <button type="button" class="preset-btn is-active">25 min</button>
            <button type="button" class="preset-btn">30 min</button>
          </div>
          <label class="custom-duration"><span>Custom (min):</span><input type="number" value="25" readonly /></label>
        </div>
      </section>

      <section class="card">
        <div class="filmy-header">
          <div>
            <h2>Filmy Mode (Voice Challenge)</h2>
            <p class="section-desc" style="margin-bottom:0;">Scales pass duration continuously with voice intensity (1–20 min configurable limits, no fixed slabs) · Hold Space (customizable) · Push-to-talk only, no audio saved.</p>
          </div>
          <span class="free-badge">100% free</span>
        </div>
      </section>
    </main>
  </div>
</body>
</html>`;
}

function renderSmallPromoHtml() {
  const ig = BRAND_ICON_SVGS["instagram.com"];
  const x = BRAND_ICON_SVGS["x.com"];
  const yt = BRAND_ICON_SVGS["youtube.com"];
  const tt = BRAND_ICON_SVGS["tiktok.com"];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: 440px;
      height: 280px;
      overflow: hidden;
      background:
        radial-gradient(ellipse 90% 60% at 50% 0%, rgba(163, 230, 53, 0.16), transparent 68%),
        linear-gradient(180deg, #0b0d0b 0%, #070807 100%);
      color: #f4f4f5;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .tile {
      width: 404px;
      height: 244px;
      padding: 22px 24px;
      border-radius: 22px;
      border: 1px solid rgba(163, 230, 53, 0.24);
      background: linear-gradient(165deg, rgba(22, 26, 21, 0.94), rgba(12, 13, 12, 0.96));
      box-shadow: inset 0 1px 0 rgba(163, 230, 53, 0.15);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { border-radius: 10px; }
    .name { font-size: 26px; font-weight: 900; letter-spacing: -0.04em; color: #fff; }
    .icons { display: flex; align-items: center; }
    .icons img {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      margin-left: -7px;
      border: 2px solid #0e100e;
      background: #101113;
    }
    .icons img:first-child { margin-left: 0; }
    .mid h2 {
      margin: 0 0 6px;
      font-size: 21px;
      font-weight: 900;
      line-height: 1.15;
      letter-spacing: -0.03em;
      color: #fff;
    }
    .mid h2 span { color: #a3e635; }
    .mid p { margin: 0; font-size: 13px; color: #a1a1aa; font-weight: 500; }
    .pills { display: flex; gap: 8px; }
    .pill {
      font-size: 11px;
      font-weight: 800;
      color: #bef264;
      background: rgba(163, 230, 53, 0.1);
      border: 1px solid rgba(163, 230, 53, 0.25);
      padding: 4px 10px;
      border-radius: 999px;
    }
  </style>
</head>
<body>
  <div class="tile">
    <div class="top">
      <div class="brand">
        <img src="/assets/icons/icon128.png" width="44" height="44" alt="" />
        <span class="name">social block</span>
      </div>
      <div class="icons">
        <img src="${ig}" alt="" />
        <img src="${x}" alt="" />
        <img src="${yt}" alt="" />
        <img src="${tt}" alt="" />
      </div>
    </div>
    <div class="mid">
      <h2>guess the dialogue. <span>get 25 min.</span></h2>
      <p>a playful meme pause before distracting feeds</p>
    </div>
    <div class="pills">
      <span class="pill">filmy mode voice</span>
      <span class="pill">live timer pill</span>
      <span class="pill">custom block list</span>
    </div>
  </div>
</body>
</html>`;
}

function renderMarqueePromoHtml() {
  const scene = BUILTIN_CARDS.find((card) => card.square) || BUILTIN_CARDS[0];
  const ig = BRAND_ICON_SVGS["instagram.com"];
  const x = BRAND_ICON_SVGS["x.com"];
  const yt = BRAND_ICON_SVGS["youtube.com"];
  const rd = BRAND_ICON_SVGS["reddit.com"];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: 1400px;
      height: 560px;
      overflow: hidden;
      background:
        radial-gradient(ellipse 65% 55% at 72% 40%, rgba(163, 230, 53, 0.16), transparent 65%),
        radial-gradient(ellipse 50% 45% at 15% 15%, rgba(163, 230, 53, 0.1), transparent 60%),
        #070807;
      color: #f4f4f5;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .wrap {
      width: 1400px;
      height: 560px;
      padding: 48px 72px;
      display: grid;
      grid-template-columns: 1.12fr 0.88fr;
      gap: 48px;
      align-items: center;
    }
    .brand { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }
    .word { font-size: 26px; font-weight: 900; letter-spacing: -0.03em; color: #fff; }
    .badge {
      font-size: 13px;
      font-weight: 800;
      color: #bef264;
      background: rgba(163, 230, 53, 0.1);
      border: 1px solid rgba(163, 230, 53, 0.28);
      padding: 5px 12px;
      border-radius: 999px;
    }
    h1 {
      margin: 0 0 18px;
      font-size: 56px;
      font-weight: 900;
      line-height: 1.04;
      letter-spacing: -0.045em;
      color: #fff;
    }
    h1 span { color: #a3e635; }
    .sub {
      margin: 0 0 26px;
      font-size: 21px;
      line-height: 1.4;
      color: #a1a1aa;
      max-width: 640px;
    }
    .features { display: flex; flex-wrap: wrap; gap: 12px; }
    .feat {
      padding: 9px 16px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(163, 230, 53, 0.28);
      color: #bef264;
      font-size: 15px;
      font-weight: 700;
    }
    .stage {
      background: linear-gradient(165deg, rgba(22, 25, 22, 0.96), rgba(14, 15, 14, 0.98));
      border: 1px solid rgba(255, 255, 255, 0.11);
      border-radius: 26px;
      padding: 22px;
      box-shadow: inset 0 1px 0 rgba(163, 230, 53, 0.15), 0 32px 80px rgba(0, 0, 0, 0.72);
      display: grid;
      grid-template-columns: 245px 1fr;
      gap: 20px;
      align-items: center;
    }
    .poster {
      position: relative;
      width: 245px;
      height: 245px;
      border-radius: 18px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .poster img.bg { width: 100%; height: 100%; object-fit: cover; display: block; }
    .stack {
      position: absolute;
      right: 8px;
      bottom: 4px;
      transform: scale(0.65);
      width: 64px;
      height: 64px;
    }
    .tile {
      position: absolute;
      inset: 0;
      border-radius: 15px;
      overflow: hidden;
      border: 1.5px solid rgba(255, 255, 255, 0.3);
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.65);
    }
    .tile img { width: 100%; height: 100%; display: block; }
    .t3 { transform: translate(-15px, 8px) rotate(-18deg) scale(0.86); }
    .t2 { transform: translate(11px, 5px) rotate(12deg) scale(0.91); }
    .t1 { transform: translate(-9px, 4px) rotate(-11deg) scale(0.95); }
    .t0 { transform: rotate(-2deg); }
    .cnt {
      position: absolute;
      top: -5px;
      right: -5px;
      width: 22px;
      height: 22px;
      border-radius: 999px;
      background: #a3e635;
      color: #13200f;
      border: 2px solid #0d0e0d;
      font-size: 11px;
      font-weight: 900;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mini-ui { display: flex; flex-direction: column; gap: 12px; }
    .mini-title { font-size: 19px; font-weight: 900; letter-spacing: -0.03em; color: #fff; line-height: 1.15; }
    .mini-title span { color: #a3e635; }
    .blanks {
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(163, 230, 53, 0.08);
      border: 1px solid rgba(163, 230, 53, 0.22);
      font-family: ui-monospace, monospace;
      font-size: 12px;
      color: #a3e635;
      letter-spacing: 0.06em;
    }
    .meter-card {
      padding: 11px 12px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(163, 230, 53, 0.24);
    }
    .meter-lbl { font-size: 11px; font-weight: 800; color: #bef264; margin-bottom: 7px; display: flex; justify-content: space-between; }
    .track { height: 12px; border-radius: 999px; background: #0b0c0b; border: 1px solid rgba(255,255,255,0.1); overflow: hidden; }
    .fill { width: 72%; height: 100%; background: linear-gradient(90deg, #65a30d, #a3e635, #facc15); }
    .pill-timer {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-radius: 999px;
      background: rgba(163, 230, 53, 0.1);
      border: 1px solid rgba(163, 230, 53, 0.35);
      font-size: 12.5px;
      font-weight: 800;
      color: #bef264;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div>
      <div class="brand">
        <img src="/assets/icons/icon128.png" width="52" height="52" alt="" />
        <span class="word">social block</span>
        <span class="badge">open source</span>
      </div>
      <h1>guess the dialogue.<br/><span>get 25 minutes.</span><br/>then the feed closes.</h1>
      <p class="sub">Pause for a film or TV line before you scroll. Speak in Filmy Mode or type to start a timed break.</p>
      <div class="features">
        <span class="feat">filmy mode voice meter</span>
        <span class="feat">live floating timer</span>
        <span class="feat">custom block list</span>
      </div>
    </div>

    <div class="stage">
      <div class="poster">
        <img class="bg" src="/${scene.image}" alt="" />
        <div class="stack">
          <div class="tile t3"><img src="${rd}" alt="" /></div>
          <div class="tile t2"><img src="${yt}" alt="" /></div>
          <div class="tile t1"><img src="${x}" alt="" /></div>
          <div class="tile t0"><img src="${ig}" alt="" /></div>
          <span class="cnt">4</span>
        </div>
      </div>
      <div class="mini-ui">
        <div class="mini-title">finish the dialogue before you open <span>instagram</span></div>
        <div class="blanks">${scene.blankDisplay}</div>
        <div class="meter-card">
          <div class="meter-lbl"><span>voice meter</span><span>62% · 13m</span></div>
          <div class="track"><div class="fill"></div></div>
        </div>
        <div class="pill-timer"><span>● 23:42 left</span><span>Lock now</span></div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function startAssetServer(pages) {
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (pages[reqPath]) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(pages[reqPath]);
      return;
    }

    const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
    const absPath = path.join(EXT_DIR, safeRel);
    if (!absPath.startsWith(EXT_DIR) || !fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(absPath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Store icons (128x128 copy + 300x300 rendered Edge logo)
  const icon128Out = path.join(OUT_DIR, "store-icon-128.png");
  fs.copyFileSync(path.join(EXT_DIR, "assets/icons/icon128.png"), icon128Out);
  console.log(`Generated ${icon128Out}`);

  const logo300Out = path.join(OUT_DIR, "store-logo-300.png");
  fs.writeFileSync(logo300Out, renderShieldPng(300));
  console.log(`Generated ${logo300Out}`);

  // 2. Render showcase screenshots & promo tiles via headless Chrome + sips JPEG conversion
  const pages = {
    "/render/screenshot-1-gate": renderGateScreenshotHtml(),
    "/render/screenshot-2-popup-overlay": renderPopupOverlayScreenshotHtml(),
    "/render/screenshot-3-settings": renderSettingsScreenshotHtml(),
    "/render/promo-small-440x280": renderSmallPromoHtml(),
    "/render/promo-marquee-1400x560": renderMarqueePromoHtml()
  };

  const targets = [
    { route: "/render/screenshot-1-gate", name: "screenshot-1-gate", width: 1280, height: 800 },
    { route: "/render/screenshot-2-popup-overlay", name: "screenshot-2-popup-overlay", width: 1280, height: 800 },
    { route: "/render/screenshot-3-settings", name: "screenshot-3-settings", width: 1280, height: 800 },
    { route: "/render/promo-small-440x280", name: "promo-small-440x280", width: 440, height: 280 },
    { route: "/render/promo-marquee-1400x560", name: "promo-marquee-1400x560", width: 1400, height: 560 }
  ];

  const { server, baseUrl } = await startAssetServer(pages);
  try {
    for (const target of targets) {
      const tmpPng = path.join(OUT_DIR, `${target.name}.tmp.png`);
      const outJpg = path.join(OUT_DIR, `${target.name}.jpg`);
      await runBrowser(
        CHROME_PATH,
        [
          "--headless=new",
          "--disable-gpu",
          "--no-first-run",
          "--no-default-browser-check",
          "--force-device-scale-factor=1",
          "--hide-scrollbars",
          "--virtual-time-budget=1500",
          `--window-size=${target.width},${target.height}`,
          `--screenshot=${tmpPng}`,
          `${baseUrl}${target.route}`
        ],
        { timeout: 30000 }
      );

      execFileSync(
        "/usr/bin/sips",
        ["-s", "format", "jpeg", "-s", "formatOptions", "94", tmpPng, "--out", outJpg],
        { stdio: "pipe" }
      );
      fs.renameSync(tmpPng, path.join(OUT_DIR, `${target.name}.png`));
      console.log(`Generated ${outJpg} (${target.width}x${target.height})`);
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

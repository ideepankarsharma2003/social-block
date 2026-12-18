import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../extension/assets/icons");

const SIZES = [16, 32, 48, 128];

/** Compute CRC32 for PNG chunk verification. */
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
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

/**
 * Signed-distance helper for a crisp shield with inner prohibition circle + slash.
 * Coordinates normalized to [0, 1] x [0, 1].
 */
function sampleIcon(u, v) {
  // Shield geometry:
  // Top edge slightly arched, vertical sides tapering smoothly to a rounded bottom point.
  const dx = Math.abs(u - 0.5);
  const topY = 0.08 + 0.04 * Math.pow(dx / 0.4, 2);

  let halfWidth;
  if (v < topY || v > 0.93) {
    return [0, 0, 0, 0];
  } else if (v <= 0.48) {
    halfWidth = 0.39;
  } else {
    // Smooth curve from (0.39 at v=0.48) down to (0 at v=0.93)
    const t = (v - 0.48) / (0.93 - 0.48);
    halfWidth = 0.39 * Math.cos(t * Math.PI * 0.5);
  }

  // Round top corners slightly
  if (v < 0.19 && dx > 0.31) {
    const cx = 0.31;
    const cy = 0.19;
    const r = 0.08;
    const distCorner = Math.hypot(dx - cx, v - cy);
    if (distCorner > r) {
      return [0, 0, 0, 0];
    }
  }

  if (dx > halfWidth) {
    return [0, 0, 0, 0];
  }

  // Neighborly obsidian-forest fill (#10170d -> #0a1008) with crisp #a3e635 electric lime rim
  const shade = (v - 0.08) / 0.85;
  let r = Math.round(20 - shade * 8);
  let g = Math.round(29 - shade * 11);
  let b = Math.round(16 - shade * 6);

  // Outer lime rim near shield perimeter
  const rimThickness = 0.048;
  const nearBottom = v > 0.93 - rimThickness * 1.4;
  const nearTop = v < topY + rimThickness;
  const nearSide = dx > halfWidth - rimThickness;
  if (nearBottom || nearTop || nearSide) {
    r = 163;
    g = 230;
    b = 53;
  }

  // Inner electric lime prohibition emblem centered at (0.5, 0.49)
  const cx = 0.5;
  const cy = 0.49;
  const dist = Math.hypot(u - cx, v - cy);
  const outerR = 0.22;
  const innerR = 0.145;

  // Ring
  const inRing = dist <= outerR && dist >= innerR;

  // Diagonal slash (top-left to bottom-right: u - cx == v - cy)
  const slashDist = Math.abs((u - cx) - (v - cy)) / Math.SQRT2;
  const inSlash = dist <= outerR - 0.01 && slashDist <= 0.036;

  if (inRing || inSlash) {
    r = 163;
    g = 230;
    b = 53;
  }

  return [r, g, b, 255];
}

function renderIcon(size) {
  const ss = 4; // 4x supersampling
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
          const [r, g, b, a] = sampleIcon(u, v);
          if (a > 0) {
            rSum += r;
            gSum += g;
            bSum += b;
            aSum += a;
          }
        }
      }

      const samples = ss * ss;
      const idx = (y * size + x) * 4;
      if (aSum === 0) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      } else {
        const covered = aSum / 255;
        rgba[idx] = Math.round(rSum / covered);
        rgba[idx + 1] = Math.round(gSum / covered);
        rgba[idx + 2] = Math.round(bSum / covered);
        rgba[idx + 3] = Math.round(aSum / samples);
      }
    }
  }

  return encodePng(size, size, rgba);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const png = renderIcon(size);
  const outPath = path.join(OUT_DIR, `icon${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}

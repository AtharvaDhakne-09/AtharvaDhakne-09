'use strict';

const fs = require('node:fs');
const zlib = require('node:zlib');

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Minimal zero-dependency 8-bit PNG decoder.
 * Supports non-interlaced grayscale, RGB, indexed palette, gray+alpha, RGBA.
 */
function decodePng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Not a valid PNG buffer');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  const idatChunks = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) break;

    const chunk = buf.subarray(dataStart, dataEnd);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'PLTE') {
      palette = chunk;
    } else if (type === 'IDAT') {
      idatChunks.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (!width || !height || bitDepth !== 8 || interlace !== 0) {
    throw new Error(`Unsupported PNG format: ${width}x${height} depth=${bitDepth} interlace=${interlace}`);
  }

  const channelsMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = channelsMap[colorType];
  if (!bpp) throw new Error(`Unsupported PNG colorType=${colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const pixels = new Uint8Array(width * height * 4);
  let prevRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const row = new Uint8Array(stride);

    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + 1 + i];
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;

      if (filter === 0) row[i] = x;
      else if (filter === 1) row[i] = (x + a) & 0xff;
      else if (filter === 2) row[i] = (x + b) & 0xff;
      else if (filter === 3) row[i] = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) row[i] = (x + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Unsupported PNG filter=${filter}`);
    }

    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      if (colorType === 0) {
        const g = row[x];
        pixels[dst] = g; pixels[dst + 1] = g; pixels[dst + 2] = g; pixels[dst + 3] = 255;
      } else if (colorType === 2) {
        pixels[dst] = row[x * 3];
        pixels[dst + 1] = row[x * 3 + 1];
        pixels[dst + 2] = row[x * 3 + 2];
        pixels[dst + 3] = 255;
      } else if (colorType === 3) {
        const idx = row[x] * 3;
        pixels[dst] = palette ? palette[idx] : 0;
        pixels[dst + 1] = palette ? palette[idx + 1] : 0;
        pixels[dst + 2] = palette ? palette[idx + 2] : 0;
        pixels[dst + 3] = 255;
      } else if (colorType === 4) {
        const g = row[x * 2];
        pixels[dst] = g; pixels[dst + 1] = g; pixels[dst + 2] = g; pixels[dst + 3] = row[x * 2 + 1];
      } else if (colorType === 6) {
        pixels[dst] = row[x * 4];
        pixels[dst + 1] = row[x * 4 + 1];
        pixels[dst + 2] = row[x * 4 + 2];
        pixels[dst + 3] = row[x * 4 + 3];
      }
    }
    prevRow = row;
  }

  return { width, height, pixels };
}

/**
 * Resample RGBA image to a 40x40 grid of contribution levels (0..4).
 */
function imageTo40x40Grid(img) {
  const size = 40;
  const lumGrid = Array.from({ length: size }, () => Array(size).fill(0));
  const flat = [];

  for (let gy = 0; gy < size; gy++) {
    const y0 = Math.floor((gy * img.height) / size);
    const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * img.height) / size));
    for (let gx = 0; gx < size; gx++) {
      const x0 = Math.floor((gx * img.width) / size);
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * img.width) / size));

      let sum = 0;
      let count = 0;
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          const i = (py * img.width + px) * 4;
          const alpha = img.pixels[i + 3] / 255;
          const l = (0.299 * img.pixels[i] + 0.587 * img.pixels[i + 1] + 0.114 * img.pixels[i + 2]) * alpha;
          sum += l;
          count++;
        }
      }
      const val = count ? sum / count : 0;
      lumGrid[gy][gx] = val;
      flat.push(val);
    }
  }

  // Contrast stretch using 5th and 95th percentiles
  const sorted = [...flat].sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.05)] ?? 0;
  const hi = sorted[Math.floor(sorted.length * 0.95)] ?? 255;
  const span = Math.max(1, hi - lo);

  return lumGrid.map((row) =>
    row.map((v) => {
      const norm = Math.max(0, Math.min(1, (v - lo) / span));
      if (norm < 0.18) return 0;
      if (norm < 0.38) return 1;
      if (norm < 0.58) return 2;
      if (norm < 0.78) return 3;
      return 4;
    })
  );
}

/**
 * Clean 40x40 stylized developer avatar silhouette fallback (levels 0..4).
 */
function buildFallback40x40Grid() {
  const size = 40;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const cx = 19.5;
  const cy = 19.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Outer circular frame + subtle ambient matrix texture
      if (dist > 18.8) {
        grid[y][x] = (x + y) % 7 === 0 ? 1 : 0;
        continue;
      }
      if (dist > 17.3) {
        grid[y][x] = 2;
        continue;
      }

      // Background inside badge
      let level = (x * 3 + y * 5) % 11 === 0 ? 1 : 0;

      // Shoulders / hoodie silhouette
      const shoulderDist = Math.sqrt((dx / 13.5) ** 2 + ((y - 37) / 14.5) ** 2);
      if (shoulderDist <= 1.0 && y >= 24) {
        level = shoulderDist < 0.72 ? 3 : 2;
        // Hoodie collar accent
        if (Math.abs(dx) < 4.5 && y >= 24 && y <= 29) {
          level = 4;
        }
      }

      // Head silhouette
      const headDist = Math.sqrt((dx / 7.2) ** 2 + ((y - 14.5) / 8.2) ** 2);
      if (headDist <= 1.0) {
        level = 3;
        // Hair cap
        if (y < 11.5 || (y < 13.5 && Math.abs(dx) > 4.5)) {
          level = 4;
        }
        // Glasses / visor highlight
        if (y >= 13 && y <= 15 && ((x >= 14 && x <= 18) || (x >= 21 && x <= 25))) {
          level = 4;
        }
        if (y === 14 && x >= 18 && x <= 21) {
          level = 2;
        }
        // Smile
        if (y === 19 && Math.abs(dx) <= 2.2) {
          level = 4;
        }
      }

      grid[y][x] = level;
    }
  }

  return grid;
}

function getAvatar40x40Grid(avatarPath, avatarBuffer) {
  if (avatarPath && fs.existsSync(avatarPath)) {
    try {
      const img = decodePng(fs.readFileSync(avatarPath));
      return { grid: imageTo40x40Grid(img), source: 'local-png' };
    } catch (err) {
      console.warn(`[avatar] Could not decode ${avatarPath}: ${err.message}`);
    }
  }

  if (avatarBuffer) {
    try {
      const img = decodePng(avatarBuffer);
      return { grid: imageTo40x40Grid(img), source: 'github-png' };
    } catch (err) {
      console.warn(`[avatar] Could not decode fetched GitHub PNG: ${err.message}`);
    }
  }

  return { grid: buildFallback40x40Grid(), source: 'procedural-fallback' };
}

module.exports = {
  decodePng,
  imageTo40x40Grid,
  buildFallback40x40Grid,
  getAvatar40x40Grid,
};

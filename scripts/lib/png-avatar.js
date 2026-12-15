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

// ---------------------------------------------------------------------------
// Minimal baseline JPEG decoder (SOF0, 8-bit, Huffman, optional restart
// markers, 4:4:4 / 4:2:2 / 4:2:0 sampling). GitHub serves avatars as JPEG,
// so this is required to pixelate the real profile photo with zero deps.
// ---------------------------------------------------------------------------

const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];

const IDCT_COS = Array.from({ length: 8 }, (_, x) =>
  Array.from({ length: 8 }, (_, u) => Math.cos(((2 * x + 1) * u * Math.PI) / 16))
);

function idctBlock(coef) {
  const tmp = new Float32Array(64);
  const out = new Uint8Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let u = 0; u < 8; u++) {
        sum += (u === 0 ? Math.SQRT1_2 : 1) * coef[y * 8 + u] * IDCT_COS[x][u];
      }
      tmp[y * 8 + x] = sum;
    }
  }
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let v = 0; v < 8; v++) {
        sum += (v === 0 ? Math.SQRT1_2 : 1) * tmp[v * 8 + x] * IDCT_COS[y][v];
      }
      const val = Math.round(sum * 0.25 + 128);
      out[y * 8 + x] = val < 0 ? 0 : val > 255 ? 255 : val;
    }
  }
  return out;
}

class JpegBitReader {
  constructor(data, pos) {
    this.data = data;
    this.pos = pos;
    this.bitBuf = 0;
    this.bitCnt = 0;
    this.restartSeen = false;
  }

  nextByte() {
    if (this.pos >= this.data.length) return 0xff;
    let b = this.data[this.pos++];
    if (b === 0xff) {
      const m = this.data[this.pos];
      if (m === 0x00) {
        this.pos++;
        return 0xff;
      }
      if (m >= 0xd0 && m <= 0xd7) {
        this.restartSeen = true;
        this.pos += 2;
        return this.nextByte();
      }
      if (m === 0xff) return this.nextByte(); // padding byte
      return 0xff; // entropy end / other marker: pad with 1-bits
    }
    return b;
  }

  getBit() {
    if (this.bitCnt === 0) {
      this.bitBuf = this.nextByte();
      this.bitCnt = 8;
    }
    this.bitCnt--;
    return (this.bitBuf >> this.bitCnt) & 1;
  }

  getBits(n) {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | this.getBit();
    return v;
  }

  alignToRestart() {
    this.bitCnt = 0;
    this.bitBuf = 0;
    if (this.restartSeen) {
      this.restartSeen = false;
    } else if (
      this.data[this.pos] === 0xff &&
      this.data[this.pos + 1] >= 0xd0 &&
      this.data[this.pos + 1] <= 0xd7
    ) {
      this.pos += 2;
    }
  }
}

function buildHuffmanTable(counts, symbols) {
  const map = new Map();
  let code = 0;
  let idx = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < counts[len - 1]; i++) {
      map.set(len * 65536 + code, symbols[idx++]);
      code++;
    }
    code <<= 1;
  }
  return map;
}

function decodeJpeg(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 2 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new Error('Not a valid JPEG buffer');
  }

  const quantTables = {};
  const huffTables = { dc: {}, ac: {} };
  let frame = null;
  let restartInterval = 0;
  let pos = 2;

  const readU16 = (p) => (buf[p] << 8) | buf[p + 1];

  while (pos < buf.length - 1) {
    if (buf[pos] !== 0xff) { pos++; continue; }
    let marker = buf[pos + 1];
    while (marker === 0xff) { pos++; marker = buf[pos + 1]; }
    pos += 2;
    if (marker === 0xd9) break; // EOI
    if (marker >= 0xd0 && marker <= 0xd8) continue; // standalone
    const segLen = readU16(pos);
    const segStart = pos + 2;
    const segEnd = pos + segLen;

    if (marker === 0xdb) {
      // DQT
      let p = segStart;
      while (p < segEnd) {
        const pq = buf[p] >> 4;
        const tq = buf[p] & 0x0f;
        p++;
        const table = new Array(64);
        if (pq === 0) {
          for (let i = 0; i < 64; i++) table[i] = buf[p++];
        } else {
          for (let i = 0; i < 64; i++) { table[i] = readU16(p); p += 2; }
        }
        quantTables[tq] = table;
      }
    } else if (marker === 0xc4) {
      // DHT
      let p = segStart;
      while (p < segEnd) {
        const cls = buf[p] >> 4;
        const id = buf[p] & 0x0f;
        p++;
        const counts = Array.from(buf.subarray(p, p + 16));
        p += 16;
        const total = counts.reduce((a, b) => a + b, 0);
        const symbols = Array.from(buf.subarray(p, p + total));
        p += total;
        huffTables[cls === 0 ? 'dc' : 'ac'][id] = buildHuffmanTable(counts, symbols);
      }
    } else if (marker === 0xdd) {
      restartInterval = readU16(segStart);
    } else if (marker === 0xc0 || marker === 0xc1) {
      const precision = buf[segStart];
      if (precision !== 8) throw new Error(`Unsupported JPEG precision ${precision}`);
      const height = readU16(segStart + 1);
      const width = readU16(segStart + 3);
      const ncomp = buf[segStart + 5];
      const comps = [];
      for (let i = 0; i < ncomp; i++) {
        const p = segStart + 6 + i * 3;
        comps.push({ id: buf[p], h: buf[p + 1] >> 4, v: buf[p + 1] & 0x0f, tq: buf[p + 2] });
      }
      frame = { width, height, comps };
    } else if (marker === 0xc2) {
      throw new Error('Progressive JPEG (SOF2) is not supported by the avatar decoder');
    } else if (marker === 0xda) {
      // SOS: decode the scan and finish.
      if (!frame) throw new Error('JPEG scan encountered before frame header');
      const nscan = buf[segStart];
      const scanComps = [];
      for (let i = 0; i < nscan; i++) {
        const p = segStart + 1 + i * 2;
        scanComps.push({ id: buf[p], td: buf[p + 1] >> 4, ta: buf[p + 1] & 0x0f });
      }
      const dataStart = segStart + 1 + nscan * 2 + 3;
      return decodeJpegScan(buf, dataStart, frame, scanComps, quantTables, huffTables, restartInterval);
    }
    pos = segEnd;
  }
  throw new Error('JPEG contains no decodable scan data');
}

function decodeJpegScan(buf, dataStart, frame, scanComps, quantTables, huffTables, restartInterval) {
  const { width: imgW, height: imgH } = frame;
  const hMax = Math.max(...frame.comps.map((c) => c.h));
  const vMax = Math.max(...frame.comps.map((c) => c.v));
  const mcusX = Math.ceil(imgW / (hMax * 8));
  const mcusY = Math.ceil(imgH / (vMax * 8));

  for (const c of frame.comps) {
    c.planeW = mcusX * c.h * 8;
    c.planeH = mcusY * c.v * 8;
    c.plane = new Uint8Array(c.planeW * c.planeH);
    c.dcPred = 0;
    const scan = scanComps.find((s) => s.id === c.id) || scanComps[frame.comps.indexOf(c)];
    c.dcTable = huffTables.dc[scan.td];
    c.acTable = huffTables.ac[scan.ta];
    c.quant = quantTables[c.tq];
    if (!c.dcTable || !c.acTable || !c.quant) throw new Error('JPEG missing Huffman/quantization table');
  }

  const reader = new JpegBitReader(buf, dataStart);
  const decodeHuff = (table) => {
    let code = 0;
    for (let len = 1; len <= 16; len++) {
      code = (code << 1) | reader.getBit();
      const sym = table.get(len * 65536 + code);
      if (sym !== undefined) return sym;
    }
    throw new Error('Invalid Huffman code in JPEG scan');
  };
  const receiveExtend = (n) => {
    if (n === 0) return 0;
    let v = reader.getBits(n);
    if (v < (1 << (n - 1))) v -= (1 << n) - 1;
    return v;
  };

  let mcuCount = 0;
  const coef = new Float32Array(64);
  for (let my = 0; my < mcusY; my++) {
    for (let mx = 0; mx < mcusX; mx++) {
      for (const c of frame.comps) {
        for (let by = 0; by < c.v; by++) {
          for (let bx = 0; bx < c.h; bx++) {
            coef.fill(0);
            const t = decodeHuff(c.dcTable);
            c.dcPred += receiveExtend(t);
            coef[0] = c.dcPred * c.quant[0];
            let k = 1;
            while (k < 64) {
              const rs = decodeHuff(c.acTable);
              const r = rs >> 4;
              const s = rs & 15;
              if (s === 0) {
                if (r === 15) { k += 16; continue; }
                break;
              }
              k += r;
              if (k > 63) break;
              coef[ZIGZAG[k]] = receiveExtend(s) * c.quant[k];
              k++;
            }
            const pixels = idctBlock(coef);
            const ox = (mx * c.h + bx) * 8;
            const oy = (my * c.v + by) * 8;
            for (let y = 0; y < 8; y++) {
              const row = (oy + y) * c.planeW + ox;
              for (let x = 0; x < 8; x++) c.plane[row + x] = pixels[y * 8 + x];
            }
          }
        }
      }
      mcuCount++;
      if (restartInterval > 0 && mcuCount % restartInterval === 0 && mcuCount < mcusX * mcusY) {
        for (const c of frame.comps) c.dcPred = 0;
        reader.alignToRestart();
      }
    }
  }

  const pixels = new Uint8Array(imgW * imgH * 4);
  const sample = (c, x, y) => {
    const px = Math.min(c.planeW - 1, Math.floor(x * (c.h / hMax)));
    const py = Math.min(c.planeH - 1, Math.floor(y * (c.v / vMax)));
    return c.plane[py * c.planeW + px];
  };
  const isRGB = frame.comps.length === 3 && frame.comps[0].id === 82 && frame.comps[1].id === 71;
  for (let y = 0; y < imgH; y++) {
    for (let x = 0; x < imgW; x++) {
      const o = (y * imgW + x) * 4;
      if (frame.comps.length === 1) {
        const g = sample(frame.comps[0], x, y);
        pixels[o] = g; pixels[o + 1] = g; pixels[o + 2] = g;
      } else if (isRGB) {
        pixels[o] = sample(frame.comps[0], x, y);
        pixels[o + 1] = sample(frame.comps[1], x, y);
        pixels[o + 2] = sample(frame.comps[2], x, y);
      } else {
        const Y = sample(frame.comps[0], x, y);
        const Cb = sample(frame.comps[1], x, y) - 128;
        const Cr = sample(frame.comps[2], x, y) - 128;
        pixels[o] = clamp255(Y + 1.402 * Cr);
        pixels[o + 1] = clamp255(Y - 0.34414 * Cb - 0.71414 * Cr);
        pixels[o + 2] = clamp255(Y + 1.772 * Cb);
      }
      pixels[o + 3] = 255;
    }
  }
  return { width: imgW, height: imgH, pixels };
}

function clamp255(v) {
  const r = Math.round(v);
  return r < 0 ? 0 : r > 255 ? 255 : r;
}

function decodeImageBuffer(buf) {
  if (Buffer.isBuffer(buf) && buf[0] === 0xff && buf[1] === 0xd8) return decodeJpeg(buf);
  return decodePng(buf);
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
      const img = decodeImageBuffer(fs.readFileSync(avatarPath));
      return { grid: imageTo40x40Grid(img), source: 'local-image' };
    } catch (err) {
      console.warn(`[avatar] Could not decode ${avatarPath}: ${err.message}`);
    }
  }

  if (avatarBuffer) {
    try {
      const img = decodeImageBuffer(avatarBuffer);
      return { grid: imageTo40x40Grid(img), source: 'github-avatar' };
    } catch (err) {
      console.warn(`[avatar] Could not decode fetched GitHub avatar: ${err.message}`);
    }
  }

  return { grid: buildFallback40x40Grid(), source: 'procedural-fallback' };
}

module.exports = {
  decodePng,
  decodeJpeg,
  decodeImageBuffer,
  imageTo40x40Grid,
  buildFallback40x40Grid,
  getAvatar40x40Grid,
};

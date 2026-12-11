// Generates simple PNG icons (no dependencies) into public/.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (2 * size);
      // diagonal cyan -> rose gradient, rounded corners
      const r = Math.round(34 + (244 - 34) * t), g = Math.round(211 + (63 - 211) * t), b = Math.round(238 + (94 - 238) * t);
      const rad = size * 0.22, cx = Math.min(x, size - 1 - x), cy = Math.min(y, size - 1 - y);
      const inCorner = cx < rad && cy < rad && Math.hypot(rad - cx, rad - cy) > rad;
      // simple stick-figure "X" mark in dark ink
      const d1 = Math.abs(x - y), d2 = Math.abs(x + y - (size - 1));
      const mark = (d1 < size * 0.08 || d2 < size * 0.08) && x > size * 0.25 && x < size * 0.75 && y > size * 0.25 && y < size * 0.75;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const [pr, pg, pb] = mark ? [11, 14, 23] : [r, g, b];
      raw[o] = pr; raw[o + 1] = pg; raw[o + 2] = pb; raw[o + 3] = inCorner ? 0 : 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync('public', { recursive: true });
for (const s of [16, 48, 128]) writeFileSync(`public/icon${s}.png`, png(s));
console.log('icons written');

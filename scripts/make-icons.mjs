// Tạo icon PNG (không cần thư viện): nền xanh nhạt, mặt Rubik 3x3 có ngôi sao.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = px(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const BG = hex('#EEF4FF'), BODY = hex('#1B1F2A');
const COLS = ['#E63946', '#FFFFFF', '#22A55B', '#FFD43B', '#FFFFFF', '#1E6FE0', '#FF8A1F', '#FFFFFF', '#E63946'].map(hex);
const STAR = hex('#FFC21A');
function inStar(px, py, cx, cy, R) {
  // điểm trong ngôi sao 5 cánh
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? R * 0.45 : R; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function draw(size, pad) {
  const s = size, m = s * pad, w = s - 2 * m, cell = w / 3, gap = cell * 0.08, rad = cell * 0.18;
  return png(s, (x, y) => {
    if (x < m || y < m || x >= s - m || y >= s - m) return BG;
    const lx = x - m, ly = y - m;
    const ci = Math.min(2, Math.floor(lx / cell)), cj = Math.min(2, Math.floor(ly / cell));
    const ox = lx - ci * cell, oy = ly - cj * cell;
    if (ox < gap || oy < gap || ox > cell - gap || oy > cell - gap) return BODY;
    // bo góc
    const ex = Math.max(gap + rad - ox, ox - (cell - gap - rad), 0), ey = Math.max(gap + rad - oy, oy - (cell - gap - rad), 0);
    if (ex * ex + ey * ey > rad * rad) return BODY;
    if (ci === 1 && cj === 1 && inStar(ox, oy, cell / 2, cell / 2 + cell * 0.03, cell * 0.36)) return STAR;
    return COLS[cj * 3 + ci];
  });
}
writeFileSync('public/icon-192.png', draw(192, 0.12));
writeFileSync('public/icon-512.png', draw(512, 0.16));
writeFileSync('public/apple-touch-icon.png', draw(180, 0.1));
console.log('ok');

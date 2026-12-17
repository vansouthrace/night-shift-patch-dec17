import fs from 'node:fs';
import zlib from 'node:zlib';

// Retro-futuristic mission patch for an autonomous night-shift AI operator.
// Pure Node PNG encoder (zlib + CRC32), all artwork drawn into a pixel buffer.
const W = 1024, H = 1024;
const buf = new Uint8Array(W * H * 4);
type RGB = [number, number, number];
const NAVY: RGB = [10, 18, 46], DEEP: RGB = [5, 8, 28], GOLD: RGB = [245, 183, 49];
const CREAM: RGB = [255, 243, 214], CYAN: RGB = [64, 224, 255], STEEL: RGB = [196, 210, 228];
const DARK: RGB = [16, 24, 48], RED: RGB = [232, 72, 72];

function set(x: number, y: number, c: RGB) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
}
function circle(cx: number, cy: number, r: number, c: RGB) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, c);
}
function ring(cx: number, cy: number, r: number, thick: number, c: RGB) {
  for (let y = Math.floor(cy - r - thick); y <= cy + r + thick; y++)
    for (let x = Math.floor(cx - r - thick); x <= cx + r + thick; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= r - thick / 2 && d <= r + thick / 2) set(x, y, c);
    }
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
    const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
    if (dx * dx + dy * dy <= r * r) set(x, y, c);
  }
}
function poly(pts: [number, number][], c: RGB) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) set(x, y, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, thick: number, c: RGB) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2;
  for (let s = 0; s <= steps; s++)
    circle(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps, thick / 2, c);
}

// 5x7 bitmap font, only the glyphs this patch needs.
const FONT: Record<string, string[]> = {
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  I: ['01110','00100','00100','00100','00100','00100','01110'],
  G: ['01110','10001','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};
function text(str: string, cx: number, y: number, scale: number, c: RGB, tracking = 1) {
  const cw = (5 + tracking) * scale;
  let x = cx - (str.length * cw - tracking * scale) / 2;
  for (const ch of str) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if (glyph[row][col] === '1')
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) set(x + col * scale + dx, y + row * scale + dy, c);
    x += cw;
  }
}

// Background + patch body
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, DEEP);
circle(512, 512, 478, GOLD);
circle(512, 512, 438, NAVY);
ring(512, 512, 458, 5, DARK);
// stitched seam
for (let a = 0; a < Math.PI * 2; a += 0.055)
  circle(512 + Math.cos(a) * 458, 512 + Math.sin(a) * 458, 4, CREAM);
// stars (deterministic)
let seed = 1234567;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let i = 0; i < 150; i++) {
  const a = rnd() * Math.PI * 2, r = 60 + rnd() * 360;
  const x = 512 + Math.cos(a) * r, y = 512 + Math.sin(a) * r;
  if (y > 720) continue;
  circle(x, y, rnd() < 0.12 ? 4 : 2, rnd() < 0.3 ? CYAN : CREAM);
}
// crescent moon, top right, kept clear of the ring and lettering
circle(748, 262, 54, GOLD);
circle(774, 244, 47, NAVY);
// orbit ellipse behind the operator + satellite
for (let t = 0; t < Math.PI * 2; t += 0.004) {
  const ex = Math.cos(t) * 360, ey = Math.sin(t) * 118;
  const rot = -0.32;
  const x = 512 + ex * Math.cos(rot) - ey * Math.sin(rot);
  const y = 500 + ex * Math.sin(rot) + ey * Math.cos(rot);
  circle(x, y, 5, CYAN);
}
circle(196, 618, 17, RED); circle(196, 618, 8, CREAM);
// top lettering
text('OPERATOR', 512, 128, 8, CREAM, 2);
line(332, 205, 692, 205, 5, GOLD);

// Robot operator silhouette
line(512, 292, 512, 238, 10, STEEL);
circle(512, 228, 17, RED); circle(512, 228, 8, CREAM);
rrect(342, 292, 682, 572, 84, STEEL);          // head shell
rrect(342, 292, 682, 572, 84, STEEL);
rrect(372, 330, 652, 532, 64, DARK);           // visor
circle(458, 424, 34, CYAN); circle(566, 424, 34, CYAN);   // eyes
circle(458, 424, 14, CREAM); circle(566, 424, 14, CREAM);
line(462, 500, 562, 500, 10, CYAN);            // mouth light bar
rrect(306, 396, 348, 492, 18, GOLD);           // ear caps
rrect(676, 396, 718, 492, 18, GOLD);
line(697, 492, 640, 548, 9, GOLD);             // headset mic boom
circle(634, 552, 13, RED);
rrect(472, 560, 552, 648, 16, STEEL);          // neck post
poly([[392, 640], [632, 640], [712, 762], [312, 762]], STEEL);  // shoulders
poly([[452, 640], [572, 640], [612, 762], [412, 762]], DARK);   // chest plate
circle(512, 700, 26, CYAN); circle(512, 700, 12, CREAM);        // core light

// Banner + main lettering
poly([[172, 756], [852, 756], [812, 862], [212, 862]], GOLD);
poly([[190, 770], [834, 770], [800, 848], [224, 848]], DARK);
text('NIGHT SHIFT', 512, 782, 9, CREAM);
text('03:00', 512, 884, 6, GOLD, 2);

// PNG encode
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(buf.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
fs.mkdirSync('/output', { recursive: true });
fs.writeFileSync('/output/entry.png', png);
console.log(`Wrote /output/entry.png (${png.length} bytes, ${W}x${H})`);

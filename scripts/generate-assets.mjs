/**
 * Generates the PWA PNG icons into public/icons/ with zero dependencies.
 *
 * Why: the repository is pushed through a text-only snapshot flow, so binary
 * PNGs are gitignored and regenerated instead — locally and in the deploy
 * workflow. Run after cloning:
 *
 *   npm run generate-assets
 *
 * The artwork is a node-graph "N" (Academy/NetLab/Toolbox/Analytics as
 * connected nodes) in the app's accent colors on the dark background,
 * kept inside the maskable safe zone so one drawing serves every purpose.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const BG = [0x0b, 0x10, 0x20, 255];
const ACCENT = [0x7c, 0x6c, 0xff, 255];
const ACCENT2 = [0x22, 0xc8, 0xa5, 255];
const LIGHT = [0xee, 0xf1, 0xff, 255];

// Node positions (fractions of size) forming an "N": two verticals + diagonal.
const NODES = [
  { x: 0.3, y: 0.7, r: 0.075, color: ACCENT2 },
  { x: 0.3, y: 0.3, r: 0.075, color: ACCENT },
  { x: 0.7, y: 0.7, r: 0.075, color: ACCENT },
  { x: 0.7, y: 0.3, r: 0.075, color: ACCENT2 },
];
const EDGES = [
  [0, 1],
  [1, 2],
  [2, 3],
];

function blend(dst, src, alpha) {
  for (let i = 0; i < 3; i++) dst[i] = Math.round(src[i] * alpha + dst[i] * (1 - alpha));
}

function render(size) {
  const px = new Uint8Array(size * size * 4);
  const at = (x, y) => (y * size + x) * 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = at(x, y);
      // Subtle radial glow toward the top-right, like the app background.
      const dx = x / size - 0.85;
      const dy = y / size + 0.1;
      const glow = Math.max(0, 1 - Math.hypot(dx, dy) / 0.75) * 0.55;
      px[i] = Math.round(BG[0] + (0x2a - BG[0]) * glow);
      px[i + 1] = Math.round(BG[1] + (0x23 - BG[1]) * glow);
      px[i + 2] = Math.round(BG[2] + (0x70 - BG[2]) * glow);
      px[i + 3] = 255;
    }
  }

  const distToSegment = (pxX, pxY, ax, ay, bx, by) => {
    const vx = bx - ax;
    const vy = by - ay;
    const t = Math.max(0, Math.min(1, ((pxX - ax) * vx + (pxY - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(pxX - (ax + t * vx), pxY - (ay + t * vy));
  };

  const lineHalf = size * 0.028;
  for (const [a, b] of EDGES) {
    const ax = NODES[a].x * size;
    const ay = NODES[a].y * size;
    const bx = NODES[b].x * size;
    const by = NODES[b].y * size;
    const minX = Math.max(0, Math.floor(Math.min(ax, bx) - lineHalf - 2));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(ax, bx) + lineHalf + 2));
    const minY = Math.max(0, Math.floor(Math.min(ay, by) - lineHalf - 2));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(ay, by) + lineHalf + 2));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = distToSegment(x, y, ax, ay, bx, by);
        const alpha = Math.max(0, Math.min(1, lineHalf + 1 - d));
        if (alpha > 0) {
          const i = at(x, y);
          const color = [px[i], px[i + 1], px[i + 2]];
          blend(color, LIGHT, alpha * 0.85);
          px[i] = color[0];
          px[i + 1] = color[1];
          px[i + 2] = color[2];
        }
      }
    }
  }

  for (const node of NODES) {
    const cx = node.x * size;
    const cy = node.y * size;
    const r = node.r * size;
    const minX = Math.max(0, Math.floor(cx - r - 2));
    const maxX = Math.min(size - 1, Math.ceil(cx + r + 2));
    const minY = Math.max(0, Math.floor(cy - r - 2));
    const maxY = Math.min(size - 1, Math.ceil(cy + r + 2));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const i = at(x, y);
        const color = [px[i], px[i + 1], px[i + 2]];
        const outer = Math.max(0, Math.min(1, r + 1 - d));
        if (outer > 0) blend(color, node.color, outer);
        const inner = Math.max(0, Math.min(1, r * 0.45 + 1 - d));
        if (inner > 0) blend(color, LIGHT, inner);
        px[i] = color[0];
        px[i + 1] = color[1];
        px[i + 2] = color[2];
      }
    }
  }
  return px;
}

// --- Minimal PNG encoder (RGBA, filter none) ---
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const OUTPUTS = [
  ['public/icons/icon-192.png', 192],
  ['public/icons/icon-512.png', 512],
  ['public/icons/icon-maskable-512.png', 512],
  ['public/icons/apple-touch-icon.png', 180],
];

for (const [output, size] of OUTPUTS) {
  const png = encodePng(size, render(size));
  mkdirSync(dirname(join(root, output)), { recursive: true });
  writeFileSync(join(root, output), png);
  console.log(`generated ${output} (${size}x${size}, ${png.length} bytes)`);
}

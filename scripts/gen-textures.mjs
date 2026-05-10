import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, pixelAt) {
  const rawRows = Buffer.alloc(height * (1 + width * 4));
  let o = 0;
  for (let y = 0; y < height; y++) {
    rawRows[o++] = 0;
    for (let x = 0; x < width; x++) {
      const { r, g, b, a } = pixelAt(x / (width - 1), y / (height - 1));
      rawRows[o++] = Math.round(Math.min(255, Math.max(0, r * 255)));
      rawRows[o++] = Math.round(Math.min(255, Math.max(0, g * 255)));
      rawRows[o++] = Math.round(Math.min(255, Math.max(0, b * 255)));
      rawRows[o++] = Math.round(Math.min(255, Math.max(0, a * 255)));
    }
  }
  const idat = zlib.deflateSync(rawRows, { level: 9 });
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8);
  ihdrData.writeUInt8(6, 9);
  ihdrData.writeUInt8(0, 10);
  ihdrData.writeUInt8(0, 11);
  ihdrData.writeUInt8(0, 12);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdrData), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const W = 256;
const H = 256;

const gens = [
  {
    file: 'panel-aurora.png',
    fn: (u, v) => ({
      r: 0.15 + v * 0.6,
      g: 0.2 + u * 0.5 + v * 0.25,
      b: 0.55 + (1 - u) * 0.35,
      a: 0.94,
    }),
  },
  {
    file: 'panel-neon-teal.png',
    fn: (u, v) => ({
      r: u * 0.25 + v * 0.08,
      g: 0.55 + u * 0.35,
      b: 0.55 + v * 0.4,
      a: 0.95,
    }),
  },
  {
    file: 'panel-magenta-dusk.png',
    fn: (u, v) => ({
      r: 0.45 + u * 0.45,
      g: 0.12 + (1 - u) * 0.25,
      b: 0.35 + v * 0.45,
      a: 0.93,
    }),
  },
  {
    file: 'panel-copper-glow.png',
    fn: (u, v) => ({
      r: 0.55 + v * 0.35,
      g: 0.25 + u * 0.3,
      b: 0.08 + (1 - v) * 0.12,
      a: 0.92,
    }),
  },
  {
    file: 'panel-violet-haze.png',
    fn: (u, v) => ({
      r: 0.35 + u * 0.25,
      g: 0.15 + v * 0.35,
      b: 0.6 + (1 - u) * 0.25,
      a: 0.94,
    }),
  },
  {
    file: 'panel-lime-pulse.png',
    fn: (u, v) => ({
      r: 0.2 + v * 0.15,
      g: 0.55 + u * 0.4 + (1 - v) * 0.1,
      b: 0.15 + u * 0.2,
      a: 0.91,
    }),
  },
  {
    file: 'panel-deep-ocean.png',
    fn: (u, v) => ({
      r: 0.05 + v * 0.12,
      g: 0.12 + u * 0.25,
      b: 0.42 + v * 0.45,
      a: 0.95,
    }),
  },
  {
    file: 'panel-ember-streak.png',
    fn: (u, v) => ({
      r: 0.5 + Math.sin(u * Math.PI * 4) * 0.35,
      g: 0.2 + v * 0.45,
      b: u * 0.18,
      a: 0.9,
    }),
  },
];

const outDir = path.join(scriptDir, '..', 'src', 'assets', 'textures');
fs.mkdirSync(outDir, { recursive: true });
for (const { file, fn } of gens) {
  const buf = encodePng(W, H, fn);
  fs.writeFileSync(path.join(outDir, file), buf);
  console.log('wrote', file);
}

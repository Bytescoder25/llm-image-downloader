import { mkdir, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";

const outDir = new URL("../extension/assets/", import.meta.url);
const CRC_TABLE = createCrcTable();

await mkdir(outDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  await writeFile(new URL(`icon-${size}.png`, outDir), createIconPng(size));
}

function createIconPng(size) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const row = y * (stride + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const offset = row + 1 + x * 4;
      const inside = roundedRect(x + 0.5, y + 0.5, size, size * 0.22);
      raw[offset] = inside ? 28 : 0;
      raw[offset + 1] = inside ? 78 : 0;
      raw[offset + 2] = inside ? 138 : 0;
      raw[offset + 3] = inside ? 255 : 0;
      drawFrame(raw, size, x, y, offset, inside);
    }
  }

  return Buffer.concat([
    pngSignature(),
    chunk("IHDR", ihdr(size, size)),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

function drawFrame(raw, size, x, y, offset, inside) {
  if (!inside) return;
  const margin = Math.max(2, Math.round(size * 0.18));
  const inFrame = x >= margin && y >= margin && x < size - margin && y < size - margin;
  const mountain = y > size * 0.58 && y < size - margin && x > margin && x < size - margin
    && y > size - margin - Math.abs(x - size * 0.62) * 0.7;
  const sun = (x - size * 0.68) ** 2 + (y - size * 0.36) ** 2 < (size * 0.08) ** 2;
  if (inFrame) {
    raw[offset] = 232;
    raw[offset + 1] = 241;
    raw[offset + 2] = 250;
  }
  if (mountain) {
    raw[offset] = 46;
    raw[offset + 1] = 125;
    raw[offset + 2] = 110;
  }
  if (sun) {
    raw[offset] = 242;
    raw[offset + 1] = 184;
    raw[offset + 2] = 75;
  }
}

function roundedRect(x, y, size, radius) {
  const min = radius;
  const max = size - radius;
  const cx = Math.min(Math.max(x, min), max);
  const cy = Math.min(Math.max(y, min), max);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function pngSignature() {
  return Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
}

function ihdr(width, height) {
  const buffer = Buffer.alloc(13);
  buffer.writeUInt32BE(width, 0);
  buffer.writeUInt32BE(height, 4);
  buffer[8] = 8;
  buffer[9] = 6;
  return buffer;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function createCrcTable() {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
}

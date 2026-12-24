// Generate valid dummy image and video fixtures for Playwright tests.
// Usage: node scripts/generate-fixtures.mjs
// Images use a tiny dependency-free PNG encoder. Videos need ffmpeg in PATH.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

const OUT = resolve("tests/fixtures");
mkdirSync(OUT, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function makePng(width, height, [r, g, b]) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.alloc(1 + width * 3);
  row[0] = 0;
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = r;
    row[2 + x * 3] = g;
    row[3 + x * 3] = b;
  }
  const raw = Buffer.concat(Array.from({ length: height }, (_, y) => Buffer.from(row.map((v, i) => (i === 0 ? v : Math.max(0, Math.min(255, v - (y % 16))))))));
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const images = [
  ["sample.png", 64, 48, [56, 189, 248]],
  ["second.png", 64, 48, [52, 211, 153]],
  ["third.png", 64, 48, [251, 146, 60]],
];
for (const [name, w, h, color] of images) {
  writeFileSync(resolve(OUT, name), makePng(w, h, color));
  console.log("wrote", name);
}

function makeVideo(name, color) {
  try {
    execFileSync(
      "ffmpeg",
      [
        "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", `color=c=${color}:s=64x48:d=1:r=10`,
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-an", resolve(OUT, name),
      ],
      { stdio: "inherit" }
    );
    console.log("wrote", name);
  } catch (error) {
    console.error(`Could not generate ${name}. Install ffmpeg and rerun.`, error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

makeVideo("clip-a.mp4", "navy");
makeVideo("clip-b.mp4", "maroon");

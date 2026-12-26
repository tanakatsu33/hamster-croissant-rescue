import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Entry requirements (make.fun program/v1, judged image).
const REQUIRED_SIZE = 1024; // width and height in pixels
const MAX_BYTES = 1_048_576; // 1 MiB
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Validate the entry image and return its dimensions.
 * PNG layout: 8-byte signature, then the IHDR chunk
 * (4-byte length, "IHDR" type, width u32 BE @16, height u32 BE @20).
 * Throws a descriptive Error on any violation.
 */
function validateEntryPng(buf: Buffer): { width: number; height: number } {
  if (buf.length < 24 || !PNG_SIGNATURE.every((b, i) => buf[i] === b)) {
    throw new Error("entry.png: not a PNG (bad magic bytes)");
  }
  // The first chunk must be IHDR per the PNG spec.
  const chunkType = buf.toString("ascii", 12, 16);
  if (chunkType !== "IHDR") {
    throw new Error(`entry.png: first chunk is "${chunkType}", expected "IHDR"`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== REQUIRED_SIZE || height !== REQUIRED_SIZE) {
    throw new Error(
      `entry.png: expected ${REQUIRED_SIZE}x${REQUIRED_SIZE}, got ${width}x${height}`,
    );
  }
  if (buf.length > MAX_BYTES) {
    throw new Error(`entry.png: ${buf.length} bytes exceeds ${MAX_BYTES} limit`);
  }
  return { width, height };
}

// Resolve paths: the image is bundled next to this script.
const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const dest = join(outDir, "entry.png");

// Validate first, then copy the exact bytes unchanged.
const buf = readFileSync(src);
const { width, height } = validateEntryPng(buf);

mkdirSync(outDir, { recursive: true });
writeFileSync(dest, buf);
console.log(`wrote ${dest} (${buf.length} bytes, ${width}x${height})`);

// Generates a handful of solid-colour sample images so the demo is reproducible
// without committing binaries or downloading anything. Uses sharp (which ships
// with transformers.js). Point the indexer at your own photos for real results.

import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";

const COLOURS: Record<string, { r: number; g: number; b: number }> = {
  red: { r: 220, g: 30, b: 30 },
  green: { r: 30, g: 180, b: 60 },
  blue: { r: 30, g: 90, b: 220 },
  yellow: { r: 240, g: 220, b: 40 },
  orange: { r: 240, g: 130, b: 20 },
  purple: { r: 130, g: 40, b: 180 },
};

async function main(): Promise<void> {
  const dir = "samples";
  await mkdir(dir, { recursive: true });
  for (const [name, bg] of Object.entries(COLOURS)) {
    const path = join(dir, `${name}.png`);
    await sharp({ create: { width: 224, height: 224, channels: 3, background: bg } })
      .png()
      .toFile(path);
    process.stdout.write(`wrote ${path}\n`);
  }
}

main().catch((err) => {
  process.stderr.write(`error: ${err.message}\n`);
  process.exit(1);
});

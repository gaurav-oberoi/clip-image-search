// Walks a directory for images, embeds them with CLIP, and builds an ImageStore.

import { readdir, stat } from "node:fs/promises";
import { extname, join } from "node:path";

import type { Embedder } from "./embedder.js";
import { ImageStore } from "./store.js";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"]);

export async function collectImages(root: string): Promise<string[]> {
  const found: string[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith(".")) await walk(full);
      } else if (entry.isFile() && IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        found.push(full);
      }
    }
  }

  await walk(root);
  return found.sort();
}

export async function buildIndex(
  root: string,
  embedder: Embedder,
  onProgress?: (done: number, total: number) => void,
): Promise<ImageStore> {
  const paths = await collectImages(root);
  const store = new ImageStore(embedder.dimensions);

  const batchSize = 16;
  for (let i = 0; i < paths.length; i += batchSize) {
    const batch = paths.slice(i, i + batchSize);
    const vectors = await embedder.embedImages(batch);
    batch.forEach((path, j) => store.add(path, vectors[j]));
    onProgress?.(Math.min(i + batchSize, paths.length), paths.length);
  }
  return store;
}

export async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

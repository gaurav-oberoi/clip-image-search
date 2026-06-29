import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { Embedder } from "./embedder.js";
import { buildIndex, collectImages } from "./indexer.js";

// A deterministic stand-in for CLIP: images and text are embedded into the same
// tiny "colour space", so a colour word in the query matches the colour image.
const COLOURS = ["red", "green", "blue", "yellow"];

function vec(text: string): number[] {
  const lower = text.toLowerCase();
  const raw = COLOURS.map((c) => (lower.includes(c) ? 1 : 0));
  const norm = Math.sqrt(raw.reduce((s, v) => s + v * v, 0)) || 1;
  return raw.map((v) => v / norm);
}

class FakeClip implements Embedder {
  readonly dimensions = COLOURS.length;
  async embedImages(paths: string[]): Promise<number[][]> {
    return paths.map((p) => vec(p));
  }
  async embedText(text: string): Promise<number[]> {
    return vec(text);
  }
}

async function makeImageDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "clip-"));
  for (const c of ["red", "green", "blue"]) {
    await writeFile(join(dir, `${c}.png`), "fake-image-bytes");
  }
  await writeFile(join(dir, "notes.txt"), "not an image"); // should be ignored
  await mkdir(join(dir, ".hidden"), { recursive: true });
  await writeFile(join(dir, ".hidden", "skip.png"), "x"); // hidden dir ignored
  return dir;
}

describe("collectImages", () => {
  it("finds images and ignores non-images and hidden dirs", async () => {
    const dir = await makeImageDir();
    const files = await collectImages(dir);
    expect(files.filter((f) => f.endsWith(".png")).length).toBe(3);
    expect(files.some((f) => f.endsWith("notes.txt"))).toBe(false);
    expect(files.some((f) => f.includes(".hidden"))).toBe(false);
  });
});

describe("buildIndex + search", () => {
  it("matches a text query to the right image", async () => {
    const dir = await makeImageDir();
    const store = await buildIndex(dir, new FakeClip());
    expect(store.size).toBe(3);

    const q = await new FakeClip().embedText("a photo that is blue");
    const top = store.search(q, 1)[0];
    expect(top.path.endsWith("blue.png")).toBe(true);
  });
});

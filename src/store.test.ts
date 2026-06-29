import { describe, expect, it } from "vitest";

import { ImageStore, dot } from "./store.js";

describe("dot", () => {
  it("computes the dot product", () => {
    expect(dot([1, 0, 0], [1, 0, 0])).toBe(1);
    expect(dot([1, 0, 0], [0, 1, 0])).toBe(0);
  });
});

describe("ImageStore", () => {
  it("ranks the most similar image first", () => {
    const store = new ImageStore(3);
    store.add("red.png", [1, 0, 0]);
    store.add("blue.png", [0, 0, 1]);
    store.add("reddish.png", [0.8, 0, 0.2]);

    const hits = store.search([1, 0, 0], 2);
    expect(hits[0].path).toBe("red.png");
    expect(hits[1].path).toBe("reddish.png");
    expect(hits[0].score).toBeGreaterThan(hits[1].score);
  });

  it("rejects wrong-dimension vectors", () => {
    const store = new ImageStore(3);
    expect(() => store.add("x.png", [1, 0])).toThrow();
  });

  it("round-trips through JSON", () => {
    const store = new ImageStore(2);
    store.add("a.png", [1, 0]);
    const restored = ImageStore.fromJSON(JSON.parse(JSON.stringify(store.toJSON())));
    expect(restored.size).toBe(1);
    expect(restored.search([1, 0], 1)[0].path).toBe("a.png");
  });

  it("rejects an unknown index version", () => {
    expect(() => ImageStore.fromJSON({ version: 2 as 1, dimensions: 2, entries: [] })).toThrow();
  });
});

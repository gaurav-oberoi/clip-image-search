// Flat in-memory image index. Vectors are L2-normalised, so a dot product is
// cosine similarity — a brute-force scan is plenty for a personal photo library.

export interface ImageEntry {
  path: string;
  vector: number[];
}

export interface SearchHit {
  path: string;
  score: number;
}

export interface SerializedIndex {
  version: 1;
  dimensions: number;
  entries: ImageEntry[];
}

export function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export class ImageStore {
  private entries: ImageEntry[] = [];

  constructor(public readonly dimensions: number) {}

  add(path: string, vector: number[]): void {
    if (vector.length !== this.dimensions) {
      throw new Error(`vector has ${vector.length} dims, store expects ${this.dimensions}`);
    }
    this.entries.push({ path, vector });
  }

  get size(): number {
    return this.entries.length;
  }

  search(queryVector: number[], k = 5): SearchHit[] {
    return this.entries
      .map((e) => ({ path: e.path, score: dot(queryVector, e.vector) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  toJSON(): SerializedIndex {
    return { version: 1, dimensions: this.dimensions, entries: this.entries };
  }

  static fromJSON(data: SerializedIndex): ImageStore {
    if (data.version !== 1) throw new Error(`unsupported index version: ${data.version}`);
    const store = new ImageStore(data.dimensions);
    store.entries = data.entries;
    return store;
  }
}

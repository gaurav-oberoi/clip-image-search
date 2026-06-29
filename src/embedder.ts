// CLIP gives images and text a *shared* embedding space, so a text query can be
// matched directly against image vectors by cosine similarity. Both encoders
// run locally via transformers.js (ONNX) — no API, model cached after first use.
//
// The Embedder interface keeps the index/search code testable with a fake.

export interface Embedder {
  readonly dimensions: number;
  embedImages(paths: string[]): Promise<number[][]>;
  embedText(text: string): Promise<number[]>;
}

function l2normalize(v: number[]): number[] {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return v.map((x) => x / norm);
}

// transformers.js types are loose; describe just what we use.
type Lib = typeof import("@xenova/transformers");

export class ClipEmbedder implements Embedder {
  readonly dimensions = 512; // clip-vit-base-patch32 projection dim
  private model: string;
  private lib: Lib | null = null;
  private parts: {
    processor: any;
    vision: any;
    tokenizer: any;
    text: any;
  } | null = null;

  constructor(model = "Xenova/clip-vit-base-patch32") {
    this.model = model;
  }

  private async load() {
    if (this.parts) return this.parts;
    const lib = (this.lib ??= await import("@xenova/transformers"));
    const [processor, vision, tokenizer, text] = await Promise.all([
      lib.AutoProcessor.from_pretrained(this.model),
      lib.CLIPVisionModelWithProjection.from_pretrained(this.model),
      lib.AutoTokenizer.from_pretrained(this.model),
      lib.CLIPTextModelWithProjection.from_pretrained(this.model),
    ]);
    this.parts = { processor, vision, tokenizer, text };
    return this.parts;
  }

  async embedImages(paths: string[]): Promise<number[][]> {
    if (paths.length === 0) return [];
    const lib = (this.lib ??= await import("@xenova/transformers"));
    const { processor, vision } = await this.load();

    const out: number[][] = [];
    for (const path of paths) {
      const image = await lib.RawImage.read(path);
      const inputs = await processor(image);
      const { image_embeds } = await vision(inputs);
      out.push(l2normalize(Array.from(image_embeds.data as Float32Array)));
    }
    return out;
  }

  async embedText(text: string): Promise<number[]> {
    const { tokenizer, text: textModel } = await this.load();
    const inputs = tokenizer([text], { padding: true, truncation: true });
    const { text_embeds } = await textModel(inputs);
    return l2normalize(Array.from(text_embeds.data as Float32Array));
  }
}

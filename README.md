# clip-image-search

Search your own photo library by **describing** what you want — "a dog on a beach", "the blue one" —
instead of by filename. It uses **CLIP**, which embeds images and text into the *same* vector space,
so a text query can be matched directly against your images. Runs entirely locally via
[transformers.js](https://github.com/xenova/transformers.js) — no API key, no upload, model cached
after first run.

![clip](https://img.shields.io/badge/CLIP-local-1c3c3c) ![typescript](https://img.shields.io/badge/TypeScript-node-3178c6)

```
$ clip-search index ~/Pictures
  embedded 1240/1240 images
$ clip-search search "the color blue"
0.281  blue.png
0.251  purple.png
```

## How it works

CLIP (`clip-vit-base-patch32`) has two encoders that project into one shared 512-d space: a **vision**
encoder for images and a **text** encoder for queries ([`src/embedder.ts`](src/embedder.ts)). Index
time embeds every image; query time embeds your text the same way and ranks images by cosine
similarity over a flat index ([`src/store.ts`](src/store.ts)). Both encoders run locally in ONNX.

The encoder sits behind an [`Embedder`](src/embedder.ts) interface, so the index/search logic is
tested with a deterministic fake — no model download in CI.

## Run

```bash
npm install
npm run build

# try it on generated sample images...
npm run sample-images          # writes solid-colour PNGs to ./samples
node dist/cli.js index ./samples
node dist/cli.js search "a bright red image"

# ...or point it at your own photos
node dist/cli.js index ~/Pictures
node dist/cli.js search "sunset over water" --top 10
```

`clip-search index <dir>` then `clip-search search "<text>"`. Options: `--top <n>`, `--index <path>`.
Real photos give far richer matches than the solid-colour samples — those just make the demo
reproducible without shipping binaries.

## Tests

```bash
npm test
```

Covers the cosine store (ranking, dimension checks, JSON round-trip) and the indexer/search pipeline
against a fake embedder — so the suite runs with no model present.

## License

MIT

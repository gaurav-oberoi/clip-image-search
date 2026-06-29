#!/usr/bin/env node
// clip-search — index a folder of images and search them by text.
//
//   clip-search index <dir>        embed all images under <dir>
//   clip-search search "<text>"    find the best-matching images

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative } from "node:path";

import { ClipEmbedder } from "./embedder.js";
import { buildIndex } from "./indexer.js";
import { ImageStore, type SerializedIndex } from "./store.js";

const DEFAULT_INDEX = ".clipindex/index.json";

interface Args {
  command: string;
  positional: string[];
  top: number;
  indexPath: string;
}

function parseArgs(argv: string[]): Args {
  const rest = argv.slice(2);
  const args: Args = { command: rest.shift() ?? "", positional: [], top: 5, indexPath: DEFAULT_INDEX };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--top") args.top = Number(rest[++i]) || 5;
    else if (rest[i] === "--index") args.indexPath = rest[++i] ?? DEFAULT_INDEX;
    else args.positional.push(rest[i]);
  }
  return args;
}

async function runIndex(args: Args): Promise<void> {
  const root = args.positional[0];
  if (!root) throw new Error("usage: clip-search index <dir>");
  process.stderr.write(`Indexing images in ${root} ...\n`);

  const store = await buildIndex(root, new ClipEmbedder(), (done, total) => {
    process.stderr.write(`\r  embedded ${done}/${total} images`);
  });
  process.stderr.write("\n");

  await mkdir(dirname(args.indexPath), { recursive: true });
  await writeFile(args.indexPath, JSON.stringify(store.toJSON()));
  process.stderr.write(`Saved ${store.size} images to ${args.indexPath}\n`);
}

async function runSearch(args: Args): Promise<void> {
  const query = args.positional.join(" ").trim();
  if (!query) throw new Error('usage: clip-search search "what you are looking for"');

  let data: SerializedIndex;
  try {
    data = JSON.parse(await readFile(args.indexPath, "utf8"));
  } catch {
    throw new Error(`no index at ${args.indexPath} — run \`clip-search index <dir>\` first`);
  }

  const store = ImageStore.fromJSON(data);
  const [queryVector] = [await new ClipEmbedder().embedText(query)];

  const hits = store.search(queryVector, args.top);
  if (hits.length === 0) {
    process.stdout.write("no results\n");
    return;
  }
  for (const hit of hits) {
    process.stdout.write(`${hit.score.toFixed(3)}  ${relative(process.cwd(), hit.path)}\n`);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv);
  switch (args.command) {
    case "index":
      await runIndex(args);
      break;
    case "search":
      await runSearch(args);
      break;
    default:
      process.stderr.write(
        "clip-search — search images by text\n\n" +
          "  clip-search index <dir>        embed all images under <dir>\n" +
          '  clip-search search "<text>"    find the best-matching images\n\n' +
          "Options: --top <n>, --index <path>\n",
      );
      process.exit(args.command ? 1 : 0);
  }
}

main().catch((err) => {
  process.stderr.write(`error: ${err.message}\n`);
  process.exit(1);
});

# @comfyable/assets

## Purpose

Download output files from a ComfyUI server and resolve their `/view` URLs.
Builds on top of `@comfyable/client` — no direct networking here.

Image upload is deferred to Milestone 4, where it will be driven by
`Workflow.replaceImage`.

## Installation

```bash
pnpm add @comfyable/assets
```

## Examples

```ts
import { Outputs, collectOutputFiles } from "@comfyable/assets";
import { Client } from "@comfyable/client";
import { Execution } from "@comfyable/execution";
import { Queue } from "@comfyable/queue";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const client = new Client({ baseUrl: "http://127.0.0.1:8188" });
const ws = await client.connect();

const { promptId } = await new Queue(client).submit(prompt);
const result = await new Execution(ws, promptId).done();

const outputs = new Outputs(client);

await mkdir("./out", { recursive: true });

for (const file of collectOutputFiles({ prompt: null, outputs: result.outputs })) {
  const bytes = await outputs.download(file);
  await writeFile(join("./out", file.filename), bytes);
  console.log("wrote", file.filename, `(${bytes.length} bytes)`);
}
```

### Just need a URL?

```ts
const url = outputs.url({
  filename: "ComfyUI_00001_.png",
  subfolder: "",
  type: "output",
});
// "http://127.0.0.1:8188/view?filename=ComfyUI_00001_.png&subfolder=&type=output"
```

## API

### `new Outputs(client: Client)`

#### `outputs.url(ref: ComfyOutputFile): string`

Builds a `GET /view` URL for the given file reference. No network call.

#### `outputs.download(ref: ComfyOutputFile, options?: RequestOptions): Promise<Uint8Array>`

Downloads the file and returns raw bytes.

### `collectOutputFiles(entry: ComfyHistoryEntry): ComfyOutputFile[]`

Extracts all `ComfyOutputFile` references (images, gifs, audio) from a history
entry's `outputs` map. Silently skips malformed entries.

Useful when pulling results from `Queue.history()` rather than from live
`Execution` events.

### `ComfyOutputFile`

```ts
interface ComfyOutputFile {
  filename: string;
  subfolder: string;
  type: "output" | "temp" | "input";
}
```

Returned directly by `Execution` output events and `Queue.history()`.

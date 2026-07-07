# @comfyable/queue

## Purpose

Submit prompts, inspect the running queue, and read execution history from
ComfyUI. Builds on top of `@comfyable/client` — no direct networking here.

## Installation

```bash
pnpm add @comfyable/queue
```

## Examples

```ts
import { Client } from "@comfyable/client";
import { Queue } from "@comfyable/queue";
import type { ComfyPrompt } from "@comfyable/types";

const client = new Client({ baseUrl: "http://127.0.0.1:8188" });
const queue = new Queue(client);

// Submit a workflow prompt (raw ComfyUI node graph JSON).
// client_id is injected automatically.
const prompt: ComfyPrompt = JSON.parse(
  await readFile("workflow.json", "utf-8")
);
const { promptId, number } = await queue.submit(prompt);
console.log("submitted:", promptId, "· position:", number);

// Inspect the current queue.
const state = await queue.state();
console.log("running:", state.queue_running.length);
console.log("pending:", state.queue_pending.length);

// Read history for a single prompt.
const history = await queue.history(promptId);
const entry = history[promptId];
console.log("completed:", entry?.status?.completed);

// Cancel the currently running execution.
await queue.interrupt();

// Clear all pending jobs.
await queue.clear();
```

### Error handling

```ts
import { ComfyPromptValidationError } from "@comfyable/client";

try {
  await queue.submit(badPrompt);
} catch (err) {
  if (err instanceof ComfyPromptValidationError) {
    console.error("node errors:", err.nodeErrors);
  }
}
```

## API

### `new Queue(client: Client)`

All methods forward `RequestOptions` (timeout, signal, headers) as the last
optional argument.

| Method | Returns | ComfyUI endpoint |
|---|---|---|
| `submit(prompt, options?)` | `Promise<SubmitResult>` | `POST /prompt` |
| `history(promptId?, options?)` | `Promise<Record<string, ComfyHistoryEntry>>` | `GET /history[/{id}]` |
| `state(options?)` | `Promise<ComfyQueueState>` | `GET /queue` |
| `clear(options?)` | `Promise<void>` | `POST /queue` `{ clear: true }` |
| `deletePending(ids, options?)` | `Promise<void>` | `POST /queue` `{ delete: ids }` |
| `interrupt(options?)` | `Promise<void>` | `POST /interrupt` |

### `SubmitResult`

```ts
interface SubmitResult {
  promptId: PromptId;
  number: number;
  nodeErrors: Record<string, unknown>; // always empty (non-empty throws)
}
```

### `SubmitOptions`

Extends `RequestOptions` with:

- `extraData?: Record<string, unknown>` — forwarded as `extra_data`.
- `front?: boolean` — insert at the front of the queue.
- `number?: number` — explicit queue position.

### Errors

- `ComfyPromptValidationError` — thrown by `submit` when ComfyUI returns
  non-empty `node_errors`. Extends `ComfyHttpError`; adds `nodeErrors:
  Record<string, unknown>`.

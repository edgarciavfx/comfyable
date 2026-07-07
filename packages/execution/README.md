# @comfyable/execution

## Purpose

Track a ComfyUI prompt through its full lifecycle over the WebSocket: start,
caching, per-node progress, outputs, and terminal state (success, error, or
interruption). Filters events by `promptId` so multiple executions can be
watched concurrently over a single connection.

## Installation

```bash
pnpm add @comfyable/execution
```

## Examples

```ts
import { Client } from "@comfyable/client";
import { Execution } from "@comfyable/execution";
import { Queue } from "@comfyable/queue";

const client = new Client({ baseUrl: "http://127.0.0.1:8188" });
const ws = await client.connect();

const { promptId } = await new Queue(client).submit(prompt);

const execution = new Execution(ws, promptId);

// Subscribe to events (all optional).
execution.on("executing", (m) =>
  console.log("node:", m.data.node ?? "(done)"),
);
execution.on("progress", (m) =>
  console.log(`  ${m.data.value}/${m.data.max}`),
);
execution.on("cached", (m) =>
  console.log("cached nodes:", m.data.nodes),
);

// Await completion.
const result = await execution.done();
console.log("outputs:", result.outputs);
console.log("cached:", result.cachedNodes);
```

### Error / interruption handling

```ts
import { ComfyExecutionError } from "@comfyable/client";

try {
  await execution.done();
} catch (err) {
  if (err instanceof ComfyExecutionError) {
    if (err.interrupted) {
      console.log("interrupted at node", err.nodeId);
    } else {
      console.error(`${err.nodeType} at ${err.nodeId}:`, err.exceptionMessage);
      console.error(err.traceback?.join("\n"));
    }
  }
}
```

### Cancelling a watch

```ts
// Detaches all WS listeners without closing the socket.
// done() will never settle after this call.
execution.cancel();
```

## API

### `new Execution(ws: WsConnection, promptId: PromptId)`

Creates an execution watcher. WS subscriptions are installed immediately in
the constructor. Create the `Execution` before (or shortly after) calling
`Queue.submit` to avoid missing early events.

### Events — `execution.on(type, listener)`

| Type | Payload | Fires when |
|---|---|---|
| `"start"` | `ComfyExecutionStartMessage` | Execution begins |
| `"cached"` | `ComfyExecutionCachedMessage` | Nodes skipped due to caching |
| `"executing"` | `ComfyExecutingMessage` | Each node starts (`node: null` = all done) |
| `"progress"` | `ComfyProgressMessage` | Step-level progress from samplers |
| `"executed"` | `ComfyExecutedMessage` | Node finishes with output |
| `"success"` | `ComfyExecutionSuccessMessage` | Execution succeeded |
| `"error"` | `ComfyExecutionErrorMessage` | Node threw an exception |
| `"interrupted"` | `ComfyExecutionInterruptedMessage` | Execution was cancelled |

Returns an unsubscribe function.

### `execution.done(): Promise<ExecutionResult>`

Resolves on `execution_success`. Rejects with `ComfyExecutionError` on
`execution_error` or `execution_interrupted`.

```ts
interface ExecutionResult {
  promptId: PromptId;
  outputs: Record<string, ComfyNodeOutput>; // keyed by node id
  cachedNodes: string[];
}
```

### `execution.outputs(): Record<string, ComfyNodeOutput>`

Accumulated outputs from `executed` events so far. Safe to read before `done()`
settles.

### `execution.cachedNodes(): readonly string[]`

Nodes reported as cached by `execution_cached`. Available immediately after
that event fires.

### `execution.status`

`"pending"` → `"running"` → `"success" | "error" | "interrupted"`

### `execution.cancel()`

Detaches all WS subscriptions. After calling this, `done()` never settles and
no further events fire. Does not close the `WsConnection` or interrupt the
ComfyUI run — use `Queue.interrupt()` for that.

### Errors

- `ComfyExecutionError` — thrown from `done()` on failure or interruption.
  Fields: `promptId`, `nodeId`, `nodeType`, `exceptionMessage`, `exceptionType`,
  `traceback?`, `executed?`, `interrupted`.

# @comfyable/types

## Purpose

Shared TypeScript types for the Comfyable SDK. This package is a **leaf**: it
depends on nothing else in the workspace, and everything else may depend on it.

## Installation

```bash
pnpm add @comfyable/types
```

## Examples

```ts
import {
  asPromptId,
  type ComfyNodeOutput,
  type ComfyPrompt,
  type ComfyWsMessage,
} from "@comfyable/types";

const promptId = asPromptId("a3f1...");

function handle(msg: ComfyWsMessage): void {
  switch (msg.type) {
    case "status":
      console.log(msg.data.status.exec_info.queue_remaining);
      break;
    case "progress":
      console.log(`${msg.data.value}/${msg.data.max}`);
      break;
    case "execution_success":
      console.log("done:", msg.data.prompt_id);
      break;
  }
}

function images(output: ComfyNodeOutput): string[] {
  return output.images?.map((f) => f.filename) ?? [];
}
```

## API

### Branded ID types

- `ClientId`, `PromptId` — branded `string` aliases; prevent accidental
  interchange.
- `asClientId(value)`, `asPromptId(value)` — narrowing constructors.

### ComfyUI REST response shapes

- `SystemStats`, `SystemStatsSystem`, `SystemStatsDevice` — `GET /system_stats`.
- `ComfyPrompt` = `Record<string, ComfyPromptNode>` — raw node graph sent to
  `POST /prompt`.
- `ComfyPromptNode { class_type, inputs, _meta? }` — single node.
- `ComfyPromptResponse { prompt_id, number, node_errors }` — `POST /prompt`
  response.
- `ComfyHistoryEntry { prompt, outputs, status?, meta? }` — entry from `GET
  /history`.
- `ComfyHistoryStatus { status_str, completed, messages? }`.
- `ComfyQueueState { queue_running, queue_pending }` — `GET /queue`.

### Output file types

- `ComfyOutputFile { filename, subfolder, type }` — reference to a file on the
  server. `type` is `"output" | "temp" | "input"`.
- `ComfyNodeOutput { images?, gifs?, audio?, [key]: unknown }` — node output map.
- `ComfyOutputFileType` = `"output" | "temp" | "input"`.

### WebSocket message union

`ComfyWsMessage` is a discriminated union on `type`:

| `type` | Shape | Notes |
|---|---|---|
| `"status"` | `ComfyStatusMessage` | Queue remaining, optional `sid`. |
| `"execution_start"` | `ComfyExecutionStartMessage` | Prompt began executing. |
| `"execution_cached"` | `ComfyExecutionCachedMessage` | Nodes skipped by cache. |
| `"executing"` | `ComfyExecutingMessage` | Current node (`node: null` = finished). |
| `"progress"` | `ComfyProgressMessage` | Sampler step progress. |
| `"executed"` | `ComfyExecutedMessage` | Node output available. |
| `"execution_success"` | `ComfyExecutionSuccessMessage` | Run completed. |
| `"execution_error"` | `ComfyExecutionErrorMessage` | Node threw an exception. |
| `"execution_interrupted"` | `ComfyExecutionInterruptedMessage` | Run cancelled. |
| _(any other)_ | `ComfyUnknownMessage` | Catch-all; `data` is `unknown`. |

### Error data interfaces

Implemented by the error classes in `@comfyable/client`:

- `ComfyHttpErrorData`, `ComfyConnectionErrorData`, `ComfyTimeoutErrorData`
- `ComfyPromptValidationErrorData` — extends `ComfyHttpErrorData`; adds
  `nodeErrors`.
- `ComfyExecutionErrorData { promptId, nodeId, nodeType, exceptionMessage,
  exceptionType, traceback?, executed?, interrupted }`
- `HttpMethod` = `"GET" | "POST" | "PUT" | "PATCH" | "DELETE"`

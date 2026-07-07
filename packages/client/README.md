# @comfyable/client

## Purpose

REST and WebSocket transport for the Comfyable SDK. This is the **only**
package that communicates directly with a ComfyUI server. Every other
runtime package builds on top of it.

Responsibilities:

- REST API
- WebSocket connection
- Connection management
- Uploads and downloads

Workflow manipulation, execution monitoring, queue handling, asset handling,
and registry lookups all belong in their own packages.

## Installation

```bash
pnpm add @comfyable/client
```

## Examples

```ts
import { Client } from "@comfyable/client";

const client = new Client({ baseUrl: "http://127.0.0.1:8188" });

const stats = await client.systemStats();
console.log(stats.system?.os, stats.devices?.length);

const ws = await client.connect();

ws.on("status", (m) =>
  console.log("queue_remaining:", m.data.status.exec_info.queue_remaining),
);
ws.on("progress", (m) =>
  console.log(`progress: ${m.data.value}/${m.data.max}`),
);
ws.on("executing", (m) => console.log("node:", m.data.node));
ws.onAny((m) => console.log("event:", m.type));

// later
await ws.close();
```

### Downloading binary data

```ts
const buffer = await client.request<ArrayBuffer>("GET", "/view", {
  query: { filename: "out.png", subfolder: "", type: "output" },
  responseType: "arrayBuffer",
});
const bytes = new Uint8Array(buffer);
```

## API

### `new Client(options: ClientOptions)`

| Option | Type | Default | Notes |
|---|---|---|---|
| `baseUrl` | `string` | — | ComfyUI HTTP base, e.g. `http://127.0.0.1:8188`. |
| `clientId` | `string` | random UUID | Sent as `?clientId=` on the WebSocket. |
| `timeoutMs` | `number` | `30_000` | Default request timeout in milliseconds. |
| `fetch` | `FetchLike` | `globalThis.fetch` | Injectable for testing. |
| `webSocketFactory` | `(url: string) => WebSocketLike` | `globalThis.WebSocket` | Injectable for testing. |

### Instance API

- `client.clientId: ClientId` — resolved client id.
- `client.baseUrl: string` — normalized base URL (no trailing slash).
- `client.systemStats(options?): Promise<SystemStats>` — `GET /system_stats`.
- `client.request<T>(method, path, options?): Promise<T>` — generic HTTP
  request used by the SDK's other packages.
- `client.connect(): Promise<WsConnection>` — opens `/ws?clientId=…`, resolves
  after ComfyUI's first `status` frame.

### `RequestOptions`

| Field | Type | Notes |
|---|---|---|
| `body` | `unknown` | JSON-serialized as request body. |
| `headers` | `Record<string, string>` | Merged with defaults. |
| `timeoutMs` | `number` | Per-request timeout override. |
| `signal` | `AbortSignal` | Combined with internal timeout signal. |
| `query` | `Record<string, string \| number \| boolean \| undefined>` | Appended as `?key=value` pairs. |
| `responseType` | `"auto" \| "arrayBuffer"` | `"auto"` parses JSON or text by content-type. `"arrayBuffer"` returns raw bytes. |

### `WsConnection`

- `on(type, listener)` — typed on all ComfyUI event names; returns unsubscribe.
- `off(type, listener)` — manual unsubscribe.
- `onAny(listener)` — receives every parsed message.
- `onBinary(listener)` — raw `ArrayBuffer` frames (preview images).
- `onError(listener)` — surface parse/socket errors.
- `close(): Promise<void>` — awaits the close frame.

Typed event names on `WsEventMap`:

`status`, `execution_start`, `execution_cached`, `executing`, `progress`,
`executed`, `execution_success`, `execution_error`, `execution_interrupted`

### Errors

- `ComfyHttpError { method, endpoint, status, statusText, body? }`
- `ComfyConnectionError { endpoint }`
- `ComfyTimeoutError { method, endpoint, timeoutMs }`
- `ComfyPromptValidationError` — extends `ComfyHttpError`; adds `nodeErrors:
  Record<string, unknown>`. Thrown by `@comfyable/queue` when the server
  returns validation failures.
- `ComfyExecutionError { promptId, nodeId, nodeType, exceptionMessage,
  exceptionType, traceback?, executed?, interrupted }` — thrown by
  `@comfyable/execution` when a run fails or is interrupted.

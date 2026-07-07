# @comfyable/utils

## Purpose

Small shared helpers used across the Comfyable SDK. Leaf package — depends on
nothing else in the workspace.

## Installation

```bash
pnpm add @comfyable/utils
```

## Examples

```ts
import { createDeferred, joinUrl, randomClientId, toWsUrl } from "@comfyable/utils";

joinUrl("http://host:8188/", "/system_stats"); // "http://host:8188/system_stats"
toWsUrl("http://host:8188");                    // "ws://host:8188"

const clientId = randomClientId();

const gate = createDeferred<string>();
gate.promise.then((v) => console.log(v));
gate.resolve("ready");
```

## API

- `joinUrl(base, path)` — collapses trailing/leading slashes.
- `toWsUrl(httpUrl)` — swaps `http`→`ws`, `https`→`wss`, preserves host/port/path.
- `randomClientId()` — UUID via `node:crypto`.
- `createDeferred<T>()` — externally resolvable `{ promise, resolve, reject }`.

# @comfyable/client

## Purpose

REST and WebSocket transport for the Comfyable SDK. This is the **only**
package that communicates directly with a ComfyUI server. Every other
runtime package builds on top of it.

Responsibilities:

- REST API
- WebSocket connection
- Authentication (when needed)
- Connection management, retries
- Uploads and downloads

Workflow manipulation, execution monitoring, queue handling, asset handling,
and registry lookups all belong in their own packages.

## Installation

```bash
pnpm add @comfyable/client
```

## Examples

Not yet implemented — see [milestones](../../CLAUDE.md).

## API

Not yet implemented — see [milestones](../../CLAUDE.md).

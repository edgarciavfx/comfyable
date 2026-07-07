import type { Client, RequestOptions } from "@comfyable/client";
import type { ComfyHistoryEntry, ComfyOutputFile } from "@comfyable/types";

export class Outputs {
  readonly #client: Client;

  constructor(client: Client) {
    this.#client = client;
  }

  url(ref: ComfyOutputFile): string {
    const params = new URLSearchParams({
      filename: ref.filename,
      subfolder: ref.subfolder,
      type: ref.type,
    });
    const base = this.#client.baseUrl;
    return `${base}/view?${params.toString()}`;
  }

  async download(
    ref: ComfyOutputFile,
    options: RequestOptions = {},
  ): Promise<Uint8Array> {
    const buffer = await this.#client.request<ArrayBuffer>("GET", "/view", {
      ...options,
      query: {
        filename: ref.filename,
        subfolder: ref.subfolder,
        type: ref.type,
      },
      responseType: "arrayBuffer",
    });
    return new Uint8Array(buffer);
  }
}

export function collectOutputFiles(entry: ComfyHistoryEntry): ComfyOutputFile[] {
  const files: ComfyOutputFile[] = [];
  for (const output of Object.values(entry.outputs)) {
    for (const key of ["images", "gifs", "audio"] as const) {
      const list = output[key];
      if (Array.isArray(list)) {
        for (const item of list) {
          if (isOutputFile(item)) files.push(item);
        }
      }
    }
  }
  return files;
}

function isOutputFile(value: unknown): value is ComfyOutputFile {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v["filename"] === "string" &&
    typeof v["subfolder"] === "string" &&
    (v["type"] === "output" || v["type"] === "temp" || v["type"] === "input")
  );
}

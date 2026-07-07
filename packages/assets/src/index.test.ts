import { Client } from "@comfyable/client";
import { describe, expect, it } from "vitest";
import { collectOutputFiles, Outputs } from "./index.js";

describe("Outputs.url", () => {
  it("builds a /view URL with encoded query params", () => {
    const client = new Client({
      baseUrl: "http://host:8188",
      fetch: async () => new Response(""),
    });
    const outputs = new Outputs(client);
    const url = outputs.url({
      filename: "ComfyUI_00001_.png",
      subfolder: "runs/one",
      type: "output",
    });
    expect(url).toBe(
      "http://host:8188/view?filename=ComfyUI_00001_.png&subfolder=runs%2Fone&type=output",
    );
  });
});

describe("Outputs.download", () => {
  it("GETs /view with arrayBuffer responseType and returns bytes", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const client = new Client({
      baseUrl: "http://host:8188",
      fetch: async (url) => {
        expect(url).toBe(
          "http://host:8188/view?filename=a.png&subfolder=&type=output",
        );
        return new Response(bytes.buffer, {
          status: 200,
          headers: { "content-type": "image/png" },
        });
      },
    });
    const result = await new Outputs(client).download({
      filename: "a.png",
      subfolder: "",
      type: "output",
    });
    expect(result).toEqual(bytes);
  });
});

describe("collectOutputFiles", () => {
  it("collects images / gifs / audio from a history entry", () => {
    const files = collectOutputFiles({
      prompt: null,
      outputs: {
        "9": {
          images: [
            { filename: "a.png", subfolder: "", type: "output" },
            { filename: "b.png", subfolder: "sub", type: "output" },
          ],
        },
        "12": {
          gifs: [{ filename: "c.gif", subfolder: "", type: "output" }],
        },
        "20": {
          images: [{ filename: "d.png", subfolder: "", type: "output" }],
          audio: [{ filename: "e.wav", subfolder: "", type: "output" }],
        },
      },
    });
    expect(files.map((f) => f.filename)).toEqual([
      "a.png",
      "b.png",
      "c.gif",
      "d.png",
      "e.wav",
    ]);
  });

  it("ignores malformed entries", () => {
    const files = collectOutputFiles({
      prompt: null,
      outputs: {
        "9": {
          images: [
            { filename: "ok.png", subfolder: "", type: "output" },
            { filename: 123, subfolder: "", type: "output" } as never,
            null as never,
          ],
        },
      },
    });
    expect(files.map((f) => f.filename)).toEqual(["ok.png"]);
  });
});

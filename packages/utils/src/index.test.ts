import { describe, expect, it } from "vitest";
import { createDeferred, joinUrl, randomClientId, toWsUrl } from "./index.js";

describe("joinUrl", () => {
  it("joins base and path with a single slash", () => {
    expect(joinUrl("http://host", "prompt")).toBe("http://host/prompt");
    expect(joinUrl("http://host/", "prompt")).toBe("http://host/prompt");
    expect(joinUrl("http://host", "/prompt")).toBe("http://host/prompt");
    expect(joinUrl("http://host/", "/prompt")).toBe("http://host/prompt");
  });

  it("preserves ports and existing base paths", () => {
    expect(joinUrl("http://host:8188", "/system_stats")).toBe(
      "http://host:8188/system_stats",
    );
    expect(joinUrl("http://host:8188/api", "/prompt")).toBe(
      "http://host:8188/api/prompt",
    );
  });
});

describe("toWsUrl", () => {
  it("swaps http to ws", () => {
    expect(toWsUrl("http://127.0.0.1:8188")).toBe("ws://127.0.0.1:8188");
  });

  it("swaps https to wss", () => {
    expect(toWsUrl("https://example.com")).toBe("wss://example.com");
  });

  it("keeps non-http protocols untouched", () => {
    expect(toWsUrl("ws://x:1")).toBe("ws://x:1");
  });
});

describe("createDeferred", () => {
  it("resolves with the provided value", async () => {
    const d = createDeferred<number>();
    d.resolve(42);
    await expect(d.promise).resolves.toBe(42);
  });

  it("rejects with the provided reason", async () => {
    const d = createDeferred<number>();
    d.reject(new Error("nope"));
    await expect(d.promise).rejects.toThrow("nope");
  });
});

describe("randomClientId", () => {
  it("produces a uuid-shaped string", () => {
    const id = randomClientId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("produces distinct ids on each call", () => {
    expect(randomClientId()).not.toBe(randomClientId());
  });
});

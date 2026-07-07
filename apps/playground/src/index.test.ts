import { describe, expect, it } from "vitest";
import { Client } from "@comfyable/client";

describe("playground", () => {
  it("constructs a Client with an explicit clientId", () => {
    const client = new Client({
      baseUrl: "http://127.0.0.1:8188",
      clientId: "playground-test",
    });
    expect(client.clientId).toBe("playground-test");
    expect(client.baseUrl).toBe("http://127.0.0.1:8188");
  });
});

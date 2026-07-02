import { describe, expect, it } from "vitest";
import { packageName } from "@comfyable/client";

describe("playground", () => {
  it("resolves the client package", () => {
    expect(packageName).toBe("@comfyable/client");
  });
});

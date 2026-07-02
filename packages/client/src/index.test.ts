import { describe, expect, it } from "vitest";
import { packageName } from "./index.js";

describe("@comfyable/client", () => {
  it("exposes its package name", () => {
    expect(packageName).toBe("@comfyable/client");
  });
});

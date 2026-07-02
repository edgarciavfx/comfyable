import { describe, expect, it } from "vitest";
import { packageName } from "./index.js";

describe("@comfyable/registry", () => {
  it("exposes its package name", () => {
    expect(packageName).toBe("@comfyable/registry");
  });
});

import { describe, expect, it } from "vitest";
import { packageName } from "./index.js";

describe("@comfyable/execution", () => {
  it("exposes its package name", () => {
    expect(packageName).toBe("@comfyable/execution");
  });
});

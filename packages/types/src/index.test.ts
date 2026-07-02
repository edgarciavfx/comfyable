import { describe, expect, it } from "vitest";
import { packageName } from "./index.js";

describe("@comfyable/types", () => {
  it("exposes its package name", () => {
    expect(packageName).toBe("@comfyable/types");
  });
});

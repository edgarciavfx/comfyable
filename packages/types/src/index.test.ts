import { describe, expect, it } from "vitest";
import { asClientId, asPromptId, type ComfyWsMessage } from "./index.js";

describe("@comfyable/types", () => {
  it("brands client and prompt ids", () => {
    const cid = asClientId("abc");
    const pid = asPromptId("xyz");
    expect(cid).toBe("abc");
    expect(pid).toBe("xyz");
  });

  it("narrows the ws message union on type discriminator", () => {
    const msg: ComfyWsMessage = {
      type: "status",
      data: { status: { exec_info: { queue_remaining: 0 } } },
    };
    if (msg.type === "status") {
      expect(msg.data.status.exec_info.queue_remaining).toBe(0);
    }
  });

  it("narrows execution message members", () => {
    const messages: ComfyWsMessage[] = [
      { type: "execution_start", data: { prompt_id: "p1" } },
      { type: "executing", data: { prompt_id: "p1", node: "3" } },
      { type: "progress", data: { value: 4, max: 20, prompt_id: "p1" } },
      {
        type: "executed",
        data: {
          prompt_id: "p1",
          node: "9",
          output: { images: [{ filename: "a.png", subfolder: "", type: "output" }] },
        },
      },
      { type: "execution_success", data: { prompt_id: "p1" } },
    ];
    const seen: string[] = [];
    for (const m of messages) {
      switch (m.type) {
        case "execution_start":
        case "execution_success":
        case "executing":
        case "progress":
          seen.push(m.type);
          break;
        case "executed":
          seen.push(`${m.type}:${m.data.output.images?.[0]?.filename ?? "?"}`);
          break;
        default:
          break;
      }
    }
    expect(seen).toEqual([
      "execution_start",
      "executing",
      "progress",
      "executed:a.png",
      "execution_success",
    ]);
  });
});

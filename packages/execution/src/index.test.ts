import {
  Client,
  ComfyExecutionError,
  WsConnection,
  type WebSocketLike,
} from "@comfyable/client";
import { asPromptId } from "@comfyable/types";
import { describe, expect, it } from "vitest";
import { Execution } from "./index.js";

interface FakeSocket extends WebSocketLike {
  fireMessage(data: string): void;
}

function makeFakeSocket(): FakeSocket {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  let readyState = 1;
  return {
    get readyState() {
      return readyState;
    },
    addEventListener(type: string, listener: (event: unknown) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: (event: unknown) => void) {
      listeners.get(type)?.delete(listener);
    },
    close() {
      readyState = 3;
      const set = listeners.get("close");
      if (set) for (const l of set) l({});
    },
    fireMessage(data: string) {
      const set = listeners.get("message");
      if (set) for (const l of set) l({ data });
    },
  };
}

function connectFake(): { socket: FakeSocket; ws: WsConnection } {
  const socket = makeFakeSocket();
  const ws = new WsConnection(socket, "ws://host/ws");
  return { socket, ws };
}

// Make a ComfyUI-shaped WS payload from JS objects.
const emit = (socket: FakeSocket, type: string, data: unknown): void => {
  socket.fireMessage(JSON.stringify({ type, data }));
};

describe("Execution", () => {
  it("filters events by promptId and resolves done() on execution_success", async () => {
    const { socket, ws } = connectFake();
    const execution = new Execution(ws, asPromptId("p1"));

    const executingSeen: (string | null)[] = [];
    execution.on("executing", (m) => executingSeen.push(m.data.node));

    // event for a different prompt — must be ignored
    emit(socket, "executing", { prompt_id: "p2", node: "999" });
    // events for our prompt
    emit(socket, "execution_start", { prompt_id: "p1" });
    emit(socket, "execution_cached", { prompt_id: "p1", nodes: ["3"] });
    emit(socket, "executing", { prompt_id: "p1", node: "4" });
    emit(socket, "progress", { value: 1, max: 20, prompt_id: "p1" });
    emit(socket, "executed", {
      prompt_id: "p1",
      node: "9",
      output: {
        images: [{ filename: "out.png", subfolder: "", type: "output" }],
      },
    });
    emit(socket, "execution_success", { prompt_id: "p1" });

    const result = await execution.done();
    expect(result.promptId).toBe("p1");
    expect(result.cachedNodes).toEqual(["3"]);
    expect(Object.keys(result.outputs)).toEqual(["9"]);
    expect(result.outputs["9"]?.images?.[0]?.filename).toBe("out.png");
    expect(executingSeen).toEqual(["4"]);
    expect(execution.status).toBe("success");
  });

  it("rejects done() with ComfyExecutionError on execution_error", async () => {
    const { socket, ws } = connectFake();
    const execution = new Execution(ws, asPromptId("p1"));
    emit(socket, "execution_error", {
      prompt_id: "p1",
      node_id: "4",
      node_type: "KSampler",
      exception_message: "boom",
      exception_type: "RuntimeError",
      traceback: ["line 1"],
      executed: ["3"],
    });
    const err = await execution.done().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ComfyExecutionError);
    if (err instanceof ComfyExecutionError) {
      expect(err.nodeId).toBe("4");
      expect(err.exceptionMessage).toBe("boom");
      expect(err.traceback).toEqual(["line 1"]);
      expect(err.interrupted).toBe(false);
    }
    expect(execution.status).toBe("error");
  });

  it("rejects done() with interrupted=true on execution_interrupted", async () => {
    const { socket, ws } = connectFake();
    const execution = new Execution(ws, asPromptId("p1"));
    emit(socket, "execution_interrupted", {
      prompt_id: "p1",
      node_id: "4",
      node_type: "KSampler",
      executed: ["3"],
    });
    const err = await execution.done().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ComfyExecutionError);
    if (err instanceof ComfyExecutionError) {
      expect(err.interrupted).toBe(true);
      expect(err.executed).toEqual(["3"]);
    }
    expect(execution.status).toBe("interrupted");
  });

  it("cancel() detaches listeners and prevents further updates", async () => {
    const { socket, ws } = connectFake();
    const execution = new Execution(ws, asPromptId("p1"));
    const seen: string[] = [];
    execution.on("executing", (m) => seen.push(m.data.node ?? "done"));
    emit(socket, "executing", { prompt_id: "p1", node: "1" });
    execution.cancel();
    emit(socket, "executing", { prompt_id: "p1", node: "2" });
    emit(socket, "execution_success", { prompt_id: "p1" });
    expect(seen).toEqual(["1"]);
    // done() promise stays unsettled after cancel — that's the documented behavior
  });

  // Sanity check: Client construction is unaffected by execution package.
  it("plays nicely with Client construction", () => {
    const c = new Client({ baseUrl: "http://host:8188", clientId: "c-1" });
    expect(c.clientId).toBe("c-1");
  });
});

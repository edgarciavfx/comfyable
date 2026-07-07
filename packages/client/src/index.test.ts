import { describe, expect, it, vi } from "vitest";
import {
  Client,
  ComfyHttpError,
  ComfyTimeoutError,
  type WebSocketLike,
} from "./index.js";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

describe("Client.systemStats", () => {
  it("issues GET /system_stats against the base url", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("http://host:8188/system_stats");
      return jsonResponse({ system: { os: "linux" }, devices: [] });
    });
    const client = new Client({
      baseUrl: "http://host:8188/",
      fetch: fetchMock,
    });
    const stats = await client.systemStats();
    expect(stats.system?.os).toBe("linux");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("throws ComfyHttpError on non-2xx", async () => {
    const client = new Client({
      baseUrl: "http://host:8188",
      fetch: async () =>
        new Response(JSON.stringify({ error: "bad" }), {
          status: 500,
          statusText: "Server Error",
          headers: { "content-type": "application/json" },
        }),
    });
    const err = await client.systemStats().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ComfyHttpError);
    if (err instanceof ComfyHttpError) {
      expect(err.status).toBe(500);
      expect(err.method).toBe("GET");
      expect(err.endpoint).toBe("http://host:8188/system_stats");
      expect(err.body).toEqual({ error: "bad" });
    }
  });

  it("throws ComfyTimeoutError when the request exceeds timeoutMs", async () => {
    const client = new Client({
      baseUrl: "http://host:8188",
      timeoutMs: 5,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject((init.signal as AbortSignal).reason ?? new Error("aborted"));
          });
        }),
    });
    const err = await client.systemStats().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ComfyTimeoutError);
  });
});

describe("Client.request", () => {
  it("appends query params and returns ArrayBuffer for responseType", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe(
        "http://host:8188/view?filename=out.png&subfolder=&type=output",
      );
      return new Response(bytes, {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    });
    const client = new Client({ baseUrl: "http://host:8188", fetch: fetchMock });
    const result = await client.request<ArrayBuffer>("GET", "/view", {
      query: { filename: "out.png", subfolder: "", type: "output" },
      responseType: "arrayBuffer",
    });
    expect(new Uint8Array(result)).toEqual(new Uint8Array([1, 2, 3, 4]));
  });
});

describe("Client.clientId", () => {
  it("generates a client id when none is provided", () => {
    const client = new Client({
      baseUrl: "http://host:8188",
      fetch: async () => jsonResponse({}),
    });
    expect(client.clientId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("honors an explicit client id", () => {
    const client = new Client({
      baseUrl: "http://host:8188",
      clientId: "fixed-id",
      fetch: async () => jsonResponse({}),
    });
    expect(client.clientId).toBe("fixed-id");
  });
});

interface FakeSocket extends WebSocketLike {
  fireOpen(): void;
  fireMessage(data: string): void;
  fireClose(): void;
  fireError(error: unknown): void;
  sentClosed: boolean;
}

function makeFakeSocket(): FakeSocket {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  let readyState = 0;
  const emit = (type: string, event: unknown): void => {
    const set = listeners.get(type);
    if (!set) return;
    for (const l of set) l(event);
  };
  return {
    get readyState() {
      return readyState;
    },
    sentClosed: false,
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
      this.sentClosed = true;
      emit("close", {});
    },
    fireOpen() {
      readyState = 1;
      emit("open", {});
    },
    fireMessage(data: string) {
      emit("message", { data });
    },
    fireClose() {
      readyState = 3;
      emit("close", {});
    },
    fireError(error: unknown) {
      emit("error", error);
    },
  };
}

describe("Client.connect", () => {
  it("resolves after the first status message and routes typed listeners", async () => {
    const socket = makeFakeSocket();
    const client = new Client({
      baseUrl: "http://host:8188",
      clientId: "cid-1",
      webSocketFactory: (url) => {
        expect(url).toBe("ws://host:8188/ws?clientId=cid-1");
        return socket;
      },
    });
    const connectPromise = client.connect();
    socket.fireOpen();
    socket.fireMessage(
      JSON.stringify({
        type: "status",
        data: { status: { exec_info: { queue_remaining: 3 } } },
      }),
    );
    const ws = await connectPromise;
    const received: number[] = [];
    ws.on("status", (m) =>
      received.push(m.data.status.exec_info.queue_remaining),
    );
    socket.fireMessage(
      JSON.stringify({
        type: "status",
        data: { status: { exec_info: { queue_remaining: 7 } } },
      }),
    );
    expect(received).toEqual([7]);
    await ws.close();
    expect(socket.sentClosed).toBe(true);
  });

  it("rejects if the socket closes before a status message arrives", async () => {
    const socket = makeFakeSocket();
    const client = new Client({
      baseUrl: "http://host:8188",
      webSocketFactory: () => socket,
    });
    const connectPromise = client.connect();
    socket.fireClose();
    await expect(connectPromise).rejects.toThrow(/connection to/);
  });

  it("forwards unknown events through onAny", async () => {
    const socket = makeFakeSocket();
    const client = new Client({
      baseUrl: "http://host:8188",
      webSocketFactory: () => socket,
    });
    const connectPromise = client.connect();
    socket.fireOpen();
    socket.fireMessage(
      JSON.stringify({
        type: "status",
        data: { status: { exec_info: { queue_remaining: 0 } } },
      }),
    );
    const ws = await connectPromise;
    const seen: string[] = [];
    ws.onAny((m) => seen.push(m.type));
    socket.fireMessage(JSON.stringify({ type: "progress", data: { value: 1 } }));
    expect(seen).toEqual(["progress"]);
  });
});

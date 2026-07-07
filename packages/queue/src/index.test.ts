import { Client, ComfyPromptValidationError } from "@comfyable/client";
import { asPromptId } from "@comfyable/types";
import { describe, expect, it } from "vitest";
import { Queue } from "./index.js";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

interface Recorded {
  url: string;
  method?: string;
  body?: unknown;
}

function makeClient(response: (rec: Recorded) => Response): {
  client: Client;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const client = new Client({
    baseUrl: "http://host:8188",
    clientId: "cid-x",
    fetch: async (url, init) => {
      const rec: Recorded = { url, method: init?.method };
      if (typeof init?.body === "string") {
        try {
          rec.body = JSON.parse(init.body);
        } catch {
          rec.body = init.body;
        }
      }
      calls.push(rec);
      return response(rec);
    },
  });
  return { client, calls };
}

describe("Queue.submit", () => {
  it("POSTs /prompt with the client id and unwraps the response", async () => {
    const { client, calls } = makeClient(() =>
      jsonResponse({ prompt_id: "p1", number: 42, node_errors: {} }),
    );
    const result = await new Queue(client).submit({
      "3": { class_type: "KSampler", inputs: {} },
    });
    expect(calls[0]?.url).toBe("http://host:8188/prompt");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toEqual({
      prompt: { "3": { class_type: "KSampler", inputs: {} } },
      client_id: "cid-x",
    });
    expect(result.promptId).toBe("p1");
    expect(result.number).toBe(42);
  });

  it("forwards extraData / front / number when provided", async () => {
    const { client, calls } = makeClient(() =>
      jsonResponse({ prompt_id: "p2", number: 1, node_errors: {} }),
    );
    await new Queue(client).submit(
      { "1": { class_type: "X", inputs: {} } },
      { extraData: { source: "playground" }, front: true, number: 5 },
    );
    expect(calls[0]?.body).toEqual({
      prompt: { "1": { class_type: "X", inputs: {} } },
      client_id: "cid-x",
      extra_data: { source: "playground" },
      front: true,
      number: 5,
    });
  });

  it("throws ComfyPromptValidationError when node_errors is non-empty", async () => {
    const { client } = makeClient(() =>
      jsonResponse({
        prompt_id: "p3",
        number: 3,
        node_errors: { "3": { errors: [{ message: "missing input" }] } },
      }),
    );
    const err = await new Queue(client)
      .submit({ "3": { class_type: "KSampler", inputs: {} } })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ComfyPromptValidationError);
    if (err instanceof ComfyPromptValidationError) {
      expect(err.nodeErrors).toHaveProperty("3");
    }
  });
});

describe("Queue.history / state / interrupt / clear", () => {
  it("GETs /history with an id when provided", async () => {
    const { client, calls } = makeClient(() => jsonResponse({}));
    await new Queue(client).history(asPromptId("abc"));
    expect(calls[0]?.url).toBe("http://host:8188/history/abc");
    expect(calls[0]?.method).toBe("GET");
  });

  it("GETs /history without an id when omitted", async () => {
    const { client, calls } = makeClient(() => jsonResponse({}));
    await new Queue(client).history();
    expect(calls[0]?.url).toBe("http://host:8188/history");
  });

  it("GETs /queue for state", async () => {
    const { client, calls } = makeClient(() =>
      jsonResponse({ queue_running: [], queue_pending: [] }),
    );
    const state = await new Queue(client).state();
    expect(calls[0]?.url).toBe("http://host:8188/queue");
    expect(state.queue_running).toEqual([]);
  });

  it("POSTs /interrupt with no body", async () => {
    const { client, calls } = makeClient(
      () =>
        new Response(null, {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    await new Queue(client).interrupt();
    expect(calls[0]?.url).toBe("http://host:8188/interrupt");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
  });

  it("POSTs /queue with { clear: true } to clear", async () => {
    const { client, calls } = makeClient(
      () =>
        new Response(null, {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    await new Queue(client).clear();
    expect(calls[0]?.url).toBe("http://host:8188/queue");
    expect(calls[0]?.body).toEqual({ clear: true });
  });
});


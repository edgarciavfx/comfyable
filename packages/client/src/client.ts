import type { ClientId, HttpMethod, SystemStats } from "@comfyable/types";
import { asClientId } from "@comfyable/types";
import { joinUrl, randomClientId, toWsUrl } from "@comfyable/utils";
import {
  ComfyConnectionError,
  ComfyHttpError,
  ComfyTimeoutError,
} from "./errors.js";
import {
  WsConnection,
  type WebSocketFactory,
  type WebSocketLike,
} from "./ws-connection.js";

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface ClientOptions {
  baseUrl: string;
  clientId?: string;
  timeoutMs?: number;
  fetch?: FetchLike;
  webSocketFactory?: WebSocketFactory;
}

export type ResponseType = "auto" | "arrayBuffer";

export interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
  responseType?: ResponseType;
}

const DEFAULT_TIMEOUT_MS = 30_000;

export class Client {
  readonly baseUrl: string;
  readonly clientId: ClientId;
  readonly #timeoutMs: number;
  readonly #fetch: FetchLike;
  readonly #wsFactory: WebSocketFactory;

  constructor(options: ClientOptions) {
    this.baseUrl = normalizeBase(options.baseUrl);
    this.clientId = asClientId(options.clientId ?? randomClientId());
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetch = options.fetch ?? ((globalThis.fetch as FetchLike | undefined) ?? unavailableFetch);
    this.#wsFactory =
      options.webSocketFactory ??
      ((url) => new (globalThis as { WebSocket: new (u: string) => WebSocketLike }).WebSocket(url));
  }

  async systemStats(options: RequestOptions = {}): Promise<SystemStats> {
    return this.request<SystemStats>("GET", "/system_stats", options);
  }

  async request<T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const endpoint = joinUrl(this.baseUrl, path) + buildQuery(options.query);
    const timeoutMs = options.timeoutMs ?? this.#timeoutMs;
    const controller = new AbortController();
    const signals = options.signal
      ? [options.signal, controller.signal]
      : [controller.signal];
    const combined = anySignal(signals);
    const timer = setTimeout(() => controller.abort(new TimeoutSentinel()), timeoutMs);

    const headers: Record<string, string> = {
      accept: "application/json",
      ...(options.headers ?? {}),
    };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers["content-type"] ??= "application/json";
      body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.#fetch(endpoint, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
        signal: combined,
      });
    } catch (cause) {
      if (isTimeout(cause) || controller.signal.aborted) {
        throw new ComfyTimeoutError({ method, endpoint, timeoutMs });
      }
      throw new ComfyConnectionError({ endpoint }, { cause });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      let body: unknown;
      try {
        body = await response.clone().json();
      } catch {
        try {
          body = await response.text();
        } catch {
          body = undefined;
        }
      }
      throw new ComfyHttpError({
        method,
        endpoint,
        status: response.status,
        statusText: response.statusText,
        body,
      });
    }

    if (options.responseType === "arrayBuffer") {
      return (await response.arrayBuffer()) as T;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return (await response.json()) as T;
    }
    return (await response.text()) as T;
  }

  async connect(): Promise<WsConnection> {
    const endpoint = `${toWsUrl(this.baseUrl)}/ws?clientId=${encodeURIComponent(this.clientId)}`;
    let socket: WebSocketLike;
    try {
      socket = this.#wsFactory(endpoint);
    } catch (cause) {
      throw new ComfyConnectionError({ endpoint }, { cause });
    }

    return new Promise<WsConnection>((resolve, reject) => {
      const connection = new WsConnection(socket, endpoint);
      let settled = false;
      const onStatus = connection.on("status", () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(connection);
      });
      const onError = connection.onError((cause) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          cause instanceof ComfyConnectionError
            ? cause
            : new ComfyConnectionError({ endpoint }, { cause }),
        );
      });
      const onClose = (): void => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new ComfyConnectionError({ endpoint }));
      };
      const cleanup = (): void => {
        onStatus();
        onError();
        socket.removeEventListener("close", onClose);
      };
      socket.addEventListener("close", onClose);
    });
  }
}

function normalizeBase(base: string): string {
  const trimmed = base.endsWith("/") ? base.slice(0, -1) : base;
  new URL(trimmed);
  return trimmed;
}

class TimeoutSentinel {}

function isTimeout(cause: unknown): boolean {
  if (cause instanceof TimeoutSentinel) return true;
  if (cause instanceof DOMException && cause.name === "TimeoutError") return true;
  if (
    typeof cause === "object" &&
    cause !== null &&
    "cause" in cause &&
    (cause as { cause: unknown }).cause instanceof TimeoutSentinel
  ) {
    return true;
  }
  return false;
}

function anySignal(signals: AbortSignal[]): AbortSignal {
  if (signals.length === 1) return signals[0]!;
  if (typeof (AbortSignal as { any?: (s: AbortSignal[]) => AbortSignal }).any === "function") {
    return (AbortSignal as unknown as { any: (s: AbortSignal[]) => AbortSignal }).any(signals);
  }
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), {
      once: true,
    });
  }
  return controller.signal;
}

function buildQuery(
  query: Record<string, string | number | boolean | undefined> | undefined,
): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.append(key, String(value));
  }
  const s = params.toString();
  return s.length > 0 ? `?${s}` : "";
}

function unavailableFetch(): Promise<Response> {
  return Promise.reject(
    new Error(
      "Global fetch is not available. Provide options.fetch to Client, or run on Node >= 18.",
    ),
  );
}

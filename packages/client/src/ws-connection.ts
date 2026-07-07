import type {
  ComfyExecutedMessage,
  ComfyExecutingMessage,
  ComfyExecutionCachedMessage,
  ComfyExecutionErrorMessage,
  ComfyExecutionInterruptedMessage,
  ComfyExecutionStartMessage,
  ComfyExecutionSuccessMessage,
  ComfyProgressMessage,
  ComfyStatusMessage,
  ComfyWsMessage,
} from "@comfyable/types";
import { ComfyConnectionError } from "./errors.js";

export interface WsEventMap {
  status: ComfyStatusMessage;
  execution_start: ComfyExecutionStartMessage;
  execution_cached: ComfyExecutionCachedMessage;
  executing: ComfyExecutingMessage;
  progress: ComfyProgressMessage;
  executed: ComfyExecutedMessage;
  execution_success: ComfyExecutionSuccessMessage;
  execution_error: ComfyExecutionErrorMessage;
  execution_interrupted: ComfyExecutionInterruptedMessage;
}

export type WsListener<T> = (event: T) => void;
export type WsUnsubscribe = () => void;

export type BinaryListener = (data: ArrayBuffer) => void;
export type AnyListener = (event: ComfyWsMessage) => void;
export type ErrorListener = (error: unknown) => void;

export interface WebSocketLike {
  readonly readyState: number;
  addEventListener(type: "open", listener: (event: unknown) => void): void;
  addEventListener(type: "close", listener: (event: unknown) => void): void;
  addEventListener(
    type: "error",
    listener: (event: unknown) => void,
  ): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
  close(code?: number, reason?: string): void;
}

export interface WebSocketFactory {
  (url: string): WebSocketLike;
}

const OPEN = 1;
const CLOSING = 2;
const CLOSED = 3;

export class WsConnection {
  readonly #socket: WebSocketLike;
  readonly #endpoint: string;
  readonly #typed = new Map<string, Set<WsListener<ComfyWsMessage>>>();
  readonly #any = new Set<AnyListener>();
  readonly #binary = new Set<BinaryListener>();
  readonly #errors = new Set<ErrorListener>();
  #closePromise: Promise<void> | null = null;

  constructor(socket: WebSocketLike, endpoint: string) {
    this.#socket = socket;
    this.#endpoint = endpoint;

    socket.addEventListener("message", (event: { data: unknown }) => {
      this.#handleMessage(event.data);
    });
    socket.addEventListener("error", (event: unknown) => {
      const error = new ComfyConnectionError(
        { endpoint: this.#endpoint },
        { cause: event },
      );
      for (const l of this.#errors) l(error);
    });
  }

  get readyState(): number {
    return this.#socket.readyState;
  }

  on<K extends keyof WsEventMap>(
    type: K,
    listener: WsListener<WsEventMap[K]>,
  ): WsUnsubscribe;
  on(type: string, listener: WsListener<ComfyWsMessage>): WsUnsubscribe;
  on(type: string, listener: WsListener<ComfyWsMessage>): WsUnsubscribe {
    let set = this.#typed.get(type);
    if (!set) {
      set = new Set();
      this.#typed.set(type, set);
    }
    set.add(listener);
    return () => set.delete(listener);
  }

  off(type: string, listener: WsListener<ComfyWsMessage>): void {
    this.#typed.get(type)?.delete(listener);
  }

  onAny(listener: AnyListener): WsUnsubscribe {
    this.#any.add(listener);
    return () => this.#any.delete(listener);
  }

  onBinary(listener: BinaryListener): WsUnsubscribe {
    this.#binary.add(listener);
    return () => this.#binary.delete(listener);
  }

  onError(listener: ErrorListener): WsUnsubscribe {
    this.#errors.add(listener);
    return () => this.#errors.delete(listener);
  }

  close(code?: number, reason?: string): Promise<void> {
    if (this.#closePromise) return this.#closePromise;
    if (this.#socket.readyState === CLOSED) {
      this.#closePromise = Promise.resolve();
      return this.#closePromise;
    }
    this.#closePromise = new Promise((resolve) => {
      const handler = (): void => {
        this.#socket.removeEventListener("close", handler);
        resolve();
      };
      this.#socket.addEventListener("close", handler);
      if (
        this.#socket.readyState !== CLOSING &&
        this.#socket.readyState !== CLOSED
      ) {
        this.#socket.close(code, reason);
      }
    });
    return this.#closePromise;
  }

  #handleMessage(data: unknown): void {
    if (data instanceof ArrayBuffer) {
      for (const l of this.#binary) l(data);
      return;
    }
    if (typeof data !== "string") return;
    let parsed: ComfyWsMessage;
    try {
      parsed = JSON.parse(data) as ComfyWsMessage;
    } catch (cause) {
      const error = new ComfyConnectionError(
        { endpoint: this.#endpoint },
        { cause },
      );
      for (const l of this.#errors) l(error);
      return;
    }
    for (const l of this.#any) l(parsed);
    const set = this.#typed.get(parsed.type);
    if (set) for (const l of set) l(parsed);
  }

  static isOpen(socket: WebSocketLike): boolean {
    return socket.readyState === OPEN;
  }
}

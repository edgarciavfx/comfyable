import type { WsConnection, WsUnsubscribe } from "@comfyable/client";
import { ComfyExecutionError } from "@comfyable/client";
import type {
  ComfyExecutedMessage,
  ComfyExecutingMessage,
  ComfyExecutionCachedMessage,
  ComfyExecutionErrorMessage,
  ComfyExecutionInterruptedMessage,
  ComfyExecutionStartMessage,
  ComfyExecutionSuccessMessage,
  ComfyNodeOutput,
  ComfyProgressMessage,
  PromptId,
} from "@comfyable/types";
import { createDeferred } from "@comfyable/utils";

export type ExecutionStatus =
  | "pending"
  | "running"
  | "success"
  | "error"
  | "interrupted";

export interface ExecutionEventMap {
  start: ComfyExecutionStartMessage;
  cached: ComfyExecutionCachedMessage;
  executing: ComfyExecutingMessage;
  progress: ComfyProgressMessage;
  executed: ComfyExecutedMessage;
  success: ComfyExecutionSuccessMessage;
  error: ComfyExecutionErrorMessage;
  interrupted: ComfyExecutionInterruptedMessage;
}

export type ExecutionListener<T> = (event: T) => void;
export type ExecutionUnsubscribe = () => void;

export interface ExecutionResult {
  promptId: PromptId;
  outputs: Record<string, ComfyNodeOutput>;
  cachedNodes: string[];
}

export class Execution {
  readonly promptId: PromptId;
  readonly #ws: WsConnection;
  readonly #wsSubscriptions: WsUnsubscribe[] = [];
  readonly #listeners = new Map<
    keyof ExecutionEventMap,
    Set<ExecutionListener<unknown>>
  >();
  readonly #outputs: Record<string, ComfyNodeOutput> = {};
  #cachedNodes: string[] = [];
  #status: ExecutionStatus = "pending";
  readonly #done = createDeferred<ExecutionResult>();
  #settled = false;

  constructor(ws: WsConnection, promptId: PromptId) {
    this.#ws = ws;
    this.promptId = promptId;
    this.#subscribe();
  }

  get status(): ExecutionStatus {
    return this.#status;
  }

  outputs(): Record<string, ComfyNodeOutput> {
    return { ...this.#outputs };
  }

  cachedNodes(): readonly string[] {
    return this.#cachedNodes;
  }

  on<K extends keyof ExecutionEventMap>(
    type: K,
    listener: ExecutionListener<ExecutionEventMap[K]>,
  ): ExecutionUnsubscribe {
    let set = this.#listeners.get(type);
    if (!set) {
      set = new Set();
      this.#listeners.set(type, set);
    }
    const wrapped = listener as ExecutionListener<unknown>;
    set.add(wrapped);
    return () => set.delete(wrapped);
  }

  done(): Promise<ExecutionResult> {
    return this.#done.promise;
  }

  cancel(): void {
    for (const off of this.#wsSubscriptions) off();
    this.#wsSubscriptions.length = 0;
    this.#listeners.clear();
  }

  #subscribe(): void {
    this.#wsSubscriptions.push(
      this.#ws.on("execution_start", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#status = "running";
        this.#emit("start", m);
      }),
      this.#ws.on("execution_cached", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#cachedNodes = [...this.#cachedNodes, ...m.data.nodes];
        this.#emit("cached", m);
      }),
      this.#ws.on("executing", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        if (this.#status === "pending") this.#status = "running";
        this.#emit("executing", m);
      }),
      this.#ws.on("progress", (m) => {
        if (m.data.prompt_id && !this.#matches(m.data.prompt_id)) return;
        this.#emit("progress", m);
      }),
      this.#ws.on("executed", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#outputs[m.data.node] = m.data.output;
        this.#emit("executed", m);
      }),
      this.#ws.on("execution_success", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#emit("success", m);
        this.#resolve();
      }),
      this.#ws.on("execution_error", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#emit("error", m);
        this.#reject(m, false);
      }),
      this.#ws.on("execution_interrupted", (m) => {
        if (!this.#matches(m.data.prompt_id)) return;
        this.#emit("interrupted", m);
        this.#reject(m, true);
      }),
    );
  }

  #matches(promptId: string): boolean {
    return promptId === this.promptId;
  }

  #emit<K extends keyof ExecutionEventMap>(
    type: K,
    event: ExecutionEventMap[K],
  ): void {
    const set = this.#listeners.get(type);
    if (!set) return;
    for (const l of set) (l as ExecutionListener<ExecutionEventMap[K]>)(event);
  }

  #resolve(): void {
    if (this.#settled) return;
    this.#settled = true;
    this.#status = "success";
    const result: ExecutionResult = {
      promptId: this.promptId,
      outputs: { ...this.#outputs },
      cachedNodes: [...this.#cachedNodes],
    };
    for (const off of this.#wsSubscriptions) off();
    this.#wsSubscriptions.length = 0;
    this.#done.resolve(result);
  }

  #reject(
    m: ComfyExecutionErrorMessage | ComfyExecutionInterruptedMessage,
    interrupted: boolean,
  ): void {
    if (this.#settled) return;
    this.#settled = true;
    this.#status = interrupted ? "interrupted" : "error";
    const exceptionMessage =
      m.type === "execution_error" ? m.data.exception_message : "interrupted";
    const exceptionType =
      m.type === "execution_error" ? m.data.exception_type : "Interrupted";
    const traceback =
      m.type === "execution_error" ? m.data.traceback : undefined;
    const executed = m.data.executed;
    const err = new ComfyExecutionError({
      promptId: m.data.prompt_id,
      nodeId: m.data.node_id,
      nodeType: m.data.node_type,
      exceptionMessage,
      exceptionType,
      ...(traceback !== undefined ? { traceback } : {}),
      ...(executed !== undefined ? { executed } : {}),
      interrupted,
    });
    for (const off of this.#wsSubscriptions) off();
    this.#wsSubscriptions.length = 0;
    this.#done.reject(err);
  }
}

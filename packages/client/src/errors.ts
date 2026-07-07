import type {
  ComfyConnectionErrorData,
  ComfyExecutionErrorData,
  ComfyHttpErrorData,
  ComfyPromptValidationErrorData,
  ComfyTimeoutErrorData,
  HttpMethod,
} from "@comfyable/types";

export class ComfyHttpError extends Error implements ComfyHttpErrorData {
  readonly method: HttpMethod;
  readonly endpoint: string;
  readonly status: number;
  readonly statusText: string;
  readonly body?: unknown;

  constructor(data: ComfyHttpErrorData) {
    super(
      `ComfyUI ${data.method} ${data.endpoint} failed with ${data.status} ${data.statusText}`,
    );
    this.name = "ComfyHttpError";
    this.method = data.method;
    this.endpoint = data.endpoint;
    this.status = data.status;
    this.statusText = data.statusText;
    if (data.body !== undefined) this.body = data.body;
  }
}

export class ComfyConnectionError
  extends Error
  implements ComfyConnectionErrorData
{
  readonly endpoint: string;

  constructor(data: ComfyConnectionErrorData, options?: { cause?: unknown }) {
    super(`ComfyUI connection to ${data.endpoint} failed`, options);
    this.name = "ComfyConnectionError";
    this.endpoint = data.endpoint;
  }
}

export class ComfyTimeoutError extends Error implements ComfyTimeoutErrorData {
  readonly method: HttpMethod;
  readonly endpoint: string;
  readonly timeoutMs: number;

  constructor(data: ComfyTimeoutErrorData) {
    super(
      `ComfyUI ${data.method} ${data.endpoint} timed out after ${data.timeoutMs}ms`,
    );
    this.name = "ComfyTimeoutError";
    this.method = data.method;
    this.endpoint = data.endpoint;
    this.timeoutMs = data.timeoutMs;
  }
}

export class ComfyPromptValidationError
  extends ComfyHttpError
  implements ComfyPromptValidationErrorData
{
  readonly nodeErrors: Record<string, unknown>;

  constructor(data: ComfyPromptValidationErrorData) {
    super(data);
    this.name = "ComfyPromptValidationError";
    this.nodeErrors = data.nodeErrors;
    const nodes = Object.keys(data.nodeErrors);
    if (nodes.length > 0) {
      this.message = `ComfyUI rejected prompt: ${nodes.length} node error(s) (${nodes.join(", ")})`;
    }
  }
}

export class ComfyExecutionError
  extends Error
  implements ComfyExecutionErrorData
{
  readonly promptId: string;
  readonly nodeId: string;
  readonly nodeType: string;
  readonly exceptionMessage: string;
  readonly exceptionType: string;
  readonly traceback?: string[];
  readonly executed?: string[];
  readonly interrupted: boolean;

  constructor(data: ComfyExecutionErrorData) {
    super(
      data.interrupted
        ? `ComfyUI execution ${data.promptId} interrupted at node ${data.nodeId} (${data.nodeType})`
        : `ComfyUI execution ${data.promptId} failed at node ${data.nodeId} (${data.nodeType}): ${data.exceptionMessage}`,
    );
    this.name = "ComfyExecutionError";
    this.promptId = data.promptId;
    this.nodeId = data.nodeId;
    this.nodeType = data.nodeType;
    this.exceptionMessage = data.exceptionMessage;
    this.exceptionType = data.exceptionType;
    if (data.traceback !== undefined) this.traceback = data.traceback;
    if (data.executed !== undefined) this.executed = data.executed;
    this.interrupted = data.interrupted;
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ComfyHttpErrorData {
  method: HttpMethod;
  endpoint: string;
  status: number;
  statusText: string;
  body?: unknown;
}

export interface ComfyConnectionErrorData {
  endpoint: string;
}

export interface ComfyTimeoutErrorData {
  method: HttpMethod;
  endpoint: string;
  timeoutMs: number;
}

export interface ComfyPromptValidationErrorData extends ComfyHttpErrorData {
  nodeErrors: Record<string, unknown>;
}

export interface ComfyExecutionErrorData {
  promptId: string;
  nodeId: string;
  nodeType: string;
  exceptionMessage: string;
  exceptionType: string;
  traceback?: string[];
  executed?: string[];
  interrupted: boolean;
}

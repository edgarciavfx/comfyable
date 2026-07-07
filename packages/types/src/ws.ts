import type { ComfyNodeOutput } from "./comfyui.js";

export interface ComfyStatusMessage {
  type: "status";
  data: {
    status: {
      exec_info: {
        queue_remaining: number;
      };
    };
    sid?: string;
  };
}

export interface ComfyExecutionStartMessage {
  type: "execution_start";
  data: {
    prompt_id: string;
    timestamp?: number;
  };
}

export interface ComfyExecutionCachedMessage {
  type: "execution_cached";
  data: {
    prompt_id: string;
    nodes: string[];
    timestamp?: number;
  };
}

export interface ComfyExecutingMessage {
  type: "executing";
  data: {
    prompt_id: string;
    node: string | null;
    display_node?: string;
  };
}

export interface ComfyProgressMessage {
  type: "progress";
  data: {
    value: number;
    max: number;
    prompt_id?: string;
    node?: string;
  };
}

export interface ComfyExecutedMessage {
  type: "executed";
  data: {
    prompt_id: string;
    node: string;
    output: ComfyNodeOutput;
  };
}

export interface ComfyExecutionSuccessMessage {
  type: "execution_success";
  data: {
    prompt_id: string;
    timestamp?: number;
  };
}

export interface ComfyExecutionErrorMessage {
  type: "execution_error";
  data: {
    prompt_id: string;
    node_id: string;
    node_type: string;
    exception_message: string;
    exception_type: string;
    traceback?: string[];
    executed?: string[];
  };
}

export interface ComfyExecutionInterruptedMessage {
  type: "execution_interrupted";
  data: {
    prompt_id: string;
    node_id: string;
    node_type: string;
    executed?: string[];
  };
}

export interface ComfyUnknownMessage {
  type: string;
  data: unknown;
}

export type ComfyWsMessage =
  | ComfyStatusMessage
  | ComfyExecutionStartMessage
  | ComfyExecutionCachedMessage
  | ComfyExecutingMessage
  | ComfyProgressMessage
  | ComfyExecutedMessage
  | ComfyExecutionSuccessMessage
  | ComfyExecutionErrorMessage
  | ComfyExecutionInterruptedMessage
  | ComfyUnknownMessage;

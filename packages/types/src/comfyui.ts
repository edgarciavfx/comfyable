declare const clientIdBrand: unique symbol;
declare const promptIdBrand: unique symbol;

export type ClientId = string & { readonly [clientIdBrand]: "ClientId" };
export type PromptId = string & { readonly [promptIdBrand]: "PromptId" };

export const asClientId = (value: string): ClientId => value as ClientId;
export const asPromptId = (value: string): PromptId => value as PromptId;

export interface SystemStatsDevice {
  name?: string;
  type?: string;
  index?: number;
  vram_total?: number;
  vram_free?: number;
  torch_vram_total?: number;
  torch_vram_free?: number;
  [key: string]: unknown;
}

export interface SystemStatsSystem {
  os?: string;
  python_version?: string;
  embedded_python?: boolean;
  comfyui_version?: string;
  ram_total?: number;
  ram_free?: number;
  [key: string]: unknown;
}

export interface SystemStats {
  system?: SystemStatsSystem;
  devices?: SystemStatsDevice[];
  [key: string]: unknown;
}

export interface ComfyPromptNode {
  class_type: string;
  inputs: Record<string, unknown>;
  _meta?: { title?: string };
}

export type ComfyPrompt = Record<string, ComfyPromptNode>;

export type ComfyOutputFileType = "output" | "temp" | "input";

export interface ComfyOutputFile {
  filename: string;
  subfolder: string;
  type: ComfyOutputFileType;
}

export interface ComfyNodeOutput {
  images?: ComfyOutputFile[];
  gifs?: ComfyOutputFile[];
  audio?: ComfyOutputFile[];
  [key: string]: unknown;
}

export interface ComfyHistoryStatus {
  status_str: string;
  completed: boolean;
  messages?: unknown[];
}

export interface ComfyHistoryEntry {
  prompt: unknown;
  outputs: Record<string, ComfyNodeOutput>;
  status?: ComfyHistoryStatus;
  meta?: unknown;
}

export interface ComfyQueueState {
  queue_running: unknown[];
  queue_pending: unknown[];
}

export interface ComfyPromptResponse {
  prompt_id: string;
  number: number;
  node_errors: Record<string, unknown>;
}

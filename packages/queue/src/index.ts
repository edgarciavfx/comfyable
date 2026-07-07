import type { Client, RequestOptions } from "@comfyable/client";
import { ComfyPromptValidationError } from "@comfyable/client";
import type {
  ComfyHistoryEntry,
  ComfyPrompt,
  ComfyPromptResponse,
  ComfyQueueState,
  PromptId,
} from "@comfyable/types";
import { asPromptId } from "@comfyable/types";

export interface SubmitOptions extends RequestOptions {
  extraData?: Record<string, unknown>;
  front?: boolean;
  number?: number;
}

export interface SubmitResult {
  promptId: PromptId;
  number: number;
  nodeErrors: Record<string, unknown>;
}

export class Queue {
  readonly #client: Client;

  constructor(client: Client) {
    this.#client = client;
  }

  async submit(
    prompt: ComfyPrompt,
    options: SubmitOptions = {},
  ): Promise<SubmitResult> {
    const { extraData, front, number, ...requestOptions } = options;
    const body: Record<string, unknown> = {
      prompt,
      client_id: this.#client.clientId,
    };
    if (extraData !== undefined) body["extra_data"] = extraData;
    if (front !== undefined) body["front"] = front;
    if (number !== undefined) body["number"] = number;

    const response = await this.#client.request<ComfyPromptResponse>(
      "POST",
      "/prompt",
      { ...requestOptions, body },
    );

    const nodeErrors = response.node_errors ?? {};
    if (Object.keys(nodeErrors).length > 0) {
      throw new ComfyPromptValidationError({
        method: "POST",
        endpoint: `${this.#client.baseUrl}/prompt`,
        status: 200,
        statusText: "OK",
        body: response,
        nodeErrors,
      });
    }

    return {
      promptId: asPromptId(response.prompt_id),
      number: response.number,
      nodeErrors,
    };
  }

  async history(
    promptId?: PromptId,
    options: RequestOptions = {},
  ): Promise<Record<string, ComfyHistoryEntry>> {
    const path = promptId ? `/history/${encodeURIComponent(promptId)}` : "/history";
    return this.#client.request<Record<string, ComfyHistoryEntry>>(
      "GET",
      path,
      options,
    );
  }

  async state(options: RequestOptions = {}): Promise<ComfyQueueState> {
    return this.#client.request<ComfyQueueState>("GET", "/queue", options);
  }

  async clear(options: RequestOptions = {}): Promise<void> {
    await this.#client.request<unknown>("POST", "/queue", {
      ...options,
      body: { clear: true },
    });
  }

  async deletePending(
    promptIds: readonly PromptId[],
    options: RequestOptions = {},
  ): Promise<void> {
    await this.#client.request<unknown>("POST", "/queue", {
      ...options,
      body: { delete: promptIds },
    });
  }

  async interrupt(options: RequestOptions = {}): Promise<void> {
    await this.#client.request<unknown>("POST", "/interrupt", options);
  }
}

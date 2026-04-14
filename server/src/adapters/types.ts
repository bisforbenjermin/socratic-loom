// server/src/adapters/types.ts
// ModelAdapter interface and shared types for all provider adapters.

export type Provider = 'anthropic' | 'openai';

export interface SendPromptOptions {
  systemPrompt: string;
  userPrompt: string;
  /** true → returns a ReadableStream of text chunks; false → returns the complete string */
  stream: boolean;
  maxTokens?: number;
}

export interface SendPromptResult {
  /** The complete response text (populated when stream=false) */
  text: string;
  /** Readable stream of text chunks (populated when stream=true) */
  textStream: ReadableStream<string> | null;
  usage: {
    promptTokens: number;
    completionTokens: number;
  } | null;
}

export interface ModelAdapter {
  /** Unique model identifier, e.g. 'anthropic/claude-sonnet-4-5' */
  id: string;
  provider: Provider;
  displayName: string;
  /** Cost per million input tokens in USD */
  inputCostPerMillion: number;
  /** Cost per million output tokens in USD */
  outputCostPerMillion: number;
  sendPrompt(options: SendPromptOptions): Promise<SendPromptResult>;
}

/** Metadata returned by GET /api/models — no callable methods */
export interface ModelInfo {
  id: string;
  provider: Provider;
  displayName: string;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
}

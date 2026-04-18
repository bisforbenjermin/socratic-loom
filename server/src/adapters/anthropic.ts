// server/src/adapters/anthropic.ts
// Adapter for Anthropic models via the Vercel AI SDK.

import { createAnthropic } from '@ai-sdk/anthropic';
import { generateText, streamText } from 'ai';
import type { ModelAdapter, SendPromptOptions, SendPromptResult } from './types.js';

function makeAnthropicAdapter(opts: {
  id: string;
  modelId: string;
  displayName: string;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
}): ModelAdapter {
  return {
    id: opts.id,
    provider: 'anthropic',
    displayName: opts.displayName,
    inputCostPerMillion: opts.inputCostPerMillion,
    outputCostPerMillion: opts.outputCostPerMillion,

    async sendPrompt({ systemPrompt, userPrompt, stream, maxTokens = 4096 }: SendPromptOptions): Promise<SendPromptResult> {
      const anthropic = createAnthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });

      const model = anthropic(opts.modelId);

      if (stream) {
        const result = streamText({
          model,
          ...(systemPrompt ? { system: systemPrompt } : {}),
          prompt: userPrompt,
          maxOutputTokens: maxTokens,
        });

        return {
          text: '',
          textStream: result.textStream,
          usage: null, // usage arrives after stream completes; caller reads from stream events
        };
      }

      const result = await generateText({
        model,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        prompt: userPrompt,
        maxOutputTokens: maxTokens,
      });

      return {
        text: result.text,
        textStream: null,
        usage: {
          promptTokens: result.usage.inputTokens ?? 0,
          completionTokens: result.usage.outputTokens ?? 0,
        },
      };
    },
  };
}

export const claudeSonnet: ModelAdapter = makeAnthropicAdapter({
  id: 'anthropic/claude-sonnet-4-5',
  modelId: 'claude-sonnet-4-5',
  displayName: 'Claude Sonnet 4.5',
  inputCostPerMillion: 3.0,
  outputCostPerMillion: 15.0,
});

export const claudeHaiku: ModelAdapter = makeAnthropicAdapter({
  id: 'anthropic/claude-haiku-4-5',
  modelId: 'claude-haiku-4-5-20251001',
  displayName: 'Claude Haiku 4.5',
  inputCostPerMillion: 0.8,
  outputCostPerMillion: 4.0,
});

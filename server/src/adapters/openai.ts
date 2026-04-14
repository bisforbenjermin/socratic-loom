// server/src/adapters/openai.ts
// Adapter for OpenAI models via the Vercel AI SDK.

import { createOpenAI } from '@ai-sdk/openai';
import { generateText, streamText } from 'ai';
import type { ModelAdapter, SendPromptOptions, SendPromptResult } from './types.js';

function makeOpenAIAdapter(opts: {
  id: string;
  modelId: string;
  displayName: string;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
}): ModelAdapter {
  return {
    id: opts.id,
    provider: 'openai',
    displayName: opts.displayName,
    inputCostPerMillion: opts.inputCostPerMillion,
    outputCostPerMillion: opts.outputCostPerMillion,

    async sendPrompt({ systemPrompt, userPrompt, stream, maxTokens = 4096 }: SendPromptOptions): Promise<SendPromptResult> {
      const openai = createOpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });

      const model = openai(opts.modelId);

      if (stream) {
        const result = streamText({
          model,
          system: systemPrompt,
          prompt: userPrompt,
          maxOutputTokens: maxTokens,
        });

        return {
          text: '',
          textStream: result.textStream,
          usage: null,
        };
      }

      const result = await generateText({
        model,
        system: systemPrompt,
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

export const gpt4o: ModelAdapter = makeOpenAIAdapter({
  id: 'openai/gpt-4o',
  modelId: 'gpt-4o',
  displayName: 'GPT-4o',
  inputCostPerMillion: 2.5,
  outputCostPerMillion: 10.0,
});

export const gpt4oMini: ModelAdapter = makeOpenAIAdapter({
  id: 'openai/gpt-4o-mini',
  modelId: 'gpt-4o-mini',
  displayName: 'GPT-4o mini',
  inputCostPerMillion: 0.15,
  outputCostPerMillion: 0.6,
});

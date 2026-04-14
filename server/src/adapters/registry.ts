// server/src/adapters/registry.ts
// ModelRegistry — look up adapters by model ID, list available models.

import { claudeSonnet, claudeHaiku } from './anthropic.js';
import { gpt4o, gpt4oMini } from './openai.js';
import type { ModelAdapter, ModelInfo } from './types.js';

const adapters: ModelAdapter[] = [
  claudeSonnet,
  claudeHaiku,
  gpt4o,
  gpt4oMini,
];

export class ModelRegistry {
  private static readonly map: Map<string, ModelAdapter> = new Map(
    adapters.map((a) => [a.id, a]),
  );

  /** Returns the adapter for the given model ID, or null if not found. */
  static get(id: string): ModelAdapter | null {
    return ModelRegistry.map.get(id) ?? null;
  }

  /** Returns metadata for all registered models (safe to send to the client). */
  static list(): ModelInfo[] {
    return adapters.map(({ id, provider, displayName, inputCostPerMillion, outputCostPerMillion }) => ({
      id,
      provider,
      displayName,
      inputCostPerMillion,
      outputCostPerMillion,
    }));
  }
}

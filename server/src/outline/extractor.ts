// server/src/outline/extractor.ts
// Two-phase outline extraction pipeline.
//
// Phase 1: caller sends prompt to target model (handled by route/adapter layer)
// Phase 2: this module sends the raw response to a cheap model and extracts OutlineNode[]

import { randomUUID } from 'node:crypto';
import { generateObject } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import { z } from 'zod';
import { PHASE2_EXTRACTION_SYSTEM, buildExtractionPrompt } from './prompts.js';
import type { OutlineNode, OutlineResponse, TokenUsage } from '@shared/types';

// ─── Extraction model selection ───────────────────────────

// Prefer Haiku (cheaper, excellent at structured JSON); fall back to gpt-4o-mini.
const EXTRACTION_MODEL_ID = process.env.ANTHROPIC_API_KEY
  ? 'anthropic/claude-haiku-4-5'
  : 'openai/gpt-4o-mini';

function getExtractionModel() {
  if (process.env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    return anthropic('claude-haiku-4-5-20251001');
  }
  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return openai('gpt-4o-mini');
}

// ─── Zod schema for raw extraction output ────────────────
// The model produces this intermediate shape; we enrich it into OutlineNode[].

const RawNodeSchema = z.object({
  title: z.string().describe('Short heading or label, 5–15 words'),
  fullText: z.string().describe('Complete prose and code for this section'),
  parentIndex: z.number().nullable().describe('0-based index of parent node, null for root'),
  position: z.number().describe('0-based order among siblings'),
  depth: z.number().describe('Nesting level: 0 = root'),
});

const ExtractionSchema = z.object({
  nodes: z.array(RawNodeSchema),
});

// ─── Fallback builder ─────────────────────────────────────

function buildFallbackResponse(
  rawResponse: string,
  sourceModel: string,
  promptId: string,
  outlineId: string,
): OutlineResponse {
  const node: OutlineNode = {
    id: randomUUID(),
    parentId: null,
    title: 'Response',
    fullText: rawResponse,
    sourceModel,
    sourcePromptId: promptId,
    position: 0,
    depth: 0,
    metadata: { fallback: true },
  };

  return {
    id: outlineId,
    promptId,
    model: sourceModel,
    extractionModel: EXTRACTION_MODEL_ID,
    nodes: [node],
    rawResponse,
    timestamp: new Date().toISOString(),
    status: 'error',
    tokenUsage: null,
    extractionTokenUsage: null,
  };
}

// ─── Main extraction function ─────────────────────────────

/**
 * Phase 2 of the two-phase pipeline.
 * Takes the raw text response from a primary model and extracts a structured OutlineNode[].
 *
 * @param rawResponse   Full text output from the primary model (Phase 1 result)
 * @param sourceModel   ID of the primary model (e.g. 'anthropic/claude-sonnet-4-5')
 * @param promptId      UUID of the Exchange that produced this response
 * @returns             Complete OutlineResponse, status='error' + single node if extraction fails
 */
export async function extractOutline(
  rawResponse: string,
  sourceModel: string,
  promptId: string,
): Promise<OutlineResponse> {
  const outlineId = randomUUID();

  // Short-circuit: empty or whitespace-only response
  if (!rawResponse.trim()) {
    return buildFallbackResponse(rawResponse, sourceModel, promptId, outlineId);
  }

  let extractionUsage: TokenUsage | null = null;

  try {
    const model = getExtractionModel();
    const result = await generateObject({
      model,
      schema: ExtractionSchema,
      system: PHASE2_EXTRACTION_SYSTEM,
      prompt: buildExtractionPrompt(rawResponse),
    });

    const rawNodes = result.object.nodes;

    // Guard: model returned empty array
    if (!rawNodes.length) {
      console.warn('[extractor] Extraction returned 0 nodes — using fallback');
      return buildFallbackResponse(rawResponse, sourceModel, promptId, outlineId);
    }

    // Validate parentIndex values before mapping
    const validatedNodes = rawNodes.map((n, i) => {
      const parentIndex = n.parentIndex;
      if (parentIndex !== null && (parentIndex < 0 || parentIndex >= rawNodes.length || parentIndex === i)) {
        console.warn(`[extractor] Node ${i} has invalid parentIndex ${parentIndex} — treating as root`);
        return { ...n, parentIndex: null };
      }
      return n;
    });

    // Generate UUIDs for all nodes first so we can resolve parentIndex → parentId
    const ids = validatedNodes.map(() => randomUUID());

    const nodes: OutlineNode[] = validatedNodes.map((raw, i) => ({
      id: ids[i],
      parentId: raw.parentIndex !== null ? ids[raw.parentIndex] : null,
      title: raw.title.trim(),
      fullText: raw.fullText,
      sourceModel,
      sourcePromptId: promptId,
      position: raw.position,
      depth: raw.depth,
      metadata: {},
    }));

    // Build extraction token usage
    if (result.usage) {
      extractionUsage = {
        promptTokens: result.usage.inputTokens ?? 0,
        completionTokens: result.usage.outputTokens ?? 0,
        model: EXTRACTION_MODEL_ID,
        estimatedCost: calculateCost(
          result.usage.inputTokens ?? 0,
          result.usage.outputTokens ?? 0,
          EXTRACTION_MODEL_ID,
        ),
        timestamp: new Date().toISOString(),
      };
    }

    return {
      id: outlineId,
      promptId,
      model: sourceModel,
      extractionModel: EXTRACTION_MODEL_ID,
      nodes,
      rawResponse,
      timestamp: new Date().toISOString(),
      status: 'complete',
      tokenUsage: null, // filled in by the route handler (Phase 1 usage)
      extractionTokenUsage: extractionUsage,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[extractor] Extraction failed, using fallback:', message);
    return buildFallbackResponse(rawResponse, sourceModel, promptId, outlineId);
  }
}

// ─── Cost calculation ─────────────────────────────────────

const COST_TABLE: Record<string, { input: number; output: number }> = {
  'anthropic/claude-haiku-4-5': { input: 0.8, output: 4.0 },
  'openai/gpt-4o-mini': { input: 0.15, output: 0.6 },
};

function calculateCost(inputTokens: number, outputTokens: number, modelId: string): number {
  const rates = COST_TABLE[modelId] ?? { input: 0, output: 0 };
  return (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
}

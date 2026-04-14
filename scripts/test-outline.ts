#!/usr/bin/env node
// scripts/test-outline.ts
// CLI test harness for the two-phase outline extraction pipeline.
//
// Usage:
//   npx tsx scripts/test-outline.ts "Explain the pros and cons of microservices"
//   npx tsx scripts/test-outline.ts "What is TCP/IP?" --model anthropic/claude-sonnet-4-5

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

// Load .env from repo root (dotenv isn't installed at root level)
try {
  const envPath = resolve(__dirname, '../.env');
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !process.env[key]) process.env[key] = val;
  }
} catch { /* .env not found — assume env vars are already set */ }
import { ModelRegistry } from '../server/src/adapters/registry.js';
import { extractOutline } from '../server/src/outline/extractor.js';
import { PHASE1_SYSTEM_PREFIX } from '../server/src/outline/prompts.js';
import type { OutlineNode } from '../shared/types.js';

// ─── Args ─────────────────────────────────────────────────

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help') {
  console.log('Usage: npx tsx scripts/test-outline.ts "<prompt>" [--model <id>]');
  console.log('       npx tsx scripts/test-outline.ts "<prompt>" --all');
  console.log('\nAvailable models:');
  ModelRegistry.list().forEach((m) => console.log(`  ${m.id}  (${m.displayName})`));
  process.exit(0);
}

const prompt = args[0];
const allFlag = args.includes('--all');
const modelFlag = args.indexOf('--model');
const singleModelId = modelFlag !== -1 ? args[modelFlag + 1] : null;

// Default: test against Claude Sonnet + GPT-4o (the two primary models)
const modelIds = allFlag
  ? ModelRegistry.list().map((m) => m.id)
  : singleModelId
  ? [singleModelId]
  : ['anthropic/claude-sonnet-4-5', 'openai/gpt-4o'];

// ─── Tree printer ─────────────────────────────────────────

function printTree(nodes: OutlineNode[]): void {
  // Build parent→children map
  const children = new Map<string | null, OutlineNode[]>();
  for (const node of nodes) {
    const key = node.parentId;
    if (!children.has(key)) children.set(key, []);
    children.get(key)!.push(node);
  }

  // Sort siblings by position
  for (const siblings of children.values()) {
    siblings.sort((a, b) => a.position - b.position);
  }

  function printNode(node: OutlineNode, indent: string, isLast: boolean): void {
    const connector = isLast ? '└─ ' : '├─ ';
    const preview = node.fullText.replace(/\s+/g, ' ').slice(0, 60);
    const ellipsis = node.fullText.length > 60 ? '…' : '';
    console.log(`${indent}${connector}${node.title}`);
    console.log(`${indent}${isLast ? '   ' : '│  '}  "${preview}${ellipsis}"`);

    const kids = children.get(node.id) ?? [];
    kids.forEach((child, i) => {
      printNode(child, indent + (isLast ? '   ' : '│  '), i === kids.length - 1);
    });
  }

  const roots = children.get(null) ?? [];
  roots.forEach((root, i) => printNode(root, '', i === roots.length - 1));
}

// ─── Run ──────────────────────────────────────────────────

async function main() {
  const results: Array<{ model: string; success: boolean; nodeCount: number; cost: number }> = [];

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`Prompt: "${prompt}"`);
  console.log(`${'═'.repeat(60)}\n`);

  for (const modelId of modelIds) {
    const adapter = ModelRegistry.get(modelId);
    if (!adapter) {
      console.error(`✗ Unknown model: ${modelId}`);
      results.push({ model: modelId, success: false, nodeCount: 0, cost: 0 });
      continue;
    }

    console.log(`\n${'─'.repeat(60)}`);
    console.log(`Model: ${adapter.displayName} (${modelId})`);
    console.log(`${'─'.repeat(60)}`);

    const promptId = randomUUID();

    try {
      // ── Phase 1: primary model ──────────────────────────
      console.log('Phase 1: calling primary model…');
      const t1 = Date.now();

      const primaryResult = await adapter.sendPrompt({
        systemPrompt: PHASE1_SYSTEM_PREFIX + 'You are a helpful assistant.',
        userPrompt: prompt,
        stream: false,
      });

      const phase1ms = Date.now() - t1;
      const phase1Cost = primaryResult.usage
        ? ((primaryResult.usage.promptTokens * adapter.inputCostPerMillion) +
           (primaryResult.usage.completionTokens * adapter.outputCostPerMillion)) / 1_000_000
        : 0;

      console.log(`  ✓ ${phase1ms}ms | ${primaryResult.usage?.promptTokens ?? '?'} in / ${primaryResult.usage?.completionTokens ?? '?'} out | $${phase1Cost.toFixed(5)}`);

      // ── Phase 2: extraction ─────────────────────────────
      console.log('Phase 2: extracting outline…');
      const t2 = Date.now();

      const outline = await extractOutline(primaryResult.text, modelId, promptId);

      const phase2ms = Date.now() - t2;
      const extractionCost = outline.extractionTokenUsage?.estimatedCost ?? 0;
      const totalCost = phase1Cost + extractionCost;

      console.log(`  ✓ ${phase2ms}ms | ${outline.nodes.length} nodes | status=${outline.status} | extraction $${extractionCost.toFixed(5)}`);
      console.log(`  Total cost: $${totalCost.toFixed(5)}\n`);

      // ── Print tree ──────────────────────────────────────
      if (outline.status === 'error') {
        console.log('  ⚠ Extraction failed — single fallback node');
      }
      printTree(outline.nodes);

      results.push({
        model: modelId,
        success: outline.status !== 'error',
        nodeCount: outline.nodes.length,
        cost: totalCost,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  ✗ Error: ${message}`);
      results.push({ model: modelId, success: false, nodeCount: 0, cost: 0 });
    }
  }

  // ─── Summary ────────────────────────────────────────────

  console.log(`\n${'═'.repeat(60)}`);
  console.log('Summary');
  console.log(`${'═'.repeat(60)}`);

  const successes = results.filter((r) => r.success).length;
  const total = results.length;

  for (const r of results) {
    const icon = r.success ? '✓' : '✗';
    console.log(`  ${icon} ${r.model.padEnd(40)} nodes=${r.nodeCount} cost=$${r.cost.toFixed(5)}`);
  }

  console.log(`\nExtraction rate: ${successes}/${total} (${Math.round((successes / total) * 100)}%)`);
  if (successes < total) {
    console.log('⚠ Target is >95%. Investigate failures above before moving to Day 3.');
  }
  console.log();
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});

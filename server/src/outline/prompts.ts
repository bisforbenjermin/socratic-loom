// server/src/outline/prompts.ts
// Prompts for both phases of the two-phase outline extraction system.

/**
 * Phase 1 — prepended to the system prompt sent to the primary (target) model.
 * Light instruction only: don't constrain format, just encourage structure.
 * The model should respond with its best thinking in its natural style.
 */
export const PHASE1_SYSTEM_PREFIX = `Structure your response using clear section headings (##) and numbered or bulleted lists where appropriate. Use a logical hierarchy that reflects the natural organisation of the content. Write complete, substantive prose under each heading — do not sacrifice depth for structure.

`;

/**
 * Phase 1 throttle variant — tells the model to produce outline structure only.
 * Each section gets a title + ONE sentence of summary. No prose body.
 * Cheap, fast — the user decides which sections to expand.
 */
export const PHASE1_THROTTLE_PREFIX = `Respond with a structured OUTLINE ONLY. For each section or key point:
- Write a specific, insight-dense heading (not a generic label — e.g. "Incumbents can clone core features in 2 weeks" not "Competition")
- Follow with exactly ONE sentence summarising the key insight for that section
- Use ## for top-level sections and ### for subsections
- Do NOT write full prose. Every section must be heading + one sentence only.

`;

/**
 * Node expansion prompt — sent to the primary model to expand a single throttled node.
 */
export function buildExpansionPrompt(nodeTitle: string, nodeSummary: string, originalPrompt: string): string {
  return `You are expanding a single section of a structured outline.

Original question: ${originalPrompt}

Section to expand: "${nodeTitle}"
Summary: ${nodeSummary}

Write the full, detailed prose for this section only. Be thorough and substantive. Do not repeat the heading — start directly with the content.`;
}

/**
 * Phase 2 — system prompt for the cheap extraction model.
 * The extraction model's only job is to parse structure, not to think.
 */
export const PHASE2_EXTRACTION_SYSTEM = `You are a precise document structure extraction assistant. Your only task is to analyse a piece of text and extract its hierarchical outline as a JSON array. You do not summarise, evaluate, or add any information — you only extract what is already there.`;

/**
 * Phase 2 — user prompt. Insert the raw response text before calling the extraction model.
 */
export function buildExtractionPrompt(rawResponse: string): string {
  return `Analyse the text below and extract its hierarchical structure as a JSON object with a "nodes" array.

Each node in the array must have exactly these fields:
- "title": A short heading or label for this section (5–15 words). Use the actual heading text if present, otherwise write a brief descriptive label.
- "fullText": The COMPLETE prose, lists, and code that appears BENEATH this section's heading — do NOT include the heading itself. Do not truncate or paraphrase.
- "parentIndex": The 0-based index of this node's parent in the array, or null if this is a top-level node.
- "position": The 0-based order among siblings that share the same parent.
- "depth": Nesting level — 0 for top-level nodes, 1 for their children, etc.

Rules:
1. Every word of the original text (excluding headings already captured in title fields) must appear in exactly one node's fullText. Nothing may be dropped.
2. If the text has no clear sections or headings, return a SINGLE node with parentIndex: null, depth: 0, position: 0.
3. Short responses (< 3 sentences) should be a single node.
4. Code blocks belong in the fullText of their nearest parent section node.
5. Do not invent section headings or structure that isn't implied by the text.
6. parentIndex values must be valid indices into the array (< array length). No forward references to nodes not yet defined.

Text to extract:
---
${rawResponse}
---`;
}

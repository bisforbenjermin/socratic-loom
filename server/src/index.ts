import './env.js'
import { randomUUID } from 'node:crypto'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { streamSSE } from 'hono/streaming'
import { FileStorageService } from './storage.js'
import { EventLogger } from './eventLogger.js'
import { ModelRegistry } from './adapters/registry.js'
import { extractOutline } from './outline/extractor.js'
import { PHASE1_SYSTEM_PREFIX, PHASE1_THROTTLE_PREFIX, buildExpansionPrompt } from './outline/prompts.js'
import type { TokenUsage } from '@shared/types'

// ── Bootstrap ─────────────────────────────────────────────

const storage = await FileStorageService.create()
const logger = EventLogger.init(storage)

type AppVariables = {
  storage: FileStorageService
  logger: EventLogger
}

const app = new Hono<{ Variables: AppVariables }>()
app.use('/*', cors())

app.use('/*', async (c, next) => {
  c.set('storage', storage)
  c.set('logger', logger)
  await next()
})

// ── Routes ────────────────────────────────────────────────

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.get('/api/models', (c) => {
  return c.json({ models: ModelRegistry.list() })
})

app.post('/api/prompt', async (c) => {
  let body: { model?: string; systemPrompt?: string; userPrompt?: string; stream?: boolean; throttle?: boolean }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { model: modelId, systemPrompt = '', userPrompt, stream = false, throttle = false } = body

  if (!modelId) return c.json({ error: 'Missing required field: model' }, 400)
  if (!userPrompt) return c.json({ error: 'Missing required field: userPrompt' }, 400)

  const adapter = ModelRegistry.get(modelId)
  if (!adapter) {
    return c.json({ error: `Unknown model: ${modelId}. Call GET /api/models for available options.` }, 400)
  }

  const promptId = randomUUID()
  const phase1Prefix = throttle ? PHASE1_THROTTLE_PREFIX : PHASE1_SYSTEM_PREFIX
  const effectiveSystemPrompt = phase1Prefix + systemPrompt

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt: effectiveSystemPrompt, userPrompt, stream })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    console.error(`[/api/prompt] ${modelId} error:`, message)
    return c.json({ error: message }, 502)
  }

  // Streaming: send text chunks then run extraction and send outline event.
  if (stream && result.textStream) {
    return streamSSE(c, async (sse) => {
      const reader = result.textStream!.getReader()
      let fullText = ''
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          fullText += value
          await sse.writeSSE({ event: 'chunk', data: value })
        }
        // Full text accumulated — run Phase 2 extraction and send outline
        const outlineResponse = await extractOutline(fullText, modelId, promptId)
        await sse.writeSSE({ event: 'outline', data: JSON.stringify(outlineResponse) })
        await sse.writeSSE({ event: 'done', data: '' })
      } catch {
        // Client disconnected — nothing to do
      } finally {
        reader.releaseLock()
      }
    })
  }

  // Non-streaming: run Phase 2 extraction and return structured outline.
  const outlineResponse = await extractOutline(result.text, modelId, promptId)

  if (result.usage) {
    const primaryUsage: TokenUsage = {
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      model: modelId,
      estimatedCost:
        (result.usage.promptTokens * adapter.inputCostPerMillion +
          result.usage.completionTokens * adapter.outputCostPerMillion) /
        1_000_000,
      timestamp: new Date().toISOString(),
    }
    outlineResponse.tokenUsage = primaryUsage
  }

  return c.json({ outlineResponse, model: modelId, promptId })
})

// Extract outline from partial/stopped text — used when client aborts streaming
app.post('/api/extract', async (c) => {
  let body: { text?: string; model?: string; promptId?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { text, model: modelId, promptId } = body
  if (!text || !modelId) return c.json({ error: 'Missing text or model' }, 400)

  const outlineResponse = await extractOutline(text, modelId, promptId ?? randomUUID())
  outlineResponse.status = 'partial'
  return c.json({ outlineResponse })
})

// Expand a single throttled node — fetches full prose for one section
app.post('/api/expand', async (c) => {
  let body: { model?: string; nodeTitle?: string; nodeSummary?: string; originalPrompt?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { model: modelId, nodeTitle, nodeSummary = '', originalPrompt = '' } = body
  if (!modelId || !nodeTitle) return c.json({ error: 'Missing model or nodeTitle' }, 400)

  const adapter = ModelRegistry.get(modelId)
  if (!adapter) return c.json({ error: `Unknown model: ${modelId}` }, 400)

  const expansionPrompt = buildExpansionPrompt(nodeTitle, nodeSummary, originalPrompt)

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt: '', userPrompt: expansionPrompt, stream: false })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    return c.json({ error: message }, 502)
  }

  const tokenUsage: TokenUsage = result.usage
    ? {
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        model: modelId,
        estimatedCost:
          (result.usage.promptTokens * adapter.inputCostPerMillion +
            result.usage.completionTokens * adapter.outputCostPerMillion) /
          1_000_000,
        timestamp: new Date().toISOString(),
      }
    : { promptTokens: 0, completionTokens: 0, model: modelId, estimatedCost: 0, timestamp: new Date().toISOString() }

  return c.json({ fullText: result.text, tokenUsage })
})

// Node-anchored sidebar query — isolated context, no session history
app.post('/api/query', async (c) => {
  let body: { model?: string; nodeTitle?: string; nodeFullText?: string; query?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { model: modelId, nodeTitle = '', nodeFullText = '', query } = body
  if (!modelId || !query) return c.json({ error: 'Missing model or query' }, 400)

  const adapter = ModelRegistry.get(modelId)
  if (!adapter) return c.json({ error: `Unknown model: ${modelId}` }, 400)

  const systemPrompt = `You are answering a specific question about a section of an AI response. The section is provided below. Answer only what is asked — be direct and concise. Do not re-summarise the section unless asked.

Section title: ${nodeTitle}
Section content:
${nodeFullText}`

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt, userPrompt: query, stream: false })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    return c.json({ error: message }, 502)
  }

  return c.json({ responseText: result.text })
})

// Advisor evaluation — runs constraints against an outline
app.post('/api/advise', async (c) => {
  let body: { model?: string; advisorSystemPrompt?: string; constraints?: string[]; outlineText?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { model: modelId, advisorSystemPrompt = '', constraints = [], outlineText } = body
  if (!modelId || !outlineText) return c.json({ error: 'Missing model or outlineText' }, 400)

  const adapter = ModelRegistry.get(modelId)
  if (!adapter) return c.json({ error: `Unknown model: ${modelId}` }, 400)

  const constraintBlock = constraints.map((c, i) => `${i + 1}. ${c}`).join('\n')
  const userPrompt = `Evaluate the following AI-generated outline against the constraints listed below. For each concern found, output a JSON object with fields: { "severity": "info"|"warning"|"critical", "message": "concise description of the concern (1-2 sentences)" }. Output ONLY a JSON array of concern objects. If no concerns, output [].

Constraints to check:
${constraintBlock}

Outline to evaluate:
---
${outlineText}
---`

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt: advisorSystemPrompt, userPrompt, stream: false })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    return c.json({ error: message }, 502)
  }

  // Parse the JSON array from the response
  let alerts: { severity: string; message: string }[] = []
  try {
    const match = result.text.match(/\[[\s\S]*\]/)
    if (match) alerts = JSON.parse(match[0])
  } catch {
    // Return empty alerts on parse failure
  }

  return c.json({ alerts })
})

// ── Start ─────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3001
console.log(`Socratic Loom server running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })

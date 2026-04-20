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
import { PHASE1_SYSTEM_PREFIX } from './outline/prompts.js'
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
  let body: { model?: string; systemPrompt?: string; userPrompt?: string; stream?: boolean }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }

  const { model: modelId, systemPrompt = '', userPrompt, stream = false } = body

  if (!modelId) return c.json({ error: 'Missing required field: model' }, 400)
  if (!userPrompt) return c.json({ error: 'Missing required field: userPrompt' }, 400)

  const adapter = ModelRegistry.get(modelId)
  if (!adapter) {
    return c.json({ error: `Unknown model: ${modelId}. Call GET /api/models for available options.` }, 400)
  }

  const promptId = randomUUID()

  // Prepend Phase 1 structuring instruction to whatever system prompt the client passed.
  const effectiveSystemPrompt = PHASE1_SYSTEM_PREFIX + systemPrompt

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt: effectiveSystemPrompt, userPrompt, stream })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    console.error(`[/api/prompt] ${modelId} error:`, message)
    return c.json({ error: message }, 502)
  }

  // Streaming: return SSE chunks. Extraction runs client-triggered on 'done'.
  if (stream && result.textStream) {
    return streamSSE(c, async (sse) => {
      const reader = result.textStream!.getReader()
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            await sse.writeSSE({ event: 'done', data: '' })
            break
          }
          await sse.writeSSE({ event: 'chunk', data: value })
        }
      } finally {
        reader.releaseLock()
      }
    })
  }

  // Non-streaming: run Phase 2 extraction and return structured outline.
  const outlineResponse = await extractOutline(result.text, modelId, promptId)

  // Fill in Phase 1 token usage (extractor leaves tokenUsage: null for the route to populate).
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

// ── Start ─────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3001
console.log(`Socratic Loom server running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })

import 'dotenv/config'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { streamSSE } from 'hono/streaming'
import { FileStorageService } from './storage.js'
import { EventLogger } from './eventLogger.js'
import { ModelRegistry } from './adapters/registry.js'

// ── Bootstrap ─────────────────────────────────────────────
// Initialise storage and event logger before accepting requests.
// FileStorageService.create() mkdir-recursives ~/.socratic-loom/ subdirs.

const storage = await FileStorageService.create()
const logger = EventLogger.init(storage)

// Make storage and logger available to route handlers via Hono context variables.
type AppVariables = {
  storage: FileStorageService
  logger: EventLogger
}

const app = new Hono<{ Variables: AppVariables }>()
app.use('/*', cors())

// Inject storage + logger into every request context.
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

  let result
  try {
    result = await adapter.sendPrompt({ systemPrompt, userPrompt, stream })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Provider error'
    console.error(`[/api/prompt] ${modelId} error:`, message)
    return c.json({ error: message }, 502)
  }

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

  return c.json({
    text: result.text,
    usage: result.usage,
    model: modelId,
  })
})

// ── Start ─────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3001
console.log(`Socratic Loom server running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })

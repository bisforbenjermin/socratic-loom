import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

const app = new Hono()
app.use('/*', cors())

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.get('/api/models', (c) => {
  return c.json({ models: [] })
})

const port = Number(process.env.PORT) || 3001
console.log(`🧵 Socratic Loom server running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })

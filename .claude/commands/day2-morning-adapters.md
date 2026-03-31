Day 2 Morning: Model Adapters + Server Routes

Read @CLAUDE.md. Read `shared/types.ts` and `server/src/storage.ts` to understand current state.

TASK: Build the model adapter layer for the Hono backend.

1. ModelAdapter interface in `server/src/adapters/types.ts`:
   - id (e.g., 'anthropic/claude-sonnet-4-20250514')
   - provider ('anthropic' | 'openai' | 'google')
   - displayName
   - sendPrompt({ systemPrompt, userPrompt, stream, maxTokens }) → Promise<ReadableStream | string>

2. Implement adapters using Vercel AI SDK:
   - `server/src/adapters/anthropic.ts` — Claude Sonnet
   - `server/src/adapters/openai.ts` — GPT-4o
   - `server/src/adapters/registry.ts` — ModelRegistry (get adapter by ID)

3. Hono routes:
   - POST `/api/prompt` — accepts { model, systemPrompt, userPrompt, stream: boolean }
     - stream=true → Server-Sent Events
     - stream=false → complete JSON response
   - GET `/api/models` — returns available models with display names
   - GET `/api/health` — already exists

Server reads API keys from .env via dotenv. Handle provider errors gracefully — clear error messages, not crashes.

Use Vercel AI SDK's `streamText` and `generateText` functions. Verify with `npx tsc --noEmit`.

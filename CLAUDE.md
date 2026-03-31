# The Socratic Loom

Cross-model AI working session manager. Users prompt LLMs via a backend proxy, get structured outlines (not prose), clip and combine nodes across models, route composites for synthesis.

## Stack

- Frontend: React + TypeScript (Vite) on port 5173
- Backend: Hono + TypeScript on port 3001
- State: Zustand
- Model integration: Vercel AI SDK (@ai-sdk/anthropic, @ai-sdk/openai)
- Storage: JSON files behind StorageService interface (~/.socratic-loom/)

## Commands

- `cd server && npm run dev` — start backend (tsx watch)
- `cd client && npm run dev` — start frontend (Vite HMR)
- `cd server && npx tsc --noEmit` — typecheck server
- `cd client && npx tsc --noEmit` — typecheck client

## Architecture

- `shared/types.ts` — all core types, imported by both client and server via `@shared/types`
- `server/src/` — Hono routes, model adapters, outline extraction, storage, event logger
- `client/src/` — React app, Zustand store, components
- Vite proxies `/api/*` to localhost:3001 — no CORS config needed

## Rules

- All model API calls go through the backend proxy. Never call LLM APIs from the client.
- Every user action writes to the append-only event log via EventLogger.
- No `any` types. No TypeScript enums — use string literal unions.
- All IDs are UUID strings. All timestamps are ISO 8601 strings.
- Outline extraction uses two-phase approach: target model responds naturally, then a cheap model (Haiku/4o-mini) extracts OutlineNode[] via JSON mode.
- Composite nodes store snapshots at clip time, not references to source outlines.
- Master context uses content-addressable versioning (SHA-256 hash), not incrementing integers.
- Every Exchange and event carries a traceId for correlation.
- Storage files include `schemaVersion` for future migration.

## Gotchas

- The client tsconfig extends `../tsconfig.base.json` — path aliases need both tsconfig paths AND Vite resolve.alias config.
- Server uses `"type": "module"` in package.json — use ESM imports everywhere.
- Event log is JSONL (newline-delimited JSON) using `fs.appendFile`, not read-modify-write.

## Key files

- @SOCRATIC-LOOM-SPRINT-BIBLE.md — full architectural spec and type definitions
- @DECISIONS.md — architectural decision log
- @CHANGELOG.md — daily progress tracking

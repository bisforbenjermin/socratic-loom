# The Socratic Loom

Auditable multi-model inquiry substrate. Users define constraints in `.logic` files; the system fans out to multiple LLMs, reconciles their outputs through a consensus layer, and presents results as a navigable depth-tiered artifact. Users select, annotate, and assemble nodes into composites with full provenance. Reference implementation of an emerging protocol for verifiable AI-assisted reasoning.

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

## Strategic framing rules

- Position as a verification substrate, not a reading interface. The depth UX is a feature within verification, not the headline.
- Augmentation, not replacement: the user retains authorial credit for outputs. The system performs comparison labor; the human performs inquiry and curation.
- `.logic` is a protocol artifact, not just an internal config format. Design with future external implementers in mind. Avoid coupling spec semantics to implementation details.
- Consensus metadata is first-class output, not a debug feature. Disagreements between models are surfaced to the user, never hidden behind majority vote.
- Every node carries provenance: which model, which prompt, which constraints, which ancestors, what consensus.

## Strategic context

- Front-of-business revenue motion: FASO (fractional AI strategy retainers, $5K–$25K/mo, mid-market legal/compliance/finance).
- Secondary motion: VaaS (verification-as-a-service API for teams already running agents on LangChain/CrewAI/AutoGen).
- Long-term thesis: publish `.logic` as an open protocol; the Loom is the canonical reference implementation.
- Not building right now: consumer/prosumer chat, vertical legal SaaS, agent framework, model lab.
- See STRATEGY.md for full positioning.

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
- @STRATEGY.md — strategic positioning, ICP, revenue motions, protocol thesis
- @protocol/LOGIC-SPEC-DRAFT.md — current draft of the .logic protocol spec

## LLM credit (Benjermin's rule, 2026-12-24)

Every commit with LLM input names each LLM, even when a person refined, edited or committed the result. Add one line per LLM at the end of the commit message, next to any `Co-Authored-By` line the tool adds:

```
LLM-Input: <exact model and version> via <app or tool>; <wrote | refined | reviewed>
```

- Several LLMs means several lines. If the version isn't known, write `version unknown`. Never guess.
- If a `Co-Authored-By` line already gives the exact model, the short name is enough in `LLM-Input`.
- Pull requests carry the same lines. Commits from before 2026-12-24 stay as they are.
- To search: `git log --grep='^LLM-Input:'`

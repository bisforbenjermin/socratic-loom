# HANDOFF.md — Socratic Loom Sprint Context
**Last updated:** Day 2 — Model proxy + outline extraction complete
**Updated by:** Benjermin
**Sprint day:** 2 of 7

---

## What is this project?

The Socratic Loom is a cross-model AI working session manager. Core workflow: user sends a prompt to an LLM via our proxy → response returns as a structured outline → user clips outline nodes → combines nodes from multiple models → routes the composite to another model for final execution.

**Tech stack:** React + TypeScript (Vite), Hono + TypeScript backend, Zustand state, Vercel AI SDK for model integration. Local-first JSON storage.

---

## Current codebase state

### What exists and works
- [x] Project scaffolded (client + server)
- [x] Shared types defined (`shared/types.ts` — zero `any`, full schema)
- [x] Storage layer implemented (`server/src/storage.ts`)
- [x] Event logger implemented (`server/src/eventLogger.ts`)
- [x] Model adapters (Anthropic, OpenAI) via Vercel AI SDK
- [x] ModelRegistry with safe metadata export for client
- [x] Outline extraction prompts (`server/src/outline/prompts.ts`)
- [x] Two-phase outline extractor with Zod validation (`server/src/outline/extractor.ts`)
- [x] Backend routes (`/api/health`, `/api/models`, `/api/prompt` with streaming)
- [x] CLI test harness (`scripts/test-outline.ts`) — 100% extraction rate
- [ ] React app with layout (App.tsx is still Vite scaffolding)
- [ ] Zustand store (installed, not yet implemented)
- [ ] Outline renderer
- [ ] Cross-outline selection
- [ ] Composite builder
- [ ] Master context panel
- [ ] Streaming responses (UI side)
- [ ] Conversation rewind
- [ ] Outline throttle
- [ ] Sidebar queries
- [ ] Advisor sentinels
- [ ] Integration tested

### Active file manifest
```
shared/
  types.ts                  — all core schemas (OutlineNode, Exchange, EventLogEntry, etc.)

server/
  package.json              — hono, @ai-sdk/anthropic, @ai-sdk/openai, zod, uuid, tsx
  tsconfig.json             — extends ../tsconfig.base.json
  src/
    index.ts                — Hono server entry; routes /api/health, /api/models, /api/prompt
    storage.ts              — StorageService interface + FileStorageService (~/.socratic-loom/)
    eventLogger.ts          — typed singleton; one log method per EventType
    adapters/
      types.ts              — ModelAdapter interface, SendPromptOptions, SendPromptResult
      anthropic.ts          — claude-sonnet-4-5 + claude-haiku-4-5 adapters
      openai.ts             — gpt-4o + gpt-4o-mini adapters
      registry.ts           — ModelRegistry.get(id) + .list()
    outline/
      prompts.ts            — Phase 1 system prefix + Phase 2 extraction prompt builder
      extractor.ts          — extractOutline(): two-phase pipeline, Zod validation, fallback

client/
  package.json              — react, zustand, uuid, vite
  tsconfig.json             — extends ../tsconfig.base.json
  vite.config.ts            — @shared alias + /api proxy to :3001
  src/
    main.tsx                — React root mount
    App.tsx                 — STUB: still Vite scaffolding, awaiting Day 3

scripts/
  test-outline.ts           — CLI test harness: send prompt, print tree, report extraction rate
```

---

## Architectural decisions made

DECISION-001: Monorepo with shared types — REASON: single source of truth, no drift — DAY: 0

DECISION-002: JSON file storage with StorageService interface — REASON: fastest to implement, interface isolates future SQLite migration — DAY: 0

DECISION-003: Vercel AI SDK (@ai-sdk/anthropic + @ai-sdk/openai) — REASON: handles streaming, token counting, provider differences — DAY: 0

DECISION-004: Two-phase outline extraction — REASON: primary model responds naturally (quality preserved), cheap model extracts structure via JSON mode (~99% reliability vs ~85% with format injection) — DAY: 2

DECISION-005: Content-addressable MasterContext versioning (SHA-256) — REASON: fork-safe; hash changed = content changed; no collision on rewind+edit — DAY: 1

DECISION-006: Composite nodes store snapshots, not references — REASON: composites survive source deletion and session rewinds — DAY: 1

DECISION-007: traceId on all events — REASON: correlate the full prompt→response→selection→composite chain — DAY: 1

DECISION-008: Zod validation on extraction output — REASON: malformed model JSON is caught and triggers graceful fallback to single root node, never a crash — DAY: 2

---

## Known issues & unfinished work

- `App.tsx` is still the Vite scaffolding counter demo — Day 3 starts here
- Event logger context (`setContext(projectId, sessionId)`) is implemented but not yet wired into routes — needs to be called per-request in `index.ts` before routes can log events
- `/api/prompt` route does not yet: persist Exchange to storage, call extractOutline(), or log events — it currently returns raw model text only. Full integration happens when store/UI exist to provide projectId/sessionId
- No backend routes for Projects, Sessions, Exchanges, Composites, or Advisors yet — these will be added as client features require them

---

## What to build next

**Immediate next task:** Day 3 morning — Zustand store + three-panel layout + PromptInput

**Day 3 goal:**
1. Implement `useAppStore` in `client/src/store.ts` with: projects, current session, exchanges[], loading state, error state, selected model
2. Replace `App.tsx` with three-panel CSS grid (sidebar 250px | center flex | right 300px hidden)
3. Build `PromptInput` component: expandable textarea, model dropdown (from `/api/models`), Cmd+Enter submit
4. Build `OutlineView` component: tree render with expand/collapse, hover checkboxes, model color pills
5. Wire `PromptInput` → `POST /api/prompt` → render `OutlineResponse` in `OutlineView`
6. Cross-outline selection state in Zustand + floating "Combine | Clear" bar

**UX checkpoint after Day 3:** Use the tool on a real task for 30 minutes. Does scanning outlines beat reading full responses? If not, fix before Day 4.

---

## Key architectural rules (paste into every agent session)

1. All model API calls go through the backend proxy, never from the client
2. Every user action writes to the structured event log with traceId
3. Outline is the primary display format — full text is a drill-down
4. No `any` types. No shortcuts on core data structures.
5. Shared types live in `shared/types.ts` — both client and server import from `@shared/types`
6. Composite nodes store snapshots at clip time, not references
7. Master context uses SHA-256 content hash for versioning, not incrementing integers
8. Two-phase outline extraction: target model responds naturally, Haiku/4o-mini extracts OutlineNode[] via JSON mode

---

## Agent session prompt

Paste this at the top of every coding chat:

```
You are helping me build "The Socratic Loom" — a cross-model AI working session manager. The core workflow: user sends a prompt to an LLM via our proxy, the response is returned as a structured outline (not full prose), the user can select/clip outline nodes, combine nodes from multiple model responses, and route the composite to another model for final execution.

Tech stack: React + TypeScript frontend (Vite), Hono + TypeScript backend, Zustand for state, Vercel AI SDK for model integration. Local-first JSON storage (~/.socratic-loom/).

Key architectural rules:
- All model API calls go through our backend proxy, never directly from the client
- Every user action must write to a structured event log with traceId correlation
- The outline is the primary display format for model responses — full text is a drill-down
- No `any` types. No shortcuts on core data structures.
- Shared types in shared/types.ts imported via @shared/types alias
- Composite nodes store snapshots at clip time, not references
- Two-phase outline extraction: target model responds naturally, cheap model (Haiku/4o-mini) extracts OutlineNode[] via JSON mode

Days 1-2 complete: types, storage, event logger, model adapters, outline extractor, Hono routes, CLI test harness — 100% extraction rate verified.

Current task: [DESCRIBE WHAT YOU'RE BUILDING TODAY]
```

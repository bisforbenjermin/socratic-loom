# HANDOFF.md — Socratic Loom Sprint Context
**Last updated:** Day 6 complete — Sidebar Queries + Advisor Sentinels
**Updated by:** Claude Code
**Sprint day:** 6 of 7 — COMPLETE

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
- [x] Backend routes (`/api/health`, `/api/models`, `/api/prompt`) — returns full OutlineResponse
- [x] CLI test harness (`scripts/test-outline.ts`) — 100% extraction rate
- [x] Zustand store (`client/src/store.ts`) — projects, sessions, exchanges, model selection, node selection, rewind
- [x] Three-panel layout (`client/src/App.tsx`) — sidebar 250px, center flex, right panel placeholder
- [x] PromptInput component (`client/src/components/PromptInput.tsx`) — auto-resize, model dropdown, ⌘↩
- [x] Outline rendering — exchange cards with collapsible node tree, 90-char fullText preview, token cost footer
- [x] Anthropic API key connected and working
- [x] OutlineView component (`client/src/components/OutlineView.tsx`) — hover checkboxes, model color pills, hierarchical numbering, full prose expand/collapse, React.memo on NodeRow
- [x] Cross-outline node selection + floating "Combine | Clear" bar (SelectionBar component)
- [x] Scroll fix — center panel is single scroll container, bottom bar is position:sticky
- [x] CompositeBuilder (`client/src/components/CompositeBuilder.tsx`) — drag-and-drop reorder (@dnd-kit), per-node annotations, model selector, Generate button, synthesis prompt construction
- [x] Composite store actions — createComposite (snapshots), reorderCompositeNode, annotateCompositeNode, removeCompositeNode, routeComposite (sends to backend, result lands in feed)
- [x] SelectionBar "Combine" wired to createComposite — opens right panel with snapshotted nodes
- [x] End-to-end cross-model synthesis working (Claude → GPT → clip → combine → route)
- [x] MasterContext panel (`client/src/components/MasterContext.tsx`) — editable textarea, 2s debounce save, SHA-256 content-hash versioning, pending merge with AI synthesis
- [x] Context injection — sendPrompt injects masterContext.content as system prefix; Exchange.masterContextHash populated
- [x] Right panel tabbed (Composite | Context) with shared tab bar
- [x] "Merge →" on every ExchangeCard — stages rawResponse for AI merge into context
- [x] Context indicator on PromptInput ("Context v{n} attached" / "+ Add context")
- [x] Context button in sidebar footer
- [x] SSE streaming with live text preview (StreamingCard component)
- [x] Stop button (AbortController) — partial text → /api/extract → outline marked 'partial'
- [x] Conversation rewind UI — "↩ Rewind" on hover, confirmation banner, rewindToExchange store action
- [x] Session timeline (SessionTimeline.tsx) — thin dot strip, click scrolls to exchange card
- [x] Outline throttle toggle (default ON) — PHASE1_THROTTLE_PREFIX, ⚡ badge on PromptInput
- [x] Per-node Expand button on throttled nodes
- [x] Expand All button on ExchangeCard
- [x] /api/expand endpoint + expandNode/expandAllNodes store actions
- [x] Token cost display: "Outline: X tokens · N sections expanded"
- [x] SidebarQuery component — node-anchored chat, isolated context, Copy + → Context on replies
- [x] AdvisorPanel component — toggle/remove/create advisors, expandable constraints
- [x] Two default advisors: Strategic Alignment + Assumption Detector
- [x] Query (?) button on every NodeRow, Advise (⚑) button on ExchangeCard
- [x] Parallel advisor evaluation (Promise.all), alert banner with severity dots
- [x] /api/query + /api/advise backend endpoints
- [x] Right panel: 4 tabs (Composite | Context | Query | Advisors)
- [ ] Integration tested (Day 7)
- [ ] Polish: empty states, keyboard shortcuts, error handling, responsive
- [ ] README.md

### Active file manifest
```
shared/
  types.ts                  — all core schemas (OutlineNode, Exchange, EventLogEntry, etc.)

server/
  package.json              — hono, @ai-sdk/anthropic, @ai-sdk/openai, zod, uuid, tsx
  tsconfig.json             — extends ../tsconfig.base.json
  src/
    index.ts                — Hono server; /api/health, /api/models, /api/prompt (calls extractOutline, returns OutlineResponse)
    env.ts                  — loads .env from project root via import.meta.url (must be first import in index.ts)
    storage.ts              — StorageService interface + FileStorageService (~/.socratic-loom/)
    eventLogger.ts          — typed singleton; one log method per EventType
    adapters/
      types.ts              — ModelAdapter interface, SendPromptOptions, SendPromptResult
      anthropic.ts          — claude-sonnet-4-5 + claude-haiku-4-5; omits system param when empty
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
    index.css               — dark theme reset (bg #1a1a2e)
    store.ts                — useAppStore: projects, exchanges, selectedNodes, composites, masterContext, rightPanelTab; all composite + context actions; sendPrompt injects context
    App.tsx                 — three-panel shell; right panel = RightPanel with Composite|Context tabs
    utils/
      hash.ts               — sha256() via Web Crypto API
    components/
      PromptInput.tsx       — textarea, model dropdown, ⌘↩, context badge/link, ⚡ throttle toggle
      OutlineView.tsx       — ExchangeCard (Merge→, Expand All, rewind), NodeRow (Expand btn for throttled), SelectionBar
      CompositeBuilder.tsx  — @dnd-kit sortable nodes, annotations, Generate → routeComposite
      MasterContext.tsx     — editable textarea, debounce save, SHA-256 versioning, pending merge + AI synthesis
      StreamingCard.tsx     — progress bar, live text preview (last 400 chars), blinking cursor, Stop button
      SessionTimeline.tsx   — thin 20px strip left of feed, one dot per exchange, click → scrollIntoView
      SidebarQuery.tsx      — node-anchored chat panel, isolated context, Copy + → Context actions on replies
      AdvisorPanel.tsx      — advisor management: toggle/remove/create, expandable constraint lists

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

DECISION-009: env.ts loads .env via import.meta.url — REASON: `cd server && npm run dev` sets cwd to server/, so dotenv's default process.cwd()/.env lookup misses the project root .env. File-relative path is always correct regardless of cwd — DAY: 3

DECISION-010: Omit system param when empty in Anthropic adapter — REASON: Anthropic API rejects empty string text content blocks; must omit the field entirely rather than pass "" — DAY: 3

---

## Known issues & unfinished work

- Event logger context (`setContext(projectId, sessionId)`) is implemented but not yet wired into routes — needs to be called per-request before routes can log events
- Exchange persistence: exchanges are in-memory client state only — no backend storage call yet. Fine for Day 3; add when CompositeBuilder needs to reference them
- No backend routes for Projects, Sessions, Composites, or Advisors yet
- Exchange + Composite persistence is client-side Zustand only — no backend storage call yet (deferred)
- Event logger `setContext()` not wired — events not being logged yet (Day 7 integration pass)
- Zustand persist version bumped to 2 — old localStorage state will be cleared on first load after update

---

## What to build next

**Immediate next task:** Day 7 — Polish + Integration Testing

**Day 7 goals:**
1. Integration test matrix — run every feature end-to-end: core loop, rewind, throttle, sidebar query, advisors, event log
2. Polish — empty states, keyboard shortcuts (⌘K, ⌘/, Esc), loading indicators, error handling with retry, responsive at 1024px+
3. README.md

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
9. `server/src/env.ts` must be the first import in index.ts — it loads .env from project root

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
- server/src/env.ts must be the first import in index.ts (loads .env from project root)

Days 1-6 complete: types, storage, event logger, model adapters, outline extractor, Hono routes, Zustand store, three-panel layout, PromptInput, OutlineView, CompositeBuilder (dnd-kit), MasterContext (SHA-256 versioning, AI merge, context injection), SSE streaming with Stop button, conversation rewind with SessionTimeline, outline throttle gate with per-node and bulk expansion, sidebar node queries, advisor sentinels with alert UI — full prototype feature-complete, Day 7 is polish and testing.

Current task: [DESCRIBE WHAT YOU'RE BUILDING TODAY]
```

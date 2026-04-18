# CHANGELOG.md — Daily Ship Log
**Project:** Socratic Loom
**Sprint:** March 24–30, 2026

---

## Day 0 — Pre-sprint Setup (Sunday)

### Shipped
- [x] Node 20+ installed and configured
- [x] API keys obtained (Anthropic, OpenAI)
- [x] Project scaffolded (Vite React-TS client + Hono server)
- [x] Dependencies installed (zustand, uuid, @ai-sdk/anthropic, @ai-sdk/openai, zod, hono, tsx)
- [x] Sprint operations docs created (SPRINT-OPS.md, HANDOFF.md, DECISIONS.md, CHANGELOG.md)
- [x] Git repo initialized, .gitignore configured
- [x] TypeScript path aliases configured (`@shared/*`) in tsconfig.base.json, server tsconfig, and Vite config
- [x] Vite proxy configured (`/api/*` → localhost:3001)

### Notes
Scaffold + path alias config committed. Both dev servers start clean. TypeScript compiles with no errors.

---

## Day 1 — The Data Foundation (Monday)

### Shipped
- [x] `shared/types.ts` — all core schemas (OutlineNode, OutlineResponse, TokenUsage, MasterContext, Project, Session, Exchange, CompositeOutline, CompositeNode, Advisor, AdvisorAlert, EventLogEntry, EventPayloads)
- [x] `server/src/storage.ts` — StorageService interface + FileStorageService (JSON files in `~/.socratic-loom/`, JSONL event log)
- [x] `server/src/eventLogger.ts` — typed singleton with one method per EventType, traceId propagation
- [x] Zero `any` types, clean compilation on both server and client

### Notes
All 8 storage subdirectories auto-created on first run. Event log uses `fs.appendFile` (append-only, never read-modify-write). MasterContext keyed by SHA-256 content hash for deduplication. EventLogger throws if called without projectId context set.

---

## Day 2 — Model Proxy + Outline Generation (Tuesday)

### Shipped
- [x] Model adapters: `anthropic.ts` (claude-sonnet-4-5, claude-haiku-4-5), `openai.ts` (gpt-4o, gpt-4o-mini)
- [x] `server/src/adapters/types.ts` — ModelAdapter interface with streaming + non-streaming support
- [x] `server/src/adapters/registry.ts` — ModelRegistry.get() + .list() (safe metadata for client)
- [x] `server/src/outline/prompts.ts` — Phase 1 system prefix + Phase 2 extraction prompt builder
- [x] `server/src/outline/extractor.ts` — two-phase extraction pipeline with Zod validation and graceful fallback
- [x] `server/src/index.ts` — Hono server with `/api/health`, `/api/models`, `/api/prompt` (streaming + non-streaming)
- [x] `scripts/test-outline.ts` — CLI test harness with tree printer, timing, and cost reporting
- [x] Parse rate: **100%** on diverse prompts

### Notes
Two-phase extraction: primary model responds naturally (Phase 1), Haiku/4o-mini extracts `OutlineNode[]` via JSON mode (Phase 2). Zod validates extraction output; malformed JSON triggers fallback to single root node — never a crash. Streaming route sends SSE with "chunk" and "done" events. Event logger and Exchange persistence not yet wired into routes (awaiting client to provide projectId/sessionId context).

---

## Day 3 — Client Foundation (Wednesday)

### Shipped
- [ ] Zustand store with full state management
- [ ] Three-panel layout
- [ ] PromptInput component
- [ ] OutlineView with expand/collapse
- [ ] Cross-outline node selection
- [ ] Connected to backend — real outlines rendering

### UX Checkpoint
- Does scanning outlines feel faster than reading full responses? YES / NO
- If NO, what needs fixing?

### Notes

---

## Day 4 — Clipping, Composites, Synthesis (Thursday)

### Shipped
- [ ] CompositeBuilder with drag-and-drop
- [ ] Per-node annotations
- [ ] Composite → model routing
- [ ] MasterContext panel with versioning
- [ ] Context injection into all prompts
- [ ] End-to-end cross-model workflow

### Value Checkpoint
- Time for a real task (Socratic Loom): ___ min
- Time for same task (manual browser tabs): ___ min
- Faster? YES / NO

### Notes

---

## Day 5 — Rewind, Streaming, Throttle (Friday)

### Shipped
- [ ] Conversation rewind with timeline
- [ ] SSE streaming responses
- [ ] Outline appears before prose finishes
- [ ] Stop button
- [ ] Outline throttle gate
- [ ] Selective node expansion
- [ ] Token cost visibility

### Notes

---

## Day 6 — Sidebar Queries + Advisors (Saturday)

### Shipped
- [ ] Sidebar queries anchored to nodes
- [ ] Isolated query context (no session bleed)
- [ ] Advisor sentinel framework
- [ ] Two example advisors working
- [ ] Alert indicators on outline nodes
- [ ] "Investigate" flow from alert to sidebar query

### Notes

---

## Day 7 — Polish + Integration (Sunday)

### Shipped
- [ ] All integration test scenarios passed
- [ ] Empty states
- [ ] Keyboard shortcuts
- [ ] Error handling with retry
- [ ] Responsive at 1024px+
- [ ] README.md

### Final Assessment
- Core loop (prompt → outline → clip → composite → route): WORKS / BROKEN
- Cross-model synthesis quality: HIGH / MEDIUM / LOW
- Outline UX: BETTER THAN FULL TEXT / SAME / WORSE
- Ready to demo? YES / NO

### Notes

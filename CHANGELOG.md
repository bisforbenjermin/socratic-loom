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

### Shipped (morning)
- [x] `client/src/store.ts` — Zustand store: projects, activeProjectId/SessionId, exchanges, selectedNodes, selectedModel, sendPrompt, rewindToExchange
- [x] `client/src/App.tsx` — three-panel layout (sidebar 250px, center flex, right placeholder); ExchangeCard with collapsible node tree + 90-char fullText preview; dark theme (#1a1a2e)
- [x] `client/src/components/PromptInput.tsx` — auto-resizing textarea, model dropdown from /api/models, ⌘↩ submit
- [x] `client/src/index.css` — dark theme reset replacing Vite scaffolding styles
- [x] `server/src/env.ts` — file-relative dotenv loader fixing cwd/.env lookup bug
- [x] Anthropic API connected and working end-to-end
- [x] Fixed: empty system string rejected by Anthropic API (now omitted when blank)

### Shipped (afternoon)
- [x] OutlineView component extracted to `client/src/components/OutlineView.tsx`
- [x] Hover checkboxes on nodes (appear on hover, persist when selected)
- [x] Model color pills per node (Claude = purple, GPT = green)
- [x] Hierarchical numbering (1, 1.1, 1.2, 2…) computed from node tree
- [x] Full prose expand/collapse with 150ms transition, gutter line for children
- [x] Cross-outline node selection wired to Zustand (selectNode / deselectNode)
- [x] Floating SelectionBar: "[X] nodes from [Y] models — Combine | Clear"
- [x] Scroll fix: center panel is single scroll container, bottom bar position:sticky

### UX Checkpoint
- Does scanning outlines feel faster than reading full responses? YES — hierarchical numbering + 90-char preview gives structure at a glance without opening nodes
- Scroll: unified single-container scroll confirmed working — expand all nodes and scroll through in one motion

### Notes
Outline rendering working. Two bugs caught and fixed during Day 3 morning: (1) dotenv path — `cd server` sets wrong cwd, fixed with import.meta.url in env.ts. (2) Anthropic rejects empty string system prompt — must omit field entirely. Complex multi-part questions produce richer hierarchical outlines than simple ones.

---

## Day 4 — Clipping, Composites, Synthesis (Thursday)

### Shipped (morning)
- [x] `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities` installed in client
- [x] `client/src/components/CompositeBuilder.tsx` — full right panel: sortable node list, drag handles, per-node annotation textarea, model selector, instructions textarea, Generate button
- [x] Composite store actions in `store.ts`:
  - `createComposite(selectedNodes)` — snapshots title/fullText/sourceModel at clip time, opens right panel
  - `reorderCompositeNode(id, from, to)` — dnd-kit drag-end handler, reindexes positions
  - `annotateCompositeNode(id, nodeId, text)` — live annotation updates
  - `removeCompositeNode(id, nodeId)` — removes and reindexes
  - `routeComposite(id, model, instructions)` — builds synthesis prompt, calls /api/prompt, result appears as new Exchange in feed
- [x] SelectionBar "Combine" wired to `createComposite` → snapshots nodes, opens CompositeBuilder
- [x] `App.tsx` right panel renders `<CompositeBuilder />` when `rightPanelOpen`
- [x] Both client + server TypeScript compile clean (`npx tsc --noEmit`)

### Shipped (afternoon)
- [x] `client/src/utils/hash.ts` — SHA-256 via Web Crypto API (`crypto.subtle.digest`)
- [x] `client/src/components/MasterContext.tsx` — editable textarea, 2s debounce auto-save, content-hash versioning (v1, v2…), pending merge section with AI synthesis via Haiku
- [x] `store.ts`: masterContext state, saveMasterContext (hashes + increments displayVersion), stageMergeContent, mergeIntoContext (Haiku synthesis → rawResponse as merged content), openContextPanel, clearPendingMerge; persist version bumped to 2
- [x] `sendPrompt` now injects masterContext.content as system prompt prefix when set; Exchange.masterContextHash populated
- [x] Right panel tabbed: Composite | Context tabs with shared close button
- [x] "Merge →" button on every ExchangeCard → stages rawResponse for merge into context
- [x] Context indicator in PromptInput: "Context v{n} attached" badge / "+ Add context" link
- [x] "Set context" / "Context v{n}" button in sidebar bottom

### Value Checkpoint
- Time for a real task (Socratic Loom): ___ min
- Time for same task (manual browser tabs): ___ min
- Faster? YES / NO

### Notes
Core loop working end-to-end: prompt Claude → prompt GPT (switch model) → select nodes from both → Combine → reorder/annotate → Generate → synthesis appears as new outline card in feed. Synthesis prompt wraps nodes with source model attribution and user annotations. Nodes are true snapshots — survive any future rewind. Master context is injected as system prompt prefix on every subsequent prompt — model always has project background without the user needing to repeat it.

---

## Day 5 — Rewind, Streaming, Throttle (Friday)

### Shipped
- [x] SSE streaming: fetch + ReadableStream (POST-compatible); chunks rendered in real time via streamingExchange state
- [x] StreamingCard component: CSS progress bar, live text preview (last 400 chars), blinking cursor
- [x] Stop button: AbortController aborts SSE; accumulated text posted to /api/extract; outline rendered as status 'partial'
- [x] /api/extract endpoint for partial text → OutlineResponse
- [x] Conversation rewind: "↩ Rewind" on ExchangeCard hover; confirmation banner; rewindToExchange clears subsequent exchanges
- [x] SessionTimeline: 20px vertical strip, one dot per exchange, click scrolls to card
- [x] Outline throttle toggle (⚡ badge in PromptInput, default ON): passes throttle: true to backend
- [x] PHASE1_THROTTLE_PREFIX: model returns headings + one-sentence summaries only
- [x] Per-node Expand button (on hover for throttled nodes — fullText < 200 chars, no children)
- [x] Expand All button on ExchangeCard header
- [x] /api/expand endpoint: nodeTitle + nodeSummary + originalPrompt → full prose
- [x] expandNode / expandAllNodes store actions; nodeExpansions map (nodeId → text) persisted in Zustand
- [x] Token cost footer: "Outline: X tokens · N sections expanded" when throttle ON

### Notes

---

## Day 6 — Sidebar Queries + Advisors (Saturday)

### Shipped
- [x] `/api/query` backend endpoint: node-anchored query, system prompt scoped to node title + full text, isolated per call (no session history bleed)
- [x] `/api/advise` backend endpoint: runs advisor constraints against outline text, returns JSON alert array with severity levels
- [x] `SidebarQuery.tsx` component: chat UI in right panel anchored to specific node, user/assistant bubble layout, Copy and "→ Context" action on every assistant reply
- [x] `AdvisorPanel.tsx` component: list view with toggle (active/inactive), remove, expand constraints; create form for custom advisors
- [x] Two default advisors pre-loaded: "Strategic Alignment" (drift/scope creep detection) + "Assumption Detector" (unvalidated premises)
- [x] `?` query button on every NodeRow (appears on hover) → opens SidebarQuery in right panel
- [x] `⚑ Advise` button on ExchangeCard header (appears on hover, only when active advisors exist) → evaluates outline with all active advisors in parallel (Promise.all)
- [x] Alert banner on ExchangeCard: severity dots (info=blue, warning=amber, critical=red), advisor attribution, "Dismiss all" action
- [x] Right panel extended to 4 tabs: Composite | Context | Query | Advisors
- [x] Advisor state persisted in Zustand; alerts are session-only (cleared on rewind/dismiss)

### Notes
Advisor evaluation fires all active advisors in parallel. Alert parsing uses regex to extract JSON array from model response — gracefully returns empty alerts on parse failure. SidebarQuery uses selected model from store (user can switch models before querying). "→ Context" on a query reply stages it for AI merge, consistent with the Merge → flow on ExchangeCards.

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

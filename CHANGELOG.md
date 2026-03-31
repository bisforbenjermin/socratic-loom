# CHANGELOG.md — Daily Ship Log
**Project:** Socratic Loom
**Sprint:** March 24–30, 2026

---

## Day 0 — Pre-sprint Setup (Sunday)

### Shipped
- [ ] Node 20+ installed and configured
- [ ] Rust/Tauri prerequisites installed
- [ ] API keys obtained (Anthropic, OpenAI)
- [ ] Project scaffolded (Vite React-TS client + Hono server)
- [ ] Dependencies installed (zustand, uuid, ai sdk)
- [ ] Sprint operations docs created (SPRINT-OPS.md, HANDOFF.md, DECISIONS.md, CHANGELOG.md)
- [ ] Git repo initialized, .gitignore configured
- [ ] TypeScript path aliases configured for shared types

### Notes
(fill in after completing setup)

---

## Day 1 — The Data Foundation (Monday)

### Shipped
- [ ] shared/types.ts — all core schemas
- [ ] server/src/storage.ts — StorageService interface + FileStorageService
- [ ] server/src/eventLogger.ts — typed event logging singleton
- [ ] Zero `any` types, clean compilation

### Notes

---

## Day 2 — Model Proxy + Outline Generation (Tuesday)

### Shipped
- [ ] Model adapters (Anthropic, OpenAI)
- [ ] ModelRegistry
- [ ] Hono server with /api/prompt and /api/models
- [ ] Outline system prompt (model-specific variants)
- [ ] Outline parser with graceful degradation
- [ ] CLI test harness
- [ ] Parse rate: ___% on diverse prompts

### Notes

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

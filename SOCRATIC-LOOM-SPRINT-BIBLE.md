# THE SOCRATIC LOOM — Complete Sprint Context Document
**Version:** 1.1
**Sprint:** March 24–30, 2026
**Builder:** Benjermin (solo founder, semi-technical)

Paste this document at the start of any Claude session to get full project context. This is the single source of truth for the 7-day prototype sprint.

> **Strategic addendum (260428):** The product positioning has shifted since this document was written. The technical architecture and sprint roadmap below remain valid and unchanged. However, the strategic framing — what we are, who we sell to, and why — has been updated. **STRATEGY.md supersedes Section 1 (What Is The Socratic Loom) for all positioning decisions.** The Loom is now framed as an auditable multi-model inquiry substrate and verification infrastructure, not a prosumer reading interface. See STRATEGY.md for full context and DECISIONS.md (DECISION-014) for the reasoning.

---

## TABLE OF CONTENTS

1. [What Is The Socratic Loom](#1-what-is-the-socratic-loom)
2. [Tech Stack & Architecture](#2-tech-stack--architecture)
3. [Core Data Flow (Revised)](#3-core-data-flow-revised)
4. [TypeScript Schemas (Day 1 Spec)](#4-typescript-schemas-day-1-spec)
5. [Architectural Decisions & Best Practices](#5-architectural-decisions--best-practices)
6. [Repository Structure](#6-repository-structure)
7. [Sprint Roadmap — Day by Day](#7-sprint-roadmap--day-by-day)
8. [Agent Session Prompts](#8-agent-session-prompts)
9. [Chat & Session Management](#9-chat--session-management)
10. [Risk Register](#10-risk-register)

---

## 1. WHAT IS THE SOCRATIC LOOM

A cross-model AI working session manager. The core workflow:

1. User sends a prompt to an LLM via our backend proxy
2. The response is returned as a **structured outline** (not full prose)
3. The user can **select/clip** outline nodes from the response
4. Nodes from **multiple model responses** can be combined into a composite
5. The composite is **routed to another model** for final synthesis/execution

The outline is the primary interaction surface — not the full text. Users scan structure first, drill into prose on demand. This inverts the default LLM interaction pattern where you're forced to read everything linearly.

**Adjacent features that amplify the core loop:**
- **Master context**: a versioned working document injected into every prompt, so models always have project background
- **Conversation rewind**: roll back to any previous exchange and branch from there
- **Outline throttle**: generate only the outline first (cheap), then selectively expand nodes (pay for what you read)
- **Sidebar queries**: ask questions about specific outline nodes without disrupting the main thread
- **Advisor sentinels**: passive AI monitors that evaluate outlines against user-defined constraints and flag concerns

---

## 2. TECH STACK & ARCHITECTURE

### Stack
| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | React + TypeScript (Vite) | Fast HMR, clean TS support |
| State | Zustand | Simple global store, no boilerplate |
| Backend | Hono + TypeScript | Lightweight, fast, close to raw HTTP |
| Model integration | Vercel AI SDK (@ai-sdk/anthropic, @ai-sdk/openai) | Handles streaming, provider differences |
| Storage | JSON files (interface-abstracted for SQLite migration) | Fastest to implement, swappable later |
| Desktop (post-sprint) | Tauri | Lightweight native wrapper |

### Key Architectural Rules
1. **All model API calls go through the backend proxy**, never directly from the client
2. **Every user action writes to the structured event log** (append-only JSONL)
3. **The outline is the primary display format** — full text is a drill-down
4. **No `any` types.** No shortcuts on core data structures.
5. Shared types live in `shared/types.ts` — both client and server import from there
6. **Version your storage format** — every JSON file includes `schemaVersion: 1`

---

## 3. CORE DATA FLOW (REVISED)

This is the recommended architecture, incorporating all best-practice revisions from pre-sprint review.

```
User prompt + master context (v hash)
        │
        ▼
┌─────────────────────────────┐
│   Backend Proxy (Hono)      │ ← traceId generated here
│   Injects context, routes   │ ← logs prompt_sent event
└──────────┬──────────────────┘
           │
     ┌─────┴─────┐
     ▼           ▼
┌─────────┐ ┌─────────┐
│ Claude  │ │ GPT-4o  │   ← Models respond naturally
│(natural)│ │(natural)│     (no rigid format injection)
└────┬────┘ └────┬────┘
     │           │
     └─────┬─────┘
           ▼
┌─────────────────────────────┐
│  Outline Extractor          │ ← CHEAP model (Haiku/4o-mini)
│  JSON mode → OutlineNode[]  │ ← ~50ms, ~$0.001 per call
└──────────┬──────────────────┘
           ▼
┌─────────────────────────────┐
│  Outline View (React)       │ ← User scans, expands, selects
│  Expand · Select · Query    │
└──┬───────┬───────┬──────────┘
   │       │       │
   ▼       ▼       ▼
Sidebar  Clip →   Advisor
Query   Composite  Sentinels
         Builder
           │
           ▼  (route to model)
┌─────────────────────────────┐
│  Synthesis Model            │
│  Composite + context →      │
│  final output               │
└──────────┬──────────────────┘
           ▼
     New outline (loop)

[EVENT LOG runs alongside everything — append-only, traceId-correlated]
```

### Critical design choice: Two-Phase Outline Extraction

The original approach was to inject a system prompt forcing models to output in a custom delimited format, then parse with regex. This is fragile — models comply inconsistently, and parse rate tops out around 85%.

**The revised approach:**
- **Phase 1:** Send the user's prompt to the target model with a light instruction: "respond with clear structure using headers and numbered sections." The model gives its best thinking in its natural format.
- **Phase 2:** Send the raw response to a cheap, fast model (Claude Haiku or GPT-4o-mini) using **JSON mode / structured output** to extract `OutlineNode[]` from the response.

**Why this is better:**
- Primary model's thinking quality isn't degraded by format constraints
- Extraction model is purpose-built for structured output (~99% reliability)
- Decouples "quality of thought" from "format compliance"
- The extraction step costs ~$0.001 and adds ~50-100ms

**Fallback:** If the extraction model fails, the entire response becomes a single root outline node. Graceful degradation, never a crash.

---

## 4. TYPESCRIPT SCHEMAS (DAY 1 SPEC)

These incorporate all five architectural corrections from pre-sprint review. Every field is intentional.

```typescript
// shared/types.ts — Core schemas for The Socratic Loom
// Both client and server import from this file.
// All IDs are UUIDs (strings). All timestamps are ISO 8601 strings.

/** Schema version for storage format migration */
export const SCHEMA_VERSION = 1;

// ─── OUTLINE ────────────────────────────────────────────

/** A single node in a structured outline extracted from an LLM response */
export interface OutlineNode {
  id: string;
  parentId: string | null; // null for root nodes
  title: string; // short summary / section heading
  fullText: string; // the complete prose this node represents
  sourceModel: string; // which LLM generated the original response
  sourcePromptId: string; // which prompt produced the response
  position: number; // order among siblings (0-indexed)
  depth: number; // nesting level (0 = root)
  metadata: Record<string, unknown>; // extensible (confidence scores, token count, etc.)
}

/** A complete outline extracted from a single LLM response */
export interface OutlineResponse {
  id: string;
  promptId: string;
  model: string; // the model that generated the original response
  extractionModel: string; // the model that performed outline extraction
  nodes: OutlineNode[];
  rawResponse: string; // the original unstructured response text
  timestamp: string;
  status: 'complete' | 'partial' | 'error';
  tokenUsage: TokenUsage | null;
  extractionTokenUsage: TokenUsage | null;
}

// ─── TOKEN TRACKING ─────────────────────────────────────

/** Token usage and cost for a single API call */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  model: string;
  estimatedCost: number; // USD, based on published pricing
  timestamp: string;
}

// ─── MASTER CONTEXT ─────────────────────────────────────

/** The user's curated working document for a project.
 *  Uses content-addressable versioning — contentHash is the real version ID.
 *  displayVersion is a human-friendly incrementing counter. */
export interface MasterContext {
  id: string;
  projectId: string;
  title: string;
  content: string;
  contentHash: string; // SHA-256 of content — the real version identifier
  displayVersion: number; // incrementing integer for UI display
  parentHash: string | null; // hash of the version this was derived from (null for initial)
  lastUpdated: string;
}

// ─── PROJECT & SESSION ──────────────────────────────────

/** A container for all work on a specific task or topic */
export interface Project {
  id: string;
  name: string;
  description: string;
  masterContextHash: string | null; // current context version (by content hash)
  sessionIds: string[];
  createdAt: string;
  updatedAt: string;
  schemaVersion: number; // always SCHEMA_VERSION at time of creation
}

/** A single working session within a project */
export interface Session {
  id: string;
  projectId: string;
  startedAt: string;
  endedAt: string | null; // null if active
  exchangeIds: string[];
}

/** A single prompt-response cycle */
export interface Exchange {
  id: string;
  sessionId: string;
  traceId: string; // correlates all events in this prompt→response→action chain
  prompt: string;
  model: string;
  masterContextHash: string | null; // which version of context was injected
  outlineResponse: OutlineResponse;
  tokenUsage: TokenUsage;
  timestamp: string;
}

// ─── COMPOSITE ──────────────────────────────────────────

/** A user-curated combination of nodes from multiple outline responses.
 *  Nodes are SNAPSHOTS — they survive rewinds and source deletion. */
export interface CompositeOutline {
  id: string;
  projectId: string;
  nodes: CompositeNode[];
  createdAt: string;
  updatedAt: string;
}

/** A single node in a composite — stores a snapshot, not just a reference */
export interface CompositeNode {
  sourceOutlineId: string; // provenance — where this came from
  sourceNodeId: string; // provenance — which node
  // Snapshot at time of clipping:
  snapshotTitle: string;
  snapshotFullText: string;
  sourceModel: string;
  // User additions:
  userAnnotation: string;
  position: number;
}

// ─── ADVISORS ───────────────────────────────────────────

/** A passive monitor that evaluates outlines against constraints */
export interface Advisor {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  constraints: string[];
  sensitivity: 'low' | 'medium' | 'high';
  model: string; // default to cheapest available
  isActive: boolean;
}

/** A single alert from an advisor evaluation */
export interface AdvisorAlert {
  nodeId: string;
  advisorId: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
}

// ─── EVENT LOG ──────────────────────────────────────────

/** Event type definitions — payload is typed per event */
export type EventType =
  | 'prompt_sent'
  | 'response_received'
  | 'node_selected'
  | 'node_discarded'
  | 'node_annotated'
  | 'composite_created'
  | 'composite_routed'
  | 'context_updated'
  | 'session_rewound'
  | 'model_switched'
  | 'sidebar_query'
  | 'advisor_evaluation'
  | 'advisor_alert_dismissed';

/** Typed payloads per event type */
export interface EventPayloads {
  prompt_sent: { model: string; promptText: string; masterContextHash: string | null };
  response_received: { model: string; outlineResponseId: string; tokenCount: number };
  node_selected: { outlineResponseId: string; nodeId: string };
  node_discarded: { outlineResponseId: string; nodeId: string };
  node_annotated: { nodeId: string; annotation: string };
  composite_created: { compositeOutlineId: string; sourceNodes: { outlineId: string; nodeId: string }[] };
  composite_routed: { compositeOutlineId: string; targetModel: string };
  context_updated: { previousHash: string | null; newHash: string; changeDescription: string };
  session_rewound: { rewoundToExchangeId: string; discardedExchangeIds: string[] };
  model_switched: { fromModel: string; toModel: string };
  sidebar_query: { anchoredNodeId: string; model: string; queryText: string; responseText: string };
  advisor_evaluation: { advisorId: string; outlineResponseId: string; alerts: AdvisorAlert[] };
  advisor_alert_dismissed: { advisorId: string; nodeId: string; alertMessage: string };
}

/** A single entry in the append-only event log */
export interface EventLogEntry<T extends EventType = EventType> {
  id: string;
  timestamp: string;
  traceId: string | null; // correlates events in the same prompt→action chain
  projectId: string;
  sessionId: string | null;
  eventType: T;
  payload: EventPayloads[T];
}
```

---

## 5. ARCHITECTURAL DECISIONS & BEST PRACTICES

### DECISION-001: Monorepo with shared types
**Context:** Client and server both need the same TypeScript types.
**Decision:** Single repo with `shared/` directory imported by both via path aliases.
**Reason:** Simplest for solo sprint. One edit, not two.

### DECISION-002: JSON file storage with interface abstraction
**Context:** Need persistent local storage.
**Decision:** JSON files on disk behind a `StorageService` interface, SQLite migration post-sprint.
**Reason:** Fastest to implement. Interface abstraction contains migration cost to one file.

### DECISION-003: Vercel AI SDK over raw API calls
**Context:** Need multi-provider integration with streaming.
**Decision:** Use `@ai-sdk/anthropic` and `@ai-sdk/openai`.
**Reason:** Handles streaming, token counting, provider differences. Saves 1-2 days of boilerplate.

### DECISION-004: Two-phase outline extraction (not format injection)
**Context:** Original plan injected a rigid format into every model's system prompt and parsed with regex. This caps at ~85% reliability.
**Decision:** Let models respond naturally, then use a cheap model (Haiku/4o-mini) with JSON mode to extract `OutlineNode[]`.
**Reason:** Decouples thinking quality from format compliance. Extraction reliability ~99%. Costs ~$0.001 extra per call.

### DECISION-005: Content-addressable context versioning
**Context:** Simple incrementing version numbers collide when rewind + edit creates forks.
**Decision:** SHA-256 hash of content is the real version ID. `displayVersion` is a UI counter only.
**Reason:** Fork-safe, deduplicating, diff-detectable. Hash changed = content changed.

### DECISION-006: Snapshot composite nodes (not references)
**Context:** If composites store only references to source outline nodes, rewind or deletion breaks them.
**Decision:** Copy `snapshotTitle` and `snapshotFullText` at clip time. Keep source IDs for provenance only.
**Reason:** Composites become self-contained and survive rewinds.

### DECISION-007: traceId on all events
**Context:** Need to trace a full prompt→response→selection→composite chain for debugging.
**Decision:** Generate one UUID when user hits send, propagate through every event in that chain.
**Reason:** 5 minutes on Day 1, saves hours on Day 7 integration debugging.

### DECISION-008: TokenUsage on every Exchange
**Context:** Need cost visibility during development and for the throttle demo.
**Decision:** `TokenUsage` interface attached to every Exchange and sidebar query.
**Reason:** Tells you what things cost. Makes throttle savings visible and compelling.

---

## 6. REPOSITORY STRUCTURE

```
socratic-loom/
├── .env                    # API keys — NEVER commit
├── .env.example            # Template with placeholder keys
├── .gitignore
├── tsconfig.base.json      # Shared TS config with path aliases
├── README.md               # Created Day 7
├── HANDOFF.md              # Living handoff doc — updated every session
├── DECISIONS.md            # Architectural decision log
├── CHANGELOG.md            # What shipped each day
├── SPRINT-OPS.md           # Chat management + daily rituals
│
├── shared/                 # Code shared between client and server
│   └── types.ts            # Core schemas (Day 1)
│
├── server/
│   ├── package.json
│   ├── tsconfig.json        # extends ../tsconfig.base.json
│   └── src/
│       ├── index.ts         # Hono server entry + routes
│       ├── storage.ts       # StorageService interface + FileStorageService
│       ├── eventLogger.ts   # Typed event logging singleton
│       ├── adapters/
│       │   ├── types.ts     # ModelAdapter interface
│       │   ├── anthropic.ts
│       │   ├── openai.ts
│       │   └── registry.ts  # ModelRegistry
│       ├── outline/
│       │   ├── extractor.ts # Two-phase outline extraction
│       │   └── prompts.ts   # Extraction prompts for cheap models
│       └── routes/
│           ├── prompt.ts
│           └── models.ts
│
├── client/
│   ├── package.json
│   ├── tsconfig.json        # extends ../tsconfig.base.json
│   ├── vite.config.ts       # aliases + proxy to backend
│   └── src/
│       ├── App.tsx
│       ├── store.ts         # Zustand store
│       ├── components/
│       │   ├── Sidebar.tsx
│       │   ├── PromptInput.tsx
│       │   ├── OutlineView.tsx
│       │   ├── CompositeBuilder.tsx
│       │   ├── MasterContext.tsx
│       │   ├── SidebarQuery.tsx
│       │   ├── AdvisorPanel.tsx
│       │   └── SessionTimeline.tsx
│       └── styles/
│           └── global.css
│
└── scripts/
    └── test-outline.ts     # CLI test harness
```

---

## 7. SPRINT ROADMAP — DAY BY DAY

### Day 0 (Sunday evening) — Environment Setup (~2h)
- Install Node 20+, Rust/Tauri prereqs, Claude Code or Cursor
- Gather API keys: Anthropic + OpenAI minimum
- Scaffold monorepo: Vite React-TS client + Hono server
- Configure TypeScript path aliases for `@shared/*` (see Setup Notes below)
- Configure Vite proxy: `/api/*` → `http://localhost:3001`
- Install dependencies: zustand, uuid, @ai-sdk/anthropic, @ai-sdk/openai
- Git init, commit scaffold + ops docs
- **Gate check:** Both `npx tsc --noEmit` pass, both dev servers start

### Day 1 (Monday) — The Data Foundation (6-8h)
**Morning (2-3h):** Define all core TypeScript schemas in `shared/types.ts` (use Section 4 above as the spec). Review every field — these are irreversible.
**Afternoon (2-3h):** Implement `StorageService` interface + `FileStorageService` using JSON files in `~/.socratic-loom/`. Event log uses append-only JSONL (`fs.appendFile`).
**Late afternoon (1-2h):** Implement `EventLogger` singleton with typed methods per event type. Auto-generates id, timestamp, infers projectId/sessionId.
**Deliverables:** types.ts (zero `any`), storage.ts, eventLogger.ts — all compiling clean.

### Day 2 (Tuesday) — Model Proxy + Outline Extraction (6-8h)
**Morning (3-4h):** Build model adapter layer: `ModelAdapter` interface, Anthropic + OpenAI adapters via Vercel AI SDK, `ModelRegistry`, Hono routes (POST `/api/prompt`, GET `/api/models`). Support both streaming (SSE) and non-streaming.
**Afternoon (2-3h):** Build the **two-phase outline extraction system**:
- Phase 1: Send prompt to target model with light structuring instruction
- Phase 2: Send raw response to cheap model (Haiku/4o-mini) with JSON mode to extract `OutlineNode[]`
- Build extraction prompt that reliably produces the schema
- Handle graceful degradation (entire response → single root node if extraction fails)
- Build CLI test harness: sends prompt to both models, prints parsed trees, reports errors
- **Test 5-10 diverse prompts.** Extraction rate must be >95% before moving on.
**Deliverables:** Working Hono server, reliable outline extraction, CLI test script.
**⚠️ HIGHEST RISK DAY** — don't move to Day 3 until extraction works reliably.

### Day 3 (Wednesday) — Client Foundation (6-8h)
**Morning (3h):** Zustand store (`useAppStore`) with projects, model selection, exchanges, loading/error. Three-panel CSS grid layout (sidebar 250px, center flex, right 300px hidden). `PromptInput` component with expandable textarea, model dropdown, Cmd+Enter.
**Afternoon (3-4h):** `OutlineView` component — interactive tree with expand/collapse, hover checkboxes, model color pills. Cross-outline selection state in Zustand. Floating selection bar: "[X] nodes from [Y] models — Combine | Clear".
**🔍 UX Checkpoint:** Use the tool for 30 min on a real task. Does scanning outlines beat reading full responses? If not, fix before Day 4.
**Deliverables:** Working React app connected to backend, real outlines rendering, cross-outline selection.

### Day 4 (Thursday) — Clipping, Composites, Synthesis (6-8h)
**Morning (3-4h):** `CompositeBuilder` component in right panel. Drag-and-drop reorder (@dnd-kit). Per-node annotations. Model selector + "Generate" → synthesis prompt → new OutlineResponse. **Remember: nodes are snapshots, not references.**
**Afternoon (2-3h):** `MasterContext` panel — editable textarea, auto-save with content-hash versioning, "Merge into context" from responses, context injection indicator on prompt input.
**✅ Value Checkpoint:** Complete core loop works end-to-end. Time a real task vs manual workflow. Faster = PMF signal.
**Deliverables:** End-to-end cross-model synthesis, versioned master context, full event trail.

### Day 5 (Friday) — Rewind, Streaming, Throttle (6-8h)
**Morning (2h):** Conversation rewind — "Rewind to here" button on each exchange, confirmation, fade animation, session timeline dots.
**Midday (2-3h):** Streaming responses — SSE from backend, incremental rendering. **Critical: outline must appear the instant extraction completes, not after full prose streams.** Stop button that keeps parsed nodes, marks status as 'partial'.
**Afternoon (2-3h):** Outline throttle — toggle near prompt input. ON = outline-only first call, then selective per-node "Expand" fetches. Token cost counter shows savings.
**Deliverables:** Rewind with timeline, streaming outlines, throttle gate with cost visibility.

### Day 6 (Saturday) — Sidebar Queries + Advisors (6-8h)
**Morning (3-4h):** Sidebar query system — "Query" icon on each node → right panel chat anchored to that node's content. Isolated context (no session history). Cheap model default. "Copy to clipboard" and "Add to master context" on responses.
**Afternoon (3-4h):** Advisor sentinel framework — `Advisor` type, management UI, parallel evaluation pipeline (Promise.all) after each outline. Alert dots on nodes (blue/amber/red). "Investigate" opens pre-populated sidebar query. Pre-built advisors: "Strategic Alignment" + "Assumption Detector".
**Deliverables:** Node-anchored sidebar queries, advisor sentinels with visual alerts, two working advisors.

### Day 7 (Sunday) — Polish, Integration, Packaging (6-8h)
**Morning (3-4h):** No new features. Run full test matrix:
- Core loop: create project → set context → prompt both models → clip → combine → route → synthesize
- Rewind: send 5 prompts, rewind to #3, verify #4 and #5 removed
- Throttle: outline-only → selective expand → token savings visible
- Sidebar: query a node, follow up, copy, merge to context
- Advisors: activate both, trigger alerts, investigate, dismiss
- Event log: verify all event types logged with correct traceIds
**Afternoon (3-4h):** Polish — empty states, keyboard shortcuts (⌘Enter, ⌘K, ⌘/, Esc), loading indicators, inline error handling with retry, responsive at 1024px+. Write README.md.
**Deliverables:** Complete tested prototype, demo-ready.

---

## 8. AGENT SESSION PROMPTS

### Standard build session prompt
Paste this at the top of every coding chat, after the HANDOFF.md:

```
You are helping me build "The Socratic Loom" — a cross-model AI working session manager. The core workflow: user sends a prompt to an LLM via our proxy, the response is extracted into a structured outline by a cheap model, the user can select/clip outline nodes, combine nodes from multiple model responses, and route the composite to another model for final execution.

Tech stack: React + TypeScript frontend (Vite), Hono + TypeScript backend, Zustand for state, Vercel AI SDK for model integration. Local-first JSON storage with interface abstraction.

Key architectural rules:
- All model API calls go through our backend proxy, never directly from the client
- Every user action must write to a structured event log with traceId correlation
- Outline extraction uses a two-phase approach: target model responds naturally, then a cheap model extracts OutlineNode[] via JSON mode
- Composite nodes store snapshots at clip time, not references
- Master context uses content-addressable versioning (SHA-256 hash)
- Code should be clean, typed, and modular. No `any` types. No shortcuts on core data structures.

Current task: [DESCRIBE WHAT YOU'RE BUILDING TODAY]
```

### Day 2 specific: outline extraction session prompt
```
I'm building the two-phase outline extraction system for The Socratic Loom.

Phase 1: The target model (Claude or GPT) receives the user's prompt with a light instruction to use clear structure (headers, numbered sections). It responds naturally — no rigid format enforcement.

Phase 2: The raw response is sent to a cheap model (Claude Haiku or GPT-4o-mini) using JSON mode. The extraction prompt instructs it to analyze the response and output an array of OutlineNode objects matching this schema:

{ id, parentId, title, fullText, position, depth }

The extraction model must:
- Identify hierarchical structure (sections, subsections)
- Extract both a short title and the full prose for each node
- Assign correct parent-child relationships and ordering
- Handle edge cases: flat responses (no structure), very short responses, code-heavy responses

If extraction fails entirely, graceful fallback: the whole response becomes a single root node.

Build the extraction prompt, the extraction pipeline, and the test harness.
```

---

## 9. CHAT & SESSION MANAGEMENT

### Three tiers of Claude interaction

**Command Center (persistent claude.ai chat)**
- Lives for the entire sprint
- Use for: roadmap checks, architectural decisions, cross-day coordination
- Do NOT do heavy coding here

**Build Chats (Claude Code / Cursor / new claude.ai chats)**
- One primary chat per day, overflow as needed (expect 1-3 per day)
- Always paste HANDOFF.md at session start
- Always paste the day's agent prompt
- Name them: `Day{N}-{focus}-{seq}` (e.g., `Day2-extractor-1`)
- Start a new chat when: 15+ exchanges deep, context feels sluggish, switching subsystems

**Quick Chats (throwaway)**
- Isolated questions, no handoff needed

### The Handoff System

**HANDOFF.md is the glue between chats.** It lives in the repo root and gets updated at every session close. Contains:
1. Current state of the codebase (what exists, what works — checkboxes)
2. Active file manifest (one line per file)
3. Architectural decisions made and WHY
4. Known issues and unfinished work
5. What to build next

**Update cadence:** End of every coding session + end of every day.

### Daily rituals

**Morning (15 min):** Review HANDOFF.md → review today's sprint section → open build chat → paste HANDOFF.md + agent prompt → state first task.

**Every 2 hours:** Check context freshness. Quick `git commit -m "WIP: [what]"`.

**End of day (30 min):** Update HANDOFF.md → update CHANGELOG.md → commit → merge dev→main → return to Command Center for status report.

### Session cheat sheet

**Opening:** `git pull` → read HANDOFF.md → new chat → paste HANDOFF.md → paste agent prompt → "Current task: [X]"

**Closing:** `git commit` → update HANDOFF.md (check off done, add files, note issues, set next task) → `git commit` handoff

**When to start new chat:** 15+ exchanges, context sluggish, switching subsystems, parser iteration

---

## 10. RISK REGISTER

| Risk | Severity | Mitigation |
|------|----------|------------|
| Outline extraction unreliable | **Critical** | Two-phase approach with cheap model JSON mode. Test 5-10 diverse prompts on Day 2. Do not proceed until >95% extraction rate. |
| Context gets stale across chat sessions | High | HANDOFF.md ritual — update at every session close, paste at every session open. |
| Core types need to change after Day 1 | High | Do it immediately. Log in DECISIONS.md. TypeScript shows every callsite needing update. |
| Falling behind schedule | Medium | Cut from bottom of each day. Priority order: core loop > streaming > rewind > throttle > sidebar > advisors. |
| Composite synthesis produces mediocre results | Medium | This is prompt engineering, not code. Refine the synthesis instructions iteratively. Budget time on Day 4 afternoon. |
| Model API rate limits during testing | Medium | Use Groq for cheap/fast testing. Cache responses during parser development. |
| Vite/TypeScript path alias config issues | Low | Solved in setup notes. Vite needs its own alias config separate from tsconfig paths. |

---

## SETUP NOTES — Path Alias Configuration

### tsconfig.base.json (repo root)
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "paths": {
      "@shared/*": ["./shared/*"]
    }
  }
}
```

### server/tsconfig.json
```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "..",
    "baseUrl": "..",
    "paths": { "@shared/*": ["./shared/*"] }
  },
  "include": ["src/**/*", "../shared/**/*"]
}
```

Server uses `tsx` for dev: `npm install -D tsx`
Scripts: `"dev": "tsx watch src/index.ts"`

### client/vite.config.ts
```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})
```

### Dev layout
- Terminal 1: `cd server && npm run dev` (auto-restarts)
- Terminal 2: `cd client && npm run dev` (HMR)
- Terminal 3: git, tests, file editing
- Browser: http://localhost:5173 (proxies /api to :3001)

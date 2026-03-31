# HANDOFF.md — Socratic Loom Sprint Context
**Last updated:** Day 0 — Pre-sprint setup
**Updated by:** Benjermin
**Sprint day:** 0 of 7

---

## What is this project?

The Socratic Loom is a cross-model AI working session manager. Core workflow: user sends a prompt to an LLM via our proxy → response returns as a structured outline → user clips outline nodes → combines nodes from multiple models → routes the composite to another model for final execution.

**Tech stack:** React + TypeScript (Vite), Hono + TypeScript backend, Zustand state, Vercel AI SDK for model integration. Local-first JSON storage.

---

## Current codebase state

### What exists and works
- [ ] Project scaffolded (client + server)
- [ ] Shared types defined
- [ ] Storage layer implemented
- [ ] Event logger implemented
- [ ] Model adapters (Anthropic, OpenAI)
- [ ] Outline system prompt + parser
- [ ] Backend routes (/api/prompt, /api/models)
- [ ] React app with layout
- [ ] Outline renderer
- [ ] Cross-outline selection
- [ ] Composite builder
- [ ] Master context panel
- [ ] Streaming responses
- [ ] Conversation rewind
- [ ] Outline throttle
- [ ] Sidebar queries
- [ ] Advisor sentinels
- [ ] Integration tested

### Active file manifest
<!-- Update this as files are created. One line per file. -->
```
(no files yet — Day 0)
```

---

## Architectural decisions made

<!-- Log every non-obvious choice here with reasoning. Format: -->
<!-- DECISION: [what] — REASON: [why] — DAY: [when] -->

(none yet)

---

## Known issues & unfinished work

<!-- Anything broken, incomplete, or hacky that the next session needs to know about -->

(none yet)

---

## What to build next

**Immediate next task:** Day 1 morning — Define core TypeScript schemas in shared/types.ts

**Today's goal:** [paste from sprint doc]

---

## Key architectural rules (paste into every agent session)

1. All model API calls go through the backend proxy, never from the client
2. Every user action writes to the structured event log
3. Outline is the primary display format — full text is a drill-down
4. No `any` types. No shortcuts on core data structures.
5. Shared types live in `shared/types.ts` — both client and server import from there

---

## Agent session prompt

Paste this at the top of every coding chat:

```
You are helping me build "The Socratic Loom" — a cross-model AI working session manager. The core workflow: user sends a prompt to an LLM via our proxy, the response is returned as a structured outline (not full prose), the user can select/clip outline nodes, combine nodes from multiple model responses, and route the composite to another model for final execution.

Tech stack: React + TypeScript frontend (Vite), Hono + TypeScript backend, Zustand for state, Vercel AI SDK for model integration. Local-first data storage.

Key architectural rules:
- All model API calls go through our backend proxy, never directly from the client
- Every user action must write to a structured event log (even if we don't surface it yet)
- The outline is the primary display format for model responses — full text is a drill-down
- Code should be clean, typed, and modular. No shortcuts that create refactor debt on core data structures.

Current task: [DESCRIBE WHAT YOU'RE BUILDING TODAY]
```

# DECISIONS.md — Architectural Decision Log
**Project:** Socratic Loom
**Sprint:** March 24–30, 2026

Record every non-obvious technical or design choice here. Future-you and future-Claude sessions need to know not just WHAT you chose but WHY.

---

## Format

### DECISION-{NNN}: {Short title}
**Day:** {N}
**Context:** What problem or fork in the road prompted this decision?
**Decision:** What did you choose?
**Reasoning:** Why this option over the alternatives?
**Alternatives considered:** What else was on the table?
**Consequences:** What does this commit you to? What does it rule out?

---

## Decisions

### DECISION-001: Monorepo with shared types
**Day:** 0
**Context:** Client and server both need the same TypeScript types (OutlineNode, Exchange, etc.)
**Decision:** Single repo with `shared/` directory imported by both client and server
**Reasoning:** Simplest approach for a solo sprint. Types change frequently in week 1 — having them in one place means one edit, not two.
**Alternatives considered:** (a) npm package for shared types (overkill for a sprint), (b) duplicate types (guaranteed drift)
**Consequences:** Need to configure TypeScript path aliases in both client and server tsconfig. Vite needs alias config too.

### DECISION-002: JSON file storage with interface abstraction
**Day:** 0
**Context:** Need persistent local storage for projects, sessions, events
**Decision:** JSON files on disk behind a StorageService interface, with plan to migrate to SQLite post-sprint
**Reasoning:** Fastest to implement. The interface abstraction means the migration cost is contained to one file.
**Alternatives considered:** (a) SQLite from day 1 (adds setup complexity on Day 1 when types are the priority), (b) in-memory only (loses data between sessions)
**Consequences:** Event log queries will be slow at scale (scanning JSONL). Acceptable for prototype.

### DECISION-003: Vercel AI SDK over raw API calls
**Day:** 0
**Context:** Need to integrate multiple LLM providers with streaming support
**Decision:** Use Vercel AI SDK (@ai-sdk/anthropic, @ai-sdk/openai) for all model interactions
**Reasoning:** Handles streaming, token counting, and provider differences. Saves 1-2 days of boilerplate.
**Alternatives considered:** (a) Raw fetch calls (more control, more code), (b) LangChain (too heavy, too opinionated for our architecture)
**Consequences:** Coupled to Vercel SDK's abstraction. If we need low-level control (custom headers, specific API features), may need to bypass it.

<!-- Add new decisions below this line -->

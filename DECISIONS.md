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

### DECISION-004: Two-phase outline extraction
**Day:** 2
**Context:** Original plan injected a rigid format into every model's system prompt and parsed with regex. Parse rate caps at ~85%.
**Decision:** Let models respond naturally (Phase 1), then use a cheap model (Haiku/4o-mini) with JSON mode to extract OutlineNode[] (Phase 2).
**Reasoning:** Decouples thinking quality from format compliance. Extraction reliability ~99%. Costs ~$0.001 extra per call.
**Alternatives considered:** Regex parsing of delimited format (fragile, model-dependent), asking primary model for JSON directly (degrades response quality).
**Consequences:** Two API calls per prompt. Always run Phase 2 even in throttle mode to normalise into OutlineNode schema.

### DECISION-005: Content-addressable MasterContext versioning
**Day:** 1
**Context:** Simple incrementing version numbers collide when rewind + edit creates forks.
**Decision:** SHA-256 hash of content is the real version ID. displayVersion is a UI counter only.
**Reasoning:** Fork-safe, deduplicating, diff-detectable. Hash changed = content changed.
**Alternatives considered:** Incrementing integers (collision risk on fork), UUIDs per version (no deduplication).
**Consequences:** Identical content across projects shares one storage entry. No merge logic needed.

### DECISION-006: Composite nodes store snapshots, not references
**Day:** 1
**Context:** If composites store only references to source outline nodes, rewind or source deletion breaks them.
**Decision:** Copy snapshotTitle and snapshotFullText at clip time. Keep source IDs for provenance only.
**Reasoning:** Composites become self-contained and survive rewinds and source deletion.
**Alternatives considered:** Live references (simpler, but composites break on rewind), immutable event sourcing (too complex for sprint).
**Consequences:** Storage duplication is acceptable at prototype scale. No sync needed between composite and source.

### DECISION-007: traceId on all events
**Day:** 1
**Context:** Need to trace a full prompt→response→selection→composite chain for debugging.
**Decision:** Generate one UUID when user hits send, propagate through every event in that chain.
**Reasoning:** 5 minutes on Day 1, saves hours on Day 7 integration debugging.
**Alternatives considered:** No tracing (debugging impossible), per-event IDs only (no chain correlation).
**Consequences:** Every Exchange and EventLogEntry carries a traceId. EventLogger accepts traceId as a parameter.

### DECISION-008: Zod validation on extraction output
**Day:** 2
**Context:** The cheap extraction model can produce malformed JSON or structurally invalid node arrays.
**Decision:** Validate extraction output against a Zod schema. On failure, return a single root node containing the full raw response.
**Reasoning:** Graceful degradation — user always gets something, never a crash. The fallback is detectable via status: 'error'.
**Alternatives considered:** Crash on invalid JSON (bad UX), try/catch with empty response (loses content).
**Consequences:** Single-node fallback must be handled in the UI (no children to expand).

### DECISION-009: env.ts loads .env via import.meta.url
**Day:** 3
**Context:** `cd server && npm run dev` sets cwd to server/, so dotenv's default process.cwd()/.env lookup finds nothing. Project .env lives at the repo root.
**Decision:** Dedicated server/src/env.ts uses import.meta.url to resolve ../../.env relative to the source file. Must be the first import in index.ts.
**Reasoning:** File-relative path is always correct regardless of which directory the server is started from.
**Alternatives considered:** Copy .env into server/ (fragile, gitignore risk), Node --env-file flag (requires tsx to pass it through, unclear in tsx 4.x).
**Consequences:** env.ts must remain the first import in index.ts. Any new entry points must also import it first.

### DECISION-010: Omit system param when empty in Anthropic adapter
**Day:** 3
**Context:** Anthropic API rejects requests where the system parameter is an empty string, returning "text content blocks must be non-empty".
**Decision:** Use `...(systemPrompt ? { system: systemPrompt } : {})` spread in generateText/streamText calls.
**Reasoning:** Omitting the field entirely is the only way to avoid the error. Passing "" is invalid.
**Alternatives considered:** Default system prompt (unwanted side effects on model behaviour), validation at route level (doesn't fix the adapter contract).
**Consequences:** All Anthropic adapter call sites must use this pattern. OpenAI does not have this restriction.

### DECISION-011: Throttle mode — system prompt quality and two-tier architecture
**Day:** 5 (flagged Day 3)
**Context:** The Sprint Bible describes throttle as outline-only → expand on demand. Two design questions arose during Day 3 testing.
**Decision:**
1. **Throttle system prompt must demand insight-dense titles**, not generic labels. Target: titles specific enough that a reader understands the argument from structure alone (e.g. "Incumbents can clone core features in 2 weeks, compressing differentiation window" not "Market Risks").
2. **Add a middle tier**: outline + one-sentence summary per node. Costs ~30% of full prose, gives enough signal to decide which nodes deserve full expansion.
3. **Always run Phase 2 extraction in throttle mode** to normalise primary model output into OutlineNode schema regardless of format compliance.
**Reasoning:** Title quality is the entire value proposition of the outline view. The middle tier dramatically improves scannability at modest cost. Phase 2 extraction ensures consistent structure.
**Alternatives considered:** Single-tier throttle as specced (loses the middle ground), skipping Phase 2 in throttle mode (inconsistent schema, fragile).
**Consequences:** Three prompt variants needed for Day 5: full, outline-only, outline+summary. Throttle UI needs a three-state toggle, not a binary.

### DECISION-012: Sidebar query uses selected model, not a hardcoded cheap model
**Day:** 6
**Context:** Sidebar queries are short, focused questions anchored to a node — cheap model seems natural. But the user may want GPT-4o or Claude Sonnet's reasoning on a specific node, especially for nuanced follow-ups.
**Decision:** SidebarQuery sends whatever model is currently selected in the PromptInput dropdown, not a hardcoded Haiku default.
**Reasoning:** The user already controls model selection globally. Overriding it silently for queries would be surprising and limits power-user workflows. Cost is low regardless — queries are short.
**Alternatives considered:** Hardcoded Haiku (cheaper but opinionated), separate model dropdown in query panel (too much UI for a secondary feature).
**Consequences:** Query cost varies with selected model. If user forgets they have Sonnet selected, queries are more expensive than expected.

### DECISION-013: Advisor alert parsing uses regex fallback, not structured output mode
**Day:** 6
**Context:** The /api/advise endpoint asks the advisor model to output a JSON array. We could use the Vercel AI SDK's structured output / JSON mode to guarantee valid JSON.
**Decision:** Use regex (`/\[[\s\S]*\]/`) to extract the JSON array from the model's free-text response, with silent fallback to empty alerts on parse failure.
**Reasoning:** The ModelAdapter interface wraps generateText — wiring JSON mode would require a schema-aware adapter method that doesn't exist yet. Regex extraction is the same pattern used in Phase 2 outline extraction and has proven reliable. Graceful degradation (empty alerts) is acceptable — a missed alert is better than a crash.
**Alternatives considered:** Add jsonMode to ModelAdapter (cleanest, but scope creep on Day 6), crash on parse failure (unacceptable UX).
**Consequences:** Occasional missed alerts if the model wraps JSON in unexpected formatting. Acceptable at prototype stage.

### DECISION-014: Reframe positioning from prosumer LLM interface to verification substrate
**Day:** Post-sprint (260428)
**Context:** Pre-sprint and sprint planning framed the Socratic Loom as a hierarchical-depth UX for cross-model AI interaction, with vague verticals (legal, finance, consulting) inherited from earlier ideation. Strategic analysis revealed that (a) UX-led positioning is copyable by foundation labs in a quarter, (b) the architectural assets actually built (stream interception, `.logic` constraint format, SLM Judge consensus, multi-model fan-out) constitute an enterprise-grade verification substrate, not a consumer reading interface, and (c) the agentic enterprise market is experiencing acute pain (86–89% of pilots fail to reach production) that our architecture maps onto directly.
**Decision:** Reframe the entire product narrative around **auditable, multi-model inquiry** as a verification substrate for agentic workflows. Sell into mid-market regulated industries through FASO retainers (primary near-term revenue) and to engineering teams through a Verification-as-a-Service API (secondary near-term revenue). Treat publication of the `.logic` spec as a 24-month protocol thesis funded by the front-of-business motions.
**Reasoning:**
- The architecture we have is closer to enterprise infrastructure than to consumer product. We were accidentally building infrastructure while telling ourselves we were building a product.
- "Verification" is a category buyers can articulate and pay for. "Better LLM reading" is a feature category that has no defined buyer.
- Foundation labs are revenue-incentivized away from shipping consensus + constraint inheritance + depth, because the architecture cannibalizes their per-token model. They can clone the UX but not the substrate.
- FASO and VaaS together provide near-term revenue (90–180 day horizon) without forcing us into enterprise sales cycles we are not yet equipped to run.
- Protocol publication is the long-term defensibility play. It compounds in a way UX never does. The Stripe pattern: ship the open format, build the best implementation, monetize the implementation.
**Alternatives considered:**
- **(a) Build a vertical legal-tech SaaS:** Faster path to a productized offering, but commoditizes within 18 months as larger players ship vertical features. Deferred to month 12+ as optionality.
- **(b) Pure protocol play (publish spec, no front-of-business):** Highest-payoff path if it works, but generates no near-term revenue and requires evangelism bandwidth a solo founder cannot sustain.
- **(c) Stay with the original prosumer/consumer framing:** Maintains personal vision but contradicts the actual shape of what was built and ignores the larger, more profitable enterprise opportunity.
**Consequences:**
- The depth-and-consensus UX is demoted from headline pitch to a feature within the verification narrative. Still core to the product; no longer the lead.
- ICP narrows materially: mid-market legal, compliance, and finance for FASO; agent-deploying engineering teams for VaaS. We stop trying to serve "knowledge professionals" generically.
- A new public artifact (`.logic` draft spec) becomes a deliverable.
- Documentation discipline increases: every FASO engagement must produce a sanitized case-study artifact.
- The consumer/prosumer LLM interface play is paused, with explicit re-entry conditions (revenue stable, team in place, infrastructure motion mature).
- The Sprint Bible's technical roadmap remains valid; the strategic framing layer above it is replaced by STRATEGY.md.

### DECISION-017: Every commit names the LLMs behind it
**Day:** Post-sprint (261224). Same number as in LogosEngine, which already uses 015 and 016.
**Context:** Benjermin's rule for all of his repos: any LLM input is stated in what gets pushed, even when he refines the result himself.
**Decision:** Every commit with LLM input carries one `LLM-Input:` line per LLM, even when a person refined or committed the result. The format is in CLAUDE.md, under "LLM credit".
**Reasoning:** The rule is his. `LLM-Input:` is a git trailer, so git can search it.
**Alternatives considered:** `Co-Authored-By` alone (doesn't say what the LLM did, and not every tool adds it).
**Consequences:** Whoever commits has to know which LLMs were used. Older commits stay as they are.

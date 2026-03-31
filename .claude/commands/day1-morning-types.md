Day 1 Morning: Core TypeScript Schemas

Read @CLAUDE.md and @SOCRATIC-LOOM-SPRINT-BIBLE.md section 4 (TypeScript Schemas).

Today's goal: Define and implement the core data structures that everything depends on. These are irreversible architectural decisions.

TASK: Implement all core schemas in `shared/types.ts`. The Sprint Bible section 4 has the complete spec including:
- OutlineNode, OutlineResponse (with extractionModel field for two-phase extraction)
- TokenUsage (attached to every Exchange)
- MasterContext (content-addressable versioning via SHA-256 hash, not incrementing int)
- Project, Session, Exchange (with traceId for event correlation)
- CompositeOutline with CompositeNode (snapshots, not references)
- Advisor, AdvisorAlert
- EventLogEntry with typed payloads per event type
- SCHEMA_VERSION constant

Rules:
- No `any` types
- String literal unions, not TypeScript enums
- All IDs are UUID strings
- All timestamps are ISO 8601 strings
- JSDoc comments on every interface and field

Start by reading the Sprint Bible types spec, then implement. Show me the plan before writing code.

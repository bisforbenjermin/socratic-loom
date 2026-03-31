Day 2 Afternoon: Two-Phase Outline Extraction (HIGHEST RISK)

Read @CLAUDE.md. This is the most critical component in the entire sprint.

ARCHITECTURE (do NOT use the old regex-parsing approach):
- Phase 1: Send user's prompt to target model with light instruction to use clear structure. Model responds naturally.
- Phase 2: Send raw response to a CHEAP model (Claude Haiku or GPT-4o-mini) using JSON mode to extract OutlineNode[] array.

TASK 1: Build `server/src/outline/prompts.ts`
- The light structuring instruction for Phase 1 (prepended to system prompt)
- The extraction prompt for Phase 2 (instructs cheap model to output JSON matching OutlineNode schema)

TASK 2: Build `server/src/outline/extractor.ts`
- `extractOutline(rawResponse: string, sourceModel: string, promptId: string): Promise<OutlineResponse>`
- Calls cheap model with JSON mode
- Parses response into OutlineNode[] with correct parent-child relationships
- Graceful fallback: if extraction fails, entire response becomes a single root node
- Tracks TokenUsage for both the primary call and the extraction call

TASK 3: Build a CLI test harness in `scripts/test-outline.ts`
- Reads a prompt from command line args
- Sends it to both Claude and GPT via the proxy
- Runs extraction on both responses
- Prints outline trees showing structure
- Reports parse success/failure

Usage: `npx tsx scripts/test-outline.ts "Explain the pros and cons of microservices"`

After building, test with 5+ diverse prompts. Extraction rate must be >95%. Do NOT move on until this works reliably.

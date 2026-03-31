# Socratic Loom — Sprint Operations Guide
**Sprint: March 24–30, 2026**

---

## Chat Architecture

### Three tiers of Claude interaction

**1. Command Center (this chat on claude.ai)**
- Lives for the entire sprint
- Use for: roadmap checks, architectural decisions, cross-day coordination, debugging strategies
- Do NOT do heavy line-by-line coding here
- When in doubt about a direction, come here first

**2. Build Chats (Claude Code / Cursor / new claude.ai chats)**
- One primary chat per day, overflow as needed
- Always paste the HANDOFF.md at the top of each new session
- Always paste the day's agent prompt from the sprint doc
- Naming convention: `Day{N}-{focus}-{seq}` (e.g., `Day2-parser-1`, `Day2-parser-2`)
- When to start a new chat:
  - Context feels sluggish (responses getting generic or losing thread)
  - You're pivoting to a distinct subsystem (e.g., from backend to frontend)
  - You've done 15+ back-and-forth exchanges in one session
  - The chat has accumulated a lot of code output that's no longer relevant

**3. Quick Chats (throwaway)**
- For isolated questions: "What's the Vercel AI SDK streaming API signature?"
- No handoff doc needed
- Don't try to maintain these

### Expected chat count per day

| Day | Primary | Overflow | Why |
|-----|---------|----------|-----|
| 0   | 1       | 0        | Setup only |
| 1   | 1       | 0-1      | Types + storage are cohesive |
| 2   | 1       | 1-2      | Parser refinement is iterative — may need fresh context |
| 3   | 2       | 0-1      | Backend→frontend context switch at midday |
| 4   | 1       | 1        | Composite + context are tightly coupled |
| 5   | 2       | 0-1      | Three distinct features, natural break points |
| 6   | 2       | 0-1      | Sidebar queries and advisors are independent subsystems |
| 7   | 1       | 1        | Integration + polish |

---

## The Handoff System

Every new build chat starts by pasting `HANDOFF.md`. This is your continuity mechanism.

### Update cadence
- **End of each coding session**: update HANDOFF.md before closing the chat
- **End of each day**: do a thorough update + commit
- **Start of next day**: review HANDOFF.md, make sure it's accurate, then paste into new chat

### What goes in the handoff (see HANDOFF.md template):
1. Current state of the codebase (what exists, what works)
2. Active file list with one-line descriptions
3. Known issues and unfinished work
4. Architectural decisions made (and WHY)
5. What to build next

### What does NOT go in the handoff:
- Full code listings (the agent can read files)
- Conversation history
- Debugging logs
- Aspirational features not yet started

---

## Repository Structure

```
socratic-loom/
├── .env                    # API keys — NEVER commit
├── .gitignore
├── README.md               # Created Day 7
├── HANDOFF.md              # Living handoff doc — updated every session
├── DECISIONS.md            # Architectural decision log
├── SPRINT-OPS.md           # This file
├── CHANGELOG.md            # What shipped each day
│
├── shared/                 # Code shared between client and server
│   └── types.ts            # Core schemas (Day 1)
│
├── server/                 # Hono backend
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts        # Server entry + routes
│   │   ├── storage.ts      # StorageService interface + FileStorageService
│   │   ├── eventLogger.ts  # Typed event logging singleton
│   │   ├── adapters/       # Model adapters
│   │   │   ├── types.ts    # ModelAdapter interface
│   │   │   ├── anthropic.ts
│   │   │   ├── openai.ts
│   │   │   └── registry.ts # ModelRegistry
│   │   ├── outline/        # Outline generation
│   │   │   ├── systemPrompt.ts
│   │   │   └── parser.ts
│   │   └── routes/
│   │       ├── prompt.ts
│   │       └── models.ts
│   └── test/
│       └── test-outline.ts # CLI test harness (Day 2)
│
├── client/                 # React + Vite frontend
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── store.ts        # Zustand store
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
    └── test-outline.ts     # Quick CLI test
```

---

## Daily Rituals

### Morning startup (15 min)
1. `git pull` (if working across machines)
2. Review HANDOFF.md — is it accurate?
3. Review today's section in the sprint doc
4. Open a new build chat, paste HANDOFF.md + day's agent prompt
5. State the first task explicitly

### Mid-session check (every 2 hours)
1. Does the current chat still have good context?
2. Have I drifted from the day's goal?
3. Quick `git add -A && git commit -m "WIP: [what I just built]"`

### End of day shutdown (30 min)
1. Update HANDOFF.md with current state
2. Update CHANGELOG.md with what shipped
3. Update DECISIONS.md if you made architectural choices
4. Final commit: `git add -A && git commit -m "Day {N} complete: [summary]"`
5. Return to Command Center chat — report status, get feedback on tomorrow

---

## Git Practices

### Branch strategy (keep it simple)
- `main` — stable end-of-day commits only
- `dev` — working branch, commit often
- Merge dev→main at end of each day after testing

### Commit messages
```
Day1: core types and storage layer
Day1: WIP event logger
Day2: model adapters anthropic + openai
Day2: outline parser v1 — 85% parse rate
Day2: outline parser v2 — model-specific prompts, 95% parse rate
Day3: zustand store + layout shell
Day3: outline renderer with expand/collapse
```

### What to commit
- All source code
- HANDOFF.md, DECISIONS.md, CHANGELOG.md
- package.json / tsconfig.json changes

### What to .gitignore
```
node_modules/
.env
dist/
~/.socratic-loom/    # local data directory
*.log
.DS_Store
```

---

## When Things Go Wrong

### "The agent isn't understanding my codebase"
→ Your HANDOFF.md is stale or too vague. Update it with specific file paths and current function signatures.

### "I'm behind schedule"
→ Cut features from the bottom of each day, not the top. The morning block is always higher priority than the afternoon block. If Day 5 is tight, cut the throttle gate (afternoon) — keep rewind and streaming (morning/midday).

### "The outline parser isn't working reliably"
→ This is the sprint's single point of failure. Don't move past Day 2 with <90% parse rate. Options:
  1. Model-specific system prompts (different instruction format for Claude vs GPT)
  2. Two-pass approach: raw response → cheap model summarizes into outline format
  3. Regex fallback: if structured markers aren't found, split on headers/numbered lists

### "I need to change a core type from Day 1"
→ Do it immediately. Log it in DECISIONS.md with the reason. The longer you wait, the more code depends on the old shape. This is exactly what the type system is for — TypeScript will show you every callsite that needs updating.

Day 0: Pre-Sprint Setup Verification

Read @CLAUDE.md for project context.

Run these checks and report results:
1. `ls -la` in the project root — confirm all sprint docs and directories exist
2. `node -v` — confirm Node 20+
3. `cd server && npx tsc --noEmit` — confirm server compiles
4. `cd client && npx tsc --noEmit` — confirm client compiles
5. `cat .env` — confirm API keys are set (don't show the full keys, just confirm they're not placeholder values)
6. Check that `shared/types.ts` exists

Report what's working and what needs fixing. Don't fix anything yet — just tell me the status.

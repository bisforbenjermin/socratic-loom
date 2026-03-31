Day 7 Afternoon: Polish + README

Read @CLAUDE.md. Fix remaining issues from morning testing.

TASK 1: Empty states
- No projects: "Create your first project to start"
- No exchanges: "Send a prompt to get started. Try different models and compare outlines."
- No master context: "Set your project context to give every model the background it needs"

TASK 2: Keyboard shortcuts
- Cmd/Ctrl + Enter: send prompt
- Cmd/Ctrl + K: focus model selector
- Cmd/Ctrl + /: toggle right panel
- Escape: close any open popover or modal

TASK 3: Loading states
- Every async operation shows appropriate loading indicator
- No blank screens during API calls

TASK 4: Error handling
- Failed API calls show inline error on the exchange block
- "Retry" button on each error
- Specific messages for: timeout, rate limit, auth error
- App never crashes on API failure

TASK 5: Responsive
- Works at 1024px width and above
- Below 1024px: left sidebar collapses to icons only

TASK 6: README.md
Write a README with:
1. One-paragraph description
2. Setup: prerequisites, clone, install, .env, start server + client
3. Quick start: create project → set context → prompt → scan outline → clip → combine → route
4. Architecture: client (React/TS) → proxy (Hono/TS) → LLM providers
5. What works vs what's planned (be honest about prototype state)

Final commit: `git add -A && git commit -m "Day 7: polish, integration testing, README"`
Merge to main: `git checkout main && git merge dev`

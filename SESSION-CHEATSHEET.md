# SESSION CHEAT SHEET
Pin this. Glance at it before every chat open and close.

---

## Opening a build chat

```
1. git pull
2. Read HANDOFF.md — is it current?
3. New chat → paste HANDOFF.md
4. Paste agent session prompt (from HANDOFF.md)
5. State first task: "Current task: [specific thing]"
6. Go
```

## Closing a build chat

```
1. git add -A && git commit -m "WIP: [what you built]"
2. Update HANDOFF.md:
   - Check off completed items
   - Add new files to manifest
   - Update "known issues"
   - Update "what to build next"
3. If architectural decision was made → add to DECISIONS.md
4. git commit -m "update handoff"
```

## End of day

```
1. Do the "closing a build chat" steps above
2. Update CHANGELOG.md — check off what shipped, add notes
3. git checkout main && git merge dev
4. git checkout dev
5. Come back to Command Center chat → report + get feedback
```

## When to start a new chat

- 15+ exchanges deep
- Context feels sluggish (generic responses, losing thread)
- Switching subsystem (backend → frontend)
- Parser/prompt refinement iterations (fresh eyes help)

## Emergency context recovery

If you lose a chat mid-session:
1. HANDOFF.md has the last saved state
2. git log --oneline shows what was committed
3. The actual code files ARE the source of truth
4. Start new chat with HANDOFF.md + "I was working on X, here's where I left off"

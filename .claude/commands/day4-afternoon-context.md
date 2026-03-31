Day 4 Afternoon: Master Context Panel

Read @CLAUDE.md. Read current store and components.

TASK: Build MasterContext component in `client/src/components/MasterContext.tsx`

Lives in right panel as a tab alongside CompositeBuilder.

1. Editable textarea showing current master context
   - Content hash (SHA-256) and display version at top
   - Auto-save on 2-second debounce (increment displayVersion, compute new hash, save)

2. "Merge into context" action on any outline response:
   - Button on each OutlineView and composite result
   - Opens modal: current context (left) + selected content (right)
   - User writes what to keep/change
   - "Merge" sends both to cheap model to synthesize updated context
   - User approves or discards before saving

3. Context injection:
   - Update sendPrompt in store: every prompt automatically includes master context as system prompt prefix
   - Show indicator near prompt input: "Context: v{displayVersion} attached"

4. Log events: context_updated with previousHash and newHash

Implement the SHA-256 hashing utility — use the Web Crypto API (crypto.subtle.digest) or Node's crypto module on the server side.

VALUE CHECKPOINT: The complete core loop should now work end-to-end. Test it on a real task and time it vs doing the same thing manually with browser tabs.

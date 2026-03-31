Day 5 Afternoon: Outline Throttle Gate

Read @CLAUDE.md. Read current streaming and extraction flow.

TASK: Implement the outline throttle — pause after outline, expand on demand.

1. Toggle in UI: "Outline throttle" on/off near prompt input. Default: ON.

2. When throttle ON:
   Phase 1: Modified system prompt tells model to ONLY produce outline structure (no full prose). Shorter, cheaper response.
   After extraction, show outline with two button types:
   - "Expand All" on the exchange block — fetches full prose for entire outline
   - Individual "Expand" on each node — fetches prose for just that section

   Each expansion is a separate API call. Node content fills in below title on completion.

3. When throttle OFF: unchanged behavior (full response → extraction → outline with pre-loaded prose).

4. Token cost display:
   - Show on each exchange: "Outline: ~{X} tokens"
   - After expansions: "Expanded: ~{Y} tokens of ~{Z} estimated full"
   - Estimate: output tokens ≈ words × 1.3
   - Track actual tokens from TokenUsage where available

Test: enable throttle, send prompt, verify only outline appears, expand 2 specific nodes, verify only those load.

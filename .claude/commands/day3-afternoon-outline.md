Day 3 Afternoon: Outline Renderer

Read @CLAUDE.md. Read the store and existing components to understand current client state.

TASK: Build OutlineView component in `client/src/components/OutlineView.tsx`

This is the most important visual component in the product. Requirements:

1. Renders an OutlineResponse as an interactive expandable tree
2. Each node shows:
   - Hierarchical number (1, 1.1, 1.2, 2, etc.)
   - Title/summary text
   - Expand/collapse chevron
   - Hover checkbox for selection (clips for composites)
   - Source model color pill (Claude = purple, GPT = green)

3. Interaction:
   - Click node → expand/collapse
   - Expanded → show full prose text below title (color #b0b0b0)
   - All nodes start COLLAPSED (user sees structure first)
   - Hover reveals selection checkbox

4. Multiple OutlineViews in center panel (one per Exchange)
   - Each has header: prompt text, model used, timestamp

5. Selection tracking:
   - Checking nodes across outlines updates selectedNodes in store
   - Floating selection bar at bottom: "[X] nodes from [Y] models — Combine | Clear"

6. Performance: React.memo on individual nodes. May have 15-20 nodes across 5-10 responses.

Style:
- Indent children with thin vertical line (code folding gutter style)
- Selected nodes: #6366f1 at 10% opacity background
- Expand/collapse transitions: 150ms (fast — slow feels heavy)
- Should feel like a code editor file tree, not a document

After building: send a real prompt and verify the outline renders correctly in the browser.

UX CHECKPOINT: Use the tool for 30 min on a real task. Does scanning outlines beat reading full responses? If NO, fix before Day 4.

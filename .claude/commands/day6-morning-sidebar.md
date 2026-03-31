Day 6 Morning: Sidebar Queries

Read @CLAUDE.md. Read OutlineView component and right panel tab structure.

TASK: Build sidebar query system in `client/src/components/SidebarQuery.tsx`

1. "Query" icon on hover of each outline node (next to selection checkbox)
   - Click opens sidebar query panel in right panel (third tab: Context | Composite | Query)

2. Sidebar query panel shows:
   - Anchored node title + content snippet at top
   - Chat interface below (user types question, gets response)
   - Model selector (defaults to cheapest model)
   - Toggle: "Include master context" (default: off, keeps queries cheap)

3. Context injection for sidebar queries:
   - Always: the specific node's full text
   - Optional: parent outline structure (titles only)
   - Optional: master context (if toggled on)
   - NEVER: main session conversation history (isolated thread)

4. Each sidebar query is its own mini-conversation with follow-ups.
   Log as 'sidebar_query' events.

5. Response actions:
   - "Copy to clipboard" button
   - "Add to master context" button

6. Multiple queries can be open (one per node).
   Show indicator dots on nodes that have active queries.

Test: open query on a node, ask a follow-up, verify main thread is unaffected.

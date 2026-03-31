Day 4 Morning: Composite Builder + Cross-Model Synthesis

Read @CLAUDE.md. Read the store, OutlineView, and types to understand selection state.

TASK 1: Install @dnd-kit/core in the client for drag-and-drop.

TASK 2: Build CompositeBuilder in `client/src/components/CompositeBuilder.tsx`

When user clicks "Combine" in selection bar:
1. Opens right panel showing CompositeBuilder
2. Selected nodes displayed vertically, each showing:
   - Node title + source model pill
   - Drag handle for reorder
   - Inline annotation field ("Add notes for the execution model...")
   - Remove (x) button
3. CRITICAL: Nodes are SNAPSHOTS (snapshotTitle, snapshotFullText, sourceModel) — NOT references. Copy data at clip time.
4. Drag-and-drop reorder via @dnd-kit
5. Bottom of panel:
   - Model selector for synthesis target
   - Additional instructions textarea
   - "Generate" button

TASK 3: Zustand actions
- createComposite(selectedNodes) — builds CompositeOutline with snapshots
- reorderCompositeNode(compositeId, fromIndex, toIndex)
- annotateCompositeNode(compositeId, nodeId, annotation)
- removeCompositeNode(compositeId, nodeId)
- routeComposite(compositeId, targetModel, additionalInstructions)

When "Generate" clicked:
1. Construct synthesis prompt with: master context + arranged nodes + annotations + instructions
2. Send to selected model via backend proxy
3. Result goes through outline extraction pipeline
4. Display as new OutlineResponse in center panel
5. Log events: composite_created, composite_routed, response_received

Test end-to-end: prompt Claude → prompt GPT → clip from both → combine → route to Claude.

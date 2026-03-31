Day 7 Morning: Integration Testing

Read @CLAUDE.md. Today: NO new features. Test everything, fix what breaks.

Run through each test scenario. Report pass/fail for each, then fix failures.

CORE LOOP:
- Create a new project
- Set a master context ("I'm building a fintech app for small businesses...")
- Send same prompt to Claude and GPT
- Verify both outlines render with correct model attribution
- Expand individual nodes — full text displays correctly?
- Select 3 nodes from Claude, 2 from GPT
- Open composite builder — all 5 nodes present?
- Reorder via drag-and-drop
- Add annotation to one node
- Route composite to Claude for synthesis
- Verify synthesized response appears as new outline
- Merge part of result into master context

REWIND:
- Send 5 prompts in a row
- Rewind to prompt #3
- Verify prompts 4 and 5 removed
- Send new prompt — appears as #4

THROTTLE:
- Enable throttle, send prompt
- Verify only outline appears (no prose)
- Expand two nodes — only those load
- Token counter shows savings

SIDEBAR QUERY:
- Query a node, ask follow-up
- Main thread unaffected
- Copy response, merge to context

ADVISORS:
- Activate both advisors, send prompt
- Alert dots appear on relevant nodes
- Click → read concern
- Dismiss and Investigate both work

EVENT LOG:
- Check ~/.socratic-loom/projects/*/events.jsonl
- Verify: prompt_sent, response_received, node_selected, composite_created, context_updated, session_rewound, sidebar_query, advisor_evaluation
- Timestamps sequential, traceIds correct

Fix everything that breaks. Prioritize core loop bugs over cosmetic issues.

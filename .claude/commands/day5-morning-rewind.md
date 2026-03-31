Day 5 Morning: Conversation Rewind

Read @CLAUDE.md. Read current store and exchange rendering code.

TASK 1: Rewind UI
- Each Exchange block shows "Rewind to here" button on hover (top-right corner)
- Click → confirmation: "Rewind to this point? [X] exchanges after this will be removed."
- Confirmed → remove subsequent exchanges from session
- Animate removed exchanges fading out (200ms opacity, then remove from DOM)
- Log session_rewound event with discarded exchange IDs
- Prompt input ready for new input from rewound state

TASK 2: Session timeline component
- Thin vertical strip on far left of center panel
- Dot for each exchange
- Click dot → scroll to that exchange
- Visual indicator showing current position (especially after rewind)
- Build in `client/src/components/SessionTimeline.tsx`

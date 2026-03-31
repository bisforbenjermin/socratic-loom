Day 6 Afternoon: Advisor Sentinels

Read @CLAUDE.md. Read Advisor and AdvisorAlert types from shared/types.ts.

TASK 1: Advisor management UI
- "Advisors" section in left sidebar below project list
- List of configured advisors with active/inactive toggles
- "Add advisor" button → form: name, description, system prompt, constraints[], sensitivity, model
- Pre-load two example advisors:
  a. "Strategic Alignment" — checks output against project objectives in master context
  b. "Assumption Detector" — flags unstated assumptions in reasoning

TASK 2: Evaluation pipeline in `server/src/advisors/evaluator.ts`
After every outline is generated and parsed, if any advisors are active:
- For each active advisor, call its configured model with:
  - Advisor system prompt + constraints
  - Outline (titles + full text for all nodes)
  - Master context
  - Instruction: "Evaluate each node against constraints. Return JSON array of alerts: [{ nodeId, severity: 'info'|'warning'|'critical', message }]. Empty array if no violations."
- Parse JSON response
- Run advisors in parallel: Promise.all()

TASK 3: Alert display on OutlineView
- Nodes with alerts show glowing dot:
  - Info: blue, faint pulse
  - Warning: amber, moderate pulse
  - Critical: red, strong pulse
- Click dot → popover: advisor name, severity, message
- Popover buttons:
  - "Investigate" → opens sidebar query pre-populated with advisor's concern
  - "Dismiss" → hides alert, logs advisor_alert_dismissed event
- Log advisor_evaluation events

Test: activate both advisors, send a prompt that should trigger at least one alert, verify dots appear.

Day 5 Midday: Streaming Responses

Read @CLAUDE.md. Read the current prompt flow in store and server routes.

TASK: Upgrade prompt-response flow to streaming.

Backend changes:
- POST /api/prompt always streams via SSE using Vercel AI SDK streamText
- Outline extraction triggers AFTER full response is accumulated

Client changes:
- When prompt sent, immediately create Exchange block with loading state
- Stream tokens via EventSource / fetch with ReadableStream
- Show progress bar at top of exchange block during streaming
- When full response accumulated, trigger outline extraction
- Outline appears as soon as extraction completes
- Show "Stop" button during streaming

Stop button behavior:
- Aborts the SSE connection
- Keeps whatever response text accumulated so far
- Runs extraction on partial response
- Marks OutlineResponse status as 'partial'
- Logs event

CRITICAL: The outline must appear as soon as extraction finishes on the accumulated text. The user should be scanning structure while potentially deciding to stop or continue.

Test: send a prompt, verify streaming text appears, verify outline renders after extraction.

Day 3 Morning: React Client — State + Layout

Read @CLAUDE.md. Read the server routes to understand the API surface the client will call.

TASK 1: Zustand store in `client/src/store.ts`
State:
- projects: Project[]
- activeProjectId: string | null
- activeSessionId: string | null
- availableModels: { id: string, displayName: string }[]
- selectedModel: string
- exchanges: Exchange[]
- selectedNodes: { outlineResponseId: string, nodeId: string }[]
- isLoading: boolean
- error: string | null

Actions:
- createProject(name, description)
- setActiveProject(projectId)
- setSelectedModel(modelId)
- sendPrompt(promptText) — calls backend, creates Exchange
- selectNode / deselectNode / clearSelection
- rewindToExchange(exchangeId)

TASK 2: Layout in `client/src/App.tsx`
Three-panel CSS grid (no component library):
- Left sidebar (250px): project list, model selector
- Center panel (flexible): prompt input at bottom, outline responses above (scrollable)
- Right panel (300px, hidden by default): master context / composite builder later

Dark theme: bg #1a1a2e, text #e0e0e0, accent #6366f1. CSS modules or inline styles.

TASK 3: PromptInput component in `client/src/components/PromptInput.tsx`
- Expandable textarea (up to 4 lines, then scrolls)
- Send button + model selector dropdown
- Cmd/Ctrl+Enter to send
- Fetches available models from GET /api/models on mount

Verify the app loads in the browser at http://localhost:5173.

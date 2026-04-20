import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SCHEMA_VERSION } from '@shared/types'
import type {
  CompositeNode,
  CompositeOutline,
  Exchange,
  MasterContext,
  OutlineResponse,
  Project,
  TokenUsage,
} from '@shared/types'
import { sha256 } from './utils/hash'

// ── Local types ────────────────────────────────────────────

export interface ModelInfo {
  id: string
  provider: string
  displayName: string
  inputCostPerMillion: number
  outputCostPerMillion: number
}

export interface SelectedNode {
  outlineResponseId: string
  nodeId: string
}

// ── API response shapes ────────────────────────────────────

interface PromptApiResponse {
  outlineResponse: OutlineResponse
  model: string
  promptId: string
}

export interface StreamingExchange {
  id: string
  prompt: string
  model: string
  sessionId: string
  traceId: string
  text: string
}

// AbortController lives outside persist — not serializable
let activeAbortController: AbortController | null = null

// ── Store ──────────────────────────────────────────────────

interface AppState {
  // Data
  projects: Project[]
  activeProjectId: string | null
  activeSessionId: string | null
  availableModels: ModelInfo[]
  selectedModel: string
  exchanges: Exchange[]
  selectedNodes: SelectedNode[]
  composites: CompositeOutline[]
  activeCompositeId: string | null
  masterContext: MasterContext | null
  pendingMergeContent: string | null
  rightPanelOpen: boolean
  rightPanelTab: 'composite' | 'context'
  streamingExchange: StreamingExchange | null
  throttleEnabled: boolean
  // nodeId → expanded fullText (populated on demand when throttle is on)
  nodeExpansions: Record<string, string>
  // nodeId → true while fetching expansion
  nodeExpanding: Record<string, boolean>
  isLoading: boolean
  isSynthesizing: boolean
  isMerging: boolean
  error: string | null

  // Actions
  createProject: (name: string, description: string) => Project
  setActiveProject: (projectId: string) => void
  setSelectedModel: (modelId: string) => void
  sendPrompt: (promptText: string) => Promise<void>
  stopStreaming: () => Promise<void>
  toggleThrottle: () => void
  expandNode: (nodeId: string, nodeTitle: string, nodeSummary: string, originalPrompt: string, model: string) => Promise<void>
  expandAllNodes: (exchangeId: string) => Promise<void>
  selectNode: (outlineResponseId: string, nodeId: string) => void
  deselectNode: (outlineResponseId: string, nodeId: string) => void
  clearSelection: () => void
  rewindToExchange: (exchangeId: string) => void
  loadModels: () => Promise<void>
  dismissError: () => void

  // Composite actions
  createComposite: (selectedNodes: SelectedNode[]) => CompositeOutline | null
  reorderCompositeNode: (compositeId: string, fromIndex: number, toIndex: number) => void
  annotateCompositeNode: (compositeId: string, nodeId: string, annotation: string) => void
  removeCompositeNode: (compositeId: string, nodeId: string) => void
  routeComposite: (compositeId: string, targetModel: string, additionalInstructions: string) => Promise<void>
  closeRightPanel: () => void

  // Master context actions
  openContextPanel: () => void
  saveMasterContext: (content: string) => Promise<void>
  stageMergeContent: (content: string) => void
  mergeIntoContext: (instructions: string) => Promise<void>
  clearPendingMerge: () => void
}

// Cheap model for context synthesis
const MERGE_MODEL = 'anthropic/claude-haiku-4-5'

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  projects: [],
  activeProjectId: null,
  activeSessionId: null,
  availableModels: [],
  selectedModel: 'anthropic/claude-sonnet-4-5',
  exchanges: [],
  selectedNodes: [],
  composites: [],
  activeCompositeId: null,
  masterContext: null,
  pendingMergeContent: null,
  rightPanelOpen: false,
  rightPanelTab: 'composite',
  streamingExchange: null,
  throttleEnabled: true,
  nodeExpansions: {},
  nodeExpanding: {},
  isLoading: false,
  isSynthesizing: false,
  isMerging: false,
  error: null,

  // ── Project management ─────────────────────────────────

  createProject: (name, description) => {
    const now = new Date().toISOString()
    const projectId = crypto.randomUUID()
    const sessionId = crypto.randomUUID()
    const project: Project = {
      id: projectId,
      name,
      description,
      masterContextHash: null,
      sessionIds: [sessionId],
      createdAt: now,
      updatedAt: now,
      schemaVersion: SCHEMA_VERSION,
    }
    set((state) => ({
      projects: [...state.projects, project],
      activeProjectId: projectId,
      activeSessionId: sessionId,
      exchanges: [],
      selectedNodes: [],
      composites: [],
      activeCompositeId: null,
    }))
    return project
  },

  setActiveProject: (projectId) => {
    set({
      activeProjectId: projectId,
      exchanges: [],
      selectedNodes: [],
      composites: [],
      activeCompositeId: null,
    })
  },

  // ── Model selection ────────────────────────────────────

  setSelectedModel: (modelId) => {
    set({ selectedModel: modelId })
  },

  loadModels: async () => {
    try {
      const res = await fetch('/api/models')
      if (!res.ok) return
      const data = (await res.json()) as { models: ModelInfo[] }
      set((state) => {
        const currentModel = state.selectedModel
        const modelExists = data.models.some((m) => m.id === currentModel)
        return {
          availableModels: data.models,
          selectedModel: modelExists ? currentModel : (data.models[0]?.id ?? currentModel),
        }
      })
    } catch {
      // Non-fatal — UI falls back to hardcoded default model ID
    }
  },

  // ── Prompt sending (streaming) ─────────────────────────

  sendPrompt: async (promptText) => {
    if (!get().activeSessionId) {
      get().createProject('Untitled Project', '')
    }

    const { selectedModel, activeSessionId, masterContext } = get()
    const sessionId = activeSessionId!
    const traceId = crypto.randomUUID()
    const exchangeId = crypto.randomUUID()

    const controller = new AbortController()
    activeAbortController = controller

    const streaming: StreamingExchange = {
      id: exchangeId,
      prompt: promptText,
      model: selectedModel,
      sessionId,
      traceId,
      text: '',
    }

    set({ isLoading: true, error: null, streamingExchange: streaming })

    const body: Record<string, unknown> = {
      model: selectedModel,
      userPrompt: promptText,
      stream: true,
      throttle: get().throttleEnabled,
    }
    if (masterContext?.content.trim()) {
      body.systemPrompt = `MASTER CONTEXT (always consider this when responding):\n\n${masterContext.content.trim()}`
    }

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        throw new Error((errBody as { error?: string }).error ?? `HTTP ${res.status}`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })

        // Parse SSE messages separated by double newline
        const messages = buf.split('\n\n')
        buf = messages.pop() ?? ''

        for (const msg of messages) {
          let event = ''
          let data = ''
          for (const line of msg.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7).trim()
            else if (line.startsWith('data: ')) data = line.slice(6)
          }

          if (event === 'chunk') {
            set((s) => ({
              streamingExchange: s.streamingExchange
                ? { ...s.streamingExchange, text: s.streamingExchange.text + data }
                : s.streamingExchange,
            }))
          } else if (event === 'outline') {
            const outlineResponse = JSON.parse(data) as OutlineResponse
            const now = new Date().toISOString()
            const exchange: Exchange = {
              id: exchangeId,
              sessionId,
              traceId,
              prompt: promptText,
              model: selectedModel,
              masterContextHash: masterContext?.contentHash ?? null,
              outlineResponse,
              tokenUsage: outlineResponse.tokenUsage ?? {
                promptTokens: 0,
                completionTokens: 0,
                model: selectedModel,
                estimatedCost: 0,
                timestamp: now,
              },
              timestamp: now,
            }
            set((s) => ({
              exchanges: [...s.exchanges, exchange],
              streamingExchange: null,
              isLoading: false,
            }))
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return // handled by stopStreaming
      set({ isLoading: false, streamingExchange: null, error: err instanceof Error ? err.message : 'Unknown error' })
    } finally {
      activeAbortController = null
    }
  },

  stopStreaming: async () => {
    const { streamingExchange } = get()
    if (!streamingExchange) return

    activeAbortController?.abort()
    activeAbortController = null

    const { id, prompt, model, sessionId, traceId, text } = streamingExchange
    set({ isLoading: false, streamingExchange: null })

    if (!text.trim()) return

    // Extract outline from whatever text was accumulated
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model, promptId: id }),
      })
      if (!res.ok) return
      const data = (await res.json()) as { outlineResponse: OutlineResponse }
      const now = new Date().toISOString()
      const exchange: Exchange = {
        id,
        sessionId,
        traceId,
        prompt,
        model,
        masterContextHash: get().masterContext?.contentHash ?? null,
        outlineResponse: data.outlineResponse,
        tokenUsage: { promptTokens: 0, completionTokens: 0, model, estimatedCost: 0, timestamp: now },
        timestamp: now,
      }
      set((s) => ({ exchanges: [...s.exchanges, exchange] }))
    } catch {
      // Non-fatal — partial text is lost
    }
  },

  // ── Node selection ─────────────────────────────────────

  selectNode: (outlineResponseId, nodeId) => {
    set((state) => {
      const alreadySelected = state.selectedNodes.some(
        (n) => n.outlineResponseId === outlineResponseId && n.nodeId === nodeId,
      )
      if (alreadySelected) return state
      return { selectedNodes: [...state.selectedNodes, { outlineResponseId, nodeId }] }
    })
  },

  deselectNode: (outlineResponseId, nodeId) => {
    set((state) => ({
      selectedNodes: state.selectedNodes.filter(
        (n) => !(n.outlineResponseId === outlineResponseId && n.nodeId === nodeId),
      ),
    }))
  },

  clearSelection: () => set({ selectedNodes: [] }),

  // ── Rewind ─────────────────────────────────────────────

  rewindToExchange: (exchangeId) => {
    set((state) => {
      const idx = state.exchanges.findIndex((e) => e.id === exchangeId)
      if (idx === -1) return state
      return {
        exchanges: state.exchanges.slice(0, idx + 1),
        selectedNodes: [],
      }
    })
  },

  dismissError: () => set({ error: null }),

  // ── Throttle actions ───────────────────────────────────

  toggleThrottle: () => set((s) => ({ throttleEnabled: !s.throttleEnabled })),

  expandNode: async (nodeId, nodeTitle, nodeSummary, originalPrompt, model) => {
    if (get().nodeExpansions[nodeId] || get().nodeExpanding[nodeId]) return
    set((s) => ({ nodeExpanding: { ...s.nodeExpanding, [nodeId]: true } }))
    try {
      const res = await fetch('/api/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, nodeTitle, nodeSummary, originalPrompt }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { fullText: string }
      set((s) => ({
        nodeExpansions: { ...s.nodeExpansions, [nodeId]: data.fullText },
        nodeExpanding: { ...s.nodeExpanding, [nodeId]: false },
      }))
    } catch {
      set((s) => ({ nodeExpanding: { ...s.nodeExpanding, [nodeId]: false } }))
    }
  },

  expandAllNodes: async (exchangeId) => {
    const state = get()
    const exchange = state.exchanges.find((e) => e.id === exchangeId)
    if (!exchange) return
    const { nodes } = exchange.outlineResponse
    const { model, prompt } = exchange
    // Fire all unexpanded nodes in parallel
    await Promise.all(
      nodes
        .filter((n) => !state.nodeExpansions[n.id] && !state.nodeExpanding[n.id])
        .map((n) => get().expandNode(n.id, n.title, n.fullText, prompt, model)),
    )
  },

  // ── Composite actions ──────────────────────────────────

  createComposite: (selectedNodes) => {
    const state = get()
    if (selectedNodes.length === 0) return null

    const now = new Date().toISOString()
    const compositeId = crypto.randomUUID()
    const projectId = state.activeProjectId ?? crypto.randomUUID()

    const nodes: CompositeNode[] = selectedNodes.flatMap((sn, i) => {
      const exchange = state.exchanges.find((e) => e.outlineResponse.id === sn.outlineResponseId)
      if (!exchange) return []
      const node = exchange.outlineResponse.nodes.find((n) => n.id === sn.nodeId)
      if (!node) return []
      return [{
        sourceOutlineId: sn.outlineResponseId,
        sourceNodeId: sn.nodeId,
        snapshotTitle: node.title,
        snapshotFullText: node.fullText,
        sourceModel: exchange.model,
        userAnnotation: '',
        position: i,
      }]
    })

    if (nodes.length === 0) return null

    const composite: CompositeOutline = {
      id: compositeId,
      projectId,
      nodes,
      createdAt: now,
      updatedAt: now,
    }

    set((state) => ({
      composites: [...state.composites, composite],
      activeCompositeId: compositeId,
      rightPanelOpen: true,
      rightPanelTab: 'composite',
      selectedNodes: [],
    }))

    return composite
  },

  reorderCompositeNode: (compositeId, fromIndex, toIndex) => {
    set((state) => {
      const composite = state.composites.find((c) => c.id === compositeId)
      if (!composite) return state
      const nodes = [...composite.nodes]
      const [moved] = nodes.splice(fromIndex, 1)
      nodes.splice(toIndex, 0, moved)
      const reindexed = nodes.map((n, i) => ({ ...n, position: i }))
      return {
        composites: state.composites.map((c) =>
          c.id === compositeId ? { ...c, nodes: reindexed, updatedAt: new Date().toISOString() } : c,
        ),
      }
    })
  },

  annotateCompositeNode: (compositeId, nodeId, annotation) => {
    set((state) => ({
      composites: state.composites.map((c) => {
        if (c.id !== compositeId) return c
        return {
          ...c,
          updatedAt: new Date().toISOString(),
          nodes: c.nodes.map((n) =>
            n.sourceNodeId === nodeId ? { ...n, userAnnotation: annotation } : n,
          ),
        }
      }),
    }))
  },

  removeCompositeNode: (compositeId, nodeId) => {
    set((state) => ({
      composites: state.composites.map((c) => {
        if (c.id !== compositeId) return c
        const filtered = c.nodes
          .filter((n) => n.sourceNodeId !== nodeId)
          .map((n, i) => ({ ...n, position: i }))
        return { ...c, nodes: filtered, updatedAt: new Date().toISOString() }
      }),
    }))
  },

  routeComposite: async (compositeId, targetModel, additionalInstructions) => {
    const state = get()
    const composite = state.composites.find((c) => c.id === compositeId)
    if (!composite || composite.nodes.length === 0) return

    if (!state.activeSessionId) {
      get().createProject('Untitled Project', '')
    }
    const sessionId = get().activeSessionId!
    const traceId = crypto.randomUUID()

    const nodeBlocks = composite.nodes
      .sort((a, b) => a.position - b.position)
      .map((n, i) => {
        const model = n.sourceModel.split('/').pop() ?? n.sourceModel
        let block = `### Node ${i + 1} [from ${model}]: ${n.snapshotTitle}\n\n${n.snapshotFullText}`
        if (n.userAnnotation.trim()) {
          block += `\n\n*User note: ${n.userAnnotation.trim()}*`
        }
        return block
      })
      .join('\n\n---\n\n')

    const synthesisPrompt = [
      'You are synthesizing insights from multiple AI model responses. The nodes below were selected and arranged by the user.',
      '',
      nodeBlocks,
      '',
      additionalInstructions.trim()
        ? `Additional instructions:\n${additionalInstructions.trim()}`
        : 'Synthesize these nodes into a coherent, structured response that integrates the key insights.',
    ].join('\n')

    set({ isSynthesizing: true, error: null })

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: targetModel, userPrompt: synthesisPrompt }),
      })

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        throw new Error((errBody as { error?: string }).error ?? `HTTP ${res.status}`)
      }

      const data = (await res.json()) as PromptApiResponse

      const now = new Date().toISOString()
      const tokenUsage: TokenUsage = data.outlineResponse.tokenUsage ?? {
        promptTokens: 0,
        completionTokens: 0,
        model: targetModel,
        estimatedCost: 0,
        timestamp: now,
      }

      const exchange: Exchange = {
        id: crypto.randomUUID(),
        sessionId,
        traceId,
        prompt: `[Composite synthesis — ${composite.nodes.length} nodes]`,
        model: targetModel,
        masterContextHash: get().masterContext?.contentHash ?? null,
        outlineResponse: data.outlineResponse,
        tokenUsage,
        timestamp: now,
      }

      set((state) => ({
        exchanges: [...state.exchanges, exchange],
        isSynthesizing: false,
        rightPanelOpen: false,
      }))
    } catch (err) {
      set({
        isSynthesizing: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      })
    }
  },

  closeRightPanel: () => set({ rightPanelOpen: false }),

  // ── Master context actions ─────────────────────────────

  openContextPanel: () => set({ rightPanelOpen: true, rightPanelTab: 'context' }),

  saveMasterContext: async (content) => {
    const state = get()
    const now = new Date().toISOString()
    const newHash = await sha256(content)

    // Skip save if content unchanged
    if (state.masterContext?.contentHash === newHash) return

    const prev = state.masterContext
    const newContext: MasterContext = {
      id: prev?.id ?? crypto.randomUUID(),
      projectId: state.activeProjectId ?? crypto.randomUUID(),
      title: 'Master Context',
      content,
      contentHash: newHash,
      displayVersion: (prev?.displayVersion ?? 0) + 1,
      parentHash: prev?.contentHash ?? null,
      lastUpdated: now,
    }

    // Update active project's masterContextHash
    set((state) => ({
      masterContext: newContext,
      projects: state.projects.map((p) =>
        p.id === state.activeProjectId ? { ...p, masterContextHash: newHash, updatedAt: now } : p,
      ),
    }))
  },

  stageMergeContent: (content) => {
    set({ pendingMergeContent: content, rightPanelOpen: true, rightPanelTab: 'context' })
  },

  mergeIntoContext: async (instructions) => {
    const state = get()
    const { masterContext, pendingMergeContent } = state
    if (!pendingMergeContent) return

    set({ isMerging: true })

    const currentContent = masterContext?.content.trim() ?? ''
    const mergePrompt = instructions.trim()
      ? `${instructions.trim()}\n\nCurrent context:\n${currentContent}\n\nNew content to integrate:\n${pendingMergeContent}`
      : `You are merging new content into an existing working context document. Produce a single, coherent updated context that incorporates the new content. Keep it concise and well-structured.\n\nCurrent context:\n${currentContent || '(empty)'}\n\nNew content to integrate:\n${pendingMergeContent}`

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MERGE_MODEL, userPrompt: mergePrompt }),
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const data = (await res.json()) as PromptApiResponse

      // Use rawResponse as the merged content — it's the model's natural synthesis
      const merged = data.outlineResponse.rawResponse.trim()
      await get().saveMasterContext(merged)
      set({ pendingMergeContent: null, isMerging: false })
    } catch (err) {
      set({
        isMerging: false,
        error: err instanceof Error ? err.message : 'Merge failed',
      })
    }
  },

  clearPendingMerge: () => set({ pendingMergeContent: null }),
    }),
    {
      name: 'socratic-loom-store',
      version: 2,
      partialize: (state) => ({
        projects: state.projects,
        activeProjectId: state.activeProjectId,
        activeSessionId: state.activeSessionId,
        selectedModel: state.selectedModel,
        exchanges: state.exchanges,
        selectedNodes: state.selectedNodes,
        composites: state.composites,
        activeCompositeId: state.activeCompositeId,
        masterContext: state.masterContext,
        throttleEnabled: state.throttleEnabled,
      }),
    },
  ),
)

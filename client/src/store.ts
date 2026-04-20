import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SCHEMA_VERSION } from '@shared/types'
import type {
  CompositeNode,
  CompositeOutline,
  Exchange,
  OutlineResponse,
  Project,
  TokenUsage,
} from '@shared/types'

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

// ── API response shape from POST /api/prompt ──────────────

interface PromptApiResponse {
  outlineResponse: OutlineResponse
  model: string
  promptId: string
}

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
  rightPanelOpen: boolean
  isLoading: boolean
  isSynthesizing: boolean
  error: string | null

  // Actions
  createProject: (name: string, description: string) => Project
  setActiveProject: (projectId: string) => void
  setSelectedModel: (modelId: string) => void
  sendPrompt: (promptText: string) => Promise<void>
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
}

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
  rightPanelOpen: false,
  isLoading: false,
  isSynthesizing: false,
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
    set({ activeProjectId: projectId, exchanges: [], selectedNodes: [], composites: [], activeCompositeId: null })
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

  // ── Prompt sending ─────────────────────────────────────

  sendPrompt: async (promptText) => {
    if (!get().activeSessionId) {
      get().createProject('Untitled Project', '')
    }

    const { selectedModel, activeSessionId } = get()
    const sessionId = activeSessionId!
    const traceId = crypto.randomUUID()
    const exchangeId = crypto.randomUUID()

    set({ isLoading: true, error: null })

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: selectedModel, userPrompt: promptText }),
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
        model: selectedModel,
        estimatedCost: 0,
        timestamp: now,
      }

      const exchange: Exchange = {
        id: exchangeId,
        sessionId,
        traceId,
        prompt: promptText,
        model: selectedModel,
        masterContextHash: null,
        outlineResponse: data.outlineResponse,
        tokenUsage,
        timestamp: now,
      }

      set((state) => ({
        exchanges: [...state.exchanges, exchange],
        isLoading: false,
      }))
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      })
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

  // ── Composite actions ──────────────────────────────────

  createComposite: (selectedNodes) => {
    const state = get()
    if (selectedNodes.length === 0) return null

    const now = new Date().toISOString()
    const compositeId = crypto.randomUUID()
    const projectId = state.activeProjectId ?? crypto.randomUUID()

    // Build snapshot nodes — copy data at clip time, never store references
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

    // Build synthesis prompt from arranged nodes + annotations + instructions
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
        masterContextHash: null,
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
    }),
    {
      name: 'socratic-loom-store',
      version: 1,
      partialize: (state) => ({
        projects: state.projects,
        activeProjectId: state.activeProjectId,
        activeSessionId: state.activeSessionId,
        selectedModel: state.selectedModel,
        exchanges: state.exchanges,
        selectedNodes: state.selectedNodes,
        composites: state.composites,
        activeCompositeId: state.activeCompositeId,
      }),
    },
  ),
)

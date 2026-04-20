import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SCHEMA_VERSION } from '@shared/types'
import type { Exchange, OutlineResponse, Project, TokenUsage } from '@shared/types'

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
  isLoading: boolean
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
  isLoading: false,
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
    }))
    return project
  },

  setActiveProject: (projectId) => {
    set({ activeProjectId: projectId, exchanges: [], selectedNodes: [] })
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
    // Auto-create a default project if none exists yet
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
      }),
    },
  ),
)

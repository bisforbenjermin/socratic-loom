import { useState } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { CompositeNode, CompositeOutline } from '@shared/types'
import { useAppStore, type ModelInfo } from '../store'

// ── Model color helpers (mirrors OutlineView) ──────────────

function getModelColor(model: string): string {
  const m = model.toLowerCase()
  if (m.includes('claude') || m.includes('anthropic')) return '#7c3aed'
  if (m.includes('gpt') || m.includes('openai')) return '#16a34a'
  return '#4a5568'
}

function getModelBg(model: string): string {
  const m = model.toLowerCase()
  if (m.includes('claude') || m.includes('anthropic')) return 'rgba(124,58,237,0.15)'
  if (m.includes('gpt') || m.includes('openai')) return 'rgba(22,163,74,0.15)'
  return 'rgba(74,85,104,0.15)'
}

function shortModel(model: string): string {
  const part = model.split('/').pop() ?? model
  const segs = part.split('-')
  return segs.length > 2 ? segs.slice(0, 2).join('-') : part
}

// ── SortableNode ───────────────────────────────────────────

function SortableNode({
  node,
  compositeId,
  index,
}: {
  node: CompositeNode
  compositeId: string
  index: number
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: node.sourceNodeId })

  const annotateCompositeNode = useAppStore((s) => s.annotateCompositeNode)
  const removeCompositeNode = useAppStore((s) => s.removeCompositeNode)
  const [expanded, setExpanded] = useState(false)

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={{ ...nodeCardStyle, ...style }}>
      <div style={nodeHeaderStyle}>
        {/* Drag handle */}
        <span style={dragHandleStyle} {...listeners} {...attributes} title="Drag to reorder">
          ⠿
        </span>

        <span style={nodeIndexStyle}>{index + 1}</span>

        <span style={nodeTitleStyle} onClick={() => setExpanded((o) => !o)}>
          {node.snapshotTitle}
        </span>

        <span
          style={{
            ...sourcePillStyle,
            background: getModelBg(node.sourceModel),
            color: getModelColor(node.sourceModel),
          }}
        >
          {shortModel(node.sourceModel)}
        </span>

        <button
          style={removeButtonStyle}
          onClick={() => removeCompositeNode(compositeId, node.sourceNodeId)}
          title="Remove node"
        >
          ✕
        </button>
      </div>

      {expanded && node.snapshotFullText.trim() && (
        <div style={fullTextStyle}>{node.snapshotFullText}</div>
      )}

      <textarea
        style={annotationStyle}
        value={node.userAnnotation}
        placeholder="Add notes for the synthesis model…"
        onChange={(e) => annotateCompositeNode(compositeId, node.sourceNodeId, e.target.value)}
        rows={2}
      />
    </div>
  )
}

// ── CompositeBuilder ───────────────────────────────────────

export function CompositeBuilder() {
  const activeCompositeId = useAppStore((s) => s.activeCompositeId)
  const composites = useAppStore((s) => s.composites)
  const availableModels = useAppStore((s) => s.availableModels)
  const selectedModel = useAppStore((s) => s.selectedModel)
  const isSynthesizing = useAppStore((s) => s.isSynthesizing)
  const reorderCompositeNode = useAppStore((s) => s.reorderCompositeNode)
  const routeComposite = useAppStore((s) => s.routeComposite)
  const closeRightPanel = useAppStore((s) => s.closeRightPanel)

  const [synthesisModel, setSynthesisModel] = useState(selectedModel)
  const [instructions, setInstructions] = useState('')

  const composite: CompositeOutline | undefined = composites.find((c) => c.id === activeCompositeId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )

  if (!composite) {
    return (
      <div style={emptyStyle}>
        <p style={emptyTextStyle}>No composite active.</p>
      </div>
    )
  }

  const sortedNodes = [...composite.nodes].sort((a, b) => a.position - b.position)

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIndex = sortedNodes.findIndex((n) => n.sourceNodeId === active.id)
    const toIndex = sortedNodes.findIndex((n) => n.sourceNodeId === over.id)
    if (fromIndex !== -1 && toIndex !== -1) {
      reorderCompositeNode(composite!.id, fromIndex, toIndex)
    }
  }

  async function handleGenerate() {
    await routeComposite(composite!.id, synthesisModel, instructions)
  }

  return (
    <div style={panelStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <span style={headerTitleStyle}>Composite</span>
        <span style={nodeCountStyle}>{composite.nodes.length} nodes</span>
        <button style={closeButtonStyle} onClick={closeRightPanel} title="Close">✕</button>
      </div>

      {/* Sortable node list */}
      <div style={nodeListStyle}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={sortedNodes.map((n) => n.sourceNodeId)}
            strategy={verticalListSortingStrategy}
          >
            {sortedNodes.map((node, i) => (
              <SortableNode
                key={node.sourceNodeId}
                node={node}
                compositeId={composite.id}
                index={i}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      {/* Generation controls */}
      <div style={controlsStyle}>
        <div style={controlRowStyle}>
          <label style={labelStyle}>Synthesis model</label>
          <select
            style={selectStyle}
            value={synthesisModel}
            onChange={(e) => setSynthesisModel(e.target.value)}
          >
            {availableModels.length > 0
              ? availableModels.map((m: ModelInfo) => (
                  <option key={m.id} value={m.id}>{m.displayName}</option>
                ))
              : <option value={synthesisModel}>{synthesisModel}</option>
            }
          </select>
        </div>

        <textarea
          style={instructionsStyle}
          value={instructions}
          placeholder="Additional instructions for the synthesis model… (optional)"
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
        />

        <button
          style={generateButtonStyle(isSynthesizing || composite.nodes.length === 0)}
          onClick={handleGenerate}
          disabled={isSynthesizing || composite.nodes.length === 0}
        >
          {isSynthesizing ? 'Synthesizing…' : 'Generate →'}
        </button>
      </div>
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const panelStyle: React.CSSProperties = {
  width: 320,
  height: '100vh',
  background: '#12122a',
  borderLeft: '1px solid #2a2a4a',
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '12px 16px',
  borderBottom: '1px solid #2a2a4a',
  flexShrink: 0,
}

const headerTitleStyle: React.CSSProperties = {
  fontWeight: 600,
  fontSize: 13,
  color: '#a0a0f0',
  flex: 1,
  letterSpacing: '-0.2px',
}

const nodeCountStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#4a4a6a',
}

const closeButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#4a4a6a',
  cursor: 'pointer',
  fontSize: 14,
  padding: '0 2px',
  lineHeight: 1,
}

const nodeListStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  padding: '10px 12px',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
}

const nodeCardStyle: React.CSSProperties = {
  background: '#1a1a3a',
  border: '1px solid #2a2a4a',
  borderRadius: 8,
  overflow: 'hidden',
}

const nodeHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 10px',
}

const dragHandleStyle: React.CSSProperties = {
  color: '#3a3a5a',
  cursor: 'grab',
  fontSize: 14,
  flexShrink: 0,
  userSelect: 'none',
  lineHeight: 1,
}

const nodeIndexStyle: React.CSSProperties = {
  color: '#3a3a5a',
  fontSize: 11,
  fontWeight: 600,
  flexShrink: 0,
  minWidth: 16,
  fontVariantNumeric: 'tabular-nums',
}

const nodeTitleStyle: React.CSSProperties = {
  flex: 1,
  fontSize: 12,
  color: '#c0c0e0',
  lineHeight: 1.4,
  cursor: 'pointer',
  minWidth: 0,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
}

const sourcePillStyle: React.CSSProperties = {
  flexShrink: 0,
  fontSize: 9,
  fontWeight: 700,
  padding: '1px 5px',
  borderRadius: 20,
  letterSpacing: '0.2px',
}

const removeButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#4a4a6a',
  cursor: 'pointer',
  fontSize: 11,
  padding: '0 2px',
  flexShrink: 0,
  lineHeight: 1,
}

const fullTextStyle: React.CSSProperties = {
  padding: '0 10px 8px',
  fontSize: 11,
  color: '#7070a0',
  lineHeight: 1.55,
  borderTop: '1px solid #2a2a4a',
  paddingTop: 8,
  whiteSpace: 'pre-wrap',
  maxHeight: 120,
  overflowY: 'auto',
}

const annotationStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: 'transparent',
  border: 'none',
  borderTop: '1px solid #2a2a4a',
  color: '#8080a0',
  fontSize: 11,
  lineHeight: 1.5,
  padding: '6px 10px',
  resize: 'none',
  outline: 'none',
  fontFamily: 'inherit',
}

const controlsStyle: React.CSSProperties = {
  padding: '12px',
  borderTop: '1px solid #2a2a4a',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  flexShrink: 0,
}

const controlRowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
}

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.7px',
  color: '#4a4a6a',
}

const selectStyle: React.CSSProperties = {
  background: '#1a1a3a',
  border: '1px solid #3a3a5a',
  borderRadius: 6,
  color: '#c0c0e0',
  fontSize: 12,
  padding: '5px 8px',
  outline: 'none',
  cursor: 'pointer',
  width: '100%',
}

const instructionsStyle: React.CSSProperties = {
  background: '#1a1a3a',
  border: '1px solid #2a2a4a',
  borderRadius: 6,
  color: '#8080a0',
  fontSize: 11,
  lineHeight: 1.5,
  padding: '7px 10px',
  resize: 'none',
  outline: 'none',
  fontFamily: 'inherit',
  width: '100%',
  boxSizing: 'border-box',
}

const generateButtonStyle = (disabled: boolean): React.CSSProperties => ({
  background: disabled ? '#2a2a4a' : '#6366f1',
  border: 'none',
  borderRadius: 7,
  color: disabled ? '#4a4a6a' : '#fff',
  fontSize: 13,
  fontWeight: 600,
  padding: '9px 14px',
  cursor: disabled ? 'not-allowed' : 'pointer',
  letterSpacing: '0.1px',
  transition: 'background 150ms',
})

const emptyStyle: React.CSSProperties = {
  width: 320,
  height: '100vh',
  background: '#12122a',
  borderLeft: '1px solid #2a2a4a',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
}

const emptyTextStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 13,
}

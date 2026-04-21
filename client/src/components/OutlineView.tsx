import { memo, useRef, useState } from 'react'
import type { Exchange, OutlineNode } from '@shared/types'
import { useAppStore } from '../store'


// ── Hierarchical numbering ─────────────────────────────────

function buildNumbering(nodes: OutlineNode[]): Map<string, string> {
  const map = new Map<string, string>()
  const childrenByParent = new Map<string | null, OutlineNode[]>()

  for (const node of nodes) {
    const siblings = childrenByParent.get(node.parentId) ?? []
    siblings.push(node)
    childrenByParent.set(node.parentId, siblings)
  }

  for (const siblings of childrenByParent.values()) {
    siblings.sort((a, b) => a.position - b.position)
  }

  function assign(parentId: string | null, prefix: string) {
    const children = childrenByParent.get(parentId) ?? []
    children.forEach((child, i) => {
      const num = prefix ? `${prefix}.${i + 1}` : `${i + 1}`
      map.set(child.id, num)
      assign(child.id, num)
    })
  }

  assign(null, '')
  return map
}

// ── Model colors ───────────────────────────────────────────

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

function shortModelName(model: string): string {
  const part = model.split('/').pop() ?? model
  // e.g. "claude-sonnet-4-5" → "claude", "gpt-4o" → "gpt-4o"
  const segments = part.split('-')
  return segments.length > 2 ? segments.slice(0, 2).join('-') : part
}

// ── ExchangeCard ───────────────────────────────────────────

export function ExchangeCard({
  exchange,
  exchangesAfter,
  cardRef,
}: {
  exchange: Exchange
  exchangesAfter: number
  cardRef?: (el: HTMLDivElement | null) => void
}) {
  const nodes = exchange.outlineResponse.nodes
  const rootNodes = nodes
    .filter((n) => n.parentId === null)
    .sort((a, b) => a.position - b.position)
  const modelLabel = exchange.model.split('/').pop() ?? exchange.model
  const time = new Date(exchange.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  const numbering = buildNumbering(nodes)
  const stageMergeContent = useAppStore((s) => s.stageMergeContent)
  const rewindToExchange = useAppStore((s) => s.rewindToExchange)
  const expandAllNodes = useAppStore((s) => s.expandAllNodes)
  const nodeExpanding = useAppStore((s) => s.nodeExpanding)
  const nodeExpansions = useAppStore((s) => s.nodeExpansions)
  const throttleEnabled = useAppStore((s) => s.throttleEnabled)
  const evaluateOutline = useAppStore((s) => s.evaluateOutline)
  const advisorEvaluating = useAppStore((s) => s.advisorEvaluating)
  const alerts = useAppStore((s) =>
    s.advisorAlerts.filter((a) => a.outlineResponseId === exchange.outlineResponse.id),
  )
  const dismissAdvisorAlerts = useAppStore((s) => s.dismissAdvisorAlerts)
  const activeAdvisors = useAppStore((s) => s.advisors.filter((a) => a.isActive))

  const isAnyExpanding = nodes.some((n) => nodeExpanding[n.id])
  const expandedCount = nodes.filter((n) => nodeExpansions[n.id]).length
  const outlineTokens = exchange.tokenUsage
    ? exchange.tokenUsage.promptTokens + exchange.tokenUsage.completionTokens
    : 0

  const [hovered, setHovered] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const domRef = useRef<HTMLDivElement | null>(null)

  function handleMerge() {
    const content = exchange.outlineResponse.rawResponse.trim()
    if (content) stageMergeContent(content)
  }

  function handleRewindClick() {
    if (exchangesAfter === 0) return
    setConfirming(true)
  }

  function handleConfirm() {
    // Add fade-out class to all subsequent cards, then rewind after animation
    setConfirming(false)
    rewindToExchange(exchange.id)
  }

  return (
    <div
      ref={(el) => {
        domRef.current = el
        cardRef?.(el)
      }}
      style={cardStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setConfirming(false) }}
    >
      <div style={cardHeaderStyle}>
        <span
          style={{
            ...modelPillBaseStyle,
            background: getModelBg(exchange.model),
            color: getModelColor(exchange.model),
          }}
        >
          {modelLabel}
        </span>
        <span style={promptTextStyle}>{exchange.prompt}</span>
        {throttleEnabled && nodes.length > 0 && (
          <button
            style={expandAllBtnStyle(isAnyExpanding)}
            onClick={() => expandAllNodes(exchange.id)}
            disabled={isAnyExpanding}
            title="Expand all nodes"
          >
            {isAnyExpanding ? 'Expanding…' : expandedCount > 0 ? `Expand All (${expandedCount}/${nodes.length})` : 'Expand All'}
          </button>
        )}
        <button style={mergeButtonStyle} onClick={handleMerge} title="Merge into master context">
          Merge →
        </button>
        <span style={cardTimeStyle}>{time}</span>

        {/* Evaluate button */}
        {activeAdvisors.length > 0 && (hovered || confirming) && !confirming && (
          <button
            style={evaluateBtnStyle(advisorEvaluating)}
            onClick={() => evaluateOutline(exchange.outlineResponse.id)}
            disabled={advisorEvaluating}
            title="Run advisors on this outline"
          >
            {advisorEvaluating ? '⟳' : '⚑ Advise'}
          </button>
        )}

        {/* Rewind button — visible on hover when there are later exchanges */}
        {exchangesAfter > 0 && (hovered || confirming) && !confirming && (
          <button style={rewindButtonStyle} onClick={handleRewindClick} title="Rewind to here">
            ↩ Rewind
          </button>
        )}
      </div>

      {/* Confirmation banner */}
      {confirming && (
        <div style={confirmBannerStyle}>
          <span style={confirmTextStyle}>
            Remove {exchangesAfter} exchange{exchangesAfter !== 1 ? 's' : ''} after this?
          </span>
          <button style={confirmYesStyle} onClick={handleConfirm}>Remove</button>
          <button style={confirmNoStyle} onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      )}

      {/* Advisor alerts */}
      {alerts.length > 0 && (
        <div style={alertsBannerStyle}>
          <div style={alertsHeaderStyle}>
            <span style={alertsLabelStyle}>
              {alerts.length} advisor alert{alerts.length !== 1 ? 's' : ''}
            </span>
            <button style={dismissAlertsStyle} onClick={() => dismissAdvisorAlerts(exchange.outlineResponse.id)}>
              Dismiss all
            </button>
          </div>
          {alerts.map((alert, i) => (
            <div key={i} style={alertRowStyle(alert.severity)}>
              <span style={alertDotStyle(alert.severity)}>●</span>
              <span style={alertTextStyle}>
                <strong style={{ color: '#c0c0e0' }}>{alert.advisorName}:</strong> {alert.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {exchange.outlineResponse.status === 'error' && (
        <div style={extractionErrorStyle}>
          Outline extraction failed — showing raw response
        </div>
      )}

      <div style={nodesContainerStyle}>
        {rootNodes.map((node) => (
          <NodeRow
            key={node.id}
            node={node}
            allNodes={nodes}
            numbering={numbering}
            outlineResponseId={exchange.outlineResponse.id}
            depth={0}
            originalPrompt={exchange.prompt}
          />
        ))}
      </div>

      <div style={cardFooterStyle}>
        {exchange.tokenUsage.estimatedCost > 0 && (
          <span style={metaStyle}>
            ${exchange.tokenUsage.estimatedCost.toFixed(4)} ·{' '}
            {throttleEnabled ? `Outline: ${outlineTokens} tokens` : `${outlineTokens} tokens`}
            {expandedCount > 0 && ` · ${expandedCount} section${expandedCount !== 1 ? 's' : ''} expanded`}
          </span>
        )}
        <span style={metaStyle}>{nodes.length} node{nodes.length !== 1 ? 's' : ''}</span>
      </div>
    </div>
  )
}

// ── NodeRow ────────────────────────────────────────────────

interface NodeRowProps {
  node: OutlineNode
  allNodes: OutlineNode[]
  numbering: Map<string, string>
  outlineResponseId: string
  depth: number
  originalPrompt?: string
}

const NodeRow = memo(function NodeRow({
  node,
  allNodes,
  numbering,
  outlineResponseId,
  depth,
  originalPrompt,
}: NodeRowProps) {
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)

  const isSelected = useAppStore(
    (state) =>
      state.selectedNodes.some(
        (sn) => sn.outlineResponseId === outlineResponseId && sn.nodeId === node.id,
      ),
  )
  const selectNode = useAppStore((s) => s.selectNode)
  const deselectNode = useAppStore((s) => s.deselectNode)
  const expandNode = useAppStore((s) => s.expandNode)
  const expandedText = useAppStore((s) => s.nodeExpansions[node.id])
  const isExpanding = useAppStore((s) => !!s.nodeExpanding[node.id])
  const openSidebarQuery = useAppStore((s) => s.openSidebarQuery)
  const advisorAlerts = useAppStore((s) =>
    s.advisorAlerts.filter((a) => a.outlineResponseId === outlineResponseId),
  )

  const children = allNodes
    .filter((n) => n.parentId === node.id)
    .sort((a, b) => a.position - b.position)
  const hasChildren = children.length > 0
  const displayText = expandedText ?? node.fullText
  const hasFullText = displayText.trim().length > 0 && displayText.trim() !== node.title.trim()
  const expandable = hasChildren || hasFullText
  const num = numbering.get(node.id) ?? ''

  // Node is throttled (summary only) if fullText is short and no expansion yet
  const isThrottled = !expandedText && node.fullText.trim().length < 200 && !hasChildren

  function handleCheckClick(e: React.MouseEvent) {
    e.stopPropagation()
    if (isSelected) deselectNode(outlineResponseId, node.id)
    else selectNode(outlineResponseId, node.id)
  }

  function handleExpand(e: React.MouseEvent) {
    e.stopPropagation()
    expandNode(node.id, node.title, node.fullText, originalPrompt ?? '', node.sourceModel)
  }

  function handleQuery(e: React.MouseEvent) {
    e.stopPropagation()
    openSidebarQuery(node.id, node.title, displayText || node.fullText, outlineResponseId)
  }

  return (
    <div>
      <div
        style={nodeRowStyle(depth, isSelected)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => expandable && setOpen((o) => !o)}
      >
        {/* Hover checkbox */}
        <div
          style={checkboxWrapStyle(hovered || isSelected)}
          onClick={handleCheckClick}
          title={isSelected ? 'Deselect node' : 'Select node for composite'}
        >
          <div style={checkboxStyle(isSelected)}>
            {isSelected && <span style={checkmarkStyle}>✓</span>}
          </div>
        </div>

        {/* Expand/collapse chevron */}
        <span style={chevronStyle(expandable)}>
          {open ? '▾' : '▸'}
        </span>

        {/* Hierarchical number */}
        <span style={numStyle}>{num}</span>

        {/* Title + inline preview */}
        <span style={titleWrapStyle}>
          <span style={nodeTitleStyle}>{node.title}</span>
          {!open && hasFullText && (
            <span style={previewStyle}>
              {displayText.trim().slice(0, 90).replace(/\n/g, ' ')}
              {displayText.trim().length > 90 ? '…' : ''}
            </span>
          )}
        </span>

        {/* Expand button for throttled nodes */}
        {isThrottled && (hovered || isExpanding) && (
          <button
            style={expandNodeBtnStyle(isExpanding)}
            onClick={handleExpand}
            disabled={isExpanding}
            title="Expand this section"
          >
            {isExpanding ? '…' : '+ Expand'}
          </button>
        )}

        {/* Query button */}
        {hovered && (
          <button
            style={queryNodeBtnStyle}
            onClick={handleQuery}
            title="Query this section"
          >
            ?
          </button>
        )}

        {/* Source model color pill */}
        <span
          style={{
            ...sourceModelPillBase,
            background: getModelBg(node.sourceModel),
            color: getModelColor(node.sourceModel),
          }}
        >
          {shortModelName(node.sourceModel)}
        </span>
      </div>

      {open && (
        <div>
          {hasFullText && (
            <div style={fullTextStyle(depth)}>{displayText}</div>
          )}
          {hasChildren && (
            <div style={childrenGutterStyle(depth)}>
              {children.map((child) => (
                <NodeRow
                  key={child.id}
                  node={child}
                  allNodes={allNodes}
                  numbering={numbering}
                  outlineResponseId={outlineResponseId}
                  depth={depth + 1}
                  originalPrompt={originalPrompt}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
})

// ── SelectionBar ───────────────────────────────────────────

export function SelectionBar() {
  const selectedNodes = useAppStore((s) => s.selectedNodes)
  const exchanges = useAppStore((s) => s.exchanges)
  const clearSelection = useAppStore((s) => s.clearSelection)
  const createComposite = useAppStore((s) => s.createComposite)

  if (selectedNodes.length === 0) return null

  const modelSet = new Set<string>()
  for (const sn of selectedNodes) {
    const ex = exchanges.find((e) => e.outlineResponse.id === sn.outlineResponseId)
    if (ex) modelSet.add(ex.model)
  }

  const n = selectedNodes.length
  const m = modelSet.size

  return (
    <div style={selectionBarStyle}>
      <span style={selectionCountStyle}>
        {n} node{n !== 1 ? 's' : ''} from {m} model{m !== 1 ? 's' : ''}
      </span>
      <div style={selectionActionsStyle}>
        <button style={combineButtonStyle} onClick={() => createComposite(selectedNodes)}>Combine</button>
        <button style={clearButtonStyle} onClick={clearSelection}>Clear</button>
      </div>
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const INDENT = 20
const BASE_PADDING = 14

const cardStyle: React.CSSProperties = {
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 10,
  overflow: 'hidden',
}

const cardHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 10,
  padding: '12px 16px',
  borderBottom: '1px solid #2a2a4a',
}

const modelPillBaseStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 20,
  flexShrink: 0,
  letterSpacing: '0.3px',
}

const promptTextStyle: React.CSSProperties = {
  flex: 1,
  color: '#c0c0e0',
  fontSize: 13,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const cardTimeStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 11,
  flexShrink: 0,
}

const mergeButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #2a2a4a',
  borderRadius: 5,
  color: '#5050a0',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 7px',
  cursor: 'pointer',
  flexShrink: 0,
  letterSpacing: '0.2px',
}

const rewindButtonStyle: React.CSSProperties = {
  background: 'rgba(251,191,36,0.1)',
  border: '1px solid rgba(251,191,36,0.25)',
  borderRadius: 5,
  color: '#d4a017',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 7px',
  cursor: 'pointer',
  flexShrink: 0,
  letterSpacing: '0.2px',
}

const confirmBannerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '7px 16px',
  background: 'rgba(251,191,36,0.07)',
  borderBottom: '1px solid rgba(251,191,36,0.15)',
}

const confirmTextStyle: React.CSSProperties = {
  flex: 1,
  fontSize: 12,
  color: '#a08030',
}

const confirmYesStyle: React.CSSProperties = {
  background: '#c0392b',
  border: 'none',
  borderRadius: 5,
  color: '#fff',
  fontSize: 11,
  fontWeight: 600,
  padding: '3px 10px',
  cursor: 'pointer',
}

const confirmNoStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #3a3a5a',
  borderRadius: 5,
  color: '#6060a0',
  fontSize: 11,
  padding: '3px 10px',
  cursor: 'pointer',
}

const extractionErrorStyle: React.CSSProperties = {
  padding: '6px 16px',
  background: '#2a1a1a',
  color: '#a06060',
  fontSize: 12,
}

const nodesContainerStyle: React.CSSProperties = {
  padding: '6px 0',
}

const nodeRowStyle = (depth: number, selected: boolean): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 5,
  paddingTop: 3,
  paddingBottom: 3,
  paddingRight: 12,
  paddingLeft: BASE_PADDING + depth * INDENT,
  cursor: 'pointer',
  borderRadius: 4,
  background: selected ? 'rgba(99,102,241,0.10)' : 'transparent',
  transition: 'background 150ms',
  userSelect: 'none',
})

const checkboxWrapStyle = (visible: boolean): React.CSSProperties => ({
  flexShrink: 0,
  opacity: visible ? 1 : 0,
  transition: 'opacity 150ms',
  cursor: 'pointer',
  marginTop: 2,
})

const checkboxStyle = (checked: boolean): React.CSSProperties => ({
  width: 13,
  height: 13,
  border: `1px solid ${checked ? '#6366f1' : '#4a4a6a'}`,
  borderRadius: 3,
  background: checked ? '#6366f1' : 'transparent',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'background 150ms, border-color 150ms',
})

const checkmarkStyle: React.CSSProperties = {
  color: '#fff',
  fontSize: 9,
  lineHeight: 1,
  fontWeight: 700,
}

const chevronStyle = (hasContent: boolean): React.CSSProperties => ({
  color: hasContent ? '#4a4a8a' : 'transparent',
  flexShrink: 0,
  fontSize: 11,
  marginTop: 3,
  width: 12,
})

const numStyle: React.CSSProperties = {
  color: '#3a3a5a',
  fontSize: 11,
  fontWeight: 500,
  flexShrink: 0,
  minWidth: 28,
  marginTop: 2,
  fontVariantNumeric: 'tabular-nums',
}

const titleWrapStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
}

const nodeTitleStyle: React.CSSProperties = {
  color: '#c0c0e0',
  fontSize: 13,
  lineHeight: 1.45,
  display: 'block',
}

const previewStyle: React.CSSProperties = {
  display: 'block',
  color: '#5a5a7a',
  fontSize: 12,
  lineHeight: 1.4,
  marginTop: 1,
}

const sourceModelPillBase: React.CSSProperties = {
  flexShrink: 0,
  fontSize: 10,
  fontWeight: 600,
  padding: '1px 6px',
  borderRadius: 20,
  letterSpacing: '0.2px',
  marginTop: 3,
  alignSelf: 'flex-start',
}

const fullTextStyle = (depth: number): React.CSSProperties => ({
  paddingTop: 4,
  paddingBottom: 8,
  paddingLeft: BASE_PADDING + depth * INDENT + 50,
  paddingRight: 20,
  color: '#b0b0b0',
  fontSize: 13,
  lineHeight: 1.65,
  whiteSpace: 'pre-wrap',
})

const childrenGutterStyle = (depth: number): React.CSSProperties => ({
  borderLeft: '1px solid #2a2a4a',
  marginLeft: BASE_PADDING + depth * INDENT + 26,
})

const cardFooterStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '7px 16px',
  borderTop: '1px solid #2a2a4a',
}

const metaStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 11,
}

const selectionBarStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  background: '#1a1a3a',
  borderTop: '1px solid #3a3a6a',
  padding: '8px 20px',
  gap: 12,
  flexShrink: 0,
}

const selectionCountStyle: React.CSSProperties = {
  color: '#a0a0c0',
  fontSize: 13,
}

const selectionActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 8,
}

const combineButtonStyle: React.CSSProperties = {
  background: '#6366f1',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
  padding: '5px 14px',
  cursor: 'pointer',
  letterSpacing: '0.2px',
}

const clearButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #3a3a5a',
  borderRadius: 6,
  color: '#8080a0',
  fontSize: 12,
  padding: '5px 12px',
  cursor: 'pointer',
}

const expandNodeBtnStyle = (loading: boolean): React.CSSProperties => ({
  background: loading ? 'transparent' : 'rgba(99,102,241,0.1)',
  border: '1px solid rgba(99,102,241,0.25)',
  borderRadius: 4,
  color: loading ? '#4a4a6a' : '#8080d0',
  fontSize: 10,
  fontWeight: 600,
  padding: '1px 7px',
  cursor: loading ? 'default' : 'pointer',
  flexShrink: 0,
  letterSpacing: '0.2px',
  transition: 'all 150ms',
})

const expandAllBtnStyle = (loading: boolean): React.CSSProperties => ({
  background: loading ? 'transparent' : 'rgba(99,102,241,0.08)',
  border: '1px solid rgba(99,102,241,0.2)',
  borderRadius: 5,
  color: loading ? '#4a4a6a' : '#7070c0',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 8px',
  cursor: loading ? 'default' : 'pointer',
  flexShrink: 0,
  letterSpacing: '0.2px',
})

const queryNodeBtnStyle: React.CSSProperties = {
  background: 'rgba(99,102,241,0.08)',
  border: '1px solid rgba(99,102,241,0.2)',
  borderRadius: 4,
  color: '#7070c0',
  fontSize: 10,
  fontWeight: 700,
  width: 18,
  height: 18,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  flexShrink: 0,
  padding: 0,
}

const evaluateBtnStyle = (loading: boolean): React.CSSProperties => ({
  background: 'transparent',
  border: '1px solid #2a2a4a',
  borderRadius: 5,
  color: loading ? '#4a4a6a' : '#7070a0',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 7px',
  cursor: loading ? 'default' : 'pointer',
  flexShrink: 0,
})

const alertsBannerStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: 'rgba(251,191,36,0.04)',
  borderBottom: '1px solid rgba(251,191,36,0.12)',
}

const alertsHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 6,
}

const alertsLabelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: '#7a6a30',
}

const dismissAlertsStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#5a4a20',
  fontSize: 10,
  cursor: 'pointer',
  padding: 0,
}

const alertRowStyle = (severity: 'info' | 'warning' | 'critical'): React.CSSProperties => ({
  display: 'flex',
  gap: 6,
  alignItems: 'flex-start',
  marginBottom: 4,
})

const alertDotStyle = (severity: 'info' | 'warning' | 'critical'): React.CSSProperties => ({
  fontSize: 8,
  flexShrink: 0,
  marginTop: 3,
  color: severity === 'critical' ? '#e05050' : severity === 'warning' ? '#d4a017' : '#5080c0',
})

const alertTextStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#8080a0',
  lineHeight: 1.4,
}

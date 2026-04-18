import { useState } from 'react'
import type { Exchange, OutlineNode } from '@shared/types'
import { useAppStore } from './store'
import { PromptInput } from './components/PromptInput'

// ── App shell ──────────────────────────────────────────────

export default function App() {
  const { projects, activeProjectId, exchanges, error, dismissError, createProject, setActiveProject } =
    useAppStore()

  return (
    <div style={shellStyle}>
      <Sidebar
        projects={projects}
        activeProjectId={activeProjectId}
        onCreateProject={() => createProject('Untitled Project', '')}
        onSelectProject={setActiveProject}
      />

      <div style={centerStyle}>
        {error && (
          <div style={errorBannerStyle}>
            <span>{error}</span>
            <button onClick={dismissError} style={errorDismissStyle}>✕</button>
          </div>
        )}

        <div style={feedStyle}>
          {exchanges.length === 0 ? (
            <EmptyState />
          ) : (
            exchanges.map((ex) => <ExchangeCard key={ex.id} exchange={ex} />)
          )}
        </div>

        <PromptInput />
      </div>

      {/* Right panel — placeholder for CompositeBuilder (Day 4) */}
      <div style={rightPanelStyle} />
    </div>
  )
}

// ── Sidebar ────────────────────────────────────────────────

function Sidebar({
  projects,
  activeProjectId,
  onCreateProject,
  onSelectProject,
}: {
  projects: ReturnType<typeof useAppStore>['projects']
  activeProjectId: string | null
  onCreateProject: () => void
  onSelectProject: (id: string) => void
}) {
  return (
    <aside style={sidebarStyle}>
      <div style={sidebarHeaderStyle}>
        <span style={logoStyle}>Socratic Loom</span>
      </div>

      <div style={sidebarSectionStyle}>
        <div style={sectionLabelStyle}>Projects</div>
        {projects.map((p) => (
          <button
            key={p.id}
            onClick={() => onSelectProject(p.id)}
            style={projectItemStyle(p.id === activeProjectId)}
          >
            {p.name}
          </button>
        ))}
        <button onClick={onCreateProject} style={newProjectBtnStyle}>
          + New project
        </button>
      </div>
    </aside>
  )
}

// ── Exchange card ──────────────────────────────────────────

function ExchangeCard({ exchange }: { exchange: Exchange }) {
  const nodes = exchange.outlineResponse.nodes
  const rootNodes = nodes.filter((n) => n.parentId === null)
  const modelLabel = exchange.model.split('/').pop() ?? exchange.model
  const time = new Date(exchange.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div style={cardStyle}>
      <div style={cardHeaderStyle}>
        <span style={modelPillStyle}>{modelLabel}</span>
        <span style={promptTextStyle}>{exchange.prompt}</span>
        <span style={cardTimeStyle}>{time}</span>
      </div>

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
            depth={0}
          />
        ))}
      </div>

      <div style={cardFooterStyle}>
        {exchange.tokenUsage.estimatedCost > 0 && (
          <span style={costStyle}>
            ${exchange.tokenUsage.estimatedCost.toFixed(4)} ·{' '}
            {exchange.tokenUsage.promptTokens + exchange.tokenUsage.completionTokens} tokens
          </span>
        )}
        <span style={nodeCountStyle}>{nodes.length} nodes</span>
      </div>
    </div>
  )
}

// ── Node row ───────────────────────────────────────────────

function NodeRow({
  node,
  allNodes,
  depth,
}: {
  node: OutlineNode
  allNodes: OutlineNode[]
  depth: number
}) {
  const [open, setOpen] = useState(false)
  const children = allNodes.filter((n) => n.parentId === node.id)
  const hasChildren = children.length > 0
  const hasFullText = node.fullText.trim() !== node.title.trim()

  return (
    <div>
      <div
        style={nodeRowStyle(depth)}
        onClick={() => (hasChildren || hasFullText) && setOpen((o) => !o)}
      >
        <span style={nodeChevronStyle(hasChildren || hasFullText)}>
          {open ? '▾' : '▸'}
        </span>
        <span>
          <span style={nodeTitleStyle}>{node.title}</span>
          {!open && hasFullText && (
            <span style={nodePreviewStyle}>
              {node.fullText.trim().slice(0, 90).replace(/\n/g, ' ')}
              {node.fullText.trim().length > 90 ? '…' : ''}
            </span>
          )}
        </span>
      </div>

      {open && (
        <>
          {hasFullText && (
            <div style={nodeFullTextStyle(depth)}>{node.fullText}</div>
          )}
          {children.map((child) => (
            <NodeRow key={child.id} node={child} allNodes={allNodes} depth={depth + 1} />
          ))}
        </>
      )}
    </div>
  )
}

// ── Empty state ────────────────────────────────────────────

function EmptyState() {
  return (
    <div style={emptyStateStyle}>
      <div style={emptyIconStyle}>⬡</div>
      <p style={emptyTitleStyle}>Start a conversation</p>
      <p style={emptySubStyle}>
        Your prompts return structured outlines — not walls of text.
        <br />
        Select nodes across models to build composites.
      </p>
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const shellStyle: React.CSSProperties = {
  display: 'flex',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
}

const sidebarStyle: React.CSSProperties = {
  width: 250,
  flexShrink: 0,
  background: '#12122a',
  borderRight: '1px solid #2a2a4a',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
}

const sidebarHeaderStyle: React.CSSProperties = {
  padding: '16px',
  borderBottom: '1px solid #2a2a4a',
}

const logoStyle: React.CSSProperties = {
  fontWeight: 600,
  fontSize: 15,
  color: '#a0a0f0',
  letterSpacing: '-0.3px',
}

const sidebarSectionStyle: React.CSSProperties = {
  padding: '12px 8px',
  flex: 1,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
}

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.8px',
  color: '#4a4a6a',
  padding: '0 8px',
  marginBottom: 4,
}

const projectItemStyle = (active: boolean): React.CSSProperties => ({
  width: '100%',
  textAlign: 'left',
  background: active ? '#1e1e40' : 'transparent',
  border: 'none',
  borderRadius: 6,
  color: active ? '#c0c0f0' : '#8080a0',
  padding: '6px 8px',
  fontSize: 13,
  cursor: 'pointer',
})

const newProjectBtnStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  background: 'transparent',
  border: '1px dashed #2a2a4a',
  borderRadius: 6,
  color: '#4a4a6a',
  padding: '6px 8px',
  fontSize: 13,
  cursor: 'pointer',
  marginTop: 4,
}

const centerStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  minWidth: 0,
}

const feedStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
}

const rightPanelStyle: React.CSSProperties = {
  width: 0,
  flexShrink: 0,
}

const errorBannerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  background: '#3a1a1a',
  borderBottom: '1px solid #6a2a2a',
  color: '#f08080',
  padding: '8px 16px',
  fontSize: 13,
  gap: 8,
}

const errorDismissStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'inherit',
  opacity: 0.6,
  padding: '0 4px',
  cursor: 'pointer',
}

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

const modelPillStyle: React.CSSProperties = {
  background: '#1e1e50',
  color: '#8080f0',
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

const extractionErrorStyle: React.CSSProperties = {
  padding: '6px 16px',
  background: '#2a1a1a',
  color: '#a06060',
  fontSize: 12,
}

const nodesContainerStyle: React.CSSProperties = {
  padding: '8px 0',
}

const nodeRowStyle = (depth: number): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 6,
  padding: `4px 16px 4px ${16 + depth * 20}px`,
  cursor: 'pointer',
  borderRadius: 4,
  transition: 'background 0.1s',
})

const nodeChevronStyle = (hasContent: boolean): React.CSSProperties => ({
  color: hasContent ? '#4a4a8a' : 'transparent',
  flexShrink: 0,
  fontSize: 12,
  marginTop: 2,
  userSelect: 'none',
})

const nodeTitleStyle: React.CSSProperties = {
  color: '#c0c0e0',
  fontSize: 13,
  lineHeight: 1.4,
}

const nodePreviewStyle: React.CSSProperties = {
  display: 'block',
  color: '#5a5a7a',
  fontSize: 12,
  lineHeight: 1.4,
  marginTop: 1,
}

const nodeFullTextStyle = (depth: number): React.CSSProperties => ({
  padding: `4px 16px 8px ${16 + depth * 20 + 22}px`,
  color: '#8888a8',
  fontSize: 13,
  lineHeight: 1.6,
  whiteSpace: 'pre-wrap',
})

const cardFooterStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '8px 16px',
  borderTop: '1px solid #2a2a4a',
  gap: 12,
}

const costStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 11,
}

const nodeCountStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 11,
}

const emptyStateStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  color: '#4a4a6a',
  textAlign: 'center',
  padding: 40,
}

const emptyIconStyle: React.CSSProperties = {
  fontSize: 48,
  opacity: 0.3,
}

const emptyTitleStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 500,
  color: '#6a6a8a',
}

const emptySubStyle: React.CSSProperties = {
  fontSize: 13,
  lineHeight: 1.6,
  maxWidth: 360,
}

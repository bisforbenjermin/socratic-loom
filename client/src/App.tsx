import { useCallback, useEffect, useRef } from 'react'
import type { Project } from '@shared/types'
import { useAppStore } from './store'
import { PromptInput } from './components/PromptInput'
import { ExchangeCard, SelectionBar } from './components/OutlineView'
import { CompositeBuilder } from './components/CompositeBuilder'
import { MasterContext } from './components/MasterContext'
import { SessionTimeline } from './components/SessionTimeline'
import { StreamingCard } from './components/StreamingCard'
import { SidebarQuery } from './components/SidebarQuery'
import { AdvisorPanel } from './components/AdvisorPanel'

// ── App shell ──────────────────────────────────────────────

export default function App() {
  const {
    projects, activeProjectId, exchanges, error, dismissError,
    createProject, setActiveProject, rightPanelOpen, rightPanelTab,
    openContextPanel, closeRightPanel,
  } = useAppStore()
  const feedRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const streamingExchange = useAppStore((s) => s.streamingExchange)

  // Scroll to bottom on new exchange or streaming start
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight
    }
  }, [exchanges.length, !!streamingExchange])

  const scrollToExchange = useCallback((id: string) => {
    const el = cardRefs.current.get(id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  return (
    <div style={shellStyle}>
      <Sidebar
        projects={projects}
        activeProjectId={activeProjectId}
        onCreateProject={() => createProject('Untitled Project', '')}
        onSelectProject={setActiveProject}
        onOpenContext={openContextPanel}
      />

      <div style={centerStyle}>
        {error && (
          <div style={errorBannerStyle}>
            <span>{error}</span>
            <button onClick={dismissError} style={errorDismissStyle}>✕</button>
          </div>
        )}

        <div style={centerBodyStyle}>
          <SessionTimeline
            exchanges={exchanges}
            lastIndex={exchanges.length - 1}
            onScrollTo={scrollToExchange}
          />

          <div ref={feedRef} style={feedStyle}>
            {exchanges.length === 0 ? (
              <EmptyState />
            ) : (
              exchanges.map((ex, i) => (
                <ExchangeCard
                  key={ex.id}
                  exchange={ex}
                  exchangesAfter={exchanges.length - 1 - i}
                  cardRef={(el) => {
                    if (el) cardRefs.current.set(ex.id, el)
                    else cardRefs.current.delete(ex.id)
                  }}
                />
              ))
            )}
            <StreamingCard />
          </div>
        </div>

        <div style={bottomBarStyle}>
          <SelectionBar />
          <PromptInput />
        </div>
      </div>

      {rightPanelOpen && (
        <RightPanel tab={rightPanelTab} onClose={closeRightPanel} onOpenContext={openContextPanel} />
      )}
    </div>
  )
}

// ── Right panel (tabbed: Composite | Context) ─────────────

function RightPanel({
  tab,
  onClose,
  onOpenContext,
}: {
  tab: 'composite' | 'context' | 'query' | 'advisors'
  onClose: () => void
  onOpenContext: () => void
}) {
  const activeCompositeId = useAppStore((s) => s.activeCompositeId)
  const advisorEvaluating = useAppStore((s) => s.advisorEvaluating)

  return (
    <div style={rightPanelWrapStyle}>
      {/* Tab bar */}
      <div style={tabBarStyle}>
        <button
          style={tabStyle(tab === 'composite')}
          onClick={() => useAppStore.setState({ rightPanelTab: 'composite' })}
          disabled={!activeCompositeId}
        >
          Composite
        </button>
        <button
          style={tabStyle(tab === 'context')}
          onClick={onOpenContext}
        >
          Context
        </button>
        <button
          style={tabStyle(tab === 'query')}
          onClick={() => useAppStore.setState({ rightPanelTab: 'query' })}
        >
          Query
        </button>
        <button
          style={tabStyle(tab === 'advisors')}
          onClick={() => useAppStore.setState({ rightPanelTab: 'advisors' })}
        >
          {advisorEvaluating ? '⟳ Advisors' : 'Advisors'}
        </button>
        <div style={{ flex: 1 }} />
        <button style={tabCloseStyle} onClick={onClose}>✕</button>
      </div>

      {/* Panel content */}
      {tab === 'composite' && <CompositeBuilder hideHeader />}
      {tab === 'context' && <MasterContext />}
      {tab === 'query' && <SidebarQuery />}
      {tab === 'advisors' && <AdvisorPanel />}
    </div>
  )
}

// ── Sidebar ────────────────────────────────────────────────

function Sidebar({
  projects,
  activeProjectId,
  onCreateProject,
  onSelectProject,
  onOpenContext,
}: {
  projects: Project[]
  activeProjectId: string | null
  onCreateProject: () => void
  onSelectProject: (id: string) => void
  onOpenContext: () => void
}) {
  const masterContext = useAppStore((s) => s.masterContext)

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

      <div style={sidebarBottomStyle}>
        <button onClick={onOpenContext} style={contextSidebarBtnStyle}>
          {masterContext?.content.trim()
            ? `Context v${masterContext.displayVersion}`
            : 'Set context'}
        </button>
      </div>
    </aside>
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
  width: '100vw',
  height: '100vh',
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
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  height: '100vh',
  overflow: 'hidden',
}

const centerBodyStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'row',
  minHeight: 0,
  overflow: 'hidden',
}

const feedStyle: React.CSSProperties = {
  flex: 1,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  paddingBottom: 8,
  overflowY: 'auto',
}

const bottomBarStyle: React.CSSProperties = {
  position: 'sticky',
  bottom: 0,
  background: '#1a1a2e',
  zIndex: 10,
}

const rightPanelWrapStyle: React.CSSProperties = {
  width: 320,
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  height: '100vh',
  background: '#12122a',
  borderLeft: '1px solid #2a2a4a',
}

const tabBarStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  borderBottom: '1px solid #2a2a4a',
  flexShrink: 0,
  padding: '0 4px',
}

const tabStyle = (active: boolean): React.CSSProperties => ({
  background: 'none',
  border: 'none',
  borderBottom: `2px solid ${active ? '#6366f1' : 'transparent'}`,
  color: active ? '#a0a0f0' : '#4a4a6a',
  fontSize: 12,
  fontWeight: active ? 600 : 400,
  padding: '10px 12px 8px',
  cursor: 'pointer',
  transition: 'color 150ms',
})

const tabCloseStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#4a4a6a',
  cursor: 'pointer',
  fontSize: 14,
  padding: '4px 8px',
  lineHeight: 1,
}

const sidebarBottomStyle: React.CSSProperties = {
  padding: '8px',
  borderTop: '1px solid #2a2a4a',
  flexShrink: 0,
}

const contextSidebarBtnStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  background: 'rgba(99,102,241,0.08)',
  border: '1px solid rgba(99,102,241,0.2)',
  borderRadius: 6,
  color: '#7070c0',
  padding: '6px 8px',
  fontSize: 12,
  cursor: 'pointer',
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

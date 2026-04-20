import { useEffect, useRef } from 'react'
import type { Project } from '@shared/types'
import { useAppStore } from './store'
import { PromptInput } from './components/PromptInput'
import { ExchangeCard, SelectionBar } from './components/OutlineView'

// ── App shell ──────────────────────────────────────────────

export default function App() {
  const { projects, activeProjectId, exchanges, error, dismissError, createProject, setActiveProject } =
    useAppStore()
  const feedRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom whenever a new exchange is added
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight
    }
  }, [exchanges.length])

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

        <div ref={feedRef} style={feedStyle}>
          {exchanges.length === 0 ? (
            <EmptyState />
          ) : (
            exchanges.map((ex) => <ExchangeCard key={ex.id} exchange={ex} />)
          )}
        </div>

        <div style={bottomBarStyle}>
          <SelectionBar />
          <PromptInput />
        </div>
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
  projects: Project[]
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
  overflowY: 'auto',
}

const feedStyle: React.CSSProperties = {
  flex: 1,
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  paddingBottom: 8,
}

const bottomBarStyle: React.CSSProperties = {
  position: 'sticky',
  bottom: 0,
  background: '#1a1a2e',
  zIndex: 10,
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

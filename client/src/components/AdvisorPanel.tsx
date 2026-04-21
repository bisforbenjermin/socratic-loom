import { useState } from 'react'
import type { Advisor } from '@shared/types'
import { useAppStore } from '../store'

export function AdvisorPanel() {
  const advisors = useAppStore((s) => s.advisors)
  const toggleAdvisor = useAppStore((s) => s.toggleAdvisor)
  const removeAdvisor = useAppStore((s) => s.removeAdvisor)
  const addAdvisor = useAppStore((s) => s.addAdvisor)

  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newConstraints, setNewConstraints] = useState('')

  function handleCreate() {
    if (!newName.trim()) return
    const constraints = newConstraints
      .split('\n')
      .map((c) => c.trim())
      .filter(Boolean)
    addAdvisor({
      name: newName.trim(),
      description: newDesc.trim(),
      systemPrompt: `You are ${newName.trim()}. Evaluate AI responses against the provided constraints.`,
      constraints,
      sensitivity: 'medium',
      model: 'anthropic/claude-haiku-4-5',
      isActive: true,
    })
    setNewName('')
    setNewDesc('')
    setNewConstraints('')
    setCreating(false)
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <span style={titleStyle}>Advisors</span>
        <button style={addBtnStyle} onClick={() => setCreating((v) => !v)}>
          {creating ? 'Cancel' : '+ New'}
        </button>
      </div>

      {creating && (
        <div style={createFormStyle}>
          <input
            style={inputStyle}
            placeholder="Advisor name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            style={inputStyle}
            placeholder="Description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <textarea
            style={constraintsInputStyle}
            placeholder="Constraints — one per line"
            value={newConstraints}
            onChange={(e) => setNewConstraints(e.target.value)}
            rows={4}
          />
          <button style={createBtnStyle} onClick={handleCreate} disabled={!newName.trim()}>
            Create
          </button>
        </div>
      )}

      <div style={listStyle}>
        {advisors.map((advisor) => (
          <AdvisorRow
            key={advisor.id}
            advisor={advisor}
            onToggle={() => toggleAdvisor(advisor.id)}
            onRemove={() => removeAdvisor(advisor.id)}
          />
        ))}
        {advisors.length === 0 && (
          <p style={emptyStyle}>No advisors yet. Create one above.</p>
        )}
      </div>
    </div>
  )
}

function AdvisorRow({
  advisor,
  onToggle,
  onRemove,
}: {
  advisor: Advisor
  onToggle: () => void
  onRemove: () => void
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div style={rowStyle(advisor.isActive)}>
      <div style={rowHeaderStyle}>
        <button
          style={toggleBtnStyle(advisor.isActive)}
          onClick={onToggle}
          title={advisor.isActive ? 'Deactivate' : 'Activate'}
        >
          {advisor.isActive ? '●' : '○'}
        </button>
        <span style={advisorNameStyle(advisor.isActive)}>{advisor.name}</span>
        <button
          style={expandChevStyle}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? '▾' : '▸'}
        </button>
        <button style={removeBtnStyle} onClick={onRemove} title="Remove advisor">✕</button>
      </div>

      {advisor.description && (
        <p style={advisorDescStyle}>{advisor.description}</p>
      )}

      {expanded && (
        <div style={constraintsStyle}>
          {advisor.constraints.map((c, i) => (
            <p key={i} style={constraintItemStyle}>· {c}</p>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const containerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  overflow: 'hidden',
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '12px 16px 10px',
  borderBottom: '1px solid #2a2a4a',
  flexShrink: 0,
}

const titleStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: '#8080c0',
  textTransform: 'uppercase',
  letterSpacing: '0.8px',
}

const addBtnStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #2a2a4a',
  borderRadius: 5,
  color: '#6060a0',
  fontSize: 11,
  padding: '2px 8px',
  cursor: 'pointer',
}

const createFormStyle: React.CSSProperties = {
  padding: '10px 16px',
  borderBottom: '1px solid #2a2a4a',
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  background: '#0f0f22',
}

const inputStyle: React.CSSProperties = {
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 5,
  color: '#c0c0e0',
  fontSize: 12,
  padding: '5px 8px',
  outline: 'none',
}

const constraintsInputStyle: React.CSSProperties = {
  ...inputStyle,
  resize: 'vertical',
  fontFamily: 'inherit',
  lineHeight: 1.5,
}

const createBtnStyle: React.CSSProperties = {
  background: '#6366f1',
  border: 'none',
  borderRadius: 5,
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
  padding: '5px 12px',
  cursor: 'pointer',
  alignSelf: 'flex-end',
}

const listStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  padding: '8px',
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
}

const emptyStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 12,
  textAlign: 'center',
  marginTop: 20,
}

const rowStyle = (active: boolean): React.CSSProperties => ({
  background: active ? '#1a1a30' : '#111120',
  border: `1px solid ${active ? '#3a3a5a' : '#222235'}`,
  borderRadius: 7,
  padding: '8px 10px',
  opacity: active ? 1 : 0.6,
})

const rowHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
}

const toggleBtnStyle = (active: boolean): React.CSSProperties => ({
  background: 'none',
  border: 'none',
  color: active ? '#6366f1' : '#4a4a6a',
  fontSize: 14,
  cursor: 'pointer',
  padding: 0,
  lineHeight: 1,
  flexShrink: 0,
})

const advisorNameStyle = (active: boolean): React.CSSProperties => ({
  flex: 1,
  fontSize: 12,
  fontWeight: 600,
  color: active ? '#c0c0e0' : '#6060a0',
})

const expandChevStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#4a4a6a',
  cursor: 'pointer',
  fontSize: 11,
  padding: 0,
}

const removeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#3a3a5a',
  cursor: 'pointer',
  fontSize: 12,
  padding: '0 2px',
  lineHeight: 1,
}

const advisorDescStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#5a5a7a',
  margin: '4px 0 0 20px',
  lineHeight: 1.4,
}

const constraintsStyle: React.CSSProperties = {
  marginTop: 6,
  paddingLeft: 20,
}

const constraintItemStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#5a5a7a',
  margin: '2px 0',
  lineHeight: 1.4,
}

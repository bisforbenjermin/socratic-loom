import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store'

const DEBOUNCE_MS = 2000

export function MasterContext() {
  const masterContext = useAppStore((s) => s.masterContext)
  const pendingMergeContent = useAppStore((s) => s.pendingMergeContent)
  const isMerging = useAppStore((s) => s.isMerging)
  const saveMasterContext = useAppStore((s) => s.saveMasterContext)
  const mergeIntoContext = useAppStore((s) => s.mergeIntoContext)
  const clearPendingMerge = useAppStore((s) => s.clearPendingMerge)

  const [draft, setDraft] = useState(masterContext?.content ?? '')
  const [mergeInstructions, setMergeInstructions] = useState('')
  const [saved, setSaved] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sync draft when masterContext changes from outside (e.g. after merge)
  useEffect(() => {
    setDraft(masterContext?.content ?? '')
  }, [masterContext?.contentHash])

  function handleChange(value: string) {
    setDraft(value)
    setSaved(false)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      await saveMasterContext(value)
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
    }, DEBOUNCE_MS)
  }

  async function handleMerge() {
    await mergeIntoContext(mergeInstructions)
    setMergeInstructions('')
  }

  const hashShort = masterContext?.contentHash
    ? masterContext.contentHash.slice(0, 8)
    : null

  return (
    <div style={panelStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <span style={headerTitleStyle}>Master Context</span>
        {masterContext && (
          <span style={versionBadgeStyle}>
            v{masterContext.displayVersion} · {hashShort}
          </span>
        )}
      </div>

      {/* Pending merge section */}
      {pendingMergeContent && (
        <div style={mergeSectionStyle}>
          <div style={mergeLabelStyle}>Pending merge</div>
          <div style={mergePreviewStyle}>{pendingMergeContent.slice(0, 300)}{pendingMergeContent.length > 300 ? '…' : ''}</div>
          <textarea
            style={mergeInstructionsStyle}
            value={mergeInstructions}
            placeholder="Merge instructions (optional — e.g. 'focus on the risks section')"
            onChange={(e) => setMergeInstructions(e.target.value)}
            rows={2}
          />
          <div style={mergeActionsStyle}>
            <button
              style={mergeButtonStyle(isMerging)}
              onClick={handleMerge}
              disabled={isMerging}
            >
              {isMerging ? 'Merging…' : 'Synthesize with AI'}
            </button>
            <button style={discardButtonStyle} onClick={clearPendingMerge}>
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Context textarea */}
      <div style={editorWrapStyle}>
        <textarea
          style={textareaStyle}
          value={draft}
          placeholder="Your master context — injected into every prompt as background knowledge. Describe your project, goals, constraints, key terms…"
          onChange={(e) => handleChange(e.target.value)}
        />
      </div>

      {/* Footer */}
      <div style={footerStyle}>
        {saved && <span style={savedStyle}>Saved</span>}
        {!saved && draft !== (masterContext?.content ?? '') && (
          <span style={unsavedStyle}>Unsaved…</span>
        )}
        {masterContext && (
          <button
            style={clearButtonStyle}
            onClick={() => { setDraft(''); handleChange('') }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const panelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  overflow: 'hidden',
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 16px',
  borderBottom: '1px solid #2a2a4a',
  flexShrink: 0,
}

const headerTitleStyle: React.CSSProperties = {
  fontWeight: 600,
  fontSize: 12,
  color: '#8080b0',
  flex: 1,
  letterSpacing: '-0.1px',
}

const versionBadgeStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#4a4a8a',
  fontFamily: 'monospace',
  background: '#1a1a3a',
  padding: '2px 6px',
  borderRadius: 4,
}

const mergeSectionStyle: React.CSSProperties = {
  background: '#1a1a3a',
  borderBottom: '1px solid #3a3a6a',
  padding: '10px 12px',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  flexShrink: 0,
}

const mergeLabelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.7px',
  color: '#6366f1',
}

const mergePreviewStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#6060a0',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  maxHeight: 80,
  overflowY: 'auto',
  background: '#12122a',
  borderRadius: 5,
  padding: '6px 8px',
  border: '1px solid #2a2a4a',
}

const mergeInstructionsStyle: React.CSSProperties = {
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 5,
  color: '#8080a0',
  fontSize: 11,
  lineHeight: 1.5,
  padding: '6px 8px',
  resize: 'none',
  outline: 'none',
  fontFamily: 'inherit',
  width: '100%',
  boxSizing: 'border-box',
}

const mergeActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 6,
}

const mergeButtonStyle = (disabled: boolean): React.CSSProperties => ({
  flex: 1,
  background: disabled ? '#2a2a4a' : '#6366f1',
  border: 'none',
  borderRadius: 5,
  color: disabled ? '#4a4a6a' : '#fff',
  fontSize: 11,
  fontWeight: 600,
  padding: '5px 10px',
  cursor: disabled ? 'not-allowed' : 'pointer',
})

const discardButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #3a3a5a',
  borderRadius: 5,
  color: '#6060a0',
  fontSize: 11,
  padding: '5px 10px',
  cursor: 'pointer',
}

const editorWrapStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
}

const textareaStyle: React.CSSProperties = {
  flex: 1,
  background: 'transparent',
  border: 'none',
  color: '#c0c0e0',
  fontSize: 12,
  lineHeight: 1.6,
  padding: '12px 16px',
  resize: 'none',
  outline: 'none',
  fontFamily: 'inherit',
  minHeight: 0,
}

const footerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 12px',
  borderTop: '1px solid #2a2a4a',
  flexShrink: 0,
  minHeight: 30,
}

const savedStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#16a34a',
  fontWeight: 600,
}

const unsavedStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#4a4a6a',
}

const clearButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#4a4a6a',
  fontSize: 11,
  cursor: 'pointer',
  padding: '0 2px',
}

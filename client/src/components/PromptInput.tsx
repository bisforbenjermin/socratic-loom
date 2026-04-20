import { useEffect, useRef, type ChangeEvent, type KeyboardEvent } from 'react'
import { useAppStore } from '../store'

const LINE_HEIGHT = 22
const MAX_LINES = 4

export function PromptInput() {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { availableModels, selectedModel, setSelectedModel, sendPrompt, isLoading, loadModels, masterContext, openContextPanel, throttleEnabled, toggleThrottle } =
    useAppStore()

  useEffect(() => {
    loadModels()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleInput = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.target
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, MAX_LINES * LINE_HEIGHT + 20) + 'px'
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }

  const submit = () => {
    const el = textareaRef.current
    if (!el || !el.value.trim() || isLoading) return
    const text = el.value.trim()
    sendPrompt(text)
    el.value = ''
    el.style.height = 'auto'
  }

  return (
    <div style={containerStyle}>
      <div style={rowStyle}>
        <select
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
          style={selectStyle}
          aria-label="Model"
        >
          {availableModels.length === 0 && (
            <option value={selectedModel}>{selectedModel}</option>
          )}
          {availableModels.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>

        <div style={inputWrapStyle}>
          <textarea
            ref={textareaRef}
            rows={1}
            placeholder="Ask anything… (⌘↩ to send)"
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            style={textareaStyle}
            aria-label="Prompt"
          />
          <button
            onClick={submit}
            disabled={isLoading}
            style={sendBtnStyle(isLoading)}
            aria-label="Send"
          >
            {isLoading ? (
              <span style={spinnerStyle}>◌</span>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M1 8l6-6 1.4 1.4L4.8 7H15v2H4.8l3.6 3.6L7 14 1 8z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div style={hintRowStyle}>
        <p style={hintStyle}>⌘↩ send</p>
        <button
          style={throttleBadgeStyle(throttleEnabled)}
          onClick={toggleThrottle}
          title={throttleEnabled ? 'Throttle ON — outline only, expand on demand' : 'Throttle OFF — full response'}
        >
          {throttleEnabled ? '⚡ Throttle ON' : '⚡ Throttle OFF'}
        </button>
        {masterContext?.content.trim() ? (
          <button style={contextBadgeStyle} onClick={openContextPanel} title="View master context">
            Context v{masterContext.displayVersion}
          </button>
        ) : (
          <button style={contextEmptyStyle} onClick={openContextPanel} title="Set master context">
            + Context
          </button>
        )}
      </div>
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const containerStyle: React.CSSProperties = {
  borderTop: '1px solid #2a2a4a',
  padding: '12px 16px',
  background: '#1a1a2e',
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  alignItems: 'flex-end',
}

const selectStyle: React.CSSProperties = {
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 6,
  color: '#a0a0c0',
  padding: '6px 8px',
  cursor: 'pointer',
  flexShrink: 0,
  maxWidth: 200,
}

const inputWrapStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'flex-end',
  gap: 8,
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 8,
  padding: '6px 8px',
}

const textareaStyle: React.CSSProperties = {
  flex: 1,
  background: 'transparent',
  border: 'none',
  outline: 'none',
  resize: 'none',
  lineHeight: `${LINE_HEIGHT}px`,
  color: '#e0e0e0',
  overflowY: 'auto',
}

const sendBtnStyle = (loading: boolean): React.CSSProperties => ({
  background: loading ? '#2a2a4a' : '#6366f1',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  width: 32,
  height: 32,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  opacity: loading ? 0.6 : 1,
  transition: 'background 0.15s, opacity 0.15s',
})

const spinnerStyle: React.CSSProperties = {
  display: 'inline-block',
  animation: 'spin 1s linear infinite',
}

const hintRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginTop: 6,
}

const hintStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#4a4a6a',
}

const contextBadgeStyle: React.CSSProperties = {
  background: 'rgba(99,102,241,0.15)',
  border: '1px solid rgba(99,102,241,0.3)',
  borderRadius: 20,
  color: '#8080d0',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 8px',
  cursor: 'pointer',
  letterSpacing: '0.2px',
}

const contextEmptyStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#4a4a6a',
  fontSize: 11,
  cursor: 'pointer',
  padding: 0,
}

const throttleBadgeStyle = (on: boolean): React.CSSProperties => ({
  background: on ? 'rgba(234,179,8,0.12)' : 'transparent',
  border: `1px solid ${on ? 'rgba(234,179,8,0.3)' : '#2a2a4a'}`,
  borderRadius: 20,
  color: on ? '#ca9a06' : '#4a4a6a',
  fontSize: 10,
  fontWeight: 600,
  padding: '2px 8px',
  cursor: 'pointer',
  letterSpacing: '0.2px',
  transition: 'all 150ms',
})

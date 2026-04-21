import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store'

export function SidebarQuery() {
  const sidebarQuery = useAppStore((s) => s.sidebarQuery)
  const closeSidebarQuery = useAppStore((s) => s.closeSidebarQuery)
  const sendSidebarQuery = useAppStore((s) => s.sendSidebarQuery)
  const stageMergeContent = useAppStore((s) => s.stageMergeContent)
  const selectedModel = useAppStore((s) => s.selectedModel)

  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [sidebarQuery?.messages.length])

  if (!sidebarQuery) return null

  const { nodeTitle, messages, isLoading } = sidebarQuery

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }

  function submit() {
    const q = input.trim()
    if (!q || isLoading) return
    setInput('')
    sendSidebarQuery(q, selectedModel)
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).catch(() => {})
  }

  function addToContext(text: string) {
    stageMergeContent(text)
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <div style={headerTopStyle}>
          <span style={labelStyle}>Query</span>
          <button style={closeStyle} onClick={closeSidebarQuery}>✕</button>
        </div>
        <div style={anchorStyle} title={nodeTitle}>
          ⚓ {nodeTitle}
        </div>
      </div>

      <div style={messagesStyle}>
        {messages.length === 0 && (
          <p style={emptyStyle}>Ask anything about this section — context is isolated to this node.</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} style={bubbleWrapStyle(msg.role)}>
            <div style={bubbleStyle(msg.role)}>
              <p style={bubbleTextStyle}>{msg.content}</p>
              {msg.role === 'assistant' && (
                <div style={bubbleActionsStyle}>
                  <button style={miniActionStyle} onClick={() => copyToClipboard(msg.content)}>Copy</button>
                  <button style={miniActionStyle} onClick={() => addToContext(msg.content)}>→ Context</button>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div style={bubbleWrapStyle('assistant')}>
            <div style={thinkingStyle}>…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={inputAreaStyle}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about this section… (⌘↩ to send)"
          rows={2}
          disabled={isLoading}
          style={textareaStyle}
        />
        <button
          onClick={submit}
          disabled={isLoading || !input.trim()}
          style={sendBtnStyle(isLoading)}
        >
          Send
        </button>
      </div>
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
  padding: '12px 16px 8px',
  borderBottom: '1px solid #2a2a4a',
  flexShrink: 0,
}

const headerTopStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 6,
}

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.8px',
  color: '#4a4a6a',
}

const closeStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#4a4a6a',
  cursor: 'pointer',
  fontSize: 14,
  padding: '0 2px',
}

const anchorStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#8080c0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const messagesStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  padding: '12px 16px',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
}

const emptyStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 12,
  lineHeight: 1.5,
  textAlign: 'center',
  marginTop: 20,
}

const bubbleWrapStyle = (role: 'user' | 'assistant'): React.CSSProperties => ({
  display: 'flex',
  justifyContent: role === 'user' ? 'flex-end' : 'flex-start',
})

const bubbleStyle = (role: 'user' | 'assistant'): React.CSSProperties => ({
  maxWidth: '88%',
  background: role === 'user' ? 'rgba(99,102,241,0.15)' : '#1e1e3a',
  border: `1px solid ${role === 'user' ? 'rgba(99,102,241,0.25)' : '#2a2a4a'}`,
  borderRadius: role === 'user' ? '10px 10px 2px 10px' : '10px 10px 10px 2px',
  padding: '8px 12px',
})

const bubbleTextStyle: React.CSSProperties = {
  color: '#c0c0e0',
  fontSize: 12,
  lineHeight: 1.6,
  margin: 0,
  whiteSpace: 'pre-wrap',
}

const bubbleActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 6,
  marginTop: 6,
}

const miniActionStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid #2a2a4a',
  borderRadius: 4,
  color: '#5050a0',
  fontSize: 10,
  padding: '1px 6px',
  cursor: 'pointer',
}

const thinkingStyle: React.CSSProperties = {
  color: '#4a4a6a',
  fontSize: 18,
  letterSpacing: 4,
  padding: '4px 12px',
}

const inputAreaStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderTop: '1px solid #2a2a4a',
  display: 'flex',
  gap: 8,
  alignItems: 'flex-end',
  flexShrink: 0,
}

const textareaStyle: React.CSSProperties = {
  flex: 1,
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 6,
  color: '#e0e0e0',
  fontSize: 12,
  lineHeight: 1.5,
  padding: '6px 8px',
  resize: 'none',
  outline: 'none',
}

const sendBtnStyle = (loading: boolean): React.CSSProperties => ({
  background: loading ? '#2a2a4a' : '#6366f1',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
  padding: '6px 12px',
  cursor: loading ? 'default' : 'pointer',
  flexShrink: 0,
  opacity: loading ? 0.6 : 1,
})

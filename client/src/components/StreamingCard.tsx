import { useAppStore } from '../store'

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

export function StreamingCard() {
  const streamingExchange = useAppStore((s) => s.streamingExchange)
  const stopStreaming = useAppStore((s) => s.stopStreaming)

  if (!streamingExchange) return null

  const modelLabel = streamingExchange.model.split('/').pop() ?? streamingExchange.model
  const preview = streamingExchange.text.slice(-400)

  return (
    <div style={cardStyle}>
      {/* Indeterminate progress bar */}
      <div style={progressTrackStyle}>
        <div style={progressBarStyle} />
      </div>

      <div style={headerStyle}>
        <span
          style={{
            ...pillStyle,
            background: getModelBg(streamingExchange.model),
            color: getModelColor(streamingExchange.model),
          }}
        >
          {modelLabel}
        </span>
        <span style={promptStyle}>{streamingExchange.prompt}</span>
        <span style={streamingLabelStyle}>streaming…</span>
        <button style={stopButtonStyle} onClick={stopStreaming}>
          ⏹ Stop
        </button>
      </div>

      {streamingExchange.text && (
        <div style={textPreviewStyle}>
          {preview.length < streamingExchange.text.length && (
            <span style={ellipsisStyle}>…</span>
          )}
          {preview}
          <span style={cursorStyle}>▋</span>
        </div>
      )}
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const cardStyle: React.CSSProperties = {
  background: '#12122a',
  border: '1px solid #2a2a4a',
  borderRadius: 10,
  overflow: 'hidden',
}

const progressTrackStyle: React.CSSProperties = {
  height: 2,
  background: '#1e1e40',
  overflow: 'hidden',
}

const progressBarStyle: React.CSSProperties = {
  height: '100%',
  width: '40%',
  background: '#6366f1',
  animation: 'progressSlide 1.4s ease-in-out infinite',
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '12px 16px',
  borderBottom: '1px solid #1e1e40',
}

const pillStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 20,
  flexShrink: 0,
}

const promptStyle: React.CSSProperties = {
  flex: 1,
  color: '#c0c0e0',
  fontSize: 13,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const streamingLabelStyle: React.CSSProperties = {
  color: '#4a4a8a',
  fontSize: 11,
  flexShrink: 0,
}

const stopButtonStyle: React.CSSProperties = {
  background: 'rgba(239,68,68,0.1)',
  border: '1px solid rgba(239,68,68,0.25)',
  borderRadius: 5,
  color: '#f87171',
  fontSize: 11,
  fontWeight: 600,
  padding: '3px 9px',
  cursor: 'pointer',
  flexShrink: 0,
}

const textPreviewStyle: React.CSSProperties = {
  padding: '10px 16px',
  color: '#6060a0',
  fontSize: 12,
  lineHeight: 1.6,
  whiteSpace: 'pre-wrap',
  maxHeight: 120,
  overflow: 'hidden',
  position: 'relative',
}

const ellipsisStyle: React.CSSProperties = {
  color: '#3a3a5a',
  marginRight: 4,
}

const cursorStyle: React.CSSProperties = {
  color: '#6366f1',
  animation: 'blink 1s step-end infinite',
  marginLeft: 1,
}

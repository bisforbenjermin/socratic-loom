import type { Exchange } from '@shared/types'

interface Props {
  exchanges: Exchange[]
  lastIndex: number // index of last exchange after any rewind
  onScrollTo: (id: string) => void
}

export function SessionTimeline({ exchanges, lastIndex, onScrollTo }: Props) {
  if (exchanges.length === 0) return <div style={stripStyle} />

  return (
    <div style={stripStyle}>
      <div style={lineStyle} />
      {exchanges.map((ex, i) => {
        const isActive = i === lastIndex
        const isDimmed = i > lastIndex
        return (
          <button
            key={ex.id}
            style={dotButtonStyle}
            onClick={() => onScrollTo(ex.id)}
            title={ex.prompt.slice(0, 60)}
          >
            <div style={dotStyle(isActive, isDimmed)} />
          </button>
        )
      })}
    </div>
  )
}

// ── Styles ─────────────────────────────────────────────────

const stripStyle: React.CSSProperties = {
  width: 20,
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  paddingTop: 28,
  paddingBottom: 16,
  gap: 0,
  position: 'relative',
}

const lineStyle: React.CSSProperties = {
  position: 'absolute',
  top: 34,
  bottom: 20,
  left: '50%',
  width: 1,
  background: '#2a2a4a',
  transform: 'translateX(-50%)',
  pointerEvents: 'none',
}

const dotButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  padding: '6px 0',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1,
}

const dotStyle = (active: boolean, dimmed: boolean): React.CSSProperties => ({
  width: active ? 8 : 6,
  height: active ? 8 : 6,
  borderRadius: '50%',
  background: dimmed ? '#2a2a4a' : active ? '#6366f1' : '#3a3a6a',
  transition: 'all 150ms',
  flexShrink: 0,
})

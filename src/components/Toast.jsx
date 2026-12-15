// * Bottom toast. Replaces the inline ToastHost: same look, plus an optional action
// * button ("Undo") that gets a slide-up bar and a little more time on screen.
export default function ToastHost({ toast, onDismiss }) {
  if (!toast) return null
  const palette = toast.type === 'error'
    ? { border: '#f472b6', color: '#f472b6', bg: '#1a1020' }
    : { border: '#a78bfa', color: '#a78bfa', bg: '#13131f' }
  const action = toast.action
  return (
    <div className={action ? 'toast-slide-up' : 'toast-bounce-in'} role={toast.type === 'error' ? 'alert' : 'status'} style={{
      position: 'fixed', left: '50%', bottom: 82,
      width: 'calc(100% - 32px)', maxWidth: 448, zIndex: 300, boxSizing: 'border-box',
      background: palette.bg, border: `1px solid ${palette.border}`, borderRadius: 10,
      boxShadow: '0 10px 28px rgba(0,0,0,0.5)', padding: '11px 12px',
      display: 'flex', alignItems: 'center', gap: 10
    }}>
      <div style={{ flex: 1, minWidth: 0, color: palette.color, fontSize: 12, fontFamily: "'DM Mono', monospace", lineHeight: 1.4, overflowWrap: 'anywhere' }}>{toast.message}</div>
      {action && (
        <button type="button" onClick={() => { action.onClick?.(); onDismiss() }} style={{ minHeight: 44, minWidth: 44, padding: '0 10px', background: 'none', border: `1px solid ${palette.border}`, borderRadius: 8, color: palette.color, cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: "'DM Mono', monospace" }}>{action.label}</button>
      )}
      <button type="button" onClick={onDismiss} aria-label="Dismiss" style={{ width: 44, height: 44, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>x</button>
    </div>
  )
}

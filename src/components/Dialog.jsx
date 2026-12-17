import ModalOverlay from './ModalOverlay'

// * One style for every pop-up: a centred card with a margin on both sides, the app dimmed
// * (not hidden) behind it, a short title and few things inside. Used by sharing, seasons,
// * saving a tag, adding a friend or a venue, and badge details.
export const DIALOG_SCRIM = { position: 'fixed', inset: 0, zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 22, boxSizing: 'border-box', background: 'rgba(5,5,12,0.42)' }
export const DIALOG_CARD = { width: '100%', maxWidth: 360, boxSizing: 'border-box', maxHeight: 'calc(100dvh - 44px)', overflowY: 'auto', background: '#13131f', border: '1px solid #2a2750', borderRadius: 16, padding: '16px 16px 14px', boxShadow: '0 10px 30px rgba(0,0,0,0.45)', color: '#e2e0ff' }
export const DIALOG_TITLE = { margin: 0, flex: 1, fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 17, lineHeight: 1.25, color: '#e2e0ff' }
export const DIALOG_SUB = { margin: '4px 0 12px', fontFamily: "'DM Mono', monospace", fontSize: 11.5, lineHeight: 1.5, color: 'var(--text-muted)' }

export default function Dialog({ label, title, sub, onClose, children }) {
  return (
    <ModalOverlay label={label || title} onDismiss={onClose} style={DIALOG_SCRIM}>
      <div style={DIALOG_CARD} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <h2 data-initial-focus="" tabIndex={-1} style={DIALOG_TITLE}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, margin: '-10px -10px 0 0', background: 'none', border: 0, color: '#9491b8', fontSize: 24, cursor: 'pointer' }}>×</button>
        </div>
        {sub && <p style={DIALOG_SUB}>{sub}</p>}
        {children}
      </div>
    </ModalOverlay>
  )
}

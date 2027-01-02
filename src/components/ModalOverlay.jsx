import { useLayoutEffect, useRef } from 'react'
import { useBackButton } from '../hooks/useBackButton'
import { LEVEL } from '../lib/backStack'

export default function ModalOverlay({ label, onDismiss, style, children }) {
  const dialogRef = useRef(null)
  useBackButton(onDismiss, true, LEVEL.popup)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const trigger = document.activeElement
    dialog.showModal()
    dialog.querySelector('[data-initial-focus]')?.focus()
    return () => {
      dialog.close()
      if (trigger?.isConnected) trigger.focus()
    }
  }, [])

  return (
    // A modal dialog sits above the page, so it takes the app's theme filter itself.
    <dialog
      ref={dialogRef}
      data-theme-shell
      aria-label={label}
      onCancel={event => { event.preventDefault(); onDismiss() }}
      style={{ position: 'fixed', inset: 0, margin: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', border: 0, padding: 0, background: 'transparent', boxSizing: 'border-box', filter: 'var(--settracker-display-filter, none)' }}
    >
      <div style={style} onClick={event => { if (event.target === event.currentTarget) onDismiss() }}>
        {children}
      </div>
    </dialog>
  )
}

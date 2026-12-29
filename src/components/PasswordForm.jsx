// Under your account in Settings: choose the password you sign in with.
import { useState } from 'react'

export default function PasswordForm({ email, onSave }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const save = async event => {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { error } = await onSave(password).catch(thrown => ({ error: thrown }))
    setBusy(false)
    if (error) return setMessage(`Could not save that password. ${error.message}`)
    setPassword('')
    setOpen(false)
    setMessage('Your password is saved. Next time you can sign in with it.')
  }
  return <>
    <button type="button" className="st-account__action" aria-expanded={open} onClick={() => { setOpen(o => !o); setMessage('') }}>Choose a password</button>
    {open && <form className="st-password" onSubmit={save}>
      <input type="email" value={email || ''} readOnly hidden autoComplete="username" />
      <input type="password" required minLength={8} autoComplete="new-password" aria-label="New password" placeholder="At least 8 characters" value={password} onChange={event => setPassword(event.target.value)} />
      <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    </form>}
    {message && <p className="st-password__message" role="status">{message}</p>}
  </>
}

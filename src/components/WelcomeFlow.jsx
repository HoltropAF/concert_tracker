import { useEffect, useRef, useState } from 'react'
import './WelcomeFlow.css'
import { ownSite } from '../lib/supabase'

function installHint() {
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'Open settracker in Safari, tap Share, then Add to Home Screen.'
  }
  return 'Open settracker in Chrome or Edge and choose Install app or Add to home screen from the browser menu.'
}

export default function WelcomeFlow({ onSignIn, onPassword, onGuest, onLocal, localShows = 0, onInstall, installAvailable = false }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    return params.has('error') ? 'This email link is invalid or has expired. Request a fresh link below.' : ''
  })
  const [installMessage, setInstallMessage] = useState('')
  const [installing, setInstalling] = useState(false)
  const [retryAt, setRetryAt] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const inFlight = useRef(false)
  const heading = useRef(null)
  const emailInput = useRef(null)

  useEffect(() => {
    if (sentEmail) heading.current?.focus()
  }, [sentEmail, retryAt])

  useEffect(() => {
    if (!retryAt) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [retryAt])

  const send = async event => {
    event.preventDefault()
    const address = sentEmail || email.trim()
    const byLink = !!sentEmail || event.nativeEvent.submitter?.value === 'link'
    if (inFlight.current || (byLink && Date.now() < retryAt)) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError('Enter a valid email address, like you@example.com.')
      return
    }
    if (!byLink && !password) {
      setError('Fill in your password, or ask for a link.')
      return
    }
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      if (!byLink) {
        const { error: refused } = await onPassword(address, password)
        if (refused) throw refused
        return
      }
      const result = await onSignIn(address, { shouldCreateUser: ownSite })
      if (result?.error) throw result.error
      setSentEmail(address)
      setRetryAt(Date.now() + 60000)
    } catch (err) {
      if (err?.status === 429 || /rate|too many/i.test(err?.message || '')) {
        setError('Too many requests. Wait a little and check for an earlier email.')
      } else if (err?.code === 'email_address_not_authorized' || err?.code === 'signup_disabled') {
        setError('This site can’t send an account link to this address. Ask the person who shared settracker with you, or try the demo.')
      } else if (/signups? not allowed/i.test(err?.message || '')) {
        setError('There is no account with this address here. Make your own copy instead: it is free, and then everything is yours.')
      } else if (/invalid login/i.test(err?.message || '')) {
        setError('That email and password don’t belong together. No password yet? Ask for a link.')
      } else {
        setError(byLink ? 'We couldn’t send the link. Check your connection and email address, then try again.' : 'We couldn’t sign you in. Check your connection and try again.')
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const install = async () => {
    setInstalling(true)
    try {
      const result = await onInstall?.()
      setInstallMessage(result?.outcome === 'accepted' ? 'Installation accepted. Look for settracker on your device.' : 'You can install later from your browser.')
    } catch {
      setInstallMessage('The install prompt couldn’t open. Try the browser steps above.')
    } finally {
      setInstalling(false)
    }
  }

  const waiting = remaining > 0
  return (
    <section className="welcome-flow" aria-label="Welcome to settracker">
      <h1 ref={heading} tabIndex={-1}>{sentEmail ? 'Check your inbox' : 'Your concert log starts here'}</h1>
      <form onSubmit={send}>
        {sentEmail ? <>
          <p>We sent a link to <strong className="wf-email">{sentEmail}</strong></p>
          <p>Open the newest email and tap the link to start your log or pick up where you left off.</p>
          <details>
            <summary>Can’t find the email?</summary>
            <p>Check spam or junk, or request another link. Use the newest email. Each link works once.</p>
          </details>
        </> : <>
          <p>{ownSite ? 'Use your email to start a private concert log or open your existing one.' : <>This site takes no new accounts. <a href="/setup.html">Make your own free copy</a>, with your own database, or keep your log on this device only.</>}</p>
          <label htmlFor="welcome-email">Email address</label>
          <input ref={emailInput} id="welcome-email" type="email" required autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" disabled={busy}
            aria-describedby={error ? 'welcome-error' : undefined} />
          <label htmlFor="welcome-password">Password</label>
          <input id="welcome-password" type="password" autoComplete="current-password" value={password}
            onChange={event => setPassword(event.target.value)} disabled={busy} />
          <button className="wf-primary" type="submit" disabled={busy || !email.trim()}>{busy ? 'One moment…' : 'Sign in'}</button>
        </>}
        <button className={sentEmail ? 'wf-primary' : 'wf-second'} type="submit" value="link" disabled={busy || waiting || !email.trim()}>
          {busy && sentEmail ? 'Sending…' : waiting ? `Send again in ${remaining}s` : sentEmail ? 'Send another link' : 'Email me a link instead'}
        </button>
        {!sentEmail && <p className="wf-hint">No password yet? Use the link once, then choose one in Settings.</p>}
        {sentEmail && <button className="wf-link" type="button" disabled={busy} onClick={() => {
          setSentEmail('')
          setError('')
          requestAnimationFrame(() => emailInput.current?.focus())
        }}>Change email</button>}
        {error && <p className="wf-error" id="welcome-error" role="alert">{error}</p>}
      </form>
      {onLocal && <div className="wf-local">
        <button className="wf-second" type="button" onClick={onLocal}>{localShows ? 'Open my log on this device' : 'Use it on this device'}</button>
        <p className="wf-hint">{localShows ? `${localShows} ${localShows === 1 ? 'show' : 'shows'}, only on this device.` : 'No email, no account. Your shows stay in this browser.'}</p>
      </div>}
      {onGuest && <button className="wf-link" type="button" onClick={onGuest}>Try the demo</button>}
      <details>
        <summary>Install on your device</summary>
        <p>{installHint()} You can also use settracker right here in your browser.</p>
        {installAvailable && <button className="wf-primary" type="button" disabled={installing} onClick={install}>{installing ? 'Opening installer…' : 'Install settracker'}</button>}
        {installMessage && <p role="status">{installMessage}</p>}
      </details>
    </section>
  )
}

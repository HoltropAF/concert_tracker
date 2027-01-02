import { useState } from 'react'
import { syncTickets } from '../lib/ticketSync'
import { localDay } from '../lib/showDay'

const buttonStyle = { minHeight: 44, border: '1px solid #2e2e50', borderRadius: 8, background: '#1a1a30', color: '#a78bfa', padding: '0 10px', fontSize: 12 }
const files = n => `${n} file${n === 1 ? '' : 's'}`

export default function TicketSync({ account, concerts, online }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const run = async () => {
    setBusy(true); setMessage('Syncing…')
    try {
      const { uploaded, downloaded, failed } = await syncTickets(account, concerts, localDay())
      const done = [uploaded && `${files(uploaded)} uploaded`, downloaded && `${files(downloaded)} brought to this device`, failed && `${files(failed)} failed, try again`].filter(Boolean)
      setMessage(done.length ? `${done.join(', ')}.` : 'Everything is already in your account.')
    } catch (error) {
      setMessage(/bucket not found/i.test(error.message) ? 'Ticket sync isn’t set up on the server yet.' : 'Could not sync. Check your connection and try again.')
    }
    setBusy(false)
  }
  return <div style={{ borderTop: '1px solid #25243a', padding: '10px 0', color: '#9491b8', fontSize: 12 }}>
    <strong style={{ color: '#e2e0ff' }}>Ticket files</strong>
    <p>Tickets and seat map files are kept on this device. Sync puts a private copy in your account and brings missing ones to this device.</p>
    <button type="button" style={buttonStyle} disabled={busy || !online} onClick={run}>{busy ? 'Syncing…' : 'Sync ticket files'}</button>
    {message && <p role="status">{message}</p>}
  </div>
}

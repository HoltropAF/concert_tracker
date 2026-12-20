import { useMemo, useState } from 'react'
import { promptFor, STATUSES, parseImport, buildConcert } from '../lib/aiImport'
import { localDay } from '../lib/showDay'

// * Add a show > Import from an AI. Four steps on one page: choose what the shows are, copy the prompt for
// * that, paste the answer, check the preview, save. The app sends nothing anywhere.
const MONO = "'DM Mono', monospace"
const card = { background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, padding: 14, marginBottom: 12 }
const head = { fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 15, color: '#e2e0ff', margin: '0 0 6px' }
const help = { fontSize: 12.5, lineHeight: 1.55, color: '#c4c2f0', margin: '0 0 10px' }
const btn = { minHeight: 44, padding: '0 14px', borderRadius: 8, border: '1px solid var(--accent)', background: '#1a1a30', color: 'var(--accent)', fontFamily: MONO, fontWeight: 700, fontSize: 12, cursor: 'pointer' }

const dayText = d => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const saleText = at => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function ImportFromAI({ concerts, onSaveConcert, onNotify = () => {}, onDone }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('past')
  const [checked, setChecked] = useState(false)
  const [includeDuplicates, setIncludeDuplicates] = useState(false)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [step, setStep] = useState(1)
  const today = localDay()
  const wish = status === 'wishlist'
  const result = useMemo(() => checked ? parseImport(text, { status, today, existing: concerts }) : null, [checked, text, status, today, concerts])
  const copy = async () => {
    try { await navigator.clipboard.writeText(promptFor(status)); setCopied(true); onNotify('Prompt copied') }
    catch { document.getElementById('import-prompt')?.select(); onNotify('Select the prompt and copy it', 'error') }
  }
  const toSave = result ? result.rows.filter(r => r.show && (includeDuplicates || !r.duplicate)) : []
  const save = async () => {
    setSaving(true)
    let saved = 0, failed = 0
    for (const row of toSave) {
      const res = await onSaveConcert(buildConcert(row.show, status))
      if (res?.error) failed++; else saved++
    }
    setSaving(false)
    onNotify(failed ? `Saved ${saved}, ${failed} could not be saved` : `Saved ${saved} ${saved === 1 ? 'show' : 'shows'}`, failed ? 'error' : 'success')
    if (!failed) onDone()
  }
  const radio = s => (
    <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '6px 12px', borderRadius: 10, border: `1px solid ${status === s.id ? 'var(--accent)' : '#1f1f35'}`, background: status === s.id ? '#1a1a30' : '#0f0f1a', marginBottom: 8, cursor: 'pointer' }}>
      <input type="radio" name="import-status" checked={status === s.id} onChange={() => { setStatus(s.id); setChecked(false); setCopied(false) }} />
      <span><b style={{ display: 'block', fontSize: 14 }}>{s.label}</b><small style={{ fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)' }}>{s.hint}</small></span>
    </label>
  )
  const nav = (back, next) => (
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
      {back && <button type="button" style={{ ...btn, flex: 1, borderColor: '#2e2e50', color: '#9491b8', background: 'none' }} onClick={back}>Back</button>}
      {next}
    </div>
  )
  const primary = { ...btn, flex: 2, background: 'var(--accent)', color: '#0c0c14' }
  return (
    <div style={{ paddingBottom: 24 }}>
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 24, fontWeight: 800, color: '#e2e0ff' }}>Import from an AI</div>
      <p style={{ ...help, margin: '8px 0 12px' }}>Turn a list of concerts into shows in four small steps. Everything stays on your device until you save.</p>
      <div role="progressbar" aria-label="Import steps" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step} style={{ display: 'flex', gap: 6, margin: '0 0 6px' }}>
        {[1, 2, 3, 4].map(n => <span key={n} style={{ flex: 1, height: 6, borderRadius: 3, background: n <= step ? 'var(--accent)' : '#2a2a40' }} />)}
      </div>
      <div style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10 }}>Step {step} of 4</div>
      {step === 1 && (
        <div style={card}>
          <h3 style={head}>What are you adding?</h3>
          {STATUSES.map(radio)}
          {nav(null, <button type="button" style={primary} onClick={() => setStep(2)}>Next: copy the prompt</button>)}
        </div>
      )}
      {step === 2 && (
        <div style={card}>
          <h3 style={head}>{wish ? 'Copy the Want to go prompt' : 'Copy the prompt'}</h3>
          <p style={help}>{wish ? 'Give it to an AI with your artists, a tour post or a screenshot.' : 'Give this prompt to an AI together with your concert list.'}</p>
          <textarea id="import-prompt" readOnly value={promptFor(status)} rows={wish ? 12 : 6} aria-label="Prompt for an AI" style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#c4c2f0', padding: 10, fontFamily: MONO, fontSize: 11, lineHeight: 1.5, marginBottom: 10 }} />
          <button type="button" style={{ ...btn, width: '100%' }} onClick={copy}>{copied ? 'Copied ✓' : 'Copy the prompt'}</button>
          {nav(() => setStep(1), <button type="button" style={primary} onClick={() => setStep(3)}>Next: paste the answer</button>)}
        </div>
      )}
      {step === 3 && (
        <div style={card}>
          <h3 style={head}>Paste the answer</h3>
          <textarea value={text} onChange={e => { setText(e.target.value); setChecked(false) }} rows={8} aria-label="Answer from the AI" placeholder={wish ? '2027-03-14 | Stray Kids | GelreDome | Arnhem | Netherlands | concert | 2027-01-08 10:00' : '2023-10-14 | The National | AFAS Live | Amsterdam | Netherlands | concert | 4 | Great night'}
            style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#e2e0ff', padding: 10, fontFamily: MONO, fontSize: 12, lineHeight: 1.5 }} />
          {nav(() => setStep(2), <button type="button" style={{ ...primary, opacity: text.trim() ? 1 : 0.5 }} disabled={!text.trim()} onClick={() => { setChecked(true); setStep(4) }}>Check the list</button>)}
        </div>
      )}
      {step === 4 && result && (
        <div style={card} aria-live="polite">
          <h3 style={head}>Check and save</h3>
          {result.rows.length === 0
            ? <p style={help}>No shows found in what you pasted. Go back and check that each line has a date, then |, then the artist.</p>
            : <>
              <p style={help}><b>{result.valid.length}</b> ready{wish && ' for Want to go'}{result.duplicates.length > 0 && <> · <b>{result.duplicates.length}</b> already in your log</>}{result.errors.length > 0 && <> · <b style={{ color: '#fbbf24' }}>{result.errors.length}</b> need a fix</>}</p>
              <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid #1a1a24', borderRadius: 8 }}>
                {result.rows.map(r => (
                  <div key={r.line} style={{ padding: '8px 10px', borderBottom: '1px solid #1a1a24', fontSize: 12.5, lineHeight: 1.45 }}>
                    {r.show
                      ? <><b>{r.show.artist}</b> <span style={{ fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)' }}>{r.show.date === '9999-12-31' ? 'no date yet' : dayText(r.show.date)}{r.show.venue ? ` · ${r.show.venue}` : ''}{r.show.city ? `, ${r.show.city}` : ''}{r.show.type === 'festival' ? ' · festival' : ''}{r.show.rating ? ` · ${'★'.repeat(r.show.rating)}` : ''}</span>{r.duplicate && <span style={{ color: '#fbbf24', fontFamily: MONO, fontSize: 10.5 }}> · already in your log</span>}{r.show.ticketSaleAt && <span style={{ display: 'block', fontFamily: MONO, fontSize: 10.5, color: 'var(--accent)' }}>tickets on sale {saleText(r.show.ticketSaleAt)}</span>}</>
                      : <><span style={{ color: '#fbbf24', fontFamily: MONO, fontSize: 10.5 }}>Line {r.line}: {r.errors[0]}</span><br /><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{r.raw.slice(0, 80)}</span></>}
                  </div>
                ))}
              </div>
              {result.duplicates.length > 0 && <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: 12.5, color: '#c4c2f0' }}><input type="checkbox" checked={includeDuplicates} onChange={e => setIncludeDuplicates(e.target.checked)} /> Save the ones already in my log again</label>}
              {result.errors.length > 0 && <p style={{ ...help, marginTop: 8, color: '#fbbf24' }}>Lines that need a fix are left out. Go back to fix them in the answer, or save the rest now.</p>}
            </>}
          {nav(() => { setChecked(false); setStep(3) }, <button type="button" style={primary} disabled={saving || toSave.length === 0} onClick={save}>{saving ? 'Saving…' : `Save ${toSave.length} ${toSave.length === 1 ? 'show' : 'shows'}`}</button>)}
        </div>
      )}
    </div>
  )
}

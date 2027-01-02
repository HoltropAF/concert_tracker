import { useEffect, useRef, useState } from 'react'
import { listOfflineTickets, readTicketRecord, updateTicketFiles, validateTicketFile } from '../lib/ticketFiles'
import { forgetTickets } from '../lib/ticketSync'
import ShowControlSheet from './ShowControlSheet'
import PdfTicketPreview from './PdfTicketPreview'

const buttonStyle = { background: 'none', border: 0, color: '#a78bfa', cursor: 'pointer', minHeight: 44, padding: 0, fontSize: 12 }
const small = { color: '#9491b8', fontSize: 12, lineHeight: 1.5 }
const row = { display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid #25243a' }
const arrow = { ...buttonStyle, width: 44, border: '1px solid #2e2e50', background: '#211b33', borderRadius: 8, fontSize: 20 }
const isPdf = ({ file, name }) => file.type === 'application/pdf' || /\.pdf$/i.test(name)

function TicketFileViewer({ item, index, total, onStep, onList, onRemove }) {
  const [url, setUrl] = useState('')
  const [imageError, setImageError] = useState(false)
  const swipeStart = useRef(null)
  const pdf = isPdf(item)
  useEffect(() => {
    const type = pdf ? 'application/pdf' : /\.svg$/i.test(item.name) ? 'image/svg+xml' : item.file.type
    const blob = type === item.file.type ? item.file : new Blob([item.file], { type })
    const source = URL.createObjectURL(blob)
    setUrl(source)
    return () => URL.revokeObjectURL(source)
  }, [item, pdf])

  return <div onKeyDown={event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    onStep(event.key === 'ArrowLeft' ? -1 : 1)
  }}>
    <div style={{ ...small, overflowWrap: 'anywhere' }}>{item.name}</div>
    <div style={{ touchAction: 'pan-y pinch-zoom' }} onPointerDown={event => {
      if (total < 2 || !event.isPrimary || event.target.closest('button, a')) return
      swipeStart.current = { x: event.clientX, y: event.clientY }
      event.currentTarget.setPointerCapture(event.pointerId)
    }} onPointerCancel={() => { swipeStart.current = null }} onPointerUp={event => {
      const start = swipeStart.current
      swipeStart.current = null
      if (!start) return
      const dx = event.clientX - start.x, dy = event.clientY - start.y
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) onStep(dx < 0 ? 1 : -1)
    }}>
      {pdf ? <PdfTicketPreview file={item.file} url={url} /> : <>
        <div style={{ ...small, padding: '8px 0' }}>Photo</div>
        {imageError ? <p role="status" style={small}>This image format can be opened after downloading it.</p>
          : url && <img src={url} alt={item.name} draggable={false} onError={() => setImageError(true)} style={{ display: 'block', width: '100%', maxHeight: '45dvh', objectFit: 'contain' }} />}
      </>}
    </div>
    {total > 1 && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
      <button type="button" aria-label="Previous ticket" disabled={index === 0} onClick={() => onStep(-1)} style={{ ...arrow, opacity: index === 0 ? .4 : 1 }}>‹</button>
      <div style={{ ...small, textAlign: 'center' }}><strong aria-live="polite" style={{ color: '#e2e0ff' }}>{index + 1} of {total}</strong><br />Swipe or use arrows</div>
      <button type="button" aria-label="Next ticket" disabled={index === total - 1} onClick={() => onStep(1)} style={{ ...arrow, opacity: index === total - 1 ? .4 : 1 }}>›</button>
    </div>}
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: total > 1 || onRemove ? 'space-between' : 'flex-end', gap: 10, marginTop: 8 }}>
      {total > 1 && <button type="button" onClick={onList} style={buttonStyle}>All tickets</button>}
      {onRemove && <button type="button" onClick={onRemove} style={{ ...buttonStyle, color: '#fb7185' }}>Remove</button>}
      {url && <a href={url} download={item.name} style={{ ...buttonStyle, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', fontWeight: 700 }}>Download {pdf ? 'PDF' : 'photo'} ↓</a>}
    </div>
  </div>
}

const host = url => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }

// One line of a ticket card: tap the line to change it, "open" goes to the link.
export function Row({ label, dot, value, placeholder = 'add', onTap, href, open, onSave, inputValue, inputMode, type, startEditing = false }) {
  const [editing, setEditing] = useState(startEditing)
  if (editing) return <label className="tk-r tk-r--edit"><span>{label}</span><input autoFocus aria-label={label} type={type} inputMode={inputMode} defaultValue={inputValue ?? value}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} onBlur={e => { setEditing(false); onSave(e.target.value.trim()) }} /></label>
  return <div className="tk-r">
    <button type="button" onClick={onTap || (() => setEditing(true))}><span>{dot && <em style={{ background: dot }} />}{label}</span>{value ? <b>{value}</b> : <i>{placeholder}</i>}</button>
    {href && <a href={href} target="_blank" rel="noopener noreferrer">open ↗</a>}
    {open && <button type="button" className="tk-r__open" onClick={open}>open</button>}
  </div>
}

export default function TicketFiles({ account, concert, ticketTypes = [], onNewType, price, shopUrl, accessUrl, onSave, onEdit, onAddCosts, view, onChangeView }) {
  const picker = useRef(null)
  const mapPicker = useRef(null)
  const [files, setFiles] = useState([])
  const [keep, setKeep] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editingType, setEditingType] = useState(false)
  const [newType, setNewType] = useState('')
  const [adding, setAdding] = useState(null)
  useEffect(() => {
    let active = true
    readTicketRecord(account, concert.id).then(record => {
      if (!active) return
      setFiles(record?.files || [])
      setKeep(!!record?.keep)
    }).catch(() => {
      if (active) setError('Could not open saved tickets on this device.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [account, concert.id])

  const tickets = files.filter(file => file.kind !== 'seatmap')
  const seatMap = files.find(file => file.kind === 'seatmap')

  const save = async (update, retain) => {
    setBusy(true)
    setError('')
    try {
      const next = await updateTicketFiles(account, concert, update, retain)
      forgetTickets(account, concert.id, files.filter(file => !next.files.some(f => f.id === file.id)).map(file => file.id))
      setFiles(next.files)
      setKeep(next.keep)
    } catch {
      setError('Could not save the change. Check available device storage and try again.')
    } finally {
      setBusy(false)
    }
  }

  const add = kind => event => {
    const selected = [...event.target.files]
    event.target.value = ''
    const invalid = selected.map(validateTicketFile).find(Boolean)
    if (invalid) { setError(invalid); return }
    if (!selected.length) return
    const added = selected.map(file => ({ id: window.crypto.randomUUID(), name: file.name, file, ...(kind && { kind }) }))
    // A new seat map replaces the old one.
    save(current => [...(kind ? current.filter(file => file.kind !== kind) : current), ...added])
    setAdding(null)
    navigator.storage?.persist?.().catch(() => {})
  }
  const remove = id => { onChangeView(null); save(current => current.filter(file => file.id !== id)) }

  const change = patch => onSave({ ...concert, ...patch })
  const itemized = (concert.tickets || []).length > 0
  const typeText = [concert.ticketType || (concert.tickets || []).map(t => t.name).filter(name => name && name !== 'Ticket').join(' · '), ...(concert.ticketAddons || []), concert.ticketBlock].filter(Boolean).join(' · ')
  const chips = ticketTypes.includes(concert.ticketType) || !concert.ticketType ? ticketTypes : [concert.ticketType, ...ticketTypes]
  const savePrice = text => {
    const amount = parseFloat(text.replace(/[^\d.,]/g, '').replace(',', '.'))
    change({ ticketPrice: Number.isFinite(amount) ? amount : null })
  }

  return <section aria-label="Tickets">
    <input ref={picker} type="file" accept="application/pdf,.pdf,image/*,.svg" multiple disabled={busy} onChange={add()} hidden />
    <input ref={mapPicker} type="file" accept="application/pdf,.pdf,image/*,.svg" disabled={busy} onChange={add('seatmap')} hidden />

    <div className="tk-bx">
      <h3>Your ticket</h3>
      <Row label="Type" value={typeText} onTap={() => setEditingType(open => !open)} />
      {editingType && <div className="tk-type">
        <div>{chips.map(name => <button key={name} type="button" aria-pressed={concert.ticketType === name} onClick={() => change({ ticketType: concert.ticketType === name ? null : name })}>{name}</button>)}</div>
        <form className="tk-new" onSubmit={e => { e.preventDefault(); const name = newType.trim(); setNewType(''); if (!name) return; change({ ticketType: name }); if (!ticketTypes.includes(name)) onNewType?.(name) }}>
          <input aria-label="New ticket type" placeholder="New type…" value={newType} onChange={e => setNewType(e.target.value)} />
          <button type="submit">+ Add</button>
        </form>
        <input aria-label="Block or seat" placeholder="Block or seat" defaultValue={concert.ticketBlock || ''}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} onBlur={e => { if (e.target.value.trim() !== (concert.ticketBlock || '')) change({ ticketBlock: e.target.value.trim() }) }} />
      </div>}
      <Row label="Price" value={price} onTap={itemized ? onEdit : undefined} inputValue={concert.ticketPrice || ''} inputMode="decimal" onSave={savePrice} />
      <Row label="Bought at" value={concert.ticketSeller || host(shopUrl)} inputValue={concert.ticketSeller || ''} href={shopUrl} onSave={ticketSeller => change({ ticketSeller })} />
      <Row label="Order number" value={concert.ticketOrder || ''} onSave={ticketOrder => change({ ticketOrder })} />
      {seatMap ? <Row label="Seat map" value="" placeholder="open →" onTap={() => onChangeView('map')} />
        : <Row label="Seat map" value="" onTap={() => mapPicker.current?.click()} />}
      {onAddCosts && <Row label="Other costs" value="" onTap={onAddCosts} />}
    </div>

    <div className="tk-bx">
      <h3>Where your ticket is</h3>
      {loading && <div className="tk-r"><span>Loading saved tickets…</span></div>}
      {tickets.map((file, index) => <Row key={file.id} label={isPdf(file) ? 'PDF' : 'Photo'} value={file.name} onTap={() => onChangeView(index)} open={() => onChangeView(index)} />)}
      {(accessUrl || adding === 'link') && <Row key={'link' + adding} startEditing={adding === 'link'} label="Link" value={host(accessUrl)} inputValue={concert.ticketAccessUrl || ''} type="url" href={accessUrl} onSave={ticketAccessUrl => { setAdding(null); change({ ticketAccessUrl }) }} />}
      {(concert.ticketAccessNote || adding === 'app') && <Row key={'app' + adding} startEditing={adding === 'app'} label="App" value={concert.ticketAccessNote || ''} placeholder="which app?" onSave={ticketAccessNote => { setAdding(null); change({ ticketAccessNote }) }} />}
      {adding === 'choose' ? <div className="tk-add">
        <button type="button" disabled={busy} onClick={() => picker.current?.click()}>PDF or photo</button>
        {!accessUrl && <button type="button" onClick={() => setAdding('link')}>Link</button>}
        {!concert.ticketAccessNote && <button type="button" onClick={() => setAdding('app')}>App</button>}
      </div> : <div className="tk-r"><button type="button" disabled={busy} onClick={() => setAdding('choose')}><i>{busy ? 'Saving…' : '+ add a PDF, link or app'}</i></button></div>}
      {!!files.length && <Row label="After the show" value={keep ? 'keep files' : 'delete files'} onTap={() => save(current => current, !keep)} />}
    </div>

    {error && <p role="alert" style={{ color: '#fda4af', fontSize: 12 }}>{error}</p>}
    {view === 'map'
      ? seatMap && <ShowControlSheet title="Seat map" onClose={() => onChangeView(null)} maxHeight="92dvh" showDone={false}>
        <TicketFileViewer item={seatMap} index={0} total={1} onStep={() => {}} onList={() => {}} onRemove={() => remove(seatMap.id)} />
        <button type="button" onClick={() => mapPicker.current?.click()} style={buttonStyle}>Replace seat map</button>
      </ShowControlSheet>
      : <TicketFileSheet files={tickets} view={view} onChangeView={onChangeView} onRemove={remove} />}
  </section>
}

export function TicketFileSheet({ files, view, onChangeView, onRemove }) {
  const selected = typeof view === 'number' ? files[view] : null
  if (!files.length || (view !== 'list' && !selected)) return null
  return <ShowControlSheet title={view === 'list' ? 'Choose a ticket' : 'Saved ticket'} onClose={() => onChangeView(null)} maxHeight="92dvh" showDone={false}>
      {view === 'list' ? files.map((item, index) => (
        <button key={item.id} type="button" onClick={() => onChangeView(index)} style={{ ...buttonStyle, ...row, width: '100%', minHeight: 48, textAlign: 'left' }}>
          <span aria-hidden="true" style={{ background: '#211b33', color: '#a78bfa', borderRadius: 5, padding: '4px 6px', flexShrink: 0 }}>{isPdf(item) ? 'PDF' : 'IMG'}</span>
          <span style={{ color: '#e2e0ff', flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{item.name}</span><span aria-hidden="true">›</span>
        </button>
      )) : <TicketFileViewer key={selected.id} item={selected} index={view} total={files.length}
        onStep={step => onChangeView(Math.min(files.length - 1, Math.max(0, view + step)))} onList={() => onChangeView('list')} onRemove={onRemove && (() => onRemove(selected.id))} />}
  </ShowControlSheet>
}

export function OfflineTicketLibrary({ account, concerts, onCount }) {
  const [records, setRecords] = useState(null)
  const [selected, setSelected] = useState(null)
  const [view, setView] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    listOfflineTickets(account).then(items => {
      if (active) setRecords(items)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [account])
  useEffect(() => { if (records) onCount?.(records.length) }, [records, onCount])
  const record = records?.find(item => item.showId === selected)
  const remove = async item => {
    if (!window.confirm('Remove these ticket files from this device?')) return
    try {
      await updateTicketFiles(account, { id: item.showId }, () => [])
      setRecords(previous => previous.filter(entry => entry.showId !== item.showId))
    } catch {
      setError(true)
    }
  }
  return <>
    {error && <p role="alert" style={small}>Could not access saved files on this device.</p>}
    {!records && !error && <p style={small}>Loading saved files…</p>}
    {records?.length === 0 && <p style={small}>Tickets you add to shows will appear here.</p>}
    {records?.map(item => <div key={item.showId} style={row}>
      <button type="button" style={{ ...buttonStyle, flex: 1, textAlign: 'left' }} onClick={() => {
        setSelected(item.showId)
        setView(item.files.length === 1 ? 0 : 'list')
      }}>
        <strong>{concerts.find(concert => concert.id === item.showId)?.artist || item.showName || 'Show tickets'}</strong>
        <div style={small}>{[item.expiresOn, `${item.files.length} file${item.files.length === 1 ? '' : 's'}`, item.keep && 'Kept after show'].filter(Boolean).join(' · ')}</div>
      </button>
      <button type="button" onClick={() => remove(item)} style={buttonStyle}>Remove files</button>
    </div>)}
    {record && <TicketFileSheet files={record.files} view={view} onChangeView={setView} />}
  </>
}

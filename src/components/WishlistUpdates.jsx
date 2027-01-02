import { useBackButton } from '../hooks/useBackButton'
import { LEVEL } from '../lib/backStack'
import VenueLookup from './VenueLookup'
import { sellerLink, ticketSaleOpen, wishStepStates, needsWishDetails } from '../lib/ticketOptions'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { applyWishUpdates, checkWish, confirmWishDetails, proposedChanges, safeTicketUrl, summarizeWishCheck } from '../lib/wishlistUpdates'
import { savedVenueSources } from '../lib/venueSources'
import { validDate } from '../lib/calendar'
import {localDay,readDailyCheck,claimDailyCheck} from '../lib/dailyWishlist'

const Context = createContext(null)
const action = { background: 'none', border: 0, color: '#a78bfa', cursor: 'pointer', minHeight: 44, padding: '8px 2px', fontSize: 12 }
const muted = { color: '#9491b8', fontSize: 12, lineHeight: 1.5 }
const section = { borderBottom: '1px solid #29233c', padding: '12px 0' }
export function WishlistUpdateProvider({ children, settings = {}, concerts = [], account, ready = true, online = true }) {
  const [results, setResults] = useState({})
  const [sourceStatus, setSourceStatus] = useState({})
  const [progress, setProgress] = useState(null)
  const lock = useRef(false), controller = useRef(null)
  const latestConcerts = useRef(concerts)
  latestConcerts.current = concerts
  const dailyKey=account?`settracker:wishlist-daily:${account}`:null
  const dailySession=useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(()=>{
    if(!ready||!dailyKey||!concerts.some(c=>c.wishlist))return
    const timer=setTimeout(()=>{
      const missing = concerts.filter(needsWishDetails)
      const marker=dailyKey+localDay()
      if(dailySession.current===marker)return
      dailySession.current=missing.length ? marker : null
      const saved=readDailyCheck(localStorage,dailyKey)
      if(saved?.results)setResults(previous=>({...saved.results,...previous}))
      if(saved?.day===localDay()||!online||navigator.onLine===false){dailySession.current=null;return}
      if(lock.current){dailySession.current=null;return}
      if(missing.length && claimDailyCheck(localStorage,dailyKey))check(missing, {onlyMissing:true})
    },500)
    return ()=>clearTimeout(timer)
  },[ready,dailyKey,concerts,online])
  const wishIds=concerts.filter(needsWishDetails).map(c=>c.id)
  const check = async (concerts, {onlyMissing = false} = {}) => {
    if (lock.current || !online || navigator.onLine === false) return
    lock.current = true
    if(dailyKey&&wishIds.length&&wishIds.every(id=>concerts.some(c=>c.id===id)))claimDailyCheck(localStorage,dailyKey)
    const abort = new AbortController()
    controller.current = abort
    try {
      for (let index = 0; index < concerts.length && !abort.signal.aborted; index++) {
        const concert = latestConcerts.current.find(current => current.id === concerts[index].id)
        if (!concert?.wishlist || (onlyMissing && !needsWishDetails(concert))) continue
        setProgress({ done: index, total: concerts.length })
        setResults(previous => ({ ...previous, [concert.id]: { ...previous[concert.id], status: 'checking' } }))
        try {
          const previousResult = (dailyKey && readDailyCheck(localStorage,dailyKey)?.results?.[concert.id]) || results[concert.id];
          const checkedResult = await checkWish(concert, { signal: abort.signal, onProgress: state => setResults(previous=>({...previous,[concert.id]:{...previous[concert.id],status:'checking',progress:state}})), venues: settings.concertSearchSources?.venues !== false ? savedVenueSources(settings) : [], sources: ['ticketmaster','mojo'].filter(source => settings.concertSearchSources?.[source] !== false) })
          const latestPrevious = (dailyKey && readDailyCheck(localStorage,dailyKey)?.results?.[concert.id]) || previousResult;
          const result = summarizeWishCheck(concert, checkedResult, latestPrevious);
          setSourceStatus(previous => ({...previous,...Object.fromEntries((result.reports||[]).map(report=>[report.source,report]))}))
          setResults(previous => ({ ...previous, [concert.id]: result }))
          if(dailyKey){
            const saved=readDailyCheck(localStorage,dailyKey)
            try{localStorage.setItem(dailyKey,JSON.stringify({day:saved?.day||null,results:{...saved?.results,[concert.id]:result}}))}catch{/* Checking remains usable when storage is full. */}
          }
        } catch (error) {
          setResults(previous => ({ ...previous, [concert.id]: { ...previous[concert.id], status: 'error', checkedAt:new Date().toISOString(), message: abort.signal.aborted ? 'Check stopped or timed out. Try again.' : error.message } }))
        }
      }
    } finally { lock.current = false; setProgress(null) }
  }
  return <Context.Provider value={{ results, sourceStatus, check, progress, online, stop: () => controller.current?.abort(), reviewed: id => setResults(previous => { const result = {...previous[id],status:'saved',unread:false}; if(dailyKey){const saved=readDailyCheck(localStorage,dailyKey);try{localStorage.setItem(dailyKey,JSON.stringify({day:saved?.day||null,results:{...saved?.results,[id]:result}}))}catch{}} return {...previous,[id]:result}; }) }}>{children}</Context.Provider>
}

function statusText(result) {
  if (!result) return ''
  if (result.status === 'checking') return result.progress ? `Checking sources · ${result.progress.done}/${result.progress.total}${result.progress.found ? ' · '+result.progress.found+' matches found' : ''}` : 'Checking…'
  if (result.status === 'error') return 'No sources could be checked · try again'
  if (result.status === 'saved') return 'Updates saved'
  if (result.unread) return 'New information found · awaiting acceptance' + (result.limited ? ' · latest check incomplete' : '');
  if (result.repeat && result.status === 'found') return (result.newCount ? 'New information found · review updates' : 'No new information found') + (result.limited ? ' · some sources could not be fully checked' : '');
  if (result.repeat && result.status === 'empty') return result.locked ? 'The selected show was not found in checked sources · saved details kept' : 'No new information found';
  if (result.status === 'partial') return `Checked ${result.checkedSources || 0}/${result.totalSources || result.reports?.length || 0} sources · no matches found · coverage incomplete`
  if (result.status === 'skipped') return 'Enabled sources don’t cover this location'
  if (result.status === 'empty') return `Checked ${result.checkedSources || result.reports?.length || 0} sources · no matching listings`
  return result.exact ? 'Show found · review details' : 'Possible matches · choose a show'
}
export function WishlistUpdateBadge({ concert }) {
  const ctx = useContext(Context)
  const result = ctx?.results[concert.id];
  const text = result?.status === 'checking' ? 'Checking…' : needsWishDetails(concert) && result?.unread ? 'New details' : ''
  if (!concert.wishlist || !text) return null
  return <span style={{ display: 'block', color: '#75d9b1', fontSize: 11, fontFamily: "'DM Sans', sans-serif", fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>{text}</span>
}
export function WishlistCheckAll({ concerts }) {
  const ctx = useContext(Context)
  const wishes = concerts.filter(needsWishDetails)
  if (!wishes.length && !ctx.progress) return null
  return <div style={{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:8,marginBottom:4}}>
    {ctx.progress && <span role="status" style={muted}>{ctx.progress.done + 1}/{ctx.progress.total}</span>}
    <button type="button" style={action} disabled={!ctx.online && !ctx.progress}
      onClick={() => ctx.progress ? ctx.stop() : ctx.check(wishes, {onlyMissing:true})}>
      {ctx.progress ? 'Stop' : ctx.online ? 'Find missing details ↻' : 'Connect to check'}
    </button>
  </div>
}

// A row that reads like the others and turns into a field when tapped.
function PlanRow({ label, value, placeholder, onSave, inputMode }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <label className="st-r st-r--edit"><span>{label}</span><input autoFocus aria-label={label} inputMode={inputMode} defaultValue={value} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{setEditing(false);onSave(e.target.value)}} /></label>
  return <button type="button" className="st-r" onClick={()=>setEditing(true)}><span>{label}</span><b className={value?'':'st-r__go'}>{value||placeholder}</b></button>
}

export default function WishlistUpdateDetails({ concert, onSave, onGotTickets, onNotGoing }) {
  const ctx = useContext(Context), result = ctx.results[concert.id]
  const [candidate, setCandidate] = useState(null), [selected, setSelected] = useState([])
  useBackButton(() => { if (!busy) setCandidate(null) }, candidate !== null, LEVEL.popup)
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [editingStep, setEditingStep] = useState(null), [draft, setDraft] = useState({})
  const [ticketChoice,setTicketChoice]=useState(''), [newOption,setNewOption]=useState({label:'',url:'',description:''})
  const closeRef = useRef(null)
  useEffect(() => {
    if (!candidate) return
    const previous = document.activeElement
    closeRef.current?.focus()
    const keyboard = event => {
      if (event.key === 'Escape' && !busy) setCandidate(null)
      if (event.key === 'Tab') {
        const items = [...closeRef.current.closest('[role="dialog"]').querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]')]
        const first = items[0], last = items.at(-1)
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', keyboard)
    return () => { document.removeEventListener('keydown', keyboard); previous?.focus() }
  }, [candidate, busy])
  const review = event => { setCandidate(event); setSelected(proposedChanges(concert, event).map(change => change.key)); setConfirmed(result?.exact || false); setError('') }
  const save = async (keys = selected) => {
    setBusy(true); setError('')
    try {
      const response = await onSave(applyWishUpdates(concert, candidate, keys), {notify:true})
      if (response?.error) throw Error('Could not save updates. Please try again.')
      if(proposedChanges(concert,candidate).every(c=>keys.includes(c.key)))ctx.reviewed(concert.id); setCandidate(null)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const fields = [
    [['artist','Artist','text']],
    [['venue','Venue','text'],['city','City','text'],['country','Country','text']],
    [['date','Show date','date']],
    [['ticketSaleAt','Sale starts','datetime-local'],['ticketSaleLink','Ticket website','url']],
  ]
  const saleTime = new Date(concert.ticketSaleAt || '').getTime()
  const pendingEvents=result?.status==='found'?result.events:[]
  const states=wishStepStates(concert,pendingEvents,proposedChanges)
  const buyUrl=sellerLink(concert.ticketSaleLink)
  const canBuy=!!buyUrl&&ticketSaleOpen(concert)
  const values = [concert.artist || 'Add artist', [concert.venue,concert.city,concert.country].filter(Boolean).join(' · ') || 'Venue not announced', validDate(concert.date) ? new Date(concert.date+'T12:00:00').toLocaleDateString([], {dateStyle:'medium'}) : 'Date not announced', Number.isFinite(saleTime) ? (saleTime <= Date.now() ? 'Sale started · ' : 'Sale starts · ') + new Date(saleTime).toLocaleString([], {dateStyle:'medium',timeStyle:'short'}) : 'Sale date unknown']
  const editStep = index => { setEditingStep(index); setDraft(Object.fromEntries(fields[index].map(([key])=>[key,key==='date'&&!validDate(concert.date)?'':concert[key]||'']))); setError('') }
  const saveStep = async () => {
    if(editingStep===0&&!draft.artist?.trim()){setError('Enter an artist.');return}
    if(editingStep===3&&draft.ticketSaleLink){try{const u=new URL(draft.ticketSaleLink);if(!['https:','http:'].includes(u.protocol))throw Error()}catch{setError('Enter a valid ticket website.');return}}
    setBusy(true);setError('')
    try{const patch=Object.fromEntries(fields[editingStep].map(([key])=>[key,key==='date'&&!draft[key]?'9999-12-31':draft[key]?.trim()||'']));const response=await onSave(confirmWishDetails(concert,{...concert,...patch},Object.keys(patch)),{notify:true});if(response?.error)throw Error('Could not save this detail.');setEditingStep(null)}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const missingDetails = needsWishDetails(concert)
  const checked = result?.checkedAt || concert.discovery?.checkedAt
  const saleStamp = new Date(concert.ticketSaleAt || '').getTime()
  const saleText = Number.isFinite(saleStamp) ? new Date(saleStamp).toLocaleString([], {weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'not announced'
  const prices = (concert.ticketOptions||[]).map(o=>o.priceRange).filter(Boolean)
  const priceText = prices.length ? (()=>{const lo=Math.min(...prices.map(p=>+p.min)),hi=Math.max(...prices.map(p=>+p.max));const cur=prices[0].currency==='EUR'?'€':prices[0].currency+' ';return lo===hi?cur+lo:cur+lo+' – '+cur+hi})() : 'not found yet'
  const savePlan = async patch => { const response = await onSave({...concert,...patch},{notify:true}); if(response?.error)setError('Could not save this.') }
  const stepRows = (labels, formOnly = false) => labels.map(label => { const index = ['Who?','Where?','When?','Tickets?'].indexOf(label); return <div key={label} style={formOnly&&editingStep!==index?{display:"none"}:section}>
      <div hidden={formOnly}><button type="button" disabled={busy} onClick={()=>{if(index===3&&canBuy)window.open(buyUrl,'_blank','noopener,noreferrer');else editStep(index)}} style={{...action,display:'flex',alignItems:'center',gap:12,textAlign:'left',width:'100%',color:'#c4c2f0'}}>
        <span aria-label={states[index]==='saved'?'Saved':states[index]==='pending'?'Found · not accepted':'Missing'} style={{background:states[index]==='saved'?'#123c30':states[index]==='pending'?'#493313':'#421f2b',color:states[index]==='saved'?'#6ee7b7':states[index]==='pending'?'#fbbf24':'#fda4af',borderRadius:'50%',width:28,height:28,display:'grid',placeItems:'center',flexShrink:0}}>{states[index]==='saved'?'✓':states[index]==='pending'?'!':index+1}</span>
        <span style={{flex:1}}><strong>{label}</strong><span style={{...muted,display:'block',marginTop:2}}>{values[index]}</span></span><span>›</span>
      </button>
      {index===3&&<button type="button" disabled={busy} style={action} onClick={()=>editStep(3)}>Edit ticket details</button>}
      </div>
      {editingStep===index&&<form onSubmit={e=>{e.preventDefault();saveStep()}}>
        {fields[index].map(([key,title,type])=><label key={key} style={{...muted,display:'block',marginTop:10}}>{title}<input type={type} value={draft[key]||''} onChange={e=>setDraft({...draft,[key]:e.target.value})} disabled={busy} style={{display:'block',width:'100%',boxSizing:'border-box',background:'#13131f',color:'#c4c2f0',border:'1px solid #3d3564',borderRadius:8,padding:12,fontSize:16}}/></label>)}
        {index===1&&<VenueLookup name={draft.venue||''} city={draft.city||''} country={draft.country||''} onChoose={venue=>setDraft(d=>({...d,venue:venue.name,city:venue.city,country:venue.country}))}/>}
        <button type="submit" disabled={busy} style={action}>{busy?'Saving…':'Save detail'}</button><button type="button" disabled={busy} style={{...action,marginLeft:16}} onClick={()=>setEditingStep(null)}>Cancel</button>
      </form>}
    </div> })
  return <div style={{ marginBottom: 16 }}>
    <section className="st-bx"><h3>Tickets</h3>
      <button type="button" className="st-r" disabled={busy} onClick={()=>editStep(3)}><span>On sale</span><b>{saleText}</b></button>
      <button type="button" className="st-r" disabled={busy} onClick={()=>{if(buyUrl)window.open(buyUrl,'_blank','noopener,noreferrer');else editStep(3)}}><span>Buy at</span><b className="st-r__go">{buyUrl?new URL(buyUrl).hostname.replace(/^www\./,'')+' ↗':'add website'}</b></button>
      <div className="st-r"><span>Price</span><b>{priceText}</b></div>
      {stepRows(['Tickets?'],true)}
      <details style={{...muted,marginTop:12}}><summary style={{padding:'12px 0',cursor:'pointer'}}>Ticket options{concert.ticketOptions?.length?' · '+concert.ticketOptions.length:''}</summary>
        {(concert.ticketOptions||[]).map((option,i)=><div key={option.id||i} style={section}>
          <label style={{display:'flex',gap:8,alignItems:'center'}}><input type="radio" name={'ticket-option-'+concert.id} checked={ticketChoice===String(i)} onChange={()=>setTicketChoice(String(i))}/><strong>{option.label}</strong></label>
          {option.description&&<p>{option.description}</p>}
          {option.priceRange&&<p>{option.priceRange.currency} {option.priceRange.min}–{option.priceRange.max} · published range</p>}
          {option.status&&<p>{option.status}</p>}
          {sellerLink(option.url)&&<a href={sellerLink(option.url)} target="_blank" rel="noopener noreferrer" style={action}>View this ticket option ↗</a>}
        </div>)}
        <form onSubmit={async e=>{e.preventDefault();if(!newOption.label.trim()){setError('Name the ticket option.');return}if(newOption.url&&!sellerLink(newOption.url)){setError('Enter a valid seller link.');return}setBusy(true);setError('');try{const response=await onSave({...concert,ticketOptions:[...(concert.ticketOptions||[]),{...newOption,id:crypto.randomUUID(),label:newOption.label.trim(),url:sellerLink(newOption.url)}]},{notify:true});if(response?.error)throw Error('Could not save ticket option.');setNewOption({label:'',url:'',description:''})}catch(e){setError(e.message)}finally{setBusy(false)}}}>
          {[['label','Ticket type (GA, Golden Circle, VIP1…)'],['url','Seller link (optional)'],['description','Price / package details (optional)']].map(([key,label])=><label key={key} style={{display:'block',marginTop:10}}>{label}<input value={newOption[key]} onChange={e=>setNewOption({...newOption,[key]:e.target.value})} disabled={busy} style={{width:'100%',boxSizing:'border-box',fontSize:16,padding:10,background:'#13131f',color:'#c4c2f0',border:'1px solid #3d3564',borderRadius:8}}/></label>)}
          <button type="submit" disabled={busy} style={action}>Add ticket option</button>
        </form>
      </details>
      <details style={{...muted,marginTop:12}}><summary style={{padding:'12px 0',cursor:'pointer'}}>Advanced</summary>
      <p style={{...muted,margin:'4px 0 0'}}>{['artist','venue','date','tickets'].filter((_,i)=>states[i]!=='saved').length?'Details still missing: '+['artist','venue','date','tickets'].filter((_,i)=>states[i]!=='saved').join(', ')+'.':''}</p>
    {missingDetails && <button type="button" disabled={!!ctx.progress||busy||!ctx.online}
      style={{...action,width:'100%',marginTop:12}} onClick={()=>ctx.check([concert])}>
      {!ctx.online?'Connect to check':result?.status==='checking'?'Checking…':'Find missing details ↻'}
    </button>}

    {result?.status==='checking'&&<button type="button" style={action} onClick={ctx.stop}>Stop checking</button>}
    <p style={muted}>{checked?'Last checked '+new Date(checked).toLocaleString():missingDetails?'Not checked yet':'Details confirmed'}</p>
    {result&&<p role="status" style={muted}>{statusText(result)}</p>}
    {!!result?.events?.length&&result.status!=='checking'&&<details open={!result.repeat || result.newCount > 0}><summary style={muted}>{result.repeat && !result.newCount ? 'Previously found details' : 'Review found details'}</summary>{result.events.map(event=><button type="button" key={event.id} style={{...action,display:'block',textAlign:'left',width:'100%',borderBottom:'1px solid #29233c'}} onClick={()=>review(event)}>{event.artist}<span style={{...muted,display:'block'}}>{event.date} · {event.venue} · {event.city}{event.ticketOptions?.length>1?' · '+event.ticketOptions.length+' ticket options':''}</span>{result.exact?'Review found details →':'Choose this show →'}</button>)}</details>}
      <details style={muted}><summary style={{padding:'12px 0',cursor:'pointer'}}>Sources checked</summary>{result?.reports?.map((report,i)=><p key={i}>{report.source}: {report.error||report.skipped||(report.count?report.count+' matches':'No matches')}{report.reader?' · '+report.reader:''}{report.cached?' · cached (up to 5 min)':''}{report.reader&&report.checkedAt?' · fetched '+new Date(report.checkedAt).toLocaleTimeString():''}{report.warning?' · '+report.warning:''}</p>)}{result?.message&&!result.reports?.length&&<p>{result.message}</p>}<button type="button" disabled={!!ctx.progress||busy||!ctx.online} style={action} onClick={()=>ctx.check([concert])}>Refresh sources ↻</button><p>Coverage varies. No results does not mean sold out.</p>{result?.limited&&<p>Other listings may exist beyond the checked pages.</p>}</details>
      </details>
    </section>
    <section className="st-bx"><h3>Decide</h3>
      <PlanRow key={'w'+(concert.friends||[]).join()} label="Going with" value={(concert.friends||[]).join(', ')} placeholder="add friends" onSave={v=>{const names=v.split(',').map(n=>n.trim()).filter(Boolean);if(names.join()!==(concert.friends||[]).join())savePlan({friends:names,...(names.length?{solo:false}:{})})}} />
      <PlanRow key={'b'+(concert.budget||'')} label="Budget" value={concert.budget||''} placeholder="add budget" inputMode="decimal" onSave={v=>{if(v.trim()!==String(concert.budget||''))savePlan({budget:v.trim()})}} />
      <PlanRow key={'n'+(concert.notes||'')} label="Notes" value={concert.notes||''} placeholder="add notes" onSave={v=>{if(v!==(concert.notes||''))savePlan({notes:v})}} />
    </section>
    {error&&!candidate&&<p role="alert" style={{color:'#fda4af'}}>{error}</p>}
    <div className="st-actions"><button type="button" disabled={busy} className="st-actions__main" onClick={()=>onGotTickets(ticketChoice!==''?concert.ticketOptions?.[Number(ticketChoice)]:null)}>I got tickets →</button>{onNotGoing&&<button type="button" disabled={busy} onClick={onNotGoing}>Not going</button>}</div>
    {candidate && createPortal(<div style={{ position: 'fixed', inset: 0, background: '#000b', zIndex: 6000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="wish-review-title" style={{ width: '100%', maxWidth: 480, maxHeight: '90dvh', overflowY: 'auto', boxSizing: 'border-box', background: '#13131f', color: '#e2e0ff', borderRadius: '16px 16px 0 0', padding: '16px 20px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 id="wish-review-title" style={{ fontSize: 18 }}>Review updates</h2><button ref={closeRef} type="button" style={action} disabled={busy} onClick={() => setCandidate(null)}>Close</button></div>
        <p>{candidate.artist}</p><p style={muted}>{candidate.date} · {candidate.venue} · {candidate.city}</p>
        {candidate.ticketOptions?.map(option=><details key={option.id} style={muted}><summary style={{padding:'8px 0'}}>{option.label}</summary><p>{option.description||'See the seller for package details.'}</p>{option.priceRange&&<p>{option.priceRange.currency} {option.priceRange.min}–{option.priceRange.max} · published range</p>}<a href={sellerLink(option.url)} target="_blank" rel="noopener noreferrer" style={action}>View listing ↗</a></details>)}
        {!result?.exact && <label style={{ display: 'flex', gap: 10, padding: '12px 0', fontSize: 13 }}><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} />This is the show I mean.</label>}
        {proposedChanges(concert, candidate).map(change => <label key={change.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, ...section, fontSize: 13, overflowWrap: 'anywhere' }}>
          <input type="checkbox" checked={selected.includes(change.key)} disabled={busy} onChange={e => setSelected(previous => e.target.checked ? [...previous, change.key] : previous.filter(key => key !== change.key))} />
          <span>{change.label}<span style={{ ...muted, display: 'block' }}>{change.before || 'Not saved'} →</span><span style={{ color: '#75d9b1' }}>{change.after}</span><button type="button" disabled={!confirmed||busy} style={{...action,display:'block'}} onClick={e=>{e.preventDefault();save([change.key])}}>Use this detail</button></span>
        </label>)}
        {!!proposedChanges(concert,candidate).length&&<button type="button" disabled={!confirmed||busy} style={action} onClick={()=>save(proposedChanges(concert,candidate).map(c=>c.key))}>Accept all found details</button>}
        {!proposedChanges(concert, candidate).length && <p style={muted}>No changes to show details. You can save the latest ticket status below.</p>}
        <p style={muted}>Reported status: {candidate.status || 'Unknown'}<br />Checked: {candidate.checkedAt ? new Date(candidate.checkedAt).toLocaleString() : 'this session'}</p>
        <a href={safeTicketUrl(candidate.url,candidate)} target="_blank" rel="noopener noreferrer" style={action}>Source: {candidate.source} ↗</a>
        <p style={muted}>Only selected details and this check’s source/status will be saved. Your notes stay unchanged.</p>
        {error && <p role="alert" style={{ color: '#fda4af' }}>{error}</p>}
        <button type="button" disabled={!confirmed || busy} onClick={()=>save()} style={{ ...action, width: '100%', background: '#a78bfa', color: '#0c0c14', borderRadius: 9, fontWeight: 700, opacity: !confirmed || busy ? 0.5 : 1 }}>{busy ? 'Saving…' : 'Save selected details'}</button>
      </div>
    </div>, document.body)}
  </div>
}

export function ConcertSearchSettings({ settings, onChange }) {
  const ctx=useContext(Context)
  const state = source => ctx?.sourceStatus[source] ? (ctx.sourceStatus[source].skipped ? 'Outside coverage' : ctx.sourceStatus[source].error ? 'Unavailable / partial' : 'Working')+' · '+new Date(ctx.sourceStatus[source].checkedAt).toLocaleString() : null
  const rows = [
    ['venues', 'Saved venue websites', `${savedVenueSources(settings).length} saved`],
    ['ticketmaster', 'Ticketmaster', state('ticketmaster') || 'ticket listings'],
    ['mojo', 'MOJO', state('mojo') || 'Dutch promoter agenda'],
  ]
  return <div>
    <p className="st-sources__about">Public listings, no account needed. AFAS Live uses its own agenda; other saved venue websites get a limited page check. Save to apply.</p>
    {rows.map(([source, name, note]) => <label key={source} className="st-sources__row">
      <span><b>{name}</b><small>{note}</small></span>
      <input type="checkbox" checked={settings.concertSearchSources?.[source] !== false} onChange={e=>onChange({...settings.concertSearchSources,[source]:e.target.checked})}/>
    </label>)}
  </div>
}

import { apiFetch } from './api.js'
import { groupTicketEvents, mergeTicketOptions } from './ticketOptions.js'
import { discoveryCountry, wishlistDraft } from './discovery.js'
import { validDate } from './calendar.js'

const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export const updateFields = { date: 'Show date', venue: 'Venue', city: 'City', country: 'Country', ticketSaleAt: 'Ticket sale (your local time)', ticketSaleLink: 'Ticket seller' }
export function confirmWishDetails(before, after, fields) {
  if (!before?.wishlist || !after.wishlist) return after
  if (after.discovery?.snapshot !== before.discovery?.snapshot) return after
  const keys = fields || ['artist', ...Object.keys(updateFields)].filter(key => before[key] !== after[key])
  if (!keys.length) return after
  return { ...after, wishConfirmedFields: { ...after.wishConfirmedFields,
    ...Object.fromEntries(keys.map(key => [key, after[key]])) } }
}
export function safeTicketUrl(value, event) {
  try {
    const url = new URL(value)
    if(event?.venueWebsite && value===event.url && url.protocol==='https:' && !url.username && !url.password)return url.href
    return url.protocol === 'https:' && /(^|\.)(ticketmaster\.(nl|be|de|fr|com|co\.uk)|mojo\.nl)$/i.test(url.hostname) ? url.href : ''
  } catch { return '' }
}
export function isSameWish(concert, event) {
  if (concert.discovery?.id) {
    const saved = concert.discovery;
    if ([event.id,...(event.listingIds || [])].some(id => [saved.id,...(saved.listingIds || [])].includes(id))) return true;
    return (saved.date || concert.date) === event.date && normalize(saved.artist || concert.artist) === normalize(event.artist) && !!normalize(saved.venue || concert.venue) && normalize(saved.venue || concert.venue) === normalize(event.venue);
  }
  if (concert.discovery?.id === event.id || event.listingIds?.includes(concert.discovery?.id)) return true
  return validDate(concert.date) && concert.date === event.date &&
    normalize(concert.artist) === normalize(event.artist) &&
    !!normalize(concert.venue) && normalize(concert.venue) === normalize(event.venue)
}
export function proposedChanges(concert, event) {
  const draft = wishlistDraft(event)
  draft.ticketSaleLink = safeTicketUrl(event.url,event)
  const changes = Object.entries(updateFields).flatMap(([key, label]) => {
    const value = draft[key]
    const current = key === 'date' && !validDate(concert.date) ? '' : concert[key] || ''
    if (!value || current === value || (key === 'date' && !validDate(value))) return []
    return [{ key, label, before: current, after: value }]
  })
  const merged=mergeTicketOptions(concert.ticketOptions,event.ticketOptions)
  if(event.ticketOptions?.length && JSON.stringify(merged)!==JSON.stringify(concert.ticketOptions||[]))changes.push({key:'ticketOptions',label:'Ticket options',before:(concert.ticketOptions||[]).map(o=>o.label).join(', '),after:merged.map(o=>o.label).join(', ')})
  return changes
}
export function applyWishUpdates(concert, event, selected) {
  if (!concert.wishlist) throw Error('This show is no longer in Want to go.')
  const changes = proposedChanges(concert, event).filter(change => selected.includes(change.key))
  return {
    ...concert,
    ...Object.fromEntries(changes.map(change => [change.key, change.key==='ticketOptions'?mergeTicketOptions(concert.ticketOptions,event.ticketOptions):change.after])),
    discovery: {
      ...concert.discovery, id: event.id, source: event.source, url: safeTicketUrl(event.url,event),
      status: event.status, checkedAt: event.checkedAt, venueWebsite: !!event.venueWebsite,
      accepted: true, listingIds: event.listingIds || [event.id], artist: event.artist, date: event.date, venue: event.venue,
      snapshot: eventSnapshot(event),
    },
  }
}
// Ignore fetch timestamps and source ordering when deciding whether information is new.
export function eventSnapshot(event) {
  return JSON.stringify([
    ...['artist','date','venue','city','country','saleStart','ticketSaleAt','url','status','startTime'].map(key=>event[key] || ''),
    (event.ticketOptions || []).map(option=>JSON.stringify([option.id,option.label,option.url,option.status,option.description,option.priceRange?.currency,option.priceRange?.min,option.priceRange?.max])).sort(),
  ])
}
export function summarizeWishCheck(concert, result, previous) {
  const seen = {...previous?.seen};
  for (const event of previous?.events || []) if (!seen[event.id]) seen[event.id] = eventSnapshot(event);
  if (concert.discovery?.snapshot && !seen[concert.discovery.id]) seen[concert.discovery.id] = concert.discovery.snapshot;
  const repeat = !!(previous?.checkedAt || concert.discovery?.checkedAt);
  const newCount = result.events.filter(event => seen[event.id] !== eventSnapshot(event)).length;
  for (const event of result.events) seen[event.id] = eventSnapshot(event);
  const unread = newCount > 0 || !!previous?.unread;
  return {...result, repeat, newCount, seen, unread,
    events: result.events.length ? result.events : unread ? previous?.events || [] : [],
  };
}
export async function checkWish(concert, { fetcher = apiFetch, signal, sources = ['ticketmaster', 'mojo'], venues = [], now = new Date(), budgetMs = 15000, sourceMs = 10000, onProgress = () => {} } = {}) {
  if (!String(concert.artist || '').trim()) throw Error('Add an artist before checking.')
  const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
  const locked = !!concert.discovery?.id;
  const venueName = concert.discovery?.venue || concert.venue;
  const relevantVenues = locked ? venues.filter(venue=>normalize(venue.name)===normalize(venueName)) : venues;
  const queue = [...sources,...[...relevantVenues].sort((a,b)=>Number(normalize(b.name)===normalize(concert.venue))-Number(normalize(a.name)===normalize(concert.venue)))]
  if(!queue.length)throw Error('Enable a concert search source in Settings → Integrations.')
  const deadline=Date.now()+budgetMs, events=new Map(),reports=new Array(queue.length)
  let next=0,completed=0,budgetSpent=false
  const publish=()=>onProgress({done:completed,total:queue.length,found:events.size})
  const worker=async()=>{
    while(next<queue.length){
      const index=next++,source=queue[index],venueSource=typeof source==='object'
      const report={source:venueSource?source.name:source,count:0,pages:0,error:null,skipped:null,warning:null,checkedAt:new Date().toISOString()}
      reports[index]=report
      if(signal?.aborted||budgetSpent||Date.now()>=deadline){report.error=signal?.aborted?'Stopped before checking this source.':'Not checked within the time limit.';completed++;publish();continue}
      const controller=new AbortController(),stop=()=>controller.abort()
      signal?.addEventListener('abort',stop,{once:true})
      let timer
      const aborted=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error(signal?.aborted?'Check stopped.':'Source timed out.')),{once:true}))
      // Timers can fire just before Date.now() reaches the deadline, so a timer
      // capped by the budget marks it spent itself.
      const left=deadline-Date.now()
      timer=setTimeout(()=>{if(left<=sourceMs)budgetSpent=true;stop()},Math.min(sourceMs,left))
      try {
        for(let page=1;page<=2;page++){
          const params=venueSource?{artist:concert.artist,today,website:source.url,venueName:source.name}:{artist:concert.artist,country:discoveryCountry(concert.country),today,source,page:String(page)}
          const request=async()=>{const response=await fetcher((venueSource?'/api/venue-updates?':'/api/upcoming?')+new URLSearchParams(params),{signal:controller.signal});const data=await response.json();if(!response.ok||!Array.isArray(data.events))throw Error(data.error||'Source unavailable');return data}
          const data=await Promise.race([request(),aborted])
          if(data.skipped){report.skipped=data.skipped;break}
          report.pages++;report.reader=data.reader||null;report.cached=!!data.cached;report.warning=data.warning||null;report.checkedAt=data.checkedAt||report.checkedAt
          for(const event of data.events){if(typeof event.artist!=='string'||!event.id||!safeTicketUrl(event.url,event))continue;events.set(event.id,event);report.count++}
          if(!data.hasMore||venueSource)break
          if(page===2)report.warning='More pages available; quick check is limited to two pages.'
        }
      }catch(error){report.error=error.message}
      finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);completed++;publish()}
    }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker))
  const candidates=groupTicketEvents([...events.values()]),exact=candidates.filter(event=>isSameWish(concert,event))
  const incomplete=reports.some(r=>r.error||r.warning),checked=reports.filter(r=>r.pages>0).length
  const matches=locked?exact:exact.length?exact:candidates;
  return {events:matches,locked,exact:exact.length===1,checkedAt:new Date().toISOString(),limited:incomplete,reports,checkedSources:checked,totalSources:queue.length,status:matches.length?'found':incomplete?(checked?'partial':'error'):reports.every(r=>r.skipped)?'skipped':'empty',message:reports.filter(r=>r.error).map(r=>r.source+': '+r.error).join(' · ')}
}

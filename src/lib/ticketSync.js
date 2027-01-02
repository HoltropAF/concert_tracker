// * Ticket files live on the device. "Sync" also keeps a copy in the account's private
// * "tickets" bucket, under <user>/<show>/<file id>~<kind>~<name>, and brings back what this
// * device is missing. Nothing is sent without the button.
import { supabase } from './supabase.js'
import { readTicketKey, ticketKey } from './ticketKeys.js'
import { listOfflineTickets, ticketExpiry, ticketFileLimit, updateTicketFiles } from './ticketFiles.js'

const BUCKET = 'tickets'
const PAGE = 100

// * Removed files are remembered, so a file you deleted (also while offline) never comes back.
const removedKey = account => `settracker.ticketsRemoved.${account}`
const readRemoved = account => { try { return JSON.parse(localStorage.getItem(removedKey(account))) || [] } catch { return [] } }
export function forgetTickets(account, showId, ids) {
  if (!ids.length) return
  try { localStorage.setItem(removedKey(account), JSON.stringify([...readRemoved(account), ...ids.map(id => `${showId}/${id}`)].slice(-200))) } catch { /* private mode */ }
}

async function userId() {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) throw new Error('Sign in to sync your ticket files.')
  return data.user.id
}
async function list(prefix) {
  const out = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: PAGE, offset })
    if (error) throw error
    out.push(...(data || []))
    if (!data || data.length < PAGE) return out
  }
}
// Every stored ticket file as { show, key, id, name, kind }.
async function cloudFiles(uid) {
  const out = []
  for (const folder of await list(uid)) {
    for (const item of await list(`${uid}/${folder.name}`)) {
      const file = readTicketKey(item.name)
      if (file) out.push({ ...file, show: folder.name, key: `${uid}/${folder.name}/${item.name}` })
    }
  }
  return out
}
const remove = async keys => {
  for (let i = 0; i < keys.length; i += 50) {
    const { error } = await supabase.storage.from(BUCKET).remove(keys.slice(i, i + 50))
    if (error) throw error
  }
}

export async function syncTickets(account, concerts, today) {
  const uid = await userId()
  const gone = new Set(readRemoved(account))
  let cloud = await cloudFiles(uid)
  await remove(cloud.filter(f => gone.has(`${f.show}/${f.id}`)).map(f => f.key))
  cloud = cloud.filter(f => !gone.has(`${f.show}/${f.id}`))
  try { localStorage.removeItem(removedKey(account)) } catch { /* private mode */ }

  let uploaded = 0, downloaded = 0, failed = 0
  const records = await listOfflineTickets(account)
  const local = new Set(records.flatMap(r => r.files.map(f => `${r.showId}/${f.id}`)))
  const stored = new Set(cloud.map(f => `${f.show}/${f.id}`))
  for (const record of records) {
    for (const file of record.files) {
      if (stored.has(`${record.showId}/${file.id}`) || file.file.size > ticketFileLimit) continue
      const type = file.file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg')
      const { error } = await supabase.storage.from(BUCKET).upload(`${uid}/${record.showId}/${ticketKey(file)}`, file.file, { upsert: true, contentType: type })
      if (error) failed++; else uploaded++
    }
  }
  const shows = new Map(concerts.map(c => [c.id, c]))
  for (const item of cloud) {
    const show = shows.get(item.show)
    const past = show && ticketExpiry(show) < today
    // Old tickets stay in the account but aren't brought back; seat maps always are.
    if (!show || local.has(`${item.show}/${item.id}`) || (past && item.kind !== 'seatmap')) continue
    const { data, error } = await supabase.storage.from(BUCKET).download(item.key)
    if (error) { failed++; continue }
    const added = { id: item.id, name: item.name, file: new File([data], item.name, { type: data.type }), ...(item.kind && { kind: item.kind }) }
    await updateTicketFiles(account, show, files => [...files.filter(f => f.id !== added.id), added], past ? true : undefined)
    downloaded++
  }
  return { uploaded, downloaded, failed }
}

// * For "delete everything".
export async function deleteCloudTickets() {
  const uid = await userId()
  try { await remove((await cloudFiles(uid)).map(f => f.key)) }
  catch (error) { if (!/bucket not found/i.test(error.message)) throw error }
}

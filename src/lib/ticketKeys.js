// * How a ticket file is named in the account. No app imports, so tests can use it.
// Storage keys only take plain characters, so the file name travels as base64.
const encode = text => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const decode = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))
export const ticketKey = file => `${file.id}~${file.kind || 'ticket'}~${encode(String(file.name || 'ticket').slice(-60))}`
export function readTicketKey(key) {
  const [id, kind, name] = String(key).split('~')
  if (!id || !kind || !name) return null
  try { return { id, ...(kind !== 'ticket' && { kind }), name: decode(name) } } catch { return null }
}

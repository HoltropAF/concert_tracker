import {useState} from 'react'
import {createCompleteBackup, restoreCompleteBackup, validateBackup, MAX_BACKUP_BYTES} from '../lib/completeBackup'
import {onDevice} from '../lib/onDevice'
import {listUserPhotos, downloadBackupPhoto, uploadBackupPhoto} from '../lib/photos'

export default function CompleteBackup({concerts,settings,onSaveConcert,onUpdateAll,userEmail,part,onDownloaded}) {
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [error,setError] = useState('')
  const [pending,setPending] = useState(null)
  const guest = onDevice(userEmail)
  const run = async action => {
    setBusy(true); setError('')
    try { await action() } catch(e) { setError(e.message); setMessage('') }
    finally { setBusy(false) }
  }
  const download = () => run(async () => {
    setMessage('Preparing complete backup…')
    const backup = await createCompleteBackup({concerts,settings,listPhotos:guest ? async()=>[] : listUserPhotos,readPhoto:downloadBackupPhoto,onProgress:setMessage})
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}))
    const a = document.createElement('a'); a.href = url; a.download = `settracker-complete-${new Date().toISOString().slice(0,10)}.json`
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000)
    onDownloaded?.()
    setMessage(`Backup download started: ${backup.concerts.length} concerts, settings and ${backup.photos.length} ${backup.photos.length === 1 ? 'photo' : 'photos'}. Keep this private file somewhere safe.`)
  })
  const choose = event => {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    setPending(null)
    run(async()=>{
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Choose a backup smaller than 200 MB.')
      const data = validateBackup(JSON.parse(await file.text()))
      if (guest && data.photos.length) throw new Error('This backup has photos, and photos need an account.')
      setPending(data); setMessage('Review the backup before restoring.')
    })
  }
  const restore = () => run(async()=>{
    const result = await restoreCompleteBackup({backup:pending,currentSettings:settings,uploadPhoto:uploadBackupPhoto,saveConcert:onSaveConcert,saveSettings:onUpdateAll,onProgress:setMessage})
    const syncNote = result.cloudSyncQueued ? ' Check sync status for changes saved to this device.' : ''
    setPending(null); setMessage(`Restored ${result.saved} concerts, settings and ${result.photos} ${result.photos === 1 ? 'photo' : 'photos'}.${syncNote}`)
  })
  return <section aria-label={part === 'restore' ? 'Restore a backup' : 'Complete backup'}>
    {part !== 'restore' && <>
      <p className="st-data__note">Shows, settings, venue and friend details and uploaded photos in one file. Spotify logins are left out. Keep the file somewhere safe.</p>
      <button type="button" className="st-outline" aria-label="Download complete backup" disabled={busy} onClick={download}>↓ Download</button>
    </>}
    {part !== 'download' && <>
      <p className="st-data__note">Choose a backup file. You can check it before anything changes.</p>
      <label className="st-outline">↑ Choose file<input aria-label="Restore complete backup" type="file" accept=".json,application/json" disabled={busy} onChange={choose} style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}/></label>
    </>}
    {pending && <div>
      <p className="st-data__note">{pending.concerts.length} concerts · {pending.photos.length} {pending.photos.length === 1 ? 'photo' : 'photos'}. Matching concert IDs will be updated and backed-up settings applied. Other concerts and existing photo files will be kept. Download your current backup first if needed.</p>
      <button type="button" className="st-outline" disabled={busy} onClick={restore}>Restore this backup</button>{' '}
      <button type="button" className="st-outline" disabled={busy} onClick={()=>{setPending(null);setMessage('Restore cancelled.')}}>Cancel restore</button>
    </div>}
    {message && <p role="status" className="st-data__note">{message}</p>}
    {error && <p role="alert" className="st-data__note" style={{ color: '#f472b6' }}>{error}</p>}
  </section>
}

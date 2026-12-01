import { auth } from './firebase'
const URL_ = import.meta.env.VITE_API_URL || 'http://localhost:5000'
async function req(path: string, init: RequestInit = {}) {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch(URL_ + path, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Request failed')
  return j
}
const json = (b: unknown) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })
export const analyzePdf = (f: File) => { const fd = new FormData(); fd.append('file', f); return req('/api/syllabus/analyze', { method: 'POST', body: fd }) }
export const generateTimetable = (b: unknown) => req('/api/timetable/generate', json(b))
export const suggestReschedule = (b: unknown) => req('/api/timetable/reschedule', json(b))

import { useState } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { AlertTriangle, Printer } from 'lucide-react'
import { generateTimetable, suggestReschedule } from '../api'
import { auth, db } from '../firebase'
import { Session, useData } from '../data'
import { patchSession, setSessionStatus } from '../actions'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const iso = (d: Date) => d.toISOString().slice(0, 10)
export default function Timetable() {
  const { topics, sessions, exams } = useData()
  const [f, setF] = useState({ examName: '', examDate: '', daily_hours: 3, start_time: '17:00', end_time: '21:00', session_minutes: 50, break_minutes: 10, days: [0, 1, 2, 3, 4] })
  const [sel, setSel] = useState<string[] | null>(null); const [msg, setMsg] = useState(''); const [warn, setWarn] = useState(''); const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'daily' | 'weekly'>('daily'); const [prop, setProp] = useState<any>(null)
  const subjects = [...new Set(topics.map(t => t.subject))]; const chosen = sel ?? subjects
  const exam = [...exams].sort((a, b) => b.examDate.localeCompare(a.examDate))[0]
  const prefsOf = (x: any) => ({ daily_hours: x.daily_hours, start_time: x.start_time, end_time: x.end_time, session_minutes: x.session_minutes, break_minutes: x.break_minutes, days: x.days })
  const today = iso(new Date())

  async function generate() {
    setMsg(''); setWarn('')
    if (!f.examName.trim() || !f.examDate) return setMsg('Exam name and date are required.')
    if (f.examDate <= today) return setMsg('Exam date must be in the future.')
    if (!f.days.length) return setMsg('Select at least one study day.')
    const pool = topics.filter(t => chosen.includes(t.subject) && t.status === 'pending')
    if (!pool.length) return setMsg('No pending topics selected. Upload a syllabus first.')
    setBusy(true)
    try {
      const uid = auth.currentUser!.uid
      const r = await generateTimetable({ topics: pool.map(t => ({ id: t.id, subject: t.subject, unit: t.unit, name: t.name })), prefs: prefsOf(f), examDate: f.examDate })
      await Promise.all(sessions.filter(s => s.status !== 'completed').map(s => deleteDoc(doc(db, 'users', uid, 'sessions', s.id))))  // completed history is preserved
      const ex = await addDoc(collection(db, 'users', uid, 'exams'), { examName: f.examName, examDate: f.examDate, prefs: prefsOf(f), createdAt: new Date().toISOString() })
      await Promise.all(r.sessions.map((s: any) => addDoc(collection(db, 'users', uid, 'sessions'), { ...s, examId: ex.id })))
      setWarn(r.warning || ''); setMsg(`Timetable saved with ${r.sessions.length} sessions.`)
    } catch (e: any) { setMsg(e.message) }
    setBusy(false)
  }
  async function suggest() {
    if (!exam) return; setBusy(true)
    try {
      const missed = sessions.filter(s => s.status === 'missed' || (s.status === 'pending' && s.date < today))
      setProp(await suggestReschedule({ missed, existing: sessions, prefs: prefsOf(exam.prefs), examDate: exam.examDate }))
    } catch (e: any) { setMsg(e.message) }
    setBusy(false)
  }
  async function accept() {
    await Promise.all(prop.proposals.map((p: any) => patchSession(p.sessionId, { date: p.date, startTime: p.startTime, endTime: p.endTime, status: 'pending' })))
    setProp(null); setMsg('Reschedule applied.')
  }
  const sorted = [...sessions].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
  const missed = sorted.filter(s => s.status === 'missed' || (s.status === 'pending' && s.date < today))
  const row = (s: Session) => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
    <div><b>{s.startTime}–{s.endTime}</b> · {s.topic}<p className="text-slate-500">{s.subject} · {s.unit} · {s.duration}m · {s.status}</p></div>
    <div className="flex gap-1 print:hidden"><input type="date" className="inp w-36" value={s.date} onChange={e => patchSession(s.id, { date: e.target.value })} />
      <input type="number" className="inp w-20" min={15} step={5} defaultValue={s.duration} onBlur={e => { const d = +e.target.value; if (d >= 15) { const [h, m] = s.startTime.split(':').map(Number); const t = h * 60 + m + d; patchSession(s.id, { duration: d, endTime: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }) } }} />
      <button className="btn-o" onClick={() => setSessionStatus(s, s.status === 'completed' ? 'pending' : 'completed')}>{s.status === 'completed' ? 'Undo' : 'Done'}</button>
      {s.status !== 'completed' && <button className="btn-o" onClick={() => setSessionStatus(s, 'missed')}>Missed</button>}</div></div>
  const dates = [...new Set(sorted.map(s => s.date))]
  const weekStart = (d: string) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return iso(x) }
  const weeks = [...new Set(sorted.map(s => weekStart(s.date)))]
  const n = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === 'number' ? +e.target.value : e.target.value })
  return <div className="space-y-6"><h1 className="text-2xl font-semibold">Timetable</h1>
    <div className="card grid gap-3 md:grid-cols-4 print:hidden">
      <label className="text-xs">Exam name<input className="inp" value={f.examName} onChange={n('examName')} /></label>
      <label className="text-xs">Exam date<input type="date" className="inp" value={f.examDate} onChange={n('examDate')} /></label>
      <label className="text-xs">Hours / day<input type="number" min={0.5} step={0.5} className="inp" value={f.daily_hours} onChange={n('daily_hours')} /></label>
      <label className="text-xs">Session (min)<input type="number" min={15} className="inp" value={f.session_minutes} onChange={n('session_minutes')} /></label>
      <label className="text-xs">Start<input type="time" className="inp" value={f.start_time} onChange={n('start_time')} /></label>
      <label className="text-xs">End<input type="time" className="inp" value={f.end_time} onChange={n('end_time')} /></label>
      <label className="text-xs">Break (min)<input type="number" min={0} className="inp" value={f.break_minutes} onChange={n('break_minutes')} /></label>
      <div className="text-xs">Study days<div className="mt-1 flex flex-wrap gap-1">{DAYS.map((d, i) => <button key={d} type="button" onClick={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter(x => x !== i) : [...f.days, i] })}
        className={`rounded-lg border px-2 py-1 ${f.days.includes(i) ? 'bg-brand text-white' : ''}`}>{d}</button>)}</div></div>
      <div className="text-xs md:col-span-4">Subjects to include<div className="mt-1 flex flex-wrap gap-3">{subjects.map(s => <label key={s} className="flex items-center gap-1"><input type="checkbox" checked={chosen.includes(s)} onChange={() => setSel(chosen.includes(s) ? chosen.filter(x => x !== s) : [...chosen, s])} />{s}</label>)}
        {!subjects.length && <span className="text-slate-500">Upload a syllabus first.</span>}</div></div>
      <button className="btn md:col-span-4" disabled={busy || !subjects.length} onClick={generate}>{busy ? 'Working…' : sessions.length ? 'Regenerate timetable' : 'Generate timetable'}</button>
      {msg && <p className="text-sm text-brand md:col-span-4">{msg}</p>}
      {warn && <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 md:col-span-4"><AlertTriangle size={16} />{warn}</p>}</div>
    {missed.length > 0 && <div className="card border-amber-300 print:hidden"><h2 className="font-medium">Missed / overdue sessions ({missed.length})</h2>
      <button className="btn mt-2" disabled={busy} onClick={suggest}>Suggest reschedule</button>
      {prop && <div className="mt-3 text-sm">{prop.warning && <p className="mb-2 text-amber-800">{prop.warning}</p>}
        {prop.proposals.map((p: any) => { const s = sessions.find(x => x.id === p.sessionId)!; return <p key={p.sessionId}>{s.topic} → {p.date} {p.startTime}–{p.endTime}</p> })}
        <div className="mt-2 flex gap-2"><button className="btn" onClick={accept} disabled={!prop.proposals.length}>Accept</button><button className="btn-o" onClick={() => setProp(null)}>Reject</button></div></div>}</div>}
    {sessions.length > 0 && <div className="card"><div className="mb-3 flex justify-between print:hidden"><div className="flex gap-2">
      {(['daily', 'weekly'] as const).map(v => <button key={v} className={view === v ? 'btn' : 'btn-o'} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div>
      <button className="btn-o" onClick={() => window.print()}><Printer size={14} />Print</button></div>
      {exam && <p className="mb-2 text-sm text-slate-500">{exam.examName} · {exam.examDate}</p>}
      {view === 'daily' ? dates.map(d => <div key={d} className="mb-3"><h3 className="font-medium text-brand">{new Date(d).toDateString()}</h3>{sorted.filter(s => s.date === d).map(row)}</div>)
        : weeks.map(w => <div key={w} className="mb-4 overflow-x-auto"><p className="mb-1 text-sm font-medium text-brand">Week of {w}</p>
          <div className="grid min-w-[700px] grid-cols-7 gap-1">{DAYS.map((d, i) => { const dt = new Date(w); dt.setUTCDate(dt.getUTCDate() + i); const k = iso(dt)
            return <div key={d} className="rounded-lg bg-brand-light/50 p-1 text-xs"><b>{d} {k.slice(5)}</b>{sorted.filter(s => s.date === k).map(s =>
              <p key={s.id} className={`mt-1 rounded bg-white p-1 ${s.status === 'completed' ? 'line-through opacity-60' : ''}`}>{s.startTime} {s.topic}</p>)}</div> })}</div></div>)}</div>}
  </div>
}

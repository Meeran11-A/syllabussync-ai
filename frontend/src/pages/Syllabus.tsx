import { useRef, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, writeBatch } from 'firebase/firestore'
import { FileText, Trash2, Upload, X } from 'lucide-react'
import { analyzePdf } from '../api'
import { auth, db } from '../firebase'
import { useData } from '../data'

type Parsed = { subjects: { subject_name: string; units: { unit_number: number; unit_title: string; topics: { topic_name: string; subtopics: string[] }[] }[] }[] }
export default function Syllabus() {
  const { topics, syllabi } = useData()
  const [file, setFile] = useState<File | null>(null); const [data, setData] = useState<Parsed | null>(null)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [demo, setDemo] = useState(false); const [ok, setOk] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function pick(f?: File) {
    setErr(''); setOk('')
    if (!f) return
    if (f.type !== 'application/pdf') return setErr('Only PDF files are allowed.')
    if (f.size > 10 * 1024 * 1024) return setErr('File must be under 10 MB.')
    setFile(f); setData(null)
  }
  async function analyze() {
    if (!file) return; setBusy(true); setErr('')
    try { const r = await analyzePdf(file); setData(r.data); setDemo(r.demo) } catch (e: any) { setErr(e.message) }
    setBusy(false)
  }
  const edit = (fn: (d: Parsed) => void) => { const c = structuredClone(data!); fn(c); setData(c) }
  async function save() {
    if (!data || !file) return; setBusy(true)
    try {
      const uid = auth.currentUser!.uid
      const syl = await addDoc(collection(db, 'users', uid, 'syllabi'), { fileName: file.name, uploadedAt: new Date().toISOString(), subjects: data.subjects })
      const batch = writeBatch(db)
      data.subjects.forEach(s => s.units.forEach(u => u.topics.forEach(t =>
        batch.set(doc(collection(db, 'users', uid, 'topics')), { syllabusId: syl.id, subject: s.subject_name, unit: `Unit ${u.unit_number}: ${u.unit_title}`, name: t.topic_name, status: 'pending', estimatedDuration: 60, createdAt: new Date().toISOString() }))))
      await batch.commit(); setOk('Syllabus saved. You can now generate a timetable.'); setData(null); setFile(null)
    } catch { setErr('Could not save to Firestore. Check your connection and configuration.') }
    setBusy(false)
  }
  async function remove(id: string) {
    if (!confirm('Delete this syllabus and its topics?')) return
    const uid = auth.currentUser!.uid
    await Promise.all(topics.filter(t => t.syllabusId === id).map(t => deleteDoc(doc(db, 'users', uid, 'topics', t.id))))
    await deleteDoc(doc(db, 'users', uid, 'syllabi', id))
  }
  return <div className="space-y-6"><h1 className="text-2xl font-semibold">Syllabus</h1>
    <div className="card" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
      <div className="rounded-xl border-2 border-dashed border-brand/40 p-8 text-center">
        <Upload className="mx-auto text-brand" /><p className="mt-2 text-sm">Drag and drop a syllabus PDF, or</p>
        <button className="btn-o mt-2" onClick={() => input.current?.click()}>Browse files</button>
        <input ref={input} type="file" accept="application/pdf" hidden onChange={e => pick(e.target.files?.[0])} /></div>
      {file && <div className="mt-3 flex items-center justify-between text-sm"><span className="flex items-center gap-2"><FileText size={16} />{file.name} · {(file.size / 1024).toFixed(0)} KB</span>
        <span className="flex gap-2"><button className="btn" disabled={busy} onClick={analyze}>{busy && !data ? 'Analyzing…' : 'Analyze with AI'}</button><button className="btn-o" onClick={() => { setFile(null); setData(null) }}><X size={14} /></button></span></div>}
      {busy && !data && <div className="mt-3 h-1.5 overflow-hidden rounded bg-brand-light"><div className="h-full w-1/2 animate-pulse bg-brand" /></div>}
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}{ok && <p className="mt-3 text-sm text-brand">{ok}</p>}</div>
    {data && <div className="space-y-4"><div className="flex items-center justify-between"><h2 className="font-medium">Review extracted topics</h2><button className="btn" disabled={busy} onClick={save}>Confirm &amp; save</button></div>
      {demo && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Demo mode: GEMINI_API_KEY is not set on the server, so sample data is shown.</p>}
      {data.subjects.map((s, si) => <details key={si} open className="card"><summary className="cursor-pointer font-medium">
        <input className="inp inline w-64" value={s.subject_name} onChange={e => edit(d => { d.subjects[si].subject_name = e.target.value })} onClick={e => e.preventDefault()} />
        <button className="ml-2 text-red-600" onClick={() => edit(d => { d.subjects.splice(si, 1) })}><Trash2 size={14} className="inline" /></button></summary>
        {s.units.map((u, ui) => <div key={ui} className="mt-3 pl-3"><p className="text-sm font-medium text-brand">Unit {u.unit_number}: {u.unit_title}
          <button className="ml-2 text-red-600" onClick={() => edit(d => { d.subjects[si].units.splice(ui, 1) })}><Trash2 size={12} className="inline" /></button></p>
          {u.topics.map((t, ti) => <div key={ti} className="mt-1 flex gap-2"><input className="inp" value={t.topic_name} onChange={e => edit(d => { d.subjects[si].units[ui].topics[ti].topic_name = e.target.value })} />
            <button className="text-red-600" onClick={() => edit(d => { d.subjects[si].units[ui].topics.splice(ti, 1) })}><Trash2 size={14} /></button></div>)}</div>)}</details>)}</div>}
    <div><h2 className="mb-2 font-medium">Saved syllabi</h2>{!syllabi.length && <p className="text-sm text-slate-500">No syllabi saved yet.</p>}
      {syllabi.map(s => <div key={s.id} className="card mb-2 flex items-center justify-between text-sm"><span>{s.fileName} · {topics.filter(t => t.syllabusId === s.id).length} topics</span>
        <button className="btn-o" onClick={() => remove(s.id)}><Trash2 size={14} />Delete</button></div>)}</div></div>
}

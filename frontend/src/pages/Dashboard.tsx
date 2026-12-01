import { Link } from 'react-router-dom'
import { Doughnut } from 'react-chartjs-2'
import { ArcElement, Chart, Legend, Tooltip } from 'chart.js'
import { Check, Upload } from 'lucide-react'
import { useData } from '../data'
import { setSessionStatus } from '../actions'
Chart.register(ArcElement, Tooltip, Legend)

export default function Dashboard() {
  const { user, topics, sessions, exams, syllabi } = useData()
  const today = new Date().toISOString().slice(0, 10)
  const done = topics.filter(t => t.status === 'completed').length
  const pct = topics.length ? Math.round((done / topics.length) * 100) : 0
  const subjects = new Set(topics.map(t => t.subject)).size
  const upcoming = exams.filter(e => e.examDate >= today).sort((a, b) => a.examDate.localeCompare(b.examDate))
  const days = (d: string) => Math.ceil((+new Date(d) - +new Date(today)) / 864e5)
  const plan = sessions.filter(s => s.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime))
  const recent = topics.filter(t => t.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)).slice(0, 5)
  if (!topics.length) return <div className="card py-16 text-center"><h1 className="text-xl font-semibold">Welcome, {user?.displayName}</h1>
    <p className="mx-auto mt-2 max-w-sm text-slate-600">Upload your syllabus to get started. We'll extract topics and build your study plan.</p>
    <Link to="/app/syllabus" className="btn mt-6"><Upload size={16} />Upload syllabus</Link></div>
  const stats = [['Subjects', subjects], ['Topics', topics.length], ['Completed', done], ['Pending', topics.length - done], ['Completion', pct + '%']]
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-2xl font-semibold">Hello, {user?.displayName?.split(' ')[0]}</h1>
      <p className="text-sm text-slate-500">{new Date().toDateString()}{upcoming[0] && ` · ${days(upcoming[0].examDate)} days to ${upcoming[0].examName}`}</p></div>
      <Link to="/app/syllabus" className="btn"><Upload size={16} />Upload syllabus</Link></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{stats.map(([l, v]) => <div key={l} className="card"><p className="text-xs text-slate-500">{l}</p><p className="text-2xl font-semibold text-brand">{v}</p></div>)}</div>
    <div className="grid gap-4 md:grid-cols-3">
      <div className="card md:col-span-2"><h2 className="mb-3 font-medium">Today's study plan</h2>
        {!plan.length && <p className="text-sm text-slate-500">Nothing scheduled today. <Link className="text-brand underline" to="/app/timetable">Generate a timetable</Link></p>}
        {plan.map(s => <div key={s.id} className="flex items-center justify-between border-t py-2 text-sm">
          <div><b>{s.topic}</b><p className="text-slate-500">{s.subject} · {s.unit} · {s.startTime}–{s.endTime} ({s.duration}m)</p></div>
          {s.status === 'completed' ? <span className="text-brand">Done</span> : <button className="btn" onClick={() => setSessionStatus(s, 'completed')}><Check size={14} />Complete</button>}</div>)}</div>
      <div className="card"><h2 className="mb-3 font-medium">Overall progress</h2>
        <Doughnut data={{ labels: ['Completed', 'Pending'], datasets: [{ data: [done, topics.length - done], backgroundColor: ['#2E693D', '#DDE9DF'] }] }} options={{ cutout: '70%' }} />
        <p className="mt-2 text-center text-lg font-semibold text-brand">{pct}%</p></div></div>
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card"><h2 className="mb-3 font-medium">Upcoming exams</h2>{!upcoming.length && <p className="text-sm text-slate-500">None yet.</p>}
        {upcoming.map(e => <p key={e.id} className="flex justify-between border-t py-2 text-sm"><span>{e.examName} · {e.examDate}</span><b className="text-brand">{days(e.examDate)}d</b></p>)}</div>
      <div className="card"><h2 className="mb-3 font-medium">Recent activity</h2>
        {recent.map(t => <p key={t.id} className="border-t py-2 text-sm">Completed “{t.name}” · {new Date(t.completedAt!).toLocaleDateString()}</p>)}
        {syllabi.slice(-2).map(s => <p key={s.id} className="border-t py-2 text-sm">Uploaded {s.fileName}</p>)}
        {!recent.length && !syllabi.length && <p className="text-sm text-slate-500">No activity yet.</p>}</div></div>
    <div className="flex flex-wrap gap-2">{[['Generate Timetable', '/app/timetable'], ['View Study Plan', '/app/timetable'], ['Track Progress', '/app/progress']].map(([l, to]) => <Link key={l} to={to} className="btn-o">{l}</Link>)}</div>
  </div>
}

import { Bar, Doughnut } from 'react-chartjs-2'
import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js'
import { useData } from '../data'
import { setTopicStatus } from '../actions'
Chart.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend)
const G = '#2E693D', L = '#DDE9DF'

export default function Progress() {
  const { topics, sessions } = useData()
  const done = topics.filter(t => t.status === 'completed').length
  const subs = [...new Set(topics.map(t => t.subject))]
  const doneSess = sessions.filter(s => s.status === 'completed')
  const byDay: Record<string, number> = {}
  doneSess.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + s.duration })
  const dayKeys = Object.keys(byDay).sort().slice(-14)
  if (!topics.length) return <p className="card text-slate-500">No data yet. Upload a syllabus to start tracking.</p>
  const stats = [['Total', topics.length], ['Completed', done], ['Pending', topics.length - done], ['Completion', Math.round(done / topics.length * 100) + '%'], ['Sessions done', doneSess.length]]
  return <div className="space-y-6"><h1 className="text-2xl font-semibold">Progress</h1>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{stats.map(([l, v]) => <div key={l} className="card"><p className="text-xs text-slate-500">{l}</p><p className="text-2xl font-semibold text-brand">{v}</p></div>)}</div>
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card"><h2 className="mb-2 font-medium">Overall completion</h2><div className="mx-auto max-w-[240px]"><Doughnut data={{ labels: ['Completed', 'Pending'], datasets: [{ data: [done, topics.length - done], backgroundColor: [G, L] }] }} /></div></div>
      <div className="card"><h2 className="mb-2 font-medium">Subject-wise completion (%)</h2><Bar options={{ scales: { y: { max: 100, beginAtZero: true } } }} data={{ labels: subs, datasets: [{ label: '% complete', backgroundColor: G, data: subs.map(s => { const t = topics.filter(x => x.subject === s); return Math.round(t.filter(x => x.status === 'completed').length / t.length * 100) }) }] }} /></div>
      <div className="card"><h2 className="mb-2 font-medium">Daily study activity (min)</h2><Bar data={{ labels: dayKeys, datasets: [{ label: 'Minutes', backgroundColor: G, data: dayKeys.map(k => byDay[k]) }] }} /></div>
      <div className="card"><h2 className="mb-2 font-medium">Completed vs pending by subject</h2><Bar options={{ scales: { x: { stacked: true }, y: { stacked: true } } }} data={{ labels: subs, datasets: [
        { label: 'Completed', backgroundColor: G, data: subs.map(s => topics.filter(t => t.subject === s && t.status === 'completed').length) },
        { label: 'Pending', backgroundColor: L, data: subs.map(s => topics.filter(t => t.subject === s && t.status === 'pending').length) }] }} /></div></div>
    <div className="card"><h2 className="mb-2 font-medium">Topics &amp; study history</h2>
      {topics.map(t => <div key={t.id} className="flex items-center justify-between border-t py-2 text-sm"><div><b>{t.name}</b><p className="text-slate-500">{t.subject} · {t.estimatedDuration}m · {t.completedAt ? 'Completed ' + new Date(t.completedAt).toLocaleString() : 'Pending'}</p></div>
        <button className="btn-o" onClick={() => setTopicStatus(t.id, t.status === 'completed' ? 'pending' : 'completed')}>{t.status === 'completed' ? 'Mark pending' : 'Mark complete'}</button></div>)}</div></div>
}

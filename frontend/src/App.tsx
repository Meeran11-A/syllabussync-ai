import { Navigate, NavLink, Outlet, Route, Routes, Link } from 'react-router-dom'
import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { BookOpen, CalendarDays, LayoutDashboard, LineChart, LogOut, Menu, Sparkles, X } from 'lucide-react'
import { auth } from './firebase'
import { useData } from './data'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Syllabus from './pages/Syllabus'
import Timetable from './pages/Timetable'
import Progress from './pages/Progress'

function Landing() {
  return <div className="mx-auto max-w-5xl px-6 py-20 text-center">
    <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-light px-3 py-1 text-sm text-brand"><Sparkles size={14} />AI-Powered Personalized Study Planner</div>
    <h1 className="text-4xl font-semibold md:text-5xl">Your Syllabus. Your Schedule. Your Success.</h1>
    <p className="mx-auto mt-4 max-w-xl text-slate-600">Transform your academic syllabus into a personalized AI-powered study plan.</p>
    <div className="mt-8 flex justify-center gap-3"><Link to="/register" className="btn">Get Started</Link><a href="#features" className="btn-o">Explore Features</a></div>
    <div id="features" className="mt-20 grid gap-4 text-left md:grid-cols-3">
      {[['Syllabus Analysis', 'Upload a PDF; Gemini extracts subjects, units and topics you can review.'],
        ['Smart Timetable', 'Sessions fit your hours, breaks and exam date, with warnings if time is short.'],
        ['Progress Tracking', 'Live charts, history, and one-click rescheduling of missed sessions.']].map(([t, d]) =>
        <div key={t} className="card"><h3 className="font-medium text-brand">{t}</h3><p className="mt-2 text-sm text-slate-600">{d}</p></div>)}
    </div>
    <p className="mt-16 text-xs text-slate-500">React · TypeScript · Tailwind · Flask · Gemini · PyMuPDF · Firebase · Chart.js</p>
  </div>
}
function Shell() {
  const { user, ready } = useData(); const [open, setOpen] = useState(false)
  if (!ready) return <p className="p-8 text-slate-500">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  const nav = [['/app', 'Dashboard', LayoutDashboard], ['/app/syllabus', 'Syllabus', BookOpen], ['/app/timetable', 'Timetable', CalendarDays], ['/app/progress', 'Progress', LineChart]] as const
  return <div className="min-h-screen md:flex">
    <aside className={`${open ? 'block' : 'hidden'} fixed inset-0 z-20 bg-white p-4 md:static md:block md:w-60 md:border-r print:hidden`}>
      <div className="mb-6 flex items-center justify-between font-semibold text-brand">SyllabusSync AI<button className="md:hidden" onClick={() => setOpen(false)}><X /></button></div>
      <nav className="space-y-1">{nav.map(([to, l, I]) =>
        <NavLink key={to} to={to} end={to === '/app'} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${isActive ? 'bg-brand text-white' : 'hover:bg-brand-light'}`}><I size={18} />{l}</NavLink>)}</nav>
      <button className="btn-o mt-6 w-full" onClick={() => signOut(auth)}><LogOut size={16} />Log out</button>
    </aside>
    <div className="flex-1"><header className="flex items-center gap-3 border-b p-4 md:hidden"><button onClick={() => setOpen(true)}><Menu /></button><b className="text-brand">SyllabusSync AI</b></header>
      <main className="mx-auto max-w-6xl p-4 md:p-8"><Outlet /></main></div></div>
}
export default function App() {
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Auth mode="login" />} />
    <Route path="/register" element={<Auth mode="register" />} />
    <Route path="/forgot" element={<Auth mode="forgot" />} />
    <Route path="/app" element={<Shell />}>
      <Route index element={<Dashboard />} /><Route path="syllabus" element={<Syllabus />} />
      <Route path="timetable" element={<Timetable />} /><Route path="progress" element={<Progress />} />
    </Route><Route path="*" element={<Navigate to="/" />} /></Routes>
}

import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { Eye, EyeOff } from 'lucide-react'
import { auth, db } from '../firebase'
import { useData } from '../data'

export default function Auth({ mode }: { mode: 'login' | 'register' | 'forgot' }) {
  const nav = useNavigate(); const { user } = useData()
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' })
  const [show, setShow] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/app" replace />
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setMsg('')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email address.')
    if (mode !== 'forgot' && f.password.length < 6) return setErr('Password must be at least 6 characters.')
    if (mode === 'register' && (!f.name.trim() || f.password !== f.confirm)) return setErr(!f.name.trim() ? 'Full name is required.' : 'Passwords do not match.')
    setBusy(true)
    try {
      if (mode === 'login') await signInWithEmailAndPassword(auth, f.email, f.password)
      else if (mode === 'register') {
        const c = await createUserWithEmailAndPassword(auth, f.email, f.password)
        await updateProfile(c.user, { displayName: f.name })
        await setDoc(doc(db, 'users', c.user.uid), { userId: c.user.uid, name: f.name, email: f.email, createdAt: serverTimestamp() })
      } else { await sendPasswordResetEmail(auth, f.email); setMsg('Reset link sent. Check your inbox.') }
      if (mode !== 'forgot') nav('/app')
    } catch (x: any) { setErr(x.code?.includes('invalid-credential') ? 'Incorrect email or password.' : x.code?.includes('email-already') ? 'Email already registered.' : 'Something went wrong. Try again.') }
    setBusy(false)
  }
  return <div className="flex min-h-screen items-center justify-center bg-brand-light p-4">
    <form onSubmit={submit} className="card w-full max-w-sm space-y-3">
      <h1 className="text-xl font-semibold text-brand">{mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create your account' : 'Reset password'}</h1>
      {mode === 'register' && <input className="inp" placeholder="Full name" value={f.name} onChange={set('name')} />}
      <input className="inp" type="email" placeholder="Email" value={f.email} onChange={set('email')} />
      {mode !== 'forgot' && <div className="relative"><input className="inp pr-10" type={show ? 'text' : 'password'} placeholder="Password" value={f.password} onChange={set('password')} />
        <button type="button" className="absolute right-3 top-2.5 text-slate-500" onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>}
      {mode === 'register' && <input className="inp" type={show ? 'text' : 'password'} placeholder="Confirm password" value={f.confirm} onChange={set('confirm')} />}
      {err && <p className="text-sm text-red-600">{err}</p>}{msg && <p className="text-sm text-brand">{msg}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'register' ? 'Register' : 'Send reset link'}</button>
      <div className="flex justify-between text-sm text-brand">
        {mode === 'login' ? <><Link to="/register">Create account</Link><Link to="/forgot">Forgot password?</Link></> : <Link to="/login">Back to login</Link>}</div>
    </form></div>
}

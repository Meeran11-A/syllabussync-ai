import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { onAuthStateChanged, User } from 'firebase/auth'
import { collection, onSnapshot, query } from 'firebase/firestore'
import { auth, db } from './firebase'

export type Topic = { id: string; subject: string; unit: string; name: string; status: 'pending' | 'completed'; completedAt?: string; estimatedDuration: number; syllabusId: string }
export type Session = { id: string; topicId: string; subject: string; unit: string; topic: string; date: string; startTime: string; endTime: string; duration: number; status: 'pending' | 'completed' | 'missed'; examId: string }
export type Exam = { id: string; examName: string; examDate: string; prefs: any }
export type Syllabus = { id: string; fileName: string; uploadedAt: string }

const Ctx = createContext<{ user: User | null; ready: boolean; topics: Topic[]; sessions: Session[]; exams: Exam[]; syllabi: Syllabus[] }>(
  { user: null, ready: false, topics: [], sessions: [], exams: [], syllabi: [] })
export const useData = () => useContext(Ctx)

function useCol<T>(uid: string | undefined, name: string) {
  const [v, setV] = useState<T[]>([])
  useEffect(() => {
    if (!uid) { setV([]); return }
    return onSnapshot(query(collection(db, 'users', uid, name)), s => setV(s.docs.map(d => ({ id: d.id, ...d.data() }) as T)))
  }, [uid, name])
  return v
}
export function DataProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null); const [ready, setReady] = useState(false)
  useEffect(() => onAuthStateChanged(auth, u => { setUser(u); setReady(true) }), [])
  const uid = user?.uid
  const topics = useCol<Topic>(uid, 'topics'), sessions = useCol<Session>(uid, 'sessions')
  const exams = useCol<Exam>(uid, 'exams'), syllabi = useCol<Syllabus>(uid, 'syllabi')
  return <Ctx.Provider value={{ user, ready, topics, sessions, exams, syllabi }}>{children}</Ctx.Provider>
}

import { doc, updateDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import type { Session } from './data'
const uid = () => auth.currentUser!.uid
export const setTopicStatus = (id: string, status: 'pending' | 'completed') =>
  updateDoc(doc(db, 'users', uid(), 'topics', id), { status, completedAt: status === 'completed' ? new Date().toISOString() : null })
/** Completing a session also completes its topic, so every statistic stays in sync. */
export async function setSessionStatus(s: Session, status: 'pending' | 'completed' | 'missed') {
  await updateDoc(doc(db, 'users', uid(), 'sessions', s.id), { status, updatedAt: new Date().toISOString() })
  await setTopicStatus(s.topicId, status === 'completed' ? 'completed' : 'pending')
}
export const patchSession = (id: string, patch: Record<string, unknown>) => updateDoc(doc(db, 'users', uid(), 'sessions', id), patch)

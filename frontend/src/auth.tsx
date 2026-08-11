import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'
import type { CandidateOut, RecruiterOut } from './types'

interface AuthContextValue {
  candidate: CandidateOut | null
  recruiter: RecruiterOut | null
  ready: boolean
  refreshCandidate: () => Promise<void>
  refreshRecruiter: () => Promise<void>
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [candidate, setCandidate] = useState<CandidateOut | null>(null)
  const [recruiter, setRecruiter] = useState<RecruiterOut | null>(null)
  const [ready, setReady] = useState(false)

  const refreshCandidate = useCallback(async () => {
    try {
      setCandidate(await api.candidateMe())
      setRecruiter(null)
    } catch {
      setCandidate(null)
    }
  }, [])

  const refreshRecruiter = useCallback(async () => {
    try {
      setRecruiter(await api.me())
      setCandidate(null)
    } catch {
      setRecruiter(null)
    }
  }, [])

  const clearSession = useCallback(() => {
    setCandidate(null)
    setRecruiter(null)
    void api.logout().catch(() => undefined)
  }, [])

  useEffect(() => {
    void Promise.allSettled([refreshCandidate(), refreshRecruiter()]).then(() =>
      setReady(true),
    )
  }, [refreshCandidate, refreshRecruiter])

  return (
    <AuthContext.Provider
      value={{ candidate, recruiter, ready, refreshCandidate, refreshRecruiter, clearSession }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

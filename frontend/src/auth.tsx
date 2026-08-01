import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'
import type { CandidateOut } from './types'

interface AuthContextValue {
  candidate: CandidateOut | null
  ready: boolean
  refreshCandidate: () => Promise<void>
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [candidate, setCandidate] = useState<CandidateOut | null>(null)
  const [ready, setReady] = useState(false)

  const refreshCandidate = useCallback(async () => {
    try {
      setCandidate(await api.candidateMe())
    } catch {
      setCandidate(null)
    } finally {
      setReady(true)
    }
  }, [])

  const clearSession = useCallback(() => {
    setCandidate(null)
    void api.logout().catch(() => undefined)
  }, [])

  useEffect(() => {
    void refreshCandidate()
  }, [refreshCandidate])

  return (
    <AuthContext.Provider value={{ candidate, ready, refreshCandidate, clearSession }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

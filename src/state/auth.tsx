// Auth state: session context (plan §8).
// - Session token lives in sessionStorage only (never localStorage).
// - F1 (login) returns a challenge, never a session; F2 exchanges the
//   challenge + TOTP/recovery code for the 1 h session.
// - No refresh token exists: expiry means repeating F1→F2.
// - Capabilities come from F2/F3 and gate UI actions (see hasCapability).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../api'
import { clearStoredToken, getStoredToken, storeToken } from '../api/client'
import { config } from '../config'
import { ApiError } from '../lib/errors'
import type { LoginChallenge, SessionInfo, SessionResult } from '../api/types'

export type AuthStatus = 'loading' | 'anonymous' | 'challenge' | 'authenticated'

export interface AuthContextValue {
  status: AuthStatus
  session: SessionInfo | null
  challengeToken: string | null
  challengeExpiresAt: number | null
  capabilities: string[]
  hasCapability: (capability: string) => boolean
  login: (identifier: string, password: string) => Promise<LoginChallenge>
  verifyTotp: (code?: string, recoveryCode?: string) => Promise<SessionResult>
  logout: (revokeAllDevices?: boolean) => Promise<void>
  refreshSession: () => Promise<void>
  clearChallenge: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readChallenge(): { token: string | null; expiresAt: number | null } {
  try {
    const raw = sessionStorage.getItem(config.challengeStorageKey)
    if (!raw) return { token: null, expiresAt: null }
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number }
    if (!parsed.token || !parsed.expiresAt || parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(config.challengeStorageKey)
      return { token: null, expiresAt: null }
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt }
  } catch {
    return { token: null, expiresAt: null }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [challenge, setChallenge] = useState<{ token: string | null; expiresAt: number | null }>(() =>
    readChallenge(),
  )
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const refreshSession = useCallback(async () => {
    const token = getStoredToken()
    if (!token) {
      setSession(null)
      setStatus((s) => (s === 'challenge' ? s : 'anonymous'))
      return
    }
    try {
      const info = await api.getSession()
      if (!mountedRef.current) return
      setSession(info)
      setStatus('authenticated')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearStoredToken()
        if (mountedRef.current) {
          setSession(null)
          setStatus('anonymous')
        }
      } else {
        // Network/other error: keep the token, stay anonymous-safe but do not
        // destroy the session — the user can retry from the login screen.
        if (mountedRef.current) {
          setSession(null)
          setStatus('anonymous')
        }
      }
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await api.login(identifier, password)
    const expiresAt = Date.now() + result.expiresIn * 1000
    try {
      sessionStorage.setItem(
        config.challengeStorageKey,
        JSON.stringify({ token: result.challengeToken, expiresAt }),
      )
    } catch {
      // ignore
    }
    setChallenge({ token: result.challengeToken, expiresAt })
    setStatus('challenge')
    return result
  }, [])

  const verifyTotp = useCallback(
    async (code?: string, recoveryCode?: string) => {
      if (!challenge.token) throw new Error('No login challenge. Sign in again.')
      const result = await api.verifyTotp(challenge.token, code, recoveryCode)
      storeToken(result.sessionToken)
      try {
        sessionStorage.removeItem(config.challengeStorageKey)
      } catch {
        // ignore
      }
      setChallenge({ token: null, expiresAt: null })
      const info = await api.getSession()
      setSession(info)
      setStatus('authenticated')
      return result
    },
    [challenge.token],
  )

  const logout = useCallback(async (revokeAllDevices = true) => {
    try {
      await api.logout(revokeAllDevices)
    } catch {
      // Even if the server call fails, the local session must be cleared.
    }
    clearStoredToken()
    setSession(null)
    setStatus('anonymous')
  }, [])

  const clearChallenge = useCallback(() => {
    try {
      sessionStorage.removeItem(config.challengeStorageKey)
    } catch {
      // ignore
    }
    setChallenge({ token: null, expiresAt: null })
    setStatus('anonymous')
  }, [])

  const capabilities = useMemo(() => session?.capabilities ?? [], [session])

  const hasCapability = useCallback(
    (capability: string) => {
      if (capabilities.includes(capability)) return true
      const prefix = capability.split(':')[0]
      return capabilities.includes(`${prefix}:*`)
    },
    [capabilities],
  )

  const value: AuthContextValue = {
    status,
    session,
    challengeToken: challenge.token,
    challengeExpiresAt: challenge.expiresAt,
    capabilities,
    hasCapability,
    login,
    verifyTotp,
    logout,
    refreshSession,
    clearChallenge,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, clearTokens, getAccessToken } from '@/lib/api'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  refreshUser: () => Promise<User | null>
  login: (email: string, password: string) => Promise<User>
  register: (data: { email: string; password: string; full_name: string; consent_accepted: boolean }) => Promise<User>
  logout: () => Promise<void>
  setUser: React.Dispatch<React.SetStateAction<User | null>>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      if (!getAccessToken()) {
        await api.ensureSession()
      }
      if (!getAccessToken()) {
        setUser(null)
        return null
      }
      const me = await api.me()
      setUser(me)
      return me
    } catch {
      clearTokens()
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser()
    const onUnauth = () => {
      setUser(null)
      setLoading(false)
    }
    window.addEventListener('neuroscan:unauthorized', onUnauth)
    return () => window.removeEventListener('neuroscan:unauthorized', onUnauth)
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    await api.login({ email, password })
    const me = await api.me()
    setUser(me)
    return me
  }

  const register = async (data: { email: string; password: string; full_name: string; consent_accepted: boolean }) => {
    await api.register(data)
    await api.login({ email: data.email, password: data.password })
    const me = await api.me()
    setUser(me)
    return me
  }

  const logout = async () => {
    await api.logout()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

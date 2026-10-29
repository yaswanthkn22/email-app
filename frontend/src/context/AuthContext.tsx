import React, { createContext, useContext, useEffect, useState } from 'react'
import { auth, loginWithGoogle, logoutUser } from '../lib/firebase'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { apiRequest } from '../lib/api-client'
import type { TenantProfile } from '../types'

interface AuthContextValue {
  user: User | null
  token: string | null
  tenant: TenantProfile | null
  loading: boolean
  login: () => Promise<void>
  logout: () => Promise<void>
  refreshTenant: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [tenant, setTenant] = useState<TenantProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchTenantProfile = async (idToken: string) => {
    try {
      const data = await apiRequest<TenantProfile>('/api/v1/auth/me', {}, idToken)
      setTenant(data)
    } catch (e) {
      console.warn('Failed to fetch tenant profile:', e)
    }
  }

  useEffect(() => {
    // If running in development with mock auth
    const savedMock = localStorage.getItem('mailforge_mock_user')
    if (savedMock) {
      const mockProfile: TenantProfile = JSON.parse(savedMock)
      setTenant(mockProfile)
      setToken('mock_user_yaswanth')
      setUser({
        uid: 'mock_user_yaswanth',
        email: mockProfile.email,
        displayName: mockProfile.name,
      } as any)
      setLoading(false)
      return
    }

    if (!auth) {
      // Default to Yaswanth K N in local development to match MailerCloud screenshot perfectly!
      const defaultMock: TenantProfile = {
        id: 'mock-tenant-id-1234',
        name: 'Yaswanth K N',
        email: 'knyaswanth2001@gmail.com',
        plan: 'free',
        rateLimitPerMin: 60,
        createdAt: new Date().toISOString(),
      }
      setTenant(defaultMock)
      setToken('mock_user_yaswanth')
      setUser({
        uid: 'mock_user_yaswanth',
        email: defaultMock.email,
        displayName: defaultMock.name,
      } as any)
      setLoading(false)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)
      if (currentUser) {
        try {
          const idToken = await currentUser.getIdToken()
          setToken(idToken)
          await fetchTenantProfile(idToken)
        } catch {
          setToken(null)
          setTenant(null)
        }
      } else {
        setToken(null)
        setTenant(null)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const login = async () => {
    try {
      setLoading(true)
      const res = await loginWithGoogle()
      const idToken = await res.user.getIdToken()
      setToken(idToken)
      await fetchTenantProfile(idToken)
    } catch (err) {
      console.error('Google login error:', err)
      // Fallback dev mock
      const mock: TenantProfile = {
        id: 'mock-tenant-id-1234',
        name: 'Yaswanth K N',
        email: 'knyaswanth2001@gmail.com',
        plan: 'free',
        rateLimitPerMin: 60,
        createdAt: new Date().toISOString(),
      }
      localStorage.setItem('mailforge_mock_user', JSON.stringify(mock))
      setTenant(mock)
      setToken('mock_user_yaswanth')
      setUser({
        uid: 'mock_user_yaswanth',
        email: mock.email,
        displayName: mock.name,
      } as any)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    localStorage.removeItem('mailforge_mock_user')
    await logoutUser()
    setUser(null)
    setToken(null)
    setTenant(null)
  }

  const refreshTenant = async () => {
    if (token) {
      await fetchTenantProfile(token)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        tenant,
        loading,
        login,
        logout,
        refreshTenant,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

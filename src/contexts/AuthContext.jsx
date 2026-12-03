import {createContext,useContext,useEffect,useState,} from 'react'
import {apiRequest,clearAccessToken,logout as logoutRequest,restoreSession,setAccessToken,
} from '../services/api.js'
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function initializeSession() {
      const session = await restoreSession()

      if (active) {
        if (session) {
          setUser(session.user)
        }

        setLoading(false)
      }
    }

    initializeSession()

    return () => {
      active = false
    }
  }, [])

  function login(userData, token) {
    if (token) setAccessToken(token)
    setUser(userData)
    setError('')
  }

  async function updateProfile(payload) {
    const updatedUser = await apiRequest('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })

    setUser(updatedUser)
    return updatedUser
  }

  async function logout() {
    try {
      await logoutRequest()
    } finally {
      clearAccessToken()
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, error, isAuthenticated: Boolean(user), login, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth doit être utilisé dans AuthProvider.',
    )
  }

  return context
}

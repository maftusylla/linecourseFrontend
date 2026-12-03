const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

let accessToken = null
let refreshPromise = null
let restorePromise = null

const NO_REFRESH_ENDPOINTS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
])

export function setAccessToken(token) {
  accessToken = token
}

export function clearAccessToken() {
  accessToken = null
}

async function sendRequest(endpoint, options = {}) {
  const headers = new Headers(options.headers || {})
  const hasBody = options.body !== undefined && options.body !== null

  if (hasBody && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  return fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  })
}

async function readResponse(response) {
  const contentType = response.headers.get('content-type') || ''

  if (response.status === 204 || !contentType.includes('application/json')) {
    return null
  }

  try {
    return await response.json()
  } catch {
    return null
  }
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      let response

      try {
        response = await sendRequest('/auth/refresh', { method: 'POST' })
      } catch {
        throw new Error('Impossible de joindre le serveur. Vérifiez votre connexion.')
      }

      const result = await readResponse(response)

      if (!response.ok) {
        clearAccessToken()
        throw new Error(
          result?.error?.message || result?.error ||
          'Votre session a expiré. Reconnectez-vous.',
        )
      }

      const token = result?.data?.access_token || result?.access_token

      if (!token) {
        throw new Error('Le renouvellement de session a retourné une réponse invalide.')
      }

      setAccessToken(token)

      return token
    })().finally(() => {
      refreshPromise = null
    })
  }

  return refreshPromise
}

export async function apiRequest(endpoint, options = {}) {
  const {
    returnFullResponse = false,
    retryOnUnauthorized = true,
    ...fetchOptions
  } = options

  let response

  try {
    response = await sendRequest(endpoint, fetchOptions)
  } catch {
    throw new Error('Impossible de joindre le serveur. Vérifiez votre connexion.')
  }

  if (
    response.status === 401 &&
    retryOnUnauthorized &&
    !NO_REFRESH_ENDPOINTS.has(endpoint)
  ) {
    await refreshAccessToken()
    try {
      response = await sendRequest(endpoint, fetchOptions)
    } catch {
      throw new Error('Impossible de joindre le serveur. Vérifiez votre connexion.')
    }
  }

  const result = await readResponse(response)

  if (!response.ok) {
    throw new Error(
      result?.error?.message || result?.error || result?.message ||
      'Une erreur est survenue.',
    )
  }

  return returnFullResponse ? result : (result?.data ?? result)
}

export async function restoreSession() {
  if (!restorePromise) {
    restorePromise = (async () => {
      try {
        const token = await refreshAccessToken()

        const user = await apiRequest('/auth/me', {
          retryOnUnauthorized: false,
        })

        return {
          user,
          accessToken: token,
        }
      } catch {
        clearAccessToken()
        return null
      }
    })().finally(() => {
      restorePromise = null
    })
  }

  return restorePromise
}

export async function logout() {
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      retryOnUnauthorized: false,
    })
  } finally {
    clearAccessToken()
  }
}

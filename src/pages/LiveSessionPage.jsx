import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { liveService } from '../services/liveService.js'
import LiveRoom from '../components/LiveRoom.jsx'

export default function LiveSessionPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [joinResult, setJoinResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    liveService.joinLive(sessionId)
      .then((result) => { if (active) setJoinResult({ sessionId, access: result }) })
      .catch((requestError) => { if (active) setJoinResult({ sessionId, error: requestError.message || 'Impossible de rejoindre ce live.' }) })
    return () => { active = false }
  }, [sessionId, attempt])

  const currentJoin = joinResult?.sessionId === sessionId ? joinResult : null
  const access = currentJoin?.access

  if (currentJoin?.error) {
    return <section className="surface-panel stack-md">
      <p className="error-message" role="alert">{currentJoin.error}</p>
      <button type="button" className="btn btn-primary" onClick={() => { setJoinResult(null); setAttempt((value) => value + 1) }}>Réessayer</button>
      <button type="button" className="btn btn-secondary" onClick={() => navigate('/apprenant/mes-cours')}>Retour à mes cours</button>
    </section>
  }
  if (!access) return <p className="surface-panel" role="status">Connexion sécurisée au live…</p>

  return <LiveRoom
    key={`${sessionId}-${attempt}`}
    token={access.token}
    serverUrl={access.serverUrl}
    title={access.session?.titre || 'Classe virtuelle'}
    teacher={access.session?.teacher?.name}
    localRole="learner"
    onRetry={() => {
      setJoinResult(null)
      setAttempt((value) => value + 1)
    }}
    onDisconnect={() => navigate('/apprenant/mes-cours', { replace: true })}
  />
}

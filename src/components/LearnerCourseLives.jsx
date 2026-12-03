import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { liveService } from '../services/liveService.js'

const REFRESH_INTERVAL = 15000

function scheduledDate(session) {
  if (!session.scheduledStartAt) return 'Horaire à confirmer.'

  const date = new Date(session.scheduledStartAt)

  if (Number.isNaN(date.getTime())) return 'Horaire à confirmer.'

  return (
    <time dateTime={date.toISOString()}>
      Prévu le {date.toLocaleString('fr-FR', {
        dateStyle: 'long',
        timeStyle: 'short',
      })}
    </time>
  )
}

function sessionStatus(session) {
  switch (session.status) {
    case 'live':
      return <span className="learner-live-badge">EN DIRECT</span>
    case 'scheduled':
      return <span className="status-label is-info">Session programmée</span>
    case 'ended':
      return <span className="status-label">Live terminé</span>
    case 'cancelled':
      return <span className="status-label is-danger">Session annulée</span>
    default:
      return <span className="status-label">Statut indisponible</span>
  }
}

export default function LearnerCourseLives({ courseId }) {
  const headingId = useId()
  const [sessions, setSessions] = useState(null)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    let hasLoaded = false

    async function fetchSessions() {
      try {
        const result = await liveService.listLearnerCourseLives(courseId)

        if (!Array.isArray(result)) {
          throw new Error('La liste des sessions reçue est invalide.')
        }

        if (active) {
          setSessions(result)
          setError('')
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || 'Impossible de charger les sessions Live.')
        }
      } finally {
        hasLoaded = true
      }
    }

    void fetchSessions()
    const intervalId = window.setInterval(
      () => {
        if (hasLoaded) void fetchSessions()
      },
      REFRESH_INTERVAL,
    )

    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [courseId, retryCount])

  const sortedSessions = [...(sessions || [])].sort((first, second) => {
    const priority = { live: 0, scheduled: 1, ended: 2, cancelled: 3 }
    return (priority[first.status] ?? 4) - (priority[second.status] ?? 4)
  })

  return (
    <section
      className="surface-panel stack-md learner-live-section"
      aria-labelledby={headingId}
      aria-live="polite"
    >
      <div className="panel-header">
        <div>
          <p className="live-eyebrow">Cours en direct</p>
          <h2 className="section-title" id={headingId}>
            Classes virtuelles
          </h2>
          <p className="muted-text">
            Les sessions de cette formation sont actualisées automatiquement.
          </p>
        </div>
      </div>

      {sessions === null && !error && (
        <p role="status">Chargement des sessions Live…</p>
      )}

      {error && (
        <div className="learner-live-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Réessayer
          </button>
        </div>
      )}

      {sessions?.length === 0 && !error && (
        <p className="muted-text">
          Aucune session Live n’est programmée pour cette formation.
        </p>
      )}

      {sortedSessions.length > 0 && (
        <div className="learner-live-list">
          {sortedSessions.map((session) => (
            <article className="learner-live-card" key={session.id}>
              <span
                className={`learner-live-card-mark${session.status === 'live' ? ' is-live' : ''}`}
                aria-hidden="true"
              />
              <div className="learner-live-card-content">
                <div className="meta-line">
                  {sessionStatus(session)}
                  {session.status === 'scheduled' && (
                    <span className="muted-text">{scheduledDate(session)}</span>
                  )}
                  {session.status === 'live' && session.startedAt && (
                    <span className="muted-text">
                      Démarré à {new Date(session.startedAt).toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
                <h3 className="card-title">{session.titre}</h3>
                {session.description && (
                  <p className="muted-text">{session.description}</p>
                )}
              </div>
              {session.status === 'live' && (
                <Link
                  to={`/apprenant/live/${session.id}`}
                  className="btn btn-primary learner-live-join"
                >
                  Rejoindre le cours en direct
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { liveService } from '../services/liveService.js'
import LiveRoom from '../components/LiveRoom.jsx'

export default function GuestLivePage() {
  const { token } = useParams()
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [requestToken, setRequestToken] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!requestToken || result?.status !== 'pending') return undefined
    let active = true
    const timer = setInterval(() => {
      void liveService.getGuestRequestStatus(requestToken)
        .then((status) => { if (active) setResult(status) })
        .catch((requestError) => { if (active) setError(requestError.message) })
    }, 3000)
    return () => { active = false; clearInterval(timer) }
  }, [requestToken, result?.status])

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const body = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      setResult(await liveService.joinGuest(token, body))
    } catch (joinError) {
      try {
        const waiting = await liveService.requestGuest(token, body)
        setRequestToken(waiting.requestToken || '')
        setResult(waiting)
      } catch (requestError) {
        setError(`${joinError.message || 'Accès direct indisponible.'} ${requestError.message || 'Impossible d’envoyer une demande d’accès.'}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function retry() {
    setResult(null)
    setRequestToken('')
    setError('')
  }

  if (result?.token) {
    return <LiveRoom token={result.token} serverUrl={result.serverUrl} localRole="guest" publishMedia={false} onDisconnect={retry} />
  }

  return <section className="guest-live-page">
    <header className="guest-live-brand"><span className="guest-live-brand-mark" aria-hidden="true">L</span><strong>LineCourse</strong><span>Classe virtuelle</span></header>
    <main className="guest-live-card">
      {result?.status === 'pending' ? <>
        <div className="guest-live-status-icon is-waiting" aria-hidden="true"><span /></div>
        <p className="live-eyebrow">Salle d’attente</p>
        <h1 className="section-title">Votre demande a été envoyée</h1>
        <p className="muted-text">Le professeur doit confirmer votre accès. Cette page vérifie automatiquement la réponse.</p>
        {requestToken
          ? <div className="guest-live-poll-status" role="status"><span className="guest-live-spinner" />En attente de validation…</div>
          : <p className="guest-live-poll-status" role="status">Votre demande est enregistrée. Revenez sur cette page lorsque le professeur l’aura examinée.</p>}
      </> : result?.status === 'rejected' ? <>
        <div className="guest-live-status-icon is-rejected" aria-hidden="true">×</div>
        <p className="live-eyebrow">Accès invité</p>
        <h1 className="section-title">Demande refusée</h1>
        <p className="muted-text">Le professeur n’a pas autorisé votre accès à cette session.</p>
        <button className="btn btn-secondary" type="button" onClick={retry}>Réessayer</button>
      </> : <>
        <div className="guest-live-status-icon" aria-hidden="true">↗</div>
        <p className="live-eyebrow">Accès invité</p>
        <h1 className="section-title">Rejoindre le live</h1>
        <p className="muted-text">Entrez votre nom et votre adresse e-mail pour accéder à la classe. Aucun compte n’est nécessaire.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        <form className="guest-live-form" onSubmit={submit}>
          <label className="live-field">Votre nom
            <input name="name" className="input" placeholder="Nom et prénom" minLength="2" maxLength="120" autoComplete="name" required />
          </label>
          <label className="live-field">Votre adresse e-mail
            <input name="email" type="email" className="input" placeholder="vous@exemple.com" autoComplete="email" required />
          </label>
          <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>{submitting ? 'Vérification de l’accès…' : 'Continuer vers le live'}</button>
        </form>
        <p className="guest-live-privacy">Vos coordonnées servent uniquement à gérer votre accès à cette session.</p>
      </>}
    </main>
    <p className="guest-live-footer">Une expérience d’apprentissage proposée par <strong>LineCourse</strong></p>
  </section>
}

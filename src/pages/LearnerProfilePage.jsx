import { images } from '../assets/images.js'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'
import { useNavigate } from 'react-router-dom'

export default function LearnerProfilePage({ allowDeactivation = true }) {
  const { user, logout, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(user)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')
  const [sessionsError, setSessionsError] = useState('')
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [sessions, setSessions] = useState([])
  const [sessionAction, setSessionAction] = useState('')

  useEffect(() => {
    let cancelled = false

    apiRequest('/auth/me')
      .then((data) => {
        if (!cancelled) setProfile(data)
        if (!cancelled) {
          setName(data.name || '')
          setEmail(data.email || '')
        }
      })
      .catch((error) => {
        if (!cancelled) setProfileError(error.message)
      })
    apiRequest('/auth/sessions')
      .then((data) => {
        if (!cancelled) setSessions(data || [])
      })
      .catch((error) => {
        if (!cancelled) setSessionsError(error.message)
      })

    return () => { cancelled = true }
  }, [])

  const displayName = profile?.name || 'Votre profil'
  const displayEmail = profile?.email || 'Adresse e-mail indisponible'
  const roleLabels = { learner: 'Apprenant', teacher: 'Enseignant', admin: 'Administrateur' }
  const roleLabel = roleLabels[profile?.role] || 'Compte LineCourse'
  const profileImage = profile?.role === 'learner' ? images.learnerPortrait : images.instructorPortrait

  function clearFeedback() {
    setProfileError('')
    setProfileNotice('')
  }

  async function saveProfile(event) {
    event.preventDefault()
    clearFeedback()
    try {
      const updated = await updateProfile({ name })
      setProfile(updated.user || updated)
      setProfileNotice('Votre nom a été mis à jour.')
    } catch (error) {
      setProfileError(error.message)
    }
  }

  async function saveEmail(event) {
    event.preventDefault()
    clearFeedback()
    try {
      const updated = await apiRequest('/auth/email/change', {
        method: 'POST',
        body: JSON.stringify({ email, current_password: event.currentTarget.current_password.value }),
      })
      setProfile(updated.user || updated)
      setProfileNotice('Votre demande de changement d’adresse a été enregistrée.')
    } catch (error) {
      setProfileError(error.message)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    clearFeedback()
    const formElement = event.currentTarget
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())

    if (values.password !== values.password_confirmation) {
      setProfileError('Les deux mots de passe ne correspondent pas.')
      return
    }

    try {
      await apiRequest('/auth/password', { method: 'PATCH', body: JSON.stringify(values) })
      formElement.reset()
      setProfileNotice('Votre mot de passe a été modifié.')
    } catch (error) {
      setProfileError(error.message)
    }
  }

  async function deactivateAccount(event) {
    event.preventDefault()
    clearFeedback()
    const form = new FormData(event.currentTarget)

    if (form.get('confirmation') !== 'DESACTIVER') {
      setProfileError('Saisissez DESACTIVER pour confirmer.')
      return
    }

    try {
      await apiRequest('/auth/account', { method: 'DELETE', body: JSON.stringify(Object.fromEntries(form.entries())) })
      await logout()
      navigate('/connexion', { replace: true })
    } catch (error) {
      setProfileError(error.message)
    }
  }

  async function revokeSession(session) {
    if (!window.confirm(session.isCurrent
      ? 'Fermer votre session actuelle ? Vous devrez vous reconnecter.'
      : 'Révoquer cette session ?')) return

    setSessionAction(session.id)
    clearFeedback()
    try {
      await apiRequest(`/auth/sessions/${session.id}`, { method: 'DELETE' })
      if (session.isCurrent) {
        await logout()
        navigate('/connexion', { replace: true })
        return
      }
      setSessions((current) => current.filter((item) => item.id !== session.id))
      setProfileNotice('La session sélectionnée a été révoquée.')
    } catch (error) {
      setProfileError(error.message)
    } finally {
      setSessionAction('')
    }
  }

  async function revokeAllSessions() {
    if (!window.confirm('Fermer toutes les sessions de ce compte, y compris celle-ci ?')) return
    setSessionAction('all')
    clearFeedback()
    try {
      await apiRequest('/auth/logout-all', { method: 'POST' })
      await logout()
      navigate('/connexion', { replace: true })
    } catch (error) {
      setProfileError(error.message)
    } finally {
      setSessionAction('')
    }
  }

  return (
    <>

      {profileError && <p className="error-message" role="alert">{profileError}</p>}
      {profileNotice && <p className="alert-banner is-success" role="status">{profileNotice}</p>}

      <section className="surface-panel" aria-labelledby="learner-profile-heading">
        <div className="section-header">
          <div className="author-inline">
            <img
              src={profileImage}
              alt={displayName}
              className="avatar-lg"
              referrerPolicy="no-referrer"
            />
            <div className="stack-sm">
              <div className="meta-line">
                <span>{roleLabel}</span>
                <span aria-hidden="true">·</span>
                <span className={`status-label ${profile?.emailVerifiedAt ? 'is-success' : 'is-warning'}`}>
                  {profile?.emailVerifiedAt ? 'E-mail vérifié' : 'E-mail non vérifié'}
                </span>
              </div>
              <h1 className="page-title" id="learner-profile-heading">{displayName}</h1>
              <span className="muted-text">{displayEmail}</span>
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={async () => {
            try {
              await logout()
              navigate('/connexion', { replace: true })
            } catch (error) {
              setProfileError(error.message)
            }
          }}>Fermer cette session</button>
        </div>
      </section>

      <section className="two-col-panels" aria-label="Informations personnelles et sécurité">
        <div className="stack-lg">
          <form className="surface-panel stack-md" onSubmit={saveProfile}>
            <div className="panel-header">
              <div>
                <h2 className="card-title">Informations personnelles</h2>
                <p className="muted-text">Mettez à jour votre nom affiché sur la plateforme.</p>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="learner-name">Nom complet</label>
                    <input id="learner-name" name="name" type="text" className="input" value={name} onChange={(event) => setName(event.target.value)} required />
              </div>
            </div>

            <div className="filter-toolbar">
              <button type="submit" className="btn btn-primary">Enregistrer le nom</button>
            </div>
          </form>

          <form className="surface-panel stack-md" onSubmit={saveEmail}>
            <div className="panel-header">
              <div>
                <h2 className="card-title">Adresse e-mail</h2>
                <p className="muted-text">Le changement d’adresse e-mail requiert votre mot de passe actuel et une nouvelle vérification.</p>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="learner-email">Nouvelle adresse e-mail</label>
                    <input id="learner-email" name="email" type="email" className="input" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="learner-email-pwd">Mot de passe actuel</label>
                <input id="learner-email-pwd" name="current_password" type="password" className="input" placeholder="••••••••••••" required />
              </div>
            </div>

            <div className="filter-toolbar">
              <button type="submit" className="btn btn-secondary">Modifier l’adresse e-mail</button>
            </div>
          </form>
        </div>

        <form className="surface-panel stack-md" onSubmit={savePassword}>
          <div className="panel-header">
            <div>
              <h2 className="card-title">Modifier le mot de passe</h2>
              <p className="muted-text">Choisissez un mot de passe robuste d’au moins 8 caractères.</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="learner-current-pwd">Mot de passe actuel</label>
              <input id="learner-current-pwd" name="current_password" type="password" className="input" placeholder="••••••••••••" required />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="learner-new-pwd">Nouveau mot de passe</label>
              <input id="learner-new-pwd" name="password" type="password" className="input" placeholder="Minimum 8 caractères" required />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="learner-confirm-pwd">Confirmation du mot de passe</label>
              <input id="learner-confirm-pwd" name="password_confirmation" type="password" className="input" placeholder="Répétez le nouveau mot de passe" required />
            </div>
          </div>

          <div className="filter-toolbar">
            <button type="submit" className="btn btn-primary">Mettre à jour le mot de passe</button>
          </div>
        </form>
      </section>

      <section className="surface-panel stack-md" aria-labelledby="sessions-heading">
        <div className="panel-header">
          <div>
            <h2 className="card-title" id="sessions-heading">Sessions actives</h2>
            <p className="muted-text">Appareils connectés à votre compte apprenant.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={revokeAllSessions} disabled={sessionAction === 'all'}>
            {sessionAction === 'all' ? 'Fermeture…' : 'Fermer toutes les sessions'}
          </button>
        </div>

        {sessionsError && <p className="error-message" role="alert">{sessionsError}</p>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Appareil / Navigateur</th>
                <th>Adresse IP</th>
                <th>Dernière activité</th>
                <th>Statut</th>
                <th className="col-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr><td colSpan="5">{sessionsError ? 'Les sessions ne peuvent pas être chargées.' : 'Aucune session active.'}</td></tr>
              ) : sessions.map((session) => (
                <tr key={session.id}>
                  <td>{session.userAgent || 'Appareil inconnu'}</td>
                  <td className="mono-num">{session.ipAddress || '—'}</td>
                  <td>{session.lastActivityAt ? new Date(session.lastActivityAt).toLocaleString('fr-FR') : '—'}</td>
                  <td><span className="status-label is-info">{session.isCurrent ? 'Session actuelle' : 'Active'}</span></td>
                  <td className="col-right">
                    <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(sessionAction)} onClick={() => revokeSession(session)}>
                      {sessionAction === session.id ? 'Révocation…' : 'Révoquer'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {allowDeactivation && <section className="surface-panel stack-md" aria-labelledby="danger-zone-heading">
        <div>
          <h2 className="card-title" id="danger-zone-heading">Désactivation du compte</h2>
          <p className="muted-text">
            La désactivation suspend l’accès à vos cours et révoque vos jetons de session actifs.
          </p>
        </div>
        <form className="form-grid" onSubmit={deactivateAccount}>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="learner-deact-pwd">Mot de passe actuel</label>
              <input id="learner-deact-pwd" name="current_password" type="password" className="input" placeholder="••••••••••••" required />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="learner-deact-confirm">Saisissez DESACTIVER pour confirmer</label>
              <input id="learner-deact-confirm" name="confirmation" type="text" className="input" placeholder="DESACTIVER" required />
            </div>
          </div>
          <div className="filter-toolbar">
            <button type="submit" className="btn btn-danger btn-sm">Désactiver mon compte</button>
          </div>
        </form>
      </section>}
    
    </>
  )
}

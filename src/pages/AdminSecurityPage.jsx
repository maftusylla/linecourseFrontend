import { useEffect, useState } from 'react'
import { apiRequest } from '../services/api.js'

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function AdminSecurityPage() {
  const [users, setUsers] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [events, setEvents] = useState([])
  const [eventsForUserId, setEventsForUserId] = useState('')
  const [search, setSearch] = useState('')
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [loadingEvents, setLoadingEvents] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revoking, setRevoking] = useState(false)

  useEffect(() => {
    let active = true
    const parameters = new URLSearchParams({ page: '1', per_page: '100' })
    if (search.trim()) parameters.set('search', search.trim())

    apiRequest(`/users?${parameters.toString()}`)
      .then((result) => {
        if (!active) return
        const accounts = Array.isArray(result) ? result : []
        setUsers(accounts)
        const nextId = accounts.some((account) => account.id === selectedId) ? selectedId : accounts[0]?.id || ''
        if (nextId !== selectedId) setLoadingEvents(Boolean(nextId))
        setSelectedId(nextId)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadingUsers(false)
      })

    return () => {
      active = false
    }
  }, [search, selectedId])

  useEffect(() => {
    if (!selectedId) return undefined

    let active = true
    apiRequest(`/users/${selectedId}/security-events`)
      .then((result) => {
        if (!active) return
        setEvents(Array.isArray(result) ? result : [])
        setEventsForUserId(selectedId)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadingEvents(false)
      })
    return () => {
      active = false
    }
  }, [selectedId])

  async function revokeSessions() {
    const account = users.find((item) => item.id === selectedId)
    if (!account || !window.confirm(`Révoquer toutes les sessions de ${account.name} ?`)) return
    setRevoking(true)
    setError('')
    setNotice('')
    try {
      const result = await apiRequest(`/users/${account.id}/revoke-sessions`, { method: 'POST' })
      setNotice(result?.message || `Les sessions de ${account.name} ont été révoquées.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setRevoking(false)
    }
  }

  const selectedUser = users.find((account) => account.id === selectedId)

  return (
    <section className="stack-lg">
      <header className="section-header">
        <div>
          <p className="hero-kicker">Administration</p>
          <h1 className="page-title">Sécurité &amp; événements</h1>
          <p className="lead-text">Consultez l’audit d’un compte et révoquez ses sessions à la demande.</p>
        </div>
      </header>

      <div className="alert-banner is-info" role="note">
        <div>
          <strong className="alert-title">Portée des données disponibles</strong>
          <span>Le backend expose le journal de sécurité par utilisateur et la révocation de toutes ses sessions. Il ne fournit pas de journal global ni de liste globale des sessions actives.</span>
        </div>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

      <section className="surface-panel stack-md" aria-labelledby="security-account-heading">
        <div className="panel-header">
          <div>
            <h2 className="card-title" id="security-account-heading">Compte à examiner</h2>
            <p className="muted-text">La recherche et la sélection chargent les événements associés.</p>
          </div>
          <button type="button" className="btn btn-danger btn-sm" onClick={revokeSessions} disabled={!selectedUser || revoking}>
            {revoking ? 'Révocation…' : 'Révoquer toutes les sessions'}
          </button>
        </div>
        <div className="form-grid-2">
          <label className="field">
            <span className="field-label">Rechercher un compte</span>
            <input className="input" type="search" value={search} onChange={(event) => { setLoadingUsers(true); setError(''); setSearch(event.target.value) }} placeholder="Nom ou adresse e-mail" />
          </label>
          <label className="field">
            <span className="field-label">Utilisateur</span>
            <select className="select" value={selectedId} onChange={(event) => { setLoadingEvents(true); setError(''); setSelectedId(event.target.value) }} disabled={loadingUsers || !users.length}>
              {users.length === 0 && <option value="">Aucun utilisateur disponible</option>}
              {users.map((account) => <option key={account.id} value={account.id}>{account.name} — {account.email}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="surface-panel stack-md" aria-labelledby="security-events-heading">
        <div className="panel-header">
          <div>
            <h2 className="card-title" id="security-events-heading">Journal d’authentification</h2>
            <p className="muted-text">{selectedUser ? `Événements liés à ${selectedUser.name}.` : 'Sélectionnez un compte pour afficher son historique.'}</p>
          </div>
          {selectedUser && <span className="status-label is-info">{selectedUser.role}</span>}
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Événement</th><th>Résultat</th><th>Adresse IP</th><th>Client</th></tr></thead>
            <tbody>
              {(loadingEvents || eventsForUserId !== selectedId) && <tr><td colSpan="5" role="status">Chargement des événements…</td></tr>}
              {!loadingEvents && eventsForUserId === selectedId && events.length === 0 && <tr><td colSpan="5">Aucun événement de sécurité retourné pour ce compte.</td></tr>}
              {!loadingEvents && eventsForUserId === selectedId && events.map((event) => (
                <tr key={event.id}>
                  <td className="mono-num">{formatDate(event.created_at)}</td>
                  <td>{event.type}</td>
                  <td><span className={`status-label ${event.status === 'success' ? 'is-success' : event.status === 'failed' ? 'is-danger' : 'is-info'}`}>{event.status || 'Enregistré'}</span></td>
                  <td className="mono-num">{event.ip_address || '—'}</td>
                  <td>{event.user_agent || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  )
}

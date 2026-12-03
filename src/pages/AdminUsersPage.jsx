import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

const roles = [
  { value: 'learner', label: 'Apprenant' },
  { value: 'teacher', label: 'Enseignant' },
  { value: 'admin', label: 'Administrateur' },
]

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const { userId } = useParams()
  const [users, setUsers] = useState([])
  const [detail, setDetail] = useState(null)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [activeFilter, setActiveFilter] = useState('')
  const [verifiedFilter, setVerifiedFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    if (userId) {
      apiRequest(`/users/${userId}`)
        .then((result) => { if (active) setDetail(result) })
        .catch((requestError) => { if (active) setError(requestError.message) })
        .finally(() => { if (active) setLoading(false) })
      return () => { active = false }
    }

    const parameters = new URLSearchParams({ page: String(page), per_page: '20' })
    if (search.trim()) parameters.set('search', search.trim())
    if (role) parameters.set('role', role)
    if (activeFilter) parameters.set('is_active', activeFilter)
    if (verifiedFilter) parameters.set('is_verified', verifiedFilter)

    apiRequest(`/users?${parameters.toString()}`, { returnFullResponse: true })
      .then((result) => {
        if (!active) return
        setUsers(Array.isArray(result?.data) ? result.data : [])
        setPagination(result?.meta || null)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [userId, page, search, role, activeFilter, verifiedFilter])

  async function updateUser(account, endpoint, payload, confirmation) {
    if (!window.confirm(confirmation)) return
    setBusyId(account.id)
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest(`/users/${account.id}/${endpoint}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setUsers((current) => current.map((item) => item.id === account.id ? updated : item))
      setNotice(`Le compte de ${account.name} a été mis à jour.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  async function revokeSessions(account) {
    if (!window.confirm(`Révoquer toutes les sessions de ${account.name} ?`)) return
    setBusyId(account.id)
    setError('')
    setNotice('')
    try {
      const result = await apiRequest(`/users/${account.id}/revoke-sessions`, { method: 'POST' })
      setNotice(result?.message || `Les sessions de ${account.name} ont été révoquées.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  if (userId) {
    return (
      <section className="stack-lg">
        <header className="section-header">
          <div>
            <p className="hero-kicker">Administration · Compte</p>
            <h1 className="page-title">Détail utilisateur</h1>
          </div>
          <Link to="/admin/utilisateurs" className="btn btn-secondary">← Retour aux utilisateurs</Link>
        </header>
        {error && <p className="error-message" role="alert">{error}</p>}
        {loading && <p role="status">Chargement du compte…</p>}
        {!loading && detail && (
          <section className="surface-panel stack-md">
            <div className="panel-header">
              <div><h2 className="section-title">{detail.name}</h2><p className="muted-text">{detail.email}</p></div>
              <span className={`status-label ${detail.isActive ? 'is-success' : 'is-danger'}`}>{detail.isActive ? 'Actif' : 'Désactivé'}</span>
            </div>
            <dl className="user-detail-grid">
              <div><dt>Identifiant</dt><dd className="mono-num">{detail.id}</dd></div>
              <div><dt>Rôle</dt><dd>{roles.find((item) => item.value === detail.role)?.label || detail.role}</dd></div>
              <div><dt>Adresse e-mail</dt><dd>{detail.emailVerifiedAt ? 'Vérifiée' : 'Non vérifiée'}</dd></div>
              <div><dt>Créé le</dt><dd>{detail.createdAt ? new Date(detail.createdAt).toLocaleDateString('fr-FR') : '—'}</dd></div>
            </dl>
            <div className="filter-toolbar">
              <Link to="/admin/securite" className="btn btn-secondary">Examiner la sécurité</Link>
              <button type="button" className="btn btn-danger" disabled={busyId === detail.id} onClick={() => revokeSessions(detail)}>
                {busyId === detail.id ? 'Révocation…' : 'Révoquer toutes les sessions'}
              </button>
            </div>
          </section>
        )}
      </section>
    )
  }

  return (
    <section className="stack-lg">
      <header className="section-header">
        <div>
          <p className="hero-kicker">Administration</p>
          <h1 className="page-title">Utilisateurs</h1>
          <p className="lead-text">Recherchez des comptes et gérez leurs rôles, leur état et leurs sessions.</p>
        </div>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

      <form className="catalogue-toolbar surface-panel" onSubmit={(event) => event.preventDefault()}>
        <label className="search-input-wrap">
          <span className="sr-only">Rechercher un utilisateur</span>
          <input className="input" type="search" value={search} onChange={(event) => { setLoading(true); setError(''); setSearch(event.target.value); setPage(1) }} placeholder="Nom ou adresse e-mail" aria-label="Rechercher un utilisateur" />
        </label>
        <label className="catalogue-sort"><span className="field-label">Rôle</span>
          <select className="select" value={role} onChange={(event) => { setLoading(true); setError(''); setRole(event.target.value); setPage(1) }}>
            <option value="">Tous les rôles</option>{roles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="catalogue-sort"><span className="field-label">Compte</span>
          <select className="select" value={activeFilter} onChange={(event) => { setLoading(true); setError(''); setActiveFilter(event.target.value); setPage(1) }}>
            <option value="">Tous les états</option><option value="true">Actifs</option><option value="false">Désactivés</option>
          </select>
        </label>
        <label className="catalogue-sort"><span className="field-label">E-mail</span>
          <select className="select" value={verifiedFilter} onChange={(event) => { setLoading(true); setError(''); setVerifiedFilter(event.target.value); setPage(1) }}>
            <option value="">Tous</option><option value="true">Vérifiés</option><option value="false">Non vérifiés</option>
          </select>
        </label>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Utilisateur</th><th>Rôle</th><th>État</th><th>E-mail</th><th>Actions</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="5" role="status">Chargement des comptes…</td></tr>}
            {!loading && users.length === 0 && <tr><td colSpan="5">Aucun utilisateur ne correspond à ces critères.</td></tr>}
            {!loading && users.map((account) => (
              <tr key={account.id}>
                <td><strong>{account.name}</strong><div className="muted-text">{account.email}</div></td>
                <td>
                  <label><span className="sr-only">Rôle de {account.name}</span>
                    <select className="select" value={account.role} disabled={Boolean(busyId)} onChange={(event) => updateUser(account, 'role', { role: event.target.value }, `Modifier le rôle de ${account.name} en « ${roles.find((item) => item.value === event.target.value)?.label} » ?`)}>
                      {roles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </label>
                </td>
                <td><span className={`status-label ${account.isActive ? 'is-success' : 'is-danger'}`}>{account.isActive ? 'Actif' : 'Désactivé'}</span></td>
                <td><span className={`status-label ${account.emailVerifiedAt ? 'is-success' : 'is-warning'}`}>{account.emailVerifiedAt ? 'Vérifié' : 'Non vérifié'}</span></td>
                <td className="user-actions">
                  <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busyId) || account.id === currentUser?.id} onClick={() => updateUser(account, 'active', { is_active: !account.isActive }, `${account.isActive ? 'Désactiver' : 'Activer'} le compte de ${account.name} ?`)}>
                    {busyId === account.id ? 'Mise à jour…' : account.isActive ? 'Désactiver' : 'Activer'}
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(busyId)} onClick={() => revokeSessions(account)}>Sessions</button>
                  <Link to={`/admin/utilisateurs/${account.id}`} className="btn btn-ghost btn-sm">Détail</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <nav className="pagination-bar" aria-label="Pagination des utilisateurs">
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)) }} disabled={page <= 1}>← Précédent</button>
          <span className="pagination-status" aria-live="polite">Page <strong className="mono-num">{page}</strong> sur <strong className="mono-num">{Math.max(1, pagination.total_pages || 1)}</strong></span>
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => { setLoading(true); setPage((current) => Math.min(Math.max(1, pagination.total_pages || 1), current + 1)) }} disabled={page >= Math.max(1, pagination.total_pages || 1)}>Suivant →</button>
        </nav>
      )}
    </section>
  )
}

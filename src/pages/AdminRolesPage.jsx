import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

const roleLabels = {
  learner: 'Apprenant',
  teacher: 'Enseignant',
  admin: 'Administrateur',
}

export default function AdminRolesPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    const parameters = new URLSearchParams({ page: String(page), per_page: '20' })
    if (search.trim()) parameters.set('search', search.trim())
    if (roleFilter) parameters.set('role', roleFilter)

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

    return () => {
      active = false
    }
  }, [page, roleFilter, search])

  async function changeRole(account, role) {
    if (role === account.role) return
    if (!window.confirm(`Confirmer le rôle « ${roleLabels[role]} » pour ${account.name} ?`)) return

    setSavingId(account.id)
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest(`/users/${account.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      setUsers((current) => current.map((item) => item.id === account.id ? updated : item))
      setNotice(`Le rôle de ${account.name} a été mis à jour.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingId('')
    }
  }

  async function changeActive(account) {
    const isActive = !account.isActive
    const verb = isActive ? 'activer' : 'désactiver'
    if (!window.confirm(`Voulez-vous ${verb} le compte de ${account.name} ?`)) return

    setSavingId(account.id)
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest(`/users/${account.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: isActive }),
      })
      setUsers((current) => current.map((item) => item.id === account.id ? updated : item))
      setNotice(`Le compte de ${account.name} est maintenant ${isActive ? 'actif' : 'désactivé'}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingId('')
    }
  }

  return (
    <section className="stack-lg">
      <header className="section-header">
        <div>
          <p className="hero-kicker">Administration</p>
          <h1 className="page-title">Rôles &amp; accès</h1>
          <p className="lead-text">Attribuez les rôles et gérez l’accès des comptes. Les changements révoquent les sessions selon les règles du serveur.</p>
        </div>
        <Link to="/admin/utilisateurs" className="btn btn-secondary">Gestion des utilisateurs</Link>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

      <form className="catalogue-toolbar surface-panel" onSubmit={(event) => event.preventDefault()}>
        <label className="search-input-wrap">
          <span className="sr-only">Rechercher un compte</span>
          <input className="input" type="search" value={search} onChange={(event) => { setLoading(true); setError(''); setSearch(event.target.value); setPage(1) }} placeholder="Nom ou adresse e-mail" aria-label="Rechercher un compte" />
        </label>
        <label className="catalogue-sort">
          <span className="field-label">Filtrer par rôle</span>
          <select className="select" value={roleFilter} onChange={(event) => { setLoading(true); setError(''); setRoleFilter(event.target.value); setPage(1) }}>
            <option value="">Tous les rôles</option>
            <option value="learner">Apprenants</option>
            <option value="teacher">Enseignants</option>
            <option value="admin">Administrateurs</option>
          </select>
        </label>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Compte</th><th>Rôle</th><th>État</th><th>Vérification</th><th>Actions</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="5" role="status">Chargement des comptes…</td></tr>}
            {!loading && users.length === 0 && <tr><td colSpan="5">Aucun compte ne correspond à ces critères.</td></tr>}
            {!loading && users.map((account) => (
              <tr key={account.id}>
                <td><strong>{account.name}</strong><div className="muted-text">{account.email}</div></td>
                <td>
                  <label>
                    <span className="sr-only">Rôle de {account.name}</span>
                    <select className="select" value={account.role} disabled={savingId === account.id} onChange={(event) => changeRole(account, event.target.value)}>
                      {Object.entries(roleLabels).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                    </select>
                  </label>
                </td>
                <td><span className={`status-label ${account.isActive ? 'is-success' : 'is-danger'}`}>{account.isActive ? 'Actif' : 'Désactivé'}</span></td>
                <td><span className={`status-label ${account.emailVerifiedAt ? 'is-success' : 'is-warning'}`}>{account.emailVerifiedAt ? 'Vérifié' : 'Non vérifié'}</span></td>
                <td>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={savingId === account.id || account.id === currentUser?.id} onClick={() => changeActive(account)}>
                    {savingId === account.id ? 'Mise à jour…' : account.isActive ? 'Désactiver' : 'Activer'}
                  </button>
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

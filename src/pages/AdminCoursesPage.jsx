import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api.js'

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState([])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    const parameters = new URLSearchParams({ page: String(page), per_page: '20', sort })
    if (search.trim()) parameters.set('search', search.trim())

    apiRequest(`/courses?${parameters.toString()}`, { returnFullResponse: true })
      .then((result) => {
        if (!active) return
        setCourses(Array.isArray(result?.data) ? result.data : [])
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
  }, [page, search, sort])

  async function publish(course) {
    if (!window.confirm(`Publier « ${course.titre} » dans le catalogue ?`)) return
    setActionId(course.id)
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest(`/courses/${course.id}/publish`, { method: 'PATCH' })
      setCourses((current) => current.map((item) => item.id === course.id ? updated : item))
      setNotice(`« ${course.titre} » a été publié.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setActionId('')
    }
  }

  async function remove(course) {
    if (course.status !== 'draft') return
    if (!window.confirm(`Supprimer définitivement le brouillon « ${course.titre} » ?`)) return
    setActionId(course.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/courses/${course.id}`, { method: 'DELETE' })
      setCourses((current) => current.filter((item) => item.id !== course.id))
      setNotice(`Le brouillon « ${course.titre} » a été supprimé.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setActionId('')
    }
  }

  return (
    <section className="stack-lg">
      <header className="section-header">
        <div>
          <p className="hero-kicker">Administration</p>
          <h1 className="page-title">Gestion des formations</h1>
          <p className="lead-text">Modérez les contenus réels du catalogue et publiez les brouillons prêts.</p>
        </div>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

      <form className="catalogue-toolbar surface-panel" onSubmit={(event) => event.preventDefault()}>
        <label className="search-input-wrap">
          <span className="sr-only">Rechercher une formation</span>
        <input className="input" type="search" value={search} onChange={(event) => { setLoading(true); setError(''); setSearch(event.target.value); setPage(1) }} placeholder="Titre ou description" aria-label="Rechercher une formation" />
        </label>
        <label className="catalogue-sort">
          <span className="field-label">Trier par</span>
        <select className="select" value={sort} onChange={(event) => { setLoading(true); setError(''); setSort(event.target.value); setPage(1) }}>
            <option value="newest">Plus récentes</option>
            <option value="oldest">Plus anciennes</option>
            <option value="title_asc">Titre A à Z</option>
            <option value="title_desc">Titre Z à A</option>
          </select>
        </label>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Formation</th><th>Auteur</th><th>Statut</th><th className="col-right">Actions</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="4" role="status">Chargement des formations…</td></tr>}
            {!loading && courses.length === 0 && <tr><td colSpan="4">Aucune formation ne correspond à cette recherche.</td></tr>}
            {!loading && courses.map((course) => (
              <tr key={course.id}>
                <td><strong>{course.titre}</strong><div className="muted-text">{course.description}</div></td>
                <td>{course.user?.name || course.userId || '—'}</td>
                <td><span className={`status-label ${course.status === 'published' ? 'is-success' : course.status === 'archived' ? 'is-info' : 'is-warning'}`}>
                  {course.status === 'published' ? 'Publié' : course.status === 'archived' ? 'Archivé' : 'Brouillon'}
                </span></td>
                <td className="col-right">
                  {course.status === 'published'
                    ? <Link to={`/formations/${course.id}`} className="btn btn-ghost btn-sm">Voir</Link>
                    : course.status === 'draft' && <>
                      <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(actionId)} onClick={() => publish(course)}>{actionId === course.id ? 'Publication…' : 'Publier'}</button>
                      <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(actionId)} onClick={() => remove(course)}>{actionId === course.id ? 'Suppression…' : 'Supprimer'}</button>
                    </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <nav className="pagination-bar" aria-label="Pagination des formations">
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)) }} disabled={page <= 1}>← Précédent</button>
          <span className="pagination-status" aria-live="polite">Page <strong className="mono-num">{page}</strong> sur <strong className="mono-num">{Math.max(1, pagination.total_pages || 1)}</strong></span>
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => { setLoading(true); setPage((current) => Math.min(Math.max(1, pagination.total_pages || 1), current + 1)) }} disabled={page >= Math.max(1, pagination.total_pages || 1)}>Suivant →</button>
        </nav>
      )}
    </section>
  )
}

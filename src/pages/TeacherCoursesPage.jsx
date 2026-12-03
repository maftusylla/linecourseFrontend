import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

const PER_PAGE = 12

export default function TeacherCoursesPage() {
  const { user } = useAuth()
  const [allCourses, setAllCourses] = useState([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    async function loadCourses() {
      setLoading(true)
      setError('')
      try {
        const parameters = new URLSearchParams({ page: '1', per_page: '100' })
        if (debouncedSearch) parameters.set('search', debouncedSearch)
        const first = await apiRequest(`/courses?${parameters.toString()}`, { returnFullResponse: true })
        const pages = Math.max(1, first?.meta?.total_pages || 1)
        const remaining = await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) => {
            const pageParameters = new URLSearchParams(parameters)
            pageParameters.set('page', String(index + 2))
            return apiRequest(`/courses?${pageParameters.toString()}`, { returnFullResponse: true })
          }),
        )
        if (!active) return
        const courses = [first, ...remaining].flatMap((result) => Array.isArray(result?.data) ? result.data : [])
        setAllCourses(courses.filter((course) => course.userId === user?.id))
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadCourses()
    return () => { active = false }
  }, [debouncedSearch, user?.id])

  const pageCount = Math.max(1, Math.ceil(allCourses.length / PER_PAGE))
  const courses = useMemo(
    () => allCourses.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    [allCourses, page],
  )

  async function removeCourse(course) {
    if (course.status !== 'draft') return
    if (!window.confirm(`Supprimer le brouillon « ${course.titre} » ?`)) return
    setBusyId(course.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/courses/${course.id}`, { method: 'DELETE' })
      setAllCourses((current) => current.filter((item) => item.id !== course.id))
      setNotice(`« ${course.titre} » a été supprimé.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="stack-lg">
      <header className="section-header">
        <div>
          <p className="hero-kicker">Espace enseignant</p>
          <h1 className="page-title">Mes formations</h1>
          <p className="lead-text">Gérez uniquement les formations associées à votre compte.</p>
        </div>
        <Link to="/enseignant/studio" className="btn btn-primary">＋ Nouvelle formation</Link>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

      <label className="surface-panel course-search">
        <span className="field-label">Rechercher dans vos formations</span>
        <input type="search" className="input" placeholder="Titre ou description" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Formation</th><th>Contenu</th><th>Statut</th><th className="col-right">Actions</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="4" role="status">Chargement de vos formations…</td></tr>}
            {!loading && !error && courses.length === 0 && <tr><td colSpan="4">Aucune formation ne correspond à votre recherche.</td></tr>}
            {!loading && courses.map((course) => {
              const modules = course.modules || []
              const lessonCount = modules.reduce((count, module) => count + (module.lessons?.length || 0), 0)
              return (
                <tr key={course.id}>
                  <td><strong>{course.titre}</strong><div className="muted-text">{course.description}</div></td>
                  <td className="mono-num">{modules.length} modules · {lessonCount} leçons</td>
                  <td><span className={`status-label ${course.status === 'published' ? 'is-success' : course.status === 'archived' ? 'is-info' : 'is-warning'}`}>
                    {course.status === 'published' ? 'Publié' : course.status === 'archived' ? 'Archivé' : 'Brouillon'}
                  </span></td>
                  <td className="col-right user-actions">
                    <Link to={`/enseignant/studio?courseId=${course.id}`} className="btn btn-secondary btn-sm">Modifier</Link>
                    {course.status === 'draft' && <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(busyId)} onClick={() => removeCourse(course)}>{busyId === course.id ? 'Suppression…' : 'Supprimer'}</button>}
                    {course.status === 'published' && <Link to={`/formations/${course.id}`} className="btn btn-ghost btn-sm">Voir</Link>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {allCourses.length > PER_PAGE && (
        <nav className="pagination-bar" aria-label="Pagination des formations">
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>← Précédent</button>
          <span className="pagination-status" aria-live="polite">Page <strong className="mono-num">{page}</strong> sur <strong className="mono-num">{pageCount}</strong></span>
          <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount}>Suivant →</button>
        </nav>
      )}
    </div>
  )
}

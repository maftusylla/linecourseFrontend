import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'

export default function TeacherCataloguePage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    const parameters = new URLSearchParams({
      page: String(filter === 'mine' ? 1 : page),
      per_page: filter === 'mine' ? '100' : '10',
      sort: 'newest',
    })
    if (search) parameters.set('search', search)

    async function loadCatalogue() {
      try {
        const endpoint = filter === 'mine' ? '/courses' : '/courses/public'
        const first = await apiRequest(`${endpoint}?${parameters.toString()}`, { returnFullResponse: true })
        if (filter === 'mine') {
          const totalPages = Math.max(1, first?.meta?.total_pages || 1)
          const rest = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, index) => {
              const nextPage = new URLSearchParams(parameters)
              nextPage.set('page', String(index + 2))
              return apiRequest(`${endpoint}?${nextPage.toString()}`, { returnFullResponse: true })
            }),
          )
          if (!active) return
          const owned = [first, ...rest]
            .flatMap((result) => Array.isArray(result?.data) ? result.data : [])
            .filter((course) => course.userId === user?.id && course.status === 'published')
          setCourses(owned)
          setPagination(null)
          return
        }
        if (!active) return
        setCourses(Array.isArray(first?.data) ? first.data : [])
        setPagination(first?.meta || null)
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadCatalogue()

    return () => {
      active = false
    }
  }, [filter, page, search, user?.id])

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar" aria-label="Menu de l’espace enseignant">
        <div className="sidebar-heading">
          <div className="author-inline">
            <span className="topbar-user-avatar" aria-hidden="true">
              {(user?.name || 'E').trim().charAt(0).toLocaleUpperCase('fr')}
            </span>
            <div>
              <strong>{user?.name || 'Espace enseignant'}</strong>
              <div className="muted-text">Enseignant</div>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          <Link to="/enseignant/tableau-de-bord" className="sidebar-link">Tableau de bord</Link>
          <Link to="/enseignant/catalogue" className="sidebar-link is-active" aria-current="page">Catalogue</Link>
          <Link to="/enseignant/cours-crees" className="sidebar-link">Mes formations</Link>
          <Link to="/enseignant/studio" className="sidebar-link">Studio pédagogique</Link>
          <Link to="/enseignant/inscriptions" className="sidebar-link">Inscriptions</Link>
          <Link to="/enseignant/lives" className="sidebar-link">Classes virtuelles</Link>
          <Link to="/enseignant/profil" className="sidebar-link">Profil &amp; sécurité</Link>
        </nav>
      </aside>

      <div className="workspace-main stack-lg">
        <header className="section-header">
          <div>
            <p className="hero-kicker">Bibliothèque LineCourse</p>
            <h1 className="page-title">Catalogue des formations</h1>
            <p className="lead-text">Explorez les parcours publiés et accédez au studio pour gérer vos propres formations.</p>
          </div>
          <Link to="/enseignant/studio" className="btn btn-primary">Créer une formation</Link>
        </header>

        <form className="catalogue-toolbar surface-panel" onSubmit={(event) => event.preventDefault()}>
          <label className="search-input-wrap">
            <span className="sr-only">Rechercher une formation</span>
            <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              className="input"
              placeholder="Titre ou description"
              value={query}
              onChange={(event) => { setLoading(true); setError(''); setQuery(event.target.value) }}
              aria-label="Rechercher dans le catalogue"
            />
          </label>
          <div className="segmented" role="group" aria-label="Filtrer les formations">
            <button type="button" className={`segmented-item${filter === 'all' ? ' is-active' : ''}`} onClick={() => { setLoading(true); setError(''); setFilter('all'); setPage(1) }} aria-pressed={filter === 'all'}>Toutes</button>
            <button type="button" className={`segmented-item${filter === 'mine' ? ' is-active' : ''}`} onClick={() => { setLoading(true); setError(''); setFilter('mine'); setPage(1) }} aria-pressed={filter === 'mine'}>Mes formations publiées</button>
          </div>
        </form>

        {error && <p className="error-message" role="alert">{error}</p>}
        {loading && <p role="status" aria-live="polite">Chargement du catalogue…</p>}
        {!loading && !error && courses.length === 0 && (
          <div className="surface-panel catalogue-empty">
            <h2 className="card-title">Aucune formation trouvée</h2>
            <p className="muted-text">
              {filter === 'mine'
                ? 'Aucune formation publiée par votre compte ne correspond à ces critères.'
                : 'Essayez un autre terme de recherche ou revenez plus tard.'}
            </p>
          </div>
        )}

        {!loading && !error && courses.length > 0 && (
          <section className="course-grid" aria-label="Formations publiées">
            {courses.map((course) => {
              const isOwner = course.userId === user?.id
              const modules = course.modules || []
              const lessons = modules.reduce((count, module) => count + (module.lessons?.length || 0), 0)
              return (
                <article className="course-card" key={course.id}>
                  <div className="media-frame">
                    <img src={course.imageUrl || images.courseArchitecture} alt="" loading="lazy" />
                  </div>
                  <div className="course-card-body">
                    <div className="meta-line">
                      <span className="mono-num">{modules.length} modules</span>
                      <span aria-hidden="true">·</span>
                      <span className="mono-num">{lessons} leçons</span>
                      <span className={`status-label ${isOwner ? 'is-success' : 'is-info'}`}>
                        {isOwner ? 'Votre formation' : 'Publié'}
                      </span>
                    </div>
                    <h2 className="card-title">{course.titre}</h2>
                    <p className="course-card-desc">{course.description}</p>
                    <div className="course-card-footer">
                      <span className="muted-text">{course.user?.name || (isOwner ? user?.name : 'Formateur LineCourse')}</span>
                      {isOwner
                        ? <Link to="/enseignant/cours-crees" className="btn btn-primary btn-sm">Gérer la formation</Link>
                        : <Link to={`/formations/${course.id}`} className="btn btn-secondary btn-sm">Voir le programme</Link>}
                    </div>
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {pagination && filter === 'all' && (
          <nav className="pagination-bar" aria-label="Pagination du catalogue">
            <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>← Précédent</button>
            <span className="pagination-status" aria-live="polite">Page <strong className="mono-num">{page}</strong> sur <strong className="mono-num">{Math.max(1, pagination.total_pages || 1)}</strong></span>
            <button type="button" className="btn btn-secondary btn-sm pagination-button" onClick={() => setPage((current) => Math.min(Math.max(1, pagination.total_pages || 1), current + 1))} disabled={page >= Math.max(1, pagination.total_pages || 1)}>Suivant →</button>
          </nav>
        )}
      </div>
    </div>
  )
}

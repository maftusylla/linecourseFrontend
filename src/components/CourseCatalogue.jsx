
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'

export default function CourseCatalogue({
  learner = false,
  showHeader = true
}) {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sort, setSort] = useState('newest')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)

    return () => window.clearTimeout(timer)
  }, [search, sort])

  useEffect(() => {
    let active = true

    async function fetchCourses() {
      setLoading(true)
      setError('')

      try {
        const parameters = new URLSearchParams({
          page: String(page),
          per_page: '10',
          sort,
        })
        if (debouncedSearch) parameters.set('search', debouncedSearch)

        const result = await apiRequest(
          `/courses/public?${parameters.toString()}`,
          { returnFullResponse: true }
        )

        if (!active) return
        setCourses(Array.isArray(result?.data) ? result.data : [])
        setPagination(result?.meta || null)
      } catch (error) {
        if (active) setError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchCourses()
    return () => {
      active = false
    }
  }, [page, debouncedSearch, sort])

  return (
    <>
      {showHeader && (
        <section className="stack-md" aria-labelledby="catalog-title">
          <div className="section-header">
            <div>
              <h1 className="page-title" id="catalog-title">
                Catalogue des formations
              </h1>

              <p className="lead-text">
                Découvrez nos formations et consultez leur programme.
              </p>
            </div>

            {learner && (
              <Link
                to="/apprenant/mes-cours"
                className="btn btn-secondary"
              >
                Mes cours
              </Link>
            )}
          </div>
        </section>
      )}

      <section className="stack-md" aria-label="Liste des formations">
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
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par titre ou description"
              aria-label="Rechercher une formation"
            />
          </label>
          <label className="catalogue-sort">
            <span className="field-label">Trier par</span>
            <select className="select" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Plus récentes</option>
              <option value="oldest">Plus anciennes</option>
              <option value="title_asc">Titre A à Z</option>
              <option value="title_desc">Titre Z à A</option>
            </select>
          </label>
        </form>

        {loading && <p role="status" aria-live="polite">Chargement des formations...</p>}

        {error && <p className="error-message" role="alert">{error}</p>}

        {!loading && !error && courses.length === 0 && (
          <div className="surface-panel catalogue-empty">
            <h2 className="card-title">Aucune formation trouvée</h2>
            <p className="muted-text">
              {debouncedSearch
                ? 'Essayez un autre terme de recherche.'
                : 'Les formations publiées apparaîtront ici.'}
            </p>
          </div>
        )}

        {!loading && !error && courses.length > 0 && (
          <>
            <div className="course-grid">
              {courses.map((course) => {
                const modules = course.modules || []

                const lessonCount = modules.reduce(
                  (total, module) =>
                    total + (module.lessons?.length || 0),
                  0
                )

                return (
                  <article className="course-card" key={course.id}>
                    <div className="media-frame">
                      <img
                        src={course.imageUrl || images.courseArchitecture}
                        alt={course.titre}
                      />
                    </div>

                    <div className="course-card-body">
                      <div className="meta-line">
                        <span className="mono-num">
                          {modules.length} modules
                        </span>

                        <span aria-hidden="true">·</span>

                        <span className="mono-num">
                          {lessonCount} leçons
                        </span>

                        <span aria-hidden="true">·</span>
                      </div>

                      <h2 className="card-title">
                        {course.titre}
                      </h2>

                      <p className="course-card-desc">
                        {course.description}
                      </p>

                      <div className="course-card-footer">
                        <Link
                          to={`/formations/${course.id}`}
                          className="btn btn-primary btn-sm"
                        >
                          Voir le cours
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {pagination && (
              <nav className="pagination-bar" aria-label="Pagination des formations">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm pagination-button"
                  onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                  disabled={page === 1}
                  aria-label="Page précédente"
                >
                  <span aria-hidden="true">←</span>
                  <span>Précédent</span>
                </button>

                <span className="pagination-status" aria-live="polite">
                  <span>Page</span>
                  <strong className="mono-num">{page}</strong>
                  <span>sur</span>
                  <strong className="mono-num">{Math.max(1, pagination.total_pages || 1)}</strong>
                </span>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm pagination-button"
                  onClick={() => setPage((currentPage) =>
                    Math.min(Math.max(1, pagination.total_pages || 1), currentPage + 1)
                  )}
                  disabled={page >= Math.max(1, pagination.total_pages || 1)}
                  aria-label="Page suivante"
                >
                  <span>Suivant</span>
                  <span aria-hidden="true">→</span>
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  )
}

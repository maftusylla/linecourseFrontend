import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'

export default function TeacherDashboardPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadCourses() {
      try {
        const first = await apiRequest('/courses?page=1&per_page=100', { returnFullResponse: true })
        const totalPages = Math.max(1, first?.meta?.total_pages || 1)
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            apiRequest(`/courses?page=${index + 2}&per_page=100`, { returnFullResponse: true })),
        )
        if (active) setCourses([first, ...rest].flatMap((result) => Array.isArray(result?.data) ? result.data : []))
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadCourses()
    return () => {
      active = false
    }
  }, [])

  const ownCourses = useMemo(
    () => courses.filter((course) => course.userId === user?.id),
    [courses, user?.id],
  )
  const publishedCourses = ownCourses.filter((course) => course.status === 'published')
  const draftCourses = ownCourses.filter((course) => course.status === 'draft')
  const moduleCount = ownCourses.reduce((count, course) => count + (course.modules?.length || 0), 0)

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
          <Link to="/enseignant/tableau-de-bord" className="sidebar-link is-active" aria-current="page">Tableau de bord</Link>
          <Link to="/enseignant/catalogue" className="sidebar-link">Catalogue</Link>
          <Link to="/enseignant/cours-crees" className="sidebar-link">Mes formations</Link>
          <Link to="/enseignant/studio" className="sidebar-link">Studio pédagogique</Link>
          <Link to="/enseignant/inscriptions" className="sidebar-link">Inscriptions</Link>
          <Link to="/enseignant/lives" className="sidebar-link">Classes virtuelles</Link>
          <Link to="/enseignant/profil" className="sidebar-link">Profil &amp; sécurité</Link>
        </nav>
      </aside>

      <div className="workspace-main stack-lg">
        <section className="surface-panel stack-md">
          <div className="section-header">
            <div className="stack-sm">
              <span className="hero-kicker">Espace enseignant</span>
              <h1 className="page-title">Bonjour {user?.name || 'et bienvenue'}</h1>
              <p className="lead-text">Votre espace de travail pour créer des parcours, suivre les inscriptions et animer vos sessions.</p>
            </div>
            <div className="filter-toolbar">
              <Link to="/enseignant/studio" className="btn btn-primary">Créer une formation</Link>
              <Link to="/enseignant/lives" className="btn btn-secondary">Programmer un live</Link>
            </div>
          </div>
        </section>

        {error && <p className="error-message" role="alert">{error}</p>}
        {loading && <p role="status" aria-live="polite">Chargement de vos formations…</p>}

        <section className="kpi-strip" aria-label="Indicateurs de vos formations">
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : ownCourses.length}</div><div className="kpi-label">Formations créées</div></div>
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : publishedCourses.length}</div><div className="kpi-label">Formations publiées</div></div>
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : draftCourses.length}</div><div className="kpi-label">Brouillons</div></div>
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : moduleCount}</div><div className="kpi-label">Modules dans vos formations</div></div>
        </section>

        <section className="stack-md" aria-labelledby="teacher-courses-heading">
          <div className="section-header">
            <div>
              <h2 className="section-title" id="teacher-courses-heading">Vos formations</h2>
              <p className="muted-text">État réel du catalogue associé à votre compte.</p>
            </div>
            <Link to="/enseignant/cours-crees" className="inline-link">Gérer toutes les formations →</Link>
          </div>

          {!loading && !error && ownCourses.length === 0 && (
            <div className="surface-panel catalogue-empty">
              <h3 className="card-title">Votre espace de création est prêt</h3>
              <p className="muted-text">Créez une formation pour commencer à construire votre premier parcours.</p>
              <Link to="/enseignant/studio" className="btn btn-primary">Créer ma première formation</Link>
            </div>
          )}

          {!loading && !error && ownCourses.length > 0 && (
            <div className="course-grid-2">
              {ownCourses.slice(0, 4).map((course) => {
                const modules = course.modules || []
                const lessons = modules.reduce((count, module) => count + (module.lessons?.length || 0), 0)
                return (
                  <article className="course-card" key={course.id}>
                    <div className="media-frame">
                      <img src={course.imageUrl || images.courseArchitecture} alt="" loading="lazy" />
                    </div>
                    <div className="course-card-body">
                      <div className="meta-line">
                        <span className={`status-label ${course.status === 'published' ? 'is-success' : 'is-warning'}`}>
                          {course.status === 'published' ? 'Publié' : course.status === 'archived' ? 'Archivé' : 'Brouillon'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="mono-num">{modules.length} modules · {lessons} leçons</span>
                      </div>
                      <h3 className="card-title">{course.titre}</h3>
                      <p className="course-card-desc">{course.description}</p>
                      <div className="course-card-footer">
                        <Link to="/enseignant/inscriptions" className="btn btn-ghost btn-sm">Inscriptions</Link>
                        <Link to="/enseignant/cours-crees" className="btn btn-primary btn-sm">Gérer</Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

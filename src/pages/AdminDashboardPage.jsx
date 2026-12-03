import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

function totalFrom(response) {
  return response?.meta?.total ?? response?.data?.length ?? 0
}

export default function AdminDashboardPage() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/users?page=1&per_page=5', { returnFullResponse: true }),
      apiRequest('/courses?page=1&per_page=5', { returnFullResponse: true }),
      apiRequest('/courses/public?page=1&per_page=1', { returnFullResponse: true }),
    ])
      .then(([usersResult, coursesResult, publishedResult]) => {
        if (!active) return
        setOverview({
          users: Array.isArray(usersResult?.data) ? usersResult.data : [],
          courses: Array.isArray(coursesResult?.data) ? coursesResult.data : [],
          userTotal: totalFrom(usersResult),
          courseTotal: totalFrom(coursesResult),
          publishedTotal: totalFrom(publishedResult),
        })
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
  }, [])

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar" aria-label="Menu d’administration">
        <div className="sidebar-heading">
          <div className="author-inline">
            <span className="topbar-user-avatar" aria-hidden="true">
              {(user?.name || 'A').trim().charAt(0).toLocaleUpperCase('fr')}
            </span>
            <div>
              <strong>{user?.name || 'Administrateur'}</strong>
              <div className="muted-text">Administration</div>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          <Link to="/admin/tableau-de-bord" className="sidebar-link is-active" aria-current="page">Vue d’ensemble</Link>
          <Link to="/admin/utilisateurs" className="sidebar-link">Utilisateurs</Link>
          <Link to="/admin/cours" className="sidebar-link">Formations</Link>
          <Link to="/admin/roles-acces" className="sidebar-link">Rôles &amp; accès</Link>
          <Link to="/admin/securite" className="sidebar-link">Sécurité</Link>
          <Link to="/admin/profil" className="sidebar-link">Profil</Link>
        </nav>
      </aside>

      <div className="workspace-main stack-lg">
        <header className="section-header">
          <div>
            <p className="hero-kicker">Console d’administration</p>
            <h1 className="page-title">Vue d’ensemble</h1>
            <p className="lead-text">Les indicateurs et activités ci-dessous proviennent des données disponibles sur le serveur.</p>
          </div>
          <div className="filter-toolbar">
            <Link to="/admin/utilisateurs" className="btn btn-primary">Gérer les utilisateurs</Link>
            <Link to="/admin/securite" className="btn btn-secondary">Journal de sécurité</Link>
          </div>
        </header>

        {error && <p className="error-message" role="alert">{error}</p>}

        <section className="kpi-strip" aria-label="Indicateurs de la plateforme">
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : overview?.userTotal ?? 0}</div><div className="kpi-label">Comptes utilisateurs</div></div>
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : overview?.courseTotal ?? 0}</div><div className="kpi-label">Formations</div></div>
          <div className="kpi-item"><div className="kpi-value">{loading ? '—' : overview?.publishedTotal ?? 0}</div><div className="kpi-label">Formations publiées</div></div>
        </section>

        <section className="two-col-panels" aria-label="Activité récente">
          <div className="surface-panel stack-md">
            <div className="panel-header">
              <div>
                <h2 className="card-title">Comptes récemment créés</h2>
                <p className="muted-text">Les derniers comptes renvoyés par le service utilisateurs.</p>
              </div>
              <Link to="/admin/utilisateurs" className="btn btn-secondary btn-sm">Tous les comptes</Link>
            </div>
            {loading && <p role="status">Chargement des comptes…</p>}
            {!loading && !error && !overview?.users.length && <p className="muted-text">Aucun compte à afficher.</p>}
            {overview?.users.map((account) => (
              <div className="admin-activity-row" key={account.id}>
                <span className="topbar-user-avatar" aria-hidden="true">{(account.name || '?').trim().charAt(0).toLocaleUpperCase('fr')}</span>
                <div className="admin-activity-copy">
                  <strong>{account.name}</strong>
                  <span className="muted-text">{account.email}</span>
                </div>
                <span className="status-label is-info">{account.role}</span>
              </div>
            ))}
          </div>

          <div className="surface-panel stack-md">
            <div className="panel-header">
              <div>
                <h2 className="card-title">Formations récentes</h2>
                <p className="muted-text">État du catalogue et raccourcis de modération.</p>
              </div>
              <Link to="/admin/cours" className="btn btn-secondary btn-sm">Gérer</Link>
            </div>
            {loading && <p role="status">Chargement des formations…</p>}
            {!loading && !error && !overview?.courses.length && <p className="muted-text">Aucune formation à afficher.</p>}
            {overview?.courses.map((course) => (
              <div className="admin-activity-row" key={course.id}>
                <div className="admin-activity-copy">
                  <strong>{course.titre}</strong>
                  <span className="muted-text">{course.user?.name || course.userId || 'Auteur indisponible'}</span>
                </div>
                <span className={`status-label ${course.status === 'published' ? 'is-success' : course.status === 'archived' ? 'is-info' : 'is-warning'}`}>
                  {course.status === 'published' ? 'Publié' : course.status === 'archived' ? 'Archivé' : 'Brouillon'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

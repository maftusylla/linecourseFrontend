import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

export default function TeacherEnrollmentsPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [courseId, setCourseId] = useState('')
  const [enrollments, setEnrollments] = useState([])
  const [loadedEnrollmentCourseId, setLoadedEnrollmentCourseId] = useState('')
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/courses?page=1&per_page=100')
      .then((result) => {
        if (!active) return
        const ownedCourses = (Array.isArray(result) ? result : []).filter((course) => course.userId === user?.id)
        setCourses(ownedCourses)
        setCourseId(ownedCourses[0]?.id || '')
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoadingCourses(false) })
    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    if (!courseId) return undefined
    let active = true
    apiRequest(`/courses/${courseId}/enrollments`)
      .then((result) => {
        if (!active) return
        setEnrollments(Array.isArray(result) ? result : [])
        setLoadedEnrollmentCourseId(courseId)
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoadedEnrollmentCourseId(courseId) })
    return () => { active = false }
  }, [courseId])

  async function manualEnroll(event) {
    event.preventDefault()
    if (!courseId) return
    const formElement = event.currentTarget
    const values = Object.fromEntries(new FormData(formElement).entries())
    if (!window.confirm('Confirmer l’inscription de cet apprenant à la formation sélectionnée ?')) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/courses/${courseId}/enrollments`, {
        method: 'POST',
        body: JSON.stringify(values),
      })
      formElement.reset()
      const result = await apiRequest(`/courses/${courseId}/enrollments`)
      setEnrollments(Array.isArray(result) ? result : [])
      setNotice('L’apprenant a été inscrit.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  const loadingEnrollments = Boolean(courseId && loadedEnrollmentCourseId !== courseId)

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar" aria-label="Menu de l’espace enseignant">
        <nav className="sidebar-nav">
          <Link to="/enseignant/tableau-de-bord" className="sidebar-link">Tableau de bord</Link>
          <Link to="/enseignant/catalogue" className="sidebar-link">Catalogue</Link>
          <Link to="/enseignant/cours-crees" className="sidebar-link">Mes formations</Link>
          <Link to="/enseignant/studio" className="sidebar-link">Studio pédagogique</Link>
          <Link to="/enseignant/inscriptions" className="sidebar-link is-active" aria-current="page">Inscriptions</Link>
          <Link to="/enseignant/lives" className="sidebar-link">Classes virtuelles</Link>
        </nav>
      </aside>

      <div className="workspace-main stack-lg">
        <header className="section-header">
          <div>
            <p className="hero-kicker">Espace enseignant</p>
            <h1 className="page-title">Suivi des inscriptions</h1>
            <p className="lead-text">Consultez les apprenants inscrits à vos formations et ajoutez un apprenant avec son identifiant de compte.</p>
          </div>
        </header>

        {error && <p className="error-message" role="alert">{error}</p>}
        {notice && <p className="alert-banner is-success" role="status">{notice}</p>}

        <section className="surface-panel stack-md">
          <label className="field" htmlFor="course-selector">
            <span className="field-label">Formation</span>
            <select id="course-selector" className="select" value={courseId} onChange={(event) => { setError(''); setCourseId(event.target.value) }} disabled={loadingCourses || courses.length === 0}>
              {courses.length === 0 && <option value="">Aucune formation créée</option>}
              {courses.map((course) => <option key={course.id} value={course.id}>{course.titre}</option>)}
            </select>
          </label>
        </section>

        <section className="stack-md" aria-label="Liste des apprenants inscrits">
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Apprenant</th><th>E-mail</th><th>Date d’inscription</th><th>Progression</th></tr></thead>
              <tbody>
                {(loadingCourses || loadingEnrollments) && <tr><td colSpan="4" role="status">Chargement des inscriptions…</td></tr>}
                {!loadingCourses && !loadingEnrollments && enrollments.length === 0 && <tr><td colSpan="4">{courses.length ? 'Aucun apprenant inscrit à cette formation.' : 'Créez une formation pour pouvoir consulter ses inscriptions.'}</td></tr>}
                {!loadingCourses && !loadingEnrollments && enrollments.map((enrollment) => (
                  <tr key={enrollment.id}>
                    <td><strong>{enrollment.user?.name || enrollment.userId || 'Apprenant'}</strong></td>
                    <td>{enrollment.user?.email || '—'}</td>
                    <td>{enrollment.createdAt ? new Date(enrollment.createdAt).toLocaleDateString('fr-FR') : '—'}</td>
                    <td><span className="mono-num">{enrollment.progress ?? enrollment.progression ?? 0} %</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <form className="surface-panel stack-md" onSubmit={manualEnroll}>
          <div>
            <h2 className="card-title">Inscrire un apprenant</h2>
            <p className="muted-text">L’API attend l’identifiant UUID d’un compte apprenant actif.</p>
          </div>
          <label className="field" htmlFor="enroll-user-id">
            <span className="field-label">Identifiant utilisateur</span>
            <input id="enroll-user-id" name="userId" className="input" autoComplete="off" required disabled={!courseId || saving} />
          </label>
          <div>
            <button type="submit" className="btn btn-primary" disabled={!courseId || saving}>
              {saving ? 'Inscription…' : 'Confirmer l’inscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

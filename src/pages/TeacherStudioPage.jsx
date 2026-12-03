import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'

export default function TeacherStudioPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const requestedCourseId = searchParams.get('courseId')
  const [courses, setCourses] = useState([])
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [selectedModule, setSelectedModule] = useState(null)
  const [editingLesson, setEditingLesson] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyAction, setBusyAction] = useState('')

  async function loadModules(courseId) {
    if (!courseId) return
    const result = await apiRequest(`/courses/${courseId}/modules?page=1&per_page=100`)
    setModules(result || [])
    setSelectedModule((current) => result?.find((item) => item.id === current?.id) || result?.[0] || null)
  }

  useEffect(() => {
    let active = true
    async function loadCourses() {
      setLoading(true)
      try {
        const first = await apiRequest('/courses?page=1&per_page=100', { returnFullResponse: true })
        const totalPages = Math.max(1, first?.meta?.total_pages || 1)
        const otherPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            apiRequest(`/courses?page=${index + 2}&per_page=100`, { returnFullResponse: true })),
        )
        if (!active) return
        const ownedCourses = [first, ...otherPages]
          .flatMap((result) => Array.isArray(result?.data) ? result.data : [])
          .filter((item) => item.userId === user?.id)
        setCourses(ownedCourses)
        setCourse(ownedCourses.find((item) => item.id === requestedCourseId) || ownedCourses[0] || null)
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadCourses()
    return () => { active = false }
  }, [requestedCourseId, user?.id])

  useEffect(() => {
    if (!course?.id) return
    let active = true
    void apiRequest(`/courses/${course.id}/modules?page=1&per_page=100`)
      .then((result) => {
        if (!active) return
        const items = Array.isArray(result) ? result : []
        setModules(items)
        setSelectedModule(items[0] || null)
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [course?.id])

  async function saveCourse(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const values = Object.fromEntries(new FormData(formElement).entries())
    if (!values.imageUrl) values.imageUrl = null
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = course
        ? await apiRequest(`/courses/${course.id}`, { method: 'PATCH', body: JSON.stringify(values) })
        : await apiRequest('/courses', { method: 'POST', body: JSON.stringify(values) })
      setCourse(saved)
      setCourses((current) => course ? current.map((item) => item.id === saved.id ? saved : item) : [...current, saved])
      setNotice('Formation enregistrée.')
    } catch (requestError) { setError(requestError.message) }
    finally { setSaving(false) }
  }

  async function publishCourse() {
    if (!course) return
    if (!window.confirm(`Publier « ${course.titre} » ?`)) return
    setBusyAction('publish')
    setError('')
    setNotice('')
    try {
      const published = await apiRequest(`/courses/${course.id}/publish`, { method: 'PATCH' })
      setCourse(published)
      setCourses((current) => current.map((item) => item.id === published.id ? published : item))
      setNotice('Formation publiée.')
    } catch (requestError) { setError(requestError.message) }
    finally { setBusyAction('') }
  }

  async function createModule(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const values = Object.fromEntries(new FormData(formElement).entries())
    setBusyAction('create-module')
    setError('')
    try {
      await apiRequest(`/courses/${course.id}/modules`, { method: 'POST', body: JSON.stringify(values) })
      formElement.reset()
      await loadModules(course.id)
      setNotice('Module ajouté.')
    } catch (requestError) { setError(requestError.message) }
    finally { setBusyAction('') }
  }

  async function createLesson(event) {
    event.preventDefault()
    if (!selectedModule) return
    const formElement = event.currentTarget
    const values = Object.fromEntries(new FormData(formElement).entries())
    setBusyAction('create-lesson')
    setError('')
    try {
      await apiRequest(`/courses/modules/${selectedModule.id}/lessons`, { method: 'POST', body: JSON.stringify(values) })
      formElement.reset()
      await loadModules(course.id)
      setNotice('Leçon ajoutée.')
    } catch (requestError) { setError(requestError.message) }
    finally { setBusyAction('') }
  }

  async function updateModule(event) {
    event.preventDefault()
    if (!course || !selectedModule) return
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    setBusyAction('update-module')
    setError('')
    try {
      await apiRequest(`/courses/${course.id}/modules/${selectedModule.id}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      })
      await loadModules(course.id)
      setNotice('Module mis à jour.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  async function updateLesson(event) {
    event.preventDefault()
    if (!selectedModule || !editingLesson) return
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    setBusyAction(`update-lesson:${editingLesson.id}`)
    setError('')
    try {
      await apiRequest(`/courses/modules/${selectedModule.id}/lessons/${editingLesson.id}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      })
      setEditingLesson(null)
      await loadModules(course.id)
      setNotice('Leçon mise à jour.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  async function removeLesson(lesson) {
    if (!selectedModule || !window.confirm(`Supprimer la leçon « ${lesson.titre} » ?`)) return
    setBusyAction(`delete-lesson:${lesson.id}`)
    setError('')
    try {
      await apiRequest(`/courses/modules/${selectedModule.id}/lessons/${lesson.id}`, { method: 'DELETE' })
      await loadModules(course.id)
      setNotice('Leçon supprimée.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  async function removeModule(moduleId) {
    const module = modules.find((item) => item.id === moduleId)
    if (!module || !window.confirm(`Supprimer le module « ${module.titre} » et son contenu ?`)) return
    setBusyAction(`delete-module:${moduleId}`)
    setError('')
    try {
      await apiRequest(`/courses/${course.id}/modules/${moduleId}`, { method: 'DELETE' })
      await loadModules(course.id)
      setNotice('Module supprimé.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyAction('')
    }
  }

  if (loading) return <p>Chargement du studio...</p>

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar" aria-label="Menu de l'espace enseignant">
        <nav className="sidebar-nav">
          <Link to="/enseignant/tableau-de-bord" className="sidebar-link">Tableau de bord</Link>
          <Link to="/enseignant/cours-crees" className="sidebar-link">Mes formations</Link>
          <Link to="/enseignant/studio" className="sidebar-link is-active" aria-current="page">Studio pédagogique</Link>
          <Link to="/enseignant/inscriptions" className="sidebar-link">Inscriptions</Link>
          <Link to={course ? `/enseignant/lives?courseId=${course.id}` : '/enseignant/lives'} className="sidebar-link">Classes virtuelles</Link>
        </nav>
      </aside>

      <div className="workspace-main stack-lg">
        <section className="stack-md" aria-labelledby="studio-heading">
          <div className="section-header">
            <div>
              <p className="hero-kicker">Espace enseignant</p>
              <h1 className="page-title" id="studio-heading">Studio pédagogique</h1>
              <p className="lead-text">Gérez vos formations, modules et leçons dans un espace unique.</p>
            </div>
            <div className="filter-toolbar">
              <label className="field">
                <span className="field-label">Formation à éditer</span>
                <select className="select" value={course?.id || ''} onChange={(event) => { setEditingLesson(null); setCourse(courses.find((item) => item.id === event.target.value) || null) }} aria-label="Formation à éditer">
                  <option value="">Nouvelle formation</option>
                  {courses.map((item) => <option key={item.id} value={item.id}>{item.titre}</option>)}
                </select>
              </label>
            </div>
          </div>
          {(error || notice) && <p className={error ? 'error-message' : 'alert-banner is-success'} role={error ? 'alert' : 'status'}>{error || notice}</p>}
        </section>

        <form key={course?.id || 'new-course'} className="surface-panel stack-md" onSubmit={saveCourse}>
          <div className="panel-header">
            <div><h2 className="card-title">Informations générales</h2><p className="muted-text">Les validations et les droits de modification sont appliqués par le serveur.</p></div>
            {course && <span className={`status-label ${course.status === 'published' ? 'is-success' : course.status === 'archived' ? 'is-info' : 'is-warning'}`}>{course.status === 'published' ? 'Publié' : course.status === 'archived' ? 'Archivé' : 'Brouillon'}</span>}
          </div>
          <div className="form-grid-2">
            <div className="field"><label className="field-label" htmlFor="course-title">Titre</label><input id="course-title" name="titre" className="input" maxLength="120" defaultValue={course?.titre || ''} required /></div>
            <div className="field"><label className="field-label" htmlFor="course-image">URL de l’image (facultative)</label><input id="course-image" name="imageUrl" type="url" className="input" defaultValue={course?.imageUrl || ''} /></div>
          </div>
          <div className="field"><label className="field-label" htmlFor="course-description">Description</label><textarea id="course-description" name="description" className="textarea" maxLength="1000" defaultValue={course?.description || ''} required /></div>
          <div className="filter-toolbar">
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : course ? 'Enregistrer la formation' : 'Créer la formation'}</button>
            {course?.status === 'draft' && <button type="button" className="btn btn-secondary" onClick={publishCourse} disabled={Boolean(busyAction)}>{busyAction === 'publish' ? 'Publication…' : 'Publier'}</button>}
            {course && <Link to={`/enseignant/lives?courseId=${course.id}`} className="btn btn-ghost">Programmer un live</Link>}
          </div>
        </form>

        {!course && courses.length === 0 && (
          <div className="surface-panel catalogue-empty">
            <h2 className="card-title">Créez votre première formation</h2>
            <p className="muted-text">Enregistrez son titre et sa description pour pouvoir ajouter des modules et des leçons.</p>
          </div>
        )}

        {course && <section className="two-col-panels" aria-label="Gestion des modules et leçons">
          <div className="surface-panel stack-md">
            <div className="panel-header">
              <div><h2 className="card-title">Modules</h2><p className="muted-text">{modules.length} module(s)</p></div>
            </div>
            {modules.length === 0 && <p className="muted-text">Aucun module pour le moment. Ajoutez-en un pour organiser votre formation.</p>}
            <div className="module-list">
              {modules.map((module) => (
                <article className={`module-block ${selectedModule?.id === module.id ? 'is-active' : ''}`} key={module.id}>
                  <div className="module-header">
                    <button type="button" className="btn btn-ghost" onClick={() => { setSelectedModule(module); setEditingLesson(null) }} aria-pressed={selectedModule?.id === module.id}>
                      <strong>{module.titre}</strong>
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(busyAction)} onClick={() => removeModule(module.id)}>
                      {busyAction === `delete-module:${module.id}` ? 'Suppression…' : 'Supprimer'}
                    </button>
                  </div>
                  <p className="muted-text">{module.description}</p>
                </article>
              ))}
            </div>
            {selectedModule && (
              <form key={selectedModule.id} className="form-grid" onSubmit={updateModule}>
                <h3 className="card-title">Modifier le module sélectionné</h3>
                <label className="field"><span className="field-label">Titre</span><input name="titre" className="input" maxLength="120" defaultValue={selectedModule.titre} required /></label>
                <label className="field"><span className="field-label">Description</span><textarea name="description" className="textarea" maxLength="1000" defaultValue={selectedModule.description} required /></label>
                <button type="submit" className="btn btn-secondary" disabled={Boolean(busyAction)}>{busyAction === 'update-module' ? 'Enregistrement…' : 'Enregistrer le module'}</button>
              </form>
            )}
            <form className="form-grid" onSubmit={createModule}>
              <h3 className="card-title">Ajouter un module</h3>
              <label className="field"><span className="field-label">Titre</span><input name="titre" className="input" maxLength="120" placeholder="Ex. Bases de données" required /></label>
              <label className="field"><span className="field-label">Description</span><textarea name="description" className="textarea" maxLength="1000" placeholder="Présentez les objectifs du module" required /></label>
              <button type="submit" className="btn btn-secondary" disabled={Boolean(busyAction)}>{busyAction === 'create-module' ? 'Ajout…' : 'Ajouter le module'}</button>
            </form>
          </div>

          <div className="surface-panel stack-md">
            <div className="panel-header">
              <div><h2 className="card-title">Leçons</h2><p className="muted-text">{selectedModule ? selectedModule.titre : 'Sélectionnez un module'}</p></div>
            </div>
            {!selectedModule && <p className="muted-text">Sélectionnez un module pour afficher et gérer ses leçons.</p>}
            {selectedModule && (selectedModule.lessons || []).length === 0 && <p className="muted-text">Aucune leçon dans ce module. Ajoutez la première ci-dessous.</p>}
            {(selectedModule?.lessons || []).map((lesson) => (
              <article className="lesson-row lesson-row--manage" key={lesson.id}>
                {editingLesson?.id === lesson.id ? (
                  <form className="form-grid lesson-edit-form" onSubmit={updateLesson}>
                    <label className="field"><span className="field-label">Titre</span><input name="titre" className="input" maxLength="120" defaultValue={lesson.titre} required /></label>
                    <label className="field"><span className="field-label">Contenu</span><textarea name="contenu" className="textarea" defaultValue={lesson.contenu || ''} required /></label>
                    <div className="filter-toolbar">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busyAction)}>{busyAction === `update-lesson:${lesson.id}` ? 'Enregistrement…' : 'Enregistrer'}</button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingLesson(null)}>Annuler</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="lesson-row-copy"><strong className="lesson-row-title">{lesson.titre}</strong><span className="muted-text">Leçon</span></div>
                    <div className="filter-toolbar">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingLesson(lesson)}>Modifier</button>
                      <button type="button" className="btn btn-danger btn-sm" disabled={Boolean(busyAction)} onClick={() => removeLesson(lesson)}>{busyAction === `delete-lesson:${lesson.id}` ? 'Suppression…' : 'Supprimer'}</button>
                    </div>
                  </>
                )}
              </article>
            ))}
            <form className="form-grid" onSubmit={createLesson}>
              <h3 className="card-title">Ajouter une leçon</h3>
              <label className="field"><span className="field-label">Titre</span><input name="titre" className="input" maxLength="120" placeholder="Ex. Première étape" required disabled={!selectedModule || Boolean(busyAction)} /></label>
              <label className="field"><span className="field-label">Contenu pédagogique</span><textarea name="contenu" className="textarea" placeholder="Rédigez le contenu de la leçon" required disabled={!selectedModule || Boolean(busyAction)} /></label>
              <button type="submit" className="btn btn-primary" disabled={!selectedModule || Boolean(busyAction)}>{busyAction === 'create-lesson' ? 'Ajout…' : 'Ajouter la leçon'}</button>
            </form>
          </div>
        </section>}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'

export default function CourseDetailPage() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const { user, isAuthenticated, loading: authLoading } = useAuth()

  const [course, setCourse] = useState(null)
  const [loading, setLoading] = useState(true)
  const [enrolling, setEnrolling] = useState(false)
  const [enrollment, setEnrollment] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchCourse() {
      setLoading(true)
      setError('')

      try {
        const requests = [apiRequest(`/courses/public/${courseId}`)]

        if (isAuthenticated && user?.role === 'learner') {
          requests.push(apiRequest('/enrollments/me'))
        }

        const [data, enrollmentData] = await Promise.all(requests)
        setCourse(data)

        const currentEnrollment = (enrollmentData || []).find(
          (item) => item.courseId === courseId || item.course?.id === courseId,
        )
        setEnrollment(currentEnrollment || null)
      } catch (error) {
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }

     fetchCourse()
  }, [courseId, isAuthenticated, user?.role])

  async function handleEnroll() {
    if (authLoading) {
      return
    }

    if (!isAuthenticated) {
      navigate('/connexion', {
        state: { from: location.pathname },
      })
      return
    }

    if (user.role !== 'learner') {
      setError('Seuls les apprenants peuvent s’inscrire à une formation.')
      return
    }

    if (enrollment) {
      navigate(`/apprenant/detail-cours/${courseId}`)
      return
    }

    setError('')
    setEnrolling(true)

    try {
      await apiRequest(`/courses/${courseId}/enroll`, {
        method: 'POST',
      })

      navigate('/apprenant/mes-cours')
    } catch (error) {
      setError(error.message)
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) {
    return <p>Chargement de la formation...</p>
  }

  if (error && !course) {
    return (
      <p role="alert" className="error-message">
        {error}
      </p>
    )
  }

  if (!course) {
    return <p>Formation introuvable.</p>
  }

  const modules = course.modules || []

  const lessonCount = modules.reduce(
    (total, module) => total + (module.lessons?.length || 0),
    0,
  )

  return (
    <>
      <nav className="breadcrumb" aria-label="Fil d'Ariane">
        <Link to="/">Accueil</Link>
        <span aria-hidden="true">/</span>
        <Link to="/catalogue">Catalogue</Link>
        <span aria-hidden="true">/</span>
        <span>{course.titre}</span>
      </nav>

      <section className="course-banner" aria-labelledby="course-heading">
        <div className="stack-md" style={{ justifyContent: 'center' }}>
          <div className="meta-line">
            <span className="mono-num">{modules.length} modules</span>
            <span aria-hidden="true">·</span>
            <span className="mono-num">{lessonCount} leçons</span>
            <span aria-hidden="true">·</span>
            <span className="status-label is-success">Formation publiée</span>
          </div>

          <h1 className="page-title" id="course-heading">
            {course.titre}
          </h1>

          <p className="lead-text">{course.description}</p>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleEnroll}
              disabled={enrolling || authLoading}
            >
              {enrollment
                ? 'Accéder à la formation'
                : authLoading
                ? 'Vérification de la session...'
                : enrolling
                  ? 'Inscription en cours...'
                  : "S'inscrire à cette formation"}
            </button>

            <a href="#programme" className="btn btn-secondary">
              Consulter le programme
            </a>
          </div>

          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
        </div>

        <div className="course-banner-media">
          <img
            src={course.imageUrl || images.courseArchitecture}
            alt={course.titre}
          />
        </div>
      </section>

      <section
        id="programme"
        className="learning-split"
        aria-labelledby="syllabus-heading"
      >
        <div className="stack-md">
          <div>
            <h2 className="section-title" id="syllabus-heading">
              Programme des modules et leçons
            </h2>

            <p className="muted-text">
              {modules.length} modules structurés · {lessonCount} leçons
            </p>
          </div>

          {modules.length === 0 ? (
            <p className="muted-text">
              Le programme de cette formation sera bientôt disponible.
            </p>
          ) : (
            <div className="module-list">
              {modules.map((module, index) => (
                <article className="module-block" key={module.id}>
                  <div className="module-header">
                    <div>
                      <h3 className="card-title">
                        Module {index + 1} · {module.titre}
                      </h3>

                      {module.description && (
                        <p className="muted-text">
                          {module.description}
                        </p>
                      )}
                    </div>

                    <span className="mono-num muted-text">
                      {module.lessons?.length || 0} leçons
                    </span>
                  </div>

                  <div>
                    {(module.lessons || []).map((lesson, lessonIndex) => (
                      <div className="lesson-row" key={lesson.id}>
                        <div className="lesson-row-title">
                          {String(lessonIndex + 1).padStart(2, '0')}. {lesson.titre}
                        </div>

                        <span className="muted-text">Aperçu</span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="surface-panel stack-md">
          <h2 className="card-title">Accéder à la formation</h2>

          <p className="muted-text">
            Découvrez le programme puis inscrivez-vous pour commencer
            votre apprentissage.
          </p>

          <div className="stack-sm">
            <div className="meta-line">
              <strong>Accès :</strong>
              <span>Compte apprenant</span>
            </div>

            <div className="meta-line">
              <strong>Contenu :</strong>
              <span className="mono-num">
                {modules.length} modules · {lessonCount} leçons
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleEnroll}
            disabled={enrolling || authLoading}
          >
            {enrollment
              ? 'Accéder à la formation'
              : authLoading
              ? 'Vérification de la session...'
              : enrolling
                ? 'Inscription en cours...'
                : "S'inscrire"}
          </button>
        </aside>
      </section>
    </>
  )
}

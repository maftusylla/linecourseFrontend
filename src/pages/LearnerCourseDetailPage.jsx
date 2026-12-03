
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'
import LearnerCourseLives from '../components/LearnerCourseLives.jsx'

export default function LearnerCourseDetailPage() {
  const { courseId } = useParams()

  const [course, setCourse] = useState(null)
  const [error, setError] = useState('')
  const [loadedCourseId, setLoadedCourseId] = useState('')

  useEffect(() => {
    let cancelled = false

    async function fetchCourse() {
      try {
        if (!courseId) {
          throw new Error('Identifiant de formation introuvable.')
        }

        const data = await apiRequest(`/courses/public/${courseId}`)

        if (cancelled) return

        setCourse(data)
        setError('')
        setLoadedCourseId(courseId)
      } catch (error) {
        if (cancelled) return

        setError(error.message)
        setLoadedCourseId(courseId || 'missing')
      }
    }

    fetchCourse()

    return () => {
      cancelled = true
    }
  }, [courseId])

  const loading = loadedCourseId !== (courseId || 'missing')

  const modules = course?.modules || []

  const totalLessons = modules.reduce(
    (total, module) => total + (module.lessons?.length || 0),
    0
  )

  const firstLesson = modules.flatMap(
    (module) => module.lessons || []
  )[0]

  if (loading) {
    return <p>Chargement de la formation...</p>
  }

  if (error || !course) {
    return (
      <section className="surface-panel stack-md">
        <p className="error-message" role="alert">
          {error || 'Formation introuvable.'}
        </p>

        <div>
          <Link
            to="/apprenant/mes-cours"
            className="btn btn-secondary"
          >
            Retour à Mes cours
          </Link>
        </div>
      </section>
    )
  }

  return (
    <>
      <nav className="breadcrumb" aria-label="Fil d'Ariane">
        <Link to="/apprenant/tableau-de-bord">
          Tableau de bord
        </Link>
        <span aria-hidden="true">/</span>

        <Link to="/apprenant/catalogue">
          Catalogue
        </Link>
        <span aria-hidden="true">/</span>
        <span>{course.titre}</span>
      </nav>

      <section
        className="course-banner"
        aria-labelledby="course-detail-title"
      >
        <div className="stack-md">
          <div className="meta-line">
            <span>Formation</span>
            <span aria-hidden="true">·</span>
            <span className="mono-num">{modules.length} modules</span>
            <span aria-hidden="true">·</span>
            <span className="mono-num">{totalLessons} leçons</span>
            <span aria-hidden="true">·</span>
            <span className="status-label is-success">
              Formation publiée
            </span>
          </div>

          <h1 className="page-title" id="course-detail-title">
            {course.titre}
          </h1>

          <p className="lead-text">
            {course.description}
          </p>

          <div className="author-inline">
            <img
              src={images.instructorPortrait}
              alt="Équipe pédagogique"
              className="avatar-md"
              referrerPolicy="no-referrer"
            />

            <div>
              <div><strong>Formation LineCourse</strong></div>
              <div className="muted-text">
                Votre espace d'apprentissage
              </div>
            </div>
          </div>

          <div className="hero-actions">
            <Link
              to={
                firstLesson
                  ? `/apprenant/apprentissage/${course.id}/${firstLesson.id}`
                  : '#'
              }
              className="btn btn-primary"
              aria-disabled={!firstLesson}
              onClick={(event) => {
                if (!firstLesson) event.preventDefault()
              }}
            >
              Accéder aux leçons
            </Link>

            <Link
              to="/apprenant/mes-cours"
              className="btn btn-secondary"
            >
              Retour à Mes cours
            </Link>
          </div>
        </div>

        <div className="course-banner-media">
          <img
            src={course.imageUrl || images.courseDatabase}
            alt={course.titre}
            referrerPolicy="no-referrer"
          />
        </div>
      </section>

      <section
        className="surface-panel stack-md"
        aria-labelledby="objectives-heading"
      >
        <h2 className="section-title" id="objectives-heading">
          À propos de la formation
        </h2>

        <p className="lead-text">
          {course.description}
        </p>
      </section>

      <LearnerCourseLives courseId={course.id} />

      <section
        className="learning-split"
        aria-labelledby="syllabus-heading"
      >
        <div className="stack-md">
          <div>
            <h2 className="section-title" id="syllabus-heading">
              Contenu des modules et leçons
            </h2>

            <p className="muted-text">
              {modules.length} modules structurés · {totalLessons} leçons
            </p>
          </div>

          <div className="module-list">
            {modules.length === 0 && (
              <p className="muted-text">
                Aucun module n'est encore disponible pour cette formation.
              </p>
            )}

            {modules.map((module, index) => (
              <article className="module-block" key={module.id}>
                <div className="module-header">
                  <div>
                    <h3 className="card-title">
                      Module {index + 1} · {module.titre}
                    </h3>

                    <p className="muted-text">
                      {module.description}
                    </p>
                  </div>

                  <span className="mono-num muted-text">
                    {module.lessons?.length || 0} leçons
                  </span>
                </div>

                <div>
                  {module.lessons?.length > 0 ? (
                    module.lessons.map((lesson, lessonIndex) => (
                      <Link
                        to={`/apprenant/apprentissage/${course.id}/${lesson.id}`}
                        className="lesson-row"
                        key={lesson.id}
                      >
                        <div>
                          <div className="lesson-row-title">
                            {String(lessonIndex + 1).padStart(2, '0')}. {lesson.titre}
                          </div>

                          <div className="muted-text">
                            Leçon disponible
                          </div>
                        </div>

                        <span className="status-label is-info">
                          Ouvrir
                        </span>
                      </Link>
                    ))
                  ) : (
                    <p className="muted-text">
                      Aucune leçon disponible dans ce module.
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside
          className="surface-panel stack-md"
          aria-labelledby="enrollment-panel-heading"
        >
          <h2 className="card-title" id="enrollment-panel-heading">
            Votre inscription
          </h2>

          <p className="muted-text">
            Vous êtes inscrit à cette formation. Retrouvez ici son
            programme et accédez à ses leçons.
          </p>

          <div className="alert-banner is-success" role="status">
            <div>
              <strong className="alert-title">
                Inscription active
              </strong>

              <span>
                Cette formation figure dans votre liste « Mes cours ».
              </span>
            </div>
          </div>

          <div className="stack-sm">
            <Link
              to={
                firstLesson
                  ? `/apprenant/apprentissage/${course.id}/${firstLesson.id}`
                  : '#'
              }
              className="btn btn-primary btn-block"
              aria-disabled={!firstLesson}
              onClick={(event) => {
                if (!firstLesson) event.preventDefault()
              }}
            >
              Accéder aux leçons
            </Link>

            <Link
              to="/apprenant/mes-cours"
              className="btn btn-secondary btn-block"
            >
              Retour à Mes cours
            </Link>
          </div>
        </aside>
      </section>
    </>
  )
}

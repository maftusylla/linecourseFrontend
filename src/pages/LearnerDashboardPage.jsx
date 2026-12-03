
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'
import LearnerCourseLives from '../components/LearnerCourseLives.jsx'

export default function LearnerDashboardPage() {
  const { user } = useAuth()

  const [enrollments, setEnrollments] = useState([])
  const [availableCourses, setAvailableCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchDashboard() {
      setLoading(true)
      setError('')

      try {
        const [enrollmentData, coursesResult] = await Promise.all([
          apiRequest('/enrollments/me'),
          apiRequest('/courses/public?page=1&per_page=10', {
            returnFullResponse: true,
          }),
        ])

        setEnrollments(enrollmentData || [])

        const enrolledIds = new Set(
          (enrollmentData || []).map((enrollment) => enrollment.courseId)
        )

        const courses = coursesResult.data || []

        setAvailableCourses(
          courses.filter((course) => !enrolledIds.has(course.id))
        )
      } catch (error) {
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboard()
  }, [])

  const enrolledCourses = enrollments
    .map((enrollment) => enrollment.course)
    .filter(Boolean)

  const totalModules = enrolledCourses.reduce(
    (total, course) => total + (course.modules?.length || 0),
    0
  )

  const totalLessons = enrolledCourses.reduce(
    (total, course) =>
      total +
      (course.modules || []).reduce(
        (moduleTotal, module) =>
          moduleTotal + (module.lessons?.length || 0),
        0
      ),
    0
  )

  function getLessonCount(course) {
    return (course.modules || []).reduce(
      (total, module) => total + (module.lessons?.length || 0),
      0
    )
  }

  return (
    <>
      <section className="surface-panel stack-md" aria-labelledby="welcome-heading">
        <div className="section-header">
          <div className="author-inline">
            <img
              src={images.learnerPortrait}
              alt="Portrait de l'apprenant"
              className="avatar-lg"
              referrerPolicy="no-referrer"
            />

            <div className="stack-sm">
              <div className="meta-line">
                <span>Espace Apprenant</span>
                <span aria-hidden="true">·</span>
                <span className="status-label is-success">Compte actif</span>
              </div>

              <h1 className="page-title" id="welcome-heading">
                Bonjour {user?.name || 'Apprenant'}
              </h1>

              <p className="muted-text">
                Retrouvez vos formations inscrites et explorez les nouveaux
                parcours disponibles dans le catalogue.
              </p>
            </div>
          </div>

          <div className="filter-toolbar">
            <Link
              to="/apprenant/mes-cours"
              className="btn btn-primary"
            >
              Mes formations
            </Link>

            <Link
              to="/apprenant/catalogue"
              className="btn btn-secondary"
            >
              Parcourir le catalogue
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <p className="error-message" role="alert">{error}</p>
      )}

      <section className="kpi-strip" aria-label="Indicateurs de formation">
        <div className="kpi-item">
          <div className="kpi-value">{enrollments.length}</div>
          <div className="kpi-label">Formations inscrites</div>
        </div>

        <div className="kpi-item">
          <div className="kpi-value">{totalModules}</div>
          <div className="kpi-label">Modules disponibles dans mes formations</div>
        </div>

        <div className="kpi-item">
          <div className="kpi-value">{totalLessons}</div>
          <div className="kpi-label">Leçons disponibles dans mes formations</div>
        </div>

        <div className="kpi-item">
          <div className="kpi-value">{availableCourses.length}</div>
          <div className="kpi-label">Autres formations disponibles</div>
        </div>
      </section>

      <section className="stack-md" aria-labelledby="active-courses-heading">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="active-courses-heading">
              Aperçu de vos cours suivis
            </h2>

            <p className="muted-text">
              Retrouvez les formations auxquelles vous êtes réellement inscrit.
            </p>
          </div>

          <Link to="/apprenant/mes-cours" className="inline-link">
            Voir tous mes cours →
          </Link>
        </div>

        {loading && <p>Chargement de vos formations...</p>}

        {!loading && !error && enrolledCourses.length === 0 && (
          <div className="surface-panel stack-md">
            <h3 className="card-title">
              Vous n'êtes inscrit à aucune formation.
            </h3>

            <p className="muted-text">
              Consultez le catalogue pour découvrir les formations disponibles.
            </p>

            <div>
              <Link to="/apprenant/catalogue" className="btn btn-primary">
                Découvrir le catalogue
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && enrolledCourses.length > 0 && (
          <div className="course-grid">
            {enrolledCourses.slice(0, 3).map((course) => (
              <article className="course-card" key={course.id}>
                <div className="media-frame">
                  <img
                    src={course.imageUrl || images.courseArchitecture}
                    alt={course.titre}
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="course-card-body">
                  <div className="meta-line">
                    <span className="mono-num">
                      {course.modules?.length || 0} modules
                    </span>

                    <span aria-hidden="true">·</span>

                    <span className="mono-num">
                      {getLessonCount(course)} leçons
                    </span>

                    <span aria-hidden="true">·</span>

                    <span className="status-label is-info">Inscrit</span>
                  </div>

                  <h3 className="card-title">{course.titre}</h3>

                  <p className="course-card-desc">
                    {course.description}
                  </p>

                  <LearnerCourseLives courseId={course.id} />

                  <div className="course-card-footer">
                    <Link
                      to={`/apprenant/detail-cours/${course.id}`}
                      className="btn btn-ghost btn-sm"
                    >
                      Programme
                    </Link>

                    <Link
                      to={`/apprenant/detail-cours/${course.id}`}
                      className="btn btn-primary btn-sm"
                    >
                      Consulter
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="stack-md" aria-labelledby="recommended-heading">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="recommended-heading">
              Formations accessibles dans le catalogue
            </h2>

            <p className="muted-text">
              Découvrez les autres parcours publiés disponibles.
            </p>
          </div>

          <Link
            to="/apprenant/catalogue"
            className="btn btn-secondary btn-sm"
          >
            Tout afficher
          </Link>
        </div>

        {loading && <p>Chargement du catalogue...</p>}

        {!loading && !error && availableCourses.length === 0 && (
          <p className="muted-text">
            Aucune autre formation disponible pour le moment.
          </p>
        )}

        {!loading && !error && availableCourses.length > 0 && (
          <div className="course-grid-2">
            {availableCourses.slice(0, 2).map((course) => (
              <article className="course-card" key={course.id}>
                <div className="media-frame">
                  <img
                    src={course.imageUrl || images.courseArchitecture}
                    alt={course.titre}
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="course-card-body">
                  <div className="meta-line">
                    <span className="mono-num">
                      {course.modules?.length || 0} modules
                    </span>

                    <span aria-hidden="true">·</span>

                    <span className="mono-num">
                      {getLessonCount(course)} leçons
                    </span>

                    <span aria-hidden="true">·</span>

                    <span className="status-label is-success">
                      Disponible
                    </span>
                  </div>

                  <h3 className="card-title">{course.titre}</h3>

                  <p className="course-card-desc">
                    {course.description}
                  </p>

                  <div className="course-card-footer">
                    <Link
                      to={`/formations/${course.id}`}
                      className="btn btn-primary btn-sm"
                    >
                      Consulter et s'inscrire
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

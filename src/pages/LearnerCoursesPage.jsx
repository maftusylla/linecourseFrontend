import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'
import LearnerCourseLives from '../components/LearnerCourseLives.jsx'

export default function LearnerCoursesPage() {
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchMyCourses() {
      setLoading(true)
      setError('')

      try {
        const data = await apiRequest('/enrollments/me')
        setEnrollments(data || [])
      } catch (error) {
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }

    fetchMyCourses()
  }, [])

  function formatDate(date) {
    if (!date) return 'Date indisponible'

    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
  }

  return (
    <>
      <section className="stack-md" aria-labelledby="my-courses-heading">
        <div className="section-header">
          <div>
            <h1 className="page-title" id="my-courses-heading">
              Mes cours
            </h1>

            <p className="lead-text">
              Retrouvez les formations auxquelles vous êtes inscrit.
            </p>
          </div>

          <Link to="/apprenant/catalogue" className="btn btn-primary">
            Ajouter une formation
          </Link>
        </div>

        {!loading && !error && (
          <div className="surface-panel filter-toolbar">
            <span>
              Formations inscrites :
              {' '}
              <strong className="mono-num">{enrollments.length}</strong>
            </span>
          </div>
        )}
      </section>

      {loading && (
        <p>Chargement de vos formations...</p>
      )}

      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}

      {!loading && !error && enrollments.length === 0 && (
        <section className="surface-panel stack-md">
          <h2 className="card-title">
            Vous n'êtes inscrit à aucune formation.
          </h2>

          <p className="muted-text">
            Découvrez notre catalogue et choisissez une formation
            pour commencer votre apprentissage.
          </p>

          <div>
            <Link to="/apprenant/catalogue" className="btn btn-primary">
              Découvrir les formations
            </Link>
          </div>
        </section>
      )}

      {!loading && !error && enrollments.length > 0 && (
        <section className="course-grid" aria-label="Formations inscrites">
          {enrollments.map((enrollment) => {
            const course = enrollment.course

            if (!course) return null

            return (
              <article className="course-card" key={enrollment.id}>
                <div className="media-frame">
                  <img
                    src={course.imageUrl || images.courseArchitecture}
                    alt={course.titre}
                  />
                </div>

                <div className="course-card-body">
                  <div className="meta-line">
                    <span className="status-label is-info">
                      Inscrit
                    </span>

                    <span aria-hidden="true">·</span>

                    <span className="muted-text">
                      Inscription du {formatDate(enrollment.createdAt)}
                    </span>
                  </div>

                  <h2 className="card-title">
                    {course.titre}
                  </h2>

                  <p className="course-card-desc">
                    {course.description}
                  </p>

                  <LearnerCourseLives courseId={course.id} />

                  <div className="course-card-footer">
                    <Link
                      to={`/apprenant/detail-cours/${course.id}`}
                      className="btn btn-primary btn-sm"
                    >
                      Consulter le programme
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}
    </>
  )
}

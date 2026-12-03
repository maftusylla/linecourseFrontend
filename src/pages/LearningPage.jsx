import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import LearnerCourseLives from '../components/LearnerCourseLives.jsx'

export default function LearningPage() {
  const { courseId, lessonId } = useParams()

  const [course, setCourse] = useState(null)
  const [enrollment, setEnrollment] = useState(null)
  const [progressRecords, setProgressRecords] = useState([])
  const [progressDrafts, setProgressDrafts] = useState({})
  const [saveStatus, setSaveStatus] = useState('')
  const [error, setError] = useState('')
  const [loadedKey, setLoadedKey] = useState('')

  const saveTimers = useRef({})

  const requestKey = `${courseId}:${lessonId}`

  useEffect(() => () => {
    Object.values(saveTimers.current).forEach(clearTimeout)
    saveTimers.current = {}
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadLearningData() {
      try {
        const [courseData, enrollmentData] = await Promise.all([
          apiRequest(`/courses/public/${courseId}`),
          apiRequest('/enrollments/me'),
        ])

        const myEnrollment = (enrollmentData || []).find(
          (item) => item.courseId === courseId
        )

        if (!myEnrollment) {
          throw new Error(
            'Vous n’êtes pas inscrit à cette formation.'
          )
        }

        if (cancelled) return

        setCourse(courseData)
        setEnrollment(myEnrollment)
        setProgressRecords(myEnrollment.lessonProgress || [])
        setError('')
        setLoadedKey(requestKey)
      } catch (error) {
        if (cancelled) return

        setError(error.message)
        setLoadedKey(requestKey)
      }
    }

    loadLearningData()

    return () => {
      cancelled = true
    }
  }, [courseId, lessonId, requestKey])

  const modules = course?.modules || []

  const lessons = modules.flatMap((module) =>
    (module.lessons || []).map((lesson) => ({
      ...lesson,
      moduleId: module.id,
      moduleTitre: module.titre,
    }))
  )

  const currentLessonIndex = lessons.findIndex(
    (lesson) => lesson.id === lessonId
  )

  const currentLesson = lessons[currentLessonIndex]

  const savedProgress = progressRecords.find(
    (item) => item.lessonId === currentLesson?.id
  )?.progress || 0

  const currentProgress = progressDrafts[lessonId] ?? savedProgress

  const getProgress = (id) => {
    if (progressDrafts[id] !== undefined) {
      return progressDrafts[id]
    }

    return progressRecords.find(
      (item) => item.lessonId === id
    )?.progress || 0
  }

  const completedLessons = lessons.filter(
    (lesson) => getProgress(lesson.id) === 100
  ).length

  const totalProgress = lessons.length
    ? Math.round(
        lessons.reduce(
          (total, lesson) => total + getProgress(lesson.id),
          0
        ) / lessons.length
      )
    : 0

  async function saveProgress(
    value,
    targetLessonId,
    targetEnrollmentId
  ) {
    const progressValue = Math.min(
      100,
      Math.max(0, Number(value) || 0)
    )

    setSaveStatus('saving')
    setError('')

    try {
      await apiRequest(
        `/enrollments/${targetEnrollmentId}/lessons/${targetLessonId}/progress`,
        {
          method: 'PUT',
          body: JSON.stringify({
            progress: progressValue,
          }),
        }
      )

      setProgressRecords((previous) => {
        const exists = previous.some(
          (item) => item.lessonId === targetLessonId
        )

        if (exists) {
          return previous.map((item) =>
            item.lessonId === targetLessonId
              ? { ...item, progress: progressValue }
              : item
          )
        }

        return [
          ...previous,
          {
            lessonId: targetLessonId,
            progress: progressValue,
          },
        ]
      })

      setProgressDrafts((previous) => {
        if (previous[targetLessonId] !== progressValue) {
          return previous
        }

        const updated = { ...previous }
        delete updated[targetLessonId]
        return updated
      })

      setSaveStatus('saved')
    } catch (error) {
      setError(error.message)
      setSaveStatus('error')
    }
  }

  function handleProgressChange(value) {
    if (!enrollment || !currentLesson) return

    const number = Math.min(
      100,
      Math.max(0, Number(value) || 0)
    )

    const targetLessonId = currentLesson.id
    const targetEnrollmentId = enrollment.id

    setProgressDrafts((previous) => ({
      ...previous,
      [targetLessonId]: number,
    }))

    setError('')
    setSaveStatus('pending')

    if (saveTimers.current[targetLessonId]) {
      clearTimeout(saveTimers.current[targetLessonId])
    }

    saveTimers.current[targetLessonId] = setTimeout(() => {
      delete saveTimers.current[targetLessonId]

      saveProgress(
        number,
        targetLessonId,
        targetEnrollmentId
      )
    }, 800)
  }

  if (loadedKey !== requestKey) {
    return <p>Chargement de votre espace d'apprentissage...</p>
  }

  if (error && !course) {
    return (
      <section className="surface-panel stack-md">
        <p className="error-message" role="alert">
          {error}
        </p>

        <Link
          to="/apprenant/mes-cours"
          className="btn btn-secondary"
        >
          Retour à Mes cours
        </Link>
      </section>
    )
  }

  if (!currentLesson) {
    return (
      <section className="surface-panel stack-md">
        <p className="error-message" role="alert">
          Cette leçon est introuvable dans cette formation.
        </p>

        <Link
          to={`/apprenant/detail-cours/${courseId}`}
          className="btn btn-secondary"
        >
          Retour au programme
        </Link>
      </section>
    )
  }

  const previousLesson = lessons[currentLessonIndex - 1]
  const nextLesson = lessons[currentLessonIndex + 1]

  return (
    <>
      <nav className="breadcrumb" aria-label="Fil d'Ariane">
        <Link to="/apprenant/mes-cours">Mes cours</Link>
        <span aria-hidden="true">/</span>

        <Link to={`/apprenant/detail-cours/${courseId}`}>
          {course.titre}
        </Link>

        <span aria-hidden="true">/</span>
        <span>{currentLesson.titre}</span>
      </nav>

      <LearnerCourseLives courseId={courseId} />

      <section
        className="learning-split-sidebar-left"
        aria-label="Espace de lecture des leçons"
      >
        <aside
          className="stack-md"
          aria-label="Navigation des modules et leçons"
        >
          <div className="surface-panel stack-sm">
            <div className="meta-line">
              <span>Avancement du cours</span>
              <strong className="mono-num">
                {totalProgress} %
              </strong>
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={totalProgress}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label={`Avancement global : ${totalProgress}%`}
            >
              <div
                className="progress-fill"
                style={{ width: `${totalProgress}%` }}
              />
            </div>

            <span className="muted-text mono-num">
              {completedLessons} sur {lessons.length} leçons terminées
            </span>
          </div>

          <div className="module-list">
            {modules.map((module, moduleIndex) => {
              const moduleLessons = module.lessons || []

              const moduleCompleted = moduleLessons.filter(
                (lesson) => getProgress(lesson.id) === 100
              ).length

              const moduleProgress = moduleLessons.length
                ? Math.round(
                    moduleLessons.reduce(
                      (total, lesson) => total + getProgress(lesson.id),
                      0
                    ) / moduleLessons.length
                  )
                : 0

              return (
                <div className="module-block" key={module.id}>
                  <div className="module-header">
                    <strong>
                      Module {moduleIndex + 1} · {module.titre}
                    </strong>

                    <span className="status-label is-info">
                      {moduleProgress} %
                    </span>
                  </div>

                  <div>
                    {moduleLessons.map((lesson, index) => {
                      const progress = getProgress(lesson.id)
                      const active = lesson.id === lessonId

                      return (
                        <Link
                          to={`/apprenant/apprentissage/${courseId}/${lesson.id}`}
                          className={`lesson-row ${active ? 'is-active' : ''}`}
                          key={lesson.id}
                          aria-current={active ? 'page' : undefined}
                        >
                          <span className="lesson-row-title">
                            {String(index + 1).padStart(2, '0')}. {lesson.titre}
                          </span>

                          {progress === 100 ? (
                            <span className="status-label is-success">
                              Terminé
                            </span>
                          ) : (
                            <span className="muted-text mono-num">
                              {progress} %
                            </span>
                          )}
                        </Link>
                      )
                    })}
                  </div>

                  <span className="muted-text">
                    {moduleCompleted} / {moduleLessons.length} leçons terminées
                  </span>
                </div>
              )
            })}
          </div>
        </aside>

        <article
          className="surface-panel stack-md"
          aria-labelledby="lesson-title"
        >
          <div className="panel-header">
            <div className="stack-sm">
              <div className="meta-line">
                <span>{currentLesson.moduleTitre}</span>
                <span aria-hidden="true">·</span>

                <span className="mono-num">
                  Leçon {currentLessonIndex + 1} / {lessons.length}
                </span>
              </div>

              <h1 className="page-title" id="lesson-title">
                {currentLesson.titre}
              </h1>
            </div>

            <span className="status-label is-info">
              {currentProgress === 100
                ? 'Terminée'
                : `${currentProgress} %`}
            </span>
          </div>

          <div className="lesson-prose">
            <p>{currentLesson.contenu}</p>
          </div>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <div
            className="surface-panel stack-md"
            aria-label="Avancement de la leçon"
          >
            <div className="section-header">
              <div>
                <h2 className="card-title">
                  Avancement sur cette leçon
                </h2>

                <p className="muted-text">
                  Ajustez votre pourcentage entre 0 et 100 %. Vos
                  modifications sont enregistrées automatiquement.
                </p>
              </div>

              <span className="mono-num">
                <strong>{currentProgress} %</strong>
              </span>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label
                  className="field-label"
                  htmlFor="lesson-progress-range"
                >
                  Curseur de progression (0 à 100 %)
                </label>

                <input
                  id="lesson-progress-range"
                  type="range"
                  min="0"
                  max="100"
                  value={currentProgress}
                  onChange={(event) =>
                    handleProgressChange(event.target.value)
                  }
                  className="range-input"
                />
              </div>

              <div className="field">
                <label
                  className="field-label"
                  htmlFor="lesson-progress-num"
                >
                  Pourcentage exact
                </label>

                <input
                  id="lesson-progress-num"
                  type="number"
                  min="0"
                  max="100"
                  value={currentProgress}
                  onChange={(event) =>
                    handleProgressChange(event.target.value)
                  }
                  className="input mono-num"
                />
              </div>
            </div>

            <div className="filter-toolbar">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleProgressChange(100)}
              >
                Marquer comme terminée (100 %)
              </button>
            </div>

            <p className="muted-text" aria-live="polite">
              {saveStatus === 'pending' &&
                'Modifications en attente de sauvegarde...'}
              {saveStatus === 'saving' &&
                'Enregistrement automatique en cours...'}
              {saveStatus === 'saved' &&
                'Progression enregistrée automatiquement.'}
              {saveStatus === 'error' &&
                'La sauvegarde a échoué. Modifiez à nouveau la progression pour réessayer.'}
            </p>
          </div>

          <nav
            className="lesson-nav-footer"
            aria-label="Navigation entre les leçons"
          >
            {previousLesson ? (
              <Link
                to={`/apprenant/apprentissage/${courseId}/${previousLesson.id}`}
                className="btn btn-secondary"
              >
                ← Leçon précédente
              </Link>
            ) : (
              <span />
            )}

            {nextLesson ? (
              <Link
                to={`/apprenant/apprentissage/${courseId}/${nextLesson.id}`}
                className="btn btn-primary"
              >
                Leçon suivante →
              </Link>
            ) : (
              <Link
                to={`/apprenant/detail-cours/${courseId}`}
                className="btn btn-primary"
              >
                Terminer la formation
              </Link>
            )}
          </nav>
        </article>
      </section>
    </>
  )
}

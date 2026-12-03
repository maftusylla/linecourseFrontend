import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CourseCatalogue from '../components/CourseCatalogue.jsx'
import { apiRequest } from '../services/api.js'
import { images } from '../assets/images.js'

export default function HomePage() {
  const [featuredCourses, setFeaturedCourses] = useState([])
  const [featuredLoading, setFeaturedLoading] = useState(true)
  const [featuredError, setFeaturedError] = useState('')

  useEffect(() => {
    let cancelled = false

    apiRequest('/courses/public?page=1&per_page=2', { returnFullResponse: true })
      .then((result) => {
        if (!cancelled) setFeaturedCourses(result?.data || [])
      })
      .catch((requestError) => {
        if (!cancelled) setFeaturedError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setFeaturedLoading(false)
      })

    return () => { cancelled = true }
  }, [])

return ( 
    <>
      <section className="hero-split" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <span className="hero-kicker">Plateforme de formation en ligne LineCourse</span>
          <h1 className="hero-title" id="hero-heading">
            Développez vos compétences techniques avec des parcours structurés.
          </h1>
          <p className="lead-text">
            LineCourse rassemble des formations conçues par des formateurs expérimentés, découpées en modules clairs et leçons progressives pour accompagner chaque apprenant étape par étape.
          </p>
          <div className="hero-actions">
            <a href="#catalogue-accueil" className="btn btn-primary">Découvrir le catalogue</a>
            <Link to="/inscription" className="btn btn-secondary">Créer un compte</Link>
          </div>
        </div>

        <div className="hero-media">
          <img
            src={images.heroStudio}
            alt="Espace d'étude architectural de la plateforme LineCourse"
            referrerPolicy="no-referrer"
          />
          <div className="hero-media-scrim">
            <p className="hero-caption">
              Des cours pratiques en architecture web, sécurité applicative, bases de données et conception d’interfaces.
            </p>
          </div>
        </div>
      </section>

      <section className="kpi-strip" aria-label="Aperçu de l'offre de formation">
        <div className="kpi-item">
          <div className="kpi-value">0–100%</div>
          <div className="kpi-label">Suivi individuel d’avancement</div>
        </div>
      </section>

      
      <section className="stack-md" aria-labelledby="featured-heading">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="featured-heading">Cours mis en avant</h2>
            <p className="muted-text">Les parcours les plus suivis pour démarrer sur des bases solides.</p>
          </div>
          <Link to="/catalogue" className="inline-link">Voir tout le catalogue →</Link>
        </div>

        <div className="course-grid-2">
          {featuredCourses.map((course) => {
            const modules = course.modules || []
            const lessons = modules.reduce((total, module) => total + (module.lessons?.length || 0), 0)

            return (
              <article className="course-card" key={course.id}>
                <div className="media-frame">
                  <img src={course.imageUrl || images.courseArchitecture} alt={course.titre} />
                </div>
                <div className="course-card-body">
                  <div className="meta-line">
                    <span className="mono-num">{modules.length} modules</span>
                    <span aria-hidden="true">·</span>
                    <span className="mono-num">{lessons} leçons</span>
                    <span aria-hidden="true">·</span>
                    <span className="status-label is-success">Publié</span>
                  </div>
                  <h3 className="card-title">{course.titre}</h3>
                  <p className="course-card-desc">{course.description}</p>
                  <div className="course-card-footer">
                    <Link to={`/formations/${course.id}`} className="btn btn-primary btn-sm">Consulter la fiche</Link>
                  </div>
                </div>
              </article>
            )
          })}
          {featuredLoading && <p role="status">Chargement des formations mises en avant…</p>}
          {featuredError && <p className="error-message" role="alert">{featuredError}</p>}
          {!featuredLoading && !featuredError && !featuredCourses.length && (
            <p className="muted-text">Aucune formation publiée pour le moment.</p>
          )}
        </div>
      </section>

      
      <section id="catalogue-accueil" className="stack-md" aria-labelledby="home-catalog-heading">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="home-catalog-heading">Catalogue des formations</h2>
            <p className="muted-text">Parcourez l’ensemble des cours publiés par catégorie et consultez leur programme détaillé.</p>
          </div>
          <Link to="/catalogue" className="btn btn-secondary btn-sm">Filtrer dans le catalogue</Link>
        </div>

        <CourseCatalogue showHeader={false} />
      </section>

      
      <section className="surface-panel stack-md" aria-labelledby="platform-info-heading">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="platform-info-heading">Comment fonctionne LineCourse</h2>
            <p className="muted-text">Une structure claire pensée pour apprendre, enseigner et administrer en toute sérénité.</p>
          </div>
        </div>

        <div className="course-grid">
          <div className="stack-sm">
            <h3 className="card-title">01. Parcours modulaires clairs</h3>
            <p className="muted-text">
              Chaque formation est organisée en modules thématiques et en leçons ciblées afin de progresser sans surcharge cognitive.
            </p>
          </div>
          <div className="stack-sm">
            <h3 className="card-title">02. Suivi précis de la progression</h3>
            <p className="muted-text">
              Une fois inscrit, chaque leçon enregistre votre taux d’avancement de 0 à 100 % et calcule la progression globale du cours.
            </p>
          </div>
          <div className="stack-sm">
            <h3 className="card-title">03. Comptes sécurisés et vérifiés</h3>
            <p className="muted-text">
              L’inscription inclut le renouvellement sécurisé du mot de passe et la maîtrise de vos sessions actives.
            </p>
          </div>
        </div>

        <div className="alert-banner">
          <div>
            <strong className="alert-title">Prêt à démarrer votre apprentissage ?</strong>
            <span>Créez votre compte apprenant ou connectez-vous pour vous inscrire aux formations publiées.</span>
          </div>
          <div className="filter-toolbar">
            <Link to="/connexion" className="btn btn-secondary btn-sm">Se connecter</Link>
            <Link to="/inscription" className="btn btn-primary btn-sm">Créer un compte</Link>
          </div>
        </div>
      </section>
    
    </>
  )
}
          

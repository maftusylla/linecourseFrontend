import { images } from '../assets/images.js'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { apiRequest } from '../services/api.js'

export default function VerifyEmailPage() {
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [verified, setVerified] = useState(false)
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await apiRequest('/auth/email/verify', {
        method: 'POST',
        body: JSON.stringify({ token }),
      })
      setVerified(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>

      <section className="auth-layout" aria-labelledby="verify-heading">
        <div className="auth-visual">
          <img
            src={images.courseSecurity}
            alt="Vérification d'identité et sécurité de compte"
            referrerPolicy="no-referrer"
          />
          <div className="auth-visual-overlay">
            <span className="hero-kicker" style={{ color: '#fbbf24' }}>Confirmation d’identité</span>
            <h1 className="section-title" style={{ color: '#f5f4f1' }}>
              Confirmez votre adresse e-mail pour garder vos informations de compte à jour.
            </h1>
            <p style={{ margin: '0', color: '#d6d3cd', maxWidth: '44ch' }}>
              La vérification confirme que vous contrôlez bien cette adresse. Elle ne bloque pas l’accès à votre espace.
            </p>
          </div>
        </div>

        <div className="auth-panel">
          <div>
            <h2 className="page-title" id="verify-heading">Vérification de l’adresse e-mail</h2>
            <p className="muted-text" style={{ marginTop: '0.35rem' }}>
              Collez le jeton reçu par e-mail ou ouvrez le lien transmis dans votre boîte de réception.
            </p>
          </div>

          <form className="form-grid" onSubmit={submit}>
            <div className="field">
              <label className="field-label" htmlFor="verify-token">Jeton de vérification à usage unique</label>
              <input
                className="input mono-num"
                id="verify-token"
                name="token"
                type="text"
                placeholder="Ex. 9f28c1b4e7a041a89a2c..."
                value={token}
                onChange={(event) => setToken(event.target.value)}
                required
              />
              <span className="field-hint">Ce code n’est valable qu’une seule fois et expire automatiquement.</span>
            </div>

            {error && <p className="error-message" role="alert">{error}</p>}
            {verified && <p className="alert-banner is-success" role="status">Votre adresse e-mail a été vérifiée.</p>}
            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? 'Vérification…' : 'Valider mon adresse e-mail'}
            </button>

            <div className="meta-line" style={{ justifyContent: 'space-between' }}>
              <Link to="/connexion" className="inline-link">Retour à la connexion</Link>
              <Link to="/" className="inline-link">Accueil public</Link>
            </div>
          </form>
        </div>
      </section>
    
    </>
  )
}
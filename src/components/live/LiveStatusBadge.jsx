const labels = { connecting: 'Connexion', connected: 'Connecté', reconnecting: 'Reconnexion…', disconnected: 'Déconnecté', error: 'Erreur' }

export default function LiveStatusBadge({ status }) {
  return <span className={`status-label ${status === 'connected' ? 'is-success' : status === 'error' ? 'is-danger' : 'is-info'}`}><span className="live-status-dot" aria-hidden="true" />{labels[status] || status}</span>
}


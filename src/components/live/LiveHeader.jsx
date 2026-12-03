import LiveStatusBadge from './LiveStatusBadge.jsx'

export default function LiveHeader({ title, teacher, status, participantCount, onLeave }) {
  return <header className="live-header"><div><div className="live-brand">LineCourse</div><h2 className="card-title">{title || 'Classe virtuelle'}</h2>{teacher && <p className="muted-text">Avec {teacher}</p>}</div><div className="live-header-meta"><LiveStatusBadge status={status} /><span className="muted-text">{participantCount} participant{participantCount > 1 ? 's' : ''}</span>{onLeave && <button type="button" className="btn btn-danger btn-sm" onClick={onLeave}>Quitter</button>}</div></header>
}


export default function ParticipantPanel({ participants, isTeacher, onRemove, onClose }) {
  const roleLabels = { teacher: 'Professeur', learner: 'Apprenant', guest: 'Invité', participant: 'Participant' }
  return <aside className="live-side-panel" aria-label="Participants">
    <div className="panel-header"><div><h3 className="card-title">Participants</h3><p className="muted-text">{participants.length} dans la salle</p></div><button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Fermer le panneau participants">Fermer</button></div>
    <div className="stack-sm">{participants.length === 0
      ? <p className="muted-text">Les participants connectés apparaîtront ici.</p>
      : participants.map((participant) => <div className="live-participant-row" key={participant.identity}>
        <div className="live-participant-copy">
          <strong>{participant.local ? 'Vous' : participant.name}</strong>
          <div className="muted-text">{roleLabels[participant.role] || roleLabels.participant}</div>
        </div>
        <div className="live-participant-status" aria-label={`${participant.microphoneEnabled === false ? 'Micro coupé' : 'Micro actif'}, ${participant.cameraEnabled === false ? 'caméra coupée' : 'caméra active'}`}>
          <span className={participant.microphoneEnabled === false ? 'is-off' : ''} title={participant.microphoneEnabled === false ? 'Micro coupé' : 'Micro actif'}>Mic</span>
          <span className={participant.cameraEnabled === false ? 'is-off' : ''} title={participant.cameraEnabled === false ? 'Caméra coupée' : 'Caméra active'}>Cam</span>
        </div>
        {isTeacher && !participant.local && onRemove && <button type="button" className="btn btn-danger btn-sm" onClick={() => onRemove(participant.identity)}>Retirer</button>}
      </div>)}</div>
  </aside>
}

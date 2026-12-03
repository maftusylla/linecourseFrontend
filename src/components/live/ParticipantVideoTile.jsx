import { useEffect, useState } from 'react'

export default function ParticipantVideoTile({ track, participant }) {
  const [element, setElement] = useState(null)
  const name = participant?.name || participant?.identity || 'Participant'
  useEffect(() => {
    if (!element || !track) return undefined
    track.attach(element)
    return () => track.detach(element)
  }, [element, track])
  const initials = name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
  if (track?.kind === 'audio') {
    return <audio className="live-audio-track" ref={setElement} autoPlay muted={participant?.local} aria-label={`Audio de ${name}`} />
  }
  return <article className={`live-tile ${participant?.local ? 'is-local' : ''} ${track ? '' : 'is-camera-off'}`}>
    <div className="live-tile-media">
      {track ? <video ref={setElement} autoPlay playsInline muted={participant?.local} aria-label={`Vidéo de ${name}`} /> : <span className="live-avatar" aria-hidden="true">{initials}</span>}
    </div>
    <div className="live-tile-footer">
      <span>{participant?.local ? 'Vous' : name}{participant?.role === 'teacher' ? ' · Professeur' : ''}</span>
      <span className="live-tile-indicators">
        {participant?.microphoneEnabled === false && <span title="Micro coupé" aria-label="Micro coupé">Mic coupé</span>}
        {participant?.cameraEnabled === false && <span title="Caméra coupée" aria-label="Caméra coupée">Caméra coupée</span>}
      </span>
    </div>
  </article>
}

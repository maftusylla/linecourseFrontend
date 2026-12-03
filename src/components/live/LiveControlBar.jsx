function Icon({ name }) {
  const paths = {
    microphone: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>,
    microphoneOff: <><path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9V5a3 3 0 0 0-5.8-1M5 10v2a7 7 0 0 0 11.7 5.2M19 10v2a7 7 0 0 1-.7 3M12 19v3m-4 0h8M3 3l18 18" /></>,
    camera: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
    cameraOff: <><path d="M10 6h6v12H5a2 2 0 0 1-2-2V8m13 2 5-3v10l-5-3M3 3l18 18" /></>,
    screen: <><rect x="3" y="3" width="18" height="14" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.8a4 4 0 0 1 0 7.6M20 15a4 4 0 0 1 2 3.5V21" /></>,
    leave: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    end: <rect x="5" y="5" width="14" height="14" rx="2" />,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{paths[name]}</svg>
}

export default function LiveControlBar({
  micEnabled,
  cameraEnabled,
  screenSharing,
  onToggleMic,
  onToggleCamera,
  onToggleScreen,
  onToggleParticipants,
  panel,
  onLeave,
  onEnd,
  disabled = false,
  busyAction = '',
}) {
  return <div className="live-control-bar" aria-label="Contrôles du live">
    <button type="button" className={`live-control ${micEnabled ? '' : 'is-off'}`} onClick={onToggleMic} disabled={disabled || busyAction === 'microphone'} aria-pressed={micEnabled} title={micEnabled ? 'Couper le microphone' : 'Activer le microphone'}>
      <Icon name={micEnabled ? 'microphone' : 'microphoneOff'} /><span>{busyAction === 'microphone' ? 'Micro…' : micEnabled ? 'Micro' : 'Micro coupé'}</span>
    </button>
    <button type="button" className={`live-control ${cameraEnabled ? '' : 'is-off'}`} onClick={onToggleCamera} disabled={disabled || busyAction === 'camera'} aria-pressed={cameraEnabled} title={cameraEnabled ? 'Couper la caméra' : 'Activer la caméra'}>
      <Icon name={cameraEnabled ? 'camera' : 'cameraOff'} /><span>{busyAction === 'camera' ? 'Caméra…' : cameraEnabled ? 'Caméra' : 'Caméra coupée'}</span>
    </button>
    <button type="button" className={`live-control ${screenSharing ? 'is-active' : ''}`} onClick={onToggleScreen} disabled={disabled || busyAction === 'screen'} aria-pressed={screenSharing} title={screenSharing ? 'Arrêter le partage d’écran' : 'Partager l’écran'}>
      <Icon name="screen" /><span>{busyAction === 'screen' ? 'Partage…' : screenSharing ? 'Arrêter partage' : 'Partager écran'}</span>
    </button>
    <button type="button" className={`live-control ${panel === 'participants' ? 'is-active' : ''}`} onClick={onToggleParticipants} aria-pressed={panel === 'participants'} title="Afficher ou masquer les participants">
      <Icon name="people" /><span>Participants</span>
    </button>
    <button type="button" className="live-control is-leave" onClick={onLeave} title="Quitter sans terminer le live">
      <Icon name="leave" /><span>Quitter</span>
    </button>
    {onEnd && <button type="button" className="live-control is-end" onClick={onEnd} disabled={disabled || Boolean(busyAction)} title="Terminer le live pour tous les participants">
      <Icon name="end" /><span>Terminer</span>
    </button>}
  </div>
}

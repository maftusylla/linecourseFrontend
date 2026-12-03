import { useState } from 'react'
import useLiveRoom from '../hooks/useLiveRoom.js'
import LiveControlBar from './live/LiveControlBar.jsx'
import LiveHeader from './live/LiveHeader.jsx'
import LiveVideoGrid from './live/LiveVideoGrid.jsx'
import ParticipantPanel from './live/ParticipantPanel.jsx'

function ChatPanel({ messages, onSend }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const message = value.trim()
    if (!message || sending) return
    setError('')
    setSending(true)
    try {
      await onSend(message)
      setValue('')
    } catch (sendError) {
      setError(sendError.message || 'Impossible d’envoyer le message. Vérifiez votre connexion.')
    } finally {
      setSending(false)
    }
  }

  return <aside className="live-chat live-side-panel" aria-label="Chat du live">
    <div className="panel-header"><div><h3 className="card-title">Chat du live</h3><p className="muted-text">Messages partagés avec les participants connectés</p></div></div>
    <div className="live-chat-messages" role="log" aria-live="polite" aria-label="Messages du live">
      {messages.length === 0
        ? <p className="muted-text">La conversation commence ici.</p>
        : messages.map((message) => <p className="live-chat-message" key={message.id}><strong>{message.name}</strong><span>{message.text}</span></p>)}
    </div>
    {error && <p className="live-chat-error" role="alert">{error}</p>}
    <form onSubmit={submit} className="live-chat-form">
      <input value={value} onChange={(event) => setValue(event.target.value)} className="input" placeholder="Écrire un message…" maxLength="500" aria-label="Message" />
      <button type="submit" className="btn btn-primary" disabled={!value.trim() || sending}>{sending ? 'Envoi…' : 'Envoyer'}</button>
    </form>
  </aside>
}

export default function LiveRoom({
  token,
  serverUrl,
  title,
  teacher,
  isTeacher = false,
  localRole = isTeacher ? 'teacher' : 'participant',
  publishMedia = true,
  onDisconnect,
  onEnd,
  onRemoveParticipant,
  onRetry,
}) {
  const [panel, setPanel] = useState('participants')
  const [busyAction, setBusyAction] = useState('')
  const room = useLiveRoom({ token, serverUrl, localRole, publishMedia })
  const leave = () => {
    room.disconnect()
    onDisconnect?.()
  }
  const end = () => {
    if (window.confirm('Terminer ce live pour tous les participants ?')) onEnd?.()
  }

  async function runControl(name, operation) {
    if (busyAction || room.status !== 'connected') return
    setBusyAction(name)
    try {
      await operation()
    } finally {
      setBusyAction('')
    }
  }

  async function sendReaction(emoji) {
    try {
      await room.sendReaction(emoji)
    } catch (reactionError) {
      room.reportError(reactionError.message || 'Impossible d’envoyer la réaction.')
    }
  }

  if (room.error) {
    return <section className="surface-panel stack-md live-connection-error">
      <p className="error-message" role="alert">{room.error}</p>
      {onRetry && <button type="button" className="btn btn-primary" onClick={onRetry}>Réessayer</button>}
      <button type="button" className="btn btn-secondary" onClick={leave}>Quitter</button>
    </section>
  }

  return <section className="live-room" aria-label="Salle virtuelle LiveKit">
    <LiveHeader title={title} teacher={teacher} status={room.status} participantCount={room.participants.length} onLeave={leave} />
    {room.status === 'disconnected' && <p className="live-room-notice" role="status">La connexion à la salle a été interrompue. Le live a peut-être été terminé.</p>}
    <div className="live-room-body">
      <main className="live-room-stage">
        <LiveVideoGrid tracks={room.tracks} participants={room.participants} />
        {room.deviceError && <p className="live-device-notice" role="alert">{room.deviceError}</p>}
        <div className="live-reaction-strip" aria-live="polite" aria-label="Réactions reçues">
          {room.reactions.map((reaction) => <span key={reaction.id} title={reaction.name}>{reaction.emoji}</span>)}
        </div>
        <div className="live-reaction-actions" aria-label="Envoyer une réaction">
          {['👏', '👍', '❤️', '😂', '🎉'].map((emoji) => <button key={emoji} type="button" className="btn btn-ghost btn-sm" onClick={() => sendReaction(emoji)} disabled={room.status !== 'connected'} aria-label={`Envoyer ${emoji}`} title={`Envoyer ${emoji}`}>{emoji}</button>)}
        </div>
        <LiveControlBar
          micEnabled={room.micEnabled}
          cameraEnabled={room.cameraEnabled}
          screenSharing={room.screenSharing}
          onToggleMic={() => runControl('microphone', room.toggleMicrophone)}
          onToggleCamera={() => runControl('camera', room.toggleCamera)}
          onToggleScreen={() => runControl('screen', room.toggleScreenShare)}
          onToggleParticipants={() => setPanel((current) => current === 'participants' ? 'chat' : 'participants')}
          panel={panel}
          onLeave={leave}
          onEnd={isTeacher ? end : undefined}
          disabled={room.status !== 'connected'}
          busyAction={busyAction}
        />
      </main>
      <div className="live-room-sidebar">
        {panel === 'participants'
          ? <ParticipantPanel participants={room.participants} isTeacher={isTeacher} onRemove={onRemoveParticipant} onClose={() => setPanel('chat')} />
          : <ChatPanel messages={room.messages} onSend={room.sendMessage} />}
        <button type="button" className="btn btn-ghost live-sidebar-toggle" onClick={() => setPanel((current) => current === 'chat' ? 'participants' : 'chat')} aria-label={panel === 'chat' ? 'Afficher les participants' : 'Ouvrir le chat'}>
          {panel === 'chat' ? 'Afficher les participants' : 'Ouvrir le chat'}
        </button>
      </div>
    </div>
  </section>
}

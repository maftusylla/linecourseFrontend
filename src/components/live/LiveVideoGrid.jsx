import ParticipantVideoTile from './ParticipantVideoTile.jsx'

export default function LiveVideoGrid({ tracks, participants }) {
  const videoTracks = tracks.filter((item) => item.track.kind === 'video')
  const cameraTracks = videoTracks.filter((item) => !item.screen)
  const screenTracks = videoTracks.filter((item) => item.screen)
  const participantTiles = participants.map((participant) => ({
    participant,
    track: cameraTracks.find((item) => item.participant.identity === participant.identity)?.track,
  }))
  const additionalCameraTiles = cameraTracks
    .filter((item) => !participants.some((participant) => participant.identity === item.participant.identity))
    .map((item) => ({ participant: item.participant, track: item.track }))

  return <div className={`live-video-grid count-${Math.min(Math.max(participants.length, videoTracks.length), 6)}`}>
    {participants.length === 0 && videoTracks.length === 0 && <p className="muted-text live-empty-video">Les flux vidéo apparaîtront ici.</p>}
    {participantTiles.map(({ participant, track }) => <ParticipantVideoTile key={participant.identity} participant={participant} track={track} />)}
    {additionalCameraTiles.map(({ participant, track }) => <ParticipantVideoTile key={track.sid} participant={participant} track={track} />)}
    {screenTracks.map((item) => <div className="live-screen-share-tile" key={item.key}>
      <ParticipantVideoTile participant={item.participant} track={item.track} />
      <span className="live-screen-share-label">Écran partagé · {item.participant.name || item.participant.identity}</span>
    </div>)}
    {tracks.filter((item) => item.track.kind === 'audio').map((item) => <ParticipantVideoTile key={item.key} participant={item.participant} track={item.track} />)}
  </div>
}

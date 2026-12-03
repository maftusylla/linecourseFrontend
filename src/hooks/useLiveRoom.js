import { useCallback, useEffect, useRef, useState } from 'react'
import { Room, RoomEvent, Track } from 'livekit-client'

const CHAT_TOPIC = 'linecourse-chat'
const REACTION_TOPIC = 'linecourse-reaction'

function decodeData(payload) {
  try { return JSON.parse(new TextDecoder().decode(payload)) } catch { return null }
}

function isScreenSource(source) {
  return source === Track.Source.ScreenShare || source === Track.Source.ScreenShareAudio
}

function participantRole(participant) {
  if (!participant.metadata) return 'participant'
  try {
    const metadata = JSON.parse(participant.metadata)
    return typeof metadata.role === 'string' ? metadata.role : 'participant'
  } catch {
    return 'participant'
  }
}

function mediaErrorMessage(error, device) {
  const label = device === 'camera' ? 'Caméra' : 'Microphone'
  const detail = error?.message ? ` (${error.message})` : ''
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return `${label} bloqué par le navigateur. Autorisez son accès dans les paramètres du site puis réessayez.${detail}`
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return `Aucun appareil ${device === 'camera' ? 'vidéo' : 'audio'} disponible. Connectez un appareil puis réessayez.${detail}`
  }
  if (error?.name === 'NotReadableError' || error?.name === 'AbortError' || error?.name === 'DeviceCaptureError') {
    return `${label} impossible à démarrer. Vérifiez que l’appareil n’est pas utilisé par une autre application, puis réessayez.${detail}`
  }
  return `${label} indisponible. Vérifiez les permissions du navigateur et l’appareil connecté, puis réessayez.${detail}`
}

function participantSnapshot(room, localRole) {
  const local = room.localParticipant
  const remotes = Array.from(room.remoteParticipants.values())
  return [
    {
      identity: local.identity,
      name: local.name || 'Vous',
      local: true,
      role: localRole,
      microphoneEnabled: local.isMicrophoneEnabled,
      cameraEnabled: local.isCameraEnabled,
    },
    ...remotes.map((participant) => ({
      identity: participant.identity,
      name: participant.name || participant.identity,
      local: false,
      role: participantRole(participant),
      microphoneEnabled: participant.isMicrophoneEnabled,
      cameraEnabled: participant.isCameraEnabled,
    })),
  ]
}

export default function useLiveRoom({ token, serverUrl, publishMedia = true, localRole = 'participant' }) {
  const roomRef = useRef(null)
  const reactionId = useRef(0)
  const reactionTimers = useRef(new Set())
  const [status, setStatus] = useState('connecting')
  const [error, setError] = useState('')
  const [deviceError, setDeviceError] = useState('')
  const [participants, setParticipants] = useState([])
  const [tracks, setTracks] = useState([])
  const [messages, setMessages] = useState([])
  const [reactions, setReactions] = useState([])
  const [micEnabled, setMicEnabled] = useState(false)
  const [cameraEnabled, setCameraEnabled] = useState(false)
  const [screenSharing, setScreenSharing] = useState(false)

  const refreshParticipants = useCallback(() => {
    if (roomRef.current) setParticipants(participantSnapshot(roomRef.current, localRole))
  }, [localRole])

  const addTrack = useCallback((track, participant, local, source) => {
    setTracks((current) => {
      const key = `${participant.identity}:${track.sid || track.name || track.kind}:${source}`
      if (current.some((item) => item.key === key)) return current
      return [...current, { key, track, participant, local, source, screen: isScreenSource(source) }]
    })
  }, [])

  const removeTrack = useCallback((track, participant) => {
    setTracks((current) => current.filter((item) => item.track !== track || item.participant.identity !== participant.identity))
  }, [])

  const showReaction = useCallback((emoji, name) => {
    const id = reactionId.current++
    setReactions((current) => [...current, { id, emoji, name }])
    const timer = window.setTimeout(() => {
      reactionTimers.current.delete(timer)
      setReactions((current) => current.filter((item) => item.id !== id))
    }, 3200)
    reactionTimers.current.add(timer)
  }, [])

  useEffect(() => {
    let active = true
    const activeReactionTimers = reactionTimers.current
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room

    const onConnected = () => {
      if (!active) return
      setStatus('connected')
      refreshParticipants()
    }
    const onDisconnected = () => { if (active) setStatus('disconnected') }
    const onReconnecting = () => { if (active) setStatus('reconnecting') }
    const onReconnected = () => { if (active) { setStatus('connected'); refreshParticipants() } }
    const onParticipantConnected = () => refreshParticipants()
    const onParticipantChanged = () => refreshParticipants()
    const onRemoteTrackPublished = () => refreshParticipants()
    const onRemoteTrackUnpublished = (publication, participant) => {
      refreshParticipants()
      setTracks((current) => current.filter((item) => (
        item.participant.identity !== participant.identity || item.track.sid !== publication.trackSid
      )))
    }
    const onParticipantDisconnected = (participant) => {
      refreshParticipants()
      setTracks((current) => current.filter((item) => item.participant.identity !== participant.identity))
    }
    const onTrackSubscribed = (track, publication, participant) => addTrack(track, participant, false, publication.source)
    const onTrackUnsubscribed = (track, _publication, participant) => removeTrack(track, participant)
    const onLocalTrackPublished = (publication) => {
      if (publication.track) addTrack(publication.track, room.localParticipant, true, publication.source)
      if (isScreenSource(publication.source)) setScreenSharing(true)
      refreshParticipants()
    }
    const onLocalTrackUnpublished = (publication) => {
      if (publication.track) removeTrack(publication.track, room.localParticipant)
      if (isScreenSource(publication.source)) setScreenSharing(false)
      refreshParticipants()
    }
    const onDataReceived = (payload, participant, _kind, topic) => {
      const message = decodeData(payload)
      if (!message || !active) return
      const name = participant?.name || participant?.identity || 'Participant'
      if (topic === CHAT_TOPIC && message.type === 'chat') {
        setMessages((current) => [...current, { id: `${Date.now()}-${current.length}`, name, text: message.text }])
      }
      if (topic === REACTION_TOPIC && message.type === 'reaction') showReaction(message.emoji, name)
    }
    const onConnectionStateChanged = (connectionState) => {
      if (!active || connectionState === 'connected') return
      if (connectionState === 'reconnecting') setStatus('reconnecting')
    }

    room.on(RoomEvent.Connected, onConnected)
    room.on(RoomEvent.Disconnected, onDisconnected)
    room.on(RoomEvent.Reconnecting, onReconnecting)
    room.on(RoomEvent.Reconnected, onReconnected)
    room.on(RoomEvent.ParticipantConnected, onParticipantConnected)
    room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
    room.on(RoomEvent.ParticipantNameChanged, onParticipantChanged)
    room.on(RoomEvent.ParticipantMetadataChanged, onParticipantChanged)
    room.on(RoomEvent.TrackPublished, onRemoteTrackPublished)
    room.on(RoomEvent.TrackUnpublished, onRemoteTrackUnpublished)
    room.on(RoomEvent.TrackMuted, onParticipantChanged)
    room.on(RoomEvent.TrackUnmuted, onParticipantChanged)
    room.on(RoomEvent.TrackSubscribed, onTrackSubscribed)
    room.on(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
    room.on(RoomEvent.LocalTrackPublished, onLocalTrackPublished)
    room.on(RoomEvent.LocalTrackUnpublished, onLocalTrackUnpublished)
    room.on(RoomEvent.DataReceived, onDataReceived)
    room.on(RoomEvent.ConnectionStateChanged, onConnectionStateChanged)

    async function enableInitialMedia() {
      if (!publishMedia || !active) return
      try { await room.localParticipant.setMicrophoneEnabled(true); if (active) setMicEnabled(true) } catch (mediaError) { if (active) { setMicEnabled(false); setDeviceError(mediaErrorMessage(mediaError, 'microphone')) } }
      try { await room.localParticipant.setCameraEnabled(true); if (active) setCameraEnabled(true) } catch (mediaError) { if (active) { setCameraEnabled(false); setDeviceError(mediaErrorMessage(mediaError, 'camera')) } }
    }

    room.connect(serverUrl, token).then(enableInitialMedia).catch((connectError) => {
      if (active) { setStatus('error'); setError(connectError.message || 'Impossible de rejoindre la salle LiveKit.') }
    })

    return () => {
      active = false
      activeReactionTimers.forEach((timer) => window.clearTimeout(timer))
      activeReactionTimers.clear()
      room.removeAllListeners()
      room.localParticipant.trackPublications.forEach((publication) => publication.track?.stop())
      room.disconnect()
      roomRef.current = null
    }
  }, [addTrack, publishMedia, refreshParticipants, removeTrack, serverUrl, showReaction, token])

  const toggleMicrophone = useCallback(async () => {
    if (!roomRef.current) return
    try { await roomRef.current.localParticipant.setMicrophoneEnabled(!micEnabled); setMicEnabled((value) => !value); setDeviceError('') } catch (mediaError) { setDeviceError(mediaErrorMessage(mediaError, 'microphone')) }
  }, [micEnabled])

  const toggleCamera = useCallback(async () => {
    if (!roomRef.current) return
    try { await roomRef.current.localParticipant.setCameraEnabled(!cameraEnabled); setCameraEnabled((value) => !value); setDeviceError('') } catch (mediaError) { setDeviceError(mediaErrorMessage(mediaError, 'camera')) }
  }, [cameraEnabled])

  const toggleScreenShare = useCallback(async () => {
    if (!roomRef.current) return
    try { await roomRef.current.localParticipant.setScreenShareEnabled(!screenSharing); setScreenSharing((value) => !value) } catch (shareError) { setDeviceError(shareError.message || 'Le partage d’écran a été refusé.') }
  }, [screenSharing])

  const reportError = useCallback((message) => setDeviceError(message), [])

  const sendData = useCallback(async (payload, topic) => {
    if (!roomRef.current) throw new Error('La salle n’est pas connectée.')
    await roomRef.current.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(payload)), { reliable: true, topic })
  }, [])

  const sendMessage = useCallback(async (text) => {
    const value = text.trim()
    if (!value) return
    await sendData({ type: 'chat', text: value }, CHAT_TOPIC)
    setMessages((current) => [...current, { id: `${Date.now()}-local`, name: 'Vous', text: value }])
  }, [sendData])

  const sendReaction = useCallback(async (emoji) => {
    await sendData({ type: 'reaction', emoji }, REACTION_TOPIC)
    showReaction(emoji, 'Vous')
  }, [sendData, showReaction])

  const disconnect = useCallback(() => roomRef.current?.disconnect(), [])

  return { status, error, deviceError, participants, tracks, messages, reactions, micEnabled, cameraEnabled, screenSharing, toggleMicrophone, toggleCamera, toggleScreenShare, sendMessage, sendReaction, disconnect, reportError }
}

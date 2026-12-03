import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import { useAuth } from '../contexts/AuthContext.jsx'
import LiveRoom from '../components/LiveRoom.jsx'
import { liveService } from '../services/liveService.js'

const emptyForm = { titre: '', description: '', courseId: '', scheduledStartAt: '', scheduledEndAt: '', maxParticipants: '50', guestAccess: 'open' }
const emptyFollowupErrors = { guests: '', participants: '', attendance: '' }
const filters = [
  { value: 'all', label: 'Tous' },
  { value: 'scheduled', label: 'Programmés' },
  { value: 'live', label: 'En direct' },
  { value: 'ended', label: 'Terminés' },
  { value: 'cancelled', label: 'Annulés' },
]

function toDateInput(value) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function toLivePayload(values) {
  const payload = { ...values, maxParticipants: Number(values.maxParticipants) }
  if (!payload.courseId) delete payload.courseId
  for (const field of ['scheduledStartAt', 'scheduledEndAt']) {
    if (!payload[field]) {
      payload[field] = null
      continue
    }

    const date = new Date(payload[field])
    if (Number.isNaN(date.getTime())) {
      throw new Error('Une date de la session est invalide.')
    }
    payload[field] = date.toISOString()
  }
  return payload
}

function requestErrorMessage(result, fallback) {
  return result.status === 'rejected'
    ? result.reason?.message || fallback
    : ''
}

function statusLabel(status) {
  return { scheduled: 'Programmé', live: 'En direct', ended: 'Terminé', cancelled: 'Annulé' }[status] || status
}

function accessLabel(access) {
  return { none: 'Apprenants inscrits', open: 'Lien public direct', waiting: 'Lien public avec validation' }[access] || 'Accès non précisé'
}

function formatDate(value) {
  if (!value) return 'Date à définir'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date à définir' : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function publicLink(token) {
  return `${window.location.origin}/live/invite/${token}`
}

export default function TeacherLivesPage() {
  const { sessionId } = useParams()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [lives, setLives] = useState([])
  const [courses, setCourses] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState(null)
  const [guests, setGuests] = useState([])
  const [participants, setParticipants] = useState([])
  const [attendance, setAttendance] = useState([])
  const [followupErrors, setFollowupErrors] = useState(emptyFollowupErrors)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [guestLink, setGuestLink] = useState('')
  const [guestLinkFor, setGuestLinkFor] = useState('')
  const [roomAccess, setRoomAccess] = useState(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [actionId, setActionId] = useState('')
  const [guestActionId, setGuestActionId] = useState('')
  const [removingIdentity, setRemovingIdentity] = useState('')

  const selectedId = sessionId || selected?.id
  const pendingGuests = useMemo(() => guests.filter((guest) => guest.status === 'pending'), [guests])
  const visibleLives = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('fr')
    return lives
      .filter((live) => filter === 'all' || live.status === filter)
      .filter((live) => !search || `${live.titre || ''} ${live.description || ''}`.toLocaleLowerCase('fr').includes(search))
      .sort((a, b) => new Date(a.scheduledStartAt || 0) - new Date(b.scheduledStartAt || 0))
  }, [filter, lives, query])
  const detailLoading = loading || !selected || String(selected.id) !== String(sessionId)
  const visibleGuestLink = !sessionId || !guestLinkFor || guestLinkFor === sessionId ? guestLink : ''
  const publicGuestLink = visibleGuestLink || (selected?.guestLinkToken ? publicLink(selected.guestLinkToken) : '')

  function showError(requestError) {
    setError(requestError.message || 'Une erreur est survenue. Veuillez réessayer.')
    setNotice('')
  }

  async function loadLives() {
    const result = await liveService.listTeacherLives()
    setLives(Array.isArray(result) ? result : [])
  }

  const loadDetails = useCallback(async (id, isActive = () => true) => {
    if (!id) return

    const [liveResult, guestResult] = await Promise.allSettled([
      liveService.getTeacherLive(id),
      liveService.listGuests(id),
    ])

    if (liveResult.status === 'rejected') throw liveResult.reason
    if (!isActive()) return

    const live = liveResult.value
    setSelected(live)
    setGuests(guestResult.status === 'fulfilled' && Array.isArray(guestResult.value)
      ? guestResult.value
      : [])

    if (live.status !== 'live') {
      setParticipants([])
      setAttendance([])
      setFollowupErrors({
        guests: requestErrorMessage(guestResult, 'Impossible de charger les invités.'),
        participants: '',
        attendance: '',
      })
      return
    }

    const [participantsResult, attendanceResult] = await Promise.allSettled([
      liveService.listParticipants(id),
      liveService.listAttendance(id),
    ])
    if (!isActive()) return

    setParticipants(
      participantsResult.status === 'fulfilled' && Array.isArray(participantsResult.value)
        ? participantsResult.value
        : [],
    )
    setAttendance(
      attendanceResult.status === 'fulfilled' && Array.isArray(attendanceResult.value)
        ? attendanceResult.value
        : [],
    )
    setFollowupErrors({
      guests: requestErrorMessage(guestResult, 'Impossible de charger les invités.'),
      participants: requestErrorMessage(
        participantsResult,
        'Les participants LiveKit sont momentanément indisponibles.',
      ),
      attendance: requestErrorMessage(
        attendanceResult,
        'Impossible de charger le suivi des présences.',
      ),
    })
  }, [])

  useEffect(() => {
    let active = true

    async function loadInitialData() {
      const [liveResult, courseResult] = await Promise.allSettled([
        liveService.listTeacherLives(),
        apiRequest('/courses?page=1&per_page=100'),
      ])
      if (!active) return

      const errors = []
      if (liveResult.status === 'fulfilled') {
        setLives(Array.isArray(liveResult.value) ? liveResult.value : [])
      } else {
        errors.push(requestErrorMessage(liveResult, 'Impossible de charger les lives.'))
      }

      const availableCourses = courseResult.status === 'fulfilled' && Array.isArray(courseResult.value)
        ? courseResult.value.filter(
          (course) => course.userId === user?.id && course.status === 'published',
        )
        : []
      setCourses(availableCourses)
      if (courseResult.status === 'rejected') {
        errors.push(requestErrorMessage(courseResult, 'Impossible de charger les formations.'))
      }

      const requestedCourseId = searchParams.get('courseId')
      if (requestedCourseId && availableCourses.some((course) => String(course.id) === requestedCourseId)) {
        setForm((current) => ({
          ...current,
          courseId: requestedCourseId,
          guestAccess: current.guestAccess === 'open' ? 'none' : current.guestAccess,
        }))
      }

      if (errors.length) showError(new Error(errors.join(' ')))
      setLoading(false)
    }

    void loadInitialData()
    return () => { active = false }
  }, [searchParams, user?.id])

  useEffect(() => {
    if (!sessionId) return undefined
    let active = true
    void Promise.resolve()
      .then(() => loadDetails(sessionId, () => active))
      .catch((requestError) => { if (active) showError(requestError) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loadDetails, sessionId])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => {
      if (name !== 'courseId') {
        return { ...current, [name]: value }
      }

      const guestAccess = !value && current.guestAccess === 'none'
        ? 'open'
        : value && !current.courseId && current.guestAccess === 'open'
          ? 'none'
          : current.guestAccess

      return { ...current, courseId: value, guestAccess }
    })
  }

  function resetForm() {
    const courseId = searchParams.get('courseId') || ''
    setForm({
      ...emptyForm,
      courseId,
      guestAccess: courseId ? 'none' : 'open',
    })
    setEditing(false)
  }

  function editLive(live) {
    setSelected(live)
    setEditing(true)
    setForm({
      titre: live.titre || '',
      description: live.description || '',
      courseId: live.courseId || '',
      scheduledStartAt: toDateInput(live.scheduledStartAt),
      scheduledEndAt: toDateInput(live.scheduledEndAt),
      maxParticipants: String(live.maxParticipants || 50),
      guestAccess: live.guestAccess || 'none',
    })
    document.getElementById('live-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function submit(event) {
    event.preventDefault()
    if (!form.courseId && form.guestAccess === 'none') {
      setError('Un live indépendant doit autoriser les invités directement ou via une salle d’attente.')
      setNotice('')
      return
    }
    if (form.titre.length > 150) {
      setError('Le titre du live ne peut pas dépasser 150 caractères.')
      setNotice('')
      return
    }
    if (form.scheduledStartAt && form.scheduledEndAt && new Date(form.scheduledEndAt) <= new Date(form.scheduledStartAt)) {
      setError('L’heure de fin doit être postérieure à l’heure de début.')
      setNotice('')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = toLivePayload(form)
      const result = editing && selectedId
        ? await liveService.updateLive(selectedId, payload)
        : await liveService.createLive(payload)
      if (result?.guestLinkToken) {
        setGuestLink(publicLink(result.guestLinkToken))
        setGuestLinkFor(editing ? selectedId : '')
      }
      setNotice(editing ? 'Les modifications du live ont été enregistrées.' : 'Le live a été créé.')
      resetForm()
      await loadLives()
      if (selectedId) await loadDetails(selectedId)
    } catch (requestError) {
      showError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function action(id, verb, skipConfirmation = false) {
    const confirmation = {
      end: 'Terminer ce live pour tous les participants ?',
      cancel: 'Annuler ce live programmé ?',
    }[verb]
    if (confirmation && !skipConfirmation && !window.confirm(confirmation)) return
    setActionId(`${id}:${verb}`)
    setError('')
    try {
      const result = await (verb === 'start'
        ? liveService.startLive(id)
        : verb === 'end'
          ? liveService.endLive(id)
          : liveService.cancelLive(id))
      if (result?.token) {
        setRoomAccess({
          token: result.token,
          serverUrl: result.serverUrl,
          title: result.session?.titre,
          teacher: result.session?.teacher?.name,
          isTeacher: true,
          sessionId: id,
        })
      }
      if (result?.guestLinkToken) {
        setGuestLink(publicLink(result.guestLinkToken))
        setGuestLinkFor(id)
      }
      setNotice(verb === 'start' ? 'Le live a démarré.' : verb === 'end' ? 'Le live est terminé.' : 'Le live a été annulé.')
      if (verb === 'end') setRoomAccess(null)
      await loadLives()
      if (selectedId === id) await loadDetails(id)
    } catch (requestError) {
      showError(requestError)
    } finally {
      setActionId('')
    }
  }

  async function refreshGuests() {
    if (!selectedId) return
    try {
      const result = await liveService.listGuests(selectedId)
      setGuests(Array.isArray(result) ? result : [])
    } catch (requestError) {
      showError(requestError)
    }
  }

  async function guestAction(guestId, verb) {
    setGuestActionId(guestId)
    try {
      await (verb === 'accept' ? liveService.acceptGuest(guestId) : liveService.rejectGuest(guestId))
      setNotice(verb === 'accept' ? 'L’invité a été accepté.' : 'La demande a été refusée.')
      await refreshGuests()
    } catch (requestError) {
      showError(requestError)
    } finally {
      setGuestActionId('')
    }
  }

  async function regenerateLink() {
    if (!selectedId) return
    setActionId(`${selectedId}:link`)
    try {
      const result = await liveService.regenerateGuestLink(selectedId)
      if (!result?.guestLinkToken) throw new Error('Le serveur n’a pas renvoyé de nouveau lien invité.')
      setGuestLink(publicLink(result.guestLinkToken))
      setGuestLinkFor(selectedId)
      setNotice('Le lien public a été régénéré. Le précédent lien ne doit plus être partagé.')
    } catch (requestError) {
      showError(requestError)
    } finally {
      setActionId('')
    }
  }

  async function revokeLink() {
    if (!selectedId || !window.confirm('Révoquer le lien public ? Les invités ne pourront plus utiliser ce lien.')) return
    setActionId(`${selectedId}:revoke`)
    try {
      await liveService.revokeGuestLink(selectedId)
      setGuestLink('')
      setSelected((current) => current ? { ...current, guestLinkToken: null } : current)
      setNotice('Le lien public a été révoqué.')
      await loadLives()
    } catch (requestError) {
      showError(requestError)
    } finally {
      setActionId('')
    }
  }

  async function copyGuestLink() {
    try {
      await navigator.clipboard.writeText(publicGuestLink)
      setNotice('Lien copié dans le presse-papiers.')
      setError('')
    } catch (clipboardError) {
      showError(new Error(`Impossible de copier le lien depuis ce navigateur. Sélectionnez et copiez l’adresse affichée. ${clipboardError.message || ''}`))
    }
  }

  async function removeParticipant(identity) {
    if (!selectedId || !window.confirm('Retirer ce participant du live ?')) return
    setRemovingIdentity(identity)
    try {
      await liveService.removeParticipant(selectedId, identity)
      setNotice('Le participant a été retiré du live.')
      await loadDetails(selectedId)
    } catch (requestError) {
      showError(requestError)
    } finally {
      setRemovingIdentity('')
    }
  }

  const formView = <form id="live-form" className="surface-panel stack-md teacher-live-form" onSubmit={submit}>
    <div className="panel-header">
      <div>
        <p className="live-eyebrow">{editing ? 'Configuration' : 'Nouvelle session'}</p>
        <h2 className="section-title">{editing ? 'Modifier le live' : 'Programmer un live'}</h2>
        <p className="muted-text">Préparez votre prochaine classe virtuelle en quelques étapes.</p>
      </div>
      {editing && <button type="button" className="btn btn-ghost" onClick={resetForm}>Fermer</button>}
    </div>
    <div className="teacher-live-form-grid">
      <label className="live-field live-field-wide">Titre du live
        <input name="titre" value={form.titre} onChange={updateField} className="input" placeholder="Ex. Introduction à React" maxLength="150" required />
      </label>
      <label className="live-field">Formation associée
        <select name="courseId" value={form.courseId} onChange={updateField} className="select" disabled={editing}>
          <option value="">Live indépendant</option>
          {courses.map((course) => <option key={course.id} value={course.id}>{course.titre}</option>)}
        </select>
      </label>
      <label className="live-field">Participants maximum
        <input name="maxParticipants" value={form.maxParticipants} onChange={updateField} type="number" min="2" max="100" className="input" required />
      </label>
      <label className="live-field">Début
        <input name="scheduledStartAt" value={form.scheduledStartAt} onChange={updateField} type="datetime-local" className="input" required />
      </label>
      <label className="live-field">Fin
        <input name="scheduledEndAt" value={form.scheduledEndAt} onChange={updateField} type="datetime-local" className="input" required />
      </label>
      <label className="live-field live-field-wide">Description
        <textarea name="description" value={form.description} onChange={updateField} className="textarea" placeholder="Présentez les objectifs de cette session" rows="3" maxLength="2000" />
      </label>
      <fieldset className="live-access-options live-field-wide">
        <legend>Accès invités</legend>
        <label><input type="radio" name="guestAccess" value="none" checked={form.guestAccess === 'none'} onChange={updateField} disabled={!form.courseId} /><span><strong>Apprenants inscrits</strong><small>Accès via leur formation. Aucun lien invité.</small></span></label>
        <label><input type="radio" name="guestAccess" value="open" checked={form.guestAccess === 'open'} onChange={updateField} /><span><strong>Lien public direct</strong><small>Les invités peuvent rejoindre sans validation.</small></span></label>
        <label><input type="radio" name="guestAccess" value="waiting" checked={form.guestAccess === 'waiting'} onChange={updateField} /><span><strong>Salle d’attente</strong><small>Vous acceptez chaque invité avant son entrée.</small></span></label>
      </fieldset>
    </div>
    <div className="filter-toolbar">
      <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : 'Créer le live'}</button>
      {editing && <button type="button" className="btn btn-secondary" onClick={resetForm}>Annuler</button>}
    </div>
  </form>

  return <div className="stack-lg teacher-lives-page">
    <header className="teacher-lives-hero">
      <div>
        <p className="live-eyebrow">Espace enseignant</p>
        <h1 className="page-title">Classes virtuelles</h1>
        <p className="lead-text">Programmez vos cours en direct et retrouvez en un seul endroit les accès, invités et présences.</p>
      </div>
      <div className="teacher-lives-hero-actions">
        {!sessionId && <a className="btn btn-primary" href="#live-form">＋ Programmer un live</a>}
        {sessionId && <Link to="/enseignant/lives" className="btn btn-secondary">← Tous les lives</Link>}
      </div>
    </header>

    {(error || notice) && <p className={error ? 'error-message' : 'alert-banner is-success'} role={error ? 'alert' : 'status'}>{error || notice}</p>}
    {roomAccess && <LiveRoom {...roomAccess} onDisconnect={() => setRoomAccess(null)} onRemoveParticipant={removeParticipant} onEnd={() => action(roomAccess.sessionId, 'end', true)} />}
    {!sessionId && formView}

    {guestLink && !sessionId && <section className="teacher-live-link surface-panel" aria-label="Lien de suivi du live">
      <div className="teacher-live-link-icon" aria-hidden="true">↗</div>
      <div className="teacher-live-link-copy">
        <strong>Lien invité prêt à partager</strong>
        <span>Les invités utiliseront ce lien pour rejoindre la session.</span>
        <input className="input" aria-label="Lien public du live" value={guestLink} readOnly onFocus={(event) => event.target.select()} />
      </div>
      <button type="button" className="btn btn-primary" onClick={copyGuestLink}>Copier le lien</button>
      <a className="btn btn-secondary" href={guestLink} target="_blank" rel="noreferrer">Ouvrir</a>
    </section>}

    {!sessionId && <section className="teacher-live-dashboard stack-md" aria-label="Liste des lives">
      <div className="teacher-live-stats">
        {[
          { label: 'Tous les lives', value: lives.length, status: 'all' },
          { label: 'Programmés', value: lives.filter((live) => live.status === 'scheduled').length, status: 'scheduled' },
          { label: 'En direct', value: lives.filter((live) => live.status === 'live').length, status: 'live' },
          { label: 'Terminés', value: lives.filter((live) => live.status === 'ended').length, status: 'ended' },
        ].map((stat) => <button key={stat.status} type="button" className={`teacher-live-stat${filter === stat.status ? ' is-selected' : ''}`} onClick={() => setFilter(stat.status)}>
          <span>{stat.value}</span><small>{stat.label}</small>
        </button>)}
      </div>
      <div className="teacher-live-list-heading">
        <div><h2 className="section-title">Vos sessions</h2><p className="muted-text">Accédez aux détails, aux liens et au suivi de chaque live.</p></div>
        <label className="live-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Rechercher un live" aria-label="Rechercher un live" /></label>
      </div>
      <div className="teacher-live-filters" role="tablist" aria-label="Filtrer les lives">
        {filters.map((item) => <button key={item.value} type="button" role="tab" aria-selected={filter === item.value} className={filter === item.value ? 'is-selected' : ''} onClick={() => setFilter(item.value)}>{item.label}</button>)}
      </div>
      {loading ? <div className="teacher-live-card-skeleton" role="status">Chargement de vos lives…</div>
        : visibleLives.length === 0
          ? <div className="teacher-live-empty"><span aria-hidden="true">◷</span><h3>{query ? 'Aucun résultat' : 'Aucun live pour le moment'}</h3><p>{query ? 'Essayez un autre titre ou modifiez le filtre.' : 'Programmez une classe virtuelle pour la retrouver ici.'}</p>{!query && <a className="btn btn-primary" href="#live-form">Programmer un live</a>}</div>
          : <div className="teacher-live-list">{visibleLives.map((live) => {
            const busy = actionId.startsWith(`${live.id}:`)
            const sessionLink = `/enseignant/lives/${live.id}`
            return <article className="teacher-live-card" key={live.id}>
              <div className={`teacher-live-card-mark is-${live.status || 'scheduled'}`} aria-hidden="true" />
              <div className="teacher-live-card-main">
                <div className="teacher-live-card-heading">
                  <Link to={sessionLink} className="teacher-live-title">{live.titre || 'Classe virtuelle'}</Link>
                  <span className={`teacher-live-status is-${live.status || 'unknown'}`}><i aria-hidden="true" />{statusLabel(live.status)}</span>
                </div>
                <p className="teacher-live-meta">{formatDate(live.scheduledStartAt)} <span>·</span> {live.courseId ? (courses.find((course) => String(course.id) === String(live.courseId))?.titre || 'Formation associée') : 'Live indépendant'} <span>·</span> {accessLabel(live.guestAccess)}</p>
              </div>
              <div className="teacher-live-card-actions">
                {live.status === 'scheduled' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => action(live.id, 'start')}>{busy ? 'Démarrage…' : 'Démarrer'}</button>}
                {live.status === 'live' && <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => action(live.id, 'end')}>{busy ? 'Fermeture…' : 'Terminer'}</button>}
                {live.status === 'scheduled' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => editLive(live)}>Modifier</button>}
                <Link className="btn btn-secondary btn-sm" to={sessionLink}>Suivre le live</Link>
                {live.status === 'scheduled' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => action(live.id, 'cancel')}>Annuler</button>}
              </div>
            </article>
          })}</div>}
    </section>}

    {sessionId && detailLoading && <div className="teacher-live-card-skeleton" role="status">Chargement du live et de son suivi…</div>}
    {sessionId && !detailLoading && selected && <section className="stack-lg teacher-live-detail">
      <article className="teacher-live-detail-hero surface-panel">
        <div>
          <div className="teacher-live-card-heading"><span className={`teacher-live-status is-${selected.status || 'unknown'}`}><i aria-hidden="true" />{statusLabel(selected.status)}</span><span className="teacher-live-access">{accessLabel(selected.guestAccess)}</span></div>
          <h2 className="section-title">{selected.titre || 'Classe virtuelle'}</h2>
          {selected.description && <p className="muted-text">{selected.description}</p>}
          <p className="teacher-live-meta">{formatDate(selected.scheduledStartAt)} <span>·</span> {selected.courseId ? (courses.find((course) => String(course.id) === String(selected.courseId))?.titre || 'Formation associée') : 'Live indépendant'} <span>·</span> {selected.maxParticipants || '—'} places maximum</p>
        </div>
        <div className="teacher-live-card-actions">
          {selected.status === 'scheduled' && <button type="button" className="btn btn-primary" disabled={Boolean(actionId)} onClick={() => action(selected.id, 'start')}>{actionId ? 'Démarrage…' : 'Démarrer le live'}</button>}
          {selected.status === 'live' && <button type="button" className="btn btn-danger" disabled={Boolean(actionId)} onClick={() => action(selected.id, 'end')}>{actionId ? 'Fermeture…' : 'Terminer le live'}</button>}
          {selected.status === 'scheduled' && <button type="button" className="btn btn-secondary" onClick={() => editLive(selected)}>Modifier</button>}
          {selected.status === 'scheduled' && <button type="button" className="btn btn-ghost" disabled={Boolean(actionId)} onClick={() => action(selected.id, 'cancel')}>Annuler</button>}
        </div>
      </article>

      {editing && formView}

      {selected.guestAccess !== 'none' && <section className="teacher-live-link surface-panel" aria-label="Gestion du lien invité">
        <div className="teacher-live-link-icon" aria-hidden="true">↗</div>
        <div className="teacher-live-link-copy">
          <strong>Lien d’accès invité</strong>
          <span>{publicGuestLink ? 'Partagez ce lien avec les invités de votre cours.' : 'Aucun lien actif disponible. Générez-en un pour inviter des participants.'}</span>
          {publicGuestLink && <input className="input" aria-label="Lien public du live" value={publicGuestLink} readOnly onFocus={(event) => event.target.select()} />}
        </div>
        {publicGuestLink && <button type="button" className="btn btn-primary" onClick={copyGuestLink}>Copier</button>}
        {selected.status !== 'ended' && selected.status !== 'cancelled' && <>
          <button type="button" className="btn btn-secondary" disabled={Boolean(actionId)} onClick={regenerateLink}>{actionId.endsWith(':link') ? 'Génération…' : 'Régénérer'}</button>
          {publicGuestLink && <button type="button" className="btn btn-ghost" disabled={Boolean(actionId)} onClick={revokeLink}>Révoquer</button>}
        </>}
      </section>}

      <div className="teacher-live-followup-grid">
        <section className="surface-panel stack-md">
          <div className="panel-header"><div><h3 className="card-title">Invités et demandes</h3><p className="muted-text">{pendingGuests.length} demande(s) en attente · {guests.length} invité(s) au total</p></div><button type="button" className="btn btn-ghost btn-sm" onClick={refreshGuests}>Actualiser</button></div>
          {followupErrors.guests && <p className="error-message" role="alert">{followupErrors.guests}</p>}
          {guests.length === 0 ? <p className="teacher-live-empty-inline">Aucun invité ou demande pour le moment.</p> : guests.map((guest) => <div className="teacher-live-followup-row" key={guest.id}>
            <div className="teacher-live-person-avatar" aria-hidden="true">{(guest.name || guest.email || '?').slice(0, 1).toUpperCase()}</div>
            <div className="teacher-live-person-info"><strong>{guest.name || 'Invité'}</strong><span>{guest.email || 'Adresse e-mail indisponible'} · {guest.status || 'Statut indisponible'}</span></div>
            {guest.status === 'pending' && <div className="teacher-live-card-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={guestActionId === guest.id} onClick={() => guestAction(guest.id, 'accept')}>{guestActionId === guest.id ? 'Traitement…' : 'Accepter'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={guestActionId === guest.id} onClick={() => guestAction(guest.id, 'reject')}>Refuser</button>
            </div>}
          </div>)}
        </section>
        <section className="surface-panel stack-md">
          <div className="panel-header"><div><h3 className="card-title">Participants</h3><p className="muted-text">{followupErrors.participants ? 'Liste momentanément indisponible' : `${participants.length} connecté(s) actuellement`}</p></div><button type="button" className="btn btn-ghost btn-sm" onClick={() => loadDetails(selected.id)}>Actualiser</button></div>
          {followupErrors.participants && <p className="error-message" role="alert">{followupErrors.participants}</p>}
          {!followupErrors.participants && participants.length === 0 ? <p className="teacher-live-empty-inline">Les participants connectés apparaîtront ici pendant le live.</p> : participants.map((participant) => <div className="teacher-live-followup-row" key={participant.identity}>
            <div className="teacher-live-person-avatar" aria-hidden="true">{(participant.name || participant.identity || '?').slice(0, 1).toUpperCase()}</div>
            <div className="teacher-live-person-info"><strong>{participant.name || participant.identity || 'Participant'}</strong><span>{participant.role || 'Participant'}</span></div>
            <button type="button" className="btn btn-ghost btn-sm" disabled={removingIdentity === participant.identity} onClick={() => removeParticipant(participant.identity)}>{removingIdentity === participant.identity ? 'Retrait…' : 'Retirer'}</button>
          </div>)}
        </section>
        <section className="surface-panel stack-md teacher-live-attendance">
          <div className="panel-header"><div><h3 className="card-title">Suivi des présences</h3><p className="muted-text">{attendance.length} entrée(s) retournée(s) par le serveur</p></div></div>
          {followupErrors.attendance && <p className="error-message" role="alert">{followupErrors.attendance}</p>}
          {attendance.length === 0 ? <p className="teacher-live-empty-inline">Aucune présence enregistrée par le serveur pour le moment.</p> : attendance.map((presence) => <div className="teacher-live-followup-row" key={presence.id || `${presence.identity}-${presence.joinedAt}`}>
            <div className="teacher-live-person-info"><strong>{presence.participantName || presence.name || presence.identity || 'Participant'}</strong><span>{presence.joinedAt ? `Arrivée : ${formatDate(presence.joinedAt)}` : 'Heure d’arrivée non fournie'}{presence.leftAt ? ` · Départ : ${formatDate(presence.leftAt)}` : ''}{presence.duration ? ` · Durée : ${presence.duration}` : ''}</span></div>
          </div>)}
        </section>
      </div>
    </section>}
  </div>
}

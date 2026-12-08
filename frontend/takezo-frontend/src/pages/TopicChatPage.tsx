import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useTopicChat } from '../hooks/useTopicChat'
import { useTopicArtifacts } from '../hooks/useTopicArtifacts'
import { ArtifactsPanel } from '../layout/ArtifactsPanel'
import { ArrowLeftIcon, CheckIcon } from '../layout/Icons'
import { Article } from './Article'
import { TypedArticle } from './TypedArticle'

const PANEL_KEY = 'takezo.materialsPanel'

// Ekran celowo bez naglowka aplikacji i bez nawigacji - zostaje rozmowa,
// materialy od agenta po prawej, jedno wyjscie w lewym gornym rogu.
export function TopicChatPage() {
  const { user, loading } = useAuth()
  const params = useParams()
  const topicId = Number(params.topicId)
  const projectId = Number(params.projectId)
  const { topic, messages, sending, error, send, markDone } = useTopicChat(topicId)
  const { artifacts, addArtifact } = useTopicArtifacts(topicId)
  const [draft, setDraft] = useState('')
  // Indeks, od ktorego wiadomosci sa "swieze" i maja sie wypisywac literka po
  // literce; -1 oznacza, ze w tej sesji nic jeszcze nie przyszlo.
  const [freshFrom, setFreshFrom] = useState(-1)
  // Wybor zostaje na kolejne wejscia - panel bywa zbedny przy samym czytaniu.
  const [panelOpen, setPanelOpen] = useState(
    () => localStorage.getItem(PANEL_KEY) !== 'closed',
  )

  function togglePanel() {
    const next = !panelOpen
    setPanelOpen(next)
    localStorage.setItem(PANEL_KEY, next ? 'open' : 'closed')
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (text === '' || sending) {
      return
    }
    setDraft('')
    const before = messages.length
    const artifact = await send(text)
    // Animujemy tylko to, co przyszlo w tej sesji - historia ma byc od razu.
    setFreshFrom(before)
    if (artifact !== null) {
      addArtifact(artifact)
    }
  }

  if (loading) {
    return <p className="center-note">Ładowanie…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className={panelOpen ? 'solo-split' : 'solo-split solo-split--solo'}>
      <div className="solo">
        <div className="solo__bar">
          <Link to={`/projects/${projectId}`} className="solo__back">
            <ArrowLeftIcon />
            {topic?.projectName ?? 'Wróć'}
          </Link>

          <span className="solo__title">{topic?.name ?? ''}</span>

          {topic?.status === 'DONE' ? (
            <span className="status status--done">
              <CheckIcon size={13} />
              Zrobione
            </span>
          ) : (
            <button type="button" className="solo__done" onClick={markDone}>
              <CheckIcon size={14} />
              Oznacz jako zrobione
            </button>
          )}

          <button
            type="button"
            className="solo__done"
            onClick={togglePanel}
            aria-expanded={panelOpen}
          >
            {panelOpen ? 'Ukryj materiały' : `Materiały${artifacts.length > 0 ? ` (${artifacts.length})` : ''}`}
          </button>
        </div>

        <div className="solo__log">
          <div className="solo__inner">
            {messages.length === 0 && (
              <p className="dim" style={{ textAlign: 'center', padding: '48px 0' }}>
                Zacznij rozmowę — zapytaj o ten temat albo poproś o notatkę, quiz czy zadanie.
              </p>
            )}

            {messages.map((message, index) =>
              message.role === 'USER' ? (
                <div key={message.id} className="ask-bubble">
                  {message.content}
                </div>
              ) : freshFrom >= 0 && index >= freshFrom ? (
                <TypedArticle key={message.id} content={message.content} />
              ) : (
                <Article key={message.id} content={message.content} />
              ),
            )}

            {sending && <p className="dim">Takezo pisze…</p>}
            {error && <p className="error">{error}</p>}
          </div>
        </div>

        <form className="solo__composer" onSubmit={handleSend}>
          <div className="solo__inner composer__row">
            <label className="sr-only" htmlFor="wiadomosc">
              Twoja wiadomość
            </label>
            <textarea
              id="wiadomosc"
              className="textarea"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Zapytaj o ten temat albo poproś o notatkę, quiz czy zadanie…"
            />
            <button type="submit" className="btn btn--primary" disabled={sending}>
              {sending ? 'Wysyłam…' : 'Wyślij'}
            </button>
          </div>
        </form>
      </div>

      {panelOpen && (
        <ArtifactsPanel
          artifacts={artifacts}
          basePath={`/projects/${projectId}/topics/${topicId}`}
        />
      )}
    </div>
  )
}

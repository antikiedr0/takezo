import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { useKnowledge } from '../hooks/useKnowledge'
import { useProject } from '../hooks/useProject'
import { useSources } from '../hooks/useSources'
import { ArrowLeftIcon, CheckIcon, PlusIcon } from '../layout/Icons'
import type { Source } from '../types'
import { KnowledgeSection } from './KnowledgeSection'

type Tab = 'zrodla' | 'wiedza' | 'agent' | 'kurs'

const TABS: { id: Tab; label: string }[] = [
  { id: 'zrodla', label: 'Źródła' },
  { id: 'wiedza', label: 'Baza wiedzy' },
  { id: 'agent', label: 'Agent' },
  { id: 'kurs', label: 'Kurs' },
]

type Note = { kind: 'ok' | 'err'; text: string } | null

function message(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Coś poszło nie tak'
}

function note(value: Note) {
  if (!value) {
    return null
  }
  if (value.kind === 'err') {
    return <p className="error">{value.text}</p>
  }
  return (
    <p className="saved">
      <CheckIcon size={14} />
      {value.text}
    </p>
  )
}

export function CourseSettings() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const navigate = useNavigate()
  const { project, error, saveSettings, archiveProject, deleteProject } = useProject(projectId)
  const sources = useSources(projectId)
  const knowledge = useKnowledge(projectId)

  const [tab, setTab] = useState<Tab>('zrodla')

  // Zrodla: jeden formularz obsluguje dodawanie i edycje.
  const [sourceForm, setSourceForm] = useState<{ id: number | null } | null>(null)
  const [sourceTitle, setSourceTitle] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [sourceNote, setSourceNote] = useState('')
  const [sourceMsg, setSourceMsg] = useState<Note>(null)

  const [instructions, setInstructions] = useState<string | null>(null)
  const [agentMsg, setAgentMsg] = useState<Note>(null)
  const [savingAgent, setSavingAgent] = useState(false)

  const [name, setName] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)
  const [courseMsg, setCourseMsg] = useState<Note>(null)
  const [savingCourse, setSavingCourse] = useState(false)
  const [confirmName, setConfirmName] = useState('')
  const [removing, setRemoving] = useState(false)

  if (error) {
    return (
      <section className="gh">
        <p className="error">{error}</p>
      </section>
    )
  }

  if (!project) {
    return <p className="center-note">Ładowanie…</p>
  }

  // Pola formularzy startuja od wartosci z serwera, ale po pierwszej edycji
  // zrodlem prawdy jest to, co wpisal user - stad ?? zamiast useEffect.
  const instructionsValue = instructions ?? project.agentInstructions ?? ''
  const nameValue = name ?? project.name
  const descriptionValue = description ?? project.description ?? ''

  function startAddSource() {
    setSourceForm({ id: null })
    setSourceTitle('')
    setSourceUrl('')
    setSourceNote('')
    setSourceMsg(null)
  }

  function startEditSource(source: Source) {
    setSourceForm({ id: source.id })
    setSourceTitle(source.title)
    setSourceUrl(source.url)
    setSourceNote(source.note ?? '')
    setSourceMsg(null)
  }

  async function submitSource(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = {
      title: sourceTitle.trim(),
      url: sourceUrl.trim(),
      note: sourceNote.trim() === '' ? null : sourceNote.trim(),
    }
    if (input.title === '' || input.url === '') {
      return
    }
    try {
      if (sourceForm?.id == null) {
        await sources.addSource(input)
      } else {
        await sources.updateSource(sourceForm.id, input)
      }
      setSourceForm(null)
      setSourceMsg({ kind: 'ok', text: 'Zapisane' })
    } catch (err) {
      setSourceMsg({ kind: 'err', text: message(err) })
    }
  }

  async function submitAgent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingAgent(true)
    setAgentMsg(null)
    try {
      const trimmed = instructionsValue.trim()
      await saveSettings({ agentInstructions: trimmed === '' ? null : trimmed })
      setAgentMsg({ kind: 'ok', text: 'Instrukcje zapisane' })
    } catch (err) {
      setAgentMsg({ kind: 'err', text: message(err) })
    } finally {
      setSavingAgent(false)
    }
  }

  async function submitCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingCourse(true)
    setCourseMsg(null)
    try {
      await saveSettings({
        name: nameValue.trim(),
        description: descriptionValue.trim() === '' ? null : descriptionValue.trim(),
      })
      setCourseMsg({ kind: 'ok', text: 'Zapisane' })
    } catch (err) {
      setCourseMsg({ kind: 'err', text: message(err) })
    } finally {
      setSavingCourse(false)
    }
  }

  async function handleArchive() {
    setCourseMsg(null)
    try {
      await archiveProject()
      navigate('/projects')
    } catch (err) {
      setCourseMsg({ kind: 'err', text: message(err) })
    }
  }

  async function handleDelete() {
    setRemoving(true)
    setCourseMsg(null)
    try {
      await deleteProject()
      navigate('/projects')
    } catch (err) {
      setCourseMsg({ kind: 'err', text: message(err) })
      setRemoving(false)
    }
  }

  const sourceFormNode = (
    <form className="knowledge-form" onSubmit={submitSource}>
      <div className="field">
        <label htmlFor="zrodlo-tytul">Tytuł</label>
        <input
          id="zrodlo-tytul"
          className="input"
          value={sourceTitle}
          onChange={(event) => setSourceTitle(event.target.value)}
          placeholder="Np. Dokumentacja Pythona — rozdział o generatorach"
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor="zrodlo-url">Adres</label>
        <input
          id="zrodlo-url"
          className="input"
          type="url"
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          placeholder="https://…"
        />
      </div>
      <div className="field">
        <label htmlFor="zrodlo-notka">Notka (opcjonalnie)</label>
        <input
          id="zrodlo-notka"
          className="input"
          value={sourceNote}
          onChange={(event) => setSourceNote(event.target.value)}
          placeholder="Czego szukać w tym źródle"
        />
      </div>
      <div style={{ display: 'flex', gap: '10px' }}>
        <button type="submit" className="btn btn--primary">
          {sourceForm?.id == null ? 'Dodaj' : 'Zapisz'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setSourceForm(null)}>
          Anuluj
        </button>
      </div>
    </form>
  )

  return (
    <section className="gh">
      <Link
        to={`/projects/${projectId}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          minHeight: '36px',
          fontSize: '14px',
          textDecoration: 'none',
        }}
      >
        <ArrowLeftIcon />
        {project.name}
      </Link>

      <h2 className="gh__title">Ustawienia kursu</h2>

      <div className="gh__layout">
        <nav className="gh__nav" aria-label="Sekcje ustawień kursu">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'gh__nav-item gh__nav-item--active' : 'gh__nav-item'}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="gh__content">
          {tab === 'zrodla' && (
            <div className="gh__box">
              <div className="gh__box-head">Źródła kursu</div>
              <div className="gh__box-body">
                <p className="dim">
                  Odnośniki do dokumentacji, kursów i książek. Agent może Cię do nich odesłać,
                  ale ich nie czyta — treść do nauki wklejaj w Bazie wiedzy.
                </p>

                {sources.error && <p className="error">{sources.error}</p>}
                {note(sourceMsg)}

                <ul className="list">
                  {sources.sources.map((source) =>
                    sourceForm?.id === source.id ? (
                      <li key={source.id}>{sourceFormNode}</li>
                    ) : (
                      <li key={source.id} className="source-entry">
                        <div className="row-between" style={{ gap: '12px' }}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="source-entry__title"
                          >
                            {source.title}
                          </a>
                          <span style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn--ghost"
                              onClick={() => startEditSource(source)}
                            >
                              Edytuj
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost"
                              onClick={() => sources.removeSource(source.id)}
                            >
                              Usuń
                            </button>
                          </span>
                        </div>
                        <span className="dim" style={{ fontSize: '13px', overflowWrap: 'anywhere' }}>
                          {source.url}
                        </span>
                        {source.note && <p className="knowledge-entry__body">{source.note}</p>}
                      </li>
                    ),
                  )}

                  {sourceForm?.id === null && <li>{sourceFormNode}</li>}

                  {sourceForm === null && (
                    <li>
                      <button type="button" className="btn btn--dashed" onClick={startAddSource}>
                        <PlusIcon />
                        Dodaj źródło
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {tab === 'wiedza' && (
            <div className="gh__box">
              <div className="gh__box-head">Baza wiedzy</div>
              <div className="gh__box-body">
                <KnowledgeSection
                  entries={knowledge.entries}
                  error={knowledge.error}
                  addEntry={knowledge.addEntry}
                  updateEntry={knowledge.updateEntry}
                  removeEntry={knowledge.removeEntry}
                />
              </div>
            </div>
          )}

          {tab === 'agent' && (
            <form className="gh__box" onSubmit={submitAgent}>
              <div className="gh__box-head">Instrukcje dla agenta</div>
              <div className="gh__box-body">
                <div className="field">
                  <label htmlFor="instrukcje">Jak agent ma się zachowywać w tym kursie</label>
                  <textarea
                    id="instrukcje"
                    className="textarea"
                    rows={8}
                    maxLength={2000}
                    value={instructionsValue}
                    onChange={(event) => setInstructions(event.target.value)}
                    placeholder="Np. Tłumacz na przykładach z Pythona. Nie używaj analogii do kuchni. Pisz krótko."
                  />
                  <span className="dim">
                    Działa w rozmowie o rozdziałach, przy generowaniu notatek, quizów i zadań oraz
                    przy aktualizacji kursu. Format odpowiedzi (Markdown, struktura quizów) zostaje
                    narzucony przez aplikację — tego instrukcje nie zmieniają.
                  </span>
                </div>
                {note(agentMsg)}
              </div>
              <div className="gh__box-foot">
                <button type="submit" className="btn btn--primary" disabled={savingAgent}>
                  {savingAgent ? 'Zapisuję…' : 'Zapisz instrukcje'}
                </button>
              </div>
            </form>
          )}

          {tab === 'kurs' && (
            <>
              <form className="gh__box" onSubmit={submitCourse}>
                <div className="gh__box-head">Nazwa i opis</div>
                <div className="gh__box-body">
                  <div className="field">
                    <label htmlFor="kurs-nazwa">Nazwa kursu</label>
                    <input
                      id="kurs-nazwa"
                      className="input"
                      value={nameValue}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="kurs-opis">Opis</label>
                    <textarea
                      id="kurs-opis"
                      className="textarea"
                      rows={3}
                      maxLength={500}
                      value={descriptionValue}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </div>
                  {note(courseMsg)}
                </div>
                <div className="gh__box-foot">
                  <button type="submit" className="btn btn--primary" disabled={savingCourse}>
                    {savingCourse ? 'Zapisuję…' : 'Zapisz zmiany'}
                  </button>
                </div>
              </form>

              <div className="gh__box">
                <div className="gh__box-head">Archiwum</div>
                <div className="gh__box-body">
                  <p className="dim">
                    Kurs zniknie z listy projektów, ale nic nie ginie — wrócisz do niego z sekcji
                    „Archiwum" na liście projektów.
                  </p>
                </div>
                <div className="gh__box-foot">
                  <button type="button" className="btn btn--ghost" onClick={handleArchive}>
                    Zarchiwizuj kurs
                  </button>
                </div>
              </div>

              <div className="gh__box gh__box--danger">
                <div className="gh__box-head">Usuń kurs na zawsze</div>
                <div className="gh__box-body">
                  <p className="dim">
                    Razem z kursem przepadną wszystkie rozdziały, rozmowy, notatki, quizy,
                    zadania, źródła i baza wiedzy. Tego nie da się odwrócić.
                  </p>
                  <div className="field">
                    <label htmlFor="potwierdz">
                      Wpisz „{project.name}", żeby potwierdzić
                    </label>
                    <input
                      id="potwierdz"
                      className="input"
                      value={confirmName}
                      onChange={(event) => setConfirmName(event.target.value)}
                      autoComplete="off"
                    />
                  </div>
                </div>
                <div className="gh__box-foot">
                  <button
                    type="button"
                    className="btn btn--danger"
                    onClick={handleDelete}
                    disabled={removing || confirmName !== project.name}
                  >
                    {removing ? 'Usuwam…' : 'Usuń kurs'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

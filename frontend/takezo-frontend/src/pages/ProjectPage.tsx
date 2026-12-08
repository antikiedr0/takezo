import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useProject } from '../hooks/useProject'
import type { Topic } from '../types'

const STATUS_LABEL: Record<Topic['status'], string> = {
  DONE: 'Zrobione',
  IN_PROGRESS: 'W toku',
  TODO: 'Do zrobienia',
}

export function ProjectPage() {
  const params = useParams()
  const projectId = Number(params.projectId)
  const { project, error, addTopic, refreshCourse } = useProject(projectId)
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed === '') {
      return
    }
    await addTopic(trimmed)
    setName('')
    setAdding(false)
  }

  async function handleRefreshCourse() {
    setUpdating(true)
    setNote(null)
    try {
      const added = await refreshCourse()
      setNote(
        added === 0
          ? 'Kurs pokrywa już całą bazę wiedzy — nic nie doszło.'
          : `Agent dopisał ${added} ${added === 1 ? 'rozdział' : 'rozdziały'} na końcu listy.`,
      )
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Nie udało się zaktualizować kursu')
    } finally {
      setUpdating(false)
    }
  }

  if (error) {
    return (
      <main className="main-content">
        <p className="error">{error}</p>
      </main>
    )
  }

  if (!project) {
    return (
      <main className="main-content">
        <p className="dim">Ładowanie kursu…</p>
      </main>
    )
  }

  const done = project.topics.filter((topic) => topic.status === 'DONE').length
  const pct = project.topics.length > 0 ? Math.round((done / project.topics.length) * 100) : 0
  const left = project.topics.length - done

  return (
    <main className="main-content">
      <Link to="/projects" className="back-link">
        ← Wszystkie kursy
      </Link>

      <div className="page-head page-head--course">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="muted">{project.description}</p>}
        </div>
        <div className="page-head__actions">
          <Link to={`/projects/${projectId}/settings`} className="btn btn--ghost">
            Ustawienia kursu
          </Link>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleRefreshCourse}
            disabled={updating}
          >
            {updating ? 'Agent czyta bazę wiedzy…' : 'Zaktualizuj kurs'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setAdding(true)}>
            + Dodaj rozdział
          </button>
        </div>
      </div>

      {note && <p className="saved" style={{ marginBottom: '14px' }}>{note}</p>}

      <div className="summary">
        <span className="summary__pct">{pct}%</span>
        <div className="summary__rest">
          <span className="course-row__track">
            <span className="course-row__fill" style={{ width: `${pct}%` }} />
          </span>
          <span className="dim">
            {left === 0
              ? `Kurs domknięty — wszystkie ${project.topics.length} rozdziały zrobione.`
              : `${done} z ${project.topics.length} rozdziałów · ${left === 1 ? 'został 1' : `zostały ${left}`}`}
          </span>
        </div>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="chapter-form">
          <label className="sr-only" htmlFor="nazwa-rozdzialu">
            Nazwa rozdziału
          </label>
          <input
            id="nazwa-rozdzialu"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Np. useEffect i efekty uboczne"
            autoFocus
          />
          <button type="submit" className="btn btn--primary">
            Dodaj
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setAdding(false)}>
            Anuluj
          </button>
        </form>
      )}

      <div className="chapters">
        {project.topics.map((topic) => (
          <Link
            key={topic.id}
            to={`/projects/${project.id}/topics/${topic.id}`}
            className={
              topic.status === 'IN_PROGRESS' ? 'chapter chapter--current' : 'chapter'
            }
          >
            <span
              className={
                topic.status === 'TODO' ? 'chapter__status chapter__status--todo' : 'chapter__status'
              }
            >
              {STATUS_LABEL[topic.status]}
            </span>
            <span
              className={
                topic.status === 'DONE' ? 'chapter__name chapter__name--done' : 'chapter__name'
              }
            >
              {topic.name}
            </span>
            <span className="chapter__open">
              {topic.status === 'IN_PROGRESS' ? 'Otwórz czat →' : 'Otwórz →'}
            </span>
          </Link>
        ))}

        <button type="button" className="btn btn--dashed" onClick={() => setAdding(true)}>
          + Dodaj kolejny rozdział
        </button>
      </div>
    </main>
  )
}

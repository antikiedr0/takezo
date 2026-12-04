import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useProjects } from '../hooks/useProjects'
import type { ProjectSummary } from '../types'

const STALE_DAYS = 30
const COLLAPSED_LIMIT = 5

type GroupId = 'active' | 'stale' | 'done' | 'archived'

const GROUP_LABEL: Record<GroupId, string> = {
  active: 'W toku',
  stale: 'Dawno nie otwierane',
  done: 'Domknięte',
  archived: 'Archiwum',
}

type Sort = 'opened' | 'name' | 'progress'

const SORT_LABEL: Record<Sort, string> = {
  opened: 'ostatnio otwarte',
  name: 'nazwa',
  progress: 'postęp',
}

const SORT_ORDER: Sort[] = ['opened', 'name', 'progress']

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
}

function sinceLabel(iso: string): string {
  const days = daysSince(iso)
  if (days <= 0) return 'dziś'
  if (days === 1) return 'wczoraj'
  if (days < 14) return `${days} dni`
  if (days < 60) return `${Math.floor(days / 7)} tyg.`
  return `${Math.floor(days / 30)} mies.`
}

function progressPct(project: ProjectSummary): number {
  return project.topicCount > 0
    ? Math.round((project.doneTopicCount / project.topicCount) * 100)
    : 0
}

function groupOf(project: ProjectSummary): GroupId {
  if (project.archivedAt !== null) return 'archived'
  if (project.topicCount > 0 && project.doneTopicCount === project.topicCount) return 'done'
  if (daysSince(project.lastOpenedAt) >= STALE_DAYS) return 'stale'
  return 'active'
}

// Pusty wpis w panelu "Nowy kurs" powstaje osobnym ekranem, wiec tutaj tylko
// szukanie, grupowanie i sortowanie - nic nie zmienia danych.
function matches(project: ProjectSummary, query: string): boolean {
  if (query === '') {
    return true
  }
  const needle = query.toLowerCase()
  return (
    project.name.toLowerCase().includes(needle) ||
    (project.description ?? '').toLowerCase().includes(needle) ||
    project.topicNames.some((name) => name.toLowerCase().includes(needle))
  )
}

export function ProjectsPage() {
  const { projects, archived, error, generateProject, restoreProject } = useProjects()
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')
  const [creating, setCreating] = useState(false)
  const [working, setWorking] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('opened')
  const [collapsed, setCollapsed] = useState<GroupId[]>(['done', 'archived'])
  const [expanded, setExpanded] = useState<GroupId[]>([])

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = prompt.trim()
    if (trimmed.length < 3 || working) {
      return
    }
    setWorking(true)
    setNote(null)
    try {
      const data = await generateProject(trimmed)
      setPrompt('')
      setCreating(false)
      if (data.generated) {
        navigate(`/projects/${data.project.id}`)
      } else {
        setNote('Kurs założony, ale nie udało się wygenerować planu — rozdziały dodaj sam.')
      }
    } catch {
      setNote('Nie udało się założyć kursu')
    } finally {
      setWorking(false)
    }
  }

  function toggleGroup(id: GroupId) {
    setCollapsed((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  const all = [...(projects ?? []), ...archived]
  const found = all.filter((project) => matches(project, query))

  const sorted = [...found].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'pl')
    if (sort === 'progress') return progressPct(b) - progressPct(a)
    return new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
  })

  const groups = (['active', 'stale', 'done', 'archived'] as GroupId[]).map((id) => ({
    id,
    rows: sorted.filter((project) => groupOf(project) === id),
  }))

  return (
    <main className="main-content">
      <div className="page-head">
        <h1>Kursy</h1>
        <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
          Nowy kurs
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {note && <p className="saved" style={{ marginBottom: '14px' }}>{note}</p>}

      {working && <CourseSkeleton prompt={prompt} />}

      {creating && !working && (
        <form onSubmit={handleCreate} className="ask">
          <label htmlFor="czego-sie-uczysz" className="ask__label">
            Czego chcesz się nauczyć?
          </label>
          <p className="dim">
            Napisz zwykłym zdaniem. Z tego powstanie kurs: tytuł, rozdziały i pierwsze cele.
          </p>
          <textarea
            id="czego-sie-uczysz"
            className="textarea"
            rows={2}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Np. Chcę ogarnąć Reacta na tyle, żeby napisać panel z wykresami"
            autoFocus
          />
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" className="btn btn--primary">
              Załóż kurs
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setCreating(false)}>
              Anuluj
            </button>
          </div>
        </form>
      )}

      <div className="courses__tools">
        <label className="sr-only" htmlFor="szukaj-kursu">
          Szukaj kursu
        </label>
        <input
          id="szukaj-kursu"
          className="courses__search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="⌕  Szukaj kursu albo rozdziału…"
        />
        <span>
          Grupuj: <strong style={{ fontWeight: 400, color: 'var(--text-h)' }}>status</strong>
        </span>
        <button
          type="button"
          className="courses__toggle"
          onClick={() =>
            setSort(SORT_ORDER[(SORT_ORDER.indexOf(sort) + 1) % SORT_ORDER.length])
          }
        >
          Sortuj: <strong>{SORT_LABEL[sort]}</strong>
        </button>
        <span className="dim">
          {query === ''
            ? `${all.length} ${all.length === 1 ? 'kurs' : 'kursów'}`
            : `${found.length} z ${all.length}`}
        </span>
      </div>

      <div className="courses__head">
        <span>Kurs</span>
        <span>Postęp</span>
        <span style={{ textAlign: 'right' }}>Rozdziały</span>
        <span style={{ textAlign: 'right' }}>Ostatnio</span>
      </div>

      {groups.map(({ id, rows }) => {
        if (rows.length === 0) {
          return null
        }
        const isCollapsed = collapsed.includes(id)
        const showAll = expanded.includes(id)
        const visible = showAll ? rows : rows.slice(0, COLLAPSED_LIMIT)
        const hidden = rows.length - visible.length

        return (
          <section key={id}>
            <button type="button" className="courses__group" onClick={() => toggleGroup(id)}>
              {isCollapsed ? '▸' : '▾'} {GROUP_LABEL[id]} <span>· {rows.length}</span>
            </button>

            {!isCollapsed &&
              visible.map((project) => {
                const pct = progressPct(project)
                return (
                  <div key={project.id} className={`course-row course-row--${id}`}>
                    {id === 'archived' ? (
                      <>
                        <span className="course-row__name">{project.name}</span>
                        <span />
                        <span />
                        <button
                          type="button"
                          className="btn btn--ghost"
                          style={{ justifySelf: 'end' }}
                          onClick={() => restoreProject(project.id)}
                        >
                          Przywróć
                        </button>
                      </>
                    ) : (
                      <>
                        <Link to={`/projects/${project.id}`} className="course-row__name">
                          {project.name}
                        </Link>
                        <span className="course-row__progress">
                          <span className="course-row__track">
                            <span className="course-row__fill" style={{ width: `${pct}%` }} />
                          </span>
                          <span className="course-row__meta">{pct}%</span>
                        </span>
                        <span className="course-row__meta">
                          {project.doneTopicCount} z {project.topicCount}
                        </span>
                        <span className="course-row__meta">
                          {sinceLabel(project.lastOpenedAt)}
                        </span>
                      </>
                    )}
                  </div>
                )
              })}

            {!isCollapsed && hidden > 0 && (
              <button
                type="button"
                className="btn btn--dashed"
                style={{ paddingLeft: '11px' }}
                onClick={() => setExpanded((current) => [...current, id])}
              >
                … {hidden} więcej
              </button>
            )}
          </section>
        )
      })}

      {all.length === 0 && (
        <p className="muted" style={{ marginTop: '18px' }}>
          Nie masz jeszcze żadnego kursu. Zacznij od tego, czego uczysz się teraz.
        </p>
      )}

      {all.length > 0 && found.length === 0 && (
        <p className="muted" style={{ marginTop: '18px' }}>
          Nic nie pasuje do „{query}".
        </p>
      )}
    </main>
  )
}

// Zarys kursu w miejscu formularza, dopoki agent uklada plan. Celowo nie udaje
// etapow postepu - backend to jedno zadanie, ktore nic po drodze nie raportuje.
function CourseSkeleton({ prompt }: { prompt: string }) {
  return (
    <div className="skeleton" aria-live="polite" aria-busy="true">
      <p className="dim">Układam kurs z: „{prompt}"</p>

      <span className="skeleton__line skeleton__line--title" />

      <span className="dim">Rozdziały</span>
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          key={index}
          className="skeleton__line"
          style={{ width: `${90 - index * 9}%`, animationDelay: `${index * 0.12}s` }}
        />
      ))}

      <span className="dim" style={{ marginTop: '6px' }}>
        Cele na dziś
      </span>
      {[0, 1].map((index) => (
        <span
          key={index}
          className="skeleton__line"
          style={{ width: `${70 - index * 14}%`, animationDelay: `${(index + 5) * 0.12}s` }}
        />
      ))}
    </div>
  )
}

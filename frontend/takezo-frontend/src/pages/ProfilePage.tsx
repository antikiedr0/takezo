import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useStats } from '../stats/StatsContext'
import { useProjects } from '../hooks/useProjects'
import { Avatar } from '../layout/Avatar'
import { AccountSettings } from './AccountSettings'

export function ProfilePage() {
  const { user, logout } = useAuth()
  const { stats } = useStats()
  const { projects } = useProjects()

  if (!stats) {
    return (
      <main className="main-content">
        <p className="dim">Ładowanie profilu…</p>
      </main>
    )
  }

  const target = stats.totalXp + stats.xpToNextLevel
  const pct = target > 0 ? Math.round((stats.totalXp / target) * 100) : 0
  const maxBar = Math.max(1, ...stats.last7Days.map((day) => day.doneGoals))

  return (
    <main className="main-content">
      <div className="profile__head">
        <Avatar name={user?.name ?? ''} avatarUrl={user?.avatarUrl ?? null} size={56} />
        <div style={{ flex: '999 1 200px', minWidth: 0 }}>
          <h1>{user?.name}</h1>
          <p className="muted">{user?.email}</p>
        </div>
        <button type="button" className="btn btn--ghost" onClick={logout}>
          Wyloguj się
        </button>
      </div>

      <div className="stats-row">
        <span className="stat">
          <span className="stat__value">{stats.level}</span>
          <span className="dim">poziom</span>
        </span>
        <span className="stat">
          <span className="stat__value">{stats.totalXp}</span>
          <span className="dim">XP razem</span>
        </span>
        <span className="stat">
          <span className="stat__value">{stats.streak}</span>
          <span className="dim">dni serii</span>
        </span>
        <span className="stat">
          <span className="stat__value">{stats.closedDays}</span>
          <span className="dim">domknięte dni</span>
        </span>
        <span className="stat">
          <span className="stat__value">{stats.doneGoals}</span>
          <span className="dim">odhaczone cele</span>
        </span>

        <span className="stats-row__next">
          <span className="row-between">
            <span className="dim">do poziomu {stats.level + 1}</span>
            <span className="dim" style={{ color: 'var(--text-h)' }}>
              {stats.xpToNextLevel} XP
            </span>
          </span>
          <span className="course-row__track">
            <span className="course-row__fill" style={{ width: `${pct}%` }} />
          </span>
        </span>
      </div>

      <p className="artifact__label">Ostatnie 7 dni</p>

      <div className="week">
        {stats.last7Days.map((day, index) => {
          const isToday = index === stats.last7Days.length - 1
          const height = day.doneGoals === 0 ? 2 : Math.round((day.doneGoals / maxBar) * 100)
          return (
            <span key={day.day} className="week__day">
              <span
                className={isToday ? 'week__bar week__bar--today' : 'week__bar'}
                style={{ height: `${height}%` }}
                title={`${day.doneGoals} odhaczonych celów`}
              />
              <span className={isToday ? 'week__label week__label--today' : 'week__label'}>
                {isToday
                  ? 'dziś'
                  : new Date(`${day.day}T00:00:00`).toLocaleDateString('pl-PL', {
                      weekday: 'short',
                    })}
              </span>
            </span>
          )
        })}
      </div>

      <p className="artifact__label">Kursy w toku</p>

      <div className="chapters">
        {(projects ?? []).map((project) => {
          const pctProject =
            project.topicCount > 0
              ? Math.round((project.doneTopicCount / project.topicCount) * 100)
              : 0
          return (
            <Link key={project.id} to={`/projects/${project.id}`} className="chapter">
              <span className="chapter__status">
                {project.doneTopicCount} z {project.topicCount}
              </span>
              <span className="chapter__name">{project.name}</span>
              <span className="chapter__open">{pctProject}%</span>
            </Link>
          )
        })}
      </div>

      <AccountSettings />
    </main>
  )
}

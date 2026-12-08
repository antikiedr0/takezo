import { Link, NavLink, useMatch } from 'react-router'
import { useProject } from '../hooks/useProject'
import { useProjects } from '../hooks/useProjects'
import { useStats } from '../stats/StatsContext'

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'nav-item nav-item--active' : 'nav-item'

// Wewnatrz kursu pasek pokazuje jego rozdzialy zamiast listy ostatnich kursow -
// tam i tak skacze sie miedzy rozdzialami, nie miedzy kursami.
function ProjectChapters({ projectId }: { projectId: number }) {
  const { project } = useProject(projectId)

  if (!project || project.topics.length === 0) {
    return null
  }

  return (
    <>
      <p className="nav-label">Rozdziały</p>
      {project.topics.map((topic) => (
        <NavLink
          key={topic.id}
          to={`/projects/${project.id}/topics/${topic.id}`}
          className={navClass}
        >
          <span className={topic.status === 'DONE' ? 'nav-item__name nav-item__name--done' : 'nav-item__name'}>
            {topic.name}
          </span>
        </NavLink>
      ))}
    </>
  )
}

export function Sidebar() {
  const { projects } = useProjects()
  const { stats } = useStats()
  const inProject = useMatch('/projects/:projectId')
  const inSettings = useMatch('/projects/:projectId/settings')
  const projectId = Number(
    inProject?.params.projectId ?? inSettings?.params.projectId ?? Number.NaN,
  )

  const recent = (projects ?? []).slice(0, 3)

  return (
    <nav className="sidebar" aria-label="Nawigacja główna">
      <Link to="/projects" className="brand">
        Takezo
      </Link>

      <NavLink to="/projects" className={navClass} end>
        Kursy
      </NavLink>
      <NavLink to="/profile" className={navClass}>
        Profil
      </NavLink>

      {Number.isInteger(projectId) ? (
        <ProjectChapters projectId={projectId} />
      ) : (
        recent.length > 0 && (
          <>
            <p className="nav-label">Ostatnie</p>
            {recent.map((project) => (
              <NavLink key={project.id} to={`/projects/${project.id}`} className={navClass}>
                <span className="nav-item__name">{project.name}</span>
              </NavLink>
            ))}
          </>
        )
      )}

      <p className="sidebar__foot">
        poziom {stats?.level ?? 1} · {stats?.totalXp ?? 0} XP
        {(stats?.streak ?? 0) > 0 && ` · ${stats?.streak} dni serii`}
      </p>
    </nav>
  )
}

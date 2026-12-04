import { Link } from 'react-router'
import type { ArtifactSummary, ArtifactType } from '../types'
import { NoteIcon, QuizIcon, TaskIcon } from './Icons'

const LABEL: Record<ArtifactType, string> = {
  NOTE: 'Notatka',
  QUIZ: 'Quiz',
  TASK: 'Zadanie',
}

function TypeIcon({ type }: { type: ArtifactType }) {
  if (type === 'NOTE') {
    return <NoteIcon />
  }
  if (type === 'QUIZ') {
    return <QuizIcon />
  }
  return <TaskIcon />
}

type Props = {
  artifacts: ArtifactSummary[]
  basePath: string
}

export function ArtifactsPanel({ artifacts, basePath }: Props) {
  return (
    <aside className="artifacts" aria-labelledby="materialy-naglowek">
      <h2 id="materialy-naglowek">Materiały</h2>

      {artifacts.length === 0 ? (
        <p className="dim" style={{ fontSize: '13px' }}>
          Poproś Takezo w rozmowie o notatkę, quiz albo zadanie — pojawi się tutaj.
        </p>
      ) : (
        <ul className="list">
          {artifacts.map((artifact) => (
            <li key={artifact.id}>
              <Link to={`${basePath}/artifacts/${artifact.id}`} className="artifact-card">
                <span className="artifact-card__icon">
                  <TypeIcon type={artifact.type} />
                </span>
                <span className="artifact-card__text">
                  <span className="artifact-card__title">{artifact.title}</span>
                  <span className="dim">
                    {LABEL[artifact.type]}
                    {artifact.submission === null ? '' : ' · sprawdzone'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

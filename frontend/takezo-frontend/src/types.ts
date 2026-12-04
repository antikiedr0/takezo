export type TopicStatus = 'TODO' | 'IN_PROGRESS' | 'DONE'

export type Topic = {
  id: number
  name: string
  status: TopicStatus
  position: number
  completedAt: string | null
  projectId: number
}

export type ProjectSummary = {
  id: number
  name: string
  description: string | null
  lastOpenedAt: string
  archivedAt: string | null
  topicCount: number
  doneTopicCount: number
  // Do wyszukiwania na liscie kursow - szuka tez po nazwach rozdzialow.
  topicNames: string[]
}

export type Project = {
  id: number
  name: string
  description: string | null
  agentInstructions: string | null
  archivedAt: string | null
  topics: Topic[]
}

// Zrodla kursu: odnosniki, ktore agent moze polecic, ale ktorych nie czyta.
export type Source = {
  id: number
  title: string
  url: string
  note: string | null
  createdAt: string
}

export type Goal = {
  id: number
  text: string
  day: string
  doneAt: string | null
  topicId: number | null
  topic: { id: number; name: string } | null
}

export type GoalsToday = {
  day: string
  goals: Goal[]
  doneCount: number
  totalCount: number
  dayClosed: boolean
}

export type ChatMessage = {
  id: number
  role: 'USER' | 'ASSISTANT'
  content: string
  createdAt: string
}

// Zagadnienia kursu, z ktorych agent wyciaga kontekst w rozmowie i na ktorych
// opiera dopisywanie brakujacych rozdzialow.
export type KnowledgeEntry = {
  id: number
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

// Notatki, quizy i zadania, ktore agent tworzy w trakcie rozmowy o temacie.
// Ksztalt content/submission ustala agent i Express - patrz backend/agents/models.py.
export type ArtifactType = 'NOTE' | 'QUIZ' | 'TASK'

export type QuizQuestion = {
  text: string
  options: string[]
  correctIndex: number
  explanation: string
}

export type ArtifactSummary = {
  id: number
  type: ArtifactType
  title: string
  createdAt: string
  submission: unknown | null
}

export type Artifact =
  | {
      id: number
      type: 'NOTE'
      title: string
      createdAt: string
      content: { markdown: string }
      submission: null
    }
  | {
      id: number
      type: 'QUIZ'
      title: string
      createdAt: string
      content: { questions: QuizQuestion[] }
      submission: { answers: number[]; correctFlags: boolean[] } | null
    }
  | {
      id: number
      type: 'TASK'
      title: string
      createdAt: string
      content: { prompt: string }
      submission: { answer: string; correct: boolean; feedback: string } | null
    }

export type Stats = {
  totalXp: number
  level: number
  xpToNextLevel: number
  streak: number
  closedDays: number
  doneGoals: number
  last7Days: { day: string; doneGoals: number }[]
}

import type { ChatMessage } from '../generated/prisma/client.js'

// Wolanie do serwisu agenta (Python, backend/agents). Kontrakt POST
// /api/topics/:id/messages nie zmienia sie, wiec frontend zostaje bez zmian.
const AGENT_URL = process.env.AGENT_URL ?? 'http://localhost:8000'

export type RespondInput = {
  topicName: string
  projectName: string
  topicStatus: string
  history: ChatMessage[]
  userMessage: string
  // Zagadnienia kursu (KnowledgeEntry) - agent dostaje je jako kontekst rozmowy.
  knowledge: { title: string; content: string }[]
  // Zrodla kursu (Source) i wlasne instrukcje z ustawien kursu.
  sources: { title: string; url: string; note: string | null }[]
  // Materialy juz istniejace w tym rozdziale razem z trescia - bez nich agent
  // widzi tylko wlasne potwierdzenie "Dodalem zadanie ..." i nie wie, co w nim jest.
  materials: {
    type: string
    title: string
    content: unknown
    submission: unknown
  }[]
  agentInstructions: string | null
}

export type QuizQuestion = {
  text: string
  options: string[]
  correctIndex: number
  explanation: string
}

// Ksztalty tresci artefaktow sa ustalone po stronie agenta (backend/agents/models.py).
// Tutaj sa tylko po to, zeby czytanie kolumny Json z TopicArtifact nie bylo any.
export type NoteContent = { markdown: string }
export type QuizContent = { questions: QuizQuestion[] }
export type TaskContent = { prompt: string }

export type AgentArtifact =
  | { type: 'NOTE'; title: string; content: NoteContent }
  | { type: 'QUIZ'; title: string; content: QuizContent }
  | { type: 'TASK'; title: string; content: TaskContent }

export type RespondResult = {
  content: string
  // Niepuste tylko wtedy, gdy uczen poprosil w rozmowie o notatke, quiz albo zadanie.
  artifact: AgentArtifact | null
}

export async function respond(input: RespondInput): Promise<RespondResult> {
  try {
    const response = await fetch(`${AGENT_URL}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topicName: input.topicName,
        projectName: input.projectName,
        topicStatus: input.topicStatus,
        history: input.history.map((message) => ({
          role: message.role,
          content: message.content,
          createdAt: message.createdAt,
          fromTool: message.fromTool,
        })),
        userMessage: input.userMessage,
        knowledge: input.knowledge,
        sources: input.sources,
        materials: input.materials,
        agentInstructions: input.agentInstructions,
      }),
    })

    if (!response.ok) {
      throw new Error(`Agent odpowiedzial statusem ${response.status}`)
    }

    const data = (await response.json()) as {
      content: string
      artifact: AgentArtifact | null
    }
    return { content: data.content, artifact: data.artifact ?? null }
  } catch (error) {
    console.error('respond: agent niedostepny, zwracam odpowiedz zastepcza', error)
    return {
      content: `## ${input.topicName}

Agent jest chwilowo niedostępny, więc to jest **odpowiedź zastępcza**. Twoja wiadomość
zapisała się normalnie i zostanie w historii tematu — spróbuj ponownie za chwilę.`,
      artifact: null,
    }
  }
}

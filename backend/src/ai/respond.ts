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
}

export async function respond(input: RespondInput): Promise<string> {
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
        })),
        userMessage: input.userMessage,
      }),
    })

    if (!response.ok) {
      throw new Error(`Agent odpowiedzial statusem ${response.status}`)
    }

    const data = (await response.json()) as { content: string }
    return data.content
  } catch (error) {
    console.error('respond: agent niedostepny, zwracam odpowiedz zastepcza', error)
    return `## ${input.topicName}

Agent jest chwilowo niedostępny, więc to jest **odpowiedź zastępcza**. Twoja wiadomość
zapisała się normalnie i zostanie w historii tematu — spróbuj ponownie za chwilę.`
  }
}

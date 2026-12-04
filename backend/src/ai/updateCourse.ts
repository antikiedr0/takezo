// Wolanie do serwisu agenta (Python, backend/agents) przy "Zaktualizuj kurs".
// Agent zwraca TYLKO nowe rozdzialy - istniejacych nie dotykamy.
const AGENT_URL = process.env.AGENT_URL ?? 'http://localhost:8000'

export type UpdateCourseInput = {
  projectName: string
  description: string | null
  existingTopics: string[]
  knowledge: { title: string; content: string }[]
  agentInstructions: string | null
}

export async function updateCourse(input: UpdateCourseInput): Promise<string[]> {
  const response = await fetch(`${AGENT_URL}/update-course`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    throw new Error(`Agent odpowiedzial statusem ${response.status}`)
  }

  const data = (await response.json()) as { topics: string[] }
  return data.topics
}

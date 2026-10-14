// Wolanie do serwisu agenta (Python, backend/agents). Kontrakt POST
// /api/projects/generate nie zmienia sie, wiec frontend zostaje bez zmian.
const AGENT_URL = process.env.AGENT_URL ?? 'http://localhost:8000'

export type CoursePlan = {
  name: string
  description: string | null
  topics: string[]
  goals: string[]
}

export async function planCourse(
  prompt: string,
): Promise<{ plan: CoursePlan; generated: boolean }> {
  try {
    const response = await fetch(`${AGENT_URL}/plan-course`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    })

    if (!response.ok) {
      throw new Error(`Agent odpowiedzial statusem ${response.status}`)
    }

    const data = (await response.json()) as { plan: CoursePlan; generated: boolean }
    return data
  } catch (error) {
    console.error('planCourse: agent niedostepny, zwracam pusty projekt', error)
    // Agent nie dziala (nie odpalony / brak klucza) - nie blokujemy usera,
    // zakladamy pusty projekt, ktory moze uzupelnic recznie.
    const plan: CoursePlan = {
      name: prompt.trim().slice(0, 60),
      description: null,
      topics: [],
      goals: [],
    }
    return { plan, generated: false }
  }
}

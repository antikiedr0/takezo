// Wolanie do serwisu agenta (Python, backend/agents) przy klikniecu "Sprawdz"
// pod otwartym zadaniem. Quiz sprawdza sam Node - zna correctIndex z tresci.
const AGENT_URL = process.env.AGENT_URL ?? 'http://localhost:8000'

export type CheckTaskResult = {
  correct: boolean
  feedback: string
}

export async function checkTask(
  taskPrompt: string,
  userAnswer: string,
): Promise<CheckTaskResult> {
  const response = await fetch(`${AGENT_URL}/check-task`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskPrompt, userAnswer }),
  })

  if (!response.ok) {
    throw new Error(`Agent odpowiedzial statusem ${response.status}`)
  }

  return (await response.json()) as CheckTaskResult
}

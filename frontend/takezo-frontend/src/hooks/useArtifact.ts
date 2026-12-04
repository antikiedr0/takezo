import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client'
import type { Artifact } from '../types'

type SubmitBody = { answers: number[] } | { answer: string }

export function useArtifact(topicId: number, artifactId: number) {
  const [artifact, setArtifact] = useState<Artifact | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    apiFetch<{ artifact: Artifact }>(`/api/topics/${topicId}/artifacts/${artifactId}`)
      .then((data) => setArtifact(data.artifact))
      .catch((err) => setError(err.message))
  }, [topicId, artifactId])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Wynik sprawdzenia wraca w tym samym artefakcie (pole submission), wiec
  // zapisanie odpowiedzi i pokazanie wyjasnien to jedno zapytanie.
  async function submit(body: SubmitBody) {
    setChecking(true)
    setError(null)
    try {
      const data = await apiFetch<{ artifact: Artifact }>(
        `/api/topics/${topicId}/artifacts/${artifactId}/submit`,
        { method: 'POST', body: JSON.stringify(body) },
      )
      setArtifact(data.artifact)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się sprawdzić')
    } finally {
      setChecking(false)
    }
  }

  return { artifact, checking, error, submit }
}

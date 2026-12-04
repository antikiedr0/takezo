import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client'
import type { ArtifactSummary } from '../types'

export function useTopicArtifacts(topicId: number) {
  const [artifacts, setArtifacts] = useState<ArtifactSummary[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    apiFetch<{ artifacts: ArtifactSummary[] }>(`/api/topics/${topicId}/artifacts`)
      .then((data) => setArtifacts(data.artifacts))
      .catch((err) => setError(err.message))
  }, [topicId])

  useEffect(() => {
    refresh()
  }, [refresh])

  function addArtifact(artifact: ArtifactSummary) {
    setArtifacts((current) => [...current, artifact])
  }

  return { artifacts, error, refresh, addArtifact }
}

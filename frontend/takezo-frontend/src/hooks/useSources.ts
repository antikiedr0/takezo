import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client'
import type { Source } from '../types'

type SourceInput = { title: string; url: string; note: string | null }

export function useSources(projectId: number) {
  const [sources, setSources] = useState<Source[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    apiFetch<{ sources: Source[] }>(`/api/projects/${projectId}/sources`)
      .then((data) => setSources(data.sources))
      .catch((err) => setError(err.message))
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function addSource(input: SourceInput) {
    await apiFetch(`/api/projects/${projectId}/sources`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
    refresh()
  }

  async function updateSource(id: number, input: SourceInput) {
    await apiFetch(`/api/projects/${projectId}/sources/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
    refresh()
  }

  async function removeSource(id: number) {
    await apiFetch(`/api/projects/${projectId}/sources/${id}`, { method: 'DELETE' })
    refresh()
  }

  return { sources, error, refresh, addSource, updateSource, removeSource }
}

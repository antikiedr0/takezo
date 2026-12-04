import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client'
import type { KnowledgeEntry } from '../types'

export function useKnowledge(projectId: number) {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    apiFetch<{ entries: KnowledgeEntry[] }>(`/api/projects/${projectId}/knowledge`)
      .then((data) => setEntries(data.entries))
      .catch((err) => setError(err.message))
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function addEntry(title: string, content: string) {
    await apiFetch(`/api/projects/${projectId}/knowledge`, {
      method: 'POST',
      body: JSON.stringify({ title, content }),
    })
    refresh()
  }

  async function updateEntry(id: number, title: string, content: string) {
    await apiFetch(`/api/projects/${projectId}/knowledge/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title, content }),
    })
    refresh()
  }

  async function removeEntry(id: number) {
    await apiFetch(`/api/projects/${projectId}/knowledge/${id}`, { method: 'DELETE' })
    refresh()
  }

  return { entries, error, refresh, addEntry, updateEntry, removeEntry }
}

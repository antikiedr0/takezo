import { useState } from 'react'
import { PlusIcon } from '../layout/Icons'
import type { KnowledgeEntry } from '../types'

// Hook useKnowledge siedzi w ProjectPage, bo od liczby zagadnien zalezy tez
// przycisk "Zaktualizuj kurs" w naglowku strony.
type Props = {
  entries: KnowledgeEntry[]
  error: string | null
  addEntry: (title: string, content: string) => Promise<void>
  updateEntry: (id: number, title: string, content: string) => Promise<void>
  removeEntry: (id: number) => Promise<void>
}

export function KnowledgeSection({ entries, error, addEntry, updateEntry, removeEntry }: Props) {
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  function startAdd() {
    setEditingId(null)
    setTitle('')
    setContent('')
    setAdding(true)
  }

  function startEdit(entry: KnowledgeEntry) {
    setAdding(false)
    setEditingId(entry.id)
    setTitle(entry.title)
    setContent(entry.content)
  }

  function cancel() {
    setAdding(false)
    setEditingId(null)
    setTitle('')
    setContent('')
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedContent = content.trim()
    if (trimmedTitle === '' || trimmedContent === '') {
      return
    }
    if (editingId === null) {
      await addEntry(trimmedTitle, trimmedContent)
    } else {
      await updateEntry(editingId, trimmedTitle, trimmedContent)
    }
    cancel()
  }

  const form = (
    <form onSubmit={handleSubmit} className="knowledge-form">
      <label className="sr-only" htmlFor="zagadnienie-tytul">
        Tytuł zagadnienia
      </label>
      <input
        id="zagadnienie-tytul"
        className="input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Np. Konwencje nazewnicze w naszym projekcie"
        autoFocus
      />
      <label className="sr-only" htmlFor="zagadnienie-tresc">
        Treść zagadnienia
      </label>
      <textarea
        id="zagadnienie-tresc"
        className="textarea"
        rows={6}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Wklej notatki, zasady, fragmenty dokumentacji — wszystko, z czego agent ma korzystać."
      />
      <div style={{ display: 'flex', gap: '10px' }}>
        <button type="submit" className="btn btn--primary">
          {editingId === null ? 'Dodaj' : 'Zapisz'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={cancel}>
          Anuluj
        </button>
      </div>
    </form>
  )

  return (
    <>
      <div className="row-between">
        <p className="dim" style={{ margin: 0 }}>
          Zagadnienia tego kursu. Agent czyta je w rozmowie o każdym rozdziale i na ich podstawie
          dopisuje brakujące rozdziały.
        </p>
        <span className="dim" style={{ fontSize: '13px', flexShrink: 0 }}>
          {entries.length === 0
            ? 'pusta'
            : `${entries.length} ${entries.length === 1 ? 'zagadnienie' : 'zagadnień'}`}
        </span>
      </div>

      {error && <p className="error">{error}</p>}

      <ul className="list">
        {entries.map((entry) =>
          editingId === entry.id ? (
            <li key={entry.id}>{form}</li>
          ) : (
            <li key={entry.id} className="knowledge-entry">
              <div className="row-between" style={{ gap: '12px' }}>
                <span className="knowledge-entry__title">{entry.title}</span>
                <span style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                  <button type="button" className="btn btn--ghost" onClick={() => startEdit(entry)}>
                    Edytuj
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => removeEntry(entry.id)}
                  >
                    Usuń
                  </button>
                </span>
              </div>
              <p className="knowledge-entry__body">{entry.content}</p>
            </li>
          ),
        )}

        {adding && <li>{form}</li>}

        {!adding && editingId === null && (
          <li>
            <button type="button" className="btn btn--dashed" onClick={startAdd}>
              <PlusIcon />
              Dodaj zagadnienie
            </button>
          </li>
        )}
      </ul>
    </>
  )
}

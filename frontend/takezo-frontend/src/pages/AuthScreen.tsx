import { useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../api/client'

type Mode = 'login' | 'register'

export function AuthScreen() {
  const { user, loading, login, register } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(email, password, name)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Coś poszło nie tak')
    } finally {
      setSubmitting(false)
    }
  }

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
  }

  if (loading) {
    return <p className="center-note">Ładowanie…</p>
  }

  if (user) {
    return <Navigate to="/projects" replace />
  }

  return (
    <div className="auth">
      <section className="auth__side">
        <span className="brand" style={{ padding: 0 }}>
          Takezo
        </span>

        <div className="auth__pitch">
          <h1 className="auth__claim">Ucz się jednego tematu naraz.</h1>
          <p className="auth__lead">
            Opisujesz jednym zdaniem, czego chcesz się nauczyć. Agent układa kurs, dzieli go na
            rozdziały i prowadzi rozmowę przy każdym z nich — razem z notatkami, quizami i
            zadaniami.
          </p>
        </div>

        <p className="dim">
          Twoja wiedza zostaje u Ciebie. Kursy, rozmowy i materiały trzymamy w jednej bazie.
        </p>
      </section>

      <section className="auth__form">
        <div className="auth__tabs">
          <button
            type="button"
            className={mode === 'login' ? 'auth__tab auth__tab--on' : 'auth__tab'}
            onClick={() => switchTo('login')}
          >
            Zaloguj się
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth__tab auth__tab--on' : 'auth__tab'}
            onClick={() => switchTo('register')}
          >
            Załóż konto
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth__fields">
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="imie">Imię</label>
              <input
                id="imie"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="ty@przyklad.pl"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="haslo">Hasło</label>
            <input
              id="haslo"
              className="input"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && <p className="error">{error}</p>}

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', paddingTop: '6px' }}>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? '…' : mode === 'login' ? 'Wejdź' : 'Załóż konto'}
            </button>
            <span className="dim">
              {mode === 'login' ? 'Hasło odzyskasz, pisząc do nas.' : 'Pierwszy kurs w 30 sekund.'}
            </span>
          </div>
        </form>
      </section>
    </div>
  )
}

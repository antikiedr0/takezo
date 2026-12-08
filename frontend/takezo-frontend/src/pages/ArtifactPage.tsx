import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useArtifact } from '../hooks/useArtifact'
import { ArrowLeftIcon, CheckIcon, DownloadIcon } from '../layout/Icons'
import type { Artifact } from '../types'
import { Article } from './Article'

export function ArtifactPage() {
  const { user, loading } = useAuth()
  const params = useParams()
  const projectId = Number(params.projectId)
  const topicId = Number(params.topicId)
  const artifactId = Number(params.artifactId)
  const { artifact, checking, error, submit } = useArtifact(topicId, artifactId)

  // Quiz: wybrana opcja per pytanie. Zadanie: tresc rozwiazania.
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [draft, setDraft] = useState('')

  if (loading) {
    return <p className="center-note">Ładowanie…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const chatPath = `/projects/${projectId}/topics/${topicId}`

  if (artifact === null) {
    return (
      <div className="solo">
        <div className="solo__bar">
          <Link to={chatPath} className="solo__back">
            <ArrowLeftIcon />
            Wróć do rozmowy
          </Link>
        </div>
        <p className="center-note">{error ?? 'Ładowanie…'}</p>
      </div>
    )
  }

  const quizReady =
    artifact.type === 'QUIZ' &&
    artifact.content.questions.every((_, index) => answers[index] !== undefined)

  // Licznik trafien w barze - widac wynik bez przewijania przez wszystkie pytania.
  const score =
    artifact.type === 'QUIZ' && artifact.submission !== null
      ? artifact.submission.correctFlags.filter(Boolean).length
      : null

  async function handleCheck() {
    if (artifact === null) {
      return
    }
    if (artifact.type === 'QUIZ') {
      await submit({
        answers: artifact.content.questions.map((_, index) => answers[index]),
      })
    }
    if (artifact.type === 'TASK') {
      await submit({ answer: draft.trim() })
    }
  }

  return (
    <div className="solo">
      <div className="solo__bar no-print">
        <Link to={chatPath} className="solo__back">
          <ArrowLeftIcon />
          Wróć do rozmowy
        </Link>

        <span className="solo__title">{artifact.title}</span>

        {score !== null && artifact.type === 'QUIZ' && (
          <span className="dim">
            {score} z {artifact.content.questions.length} poprawnych
          </span>
        )}

        {artifact.type === 'NOTE' ? (
          <button type="button" className="solo__done" onClick={() => window.print()}>
            <DownloadIcon size={14} />
            Pobierz PDF
          </button>
        ) : (
          <button
            type="button"
            className="solo__done"
            onClick={handleCheck}
            disabled={
              checking ||
              (artifact.type === 'QUIZ' ? !quizReady : draft.trim() === '')
            }
          >
            <CheckIcon size={14} />
            {checking ? 'Sprawdzam…' : 'Sprawdź'}
          </button>
        )}
      </div>

      <div className="solo__log">
        <div className="solo__inner">
          {artifact.type === 'NOTE' && <NoteView artifact={artifact} />}

          {artifact.type === 'QUIZ' && (
            <QuizView
              artifact={artifact}
              answers={answers}
              onPick={(question, option) =>
                setAnswers((current) => ({ ...current, [question]: option }))
              }
            />
          )}

          {artifact.type === 'TASK' && (
            <TaskView artifact={artifact} draft={draft} onDraft={setDraft} />
          )}

          {error && <p className="error no-print">{error}</p>}
        </div>
      </div>
    </div>
  )
}

function NoteView({ artifact }: { artifact: Extract<Artifact, { type: 'NOTE' }> }) {
  const created = new Date(artifact.createdAt).toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'long',
  })

  return (
    <>
      <h1 className="artifact__heading">{artifact.title}</h1>
      <p className="artifact__meta">notatka od agenta · {created}</p>
      <Article content={artifact.content.markdown} />
    </>
  )
}

type QuizProps = {
  artifact: Extract<Artifact, { type: 'QUIZ' }>
  answers: Record<number, number>
  onPick: (question: number, option: number) => void
}

function QuizView({ artifact, answers, onPick }: QuizProps) {
  const submission = artifact.submission
  const checked = submission !== null

  return (
    <>
      <h1 className="artifact__heading">{artifact.title}</h1>

      {artifact.content.questions.map((question, index) => {
        // Po sprawdzeniu pokazujemy to, co poszlo na serwer, a nie lokalny stan -
        // dzieki temu wynik jest ten sam po odswiezeniu strony.
        const picked = checked ? submission.answers[index] : answers[index]
        const correct = checked ? submission.correctFlags[index] : null

        return (
          <section key={index} className="quiz-question">
            <p className="quiz-question__text">
              {index + 1}. {question.text}
            </p>

            <ul className="list">
              {question.options.map((option, optionIndex) => (
                <li key={optionIndex}>
                  <label
                    className={`quiz-option${picked === optionIndex ? ' quiz-option--picked' : ''}${
                      checked && question.correctIndex === optionIndex
                        ? ' quiz-option--correct'
                        : ''
                    }${
                      checked && picked === optionIndex && correct === false
                        ? ' quiz-option--wrong'
                        : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name={`pytanie-${index}`}
                      checked={picked === optionIndex}
                      disabled={checked}
                      onChange={() => onPick(index, optionIndex)}
                    />
                    <span>{option}</span>
                  </label>
                </li>
              ))}
            </ul>

            {checked && (
              <p className={`feedback${correct ? ' feedback--ok' : ' feedback--bad'}`}>
                {correct ? 'Dobrze. ' : 'Niepoprawnie. '}
                {question.explanation}
              </p>
            )}
          </section>
        )
      })}
    </>
  )
}

type TaskProps = {
  artifact: Extract<Artifact, { type: 'TASK' }>
  draft: string
  onDraft: (value: string) => void
}

function TaskView({ artifact, draft, onDraft }: TaskProps) {
  const submission = artifact.submission

  return (
    <>
      <h1 className="artifact__heading">{artifact.title}</h1>
      <Article content={artifact.content.prompt} />

      <p className="artifact__label">Twoje rozwiązanie</p>
      <label className="sr-only" htmlFor="rozwiazanie">
        Twoje rozwiązanie
      </label>
      <textarea
        id="rozwiazanie"
        className="textarea textarea--code"
        rows={8}
        value={submission === null ? draft : submission.answer}
        disabled={submission !== null}
        onChange={(event) => onDraft(event.target.value)}
        placeholder="Wpisz swoje rozwiązanie…"
      />

      {submission !== null && (
        <div className={`feedback${submission.correct ? ' feedback--ok' : ' feedback--bad'}`}>
          <span className="feedback__verdict">
            {submission.correct ? 'Zaliczone' : 'Jeszcze nie'}
          </span>
          {submission.feedback}
        </div>
      )}
    </>
  )
}

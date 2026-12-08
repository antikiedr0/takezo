import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'
import { respond } from '../ai/respond.js'
import type { QuizContent, TaskContent } from '../ai/respond.js'
import { checkTask } from '../ai/checkTask.js'

export const topicsRouter = Router()

topicsRouter.use(requireAuth)

const updateTopicSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
  position: z.number().int().min(0).optional(),
})

const messageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
})

// Temat nalezy do uzytkownika przez projekt - jedno miejsce, ktore to sprawdza.
async function findOwnTopic(topicId: number, userId: number) {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    include: {
      project: { select: { id: true, userId: true, name: true, agentInstructions: true } },
    },
  })
  if (!topic || topic.project.userId !== userId) {
    return null
  }
  return topic
}

topicsRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = updateTopicSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const existing = await findOwnTopic(id, res.locals.userId)
  if (!existing) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const { status } = parsed.data
  const topic = await prisma.topic.update({
    where: { id },
    data: {
      ...parsed.data,
      ...(status === undefined
        ? {}
        : { completedAt: status === 'DONE' ? new Date() : null }),
    },
  })
  return res.json({ topic })
})

topicsRouter.get('/:id/messages', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const topic = await findOwnTopic(id, res.locals.userId)
  if (!topic) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const messages = await prisma.chatMessage.findMany({
    where: { topicId: id },
    orderBy: { createdAt: 'asc' },
  })

  return res.json({
    topic: { id: topic.id, name: topic.name, status: topic.status, projectName: topic.project.name },
    messages,
  })
})

// Odpowiedz agenta moze przyniesc ze soba artefakt (notatke, quiz, zadanie) -
// wtedy obok wiadomosci zapisuje sie tez wiersz TopicArtifact i wraca w odpowiedzi,
// zeby panel obok czatu nie musial dopytywac o liste od nowa.
topicsRouter.post('/:id/messages', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = messageSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const topic = await findOwnTopic(id, res.locals.userId)
  if (!topic) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const [history, knowledge, sources, materials] = await Promise.all([
    prisma.chatMessage.findMany({
      where: { topicId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.knowledgeEntry.findMany({
      where: { projectId: topic.project.id },
      orderBy: { createdAt: 'asc' },
      select: { title: true, content: true },
    }),
    prisma.source.findMany({
      where: { projectId: topic.project.id },
      orderBy: { createdAt: 'asc' },
      select: { title: true, url: true, note: true },
    }),
    prisma.topicArtifact.findMany({
      where: { topicId: id },
      orderBy: { createdAt: 'asc' },
      select: { type: true, title: true, content: true, submission: true },
    }),
  ])

  const userMessage = await prisma.chatMessage.create({
    data: { topicId: id, role: 'USER', content: parsed.data.content },
  })

  const answer = await respond({
    topicName: topic.name,
    projectName: topic.project.name,
    topicStatus: topic.status,
    history: history.reverse(),
    userMessage: parsed.data.content,
    knowledge,
    sources,
    materials,
    agentInstructions: topic.project.agentInstructions,
  })

  const assistantMessage = await prisma.chatMessage.create({
    data: {
      topicId: id,
      role: 'ASSISTANT',
      content: answer.content,
      fromTool: answer.artifact !== null,
    },
  })

  const artifact =
    answer.artifact === null
      ? null
      : await prisma.topicArtifact.create({
          data: {
            topicId: id,
            type: answer.artifact.type,
            title: answer.artifact.title,
            content: answer.artifact.content,
          },
        })

  return res.status(201).json({ messages: [userMessage, assistantMessage], artifact })
})

// ---------- notatki, quizy i zadania tematu ----------

const quizSubmissionSchema = z.object({
  answers: z.array(z.number().int().min(0)).min(1),
})

const taskSubmissionSchema = z.object({
  answer: z.string().trim().min(1).max(8000),
})

// Artefakt nalezy do uzytkownika przez temat i projekt - tak jak findOwnTopic wyzej.
async function findOwnArtifact(topicId: number, artifactId: number, userId: number) {
  const topic = await findOwnTopic(topicId, userId)
  if (!topic) {
    return null
  }
  const artifact = await prisma.topicArtifact.findUnique({ where: { id: artifactId } })
  if (!artifact || artifact.topicId !== topicId) {
    return null
  }
  return artifact
}

topicsRouter.get('/:id/artifacts', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const topic = await findOwnTopic(id, res.locals.userId)
  if (!topic) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const artifacts = await prisma.topicArtifact.findMany({
    where: { topicId: id },
    orderBy: { createdAt: 'asc' },
  })

  return res.json({ artifacts })
})

topicsRouter.get('/:id/artifacts/:artifactId', async (req, res) => {
  const id = Number(req.params.id)
  const artifactId = Number(req.params.artifactId)
  if (!Number.isInteger(id) || !Number.isInteger(artifactId)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const artifact = await findOwnArtifact(id, artifactId, res.locals.userId)
  if (!artifact) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  return res.json({ artifact })
})

// Quiz sprawdza sie tutaj, bo poprawna opcja jest w tresci artefaktu. Otwarte
// zadanie musi ocenic agent - wolnego tekstu nie da sie porownac z kluczem.
topicsRouter.post('/:id/artifacts/:artifactId/submit', async (req, res) => {
  const id = Number(req.params.id)
  const artifactId = Number(req.params.artifactId)
  if (!Number.isInteger(id) || !Number.isInteger(artifactId)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const artifact = await findOwnArtifact(id, artifactId, res.locals.userId)
  if (!artifact) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  if (artifact.type === 'QUIZ') {
    const parsed = quizSubmissionSchema.safeParse(req.body)
    const questions = (artifact.content as unknown as QuizContent).questions
    if (!parsed.success || parsed.data.answers.length !== questions.length) {
      return res.status(400).json({ error: 'Odpowiedz na wszystkie pytania' })
    }

    const correctFlags = questions.map(
      (question, index) => parsed.data.answers[index] === question.correctIndex,
    )
    const updated = await prisma.topicArtifact.update({
      where: { id: artifactId },
      data: { submission: { answers: parsed.data.answers, correctFlags } },
    })
    return res.json({ artifact: updated })
  }

  if (artifact.type === 'TASK') {
    const parsed = taskSubmissionSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Napisz swoje rozwiązanie' })
    }

    const { prompt } = artifact.content as unknown as TaskContent
    try {
      const result = await checkTask(prompt, parsed.data.answer)
      const updated = await prisma.topicArtifact.update({
        where: { id: artifactId },
        data: {
          submission: {
            answer: parsed.data.answer,
            correct: result.correct,
            feedback: result.feedback,
          },
        },
      })
      return res.json({ artifact: updated })
    } catch (error) {
      console.error('submit: agent nie sprawdzil zadania', error)
      return res.status(502).json({ error: 'Agent nie sprawdził zadania — spróbuj ponownie' })
    }
  }

  return res.status(400).json({ error: 'Notatki nie sprawdza się' })
})

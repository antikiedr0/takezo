import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'
import { planCourse } from '../ai/planCourse.js'
import { updateCourse } from '../ai/updateCourse.js'
import { today } from '../utils/day.js'

export const projectsRouter = Router()

projectsRouter.use(requireAuth)

// Do porownywania tytulow rozdzialow: bez wielkosci liter, bez ogonkow i bez
// interpunkcji, zeby "Generatory i yield" i "generatory i yield." byly tym samym.
function normalizeTopicName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Projekt nalezy do uzytkownika - jedno miejsce, ktore to sprawdza.
async function findOwnProject(projectId: number, userId: number) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project || project.userId !== userId) {
    return null
  }
  return project
}

const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
})

const updateProjectSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  archived: z.boolean().optional(),
  agentInstructions: z.string().trim().max(2000).nullable().optional(),
})

// Samo .url() przepuszcza kazdy schemat, w tym javascript: - a zrodla sa
// renderowane jako klikalne linki, wiec taki adres wykonalby skrypt w aplikacji.
const adresZrodla = z
  .string()
  .trim()
  .max(2000)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), {
    message: 'Adres musi zaczynać się od http:// albo https://',
  })

const createSourceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  url: adresZrodla,
  note: z.string().trim().max(2000).nullable().optional(),
})

const updateSourceSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  url: adresZrodla.optional(),
  note: z.string().trim().max(2000).nullable().optional(),
})

const generateSchema = z.object({
  prompt: z.string().trim().min(3).max(1000),
})

const createTopicSchema = z.object({
  name: z.string().trim().min(1).max(160),
})

const createKnowledgeSchema = z.object({
  title: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1).max(20000),
})

const updateKnowledgeSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().trim().min(1).max(20000).optional(),
})

// Lista projektow na ekran "Projekty": kazdy z licznikiem tematow i postepem.
// ?archived=1 pokazuje archiwum - bez tego zarchiwizowanego kursu nie da sie
// odzyskac, bo z listy znika.
projectsRouter.get('/', async (req, res) => {
  const archived = req.query.archived === '1'
  const projects = await prisma.project.findMany({
    where: {
      userId: res.locals.userId,
      archivedAt: archived ? { not: null } : null,
    },
    orderBy: { lastOpenedAt: 'desc' },
    include: {
      // Nazwy rozdzialow ida na liste, bo wyszukiwanie kursow szuka tez po nich.
      topics: { select: { status: true, name: true } },
    },
  })

  return res.json({
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      description: project.description,
      lastOpenedAt: project.lastOpenedAt,
      archivedAt: project.archivedAt,
      topicCount: project.topics.length,
      doneTopicCount: project.topics.filter((t) => t.status === 'DONE').length,
      topicNames: project.topics.map((topic) => topic.name),
    })),
  })
})

projectsRouter.post('/', async (req, res) => {
  const parsed = createProjectSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane', issues: parsed.error.issues })
  }

  const project = await prisma.project.create({
    data: { ...parsed.data, userId: res.locals.userId },
  })
  return res.status(201).json({ project })
})

// Jeden projekt z tematami - wszystko, czego potrzebuje ekran projektu.
projectsRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const project = await prisma.project.findUnique({
    where: { id },
    include: { topics: { orderBy: { position: 'asc' } } },
  })

  if (!project || project.userId !== res.locals.userId) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  // Wejscie w projekt jest tym, co stawia go na gorze listy "ostatnie".
  await prisma.project.update({
    where: { id },
    data: { lastOpenedAt: new Date() },
  })

  return res.json({ project })
})

projectsRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = updateProjectSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const existing = await prisma.project.findUnique({ where: { id } })
  if (!existing || existing.userId !== res.locals.userId) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const { archived, ...rest } = parsed.data
  const project = await prisma.project.update({
    where: { id },
    data: {
      ...rest,
      ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
    },
  })
  return res.json({ project })
})

// Trwale usuniecie kursu. Kaskady w Prismie zabieraja ze soba tematy, czaty,
// materialy, baze wiedzy i zrodla - potwierdzenie nazwa jest po stronie UI.
projectsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  if (!(await findOwnProject(id, res.locals.userId))) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  await prisma.project.delete({ where: { id } })
  return res.status(204).send()
})

// Nowy temat ladu je na koncu listy - stad position liczone z aktualnego maksimum.
projectsRouter.post('/:id/topics', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = createTopicSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const project = await prisma.project.findUnique({ where: { id } })
  if (!project || project.userId !== res.locals.userId) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const last = await prisma.topic.findFirst({
    where: { projectId: id },
    orderBy: { position: 'desc' },
    select: { position: true },
  })

  const topic = await prisma.topic.create({
    data: {
      name: parsed.data.name,
      projectId: id,
      position: (last?.position ?? 0) + 1,
    },
  })
  return res.status(201).json({ topic })
})

// Projekt zakladany przez agenta: z jednego zdania powstaje tytul, opis,
// rozdzialy i cele na dzis. Wszystko leci w jednej transakcji - polowa kursu
// w bazie bylaby gorsza niz brak kursu.
projectsRouter.post('/generate', async (req, res) => {
  const parsed = generateSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Napisz w kilku słowach, czego chcesz się nauczyć' })
  }

  const userId = res.locals.userId
  const { plan, generated } = await planCourse(parsed.data.prompt)

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: { name: plan.name, description: plan.description, userId },
    })

    if (plan.topics.length > 0) {
      await tx.topic.createMany({
        data: plan.topics.map((name, index) => ({
          name,
          projectId: created.id,
          position: index + 1,
        })),
      })
    }

    if (plan.goals.length > 0) {
      const firstTopic = await tx.topic.findFirst({
        where: { projectId: created.id },
        orderBy: { position: 'asc' },
        select: { id: true },
      })
      await tx.dailyGoal.createMany({
        data: plan.goals.map((text) => ({
          text,
          userId,
          day: today(),
          topicId: firstTopic?.id ?? null,
        })),
      })
    }

    return tx.project.findUnique({
      where: { id: created.id },
      include: { topics: { orderBy: { position: 'asc' } } },
    })
  })

  return res.status(201).json({ project, generated })
})

// ---------- zrodla kursu ----------

projectsRouter.get('/:id/sources', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  if (!(await findOwnProject(id, res.locals.userId))) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const sources = await prisma.source.findMany({
    where: { projectId: id },
    orderBy: { createdAt: 'asc' },
  })
  return res.json({ sources })
})

projectsRouter.post('/:id/sources', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = createSourceSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Podaj tytuł i poprawny adres (https://…)' })
  }

  if (!(await findOwnProject(id, res.locals.userId))) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const source = await prisma.source.create({
    data: { ...parsed.data, projectId: id },
  })
  return res.status(201).json({ source })
})

projectsRouter.patch('/:id/sources/:sourceId', async (req, res) => {
  const id = Number(req.params.id)
  const sourceId = Number(req.params.sourceId)
  const parsed = updateSourceSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !Number.isInteger(sourceId) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const existing = await prisma.source.findUnique({ where: { id: sourceId } })
  if (
    !existing ||
    existing.projectId !== id ||
    !(await findOwnProject(id, res.locals.userId))
  ) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const source = await prisma.source.update({ where: { id: sourceId }, data: parsed.data })
  return res.json({ source })
})

projectsRouter.delete('/:id/sources/:sourceId', async (req, res) => {
  const id = Number(req.params.id)
  const sourceId = Number(req.params.sourceId)
  if (!Number.isInteger(id) || !Number.isInteger(sourceId)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const existing = await prisma.source.findUnique({ where: { id: sourceId } })
  if (
    !existing ||
    existing.projectId !== id ||
    !(await findOwnProject(id, res.locals.userId))
  ) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  await prisma.source.delete({ where: { id: sourceId } })
  return res.status(204).send()
})

// ---------- baza wiedzy kursu ----------

projectsRouter.get('/:id/knowledge', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  if (!(await findOwnProject(id, res.locals.userId))) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const entries = await prisma.knowledgeEntry.findMany({
    where: { projectId: id },
    orderBy: { createdAt: 'asc' },
  })
  return res.json({ entries })
})

projectsRouter.post('/:id/knowledge', async (req, res) => {
  const id = Number(req.params.id)
  const parsed = createKnowledgeSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !parsed.success) {
    return res.status(400).json({ error: 'Podaj tytuł i treść zagadnienia' })
  }

  if (!(await findOwnProject(id, res.locals.userId))) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const entry = await prisma.knowledgeEntry.create({
    data: { ...parsed.data, projectId: id },
  })
  return res.status(201).json({ entry })
})

projectsRouter.patch('/:id/knowledge/:entryId', async (req, res) => {
  const id = Number(req.params.id)
  const entryId = Number(req.params.entryId)
  const parsed = updateKnowledgeSchema.safeParse(req.body)
  if (!Number.isInteger(id) || !Number.isInteger(entryId) || !parsed.success) {
    return res.status(400).json({ error: 'Niepoprawne dane' })
  }

  const existing = await prisma.knowledgeEntry.findUnique({ where: { id: entryId } })
  if (
    !existing ||
    existing.projectId !== id ||
    !(await findOwnProject(id, res.locals.userId))
  ) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const entry = await prisma.knowledgeEntry.update({ where: { id: entryId }, data: parsed.data })
  return res.json({ entry })
})

projectsRouter.delete('/:id/knowledge/:entryId', async (req, res) => {
  const id = Number(req.params.id)
  const entryId = Number(req.params.entryId)
  if (!Number.isInteger(id) || !Number.isInteger(entryId)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const existing = await prisma.knowledgeEntry.findUnique({ where: { id: entryId } })
  if (
    !existing ||
    existing.projectId !== id ||
    !(await findOwnProject(id, res.locals.userId))
  ) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  await prisma.knowledgeEntry.delete({ where: { id: entryId } })
  return res.status(204).send()
})

// Kurs ma nadazac za baza wiedzy: agent patrzy, czego w rozdzialach brakuje, i
// dopisuje je na koncu listy. Istniejacych rozdzialow nie ruszamy - czesc moze
// byc juz zrobiona, a przepisanie ich skasowaloby postep.
projectsRouter.post('/:id/refresh', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Niepoprawne id' })
  }

  const project = await findOwnProject(id, res.locals.userId)
  if (!project) {
    return res.status(404).json({ error: 'Nie znaleziono' })
  }

  const [topics, knowledge] = await Promise.all([
    prisma.topic.findMany({
      where: { projectId: id },
      orderBy: { position: 'asc' },
      select: { name: true, position: true },
    }),
    prisma.knowledgeEntry.findMany({
      where: { projectId: id },
      orderBy: { createdAt: 'asc' },
      select: { title: true, content: true },
    }),
  ])

  if (knowledge.length === 0) {
    return res.status(400).json({ error: 'Najpierw dodaj zagadnienia do bazy wiedzy' })
  }

  let names: string[]
  try {
    names = await updateCourse({
      projectName: project.name,
      description: project.description,
      existingTopics: topics.map((topic) => topic.name),
      knowledge,
      agentInstructions: project.agentInstructions,
    })
  } catch (error) {
    console.error('refresh: agent nie zaktualizowal kursu', error)
    return res.status(502).json({ error: 'Agent nie zaktualizował kursu — spróbuj ponownie' })
  }

  // Agent dostaje liste istniejacych rozdzialow i ma ich nie powtarzac, ale
  // zdarza mu sie zwrocic ten sam tytul innym zapisem - stad to odsianie.
  const existing = new Set(topics.map((topic) => normalizeTopicName(topic.name)))
  const fresh = names.filter((name) => !existing.has(normalizeTopicName(name)))

  const lastPosition = topics.at(-1)?.position ?? 0
  if (fresh.length > 0) {
    await prisma.topic.createMany({
      data: fresh.map((name, index) => ({
        name,
        projectId: id,
        position: lastPosition + index + 1,
      })),
    })
  }

  const updated = await prisma.project.findUnique({
    where: { id },
    include: { topics: { orderBy: { position: 'asc' } } },
  })

  return res.json({ project: updated, addedCount: fresh.length })
})

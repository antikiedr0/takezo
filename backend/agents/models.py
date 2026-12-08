from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, model_validator


# ---------- /plan-course ----------
# Odpowiada typowi CoursePlan z backend/src/ai/planCourse.ts - pola i nazwy
# musza sie zgadzac, bo Node parsuje ta odpowiedz 1:1 bez przemapowywania.

class PlanCourseRequest(BaseModel):
    prompt: str = Field(min_length=3, description="Czego user chce sie nauczyc, jednym zdaniem.")


class CoursePlan(BaseModel):
    name: str
    description: Optional[str] = None
    topics: list[str] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)


class PlanCourseResponse(BaseModel):
    plan: CoursePlan
    generated: bool


# ---------- artefakty tematu: notatka, quiz, zadanie ----------
# content kazdego typu ma inny ksztalt, ale do Node leci jako jeden obiekt Json
# (kolumna TopicArtifact.content w Prisma):
#   NOTE -> {"markdown": str}
#   QUIZ -> {"questions": [{"text", "options", "correctIndex", "explanation"}]}
#   TASK -> {"prompt": str}

ArtifactType = Literal["NOTE", "QUIZ", "TASK"]


class QuizQuestion(BaseModel):
    text: str
    options: list[str] = Field(min_length=2, max_length=6)
    correctIndex: int = Field(ge=0)
    explanation: str

    @model_validator(mode="after")
    def correct_index_in_range(self) -> "QuizQuestion":
        # Model moze wskazac indeks poza lista - wtedy pytania nie da sie
        # poprawnie sprawdzic, wiec odrzucamy caly quiz, zamiast go zapisac.
        if self.correctIndex >= len(self.options):
            raise ValueError("correctIndex wskazuje poza liste opcji")
        return self


class NoteContent(BaseModel):
    markdown: str


class QuizContent(BaseModel):
    questions: list[QuizQuestion] = Field(min_length=1)


class TaskContent(BaseModel):
    prompt: str


class Artifact(BaseModel):
    type: ArtifactType
    title: str
    content: dict[str, Any]


# Material juz istniejacy w tym rozdziale. Bez tego agent widzi w historii tylko
# swoje potwierdzenie "Dodalem zadanie ..." i nie zna jego tresci - a uczen
# zaraz prosi "rozwiaz je".
class MaterialIn(BaseModel):
    type: ArtifactType
    title: str
    content: dict[str, Any]
    submission: Optional[dict[str, Any]] = None


# ---------- baza wiedzy kursu ----------
# Zagadnienia wpisane przez uczna (tabela KnowledgeEntry). Ida do promptu jako
# kontekst - i w rozmowie o rozdziale, i przy aktualizacji roadmapy.

class KnowledgeEntryIn(BaseModel):
    title: str
    content: str


# Zrodla kursu (tabela Source). Do promptu ida tytuly, adresy i notki - stron
# nie pobieramy, wiec agent ma sie do nich odwolywac, a nie udawac lektury.
class SourceIn(BaseModel):
    title: str
    url: str
    note: Optional[str] = None


# ---------- /respond ----------
# Odpowiada typowi RespondInput z backend/src/ai/respond.ts.

class ChatMessageIn(BaseModel):
    role: str  # "USER" | "ASSISTANT", jak ChatRole w Prisma
    content: str
    createdAt: Optional[datetime] = None
    # Potwierdzenie dopisane przez aplikacje po udanym wywolaniu narzedzia.
    fromTool: bool = False


class RespondRequest(BaseModel):
    topicName: str
    projectName: str
    topicStatus: str  # "TODO" | "IN_PROGRESS" | "DONE"
    history: list[ChatMessageIn] = Field(default_factory=list)
    userMessage: str
    knowledge: list[KnowledgeEntryIn] = Field(default_factory=list)
    sources: list[SourceIn] = Field(default_factory=list)
    materials: list[MaterialIn] = Field(default_factory=list)
    agentInstructions: Optional[str] = None


class RespondResponse(BaseModel):
    content: str
    # Niepuste tylko wtedy, gdy model wywolal jedno z narzedzi create_note/quiz/task.
    # Node zapisuje to jako TopicArtifact - patrz backend/prisma/schema.prisma.
    artifact: Optional[Artifact] = None


# ---------- /check-task ----------
# Ocena otwartego zadania: tego nie da sie sprawdzic deterministycznie, wiec
# ocenia model. Quiz sprawdza Node, bo zna correctIndex.

class CheckTaskRequest(BaseModel):
    taskPrompt: str
    userAnswer: str = Field(min_length=1)


class CheckTaskResponse(BaseModel):
    correct: bool
    feedback: str


# ---------- /update-course ----------
# Dopisanie brakujacych rozdzialow na podstawie bazy wiedzy. Agent zwraca
# TYLKO nowe rozdzialy - istniejacych nie dotykamy, bo moga byc juz zrobione.

class UpdateCourseRequest(BaseModel):
    projectName: str
    description: Optional[str] = None
    existingTopics: list[str] = Field(default_factory=list)
    knowledge: list[KnowledgeEntryIn] = Field(default_factory=list)
    agentInstructions: Optional[str] = None


class UpdateCourseResponse(BaseModel):
    topics: list[str] = Field(default_factory=list)

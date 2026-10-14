from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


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


# ---------- /respond ----------
# Odpowiada typowi RespondInput z backend/src/ai/respond.ts.

class ChatMessageIn(BaseModel):
    role: str  # "USER" | "ASSISTANT", jak ChatRole w Prisma
    content: str
    createdAt: Optional[datetime] = None


class RespondRequest(BaseModel):
    topicName: str
    projectName: str
    topicStatus: str  # "TODO" | "IN_PROGRESS" | "DONE"
    history: list[ChatMessageIn] = Field(default_factory=list)
    userMessage: str


class RespondResponse(BaseModel):
    content: str

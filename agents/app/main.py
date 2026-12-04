"""Serwis agentow Takezo.

Na razie to SZKIELET: endpointy istnieja i odpowiadaja, ale nie ma w nich
zadnej logiki agentowej. Backend w Node wola je pod adresem z AGENTS_URL.

Kontrakty sa celowo takie same jak szwy po stronie Node
(`src/ai/planCourse.ts` i `src/ai/respond.ts`), wiec wpiecie prawdziwych
agentow nie zmieni niczego we frontendzie.
"""

from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Takezo Agents", version="0.1.0")


class PlanRequest(BaseModel):
    prompt: str


class PlanResponse(BaseModel):
    name: str
    description: str | None = None
    topics: list[str] = []
    goals: list[str] = []
    generated: bool = False


class Message(BaseModel):
    role: Literal["USER", "ASSISTANT"]
    content: str


class RespondRequest(BaseModel):
    topic_name: str
    project_name: str
    topic_status: str
    history: list[Message] = []
    user_message: str


class RespondResponse(BaseModel):
    content: str
    generated: bool = False


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "agents"}


@app.post("/plan-course", response_model=PlanResponse)
def plan_course(request: PlanRequest) -> PlanResponse:
    """Z opisu uzytkownika ulozy kurs: tytul, rozdzialy i cele na dzis.

    TODO(agent): tutaj wejdzie LangChain. Na razie oddajemy pusty plan
    z `generated: False`, zeby backend wiedzial, ze rozdzialy trzeba
    dodac recznie.
    """
    return PlanResponse(name=request.prompt.strip()[:60], generated=False)


@app.post("/respond", response_model=RespondResponse)
def respond(request: RespondRequest) -> RespondResponse:
    """Odpowiedz korepetytora w czacie tematu.

    TODO(agent): tutaj wejdzie agent z narzedziami i pamiecia watku.
    """
    return RespondResponse(
        content=(
            f"## {request.topic_name}\n\n"
            "Serwis agentow dziala, ale nie ma jeszcze logiki — to odpowiedz ze szkieletu."
        ),
        generated=False,
    )

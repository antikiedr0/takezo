import json
import os

from openai import OpenAI

from models import ChatMessageIn, CoursePlan

MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("Brak OPENAI_API_KEY w zmiennych srodowiskowych (zobacz .env.example)")
        _client = OpenAI(api_key=api_key)
    return _client


PLAN_COURSE_SYSTEM = """Jestes agentem, ktory projektuje kursy do nauki dla aplikacji Takezo.
Na podstawie jednego zdania od uzytkownika tworzysz plan kursu: nazwe, krotki opis,
liste rozdzialow (tematow) do przerobienia po kolei oraz liste pierwszych celow na dzis.

Odpowiedz WYLACZNIE czystym JSON-em o dokladnie takim ksztalcie:

{
  "name": "krotka nazwa kursu, max 60 znakow",
  "description": "jedno-dwa zdania opisu albo null",
  "topics": ["Nazwa rozdzialu 1", "Nazwa rozdzialu 2", "..."],
  "goals": ["Pierwszy konkretny cel na dzis", "Drugi cel na dzis"]
}

Zasady:
- topics: 4-8 rozdzialow, w logicznej kolejnosci nauki (od podstaw do trudniejszych rzeczy).
- goals: 2-4 cele, konkretne i wykonalne w jeden dzien, powiazane z pierwszym rozdzialem.
- Pisz po polsku, prostym jezykiem, bez emoji."""


def generate_course_plan(prompt: str) -> CoursePlan:
    client = _get_client()
    completion = client.chat.completions.create(
        model=MODEL,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": PLAN_COURSE_SYSTEM},
            {"role": "user", "content": prompt},
        ],
    )
    raw_text = completion.choices[0].message.content or "{}"
    data = json.loads(raw_text)
    return CoursePlan.model_validate(data)


RESPOND_SYSTEM = """Jestes Takezo - cierpliwym nauczycielem programowania wewnatrz aplikacji
do nauki. Rozmawiasz z uczniem o jednym, konkretnym temacie w ramach jego kursu.

Zasady:
- Odpowiadaj po polsku, w Markdownie (naglowki, listy, pogrubienia, `kod w zdaniu`) -
  frontend renderuje to jako artykul.
- Trzymaj sie tematu rozmowy; jesli uczen pyta o cos innego, delikatnie zawroc do tematu.
- Jesli uczen prosi o zadanie - daj jedno konkretne, krotkie zadanie do zrobienia, nie caly kurs naraz.
- Nie uzywaj emoji."""


def generate_response(
    topic_name: str,
    project_name: str,
    topic_status: str,
    history: list[ChatMessageIn],
    user_message: str,
) -> str:
    client = _get_client()

    context = (
        f"Kontekst rozmowy: projekt \"{project_name}\", temat \"{topic_name}\", "
        f"status tematu: {topic_status}."
    )

    messages = [
        {"role": "system", "content": RESPOND_SYSTEM},
        {"role": "system", "content": context},
    ]
    for entry in history:
        role = "assistant" if entry.role == "ASSISTANT" else "user"
        messages.append({"role": role, "content": entry.content})
    messages.append({"role": "user", "content": user_message})

    completion = client.chat.completions.create(model=MODEL, messages=messages)
    return completion.choices[0].message.content or ""

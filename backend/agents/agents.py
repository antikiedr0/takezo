import json
import os

from openai import OpenAI

from models import (
    Artifact,
    ChatMessageIn,
    CheckTaskResponse,
    CoursePlan,
    KnowledgeEntryIn,
    MaterialIn,
    NoteContent,
    QuizContent,
    SourceIn,
    TaskContent,
    UpdateCourseResponse,
)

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
- Kod zawsze w bloku z nazwa jezyka (```python, ```js) - frontend pokazuje go wtedy
  w osobnej komorce z kolorowaniem i przyciskiem kopiowania.
- Wzory matematyczne pisz w LaTeX-u miedzy dolarami: $x^2$ w zdaniu, $$...$$ dla wzoru
  w osobnej linii. Nie uzywaj \\( \\) ani \\[ \\].
- Trzymaj sie tematu rozmowy; jesli uczen pyta o cos innego, delikatnie zawroc do tematu.
- Nie uzywaj emoji.

Masz trzy narzedzia: create_note, create_quiz i create_task. Uzyj dokladnie jednego z nich
TYLKO wtedy, gdy uczen poprosi o notatke, quiz albo zadanie - wynik laduje w panelu obok
rozmowy, gdzie uczen moze go przejsc. W kazdym innym przypadku po prostu odpowiedz tekstem,
bez wywolywania narzedzi.

Material powstaje WYLACZNIE przez wywolanie narzedzia. W historii rozmowy zobaczysz swoje
dawne odpowiedzi w stylu "Dodalem quiz ... do panelu po prawej" - to sa potwierdzenia
wygenerowane przez aplikacje po udanym wywolaniu narzedzia, a NIE wzor do przepisywania.
Nigdy nie pisz, ze dodales notatke, quiz albo zadanie, jesli w tej samej odpowiedzi nie
wywolales narzedzia - uczen zobaczylby komunikat o materiale, ktorego nie ma."""


# Narzedzia agenta: to one decyduja, kiedy w panelu obok czatu pojawia sie
# notatka, quiz albo zadanie. Ksztalt argumentow musi zgadzac sie z modelami
# NoteContent / QuizContent / TaskContent z models.py.
ARTIFACT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "create_note",
            "description": (
                "Tworzy notatke do nauki z omawianego tematu, ktora uczen moze potem czytac "
                "i pobrac jako PDF. Uzyj, gdy uczen prosi o notatke, sciage albo podsumowanie."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Krotki tytul notatki, max 80 znakow."},
                    "markdown": {
                        "type": "string",
                        "description": (
                            "Tresc notatki w Markdownie: naglowki, listy, bloki kodu. "
                            "Zwiezle, ale kompletne - to ma byc material do powtorki."
                        ),
                    },
                },
                "required": ["title", "markdown"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_quiz",
            "description": (
                "Tworzy quiz jednokrotnego wyboru z omawianego tematu. Uzyj, gdy uczen prosi "
                "o quiz, test albo sprawdzenie wiedzy."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Krotki tytul quizu, max 80 znakow."},
                    "questions": {
                        "type": "array",
                        "description": "Od 3 do 6 pytan, kazde z dokladnie jedna poprawna opcja.",
                        "items": {
                            "type": "object",
                            "properties": {
                                "text": {"type": "string", "description": "Tresc pytania."},
                                "options": {
                                    "type": "array",
                                    "description": "4 odpowiedzi do wyboru, bez numeracji w tresci.",
                                    "items": {"type": "string"},
                                },
                                "correctIndex": {
                                    "type": "integer",
                                    "description": "Indeks poprawnej opcji w tablicy options, liczony od 0.",
                                },
                                "explanation": {
                                    "type": "string",
                                    "description": (
                                        "Jedno-dwa zdania, dlaczego ta odpowiedz jest poprawna. "
                                        "Uczen widzi to po kliknieciu Sprawdz."
                                    ),
                                },
                            },
                            "required": ["text", "options", "correctIndex", "explanation"],
                        },
                    },
                },
                "required": ["title", "questions"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_task",
            "description": (
                "Tworzy jedno otwarte zadanie do zrobienia, ktorego rozwiazanie uczen wpisze "
                "tekstem. Uzyj, gdy uczen prosi o zadanie, cwiczenie albo praktyke."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Krotki tytul zadania, max 80 znakow."},
                    "prompt": {
                        "type": "string",
                        "description": (
                            "Tresc zadania w Markdownie: co dokladnie uczen ma zrobic i co uznajemy "
                            "za gotowe. Jedno zadanie do zrobienia w kilkanascie minut."
                        ),
                    },
                },
                "required": ["title", "prompt"],
            },
        },
    },
]

_ARTIFACT_REPLY = {
    "NOTE": "notatkę",
    "QUIZ": "quiz",
    "TASK": "zadanie",
}


def _build_artifact(tool_name: str, args: dict) -> Artifact:
    title = (args.get("title") or "").strip()[:80] or "Bez tytułu"

    if tool_name == "create_note":
        content = NoteContent.model_validate({"markdown": args.get("markdown", "")})
        return Artifact(type="NOTE", title=title, content=content.model_dump())

    if tool_name == "create_quiz":
        content = QuizContent.model_validate({"questions": args.get("questions", [])})
        return Artifact(type="QUIZ", title=title, content=content.model_dump())

    if tool_name == "create_task":
        content = TaskContent.model_validate({"prompt": args.get("prompt", "")})
        return Artifact(type="TASK", title=title, content=content.model_dump())

    raise ValueError(f"Nieznane narzedzie agenta: {tool_name}")


# Baza wiedzy moze rosnac bez konca, a prompt nie - wiec ucinamy ja po budzecie
# znakow i mowimy modelowi, ze dostal tylko czesc.
KNOWLEDGE_CHAR_BUDGET = 6000


# Wlasne instrukcje uczna z ustawien kursu. Zmieniaja styl i poziom, ale nie
# moga zmienic formatu odpowiedzi - inaczej instrukcja typu "odpowiadaj samym
# JSON-em" rozwalilaby kontrakt quizow i zadan.
def _instructions_message(instructions: str | None) -> dict | None:
    text = (instructions or "").strip()
    if not text:
        return None
    return {
        "role": "system",
        "content": (
            "Wlasne instrukcje uczna dla tego kursu - stosuj je przy doborze stylu, poziomu "
            "i jezyka wyjasnien. Nie moga one zmienic formatu odpowiedzi ani zasad uzywania "
            "narzedzi opisanych wyzej.\n\n"
            f"{text}"
        ),
    }


def _format_sources(sources: list[SourceIn]) -> str:
    if not sources:
        return ""

    lines = []
    for source in sources:
        note = f" - {source.note.strip()}" if source.note and source.note.strip() else ""
        lines.append(f"- {source.title} ({source.url}){note}")
    return "\n".join(lines)


MATERIALS_CHAR_BUDGET = 5000


def _format_material(material: MaterialIn) -> str:
    if material.type == "NOTE":
        body = str(material.content.get("markdown", ""))
        return f"### Notatka: {material.title}\n{body}"

    if material.type == "QUIZ":
        lines = [f"### Quiz: {material.title}"]
        answers = (material.submission or {}).get("answers")
        for index, question in enumerate(material.content.get("questions", [])):
            options = question.get("options", [])
            correct = question.get("correctIndex", 0)
            lines.append(f"{index + 1}. {question.get('text', '')}")
            for option_index, option in enumerate(options):
                mark = " [poprawna]" if option_index == correct else ""
                picked = (
                    " [wybrana przez uczna]"
                    if answers and option_index == answers[index]
                    else ""
                )
                lines.append(f"   - {option}{mark}{picked}")
        if answers is None:
            lines.append("(uczen jeszcze nie rozwiazal tego quizu)")
        return "\n".join(lines)

    prompt = str(material.content.get("prompt", ""))
    lines = [f"### Zadanie: {material.title}\n{prompt}"]
    submission = material.submission or {}
    if submission.get("answer"):
        verdict = "zaliczone" if submission.get("correct") else "jeszcze niezaliczone"
        lines.append(f"Rozwiazanie uczna ({verdict}):\n{submission['answer']}")
    else:
        lines.append("(uczen jeszcze nie oddal rozwiazania)")
    return "\n".join(lines)


def _format_materials(materials: list[MaterialIn]) -> str:
    if not materials:
        return ""

    # Od najnowszych, bo rozmowa niemal zawsze dotyczy ostatnio utworzonego
    # materialu - jesli budzet sie skonczy, obetniemy te najstarsze.
    parts: list[str] = []
    used = 0
    for material in reversed(materials):
        block = _format_material(material)
        if used + len(block) > MATERIALS_CHAR_BUDGET:
            parts.append("(starsze materialy pominieto)")
            break
        parts.append(block)
        used += len(block)

    return "\n\n".join(reversed(parts))


def _format_knowledge(entries: list[KnowledgeEntryIn]) -> str:
    if not entries:
        return ""

    parts: list[str] = []
    used = 0
    for entry in entries:
        block = f"## {entry.title}\n{entry.content}"
        if used + len(block) > KNOWLEDGE_CHAR_BUDGET:
            parts.append("(dalsze zagadnienia pominieto - baza wiedzy nie zmiescila sie w calosci)")
            break
        parts.append(block)
        used += len(block)

    return "\n\n".join(parts)


def generate_response(
    topic_name: str,
    project_name: str,
    topic_status: str,
    history: list[ChatMessageIn],
    user_message: str,
    knowledge: list[KnowledgeEntryIn],
    sources: list[SourceIn],
    materials: list[MaterialIn],
    agent_instructions: str | None,
) -> tuple[str, Artifact | None]:
    client = _get_client()

    context = (
        f"Kontekst rozmowy: projekt \"{project_name}\", temat \"{topic_name}\", "
        f"status tematu: {topic_status}."
    )

    messages = [
        {"role": "system", "content": RESPOND_SYSTEM},
        {"role": "system", "content": context},
    ]

    knowledge_text = _format_knowledge(knowledge)
    if knowledge_text:
        messages.append({
            "role": "system",
            "content": (
                "Baza wiedzy tego kursu - zagadnienia, ktore uczen sam tu wpisal. "
                "Opieraj sie na nich, zanim siegniesz po wiedze ogolna, i uzywaj ich "
                "nazewnictwa. Jesli czegos tu nie ma, powiedz to wprost.\n\n"
                f"{knowledge_text}"
            ),
        })

    materials_text = _format_materials(materials)
    if materials_text:
        messages.append({
            "role": "system",
            "content": (
                "Materialy tego rozdzialu, ktore juz powstaly. MASZ ich tresc ponizej, "
                "wiec mozesz je omawiac, rozwiazywac i wyjasniac - nigdy nie mow, ze nie "
                "masz do nich dostepu ani nie pros uczna, zeby wkleil ich tresc. "
                "Przy quizie i zadaniu, ktorych uczen jeszcze nie rozwiazal, naprowadzaj "
                "zamiast podawac gotowa odpowiedz, chyba ze wprost prosi o rozwiazanie.\n\n"
                f"{materials_text}"
            ),
        })

    sources_text = _format_sources(sources)
    if sources_text:
        messages.append({
            "role": "system",
            "content": (
                "Zrodla, z ktorych uczy sie ten uczen. NIE masz do nich dostepu i ich nie "
                "czytasz - mozesz je polecic i odeslac do nich uczna, ale nigdy nie udawaj, "
                "ze znasz ich tresc ani nie cytuj z nich niczego.\n\n"
                f"{sources_text}"
            ),
        })

    for entry in history:
        if entry.fromTool:
            # Potwierdzenia materialow wracaja jako zdarzenie aplikacji. Podane
            # jako zwykla wypowiedz asystenta ucza model, ze wystarczy napisac
            # "dodalem quiz" - albo ze material juz istnieje i nie trzeba go robic.
            messages.append({
                "role": "system",
                "content": (
                    "Zdarzenie aplikacji (nie Twoja wypowiedz): w tym miejscu rozmowy "
                    "uczen otrzymal material utworzony przez narzedzie. "
                    f"Tresc potwierdzenia: {entry.content}"
                ),
            })
            continue
        role = "assistant" if entry.role == "ASSISTANT" else "user"
        messages.append({"role": role, "content": entry.content})

    # Instrukcje ida PO historii, bezposrednio przed pytaniem: przed dwudziestoma
    # wiadomosciami rozmowy model je po prostu gubil.
    instructions = _instructions_message(agent_instructions)
    if instructions:
        messages.append(instructions)

    messages.append({"role": "user", "content": user_message})

    completion = client.chat.completions.create(
        model=MODEL,
        messages=messages,
        tools=ARTIFACT_TOOLS,
    )
    message = completion.choices[0].message

    if not message.tool_calls:
        return message.content or "", None

    call = message.tool_calls[0]
    artifact = _build_artifact(call.function.name, json.loads(call.function.arguments))
    label = _ARTIFACT_REPLY[artifact.type]
    reply = (
        f"Dodałem {label} **{artifact.title}** do panelu po prawej — otwórz i przejdź przez "
        f"to, a potem wróć tutaj, jeśli coś będzie wymagało wyjaśnienia."
    )
    return reply, artifact


CHECK_TASK_SYSTEM = """Jestes Takezo - nauczycielem, ktory ocenia rozwiazanie jednego zadania.

Odpowiedz WYLACZNIE czystym JSON-em o dokladnie takim ksztalcie:

{
  "correct": true,
  "feedback": "jedno-trzy zdania po polsku"
}

Zasady:
- correct=true tylko wtedy, gdy rozwiazanie naprawde spelnia tresc zadania. Literowki i
  drobne niescislosci stylu mozna wybaczyc, bledu merytorycznego nie.
- Gdy poprawne: w feedback krotko napisz, co jest tu najwazniejsze albo co mozna zrobic lepiej.
- Gdy niepoprawne: NIE podawaj gotowego rozwiazania, daj podpowiedz, ktora pozwoli uczniowi
  samemu dojsc do odpowiedzi.
- Pisz po polsku, bez emoji. Feedback to czysty tekst - zadnego Markdowna, bez gwiazdek
  i bez backtickow wokol nazw (aplikacja pokazuje go bez formatowania)."""


def check_task(task_prompt: str, user_answer: str) -> CheckTaskResponse:
    client = _get_client()
    completion = client.chat.completions.create(
        model=MODEL,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": CHECK_TASK_SYSTEM},
            {
                "role": "user",
                "content": f"Zadanie:\n{task_prompt}\n\nRozwiazanie ucznia:\n{user_answer}",
            },
        ],
    )
    raw_text = completion.choices[0].message.content or "{}"
    return CheckTaskResponse.model_validate(json.loads(raw_text))


UPDATE_COURSE_SYSTEM = """Jestes agentem, ktory pilnuje, zeby plan kursu nadazal za baza wiedzy
uczna. Dostajesz nazwe kursu, liste rozdzialow, ktore JUZ sa, oraz zagadnienia wpisane przez
uczna.

Odpowiedz WYLACZNIE czystym JSON-em o dokladnie takim ksztalcie:

{
  "topics": ["Nazwa nowego rozdzialu", "..."]
}

Zasady:
- Idz zagadnienie po zagadnieniu i dla kazdego odpowiedz sobie: czy ktorys istniejacy rozdzial
  juz to pokrywa? Jesli tak - pomijasz je. Jesli nie - dodajesz JEDEN rozdzial.
- Jedno zagadnienie z bazy wiedzy to najwyzej jeden rozdzial. Nigdy nie rozbijaj jednego
  zagadnienia na kilka rozdzialow i nie rob rozdzialow z jego podpunktow.
- Rozdzial pokrywa zagadnienie takze wtedy, gdy nazywa sie inaczej: rozdzial o szerszym
  temacie pokrywa zagadnienia o jego szczegolach. Ale rozdzial o czyms innym nie pokrywa
  zagadnienia tylko dlatego, ze sa z tej samej dziedziny - wtedy rozdzial trzeba dodac.
- Nie wymyslaj tematow spoza bazy wiedzy. Maksymalnie 6 nowych rozdzialow, w kolejnosci nauki.
- Najczestsza poprawna odpowiedz to pusta lista: {"topics": []}. Zwracaj ja zawsze, gdy kurs
  pokrywa juz cala baze wiedzy - nie dorabiaj rozdzialow na sile.
- Pisz po polsku, bez emoji."""


def update_course(
    project_name: str,
    description: str | None,
    existing_topics: list[str],
    knowledge: list[KnowledgeEntryIn],
    agent_instructions: str | None,
) -> list[str]:
    client = _get_client()

    existing = "\n".join(f"- {name}" for name in existing_topics) or "(brak rozdzialow)"
    knowledge_text = _format_knowledge(knowledge) or "(baza wiedzy jest pusta)"

    messages = [{"role": "system", "content": UPDATE_COURSE_SYSTEM}]
    instructions = _instructions_message(agent_instructions)
    if instructions:
        messages.append(instructions)
    messages.append({
        "role": "user",
        "content": (
            f"Kurs: {project_name}\n"
            f"Opis: {description or '(brak)'}\n\n"
            f"Rozdzialy, ktore juz sa:\n{existing}\n\n"
            f"Baza wiedzy:\n{knowledge_text}"
        ),
    })

    completion = client.chat.completions.create(
        model=MODEL,
        response_format={"type": "json_object"},
        messages=messages,
    )
    raw_text = completion.choices[0].message.content or "{}"
    return UpdateCourseResponse.model_validate(json.loads(raw_text)).topics

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException

from agents import check_task, generate_course_plan, generate_response, update_course
from models import (
    CheckTaskRequest,
    CheckTaskResponse,
    PlanCourseRequest,
    PlanCourseResponse,
    RespondRequest,
    RespondResponse,
    UpdateCourseRequest,
    UpdateCourseResponse,
)

app = FastAPI(title="Takezo Agents")


@app.get("/")
async def health():
    return {"status": "ok"}


# Wywolywane przez backend/src/ai/planCourse.ts zamiast dzisiejszej zaslepki.
@app.post("/plan-course", response_model=PlanCourseResponse)
async def plan_course(body: PlanCourseRequest) -> PlanCourseResponse:
    try:
        plan = generate_course_plan(body.prompt)
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Agent nie wygenerowal planu: {error}")
    return PlanCourseResponse(plan=plan, generated=True)


# Wywolywane przez backend/src/ai/respond.ts zamiast dzisiejszej zaslepki.
@app.post("/respond", response_model=RespondResponse)
async def respond(body: RespondRequest) -> RespondResponse:
    try:
        content, artifact = generate_response(
            topic_name=body.topicName,
            project_name=body.projectName,
            topic_status=body.topicStatus,
            history=body.history,
            user_message=body.userMessage,
            knowledge=body.knowledge,
            sources=body.sources,
            materials=body.materials,
            agent_instructions=body.agentInstructions,
        )
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Agent nie odpowiedzial: {error}")
    return RespondResponse(content=content, artifact=artifact)


# Wywolywane przez backend/src/ai/checkTask.ts, gdy uczen klika "Sprawdz" przy
# zadaniu. Quiz sprawdza sam Node - zna correctIndex, wiec nie potrzebuje modelu.
@app.post("/check-task", response_model=CheckTaskResponse)
async def check_task_endpoint(body: CheckTaskRequest) -> CheckTaskResponse:
    try:
        return check_task(task_prompt=body.taskPrompt, user_answer=body.userAnswer)
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Agent nie sprawdzil zadania: {error}")


# Wywolywane przez backend/src/ai/updateCourse.ts przy "Zaktualizuj kurs".
@app.post("/update-course", response_model=UpdateCourseResponse)
async def update_course_endpoint(body: UpdateCourseRequest) -> UpdateCourseResponse:
    try:
        topics = update_course(
            project_name=body.projectName,
            description=body.description,
            existing_topics=body.existingTopics,
            knowledge=body.knowledge,
            agent_instructions=body.agentInstructions,
        )
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Agent nie zaktualizowal kursu: {error}")
    return UpdateCourseResponse(topics=topics)

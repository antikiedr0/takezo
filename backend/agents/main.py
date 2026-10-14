from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException

from agents import generate_course_plan, generate_response
from models import (
    PlanCourseRequest,
    PlanCourseResponse,
    RespondRequest,
    RespondResponse,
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
        content = generate_response(
            topic_name=body.topicName,
            project_name=body.projectName,
            topic_status=body.topicStatus,
            history=body.history,
            user_message=body.userMessage,
        )
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Agent nie odpowiedzial: {error}")
    return RespondResponse(content=content)

import os
import json
from io import BytesIO
from typing import Any
from zipfile import BadZipFile
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq
from docx import Document
from docx.opc.exceptions import PackageNotFoundError
from pypdf import PdfReader
from pypdf.errors import PdfReadError
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile


load_dotenv()
Api_Key=os.getenv("GROQ_API_KEY")
if not Api_Key:
    raise ValueError("GROQ_API_KEY environment variable is not set.")
client = Groq(api_key=Api_Key)
model = "openai/gpt-oss-120b"

app = FastAPI()

class Experience(BaseModel):
    company: str | None = None
    role: str | None = None
    duration: str | None = None
    description: str | None = None
    skills: list[str] = Field(default_factory=list)
    
class Resume(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    total_experience_years: float | None = None
    skills: list[str] = Field(default_factory=list)
    experiences: list[Experience] = Field(default_factory=list)
    education: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
resume_schema = Resume.model_json_schema()

class ChatRequest(BaseModel):
    question: str

class JobDescription(BaseModel):
    role: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    minimum_experience: float | None = None
    education_requirements: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)

class MatchResult(BaseModel):
    score: float = Field(ge=0, le=100)
    details: dict[str, Any]

RESUME_PATH = Path(__file__).resolve().parent / "resume.pdf"
    
def ask_candidate(question: str,resume: Resume):
    system_prompt = f"""
    You are an AI Assistant representing a job candidate.
    Below is everything you know about the candidate.
    
    {resume.model_dump_json(indent=2)}
    
    Rules:
    1. Answer questions based on the candidate's resume.
    2.Never Hallucinate or make up information.
    3. If you don't know the answer, say "I don't have enough information to answer that question.".
    4.Be professional and concise in your answers.
    5.Answer as if Senior HR is asking you questions about your resume.
    6.If asked to show, send or download the resume, do not write it out. Say: "Open the Resume window and click Download resume."
    """
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": question}
        ]
    )
    return response.choices[0].message.content    

def parse_resume(resume_text):
    system_prompt = f"""
    You are an expert resume parser.

    Extract information from the resume based on its meaning,
    not only based on exact section headings.

    Different resumes may use different headings.

    For example:
    - Experience
    - Professional Experience
    - Work History
    - Employment
    - Internships

    These may all contain relevant experience.

    Skills may also appear in the skills section, work experience,
    internships or projects.

    Return ONLY valid JSON matching this schema:

    {resume_schema}

    Important rules:

    1. Do not invent information.
    2. If a value is not available, return null.
    3. If a list has no information, return an empty list.
    4. Include internships inside experiences.
    5. Extract skills mentioned across the entire resume.
    """
    user_prompt = f"""
    Parse the following resume:

    {resume_text}
    """
    message_system={
        "role" : "system",
        "content" : system_prompt
    }
    message_user={
        "role" : "user",
        "content" : user_prompt
    }
    messages=[message_system, message_user]
    response_format={
        "type": "json_object"
    }
    response=client.chat.completions.create(model=model, messages=messages, response_format=response_format)
    raw_output = response.choices[0].message.content
    data = json.loads(raw_output)
    resume = Resume(**data)
    return resume

def parse_job_description(job_description_text: str) -> JobDescription:
    system_prompt = f"""
    You are an expert job description parser.

    Extract only information explicitly stated in the job description.
    Return valid JSON matching this schema:

    {JobDescription.model_json_schema()}

    Rules:
    1. Do not invent information.
    2. If minimum experience is not mentioned, return null.
    3. If information for a list is missing, return an empty list.
    4. Return only the JSON object.
    """
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Parse this job description:\n\n{job_description_text}"},
        ],
        response_format={"type": "json_object"},
    )
    data = json.loads(response.choices[0].message.content)
    return JobDescription(**data)

def final_score(job: JobDescription, resume: Resume) -> MatchResult:
    prompt = f"""
    Compare the candidate's resume with the job description using only
    information present in these two inputs. Do not infer or invent qualifications.

    JOB DESCRIPTION:
    {job.model_dump_json(indent=2)}

    CANDIDATE RESUME:
    {resume.model_dump_json(indent=2)}

    Return JSON matching this schema:
    {MatchResult.model_json_schema()}

    Set score to an overall match percentage from 0 to 100. Include in details:
    candidate_name, matching_skills, missing_important_skills,
    experience_requirement_met, and a concise verdict. If the resume does not
    provide enough information to decide, say so rather than assuming.
    """
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
    )
    data = json.loads(response.choices[0].message.content)
    return MatchResult(**data)

def read_pdf(file_path):
    reader = PdfReader(file_path)
    text = ""
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text += page_text + "\n"
    return text

def load_resume() -> Resume:
    return parse_resume(read_pdf(RESUME_PATH))

def read_job_description_file(file_name: str, content: bytes) -> str:
    suffix = Path(file_name).suffix.lower()
    if suffix == ".pdf":
        try:
            reader = PdfReader(BytesIO(content))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        except PdfReadError as error:
            raise HTTPException(status_code=400, detail="The uploaded PDF is invalid or unreadable.") from error
    elif suffix == ".docx":
        try:
            document = Document(BytesIO(content))
            parts = [paragraph.text for paragraph in document.paragraphs]
            parts.extend(
                cell.text
                for table in document.tables
                for row in table.rows
                for cell in row.cells
            )
            text = "\n".join(part for part in parts if part.strip())
        except (BadZipFile, PackageNotFoundError) as error:
            raise HTTPException(status_code=400, detail="The uploaded DOCX is invalid or unreadable.") from error
    elif suffix == ".txt":
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise HTTPException(status_code=400, detail="The .txt file must be UTF-8 encoded.") from error
    else:
        raise HTTPException(
            status_code=415,
            detail="Unsupported job description format. Upload a PDF, DOCX, or TXT file.",
        )

    if not text.strip():
        raise HTTPException(status_code=400, detail="The job description is empty or contains no extractable text.")
    return text

async def get_job_description_text(request: Request) -> str:
    content_type = request.headers.get("content-type", "").split(";", 1)[0].lower()
    if content_type == "multipart/form-data":
        form = await request.form()
        upload = next((value for value in form.values() if isinstance(value, UploadFile)), None)
        if upload is not None:
            return read_job_description_file(upload.filename or "", await upload.read())

        text = form.get("job_description") or form.get("text")
        if isinstance(text, str) and text.strip():
            return text
        raise HTTPException(status_code=400, detail="Upload a job description file or provide its text.")

    if content_type == "application/json":
        try:
            data = await request.json()
        except (json.JSONDecodeError, UnicodeDecodeError) as error:
            raise HTTPException(status_code=400, detail="Request body must contain valid JSON.") from error
        if isinstance(data, str):
            text = data
        elif isinstance(data, dict):
            text = data.get("job_description") or data.get("text")
        else:
            text = None
        if isinstance(text, str) and text.strip():
            return text
        raise HTTPException(status_code=400, detail="Provide job description text in 'job_description' or 'text'.")

    if content_type == "text/plain":
        try:
            text = (await request.body()).decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise HTTPException(status_code=400, detail="The plain-text body must be UTF-8 encoded.") from error
        if text.strip():
            return text
        raise HTTPException(status_code=400, detail="The job description is empty.")

    raise HTTPException(
        status_code=415,
        detail="Send a PDF, DOCX, or TXT upload, JSON job_description text, or a text/plain body.",
    )

def analyze_role_fit(job_description_text: str) -> dict[str, Any]:
    resume = load_resume()
    job = parse_job_description(job_description_text)
    result = final_score(job, resume)
    return {"score": result.score, "details": result.details}

@app.get("/")
def home():
    return {"message": "Resume Parsed Successfully"}

@app.post("/chat")
def chat(request: ChatRequest):
    resume = load_resume()
    answer = ask_candidate(request.question, resume)
    return {"answer": answer}

@app.get("/resume")
def get_resume():
    resume = load_resume()
    return resume.model_dump()

@app.get("/resume/download")
def download_resume():
    if not RESUME_PATH.is_file():
        raise HTTPException(status_code=404, detail="Resume PDF not found.")
    return FileResponse(
        path=RESUME_PATH,
        media_type="application/pdf",
        filename=RESUME_PATH.name,
    )

@app.get("/projects")
def get_projects():
    resume = load_resume()
    return {"projects": resume.projects}

@app.get("/projects/{project_id}")
def get_project(project_id: int):
    projects = load_resume().projects
    if project_id < 1 or project_id > len(projects):
        raise HTTPException(status_code=404, detail="Project not found.")
    return {"id": project_id, "project": projects[project_id - 1]}

@app.get("/skills")
def get_skills():
    resume = load_resume()
    return {"skills": resume.skills}

@app.post("/rolefit")
async def role_fit(request: Request):
    job_description_text = await get_job_description_text(request)
    return await run_in_threadpool(analyze_role_fit, job_description_text)

@app.get("/experience")
def get_experience():
    resume = load_resume()
    return {"experiences": [exp.model_dump() for exp in resume.experiences]}

@app.get("/aboutme")
def get_about_me():
    resume = load_resume()
    about_me = {
        "name": resume.name,
        "email": resume.email,
        "phone": resume.phone,
        "total_experience_years": resume.total_experience_years,
        "skills": resume.skills,
        "education": resume.education,
        "projects": resume.projects,
        "certifications": resume.certifications
    }
    return about_me
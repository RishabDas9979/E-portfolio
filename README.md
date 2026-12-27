# Backend API

The backend reads candidate information from `backend/Rishab_Das_Resume.pdf`.
Set `GROQ_API_KEY` before starting the app.

## Resume endpoints

- `GET /aboutme` - candidate details present in the resume
- `GET /experience` - resume experience
- `GET /projects` - resume projects
- `GET /projects/{project_id}` - one project (1-based position from `/projects`)
- `GET /skills` - resume skills
- `GET /resume` - parsed resume
- `GET /resume/download` - download the source resume PDF
- `POST /chat` - ask a question about the resume with JSON `{"question": "..."}`

## Role fit

`POST /rolefit` accepts a job description as:

- A multipart upload with the field name `file` and a `.pdf`, `.docx`, or `.txt` filename
- JSON containing `{"job_description": "..."}` (or `{"text": "..."}`)
- A raw `text/plain` body

For example:

```sh
curl -F "file=@job-description.pdf" http://localhost:8000/rolefit
```

The response contains a match `score` from 0 to 100 and `details` comparing
the job description with the candidate's resume.
- `GET /aboutme` - candidate details present in the resume
- `GET /experience` - resume experience
- `GET /projects` - resume projects
- `GET /projects/{project_id}` - one project (1-based position from `/projects`)
- `GET /skills` - resume skills
- `GET /resume` - parsed resume
- `GET /resume/download` - download the source resume PDF
- `POST /chat` - ask a question about the resume with JSON `{"question": "..."}`

## Role fit

`POST /rolefit` accepts a job description as:

- A multipart upload with the field name `file` and a `.pdf`, `.docx`, or `.txt` filename
- JSON containing `{"job_description": "..."}` (or `{"text": "..."}`)
- A raw `text/plain` body

For example:

```sh
curl -F "file=@job-description.pdf" http://localhost:8000/rolefit
```

The response contains a match `score` from 0 to 100 and `details` comparing
the job description with the candidate's resume.
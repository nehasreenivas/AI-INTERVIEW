from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import json
from pydantic import BaseModel
import openai
import PyPDF2
from typing import Optional
from gaze_analyzer import calculate_gaze_score
import os
import uuid
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
openai.api_key = os.getenv("OPENAI_API_KEY")

app = FastAPI()

# Allow frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Session-based storage
sessions = {}  # key = session_id, value = {"resume_text": str, "conversation": list}


# ✅ Upload Resume
@app.post("/upload_resume")
async def upload_resume(file: UploadFile = File(...)):
    """Extract and store text from uploaded resume PDF."""
    session_id = str(uuid.uuid4())

    pdf_reader = PyPDF2.PdfReader(file.file)
    resume_text = ""
    for page in pdf_reader.pages:
        resume_text += page.extract_text() or ""

    sessions[session_id] = {
        "resume_text": resume_text,
        "conversation": []
    }

    return {"message": "Resume uploaded successfully!", "session_id": session_id}

@app.post("/start_without_resume")
async def start_without_resume():
    """Start an interview session without uploading a resume."""
    session_id = str(uuid.uuid4())

    # Minimal session (no resume text)
    sessions[session_id] = {
        "resume_text": "No resume provided",
        "conversation": []
    }

    # First question for no-resume interviews
    first_question = (
        "Tell me about yourself, your strongest skills, and the projects you’ve worked on."
    )

    sessions[session_id]["conversation"].append({
        "question": first_question,
        "answer": "",
        "feedback": "",
        "score": 0
    })

    return {"session_id": session_id, "question": first_question}


# ✅ Generate Next Question
class QuestionRequest(BaseModel):
    last_answer: Optional[str] = ""
    session_id: Optional[str] = None


@app.post("/generate_question")
async def generate_question(req: QuestionRequest = QuestionRequest(last_answer="", session_id=None)):
    """Generate next question based on resume and previous answers."""
    if req.session_id not in sessions:
        return {"question": "Please upload your resume first."}

    session = sessions[req.session_id]
    resume_text = session["resume_text"]
    conversation = session["conversation"]

    # Store previous answer
    if req.last_answer and conversation:
        conversation[-1]["answer"] = req.last_answer

    # Build context from conversation
    context = ""
    for idx, qa in enumerate(conversation[-3:]):
        q = qa.get("question", "")
        a = qa.get("answer", "")
        context += f"Q{idx+1}: {q}\nA{idx+1}: {a}\n"

    prompt = f"""
You are a professional AI interviewer conducting a personalized interview.

Candidate Resume:
{resume_text}

Conversation so far:
{context}

Now, generate the NEXT most relevant question.
Rules:
- Base it on the candidate’s resume and past answers.
- Follow up logically on the candidate’s last answer.
- Keep it clear and single-sentence.
"""

    response = openai.ChatCompletion.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "You are an expert technical interviewer."},
            {"role": "user", "content": prompt}
        ]
    )

    question = response.choices[0].message["content"].strip()

    # Save to conversation
    session["conversation"].append({"question": question, "answer": ""})

    return {"question": question}


# ✅ Analyze Answer
class AnswerRequest(BaseModel):
    answer: str
    session_id: str


@app.post("/analyze_answer")
async def analyze_answer(req: AnswerRequest):
    """Analyze candidate’s answer and provide feedback."""
    if req.session_id not in sessions:
        return {"feedback": "Please upload your resume before analysis."}

    session = sessions[req.session_id]
    resume_text = session["resume_text"]
    conversation = session["conversation"]

    last_question = conversation[-1]["question"] if conversation else "N/A"

    prompt = f"""
You are an interview evaluator.

Candidate Resume:
{resume_text}

Question:
{last_question}

Answer:
{req.answer}

Analyze and return feedback as JSON with two fields:
- "feedback": concise, professional evaluation in 2–3 lines.
- "score": a number between 0 and 100 representing overall quality.

Provide feedback with:
1. Evaluation of technical accuracy and clarity.
2. Communication and confidence.
3. Actionable improvement tips (1–2 sentences).
Keep feedback short and professional.
"""

    response = openai.ChatCompletion.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "You are an experienced interview evaluator."},
            {"role": "user", "content": prompt}
        ]
    )

    raw_reply = response.choices[0].message["content"].strip()
    
    try:
        parsed = json.loads(raw_reply)
        feedback = parsed.get("feedback", "")
        score = parsed.get("score", 0)
        
    except Exception:
        # fallback if GPT replies with plain text instead of JSON
        feedback = raw_reply
        score = 70

    # Save answer + feedback
    if conversation:
        conversation[-1]["answer"] = req.answer
        conversation[-1]["feedback"] = feedback
        conversation[-1]["score"] = score

    return {"feedback": feedback, "score": score}


# ✅ Upload Final Interview Video
@app.post("/upload_video")
async def upload_video(file: UploadFile = File(...)):
    """Save full interview video locally."""
    upload_dir = "uploads"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, file.filename)

    with open(file_path, "wb") as f:
        f.write(await file.read())
        
    try:
        gaze_score = calculate_gaze_score(file_path)
    except Exception as e:
        print(f"Gaze analysis failed: {e}")
        gaze_score = None

    return {
        "message": f"Video saved to {file_path}",
        "gaze_score": gaze_score
        }
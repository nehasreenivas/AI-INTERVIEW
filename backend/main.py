from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import json
from pydantic import BaseModel
import openai
import PyPDF2
from typing import Optional
from gaze_analyzer import calculate_gaze_score
from filler_analyzer import analyze_filler_words
from evaluation_utils import analyze_brevity_and_relevance
import os
import re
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
        "Can you tell me in detail about yourself your background, your strongest technical and interpersonal skills, and some of the key projects you’ve worked on that best demonstrate your expertise and problem-solving abilities?"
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
Guidelines:
- The question must be relevant to the candidate’s resume and recent answers.
- Do NOT keep asking about “challenges” or “difficulties” — vary the focus.
- Rotate across these dimensions:
  1. Technical implementation (tools, models, frameworks used)
  2. Project impact or results achieved
  3. Collaboration, leadership, or communication
  4. Problem-solving or innovation approach
  5. Learning, motivation, or growth perspective
- After two follow-ups on a topic, move to a different project or skill mentioned in the resume.
- Keep the question concise and conversational (1–2 sentences max).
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
You are an expert interview evaluator providing specific, contextual feedback — not generic summaries.

Evaluate the candidate’s answer strictly in the context of the question asked and the resume.

Candidate Resume:
{resume_text}

Question:
{last_question}

Answer:
{req.answer}

Please evaluate the candidate's answer and provide output strictly in this format (no JSON, no markdown, no curly braces):


Feedback: [concise, professional evaluation in 1–2 lines, no bullet points, no explanations.]
Score: [a number between 0 and 100 representing overall quality.]
Language Quality Score: [a number between 0 and 100 representing grammar, vocabulary, and sentence structure.]

Provide feedback with:
1. Evaluation of technical accuracy and clarity.
2. Communication and confidence.
3. Grammar and vocabulary usage (combined as Language Quality Score).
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
        match = re.search(r"Score[:\- ]+(\d{1,3})", raw_reply)
        score = int(match.group(1)) if match else 70
        
    
    language_match = re.search(r"Language Quality Score[:\- ]+(\d{1,3})", raw_reply)
    language_score = int(language_match.group(1)) if language_match else 70
        
    # ✅ New addition: Filler word analysis
    filler_result = analyze_filler_words(req.answer)
    filler_score = filler_result["fluency_score"]
    
    brevity_relevance_result = analyze_brevity_and_relevance(req.answer, last_question)
    relevance_score = brevity_relevance_result.get("relevance_score", 80)
    brevity_feedback = brevity_relevance_result.get("brevity_feedback", "")
    combined_summary = brevity_relevance_result.get("combined_summary", "")
    
    combined_feedback = (
        f"{feedback}\n\n💬 Filler Word Analysis: {filler_result['filler_feedback']}"
        f"🧩 Brevity & Relevance: {combined_summary}\n"
        f"📊 Relevance Score: {relevance_score}/100\n"
        f"📝 Brevity: {brevity_feedback}\n\n"
    )
    
    
    total_relevance = 0
    brevity_feedbacks = []
    count = 0

    for conv in conversation:
        if "relevance_score" in conv:
            total_relevance += conv["relevance_score"]
            count += 1
        if "brevity_feedback" in conv:
            brevity_feedbacks.append(conv["brevity_feedback"])

    avg_relevance = round(total_relevance / count, 1) if count else 0

    # Find the most common brevity feedback (e.g., “Too short”, “Balanced”, “Too long”)
    from collections import Counter
    if brevity_feedbacks:
        common_brevity = Counter(brevity_feedbacks).most_common(1)[0][0]
    else:
        common_brevity = "Not enough data yet"

    # --- Build a summary box for frontend display ---
    overall_summary = {
        "average_relevance_score": avg_relevance,
        "common_brevity": common_brevity,
        "summary_text": f"🧩 Overall Brevity & Relevance Summary:\n📊 Average Relevance Score: {avg_relevance}/100\n📝 Brevity: {common_brevity}"
    }


    # Save answer + feedback
    if conversation:
        conversation[-1]["answer"] = req.answer
        conversation[-1]["feedback"] = combined_feedback
        conversation[-1]["score"] = score
        conversation[-1]["language_score"] = language_score
        conversation[-1]["filler_score"] = filler_score
        conversation[-1]["relevance_score"] = relevance_score

    return {
        "feedback": combined_feedback, 
        "score": score, 
        "language_quality_score": language_score,
        "brevity_relevance": brevity_relevance_result,
        "overall_summary": overall_summary,
        "filler_analysis": filler_result 
    }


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
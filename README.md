**AI Interview System**

This project is an AI-powered interview platform that dynamically generates interview questions, records video and audio responses, analyzes the candidate’s performance, and provides AI-generated feedback with gaze score and professional communication evaluation.

**Project Overview**

1.Resume-based and Non-resume interview options

2.Automatically generates AI interview questions

3.Records candidate’s video and audio responses

4.Analyzes answers using AI feedback

5.Calculates gaze score (eye contact percentage)

6.Displays final performance summary and scores

**Tech Stack**

Frontend: Next.js (React)

Backend: FastAPI (Python)

AI Model: OpenAI 


Video Processing: MediaRecorder and OpenCV

**How It Works**

1.Candidate uploads resume or starts without it.

2.The system generates the first AI question.

3.Candidate answers using video and voice.

4.The answer is analyzed by the backend for AI feedback.

5.Gaze analyzer calculates the eye contact score.

6.The next question is generated dynamically.

7.After the interview, the final feedback and total score are displayed.

**Setup Instructions**

**Frontend Setup**

cd frontend
npm install
npm run dev


**Backend Setup**

cd backend
pip install -r requirements.txt
uvicorn main:app --reload


Run Application

Frontend: http://localhost:3000

Backend: http://localhost:8000

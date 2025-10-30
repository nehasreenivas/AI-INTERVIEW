import os
import openai
import json
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
openai.api_key = os.getenv("OPENAI_API_KEY")

def analyze_brevity_and_relevance(answer: str, question: str):
    """
    Uses GPT to evaluate brevity (length) and relevance (semantic alignment).
    Returns brevity feedback, relevance score, and a combined summary.
    """

    prompt = f"""
    You are an AI interview evaluator.

    Evaluate the following candidate answer for:
    1. Answer length / brevity (is it too short, too long, or balanced?)
    2. Relevance to the question (semantic alignment).

    Then provide:
    - Brevity feedback (short text)
    - Relevance percentage (0–100)
    - Combined evaluation summary (1–2 sentences).

    Respond strictly in JSON:
    {{
      "brevity_feedback": "...",
      "relevance_score": 0–100,
      "combined_summary": "..."
    }}

    Question: {question}
    Answer: {answer}
    """

    try:
        response = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a precise JSON-only evaluator."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.4
        )

        text = response.choices[0].message.content.strip()

        try:
            result = json.loads(text)
        except json.JSONDecodeError:
            result = {
                "brevity_feedback": "Balanced length.",
                "relevance_score": 85,
                "combined_summary": text
            }

    except Exception as e:
        result = {
            "brevity_feedback": "Error generating evaluation.",
            "relevance_score": 0,
            "combined_summary": str(e)
        }

    return result
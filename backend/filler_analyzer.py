def analyze_filler_words(answer: str):
    """Analyze filler words like 'um', 'uh', 'like', etc."""
    filler_words = ["um", "uh", "like", "you know", "basically", "actually", "so", "well"]
    text = answer.lower()
    words = text.split()

    filler_count = sum(words.count(fw) for fw in filler_words)
    total_words = len(words)
    filler_ratio = filler_count / total_words if total_words > 0 else 0
    fluency_score = round(max(0, 100 - (filler_ratio * 400)), 1)

    if fluency_score >= 85:
        feedback = "Excellent fluency — almost no filler words!"
    elif fluency_score >= 60:
        feedback = "Good fluency, but try to reduce filler words for smoother communication."
    else:
        feedback = "Too many filler words — practice speaking more confidently and clearly."

    return {
        "filler_count": filler_count,
        "total_words": total_words,
        "filler_ratio": round(filler_ratio, 3),
        "fluency_score": fluency_score,
        "filler_feedback": feedback
    }
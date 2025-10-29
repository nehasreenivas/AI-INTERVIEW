import { useEffect, useState } from "react";
import { useRouter } from "next/router";

export default function Feedback() {
  const router = useRouter();
  const [feedbackList, setFeedbackList] = useState([]);
  const [videoUrl, setVideoUrl] = useState(null);
  const [overallScore, setOverallScore] = useState(0);
  const [gazeScore, setGazeScore] = useState(null);

  useEffect(() => {
    const storedFeedback = JSON.parse(localStorage.getItem("feedbackHistory")) || [];
    const storedVideo = localStorage.getItem("interviewVideo");
    const storedGaze = localStorage.getItem("gaze_score");

    setFeedbackList(storedFeedback);
    setVideoUrl(storedVideo);
    if (storedGaze) setGazeScore(Number(storedGaze));

    // ✅ Calculate real overall average score
    if (storedFeedback.length > 0) {
      const totalScore = storedFeedback.reduce((acc, fb) => acc + (fb.score || 0), 0);
      const averageScore = totalScore / storedFeedback.length;
      setOverallScore(Math.round(averageScore));
    }
  }, []);

  const handleRestart = () => {
    localStorage.removeItem("feedbackHistory");
    localStorage.removeItem("interviewVideo");
    localStorage.removeItem("gaze_score");
    router.push("/");
  };

  // ✅ Determine color dynamically
  const getScoreColor = (score) => {
    if (score >= 80) return "#16a34a"; // Green
    if (score >= 50) return "#f59e0b"; // Yellow/Orange
    return "#dc2626"; // Red
  };

  if (feedbackList.length === 0) {
    return (
      <div style={styles.emptyContainer}>
        <h2>No feedback found.</h2>
        <p>Please complete your interview first.</p>
        <button style={styles.button} onClick={() => router.push("/")}>
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div style={styles.pageContainer}>
      {/* Left Side - Feedback Summary */}
      <div style={styles.feedbackSection}>
        <h1 style={styles.title}>Final Interview Feedback Summary</h1>

        {/* ✅ Overall Score with Dynamic Color */}
        <h2 style={{ 
          textAlign: "center", 
          color: getScoreColor(overallScore), 
          fontSize: "28px",
          marginBottom: "10px"
        }}>
          Overall Score: {overallScore} / 100
        </h2>

        <h3 style={styles.subtitle}>AI Feedback for Each Question:</h3>
        <ul style={styles.list}>
          {feedbackList.map((fb, index) => (
            <li key={index} style={styles.feedbackItem}>
              <strong>Answer {index + 1}:</strong> <br />
              <strong style={{ color: "#4f46e5" }}>Score: {fb.score}/100</strong>
              <ul style={{ marginTop: "8px" }}>
                {typeof fb.feedback === "string"
                  ? fb.feedback.split(/[\n•-]+/).map((line, i) =>
                      line.trim() ? (
                        <li key={i} style={styles.feedbackLine}>
                          {line.trim().replace(/^\d+\.\s*/, "")}
                        </li>
                      ) : null
                    )
                  : <li>No feedback available</li>}
              </ul>
            </li>
          ))}
        </ul>
        <p><strong>Gaze Score:</strong> {gazeScore !== null ? `${gazeScore}%` : "N/A"}</p>


        <div style={{
          width: "100%",
          background: "#e5e7eb",
          borderRadius: "8px",
          marginTop: "8px",
          height: "10px",
          overflow: "hidden"
        }}>
          <div style={{
            width: `${gazeScore}%`,
            background: gazeScore > 60 ? "#10b981" : gazeScore > 30 ? "#facc15" : "#ef4444",
            height: "100%"
            }}></div>
        </div>


        <button style={styles.button} onClick={handleRestart}>
          Restart Interview
        </button>
      </div>

      {/* Right Side - Video */}
      <div style={styles.videoSection}>
        <h3 style={styles.subtitle}>Your Recorded Interview:</h3>
        {videoUrl ? (
          <video src={videoUrl} controls style={styles.video} />
        ) : (
          <p>No video found.</p>
        )}
      </div>
    </div>
  );
}


const styles = {
  pageContainer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "30px",
    padding: "40px",
    minHeight: "100vh",
    background: "#f3f6fd",
    fontFamily: "Arial, sans-serif",
  },
  feedbackSection: {
    flex: 1,
    background: "#fff",
    padding: "30px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
    maxHeight: "85vh",
    overflowY: "auto",
  },
  videoSection: {
    flex: "0 0 45%",
    background: "#fff",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
  title: {
    textAlign: "center",
    color: "#4f46e5",
    marginBottom: "20px",
  },
  subtitle: {
    color: "#333",
    marginTop: "15px",
    marginBottom: "10px",
  },
  list: {
    listStyleType: "none",
    padding: 0,
  },
  feedbackItem: {
    background: "#f9fafb",
    border: "1px solid #ddd",
    borderRadius: "8px",
    padding: "10px",
    marginBottom: "8px",
  },
  video: {
    width: "100%",
    borderRadius: "12px",
    marginTop: "10px",
    boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
  },
  button: {
    display: "block",
    margin: "20px auto 0 auto",
    padding: "12px 25px",
    fontSize: "16px",
    color: "#fff",
    backgroundColor: "#4f46e5",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  emptyContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    background: "#f3f6fd",
    textAlign: "center",
  },
  feedbackLine: {
    marginBottom: "6px",
    lineHeight: "1.6",
  },
};
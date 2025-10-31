import { useEffect, useRef, useState } from "react";
import VoicePlayer from "../components/VoicePlayer";
import { useRouter } from "next/router";
import { generateQuestion, analyzeAnswer, uploadVideo } from "../api";

export default function Interview() {
  const router = useRouter();

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [step, setStep] = useState(1);
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recognitionRef = useRef(null);

  // ✅ Check if resume was uploaded first
  useEffect(() => {
    const uploaded = localStorage.getItem("resumeUploaded");
    const withoutResume = localStorage.getItem("withoutResume");
    
    if (!uploaded && !withoutResume) {
      alert("Please upload your resume or start without resume.");
      router.push("/");
    
    } else {
      if (withoutResume === "true") {
        // 🔹 Instantly set the first question (no waiting)
        setQuestion("Can you tell me in detail about yourself your background, your strongest technical and interpersonal skills, and some of the key projects you’ve worked on that best demonstrate your expertise and problem-solving abilities?");
      } else {
        // 🔹 Resume uploaded → fetch AI’s first question
        askQuestion(""); 
      }
      startRecording();
      initSpeechRecognition();
    }
  }, []);

  // 🎤 Initialize speech recognition
  const initSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Speech Recognition not supported.");

    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = true;
    recognitionRef.current.interimResults = true;
    recognitionRef.current.lang = "en-US";

    recognitionRef.current.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        transcript += event.results[i][0].transcript;
      }
      setAnswer(transcript);
    };

    recognitionRef.current.onend = () => {
      setIsListening(false);
    };
  };

  // ❓ Ask next question
  const askQuestion = async (lastAnswer) => {
    try {
      setLoading(true);
      const res = await generateQuestion(lastAnswer);
      setQuestion(res.data.question);
    } catch (err) {
      console.error("Error generating question:", err);
      alert("Error generating question. Please check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  // 🎥 Start recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      videoRef.current.srcObject = stream;

      mediaRecorderRef.current = new MediaRecorder(stream);
      mediaRecorderRef.current.ondataavailable = (e) =>
        chunksRef.current.push(e.data);
      mediaRecorderRef.current.start();
    } catch (err) {
      console.error("Error accessing camera/mic:", err);
    }
  };

  // 🛑 Stop recording
  const stopRecording = () => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current) return resolve(null);

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        chunksRef.current = [];
        resolve(blob);
      };
      mediaRecorderRef.current.stop();
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
    });
  };

  // 🧠 Analyze + Ask next question
  const handleNext = async () => {
    if (!answer.trim()) return alert("Please answer before continuing.");
    try {
      setLoading(true);
      const res = await analyzeAnswer(answer);
      setFeedback(`${res.data.feedback} (Score: ${res.data.score}/100)`);

      // ✅ Save feedback history in localStorage
      const existingFeedback = JSON.parse(localStorage.getItem("feedbackHistory")) || [];
      existingFeedback.push({
        feedback: res.data.feedback,
        score: res.data.score,
        language_quality_score: res.data.language_quality_score,
        filler_analysis: res.data.filler_analysis || null,
        relevance_brevity_feedback: res.data.relevance_brevity_feedback || null,
      });
      localStorage.setItem("feedbackHistory", JSON.stringify(existingFeedback));

      setStep(step + 1);
      setAnswer("");
      await askQuestion(answer);
    } catch (err) {
      console.error("Error handling next:", err);
      alert("Error analyzing or fetching next question.");
    } finally {
      setLoading(false);
    }
  };

  // 🎞️ Finish interview and redirect to feedback page
  const handleFinishInterview = async () => {
  alert("Finishing your interview... Please wait while we analyze your gaze and prepare feedback.");
  setIsLoading(true);

  const blob = await stopRecording();

  if (blob) {
    const videoUrl = URL.createObjectURL(blob);
    localStorage.setItem("interviewVideo", videoUrl);

    const videoFile = new File([blob], "full_interview.webm");

    try {
      const response = await uploadVideo(videoFile);

      // ✅ Store gaze score once analysis completes
      if (response.data?.gaze_score !== undefined && response.data?.gaze_score !== null) {
        localStorage.setItem("gaze_score", response.data.gaze_score);
      } else {
        localStorage.setItem("gaze_score", "N/A");
      }

      alert("Gaze analysis complete! Redirecting to feedback...");
      router.push("/feedback");
    } catch (error) {
      console.error("Error during video upload or gaze analysis:", error);
      alert("Something went wrong during gaze analysis. Redirecting to feedback...");
      router.push("/feedback");
    } finally {
      setIsLoading(false); // Hide spinner after process completes
    }

    } else {
      alert("No video detected. Redirecting to feedback...");
      setIsLoading(false);
      router.push("/feedback"); 
    }
  };

  // 🎙️ Toggle mic
  const handleSpeak = () => {
    if (!recognitionRef.current) return;
    if (!isListening) {
      recognitionRef.current.start();
      setIsListening(true);
    } else {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.leftPanel}>
        <h2 style={styles.heading}>AI Interview</h2>

        <div style={styles.questionBox}>
          <VoicePlayer text={question} />
          <p>{loading ? "Loading question..." : question || "Waiting..."}</p>
        </div>

        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your answer here or use Speak button..."
          rows={4}
          style={styles.textarea}
        />

        <div style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
          <button onClick={handleSpeak} style={styles.button}>
            {isListening ? "Stop Listening 🎤" : "Speak Answer 🎤"}
          </button>
          <button onClick={handleNext} style={styles.button} disabled={loading}>
            {loading ? "Processing..." : "Submit Answer & Next"}
          </button>
          <button onClick={handleFinishInterview} style={styles.button}>
            Finish Interview
          </button>
        </div>

        {false &&feedback && (
          <div style={styles.feedback}>
            <h3>Feedback & Score:</h3>
            <p>{feedback
              .replace(/Language Quality Score:[^\n]*/g, "")
              .replace(/💬 Filler Word Analysis:[^\n]*/g, "")
              .replace(/📊 Relevance Score:[^\n]*/g, "")
              .replace(/📝 Brevity:[^\n]*/g, "")
              .replace(/🧩 Brevity & Relevance:[\s\S]*?(?=📊|📝|$)/g, "")
              .trim()}</p>
          </div>
        )}
      </div>

      <div style={styles.rightPanel}>
        <video
          ref={videoRef}
          autoPlay
          muted
          style={{ width: "100%", borderRadius: "8px" }}
        />
        <p style={{ textAlign: "center", marginTop: "5px", color: "#666" }}>
          Recording your video & audio automatically
        </p>
      </div>
      {/* ✅ Spinner Overlay */}
    {isLoading && (
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "rgba(0, 0, 0, 0.6)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
        color: "#fff"
      }}>
        <div style={{
          border: "6px solid #f3f3f3",
          borderTop: "6px solid #3498db",
          borderRadius: "50%",
          width: "60px",
          height: "60px",
          animation: "spin 1s linear infinite"
        }}></div>
        <p style={{ marginTop: "16px", fontSize: "18px" }}>Analyzing gaze... Please wait</p>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )}
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    justifyContent: "center",
    padding: "20px",
    gap: "20px",
    fontFamily: "Arial, sans-serif",
  },
  leftPanel: {
    flex: 1,
    background: "#fff",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
  },
  rightPanel: {
    flex: 1,
    background: "#fff",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
  },
  heading: {
    margin: 0,
    marginBottom: "10px",
    color: "#333",
  },
  questionBox: {
    background: "#f3f4f6",
    padding: "15px",
    borderRadius: "8px",
    marginBottom: "10px",
  },
  textarea: {
    width: "100%",
    padding: "10px",
    borderRadius: "6px",
    border: "1px solid #ccc",
    marginBottom: "10px",
  },
  button: {
    padding: "10px 20px",
    backgroundColor: "#4f46e5",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },
  feedback: {
    marginTop: "15px",
    background: "#e6f7ff",
    padding: "10px",
    borderRadius: "6px",
    border: "1px solid #91d5ff",
  },
};
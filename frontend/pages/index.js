import { useState } from "react";
import { useRouter } from "next/router";
import { uploadResume, startInterviewWithoutResume } from "../api"; // ✅ Added new API

export default function Home() {
  const router = useRouter();
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleStart = () => setShowUpload(true);

  // ✅ NEW: Direct interview start (without resume)
  const handleStartWithoutResume = async () => {
    try {
      setLoading(true);
      const res = await startInterviewWithoutResume();
      console.log("🎯 Without resume start:", res.data);

      const sessionId = res.data.session_id;
      localStorage.setItem("resumeUploaded", "false");
      localStorage.setItem("sessionId", sessionId);

      alert("Starting interview without resume...");
      router.push("/interview");
    } catch (err) {
      console.error("Error starting interview:", err);
      alert("Failed to start interview.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    if (!file) return alert("Please select a resume!");
    try {
      setLoading(true);
      const res = await uploadResume(file);
      console.log("✅ Upload response:", res.data);

      const sessionId = res.data.session_id;
      if (!sessionId) {
        alert("No session ID received from backend. Try again.");
        return;
      }

      localStorage.setItem("resumeUploaded", "true");
      localStorage.setItem("sessionId", sessionId);

      alert("Resume uploaded successfully! Starting interview...");
      setTimeout(() => router.push("/interview"), 800);
    } catch (err) {
      console.error("Upload failed:", err);
      alert("Failed to upload resume. Please check backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.hero}>
        <h1 style={styles.heroTitle}>AI-Powered Interview Platform</h1>
        <p style={styles.heroSubtitle}>
          Get evaluated instantly by AI. Upload your resume, answer questions,
          and receive detailed feedback — or start without one!
        </p>

        {!showUpload && (
          <div style={{ display: "flex", justifyContent: "center", gap: "20px" }}>
            <button style={styles.heroButton} onClick={handleStart}>
              Start with Resume
            </button>
            <button style={styles.heroButtonAlt} onClick={handleStartWithoutResume}>
              Start without Resume
            </button>
          </div>
        )}
      </div>

      {showUpload && (
        <div style={styles.uploadSection}>
          <h2 style={styles.uploadTitle}>Upload Your Resume</h2>
          <div
            style={styles.uploadBox}
            onClick={() => document.getElementById("fileInput").click()}
          >
            <p>📄 Click to select resume</p>
          </div>
          <input
            type="file"
            id="fileInput"
            style={{ display: "none" }}
            onChange={(e) => setFile(e.target.files[0])}
          />
          {file && <p style={{ marginTop: "10px" }}>{file.name}</p>}
          <button
            style={styles.uploadButton}
            onClick={handleUpload}
            disabled={loading}
          >
            {loading ? "Uploading..." : "Start Interview"}
          </button>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    fontFamily: "Arial, sans-serif",
    background: "#f3f6fd",
    minHeight: "100vh",
  },
  hero: {
    textAlign: "center",
    padding: "100px 20px",
    background: "linear-gradient(135deg, #4f46e5, #6366f1)",
    color: "#fff",
  },
  heroTitle: { fontSize: "48px", fontWeight: "bold", marginBottom: "20px" },
  heroSubtitle: {
    fontSize: "18px",
    maxWidth: "600px",
    margin: "0 auto 40px",
    lineHeight: "1.6",
  },
  heroButton: {
    padding: "15px 30px",
    fontSize: "18px",
    fontWeight: "bold",
    color: "#fff",
    backgroundColor: "#1e3a8a",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  heroButtonAlt: {
    padding: "15px 30px",
    fontSize: "18px",
    fontWeight: "bold",
    color: "#1e3a8a",
    backgroundColor: "#fff",
    border: "2px solid #1e3a8a",
    borderRadius: "8px",
    cursor: "pointer",
  },
  uploadSection: { textAlign: "center", marginTop: "50px" },
  uploadTitle: {
    fontSize: "28px",
    fontWeight: "bold",
    color: "#333",
    marginBottom: "20px",
  },
  uploadBox: {
    display: "inline-block",
    padding: "50px",
    border: "2px dashed #4f46e5",
    borderRadius: "12px",
    cursor: "pointer",
    color: "#4f46e5",
    fontWeight: "bold",
    fontSize: "18px",
  },
  uploadButton: {
    marginTop: "20px",
    padding: "15px 30px",
    fontSize: "18px",
    color: "#fff",
    backgroundColor: "#4f46e5",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
};
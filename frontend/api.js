import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const uploadResume = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return axios.post(`${API_BASE}/upload_resume`, formData);
};

export const startInterviewWithoutResume = () => {
  return axios.post(`${API_BASE}/start_without_resume`);
};

export const generateQuestion = (lastAnswer = "") => {
  const sessionId = localStorage.getItem("sessionId");
  return axios.post(`${API_BASE}/generate_question`, {
    last_answer: lastAnswer,
    session_id: sessionId,
  });
};

export const analyzeAnswer = (answer) => {
  const sessionId = localStorage.getItem("sessionId");
  return axios.post(`${API_BASE}/analyze_answer`, {
    answer,
    session_id: sessionId,
  });
};

export const uploadVideo = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return axios.post(`${API_BASE}/upload_video`, formData);
};